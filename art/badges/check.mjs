// Verifies every badge variant against Sinopia's on-chain safe-SVG rules.
//
// The allowlist below is copied from Sinopia's safe/v2 package (read-only source):
//   Sinopia/platform/realms/p/safe/v2/svg.gno  (svgElements, svgAttributeList, AssertSVG)
// and its exact TypeScript twin Sinopia/platform/frontend/src/chain/assertSvg.ts.
// This file re-implements those rules; when the TS twin is present (Node >= 22.6
// strips types), it is also run as a cross-check. Nothing in Sinopia is modified.
//
// Usage: node check.mjs     (exit code 1 on any failure)
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as B from './badges.mjs';
import { SAMPLE_HOLDER, SAMPLE_SCORES, colourCard } from './sheet.mjs';

// Size budget (owner, 2026-11-16): plates <= 12 KB target, everything <= 16 KB (Sinopia on-chain cap).
const TARGET = { plate: 12288, icon: 4096 };
const CAP = 16384;
const CARD_CAP = 16384; // share cards: Sinopia MAX_ONCHAIN_SVG_BYTES
// Colour share cards are client-side share images, never minted: own cap. Cards above the
// Sinopia cap are listed as notes (they could not be minted as they are).
const COLOUR_CARD_CAP = 20480;

const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';
const ELEMENTS = new Set([
  'svg', 'g', 'defs', 'symbol', 'use', 'title', 'desc',
  'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan',
  'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'pattern',
  'filter', 'feGaussianBlur', 'feOffset', 'feBlend', 'feColorMatrix', 'feComposite', 'feFlood', 'feMerge',
  'feMergeNode', 'feMorphology', 'feTurbulence', 'feDisplacementMap', 'feComponentTransfer',
  'feFuncR', 'feFuncG', 'feFuncB', 'feFuncA',
]);
const ATTRIBUTES = new Set([
  'xmlns', 'xmlns:xlink', 'href', 'xlink:href', 'd', 'points',
  'id', 'class', 'version', 'viewBox', 'preserveAspectRatio',
  'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'fx', 'fy', 'fr',
  'width', 'height', 'pathLength', 'transform',
  'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap',
  'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-miterlimit',
  'opacity', 'color', 'visibility', 'display', 'clip-path', 'clip-rule', 'mask', 'filter',
  'shape-rendering', 'vector-effect', 'paint-order', 'mix-blend-mode',
  'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline', 'letter-spacing',
  'textLength', 'lengthAdjust', 'dx', 'dy', 'rotate', 'gradientUnits', 'gradientTransform', 'spreadMethod',
  'offset', 'stop-color', 'stop-opacity', 'patternUnits', 'patternContentUnits', 'patternTransform',
  'clipPathUnits', 'maskUnits', 'maskContentUnits', 'filterUnits', 'primitiveUnits', 'result', 'in', 'in2',
  'stdDeviation', 'mode', 'type', 'values', 'operator', 'k1', 'k2', 'k3', 'k4', 'radius',
  'flood-color', 'flood-opacity', 'baseFrequency', 'numOctaves', 'seed', 'stitchTiles', 'scale',
  'xChannelSelector', 'yChannelSelector', 'tableValues', 'slope', 'intercept', 'amplitude', 'exponent',
]);
// House rules on top of the allowlist (video advice): no filter effects, no <text>.
// <pattern> is allowlisted and renders consistently; only the share cards use it.
const HOUSE_BANNED = new Set(['filter', 'text', 'tspan', 'mask']);
const FRAGMENT = /^#[A-Za-z0-9_.-]+$/;
const ENTITY = /^&(amp|lt|gt|quot|apos);/;
const CSS_IMAGE_FN = /(image|image-set|cross-fade|element)\s*\(/i;
const BANNED_WORDS = /\b(rare|legendary|floor|100x|mint now|worth|investment)\b/i;

function charsOk(s, isText) {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (s[i] === '&' && !ENTITY.test(s.slice(i))) return 'only the five XML entities are allowed';
    if (c === 0x7f || (c < 0x20 && !(isText && (c === 9 || c === 10 || c === 13)))) return 'control character';
    if (c >= 0x80 && c <= 0x9f) return 'C1 control character';
    if (!isText && s[i] === '>') return "'>' in an attribute value";
  }
  return null;
}

/** Returns a list of problems (empty = passes). */
export function checkSvg(svg) {
  const errs = [];
  if (!svg.startsWith('<svg') || !svg.endsWith('</svg>')) errs.push('must start with <svg and end with </svg>');
  if (/<!|<\?/.test(svg)) errs.push('comments, CDATA, doctype or processing instructions');
  const stack = [];
  let roots = 0;
  const re = /<(\/?)([A-Za-z_:][\w:.-]*)((?:\s+[^\s=>/]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let m;
  let pos = 0;
  while ((m = re.exec(svg))) {
    if (m.index !== pos) {
      errs.push(`malformed markup near byte ${pos}`);
      break;
    }
    pos = re.lastIndex;
    if (m[5] !== undefined) {
      if (!stack.length) errs.push('text outside the root element');
      const p = charsOk(m[5], true);
      if (p) errs.push('text: ' + p);
      continue;
    }
    const [, close, name, attrs, self] = m;
    if (close) {
      if (stack.pop() !== name) errs.push(`mismatched </${name}>`);
      continue;
    }
    if (!stack.length) roots++;
    if (!ELEMENTS.has(name)) errs.push(`element <${name}> not allowlisted`);
    if (HOUSE_BANNED.has(name)) errs.push(`element <${name}> banned by house rules`);
    if (!stack.length && name !== 'svg') errs.push('root must be <svg>');
    const seen = new Set();
    for (const a of attrs.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const an = a[1];
      const v = a[2] ?? a[3];
      if (seen.has(an)) errs.push(`duplicate attribute ${an}`);
      seen.add(an);
      if (!ATTRIBUTES.has(an)) {
        errs.push(`attribute ${an} not allowlisted in <${name}>`);
        continue;
      }
      if (an === 'xmlns') {
        if (v !== SVG_NS) errs.push('xmlns must be the SVG namespace');
        continue;
      }
      if (an === 'xmlns:xlink') {
        if (v !== XLINK_NS) errs.push('xmlns:xlink must be the XLink namespace');
        continue;
      }
      const p = charsOk(v, false);
      if (p) errs.push(`${an}: ${p}`);
      if (/[:\\<]/.test(v)) errs.push(`${an} contains ':', '\\' or '<' (no URL schemes)`);
      if ((an === 'href' || an === 'xlink:href') && !FRAGMENT.test(v)) errs.push(`${an} must be #id`);
      for (const u of v.matchAll(/url\s*\(\s*([^)]*?)\s*\)/gi)) if (!FRAGMENT.test(u[1])) errs.push(`${an}: url() must be url(#id)`);
      if (/url\s*\((?![^)]*\))/i.test(v)) errs.push(`${an}: unterminated url(`);
      if (CSS_IMAGE_FN.test(v)) errs.push(`${an}: CSS image function`);
      if (an === 'mask' && v !== 'none' && !/^url\(#[A-Za-z0-9_.-]+\)$/.test(v)) errs.push('mask must be none or url(#id)');
    }
    if (self) {
      if (!stack.length) roots++;
    } else stack.push(name);
  }
  if (pos !== svg.length) errs.push('trailing content');
  if (stack.length) errs.push(`unclosed <${stack.at(-1)}>`);
  if (/https?:|data:|javascript:|@import|<script|<style|<foreignObject|<image/i.test(svg.replace(`xmlns="${SVG_NS}"`, ''))) errs.push('external reference or active content');
  if (BANNED_WORDS.test(svg)) errs.push('speculation wording');
  if (/\bvalue\b/i.test(svg.replace(/<title>[^<]*<\/title>/, ''))) errs.push('the word "value" on the art (use "score")');
  return errs;
}

// ---------- run ----------
const variants = [];
for (const tier of B.TIERS) {
  for (const winter of [false, 2026]) {
    const w = winter ? '-winter' : '';
    const k = tier.toLowerCase();
    variants.push([`${k}${w}`, B.badgeSVG({ tier, season: winter ? 12 : 3, value: SAMPLE_SCORES[tier], holder: SAMPLE_HOLDER, winter }), CAP]);
    variants.push([`${k}${w}-icon`, B.badgeSVG({ tier, variant: 'icon', winter }), CAP]);
    variants.push([`${k}${w}-holder`, B.badgeSVG({ tier, season: 123, value: 9.99e9, holder: SAMPLE_HOLDER, winter, showHolder: true }), CAP]);
  }
}
variants.push(['share-topaz-s3', B.shareCardSVG({ tier: 'Topaz', season: 3, value: 3100000, holder: SAMPLE_HOLDER }), CARD_CAP]);
variants.push(['share-diamond-winter-2026', B.shareCardSVG({ tier: 'Diamond', season: 12, value: 5310000, holder: SAMPLE_HOLDER, winter: 2026 }), CARD_CAP]);

for (const tier of B.TIERS) {
  const k = tier.toLowerCase();
  variants.push([`share-${k}-s3-colour`, colourCard(B, tier), COLOUR_CARD_CAP]);
  variants.push([`share-${k}-winter-colour`, colourCard(B, tier, true), COLOUR_CARD_CAP]);
  // worst case: long season number, 9.99B score, long facility name, rank line on, winter
  variants.push([`share-${k}-colour-long`, B.shareCardColourSVG({ tier, season: 123, value: 9.99e9, holder: SAMPLE_HOLDER, facility: 'Container Farm', ranked: true, winter: 2026 }), COLOUR_CARD_CAP]);
}

// determinism: same input, same bytes
const again = B.badgeSVG({ tier: 'Diamond', season: 3, value: 5310000, holder: SAMPLE_HOLDER, winter: 2026 });
const det = again === B.badgeSVG({ tier: 'Diamond', season: 3, value: 5310000, holder: SAMPLE_HOLDER, winter: 2026 }) && colourCard(B, 'Pearl', true) === colourCard(B, 'Pearl', true);

// optional cross-check with Sinopia's TypeScript twin of safe.AssertSVG (read-only import)
const here = dirname(fileURLToPath(import.meta.url));
const twinPath = join(here, '../../../Sinopia/platform/frontend/src/chain/assertSvg.ts');
let twin = null;
if (existsSync(twinPath)) {
  try {
    twin = await import(pathToFileURL(twinPath).href);
  } catch (e) {
    console.log(`(Sinopia TS twin not loadable here: ${e.message.split('\n')[0]})`);
  }
}

let fail = 0;
let over = 0;
const rows = [];
for (const [name, svg, cap] of variants) {
  const bytes = Buffer.byteLength(svg);
  const errs = checkSvg(svg);
  if (bytes > cap) errs.push(`${bytes} B over cap ${cap}`);
  if (twin) {
    const p = twin.svgProblem(svg, cap);
    if (p) errs.push('Sinopia assertSvg: ' + p);
  }
  if (cap === COLOUR_CARD_CAP && bytes > CARD_CAP) rows.push(`note: ${name} ${bytes} B above the Sinopia on-chain cap ${CARD_CAP} B (client-side card, not minted)`);
  const kind = name.includes('icon') ? 'icon' : 'plate';
  if (!name.startsWith('share') && bytes > TARGET[kind]) {
    over++;
    errs.length || rows.push(`note: ${name} ${bytes} B above the ${kind} target ${TARGET[kind]} B`);
  }
  if (errs.length) fail++;
  rows.push(`${errs.length ? 'FAIL' : 'ok  '} ${String(bytes).padStart(5)} B  ${name}${errs.length ? '  -> ' + errs.join('; ') : ''}`);
}
console.log(rows.join('\n'));
console.log(`\n${variants.length} SVGs, ${fail} failing; ${over} badges above target (plate ${TARGET.plate} B, icon ${TARGET.icon} B; cap ${CAP} B); deterministic: ${det}; Sinopia TS twin cross-check: ${twin ? 'yes' : 'no'}`);
process.exit(fail || !det ? 1 : 0);
