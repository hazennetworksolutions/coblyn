// Sweeps the economy parameters against the targets (coarse grid). Usage: node tools/miner-tune.mjs
import * as E from '../web/miner/economy.js';
import { run, plans } from './miner-sim.mjs';

const base = E.CARDS.map((c) => ({ ...c }));
const rooms = E.ROOMS.map((r) => ({ ...r }));
function apply({ f, g, n0, room, rigB }) {
  for (const c of E.CARDS) c.price = Math.round(base[0].price / base[0].mh * c.mh * f ** (c.t - 1));
  E.NET.growth = g;
  E.NET.N0 = n0;
  E.ROOMS[1].price = room; E.ROOMS[2].price = room * 20; E.ROOMS[3].price = room * 300;
  E.RIG_PRICE.base = rigB;
}
const target = { T4: 2, T6: 11, R2: 7, R3: 17 };
const res = [];
for (const f of [1.7, 1.85, 2.0])
  for (const g of [0.08, 0.11])
    for (const n0 of [150, 300])
      for (const room of [2000, 4000])
        for (const rigB of [150, 400]) {
          apply({ f, g, n0, room, rigB });
          const a = run('', plans.active, { quiet: true });
          const c = run('', plans.casual, { quiet: true });
          const b = run('', plans.bot, { quiet: true });
          const m = a.marks;
          let err = 0;
          for (const k in target) err += Math.abs(Math.log((m[k] ?? 40) / target[k]));
          const cr = c.value / a.value;
          const br = b.value / a.value;
          err += Math.max(0, 0.7 - cr) * 6 + Math.max(0, br - 1.3) * 6;
          res.push({ f, g, n0, room, rigB, err: +err.toFixed(2), T4: m.T4?.toFixed(1), T6: m.T6?.toFixed(1), T7: m.T7?.toFixed(1), R2: m.R2?.toFixed(1), R3: m.R3?.toFixed(1), cas: cr.toFixed(2), bot: br.toFixed(2), cT6: c.marks.T6?.toFixed(1), cR3: c.marks.R3?.toFixed(1) });
        }
res.sort((x, y) => x.err - y.err);
console.table(res.slice(0, 8));
