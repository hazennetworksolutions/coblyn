// Coblyn (the miner game): UI, save and clock. Economy lives in economy.js, the 3D scene in scene.js.
// All player-facing text and code comments are English.
import './storage.js?v=4'; // first: moves saves from the old key prefix before anything reads storage
import * as E from './economy.js?v=4';
import { Scene } from './scene.js?v=20';
import { sound } from './sound.js?v=5';

import * as C from './chain.js?v=8';
import * as A from './achievements.js?v=4';
import * as S from './social.js?v=4';
import * as G from './goals.js?v=3';
// On Onyx, season 1 is the Alpha Season (display only: on chain and in saves it is season 1). Mainnet
// seasons are numbered from Season 1.
const alphaSeason = (n) => Number(n) === 1 && !C.MAINNET;
const seasonName = (n) => (alphaSeason(n) ? 'Alpha Season' : `Season ${n}`);

// a local rehearsal keeps its own save (the guest farm of the public game is never touched)
const SAVE = C.LOCAL ? `coblyn:miner:v1:dev:${C.CHAIN.pkg}` : 'coblyn:miner:v1';
const BACKUP = SAVE === 'coblyn:miner:v1' ? 'coblyn:miner:guest-backup' : `${SAVE}:guest-backup`; // guest farm kept when a wallet links
const collectGas = () => C.estimateGas(chain.log, E.installed(st).length); // gas the next Collect asks for
const HOUR = 3600000;
const DAY = 24 * HOUR;
const $ = (id) => document.getElementById(id);
const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const fmt = (x) => {
  const a = Math.abs(x);
  if (a >= 1e9) return `${nf2.format(x / 1e9)}B`;
  if (a >= 1e6) return `${nf2.format(x / 1e6)}M`;
  return a < 10 ? nf1.format(x) : nf0.format(x);
};
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
const dur = (h) => (h >= 24 ? `${Math.floor(h / 24)}d ${Math.floor(h % 24)}h` : h >= 1 ? `${Math.floor(h)}h ${Math.floor((h % 1) * 60)}m` : `${Math.max(1, Math.floor(h * 60))}m`);

// ---------- save and clock ----------
function load() {
  try {
    return JSON.parse(localStorage.getItem(SAVE));
  } catch {
    return null;
  }
}
function save() {
  if (DEMO) return;
  try {
    localStorage.setItem(SAVE, JSON.stringify({ st, real: Date.now(), chain }));
  } catch { /* ignore */ }
}
// Development only (localhost, or #debug): test settings (time speed) and #demo=N, which shows
// room N filled with rigs for screenshots and never saves. The public site hides both.
const DEV = ['localhost', '127.0.0.1'].includes(location.hostname) || /debug/.test(location.hash);
if (DEV) document.getElementById('debug').hidden = false;
// Jury demo (?demo, or ?demo=N for room N; any host, the public site too): a full farm, time jumps
// to the next halving and the season end, and a DEMO mark. Like #demo it never saves, the wallet stays
// off and nothing is read from or sent to the realm.
const QS = new URLSearchParams(location.search);
const JURY = QS.has('demo');
const juryRoom = /^[0-5]$/.test(QS.get('demo') || '') ? QS.get('demo') : '5';
const DEMO = JURY ? [null, juryRoom] : DEV && /#demo=(\d)/.exec(location.hash);
function demoState(room) {
  const s = E.newState(Date.now());
  const days = (JURY ? [0.5, 5, 7.5, 13, 18, 19.5] : [0.5, 5, 7.5, 15, 22, 25])[room]; // the jury demo leaves a halving ahead
  s.seasonStart -= days * DAY;
  s.born = s.seasonStart;
  s.last = s.lastClaim = Date.now();
  s.room = room;
  s.wallet = [5000, 50000, 150000, 500000, 5e6, 8e6][room];
  s.value = [500, 40000, 150000, 600000, 4000000, 5500000][room];
  const models = [[1, 2], [3, 4, 6], [4, 6, 7, 8], [7, 8, 10, 11], [12, 15, 16], [15, 16, 16, 12]][room];
  const R = E.ROOMS[room];
  s.rigs = [];
  s.cards = {};
  let id = 1;
  for (let r = 0; r < R.rigs; r++) {
    const rig = new Array(R.slots).fill(null);
    const fill = r === R.rigs - 1 ? R.slots - 2 : R.slots;
    for (let k = 0; k < fill; k++) {
      const t = models[(r + k) % models.length];
      s.cards[id] = { t, oc: (r + k) % 4 === 0 ? 1 : 0, ...(E.rgbOk(t) && (r + k) % 2 === 0 ? { rgb: true } : {}) };
      rig[k] = id++;
    }
    s.rigs.push(rig);
  }
  s.nextId = id;
  return s;
}
const saved = DEMO ? null : load();
let st = DEMO ? demoState(Number(DEMO[1])) : E.migrate(saved?.st) || E.newState(Date.now());
// Gno.land link: addr = connected wallet (null = guest), log = actions since the last on-chain Collect.
let chain = DEMO ? { addr: null, log: [] } : { addr: saved?.chain?.addr ?? null, log: saved?.chain?.log ?? [] };
if (!saved && !DEMO) st.tip = 1; // a brand-new player gets the first-minute tips
let speed = 1;
let clock = { real: saved?.real ?? Date.now(), game: st.last };
const now = () => clock.game + (Date.now() - clock.real) * speed;
const rebase = () => { clock = { real: Date.now(), game: now() }; };
const day = () => E.dayOf(st, now());

// ---------- scene ----------
const ui = { selected: null, tab: 'market' };
const scene = new Scene($('scene'), (p) => {
  ui.selected = p ? p.id : null;
  if (p) sound.play('click');
  renderScene();
  renderCardPanel();
});
scene.sfx = (name) => sound.play(name);
$('viewReset').addEventListener('click', () => scene.resetView());
// the room's light switch: off leaves only what glows (rigs, screens, string lights); remembered in this browser
function renderLightBtn() {
  const b = $('lightBtn');
  b.textContent = scene.lightsOn ? '💡' : '🌙';
  b.setAttribute('aria-pressed', String(scene.lightsOn));
  b.title = scene.lightsOn ? 'Turn the room lights off: only the rigs, screens and string lights glow' : 'Turn the room lights on';
}
$('lightBtn').addEventListener('click', () => {
  scene.setLights(!scene.lightsOn);
  sound.play('click');
  renderLightBtn();
});
renderLightBtn();
scene.onScreen = () => openChainSection(); // a click on the monitor once the camera is on it
// audio starts on the first gesture (browser rule); the toggles live under the side panel
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => sound.unlock(), { passive: true });
function renderAudio() {
  const on = !sound.muted;
  const mOn = sound.music; // music has its own switch: it plays with Sound off too
  $('sndBtn').textContent = on ? '🔊' : '🔇';
  $('sndBtn').title = on ? 'Sound on: click to turn effects and fan hum off (music stays)' : 'Sound off: click to turn it on';
  $('musBtn').title = sound.music ? 'Music on: click to turn it off' : 'Music off: click to turn it on';
  $('sndBtn').setAttribute('aria-pressed', String(on));
  $('musBtn').setAttribute('aria-pressed', String(sound.music));
  const sv = Math.round(sound.volume * 100);
  const mv = Math.round(sound.musicVolume * 100);
  $('sndVol').value = sv;
  $('musVol').value = mv;
  $('sndVal').textContent = on ? `${sv}%` : 'Off';
  $('musVal').textContent = mOn ? `${mv}%` : 'Off';
  $('sndVol').classList.toggle('off', !on);
  $('musVol').classList.toggle('off', !mOn);
}
let lastOn = '';

function sceneData() {
  const r = E.rates(st, day());
  return {
    room: st.room,
    selected: ui.selected,
    rigs: st.rigs.map((rig) => rig.map((id) => (id ? { id, ...st.cards[id], on: r.on.has(id) } : null))),
  };
}
function renderScene() {
  scene.update(sceneData());
}

// Which rig holds a card (for the gnome to walk to).
const rigOf = (id) => Math.max(0, st.rigs.findIndex((rig) => rig.includes(id)));

// Seasonal theme: a season that starts in December is the Winter season (limited badge).
// #winter forces it for testing.
const isWinter = () => /winter/.test(location.hash) || new Date(st.seasonStart).getMonth() === 11;
const seasonEvent = () => (isWinter() ? `Winter ${new Date(st.seasonStart).getFullYear()}` : null);
// Gnome hat: the best badge ever earned (history or current season), or the Santa hat in winter.
function applyTheme() {
  const names = E.BADGES.map((b) => b.name);
  let best = -1;
  for (const h of st.history || []) best = Math.max(best, names.indexOf(h.badge));
  const cur = E.badgeOf(st.value || 0);
  if (cur) best = Math.max(best, names.indexOf(cur.name));
  scene.setTheme({ hat: best >= 0 ? names[best] : 'classic', winter: isWinter() });
}

// ---------- notices ----------
let toastTimer;
function toast(msg, ms = 1800) {
  $('toast').textContent = msg;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, ms);
}
// The OK button's action for the open dialog (null = just close). It belongs to that dialog only: a new
// dialog or closing this one clears it, so an action never fires from a later dialog's OK.
let okAction = null;
let okMust = false; // true: Escape cannot close the dialog (the season end needs its button)
function dialog(title, html) {
  if (okMust) ui.seasonShown = false; // another dialog replaced the season end: show it again later
  okAction = null;
  okMust = false;
  $('dlgOk').textContent = 'OK';
  $('dlgAlt').hidden = true;
  $('dlgTitle').textContent = title;
  $('dlgBody').innerHTML = html;
  $('dlg').showModal();
  if (typeof renderCoach === 'function') renderCoach();
}
$('dlg').addEventListener('close', () => {
  okAction = null;
  okMust = false;
  $('dlgOk').textContent = 'OK';
  $('dlgAlt').hidden = true;
  renderCoach();
});
$('dlg').addEventListener('cancel', (e) => { if (okMust) e.preventDefault(); });
$('dlgOk').addEventListener('click', () => {
  const f = okAction;
  okAction = null;
  if (f) f();
});

// ---------- how to play ----------
// An interactive tour (guide.js, loaded on the first click): it lights up the real controls, opens
// the right tab, moves the camera and shows pictures and live charts.
$('seasonClock').addEventListener('click', (e) => {
  if (!e.target.closest('.clock-more')) return;
  ui.clockOpen = !ui.clockOpen;
  renderClock();
});
$('howTo').addEventListener('click', async () => {
  if ($('dlg').open) $('dlg').close();
  try {
    const G = await import('./guide.js?v=8');
    const cards = () => Object.keys(st.cards || {}).length;
    G.startGuide({
      scene,
      collects: () => st.lastClaim, collectsAtStart: st.lastClaim,
      cards, cardsAtStart: cards(),
      onClose: () => renderCoach(),
    });
  } catch {
    toast('Could not open the guide');
  }
});

// ---------- next goal, daily tasks, trophies ----------
// All three live only in this browser (own keys, never in the save or on chain) and give no BLK.
const DAILY_KEY = `${SAVE}:daily`;
const TROPHY_KEY = `${SAVE}:trophies`;
const daily = DEMO ? {} : G.loadDaily(DAILY_KEY);
const trophies = DEMO ? {} : G.loadDaily(TROPHY_KEY);
const ui2 = { goalKey: '', tasksOpen: false };
function dailyNow() { return G.today(daily, st, now()); }
function dailyTick() {
  if (DEMO) return;
  dailyNow();
  if (G.settleDay(daily, st)) {
    toast(`🔥 Daily tasks done · ${daily.streak}-day streak`, 3500);
    sound.play('badge');
  }
  G.storeDaily(DAILY_KEY, daily);
  checkTrophies();
}
function countAction(op) {
  if (DEMO) return;
  dailyNow();
  G.count(daily, op);
  dailyTick();
  renderGoal(true);
}
function checkTrophies() {
  if (DEMO) return;
  const got = G.trophiesEarned({ best: daily.best || 0, daysDone: daily.daysDone || 0, ach: Object.keys(ach).length, achAll: A.ACHIEVEMENTS.length });
  const fresh = got.filter((id) => !trophies[id]);
  if (fresh.length) {
    for (const id of fresh) trophies[id] = Date.now();
    G.storeDaily(TROPHY_KEY, trophies);
    const t = G.TROPHIES.find((x) => x.id === fresh[0]);
    toast(`🏆 Trophy: ${t.name} · it is on the shelf in your room`, 4000);
    sound.play('badge');
  }
  scene.setTrophies(G.TROPHIES.filter((t) => trophies[t.id]));
}
function renderGoal(force = false) {
  const el = $('goal');
  if (!el) return;
  const g = G.nextGoal(st, now());
  const d = DEMO ? null : dailyNow();
  const list = d ? G.taskList(d, st) : [];
  const done = list.filter((t) => t.done).length;
  const key = JSON.stringify([g.title, g.detail, Math.round(g.progress * 100), list.map((t) => [t.have >= t.need, Math.floor(t.have)]), d?.streak, ui2.tasksOpen]);
  if (!force && key === ui2.goalKey) return;
  ui2.goalKey = key;
  el.hidden = false;
  el.className = `goal-card${g.urgent ? ' urgent' : ''}`;
  el.innerHTML = `<div class="goal-head"><span class="goal-k">Next goal</span>${d ? `<button class="goal-daily${d.complete ? ' done' : ''}" id="goalDaily" type="button" aria-expanded="${ui2.tasksOpen}">Today ${done}/${list.length}${d.streak ? ` · 🔥 ${d.streak}` : ''} ${ui2.tasksOpen ? '▴' : '▾'}</button>` : ''}</div>
    <button class="goal-main" id="goalGo" type="button" data-go="${g.go}"><b>${g.title}</b><span>${g.detail}</span><span class="goal-bar"><span style="width:${Math.round(g.progress * 100)}%"></span></span></button>
    ${d && ui2.tasksOpen ? `<div class="goal-tasks">${list.map((t) => `<div class="goal-task${t.done ? ' done' : ''}"><span class="goal-tick">${t.done ? '✓' : ''}</span><span>${t.text}</span><span class="goal-n">${t.need > 1 || t.id === 'earn' ? `${fmt(Math.min(t.have, t.need))}/${fmt(t.need)}` : ''}</span></div>`).join('')}
      <p class="goal-foot">${d.complete ? 'All done for today. New tasks tomorrow.' : 'Finish all three to grow your streak.'}${d.best ? ` Best streak: ${d.best}.` : ''}</p></div>` : ''}`;
}
// Shows the control a goal points at: opens its tab, scrolls to it and makes it pulse.
function goTo(kind) {
  const tab = { market: 'market', rig: 'farm', move: 'farm', watch: 'farm', badge: 'farm', cards: 'cards' }[kind];
  if (tab) document.querySelector(`.tabs button[data-tab="${tab}"]`)?.click();
  const pick = {
    collect: () => $('claim'),
    market: () => document.querySelector('#tab-market [data-buy]:not([disabled])')?.closest('.item') || document.querySelector('#tab-market .item:not(.market-strip)'),
    rig: () => $('buyRig')?.closest('.item'),
    move: () => $('moveRoom')?.closest('.item') || [...document.querySelectorAll('#tab-farm .item')].find((x) => /Move to/.test(x.textContent)),
    watch: () => $('watchUp')?.closest('.item'),
    cards: () => document.querySelector('#tab-cards .item') || $('tab-cards'),
    badge: () => [...document.querySelectorAll('#tab-farm .section-title')].find((x) => /season/i.test(x.textContent))?.nextElementSibling,
  }[kind];
  setTimeout(() => {
    const el = pick?.();
    if (!el) return;
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 2400);
  }, 60);
}
$('goal').addEventListener('click', (e) => {
  if (e.target.closest('#goalDaily')) {
    ui2.tasksOpen = !ui2.tasksOpen;
    renderGoal(true);
    return;
  }
  const b = e.target.closest('#goalGo');
  if (b) goTo(b.dataset.go);
});
function dailySection() {
  if (DEMO) return '';
  const d = dailyNow();
  const list = G.taskList(d, st);
  let html = `<p class="section-title">Today · ${list.filter((t) => t.done).length} / ${list.length}${d.streak ? ` · 🔥 ${d.streak}-day streak` : ''}</p><div class="item"><span class="meta">`;
  html += list.map((t) => `${t.done ? '✓' : '○'} ${t.text}${t.need > 1 || t.id === 'earn' ? ` (${fmt(Math.min(t.have, t.need))}/${fmt(t.need)})` : ''}`).join('<br>');
  return html + `<br>Finish all three each day to grow your streak and earn trophies.</span></div>`;
}
function trophySection() {
  if (DEMO) return '';
  const n = G.TROPHIES.filter((t) => trophies[t.id]).length;
  let html = `<p class="section-title">Trophy shelf · ${n} / ${G.TROPHIES.length}</p><div class="ach-grid">`;
  for (const t of G.TROPHIES) {
    const at = trophies[t.id];
    html += `<div class="ach${at ? ' got' : ''}" title="${t.name}: ${t.desc}"><span class="ach-ic">🏆</span><span class="ach-txt"><b>${t.name}</b><span>${t.desc}</span></span></div>`;
  }
  return html + '</div>';
}

// ---------- achievements ----------
// Goals that live only in this browser (their own key, never in the save or on chain); they give no BLK.
const ACH_KEY = `${SAVE}:ach`;
const ach = DEMO ? {} : A.load(ACH_KEY);
const ACH_BY_ID = new Map(A.ACHIEVEMENTS.map((a) => [a.id, a]));
let achFresh = 0; // unlocks since the Facility tab was last drawn (for the "new" mark)
function unlock(ids) {
  if (DEMO) return;
  const got = [].concat(ids).filter((id) => ACH_BY_ID.has(id) && !ach[id]);
  if (!got.length) return;
  for (const id of got) ach[id] = Date.now();
  A.store(ACH_KEY, ach);
  achFresh += got.length;
  setTimeout(checkTrophies, 0);
  const first = ACH_BY_ID.get(got[0]);
  toast(got.length === 1 ? `🏆 Achievement: ${first.name} · ${first.desc}` : `🏆 ${got.length} achievements unlocked`, 3500);
  sound.play('badge');
  if (ui.tab === 'farm') renderSide();
}
let achAt = 0;
function checkAchievements(force = false) {
  const t = performance.now();
  if (!force && t - achAt < 2000) return;
  achAt = t;
  unlock(A.check({ st, day: day(), flags: { linked: !!chain.addr } }));
}

// Wraps an economy action so that, when the farm is linked to Gno.land, the action is logged with the
// exact timestamp it used; the realm replays the log on the next Collect.
function L(op, args, fn) {
  return () => {
    // While a Collect is being signed the farm is about to be replaced by the chain result, so an
    // action now would be lost; refuse it instead.
    if (ui.collecting) throw new Error('Wait a moment: your Collect is being recorded on chain');
    if (chain.addr && Date.now() >= seasonEndAt()) throw new Error(`${seasonName(st.season || 1)} is over: Collect to start the next season`);
    // Integer ms: the realm replays at exactly this time. When linked, every line must be after the
    // last Collect and in order, or the realm skips it.
    let t = Math.round(now());
    if (chain.addr) t = Math.max(t, Math.floor(st.lastClaim ?? 0) + 1, chain.log.length ? chain.log[chain.log.length - 1].ts : 0);
    const out = fn(t);
    countAction(op);
    if (chain.addr) {
      chain.log.push({ ts: t, op, args: String(args ?? '') });
      if (collectGas() > C.GAS_SOON || C.logIds(chain.log) > C.MAX_LOG_IDS * 0.75) toast('Collect soon: many actions are waiting to be recorded on chain', 3000);
    }
    return out;
  };
}
function act(fn, okMsg) {
  try {
    const out = fn();
    save();
    renderAll();
    checkAchievements(true);
    if (okMsg) toast(typeof okMsg === 'function' ? okMsg(out) : okMsg);
    return out;
  } catch (err) {
    toast(err.message || String(err));
    sound.play('error');
    return null;
  }
}

// ---------- first-minute tips (new players) ----------
// st.tip: current step (1..n), 0/undefined = done or skipped. Each step points at one control and
// moves on when the player does that thing.
const TIPS = [
  { target: () => $('claim'), text: 'Your card mines BLK into the <b>pool</b>. Tap <b>Collect</b> to move it to your wallet.', done: 'claim' },
  { target: () => document.querySelector('#tab-market [data-buy]:not([disabled])') || document.querySelector('#tab-market .item:not(.market-strip)'), tab: 'market',
    text: 'Buy a card in the <b>Market</b> when your wallet allows. A gnome brings the box and installs it.', done: 'buy' },
  { target: () => document.querySelector('.tabs button[data-tab="cards"]'), text: 'Open <b>Cards</b>: see what each card earns, overclock it, or swap a whole rig at once.', done: 'tab:cards' },
  { target: () => document.querySelector('.tabs button[data-tab="farm"]'), text: 'The <b>Facility</b>: buy rigs, move to bigger rooms with cheaper power, and follow your season badge.', done: 'tab:farm' },
  { target: () => $('watchFill')?.parentElement, text: 'Rigs mine for 12 hours after your last Collect, so come back daily. Every week a halving cuts the reward and a new card generation launches. Good luck, miner!', done: 'ok', ok: 'Got it' },
];
const coach = document.createElement('div');
coach.className = 'coach';
coach.hidden = true;
document.body.appendChild(coach);
let coachTarget = null;
function tip(event) {
  if (!st.tip || TIPS[st.tip - 1]?.done !== event) return;
  st.tip = st.tip >= TIPS.length ? 0 : st.tip + 1;
  save();
  renderCoach();
}
function renderCoach() {
  const step = st.tip ? TIPS[st.tip - 1] : null;
  const target = step?.target();
  if (coachTarget && coachTarget !== target) coachTarget.classList.remove('coach-target');
  if (!step || !target || document.querySelector('dialog[open]')) {
    coach.hidden = true;
    return;
  }
  coachTarget = target;
  target.classList.add('coach-target');
  if (coach.dataset.step !== String(st.tip)) {
    coach.dataset.step = String(st.tip);
    coach.innerHTML = `<p>${step.text}</p><div class="coach-foot"><span>${st.tip}/${TIPS.length}</span>
      ${step.ok ? `<button class="primary small" data-coach-ok>${step.ok}</button>` : ''}<button class="ghost small" data-coach-skip>Skip tips</button></div>`;
  }
  coach.hidden = false;
  const r = target.getBoundingClientRect();
  const w = coach.offsetWidth;
  const h = coach.offsetHeight;
  const below = r.bottom + 10 + h < innerHeight;
  coach.style.top = `${below ? r.bottom + 10 : Math.max(8, r.top - h - 10)}px`;
  coach.style.left = `${Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2))}px`;
}
coach.addEventListener('click', (e) => {
  if (e.target.closest('[data-coach-skip]')) st.tip = 0;
  else if (e.target.closest('[data-coach-ok]')) return tip('ok');
  else return;
  save();
  renderCoach();
});
addEventListener('resize', renderCoach);

// ---------- HUD ----------
let lastHalvings = Math.floor(Math.max(0, day()) / E.NET.halvingDays);
// Daily events: today's event and tomorrow's forecast (same calendar for every player in a season).
const EVENT_ICON = { energy: '⚡', heat: '☀', rush: '▲', sale: '%', exodus: '▼', wind: '≋' };
let lastEventDay = Math.floor(day());
function renderEvent(d) {
  const season = st.season || 1;
  const ev = E.eventOf(d, season);
  const next = E.eventOf(d + 1, season);
  const bar = $('eventBar');
  if (!ev && !next) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  bar.className = `event-bar ${ev ? (ev.good ? 'good' : 'bad') : 'calm'}`;
  bar.innerHTML = (ev ? `<span class="ev-icon">${EVENT_ICON[ev.key]}</span><span><b>Today: ${ev.name}</b><br>${ev.desc}</span>` : '<span class="ev-icon">·</span><span><b>Today: a calm day</b></span>') +
    (next ? `<span class="ev-next">Tomorrow: ${EVENT_ICON[next.key]} ${next.name}</span>` : '');
}
// ---------- season countdown ----------
// The season ends to the second; results are final at that moment (on chain: no grace, nothing to press).
// Linked farms count down in real time to the realm's season end; guest farms to their own season end.
function seasonEndAt() {
  const live = ui.chainLive;
  if (chain.addr && live && live.season === (st.season || 1) && live.seasonEnd) return live.seasonEnd;
  return E.seasonEnd(st);
}
const clockNow = () => (chain.addr ? Date.now() : now());
const pad2 = (x) => String(Math.floor(x)).padStart(2, '0');
function countdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s >= 86400) return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h`;
  if (s >= 3600) return `${Math.floor(s / 3600)}:${pad2((s % 3600) / 60)}:${pad2(s % 60)}`;
  return `${pad2(s / 60)}:${pad2(s % 60)}`;
}
const CLOCK_MARKS = [[3 * 86400e3, '3 days'], [86400e3, '1 day'], [3600e3, '1 hour'], [600e3, '10 minutes']];
// Before the first shared season opens, the clock counts down to it; a small button unfolds the note
// (it used to sit in the Facility tab).
const START_NOTE = (when) => `The game's realm is live on ${C.CHAIN.chainId}. Linking your wallet opens when the first shared season starts (${when}); until then you play as a guest in this browser.`;
function renderClock() {
  const live = ui.chainLive;
  if (live && live.halted) {
    const el = $('seasonClock');
    el.className = 'season-clock';
    el.innerHTML = `<span>${seasonName(live.season || 1)}</span><b>Closed</b>`;
    return;
  }
  if (live && !live.halted && !(live.season > 0) && live.start > Date.now()) {
    const el = $('seasonClock');
    const d = new Date(live.start);
    const when = `${d.getUTCDate()} ${d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
    el.className = `season-clock upcoming${ui.clockOpen ? ' open' : ''}`;
    el.innerHTML = `<span>${seasonName(1)} starts in</span><b>${countdown(live.start - Date.now())}</b>` +
      `<span class="sub">${when}<button class="clock-more" type="button" aria-expanded="${!!ui.clockOpen}" aria-label="${ui.clockOpen ? 'Hide' : 'Show'} details">${ui.clockOpen ? '▴' : '▾'}</button></span>` +
      (ui.clockOpen ? `<p class="clock-note">${START_NOTE(when)}</p>` : '');
    return;
  }
  const left = seasonEndAt() - clockNow();
  const el = $('seasonClock');
  const n = st.season || 1;
  if (left <= 0) {
    el.className = 'season-clock';
    el.innerHTML = `<span>${seasonName(n)}</span><b>Over</b>`;
    return;
  }
  const cls = left < 3600e3 ? 'last' : left < 3 * 86400e3 ? 'soon' : '';
  el.className = `season-clock ${cls}`;
  const me = chain.addr && ui.chainMe && ui.chainMe.season === n ? ui.chainMe : null;
  el.innerHTML = `<span>${seasonName(n)} ends in</span><b>${countdown(left)}</b>` +
    (cls === 'last' && chain.addr ? '<span class="sub">Collect before the end: later transactions do not count</span>'
      : `<span class="sub">${ui.seasonDay ? `${ui.seasonDay} · ` : ''}halving in ${ui.halvingIn ?? '…'}</span>` +
        (me && me.players ? `<span class="sub">Your place${placeText(me).replace(/<\/?b>/g, '').replace(' · ', ' ')}</span>` : ''));
  // one notice at each mark (3 days, 1 day, 1 hour, 10 minutes), once per season
  for (const [ms, label] of CLOCK_MARKS) {
    const key = `${n}:${ms}`;
    if (left <= ms && left > ms - 60000 && ui.clockMark !== key) {
      ui.clockMark = key;
      toast(`${seasonName(n)} ends in ${label}${chain.addr ? ': Collect before the end so your last actions count' : ''}`, 5000);
      break;
    }
  }
}
// When the realm is halted (the Onyx Alpha Season closed), the realm's own reason is shown on the stage, so a
// visitor sees at once that on-chain play moved on; coblyn.xyz in the text becomes the link.
// Before the first shared season opens, a big countdown on the stage to the realm's start time (Season().start).
// At zero it asks the realm again, so the live season takes over without a reload.
let openKey = '';
let openAsked = 0;
function renderOpening() {
  const live = ui.chainLive;
  const el = $('openBanner');
  const pending = live && !live.halted && !(live.season > 0) && live.start > 0;
  if (!pending) {
    if (!el.hidden) { el.hidden = true; el.innerHTML = ''; openKey = ''; }
    return;
  }
  const left = live.start - Date.now();
  if (left <= 0) {
    el.hidden = true;
    if (Date.now() - openAsked > 15000) { openAsked = Date.now(); refreshSeason(); }
    return;
  }
  const s = Math.floor(left / 1000);
  const hms = `${pad2(Math.floor((s % 86400) / 3600))}:${pad2((s % 3600) / 60)}:${pad2(s % 60)}`;
  const time = s >= 86400 ? `${Math.floor(s / 86400)}d ${hms}` : hms;
  if (!openKey) {
    const d = new Date(live.start);
    const utc = `${d.toLocaleString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}, ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())} UTC`;
    const local = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    el.innerHTML = `<span class="ob-kicker">${C.MAINNET ? 'Gno.land mainnet' : C.CHAIN.chainId}</span><span class="ob-title">${seasonName(1)} opens in</span>` +
      `<b class="ob-time" id="openTime">${time}</b><span class="ob-when">${utc} · ${local} your time</span>` +
      '<span class="ob-sub">Your farm is ready: play as a guest now, link your wallet when the season opens.</span>';
    openKey = 'on';
    el.hidden = false;
  } else {
    $('openTime').textContent = time;
  }
}
// The Alpha Pioneer NFT (Sinopia collection 2 on gnoland-1, minted 15 Dec 2026), sent to every wallet that
// played the Alpha Season.
const PIONEER_NOTE = 'Every Alpha Season player received the <b>Alpha Pioneer NFT</b> on Gno.land mainnet: one card, the same for all. ' +
  '<a href="https://gno.land/r/nym-sinopia000/sinopia/gallery:c/2" target="_blank" rel="noopener">See the collection</a>';
// Until 15 Dec 2026 coblyn.xyz answered with a permanent redirect to the testnet, and browsers keep such a
// redirect for a long time. A URL they never saw (with a query) always reaches the mainnet site.
const MAINNET_URL = 'https://coblyn.xyz/?s=1';
let haltKey = '';
function renderHalt() {
  const live = ui.chainLive;
  const reason = live && live.halted ? String(live.haltReason || '') : '';
  const key = ui.haltHidden ? 'hidden' : reason;
  if (key === haltKey) return;
  haltKey = key;
  const el = $('haltBanner');
  if (!reason || ui.haltHidden) { el.hidden = true; el.innerHTML = ''; return; }
  const esc = (x) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const text = esc(reason).replace(/\bcoblyn\.xyz\b/, `<a href="${MAINNET_URL}">coblyn.xyz</a>`);
  el.innerHTML = `<button class="hb-x" type="button" aria-label="Hide this notice">×</button><span class="hb-title">${esc(seasonName(live.season || 1))} closed</span><span class="hb-text">${text}</span>` +
    (C.MAINNET ? '' : `<img class="hb-card" src="assets/alpha-pioneer.svg?v=1" width="1200" height="630" alt="The Alpha Pioneer NFT card: a gold medallion with the winter gnome and the gold alpha, titled Alpha Pioneer, Alpha Season, Winter 2026"><span class="hb-text">${PIONEER_NOTE}</span><a class="hb-go" href="${MAINNET_URL}">Play Season 1 on mainnet</a>`) +
    '<span class="hb-sub">Your guest farm keeps working here. Results recorded on chain stay as they are.</span>';
  el.hidden = false;
  el.querySelector('.hb-x').onclick = () => { ui.haltHidden = true; renderHalt(); };
}
// Wallet status in the top bar, so a player sees at once whether the farm is on chain.
let pillKey = '';
function renderWallet() {
  const live = ui.chainLive && !ui.chainLive.halted && ui.chainLive.season > 0; // season 0: not started yet
  const mode = chain.addr ? 'on' : live && C.hasAdena() ? 'connect' : live ? 'get' : 'guest';
  const key = mode + (chain.addr || '');
  if (key === pillKey) return;
  pillKey = key;
  const b = $('walletPill');
  b.className = `wallet-pill ${mode}`;
  b.dataset.mode = mode;
  const caret = '<span class="caret" aria-hidden="true">▾</span>';
  if (mode === 'on') {
    b.innerHTML = `<span class="dot"></span><span class="pill-txt">${tiny(chain.addr)}</span>${caret}`;
    b.title = `Your profile · linked to ${C.CHAIN.chainId}`;
  } else {
    b.innerHTML = `<span class="dot"></span><span class="pill-txt">Guest</span>${caret}`;
    b.title = mode === 'guest' ? 'Your profile · playing as a guest in this browser' : 'Your profile · link a wallet to play on chain';
  }
}
function openChainSection() {
  document.querySelector('.tabs button[data-tab="farm"]')?.click();
  requestAnimationFrame(() => $('chainSec')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
}

// The whiteboard's log: one line per season day (rigs, cards, hashrate as last seen that day), kept in this
// browser for the current season (the jury demo writes nothing). Returns the lines, oldest first.
const DAYLOG_KEY = 'coblyn:daylog';
let daylog = null;
try { daylog = JSON.parse(localStorage.getItem(DAYLOG_KEY) || localStorage.getItem('coblyn.daylog') || 'null'); } catch { /* storage unavailable */ }
function boardLog(day, rec) {
  const season = st.season || 1;
  if (!daylog || daylog.season !== season || daylog.start !== st.seasonStart) daylog = { season, start: st.seasonStart, days: {} };
  const before = JSON.stringify(daylog.days[day] ?? null);
  daylog.days[day] = rec;
  const days = Object.keys(daylog.days).map(Number).sort((a, b) => a - b);
  while (days.length > 8) delete daylog.days[days.shift()];
  if (!DEMO && JSON.stringify(rec) !== before) {
    try { localStorage.setItem(DAYLOG_KEY, JSON.stringify(daylog)); } catch { /* storage unavailable */ }
  }
  return days.map((k) => ({ day: k, ...daylog.days[k], hashText: fmt(daylog.days[k].hash), today: k === day }));
}

function hud() {
  renderCoach();
  renderClock();
  renderHalt();
  renderOpening();
  renderWallet();
  const t = now();
  E.settle(st, t);
  const d = day();
  const r = E.rates(st, d);
  sound.ambience({ cards: r.on.size, room: E.ROOMS[st.room].key });
  $('wallet').textContent = fmt(st.wallet);
  $('net').textContent = fmt(r.net);
  $('hash').textContent = fmt(r.hash);
  const left = (E.nextHalving(d) - d) * 24;
  // network line: under the Market strip; the halving countdown also under the season clock
  ui.halvingIn = dur(left);
  ui.seasonDay = `day ${Math.min(E.NET.seasonDays, Math.floor(d) + 1)}/${E.NET.seasonDays}`;
  // the live farm monitor in the scene (screen.js): the same numbers as the HUD
  const dayNum = Math.min(E.NET.seasonDays, Math.floor(d) + 1);
  const cardsIn = st.rigs.reduce((n, rig) => n + rig.filter(Boolean).length, 0);
  const nb = E.BADGES.find((b) => b.min > (st.value || 0));
  const short = (x) => (x >= 1e6 ? `${nf1.format(x / 1e6)}M` : x >= 1e3 ? `${Math.round(x / 1e3)}k` : String(Math.round(x)));
  scene.setScreen({
    // the garage whiteboard: the season days written down, the next badge, what the farm needs now
    log: boardLog(dayNum, { rigs: st.rigs.length, cards: cardsIn, hash: Math.round(r.hash) }),
    next: nb ? [`Next: ${nb.name}`, `at ${short(nb.min)}`, `${short(nb.min - (st.value || 0))} to go`] : ['Diamond!', 'the top badge'],
    note: E.stopped(st, t) ? ['Rigs stopped: Collect to restart them', 'red'] : left < 24 ? [`Halving in ${dur(left)}: plan the upgrades`, 'blue'] : ['Keep the door vent open', 'green'],
    room: E.ROOMS[st.room].name,
    season: seasonName(st.season || 1),
    hash: r.hash,
    hashText: fmt(r.hash),
    net: r.net,
    netText: fmt(Math.abs(r.net)),
    walletText: fmt(st.wallet),
    poolText: fmt(st.pool),
    halvingText: dur(left),
    dayText: `Day ${Math.min(E.NET.seasonDays, Math.floor(d) + 1)}/${E.NET.seasonDays}`,
    cards: st.rigs.reduce((n, rig) => n + rig.filter(Boolean).length, 0),
    cardsOn: r.on.size,
    rigs: st.rigs.map((rig) => {
      let filled = 0;
      let on = 0;
      let mh = 0;
      for (const id of rig) {
        if (!id) continue;
        filled++;
        if (r.on.has(id)) { on++; mh += E.cardStats(st.cards[id]).mh; }
      }
      return { slots: rig.length, filled, on, mhText: fmt(mh) };
    }),
    network: [
      ['Block reward', `${fmt(r.R * E.DISPLAY_SCALE)} BLK`],
      ['Network', `${nf1.format((r.N * E.DISPLAY_SCALE) / 1e3)} GH/s`],
      ['BLK value', `×${nf1.format(E.valueIndex(d))}`],
    ],
    idle: E.stopped(st, t),
    linked: !!chain.addr,
    waiting: chain.addr ? chain.log.length : 0,
  });
  ui.netLine = `Block reward <b>${fmt(r.R * E.DISPLAY_SCALE)} BLK</b> · halving in <b>${dur(left)}</b> · network <b>${nf1.format((r.N * E.DISPLAY_SCALE) / 1e3)} GH/s</b> · BLK value <b>×${nf1.format(E.valueIndex(d))}</b>` +
    (r.boost > 1.001 ? ` · <span class="warn">newcomer boost ×${nf1.format(r.boost)}</span>` : '');
  if ($('netLine')) $('netLine').innerHTML = ui.netLine;
  $('hudNet').innerHTML = `Block reward <b>${fmt(r.R * E.DISPLAY_SCALE)} BLK</b> · halving in <b>${dur(left)}</b><br>Network <b>${nf1.format((r.N * E.DISPLAY_SCALE) / 1e3)} GH/s</b> · BLK value <b>×${nf1.format(E.valueIndex(d))}</b>`;
  // daily event: banner, and a notice when a new day brings one
  renderEvent(d);
  const today = Math.floor(d);
  if (today !== lastEventDay) {
    lastEventDay = today;
    const ev = E.eventOf(d, st.season || 1);
    if (ev && !E.seasonOver(st, t)) {
      toast(`${EVENT_ICON[ev.key]} ${ev.name}: ${ev.desc}`, 4000);
      sound.play(ev.good ? 'event-good' : 'event-bad');
      scene.gnomeEvent(ev.good ? 'oc' : 'hot', 0);
    }
    renderSide();
  }
  // monitoring window
  const watchMs = E.watchHours(st) * HOUR;
  const leftMs = st.lastClaim + watchMs - t;
  const pct = Math.max(0, Math.min(100, (leftMs / watchMs) * 100));
  $('watchFill').style.width = `${pct}%`;
  $('watchFill').classList.toggle('low', pct < 25 && pct > 0);
  $('watchFill').classList.toggle('out', pct <= 0);
  $('watchText').textContent = leftMs > 0 ? `Rigs keep mining for ${dur(leftMs / HOUR)}` : 'Rigs stopped: collect';
  // reminders run in real time: game time may be sped up in the test settings
  S.planNotifications(Date.now() + leftMs / (chain.addr ? 1 : speed), remindOn() && !DEMO);
  checkAchievements();
  $('poolText').textContent = `${fmt(st.pool)} BLK`;
  $('claim').disabled = st.pool < 0.01 && leftMs > watchMs * 0.98;
  // season end
  if (E.seasonOver(st, t) && !ui.seasonShown) {
    ui.seasonShown = true;
    const b = E.badgeOf(st.value || 0);
    const next = E.BADGES[E.BADGES.indexOf(b) + 1];
    const start = (b?.start ?? [1]).map((x) => E.card(x).name).join(' + ');
    sound.play(b ? 'badge' : 'event-bad');
    const edition = [alphaSeason(st.season || 1) ? 'Alpha' : '', seasonEvent()].filter(Boolean).join(' · '); // the Alpha Season badge carries the alpha seal
    dialog(`${seasonName(st.season || 1)} is over`, `<p>Total value mined: <b>${fmt(st.value || 0)}</b> (${fmt(st.mined)} BLK). Facility: <b>${E.ROOMS[st.room].name}</b>.</p>
      <p>Badge: <b>${b ? b.name : 'none'}</b>${b && edition ? ` <span class="warn">· ${edition} edition, never minted again</span>` : ''}${next ? ` · next: ${next.name} at ${fmt(next.min)} (${fmt(next.min - (st.value || 0))} more)` : ''}.</p>
      <p>The next season starts with <b>${start}</b>. Cards and facility reset; your badge stays in your history.</p>`);
    $('dlgOk').textContent = 'Start next season';
    okMust = true;
    okAction = () => {
      if (chain.addr) {
        ui.seasonShown = false;
        return collectOnChain(); // the realm closes the season, records the badge and starts the next one
      }
      st = E.newSeason(st, now(), seasonEvent());
      clock = { real: Date.now(), game: st.last };
      lastHalvings = 0;
      ui.seasonShown = false;
      ui.selected = null;
      save();
      renderAll();
    };
  }
  // halving event
  const hv = Math.floor(Math.max(0, d) / E.NET.halvingDays);
  if (hv > lastHalvings && !E.seasonOver(st, t)) {
    lastHalvings = hv;
    const gen = E.SERIES[E.currentGen(d)];
    sound.play('halving');
    dialog('Halving', `<p>The block reward dropped to <b>${fmt(E.reward(d) * E.DISPLAY_SCALE)} BLK</b>. BLK got scarcer and its value is now <b>×${nf1.format(E.valueIndex(d))}</b>, so card, rig and power prices fell in BLK terms.</p>
      <p>Inefficient miners are leaving the network: difficulty dips for ~${E.NET.capDays} days. A good window to expand.</p>
      <p>New generation: <b>${gen.name}</b> cards are out, about 60% more efficient. Launch prices carry a premium for the first days.</p>`);
    renderAll();
  }
  // profitability changed → refresh scene
  const on = [...r.on].sort().join(',');
  if (on !== lastOn) {
    if (lastOn && on.split(',').length < lastOn.split(',').length) {
      toast('A card became unprofitable and switched off');
      const gone = lastOn.split(',').map(Number).find((x) => !r.on.has(x) && st.cards[x]);
      if (gone) scene.gnomeEvent('hot', rigOf(gone));
    }
    lastOn = on;
    renderScene();
    renderSide();
  }
}

// ---------- market ----------
function trendTag(t) {
  const tr = E.priceTrend(st, t, now());
  if (Math.abs(tr) < 0.005) return '';
  return tr > 0 ? ` <span class="trend up">▲${Math.round(tr * 100)}%</span>` : ` <span class="trend down">▼${Math.round(-tr * 100)}%</span>`;
}

function cardRow(c, { price, note = '', offer = null } = {}) {
  const d = day();
  const eco = E.cardEconomics(st, { t: c.t, oc: 0 }, d);
  const locked = !E.unlocked(st, c.t) && !offer;
  const slot = !!E.freeSlot(st);
  const can = !locked && slot && st.wallet >= price;
  const why = locked ? 'Locked' : !slot ? 'No slot' : st.wallet < price ? 'Need BLK' : '';
  const netTxt = eco.profitable ? `<span class="good">+${fmt(eco.net)}/h</span>` : '<span class="bad">unprofitable now</span>';
  const pay = eco.net > 0 ? `pays back in ${dur(price / eco.net)}` : '';
  const age = Math.floor(d) - c.release;
  const launch = age >= 0 && age < E.MARKET.launchDays && c.gen > 0 ? ' <span class="tag">launch price</span>' : '';
  const unlockBar = locked
    ? `<div class="progress"><div style="width:${Math.min(100, ((st.value || 0) / c.unlock) * 100)}%"></div></div><span class="meta">Unlock: mine ${fmt(c.unlock)} value (now ${fmt(st.value || 0)})</span>`
    : '';
  const listPrice = E.editionPrice(st, c.t, now(), !!offer?.rgb);
  const priceHtml = offer && price !== listPrice ? `<s>${fmt(listPrice)}</s>${fmt(price)}` : fmt(price);
  // RGB edition (Pro and Max): same speed, a bit pricier, keeps more value when sold
  let rgbRow = '';
  if (!offer && E.rgbOk(c.t) && !locked) {
    const rp = E.editionPrice(st, c.t, now(), true);
    const canR = slot && st.wallet >= rp;
    rgbRow = `<div class="rgb-row"><span class="meta" title="Same speed and power. Sells back for ${Math.round(E.RGB.sellBack * 100)}% instead of ${Math.round(E.SELL_BACK * 100)}%."><span class="tag rgb">RGB</span> resale ${Math.round(E.RGB.sellBack * 100)}%</span>
      <span class="buy-inline"><span class="price">${fmt(rp)}</span><button class="ghost small" data-buy="${c.t}" data-rgb="1" ${canR ? '' : 'disabled'}>${canR ? 'Buy RGB' : !slot ? 'No slot' : 'Need BLK'}</button></span></div>`;
  }
  const rgbTag = offer?.rgb ? ' <span class="tag rgb">RGB</span>' : '';
  return `<div class="item ${offer ? 'offer' : ''} ${locked ? 'locked' : ''}">
    <span class="name"><span class="swatch" style="background:${hex(c.color)}"></span>${c.name}${rgbTag}${note}${launch}</span>
    <span class="meta">${nf0.format(c.mh)} MH/s · ${nf0.format(c.w)} W · ${nf2.format(c.mh / c.w)} MH/W<br>${netTxt}${pay ? ' · ' + pay : ''}</span>
    <span class="buy"><span class="price">${priceHtml}${offer ? '' : trendTag(c.t)}</span><button class="ghost small" data-buy="${offer ? 'o' + offer.k : c.t}" ${can ? '' : 'disabled'}>${why || 'Buy'}</button></span>
    ${rgbRow}${unlockBar}
  </div>`;
}

function renderMarket() {
  const t = now();
  const d = day();
  const ph = (Math.max(0, d) % E.NET.halvingDays) / E.NET.halvingDays;
  const mood = ph > 0.6 ? 'rally before the halving: prices climbing' : ph < 0.25 && d > 1 ? 'post-halving dip: prices low' : 'steady';
  const ev = E.eventOf(d, st.season || 1);
  const sale = ev?.key === 'sale' ? ' · <span class="good">flash sale: every card −25% today</span>' : '';
  let html = `<div class="item market-strip"><span class="meta">Market: <b>${mood}</b> · demand ×${nf2.format(E.demand(d))} · prices update daily${sale}</span><span class="meta net-line" id="netLine">${ui.netLine ?? ''}</span></div>`;
  html += `<p class="section-title">Daily offers · refresh tomorrow</p>`;
  for (const o of E.offers(st, t)) {
    if (st.offersBought.includes(`${o.day}:${o.k}`)) {
      html += `<div class="item offer"><span class="name">${E.card(o.t).name} <span class="tag">taken</span></span><span class="meta">New offers tomorrow</span></div>`;
      continue;
    }
    const note = o.early ? ' <span class="tag">early access</span>' : ` <span class="tag">−${Math.round(o.off * 100)}%</span>`;
    html += cardRow(E.card(o.t), { price: o.price, note, offer: o });
  }
  for (const [g, s] of E.SERIES.entries()) {
    const rel = g * E.NET.halvingDays;
    if (d < rel) {
      html += `<p class="section-title">${s.name} series · launches in ${dur((rel - d) * 24)}</p><div class="item locked"><span class="meta">Next generation: ~60% more efficient than the previous one. Lite, Core, Pro and Max models.</span></div>`;
      break;
    }
    const behind = E.currentGen(d) - g;
    html += `<p class="section-title">${s.name} series${behind > 0 ? ` · ${behind} gen${behind > 1 ? 's' : ''} old, discounted` : ' · newest'}</p>`;
    for (const c of E.CARDS.filter((x) => x.gen === g)) html += cardRow(c, { price: E.cardPrice(st, c.t, t) });
  }
  $('tab-market').innerHTML = html;
}

function renderFarm() {
  const t = now();
  const d = day();
  const room = E.ROOMS[st.room];
  const next = E.ROOMS[st.room + 1];
  const rp = E.rigPrice(st, t);
  const mp = E.roomPrice(st, t);
  const wp = E.watchPrice(st, t);
  const used = E.installed(st).length;
  const cap = st.rigs.length * room.slots;
  let html = `<p class="section-title">${room.name}</p>
  <div class="item"><span class="name">Rigs: ${st.rigs.length} / ${room.rigs}</span><span class="meta">${used} / ${cap} slots used · power ${nf2.format(E.elecPrice(st, d))} BLK/kWh</span>
    <span class="buy"><span class="price">${rp === null ? '' : fmt(rp)}</span><button class="ghost small" id="buyRig" ${rp !== null && st.wallet >= rp ? '' : 'disabled'}>${rp === null ? 'Room full' : 'Buy rig'}</button></span></div>`;
  if (next) {
    html += `<div class="item"><span class="name">Move to: ${next.name}</span><span class="meta">${next.rigs} rigs × ${next.slots} slots · power ${nf2.format(next.elec / E.valueIndex(d))} BLK/kWh${st.wallet < mp ? `<br>${fmt(mp - st.wallet)} BLK to go` : ''}</span><div class="progress"><div style="width:${Math.min(100, (st.wallet / mp) * 100)}%"></div></div>
      <span class="buy"><span class="price">${fmt(mp)}</span><button class="ghost small" id="moveRoom" ${st.wallet >= mp ? '' : 'disabled'}>Move</button></span></div>`;
  } else {
    html += `<div class="item"><span class="name">Largest facility</span><span class="meta">You run the ${room.name}: the top of the ladder</span></div>`;
  }
  html += `<div class="item"><span class="name">Monitoring: ${E.watchHours(st)}h</span><span class="meta">How long rigs keep mining after you collect</span>
    <span class="buy"><span class="price">${wp === null ? '' : fmt(wp)}</span><button class="ghost small" id="watchUp" ${wp !== null && st.wallet >= wp ? '' : 'disabled'}>${wp === null ? 'Max' : `Upgrade to ${E.WATCH[st.watch + 1]}h`}</button></span></div>
  <div class="item"><span class="name">Reminder${remindOn() && S.notifyOn() ? ': on' : ''}</span><span class="meta">Get told before your rigs stop: a browser notice while this page is open, or an event in your calendar</span>
    <span class="buy"><button class="ghost small" id="remind">Remind me</button></span></div>`;
  const b = E.badgeOf(st.value || 0);
  const nb = E.BADGES[E.BADGES.indexOf(b) + 1];
  html += `<p class="section-title">${seasonName(st.season || 1)}</p><div class="item"><span class="name">Badge: ${b ? b.name : 'none yet'}</span><span class="meta">Mined: ${fmt(st.mined)} BLK · value ${fmt(st.value || 0)}<br>Spent on power: ${fmt(st.spentElec)} BLK${nb ? `<br>Next: <b>${nb.name}</b> at ${fmt(nb.min)} · ${fmt(Math.max(0, nb.min - (st.value || 0)))} to go` : ''}</span>${nb ? `<div class="progress"><div style="width:${Math.min(100, ((st.value || 0) / nb.min) * 100)}%"></div></div>` : ''}</div>`;
  html += `<div class="item share-row"><button class="primary small" id="shareFarm">Share my farm</button><button class="ghost small" id="leaderboard">Leaderboard</button></div>`;
  html += dailySection();
  html += badgeSection();
  html += trophySection();
  html += achievementSection();
  html += chainSection();
  $('tab-farm').innerHTML = html;
  achFresh = 0;
}

function renderCards() {
  const d = day();
  const r = E.rates(st, d);
  const off = E.installed(st).filter((id) => !r.on.has(id)).length;
  let html = off ? `<div class="item market-strip"><span class="meta"><span class="bad">${off} card${off > 1 ? 's are' : ' is'} unprofitable and switched off.</span> Sell and replace with a newer generation.</span></div>` : '';
  // overclock every card that gains from it, one level, cheapest payback first
  const all = E.ocPlan(st, E.installed(st), now());
  if (all.items.length) {
    const can = st.wallet >= all.items[0].price;
    html += `<div class="item ocall"><span class="name">Overclock all +1</span>
      <span class="meta">${all.items.length} card${all.items.length > 1 ? 's' : ''} gain from it · <span class="bad">−${fmt(all.cost)} BLK</span> · +${fmt(all.gain)}/h · pays back in ${dur(all.cost / all.gain)}${st.wallet < all.cost ? '<br>Not enough for all: the best ones go first' : ''}</span>
      <span class="buy"><button class="ghost small" data-ocall ${can ? '' : 'disabled'}>${can ? 'Overclock' : 'Need BLK'}</button></span></div>`;
  }
  st.rigs.forEach((rig, ri) => {
    const used = rig.filter(Boolean).length;
    const rigNet = rig.reduce((sum, id) => sum + (id && r.on.has(id) ? E.cardEconomics(st, st.cards[id], d).net : 0), 0);
    html += `<p class="section-title">Rig ${ri + 1} · ${used}/${rig.length} cards · +${fmt(rigNet)}/h</p>
      <div class="rig-tools">${ocRigButton(rig, ri)}</div>
      <details class="rigswap" data-rig="${ri}"><summary>Change all cards in this rig</summary><div class="swap-list"></div></details>`;
    rig.forEach((id) => {
      if (!id) {
        html += `<div class="item"><span class="meta">Empty slot</span></div>`;
        return;
      }
      const c = st.cards[id];
      const b = E.card(c.t);
      const s = E.cardStats(c);
      const eco = E.cardEconomics(st, c, d);
      const margin = eco.gross > 0 ? eco.elec / eco.gross : 1;
      const status = r.on.has(id)
        ? `<span class="${margin > 0.6 ? 'warn' : 'good'}">running +${fmt(eco.net)}/h${margin > 0.6 ? ' · power eats ' + Math.round(margin * 100) + '%' : ''}</span>`
        : `<span class="bad">unprofitable, off (${fmt(eco.net)}/h)</span>`;
      html += `<div class="item" data-sel="${id}" style="cursor:pointer"><span class="name"><span class="swatch" style="background:${hex(b.color)}"></span>${b.name}${c.rgb ? ' <span class="tag rgb">RGB</span>' : ''}${c.oc ? ` <span class="tag">OC${c.oc}</span>` : ''}</span>
        <span class="meta">${nf0.format(s.mh)} MH/s · ${nf0.format(s.w)} W<br>${status}</span></div>`;
    });
  });
  $('tab-cards').innerHTML = html;
}

function renderCardPanel() {
  const id = ui.selected;
  if (!id || !st.cards[id]) {
    $('cardPanel').hidden = true;
    return;
  }
  const t = now();
  const c = st.cards[id];
  const b = E.card(c.t);
  const s = E.cardStats(c);
  const eco = E.cardEconomics(st, c, day());
  const on = E.rates(st, day()).on.has(id);
  const op = E.ocPrice(st, c, t);
  const next = c.oc < E.OC.max ? E.cardStats({ ...c, oc: c.oc + 1 }) : null;
  $('cardPanel').innerHTML = `
    <h3><span class="swatch" style="background:${hex(b.color)}"></span>${b.name}${c.rgb ? ' <span class="tag rgb">RGB</span>' : ''}${c.oc ? ` <span class="tag">OC${c.oc}</span>` : ''}</h3>
    <div class="kv">
      <span>Hashrate</span><span>${nf0.format(s.mh)} MH/s</span>
      <span>Power</span><span>${nf0.format(s.w)} W</span>
      <span>Earning</span><span>${fmt(eco.gross)} BLK/h</span>
      <span>Electricity</span><span>−${fmt(eco.elec)} BLK/h</span>
      <span>Status</span><span class="${on ? 'good' : 'bad'}">${on ? 'running' : 'unprofitable, off'}</span>
    </div>
    ${next ? `<span class="meta">Overclock: ${nf0.format(next.mh)} MH/s at ${nf0.format(next.w)} W</span>` : ''}
    <div class="row">
      <button class="ghost small" id="ocBtn" ${op !== null && st.wallet >= op ? '' : 'disabled'}>${op === null ? 'Max OC' : `Overclock · ${fmt(op)}`}</button>
      <button class="ghost small" id="sellBtn">Sell · +${fmt(E.sellValue(st, c, t))}</button>
    </div>`;
  $('cardPanel').hidden = false;
  $('ocBtn').onclick = () => {
    if (act(L('c', id, (at) => E.overclock(st, id, at)), (p) => `Overclocked · −${fmt(p)} BLK`) !== null) {
      sound.play('oc');
      scene.gnomeEvent('oc', rigOf(id));
    }
  };
  $('sellBtn').onclick = () => {
    scene.gnomeEvent('sell', rigOf(id));
    sound.play('sell');
    act(L('s', id, (at) => E.sellCard(st, id, at)), (v) => `Sold · +${fmt(v)} BLK`);
    ui.selected = null;
    renderScene();
    renderCardPanel();
  };
}

function renderSide() {
  if (ui.tab === 'market') renderMarket();
  if (ui.tab === 'farm') renderFarm();
  if (ui.tab === 'cards') renderCards();
}

function renderAll() {
  $('roomName').textContent = `GPU MINING · ${E.ROOMS[st.room].name}${isWinter() ? ' ❄' : ''}`;
  applyTheme();
  renderScene();
  renderSide();
  renderCardPanel();
  hud();
}

// ---------- input ----------
for (const b of document.querySelectorAll('.tabs button')) {
  b.addEventListener('click', () => {
    ui.tab = b.dataset.tab;
    for (const x of document.querySelectorAll('.tabs button')) x.setAttribute('aria-selected', String(x === b));
    for (const k of ['market', 'farm', 'cards']) $('tab-' + k).hidden = k !== ui.tab;
    renderSide();
    sound.play('click');
    tip(`tab:${ui.tab}`);
  });
}
$('tab-market').addEventListener('click', (e) => {
  const b = e.target.closest('[data-buy]');
  if (!b) return;
  const v = b.dataset.buy;
  const rgb = b.dataset.rgb === '1';
  const id = v.startsWith('o')
    ? act(L('o', Number(v.slice(1)), (at) => E.buyOffer(st, Number(v.slice(1)), at)), 'Offer taken and installed')
    : act(L('b', `${Number(v)},${rgb ? 1 : 0}`, (at) => E.buyCard(st, Number(v), at, null, false, rgb)), `${E.card(Number(v)).name}${rgb ? ' RGB' : ''} installed`);
  if (id !== null) {
    sound.play('buy');
    scene.gnomeEvent('install', rigOf(id), id);
    tip('buy');
  }
});
$('tab-farm').addEventListener('click', (e) => {
  if (e.target.id === 'buyRig' && act(L('r', '', (at) => E.buyRig(st, at)), 'New rig installed') !== null) sound.play('rig');
  if (e.target.id === 'moveRoom') {
    const r = act(L('m', '', (at) => E.moveRoom(st, at)));
    if (r !== null) sound.play('move');
    if (r !== null) dialog(E.ROOMS[st.room].name, `<p>You moved to a bigger facility: room for <b>${E.ROOMS[st.room].rigs}</b> rigs, <b>${E.ROOMS[st.room].slots}</b> slots per rig and cheaper power.</p>`);
  }
  if (e.target.id === 'watchUp' && act(L('u', '', (at) => E.upgradeWatch(st, at)), `Monitoring ${E.watchHours(st)}h`) !== null) sound.play('buy');
  if (e.target.id === 'remind') showReminder();
  if (e.target.id === 'shareFarm') shareFarm();
  if (e.target.id === 'leaderboard') showLeaderboard();
});
function ocRigButton(rig, ri) {
  const p = E.ocPlan(st, rig.filter(Boolean), now());
  if (!p.items.length) return '<span class="meta">No card here gains from more overclock</span>';
  const can = st.wallet >= p.items[0].price;
  return `<button class="ghost small" data-ocrig="${ri}" ${can ? '' : 'disabled'}>Overclock rig +1 · −${fmt(p.cost)} · +${fmt(p.gain)}/h</button>`;
}
// Bulk overclock (whole farm or one rig): confirm, apply, send a free gnome to each rig touched.
function ocBulk(ids, label) {
  const p = E.ocPlan(st, ids, now());
  const msg = `${label}: overclock ${p.items.length} card${p.items.length > 1 ? 's' : ''} by one level.\nCost: −${fmt(p.cost)} BLK · earnings +${fmt(p.gain)} BLK/h.\nPower use rises too; only cards that still gain are included.`;
  if (!confirm(msg)) return;
  const out = act(L('C', ids.join(';'), (at) => E.ocMany(st, ids, at)), (o) => `Overclocked ${o.n}${o.n < o.all ? ` of ${o.all}` : ''} · −${fmt(o.cost)} BLK · +${fmt(o.gain)}/h`);
  if (out) {
    sound.play('oc');
    for (const r of new Set(out.ids.map(rigOf))) scene.gnomeEvent('oc', r);
  }
}
// ---------- badges: earned seasons and share cards ----------
// The generator (badges.js, an exact copy of art/badges/badges.mjs) is loaded after the game starts;
// cards are drawn in the browser, never minted. Every badge is a value threshold, on chain too.
let B = null;
import('./badges.js?v=8').then((m) => { m.setAlphaSeason(!C.MAINNET); B = m; if (ui.tab === 'farm') renderSide(); }).catch(() => {});
const iconCache = new Map();
function badgeIcon(tier, winter, size = 44) {
  if (!B || !tier) return '';
  const k = `${tier}|${winter || ''}`;
  if (!iconCache.has(k)) iconCache.set(k, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(B.badgeSVG({ tier, variant: 'icon', winter: winter || false })));
  return `<img class="badge-ico" width="${size}" height="${size}" alt="${tier} badge" src="${iconCache.get(k)}">`;
}
const winterOf = (ev) => (ev && /winter/i.test(ev) ? ev : false);
// The badges to show: every finished season (newest first) and the current one.
function badgeList() {
  const out = [];
  const me = chain.addr && ui.chainMe && ui.chainMe.season === (st.season || 1) ? ui.chainMe : null;
  const cur = me ? me.badge || null : E.badgeOf(st.value || 0)?.name ?? null;
  out.push({ key: 'cur', season: st.season || 1, tier: cur, value: me ? me.projection : st.value || 0, room: st.room, winter: winterOf(seasonEvent()), current: true });
  (st.history || []).forEach((h, i) => out.push({ key: String(i), season: h.season, tier: h.badge, value: h.value, room: h.room, winter: winterOf(h.event) }));
  return [out[0], ...out.slice(1).reverse()];
}
function achievementSection() {
  const n = A.ACHIEVEMENTS.filter((a) => ach[a.id]).length;
  let html = `<p class="section-title">Achievements · ${n} / ${A.ACHIEVEMENTS.length}${achFresh ? ` <span class="tag">+${achFresh} new</span>` : ''}</p><div class="ach-grid">`;
  for (const a of A.ACHIEVEMENTS) {
    const at = ach[a.id];
    html += `<div class="ach${at ? ' got' : ''}" title="${a.name}: ${a.desc}${at ? ` · ${new Date(at).toLocaleDateString()}` : ''}"><span class="ach-ic">${a.icon}</span><span class="ach-txt"><b>${a.name}</b><span>${a.desc}</span></span></div>`;
  }
  return html + '</div>';
}

// ---------- share ----------
// X turns a bare "Gno.land" into a link and may build the post's card from it instead of coblyn.xyz: the
// account handle is no link, so the card stays Coblyn's (16 Dec 2026, a player's post showed the gno.land card).
function shareText() {
  const room = E.ROOMS[st.room].name;
  const cards = E.installed(st).length;
  const me = chain.addr && ui.chainMe && ui.chainMe.season === (st.season || 1) ? ui.chainMe : null;
  const b = me ? me.badge : E.badgeOf(st.value || 0)?.name;
  const place = me && me.players ? ` · #${me.ahead + 1} this season` : ''; // the place only, no player count
  return `My ${room} in Coblyn runs ${cards} GPU${cards === 1 ? '' : 's'} ⛏️ ${seasonName(st.season || 1)} score: ${fmt(me ? me.projection : st.value || 0)}${b ? ` · ${b} badge` : ''}${place}. Can you beat it? Browser mining game on @_gnoland`;
}
async function shareFarm() {
  const r = await S.share(shareText());
  if (r === 'x') toast('Opened a new post on X');
  if (r !== 'cancelled') countAction('S');
}

// ---------- leaderboard ----------
const rankBadge = (v) => E.badgeOf(v)?.name ?? ''; // every badge is a value threshold (realm v2)
async function showLeaderboard() {
  const live = ui.chainLive;
  if (!live || !(live.season > 0)) {
    dialog('Leaderboard', '<p>The leaderboard opens when the shared on-chain season starts. Every player who links Adena and collects appears here, ranked by their season result.</p>');
    return;
  }
  const n = live.season;
  dialog(`${seasonName(n)} leaderboard`, '<p class="meta">Loading from Gno.land…</p>');
  try {
    const rows = await C.leaderboard(n);
    const top = rows.slice(0, 20);
    const names = await Promise.all(top.map((r) => C.userName(r.addr)));
    if (!$('dlg').open) return;
    if (!rows.length) {
      $('dlgBody').innerHTML = '<p>Nobody has collected this season yet. Be the first.</p>';
      return;
    }
    const placeOf = (i) => rows.findIndex((r) => r.projection === rows[i].projection) + 1; // ties share a place
    let html = `<p class="meta">${rows.length} player${rows.length === 1 ? '' : 's'} · results are what each farm reaches by the season end if its player does nothing more.</p><table class="lb"><thead><tr><th>#</th><th>Player</th><th>Result</th><th>Badge</th></tr></thead><tbody>`;
    top.forEach((r, i) => {
      const mine = r.addr === chain.addr;
      html += `<tr${mine ? ' class="me"' : ''}><td>${placeOf(i)}</td><td>${names[i] ? `@${names[i]}` : short(r.addr)}${mine ? ' (you)' : ''}</td><td>${fmt(r.projection)}</td><td>${rankBadge(r.projection)}</td></tr>`;
    });
    const mi = chain.addr ? rows.findIndex((r) => r.addr === chain.addr) : -1;
    if (mi >= 20) html += `<tr class="me"><td>${placeOf(mi)}</td><td>${short(chain.addr)} (you)</td><td>${fmt(rows[mi].projection)}</td><td>${rankBadge(rows[mi].projection)}</td></tr>`;
    html += `</tbody></table><p class="meta"><a href="${C.webUrl()}" target="_blank" rel="noopener">Season page on chain</a></p>`;
    $('dlgBody').innerHTML = html;
  } catch {
    if ($('dlg').open) $('dlgBody').innerHTML = '<p>The leaderboard could not be loaded right now. Try again in a minute.</p>';
  }
}

// ---------- reminders ----------
const REMIND_KEY = 'coblyn:remind';
const remindOn = () => { try { return localStorage.getItem(REMIND_KEY) === '1'; } catch { return false; } };
function watchEndReal() {
  const leftMs = st.lastClaim + E.watchHours(st) * HOUR - now();
  return Date.now() + leftMs / (chain.addr ? 1 : speed);
}
const NOTIFY_BLOCKED = 'Notifications are blocked for this site. To allow them: click the icon left of the address bar → Notifications → Allow, then reload the page.';
function showReminder() {
  const end = watchEndReal();
  const stopped = end <= Date.now();
  const blocked = S.canNotify() && Notification.permission === 'denied';
  const notice = !S.canNotify() ? '<p class="meta">This browser has no notifications; use a calendar reminder.</p>'
    : blocked ? `<p class="meta" id="remindHelp">${NOTIFY_BLOCKED}</p>` : '<p class="meta" id="remindHelp" hidden></p>';
  dialog('Remind me', `<p>${stopped ? 'Your rigs have stopped: collect to start them again.' : `Your rigs stop mining at <b>${new Date(end).toLocaleString()}</b>.`}</p>
    <p><b>Browser notice</b>: 30 minutes before the stop and at the stop, while this page is open (a background tab is fine).</p>
    ${notice}<div class="row"${blocked || !S.canNotify() ? ' hidden' : ''}><button class="ghost small" id="remindNotify">${remindOn() && S.notifyOn() ? 'Turn notices off' : 'Turn notices on'}</button></div>
    <p><b>Calendar</b>: works with the page closed; add it again after each Collect.</p>
    <div class="row"><button class="ghost small" id="remindIcs"${stopped ? ' hidden' : ''}>Add to calendar (.ics)</button></div>`);
}
$('dlgBody').addEventListener('click', async (e) => {
  if (e.target.id === 'remindNotify') {
    if (remindOn() && S.notifyOn()) {
      try { localStorage.removeItem(REMIND_KEY); } catch { /* ignore */ }
      toast('Reminder notices off');
    } else if (await S.askNotify()) {
      try { localStorage.setItem(REMIND_KEY, '1'); } catch { /* ignore */ }
      toast('Reminder notices on');
    } else {
      // no permission: say why inside the dialog instead of closing it (a closed dialog looked like nothing happened)
      const help = $('remindHelp');
      if (help) {
        help.textContent = Notification.permission === 'denied' ? NOTIFY_BLOCKED
          : 'The browser did not allow notifications (the prompt was dismissed or not shown). Try again, or allow them in the site settings: the icon left of the address bar → Notifications → Allow.';
        help.hidden = false;
      }
      if (Notification.permission === 'denied') e.target.closest('.row').hidden = true;
      return;
    }
    $('dlg').close();
    renderSide();
  }
  if (e.target.id === 'remindIcs') saveBlob(S.calendarFile(watchEndReal()), 'coblyn-reminder.ics');
});

function badgeSection() {
  let html = '<p class="section-title">Badges</p>';
  const list = badgeList();
  for (const b of list) {
    const name = b.tier ?? (b.current ? 'No badge yet' : 'No badge');
    html += `<div class="item badge-row">${badgeIcon(b.tier, b.winter)}<span class="badge-txt"><span class="name">${name}${b.winter ? ' <span class="tag">winter</span>' : ''}</span>
      <span class="meta">${seasonName(b.season)}${b.current ? ' · so far' : ''} · score ${fmt(b.value)} · ${E.ROOMS[b.room]?.name ?? ''}</span></span>
      ${b.tier && B ? `<span class="buy"><button class="ghost small" data-card="${b.key}">Card</button></span>` : ''}</div>`;
  }
  if (list.length === 1) html += '<div class="item"><span class="meta">Each finished season leaves its badge here. Share cards are made in your browser.</span></div>';
  return html;
}
function cardSVG(b) {
  return B.shareCardColourSVG({ tier: b.tier, season: b.season, value: Math.round(b.value), holder: chain.addr || undefined, winter: b.winter, facility: E.ROOMS[b.room]?.name }); // no rank line: badges are thresholds (realm v2)
}
function showCard(key) {
  const b = badgeList().find((x) => x.key === key);
  if (!b || !b.tier || !B) return;
  ui.card = b;
  const uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cardSVG(b));
  dialog(`${seasonName(b.season)} · ${b.tier}`, `<img class="share-card" alt="${b.tier} share card, ${seasonName(b.season)}" src="${uri}">
    <p>${b.current ? 'Your season so far: the badge can still change until the season ends.' : 'Your badge for this season.'} Save the card and share it anywhere.</p>
    <div class="card-dl"><button class="ghost small" id="cardPng">Download PNG</button><button class="ghost small" id="cardSvg">Download SVG</button></div>`);
  $('dlg').classList.add('wide');
}
$('dlg').addEventListener('close', () => $('dlg').classList.remove('wide'));
function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
async function downloadCard(kind) {
  const b = ui.card;
  if (!b) return;
  const svg = cardSVG(b);
  const name = `coblyn-season-${b.season}-${b.tier.toLowerCase()}`;
  if (kind === 'svg') return saveBlob(new Blob([svg], { type: 'image/svg+xml' }), `${name}.svg`);
  try {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const cv = document.createElement('canvas');
    cv.width = 1800; // 1.5× the card, sharp on phones and still a small file
    cv.height = 945;
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url);
    const png = await new Promise((res) => cv.toBlob(res, 'image/png'));
    if (!png) throw new Error('no png');
    saveBlob(png, `${name}.png`);
  } catch {
    toast('This browser could not make a PNG; saving the SVG instead', 3000);
    saveBlob(new Blob([svg], { type: 'image/svg+xml' }), `${name}.svg`);
  }
}
$('dlgBody').addEventListener('click', (e) => {
  if (e.target.id === 'cardPng') downloadCard('png');
  if (e.target.id === 'cardSvg') downloadCard('svg');
});

// ---------- Gno.land ----------
// ui.chainLive: null = not checked yet, false = realm not deployed (Onyx package queue), object = Season().
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const tiny = (a) => `${a.slice(0, 4)}…${a.slice(-4)}`;
// The player's place in the shared season (PlayerSeason: ahead, tied). At or above Pearl the realm
// knows the exact place; below it only the badge band, so the place is a range.
function placeText(me) {
  if (!me || !me.players) return '';
  const first = (me.ahead ?? 0) + 1;
  const last = (me.ahead ?? 0) + Math.max(1, me.tied ?? 1);
  return ` · <b>${last > first ? `#${first}–${last}` : `#${first}`}</b> of ${me.players}`;
}
function chainSection() {
  let html = `<p class="section-title" id="chainSec">Gno.land</p>`;
  const live = ui.chainLive;
  if (live && live.halted) {
    // The realm was stopped by its admin (one way); Collect would fail, so say why and where play continues.
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    return html + `<div class="item"><span class="name">On-chain play is stopped</span>
      <span class="meta">${esc(live.haltReason)}${live.successor ? ` · continues at ${esc(live.successor)}` : ''}. Your guest farm keeps working in this browser.</span></div>`;
  }
  if (chain.addr) {
    return html + `<div class="item"><span class="name">Linked: ${short(chain.addr)}</span>
      <span class="meta">Every Collect is a transaction: the realm replays your ${chain.log.length} action${chain.log.length === 1 ? '' : 's'} since the last one with the same rules, so your season value and badge are verified on chain. Actions are free; only Collect is a transaction (next one: about ${+C.gnot(C.expectedFee(chain.log, E.installed(st).length)).toFixed(3)} GNOT network fee).${ui.chainMe ? `<br>On chain, season ${ui.chainMe.season}: <b>${fmt(ui.chainMe.projection)}</b> score${ui.chainMe.badge ? ` · ${ui.chainMe.badge}` : ''}${placeText(ui.chainMe)} ${ui.chainMe.final ? '(final)' : '(if you stop now; rigs keep mining until your monitoring window ends)'}` : ''}</span>
      <span class="buy"><a class="ghost small btn-link" href="${C.webUrl(chain.addr)}" target="_blank" rel="noopener">View on chain</a><button class="ghost small" id="chainOff">Unlink</button></span></div>`;
  }
  if (!ui.chainLive) {
    return html + `<div class="item"><span class="meta">On-chain seasons are coming: the game's realm is waiting in the ${C.MAINNET ? 'Gno.land mainnet' : 'Onyx testnet'} package queue. Until then you play as a guest in this browser.</span></div>`;
  }
  if (!live.season) {
    // Deployed, but the first season has not started: Join would fail ("the first season has not started yet").
    // The countdown and the note live in the season clock (top right); nothing to show here yet.
    return '';
  }
  const btn = C.hasAdena() ? '<button class="primary small" id="chainOn">Connect Adena</button>' : '<a class="ghost small btn-link" href="https://adena.app" target="_blank" rel="noopener">Get Adena</a>';
  const faucet = C.FAUCET ? `<a href="${C.FAUCET}" target="_blank" rel="noopener">${C.FAUCET.replace('https://', '')}</a>` : '';
  const getGnot = faucet ? ` Get free test GNOT at ${faucet}, then connect again.` : ' Add GNOT to this wallet, then connect again.';
  const funds = ui.lowFunds !== null && ui.lowFunds !== undefined
    ? `<br><b>Your wallet has ${+C.gnot(ui.lowFunds).toFixed(3)} GNOT.</b> Joining needs about ${C.gnot(C.JOIN_NEED)} GNOT (a storage deposit, refunded when your farm shrinks, and the network fee).${getGnot}`
    : faucet ? `<br>Joining needs about ${C.gnot(C.JOIN_NEED)} GNOT of test tokens, free at ${faucet}.`
      : `<br>Joining needs about ${C.gnot(C.JOIN_NEED)} GNOT: a storage deposit, refunded when your farm shrinks, and the network fee.`;
  return html + `<div class="item"><span class="name">Play on Gno.land</span>
    <span class="meta">Link your Adena wallet: each Collect is recorded on ${C.CHAIN.chainId}, season ${ui.chainLive.season ?? ''} is shared by every player and your badge is verified on chain. Your guest farm stays in this browser.${funds}</span>
    <span class="buy">${btn}</span></div>`;
}
// Actions made since the last Collect live only in this browser until the next Collect. Unlinking
// keeps them here (with the farm they belong to), so linking the same wallet again brings them back,
// as long as the chain has not moved on since (no Collect from another browser).
const PENDING_KEY = `${SAVE}:pending`;
function loadPending(addr) {
  try {
    const p = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null');
    return p && p.addr === addr && Array.isArray(p.log) && p.st ? p : null;
  } catch { return null; }
}
async function linkChain() {
  if (DEMO) return toast('Demo mode: the wallet stays off and nothing goes on-chain');
  try {
    const addr = await C.connect();
    const remote = await C.state(addr);
    const pend = remote ? loadPending(addr) : null;
    const keep = pend && Math.floor(pend.base) === Math.floor(remote.lastClaim) && !C.tooBig(pend.log, E.installed(pend.st).length) ? pend : null;
    const msg = !remote ? 'Start a new on-chain farm for this season? The guest farm in this browser will be replaced.'
      : keep ? `Load your on-chain farm? The ${keep.log.length} action${keep.log.length === 1 ? '' : 's'} you made before unlinking ${keep.log.length === 1 ? 'comes' : 'come'} back too and ${keep.log.length === 1 ? 'goes' : 'go'} on chain with your next Collect. The guest farm in this browser will be replaced.`
        : 'Load your on-chain farm? The guest farm in this browser will be replaced.';
    if (!confirm(msg)) return;
    if (pend) {
      try { localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
      if (keep) {
        try { localStorage.setItem(BACKUP, JSON.stringify({ st, real: Date.now() })); } catch { /* ignore */ }
        chain = { addr, log: keep.log };
        st = keep.st;
        clock = { real: Date.now(), game: Date.now() };
        speed = 1;
        for (const x of document.querySelectorAll('.speed')) x.setAttribute('aria-pressed', String(x.dataset.s === '1'));
        save();
        renderAll();
        return toast(`On-chain farm loaded · ${keep.log.length} action${keep.log.length === 1 ? '' : 's'} waiting for your next Collect`, 4000);
      }
      toast('Your on-chain farm changed since you unlinked (a Collect from elsewhere): the actions saved here were dropped', 5000);
    }
    try {
      localStorage.setItem(BACKUP, JSON.stringify({ st, real: Date.now() })); // keep the guest farm
    } catch { /* ignore */ }
    let fresh = remote;
    if (!fresh) {
      const bal = await C.balance(addr).catch(() => null); // unknown: let Adena decide
      if (bal !== null && bal < C.JOIN_NEED) {
        ui.lowFunds = bal;
        openChainSection();
        return toast(`Joining needs about ${C.gnot(C.JOIN_NEED)} GNOT; your wallet has ${+C.gnot(bal).toFixed(3)}. ${C.FAUCET ? 'Get free test GNOT at the faucet.' : 'Add GNOT to this wallet first.'}`, 6000);
      }
      ui.lowFunds = null;
      toast('Sign the Join transaction in Adena…', 4000);
      await C.join(addr); // the realm creates the farm at block time
      // Adena answers as soon as it shows the result and sends through its own RPC node; the node the game
      // reads from can be a few blocks behind, so wait for the farm to appear.
      fresh = await C.waitFor(() => C.state(addr));
      if (!fresh) throw new Error('Joined, but the realm returned no farm yet; try again in a moment');
    }
    chain = { addr, log: [] };
    st = fresh;
    st.tip = 0;
    clock = { real: Date.now(), game: Date.now() };
    speed = 1;
    for (const x of document.querySelectorAll('.speed')) x.setAttribute('aria-pressed', String(x.dataset.s === '1'));
    save();
    renderAll();
    toast(remote ? 'On-chain farm loaded' : 'Joined: your farm is now on chain');
  } catch (e) {
    toast(C.lowFunds(e) ? `Not enough GNOT${C.FAUCET ? `: get free test GNOT at ${C.FAUCET.replace('https://', '')}` : ' in this wallet'}` : e.message || String(e), 5000);
    sound.play('error');
  }
}
async function collectOnChain() {
  if (ui.collecting) return;
  if (ui.chainLive && ui.chainLive.halted) return toast(ui.chainLive.haltReason || 'On-chain play is stopped', 5000);
  if (!C.hasAdena()) return toast('Adena is needed to collect on chain');
  ui.collecting = true;
  if (C.tooBig(chain.log, E.installed(st).length)) {
    ui.collecting = false;
    return toast(`Too many actions for one Collect (${chain.log.length}); unlink and link again to reload your on-chain farm`, 4000);
  }
  const endIn = seasonEndAt() - Date.now();
  if (endIn > 0 && endIn < 120000 && chain.log.length &&
      !confirm(`${seasonName(st.season || 1)} ends in ${Math.ceil(endIn / 1000)} s. A Collect that lands after the end no longer counts for this season, and the network needs a few seconds. Send it now?`)) {
    ui.collecting = false;
    return;
  }
  $('claim').disabled = true;
  $('claim').textContent = 'Signing…';
  let prevClaim = null;
  // Adena answers once the transaction is in a block on its own node; the RPC the game reads from can
  // still be a block behind, and reading the farm then would bring back the state from before this
  // Collect (the actions just sent would look undone). Wait until the realm shows this Collect.
  const fresh = (tries) => C.waitFor(async () => {
    const r = await C.state(chain.addr);
    return r && (prevClaim === null || r.lastClaim > prevClaim) ? r : null;
  }, tries);
  const done = async (skipped, before) => {
    $('claim').textContent = 'Confirming…';
    const remote = await fresh();
    if (!remote) {
      // sent, but not visible yet: keep the farm as played; the next load or Collect reads the chain
      chain.log = [];
      save();
      renderAll();
      return toast('Collect sent. The network is slow to show it: reload in a minute to see the result', 6000);
    }
    st = remote;
    chain.log = [];
    clock = { real: Date.now(), game: Date.now() };
    save();
    renderAll();
    sound.play('collect');
    refreshSeason();
    unlock(['first-collect', 'chain-collect']);
    countAction('K');
    toast(`Collected on Gno.land · wallet ${fmt(st.wallet)} BLK${before !== null && Math.abs(st.wallet - before) > 1 ? ' (chain result)' : ''}${skipped ? ` · ${skipped} action${skipped === 1 ? ' was' : 's were'} not counted` : ''}`, skipped ? 5000 : 3000);
  };
  try {
    E.settle(st, now());
    const before = st.wallet + st.pool;
    // Send only what the chain has not seen: lines at or before its last Collect would be skipped
    // (an earlier Collect may have gone through while this page thought it failed).
    const prev = await C.state(chain.addr);
    prevClaim = prev ? prev.lastClaim : null;
    // a line dated in the future would abort the whole Collect on chain (the realm allows 2 minutes)
    const nowMs = Date.now();
    let send = (prev ? chain.log.filter((a) => a.ts > prev.lastClaim) : chain.log).map((a) => (a.ts > nowMs ? { ...a, ts: nowMs } : a));
    // the season ends to the second: after the end nothing dated in it counts (the realm skips it)
    const end = seasonEndAt();
    if (Date.now() >= end) send = [];
    else send = send.filter((a) => a.ts < end);
    const dropped = chain.log.length - send.length;
    const res = await C.collect(chain.addr, send, E.installed(st).length);
    await done(C.skippedOf(res) + dropped, before);
  } catch (e) {
    // The wallet may have sent it after all (or answered too late): the chain decides. A Collect the
    // player declined is not looked for; otherwise give the network a few blocks to show it.
    const remote = prevClaim !== null && !C.declined(e) ? await fresh(8) : null;
    if (remote) {
      await done(0, null).catch(() => {});
    } else {
      toast(C.lowFunds(e) ? `Not enough GNOT for the network fee${C.FAUCET ? `: get free test GNOT at ${C.FAUCET.replace('https://', '')}` : ''}` : e.message || String(e), 5000);
      sound.play('error');
    }
  } finally {
    ui.collecting = false;
    $('claim').textContent = 'Collect';
    hud();
  }
}
$('tab-farm').addEventListener('click', (e) => {
  if (e.target.dataset.card) showCard(e.target.dataset.card);
  if (e.target.id === 'chainOn') linkChain();
  const n = chain.log.length;
  if (e.target.id === 'chainOff' && confirm(n
    ? `Unlink the wallet? You have ${n} action${n === 1 ? '' : 's'} since your last Collect that ${n === 1 ? 'is' : 'are'} not on chain yet. ${n === 1 ? 'It stays' : 'They stay'} saved in this browser and come${n === 1 ? 's' : ''} back when you link this wallet again; to record ${n === 1 ? 'it' : 'them'} now, press Cancel and Collect first.`
    : 'Unlink the wallet? The farm stays in this browser as a guest farm.')) {
    if (n) {
      try { localStorage.setItem(PENDING_KEY, JSON.stringify({ addr: chain.addr, base: st.lastClaim, log: chain.log, st, at: Date.now() })); } catch { /* ignore */ }
    }
    chain = { addr: null, log: [] };
    save();
    renderSide();
  }
});
// A new guest farm joins the season that is running on chain, as Join does: same season number and start,
// born now (so it gets the newcomer boost). Only a farm from the last hour with no action yet is moved, so
// nothing a guest did is lost; older guest farms finish their own season.
function alignGuest(s) {
  if (DEMO || chain.addr || !s || s.halted || !(s.season > 0) || !s.seasonStart) return false;
  if (st.season === s.season && st.seasonStart === s.seasonStart) return false;
  const t = Date.now();
  const untouched = st.nextId === 2 && st.rigs.length === 1 && st.room === 0 && st.watch === 0 && st.cards[1] &&
    !st.cards[1].oc && !st.offersBought.length && !st.history.length;
  if (!untouched || t - st.born > 3600e3 || t >= s.seasonEnd) return false;
  const tip = st.tip;
  st = E.newState(t);
  st.season = s.season;
  st.seasonStart = s.seasonStart;
  if (tip) st.tip = tip;
  clock = { real: t, game: t };
  lastHalvings = Math.floor(Math.max(0, day()) / E.NET.halvingDays);
  save();
  return true;
}
// Season clock from the realm: at load, then every 5 minutes (season changes).
let seasonReq = 0;
function refreshSeason() {
  C.gasPrice();
  const req = ++seasonReq; // a slow older answer must not overwrite a newer one
  const mine = chain.addr ? C.playerSeason(chain.addr).catch(() => null) : Promise.resolve(null);
  return Promise.all([C.season(), mine]).then(([s, me]) => {
    if (req !== seasonReq) return;
    const was = JSON.stringify([ui.chainLive, ui.chainMe]);
    ui.chainLive = s || false;
    ui.chainMe = me;
    if (alignGuest(s)) return renderAll();
    if (ui.tab === 'farm' && JSON.stringify([ui.chainLive, ui.chainMe]) !== was) renderSide();
  });
}
if (!DEMO) {
  refreshSeason();
  setInterval(refreshSeason, 5 * 60000);
}

// Rig swap: every slot of a rig becomes the chosen model. Cards already of that model stay; the
// others are sold at their second-hand value and the new ones bought at today's price.
function swapList(ri) {
  const t = now();
  const d = day();
  const r = E.rates(st, d);
  const rig = st.rigs[ri];
  const netOf = (id) => (id && r.on.has(id) ? E.cardEconomics(st, st.cards[id], d).net : 0);
  const oldNet = rig.reduce((sum, id) => sum + netOf(id), 0);
  let html = '';
  for (const c of E.CARDS.filter((x) => E.available(st, x.t, t)).reverse()) {
    const per = E.cardEconomics(st, { t: c.t, oc: 0 }, d).net;
    if (per <= 0) continue; // an unprofitable model would switch straight off
    for (const rgb of E.rgbOk(c.t) ? [false, true] : [false]) {
      const p = E.rigPlan(st, ri, c.t, t, rgb);
      const keptNet = rig.filter((id) => id && !p.sell.includes(id)).reduce((sum, id) => sum + netOf(id), 0);
      const delta = keptNet + per * p.buys - oldNet;
      const money = p.net >= 0 ? `<span class="bad">−${fmt(p.net)} BLK</span>` : `<span class="good">+${fmt(-p.net)} BLK back</span>`;
      const pay = p.net > 0 && delta > 0 ? ` · pays back in ${dur(p.net / delta)}` : '';
      const can = p.buys > 0 && st.wallet >= p.net;
      const label = p.buys === 0 ? 'Current' : st.wallet < p.net ? 'Need BLK' : 'Apply';
      html += `<div class="swap-row"><span class="name"><span class="swatch" style="background:${hex(c.color)}"></span>${c.name}${rgb ? ' <span class="tag rgb">RGB</span>' : ''}</span>
        <span class="meta">${p.buys ? `${p.buys} new · ${money} · ${delta >= 0 ? '+' : ''}${fmt(delta)}/h${pay}` : 'whole rig already runs this model'}</span>
        <button class="ghost small" data-swap="${ri}:${c.t}:${rgb ? 1 : 0}" ${can ? '' : 'disabled'}>${label}</button></div>`;
    }
  }
  return html || '<span class="meta">No profitable model is available right now.</span>';
}
$('tab-cards').addEventListener('toggle', (e) => {
  const det = e.target.closest?.('.rigswap');
  if (det && det.open) det.querySelector('.swap-list').innerHTML = swapList(Number(det.dataset.rig));
}, true);
$('tab-cards').addEventListener('click', (e) => {
  if (e.target.closest('[data-ocall]')) return ocBulk(E.installed(st), 'All rigs');
  const oc = e.target.closest('[data-ocrig]');
  if (oc) {
    const ri = Number(oc.dataset.ocrig);
    return ocBulk(st.rigs[ri].filter(Boolean), `Rig ${ri + 1}`);
  }
  const sw = e.target.closest('[data-swap]');
  if (sw) {
    const [ri, t, rgb] = sw.dataset.swap.split(':').map(Number);
    const p = E.rigPlan(st, ri, t, now(), !!rgb);
    const name = `${E.card(t).name}${rgb ? ' RGB' : ''}`;
    const lines = [`Rig ${ri + 1}: ${p.buys} new ${name} card${p.buys > 1 ? 's' : ''}${p.keep ? `, ${p.keep} kept` : ''}.`];
    if (p.sell.length) lines.push(`Sell ${p.sell.length} old card${p.sell.length > 1 ? 's' : ''}: +${fmt(p.refund)} BLK${p.lostOc ? ` (their ${p.lostOc} overclock level${p.lostOc > 1 ? 's are' : ' is'} lost)` : ''}.`);
    lines.push(`New cards: −${fmt(p.cost)} BLK.`, p.net >= 0 ? `Total: −${fmt(p.net)} BLK.` : `Total: +${fmt(-p.net)} BLK back.`);
    if (!confirm(lines.join('\n'))) return;
    const out = act(L('w', `${ri},${t},${rgb ? 1 : 0}`, (at) => E.rigSwap(st, ri, t, at, !!rgb)), (o) => `Rig ${ri + 1} → ${name} · ${o.net >= 0 ? '−' + fmt(o.net) : '+' + fmt(-o.net)} BLK`);
    if (out) {
      sound.play('buy');
      scene.gnomeEvent('install', ri, out.ids);
    }
    return;
  }
  const it = e.target.closest('[data-sel]');
  if (!it) return;
  ui.selected = Number(it.dataset.sel);
  scene.focusRig(rigOf(ui.selected)); // fly to the rig that holds the card
  renderScene();
  renderCardPanel();
});
$('claim').addEventListener('click', () => {
  tip('claim');
  if (chain.addr) return collectOnChain();
  if (act(() => E.claim(st, now()), (g) => `+${fmt(g)} BLK to your wallet`) !== null) {
    sound.play('collect');
    unlock('first-collect');
    countAction('K');
  }
});
// ---------- profile ----------
// The wallet button opens a small profile: who you are, your season score and badge, your place,
// streak, trophies and achievements, with the leaderboard and sharing one click away.
function profileHTML() {
  const n = st.season || 1;
  const me = chain.addr && ui.chainMe && ui.chainMe.season === n ? ui.chainMe : null;
  const score = me ? me.projection : st.value || 0;
  const b = E.badgeOf(score);
  const nb = E.BADGES[E.BADGES.indexOf(b) + 1];
  const from = b ? b.min : 0;
  const prog = nb ? Math.max(0, Math.min(1, (score - from) / (nb.min - from))) : 1;
  const icon = b && B ? B.badgeSVG({ tier: b.name, variant: 'icon' }) : '<img src="assets/coblyn-symbol.svg?v=3" alt="">';
  const d = DEMO ? null : dailyNow();
  const tro = G.TROPHIES.filter((t) => trophies[t.id]).length;
  const achN = Object.keys(ach).length;
  const mode = $('walletPill').dataset.mode;
  const who = chain.addr ? `<b class="pf-name">${tiny(chain.addr)}</b><button class="pf-copy" id="pfCopy" type="button" title="Copy address">⧉</button>` : '<b class="pf-name">Guest</b>';
  const where = chain.addr ? C.CHAIN.chainId : 'Saved in this browser';
  let actions = '<button class="ghost small" id="pfBoard" type="button">Leaderboard</button><button class="ghost small" id="pfShare" type="button">Share my farm</button>';
  if (chain.addr) actions += `<a class="ghost small btn-link" href="${C.webUrl(chain.addr)}" target="_blank" rel="noopener">View on chain</a><button class="ghost small" id="pfMore" type="button">Wallet details</button>`;
  else if (mode === 'connect') actions += '<button class="primary small pf-wide" id="pfConnect" type="button">Connect Adena</button>';
  else if (mode === 'get') actions += '<a class="primary small btn-link pf-wide" href="https://adena.app" target="_blank" rel="noopener">Get Adena</a>';
  else actions += '<button class="ghost small pf-wide" id="pfMore" type="button">Play on Gno.land</button>';
  return `<div class="pf-head"><span class="pf-avatar">${icon}</span><span class="pf-who"><span class="pf-line">${who}</span><span class="pf-where">${where}</span></span></div>
    <div class="pf-score"><span class="label">${seasonName(n)} score${me ? ' · on chain' : ''}</span><b>${fmt(score)}</b>
      <span class="pf-badge">${b ? b.name : 'No badge yet'}${nb ? ` · next ${nb.name} at ${fmt(nb.min)}` : ''}</span>
      <span class="goal-bar"><span style="width:${Math.round(prog * 100)}%"></span></span></div>
    <div class="pf-grid">
      <div><span class="label">Place</span><b>${me && me.players && !ui.chainLive?.halted ? placeText(me).replace(/<\/?b>/g, '').replace(' · ', '') : '—'}</b></div>
      <div><span class="label">Streak</span><b>${d ? `🔥 ${d.streak || 0}` : '—'}</b></div>
      <div><span class="label">Trophies</span><b>${tro} / ${G.TROPHIES.length}</b></div>
      <div><span class="label">Achievements</span><b>${achN} / ${A.ACHIEVEMENTS.length}</b></div>
    </div>
    <div class="pf-actions">${actions}</div>`;
}
let profileTimer = 0;
function openProfile(open) {
  const p = $('profile');
  const show = open ?? p.hidden;
  p.hidden = !show;
  $('walletPill').setAttribute('aria-expanded', String(show));
  clearInterval(profileTimer);
  if (!show) return;
  const draw = () => {
    p.innerHTML = profileHTML();
    const r = $('walletPill').getBoundingClientRect();
    p.style.top = `${Math.round(r.bottom + 8)}px`;
    p.style.right = `${Math.max(8, Math.round(innerWidth - r.right))}px`;
  };
  draw();
  profileTimer = setInterval(() => { if (!p.contains(document.activeElement)) draw(); }, 3000);
}
$('walletPill').addEventListener('click', (e) => {
  e.stopPropagation();
  openProfile();
});
$('profile').addEventListener('click', async (e) => {
  const id = e.target.closest('button')?.id;
  if (!id) return;
  if (id === 'pfCopy') {
    try { await navigator.clipboard.writeText(chain.addr); toast('Address copied'); } catch { toast(chain.addr, 4000); }
    return;
  }
  openProfile(false);
  if (id === 'pfBoard') showLeaderboard();
  else if (id === 'pfShare') shareFarm();
  else if (id === 'pfConnect') linkChain();
  else if (id === 'pfMore') openChainSection();
});
addEventListener('pointerdown', (e) => {
  if (!$('profile').hidden && !e.target.closest('#profile, #walletPill')) openProfile(false);
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('profile').hidden) openProfile(false); });
for (const b of document.querySelectorAll('.speed')) {
  b.addEventListener('click', () => {
    if (chain.addr && b.dataset.s !== '1') return toast('Time speed is off while the wallet is linked: the chain runs on real time');
    rebase();
    speed = Number(b.dataset.s);
    for (const x of document.querySelectorAll('.speed')) x.setAttribute('aria-pressed', String(x === b));
  });
}
$('sndBtn').addEventListener('click', () => {
  sound.unlock();
  sound.setMuted(!sound.muted);
  renderAudio();
});
$('musBtn').addEventListener('click', () => {
  sound.unlock();
  sound.setMusic(!sound.music);
  renderAudio();
});
// Volume sliders: moving one also turns that sound back on (a player lowering it wants to hear it).
$('sndVol').addEventListener('input', (e) => {
  sound.unlock();
  sound.setVolume(e.target.value / 100);
  if (sound.muted) sound.setMuted(false);
  renderAudio();
});
$('musVol').addEventListener('input', (e) => {
  sound.unlock();
  sound.setMusicVolume(e.target.value / 100);
  if (!sound.music) sound.setMusic(true); // the music slider never turns the effects back on
  renderAudio();
});
renderAudio();
// Graphics quality (scene.js): Auto steps down on slow machines; the player can pin a level.
function renderGfx() {
  const q = scene.quality;
  $('gfxSel').value = q.mode;
  $('gfxVal').textContent = q.mode === 'auto' ? q.name : '';
  $('gfxVal').title = q.mode === 'auto' ? `Auto picked ${q.name} for this device` : '';
}
scene.onQuality = renderGfx;
$('gfxSel').addEventListener('change', (e) => {
  scene.setQuality(e.target.value);
  renderGfx();
});
renderGfx();
$('reset').addEventListener('click', () => {
  if (!confirm('Start over? The save in this browser will be deleted.')) return;
  st = E.newState(Date.now());
  st.tip = 1;
  clock = { real: Date.now(), game: st.last };
  lastHalvings = 0;
  ui.selected = null;
  save();
  renderAll();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.addEventListener('pagehide', save);

// ---------- start ----------
document.querySelector('.speed[data-s="1"]').setAttribute('aria-pressed', 'true');
const poolBefore = st.pool;
const away = Date.now() - (saved?.real ?? Date.now());
renderAll();
if (!saved && !DEMO) {
  dialog('Welcome, miner', `<p class="dlg-credit"><img src="assets/hazen-logo-256.png" alt="" width="20" height="20"> A Hazen Network Solutions game</p><p>Your bedroom holds a single <b>Spark Lite</b> card. It mines BLK; earnings pile up in the pool and move to your wallet when you <b>Collect</b>.</p>
    <p>Buy cards in the Market, overclock them, and move to a bigger facility when you run out of slots. Every week a halving cuts the reward and a new, more efficient card generation launches. As difficulty rises, old cards stop paying for their power: upgrade in time.</p>
    <p><b>How to play</b> (top bar) walks you through the game step by step.</p>`);
} else if (away > 60000 && st.pool - poolBefore > 0.5) {
  dialog('While you were away', `<p>${dur(away / HOUR)} passed. Your rigs mined <b>${fmt(st.pool - poolBefore)} BLK</b>${E.stopped(st, now()) ? '; the monitoring window ran out, so they have been idle for a while' : ''}.</p>
    <p>Collect now, or later from the top bar: the pool keeps it until then.</p>`);
  $('dlgOk').textContent = 'Collect';
  $('dlgAlt').hidden = false;
  okAction = () => $('claim').click();
}
window.__miner = { E, scene, sound, get st() { return st; }, get ui() { return ui; }, refreshSeason };
// ---------- jury demo bar ----------
// Rooms, a jump to a few seconds before the next halving or the season end (the game's own dialogs then
// play out), and fast time. Everything stays in this tab.
function demoSetRoom(n) {
  st = demoState(n);
  clock = { real: Date.now(), game: st.last };
  lastHalvings = Math.floor(Math.max(0, day()) / E.NET.halvingDays);
  ui.selected = null;
  ui.seasonShown = false;
  renderAll();
  renderDemoBar();
}
function demoJump(at, what) {
  const t = at - 8000; // eight seconds before the moment
  st.last = st.lastClaim = t; // the rigs keep running up to it (a fresh monitoring window)
  clock = { real: Date.now(), game: t };
  speed = 1;
  for (const x of document.querySelectorAll('.speed')) x.setAttribute('aria-pressed', String(x.dataset.s === '1'));
  lastHalvings = Math.floor(Math.max(0, E.dayOf(st, t)) / E.NET.halvingDays);
  ui.seasonShown = false;
  renderAll();
  renderDemoBar();
  toast(`${what} in 8 seconds`);
}
function renderDemoBar() {
  const bar = $('demoBar');
  if (!bar) return;
  // On a phone the bar starts folded to one line so the scene stays in view.
  if (ui.demoOpen === undefined) ui.demoOpen = !matchMedia('(max-width: 760px)').matches;
  bar.classList.toggle('folded', !ui.demoOpen);
  const toggle = `<button class="ghost small demo-toggle" data-jump="toggle" aria-expanded="${ui.demoOpen}">${ui.demoOpen ? 'Hide' : 'Controls ▴'}</button>`;
  if (!ui.demoOpen) {
    bar.innerHTML = `<span class="demo-tag">DEMO</span><span class="demo-note">nothing is saved or sent on-chain</span>${toggle}`;
    return;
  }
  bar.innerHTML = `<span class="demo-tag">DEMO</span><span class="demo-note">nothing is saved or sent on-chain</span>
    <span class="demo-rooms">${E.ROOMS.map((r, i) => `<button class="ghost small" data-room="${i}" aria-pressed="${st.room === i}" title="${r.name}, filled with rigs">${r.name.replace(' Farm', '')}</button>`).join('')}</span>
    <button class="ghost small" data-jump="halving">Next halving</button><button class="ghost small" data-jump="end">Season end</button>
    <button class="ghost small" data-jump="fast" aria-pressed="${speed > 1}">Time ×600</button><a class="demo-verify" href="verify/">Verify a player on chain ↗</a><a class="demo-exit" href="./">Exit demo</a>${matchMedia('(max-width: 760px)').matches ? toggle : ''}`;
}
if (JURY) {
  const bar = document.createElement('div');
  bar.id = 'demoBar';
  bar.className = 'demo-bar';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Demo controls');
  document.querySelector('.stage').appendChild(bar);
  document.title = `DEMO · ${document.title}`;
  document.body.classList.add('demo'); // the goal card makes room for the bar
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.jump === 'toggle') {
      ui.demoOpen = !ui.demoOpen;
      return renderDemoBar();
    }
    if (b.dataset.room) return demoSetRoom(Number(b.dataset.room));
    const t = now();
    if (b.dataset.jump === 'halving') {
      const next = st.seasonStart + (Math.floor(Math.max(0, E.dayOf(st, t)) / E.NET.halvingDays) + 1) * E.NET.halvingDays * DAY;
      if (next >= E.seasonEnd(st)) return toast('No halving left this season: try Season end');
      return demoJump(next, 'Halving');
    }
    if (b.dataset.jump === 'end') return demoJump(E.seasonEnd(st), 'Season end');
    if (b.dataset.jump === 'fast') {
      rebase();
      speed = speed > 1 ? 1 : 600;
      renderDemoBar();
    }
  });
  renderDemoBar();
}
// Test hook: #demo=N&event delivers the last cards of the farm again (box, courier, unboxing).
if (DEMO && /event/.test(location.hash)) {
  const ids = st.rigs.flat().filter(Boolean);
  const n = Number((location.hash.match(/event=(\d+)/) || [])[1] || 1);
  const ff = Number((location.hash.match(/ff=([\d.]+)/) || [])[1] || 0); // fast-forward seconds (screenshots)
  setTimeout(() => {
    ids.slice(-n).forEach((id) => scene.gnomeEvent('install', rigOf(id), id));
    if (ff) {
      scene.advance(ff);
      scene.frozen = true;
    }
  }, 300);
}
setInterval(hud, 500);
dailyTick();
renderGoal(true);
setInterval(() => renderGoal(), 1000);
setInterval(dailyTick, 5000);
setInterval(() => { if (ui.tab !== 'cards') renderSide(); renderCardPanel(); }, 3000);
setInterval(save, 5000);
