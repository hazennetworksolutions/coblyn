// Golden vectors for the Gno twin of the Miner economy.
// Usage: node tools/miner-vectors.mjs  → realms/p/miner/v2/z_vectors_test.gno
// The Gno package (gno.land/p/…/coblyn/miner/v2) must give the same results as
// web/miner/economy.js: noise bit-exact, numbers within 1e-9 relative, integers,
// strings and error messages exactly. Scenarios replay scripted actions (picked here
// by a simple deterministic bot) and record the state after every step.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as E from '../web/miner/economy.js';
import { packIds } from '../web/miner/chain.js';

const OUT = fileURLToPath(new URL('../realms/p/miner/v2/z_vectors_test.gno', import.meta.url));
const MIN = 60000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const S0 = Date.UTC(2026, 0, 1); // fixed season start

// ---------- Go literal helpers ----------
const num = (x) => {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error('bad number ' + x);
  return String(x);
};
const str = (s) => JSON.stringify(s ?? '');
const ints = (a) => (a && a.length ? `[]int{${a.join(', ')}}` : 'nil');
const floats = (a) => (a && a.length ? `[]float64{${a.map(num).join(', ')}}` : 'nil');

// ---------- canonical state strings (the Gno test builds the same) ----------
const rigsStr = (st) => st.rigs.map((r) => r.map((x) => x ?? 0).join(',')).join('|');
const cardsStr = (st) =>
  Object.keys(st.cards)
    .map(Number)
    .sort((a, b) => a - b)
    .map((id) => {
      const c = st.cards[id];
      return `${id}:${c.t}:${c.oc}${c.rgb ? ':r' : ''}`;
    })
    .join(' ');
const histStr = (st) => (st.history || []).map((h) => `${h.season}:${h.value}:${h.mined}:${h.badge ?? ''}:${h.room}:${h.event ?? ''}`).join(';');

// ---------- 1) noise ----------
const noiseCases = [];
for (const d of [-3.5, -1, -0.25, 0, 0.5, 1, 2, 3.999, 7, 13, 20.5, 27, 28, 100, 1000, 123456]) {
  for (const salt of [0, 1, 10, 16, 26, 50, 52, 60, 70, 72, 103, 116, 129, 12977, 13038]) noiseCases.push([d, salt, 0]);
}
// noise is private in economy.js: take its source text and evaluate it as is.
const noiseSrc = readFileSync(fileURLToPath(new URL('../web/miner/economy.js', import.meta.url)), 'utf8');
const noiseFn = new Function(noiseSrc.match(/function noise\(day, salt = 0\) \{[\s\S]*?\n\}/)[0] + '\nreturn noise;')();
for (const c of noiseCases) c[2] = noiseFn(c[0], c[1]);

// ---------- 2) models ----------
const models = E.CARDS.map((c) => `\t{${c.t}, ${c.gen}, ${c.cls}, ${str(c.name)}, ${num(c.mh)}, ${num(c.w)}, ${num(c.price)}, ${c.release}, ${num(c.unlock)}, ${c.color}, ${c.vt}},`);

// ---------- 3) per-day values ----------
const PRICE_T = [1, 2, 4, 5, 8, 9, 12, 13, 16];
const days = [];
for (let q = 0; q <= 28 * 4; q++) days.push(q / 4);
days.push(-0.5, 0.1, 6.999, 7.001, 9.37, 13.99, 21.6, 28.5, 30, 35.2);
const dayRows = days.map((d) => {
  const net = [1, 2, 3].map((s) => E.netHash(d, s));
  const rp = [];
  for (const s of [1, 2]) for (const t of PRICE_T) rp.push(E.realPrice(t, d, s));
  return `\t{${num(d)}, ${num(E.reward(d))}, ${num(E.nextHalving(d))}, ${E.currentGen(d)}, ${num(E.valueIndex(d))}, ${num(E.demand(d))}, ${floats(net)}, ${floats(rp)}},`;
});

// event calendars: per season, the event key of days 0..30 joined by ','
const EV_SEASONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 996, 997, 998, 2000];
const evRows = EV_SEASONS.map((s) => {
  const keys = [];
  for (let d = 0; d <= 30; d++) keys.push(E.eventOf(d + 0.4, s)?.key ?? '');
  return `\t{${s}, ${str(keys.join(','))}},`;
});

// badges
const badgeVals = [0, 99999, 100000, 250000, 649999.9, 650000, 1300000, 2100000, 2700000, 3000000, 3300000, 4200000, 4599999, 4600000, 9e9];
const badgeRows = badgeVals.map((v) => `\t{${num(v)}, ${str(E.badgeOf(v)?.name ?? '')}},`);

// ---------- 4) scenarios ----------
// ops: b buy(t, rgb) · o offer(k) · s sell(id) · c overclock(id) · C ocMany(ids) · w rigSwap(r, t, rgb)
//      r buyRig · m moveRoom · u upgradeWatch · K claim · T settle · N newSeason(event)
// probes (no state change): J json · O offers · R rates(day) · P prices
//      S set field (scenario setup only)
const MUT = new Set(['b', 'o', 's', 'c', 'C', 'w', 'r', 'm', 'u', 'K', 'T', 'N', 'S']);

function apply(st, a) {
  const { at, op } = a;
  switch (op) {
    case 'b':
      return { st, ret: E.buyCard(st, a.a, at, null, false, !!a.b) };
    case 'o':
      return { st, ret: E.buyOffer(st, a.a, at) };
    case 's':
      return { st, ret: E.sellCard(st, a.a, at) };
    case 'c':
      return { st, ret: E.overclock(st, a.a, at) };
    case 'C': {
      const r = E.ocMany(st, a.ids, at);
      return { st, ret: r.cost, nums: [r.n, r.cost, r.gain, r.all], extra: r.ids.join(',') };
    }
    case 'w': {
      const r = E.rigSwap(st, a.a, a.b, at, !!a.c);
      return { st, ret: r.net, nums: [r.buys, r.keep, r.refund, r.price, r.cost, r.net, r.lostOc], extra: r.ids.join(',') + '/' + r.sell.join(',') };
    }
    case 'r':
      return { st, ret: E.buyRig(st, at) };
    case 'm':
      return { st, ret: E.moveRoom(st, at) };
    case 'u':
      return { st, ret: E.upgradeWatch(st, at) };
    case 'K':
      return { st, ret: E.claim(st, at) };
    case 'T':
      return { st, ret: E.settle(st, at) };
    case 'N':
      return { st: E.newSeason(st, at, a.s || null), ret: 0 };
    case 'S':
      st[a.s] = a.f;
      return { st, ret: 0 };
    case 'J':
      return { st, ret: 0, extra: JSON.stringify(st) };
    case 'O': {
      const os = E.offers(st, at);
      const nums = [];
      for (const o of os) nums.push(o.t, o.price, o.early ? 1 : 0, o.off, o.rgb ? 1 : 0, o.day);
      return { st, ret: os.length, nums };
    }
    case 'R': {
      const r = E.rates(st, a.f);
      return { st, ret: r.net, nums: [r.hash, r.watts, r.gross, r.elec, r.perMH, r.R, r.N, r.boost, r.on.size, E.elecPrice(st, a.f)], extra: [...r.on].join(',') };
    }
    case 'P': {
      // every price the UI shows; null → -1
      const nums = [];
      for (let t = 1; t <= 16; t++) nums.push(E.released(t, E.dayOf(st, at)) ? E.cardPrice(st, t, at) : -1);
      for (let t = 1; t <= 16; t++) nums.push(E.released(t, E.dayOf(st, at)) && E.rgbOk(t) ? E.editionPrice(st, t, at, true) : -1);
      nums.push(E.rigPrice(st, at) ?? -1, E.roomPrice(st, at) ?? -1, E.watchPrice(st, at) ?? -1);
      for (const id of E.installed(st)) {
        const c = st.cards[id];
        nums.push(E.sellValue(st, c, at), E.ocPrice(st, c, at) ?? -1);
      }
      nums.push(E.boost(st, E.dayOf(st, at)), E.stopped(st, at) ? 1 : 0, E.seasonOver(st, at) ? 1 : 0);
      return { st, ret: 0, nums };
    }
  }
  throw new Error('unknown op ' + op);
}

function record(st, res, err) {
  return {
    err: err ?? '',
    ret: res?.ret ?? 0,
    nums: res?.nums ?? [],
    extra: res?.extra ?? '',
    wallet: st.wallet,
    pool: st.pool,
    mined: st.mined,
    value: st.value,
    spentElec: st.spentElec,
    last: st.last,
    lastClaim: st.lastClaim,
    seasonStart: st.seasonStart,
    born: st.born,
    room: st.room,
    watch: st.watch,
    nextId: st.nextId,
    season: st.season,
    rigs: rigsStr(st),
    cards: cardsStr(st),
    offers: st.offersBought.join(','),
    history: histStr(st),
  };
}

class Scenario {
  constructor(name, init) {
    this.name = name;
    this.init = init;
    this.st = E.newState(init.t0);
    this.st.seasonStart = init.seasonStart;
    this.st.season = init.season;
    this.st.born = init.born;
    this.st.wallet = init.wallet;
    this.st.value = init.value;
    this.acts = [];
    this.recs = [];
  }
  // Applies one action, records the result. Returns true if it did not throw.
  do(a) {
    a = { a: 0, b: 0, c: 0, f: 0, ids: null, s: '', ...a };
    if (!Number.isInteger(a.at)) throw new Error('at must be an integer ms');
    let res = null;
    let err = null;
    try {
      res = apply(this.st, a);
      this.st = res.st;
    } catch (e) {
      if (e.constructor !== Error) throw e; // a JS crash, not a game error
      err = e.message;
    }
    this.acts.push(a);
    this.recs.push(record(this.st, res, err));
    return !err;
  }
}

// deterministic jitter
function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Best model to buy now: highest hourly net per BLK among available models.
function bestModel(st, now) {
  const day = E.dayOf(st, now);
  let best = null;
  for (const c of E.CARDS) {
    if (!E.available(st, c.t, now)) continue;
    const ec = E.cardEconomics(st, { t: c.t, oc: 0 }, day);
    const score = ec.net / E.cardPrice(st, c.t, now);
    if (!best || score > best.score) best = { t: c.t, score };
  }
  return best?.t ?? 1;
}

// One bot visit: collect, then spend. Every decision is checked against the JS
// first so most actions succeed; failures are still recorded.
function botTick(sc, now, n) {
  const st = () => sc.st;
  sc.do({ at: now, op: 'K' });
  if (n % 5 === 2) sc.do({ at: now, op: 'P' });
  if (n % 6 === 1) sc.do({ at: now, op: 'O' });
  if (st().watch < 2) {
    const p = E.watchPrice(st(), now);
    if (p !== null && p <= st().wallet * 0.5) sc.do({ at: now, op: 'u' });
  }
  for (let i = 0; i < 6; i++) {
    const s = st();
    if (E.freeSlot(s)) {
      const t = bestModel(s, now);
      const rgb = E.rgbOk(t) && (n + i) % 3 === 0;
      if (s.wallet < E.editionPrice(s, t, now, rgb)) break;
      sc.do({ at: now, op: 'b', a: t, b: rgb ? 1 : 0 });
      continue;
    }
    const rp = E.rigPrice(s, now);
    if (rp !== null) {
      if (s.wallet < rp) break;
      sc.do({ at: now, op: 'r' });
      continue;
    }
    const mp = E.roomPrice(s, now);
    if (mp !== null && s.wallet >= mp) {
      sc.do({ at: now, op: 'm' });
      continue;
    }
    break;
  }
  if (n % 2 === 0) {
    const os = E.offers(st(), now);
    for (const o of os) {
      if (st().offersBought.includes(`${o.day}:${o.k}`)) continue;
      if (st().wallet >= o.price && E.freeSlot(st())) {
        sc.do({ at: now, op: 'o', a: o.k });
        break;
      }
    }
  }
  if (n % 4 === 3) {
    const ids = E.installed(st());
    const p = E.ocPlan(st(), ids, now);
    if (p.items.length && st().wallet >= Math.min(...p.items.map((x) => x.price))) sc.do({ at: now, op: 'C', ids });
  }
  if (n % 3 === 0) {
    // swap the weakest full rig to the best model if affordable
    const t = bestModel(st(), now);
    for (let r = 0; r < st().rigs.length; r++) {
      const rig = st().rigs[r];
      if (rig.some((id) => !id)) continue;
      if (rig.every((id) => st().cards[id].t === t)) continue;
      const p = E.rigPlan(st(), r, t, now, false);
      if (st().wallet >= p.net && p.net > 0) {
        sc.do({ at: now, op: 'w', a: r, b: t, c: 0 });
        break;
      }
    }
  }
  if (n % 5 === 4) {
    // sell one card that runs at a loss today
    const day = E.dayOf(st(), now);
    for (const id of E.installed(st())) {
      if (!E.cardEconomics(st(), st().cards[id], day).profitable) {
        sc.do({ at: now, op: 's', a: id });
        break;
      }
    }
  }
}

const scenarios = [];

// A: a normal season-1 start, 7 h visits with jitter for 15 days (crosses the day-7
// halving), plus every error the rules can throw.
{
  const sc = new Scenario('starter', { t0: S0, seasonStart: S0, born: S0, season: 1, wallet: 30, value: 0 });
  const rnd = lcg(7);
  sc.do({ at: S0, op: 'J' });
  sc.do({ at: S0, op: 'b', a: 1 }); // Not enough BLK
  sc.do({ at: S0, op: 'b', a: 2 }); // locked
  sc.do({ at: S0, op: 'b', a: 5 }); // Not released yet
  sc.do({ at: S0, op: 'b', a: 1, b: 1 }); // No RGB edition
  sc.do({ at: S0, op: 'w', a: 3, b: 1 }); // No such rig
  sc.do({ at: S0, op: 'w', a: 0, b: 2 }); // locked (rigPlan)
  sc.do({ at: S0, op: 'C', ids: [] }); // no gain
  sc.do({ at: S0, op: 'C', ids: [1, 99] }); // Not enough BLK
  sc.do({ at: S0, op: 's', a: 99 }); // No such card
  sc.do({ at: S0, op: 'r' }); // Room is full
  sc.do({ at: S0, op: 'm' }); // Not enough BLK
  sc.do({ at: S0, op: 'u' }); // Not enough BLK
  sc.do({ at: S0, op: 'O' });
  sc.do({ at: S0, op: 'R', f: 0 });
  sc.do({ at: S0 + 30 * MIN, op: 'T' });
  sc.do({ at: S0 + 30 * MIN + 1, op: 'T' }); // 1 ms step
  let n = 0;
  let taken = false;
  for (let h = 7; h < 15 * 24; h += 7) {
    const now = S0 + h * HOUR + Math.floor(rnd() * 50) * MIN + Math.floor(rnd() * 60000);
    botTick(sc, now, n++);
    // an offer bought today, bought again → Offer already taken
    const today = `${Math.floor(E.dayOf(sc.st, now))}:`;
    const last = sc.st.offersBought.at(-1);
    if (!taken && last && last.startsWith(today)) {
      sc.do({ at: now, op: 'o', a: Number(last.split(':')[1]) });
      taken = true;
    }
    if (n === 20) sc.do({ at: now, op: 'R', f: E.dayOf(sc.st, now) });
  }
  // a long absence: mining stops after the watch window
  const late = S0 + 19 * DAY + 5 * HOUR + 123;
  sc.do({ at: late, op: 'P' });
  sc.do({ at: late, op: 'K' });
  const id = E.installed(sc.st)[0];
  for (let i = 0; i < 4; i++) sc.do({ at: late + i * MIN, op: 'c', a: id }); // ends at max overclock (or no money)
  sc.do({ at: late + 5 * MIN, op: 'w', a: 0, b: sc.st.cards[id].t }); // maybe 'already runs only this model'
  sc.do({ at: late + 6 * MIN, op: 'J' });
  scenarios.push(sc);
}

// B: a data-center farm of 80 cards built mid-season, then 8 h visits across the
// day-21 halving (Quasar release, capitulation) with swaps, sells, offers, overclocks.
{
  const t0 = S0 + 14 * DAY + 7 * HOUR + 17 * MIN;
  const sc = new Scenario('datacenter', { t0, seasonStart: S0, born: S0, season: 1, wallet: 3500000, value: 5000000 });
  let at = t0;
  sc.do({ at, op: 'u' });
  sc.do({ at, op: 'u' });
  sc.do({ at, op: 'u' }); // top tier
  for (let i = 0; i < 4; i++) sc.do({ at, op: 'm' });
  for (let i = 0; i < 9; i++) sc.do({ at, op: 'r' });
  sc.do({ at, op: 'r' }); // Room is full
  at += 10 * MIN;
  const plan = [
    [12, 0, 22],
    [12, 1, 8],
    [11, 0, 20],
    [8, 0, 15],
    [10, 0, 10],
    [11, 1, 4],
  ];
  for (const [t, rgb, k] of plan) for (let i = 0; i < k; i++) sc.do({ at, op: 'b', a: t, b: rgb });
  sc.do({ at, op: 'b', a: 9 }); // No free slot
  sc.do({ at, op: 'P' });
  sc.do({ at, op: 'R', f: E.dayOf(sc.st, at) });
  at += 20 * MIN;
  sc.do({ at, op: 'C', ids: E.installed(sc.st) });
  sc.do({ at, op: 'C', ids: E.installed(sc.st).slice(0, 40) });
  sc.do({ at, op: 'J' });
  const rnd = lcg(11);
  let n = 0;
  for (let h = 8; h < 9 * 24; h += 8) {
    const now = t0 + h * HOUR + Math.floor(rnd() * 40) * MIN + Math.floor(rnd() * 60000);
    sc.do({ at: now, op: 'K' });
    const day = E.dayOf(sc.st, now);
    if (n % 3 === 0) sc.do({ at: now, op: 'R', f: day });
    if (n % 2 === 1) {
      const os = E.offers(sc.st, now);
      const free = E.freeSlot(sc.st);
      if (!free) sc.do({ at: now, op: 's', a: E.installed(sc.st)[(n * 7) % 70] });
      sc.do({ at: now, op: 'o', a: n % 3 === 1 ? 2 : 0 });
      if (os.length) sc.do({ at: now, op: 'O' });
    }
    if (day >= 21 && day < 23 && n % 2 === 0) {
      const r = (n / 2) % 10;
      sc.do({ at: now, op: 'w', a: r, b: 16, c: r % 2 });
    }
    if (n % 4 === 3) sc.do({ at: now, op: 'C', ids: E.installed(sc.st) });
    if (n === 10) sc.do({ at: now, op: 'c', a: E.installed(sc.st)[5] });
    if (n === 12) sc.do({ at: now, op: 'T' });
    n++;
  }
  sc.do({ at: t0 + 9 * DAY + 3 * HOUR, op: 'P' });
  sc.do({ at: t0 + 9 * DAY + 3 * HOUR, op: 'K' });
  scenarios.push(sc);
}

// C: a late joiner (newcomer boost) in season 2 who plays past the season end,
// rolls into the next season with a badge, and keeps playing.
{
  const born = S0 + 20 * DAY + 2 * HOUR + 5 * MIN + 333;
  const sc = new Scenario('season-end', { t0: born, seasonStart: S0, born, season: 2, wallet: 20000, value: 600000 });
  const rnd = lcg(3);
  let n = 0;
  sc.do({ at: born, op: 'R', f: E.dayOf(sc.st, born) });
  for (let h = 5; h < 8.6 * 24; h += 5) {
    const now = born + h * HOUR + Math.floor(rnd() * 30) * MIN + Math.floor(rnd() * 60000);
    botTick(sc, now, n++);
  }
  const end = S0 + 28 * DAY + 9 * HOUR + 1;
  sc.do({ at: end, op: 'P' });
  sc.do({ at: end, op: 'T' });
  sc.do({ at: end, op: 'N', s: 'Winter 2026' });
  sc.do({ at: end, op: 'J' });
  let m = 0;
  for (let h = 3; h < 3 * 24; h += 7) {
    const now = end + h * HOUR + Math.floor(rnd() * 30) * MIN;
    botTick(sc, now, m++);
  }
  sc.do({ at: end + 4 * DAY, op: 'N', s: '' });
  sc.do({ at: end + 4 * DAY, op: 'J' });
  scenarios.push(sc);
}

// D: JSON exactness on hand-set numbers (shortest float form, exponents).
{
  const sc = new Scenario('json', { t0: S0, seasonStart: S0, born: S0, season: 1, wallet: 30, value: 0 });
  sc.do({ at: S0, op: 'S', s: 'wallet', f: 0.1 + 0.2 });
  sc.do({ at: S0, op: 'S', s: 'pool', f: 1.5e-7 });
  sc.do({ at: S0, op: 'S', s: 'mined', f: 1.2345678901234567e21 });
  sc.do({ at: S0, op: 'S', s: 'spentElec', f: 123456.789 });
  sc.do({ at: S0, op: 'S', s: 'value', f: 2700000.5 });
  sc.do({ at: S0, op: 'J' });
  sc.do({ at: S0, op: 'S', s: 'wallet', f: 1e6 });
  sc.do({ at: S0, op: 'b', a: 3, b: 1 });
  sc.do({ at: S0, op: 'm' });
  sc.do({ at: S0, op: 'r' });
  sc.do({ at: S0, op: 'c', a: 1 });
  sc.do({ at: S0, op: 'C', ids: [2, 2, 2, 2] }); // a card listed twice is overclocked once
  sc.do({ at: S0, op: 'C', ids: [1, 2, 1, 2, 1] });
  sc.do({ at: S0, op: 'J' });
  sc.do({ at: S0, op: 'N', s: 'Say "hi"\\' });
  sc.do({ at: S0, op: 'J' });
  scenarios.push(sc);
}

// E: the Arctic Hall (review L3): every room move, rigs 11–14 (rig prices 1.9^10…1.9^13, where Go's
// math.Pow and V8's ** can differ in the last bit), a full 14-rig hall and three days of visits.
{
  const t0 = S0 + 3 * DAY + 5 * HOUR + 7 * MIN + 41;
  const sc = new Scenario('arctic', { t0, seasonStart: S0, born: S0, season: 1, wallet: 50000000, value: 1000000 });
  let at = t0;
  sc.do({ at, op: 'u' });
  sc.do({ at, op: 'u' });
  for (let i = 0; i < 5; i++) {
    sc.do({ at, op: 'P' });
    sc.do({ at, op: 'm' });
  }
  sc.do({ at, op: 'm' }); // no bigger room
  for (let i = 0; i < 14; i++) {
    sc.do({ at, op: 'P' });
    sc.do({ at, op: 'r' }); // the 14th: Room is full
  }
  at += 7 * MIN;
  for (let i = 0; E.freeSlot(sc.st) && i < 200; i++) {
    const t = bestModel(sc.st, at);
    sc.do({ at, op: 'b', a: t, b: E.rgbOk(t) && i % 4 === 0 ? 1 : 0 });
  }
  sc.do({ at, op: 'b', a: 1 }); // No free slot
  at += 20 * MIN;
  sc.do({ at, op: 'C', ids: E.installed(sc.st) });
  const rnd = lcg(5);
  let n = 0;
  for (let h = 6; h < 3 * 24; h += 6) {
    const now = t0 + h * HOUR + Math.floor(rnd() * 40) * MIN + Math.floor(rnd() * 60000);
    sc.do({ at: now, op: 'K' });
    sc.do({ at: now, op: 'P' });
    if (n % 3 === 0) sc.do({ at: now, op: 'R', f: E.dayOf(sc.st, now) });
    if (n % 4 === 1) sc.do({ at: now, op: 'w', a: 10 + (n % 4), b: bestModel(sc.st, now), c: n % 2 });
    if (n % 4 === 3) sc.do({ at: now, op: 's', a: E.installed(sc.st)[100] });
    n++;
  }
  sc.do({ at: t0 + 3 * DAY + HOUR, op: 'J' });
  scenarios.push(sc);
}

// ---------- write ----------
const actLine = (a) => `\t\t{${a.at}, ${str(a.op)}, ${a.a}, ${a.b}, ${a.c}, ${num(a.f)}, ${ints(a.ids)}, ${str(a.s)}},`;
const recLine = (r) =>
  `\t\t{${str(r.err)}, ${num(r.ret)}, ${floats(r.nums)}, ${str(r.extra)}, ${num(r.wallet)}, ${num(r.pool)}, ${num(r.mined)}, ${num(r.value)}, ${num(r.spentElec)}, ` +
  `${r.last}, ${r.lastClaim}, ${r.seasonStart}, ${r.born}, ${r.room}, ${r.watch}, ${r.nextId}, ${r.season}, ${str(r.rigs)}, ${str(r.cards)}, ${str(r.offers)}, ${str(r.history)}},`;

const out = [];
out.push('// Code generated by tools/miner-vectors.mjs from web/miner/economy.js; DO NOT EDIT.');
out.push('// generated by tools/miner-vectors.mjs, do not edit');
out.push('');
out.push('package miner');
out.push('');
out.push('var vNoise = []vNoiseCase{');
for (const [d, s, v] of noiseCases) out.push(`\t{${num(d)}, ${s}, ${num(v)}},`);
out.push('}');
out.push('');
out.push('var vModels = []Model{');
out.push(...models);
out.push('}');
out.push('');
out.push(`var vPriceT = ${ints(PRICE_T)}`);
out.push('');
out.push('var vDays = []vDay{');
out.push(...dayRows);
out.push('}');
out.push('');
out.push('var vEvents = []vEventCal{');
out.push(...evRows);
out.push('}');
out.push('');
out.push('var vBadges = []vBadge{');
out.push(...badgeRows);
out.push('}');
out.push('');
out.push('var vScenarios = []vScenario{');
let nActs = 0;
for (const sc of scenarios) {
  const i = sc.init;
  out.push(`\t{${str(sc.name)}, ${i.t0}, ${i.seasonStart}, ${i.born}, ${i.season}, ${num(i.wallet)}, ${num(i.value)}, []vAct{`);
  out.push(...sc.acts.map(actLine));
  out.push('\t}, []vRec{');
  out.push(...sc.recs.map(recLine));
  out.push('\t}},');
  nActs += sc.acts.length;
}
out.push('}');
out.push('');
writeFileSync(OUT, out.join('\n'));

const errs = {};
for (const sc of scenarios) for (const r of sc.recs) if (r.err) errs[r.err] = (errs[r.err] || 0) + 1;
console.log(`wrote ${OUT}`);
console.log(`noise ${noiseCases.length}, days ${days.length}, scenarios ${scenarios.length}, actions ${nActs}`);
for (const sc of scenarios) {
  const st = sc.st;
  console.log(`  ${sc.name}: ${sc.acts.length} actions, cards ${Object.keys(st.cards).length}, room ${st.room}, value ${Math.round(st.value)}, history ${histStr(st)}`);
}
console.log('errors:', errs);

// ---------- realm gas filetests: an 80-card data-center farm built on chain ----------
// A proxy player (the miner-sim.mjs policy: best hourly net gain per BLK) plays from the first
// minute of season 1 with a session every 8 hours, as the web client would: Collect at the
// session time, then spend; the actions go into the next Collect's log. When the farm reaches the
// Data Center with 80 cards, one more Collect flushes the log. Then a realistic day follows: about
// ten actions spread over 24 hours and a Collect. Two filetests replay this through the realm:
// z5 stops after the flush (baseline), z6 adds the measured day; their gas difference is the
// daily Collect. z8 instead lets season 1 end and makes the first Collect of season 2: the
// rollover of the 80-card farm (z8 minus z5). The realm replays the logs with the Gno package, so its results can differ from
// the JS in the last float digits; the filetests print what the realm did.
{
  const FT0 = 1234567890000; // filetest block time (ms) at the first block
  const GAP = 8 * HOUR;
  const netOf = (s, now) => E.rates(s, E.dayOf(s, now)).net;
  // logged lines as the client sends them (chain.js packIds: id runs as a-b)
  const packOp = (op) => (op.startsWith('C|') ? 'C|' + packIds(op.slice(2).split(';').filter((x) => x !== '').map(Number)) : op);
  const applyOp = (s, op, ts) => {
    const [o, args] = op.split('|');
    const a = args ? args.split(/[,;]/).map(Number) : [];
    switch (o) {
      case 'b': return E.buyCard(s, a[0], ts, null, false, a[1] === 1);
      case 'o': return E.buyOffer(s, a[0], ts);
      case 's': return E.sellCard(s, a[0], ts);
      case 'c': return E.overclock(s, a[0], ts);
      case 'C': return E.ocMany(s, a, ts);
      case 'w': return E.rigSwap(s, a[0], a[1], ts, a[2] === 1);
      case 'r': return E.buyRig(s, ts);
      case 'm': return E.moveRoom(s, ts);
      case 'u': return E.upgradeWatch(s, ts);
    }
    throw new Error('op ' + op);
  };
  const tryOps = (s, now, ops) => {
    const copy = structuredClone(s);
    try {
      for (const op of ops) applyOp(copy, op, now);
    } catch {
      return null;
    }
    return copy;
  };
  function bestMove(s, now) {
    const day = E.dayOf(s, now);
    const base = netOf(s, now) + netOf(s, now + 2 * DAY);
    const cands = [];
    const consider = (cost, ops) => {
      if (cost === null || cost > s.wallet) return;
      const next = tryOps(s, now, ops);
      if (!next) return;
      const gain = netOf(next, now) + netOf(next, now + 2 * DAY) - base;
      cands.push({ cost, gain, v: gain / Math.max(1, cost), ops });
    };
    const weak = E.installed(s).sort((a, b) => E.cardEconomics(s, s.cards[a], day).net - E.cardEconomics(s, s.cards[b], day).net)[0];
    for (const c of E.CARDS) {
      if (!E.available(s, c.t, now)) continue;
      const cp = E.cardPrice(s, c.t, now);
      if (E.freeSlot(s)) consider(cp, [`b|${c.t},0`]);
      else if (weak && s.cards[weak].t !== c.t) consider(cp - E.sellValue(s, s.cards[weak], now), [`s|${weak}`, `b|${c.t},0`]);
    }
    for (const id of E.installed(s)) consider(E.ocPrice(s, s.cards[id], now), [`c|${id}`]);
    if (!E.freeSlot(s)) {
      const rp = E.rigPrice(s, now);
      if (rp !== null) {
        let t = 1;
        let bestV = -1;
        for (const c of E.CARDS) {
          if (!E.available(s, c.t, now)) continue;
          const v = E.cardEconomics(s, { t: c.t, oc: 0 }, day).net / E.cardPrice(s, c.t, now);
          if (v > bestV) [bestV, t] = [v, c.t];
        }
        consider(rp + E.cardPrice(s, t, now), ['r|', `b|${t},0`]);
      }
    }
    const roomP = E.roomPrice(s, now);
    const saving = roomP !== null && E.rigPrice(s, now) === null && !E.freeSlot(s);
    if (saving && s.wallet >= roomP) return ['m|'];
    const quick = (c) => !saving || c.cost / Math.max(1e-9, c.gain / 2) < 12;
    const ranked = cands.filter((c) => c.gain > 0 && quick(c)).sort((a, b) => b.v - a.v);
    return ranked[0]?.ops ?? null;
  }

  let st = E.newState(FT0); // Join at FT0, season 1 starts at FT0
  st.seasonStart = FT0;
  st.season = 1;
  st.born = FT0;
  const collects = []; // {at, lines}
  let pending = [];
  const log = (ts, ops) => {
    for (const op of ops) {
      applyOp(st, op, ts);
      pending.push(`${ts}|${packOp(op)}`);
    }
  };
  const farmDone = () => st.room >= 4 && E.installed(st).length >= 80;
  let at = FT0;
  for (let k = 1; !farmDone(); k++) {
    if (k > 200) throw new Error('farm not reached');
    at = FT0 + k * GAP;
    E.claim(st, at);
    collects.push({ at, lines: pending });
    pending = [];
    let ts = at + 1000;
    const r = E.rates(st, E.dayOf(st, ts));
    for (const id of E.installed(st)) if (!r.on.has(id)) log(ts, [`s|${id}`]);
    for (let n = 0; n < 60; n++) {
      if (st.watch < 2) {
        const p = E.watchPrice(st, ts);
        if (p !== null && p <= st.wallet * 0.3) {
          log(ts, ['u|']);
          continue;
        }
      }
      const ops = bestMove(st, ts);
      if (!ops) break;
      log(ts, ops);
      ts += 1000;
    }
  }
  // flush the last session's actions
  at += HOUR;
  E.claim(st, at);
  collects.push({ at, lines: pending });
  pending = [];
  const farmInfo = `room ${st.room}, rigs ${st.rigs.length}, cards ${E.installed(st).length}, watch ${E.watchHours(st)} h, day ${E.dayOf(st, at).toFixed(2)}`;

  // worst case: 500 short actions one minute apart on the finished farm, cycling through every
  // op (most are refused by the economy, but each one still settles the farm first)
  const worstLog = (base, ids) => {
    const cyc = ['o|0', `C|${ids.slice(0, 6).join(';')}`, 's|99', 'w|9,1,0', `c|${ids[3]}`, 'u|', 'r|', 'm|', 'b|16,1', 'o|2'];
    const out = [];
    for (let i = 0; i < 500; i++) out.push(`${base + (i + 1) * MIN}|${cyc[i % cyc.length]}`);
    return out.join('\n');
  };
  const farmWorst = worstLog(at, E.installed(st));
  const farmWorstAt = at + 9 * HOUR;
  // the measured day: about ten actions over 24 h, each checked against the JS first
  const t0 = at;
  const day = [];
  const inst = () => E.installed(st);
  // each slot: candidate actions in order of preference, the first one the JS accepts is logged
  const ocable = () => inst().filter((id) => st.cards[id].oc < E.OC.max);
  const bestT = (ts, rgb) => E.CARDS.filter((c) => E.available(st, c.t, ts) && (!rgb || E.rgbOk(c.t))).at(-1).t;
  const want = [
    [1, () => [`s|${inst().at(-1)}`]],
    [2, () => ['o|0', 'o|1', 'o|2']],
    [4, () => ocable().slice(0, 3).map((id) => `c|${id}`)],
    [6, () => [`C|${inst().slice(64, 72).join(';')}`, `C|${ocable().slice(0, 8).join(';')}`]],
    [9, (ts) => [`w|9,${bestT(ts, false)},0`, `w|8,${bestT(ts, false)},0`]],
    [11, () => [`s|${inst()[0]}`]],
    [12, (ts) => [`b|${bestT(ts, true)},1`, `b|${bestT(ts, false)},0`]],
    [15, () => [`C|${inst().slice(32, 40).join(';')}`, `C|${ocable().slice(0, 8).join(';')}`]],
    [18, () => ocable().slice(0, 3).map((id) => `c|${id}`)],
    [20, () => ['o|1', 'o|2', 'o|0']],
    [22, () => [`C|${inst().join(';')}`]],
  ];
  for (const [h, mk] of want) {
    const ts = t0 + h * HOUR + 17 * MIN + h * 1000;
    const op = mk(ts).find((x) => tryOps(st, ts, [x]));
    if (!op) continue;
    applyOp(st, op, ts);
    day.push(`${ts}|${packOp(op)}`);
  }
  const dayAt = t0 + 24 * HOUR;
  E.claim(st, dayAt);

  const lines = collects.reduce((n, c) => n + c.lines.length, 0);
  const gasOf = (file) => {
    try {
      const m = readFileSync(file, 'utf8').match(/\/\/ Gas:\n\/\/ (\d+)/);
      return m ? m[1] : '0';
    } catch {
      return '0';
    }
  };
  const goStr = (s) => '`' + s + '`';
  const rolloverAt = FT0 + 28 * DAY + HOUR; // season 2, one hour in
  const writeFarm = (name, mode) => {
    const withDay = mode === 'day' || mode === 'worst';
    const file = fileURLToPath(new URL(`../realms/r/miner/v2/${name}`, import.meta.url));
    const o = [];
    o.push('// PKGPATH: gno.land/r/test/minerfarm');
    o.push('// Code generated by tools/miner-vectors.mjs; DO NOT EDIT.');
    if (mode === 'worst') {
      o.push('// Gas of a worst-case Collect: 500 short logged actions one minute apart on an 80-card');
      o.push('// data-center farm (each settles the farm first; most are refused and reported as skipped).');
      o.push('// This file minus z5_farm_base_filetest.gno is that Collect.');
    } else if (mode === 'rollover') {
      o.push('// Gas of the season rollover of an 80-card data-center farm: season 1 ends, the first Collect');
      o.push('// of season 2 (empty log) stores season 1\'s badge counts, writes the history entry with the final');
      o.push('// badge and starts the season-2 farm with its start cards. This file minus');
      o.push('// z5_farm_base_filetest.gno is that Collect.');
    } else if (withDay) {
      o.push('// Gas of one daily Collect for an 80-card data-center farm (24 hourly settle steps,');
      o.push(`// ${day.length} logged actions, claim at block time, state stored in the realm): this file minus`);
      o.push('// z5_farm_base_filetest.gno, which builds the same farm through the realm and stops.');
    } else {
      o.push('// Baseline for z6_farm_day_gas_filetest.gno: a proxy player builds an 80-card data-center farm');
      o.push(`// through the realm (${collects.length} Collects, ${lines} logged actions, one session every 8 h).`);
    }
    o.push(`// Farm: ${farmInfo}.`);
    o.push('package minerfarm');
    o.push('');
    o.push('import (');
    o.push('\t"strings"');
    o.push('\t"testing"');
    o.push('\t"time"');
    o.push('');
    o.push('\tminer "gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"');
    o.push(')');
    o.push('');
    o.push('const t0 = int64(' + FT0 + ')');
    o.push('');
    o.push('var build = []struct {');
    o.push('\tat  int64');
    o.push('\tlog string');
    o.push('}{');
    for (const c of collects) o.push(`\t{${c.at}, ${goStr(c.lines.join('\n'))}},`);
    o.push('}');
    o.push('');
    if (mode === 'rollover') {
      o.push(`const rolloverAt = int64(${rolloverAt})`);
      o.push('');
    }
    if (withDay) {
      o.push(`const dayAt = int64(${mode === 'worst' ? farmWorstAt : dayAt})`);
      o.push('');
      o.push(`const dayLog = ${goStr(mode === 'worst' ? farmWorst : day.join('\n'))}`);
      o.push('');
    }
    o.push('func field(json, key string) string {');
    o.push('\ti := strings.Index(json, `"`+key+`":`)');
    o.push('\tif i < 0 {');
    o.push('\t\treturn "?"');
    o.push('\t}');
    o.push('\ts := json[i+len(key)+3:]');
    o.push('\treturn s[:strings.IndexAny(s, ",}")]');
    o.push('}');
    o.push('');
    o.push('func main(cur realm) {');
    o.push('\tif time.Now().UnixMilli() != t0 {');
    o.push('\t\tpanic("unexpected block time")');
    o.push('\t}');
    o.push('\tplayer := address("g190vqdjtlpcq27xslcveglfmr4ynfwg7gn8y53h")');
    o.push('\ttesting.SetRealm(testing.NewUserRealm(address("g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06")))');
    o.push('\tminer.Start(cross(cur), t0)');
    o.push('\ttesting.SetRealm(testing.NewUserRealm(player))');
    o.push('\tminer.Join(cross(cur))');
    o.push('\tnow := t0');
    o.push('\tskipped := 0');
    o.push('\tfor _, c := range build {');
    o.push('\t\ttesting.SkipHeights((c.at - now) / 5000)');
    o.push('\t\tnow = c.at');
    o.push('\t\ttesting.SetRealm(testing.NewUserRealm(player))');
    o.push('\t\tout := miner.Collect(cross(cur), c.log)');
    o.push('\t\tif !strings.Contains(out, `"skipped":[]`) {');
    o.push('\t\t\tskipped++');
    o.push('\t\t}');
    o.push('\t}');
    o.push('\tst := miner.State(player)');
    o.push('\tprintln("collects with skipped actions:", skipped, "room:", field(st, "room"), "nextId:", field(st, "nextId"))');
    if (mode === 'rollover') {
      o.push('\ttesting.SkipHeights((rolloverAt - now) / 5000)');
      o.push('\ttesting.SetRealm(testing.NewUserRealm(player))');
      o.push('\tprintln(miner.Collect(cross(cur), ""))');
    }
    if (withDay) {
      o.push('\ttesting.SkipHeights((dayAt - now) / 5000)');
      o.push('\ttesting.SetRealm(testing.NewUserRealm(player))');
      o.push('\tout := miner.Collect(cross(cur), dayLog)');
      // keep the work after Collect tiny: it is part of the measured gas
      if (mode === 'day') o.push('\tprintln(out[:strings.Index(out, `,"season"`)])');
      else o.push('\tprintln("applied", field(out, "applied"))');
    }
    o.push('}');
    o.push('');
    const prev = (() => {
      try {
        const old = readFileSync(file, 'utf8');
        const i = old.indexOf('// Output:');
        return i < 0 ? null : old.slice(i);
      } catch {
        return null;
      }
    })();
    if (prev) {
      writeFileSync(file, o.join('\n') + '\n' + prev);
      return;
    }
    o.push('// Output:');
    o.push(`// collects with skipped actions: 0 room: ${4} nextId: ?`);
    if (withDay) {
      o.push(`// {"applied":${day.length},"skipped":[]`);
    }
    o.push('');
    o.push('// Gas:');
    o.push('// ' + gasOf(file));
    o.push('');
    writeFileSync(file, o.join('\n'));
  };
  writeFarm('z5_farm_base_filetest.gno', 'base');
  writeFarm('z6_farm_day_gas_filetest.gno', 'day');
  writeFarm('z7_farm_worst_gas_filetest.gno', 'worst');
  writeFarm('z8_farm_rollover_gas_filetest.gno', 'rollover');
  // z3: the same 500-action worst case for a player who has just joined (one card)
  {
    const file = fileURLToPath(new URL('../realms/r/miner/v2/z3_collect500_gas_filetest.gno', import.meta.url));
    const o = [
      '// PKGPATH: gno.land/r/test/miner500',
      '// Code generated by tools/miner-vectors.mjs; DO NOT EDIT.',
      '// Gas of a Collect with 500 short logged actions (the most the realm accepts) for a player who',
      '// has just joined: this file minus z2_join_gas_filetest.gno.',
      'package miner500',
      '',
      'import (',
      '\t"strings"',
      '\t"testing"',
      '\t"time"',
      '',
      '\tminer "gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"',
      ')',
      '',
      `const log = ${goStr(worstLog(FT0, [1, 1, 1, 1, 1, 1]))}`,
      '',
      'func main(cur realm) {',
      '\tt0 := time.Now().UnixMilli()',
      '\tplayer := address("g190vqdjtlpcq27xslcveglfmr4ynfwg7gn8y53h")',
      '\ttesting.SetRealm(testing.NewUserRealm(address("g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06")))',
      '\tminer.Start(cross(cur), t0)',
      '\ttesting.SetRealm(testing.NewUserRealm(player))',
      '\tminer.Join(cross(cur))',
      '\ttesting.SkipHeights(9 * 3600 / 5)',
      '\ttesting.SetRealm(testing.NewUserRealm(player))',
      '\tout := miner.Collect(cross(cur), log)',
      '\tprintln(out[:strings.Index(out, `,"skipped"`)]) // keep the work after Collect tiny',
      '}',
      '',
    ];
    let tail = '// Output:\n// ?\n\n// Gas:\n// 0\n';
    try {
      const old = readFileSync(file, 'utf8');
      tail = old.slice(old.indexOf('// Output:'));
    } catch {}
    writeFileSync(file, o.join('\n') + '\n' + tail);
  }
  console.log(`farm: ${collects.length} collects, ${lines} actions, ${farmInfo}; day ${day.length} actions: ${day.map((x) => x.split('|').slice(1).join('|')).join('  ')}`);
}
