// Review sheet for the badge set. Used by preview.html (in the browser) and by
// build.mjs (to write preview-static.html). Badges are shown through <img> with
// data: URIs, the way wallets and the Sinopia frontend show on-chain art.

export const SAMPLE_HOLDER = 'g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06';
// Sample season scores, one per tier (at or above each threshold in web/miner/economy.js BADGES).
export const SAMPLE_SCORES = { Copper: 128400, Bronze: 312000, Silver: 702500, Gold: 1420000, Platinum: 2250000, Onyx: 2810000, Topaz: 3100000, Pearl: 3460000, Sapphire: 4380000, Diamond: 5310000 };

// Sample facility per tier for the colour cards (web/miner/economy.js ROOMS names).
export const SAMPLE_FACILITY = { Copper: 'Garage', Bronze: 'Warehouse', Silver: 'Warehouse', Gold: 'Data Center', Platinum: 'Arctic Hall', Onyx: 'Arctic Hall', Topaz: 'Arctic Hall', Pearl: 'Arctic Hall', Sapphire: 'Arctic Hall', Diamond: 'Arctic Hall' };
// Sapphire and Diamond cards are shown as finalized on-chain rank badges (rank line on).
export const RANKED = new Set(['Sapphire', 'Diamond']);

/** The colour share card for one tier: season 3, or the December season (12) winter edition. */
export function colourCard(B, tier, winter = false) {
  return B.shareCardColourSVG({ tier, season: winter ? 12 : 3, value: SAMPLE_SCORES[tier], holder: SAMPLE_HOLDER, facility: SAMPLE_FACILITY[tier], ranked: RANKED.has(tier), winter: winter ? 2026 : false });
}

const uri = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
const img = (svg, size, cls = '') => `<img class="${cls}" width="${size}" height="${size}" alt="" src="${uri(svg)}">`;

export function sheetHTML(B) {
  const bytes = (s) => new TextEncoder().encode(s).length;
  let h = '<header><p class="kicker">Coblyn</p><h1>Season badges</h1><p class="lede">Ten tiers. Family = silhouette (coin vs. set stone), rank in family = 1–5 studs, material = colour. Each card: the 256&nbsp;px mint image, then the icon at 64&nbsp;px on dark, white and in greyscale, and at 32&nbsp;px on dark and white.</p></header>';
  h += '<section><h2>Tiers</h2><div class="grid">';
  for (const tier of B.TIERS) {
    const plate = B.badgeSVG({ tier, season: 3, value: SAMPLE_SCORES[tier], holder: SAMPLE_HOLDER });
    const icon = B.badgeSVG({ tier, variant: 'icon' });
    h += `<figure class="card">${img(plate, 256)}<div class="smalls"><span class="d">${img(icon, 64)}</span><span class="w">${img(icon, 64)}</span><span class="g">${img(icon, 64)}</span><span class="col"><span class="d">${img(icon, 32)}</span><span class="w">${img(icon, 32)}</span></span></div><figcaption>${tier} · ${bytes(plate)} B plate · ${bytes(icon)} B icon</figcaption></figure>`;
  }
  h += '</div></section>';
  h += '<section><h2>Winter edition (December season)</h2><div class="grid">';
  for (const tier of ['Copper', 'Gold', 'Platinum', 'Pearl', 'Diamond']) {
    const plate = B.badgeSVG({ tier, season: 12, value: SAMPLE_SCORES[tier], holder: SAMPLE_HOLDER, winter: 2026 });
    const icon = B.badgeSVG({ tier, variant: 'icon', winter: 2026 });
    h += `<figure class="card">${img(plate, 256)}<div class="smalls"><span class="d">${img(icon, 64)}</span><span class="w">${img(icon, 64)}</span><span class="g">${img(icon, 64)}</span><span class="col"><span class="d">${img(icon, 32)}</span><span class="w">${img(icon, 32)}</span></span></div><figcaption>${tier} winter · ${bytes(plate)} B</figcaption></figure>`;
  }
  h += '</div></section>';
  for (const winter of [false, true]) {
    h += `<section><h2>Colour share cards${winter ? ', winter edition' : ''} (1200×630)</h2><div class="cards">`;
    for (const tier of B.TIERS) {
      const c = colourCard(B, tier, winter);
      h += `<figure><img class="share" alt="" src="${uri(c)}"><figcaption>${tier}${winter ? ' winter' : ''} · ${bytes(c)} B${RANKED.has(tier) ? ' · rank line' : ''}</figcaption></figure>`;
    }
    h += '</div></section>';
  }
  h += '<section><h2>Dark share cards (1200×630)</h2><div class="cards">';
  const c1 = B.shareCardSVG({ tier: 'Topaz', season: 3, value: 3100000, holder: SAMPLE_HOLDER });
  const c2 = B.shareCardSVG({ tier: 'Diamond', season: 12, value: 5310000, holder: SAMPLE_HOLDER, winter: 2026 });
  h += `<img class="share" alt="" src="${uri(c1)}"><img class="share" alt="" src="${uri(c2)}">`;
  h += '</div></section>';
  return h;
}

export const SHEET_CSS = `
:root { --bg:#0f1114; --surface:#1c2025; --line:#3a4148; --text:#ede7db; --text-2:#9c978c; --accent:#f2a23a; }
* { box-sizing:border-box; margin:0; }
body { background:var(--bg); color:var(--text); font-family:'Barlow',system-ui,sans-serif; padding:28px 24px 40px; }
header { margin-bottom:18px; }
.kicker { font-family:'IBM Plex Mono',ui-monospace,monospace; font-size:12px; letter-spacing:.12em; text-transform:uppercase; color:var(--accent); }
h1 { font-family:'Barlow Condensed',system-ui,sans-serif; font-weight:700; font-size:40px; line-height:1.05; }
h2 { font-family:'Barlow Condensed',system-ui,sans-serif; font-weight:600; font-size:24px; margin:22px 0 10px; }
.lede { color:var(--text-2); max-width:900px; font-size:15px; }
.grid { display:grid; grid-template-columns:repeat(5, 264px); gap:12px; }
.card { background:var(--surface); border:1px solid var(--line); border-radius:12px; padding:4px; }
.card > img { display:block; }
.smalls { display:flex; align-items:center; justify-content:space-between; padding:6px 4px 2px; }
.smalls > span:not(.col), .col > span { display:grid; place-items:center; border-radius:6px; padding:4px; }
.col { display:flex; flex-direction:column; gap:4px; }
.col > span { padding:2px; }
.smalls .d { background:#16191d; }
.smalls .w { background:#ffffff; }
.smalls .g { background:#16191d; filter:grayscale(1); }
figcaption { font-family:'IBM Plex Mono',ui-monospace,monospace; font-size:11px; color:var(--text-2); padding:4px 6px 6px; }
.cards { display:grid; grid-template-columns:1fr 1fr; gap:14px; max-width:1352px; }
.share { width:100%; height:auto; border-radius:10px; border:1px solid var(--line); display:block; }
`;
