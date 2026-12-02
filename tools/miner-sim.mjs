// Balance of the mining economy: proxy players play the 28-day season.
// Usage: node tools/miner-sim.mjs
// On every login the proxy: collects, sells unprofitable cards, then spends the money on whatever
// yields the most hourly net earnings per BLK (buy a card, replace a weak card, overclock, rig, room, monitoring).
import { fileURLToPath } from 'node:url';
import * as E from '../web/miner/economy.js';

const MIN = 60000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function netOf(st, now) {
  return E.rates(st, E.dayOf(st, now)).net;
}

function tryAction(st, now, fn) {
  const copy = structuredClone(st);
  try {
    fn(copy);
  } catch {
    return null;
  }
  return copy;
}

// Next best move: (net gain) / price. As a rough estimate of future profit, the card's
// economics 2 days later are also counted (rewards efficient cards).
let RGB_MODE = false; // true: the proxy buys every card that has an RGB edition as RGB
// Imperfect human proxy: at most maxMoves moves per session, may not know about overclocking (noOc),
// picks randomly among the first pickTop candidates instead of the best move (fixed seed).
let HUMAN = null;
let SWAP = false; // the proxy uses rig swap
let seed = 1;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const buy = (s, t, now) => E.buyCard(s, t, now, null, false, RGB_MODE && E.rgbOk(t));
const priceOf = (st, t, now) => E.editionPrice(st, t, now, RGB_MODE && E.rgbOk(t));
function bestMove(st, now) {
  const day = E.dayOf(st, now);
  const base = netOf(st, now) + netOf(st, now + 2 * DAY);
  const cands = [];
  const consider = (label, cost, fn) => {
    if (cost === null || cost > st.wallet) return;
    const next = tryAction(st, now, fn);
    if (!next) return;
    const gain = netOf(next, now) + netOf(next, now + 2 * DAY) - base;
    cands.push({ label, cost, gain, v: gain / Math.max(1, cost), next });
  };
  // weakest card: the one with the lowest current net earnings
  const weak = E.installed(st).sort((a, b) => E.cardEconomics(st, st.cards[a], day).net - E.cardEconomics(st, st.cards[b], day).net)[0];
  for (const c of E.CARDS) {
    if (!E.available(st, c.t, now)) continue;
    const cp = priceOf(st, c.t, now);
    if (E.freeSlot(st)) consider(`buy ${c.name}`, cp, (s) => buy(s, c.t, now));
    else {
      if (weak && st.cards[weak].t !== c.t) {
        const back = E.sellValue(st, st.cards[weak], now);
        consider(`replace ${E.card(st.cards[weak].t).name}→${c.name}`, cp - back, (s) => {
          E.sellCard(s, weak, now);
          buy(s, c.t, now);
        });
      }
    }
  }
  // Rig swap: convert a rig to one of the two most efficient models in one move (a big convenience for humans).
  if (SWAP) {
    const top = E.CARDS.filter((c) => E.available(st, c.t, now))
      .map((c) => ({ t: c.t, v: E.cardEconomics(st, { t: c.t, oc: 0 }, day).net / E.cardPrice(st, c.t, now) }))
      .filter((x) => x.v > 0)
      .sort((a, b) => b.v - a.v)
      .slice(0, 2);
    st.rigs.forEach((rig, r) => {
      for (const { t } of top) {
        let p;
        try {
          p = E.rigPlan(st, r, t, now);
        } catch {
          continue;
        }
        if (p.buys > 0) consider(`rig${r + 1}→${E.card(t).name}`, Math.max(1, p.net), (s) => E.rigSwap(s, r, t, now));
      }
    });
  }
  // Bulk overclock (one click): every profitable card +1 level.
  if (HUMAN?.bulkOc) {
    const p = E.ocPlan(st, E.installed(st), now);
    if (p.items.length) consider('oc hepsi', Math.min(st.wallet, p.cost), (s) => E.ocMany(s, E.installed(s), now));
  }
  for (const id of HUMAN?.noOc ? [] : E.installed(st)) {
    const p = E.ocPrice(st, st.cards[id], now);
    consider(`oc T${st.cards[id].t}`, p, (s) => E.overclock(s, id, now));
  }
  // Infrastructure: does not raise net directly; once the slots are full, measure its value with a card purchase.
  if (!E.freeSlot(st)) {
    const rp = E.rigPrice(st, now);
    if (rp !== null) {
      // card to put in the rig: among unlocked models, the one with the most net per price
      let t = 1;
      let bestV = -1;
      for (const c of E.CARDS) {
        if (!E.available(st, c.t, now)) continue;
        const v = E.cardEconomics(st, { t: c.t, oc: 0 }, day).net / E.cardPrice(st, c.t, now);
        if (v > bestV) [bestV, t] = [v, c.t];
      }
      consider(`rig+${E.card(t).name}`, rp + priceOf(st, t, now), (s) => {
        E.buyRig(s, now);
        buy(s, t, now);
      });
    } else {
    }
  }
  // Room: if the rigs are full and the money is enough, move; otherwise save up (only make
  // moves that pay back quickly: payback < 12 hours).
  const roomP = E.roomPrice(st, now);
  const saving = roomP !== null && E.rigPrice(st, now) === null && !E.freeSlot(st);
  if (saving && st.wallet >= roomP) return { label: 'room', act: (s) => E.moveRoom(s, now) };
  const quick = (c) => !saving || c.cost / Math.max(1e-9, c.gain / 2) < 12;
  const ranked = cands.filter((c) => c.gain > 0 && quick(c)).sort((a, b) => b.v - a.v);
  const good = HUMAN?.pickTop ? ranked[Math.floor(rnd() * Math.min(HUMAN.pickTop, ranked.length))] : ranked[0];
  if (good) return { label: good.label, next: good.next };
  return null;
}

function session(st, now, log) {
  E.claim(st, now);
  // sell cards that are unprofitable and take up space
  const r = E.rates(st, E.dayOf(st, now));
  for (const id of E.installed(st)) if (!r.on.has(id)) E.sellCard(st, id, now);
  for (let k = 0; k < (HUMAN?.maxMoves ?? 60); k++) {
    const m = bestMove(st, now);
    if (!m) break;
    if (m.act) m.act(st);
    else Object.assign(st, m.next);
    log.push(m.label);
  }
}

export function run(name, plan, { days = 28, startDay = 0, watchBuy = true, quiet = false, rgb = false, human = null, swap = false, season = 1 } = {}) {
  RGB_MODE = rgb;
  HUMAN = human;
  SWAP = swap;
  seed = 1;
  const t0 = 0;
  const st = E.newState(t0);
  st.season = season; // the daily event calendar depends on the season
  st.seasonStart = t0 - startDay * DAY;
  st.born = t0;
  const marks = {};
  const rows = [];
  const moves = [];
  let sessions = 0;
  const gap = (d) => {
    const hs = plan(d + 1).map((x) => x[0]);
    return hs.length <= 1 ? 24 : Math.max(...hs.map((h, i) => (hs[(i + 1) % hs.length] - h + 24) % 24 || 24));
  };
  for (let d = 0; d < days - startDay; d++) {
    for (const [h, mins] of plan(d)) {
      for (let m = 0; m <= mins; m += 5) {
        const now = t0 + d * DAY + h * HOUR + m * MIN;
        session(st, now, moves);
        // Monitoring: upgrade if the gap between sessions is longer than monitoring and the money is enough.
        if (watchBuy && E.watchPrice(st, now) !== null && gap(d) > E.watchHours(st) && st.wallet >= E.watchPrice(st, now)) E.upgradeWatch(st, now);
      }
      sessions++;
      const now = t0 + d * DAY + h * HOUR;
      for (const id of E.installed(st)) {
        const c = E.card(st.cards[id].t);
        const k = c.name.split(' ')[0];
        if (!marks[k]) marks[k] = d + startDay + h / 24;
        if (c.cls === 3 && !marks[k + 'Max']) marks[k + 'Max'] = d + startDay + h / 24;
      }
      for (let rm = 1; rm < E.ROOMS.length; rm++) if (!marks['R' + rm] && st.room >= rm) marks['R' + rm] = d + startDay + h / 24;
    }
    const now = t0 + (d + 1) * DAY - 1;
    E.settle(st, now);
    const r = E.rates(st, E.dayOf(st, now));
    if ([0, 1, 2, 6, 7, 13, 14, 20, 27].includes(d + startDay)) {
      rows.push(
        `day ${String(d + startDay + 1).padStart(2)}: hash ${Math.round(r.hash).toString().padStart(6)} MH/s · net ${r.net.toFixed(1).padStart(7)} BLK/h · cards ${E.installed(st).length} (off ${E.installed(st).length - r.on.size}) · series ${[...new Set(E.installed(st).map((i) => E.card(st.cards[i].t).name.split(' ')[0]))].join('/')} · room ${E.ROOMS[st.room].name} · value ${Math.round(st.value)}`,
      );
    }
  }
  st.marks = marks;
  if (quiet) return st;
  const f = (x) => (x === undefined ? '—' : `day ${x.toFixed(1)}`);
  console.log(`\n== ${name}`);
  console.log(`Volt ${f(marks.Volt)} · Storm ${f(marks.Storm)} · Quasar ${f(marks.Quasar)} · SparkMax ${f(marks.SparkMax)} · QuasarMax ${f(marks.QuasarMax)} | ${E.ROOMS.slice(1).map((r, i) => `${r.name} ${f(marks['R' + (i + 1)])}`).join(' · ')}`);
  for (const r of rows) console.log('  ' + r);
  return st;
}

export const plans = {
  active: (d) => (d === 0 ? [[10, 30], [14, 10], [21, 10]] : [[9, 10], [14, 10], [21, 10]]),
  casual: (d) => (d === 0 ? [[20, 30]] : [[20, 10]]),
  bot: () => Array.from({ length: 24 }, (_, h) => [h, 0]),
};

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const active = run('Active: 3 times a day × 10 min (first day 30 min)', plans.active);
  const casual = run('Daily: once a day × 10 min', plans.casual);
  const bot = run('Bot: every hour', plans.bot);
  const late = run('Late joiner: starts on day 14, 3 times a day', (d) => [[9, 10], [14, 10], [21, 10]], { startDay: 14 });
  // Imperfect human proxies: the badge thresholds were chosen based on these.
  const human = { maxMoves: 4, noOc: true, pickTop: 3 };
  const skilled = { maxMoves: 10, noOc: false, pickTop: 2 };
  const skipWeekly = (d) => (d % 7 === 5 ? [] : plans.casual(d));
  const two = (d) => (d % 2 === 0 ? [[20, 10]] : []);
  const H = [
    ['active skilled', run('', plans.active, { quiet: true, human: skilled })],
    ['daily skilled', run('', skipWeekly, { quiet: true, human: skilled })],
    ['active human', run('', plans.active, { quiet: true, human })],
    ['daily human', run('', skipWeekly, { quiet: true, human })],
    ['every-other-day human', run('', two, { quiet: true, human })],
  ];
  console.log('\nHuman proxies: ' + H.map(([n, s]) => `${n} ${(s.value / 1e6).toFixed(2)}M (${E.badgeOf(s.value)?.name ?? 'no badge'})`).join(' · '));
  const activeRgb = run('Active, always buys RGB', plans.active, { rgb: true });
  const casualRgb = run('Daily, always buys RGB', plans.casual, { rgb: true });
  console.log(`\nRGB strategy: active ${Math.round(activeRgb.value)} (×${(activeRgb.value / active.value).toFixed(3)} vs standard) · daily ${Math.round(casualRgb.value)} (×${(casualRgb.value / casual.value).toFixed(3)})`);
  console.log(`\nSeason-end total value: active ${Math.round(active.value)} (${E.badgeOf(active.value)?.name}) · daily ${Math.round(casual.value)} (×${(casual.value / active.value).toFixed(2)}, ${E.badgeOf(casual.value)?.name}) · bot ${Math.round(bot.value)} (×${(bot.value / active.value).toFixed(2)}) · late ${Math.round(late.value)} (${E.badgeOf(late.value)?.name})`);
}
