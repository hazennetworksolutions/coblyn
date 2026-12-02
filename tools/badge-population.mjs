// Badge thresholds from a simulated player population instead of a few hand-picked agents.
// Each player gets a play rhythm, a skill level, a join day and maybe a quit day; the season-end
// values give the distribution, and thresholds are read at target shares (e.g. Diamond = top ~1.5%).
// The population mix is a hypothesis until real players exist; change MIX to test other assumptions.
// Usage: node tools/badge-population.mjs [players=160] [seed=7]
import { fileURLToPath } from 'node:url';
import * as E from '../web/miner/economy.js';
import { run } from './miner-sim.mjs';

let s = 1;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (list) => {
  let r = rnd();
  for (const [w, v] of list) if ((r -= w) <= 0) return v;
  return list[list.length - 1][1];
};

// Play rhythm (sessions per day) and share of players. Hypothesis.
export const MIX = [
  [0.15, { name: 'twice a week', every: 3.5, perDay: 1 }],
  [0.2, { name: 'every other day', every: 2, perDay: 1 }],
  [0.35, { name: 'daily', every: 1, perDay: 1 }],
  [0.2, { name: 'twice a day', every: 1, perDay: 2 }],
  [0.1, { name: 'three times a day', every: 1, perDay: 3 }],
];

export function player() {
  const rhythm = pick(MIX);
  const skill = pick([
    [0.45, { maxMoves: 4, noOc: true, pickTop: 3, bulkOc: true }], // casual: big buttons only
    [0.35, { maxMoves: 6, noOc: true, pickTop: 3, bulkOc: true }], // regular
    [0.15, { maxMoves: 10, noOc: false, pickTop: 2, bulkOc: true }], // skilled
    [0.05, null], // optimiser
  ]);
  const startDay = rnd() < 0.7 ? 0 : 1 + Math.floor(rnd() * 14);
  const quit = rnd() < 0.25 ? startDay + 3 + Math.floor(rnd() * 12) : 99; // a quarter stop playing
  const skip = 0.1 + rnd() * 0.15; // missed sessions
  const hours = [[20], [9, 21], [9, 14, 21]][rhythm.perDay - 1];
  const phase = rnd() * rhythm.every;
  const plan = (d) => {
    const day = d + startDay;
    if (day >= quit) return [];
    if (rhythm.every > 1 && Math.floor((d + phase) % rhythm.every) !== 0) return [];
    return hours.filter(() => rnd() > skip).map((h) => [h, 10]);
  };
  return { rhythm: rhythm.name, skill: skill ? skill.maxMoves : 'opt', startDay, quit, plan, human: skill };
}

export function population(n = 160, seed = 7) {
  s = seed;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = player();
    const st = run('', p.plan, { quiet: true, human: p.human, startDay: p.startDay });
    out.push({ ...p, value: st.value, room: st.room });
  }
  return out.sort((a, b) => a.value - b.value);
}

// value at which `share` of players are at or above
export const atTop = (vals, share) => vals[Math.min(vals.length - 1, Math.floor(vals.length * (1 - share)))];

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const n = Number(process.argv[2] || 160);
  const pop = population(n, Number(process.argv[3] || 7));
  const v = pop.map((p) => p.value);
  const q = (x) => (atTop(v, x) / 1e6).toFixed(2) + 'M';
  console.log(`${n} players · median ${q(0.5)} · top 25% ${q(0.25)} · top 10% ${q(0.1)} · top 5% ${q(0.05)} · top 2% ${q(0.02)} · top 1% ${q(0.01)} · max ${(v[v.length - 1] / 1e6).toFixed(2)}M`);
  const counts = {};
  for (const p of pop) {
    const b = E.badgeOf(p.value)?.name ?? 'none';
    counts[b] = (counts[b] || 0) + 1;
  }
  console.log('current badges: ' + ['none', ...E.BADGES.map((b) => b.name)].map((b) => `${b} ${(((counts[b] || 0) / n) * 100).toFixed(0)}%`).join(' · '));
  console.log(JSON.stringify(v.map((x) => Math.round(x))));
}
