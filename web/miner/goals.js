// Retention helpers that live only in this browser (never in the save or on chain, and they give no
// BLK, so the economy the realm replays stays the same):
// - nextGoal(): the single most useful thing to do now, with progress;
// - daily tasks: three small goals a day, the same for everyone, and a streak of completed days;
// - trophies: unlocked by streaks and achievements, shown on a shelf in the room.
import * as E from './economy.js?v=4';

const DAY = 86400000;
const HOUR = 3600000;
const fmt = (v) => (v >= 1e6 ? `${+(v / 1e6).toFixed(2)}M` : v >= 1e4 ? `${Math.round(v / 1e3)}k` : Math.round(v).toLocaleString('en-US'));
const clamp01 = (x) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));

// ---------- next goal ----------
// The best card to buy now: available, highest net earnings per BLK of price (shortest payback).
function bestCard(st, now) {
  const day = E.dayOf(st, now);
  let best = null;
  for (let t = 1; t <= 16; t++) {
    if (!E.available(st, t, now)) continue;
    const c = E.card(t);
    const price = E.cardPrice(st, t, now);
    const ec = E.cardEconomics(st, { t, oc: 0 }, day);
    if (!ec.profitable) continue;
    const score = ec.net / price;
    if (!best || score > best.score) best = { t, name: c.name, price, score };
  }
  return best;
}

// Returns { id, title, detail, progress (0..1), go } where go names the control to show:
// 'collect' | 'market' | 'rig' | 'move' | 'watch' | 'cards' | 'badge'.
export function nextGoal(st, now) {
  const watchEnd = st.lastClaim + E.watchHours(st) * HOUR;
  const left = watchEnd - now;
  const winHours = E.watchHours(st);
  // 1. rigs stopped or about to stop: nothing else matters
  if (left <= 0) return { id: 'restart', title: 'Collect to restart your rigs', detail: 'The monitoring window ran out: your rigs are idle.', progress: 0, go: 'collect', urgent: true };
  if (left < Math.min(2 * HOUR, winHours * HOUR * 0.2)) {
    return { id: 'collect-soon', title: `Collect within ${Math.max(1, Math.round(left / 60000))} min`, detail: 'Your rigs stop when the bar runs out.', progress: clamp01(left / (winHours * HOUR)), go: 'collect', urgent: true };
  }
  const installed = E.installed(st).length;
  const slots = st.rigs.reduce((n, r) => n + r.length, 0);
  const free = E.freeSlot(st);
  const best = bestCard(st, now);
  const wallet = st.wallet + st.pool;
  // 2. an empty slot: fill it (today's offer when it is the cheaper way)
  if (free) {
    const offer = E.offers(st, now).filter((o) => !o.early && !(st.offersBought || []).includes(`${o.day}:${o.k}`)).sort((a, b) => a.price - b.price)[0];
    if (offer && (!best || offer.price <= best.price)) {
      const name = `${E.card(offer.t).name}${offer.rgb ? ' RGB' : ''}`;
      if (st.wallet >= offer.price) return { id: 'offer', title: `Take today's ${name} offer`, detail: `−${Math.round(offer.off * 100)}% · ${installed}/${slots} slots used`, progress: clamp01(installed / slots), go: 'market' };
      if (wallet >= offer.price) return { id: 'collect-offer', title: `Collect, then take today's ${name} offer`, detail: `Wallet + pool: ${fmt(wallet)} / ${fmt(offer.price)} BLK`, progress: clamp01(st.wallet / offer.price), go: 'collect' };
      return { id: 'save-offer', title: `Save for today's ${name} offer`, detail: `${fmt(wallet)} / ${fmt(offer.price)} BLK (wallet + pool)`, progress: clamp01(wallet / offer.price), go: 'market' };
    }
  }
  if (free && best) {
    if (st.wallet >= best.price) return { id: 'fill', title: `Buy a ${best.name}`, detail: `${installed}/${slots} slots used: an empty slot earns nothing.`, progress: clamp01(installed / slots), go: 'market' };
    if (wallet >= best.price) return { id: 'collect-card', title: `Collect, then buy a ${best.name}`, detail: `Wallet + pool: ${fmt(wallet)} / ${fmt(best.price)} BLK`, progress: clamp01(st.wallet / best.price), go: 'collect' };
    return { id: 'save-card', title: `Save for a ${best.name}`, detail: `${fmt(wallet)} / ${fmt(best.price)} BLK (wallet + pool)`, progress: clamp01(wallet / best.price), go: 'market' };
  }
  // 3. all slots full: a new rig, or a bigger room
  const rigP = E.rigPrice(st, now);
  if (!free && rigP !== null) {
    return { id: 'rig', title: `${st.wallet < rigP && wallet >= rigP ? 'Collect, then buy' : 'Buy'} rig ${st.rigs.length + 1} of ${E.ROOMS[st.room].rigs}`, detail: `${fmt(wallet)} / ${fmt(rigP)} BLK (wallet + pool)`, progress: clamp01(wallet / rigP), go: st.wallet < rigP && wallet >= rigP ? 'collect' : 'rig' };
  }
  const roomP = E.roomPrice(st, now);
  if (!free && roomP !== null) {
    const next = E.ROOMS[st.room + 1];
    return { id: 'move', title: `${st.wallet < roomP && wallet >= roomP ? 'Collect, then move' : 'Move'} to the ${next.name}`, detail: `${fmt(wallet)} / ${fmt(roomP)} BLK · ${next.rigs} rigs × ${next.slots} slots, cheaper power`, progress: clamp01(wallet / roomP), go: st.wallet < roomP && wallet >= roomP ? 'collect' : 'move' };
  }
  // 4. a longer monitoring window when the player often lets the rigs stop
  const wp = E.watchPrice(st, now);
  if (wp !== null && st.watch === 0 && st.wallet >= wp) return { id: 'watch', title: `Upgrade monitoring to ${E.WATCH[1]} h`, detail: 'Fewer visits needed to keep the rigs running.', progress: 1, go: 'watch' };
  // 5. cards that stopped paying for their power
  const day = E.dayOf(st, now);
  const r = E.rates(st, day);
  const idle = E.installed(st).filter((id) => !r.on.has(id)).length;
  if (idle > 0) return { id: 'swap', title: `Replace ${idle} idle card${idle === 1 ? '' : 's'}`, detail: 'They cost more power than they earn. Swap the rig to a newer model.', progress: clamp01(1 - idle / Math.max(1, installed)), go: 'cards' };
  // 6. the badge ladder
  const v = st.value || 0;
  const nb = E.BADGES.find((b) => v < b.min);
  if (nb) {
    const prev = [...E.BADGES].reverse().find((b) => v >= b.min);
    const from = prev ? prev.min : 0;
    return { id: 'badge', title: `Reach ${nb.name}`, detail: `Score ${fmt(v)} / ${fmt(nb.min)}`, progress: clamp01((v - from) / (nb.min - from)), go: 'badge' };
  }
  return { id: 'top', title: 'Diamond reached', detail: 'Keep the farm running to the season end.', progress: 1, go: 'badge' };
}

// ---------- daily tasks and streak ----------
// Counters come from the action log letters (b buy, o offer, c/C overclock, r rig, m move, u watch,
// w swap, s sell) plus K (Collect) and S (share). A day is the UTC calendar day of the game clock.
const TASKS = [
  { id: 'collect2', text: 'Collect 2 times', key: 'K', n: 2 },
  { id: 'collect3', text: 'Collect 3 times', key: 'K', n: 3 },
  { id: 'buy1', text: 'Buy a card', key: 'buy', n: 1 },
  { id: 'buy2', text: 'Buy 2 cards', key: 'buy', n: 2 },
  { id: 'offer', text: "Take one of today's offers", key: 'o', n: 1 },
  { id: 'oc', text: 'Overclock a card', key: 'oc', n: 1 },
  { id: 'earn', text: 'Mine {x} BLK today', key: 'mined', n: 0 },
  { id: 'share', text: 'Share your farm', key: 'S', n: 1 },
];
// Deterministic pick: three different tasks per day, always one Collect task and one "earn" task.
function hash(n) {
  let x = (n * 2654435761) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x45d9f3b) >>> 0;
  x ^= x >>> 16;
  return x;
}
export const dayKey = (now) => Math.floor(now / DAY);
function pickTasks(dk) {
  const collect = hash(dk) % 2 === 0 ? 'collect2' : 'collect3';
  const others = ['buy1', 'buy2', 'offer', 'oc', 'share'];
  const third = others[hash(dk + 7) % others.length];
  return [collect, 'earn', third];
}

export function loadDaily(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch { return {}; }
}
export function storeDaily(key, d) {
  try { localStorage.setItem(key, JSON.stringify(d)); } catch { /* storage unavailable */ }
}

// Moves the record to today (keeping the streak if yesterday was completed) and returns it.
export function today(d, st, now) {
  const dk = dayKey(now);
  if (d.day !== dk) {
    const wasDone = d.day === dk - 1 && d.complete;
    if (!wasDone && d.day !== undefined && d.day !== dk) d.streak = 0;
    d.day = dk;
    d.tasks = pickTasks(dk);
    d.counts = {};
    d.complete = false;
    d.minedAt = st.mined || 0;
    // earn goal: about 6 hours of the current net income, at least 10 BLK
    const net = Math.max(0, E.installed(st).reduce((n, id) => {
      const ec = E.cardEconomics(st, st.cards[id], E.dayOf(st, now));
      return n + (ec.profitable ? ec.net : 0);
    }, 0));
    d.earn = Math.max(10, Math.round(net * 6));
  }
  d.streak ??= 0;
  d.best ??= 0;
  return d;
}

export function count(d, op) {
  if (!d.counts) return;
  const k = op === 'b' || op === 'o' || op === 'w' ? 'buy' : op === 'c' || op === 'C' ? 'oc' : op;
  d.counts[k] = (d.counts[k] || 0) + 1;
  if (op === 'o') d.counts.o = (d.counts.o || 0) + 1; // an offer counts as a buy and as an offer
}

export function taskList(d, st) {
  return (d.tasks || []).map((id) => {
    const t = TASKS.find((x) => x.id === id);
    if (!t) return null;
    if (t.key === 'mined') {
      const got = Math.max(0, (st.mined || 0) - (d.minedAt || 0));
      return { id, text: t.text.replace('{x}', fmt(d.earn)), have: got, need: d.earn, done: got >= d.earn };
    }
    const have = (d.counts || {})[t.key] || 0;
    return { id, text: t.text, have, need: t.n, done: have >= t.n };
  }).filter(Boolean);
}

// Marks the day complete once every task is done; returns true the moment that happens.
export function settleDay(d, st) {
  if (d.complete) return false;
  const list = taskList(d, st);
  if (!list.length || !list.every((t) => t.done)) return false;
  d.complete = true;
  d.streak = (d.streak || 0) + 1;
  d.best = Math.max(d.best || 0, d.streak);
  d.daysDone = (d.daysDone || 0) + 1;
  return true;
}

// ---------- trophies ----------
// Each one is earned once and kept (stored with the achievements' browser data).
export const TROPHIES = [
  { id: 'streak-3', name: 'Copper mug', desc: 'Complete the daily tasks 3 days in a row', kind: 'mug', color: 0xb87333, check: (c) => c.best >= 3 },
  { id: 'streak-7', name: 'Silver cup', desc: 'A 7-day streak', kind: 'cup', color: 0xc9ced6, check: (c) => c.best >= 7 },
  { id: 'streak-14', name: 'Gold cup', desc: 'A 14-day streak', kind: 'cup', color: 0xe0b040, check: (c) => c.best >= 14 },
  { id: 'streak-28', name: 'Crystal pick', desc: 'A 28-day streak: a whole season', kind: 'crystal', color: 0x9fd0ff, check: (c) => c.best >= 28 },
  { id: 'days-10', name: 'Lucky lamp', desc: 'Complete the daily tasks on 10 days', kind: 'lamp', color: 0xf2a23a, check: (c) => c.daysDone >= 10 },
  { id: 'ach-5', name: 'Bronze plaque', desc: 'Unlock 5 achievements', kind: 'plaque', color: 0xa0652c, check: (c) => c.ach >= 5 },
  { id: 'ach-15', name: 'Silver plaque', desc: 'Unlock 15 achievements', kind: 'plaque', color: 0xb9c2ce, check: (c) => c.ach >= 15 },
  { id: 'ach-all', name: 'Golden gnome', desc: 'Unlock every achievement', kind: 'gnome', color: 0xe0b040, check: (c) => c.ach >= c.achAll },
];
export function trophiesEarned(ctx) {
  return TROPHIES.filter((t) => {
    try { return t.check(ctx); } catch { return false; }
  }).map((t) => t.id);
}
