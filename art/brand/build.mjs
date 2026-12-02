// Writes the Coblyn brand files next to this script.
// Usage: node build.mjs          SVGs + preview.html
//        node build.mjs --png    also renders PNG/JPG copies and preview.png with headless
//                                Chrome (CHROME=/path overrides). Fonts load from Google Fonts,
//                                so the render needs a network connection.
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as B from './brand.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const dirs = ['logo', 'favicon', 'social'];
for (const d of dirs) mkdirSync(join(here, d), { recursive: true });
const files = {};
const put = (rel, s) => {
  writeFileSync(join(here, rel), s);
  files[rel] = s;
};

for (const t of ['dark', 'light']) {
  put(`logo/coblyn-symbol-${t}.svg`, B.symbolSVG(t));
  put(`logo/coblyn-wordmark-${t}.svg`, B.wordmarkSVG(t));
  put(`logo/coblyn-lockup-${t}.svg`, B.lockupSVG(t));
  put(`logo/coblyn-stacked-${t}.svg`, B.stackedSVG(t));
}
put('favicon/favicon.svg', B.faviconSVG());
put('social/og.svg', B.ogSVG());
put('social/x-profile.svg', B.profileSVG());
put('social/x-banner.svg', B.bannerSVG());

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Barlow:wght@400;600&family=IBM+Plex+Mono:wght@500;600&display=swap" rel="stylesheet">`;

// Preview: every file on dark and light grounds, the favicon at real pixel sizes.
const cell = (rel, ground, w) => `<figure><div class="g" style="background:${ground}">${files[rel].replace('<svg ', `<svg style="width:${w}px;height:auto;display:block" `)}</div><figcaption>${rel}</figcaption></figure>`;
const favImg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(files['favicon/favicon.svg']);
const favSizes = [16, 32, 48, 64, 180].map((s) => `<img src="${favImg}" width="${s}" height="${s}" alt="">`).join('');
const preview = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Coblyn brand</title>${FONTS}
<style>*{box-sizing:border-box;margin:0}body{background:#0f1114;color:#9c978c;font:500 13px/1.4 'IBM Plex Mono',monospace;padding:28px;width:1400px}
h2{font:700 22px 'Barlow Condensed',sans-serif;color:#ede7db;margin:26px 0 12px;letter-spacing:.04em}
.row{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start}figure{display:flex;flex-direction:column;gap:6px}
.g{padding:22px;border-radius:8px;border:1px solid #262b31}.fav{display:flex;gap:18px;align-items:end;padding:18px;border-radius:8px}
.tab{display:flex;align-items:center;gap:8px;background:#dee1e6;color:#202124;font:12px system-ui;padding:8px 14px;border-radius:8px 8px 0 0;width:220px}</style></head><body>
<h2>LOGO · DARK GROUND</h2><div class="row">${cell('logo/coblyn-lockup-dark.svg', '#16191d', 420)}${cell('logo/coblyn-stacked-dark.svg', '#16191d', 200)}${cell('logo/coblyn-symbol-dark.svg', '#16191d', 120)}${cell('logo/coblyn-wordmark-dark.svg', '#16191d', 260)}</div>
<h2>LOGO · LIGHT GROUND</h2><div class="row">${cell('logo/coblyn-lockup-light.svg', '#f3efe7', 420)}${cell('logo/coblyn-stacked-light.svg', '#f3efe7', 200)}${cell('logo/coblyn-symbol-light.svg', '#f3efe7', 120)}${cell('logo/coblyn-wordmark-light.svg', '#ffffff', 260)}</div>
<h2>SMALL SIZES</h2><div class="row">
<div class="fav" style="background:#16191d">${favSizes}</div><div class="fav" style="background:#ffffff">${favSizes}</div>
<div class="fav" style="background:#16191d">${[24, 32, 48].map((s) => files['logo/coblyn-symbol-dark.svg'].replace('<svg ', `<svg style="width:${s}px;height:${s}px" `)).join('')}${files['logo/coblyn-lockup-dark.svg'].replace('<svg ', '<svg style="width:150px;height:auto" ')}</div>
<div class="fav" style="background:#ffffff">${[24, 32, 48].map((s) => files['logo/coblyn-symbol-light.svg'].replace('<svg ', `<svg style="width:${s}px;height:${s}px" `)).join('')}${files['logo/coblyn-lockup-light.svg'].replace('<svg ', '<svg style="width:150px;height:auto" ')}</div>
<div><div class="tab"><img src="${favImg}" width="16" height="16" alt="">Coblyn · GPU mining</div></div></div>
<h2>SOCIAL</h2><div class="row">${cell('social/og.svg', '#0f1114', 600)}<figure><div class="g" style="background:#0f1114">${files['social/x-profile.svg'].replace('<svg ', '<svg style="width:200px;height:200px;border-radius:50%;display:block" ')}</div><figcaption>social/x-profile.svg (circle crop)</figcaption></figure></div>
<div class="row" style="margin-top:16px">${cell('social/x-banner.svg', '#0f1114', 1000)}</div>
</body></html>`;
writeFileSync(join(here, 'preview.html'), preview);
console.log(`wrote ${Object.keys(files).length} SVGs and preview.html`);
for (const [k, v] of Object.entries(files)) console.log(`  ${k} ${Buffer.byteLength(v)} B`);

if (process.argv.includes('--png')) {
  const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (!existsSync(chrome)) throw new Error(`headless Chrome not found at ${chrome} (set CHROME=...)`);
  const tmp = mkdtempSync(join(tmpdir(), 'coblyn-brand-'));
  // Every image is rendered at 3x and scaled down to its final size (supersampling): edges and
  // curves come out smooth instead of stair-stepped. `scale` is the final pixel density.
  const SS = 3;
  const shot = (html, out, w, h, scale = 1, transparent = false) => {
    const f = join(tmp, 'page.html');
    const big = join(tmp, 'big.png');
    writeFileSync(f, html);
    execFileSync(chrome, [...(transparent ? ['--default-background-color=00000000'] : []), '--headless=new', '--disable-gpu', '--hide-scrollbars', `--force-device-scale-factor=${SS}`, '--virtual-time-budget=6000', `--user-data-dir=${join(tmp, 'profile')}`, `--window-size=${w},${h}`, `--screenshot=${big}`, pathToFileURL(f).href], { stdio: 'ignore' });
    execFileSync('sips', ['-z', String(Math.round(h * scale)), String(Math.round(w * scale)), big, '--out', join(here, out)], { stdio: 'ignore' });
  };
  const page = (svg, w, h, bg = 'transparent') => `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>*{margin:0}html,body{background:${bg};width:${w}px;height:${h}px;overflow:hidden}svg{display:block;width:${w}px;height:${h}px}</style></head><body>${svg}</body></html>`;
  try {
    shot(page(files['social/og.svg'], 1200, 630), 'social/og.png', 1200, 630);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '92', join(here, 'social/og.png'), '--out', join(here, 'social/og.jpg')], { stdio: 'ignore' });
    rmSync(join(here, 'social/og.png'));
    shot(page(files['social/x-profile.svg'], 400, 400), 'social/x-profile.png', 400, 400);
    shot(page(files['social/x-banner.svg'], 1500, 500), 'social/x-banner.png', 1500, 500);
    // raster favicons and app icons (for places that do not take SVG)
    for (const s of [32, 180, 512]) shot(page(files['favicon/favicon.svg'], s, s, '#16191d'), `favicon/favicon-${s}.png`, s, s);
    // transparent logo PNGs for tools that do not take SVG (slides, video editors, forms)
    for (const t of ['dark', 'light']) {
      for (const [kind, w] of [['lockup', 1200], ['stacked', 600], ['symbol', 512]]) {
        const src = files[`logo/coblyn-${kind}-${t}.svg`];
        const [, , vw, vh] = src.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
        const h = Math.round((w * vh) / vw);
        shot(page(src, w, h), `logo/coblyn-${kind}-${t}.png`, w, h, 1, true);
      }
    }
    shot(preview, 'preview.png', 1456, 1980, 2);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  console.log('rendered social/og.jpg, social/x-profile.png, social/x-banner.png, favicon/*.png, preview.png');
}
