// Verify a player's season yourself: read their Join and Collect transactions from a tx indexer,
// replay them with the browser economy (web/miner/economy.js) exactly as the realm does, then compare
// the result with what the realm stores (State and PlayerSeason, read through an RPC node).
// Read-only: it never signs or sends anything and needs no keys. Node 20+, no dependencies.
//
// Usage: node tools/verify-player.mjs <g1address> [realmPkgPath] [--indexer URL] [--rpc URL] [-v]
//        node tools/verify-player.mjs --self-test
// Exit code: 0 match (or nothing to verify yet), 1 mismatch, 2 could not verify (bad input, network).
//
// The replay follows realms/r/miner/v2/miner.gno and season.gno: Join creates the farm at block time,
// Collect parses the log ("ts|op|args" lines), skips lines the realm skips (dated before the last
// Collect, out of order, too old, after the season), applies the rest with the economy, then claims at
// block time; the first Join/Collect after the farm's season ended rolls the farm over.
import * as E from '../web/miner/economy.js';
import { CHAIN, season as readSeason, state as readState, playerSeason as readPlayerSeason, encodeLog } from '../web/miner/chain.js';

// The two deployments: the Onyx testnet (Alpha Season) and Gno.land mainnet (--network mainnet).
const NETWORKS = {
  onyx: {
    chainId: 'onyx-1',
    pkg: CHAIN.pkg, // the main realm
    rpc: 'https://gnoland-onyx-rpc.hazennetworksolutions.com',
    indexer: 'https://indexer.onyx.testnets.gno.land/graphql/query',
  },
  mainnet: {
    chainId: 'gnoland-1',
    pkg: 'gno.land/r/nym-coblyn000/coblyn/miner/v2',
    rpc: 'https://rpc.gno.land',
    indexer: 'https://indexer.gno.land/graphql/query',
  },
};
const DEFAULTS = NETWORKS.onyx;
let CHAIN_ID = DEFAULTS.chainId;

// ---------- the realm's rules (realms/r/miner/v2/miner.gno) ----------
const DAY = 24 * 3600 * 1000;
const SEASON_MS = E.NET.seasonDays * DAY;
const MAX_LOG_LINES = 500;
const MAX_LOG_BYTES = 20000;
const MAX_CARD_IDS = 1000;
const MAX_LOG_CARD_IDS = 2000;
const MAX_AHEAD = 120000;
const MAX_BACKDATE = 72 * 3600 * 1000;
const ERR = {
  beforeCollect: 'Before the last Collect',
  outOfOrder: 'Out of order',
  tooOld: 'Too old',
  afterSeason: 'After your season ended',
  seasonEnded: 'Season ended',
};
// The realm reads block time with time.Now().UnixMilli(), and on Onyx that is whole seconds: every
// stored Join/Collect time ends in 000 (e.g. block 2026-11-27T11:40:05.213Z → born 1795779605000).
const BLOCK_TIME_RES = 1000;
// Floats: the Gno economy matches economy.js within 1e-9 relative (tools/miner-vectors.mjs).
const REL_TOL = 1e-9;

// Math.round as the realm's jsRound: floor, +1 at a fraction of at least one half.
function jsRound(x) {
  const f = Math.floor(x);
  return x - f >= 0.5 ? f + 1 : f;
}
const clone = (x) => structuredClone(x);

// ---------- log decoding (parseLog in miner.gno) ----------
// Returns [{ ts, raw, op, x, ids, line, err }]: ts is the replay time (clamped to block time t), raw the
// logged time, err the reason the realm skips the line ('' = replay it). Throws on a log the realm
// rejects outright (its Collect would have failed, so a successful tx never carries one).
export function parseLog(log, after, t) {
  const n = log.length;
  if (n === 0) return [];
  if (n > MAX_LOG_BYTES) throw new Error(`log too long: ${n} bytes`);
  const bad = (line, why) => {
    throw new Error(`log entry ${line}: ${why}`);
  };
  const lines = log.split('\n');
  if (lines[lines.length - 1] === '') lines.pop(); // one trailing newline is allowed
  if (lines.length > MAX_LOG_LINES) bad(MAX_LOG_LINES, 'log too long');
  const out = [];
  let prev = after;
  let idsTotal = 0;
  lines.forEach((text, line) => {
    const m = /^(\d{1,15})\|(.)\|(.*)$/s.exec(text);
    if (!m) bad(line, 'want ts|op|args');
    let ts = Number(m[1]);
    if (ts > t + MAX_AHEAD) bad(line, 'timestamp is in the future');
    const raw = ts;
    if (ts > t) ts = t;
    const a = { ts, raw, op: m[2], x: [0, 0, 0], ids: null, line, err: '' };
    if (ts <= after) a.err = ERR.beforeCollect;
    else if (ts < t - MAX_BACKDATE) a.err = ERR.tooOld;
    else if (ts < prev) a.err = ERR.outOfOrder;
    else prev = ts;
    const args = m[3];
    const k = { b: 2, w: 3, o: 1, s: 1, c: 1 }[a.op];
    if (k) {
      const parts = args.split(',');
      if (parts.length !== k || parts.some((p) => !/^\d{1,9}$/.test(p))) bad(line, `want ${k} comma separated integers`);
      parts.forEach((p, i) => (a.x[i] = Number(p)));
      if ((a.op === 'b' && a.x[1] > 1) || (a.op === 'w' && a.x[2] > 1)) bad(line, 'rgb must be 0 or 1');
    } else if (a.op === 'C') {
      a.ids = [];
      if (args !== '') {
        for (const p of args.split(';')) {
          const r = /^(\d{1,9})(?:-(\d{1,9}))?$/.exec(p);
          if (!r) bad(line, 'card ids must be integers');
          const v = Number(r[1]);
          const w = r[2] === undefined ? v : Number(r[2]);
          if (w < v) bad(line, 'a card id range must ascend');
          if (a.ids.length + w - v >= MAX_CARD_IDS) bad(line, 'too many card ids');
          for (let id = v; id <= w; id++) a.ids.push(id);
        }
      }
    } else if (a.op === 'r' || a.op === 'm' || a.op === 'u') {
      if (args !== '') bad(line, 'this op takes no arguments');
    } else {
      bad(line, a.op === 'K' ? 'claims cannot be logged' : 'unknown op');
    }
    idsTotal += a.ids?.length ?? 0;
    if (idsTotal > MAX_LOG_CARD_IDS) bad(line, 'too many card ids in one log');
    out.push(a);
  });
  return out;
}

// One log line through the economy (apply in miner.gno). Where the Gno twin returns an error for
// input economy.js does not expect (an unknown model or offer), economy.js throws a TypeError at the
// same point, after the same settle, so any throw is a skipped line with the same effect on the farm.
function applyAction(st, a) {
  const [x0, x1, x2] = a.x;
  switch (a.op) {
    case 'b': return E.buyCard(st, x0, a.ts, null, false, x1 === 1);
    case 'o': return E.buyOffer(st, x0, a.ts);
    case 's': return E.sellCard(st, x0, a.ts);
    case 'c': return E.overclock(st, x0, a.ts);
    case 'C': return E.ocMany(st, a.ids, a.ts);
    case 'w': return E.rigSwap(st, x0, x1, a.ts, x2 === 1);
    case 'r': return E.buyRig(st, a.ts);
    case 'm': return E.moveRoom(st, a.ts);
    case 'u': return E.upgradeWatch(st, a.ts);
  }
  throw new Error('unknown op ' + a.op);
}

// ---------- replay (Join, Collect, save, project, rollover in the realm) ----------
// start: season 1's start (ms, Season().start). txs: [{ time, func, log, height, index, events }] in
// chain order, time already at the realm's resolution. Returns { player, steps, problems }.
export function replay(txs, start) {
  const seasonAt = (t) => (start === 0 || t < start ? 0 : Math.floor((t - start) / SEASON_MS) + 1);
  const seasonStartOf = (n) => start + (n - 1) * SEASON_MS;
  let p = null; // { farm, season, proj, lastCollect, collects }
  const steps = [];
  const problems = [];

  const project = (st) => {
    const c = clone(st);
    E.settle(c, E.seasonEnd(c));
    const v = jsRound(c.value);
    return v < 0 ? 0 : v;
  };
  const save = (st) => {
    p.farm = clone(st);
    p.proj = project(st);
    p.season = st.season;
  };
  const rollover = (n, t) => {
    const b = E.badgeOf(p.proj); // RankBadge: the highest threshold the stored result reaches
    const next = E.newSeason(clone(p.farm), E.seasonEnd(p.farm), null);
    const h = next.history[next.history.length - 1];
    h.value = p.proj;
    h.badge = b?.name ?? null;
    const cards = b?.start ?? [1];
    next.cards = {};
    next.rigs = [[null, null, null, null]];
    cards.forEach((ty, k) => {
      next.cards[k + 1] = { t: ty, oc: 0 };
      next.rigs[0][k] = k + 1;
    });
    next.nextId = cards.length + 1;
    const ss = seasonStartOf(n);
    Object.assign(next, { season: n, seasonStart: ss, born: ss, last: t, lastClaim: t });
    return next;
  };

  for (const tx of txs) {
    const t = tx.time;
    const n = seasonAt(t);
    const step = { tx, func: tx.func, t, applied: 0, skipped: [], rolled: false };
    steps.push(step);
    if (n === 0) {
      problems.push(`block ${tx.height}: ${tx.func} before season 1 started (the realm refuses it)`);
      continue;
    }
    if (tx.func === 'Join') {
      if (!p) {
        const st = E.newState(t);
        st.season = n;
        st.seasonStart = seasonStartOf(n);
        p = { lastCollect: t, collects: 0 };
        save(st);
        step.event = 'Join';
      } else if (p.season < n) {
        const st = rollover(n, t);
        p.lastCollect = t;
        save(st);
        step.rolled = true;
      } // else: the realm only returns the state
    } else {
      if (!p) {
        problems.push(`block ${tx.height}: Collect before Join (the realm refuses it)`);
        continue;
      }
      let acts;
      try {
        acts = parseLog(tx.log ?? '', p.lastCollect, t);
      } catch (e) {
        problems.push(`block ${tx.height}: the realm would reject this log (${e.message})`);
        continue;
      }
      let st = clone(p.farm);
      const end = seasonStartOf(p.season) + SEASON_MS;
      const over = t >= end;
      for (const a of acts) {
        let err = a.err;
        if (!err && a.raw >= end) err = ERR.afterSeason;
        else if (!err && over) err = ERR.seasonEnded;
        if (!err) {
          try {
            applyAction(st, a);
            step.applied++;
            continue;
          } catch (e) {
            err = e instanceof TypeError ? 'refused by the economy (invalid argument)' : e.message;
          }
        }
        step.skipped.push({ i: a.line, err });
      }
      if (over) {
        st = rollover(n, t);
        step.rolled = true;
      }
      E.claim(st, t);
      p.lastCollect = t;
      p.collects++;
      save(st);
      step.event = 'Collect';
    }
    step.season = p.season;
    step.projection = p.proj;
  }
  return { player: p, steps, problems };
}

// ---------- comparison ----------
const isNum = (x) => typeof x === 'number';
function numEq(a, b) {
  if (a === b) return true;
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= REL_TOL * Math.max(1, Math.abs(a), Math.abs(b));
}
// Field-by-field diff of two JSON values: [{ path, mine, realm }]. Counts the floats that only match
// within the tolerance in stats.approx.
function diff(mine, realm, path, out, stats) {
  if (isNum(mine) && isNum(realm)) {
    stats.fields++;
    if (!numEq(mine, realm)) out.push({ path, mine, realm });
    else if (mine !== realm) stats.approx++;
    return out;
  }
  if (Array.isArray(mine) && Array.isArray(realm)) {
    if (mine.length !== realm.length) out.push({ path: path + '.length', mine: mine.length, realm: realm.length });
    for (let i = 0; i < Math.min(mine.length, realm.length); i++) diff(mine[i], realm[i], `${path}[${i}]`, out, stats);
    return out;
  }
  if (mine && realm && typeof mine === 'object' && typeof realm === 'object') {
    for (const k of new Set([...Object.keys(mine), ...Object.keys(realm)])) {
      if (!(k in mine) || !(k in realm)) out.push({ path: `${path}.${k}`, mine: mine[k], realm: realm[k] });
      else diff(mine[k], realm[k], `${path}.${k}`, out, stats);
    }
    return out;
  }
  stats.fields++;
  if (mine !== realm) out.push({ path, mine, realm });
  return out;
}

// Compares a replay with the realm's answers. realm: { state, playerSeason, currentSeason }. Returns
// { diffs, stats, notes }.
export function compare(rep, realm) {
  const diffs = [];
  const stats = { fields: 0, approx: 0 };
  const notes = [];
  for (const pr of rep.problems) diffs.push({ path: 'replay', mine: pr, realm: '' });
  // per transaction: the realm's own Join/Collect events
  rep.steps.forEach((s, k) => {
    const ev = s.event && s.tx.events?.[s.event]?.shift();
    if (!s.event) return;
    if (!ev) {
      notes.push(`tx ${k + 1} (block ${s.tx.height}): no ${s.event} event in the indexer, not compared`);
      return;
    }
    const mine = { season: s.season, projection: s.projection };
    const theirs = { season: Number(ev.season), projection: Number(ev.projection) };
    if (s.event === 'Collect') {
      Object.assign(mine, { applied: s.applied, skipped: s.skipped.length });
      Object.assign(theirs, { applied: Number(ev.applied), skipped: Number(ev.skipped) });
    }
    diff(mine, theirs, `tx${k + 1}@${s.tx.height}.${s.event}`, diffs, stats);
  });
  const p = rep.player;
  if (!p) {
    diff(null, realm.state, 'State', diffs, stats);
    diff(null, realm.playerSeason, 'PlayerSeason', diffs, stats);
    return { diffs, stats, notes };
  }
  diff(p.farm, realm.state, 'State', diffs, stats);
  if (realm.playerSeason) {
    const mine = {
      season: p.season,
      projection: p.proj,
      badge: E.badgeOf(p.proj)?.name ?? '',
      final: p.season < realm.currentSeason,
    };
    const theirs = Object.fromEntries(Object.keys(mine).map((k) => [k, realm.playerSeason[k]]));
    diff(mine, theirs, 'PlayerSeason', diffs, stats);
    notes.push('PlayerSeason players/ahead/tied need every player of the season: not compared');
  } else diff(p.proj, null, 'PlayerSeason', diffs, stats);
  return { diffs, stats, notes };
}

// ---------- network ----------
async function postJSON(url, body, ms = 30000) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(ms),
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

// The player's successful transactions with an event of the realm naming them (Join, Collect,
// SeasonEnd), oldest first. Same query shape as chain.js's leaderboard, narrowed to one player.
async function playerTxs(indexer, pkg, addr) {
  const query = `{ getTransactions(where: { success: { eq: true }, response: { events: { GnoEvent: { pkg_path: { eq: ${JSON.stringify(pkg)} }, attrs: { key: { eq: "player" }, value: { eq: ${JSON.stringify(addr)} } } } } } }, order: { heightAndIndex: ASC }) { block_height index hash messages { value { ... on MsgCall { caller pkg_path func args } } } response { events { ... on GnoEvent { type pkg_path attrs { key value } } } } } }`;
  const j = await postJSON(indexer, { query }, 60000);
  if (!j?.data || j.errors) throw new Error('indexer: ' + (j?.errors?.[0]?.message ?? 'no data'));
  const out = [];
  for (const tx of j.data.getTransactions ?? []) {
    const events = { Join: [], Collect: [] };
    for (const ev of tx?.response?.events ?? []) {
      if (ev?.pkg_path !== pkg || !(ev.type in events)) continue;
      const a = Object.fromEntries((ev.attrs ?? []).map((x) => [x.key, x.value]));
      if (a.player === addr) events[ev.type].push(a);
    }
    for (const m of tx.messages ?? []) {
      const v = m?.value ?? {};
      if (v.pkg_path !== pkg || v.caller !== addr || (v.func !== 'Join' && v.func !== 'Collect')) continue;
      out.push({ height: tx.block_height, index: tx.index, hash: tx.hash, func: v.func, log: v.func === 'Collect' ? v.args?.[0] ?? '' : null, events });
    }
  }
  return out;
}

// Block time (ms) as the realm sees it, from the RPC's block header.
async function blockTime(rpc, height) {
  const j = await postJSON(rpc, { jsonrpc: '2.0', id: 1, method: 'block', params: { height: String(height) } });
  const h = j?.result?.block?.header;
  if (!h?.time) throw new Error(`rpc: no block ${height}`);
  if (h.chain_id && h.chain_id !== CHAIN_ID) throw new Error(`rpc is on ${h.chain_id}, not ${CHAIN_ID}`);
  const m = /^(.*T\d\d:\d\d:\d\d)(\.\d+)?Z$/.exec(h.time);
  if (!m) throw new Error(`rpc: bad block time ${h.time}`);
  const ms = Date.parse(m[1] + 'Z') + Math.floor(Number(`0${m[2] ?? ''}`) * 1000);
  return Math.floor(ms / BLOCK_TIME_RES) * BLOCK_TIME_RES;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

// ---------- output ----------
const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const show = (x) => (x === undefined ? '(missing)' : JSON.stringify(x));
const fmt = (x) => (isNum(x) ? x.toLocaleString('en-US', { maximumFractionDigits: 2 }) : String(x));

function printSummary(p) {
  const st = p.farm;
  const cards = Object.values(st.cards);
  const rows = [
    ['season', p.season],
    ['projection (season score)', p.proj],
    ['badge', E.badgeOf(p.proj)?.name ?? 'none'],
    ['value', st.value],
    ['mined (BLK)', st.mined],
    ['wallet (BLK)', st.wallet],
    ['room', E.ROOMS[st.room]?.name ?? st.room],
    ['rigs / cards', `${st.rigs.length} / ${cards.length}`],
    ['monitoring', `${E.WATCH[st.watch]} h`],
  ];
  console.log('\nReplayed farm:');
  for (const [k, v] of rows) console.log(`  ${k.padEnd(26)} ${fmt(v)}`);
}

function printResult({ diffs, stats, notes }) {
  for (const n of notes) console.log('  note: ' + n);
  if (!diffs.length) {
    const approx = stats.approx ? `, ${stats.approx} float(s) within ${REL_TOL} relative, the rest bit-exact` : ', all bit-exact';
    console.log(`\nMATCH: ${stats.fields} compared values agree${approx}.`);
    return 0;
  }
  console.log(`\nMISMATCH: ${diffs.length} of ${stats.fields} compared values differ:`);
  console.log(`  ${'field'.padEnd(34)} ${'replay'.padEnd(24)} realm`);
  for (const d of diffs) console.log(`  ${d.path.padEnd(34)} ${show(d.mine).padEnd(24)} ${show(d.realm)}`);
  return 1;
}

// ---------- main ----------
function usage(code) {
  console.log(`Usage: node tools/verify-player.mjs <g1address> [realmPkgPath] [options]
       node tools/verify-player.mjs --self-test

Replays a player's Join/Collect transactions with web/miner/economy.js and compares the result
with the farm and season result the realm stores. Read-only: no keys, no transactions.

  realmPkgPath    default ${DEFAULTS.pkg} (mainnet: ${NETWORKS.mainnet.pkg})
  --network NAME  onyx (default) or mainnet: sets the realm, RPC and indexer below
  --indexer URL   tx-indexer GraphQL (default ${DEFAULTS.indexer})
  --rpc URL       RPC node (default ${DEFAULTS.rpc})
  -v, --verbose   print every transaction and its replay
  --self-test     offline check of the decode + replay path on recorded vectors

Exit code: 0 match or nothing to verify, 1 mismatch, 2 could not verify.`);
  process.exit(code);
}

function parseArgs(argv) {
  const o = { indexer: DEFAULTS.indexer, rpc: DEFAULTS.rpc, pkg: DEFAULTS.pkg, verbose: false, selfTest: false, addr: null };
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      const v = argv[++i];
      if (!v || !/^https?:\/\//.test(v)) usage(2);
      return v;
    };
    if (a === '--network') {
      const n = NETWORKS[argv[++i]];
      if (!n) usage(2);
      Object.assign(o, { indexer: n.indexer, rpc: n.rpc, pkg: n.pkg });
      CHAIN_ID = n.chainId;
    } else if (a === '--indexer') o.indexer = val();
    else if (a === '--rpc') o.rpc = val();
    else if (a === '-v' || a === '--verbose') o.verbose = true;
    else if (a === '--self-test') o.selfTest = true;
    else if (a === '-h' || a === '--help') usage(0);
    else if (a.startsWith('-')) usage(2);
    else pos.push(a);
  }
  if (o.selfTest) return o;
  if (pos.length < 1 || pos.length > 2) usage(2);
  o.addr = pos[0];
  if (pos[1]) o.pkg = pos[1];
  if (!/^g1[02-9ac-hj-np-z]{38}$/.test(o.addr)) {
    console.error(`Not a g1 address: ${o.addr}`);
    process.exit(2);
  }
  if (!/^gno\.land\/r\/[\w/.-]+$/.test(o.pkg)) {
    console.error(`Not a realm package path: ${o.pkg}`);
    process.exit(2);
  }
  return o;
}

async function verify(o) {
  Object.assign(CHAIN, { rpc: o.rpc, pkg: o.pkg }); // chain.js's readers use these
  console.log(`Coblyn player check (read-only)
  player   ${o.addr}
  realm    ${o.pkg}
  rpc      ${o.rpc}
  indexer  ${o.indexer}`);

  const sea = await readSeason();
  if (!sea) throw new Error('could not read Season() from the realm: wrong package path, or the RPC is unreachable');
  console.log(`  season   ${sea.season ? `${sea.season}, day ${sea.day}, ends ${iso(sea.seasonEnd)}` : 'not started'}; rules ${sea.rules}; ${sea.players} player(s)${sea.halted ? '; HALTED' : ''}`);
  if (sea.rules !== 2) console.log(`  warning: this script replays rules version 2; the realm reports ${sea.rules}`);
  if (!sea.start || !sea.season) {
    console.log(`\nSeason 1 has not started yet${sea.start ? ` (it starts ${iso(sea.start)})` : ''}: no player can have a farm. Nothing to verify.`);
    return 0;
  }

  const txs = await playerTxs(o.indexer, o.pkg, o.addr);
  const [stateRaw, psRaw] = await Promise.all([readState(o.addr), readPlayerSeason(o.addr)]);
  const realm = { state: stateRaw, playerSeason: psRaw, currentSeason: sea.season };
  const joins = txs.filter((x) => x.func === 'Join').length;
  const collects = txs.filter((x) => x.func === 'Collect');
  console.log(`\nIndexer: ${txs.length} transaction(s): ${joins} Join, ${collects.length} Collect (${collects.filter((x) => x.log).length} with actions)`);
  if (!txs.length) {
    if (!stateRaw && !psRaw) {
      console.log('This address has not joined the realm: no Join or Collect, and the realm has no farm for it. Nothing to verify.');
      return 0;
    }
    console.log('The realm has a farm for this address but the indexer returned no transaction: is the indexer synced?');
    return printResult(compare(replay([], sea.start), realm));
  }
  if (!collects.length) console.log('No Collect yet: only the Join is replayed.');

  const times = await mapLimit(txs, 6, (tx) => blockTime(o.rpc, tx.height));
  txs.forEach((tx, i) => (tx.time = times[i]));
  const rep = replay(txs, sea.start);
  if (o.verbose) {
    console.log('\nReplay:');
    rep.steps.forEach((s, k) => {
      const lines = s.func === 'Collect' ? (s.tx.log ? s.tx.log.split('\n').filter(Boolean).length : 0) : 0;
      const what = s.func === 'Collect' ? `${lines} line(s): ${s.applied} applied, ${s.skipped.length} skipped` : s.rolled ? 'season rollover' : 'farm created';
      console.log(`  ${String(k + 1).padStart(3)}  block ${s.tx.height}  ${iso(s.t)}  ${s.func.padEnd(7)}  ${what}  → season ${s.season}, projection ${s.projection}`);
      for (const x of s.skipped) console.log(`         skipped line ${x.i}: ${x.err}`);
      if (s.tx.log) for (const l of s.tx.log.split('\n').filter(Boolean)) console.log(`         | ${l.length > 100 ? l.slice(0, 100) + '…' : l}`);
    });
  }
  if (rep.player) printSummary(rep.player);
  console.log('\nComparing with the realm (State, PlayerSeason, and every Join/Collect event):');
  return printResult(compare(rep, realm));
}

// ---------- self-test (no network) ----------
// 1) A recorded vector: player g1nelq24z8gwzmusc82fhacxpe9s785s68l8l2ap on the rehearsal realm
//    gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyntest/miner/v2 (Onyx), read on 2026-12-02:
//    its 8 transactions (block times at the realm's resolution, logs, the realm's events) and the
//    State and PlayerSeason the realm returned afterwards.
const RECORDED = {
  start: 1795779453000,
  currentSeason: 1,
  txs: [
    [1450030, 1795779605000, 'Join', null, 1, 134],
    [1450039, 1795779639000, 'Collect', '', 1, 134, 0, 0],
    [1450729, 1795782083000, 'Collect', '1795779649791|o|1', 1, 283, 1, 0],
    [1451622, 1795785233000, 'Collect', '', 1, 302, 0, 0],
    [1451650, 1795785332000, 'Collect', '1795785253697|o|0', 1, 436, 1, 0],
    [1451778, 1795785784000, 'Collect', '', 1, 440, 0, 0],
    [1506366, 1795978456000, 'Collect', '', 1, 780, 0, 0],
    [1534325, 1796077608000, 'Collect', '', 1, 1085, 0, 0],
  ],
  state: {"v":3,"wallet":739.8050457492379,"pool":0,"last":1796077608000,"lastClaim":1796077608000,"seasonStart":1795779453000,"room":0,"rigs":[[1,2,3,null]],"cards":{"1":{"t":1,"oc":0},"2":{"t":1,"oc":0},"3":{"t":1,"oc":0}},"nextId":4,"watch":0,"mined":752.8050457492379,"value":780.2225913490354,"spentElec":349.32294993278526,"born":1795779605000,"season":1,"history":[],"offersBought":["0:1","0:0"]}, // prettier-ignore
  playerSeason: { season: 1, projection: 1085, badge: '', final: false, players: 1, ahead: 0, tied: 1 },
};
function recordedTxs() {
  return RECORDED.txs.map(([height, time, func, log, season, projection, applied, skipped]) => ({
    height,
    index: 0,
    time,
    func,
    log,
    events: {
      Join: func === 'Join' ? [{ season: String(season), projection: String(projection) }] : [],
      Collect: func === 'Collect' ? [{ season: String(season), projection: String(projection), applied: String(applied), skipped: String(skipped) }] : [],
    },
  }));
}

function selfTest() {
  let fails = 0;
  const check = (name, ok, extra = '') => {
    console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
    if (!ok) fails++;
  };

  // 1) recorded Onyx vector: decode → replay → compare with what the realm stored
  {
    const rep = replay(recordedTxs(), RECORDED.start);
    const r = compare(rep, { state: RECORDED.state, playerSeason: RECORDED.playerSeason, currentSeason: RECORDED.currentSeason });
    check('recorded Onyx player (coblyntest realm, 8 txs) matches the realm', !r.diffs.length, r.diffs.map((d) => `${d.path}: ${show(d.mine)} vs ${show(d.realm)}`).join('; '));
    // a tampered log must be caught
    const bad = recordedTxs();
    bad[2].log = '1795779649791|o|0';
    const r2 = compare(replay(bad, RECORDED.start), { state: RECORDED.state, playerSeason: RECORDED.playerSeason, currentSeason: 1 });
    check('a tampered Collect log is reported as a mismatch', r2.diffs.length > 0, `${r2.diffs.length} diffs`);
  }

  // 2) log decoding: every op, id ranges as chain.js packs them, and the realm's skip rules
  {
    const t0 = Date.UTC(2026, 0, 1, 12);
    const log = [
      { ts: t0 + 1000, op: 'b', args: '1,0' },
      { ts: t0 + 2000, op: 'C', args: '1;2;3;4;7' },
      { ts: t0 + 3000, op: 'w', args: '0,4,1' },
      { ts: t0 + 2500, op: 'r', args: '' }, // out of order
      { ts: t0 - 5, op: 'm', args: '' }, // before the last Collect
      { ts: t0 + 4000, op: 'u', args: '' },
    ];
    const text = encodeLog(log);
    check('chain.js packs card id runs as ranges', text.split('\n')[1] === `${t0 + 2000}|C|1-4;7`, JSON.stringify(text.split('\n')[1]));
    const acts = parseLog(text + '\n', t0, t0 + 10000);
    check('decoded ids expand ranges', JSON.stringify(acts[1].ids) === '[1,2,3,4,7]');
    check('decoded args', JSON.stringify(acts.map((a) => a.op + a.x.join(','))) === JSON.stringify(['b1,0,0', 'C0,0,0', 'w0,4,1', 'r0,0,0', 'm0,0,0', 'u0,0,0']));
    check('skip rules', JSON.stringify(acts.map((a) => a.err)) === JSON.stringify(['', '', '', ERR.outOfOrder, ERR.beforeCollect, '']));
    const late = parseLog(`${t0 + 60000}|r|`, t0, t0 + 1000);
    check('a timestamp up to MaxAhead is clamped to block time', late[0].ts === t0 + 1000 && late[0].raw === t0 + 60000);
    const old = parseLog(`${t0 + 1}|r|`, t0, t0 + MAX_BACKDATE + 2);
    check('a line older than MaxBackdate is skipped', old[0].err === ERR.tooOld);
    let threw = '';
    try {
      parseLog(`${t0 + 1}|K|`, t0, t0 + 2);
    } catch (e) {
      threw = e.message;
    }
    check('a claim line is rejected like the realm does', /claims cannot be logged/.test(threw));
  }

  // 3) replay of a synthetic history equals driving economy.js directly
  {
    const start = Date.UTC(2026, 0, 1);
    const HOUR = 3600000;
    const join = start + 2 * HOUR;
    const t1 = join + 30 * HOUR;
    const t2 = t1 + 20 * HOUR;
    const logs = [
      [{ ts: join + HOUR, op: 'b', args: '99,0' }, { ts: join + 2 * HOUR, op: 'b', args: '1,0' }],
      [
        { ts: t1 + HOUR, op: 'b', args: '1,0' },
        { ts: t1 + 2 * HOUR, op: 'C', args: '1;2;3' },
        { ts: t1 + 3 * HOUR, op: 's', args: '2' },
        { ts: t1 + 4 * HOUR, op: 'c', args: '1' },
      ],
    ];
    const txs = [
      { height: 1, time: join, func: 'Join', log: null, events: {} },
      { height: 2, time: t1, func: 'Collect', log: encodeLog(logs[0]), events: {} },
      { height: 3, time: t2, func: 'Collect', log: encodeLog(logs[1]), events: {} },
    ];
    const rep = replay(txs, start);
    // the same by hand
    const st = E.newState(join);
    st.seasonStart = start;
    let ok = 0;
    const tryDo = (fn) => {
      try {
        fn();
        ok++;
      } catch {
        /* skipped line */
      }
    };
    tryDo(() => E.buyCard(st, 99, join + HOUR));
    tryDo(() => E.buyCard(st, 1, join + 2 * HOUR));
    E.claim(st, t1);
    tryDo(() => E.buyCard(st, 1, t1 + HOUR));
    tryDo(() => E.ocMany(st, [1, 2, 3], t1 + 2 * HOUR));
    tryDo(() => E.sellCard(st, 2, t1 + 3 * HOUR));
    tryDo(() => E.overclock(st, 1, t1 + 4 * HOUR));
    E.claim(st, t2);
    const r = compare(rep, { state: st, playerSeason: null, currentSeason: 1 });
    const d = r.diffs.filter((x) => x.path !== 'PlayerSeason');
    const applied = rep.steps[1].applied + rep.steps[2].applied;
    check('synthetic replay equals direct economy calls', !d.length && applied === ok && applied >= 3, `${applied} lines applied, ${d.map((x) => x.path).join(', ')}`);
    check('an invalid model is skipped, not fatal', rep.steps[1].skipped.some((x) => x.i === 0), JSON.stringify(rep.steps[1].skipped));
  }

  console.log(fails ? `\n${fails} check(s) FAILED` : '\nSelf-test passed.');
  return fails ? 1 : 0;
}

const opts = parseArgs(process.argv.slice(2));
if (opts.selfTest) process.exit(selfTest());
verify(opts).then(
  (code) => process.exit(code),
  (e) => {
    console.error(`\nCould not verify: ${e.message}`);
    process.exit(2);
  },
);
