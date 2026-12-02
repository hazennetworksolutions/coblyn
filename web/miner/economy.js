// Mining game economy v2 (pure logic, no chain). The UI and the 3D scene use it;
// tools/miner-sim.mjs runs the same model with proxy players to measure balance.
// All player-facing text is English (user rule); comments are English too.
//
// Model (docs/design.md, "Economy v2"):
//   - The network produces one block per minute; the reward R halves every 7 days (halving).
//   - Pool mining: earnings/hour = 60 × R × h / N (no luck). N = network hashrate (difficulty).
//     N grows over time; after each halving inefficient miners leave, N drops for a few days
//     (capitulation) and then recovers.
//   - Card generations: each halving releases a new series (Spark → Volt → Storm → Quasar),
//     ~60% more efficient than the previous one. Electricity is a real cost: as difficulty
//     rises, older generations start losing money and shut down; upgrading is a real decision.
//   - Market: prices change daily. Towards a halving the BLK value and card demand rise,
//     and reset at the halving; a newly released card carries a premium in its first days,
//     older generations get cheaper; everyone sees the same small daily fluctuation.
//   - Real prices (card, rig, room, electricity) are converted to BLK by dividing by the BLK value index.
//   - Monitoring: at most watchH hours are mined after the last collection.
//   - The token is in-game only: it cannot be withdrawn and never turns into real money.

export const TOKEN = 'BLK'; // working name
// Display scale: the network and the block reward are shown scaled up by the same factor (the player's
// share stays the same), so in a single-player trial the network does not look smaller than the player.
export const DISPLAY_SCALE = 1000;

export const NET = {
  R0: 5, // block reward (BLK / block), 1 block = 1 min
  halvingDays: 7,
  N0: 150, // network hashrate on day 0 (MH/s)
  growth: 0.07, // growth per day
  capitulation: 0.25, // share that leaves the network after a halving
  capDays: 3, // recovery time of the capitulation
  seasonDays: 28,
};
export const VALUE = { perHalving: 1.8, run: 0.12, jitter: 0.03 }; // BLK value index
export const MARKET = { launch: 0.35, launchDays: 2, genDiscount: 0.82, demandLow: 0.92, demandRun: 0.16, jitter: 0.04 };

// ---------- card models ----------
export const SERIES = [
  { name: 'Spark', color: 0x9fb4c8 },
  { name: 'Volt', color: 0x6fbf8e },
  { name: 'Storm', color: 0xb48ce0 },
  { name: 'Quasar', color: 0xf2a23a },
];
export const CLASSES = [
  { name: 'Lite', mh: 8, eff: 0.1, ppm: 3.1, unlock: 0 },
  { name: 'Core', mh: 20, eff: 0.15, ppm: 5.3, unlock: 300 },
  { name: 'Pro', mh: 50, eff: 0.22, ppm: 9.0, unlock: 3000 },
  { name: 'Max', mh: 120, eff: 0.32, ppm: 15.3, unlock: 20000 },
];
const GEN = { mh: 1.55, eff: 1.6, unlock: 3 };

// id = gen*4 + cls + 1 (1..16). vt = visual size (1..7).
export const CARDS = [];
SERIES.forEach((s, g) => {
  CLASSES.forEach((c, k) => {
    const mh = Math.round(c.mh * GEN.mh ** g);
    const eff = c.eff * GEN.eff ** g;
    CARDS.push({
      t: g * 4 + k + 1,
      gen: g,
      cls: k,
      name: `${s.name} ${c.name}`,
      mh,
      w: Math.round(mh / eff),
      price: Math.round(c.ppm * mh),
      release: g * NET.halvingDays,
      unlock: c.unlock * GEN.unlock ** g,
      color: s.color,
      vt: Math.min(7, 1 + k + g),
    });
  });
});
export const card = (t) => CARDS[t - 1];

// key: permanent name for the scene's room layout (stays the same even if the index changes).
// The Container smooths the 26x jump between the garage and the warehouse; the Arctic Hall is the
// endgame goal: very cheap (hydroelectric) power, so older cards stay profitable longer.
export const ROOMS = [
  { key: 'bedroom', name: 'Bedroom', rigs: 1, slots: 4, elec: 60, price: 0 },
  { key: 'garage', name: 'Garage', rigs: 3, slots: 6, elec: 48, price: 3000 },
  { key: 'container', name: 'Container Farm', rigs: 4, slots: 8, elec: 42, price: 12000 },
  { key: 'warehouse', name: 'Warehouse', rigs: 6, slots: 8, elec: 36, price: 80000 },
  { key: 'datacenter', name: 'Data Center', rigs: 10, slots: 8, elec: 25, price: 900000 },
  { key: 'arctic', name: 'Arctic Hall', rigs: 14, slots: 8, elec: 15, price: 2000000 },
];

export const RIG_PRICE = { base: 400, growth: 1.9 };
export const OC = { max: 3, mh: 0.12, w: 0.22, cost: 0.3 };
export const WATCH = [12, 24, 48];
export const WATCH_PRICE = [0, 150, 2500];
export const SELL_BACK = 0.4;
// RGB edition: optional, only in the expensive classes (Pro, Max). Same speed and power draw; the
// price is 8% higher and it keeps its resale value better (62% when sold, standard 40%). It pays off
// for a player who will replace the card in a few days and costs a little for one who keeps it to the end.
// Sim: a proxy that always buys RGB ×0.98 (docs/design.md, "RGB and new venues").
export const RGB = { premium: 0.08, sellBack: 0.62, minCls: 2 };
export const rgbOk = (t) => card(t).cls >= RGB.minCls;
export const START_WALLET = 30;
export const BOOST = { x: 3, days: 5, full: 14 };

const HOUR = 3600000;
const DAY = 24 * HOUR;
const STEP = 60 * 60000; // 1-hour step: keeps the on-chain recomputation (Gno realm) affordable in gas

// Pseudo-random number derived from the day, the same for everyone (-1..1).
function noise(day, salt = 0) {
  let s = (Math.floor(day) * 374761393 + salt * 668265263) >>> 0;
  s = Math.imul(s ^ (s >>> 13), 1274126177) >>> 0;
  s = (s ^ (s >>> 16)) >>> 0;
  return (s / 4294967296) * 2 - 1;
}

export function newState(now) {
  return {
    v: 3,
    wallet: START_WALLET,
    pool: 0,
    last: now,
    lastClaim: now,
    seasonStart: now,
    room: 0,
    rigs: [[1, null, null, null]],
    cards: { 1: { t: 1, oc: 0 } },
    nextId: 2,
    watch: 0,
    mined: 0,
    value: 0,
    spentElec: 0,
    born: now,
    season: 1,
    history: [],
    offersBought: [],
  };
}

// Migrates old saves. v1 → v2: 7 tiers → 16 models, Turkish badge names. v2 → v3: the Container
// was added after the garage, the warehouse and data center moved up one place (room index +1).
const V1_MAP = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 7, 6: 8, 7: 12 };
export function migrate(st) {
  if (!st) return null;
  if (st.v === 1) {
    for (const c of Object.values(st.cards)) c.t = V1_MAP[c.t] ?? 1;
    st.v = 2;
    st.history = (st.history || []).map((h) => ({ ...h, badge: { Bronz: 'Bronze', 'G\u00fcm\u00fc\u015f': 'Silver', 'Alt\u0131n': 'Gold', Platin: 'Platinum' }[h.badge] ?? h.badge }));
  }
  if (st.v === 2) {
    const shift = (r) => (r >= 2 ? r + 1 : r);
    st.room = shift(st.room);
    st.history = (st.history || []).map((h) => ({ ...h, room: shift(h.room ?? 0) }));
    st.v = 3;
  }
  return st.v === 3 ? st : null;
}

// ---------- network and market ----------
export const dayOf = (st, now) => (now - st.seasonStart) / DAY;
const epoch = (day) => Math.floor(Math.max(0, day) / NET.halvingDays);
const phase = (day) => (Math.max(0, day) % NET.halvingDays) / NET.halvingDays; // 0..1 towards the halving
export const reward = (day) => NET.R0 / 2 ** epoch(day);
export const nextHalving = (day) => (epoch(day) + 1) * NET.halvingDays;
export const currentGen = (day) => Math.min(SERIES.length - 1, epoch(day));

// ---------- daily events ----------
// Events derived from the day, the same for everyone (like a price wave). Roughly one event on a third
// of the days; the first two days and halving days have none. Half favor the player, half work against
// them; the player sees tomorrow (forecast), so "sell today / buy tomorrow" decisions arise. Effects are
// multipliers: elec (electricity), net (network hashrate = difficulty), hash (card earnings), price (card prices).
export const EVENTS = {
  energy: { name: 'Energy crisis', desc: 'Power costs ×1.5 today', elec: 1.5, good: false },
  heat: { name: 'Heat wave', desc: 'Cards throttle in the heat: earnings −10%', hash: 0.9, good: false },
  rush: { name: 'Hash rush', desc: 'New miners pile in: difficulty +12%', net: 1.12, good: false },
  sale: { name: 'Flash sale', desc: 'Every card is 25% off in the market today', price: 0.75, good: true },
  exodus: { name: 'Miner exodus', desc: 'A big farm went offline: difficulty −20%', net: 0.8, good: true },
  wind: { name: 'Windy day', desc: 'Surplus wind power: electricity −50%', elec: 0.5, good: true },
};
const EVENT_KEYS = Object.keys(EVENTS);
// season: a different calendar every season (the same season day is the same for everyone)
export function eventOf(day, season = 1) {
  const d = Math.floor(day);
  if (d < 2 || d % NET.halvingDays === 0 || d >= NET.seasonDays) return null;
  const salt = 90 + (season % 997) * 13;
  if (noise(d, salt) < 0.3) return null; // ~35% of days
  const key = EVENT_KEYS[Math.floor(((noise(d, salt + 1) + 1) / 2) * EVENT_KEYS.length) % EVENT_KEYS.length];
  return { key, day: d, ...EVENTS[key] };
}
export const EVENT_SWITCH = { on: true }; // can be turned off for simulation comparisons
const evMul = (day, k, season) => (EVENT_SWITCH.on ? eventOf(day, season)?.[k] ?? 1 : 1);

export function netHash(day, season = 1) {
  const d = Math.max(0, day);
  let n = NET.N0 * Math.exp(NET.growth * d);
  const since = d - epoch(d) * NET.halvingDays;
  if (epoch(d) > 0 && since < NET.capDays) n *= 1 - NET.capitulation * (1 - since / NET.capDays);
  return n * evMul(d, 'net', season);
}

// BLK value index: ×1.8 at a halving; a run of up to +12% towards the halving; ±3% daily wave.
export function valueIndex(day) {
  const d = Math.floor(Math.max(0, day));
  return VALUE.perHalving ** epoch(d) * (1 + VALUE.run * phase(d)) * (1 + VALUE.jitter * noise(d, 1));
}
// Card demand (real price multiplier): a dip after the halving, rising towards the next one.
export const demand = (day) => MARKET.demandLow + MARKET.demandRun * phase(Math.floor(Math.max(0, day)));

export const px = (st, now, base) => Math.max(1, Math.round(base / valueIndex(dayOf(st, now))));

export const released = (t, day) => day >= card(t).release;

// A model's real price on a given day: launch premium × generation discount × demand × daily wave.
export function realPrice(t, day, season = 1) {
  const c = card(t);
  const d = Math.floor(Math.max(0, day));
  const age = d - c.release;
  const launch = 1 + MARKET.launch * Math.exp(-Math.max(0, age) / MARKET.launchDays);
  const behind = Math.max(0, currentGen(d) - c.gen);
  return c.price * launch * MARKET.genDiscount ** behind * demand(d) * (1 + MARKET.jitter * noise(d, 10 + t)) * evMul(d, 'price', season);
}
export const cardPrice = (st, t, now) => px(st, now, realPrice(t, dayOf(st, now), st.season || 1));
// Price of the standard or RGB edition.
export const editionPrice = (st, t, now, rgb = false) => (rgb ? Math.round(cardPrice(st, t, now) * (1 + RGB.premium)) : cardPrice(st, t, now));
// Change ratio against yesterday's price (for the arrow in the UI).
export function priceTrend(st, t, now) {
  if (!released(t, dayOf(st, now - DAY))) return 0; // did not exist yesterday
  const a = cardPrice(st, t, now);
  const b = cardPrice(st, t, now - DAY);
  return b > 0 ? a / b - 1 : 0;
}

// ---------- cards ----------
export function cardStats(c) {
  const b = card(c.t);
  return { mh: b.mh * (1 + OC.mh * c.oc), w: b.w * (1 + OC.w * c.oc) };
}

export function boost(st, day) {
  const joined = dayOf(st, st.born ?? st.seasonStart);
  const age = day - joined;
  return 1 + BOOST.x * Math.min(1, joined / BOOST.full) * Math.max(0, 1 - age / BOOST.days);
}

export const elecPrice = (st, day) => (ROOMS[st.room].elec / valueIndex(day)) * evMul(day, 'elec', st.season || 1); // BLK / kWh

export function installed(st) {
  const out = [];
  for (const rig of st.rigs) for (const id of rig) if (id) out.push(id);
  return out;
}

export function rates(st, day) {
  const R = reward(day);
  const N = netHash(day, st.season || 1);
  const e = elecPrice(st, day);
  const perMH = ((60 * R) / N) * boost(st, day) * evMul(day, 'hash', st.season || 1);
  const on = new Set();
  for (const id of installed(st)) {
    const s = cardStats(st.cards[id]);
    if (s.mh * perMH > (s.w / 1000) * e) on.add(id);
  }
  let h = 0;
  let w = 0;
  for (const id of on) {
    const s = cardStats(st.cards[id]);
    h += s.mh;
    w += s.w;
  }
  const gross = h * perMH;
  const elec = (w / 1000) * e;
  return { on, hash: h, watts: w, gross, elec, net: gross - elec, perMH, R, N, boost: boost(st, day) };
}

export function cardEconomics(st, c, day) {
  const r = rates(st, day);
  const s = cardStats(c);
  const gross = s.mh * r.perMH;
  const elec = (s.w / 1000) * elecPrice(st, day);
  return { gross, elec, net: gross - elec, profitable: gross > elec };
}

// ---------- season ----------
// Badge ladder: metals, then stones. Onyx, Topaz and Sapphire are the names of Gno.land testnets;
// Pearl is our development network (pearl-1).
// Thresholds (2026-11-15) come from a player population simulation: tools/badge-population.mjs, 600 players
// (a mix of play frequency, skill, late joining and dropping out; the mix is a hypothesis). The thresholds
// were read from target shares so each badge lands on a balanced slice of the population, with no pile-up:
// the share earning at least that badge is roughly
// Copper 65% · Bronze 55% · Silver 46% · Gold 36% · Platinum 27% · Onyx 20% · Topaz 14% · Pearl 8% ·
// Sapphire 4% · Diamond 2%. Copper and Bronze are 100k / 250k at Hazen's request (they need regular play).
// Nobody in the population reached the old 6M Diamond (the best was 5.1M) and Onyx had a 14% pile-up.
// start: the starting cards the badge grants for the next season.
export const BADGES = [
  { name: 'Copper', min: 100000, start: [1, 1] },
  { name: 'Bronze', min: 250000, start: [2] },
  { name: 'Silver', min: 650000, start: [2, 1] },
  { name: 'Gold', min: 1300000, start: [3] },
  { name: 'Platinum', min: 2100000, start: [3, 2] },
  { name: 'Onyx', min: 2700000, start: [4] },
  { name: 'Topaz', min: 3000000, start: [4, 1] },
  { name: 'Pearl', min: 3300000, start: [4, 2] },
  { name: 'Sapphire', min: 4200000, start: [4, 3] },
  { name: 'Diamond', min: 5200000, start: [4, 4] }, // 2026-11-16: with events 2.7% of the population earned it → best ~2%
];
export const seasonEnd = (st) => st.seasonStart + NET.seasonDays * DAY;
export const seasonOver = (st, now) => now >= seasonEnd(st);
export function badgeOf(value) {
  let b = null;
  for (const x of BADGES) if (value >= x.min) b = x;
  return b;
}

// event: limited season name (e.g. "Winter 2026"); the badge is recorded in history under this name and never issued again.
export function newSeason(st, now, event = null) {
  settle(st, now);
  const badge = badgeOf(st.value || 0);
  const history = [...(st.history || []), { season: st.season || 1, value: Math.round(st.value || 0), mined: Math.round(st.mined), badge: badge?.name ?? null, room: st.room, event }];
  const next = newState(now);
  next.season = (st.season || 1) + 1;
  next.history = history;
  const start = badge?.start ?? [1];
  next.cards = {};
  next.rigs = [[null, null, null, null]];
  start.forEach((t, k) => {
    next.cards[k + 1] = { t, oc: 0 };
    next.rigs[0][k] = k + 1;
  });
  next.nextId = start.length + 1;
  return next;
}

// ---------- time ----------
export const watchHours = (st) => WATCH[st.watch];

export function settle(st, now) {
  const end = Math.min(now, st.lastClaim + watchHours(st) * HOUR, seasonEnd(st));
  let t = st.last;
  let got = 0;
  let elec = 0;
  let value = 0;
  while (t < end) {
    const dt = Math.min(STEP, end - t);
    const day = dayOf(st, t + dt / 2);
    const r = rates(st, day);
    got += (r.net * dt) / HOUR;
    value += ((r.net * dt) / HOUR) * valueIndex(day);
    elec += (r.elec * dt) / HOUR;
    t += dt;
  }
  st.pool += got;
  st.mined += got;
  st.value = (st.value || 0) + value;
  st.spentElec += elec;
  st.last = Math.max(st.last, now);
  return got;
}

export const stopped = (st, now) => now >= st.lastClaim + watchHours(st) * HOUR;

export function claim(st, now) {
  settle(st, now);
  const got = st.pool;
  st.wallet += got;
  st.pool = 0;
  st.lastClaim = now;
  return got;
}

// ---------- market ----------
export const unlocked = (st, t) => (st.value || 0) >= card(t).unlock;
export const available = (st, t, now) => released(t, dayOf(st, now)) && unlocked(st, t);

function spend(st, p) {
  if (st.wallet < p) throw new Error('Not enough BLK');
  st.wallet -= p;
}

export function freeSlot(st) {
  for (let r = 0; r < st.rigs.length; r++) {
    const s = st.rigs[r].indexOf(null);
    if (s >= 0) return [r, s];
  }
  return null;
}

export function buyCard(st, t, now, price = null, offer = false, rgb = false) {
  settle(st, now);
  if (!released(t, dayOf(st, now))) throw new Error('Not released yet');
  if (rgb && !rgbOk(t)) throw new Error('No RGB edition for this model');
  if (price === null) price = editionPrice(st, t, now, rgb);
  if (!unlocked(st, t) && !offer) throw new Error('This card is still locked');
  const slot = freeSlot(st);
  if (!slot) throw new Error('No free slot: buy a rig or sell a card');
  spend(st, price);
  const id = st.nextId++;
  st.cards[id] = rgb ? { t, oc: 0, rgb: true } : { t, oc: 0 };
  st.rigs[slot[0]][slot[1]] = id;
  return id;
}

export const sellValue = (st, c, now) => Math.floor(cardPrice(st, c.t, now) * (c.rgb ? RGB.sellBack : SELL_BACK));

export function sellCard(st, id, now) {
  settle(st, now);
  const c = st.cards[id];
  if (!c) throw new Error('No such card');
  for (const rig of st.rigs) {
    const i = rig.indexOf(id);
    if (i >= 0) rig[i] = null;
  }
  delete st.cards[id];
  const v = sellValue(st, c, now);
  st.wallet += v;
  return v;
}

export const ocPrice = (st, c, now) => (c.oc >= OC.max ? null : px(st, now, card(c.t).price * OC.cost * (c.oc + 1)));

export function overclock(st, id, now) {
  settle(st, now);
  const c = st.cards[id];
  const p = ocPrice(st, c, now);
  if (p === null) throw new Error('Already at max overclock');
  spend(st, p);
  c.oc++;
  return p;
}

export function rigPrice(st, now) {
  if (st.rigs.length >= ROOMS[st.room].rigs) return null;
  return px(st, now, RIG_PRICE.base * RIG_PRICE.growth ** (st.rigs.length - 1));
}

export function buyRig(st, now) {
  settle(st, now);
  const p = rigPrice(st, now);
  if (p === null) throw new Error('Room is full: move to a bigger facility');
  spend(st, p);
  st.rigs.push(new Array(ROOMS[st.room].slots).fill(null));
  return p;
}

export const roomPrice = (st, now) => (ROOMS[st.room + 1] ? px(st, now, ROOMS[st.room + 1].price) : null);

export function moveRoom(st, now) {
  settle(st, now);
  const p = roomPrice(st, now);
  if (p === null) throw new Error('Already in the largest facility');
  spend(st, p);
  st.room++;
  const slots = ROOMS[st.room].slots;
  for (const rig of st.rigs) while (rig.length < slots) rig.push(null);
  return p;
}

export const watchPrice = (st, now) => (WATCH_PRICE[st.watch + 1] !== undefined ? px(st, now, WATCH_PRICE[st.watch + 1]) : null);

export function upgradeWatch(st, now) {
  settle(st, now);
  const p = watchPrice(st, now);
  if (p === null) throw new Error('Monitoring is already at the top tier');
  spend(st, p);
  st.watch++;
  return p;
}

// Daily deals: the same 3 offers for everyone. One is early access to the next locked model.
export function offers(st, now) {
  const day = dayOf(st, now);
  const d = Math.floor(day);
  const open = CARDS.filter((c) => available(st, c.t, now));
  const next = CARDS.find((c) => released(c.t, day) && !unlocked(st, c.t));
  const list = [];
  const pool = open.slice(-6);
  for (let k = 0; k < 3; k++) {
    const early = k === 2 && !!next;
    // the same model must not appear twice on one day: remove the pick from the pool
    const pick = Math.floor(((noise(d, 50 + k) + 1) / 2) * pool.length) % Math.max(1, pool.length);
    const c = early ? next : pool.length ? pool.splice(pick, 1)[0] : open[0];
    const off = early ? 0 : 0.15 + Math.round(((noise(d, 60 + k) + 1) / 2) * 4) * 0.05;
    // on some days the deal card is the RGB edition
    const rgb = !early && rgbOk(c.t) && noise(d, 70 + k) > 0.2;
    const price = Math.max(1, Math.round(editionPrice(st, c.t, now, rgb) * (early ? 1.25 : 1 - off)));
    list.push({ k, day: d, t: c.t, price, early, off, rgb });
  }
  return list;
}

export function buyOffer(st, k, now) {
  const o = offers(st, now)[k];
  const key = `${o.day}:${k}`;
  if (st.offersBought.includes(key)) throw new Error('Offer already taken');
  const id = buyCard(st, o.t, now, o.price, true, !!o.rgb);
  st.offersBought = [...st.offersBought.filter((x) => x.startsWith(`${o.day}:`)), key];
  return id;
}

// ---------- convert a rig to a single model ----------
// The player picks a model: every slot in the rig is filled with it. Cards that already are that model
// (same edition) stay in place; the others are sold at resale value and new ones bought at the current price.
// The difference leaves the wallet (upgrade) or, if the old cards are worth more, enters it (downgrade).
export function rigPlan(st, r, t, now, rgb = false) {
  const rig = st.rigs[r];
  if (!rig) throw new Error('No such rig');
  if (!released(t, dayOf(st, now))) throw new Error('Not released yet');
  if (!unlocked(st, t)) throw new Error('This card is still locked');
  if (rgb && !rgbOk(t)) throw new Error('No RGB edition for this model');
  const price = editionPrice(st, t, now, rgb);
  const sell = [];
  let buys = 0;
  let keep = 0;
  let refund = 0;
  let lostOc = 0;
  for (const id of rig) {
    const c = id ? st.cards[id] : null;
    if (c && c.t === t && !!c.rgb === rgb) {
      keep++;
      continue;
    }
    if (c) {
      refund += sellValue(st, c, now);
      lostOc += c.oc;
      sell.push(id);
    }
    buys++;
  }
  return { buys, keep, sell, refund, price, cost: buys * price, net: buys * price - refund, lostOc };
}

export function rigSwap(st, r, t, now, rgb = false) {
  settle(st, now);
  const p = rigPlan(st, r, t, now, rgb);
  if (p.buys === 0) throw new Error('This rig already runs only this model');
  if (st.wallet < p.net) throw new Error('Not enough BLK');
  const rig = st.rigs[r];
  for (const id of p.sell) {
    rig[rig.indexOf(id)] = null;
    delete st.cards[id];
  }
  st.wallet -= p.net;
  const ids = [];
  rig.forEach((id, k) => {
    if (id) return;
    const nid = st.nextId++;
    st.cards[nid] = rgb ? { t, oc: 0, rgb: true } : { t, oc: 0 };
    rig[k] = nid;
    ids.push(nid);
  });
  return { ...p, ids };
}

// ---------- bulk overclock ----------
// Overclocks the given cards by one level each; only those that raise the hourly net earnings (OC also
// raises power draw, so with expensive electricity it can lower profit). Starts with the fastest payback,
// as far as the money goes.
export function ocPlan(st, ids, now) {
  const day = dayOf(st, now);
  const items = [];
  for (const id of new Set(ids)) { // a card passed twice counts once
    const c = st.cards[id];
    if (!c) continue;
    const price = ocPrice(st, c, now);
    if (price === null) continue;
    const before = cardEconomics(st, c, day);
    const after = cardEconomics(st, { ...c, oc: c.oc + 1 }, day);
    const gain = (after.profitable ? after.net : 0) - (before.profitable ? before.net : 0);
    if (gain > 0) items.push({ id, price, gain });
  }
  items.sort((a, b) => a.price / a.gain - b.price / b.gain);
  return { items, cost: items.reduce((s, x) => s + x.price, 0), gain: items.reduce((s, x) => s + x.gain, 0) };
}

export function ocMany(st, ids, now) {
  settle(st, now);
  const p = ocPlan(st, ids, now);
  if (!p.items.length) throw new Error('No card here gains from another overclock level');
  let n = 0;
  let cost = 0;
  let gain = 0;
  const done = [];
  for (const x of p.items) {
    if (st.wallet < x.price) continue;
    st.wallet -= x.price;
    st.cards[x.id].oc++;
    n++;
    cost += x.price;
    gain += x.gain;
    done.push(x.id);
  }
  if (!n) throw new Error('Not enough BLK');
  return { n, cost, gain, ids: done, all: p.items.length };
}
