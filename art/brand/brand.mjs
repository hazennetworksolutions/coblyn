// Coblyn brand marks: one source of geometry for every logo, icon and social image.
// build.mjs writes the SVG files and renders the PNG/JPG copies with headless Chrome.
//
// The mark: a coblyn (Welsh mine spirit) seen from the front. Miner's helmet with a lit
// lamp, two eyes glowing in the shadow of the brim, a warm nose and a soft, rounded beard.
// Deliberately NOT a pointed cap and
// faceless beard (that is Gno.land's gnome logo).
//
// Deterministic: no randomness, clock or locale formatting.

export const C = {
  ink: '#0b0d10', // outer contour, keeps the silhouette on light grounds
  basalt: '#16191d', // dark ground
  coal: '#0f1114', // game page background
  slate: '#1c2025',
  slate2: '#262b31',
  graphite: '#3a4148',
  bone: '#ede7db', // text on dark
  ash: '#9c978c', // secondary text on dark
  paper: '#f3efe7', // light ground
  inkText: '#1a1d21', // text on light
  inkMuted: '#5d5a53', // secondary text on light (6.0:1 on paper)
  sodium: '#f2a23a', // THE accent: helmet, vein, highlights
  ember: '#d9692a', // helmet brim, shelves, depth of the accent
  glow: '#ffc76b', // eyes, lamp halo
  lamp: '#fff4dc', // lamp lens (never pure white)
  beard: ['#ede7db', '#d9d2c3', '#c2bbab', '#a39d8f'], // lit side, shaded side, hem halves
  skin: '#e8b796', // nose (same as the game's gnome skin)
  patina: '#6fbf8e',
  wafer: '#86a9d6',
};

// ---------------------------------------------------------------- symbol
// 64-unit grid. `o` = outline width (0 = none). Returns inner SVG (no <svg> wrapper).
export function symbol({ o = 2.4, lit = true } = {}) {
  const st = o ? ` stroke="${C.ink}" stroke-width="${o}" stroke-linejoin="round"` : '';
  let s = '';
  // beard: soft and full, lit from the left, a shaded hem underneath, mouth dip at the top
  const beard = 'M15 41H28Q32 44.5 36 41H49Q49.5 50 44 54.5Q38.5 59.5 32 61Q25.5 59.5 20 54.5Q14.5 50 15 41Z';
  if (o) s += `<path d="${beard}" fill="none"${st}/>`;
  s += `<path d="M15 41H28Q30 42.8 32 43.4V61Q25.5 59.5 20 54.5Q14.5 50 15 41Z" fill="${C.beard[0]}"/>`;
  s += `<path d="M49 41H36Q34 42.8 32 43.4V61Q38.5 59.5 44 54.5Q49.5 50 49 41Z" fill="${C.beard[1]}"/>`;
  s += `<path d="M18.2 52.6Q25 57 32 57.2V61Q25.5 59.5 20 54.5Q18.9 53.6 18.2 52.6Z" fill="${C.beard[2]}"/>`;
  s += `<path d="M45.8 52.6Q39 57 32 57.2V61Q38.5 59.5 44 54.5Q45.1 53.6 45.8 52.6Z" fill="${C.beard[3]}"/>`;
  // face in the brim's shadow
  s += `<path d="M17 30H47V39Q47 43 43 43H21Q17 43 17 39Z" fill="${C.slate2}"${st}/>`;
  // eyes
  s += `<path d="M21.5 36Q24.5 32.6 27.5 36Q24.5 38.4 21.5 36Z" fill="${C.glow}"/>`;
  s += `<path d="M36.5 36Q39.5 32.6 42.5 36Q39.5 38.4 36.5 36Z" fill="${C.glow}"/>`;
  // nose: the one warm, human touch (keeps the face friendly, not masked)
  s += `<ellipse cx="32" cy="41.6" rx="4.6" ry="4.2" fill="${C.skin}"${st}/>`;
  s += `<ellipse cx="30.6" cy="40.4" rx="1.4" ry="1.1" fill="#f6d2b8"/>`;
  // helmet dome, ridge, brim
  s += `<path d="M13 27C13 15 21.5 7 32 7C42.5 7 51 15 51 27Z" fill="${C.sodium}"${st}/>`;
  s += `<path d="M16.5 24C17 17 21 12 26 10C22.5 13.5 20.5 18 20 24Z" fill="#f7c072"/>`;
  s += `<path d="M7.5 25.5H56.5Q59 25.5 59 28.25Q59 31 56.5 31H7.5Q5 31 5 28.25Q5 25.5 7.5 25.5Z" fill="${C.ember}"${st}/>`;
  // lamp
  if (lit) s += `<circle cx="32" cy="17.5" r="9.5" fill="${C.glow}" opacity="0.28"/>`;
  s += `<circle cx="32" cy="17.5" r="6.6" fill="${C.basalt}"${st}/>`;
  s += `<circle cx="32" cy="17.5" r="4.2" fill="${C.lamp}"/>`;
  return s;
}

// Favicon: same mark, enlarged into a dark rounded tile, details sized for 16-32 px.
export function faviconSVG() {
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">`;
  s += `<rect width="64" height="64" rx="13" fill="${C.basalt}"/>`;
  s += `<g transform="translate(-2.2 -1.4) scale(1.07)">`;
  // simplified beard: two tones only
  s += `<path d="M15 41H32V61Q25.5 59.5 20 54.5Q14.5 50 15 41Z" fill="${C.beard[0]}"/>`;
  s += `<path d="M49 41H32V61Q38.5 59.5 44 54.5Q49.5 50 49 41Z" fill="${C.beard[2]}"/>`;
  s += `<path d="M17 30H47V40Q47 43 44 43H20Q17 43 17 40Z" fill="${C.slate2}"/>`;
  s += `<rect x="19.6" y="33" width="7" height="4.2" rx="2.1" fill="${C.glow}"/>`;
  s += `<rect x="37.4" y="33" width="7" height="4.2" rx="2.1" fill="${C.glow}"/>`;
  s += `<circle cx="32" cy="42" r="4.2" fill="${C.skin}"/>`;
  s += `<path d="M13 27C13 15 21.5 7 32 7C42.5 7 51 15 51 27Z" fill="${C.sodium}"/>`;
  s += `<rect x="5" y="25" width="54" height="6.5" rx="3.25" fill="${C.ember}"/>`;
  s += `<circle cx="32" cy="17.5" r="6.8" fill="${C.basalt}"/>`;
  s += `<circle cx="32" cy="17.5" r="4.3" fill="${C.lamp}"/>`;
  s += `</g></svg>`;
  return s;
}

// ---------------------------------------------------------------- wordmark
// Custom rounded condensed capitals, cap height 40, stroke ~9. Round letters use a 10-unit
// outer radius, straight ends a 3-unit one; the round stroke join softens the diagonals.
// Each glyph: [width, path]. Counters use even-odd fill.
const GLYPHS = {
  C: [26, 'M10 0H16Q26 0 26 10V14H17V12.5Q17 9 13.5 9H12.5Q9 9 9 12.5V27.5Q9 31 12.5 31H13.5Q17 31 17 27.5V26H26V30Q26 40 16 40H10Q0 40 0 30V10Q0 0 10 0Z'],
  O: [26, 'M10 0H16Q26 0 26 10V30Q26 40 16 40H10Q0 40 0 30V10Q0 0 10 0ZM13 9Q17 9 17 13V27Q17 31 13 31Q9 31 9 27V13Q9 9 13 9Z'],
  B: [25, 'M3 0H15.5Q24 0 24 8.5V11.5Q24 16.5 20.5 19.5Q25 22.5 25 28V31Q25 40 16 40H3Q0 40 0 37V3Q0 0 3 0ZM9 8V16H12.5Q15 16 15 13.5V10.5Q15 8 12.5 8ZM9 24V32H13.5Q16 32 16 29.5V26.5Q16 24 13.5 24Z'],
  L: [23, 'M3 0H6Q9 0 9 3V31H20Q23 31 23 34V37Q23 40 20 40H3Q0 40 0 37V3Q0 0 3 0Z'],
  Y: [26, 'M2.5 0H7Q9 0 9.6 2L13 12.5L16.4 2Q17 0 19 0H23.5Q26.5 0 25.5 3L17.5 25V37Q17.5 40 14.5 40H11.5Q8.5 40 8.5 37V25L0.5 3Q-0.5 0 2.5 0Z'],
  N: [26, 'M3 0H6.5Q9 0 10 2.5L17 20V3Q17 0 20 0H23Q26 0 26 3V37Q26 40 23 40H19.5Q17 40 16 37.5L9 20V37Q9 40 6 40H3Q0 40 0 37V3Q0 0 3 0Z'],
};
const TRACK = 4.5;
export const WORD = 'COBLYN';
export const wordWidth = WORD.split('').reduce((w, ch, i) => w + GLYPHS[ch][0] + (i ? TRACK : 0), 0);

// The vein gem that sits in the O's counter (the one accent in the wordmark).
const O_GEM = 'M13 14.2Q15.4 17 15.4 20Q15.4 23 13 25.8Q10.6 23 10.6 20Q10.6 17 13 14.2Z';

export function wordmark({ fill = C.bone, gem = C.sodium, x = 0, y = 0, h = 40 } = {}) {
  const k = h / 40;
  let s = `<g transform="translate(${x} ${y}) scale(${k})" fill="${fill}" fill-rule="evenodd" stroke="${fill}" stroke-width="0.8" stroke-linejoin="round">`;
  let cx = 0;
  for (const ch of WORD) {
    const [w, d] = GLYPHS[ch];
    s += `<path transform="translate(${cx} 0)" d="${d}"/>`;
    if (ch === 'O' && gem) s += `<path transform="translate(${cx} 0)" d="${O_GEM}" fill="${gem}" stroke="none"/>`;
    cx += w + TRACK;
  }
  return s + '</g>';
}

// ---------------------------------------------------------------- files
const svg = (w, h, body, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"${extra}>${body}</svg>`;

export const THEMES = {
  dark: { text: C.bone, muted: C.ash, ground: C.basalt },
  light: { text: C.inkText, muted: C.inkMuted, ground: C.paper },
};

// symbol alone. Dark: no contour needed but harmless; light: contour defines beard and lamp.
export function symbolSVG(theme) {
  return svg(64, 64, symbol({ o: theme === 'light' ? 2.4 : 2.4, lit: theme === 'dark' }));
}

export function wordmarkSVG(theme) {
  const t = THEMES[theme];
  return svg(Math.ceil(wordWidth), 40, wordmark({ fill: t.text, gem: theme === 'light' ? C.ember : C.sodium }));
}

// Horizontal lockup: symbol, gap, wordmark. Symbol 68 tall, cap height 34.
export function lockupSVG(theme) {
  const t = THEMES[theme];
  const sym = 68, cap = 34, gap = 16;
  const ww = wordWidth * (cap / 40);
  const W = Math.ceil(sym + gap + ww + 2), H = sym + 2;
  let b = `<g transform="translate(1 1) scale(${sym / 64})">${symbol({ lit: theme === 'dark' })}</g>`;
  b += wordmark({ fill: t.text, gem: theme === 'light' ? C.ember : C.sodium, x: 1 + sym + gap, y: 1 + (sym - cap) / 2 + 1, h: cap });
  return svg(W, H, b);
}

// Stacked lockup: symbol over wordmark (square-ish uses: avatars, splash, stickers).
export function stackedSVG(theme) {
  const t = THEMES[theme];
  const sym = 120, cap = 34, gap = 14;
  const ww = wordWidth * (cap / 40);
  const W = Math.ceil(Math.max(sym, ww) + 4), H = sym + gap + cap + 4;
  let b = `<g transform="translate(${(W - sym) / 2} 2) scale(${sym / 64})">${symbol({ lit: theme === 'dark' })}</g>`;
  b += wordmark({ fill: t.text, gem: theme === 'light' ? C.ember : C.sodium, x: (W - ww) / 2, y: 2 + sym + gap, h: cap });
  return svg(W, H, b);
}

// ---------------------------------------------------------------- scene parts
const FONT_HEAD = "'Barlow Condensed', 'Arial Narrow', sans-serif";
const FONT_MONO = "'IBM Plex Mono', ui-monospace, monospace";
const FONT_BODY = "'Barlow', system-ui, sans-serif";

function defs() {
  return `<defs>
<radialGradient id="lift" cx="0.7" cy="0.45" r="0.75"><stop offset="0" stop-color="#2a2622"/><stop offset="0.55" stop-color="${C.basalt}"/><stop offset="1" stop-color="#121417"/></radialGradient>
<linearGradient id="vein" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.ember}"/><stop offset="0.5" stop-color="${C.sodium}"/><stop offset="1" stop-color="${C.glow}"/></linearGradient>
<filter id="soft" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="softer" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>
</defs>`;
}

// Faceted rock wall: deterministic polygons in slate tones.
function rockWall(x0, y0, w, h, seed = 1) {
  const tones = ['#1b1f24', '#20252b', '#191c21', '#242a30', '#1d2126'];
  let s = '';
  const cols = Math.ceil(w / 120), rows = Math.ceil(h / 100);
  let r = seed;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280); // fixed LCG, deterministic
  const P = [];
  for (let j = 0; j <= rows; j++) {
    P[j] = [];
    for (let i = 0; i <= cols; i++) {
      const jx = i === 0 || i === cols ? 0 : (rnd() - 0.5) * 60;
      const jy = j === 0 || j === rows ? 0 : (rnd() - 0.5) * 46;
      P[j][i] = [x0 + (i * w) / cols + jx, y0 + (j * h) / rows + jy];
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = P[j][i], b = P[j][i + 1], c = P[j + 1][i + 1], d = P[j + 1][i];
      const t1 = tones[(i * 3 + j * 2) % tones.length], t2 = tones[(i * 2 + j * 3 + 1) % tones.length];
      const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
      s += `<path d="M${f(a)}L${f(b)}L${f(c)}Z" fill="${t1}" stroke="#14171b" stroke-width="2"/>`;
      s += `<path d="M${f(a)}L${f(c)}L${f(d)}Z" fill="${t2}" stroke="#14171b" stroke-width="2"/>`;
    }
  }
  return s;
}

// The rich vein: a seam of ore with uneven thickness and edges (a filled band, never a
// thin zigzag line: a line with nodes reads as a price chart, which the brand avoids).
// fy(x) = centre line, fw(x) = thickness; both deterministic.
function seam(x0, x1, fy, fw, step = 10) {
  const top = [], bot = [];
  for (let x = x0; x <= x1 + 0.01; x += step) {
    const y = fy(x), w = fw(x);
    const j1 = 1.3 * Math.sin(x * 0.13) + 0.6 * Math.sin(x * 0.41);
    const j2 = 1.3 * Math.sin(x * 0.11 + 2) + 0.6 * Math.sin(x * 0.37 + 1);
    top.push([x, y - w / 2 + j1]);
    bot.push([x, y + w / 2 + j2]);
  }
  const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  return 'M' + top.map(f).join('L') + 'L' + bot.reverse().map(f).join('L') + 'Z';
}
function vein(main, branches = [], spots = []) {
  const all = [main, ...branches];
  let s = '';
  for (const d of all) s += `<path d="${d}" fill="${C.sodium}" opacity="0.4" filter="url(#soft)"/>`;
  for (const d of all) s += `<path d="${d}" fill="${C.ember}" stroke="${C.ember}" stroke-width="4" stroke-linejoin="round"/>`;
  for (const d of all) s += `<path d="${d}" fill="url(#vein)"/>`;
  for (const [x, y, k] of spots) {
    s += `<circle cx="${x}" cy="${y}" r="${40 * k}" fill="${C.glow}" opacity="0.35" filter="url(#soft)"/>`;
    s += crystal(x - 10 * k, y + 2 * k, 0.8 * k) + crystal(x + 6 * k, y - 4 * k, 1.1 * k) + crystal(x + 20 * k, y + 4 * k, 0.65 * k);
  }
  return s;
}
function crystal(x, y, k = 1) {
  return `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 -16L7 -6L4 10L-4 10L-7 -6Z" fill="${C.sodium}" stroke="${C.ember}" stroke-width="1.5" stroke-linejoin="round"/><path d="M0 -16L-7 -6L-4 10L0 10Z" fill="${C.glow}"/><path d="M0 -16L0 10" stroke="${C.ember}" stroke-width="1"/></g>`;
}

// One GPU rig: open frame with a row of cards, fans and status LEDs.
function rig(x, y, w = 200, cards = 6) {
  let s = `<g transform="translate(${x} ${y})">`;
  s += `<rect x="0" y="0" width="${w}" height="70" rx="3" fill="#121519" stroke="${C.graphite}" stroke-width="2"/>`;
  const cw = (w - 20) / cards;
  for (let i = 0; i < cards; i++) {
    const cx = 10 + i * cw;
    s += `<rect x="${cx + 2}" y="8" width="${cw - 5}" height="54" rx="2" fill="#2b3138" stroke="#0e1013" stroke-width="1.5"/>`;
    s += `<circle cx="${cx + cw / 2 - 0.5}" cy="25" r="${cw * 0.3}" fill="#171a1e" stroke="#454d56" stroke-width="1.5"/>`;
    s += `<circle cx="${cx + cw / 2 - 0.5}" cy="47" r="${cw * 0.3}" fill="#171a1e" stroke="#454d56" stroke-width="1.5"/>`;
    s += `<circle cx="${cx + cw / 2 - 0.5}" cy="25" r="${cw * 0.08}" fill="#454d56"/><circle cx="${cx + cw / 2 - 0.5}" cy="47" r="${cw * 0.08}" fill="#454d56"/>`;
    const led = i % 3 === 2 ? C.patina : C.sodium;
    s += `<rect x="${cx + 4}" y="10" width="${cw - 9}" height="2.4" rx="1.2" fill="${led}"/>`;
  }
  s += `<rect x="6" y="64" width="${w - 12}" height="3" rx="1.5" fill="${C.wafer}" opacity="0.55"/>`;
  return s + '</g>';
}

// Orange shelving (as in the game's warehouse) with rigs on each level.
function shelf(x, y, w, h, levels = 2) {
  let s = `<g transform="translate(${x} ${y})">`;
  const lh = h / levels;
  for (let l = 0; l < levels; l++) {
    const ly = l * lh;
    s += rig(26, ly + lh - 92, w / 2 - 36, 5) + rig(w / 2 + 10, ly + lh - 92, w / 2 - 36, 5);
    // cables
    s += `<path d="M40 ${ly + lh - 20}C70 ${ly + lh - 8} 110 ${ly + lh - 30} 150 ${ly + lh - 18}" fill="none" stroke="${C.wafer}" stroke-width="2" opacity="0.5"/>`;
    s += `<rect x="0" y="${ly + lh - 18}" width="${w}" height="12" fill="#22262b" stroke="${C.ember}" stroke-width="3"/>`;
  }
  s += `<rect x="0" y="-14" width="${w}" height="10" fill="${C.ember}"/>`;
  for (const px of [0, w / 2 - 6, w - 12]) s += `<rect x="${px}" y="-14" width="12" height="${h + 30}" fill="${C.ember}"/><rect x="${px + 2}" y="-14" width="3" height="${h + 30}" fill="#ee8a4a"/>`;
  return s + '</g>';
}

// A coblyn figure: the mark as head on a small miner's body, hammer raised to the wall.
function coblyn(x, y, k = 1, { hammer = true, flip = false } = {}) {
  let s = `<g transform="translate(${x} ${y}) scale(${flip ? -k : k} ${k})">`;
  // body
  s += `<path d="M-30 2Q-34 50 -26 78H26Q34 50 30 2Q0 -8 -30 2Z" fill="#3a4148" stroke="${C.ink}" stroke-width="3"/>`;
  s += `<rect x="-29" y="40" width="58" height="9" fill="#2a2420" stroke="${C.ink}" stroke-width="2"/><rect x="-5" y="40" width="10" height="9" fill="${C.sodium}"/>`;
  s += `<path d="M-24 78H-6V96H-28Z" fill="#2a2420" stroke="${C.ink}" stroke-width="2.5"/><path d="M6 78H24L28 96H6Z" fill="#2a2420" stroke="${C.ink}" stroke-width="2.5"/>`;
  // arm + hammer (raised toward +x)
  if (hammer) {
    s += `<path d="M22 14L52 -6" stroke="${C.ink}" stroke-width="17" stroke-linecap="round"/><path d="M22 14L52 -6" stroke="#3a4148" stroke-width="12" stroke-linecap="round"/>`;
    s += `<path d="M48 -2L74 -40" stroke="#8a6a4a" stroke-width="5" stroke-linecap="round"/>`;
    s += `<path d="M62 -52L84 -36L78 -28L56 -44Z" fill="#9aa3ad" stroke="${C.ink}" stroke-width="2.5" stroke-linejoin="round"/>`;
    s += `<circle cx="52" cy="-6" r="7" fill="#e8b796" stroke="${C.ink}" stroke-width="2"/>`;
  } else {
    s += `<path d="M-24 12Q-36 34 -28 50" stroke="#3a4148" stroke-width="12" stroke-linecap="round" fill="none"/>`;
  }
  // head: the symbol, centred over the shoulders
  s += `<g transform="translate(-48 -86) scale(1.5)">${symbol({ o: 2.2 })}</g>`;
  return s + '</g>';
}

// Knock marks: three short arcs where the hammer meets rock.
function knocks(x, y, k = 1) {
  let s = `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="${C.bone}" stroke-linecap="round">`;
  s += `<path d="M10 -14Q18 0 10 14" stroke-width="3.5"/><path d="M22 -24Q36 0 22 24" stroke-width="3" opacity="0.7"/><path d="M34 -34Q54 0 34 34" stroke-width="2.5" opacity="0.4"/>`;
  return s + '</g>';
}

// ---------------------------------------------------------------- social images
// 1200x630 share image (og.jpg source). Left: brand block. Right: the scene from the game,
// a rig shelf in the mine and a coblyn knocking on the glowing vein.
export function ogSVG() {
  const W = 1200, H = 630, GROUND = 522;
  let b = defs();
  b += `<rect width="${W}" height="${H}" fill="url(#lift)"/>`;
  b += `<g opacity="0.95">${rockWall(520, -30, 720, GROUND + 30, 7)}</g>`;
  b += `<circle cx="1110" cy="300" r="160" fill="${C.sodium}" opacity="0.13" filter="url(#softer)"/>`;
  {
    const fy = (x) => 150 + 0.25 * (x - 540) + 24 * Math.sin((x - 540) / 74) + 7 * Math.sin((x - 540) / 21);
    const fw = (x) => 15 + 7 * Math.sin(x / 53) + 4 * Math.sin(x / 17);
    const br1 = seam(800, 880, (x) => fy(800) - (x - 800) * 0.9, (x) => 7 - (x - 800) * 0.07);
    const br2 = seam(980, 1060, (x) => fy(980) + (x - 980) * 0.55, (x) => 8 - (x - 980) * 0.08);
    b += vein(seam(520, 1220, fy, fw), [br1, br2], [[1168, fy(1168) - 2, 1.05], [700, fy(700), 0.7]]);
  }
  b += `<path d="M500 ${GROUND}H1200V630H500Z" fill="#131619"/><path d="M500 ${GROUND}H1200" stroke="#2a3036" stroke-width="3"/>`;
    b += shelf(632, 252, 330, GROUND - 262, 2);
  b += coblyn(1036, GROUND - 140, 1.42, { hammer: true });
  b += knocks(1150, 312, 1.0);
  // brand block
  b += `<path d="M0 0H600L540 630H0Z" fill="${C.basalt}"/><path d="M600 0L540 630" stroke="${C.sodium}" stroke-width="3"/>`;
  b += `<g transform="translate(58 58) scale(${176 / 64})">${symbol({ lit: true })}</g>`;
  b += wordmark({ fill: C.bone, gem: C.sodium, x: 66, y: 262, h: 80 });
  b += `<text x="66" y="412" font-family="${FONT_HEAD}" font-weight="600" font-size="42" fill="${C.bone}">Gnome crews. GPU rigs.</text>`;
  b += `<text x="66" y="462" font-family="${FONT_HEAD}" font-weight="600" font-size="42" fill="${C.bone}">A mine in your browser.</text>`;
  b += `<text x="66" y="560" font-family="${FONT_MONO}" font-weight="500" font-size="17" letter-spacing="2.4" fill="${C.sodium}">3D MINING GAME · ON-CHAIN SEASONS</text>`;
  return svg(W, H, b);
}

// 400x400 X/Twitter profile image (shown as a circle).
export function profileSVG() {
  const W = 400;
  let b = defs().replace('cx="0.7" cy="0.45"', 'cx="0.5" cy="0.42"');
  b += `<rect width="${W}" height="${W}" fill="url(#lift)"/>`;
  b += `<circle cx="200" cy="170" r="120" fill="${C.sodium}" opacity="0.14" filter="url(#softer)"/>`;
  b += `<g transform="translate(64 62) scale(${272 / 64})">${symbol({ lit: true })}</g>`;
  return svg(W, W, b);
}

// 1500x500 X/Twitter banner. The profile image covers the bottom-left (about x 20-220,
// y 330-500 on desktop) and X crops ~60 px top and bottom on some screens, so the brand
// block sits centre-left of middle and the scene on the right.
export function bannerSVG() {
  const W = 1500, H = 500, GROUND = 412;
  let b = defs();
  b += `<rect width="${W}" height="${H}" fill="url(#lift)"/>`;
  b += `<g opacity="0.9">${rockWall(-20, -20, 1540, GROUND + 20, 3)}</g>`;
  b += `<circle cx="1250" cy="230" r="170" fill="${C.sodium}" opacity="0.12" filter="url(#softer)"/>`;
  {
    const ss = (a, z, x) => { const t = Math.min(1, Math.max(0, (x - a) / (z - a))); return t * t * (3 - 2 * t); };
    const fy = (x) => 368 - 84 * ss(980, 1360, x) + 16 * Math.sin(x / 90) + 6 * Math.sin(x / 23);
    const fw = (x) => 10 + 4 * Math.sin(x / 61) + 2.5 * Math.sin(x / 19);
    const br1 = seam(180, 260, (x) => fy(180) - (x - 180) * 0.8, (x) => 7 - (x - 180) * 0.07);
    const br2 = seam(1180, 1260, (x) => fy(1180) - (x - 1180) * 0.9, (x) => 6 - (x - 1180) * 0.06);
    b += vein(seam(-20, 1520, fy, fw), [br1, br2], [[1318, fy(1318) - 2, 0.95], [140, fy(140), 0.6]]);
  }
  b += `<path d="M0 ${GROUND}H1500V500H0Z" fill="#131619"/><path d="M0 ${GROUND}H1500" stroke="#2a3036" stroke-width="3"/>`;
  b += shelf(1010, 214, 250, GROUND - 220, 2);
  b += coblyn(1400, GROUND - 92, 0.95, { hammer: true, flip: true });
  b += `<g transform="translate(1306 292) scale(-1 1)">${knocks(0, 0, 1)}</g>`;
  // brand block
  b += `<g transform="translate(380 92) scale(${150 / 64})">${symbol({ lit: true })}</g>`;
  b += wordmark({ fill: C.bone, gem: C.sodium, x: 556, y: 110, h: 70 });
  b += `<text x="558" y="232" font-family="${FONT_HEAD}" font-weight="600" font-size="34" fill="${C.bone}">Gnome crews. GPU rigs.</text>`;
  b += `<text x="558" y="272" font-family="${FONT_HEAD}" font-weight="600" font-size="34" fill="${C.bone}">A mine in your browser.</text>`;
  b += `<text x="558" y="318" font-family="${FONT_MONO}" font-weight="500" font-size="14" letter-spacing="2.2" fill="${C.sodium}">A HAZEN NETWORK SOLUTIONS GAME</text>`;
  return svg(W, H, b);
}

export { FONT_HEAD, FONT_MONO, FONT_BODY };
