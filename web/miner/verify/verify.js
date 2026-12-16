// /verify/: replay one player's on-chain moves in the browser and compare every value with the realm.
// The replay and the comparison are web/miner/verify-core.js, the same code as tools/verify-player.mjs.
// Read-only: no wallet, nothing signed. The chain is read only when the player presses a button.
import * as E from '../economy.js?v=4';
import { CHAIN, season as readSeason, state as readState, playerSeason as readPlayerSeason, leaderboard } from '../chain.js?v=8';
import { replay, compare, playerTxs, blockTime, mapLimit, REL_TOL } from '../verify-core.js?v=1';

const EXAMPLE = 'g1nelq24z8gwzmusc82fhacxpe9s785s68l8l2ap'; // an example player with a history on both networks
const NETS = {
  mainnet: {
    chainId: 'gnoland-1',
    pkg: 'gno.land/r/nym-coblyn000/coblyn/miner/v2',
    rpc: 'https://gnoland-mainnet-rpc.hazennetworksolutions.com', // ours first, Gno's public node as the fallback
    rpcFallback: 'https://rpc.gno.land',
    indexer: 'https://indexer.gno.land/graphql/query',
    web: 'https://gno.land',
    flag: ' --network mainnet',
    publicRpc: 'https://rpc.gno.land',
  },
  onyx: {
    chainId: 'onyx-1',
    pkg: 'gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2',
    rpc: 'https://gnoland-onyx-rpc.hazennetworksolutions.com',
    rpcFallback: undefined,
    indexer: 'https://indexer.onyx.testnets.gno.land/graphql/query',
    web: 'https://onyx.testnets.gno.land',
    flag: '',
    publicRpc: 'https://gnoland-onyx-rpc.hazennetworksolutions.com',
  },
};

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const num = (x) => (typeof x === 'number' ? x.toLocaleString('en-US', { maximumFractionDigits: 2 }) : String(x));
const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z').replace('T', ' ');
const short = (a) => `${a.slice(0, 10)}…${a.slice(-6)}`;
const ADDR = /^g1[02-9ac-hj-np-z]{38}$/;
const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));

const q = new URLSearchParams(location.search);
let net = q.get('net') === 'onyx' ? 'onyx' : 'mainnet';
$('addr').value = ADDR.test(q.get('addr') ?? '') ? q.get('addr') : EXAMPLE;
let busy = false;

function useNet(n) {
  net = n;
  const c = NETS[n];
  Object.assign(CHAIN, { chainId: c.chainId, pkg: c.pkg, rpc: c.rpc, rpcFallback: c.rpcFallback, indexer: c.indexer, web: c.web });
  for (const b of document.querySelectorAll('.vf-net button')) b.setAttribute('aria-checked', String(b.dataset.net === n));
  $('players').hidden = true;
  $('players').innerHTML = '';
  selfCheck();
}

// "Run the query yourself": the CLI, the raw RPC query and the realm's own pages, for the address typed
function selfCheck() {
  const c = NETS[net];
  const a = ADDR.test($('addr').value.trim()) ? $('addr').value.trim() : 'g1…';
  const path = c.pkg.replace(/^gno\.land\//, '');
  $('cliCmd').textContent = `git clone https://github.com/hazennetworksolutions/coblyn && cd coblyn\nnode tools/verify-player.mjs${c.flag} ${a}`;
  const expr = `${c.pkg}.State(address("${a}"))`;
  $('curlCmd').textContent = `# data = base64 of: ${expr}\ncurl -s ${c.publicRpc} -H 'content-type: application/json' \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"abci_query","params":{"path":"vm/qeval","data":"${b64(expr)}"}}'`;
  const player = a === 'g1…' ? '' : `<a href="${c.web}/${path}:${a}" target="_blank" rel="noopener">This player's page on gnoweb</a>`;
  $('selfLinks').innerHTML = `${player}<a href="${c.web}/${path}" target="_blank" rel="noopener">The season page</a><a href="${c.web}/${path}$source" target="_blank" rel="noopener">The realm's source</a>`;
}

// ---------- steps ----------
const STEPS = [
  ['season', 'Read the season from the realm'],
  ['txs', "Read the player's Join and Collect transactions from the indexer"],
  ['times', "Read each transaction's block time from an RPC node"],
  ['realm', 'Read what the realm stores for this player (State, PlayerSeason)'],
  ['replay', "Replay every move with the game's own economy code"],
  ['compare', 'Compare every value'],
];
function resetSteps() {
  $('steps').innerHTML = STEPS.map(([k, t]) => `<li data-k="${k}"><span>${t}</span></li>`).join('');
  for (const id of ['result', 'txDetails', 'diffDetails']) $(id).hidden = true;
  $('farm').innerHTML = '';
}
function step(k, state, text) {
  const li = $('steps').querySelector(`[data-k="${k}"]`);
  li.className = state;
  if (text) li.querySelector('span').textContent = text;
}
function result(kind, big, sub) {
  const r = $('result');
  r.className = `vf-result ${kind}`;
  r.innerHTML = `<div class="big">${big}</div>${sub ? `<div class="sub">${sub}</div>` : ''}`;
  r.hidden = false;
}

// ---------- the check ----------
async function run() {
  const addr = $('addr').value.trim();
  if (!ADDR.test(addr)) {
    $('hint').textContent = 'That is not a Gno.land address (g1… and 40 characters).';
    return;
  }
  if (busy) return;
  busy = true;
  $('replay').disabled = true;
  $('runCard').hidden = false;
  resetSteps();
  history.replaceState(null, '', `?${net === 'onyx' ? 'net=onyx&' : ''}addr=${addr}`);
  const c = NETS[net];
  let at = 'season';
  try {
    step('season', 'run');
    const sea = await readSeason();
    if (!sea) throw new Error('the realm did not answer Season()');
    if (!sea.start || !sea.season) {
      step('season', 'ok', `Season 1 has not started yet`);
      result('empty', 'Nothing to replay yet', 'No player can have a farm before the season starts.');
      return;
    }
    step('season', 'ok', `${net === 'onyx' ? 'Alpha Season' : `Season ${sea.season}`}, day ${sea.day}${sea.halted ? ' (closed)' : ''}: rules version ${sea.rules}`);

    at = 'txs';
    step('txs', 'run');
    const txs = await playerTxs(c.indexer, c.pkg, addr);
    const joins = txs.filter((x) => x.func === 'Join').length;
    const collects = txs.filter((x) => x.func === 'Collect');
    step('txs', 'ok', `${txs.length} transaction${txs.length === 1 ? '' : 's'}: ${joins} Join, ${collects.length} Collect (${collects.filter((x) => x.log).length} carrying moves)`);

    at = 'times';
    step('times', 'run');
    const rpcs = c.rpcFallback ? [c.rpc, c.rpcFallback] : [c.rpc];
    const times = await mapLimit(txs, 6, (tx) => blockTime(rpcs, tx.height, c.chainId));
    txs.forEach((tx, i) => (tx.time = times[i]));
    step('times', 'ok', `${txs.length} block time${txs.length === 1 ? '' : 's'} read`);

    at = 'realm';
    step('realm', 'run');
    const [state, ps] = await Promise.all([readState(addr), readPlayerSeason(addr)]);
    step('realm', 'ok', state ? 'The realm returned the stored farm and the season result' : 'The realm has no farm for this address');
    if (!txs.length && !state && !ps) {
      for (const k of ['replay', 'compare']) step(k, '');
      result('empty', 'No farm on this network', 'This address has not joined the realm here. Try the other network, or load the players with a farm.');
      return;
    }

    at = 'replay';
    step('replay', 'run');
    const rep = replay(txs, sea.start);
    const applied = rep.steps.reduce((n, s) => n + s.applied, 0);
    const skipped = rep.steps.reduce((n, s) => n + s.skipped.length, 0);
    step('replay', 'ok', `${txs.length} transaction${txs.length === 1 ? '' : 's'} replayed: ${applied} move${applied === 1 ? '' : 's'} applied, ${skipped} skipped by the rules`);

    at = 'compare';
    step('compare', 'run');
    const r = compare(rep, { state, playerSeason: ps, currentSeason: sea.season });
    const n = r.stats.fields;
    if (!r.diffs.length) {
      step('compare', 'ok', `${n} values compared`);
      const how = r.stats.approx ? `${r.stats.approx} float${r.stats.approx === 1 ? '' : 's'} within ${REL_TOL} relative, the rest bit-exact` : 'all bit-exact';
      result('match', `MATCH ✓ ${n}/${n}`, `Every value the realm stores for this player is what the game's code computes from their logged moves: ${how}.`);
    } else {
      step('compare', 'bad', `${r.diffs.length} of ${n} values differ`);
      result('mismatch', `MISMATCH ${n - r.diffs.length}/${n}`, `${r.diffs.length} value${r.diffs.length === 1 ? '' : 's'} differ between the replay and the realm. They are listed below.`);
      $('diffTable').innerHTML = `<tr><th>Value</th><th>Replay</th><th>Realm</th></tr>` +
        r.diffs.map((d) => `<tr><td>${esc(d.path)}</td><td>${esc(JSON.stringify(d.mine) ?? '(missing)')}</td><td>${esc(JSON.stringify(d.realm) ?? '(missing)')}</td></tr>`).join('');
      $('diffDetails').hidden = false;
    }
    if (rep.player) farm(rep.player);
    txTable(rep, c);
  } catch (e) {
    step(at, 'bad', `Could not read the chain: ${e.message}`);
    result('empty', 'Could not finish the check', 'A node or the indexer did not answer. Press Replay again in a moment.');
  } finally {
    busy = false;
    $('replay').disabled = false;
  }
}

function farm(p) {
  const st = p.farm;
  const rows = [
    ['Season', p.season],
    ['Season score', num(p.proj)],
    ['Badge', E.badgeOf(p.proj)?.name ?? 'none yet'],
    ['Room', E.ROOMS[st.room]?.name ?? st.room],
    ['Rigs · cards', `${st.rigs.length} · ${Object.keys(st.cards).length}`],
    ['Mined', `${num(st.mined)} BLK`],
  ];
  $('farm').innerHTML = `<div class="vf-farm">${rows.map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>`;
}

function txTable(rep, c) {
  const head = '<tr><th>#</th><th>Block</th><th>Block time (UTC)</th><th>Call</th><th class="num">Applied</th><th class="num">Skipped</th><th class="num">Score after</th><th>Logged moves</th></tr>';
  const rows = rep.steps.map((s, k) => {
    const lines = s.tx.log ? s.tx.log.split('\n').filter(Boolean) : [];
    const log = lines.length ? esc(lines.slice(0, 6).join('\n') + (lines.length > 6 ? `\n… ${lines.length - 6} more` : '')) : '';
    return `<tr><td>${k + 1}</td><td>${s.tx.height}</td><td>${iso(s.t)}</td><td>${s.func}${s.rolled ? ' (new season)' : ''}</td><td class="num">${s.func === 'Collect' ? s.applied : ''}</td><td class="num">${s.func === 'Collect' ? s.skipped.length : ''}</td><td class="num">${s.projection !== undefined ? num(s.projection) : ''}</td><td class="log">${log}</td></tr>`;
  });
  $('txTable').innerHTML = head + rows.join('');
  $('txDetails').hidden = !rows.length;
}

// ---------- players with a farm (one indexer query, on request) ----------
async function loadPlayers() {
  const b = $('loadPlayers');
  b.disabled = true;
  b.textContent = 'loading…';
  try {
    const sea = await readSeason();
    const list = sea?.season ? await leaderboard(sea.season) : [];
    const ul = $('players');
    ul.innerHTML = list.length
      ? list.map((p) => `<li><button type="button" data-a="${p.addr}"><span class="addr">${short(p.addr)}</span><span class="score">score ${num(p.projection)}</span></button></li>`).join('')
      : '<li class="vf-hint">No farm on chain in this season yet.</li>';
    ul.hidden = false;
    b.textContent = 'load the players with a farm on chain';
  } catch {
    b.textContent = 'the indexer did not answer: try again';
  } finally {
    b.disabled = false;
  }
}

for (const b of document.querySelectorAll('.vf-net button')) b.addEventListener('click', () => useNet(b.dataset.net));
$('replay').addEventListener('click', run);
$('addr').addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
$('addr').addEventListener('input', selfCheck);
$('loadPlayers').addEventListener('click', loadPlayers);
$('players').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b) return;
  $('addr').value = b.dataset.a;
  selfCheck();
  run();
});
useNet(net);
