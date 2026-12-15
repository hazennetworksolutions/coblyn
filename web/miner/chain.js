// Gno.land link for Miner: read the canonical state from the realm (vm/qeval on our own Onyx RPC)
// and send Collect transactions with Adena. The realm replays the logged actions with the same
// economy (p/…/coblyn/miner/v2), so season values and badges are verified on chain.
// Until the realm is deployed every call fails softly and the game stays in guest mode.

export const CHAIN = {
  chainId: 'onyx-1',
  rpc: 'https://gnoland-onyx-rpc.hazennetworksolutions.com',
  web: 'https://onyx.testnets.gno.land', // gnoweb: the realm's Render pages
  // tx-indexer GraphQL for the leaderboard (who played): Gno's public Onyx indexer (it allows browser
  // requests; ours does not). The realm keeps no player list per season, the Join/Collect events do.
  indexer: 'https://indexer.onyx.testnets.gno.land/graphql/query',
  pkg: 'gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2',
  // Gas per Collect is estimated from the log and the farm size, calibrated on local gno chains (gnodev
  // v1.7.0, 2026-11-16; v1.8.0, the version of Onyx, 2026-11-19, within 1%): an 80-card farm's daily
  // Collect (10 actions) used 39.1M, an empty Collect 24.2M (1 card: 15.9M), a Join 15.5M. About 13M of every transaction is the chain loading the
  // packages and objects from its store. The fee is gasWanted × the chain's current gas price
  // (auth/gasprice, dynamic; 1 ugnot per 1000 gas on Onyx on 2026-11-16) with a margin: the whole
  // gasWanted is paid by a wallet that takes it as given, so it stays close (×1.3) to what was measured;
  // Adena instead simulates and charges ~1.1 × the gas used (see expectedFee).
  gasFloor: 30000000,
  gasCap: 300000000,
  ugnotPerGas: 1 / 1000, // fallback when the price cannot be read
  feeMargin: 1.5, // the price can rise between reading it and the block
};
// Mainnet (gnoland-1): coblyn.xyz plays the mainnet season; testnet.coblyn.xyz keeps the Onyx season.
// The same build serves both; on localhost, ?chain=mainnet points it at mainnet.
export const MAINNET = (() => {
  try {
    const h = globalThis.location?.hostname;
    const q = new URLSearchParams(globalThis.location?.search ?? '');
    const local = h === 'localhost' || h === '127.0.0.1';
    if (h === 'coblyn.xyz' || h === 'www.coblyn.xyz' || (local && q.get('chain') === 'mainnet')) {
      Object.assign(CHAIN, {
        chainId: 'gnoland-1',
        // our mainnet RPC first (a node of our own, not a validator); Gno's public one if ours does not answer
        rpc: 'https://gnoland-mainnet-rpc.hazennetworksolutions.com',
        rpcFallback: 'https://rpc.gno.land',
        web: 'https://gno.land',
        indexer: 'https://indexer.gno.land/graphql/query',
        pkg: 'gno.land/r/nym-coblyn000/coblyn/miner/v2',
      });
      return true;
    }
  } catch { /* not a browser */ }
  return false;
})();
// Local rehearsal: on localhost only, ?chain=local&pkg=gno.land/r/… points the game at a local gnodev
// node (chain id dev). The live site never switches (its CSP would block the node anyway).
export const LOCAL = (() => {
  try {
    const h = globalThis.location?.hostname;
    const q = new URLSearchParams(globalThis.location?.search ?? '');
    const pkg = q.get('pkg') ?? '';
    if ((h === 'localhost' || h === '127.0.0.1') && q.get('chain') === 'local' && /^gno\.land\/r\/[\w/.-]+$/.test(pkg)) {
      Object.assign(CHAIN, { chainId: 'dev', rpc: 'http://127.0.0.1:26657', web: 'http://127.0.0.1:8888', indexer: null, pkg });
      return true;
    }
  } catch { /* not a browser */ }
  return false;
})();
let livePrice = null; // ugnot per gas, read from the chain
// Current gas price from the chain, e.g. {"gas":"1000","price":"1ugnot"}; falls back to the default.
export async function gasPrice() {
  try {
    const j = JSON.parse(await abci('auth/gasprice', ''));
    const m = /^(\d+)ugnot$/.exec(j.price);
    if (m && Number(j.gas) > 0) livePrice = Number(m[1]) / Number(j.gas);
  } catch { /* keep the last known or the default */ }
  return livePrice ?? CHAIN.ugnotPerGas;
}
// Fee in ugnot for a transaction that asks for `gas` (the whole gasWanted is paid, used or not).
export const feeOf = (gas) => Math.max(1, Math.ceil(gas * (livePrice ?? CHAIN.ugnotPerGas) * CHAIN.feeMargin));
export const gnot = (ugnot) => ugnot / 1e6;
// Rough gas for replaying a log (with a 40% margin), so Collect can warn before a log grows too big.
// Gas of each logged op (replay, including the hours it settles); C adds OP_GAS_ID per card id.
const OP_GAS = { o: 3.6e6, w: 1.8e6, C: 1.2e6, b: 1.0e6, s: 0.8e6, r: 0.8e6, m: 0.8e6, u: 0.8e6, c: 0.6e6 };
const OP_GAS_ID = 6e4;
// Gas a Collect is expected to use (no margin).
function expectedGas(log, cards) {
  // the transaction, the package loads, decoding + encoding the farm and its season-end projection
  let g = 16e6 + cards * 1.2e5;
  for (const a of log) {
    g += OP_GAS[a.op] ?? 2.4e6;
    if (a.op === 'C') g += String(a.args ?? '').split(';').filter((x) => x !== '').length * OP_GAS_ID;
  }
  return g;
}
// gasWanted sent with a Collect: the expectation with a margin, so a wallet that takes it as given does
// not run out of gas.
export const estimateGas = (log, cards = 80) => Math.round(expectedGas(log, cards) * 1.3);
// The fee a player is shown, in ugnot. Adena simulates the transaction and asks for 1.1 × the gas it
// used at the chain's price (seen on a local chain, 2026-11-17: an empty Collect of a small farm used
// 16.1M gas and cost 17,746 ugnot), so the shown fee follows the expectation, not gasWanted.
export const expectedFee = (log, cards = 80) =>
  Math.max(1, Math.ceil(expectedGas(log, cards) * 1.1 * (livePrice ?? CHAIN.ugnotPerGas)));
// Collect is advised once a log needs about this much gas; above gasCap it would not fit in one tx.
export const GAS_SOON = 150000000;

const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));

// One JSON-RPC call; when the primary node does not answer (network error, timeout, HTTP error) the fallback
// node, if the network has one, gets the same request. An answer with an application error is final.
async function rpcCall(body) {
  const urls = CHAIN.rpcFallback ? [CHAIN.rpc, CHAIN.rpcFallback] : [CHAIN.rpc];
  let err;
  for (const [i, url] of urls.entries()) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(i < urls.length - 1 ? 8000 : 15000), // a stuck RPC must not freeze the game
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      err = e;
    }
  }
  throw err;
}

async function abci(path, data) {
  const j = await rpcCall(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'abci_query', params: { path, data: b64(data) } }));
  const base = j?.result?.response?.ResponseBase;
  if (!base) throw new Error('Could not read the RPC response');
  if (base.Error) throw new Error(base.Log || 'query error');
  return base.Data ? unb64(base.Data) : '';
}
const qeval = (expr) => abci('vm/qeval', `${CHAIN.pkg}.${expr}`);

// ("..." string) → the string
function parseString(raw) {
  const m = raw.match(/^\("((?:[^"\\]|\\.)*)" string\)/s);
  if (!m) throw new Error('Unexpected response: ' + raw.slice(0, 80));
  return JSON.parse(`"${m[1]}"`);
}

// The realm's page on gnoweb (Render): the season, or one player's farm and history.
export const webUrl = (addr = '') => `${CHAIN.web}/${CHAIN.pkg.replace(/^gno\.land\//, '')}${addr ? `:${addr}` : ''}`;

// Test GNOT for Onyx (the Faucet Hub lists the onyx-1 faucet); mainnet GNOT has no faucet.
export const FAUCET = MAINNET ? null : 'https://faucet.gno.land';
// Join needs about 0.6 GNOT: the farm's storage deposit (~5.4 KB at 100 ugnot per byte for the first player
// of a season, refunded when the farm shrinks) and the fee, with a margin.
export const JOIN_NEED = 600000;
// The address's GNOT balance in ugnot (0 for an account the chain has never seen).
export async function balance(addr) {
  const m = (await abci(`bank/balances/${addr}`, '')).match(/(\d+)ugnot/);
  return m ? Number(m[1]) : 0;
}
// An error from Adena or the chain about missing funds.
export const lowFunds = (e) => /insufficient (funds|coins|fee)|not enough|InsufficientFunds|InsufficientCoins/i.test(String(e?.message ?? e));

// Is the realm live? Returns the season info or null.
export async function season() {
  try {
    return JSON.parse(parseString(await qeval('Season()')));
  } catch {
    return null;
  }
}

// The player's canonical state, or null if the player has never collected on chain.
export async function state(addr) {
  const raw = parseString(await qeval(`State(address("${addr}"))`));
  return raw ? JSON.parse(raw) : null;
}

// The player's season result as the realm sees it: {"season","projection","badge","final"}; projection is
// the season score if the player does nothing more (rigs stop when the monitoring window ends), so it is
// the final result unless they collect again. null if the address has not joined.
export async function playerSeason(addr) {
  const raw = parseString(await qeval(`PlayerSeason(address("${addr}"))`));
  return raw ? JSON.parse(raw) : null;
}

// Season n's results: players, Diamond and Sapphire cutoffs (see SeasonResult in the realm). null on error.
export async function seasonResult(n) {
  try {
    return JSON.parse(parseString(await qeval(`SeasonResult(${Math.floor(n)})`)));
  } catch {
    return null;
  }
}

// The address's Gno.land user name (r/sys/users), or '' if it has none.
const names = new Map();
export async function userName(addr) {
  if (names.has(addr)) return names.get(addr);
  let name = '';
  try {
    const raw = await abci('vm/qeval', `gno.land/r/sys/users.ResolveAddress(address("${addr}"))`);
    name = raw.match(/\("([a-z0-9_]{1,64})" string\)/)?.[1] ?? '';
  } catch { /* no name */ }
  names.set(addr, name);
  return name;
}

// Leaderboard of season n from the realm's Join and Collect events: each player's latest projection
// (the realm's season result if they do nothing more), best first. Returns [{ addr, projection }] or
// throws when the indexer cannot be reached.
export async function leaderboard(n) {
  if (!CHAIN.indexer) throw new Error('No indexer on this chain');
  const query = `{ getTransactions(where: { success: { eq: true }, response: { events: { GnoEvent: { pkg_path: { eq: ${JSON.stringify(CHAIN.pkg)} } } } } }, order: { heightAndIndex: DESC }) { block_height index response { events { ... on GnoEvent { type pkg_path attrs { key value } } } } } }`;
  const res = await fetch(CHAIN.indexer, {
    signal: AbortSignal.timeout(20000),
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const j = await res.json();
  if (!j?.data || j.errors) throw new Error('Could not read the indexer');
  const txs = j.data.getTransactions ?? []; // null when nothing matches
  const latest = new Map(); // address -> projection of its most recent Join/Collect in season n
  for (const tx of txs) { // newest first
    for (const ev of tx?.response?.events ?? []) {
      if (ev?.pkg_path !== CHAIN.pkg || (ev.type !== 'Join' && ev.type !== 'Collect')) continue;
      const a = Object.fromEntries((ev.attrs ?? []).map((x) => [x.key, x.value]));
      if (Number(a.season) !== n || !a.player || latest.has(a.player)) continue;
      latest.set(a.player, Number(a.projection) || 0);
    }
  }
  return [...latest].map(([addr, projection]) => ({ addr, projection })).sort((x, y) => y.projection - x.projection);
}

export const hasAdena = () => typeof window !== 'undefined' && !!window.adena;

// The player declined in the wallet (nothing was sent).
export const declined = (e) => /reject|denied|cancel/i.test(String(e?.message || e || ''));

// Calls read() until it returns something (an error counts as nothing yet), at most `tries` times,
// 1.5 s apart: the node the game reads from can be a few blocks behind the wallet's node.
export async function waitFor(read, tries = 20) {
  for (let i = 0; i < tries; i++) {
    const r = await read().catch(() => null);
    if (r) return r;
    if (i + 1 < tries) await new Promise((ok) => setTimeout(ok, 1500));
  }
  return null;
}

export async function connect() {
  const a = window.adena;
  await a.AddEstablish('Coblyn');
  const acc = await a.GetAccount();
  if (acc?.status !== 'success') throw new Error(acc?.message || 'Could not read the account');
  const net = acc.data?.chainId;
  if (net && net !== CHAIN.chainId) throw new Error(`Adena is on ${net}; switch it to ${CHAIN.chainId}`);
  return acc.data.address;
}

// Action log entries {ts, op, args} → the realm's text format: one action per line, "ts|op|args".
// Card ids of a bulk-overclock (C) line: runs of 3 or more consecutive ascending ids go as a-b, which
// the realm expands in place. A whole rig or farm is mostly such runs, so the transaction stays small
// and cheap to parse.
export function packIds(ids) {
  const out = [];
  for (let i = 0; i < ids.length; ) {
    let j = i;
    while (j + 1 < ids.length && ids[j + 1] === ids[j] + 1) j++;
    if (j - i >= 2) {
      out.push(`${ids[i]}-${ids[j]}`);
      i = j + 1;
    } else {
      out.push(String(ids[i]));
      i++;
    }
  }
  return out.join(';');
}
const packArgs = (op, args) =>
  op === 'C' ? packIds(String(args ?? '').split(';').filter((x) => x !== '').map(Number)) : args ?? '';
export const encodeLine = (ts, op, args) => `${Math.round(ts)}|${op}|${packArgs(op, args)}`;
export function encodeLog(log) {
  return log.map((a) => encodeLine(a.ts, a.op, a.args)).join('\n');
}

export const WALLET_WAIT = 120000;
async function call(addr, func, args, gas = CHAIN.gasFloor) {
  const gasWanted = Math.min(CHAIN.gasCap, Math.max(CHAIN.gasFloor, gas));
  await gasPrice();
  // Adena may never answer (for example when its own simulation of the transaction fails), so the
  // game stops waiting after WALLET_WAIT ms; the caller then checks the chain.
  let timer;
  const r = await Promise.race([
    window.adena.DoContract({
      messages: [{ type: '/vm.m_call', value: { caller: addr, send: '', pkg_path: CHAIN.pkg, func, args } }],
      gasFee: feeOf(gasWanted),
      gasWanted,
    }),
    new Promise((_, no) => {
      timer = setTimeout(() => no(new Error('No answer from Adena: check the wallet, then try again')), WALLET_WAIT);
    }),
  ]).finally(() => clearTimeout(timer));
  if (r?.status !== 'success') throw new Error(r?.message || 'Transaction was not sent');
  return r.data;
}

// Join: the realm creates the farm at block time (so nobody can backdate a start).
export const join = (addr) => call(addr, 'Join', []);

// Collect on chain: the realm replays the log, then collects at block time.
export const collect = (addr, log, cards) => call(addr, 'Collect', [encodeLog(log)], estimateGas(log, cards));
// The JSON object a realm call returned (the first one holding `key`), read from the wallet's answer
// if it carries the result (plain, quoted Gno string or base64); null when it cannot be read.
export function resultOf(res, key) {
  const seen = new Set();
  const re = new RegExp(`\\{[^{}]*\\\\?"${key}\\\\?"[\\s\\S]*\\}`);
  const look = (v, depth) => {
    if (v == null || depth > 4 || seen.has(v)) return null;
    if (typeof v === 'string') {
      for (const s of [v, (() => { try { return unb64(v); } catch { return ''; } })()]) {
        const m = s.match(re);
        if (!m) continue;
        try {
          const j = JSON.parse(m[0].includes('\\"') ? JSON.parse(`"${m[0]}"`) : m[0]);
          if (j && key in j) return j;
        } catch { /* not the result */ }
      }
      return null;
    }
    if (typeof v === 'object') {
      seen.add(v);
      for (const k of Object.keys(v)) {
        const n = look(v[k], depth + 1);
        if (n != null) return n;
      }
    }
    return null;
  };
  return look(res, 0);
}
// How many log lines the realm skipped (stale, out of order, too old, after the season); 0 if unknown.
export const skippedOf = (res) => resultOf(res, 'skipped')?.skipped?.length ?? 0;


// The realm accepts at most 500 lines and 2000 card ids (ranges expanded) per Collect, but gas runs out
// long before that.
export const MAX_LOG = 500;
export const MAX_LOG_IDS = 2000;
export const logIds = (log) => log.reduce((n, a) => n + (a.op === 'C' ? String(a.args ?? '').split(';').filter((x) => x !== '').length : 0), 0);
export const tooBig = (log, cards) => log.length > MAX_LOG || logIds(log) > MAX_LOG_IDS || estimateGas(log, cards) > CHAIN.gasCap;
