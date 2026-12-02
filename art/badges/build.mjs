// Writes out/*.svg (every tier, normal + winter; colour share cards for all ten tiers,
// season 3 and winter; the dark share cards) and preview-static.html (the preview with
// all SVGs inlined, for file:// and screenshots).
// Usage: node build.mjs          SVGs, palette.json, preview-static.html
//        node build.mjs --png    also renders the colour cards and two contact sheets to
//                                out/*.png with headless Chrome (CHROME=/path overrides)
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as B from './badges.mjs';
import { sheetHTML, SHEET_CSS, SAMPLE_HOLDER, SAMPLE_SCORES, colourCard } from './sheet.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out');
mkdirSync(out, { recursive: true });

let n = 0;
const put = (name, s) => {
  writeFileSync(join(out, name), s);
  n++;
};
for (const tier of B.TIERS) {
  const k = tier.toLowerCase();
  put(`${k}.svg`, B.badgeSVG({ tier, season: 3, value: SAMPLE_SCORES[tier], holder: SAMPLE_HOLDER }));
  put(`${k}-icon.svg`, B.badgeSVG({ tier, variant: 'icon' }));
  put(`${k}-winter.svg`, B.badgeSVG({ tier, season: 12, value: SAMPLE_SCORES[tier], holder: SAMPLE_HOLDER, winter: 2026 }));
  put(`${k}-winter-icon.svg`, B.badgeSVG({ tier, variant: 'icon', winter: 2026 }));
}
put('share-topaz-s3.svg', B.shareCardSVG({ tier: 'Topaz', season: 3, value: 3100000, holder: SAMPLE_HOLDER }));
put('share-diamond-winter-2026.svg', B.shareCardSVG({ tier: 'Diamond', season: 12, value: 5310000, holder: SAMPLE_HOLDER, winter: 2026 }));

// Colour share cards: all ten tiers, season 3 and the December winter edition.
const colour = [];
for (const tier of B.TIERS) {
  const k = tier.toLowerCase();
  for (const [name, winter] of [[`share-${k}-s3-colour`, false], [`share-${k}-winter-colour`, true]]) {
    const svg = colourCard(B, tier, winter);
    put(name + '.svg', svg);
    colour.push({ name, tier, winter, svg });
  }
}

// One palette token file shared by game UI, cards and video (hex only).
const tokens = { _source: 'generated from badges.mjs by build.mjs; edit there', base: B.PALETTE, scoreLabel: B.SCORE_LABEL, tiers: B.TIER_DEFS, colourCards: B.CARD_PALETTES, rankLine: B.RANK_LINE };
writeFileSync(join(here, 'palette.json'), JSON.stringify(tokens, null, 2) + '\n');
// The game draws badges and share cards in the browser from an exact copy of the generator.
copyFileSync(join(here, 'badges.mjs'), join(here, '../../web/miner/badges.js'));

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Coblyn season badges</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;600&family=Barlow+Condensed:wght@600;700&family=IBM+Plex+Mono:wght@400;600&display=swap" rel="stylesheet">
<style>${SHEET_CSS}</style></head>
<body><main>${sheetHTML(B)}</main></body></html>
`;
writeFileSync(join(here, 'preview-static.html'), html);
console.log(`wrote ${n} SVGs to out/ and preview-static.html`);
for (const c of colour) console.log(`  ${c.name}.svg ${Buffer.byteLength(c.svg)} B`);

if (process.argv.includes('--png')) {
  const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (!existsSync(chrome)) throw new Error(`headless Chrome not found at ${chrome} (set CHROME=...)`);
  const tmp = mkdtempSync(join(tmpdir(), 'coblyn-badges-'));
  const shot = (html, png, w, h) => {
    const f = join(tmp, 'page.html');
    writeFileSync(f, html);
    execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--user-data-dir=${join(tmp, 'profile')}`, `--window-size=${w},${h}`, `--screenshot=${join(out, png)}`, pathToFileURL(f).href], { stdio: 'ignore' });
  };
  const page = (body, bg = '#0f1114') => `<!doctype html><html><head><meta charset="utf-8"><style>*{margin:0}body{background:${bg};font:600 15px/1 'IBM Plex Mono',ui-monospace,monospace;color:#9c978c}</style></head><body>${body}</body></html>`;
  const uri = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  try {
    for (const c of colour) shot(page(`<img width="1200" height="630" src="${uri(c.svg)}" style="display:block">`), c.name + '.png', 1200, 630);
    // contact sheets: two columns of 600x315 cards with a caption
    for (const winter of [false, true]) {
      const cards = colour.filter((c) => c.winter === winter);
      const cells = cards.map((c) => `<figure style="margin:0"><img width="600" height="315" src="${uri(c.svg)}" style="display:block;border-radius:8px"><figcaption style="padding:6px 2px 0">${c.tier}${winter ? ' winter' : ''} · ${Buffer.byteLength(c.svg)} B</figcaption></figure>`).join('');
      const h = 24 + Math.ceil(cards.length / 2) * (315 + 30) + 4;
      shot(page(`<div style="display:grid;grid-template-columns:600px 600px;gap:9px 16px;padding:24px 24px 0">${cells}</div>`), winter ? 'colour-cards-winter-sheet.png' : 'colour-cards-sheet.png', 1264, h);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  console.log(`rendered ${colour.length} colour cards and 2 contact sheets to out/*.png`);
}
