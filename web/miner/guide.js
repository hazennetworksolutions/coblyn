// "How to play": an interactive tour. Each step lights up the real control it talks about (opening
// the right tab and moving the camera when needed) and shows a picture or a live chart built from
// economy.js, so the numbers stay right when the balance changes. Loaded on demand.
import * as E from './economy.js?v=4';
import * as B from './badges.js?v=6'; // the same module instance the game already loaded

const IMG = (n) => `assets/guide/${n}.jpg?v=1`;
const fmt = (v) => (v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e4 ? `${Math.round(v / 1e3)}k` : Math.round(v).toLocaleString('en-US'));
const DAY = E.NET.halvingDays;

// ---------- pictures and charts ----------
function roomStrip(active = 5) {
  const thumbs = E.ROOMS.map((r, i) => `<button class="tg-thumb${i === active ? ' on' : ''}" data-room="${i}" type="button" aria-label="${r.name}">
      <img src="${IMG(`room-${i}`)}" alt="" loading="lazy"><span>${r.name}</span></button>`).join('');
  return `<figure class="tg-hero"><img id="tgHero" src="${IMG(`room-${active}`)}" alt="${E.ROOMS[active].name}"><figcaption id="tgHeroCap">${E.ROOMS[active].name}</figcaption></figure>
    <div class="tg-thumbs">${thumbs}</div>`;
}

function roomTable() {
  const rows = E.ROOMS.map((r, i) => `<button class="tg-room" data-room="${i}" type="button"><img src="${IMG(`room-${i}`)}" alt="" loading="lazy">
      <span class="tg-room-txt"><b>${r.name}</b><span>${r.rigs} rig${r.rigs === 1 ? '' : 's'} × ${r.slots} slots · up to ${r.rigs * r.slots} cards</span>
      <span>power ${r.elec} BLK/kWh${i ? '' : ' · you start here'}</span></span></button>`).join('');
  return `<div class="tg-rooms">${rows}</div>`;
}
function safe(f, d) {
  try {
    const v = f();
    return typeof v === 'number' && !Number.isFinite(v) ? d : v;
  } catch { return d; }
}

// Collect: BLK piles up in the pool, Collect moves it to the wallet; the 12 h bar runs down.
function collectSVG() {
  return `<svg class="tg-svg" viewBox="0 0 400 150" role="img" aria-label="Cards fill the pool, Collect moves it to the wallet">
    <defs><linearGradient id="tgBar" x1="0" x2="1"><stop offset="0" stop-color="#6fbf8e"/><stop offset="1" stop-color="#6fbf8e"/></linearGradient></defs>
    <rect x="14" y="30" width="90" height="62" rx="8" class="tg-box"/><text x="59" y="56" class="tg-t">CARDS</text><text x="59" y="76" class="tg-s">mine BLK</text>
    <rect x="156" y="30" width="90" height="62" rx="8" class="tg-box acc"/><text x="201" y="56" class="tg-t">POOL</text><text x="201" y="76" class="tg-s">waits for you</text>
    <rect x="298" y="30" width="90" height="62" rx="8" class="tg-box"/><text x="343" y="56" class="tg-t">WALLET</text><text x="343" y="76" class="tg-s">spend it</text>
    <path d="M106 61H152M248 61H294" class="tg-arrow"/>
    <circle r="5" class="tg-coin"><animateMotion dur="1.6s" repeatCount="indefinite" path="M106 61H152"/></circle>
    <circle r="5" class="tg-coin"><animateMotion dur="1.6s" begin="0.8s" repeatCount="indefinite" path="M106 61H152"/></circle>
    <text x="271" y="52" class="tg-s acc">Collect</text>
    <text x="14" y="122" class="tg-s l">Rigs mine for ${E.WATCH[0]} h after each Collect</text>
    <rect x="14" y="130" width="374" height="8" rx="4" class="tg-track"/>
    <rect x="14" y="130" width="374" height="8" rx="4" fill="url(#tgBar)"><animate attributeName="width" values="374;12;374" keyTimes="0;0.92;1" dur="6s" repeatCount="indefinite"/></rect>
  </svg>`;
}

// A market row with callouts for each number.
function cardAnatomy() {
  const c = E.card(1);
  return `<div class="tg-anat">
    <div class="tg-anat-row"><b>${c.name}</b><span class="tg-anat-price">${c.price} BLK</span></div>
    <div class="tg-anat-stats"><span data-k="1">${c.mh} MH/s</span> · <span data-k="2">${c.w} W</span> · <span data-k="3">${(c.mh / c.w).toFixed(2)} MH/W</span> · <span data-k="4">pays back in …</span></div>
    <ol class="tg-anat-keys"><li><b>MH/s</b> how fast it mines</li><li><b>W</b> the power it burns, paid in BLK</li><li><b>MH/W</b> efficiency: higher stays profitable longer</li><li><b>pays back</b> hours until it has earned its price</li></ol>
  </div>`;
}

// Electricity price by room and efficiency by card series (Max models).
function powerSVG() {
  const rooms = E.ROOMS;
  const maxE = Math.max(...rooms.map((r) => r.elec));
  const series = E.SERIES.map((s, g) => {
    const c = E.card(g * 4 + 4);
    return { name: s.name, eff: c.mh / c.w, color: `#${s.color.toString(16).padStart(6, '0')}` };
  });
  const maxF = Math.max(...series.map((s) => s.eff));
  const bw = 150;
  let s = `<svg class="tg-svg" viewBox="0 0 400 ${24 + rooms.length * 22}" role="img" aria-label="Power price by room and card efficiency by series">`;
  s += `<text x="0" y="12" class="tg-s l b">Power price (BLK/kWh)</text><text x="214" y="12" class="tg-s l b">Efficiency (MH/W, Max cards)</text>`;
  rooms.forEach((r, i) => {
    const y = 24 + i * 22;
    s += `<text x="0" y="${y + 11}" class="tg-s l">${r.name.replace(' Farm', '').replace(' Center', ' Ctr')}</text>`;
    s += `<rect x="72" y="${y + 2}" width="${Math.max(4, ((bw - 30) * r.elec) / maxE)}" height="12" rx="3" class="tg-bar warm"/><text x="${76 + ((bw - 30) * r.elec) / maxE}" y="${y + 12}" class="tg-s l">${r.elec}</text>`;
  });
  series.forEach((x, i) => {
    const y = 24 + i * 22;
    s += `<text x="214" y="${y + 11}" class="tg-s l">${x.name}</text>`;
    s += `<rect x="264" y="${y + 2}" width="${(100 * x.eff) / maxF}" height="12" rx="3" fill="${x.color}"/><text x="${268 + (100 * x.eff) / maxF}" y="${y + 12}" class="tg-s l">${x.eff.toFixed(2)}</text>`;
  });
  return s + '</svg>';
}

// Overclock levels: each one adds hashrate and more power.
function ocSVG() {
  let s = '<svg class="tg-svg" viewBox="0 0 400 96" role="img" aria-label="Overclock levels">';
  for (let k = 0; k <= E.OC.max; k++) {
    const x = 8 + k * 98;
    const mh = Math.round(k * E.OC.mh * 100);
    const w = Math.round(k * E.OC.w * 100);
    s += `<rect x="${x}" y="8" width="88" height="80" rx="8" class="tg-box${k === E.OC.max ? ' acc' : ''}"/>`;
    s += `<text x="${x + 44}" y="30" class="tg-t">${k ? `OC ${k}` : 'Stock'}</text>`;
    s += `<text x="${x + 44}" y="52" class="tg-s">+${mh}% MH/s</text><text x="${x + 44}" y="70" class="tg-s warm">+${w}% power</text>`;
    s += `<rect x="${x + 12}" y="78" width="${64 * (1 + k * E.OC.mh) / (1 + E.OC.max * E.OC.mh)}" height="4" rx="2" class="tg-bar"/>`;
  }
  return s + '</svg>';
}

// The season in one chart: what a MH/s mines per day (falls at each halving as the network grows),
// what one BLK is worth (×1.8 at each halving) and when each card series launches.
function seasonSVG() {
  const days = E.NET.seasonDays;
  const W = 400, H = 196, x0 = 8, x1 = W - 8, y0 = 18, y1 = H - 60;
  const per = [], val = [];
  for (let d = 0; d < days; d += 0.25) {
    per.push([d, safe(() => (60 * E.reward(d)) / E.netHash(d, 1), 0)]);
    val.push([d, safe(() => E.valueIndex(d), 1)]);
  }
  const pMax = Math.max(...per.map((p) => p[1]));
  const vMax = Math.max(...val.map((p) => p[1]));
  const X = (d) => x0 + ((x1 - x0) * d) / days;
  const Y = (v, m) => y1 - ((y1 - y0) * v) / m;
  const path = (pts, m) => pts.map(([d, v], i) => `${i ? 'L' : 'M'}${X(d).toFixed(1)} ${Y(v, m).toFixed(1)}`).join('');
  let s = `<svg class="tg-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Season chart: mining per MH falls at each halving, BLK value rises">`;
  s += `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" class="tg-plot"/>`;
  for (let k = 1; k * DAY < days; k++) s += `<path d="M${X(k * DAY)} ${y0}V${y1}" class="tg-grid"/><text x="${X(k * DAY)}" y="${y0 - 5}" class="tg-s">halving</text>`;
  E.SERIES.forEach((x, g) => {
    const d = g * DAY;
    s += `<circle cx="${X(d) + (g ? 0 : 4)}" cy="${y1}" r="4" fill="#${x.color.toString(16).padStart(6, '0')}"/><text x="${X(d) + (g ? 0 : 4)}" y="${y1 + 16}" class="tg-s${g ? '' : ' l'}">${x.name}</text>`;
  });
  s += `<path d="${path(per, pMax)}" class="tg-line a"/><path d="${path(val, vMax)}" class="tg-line b"/>`;
  s += `<text x="${x0}" y="${y1 + 30}" class="tg-s l">day 1</text><text x="${x1}" y="${y1 + 30}" class="tg-s r">day ${days}</text>`;
  s += `<g class="tg-legend"><rect x="${x0}" y="${H - 12}" width="14" height="3" class="tg-key a"/><text x="${x0 + 19}" y="${H - 7}" class="tg-s l">BLK mined per MH/s</text>
    <rect x="${x0 + 190}" y="${H - 12}" width="14" height="3" class="tg-key b"/><text x="${x0 + 209}" y="${H - 7}" class="tg-s l">value of 1 BLK (your score)</text></g>`;
  return s + '</svg>';
}

function badgeGrid() {
  const items = E.BADGES.map((b) => {
    const icon = safe(() => B.badgeSVG({ tier: b.name, variant: 'icon' }), '');
    return `<div class="tg-badge">${icon ? `<span class="tg-badge-ic">${icon}</span>` : ''}<b>${b.name}</b><span>${fmt(b.min)}</span></div>`;
  }).join('');
  return `<div class="tg-badges">${items}</div>`;
}

function chainSVG() {
  const box = (x, t, s1, s2, acc) => `<rect x="${x}" y="22" width="88" height="78" rx="8" class="tg-box${acc ? ' acc' : ''}"/><text x="${x + 44}" y="46" class="tg-t">${t}</text><text x="${x + 44}" y="66" class="tg-s">${s1}</text><text x="${x + 44}" y="82" class="tg-s">${s2}</text>`;
  return `<svg class="tg-svg" viewBox="0 0 400 112" role="img" aria-label="Moves in the browser, Collect on chain, the realm checks them">
    ${box(4, 'PLAY', 'every move is', 'free, logged', false)}${box(106, 'COLLECT', 'one transaction', 'in Adena', true)}${box(208, 'REALM', 'replays and', 'checks it all', false)}${box(310, 'RESULT', 'score, badge,', 'leaderboard', false)}
    <path d="M94 61H104M196 61H206M298 61H308" class="tg-arrow"/></svg>`;
}

function controlsHTML() {
  const g = [
    ['⟲', 'Drag', 'orbit the room'],
    ['✥', 'Right-drag / two fingers', 'pan'],
    ['±', 'Scroll / pinch', 'zoom'],
    ['◎', 'Double-click a rig', 'focus it'],
  ];
  return `<div class="tg-ctrls">${g.map(([i, a, b]) => `<div><span class="tg-ctrl-ic">${i}</span><b>${a}</b><span>${b}</span></div>`).join('')}</div>`;
}

// ---------- steps ----------
// target: the element to light up (null: none). before: what to open or where to move the camera.
// try: an optional "do it now" goal; check() turns true once the player did it.
function steps(ctx) {
  const tab = (k) => document.querySelector(`.tabs button[data-tab="${k}"]`)?.click();
  const q = (s) => document.querySelector(s);
  return [
    { title: 'Welcome to Coblyn', target: null, before: () => ctx.scene.resetView?.(),
      visual: () => roomStrip(5),
      text: `<p>Run a GPU mining farm with a gnome crew. Grow from a <b>bedroom</b> to an <b>Arctic hall</b> in a ${E.NET.seasonDays}-day season; what you mine is your score, and your score earns a badge.</p><p class="tg-hint">Tap the rooms above to look around.</p>` },
    { title: 'Your rig', target: () => ctx.scene.canvas, before: () => ctx.scene.focusRig?.(0),
      visual: () => `<figure class="tg-hero"><img src="${IMG('rig')}" alt="A full rig"><figcaption>Later: a rig full of cards</figcaption></figure>`,
      text: `<p>Each rig holds cards; every card mines <b>BLK</b> around the clock. You start with one <b>${E.card(1).name}</b> and ${E.START_WALLET} BLK.</p>` },
    { title: 'Collect', target: () => q('.claim'), before: () => ctx.scene.resetView?.(),
      visual: collectSVG,
      text: `<p>BLK piles up in the <b>pool</b>. <b>Collect</b> moves it to your wallet and restarts the ${E.WATCH[0]}-hour monitoring window: come back before the bar runs out, or the rigs stop.</p>`,
      try: { label: 'Press Collect', check: () => ctx.collects() > ctx.collectsAtStart } },
    { title: 'Buy cards', target: () => q('#tab-market [data-buy]:not([disabled])')?.closest('.item') || q('#tab-market .item:not(.market-strip)'), before: () => tab('market'),
      visual: cardAnatomy,
      text: `<p>The <b>Market</b> lists every card you can buy. <b>Daily offers</b> are discounted; <b>early access</b> sells a locked model before it unlocks. A gnome carries the box in and installs it.</p>`,
      try: { label: 'Buy a card', check: () => ctx.cards() > ctx.cardsAtStart } },
    { title: 'Power is a cost', target: () => q('.market-strip') || q('#tab-market'), before: () => tab('market'),
      visual: powerSVG,
      text: `<p>Every card burns electricity, paid in BLK. When a card earns less than its power costs, it stops. Bigger rooms have cheaper power; newer series are far more efficient.</p>` },
    { title: 'Your cards', target: () => q('#tab-cards'), before: () => tab('cards'),
      visual: ocSVG,
      text: `<p><b>Overclock</b> a card for more hashrate (and more power). Sell old cards for ${Math.round(E.SELL_BACK * 100)}% back, or swap a whole rig to a new model in one go.</p>` },
    { title: 'Halvings and new cards', target: () => q('#seasonClock'), before: () => {},
      visual: seasonSVG,
      text: `<p>Every <b>${DAY} days</b> a halving cuts the reward and a new, more efficient card series launches. BLK is worth more after each halving, so later BLK counts more. Right after a halving some miners leave for a few days: a good window.</p>` },
    { title: 'Rigs and rooms', target: () => [...document.querySelectorAll('#tab-farm .item')].find((x) => /Move to|Rigs:/.test(x.textContent)), before: () => tab('farm'),
      visual: roomTable,
      text: `<p>Buy rigs in <b>Facility</b> until the room is full, then move to a bigger one. Moving keeps your cards.</p>` },
    { title: 'Season and badges', target: () => [...document.querySelectorAll('#tab-farm .section-title')].find((x) => /season/i.test(x.textContent))?.nextElementSibling, before: () => tab('farm'),
      visual: badgeGrid,
      text: `<p>A badge is a fixed score. Reach it and it is yours, however many players reach it too. Late joiners get a newcomer boost for ${E.BOOST.days} days. At the season end cards and rooms reset; badges stay.</p>` },
    { title: 'Play on Gno.land', target: () => q('#walletPill'), before: () => {},
      visual: chainSVG,
      text: `<p>As a guest your farm lives in this browser. Link <b>Adena</b> to play on chain: moves stay free, and each <b>Collect</b> sends them to the realm, which checks every one with the same rules. Collect before the season ends.</p>` },
    { title: 'Look around', target: () => q('.view-btns'), before: () => ctx.scene.resetView?.(),
      visual: controlsHTML,
      text: `<p>The <b>Next goal</b> card (bottom left) always shows what to do now; <b>Today</b> on it holds three daily tasks. Finish them every day to grow your 🔥 streak and earn trophies for the shelf in your room. <b>Facility</b> also has achievements, the leaderboard and <b>Share my farm</b>. Good luck, miner!</p>` },
  ];
}

// ---------- tour ----------
let open = null;

export function startGuide(ctx) {
  if (open) open.close();
  const S = steps(ctx);
  const root = document.createElement('div');
  root.className = 'tour';
  root.innerHTML = `<div class="tour-dim"></div><div class="tour-hole" hidden></div>
    <section class="tour-card" role="dialog" aria-modal="false" aria-labelledby="tourTitle">
      <button class="tour-x" type="button" aria-label="Close the guide">×</button>
      <p class="tour-step" id="tourStep"></p><h2 id="tourTitle"></h2>
      <div class="tour-visual" id="tourVisual"></div><div class="tour-text" id="tourText"></div>
      <div class="tour-try" id="tourTry" hidden></div>
      <div class="tour-dots" id="tourDots" aria-hidden="true"></div>
      <div class="tour-nav"><button class="ghost small" id="tourBack" type="button">← Back</button><button class="primary small" id="tourNext" type="button">Next →</button></div>
    </section>`;
  document.body.appendChild(root);
  document.body.classList.add('touring');
  const $ = (id) => root.querySelector('#' + id);
  const card = root.querySelector('.tour-card');
  const hole = root.querySelector('.tour-hole');
  const dim = root.querySelector('.tour-dim');
  let k = 0;
  let target = null;
  let tryTimer = 0;

  function place() {
    const el = target?.();
    let r = el && el.getBoundingClientRect();
    // inside a scrolling panel only the visible part counts
    const box = el?.closest?.('.tab-body');
    if (r && box) {
      const b = box.getBoundingClientRect();
      const top = Math.max(r.top, b.top), bottom = Math.min(r.bottom, b.bottom);
      r = { left: r.left, width: r.width, top, height: Math.max(0, bottom - top) };
    }
    const vw = innerWidth, vh = innerHeight;
    const narrow = vw <= 760;
    if (r && r.width > 0 && r.height > 0) {
      const pad = 6;
      const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad);
      const w = Math.min(vw - 8 - x, r.width + 2 * pad), h = Math.min(vh - 8 - y, r.height + 2 * pad);
      Object.assign(hole.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
      hole.hidden = false;
      dim.hidden = true;
      // the card goes where the target is not
      const cw = card.offsetWidth, ch = card.offsetHeight;
      let left, top;
      if (narrow) {
        left = (vw - cw) / 2;
        top = r.top + r.height / 2 > vh / 2 ? 8 : vh - ch - 8;
      } else {
        const room = { left: x - 16, right: vw - (x + w) - 16 };
        if (room.right >= cw) left = x + w + 16;
        else if (room.left >= cw) left = x - 16 - cw;
        else left = r.left + r.width / 2 > vw / 2 ? 16 : vw - cw - 16;
        top = Math.min(Math.max(8, y + h / 2 - ch / 2), vh - ch - 8);
        // still covering the target (both sides too small): move above or below it
        if (left < x + w && left + cw > x && top < y + h && top + ch > y) top = y > vh / 2 ? Math.max(8, y - ch - 12) : Math.min(vh - ch - 8, y + h + 12);
      }
      Object.assign(card.style, { left: `${Math.round(Math.max(8, left))}px`, top: `${Math.round(Math.max(8, top))}px`, transform: 'none' });
    } else {
      hole.hidden = true;
      dim.hidden = false;
      Object.assign(card.style, { left: '50%', top: '50%', transform: 'translate(-50%, -50%)' });
    }
  }

  function show(i) {
    k = Math.max(0, Math.min(S.length - 1, i));
    const s = S[k];
    try { s.before?.(); } catch { /* a step never breaks the game */ }
    target = s.target;
    $('tourStep').textContent = `Step ${k + 1} of ${S.length}`;
    $('tourTitle').textContent = s.title;
    $('tourVisual').innerHTML = s.visual();
    $('tourText').innerHTML = s.text;
    $('tourDots').innerHTML = S.map((_, j) => `<button type="button" data-step="${j}" class="${j === k ? 'on' : ''}" aria-label="Step ${j + 1}"></button>`).join('');
    $('tourBack').disabled = k === 0;
    $('tourNext').textContent = k === S.length - 1 ? 'Start playing' : 'Next →';
    clearInterval(tryTimer);
    const t = $('tourTry');
    if (s.try) {
      t.hidden = false;
      t.className = 'tour-try';
      t.innerHTML = `<span class="tour-try-dot"></span>Try it: <b>${s.try.label}</b>`;
      tryTimer = setInterval(() => {
        if (safe(() => (s.try.check() ? 1 : 0), 0)) {
          t.className = 'tour-try done';
          t.innerHTML = '✓ Nice! Press Next when you are ready.';
          clearInterval(tryTimer);
        }
      }, 300);
    } else t.hidden = true;
    // pictures change the card height: place again once they load
    for (const img of root.querySelectorAll('.tour-visual img')) if (!img.complete) img.addEventListener('load', place, { once: true });
    requestAnimationFrame(place);
    // a target in the side panel may be scrolled out of sight: bring it in first
    setTimeout(() => {
      const el = target?.();
      const box = el?.closest?.('.tab-body');
      if (box) {
        const er = el.getBoundingClientRect();
        const br = box.getBoundingClientRect();
        if (er.top < br.top || er.bottom > br.bottom) box.scrollTop += er.top - br.top - 8;
      }
      place();
    }, 120);
    setTimeout(place, 450); // tabs and the camera settle
  }

  root.addEventListener('click', (e) => {
    const room = e.target.closest('[data-room]');
    if (room) {
      const i = Number(room.dataset.room);
      const hero = root.querySelector('#tgHero');
      if (hero) {
        hero.src = IMG(`room-${i}`);
        root.querySelector('#tgHeroCap').textContent = E.ROOMS[i].name;
        for (const b of root.querySelectorAll('.tg-thumb')) b.classList.toggle('on', b === room);
      } else {
        // the room list: open that picture large over the list
        $('tourVisual').insertAdjacentHTML('afterbegin', `<figure class="tg-hero tg-pop"><img src="${IMG(`room-${i}`)}" alt="${E.ROOMS[i].name}"><figcaption>${E.ROOMS[i].name} · tap to close</figcaption></figure>`);
      }
      return;
    }
    if (e.target.closest('.tg-pop')) { e.target.closest('.tg-pop').remove(); return; }
    const dot = e.target.closest('[data-step]');
    if (dot) show(Number(dot.dataset.step));
  });
  $('tourBack').addEventListener('click', () => show(k - 1));
  $('tourNext').addEventListener('click', () => (k === S.length - 1 ? close() : show(k + 1)));
  root.querySelector('.tour-x').addEventListener('click', () => close());
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') show(k + 1);
    else if (e.key === 'ArrowLeft') show(k - 1);
  };
  addEventListener('keydown', onKey);
  const onResize = () => place();
  addEventListener('resize', onResize);
  const follow = setInterval(place, 600); // targets move when panels re-render

  function close() {
    clearInterval(tryTimer);
    clearInterval(follow);
    removeEventListener('keydown', onKey);
    removeEventListener('resize', onResize);
    root.remove();
    document.body.classList.remove('touring');
    open = null;
    try { ctx.scene.resetView?.(); } catch { /* ignore */ }
    ctx.onClose?.();
  }
  open = { close };
  show(0);
  return open;
}
