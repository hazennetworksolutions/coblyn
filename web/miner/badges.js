// Coblyn season badges: deterministic SVG generator (no dependencies).
//
// Every SVG this module returns is built to pass Sinopia's on-chain safe-SVG
// allowlist (Sinopia/platform/realms/p/safe/v2/svg.gno, AssertSVG): only
// allowlisted elements/attributes, no style, no script, no comments, no
// external references (url(#id) only), no fonts to load. All lettering is
// drawn with the small stroke font below, so nothing depends on installed fonts.
//
// Same input -> same bytes. No randomness, no clock, no locale formatting.
//
//   badgeSVG({ tier, season, value, holder, winter, variant })
//     variant 'plate' (default): 256x256 mint image, emblem + engraved lines
//     variant 'icon': 256x256 transparent emblem only (32-128 px use)
//   shareCardSVG({ tier, season, value, holder, winter }) -> 1200x630 card
//
// Layer groups carry class names (frame, material, facets, rim, highlight,
// medallion, gnome, rank, winter, lettering) so a video tool can animate them.

export const TIERS = ['Copper', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Onyx', 'Topaz', 'Pearl', 'Sapphire', 'Diamond'];

// Shared palette tokens (game UI: web/miner/miner.css; brand: art/brand).
export const PALETTE = {
  ink: '#0b0d10', // outer outline, keeps the silhouette on white wallets
  plate: '#16191d',
  plateEdge: '#2a3036',
  text: '#ede7db',
  text2: '#c9c3b6',
  muted: '#9c978c',
  accent: '#f2a23a', // share card only, never inside the badge
  enamelHi: '#2b3846',
  enamelLo: '#121921',
  skin: '#e8b796',
  beard: '#ede7db',
  nose: '#d98a7a',
  eye: '#16191d',
  fur: '#f6f6f2',
  frost: '#e3f2ff',
  frostInk: '#3f7fc4',
  alpha: '#ffd88a', // Alpha Season seal (season 1 only)
  alphaInk: '#5a3200',
  setting: ['#3a4656', '#9fb1c6', '#e3ecf6', '#ffffff'], // platinum setting under every stone
};

// tones: [dark, base, light, specular]. hat/band/star follow web/miner/gnome.js HATS.
// ui: a readable accent of the material on the dark plate (share card).
export const TIER_DEFS = {
  Copper: { fam: 'metal', rank: 1, edge: 'plain', tones: ['#5a2c12', '#b5653a', '#e8a074', '#ffdcc4'], ui: '#e8a074', hat: '#b5653a', band: '#5a2e14' },
  Bronze: { fam: 'metal', rank: 2, edge: 'milled', tones: ['#46301a', '#8f6a35', '#c9a061', '#f3dca6'], ui: '#c9a061', hat: '#b87333', band: '#5a3a1a' },
  Silver: { fam: 'metal', rank: 3, edge: 'double', tones: ['#4c545e', '#9aa3ad', '#d8dde3', '#ffffff'], ui: '#d8dde3', hat: '#c9ced6', band: '#6b7580' },
  Gold: { fam: 'metal', rank: 4, edge: 'lobed', tones: ['#6e4f0e', '#cf9d27', '#f3d36b', '#fff6cf'], ui: '#f3d36b', hat: '#e0b23c', band: '#7a5a12', star: '#fff1b0' },
  Platinum: { fam: 'metal', rank: 5, edge: 'rays', tones: ['#34404f', '#9db0c6', '#e1ebf6', '#ffffff'], ui: '#e1ebf6', hat: '#e9eef5', band: '#86a9d6', star: '#bfe0ff' },
  Onyx: { fam: 'stone', rank: 1, cut: 'octagon', tones: ['#040506', '#1b1e23', '#4a505a', '#dfe5ec'], ui: '#b9c2ce', hat: '#17181c', band: '#d9b25a', star: '#f4f4f4', hatEdge: '#d9b25a' },
  Topaz: { fam: 'stone', rank: 2, cut: 'hexagon', tones: ['#7a3c06', '#de861c', '#ffc25a', '#fff0c4'], ui: '#ffc25a', hat: '#e39b2e', band: '#7a4a12', star: '#ffe08a' },
  Pearl: { fam: 'stone', rank: 3, cut: 'pearls', tones: ['#a99d90', '#efe7dc', '#fffaf3', '#ffffff'], ui: '#f2d9e6', hat: '#f2ece2', band: '#d8c7e8', star: '#fff6ea', sheen: ['#f3d2e2', '#efe7dc', '#d2e2f5', '#d6f0df'] },
  Sapphire: { fam: 'stone', rank: 4, cut: 'pear', tones: ['#0a1f5c', '#1f4fc4', '#5d92f2', '#d3e6ff'], ui: '#8fb2ff', hat: '#1f4fc4', band: '#c9ced6', star: '#9fd0ff', hatEdge: '#9fd0ff', sparkle: 0.12 },
  Diamond: { fam: 'stone', rank: 5, cut: 'brilliant', tones: ['#5b87a0', '#b9e2f5', '#eaf8ff', '#ffffff'], ui: '#bfeaff', hat: '#d4f1ff', band: '#ffffff', star: '#ffffff', fire: ['#ff8fa8', '#6fc8ff', '#ffd76a', '#b49cff'], sparkle: 0.5 },
};

// The label for the season number. Owner rule: no "value"/"worth" wording on art.
export const SCORE_LABEL = 'SCORE';

// Season 1 on the Onyx testnet is the Alpha Season (display only: on chain it is season 1), the only season with
// the gold alpha. On Gno.land mainnet season 1 is plain "Season 1": the game calls setAlphaSeason(false) there.
let ALPHA_SEASON = true;
export function setAlphaSeason(on) {
  ALPHA_SEASON = !!on;
}
export const seasonLabel = (n) => (ALPHA_SEASON && Number(n) === 1 ? 'ALPHA SEASON' : `SEASON ${n}`);
const seasonWords = (n) => (ALPHA_SEASON && Number(n) === 1 ? 'Alpha Season' : `season ${n}`);

// ---------- small helpers ----------

const r1 = (n) => {
  const v = Math.round(n * 10) / 10;
  return Object.is(v, -0) ? '0' : String(v);
};
const r2 = (n) => {
  const v = Math.round(n * 100) / 100;
  return Object.is(v, -0) ? '0' : String(v);
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function el(name, attrs, body) {
  let s = '<' + name;
  for (const [k, v] of Object.entries(attrs || {})) if (v !== undefined && v !== null && v !== false) s += ` ${k}="${esc(v)}"`;
  return body === undefined ? s + '/>' : s + '>' + body + '</' + name + '>';
}
const rad = (a) => (a * Math.PI) / 180;
const at = (c, R, a) => [c[0] + R * Math.cos(rad(a)), c[1] + R * Math.sin(rad(a))];
const pt = (p) => r1(p[0]) + ' ' + r1(p[1]);
const poly = (pts) => 'M' + pts.map(pt).join('L') + 'Z';
// integer coordinates: facets are small and many, half a unit never shows
const polyI = (pts) => 'M' + pts.map((p) => Math.round(p[0]) + ' ' + Math.round(p[1])).join('L') + 'Z';
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const toward = (c, p, k) => lerp(c, p, k);

/** Game-style number: 3.1M, 950K is shown as 950,000 (same rule as web/miner/app.js fmt). */
export function formatScore(x) {
  const v = Number(x) || 0;
  const a = Math.abs(v);
  if (a >= 1e9) return r2(v / 1e9) + 'B';
  if (a >= 1e6) return r2(v / 1e6) + 'M';
  if (a < 10) return String(Math.round(v * 10) / 10);
  return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** g1jz6j9hj6…ul06 -> G1JZ6J…UL06 (bech32 is case-insensitive; the stroke font has capitals only). */
export function shortHolder(h) {
  const s = String(h || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!s) return '';
  const t = s.length > 12 ? s.slice(0, 6) + '…' + s.slice(-4) : s;
  return t.toUpperCase();
}

// ---------- stroke font (cap height 10 units, baseline y=10) ----------
// Monoline, condensed, DIN-like: reads as engraving and needs no font file.
const GLYPHS = {
  A: [6, 'M0 10L3 0L6 10M1.1 6.5H4.9'],
  B: [5.9, 'M0 5H3.2A2.4 2.5 0 0 0 3.2 0H0V10H3.4A2.5 2.5 0 0 0 3.4 5'],
  C: [5.8, 'M5.8 2.9A2.9 2.9 0 0 0 0 2.9V7.1A2.9 2.9 0 0 0 5.8 7.1'],
  D: [5.8, 'M0 0H2.9A2.9 2.9 0 0 1 5.8 2.9V7.1A2.9 2.9 0 0 1 2.9 10H0Z'],
  E: [5, 'M5 0H0V10H5M0 5H4.2'],
  F: [5, 'M5 0H0V10M0 5H4.2'],
  G: [5.8, 'M5.8 2.9A2.9 2.9 0 0 0 0 2.9V7.1A2.9 2.9 0 0 0 5.8 7.1V5.4H3.2'],
  H: [5.8, 'M0 0V10M5.8 0V10M0 5H5.8'],
  I: [0, 'M0 0V10'],
  J: [5, 'M5 0V7.5A2.5 2.5 0 0 1 0 7.5'],
  K: [5.6, 'M0 0V10M5.6 0L0 6.4M1.9 4.5L5.6 10'],
  L: [4.8, 'M0 0V10H4.8'],
  M: [7, 'M0 10V0L3.5 7L7 0V10'],
  N: [5.8, 'M0 10V0L5.8 10V0'],
  O: [5.8, 'M0 2.9A2.9 2.9 0 0 1 5.8 2.9V7.1A2.9 2.9 0 0 1 0 7.1Z'],
  P: [5.6, 'M0 10V0H3.1A2.5 2.6 0 0 1 3.1 5.2H0'],
  Q: [5.8, 'M0 2.9A2.9 2.9 0 0 1 5.8 2.9V7.1A2.9 2.9 0 0 1 0 7.1ZM3.6 7.4L6 10.4'],
  R: [5.6, 'M0 10V0H3.1A2.5 2.6 0 0 1 3.1 5.2H0M3 5.2L5.6 10'],
  S: [5.6, 'M5.5 1.9A2.8 2.5 0 1 0 2.8 5A2.8 2.5 0 1 1 0.1 8.1'],
  T: [5.8, 'M0 0H5.8M2.9 0V10'],
  U: [5.8, 'M0 0V7.1A2.9 2.9 0 0 0 5.8 7.1V0'],
  V: [6, 'M0 0L3 10L6 0'],
  W: [8.4, 'M0 0L2.1 10L4.2 2L6.3 10L8.4 0'],
  X: [5.8, 'M0 0L5.8 10M5.8 0L0 10'],
  Y: [6, 'M0 0L3 5.4L6 0M3 5.4V10'],
  Z: [5.6, 'M0 0H5.6L0 10H5.6'],
  0: [5.6, 'M0 2.8A2.8 2.8 0 0 1 5.6 2.8V7.2A2.8 2.8 0 0 1 0 7.2Z'],
  1: [3.2, 'M0 2L3.2 0V10'],
  2: [5.6, 'M0.1 2.6A2.75 2.6 0 1 1 4.9 4.4L0 10H5.6'],
  3: [5.6, 'M0.3 0H5.2L2.3 4H2.9A2.9 3 0 1 1 0.2 8.2'],
  4: [5.8, 'M4.3 10V0L0 7H5.8'],
  5: [5.6, 'M5.1 0H0.9L0.5 4.6Q1.5 4.1 2.7 4.1A2.9 2.95 0 1 1 0.1 8.4'],
  6: [5.6, 'M4.6 0L1.2 4.7M0 7.2A2.8 2.8 0 1 0 5.6 7.2A2.8 2.8 0 1 0 0 7.2'],
  7: [5.6, 'M0 0H5.6L2 10'],
  8: [5.6, 'M0.4 2.3A2.4 2.3 0 1 1 5.2 2.3A2.4 2.3 0 1 1 0.4 2.3M0 7.3A2.8 2.7 0 1 1 5.6 7.3A2.8 2.7 0 1 1 0 7.3'],
  9: [5.6, 'M1 10L4.4 5.3M5.6 2.8A2.8 2.8 0 1 1 0 2.8A2.8 2.8 0 1 1 5.6 2.8'],
  '.': [0.6, 'M0.3 9.9V10'],
  ',': [1, 'M1 9.9L0.3 11.4'],
  '·': [0.6, 'M0.3 4.9V5'],
  '…': [5.8, 'M0.3 9.9V10M2.9 9.9V10M5.5 9.9V10'],
  '%': [6.4, 'M5.9 0L0.5 10M1.4 0.3A1.4 1.6 0 1 0 1.4 3.5A1.4 1.6 0 1 0 1.4 0.3M5 6.5A1.4 1.6 0 1 0 5 9.7A1.4 1.6 0 1 0 5 6.5'],
  '-': [3.2, 'M0 5.6H3.2'],
  ' ': [2.4, ''],
};
const GAP = 2.2; // between glyphs, includes the stroke width
const ARGS = { M: 2, L: 2, H: 1, V: 1, Q: 4, A: 7, Z: 0 };
const XARGS = { M: [0], L: [0], H: [0], V: [], Q: [0, 2], A: [5], Z: [] };

// Shift a glyph path (absolute commands only) by dx.
function shiftPath(d, dx) {
  const tok = d.match(/[MLHVQAZ]|-?\d*\.?\d+/g) || [];
  let out = '';
  let cmd = '';
  let k = 0;
  for (const t of tok) {
    if (/[A-Z]/.test(t)) {
      cmd = t;
      k = 0;
      out += t;
      continue;
    }
    const n = ARGS[cmd];
    const isX = XARGS[cmd].includes(k % n);
    out += (/[A-Z]$/.test(out) ? '' : ' ') + r1(isX ? +t + dx : +t);
    k++;
  }
  return out;
}

// Absolute path (M L H V Q A Z) -> relative path with short numbers. Differences are taken
// between rounded absolute points, so rounding never drifts.
const num = (n) => r1(n).replace(/^(-?)0\./, '$1.');
export function toRelative(d) {
  const tok = d.match(/[MLHVQAZ]|-?\d*\.?\d+/g) || [];
  let out = '';
  let i = 0;
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let cmd = '';
  const rd = (v) => Math.round(+v * 10) / 10;
  const push = (c, nums) => {
    out += c;
    nums.forEach((n, k) => {
      const t = num(n);
      out += k === 0 || t[0] === '-' ? t : ' ' + t;
    });
  };
  while (i < tok.length) {
    if (/[A-Z]/.test(tok[i])) cmd = tok[i++];
    const take = (k) => tok.slice(i, (i += k)).map(rd);
    if (cmd === 'Z') {
      out += 'z';
      cx = sx;
      cy = sy;
      continue;
    }
    if (cmd === 'M' || cmd === 'L') {
      const [x, y] = take(2);
      push(cmd === 'M' ? 'm' : 'l', [x - cx, y - cy]);
      if (cmd === 'M') [sx, sy] = [x, y];
      [cx, cy] = [x, y];
      if (cmd === 'M') cmd = 'L';
    } else if (cmd === 'H') {
      const [x] = take(1);
      push('h', [x - cx]);
      cx = x;
    } else if (cmd === 'V') {
      const [y] = take(1);
      push('v', [y - cy]);
      cy = y;
    } else if (cmd === 'Q') {
      const [x1, y1, x, y] = take(4);
      push('q', [x1 - cx, y1 - cy, x - cx, y - cy]);
      [cx, cy] = [x, y];
    } else if (cmd === 'A') {
      const [rx, ry, rot, laf, sf, x, y] = take(7);
      out += 'a' + [rx, ry, rot, laf, sf].map(num).join(' ') + (num(x - cx)[0] === '-' ? '' : ' ') + num(x - cx) + (num(y - cy)[0] === '-' ? '' : ' ') + num(y - cy);
      [cx, cy] = [x, y];
    } else {
      throw new Error('toRelative: unsupported command ' + cmd);
    }
  }
  return out;
}

/** Width of a string in font units (cap height 10). */
export function textUnits(str, tracking = 0) {
  let w = 0;
  const chars = [...String(str).toUpperCase()].filter((ch) => GLYPHS[ch]);
  chars.forEach((ch, i) => {
    const g = GLYPHS[ch] || GLYPHS[' '];
    w += g[0] + (i < chars.length - 1 ? GAP + tracking : 0);
  });
  return w;
}

/** One line of lettering as a single stroked path. anchor: start | middle | end. */
// bare: omit fill/linecap/linejoin/class, for lines inside a group that sets them once.
export function lettering(str, { x, y, cap, anchor = 'start', tracking = 0, color, weight = 1.35, cls = 'lettering', bare = false }) {
  const s = [...String(str).toUpperCase()].filter((ch) => GLYPHS[ch]).join('');
  const w = textUnits(s, tracking);
  let cx = 0;
  let d = '';
  for (const ch of s) {
    const [gw, gd] = GLYPHS[ch];
    if (gd) d += shiftPath(gd, cx);
    cx += gw + GAP + tracking;
  }
  if (!d) return '';
  const sc = cap / 10;
  const x0 = anchor === 'middle' ? x - (w * sc) / 2 : anchor === 'end' ? x - w * sc : x;
  const tr = `translate(${r1(x0)} ${r1(y - cap)}) scale(${r2(sc)})`;
  if (bare) return el('path', { transform: tr, d: toRelative(d), stroke: color, 'stroke-width': weight });
  return el('path', {
    class: cls,
    transform: tr,
    d: toRelative(d),
    fill: 'none',
    stroke: color,
    'stroke-width': weight,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });
}

// ---------- gnome (our flat emblem, same geometry as gnomeMural in web/miner/scene.js) ----------
const HAT_D = 'M-108-14Q-40-130 10-192Q70-180 112-138Q60-140 48-120Q80-70 108-14Z';
const BEARD_D = 'M-92 36Q-96 130 0 180Q96 130 92 36Q46 72 0 66Q-46 72-92 36Z';
const STAR_D = 'M112-176L121-147L150-138L121-129L112-100L103-129L74-138L103-147Z';

function gnome({ hat, band, star, hatEdge }, winter, cx, cy, s, cls = 'gnome') {
  let g = el('path', { d: HAT_D, fill: hat, stroke: hatEdge || PALETTE.ink, 'stroke-width': 7, 'stroke-linejoin': 'round' });
  // face first, then the band over the forehead: the hat sits on the head, not behind it
  g += el('circle', { cy: 42, r: 62, fill: PALETTE.skin });
  if (!winter) g += el('rect', { x: -118, y: -24, width: 236, height: 30, rx: 12, fill: band });
  g += el('path', { d: BEARD_D, fill: PALETTE.beard });
  if (winter) {
    // winter hat: fur brim and a pom-pom (gnome.js HATS.winter), tier colour kept
    g += el('rect', { x: -128, y: -36, width: 256, height: 46, rx: 23, fill: PALETTE.fur, stroke: PALETTE.ink, 'stroke-width': 5 });
    g += el('circle', { cx: 112, cy: -138, r: 30, fill: PALETTE.fur, stroke: PALETTE.ink, 'stroke-width': 5 });
  }
  g += el('circle', { cx: -24, cy: 30, r: 8, fill: PALETTE.eye }) + el('circle', { cx: 24, cy: 30, r: 8, fill: PALETTE.eye });
  g += el('circle', { cy: 56, r: 17, fill: PALETTE.nose });
  if (star && !winter) g += el('path', { d: STAR_D, fill: star, stroke: PALETTE.ink, 'stroke-width': 5, 'stroke-linejoin': 'round' });
  return el('g', { class: cls, transform: `translate(${r1(cx)} ${r1(cy)}) scale(${s})` }, g);
}

// ---------- geometry of the frames ----------
const C0 = [128, 128];
const regular = (n, R, off, c = C0) => Array.from({ length: n }, (_, i) => at(c, R, off + (i * 360) / n));
function subdivide(V, m) {
  const out = [];
  V.forEach((p, i) => {
    const q = V[(i + 1) % V.length];
    for (let k = 0; k < m; k++) out.push(lerp(p, q, k / m));
  });
  return out;
}

const CUTS = {
  octagon() {
    const V = regular(8, 110, 22.5);
    return { V, c: C0, mode: 'step', k: [1, 0.79, 0.6], prongs: [45, 135, 225, 315].map((a) => at(C0, 101.6, a)), med: C0, studR: 80 };
  },
  hexagon() {
    const H = regular(6, 114, -90);
    return { V: subdivide(H, 2), c: C0, mode: 'star', k: 0.56, prongs: H, med: C0, studR: 82 };
  },
  pear() {
    // point-up pear: tangent lines from the tip to a circle
    const cc = [128, 150];
    const R = 90;
    const tip = [128, 14];
    const pts = [tip];
    for (let i = 0; i <= 12; i++) pts.push(at(cc, R, -41.4 + (i * 262.8) / 12));
    const med = [128, 146];
    return { V: pts, c: med, mode: 'star', k: 0.55, prongs: [tip, at(cc, R, 30), at(cc, R, 150), at(cc, R, 90)], med, studR: 72 };
  },
  brilliant() {
    // table, crown and pavilion corners; each edge split into `per` facets
    const base = [[70, 32], [186, 32], [244, 94], [128, 246], [12, 94]];
    const per = [2, 2, 4, 4, 2];
    const V = [];
    base.forEach((p, i) => {
      const q = base[(i + 1) % base.length];
      for (let k = 0; k < per[i]; k++) V.push(lerp(p, q, k / per[i]));
    });
    const med = [128, 114];
    return { V, c: med, mode: 'star', k: 0.6, prongs: [[70, 32], [186, 32], [244, 94], [12, 94]], med, studR: 70, medR: 54 };
  },
};

// Light from the top-left.
const L = (() => {
  const v = [-0.55, -0.83];
  const n = Math.hypot(v[0], v[1]);
  return [v[0] / n, v[1] / n];
})();
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const unit = (v) => {
  const n = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / n, v[1] / n];
};
const toneIdx = (v) => (v > 0.62 ? 3 : v > 0.12 ? 2 : v > -0.42 ? 1 : 0);

// Facet indices that show a spectral "fire" colour (Diamond only).
const FIRE_AT = [4, 13, 25, 37];

// Facet triangles grouped by fill colour -> a few <path> elements.
function facets(t, cut, P) {
  const groups = new Map();
  const add = (col, pts) => {
    if (!groups.has(col)) groups.set(col, []);
    groups.get(col).push(polyI(pts));
  };
  const { V, c } = cut;
  const n = V.length;
  if (cut.mode === 'step') {
    // step cut (Onyx): concentric bands of trapezoids
    for (let ring = 0; ring < cut.k.length - 1; ring++) {
      const A = V.map((p) => toward(c, p, cut.k[ring]));
      const B = V.map((p) => toward(c, p, cut.k[ring + 1]));
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const nrm = unit([(A[i][0] + A[j][0]) / 2 - c[0], (A[i][1] + A[j][1]) / 2 - c[1]]);
        const v = dot(nrm, L) + (ring === 0 ? 0.1 : -0.25);
        add(t.tones[toneIdx(v)], [A[i], A[j], B[j], B[i]]);
      }
    }
  } else {
    const U = V.map((p) => toward(c, p, cut.k));
    let idx = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const M = lerp(V[i], V[j], 0.5);
      const tris = [
        [[V[i], M, U[i]], 0.28],
        [[M, V[j], U[j]], -0.3],
        [[U[i], M, U[j]], 0.02],
      ];
      for (const [tri, off] of tris) {
        const cen = [(tri[0][0] + tri[1][0] + tri[2][0]) / 3, (tri[0][1] + tri[1][1] + tri[2][1]) / 3];
        // sparkle: alternate facets lighter/darker (brilliance) on top of the lighting
        const sp = t.sparkle ? (idx % 2 ? t.sparkle : -t.sparkle) : 0;
        let col = t.tones[toneIdx(dot(unit([cen[0] - c[0], cen[1] - c[1]]), L) + off + sp)];
        const fi = FIRE_AT.indexOf(idx);
        if (t.fire && fi >= 0) col = t.fire[fi];
        add(col, tri);
        idx++;
      }
    }
  }
  let out = '';
  for (const [col, ds] of groups) out += el('path', { d: toRelative(ds.join('')), fill: col });
  return el('g', { class: 'facets', stroke: t.tones[0], 'stroke-width': 0.8, 'stroke-opacity': 0.55, 'stroke-linejoin': 'round' }, out);
}

// ---------- rank studs: countable 1..5, circles for metals, diamonds for stones ----------
// Disc growth in detail mode: plates 1.15 (pearls 1.08, the beads leave less room), share cards 1.25.
const medScale = (t) => (!t.detail ? 1 : t.cut === 'pearls' ? Math.min(t.detail, 1.08) : t.detail);

// medR: the medallion radius before growth; in detail mode the studs move out to clear the disc.
function studs(t, c, R0, stone, medR = 0) {
  const R = t.detail ? Math.max(R0, medR * medScale(t) + 4 + (stone ? 9 : 8)) : R0;
  const n = t.rank;
  const step = stone ? 15 : 14;
  let s = '';
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = 90 + (i - (n - 1) / 2) * step;
    const p = at(c, R, a);
    if (stone) d += `M${r1(p[0])} ${r1(p[1] - 7.5)}l7.5 7.5-7.5 7.5-7.5-7.5z`;
    else s += el('circle', { cx: r1(p[0]), cy: r1(p[1]), r: 7 });
  }
  if (d) s = el('path', { d });
  const fill = stone ? PALETTE.setting[2] : t.tones[3];
  return el('g', { class: 'rank', fill, stroke: PALETTE.ink, 'stroke-width': 3, 'stroke-linejoin': 'round' }, s);
}

// ---------- the medallion (enamel disc with the gnome) ----------
function medallion(t, P, c, R0, winter, edge) {
  // detail mode (large cards): a wider disc so the detailed gnome reads on a phone
  const R = R0 * medScale(t);
  let m = el('circle', { cx: r1(c[0]), cy: r1(c[1]), r: R + 4, fill: PALETTE.ink });
  m += el('circle', { cx: r1(c[0]), cy: r1(c[1]), r: R, fill: `url(#${P}e)`, stroke: edge, 'stroke-width': 3.5 });
  let g;
  if (t.detail) {
    // gnome slightly larger than the disc: hat tip breaks out at the top, beard clipped below
    const sc = r2((R * 1.16) / 212);
    const dy = R * 0.04;
    g = gnomeDetail(t, winter, c[0], c[1] + dy, sc, P, (R - 1.5) / sc, -dy / sc);
  } else g = gnome(t, winter, c[0], c[1] + 2, r2(R / 212));
  return el('g', { class: 'medallion' }, m) + g;
}

// Detailed-gnome shapes, drawn with cues from the Gno.land gnome (see DESIGN.md
// "Mascot research"): a tall cap whose tip folds to the right and ends in an angled
// cut, and a broad beard whose top corners curl up like moustache tips and which
// narrows to a soft point. Original geometry, not traced from the official logo.
const HAT_G = 'M-114-8Q-112-118-34-180Q2-206 38-192L136-138L110-116Q76-130 60-122Q88-68 114-8Z';
const BEARD_G = 'M-100 18Q-98 44-72 48Q-34 44 0 62Q34 44 72 48Q98 44 100 18Q124 58 112 110Q98 162 16 204Q0 212-16 204Q-98 162-112 110Q-124 58-100 18Z';

// ---------- detailed gnome (large uses only: colour share cards, video) ----------
// Same silhouette and colours as gnome(); adds coat and shoulders, a wrench, hat
// shading and crease, band stitching, ears, cheeks, brows, eye highlights,
// a layered beard with strands, a moustache and a shaped nose. Clipped to the disc.
function gnomeDetail({ hat, band, star, hatEdge }, winter, cx, cy, s, P, clipR = 214, clipCy = 0) {
  const ink = PALETTE.ink;
  const coat = '#2f4a62';
  let g = '';
  // coat with lapels and shoulders
  g += el('path', { d: 'M-210 230V160Q-204 108-124 94L-56 86H56L124 94Q204 108 210 160V230Z', fill: coat });
  g += el('path', { d: 'M-124 94Q-150 120-158 170M124 94Q150 120 158 170', fill: 'none', stroke: '#22374b', 'stroke-width': 6, 'stroke-linecap': 'round' });
  g += el('path', { d: 'M-70 88L-20 160L-96 120ZM70 88L20 160L96 120Z', fill: '#3f6280' });
  // wrench over the right shoulder
  g += el(
    'g',
    { transform: 'translate(112 66) rotate(-32)' },
    el('rect', { x: -9, y: -64, width: 18, height: 96, rx: 7, fill: '#9aa4ae', stroke: ink, 'stroke-width': 4 }) +
      el('circle', { cy: -74, r: 24, fill: '#9aa4ae', stroke: ink, 'stroke-width': 4 }) +
      el('rect', { x: -8, y: -104, width: 16, height: 30, rx: 3, fill: PALETTE.enamelLo }) +
      el('path', { d: 'M-3-50V20', stroke: '#d5dbe1', 'stroke-width': 4, 'stroke-linecap': 'round' })
  );
  // hat: base, shade on the right, crease and a light edge on the left
  g += el('path', { d: HAT_G, fill: hat, stroke: hatEdge || ink, 'stroke-width': 7, 'stroke-linejoin': 'round' });
  g += el('path', { d: 'M38-192L136-138L110-116Q76-130 60-122Q88-68 114-8H40Q54-100 38-192Z', fill: ink, 'fill-opacity': 0.2 });
  g += el('path', { d: 'M-88-28Q-78-118-24-170', fill: 'none', stroke: '#ffffff', 'stroke-opacity': 0.3, 'stroke-width': 8, 'stroke-linecap': 'round' });
  g += el('path', { d: 'M60-122Q44-150 38-188', fill: 'none', stroke: ink, 'stroke-opacity': 0.35, 'stroke-width': 5, 'stroke-linecap': 'round' });
  // ears, face, then the band over the forehead: the hat sits on the head, not behind it
  g += el('circle', { cx: -62, cy: 44, r: 16, fill: '#d9a083' }) + el('circle', { cx: 62, cy: 44, r: 16, fill: '#d9a083' });
  g += el('circle', { cy: 42, r: 62, fill: PALETTE.skin });
  if (!winter) {
    g += el('rect', { x: -118, y: -24, width: 236, height: 30, rx: 12, fill: band, stroke: ink, 'stroke-width': 4 });
    g += el('path', { d: 'M-104-9H104', stroke: '#ffffff', 'stroke-opacity': 0.45, 'stroke-width': 3, 'stroke-dasharray': '10 8' });
  }
  g += el('circle', { cx: -38, cy: 60, r: 14, fill: '#e9897e', 'fill-opacity': 0.6 }) + el('circle', { cx: 38, cy: 60, r: 14, fill: '#e9897e', 'fill-opacity': 0.6 });
  // beard: back layer, front layer, strands
  g += el('path', { d: BEARD_G, transform: 'translate(0 6) scale(1.07)', fill: '#b9b9b3' });
  g += el('path', { d: BEARD_G, fill: '#ecebe7' });
  g += el('path', { d: 'M-70 76Q-74 124-40 166M-36 74Q-36 132-12 188M36 74Q36 132 12 188M70 76Q74 124 40 166', fill: 'none', stroke: '#c9c9c3', 'stroke-width': 4, 'stroke-linecap': 'round' });
  if (winter) {
    g += el('rect', { x: -128, y: -36, width: 256, height: 46, rx: 23, fill: PALETTE.fur, stroke: ink, 'stroke-width': 5 });
    g += el('circle', { cx: 112, cy: -138, r: 30, fill: PALETTE.fur, stroke: ink, 'stroke-width': 5 });
  }
  // eyes with highlights, brows
  for (const x of [-24, 24]) {
    g += el('ellipse', { cx: x, cy: 34, rx: 8, ry: 10, fill: PALETTE.eye });
    g += el('circle', { cx: x + 3, cy: 30, r: 3, fill: '#ffffff' });
  }
  g += el('path', { d: 'M-44 18Q-28 8-10 16M44 18Q28 8 10 16', fill: 'none', stroke: '#f4efe6', 'stroke-width': 9, 'stroke-linecap': 'round' });
  // moustache and nose
  g += el('ellipse', { cy: 58, rx: 18, ry: 16, fill: PALETTE.nose });
  g += el('ellipse', { cx: -6, cy: 51, rx: 6, ry: 4, fill: '#ffffff', 'fill-opacity': 0.5 });
  // tier star as a pin on the band, so the folded cap tip stays readable
  if (star && !winter) g += el('path', { d: STAR_D, transform: 'translate(-124.6 43.4) scale(0.38)', fill: star, stroke: ink, 'stroke-width': 9, 'stroke-linejoin': 'round' });
  // clip: the disc, plus everything above shoulder height (hat and wrench may break out)
  const clip = el('clipPath', { id: P + 'c' }, el('circle', { cy: r1(clipCy), r: r1(clipR) }) + el('rect', { x: r1(-clipR * 1.4), y: -420, width: r1(clipR * 2.8), height: r1(420 + clipCy + 50) }));
  return clip + el('g', { class: 'gnome', transform: `translate(${r1(cx)} ${r1(cy)}) scale(${s})`, 'clip-path': `url(#${P}c)` }, g);
}

// ---------- winter seal: the same snow crystal on every tier ----------
function winterSeal(cx = 210, cy = 46, r = 27) {
  let flake = '';
  for (let k = 0; k < 6; k++) {
    const a = -90 + k * 60;
    const tip = at([cx, cy], r * 0.68, a);
    const mid = at([cx, cy], r * 0.42, a);
    flake += `M${r1(cx)} ${r1(cy)}L${pt(tip)}`;
    flake += `M${pt(at(mid, r * 0.22, a - 50))}L${pt(mid)}L${pt(at(mid, r * 0.22, a + 50))}`;
  }
  return el(
    'g',
    { class: 'winter' },
    el('circle', { cx, cy, r, fill: PALETTE.frost, stroke: PALETTE.ink, 'stroke-width': 10, 'paint-order': 'stroke' }) +
      el('circle', { cx, cy, r: r - 4, fill: 'none', stroke: '#ffffff', 'stroke-width': 1.5 }) +
      el('path', { d: flake, fill: 'none', stroke: PALETTE.frostInk, 'stroke-width': 3.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
  );
}

// ---------- alpha seal: badges of the Alpha Season (season 1) carry a gold alpha, never given again ----------
function alphaSeal(cx = 46, cy = 46, r = 27) {
  const p = (dx, dy) => `${r1(cx + dx * r)} ${r1(cy + dy * r)}`;
  // a lower-case alpha: the bowl on the left, the stroke crossing it to the upper and lower right
  const glyph = `M${p(0.46, -0.34)}C${p(0.3, 0.12)} ${p(0.06, 0.4)} ${p(-0.2, 0.4)}C${p(-0.48, 0.4)} ${p(-0.52, 0.06)} ${p(-0.48, -0.06)}` +
    `C${p(-0.42, -0.36)} ${p(-0.16, -0.42)} ${p(0, -0.3)}C${p(0.16, -0.18)} ${p(0.26, 0.18)} ${p(0.5, 0.38)}`;
  return el(
    'g',
    { class: 'alpha' },
    el('circle', { cx, cy, r, fill: PALETTE.alpha, stroke: PALETTE.ink, 'stroke-width': 10, 'paint-order': 'stroke' }) +
      el('circle', { cx, cy, r: r - 4, fill: 'none', stroke: '#ffffff', 'stroke-width': 1.5 }) +
      el('path', { d: glyph, fill: 'none', stroke: PALETTE.alphaInk, 'stroke-width': 4.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
  );
}
const isAlpha = (season) => ALPHA_SEASON && Number(season) === 1;

// ---------- defs ----------
function defs(t, P) {
  const [d0, d1, d2, d3] = t.tones;
  const stops = (arr) => arr.map(([o, c]) => el('stop', { offset: o, 'stop-color': c })).join('');
  let d = el('radialGradient', { id: P + 'e', cx: 0.38, cy: 0.3, r: 0.8 }, stops([[0, PALETTE.enamelHi], [1, PALETTE.enamelLo]]));
  if (t.fam === 'metal') {
    d += el('linearGradient', { id: P + 'm', gradientUnits: 'userSpaceOnUse', x1: 36, y1: 20, x2: 220, y2: 236 }, stops([[0, d3], [0.28, d2], [0.58, d1], [0.86, d0], [1, d1]]));
  } else {
    const s = PALETTE.setting;
    d += el('linearGradient', { id: P + 's', gradientUnits: 'userSpaceOnUse', x1: 40, y1: 30, x2: 216, y2: 226 }, stops([[0, s[3]], [0.4, s[2]], [0.75, s[1]], [1, s[0]]]));
    if (t.sheen) {
      d += el('linearGradient', { id: P + 'p', gradientUnits: 'userSpaceOnUse', x1: 30, y1: 40, x2: 226, y2: 216 }, stops(t.sheen.map((c, i) => [r2(i / (t.sheen.length - 1)), c])));
    }
  }
  return el('defs', {}, d);
}

// ---------- frames ----------
function lobedPath(c, R, n, bulge) {
  // n outward arcs between points on a circle: a rosette edge
  let d = '';
  for (let i = 0; i <= n; i++) {
    const p = at(c, R, -90 + (i * 360) / n);
    d += i === 0 ? `M${pt(p)}` : `A${bulge} ${bulge} 0 0 1 ${pt(p)}`;
  }
  return d + 'Z';
}
function starPath(c, Ro, Ri, n) {
  const pts = [];
  for (let i = 0; i < 2 * n; i++) pts.push(at(c, i % 2 ? Ri : Ro, -90 + (i * 180) / n));
  return poly(pts);
}

function metalBody(t, P, winter) {
  const [d0, , , d3] = t.tones;
  const ink = PALETTE.ink;
  const m = `url(#${P}m)`;
  let frame = '';
  let rim = '';
  const R = t.edge === 'rays' ? 98 : t.edge === 'lobed' ? 96 : 104;
  if (t.edge === 'rays') {
    frame += el('path', { d: starPath(C0, 124, 100, 16), fill: m, stroke: ink, 'stroke-width': 14, 'stroke-linejoin': 'round', 'paint-order': 'stroke' });
    frame += el('circle', { cx: 128, cy: 128, r: R, fill: m, stroke: d0, 'stroke-width': 3 });
  } else if (t.edge === 'lobed') {
    frame += el('path', { d: lobedPath(C0, 100, 12, 19), fill: m, stroke: ink, 'stroke-width': 14, 'stroke-linejoin': 'round', 'paint-order': 'stroke' });
    frame += el('circle', { cx: 128, cy: 128, r: R - 6, fill: 'none', stroke: d0, 'stroke-width': 3 });
  } else {
    frame += el('circle', { cx: 128, cy: 128, r: R, fill: m, stroke: ink, 'stroke-width': 14, 'paint-order': 'stroke' });
  }
  if (t.edge === 'milled') rim += el('circle', { cx: 128, cy: 128, r: R - 5, fill: 'none', stroke: d0, 'stroke-width': 9, pathLength: 64, 'stroke-dasharray': '0.42 0.58', 'stroke-opacity': 0.7 });
  if (t.edge === 'double') rim += el('circle', { cx: 128, cy: 128, r: 90, fill: 'none', stroke: d0, 'stroke-width': 3 }) + el('circle', { cx: 128, cy: 128, r: 94, fill: 'none', stroke: d3, 'stroke-width': 2 });
  // inner groove around the medallion and a light inner edge
  rim += el('circle', { cx: 128, cy: 128, r: 69, fill: 'none', stroke: d3, 'stroke-width': 2, 'stroke-opacity': 0.7 });
  const hl = el('circle', { class: 'highlight', cx: 128, cy: 128, r: t.edge === 'lobed' ? 88 : R - 2.5, fill: 'none', stroke: d3, 'stroke-width': 2, 'stroke-opacity': 0.75 });
  return (
    el('g', { class: 'frame material' }, frame) +
    el('g', { class: 'rim' }, rim) +
    hl +
    studs(t, C0, 84, false, 58) +
    medallion(t, P, C0, 58, winter, t.tones[2])
  );
}

function pearlBody(t, P, winter) {
  const ink = PALETTE.ink;
  const ring = (w, col, dx = 0, dy = 0, extra = {}) =>
    el('circle', { cx: 128 + dx, cy: 128 + dy, r: 95, fill: 'none', stroke: col, 'stroke-width': w, 'stroke-linecap': 'round', pathLength: 16, 'stroke-dasharray': '0 1', ...extra });
  let frame = el('circle', { cx: 128, cy: 128, r: 84, fill: `url(#${P}s)`, stroke: ink, 'stroke-width': 3 });
  frame += ring(46, ink);
  let beads = ring(34, t.tones[0]);
  beads += ring(30, `url(#${P}p)`, -1.5, -1.5);
  beads += ring(13, t.tones[2], -5, -5, { 'stroke-opacity': 0.9 });
  beads += ring(5, '#ffffff', -7.5, -7.5);
  return (
    el('g', { class: 'frame' }, frame) +
    el('g', { class: 'material' }, beads) +
    studs(t, C0, 70, true, 55) +
    medallion(t, P, C0, 55, winter, PALETTE.setting[2])
  );
}

function stoneBody(t, P, winter) {
  if (t.cut === 'pearls') return pearlBody(t, P, winter);
  const cut = CUTS[t.cut]();
  const ink = PALETTE.ink;
  const outline = poly(cut.V);
  let body = el('path', { class: 'frame', d: outline, fill: t.tones[1], stroke: ink, 'stroke-width': 16, 'stroke-linejoin': 'round', 'paint-order': 'stroke' });
  body += facets(t, cut, P);
  // platinum setting: bezel and prongs
  let set = el('path', { d: outline, fill: 'none', stroke: `url(#${P}s)`, 'stroke-width': 6, 'stroke-linejoin': 'round' });
  for (const p of cut.prongs) set += el('circle', { cx: r1(p[0]), cy: r1(p[1]), r: 7.5, fill: PALETTE.setting[2], stroke: ink, 'stroke-width': 3 });
  body += el('g', { class: 'rim setting' }, set);
  body += studs(t, cut.med, cut.studR, true, cut.medR || 56);
  body += medallion(t, P, cut.med, cut.medR || 56, winter, PALETTE.setting[2]);
  return body;
}

function tierOf(name) {
  const key = TIERS.find((k) => k.toLowerCase() === String(name || '').toLowerCase());
  if (!key) throw new Error(`unknown tier: ${name}`);
  return { key, t: TIER_DEFS[key] };
}
const idPrefix = (key, winter) => key.slice(0, 2).toLowerCase() + (winter ? 'w' : '') + '-';

/** The emblem only, in a 256x256 box (no <svg> wrapper): [defs, body]. */
function emblem(tier, winter, detail = 0, alpha = false) {
  const { key, t: base } = tierOf(tier);
  const t = detail ? { ...base, detail } : base;
  const P = idPrefix(key, winter);
  let body = t.fam === 'metal' ? metalBody(t, P, winter) : stoneBody(t, P, winter);
  if (detail) body += glints(t);
  if (winter) body += winterSeal();
  if (alpha) body += alphaSeal();
  return { key, t, defs: defs(t, P), body };
}

// Two specular glints on the upper-left of the material (detail mode only).
function glints(t) {
  const cut = t.fam === 'metal' ? { c: C0, r: 92 } : t.cut === 'pearls' ? { c: C0, r: 95 } : { c: CUTS[t.cut]().med, r: t.cut === 'pear' ? 80 : 90 };
  const star = (p, k) => {
    const [x, y] = p;
    const a = 9 * k;
    const b = 2 * k;
    return `M${r1(x)} ${r1(y - a)}L${r1(x + b)} ${r1(y - b)}L${r1(x + a)} ${r1(y)}L${r1(x + b)} ${r1(y + b)}L${r1(x)} ${r1(y + a)}L${r1(x - b)} ${r1(y + b)}L${r1(x - a)} ${r1(y)}L${r1(x - b)} ${r1(y - b)}Z`;
  };
  return el('path', { class: 'highlight glint', d: star(at(cut.c, cut.r, 222), 1.3) + star(at(cut.c, cut.r - 4, 250), 0.7), fill: '#ffffff', 'fill-opacity': 0.9 });
}

const winterYear = (w) => {
  if (!w) return '';
  const m = String(w).match(/\d{4}/);
  return m ? m[0] : '';
};

// ---------- public API ----------

/**
 * Season badge SVG.
 * @param {object} o
 * @param {string} o.tier   Copper … Diamond
 * @param {number} [o.season]
 * @param {number} [o.value] the season score (total value mined in the game)
 * @param {string} [o.holder] g1… address, shown short
 * @param {number|string|boolean} [o.winter] year of a December "Winter <year> edition" (or false)
 * @param {'plate'|'icon'} [o.variant]
 * @param {boolean} [o.showHolder] engrave the short holder address on the plate
 */
export function badgeSVG({ tier, season, value, holder, winter = false, variant = 'plate', showHolder = false } = {}) {
  // plates carry the detailed, mascot-aligned gnome; icons (32-128 px) keep the simple one
  const { key, t, defs: d, body } = emblem(tier, winter, variant === 'icon' ? 0 : 1.15, isAlpha(season));
  const yr = winterYear(winter);
  const title = `Coblyn badge: ${key}${season ? `, ${seasonWords(season)}` : ''}${isAlpha(season) ? ' edition' : ''}${winter ? `, Winter ${yr} edition` : ''}`;
  const head = { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 256 256', width: 256, height: 256 };
  if (variant === 'icon') return el('svg', head, el('title', {}, esc(title)) + d + body);

  const lines = [];
  const l2 = [season ? seasonLabel(season) : '', winter ? `WINTER ${yr}`.trim() : ''].filter(Boolean).join(' · ');
  // The holder is not engraved by default: a soulbound token already names its owner, and
  // the line costs ~600 bytes. showHolder: true adds it (share cards always show it).
  const l3 = [value !== undefined && value !== null ? `${formatScore(value)} ${SCORE_LABEL}` : '', showHolder ? shortHolder(holder) : ''].filter(Boolean).join(' · ');
  lines.push(lettering(key, { x: 128, y: 210, cap: 17, anchor: 'middle', tracking: 1.6, color: PALETTE.text, weight: 1.45 }));
  if (l2) lines.push(lettering(l2, { x: 128, y: 228, cap: 7, anchor: 'middle', tracking: 0.9, color: t.ui, weight: 1.6 }));
  if (l3) lines.push(lettering(l3, { x: 128, y: 243, cap: 6, anchor: 'middle', tracking: 0.9, color: PALETTE.muted, weight: 1.7 }));
  const plate = el('rect', { class: 'plate', x: 1, y: 1, width: 254, height: 254, rx: 26, fill: PALETTE.plate, stroke: PALETTE.plateEdge, 'stroke-width': 2 });
  const emb = el('g', { class: 'emblem', transform: 'translate(47.4 12) scale(0.63)' }, body);
  return el('svg', head, el('title', {}, esc(title)) + d + plate + emb + el('g', { class: 'lettering' }, lines.join('')));
}

/** 1200x630 social card: big badge, tier name, season, score; game name and holder small. */
export function shareCardSVG({ tier, season, value, holder, winter = false } = {}) {
  const { key, t, defs: d, body } = emblem(tier, winter, 0, isAlpha(season));
  const yr = winterYear(winter);
  const P = idPrefix(key, winter);
  const glow = el('radialGradient', { id: P + 'g' }, el('stop', { offset: 0, 'stop-color': t.ui, 'stop-opacity': 0.2 }) + el('stop', { offset: 1, 'stop-color': t.ui, 'stop-opacity': 0 }));
  const defs2 = d.replace('</defs>', glow + '</defs>');
  const title = `Coblyn, ${season ? seasonWords(season) : ''} ${key} badge`.replace(/\s+/g, ' ');
  let s = el('title', {}, esc(title)) + defs2;
  s += el('rect', { width: 1200, height: 630, fill: PALETTE.plate });
  s += el('rect', { x: 36, y: 36, width: 1128, height: 558, rx: 22, fill: 'none', stroke: PALETTE.plateEdge, 'stroke-width': 2 });
  s += el('circle', { cx: 360, cy: 318, r: 300, fill: `url(#${P}g)` });
  s += el('g', { class: 'emblem', transform: 'translate(146 104) scale(1.67)' }, body);
  // right column: tier name, season, score (three text elements)
  const colX = 640;
  const maxW = 460; // keeps every line inside the central safe area (x 640..1100)
  const nameCap = Math.min(96, Math.floor((maxW / textUnits(key, 1.2)) * 10));
  s += lettering(key, { x: colX, y: 290, cap: nameCap, tracking: 1.2, color: PALETTE.text, weight: 1.5 });
  s += el('rect', { x: colX, y: 316, width: 64, height: 5, rx: 2.5, fill: t.ui });
  const l2 = [season ? seasonLabel(season) : '', winter ? `WINTER ${yr}`.trim() : ''].filter(Boolean).join(' · ');
  if (l2) s += lettering(l2, { x: colX, y: 386, cap: Math.min(36, Math.floor((maxW / textUnits(l2, 0.8)) * 10)), tracking: 0.8, color: PALETTE.text2, weight: 1.45 });
  if (value !== undefined && value !== null) s += lettering(`${formatScore(value)} ${SCORE_LABEL}`, { x: colX, y: 446, cap: 26, tracking: 0.8, color: PALETTE.muted, weight: 1.5 });
  // corners: game name with the classic gnome, holder address
  s += gnome({ hat: '#c8352b', band: PALETTE.accent }, false, 104, 100, 0.15, 'mark');
  s += lettering('COBLYN', { x: 140, y: 108, cap: 18, tracking: 1.4, color: PALETTE.accent, weight: 1.6 });
  const h = shortHolder(holder);
  if (h) s += lettering(h, { x: 1120, y: 108, cap: 16, anchor: 'end', tracking: 1, color: PALETTE.muted, weight: 1.6 });
  return el('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 1200 630', width: 1200, height: 630 }, s);
}

// ---------- colour share card (background in the badge's material) ----------
// stops: the card background, lit material top-left (behind the badge) to the shaded
// side under the text (bottom-right). Text colours are picked per tier for contrast on
// the side they sit on (see DESIGN.md: name >= 7:1 on its plaque, the rest >= 4.5:1).
//   kicker  COBLYN, top-left (lit side; light text on Onyx)
//   name    tier name on the plaque, stats values
//   season  accent: rank marks, rank line, circuit traces
//   score   stats labels;  holder: short address top-right
//   ring    darkest shade: emboss, shadows, plinth;  plaque: [top, bottom]
//   frame   optional tones [dark, base, light, specular] for the frame metal (default: tier tones)
//   fire    optional spectral stops for the inner frame line and the plaque edge (Diamond)
//   glow    optional opacity of the light behind the badge (default 0.55)
const CARD_BG = {
  Copper: {
    stops: ['#f8d2b4', '#e39a6c', '#b5653a', '#6e3216', '#3e1909', '#2a1006'],
    kicker: '#3a1707', name: '#fff1e6', season: '#f2ad82', score: '#e6c2aa', holder: '#e6c2aa', ring: '#230c03', plaque: ['#6a3016', '#311308'],
  },
  Bronze: {
    stops: ['#eed79f', '#c9a061', '#9a7238', '#5a3f1e', '#33230f', '#22170a'],
    kicker: '#2c1e0b', name: '#fbf0d8', season: '#e3c17f', score: '#d9c39b', holder: '#d9c39b', ring: '#1b1206', plaque: ['#5e4220', '#2b1d0c'],
  },
  Silver: {
    stops: ['#fafaf9', '#dcdee0', '#a9adb2', '#61666d', '#393c41', '#26282c'],
    kicker: '#24262a', name: '#ffffff', season: '#e2e5e9', score: '#c4c8cd', holder: '#c4c8cd', ring: '#18191c', plaque: ['#4f545b', '#292c30'],
  },
  Gold: {
    stops: ['#f6dc8a', '#e2b548', '#b8871f', '#6e4f0e', '#3f2c06', '#2c1f04'],
    kicker: '#3a2905', name: '#fff6dc', season: '#f6d77a', score: '#e6d3a6', holder: '#e6d3a6', ring: '#2a1d03', plaque: ['#5a400b', '#2e2004'],
  },
  Platinum: {
    stops: ['#f6f9fd', '#d3deea', '#9eb0c5', '#56677d', '#323e4e', '#232c38'],
    kicker: '#232c38', name: '#f6f9fd', season: '#cfe0f4', score: '#b7c6d8', holder: '#b7c6d8', ring: '#1a212b', plaque: ['#455469', '#252f3c'],
  },
  // polished black stone, gold fittings (the gnome's gold hat band)
  Onyx: {
    stops: ['#5d636c', '#30343b', '#1a1c21', '#0f1013', '#0a0b0d', '#060708'],
    kicker: '#e6c46e', name: '#f7f4ec', season: '#d9b25a', score: '#c3cad4', holder: '#c3cad4', ring: '#000000', plaque: ['#2a2d33', '#0d0e11'],
    frame: ['#6e4f0e', '#b98a22', '#e6c46e', '#fff1c2'], glow: 0.4,
  },
  Topaz: {
    stops: ['#ffe4a6', '#f9b64c', '#de861c', '#8c4407', '#4d2303', '#341702'],
    kicker: '#3a1a02', name: '#fff4dc', season: '#ffc25a', score: '#f0d2a6', holder: '#f0d2a6', ring: '#261100', plaque: ['#7a3c06', '#371902'],
  },
  // mother-of-pearl: cream, pink, blue and mint sheen into a deep lilac-grey (black pearl) shade
  Pearl: {
    stops: ['#fff8f1', '#f3d2e2', '#cfe1f5', '#8b8aab', '#47455f', '#2f2d42'],
    kicker: '#36324c', name: '#fffaf3', season: '#f5d3e4', score: '#d6d3e6', holder: '#d6d3e6', ring: '#211f30', plaque: ['#514e6f', '#2e2c41'],
    frame: ['#8f8577', '#f3d2e2', '#d6f0df', '#ffffff'],
  },
  Sapphire: {
    stops: ['#c3dbff', '#6f9ff5', '#2557cc', '#12348f', '#0a1f5c', '#06133a'],
    kicker: '#06133a', name: '#f2f7ff', season: '#a6d4ff', score: '#c3d6f5', holder: '#c3d6f5', ring: '#030b24', plaque: ['#1a42a8', '#0a1f5c'],
  },
  // ice: white to glacier blue, spectral fire on the inner frame line and the plaque edge
  Diamond: {
    stops: ['#ffffff', '#e4f6fd', '#b9e2f5', '#5b87a0', '#2b4757', '#1b2e3c'],
    kicker: '#1b2e3c', name: '#ffffff', season: '#bfeaff', score: '#cde2ee', holder: '#cde2ee', ring: '#11202b', plaque: ['#365a6e', '#1b2e3c'],
    fire: ['#ff8fa8', '#ffd76a', '#6fc8ff', '#b49cff'],
  },
};
export const CARD_PALETTES = CARD_BG;

// Rank line: realm v1 gave Sapphire and Diamond by season rank (Diamond the top 2%, Sapphire up
// to the top 5%). Since realm v2 every badge, Sapphire and Diamond included, is a fixed threshold,
// so the game never passes ranked: true; the option stays for the art tools' sample sheets.
export const RANK_LINE = { Sapphire: 'TOP 2-5%', Diamond: 'TOP 2%' };

const SNOW = 'M22 12V32M13.3 17L30.7 27M13.3 27L30.7 17';

function cardBg(key, t) {
  if (CARD_BG[key]) return CARD_BG[key];
  const [d0, d1, d2, d3] = t.tones;
  return { stops: [d3, d2, d1, d0, d0, PALETTE.plate], kicker: PALETTE.ink, name: PALETTE.text, season: t.ui, score: PALETTE.text2, holder: PALETTE.text2, ring: PALETTE.ink, plaque: [d0, PALETTE.plate] };
}

/**
 * 1200x630 share card on a material-coloured background, with the detailed gnome.
 * Ornamental metal frame with corner pieces, guilloche rings behind the badge, a faint
 * hex grid and circuit traces behind the text, an embossed name plaque, the rank marks
 * echoed as a divider and a three-cell stats strip.
 * @param {object} o  as shareCardSVG, plus o.facility (room name, e.g. "Arctic Hall") and
 *   o.ranked (true only for a Sapphire/Diamond given by the finalized season rank on chain)
 */
export function shareCardColourSVG({ tier, season, value, holder, winter = false, facility, ranked = false } = {}) {
  const { key, t, defs: d, body } = emblem(tier, winter, 1.25, isAlpha(season));
  const c = cardBg(key, t);
  const [f0, f1, f2, f3] = c.frame || t.tones;
  const yr = winterYear(winter);
  const P = idPrefix(key, winter);
  const st = (arr) => arr.map(([o, col, op]) => el('stop', { offset: o, 'stop-color': col, 'stop-opacity': op })).join('');
  const url = (id) => `url(#${P}${id})`;
  const fire = c.fire ? url('fi') : null;
  // ---- defs: background, light, vignette, frame metal, plaque, hex grid, corner piece
  let g = el('linearGradient', { id: P + 'bg', gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: 1200, y2: 630 }, st([[0, c.stops[0]], [0.22, c.stops[1]], [0.4, c.stops[2]], [0.52, c.stops[3]], [0.7, c.stops[4]], [1, c.stops[5]]]));
  g += el('radialGradient', { id: P + 'hl', cx: 0.5, cy: 0.5, r: 0.5 }, st([[0, '#ffffff', c.glow ?? 0.55], [0.6, '#ffffff', 0.12], [1, '#ffffff', 0]]));
  g += el('linearGradient', { id: P + 'sh', x1: 0, y1: 0, x2: 0, y2: 1 }, st([[0, '#000000', 0], [1, '#000000', 0.28]]));
  g += el('linearGradient', { id: P + 'fm', gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: 1200, y2: 630 }, st([[0, f3], [0.2, f1], [0.42, f2], [0.62, f0], [0.82, f2], [1, f1]]));
  g += el('linearGradient', { id: P + 'pq', x1: 0, y1: 0, x2: 0, y2: 1 }, st([[0, c.plaque[0]], [1, c.plaque[1]]]));
  if (c.fire) g += el('linearGradient', { id: P + 'fi', x1: 0, y1: 0, x2: 1, y2: 0 }, st(c.fire.map((col, i) => [r2(i / (c.fire.length - 1)), col])));
  g += el('pattern', { id: P + 'hx', patternUnits: 'userSpaceOnUse', width: 60, height: 34.6 }, el('path', { d: 'M0 17.3L10 0H30L40 17.3L30 34.6H10ZM40 17.3H60', fill: 'none', stroke: '#ffffff', 'stroke-opacity': 0.09, 'stroke-width': 1.2 }));
  g += el(
    'g',
    { id: P + 'cn' },
    el('path', { d: 'M0 46V14Q0 0 14 0H46M10 46V18Q10 10 18 10H46', fill: 'none', stroke: url('fm'), 'stroke-width': 3, 'stroke-linecap': 'round' }) +
      (winter
        ? // winter edition: a small snow crystal instead of the diamond
          el('path', { d: SNOW, stroke: c.ring, 'stroke-width': 6, 'stroke-linecap': 'round' }) + el('path', { d: SNOW, stroke: PALETTE.frost, 'stroke-width': 2.6, 'stroke-linecap': 'round' })
        : el('path', { d: 'M22 13L31 22L22 31L13 22Z', fill: f3, stroke: c.ring, 'stroke-width': 2 }))
  );
  // the tier name is drawn twice (emboss shadow + face): one path in defs, two <use>
  const W = 480;
  const nameCap = Math.min(80, Math.floor(((W - 80) / textUnits(key, 1.2)) * 10));
  const nm = lettering(key, { bare: true, x: 0, y: nameCap, cap: nameCap, anchor: 'middle', tracking: 1.2, color: null, weight: null });
  g += nm.replace('<path ', `<path id="${P}nm" `);
  const defs2 = d.replace('</defs>', g + '</defs>');
  const title = `Coblyn, ${season ? seasonWords(season) : ''} ${key} badge`.replace(/\s+/g, ' ');
  const bx = 360;
  const by = 334;
  const sc = 1.48;
  let s = el('title', {}, esc(title)) + defs2;
  // ---- background layers
  s += el('rect', { class: 'background', width: 1200, height: 630, fill: url('bg') });
  let rings = '';
  for (let r = 226; r <= 850; r += 24) rings += el('circle', { r });
  s += el('g', { class: 'texture', transform: `translate(${bx} ${by})`, fill: 'none', stroke: '#ffffff', 'stroke-opacity': 0.07, 'stroke-width': 2 }, rings);
  s += el('rect', { class: 'texture hexgrid', x: 600, y: 36, width: 564, height: 558, fill: url('hx') });
  s += el('path', {
    class: 'texture circuit',
    d: 'M1164 476H1098L1070 504H990M1164 520H1112L1084 548H930M1164 556H1132L1120 568H1040M1164 150H1110L1090 130H1010',
    fill: 'none', stroke: c.season, 'stroke-opacity': 0.22, 'stroke-width': 2,
  });
  let pads = '';
  for (const [x, y] of [[990, 504], [930, 548], [1040, 568], [1010, 130]]) pads += el('circle', { cx: x, cy: y, r: 4 });
  s += el('g', { class: 'texture circuit', fill: c.season, 'fill-opacity': 0.3 }, pads);
  s += el('rect', { class: 'vignette', width: 1200, height: 630, fill: url('sh') });
  // ---- ornamental frame and corner pieces
  s += el('rect', { class: 'frame', x: 20, y: 20, width: 1160, height: 590, rx: 26, fill: 'none', stroke: c.ring, 'stroke-opacity': 0.5, 'stroke-width': 10 });
  s += el('rect', { class: 'frame', x: 20, y: 20, width: 1160, height: 590, rx: 26, fill: 'none', stroke: url('fm'), 'stroke-width': 6 });
  s += el('rect', { class: 'frame', x: 34, y: 34, width: 1132, height: 562, rx: 16, fill: 'none', stroke: fire || '#ffffff', 'stroke-opacity': fire ? 0.8 : 0.35, 'stroke-width': fire ? 2 : 1.5 });
  const cn = `#${P}cn`;
  s += el('use', { href: cn, x: 40, y: 40 }) + el('use', { href: cn, transform: 'translate(1160 40) scale(-1 1)' });
  s += el('use', { href: cn, transform: 'translate(40 590) scale(1 -1)' }) + el('use', { href: cn, transform: 'translate(1160 590) scale(-1 -1)' });
  // ---- badge: light, stepped shadow, plinth rings
  s += el('circle', { cx: bx, cy: by, r: 300, fill: url('hl') });
  let shadow = '';
  for (const [r, op] of [[208, 0.1], [200, 0.12], [192, 0.15]]) shadow += el('circle', { cx: bx, cy: by + 16, r, fill: c.ring, 'fill-opacity': op });
  s += el('g', { class: 'shadow' }, shadow);
  s += el('circle', { class: 'plinth', cx: bx, cy: by, r: 206, fill: 'none', stroke: c.ring, 'stroke-opacity': 0.5, 'stroke-width': 4 });
  s += el('circle', { cx: bx, cy: by, r: 214, fill: 'none', stroke: '#ffffff', 'stroke-opacity': 0.5, 'stroke-width': 2 });
  s += el('g', { class: 'emblem', transform: `translate(${r1(bx - 128 * sc)} ${r1(by - 128 * sc)}) scale(${sc})` }, body);
  // ---- right column (all lettering collected in one group: T)
  let T = '';
  const x0 = 646;
  const cx = x0 + W / 2;
  // edition pills above the plaque: the Alpha Season (season 1) and the December winter edition
  const tags = [];
  if (isAlpha(season)) tags.push({ cls: 'alpha', text: winter ? 'ALPHA' : 'ALPHA EDITION', fill: PALETTE.alpha, ink: PALETTE.alphaInk });
  if (winter) tags.push({ cls: 'winter', text: `WINTER ${yr} EDITION`.trim(), fill: PALETTE.frost, ink: PALETTE.frostInk });
  if (tags.length) {
    const gap = 10;
    for (const g of tags) g.w = (textUnits(g.text, 1.2) * 13) / 10 + 36;
    let x = cx - (tags.reduce((n, g) => n + g.w, 0) + gap * (tags.length - 1)) / 2;
    for (const g of tags) {
      s += el('rect', { class: g.cls, x: r1(x), y: 140, width: r1(g.w), height: 30, rx: 15, fill: g.fill, stroke: c.ring, 'stroke-width': 2 });
      T += lettering(g.text, { bare: true, x: r1(x + g.w / 2), y: 161.5, cap: 13, anchor: 'middle', tracking: 1.2, color: g.ink, weight: 2 });
      x += g.w + gap;
    }
  }
  // embossed plaque with rivets
  const py = 184;
  const ph = 120;
  let pq = el('rect', { x: x0, y: py + 6, width: W, height: ph, rx: 14, fill: c.ring, 'fill-opacity': 0.45 });
  pq += el('rect', { x: x0, y: py, width: W, height: ph, rx: 14, fill: url('pq'), stroke: fire || url('fm'), 'stroke-width': 4 });
  pq += el('rect', { x: x0 + 9, y: py + 9, width: W - 18, height: ph - 18, rx: 8, fill: 'none', stroke: '#ffffff', 'stroke-opacity': 0.22, 'stroke-width': 1.5 });
  let rv = '';
  for (const [x, y] of [[x0 + 20, py + 20], [x0 + W - 20, py + 20], [x0 + 20, py + ph - 20], [x0 + W - 20, py + ph - 20]]) rv += el('circle', { cx: x, cy: y, r: 4.5 });
  pq += el('g', { fill: f3, stroke: c.ring, 'stroke-width': 1.5 }, rv);
  s += el('g', { class: 'plaque' }, pq);
  const ny = py + (ph + nameCap) / 2;
  T += el('use', { href: `#${P}nm`, class: 'lettering emboss', transform: `translate(${r1(cx + 2.5)} ${r1(ny + 3 - nameCap)})`, stroke: c.ring, 'stroke-width': 1.9 });
  T += el('use', { href: `#${P}nm`, transform: `translate(${r1(cx)} ${r1(ny - nameCap)})`, stroke: c.name, 'stroke-width': 1.7 });
  // rank marks echoed as a divider
  const n = t.rank;
  const ry = 340;
  const half = ((n - 1) * 24) / 2;
  let rk = el('path', { d: `M${x0 + 10} ${ry}H${r1(cx - half - 22)}M${r1(cx + half + 22)} ${ry}H${x0 + W - 10}`, stroke: c.season, 'stroke-opacity': 0.6, 'stroke-width': 1.5 });
  let dm = '';
  for (let i = 0; i < n; i++) {
    const x = cx - half + i * 24;
    if (t.fam === 'metal') rk += el('circle', { cx: r1(x), cy: ry, r: 6.5 });
    else dm += `M${r1(x)} ${ry - 8}l8 8-8 8-8-8z`;
  }
  if (dm) rk += el('path', { d: dm });
  s += el('g', { class: 'rank', fill: c.season, stroke: c.ring, 'stroke-width': 2 }, rk);
  // stats strip: season, facility (or season length), score
  const sy = 372;
  const sh = 96;
  s += el('rect', { class: 'stats', x: x0, y: sy, width: W, height: sh, rx: 12, fill: '#000000', 'fill-opacity': 0.2, stroke: c.season, 'stroke-opacity': 0.35, 'stroke-width': 1.5 });
  s += el('path', { d: `M${x0 + W / 3} ${sy + 16}V${sy + sh - 16}M${x0 + (2 * W) / 3} ${sy + 16}V${sy + sh - 16}`, stroke: c.season, 'stroke-opacity': 0.35, 'stroke-width': 1.5 });
  const cells = [
    ['SEASON', Number(season) === 1 ? 'ALPHA' : String(season ?? '')],
    facility ? ['FACILITY', String(facility)] : ['DAYS', '1-28'],
    [SCORE_LABEL, formatScore(value ?? 0)],
  ];
  cells.forEach(([label, val], i) => {
    const mx = x0 + (W / 3) * (i + 0.5);
    T += lettering(label, { bare: true, x: mx, y: sy + 34, cap: 13, anchor: 'middle', tracking: 1.6, color: c.score, weight: 1.9 });
    const vc = Math.min(32, Math.floor(((W / 3 - 24) / textUnits(val, 0.8)) * 10));
    T += lettering(val, { bare: true, x: mx, y: sy + 58 + vc / 2, cap: vc, anchor: 'middle', tracking: 0.8, color: c.name, weight: 1.6 });
  });
  // rank line (finalized on-chain Sapphire/Diamond only): "TOP 2% · SEASON 3"
  if (ranked && RANK_LINE[key]) {
    const rl = [RANK_LINE[key], season ? seasonLabel(season) : ''].filter(Boolean).join(' · ');
    const rw = (textUnits(rl, 1.4) * 15) / 10 + 44;
    s += el('rect', { class: 'rankline', x: r1(cx - rw / 2), y: 490, width: r1(rw), height: 36, rx: 18, fill: c.ring, 'fill-opacity': 0.55, stroke: fire || c.season, 'stroke-width': 2 });
    T += lettering(rl, { bare: true, x: cx, y: 515.5, cap: 15, anchor: 'middle', tracking: 1.4, color: c.season, weight: 1.9 });
  }
  // corners: game name with the classic gnome, holder address
  s += gnome({ hat: '#c8352b', band: PALETTE.accent }, false, 112, 104, 0.15, 'mark');
  T += lettering('COBLYN', { bare: true, x: 148, y: 112, cap: 18, tracking: 1.4, color: c.kicker, weight: 1.8 });
  const h = shortHolder(holder);
  if (h) T += lettering(h, { bare: true, x: x0 + W, y: 112, cap: 16, anchor: 'end', tracking: 1, color: c.holder, weight: 1.7 });
  s += el('g', { class: 'lettering', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, T);
  return el('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 1200 630', width: 1200, height: 630 }, s);
}
