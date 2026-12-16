// Verify a player's season yourself: read their Join and Collect transactions from a tx indexer,
// replay them with the browser economy (web/miner/economy.js) exactly as the realm does, then compare
// the result with what the realm stores (State and PlayerSeason, read through an RPC node).
// Read-only: it never signs or sends anything and needs no keys. Node 20+, no dependencies.
//
// Usage: node tools/verify-player.mjs <g1address> [realmPkgPath] [--indexer URL] [--rpc URL] [-v]
//        node tools/verify-player.mjs --self-test
// Exit code: 0 match (or nothing to verify yet), 1 mismatch, 2 could not verify (bad input, network).
//
// The replay and the comparison live in web/miner/verify-core.js, shared with the site's /verify/ page.
import * as E from '../web/miner/economy.js';
import { CHAIN, season as readSeason, state as readState, playerSeason as readPlayerSeason, encodeLog } from '../web/miner/chain.js';
import { NETWORKS, ERR, MAX_BACKDATE, REL_TOL, parseLog, replay, compare, playerTxs, blockTime, mapLimit } from '../web/miner/verify-core.js';

const DEFAULTS = NETWORKS.onyx;
let CHAIN_ID = DEFAULTS.chainId;

// ---------- output ----------
const isNum = (x) => typeof x === 'number';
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

  const times = await mapLimit(txs, 6, (tx) => blockTime(o.rpc, tx.height, CHAIN_ID));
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
