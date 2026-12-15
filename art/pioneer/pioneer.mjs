// Alpha Pioneer card: one card, the same for every wallet that played the Coblyn Alpha Season.
// 1200x630 like the in-game share cards, but its own material (obsidian and gold) and no score,
// rank, holder or count. Minted on Sinopia as a GRC721 with the upload engine, so the SVG stays
// inside Sinopia's on-chain SVG allowlist (no style, no text elements, no ':' in values) and
// under 16 KB.
// Usage: node art/pioneer/pioneer.mjs  → art/pioneer/out/alpha-pioneer.svg
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lettering, PALETTE } from '../badges/badges.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const r1 = (n) => Math.round(n * 10) / 10;
const at = (o) => Object.entries(o).map(([k, v]) => `${k}="${v}"`).join(' ');
const el = (n, o, body) => (body === undefined ? `<${n} ${at(o)}/>` : `<${n}${Object.keys(o).length ? ' ' + at(o) : ''}>${body}</${n}>`);
const stops = (arr) => arr.map(([o, c, a]) => el('stop', a === undefined ? { offset: o, 'stop-color': c } : { offset: o, 'stop-color': c, 'stop-opacity': a })).join('');

const GOLD = ['#6b4410', '#b9832a', '#f2c65c', '#fff1c4']; // dark, base, light, bright
const INK = PALETTE.ink;
const CREAM = PALETTE.text;

// ---------- defs ----------
const defs = el('defs', {},
  el('linearGradient', { id: 'bg', x1: 0, y1: 0, x2: 1, y2: 1 }, stops([[0, '#0a0d14'], [0.55, '#121826'], [1, '#07090e']])) +
  el('radialGradient', { id: 'halo', cx: 0.5, cy: 0.5, r: 0.5 }, stops([[0, '#f2c65c', 0.34], [0.55, '#f2c65c', 0.08], [1, '#f2c65c', 0]])) +
  el('linearGradient', { id: 'gold', gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: 1200, y2: 630 },
    stops([[0, GOLD[3]], [0.22, GOLD[2]], [0.5, GOLD[1]], [0.78, GOLD[2]], [1, GOLD[0]]])) +
  el('linearGradient', { id: 'rim', gradientUnits: 'userSpaceOnUse', x1: 130, y1: 105, x2: 530, y2: 525 },
    stops([[0, GOLD[3]], [0.3, GOLD[2]], [0.62, GOLD[1]], [0.88, GOLD[0]], [1, GOLD[1]]])) +
  el('radialGradient', { id: 'enamel', cx: 0.38, cy: 0.3, r: 0.85 }, stops([[0, '#24324a'], [1, '#0b111b']])) +
  el('linearGradient', { id: 'hat', x1: 0, y1: 0, x2: 1, y2: 1 }, stops([[0, GOLD[3]], [0.35, GOLD[2]], [0.75, GOLD[1]], [1, GOLD[0]]])) +
  el('linearGradient', { id: 'plaque', x1: 0, y1: 0, x2: 0, y2: 1 }, stops([[0, '#1c2433'], [1, '#0c1018']]))
);

// ---------- background, guilloche rings, frame ----------
const CX = 330, CY = 315;
let bg = el('rect', { width: 1200, height: 630, rx: 30, fill: 'url(#bg)' });
bg += el('circle', { cx: CX, cy: CY, r: 300, fill: 'url(#halo)' });
let rings = '';
for (let i = 0; i < 7; i++) rings += el('circle', { cx: CX, cy: CY, r: 232 + i * 13 });
bg += el('g', { fill: 'none', stroke: GOLD[2], 'stroke-width': 1, opacity: 0.16 }, rings);
// fine diagonal hatching on the right half
let hatch = '';
for (let x = 640; x < 1240; x += 22) hatch += `M${x} 40L${x - 60} 590`;
bg += el('path', { d: hatch, stroke: GOLD[2], 'stroke-width': 1, opacity: 0.05 });

const frame =
  el('rect', { x: 12, y: 12, width: 1176, height: 606, rx: 26, fill: 'none', stroke: 'url(#gold)', 'stroke-width': 5 }) +
  el('rect', { x: 26, y: 26, width: 1148, height: 578, rx: 18, fill: 'none', stroke: GOLD[2], 'stroke-width': 1.2, opacity: 0.55 });
// corner diamonds
const diamond = (x, y, s) => `M${x} ${y - s}L${x + s} ${y}L${x} ${y + s}L${x - s} ${y}Z`;
const corners = el('path', { d: [[48, 48], [1152, 48], [48, 582], [1152, 582]].map(([x, y]) => diamond(x, y, 9)).join(''), fill: 'url(#gold)', stroke: INK, 'stroke-width': 2 });

// ---------- medallion: gold rim with beads, enamel, the winter gnome, the gold alpha seal ----------
let med = el('circle', { cx: CX, cy: CY, r: 214, fill: INK });
med += el('circle', { cx: CX, cy: CY, r: 206, fill: 'url(#rim)' });
med += el('circle', { cx: CX, cy: CY, r: 168, fill: INK });
med += el('circle', { cx: CX, cy: CY, r: 160, fill: 'url(#enamel)' });
med += el('circle', { cx: CX, cy: CY, r: 154, fill: 'none', stroke: GOLD[2], 'stroke-width': 1.5, opacity: 0.6 });
let beads = '';
for (let i = 0; i < 28; i++) {
  const a = (i / 28) * Math.PI * 2;
  beads += el('circle', { cx: r1(CX + Math.cos(a) * 187), cy: r1(CY + Math.sin(a) * 187), r: 5.2 });
}
med += el('g', { fill: GOLD[3], stroke: GOLD[0], 'stroke-width': 1.6 }, beads);

// the gnome (same geometry as the badges' gnome), gold hat with the winter fur brim
const gn =
  el('path', { d: 'M-108-14Q-40-130 10-192Q70-180 112-138Q60-140 48-120Q80-70 108-14Z', fill: 'url(#hat)', stroke: INK, 'stroke-width': 7, 'stroke-linejoin': 'round' }) +
  el('circle', { cy: 42, r: 62, fill: PALETTE.skin }) +
  el('path', { d: 'M-92 36Q-96 130 0 180Q96 130 92 36Q46 72 0 66Q-46 72-92 36Z', fill: PALETTE.beard }) +
  el('rect', { x: -128, y: -36, width: 256, height: 46, rx: 23, fill: PALETTE.fur, stroke: INK, 'stroke-width': 5 }) +
  el('circle', { cx: 112, cy: -138, r: 30, fill: PALETTE.fur, stroke: INK, 'stroke-width': 5 }) +
  el('circle', { cx: -24, cy: 30, r: 8, fill: PALETTE.eye }) + el('circle', { cx: 24, cy: 30, r: 8, fill: PALETTE.eye }) +
  el('circle', { cy: 56, r: 17, fill: PALETTE.nose });
med += el('g', { transform: `translate(${CX} ${CY + 14}) scale(0.66)` }, gn);

// gold alpha seal (top left) and snowflake seal (top right), as on the season badges, larger
const seal = (x, y, r, fill, body) => el('circle', { cx: x, cy: y, r, fill, stroke: INK, 'stroke-width': 9 }) +
  el('circle', { cx: x, cy: y, r: r - 7, fill: 'none', stroke: '#ffffff', 'stroke-width': 1.6 }) + body;
const A = (x, y, r) => {
  const p = (dx, dy) => `${r1(x + dx * r)} ${r1(y + dy * r)}`;
  return `M${p(0.46, -0.34)}C${p(0.3, 0.12)} ${p(0.06, 0.4)} ${p(-0.2, 0.4)}C${p(-0.48, 0.4)} ${p(-0.52, 0.06)} ${p(-0.48, -0.06)}` +
    `C${p(-0.42, -0.36)} ${p(-0.16, -0.42)} ${p(0, -0.3)}C${p(0.16, -0.18)} ${p(0.26, 0.18)} ${p(0.5, 0.38)}`;
};
const ax = CX - 152, ay = CY - 150, ar = 58;
med += seal(ax, ay, ar, PALETTE.alpha, el('path', { d: A(ax, ay, ar), fill: 'none', stroke: PALETTE.alphaInk, 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
const sx = CX + 160, sy = CY - 146, sr = 40;
const flake = [0, 60, 120].map((d) => `M${sx} ${sy - 24}V${sy + 24}`).map((p, i) => el('path', { d: p, transform: `rotate(${i * 60} ${sx} ${sy})` })).join('');
med += seal(sx, sy, sr, PALETTE.frost, el('g', { stroke: PALETTE.frostInk, 'stroke-width': 6, 'stroke-linecap': 'round' }, flake));

// ---------- right column: kicker, title plaque, edition line ----------
const RX = 880;
let txt = lettering('COBLYN', { x: RX, y: 112, cap: 20, anchor: 'middle', tracking: 4, color: GOLD[2], weight: 1.7 });
txt += el('path', { d: `M${RX - 230} 150H${RX - 40}M${RX + 40} 150H${RX + 230}`, stroke: GOLD[2], 'stroke-width': 1.5, opacity: 0.7 });
txt += el('path', { d: diamond(RX, 150, 7), fill: 'url(#gold)' });
txt += el('rect', { x: RX - 262, y: 182, width: 524, height: 214, rx: 18, fill: 'url(#plaque)', stroke: 'url(#gold)', 'stroke-width': 3 });
txt += el('rect', { x: RX - 250, y: 194, width: 500, height: 190, rx: 12, fill: 'none', stroke: GOLD[2], 'stroke-width': 1, opacity: 0.4 });
txt += lettering('ALPHA', { x: RX, y: 278, cap: 64, anchor: 'middle', tracking: 4, color: GOLD[2], weight: 1.6 });
txt += lettering('PIONEER', { x: RX, y: 362, cap: 56, anchor: 'middle', tracking: 3, color: CREAM, weight: 1.5 });
txt += lettering('ALPHA SEASON · WINTER 2026', { x: RX, y: 452, cap: 19, anchor: 'middle', tracking: 2.2, color: PALETTE.alpha, weight: 1.7 });
txt += lettering('FARMED THE FIRST SEASON', { x: RX, y: 498, cap: 15, anchor: 'middle', tracking: 2.2, color: PALETTE.text2, weight: 1.8 });
txt += el('path', { d: `M${RX - 120} 530H${RX + 120}`, stroke: GOLD[2], 'stroke-width': 1.5, opacity: 0.6 });
txt += lettering('ONYX-1 · DEC 3 - DEC 15 2026', { x: RX, y: 568, cap: 12, anchor: 'middle', tracking: 2, color: PALETTE.muted, weight: 1.9 });

const svg = el('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 1200 630', width: 1200, height: 630 },
  el('title', {}, 'Coblyn Alpha Pioneer') + defs + bg + frame + corners + med + txt);
fs.mkdirSync(path.join(DIR, 'out'), { recursive: true });
fs.writeFileSync(path.join(DIR, 'out/alpha-pioneer.svg'), svg);
console.log('alpha-pioneer.svg', svg.length, 'bytes');
