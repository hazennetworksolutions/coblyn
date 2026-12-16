// The player check shared by tools/verify-player.mjs (Node) and the /verify/ page (browser): decode a
// player's Collect logs, replay their Join and Collect transactions with economy.js exactly as the realm
// does, and compare the result with what the realm stores. Read-only: it never signs or sends anything.
//
// The replay follows realms/r/miner/v2/miner.gno and season.gno: Join creates the farm at block time,
// Collect parses the log ("ts|op|args" lines), skips lines the realm skips (dated before the last
// Collect, out of order, too old, after the season), applies the rest with the economy, then claims at
// block time; the first Join/Collect after the farm's season ended rolls the farm over.
import * as E from './economy.js?v=4';

// The two deployments: the Onyx testnet (Alpha Season) and Gno.land mainnet (--network mainnet).
export const NETWORKS = {
  onyx: {
    chainId: 'onyx-1',
    pkg: 'gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2', // the main realm
    rpc: 'https://gnoland-onyx-rpc.hazennetworksolutions.com',
    indexer: 'https://indexer.onyx.testnets.gno.land/graphql/query',
  },
  mainnet: {
    chainId: 'gnoland-1',
    pkg: 'gno.land/r/nym-coblyn000/coblyn/miner/v2',
    rpc: 'https://rpc.gno.land',
    rpcs: ['https://gnoland-mainnet-rpc.hazennetworksolutions.com', 'https://rpc.gno.land'], // the web page: ours first, Gno's public one as the fallback
    indexer: 'https://indexer.gno.land/graphql/query',
  },
};

// ---------- the realm's rules (realms/r/miner/v2/miner.gno) ----------
const DAY = 24 * 3600 * 1000;
const SEASON_MS = E.NET.seasonDays * DAY;
const MAX_LOG_LINES = 500;
const MAX_LOG_BYTES = 20000;
const MAX_CARD_IDS = 1000;
const MAX_LOG_CARD_IDS = 2000;
export const MAX_AHEAD = 120000;
export const MAX_BACKDATE = 72 * 3600 * 1000;
export const ERR = {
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
export const REL_TOL = 1e-9;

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
export async function playerTxs(indexer, pkg, addr) {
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

// Block time (ms) as the realm sees it, from the RPC's block header. rpc: one URL or a list tried in order
// (the next one when a node does not answer). chainId: the header must name it.
export async function blockTime(rpc, height, chainId) {
  const urls = Array.isArray(rpc) ? rpc : [rpc];
  let j;
  let err;
  for (const url of urls) {
    try {
      j = await postJSON(url, { jsonrpc: '2.0', id: 1, method: 'block', params: { height: String(height) } }, 15000);
      break;
    } catch (e) {
      err = e;
    }
  }
  if (!j) throw err;
  const h = j?.result?.block?.header;
  if (!h?.time) throw new Error(`rpc: no block ${height}`);
  if (chainId && h.chain_id && h.chain_id !== chainId) throw new Error(`rpc is on ${h.chain_id}, not ${chainId}`);
  const m = /^(.*T\d\d:\d\d:\d\d)(\.\d+)?Z$/.exec(h.time);
  if (!m) throw new Error(`rpc: bad block time ${h.time}`);
  const ms = Date.parse(m[1] + 'Z') + Math.floor(Number(`0${m[2] ?? ''}`) * 1000);
  return Math.floor(ms / BLOCK_TIME_RES) * BLOCK_TIME_RES;
}

export async function mapLimit(items, limit, fn) {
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

