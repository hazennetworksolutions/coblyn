// Procedural sound for Coblyn.
// Everything is synthesized with the Web Audio API (strict CSP: no audio files, no fetch).
// Before unlock() is called from a user gesture every call is a silent no-op.
//
// Cost rules (the 3D view runs close to its frame budget):
// - nothing here runs per frame; the only timer is the music scheduler (every 200 ms), and it stops
//   when the tab is hidden or the music is off;
// - one-shot voices disconnect themselves when they end, and at most MAX_VOICES of them live at once;
// - no ConvolverNode: room width comes from decorrelated stereo noise, the music has one shared echo;
// - with Sound and Music both off (or at zero) the audio context is suspended: no audio work at all.

const STORE_KEY = 'coblyn:sound';
const LEVEL = { sfx: 1.2, amb: 1.0, music: 0.28 }; // into the -6 dB limiter pre-gain
const RATE_LIMIT_MS = 60;
const MAX_VOICES = 48; // one-shot oscillators and noise slices alive at once
const ALWAYS = new Set(['badge', 'halving', 'move', 'error']); // never dropped by the voice cap

// Fan hum per room. The hum is equally loud everywhere (the bedroom a touch quieter); rooms differ in
// colour (lowpass Hz), body (a resonance: Hz, dB), motor tone (Hz), stereo width (0 mono .. 1 wide) and
// how the air moves (lfo: rate Hz, depth Hz on the cutoff). Bigger rooms sound wider, never louder.
const ROOMS = {
  bedroom: { lp: 520, res: [180, 2], tone: 98, width: 0.1, level: 0.85, lfo: [0.11, 30] },
  garage: { lp: 600, res: [240, 3], tone: 92, width: 0.3, level: 1, lfo: [0.12, 35] },
  container: { lp: 640, res: [310, 5], tone: 86, width: 0.35, level: 1, lfo: [0.13, 35] }, // steel walls ring
  warehouse: { lp: 700, res: [150, 3], tone: 80, width: 0.6, level: 1, lfo: [0.09, 45] },
  datacenter: { lp: 820, res: [420, 1.5], tone: 120, width: 0.85, level: 0.9, lfo: [0.16, 25] },
  arctic: { lp: 780, res: [200, 2], tone: 110, width: 0.95, level: 1, lfo: [0.05, 110] }, // wind gusts outside
};

// Music: 68 BPM, one chord per bar of 8 eighths, six 4-bar sections (24 bars, ~85 s) with their own
// melody density, pad level and pad brightness. All chords are diatonic to C major / A minor, like the
// effects. Pads stay under ~900 Hz and the melody between D4 and E5, below the bright part of the effects.
const BPM = 68;
const EIGHTH = 30 / BPM;
const CHORDS = {
  Am7: { bass: 45, notes: [57, 60, 64, 67] },
  Fmaj7: { bass: 41, notes: [53, 57, 60, 64] },
  Fmaj9: { bass: 41, notes: [55, 57, 60, 64] },
  Cmaj7: { bass: 48, notes: [55, 59, 60, 64] },
  G6: { bass: 43, notes: [55, 59, 62, 64] },
  Gsus: { bass: 43, notes: [55, 60, 62, 67] },
  Em7: { bass: 40, notes: [52, 55, 59, 62] },
  Dm9: { bass: 38, notes: [53, 57, 60, 64] },
};
const SECTIONS = [
  { chords: ['Am7', 'Fmaj7', 'Cmaj7', 'G6'], mel: 0.6, pad: 1, lp: 760 },
  { chords: ['Am7', 'Fmaj7', 'Cmaj7', 'Gsus'], mel: 1, pad: 1, lp: 820 },
  { chords: ['Fmaj7', 'G6', 'Em7', 'Am7'], mel: 0.9, pad: 1, lp: 700 },
  { chords: ['Am7', 'Fmaj7', 'Cmaj7', 'G6'], mel: 1.1, pad: 1, lp: 880 },
  { chords: ['Dm9', 'Em7', 'Fmaj9', 'G6'], mel: 0.8, pad: 1, lp: 800 },
  { chords: ['Fmaj7', 'Cmaj7', 'Fmaj7', 'G6'], mel: 0.35, pad: 0.6, lp: 620 }, // a breath: softer, few notes
];
const MUSIC_STEPS = SECTIONS.length * 4 * 8;
const MEL_LO = 62; // D4
const MEL_HI = 76; // E5
const LOOKAHEAD = 1.0; // seconds scheduled ahead of the audio clock
const TICK_MS = 200;

let A = null; // the live engine (see engine())
let ambCards = 0;
let ambRoom = 'bedroom';
const lastPlay = new Map();
const state = loadState();

function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
    return { muted: s.muted === true, music: s.music !== false, vol: vol01(s.vol), mvol: vol01(s.mvol) };
  } catch {
    return { muted: false, music: true, vol: 1, mvol: 1 };
  }
}

// A volume setting in [0, 1] (1 when missing or invalid: saves from before the sliders).
function vol01(v) {
  const x = Number(v);
  return v === undefined || v === null || !Number.isFinite(x) ? 1 : Math.min(1, Math.max(0, x));
}
// Slider position to gain: squared, so the low half of the slider is usable (loudness is not linear).
const curve = (v) => v * v;

function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
}

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);
const vary = (f, cents) => f * 2 ** (rnd(-cents, cents) / 1200); // small pitch variation for repeated sounds
const isHidden = () => typeof document !== 'undefined' && document.hidden;
const fxOn = () => !state.muted && state.vol > 0;
const musicOn = () => state.music && state.mvol > 0;

// ---------- graph ----------

// Builds the whole graph on an audio context (the live one, or an offline one for the dev sound lab).
function engine(ac) {
  const e = { ctx: ac, live: 0, peak: 0, step: 0, next: 0, lastMel: -1, timer: null, idle: null, ambKey: '', humTimer: null };
  e.voices = new Set(); // music oscillators, stopped together when the music stops

  // Master: a soft limiter instead of a DynamicsCompressor (the compressor alone cost more audio-thread
  // time than the whole fan hum). Transparent below -3 dBFS; the mix is levelled to stay under it.
  const pre = gain(ac, 0.5);
  const lim = ac.createWaveShaper();
  lim.curve = softClip();
  pre.connect(lim).connect(ac.destination);
  const comp = pre;

  e.sfx = gain(ac, 0, comp);
  e.amb = gain(ac, 0, comp);
  e.duck = gain(ac, 1, comp); // music dips under the big effects (badge, move, events, halving)
  e.music = gain(ac, 0, e.duck);

  // Noise: a short mono buffer for effect slices and a 4 s stereo one (independent channels) for the hum.
  const mono = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  fillNoise(mono.getChannelData(0));
  const stereo = ac.createBuffer(2, ac.sampleRate * 4, ac.sampleRate);
  fillNoise(stereo.getChannelData(0));
  fillNoise(stereo.getChannelData(1));
  e.noise = mono;
  // Harmonic spectra baked into single oscillators (one source where a sum of sines would need several).
  const wave = (h) => ac.createPeriodicWave(new Float32Array(h.length + 1), Float32Array.from([0, ...h]));
  e.waves = {
    mallet: wave([1, 0, 0, 0.14]), // wooden bar: the 4th partial gives the knock
    bell: wave([1, 0.3, 0.12]),
    soft: wave([1, 0, 0.22, 0, 0.07]), // a square with its edges rounded off
  };
  // Crackle envelopes for tape and roller doors (set as gain curves: one node, no extra sources).
  e.crackle = [0, 1, 2].map(() => {
    const c = new Float32Array(40);
    for (let i = 0; i < c.length; i++) c[i] = (Math.random() < 0.25 ? 0.15 : rnd(0.45, 1)) * Math.min(1, (i + 1) / 3, (c.length - i) / 6);
    return c;
  });

  // Fan hum: stereo noise -> room resonance -> lowpass, split into a wide (stereo) and a mono path whose
  // mix sets the width at constant power; plus a faint motor tone. Connected only while audible.
  const src = ac.createBufferSource();
  src.buffer = stereo;
  src.loop = true;
  const res = biquad(ac, 'peaking', ROOMS.bedroom.res[0], 1.4);
  const lp = biquad(ac, 'lowpass', ROOMS.bedroom.lp, 0.6);
  const out = gain(ac, 0);
  const wide = gain(ac, 0, out);
  const narrow = gain(ac, 1, out);
  narrow.channelCount = 1; // down-mixes the stereo noise to mono, up-mixed again into the output
  narrow.channelCountMode = 'explicit';
  src.connect(res).connect(lp);
  lp.connect(wide);
  lp.connect(narrow);
  const lfo = ac.createOscillator();
  lfo.frequency.value = ROOMS.bedroom.lfo[0];
  const lfoDepth = gain(ac, ROOMS.bedroom.lfo[1], lp.frequency);
  lfo.connect(lfoDepth);
  const motor = ac.createOscillator();
  motor.frequency.value = ROOMS.bedroom.tone;
  motor.connect(gain(ac, 0.05, out));
  src.start();
  lfo.start();
  motor.start();
  e.hum = { out, res, lp, wide, narrow, lfo, lfoDepth, motor, linked: false };

  // Music: pads through a dark lowpass, plucks through a brighter one plus a soft echo.
  e.pad = biquad(ac, 'lowpass', SECTIONS[0].lp, 0.5);
  e.padLp = SECTIONS[0].lp;
  e.pad.connect(e.music);
  e.pluck = biquad(ac, 'lowpass', 1800, 0.4);
  e.pluck.connect(e.music);
  const delay = ac.createDelay(2);
  delay.delayTime.value = EIGHTH * 3;
  delay.connect(gain(ac, 0.3, delay));
  e.pluck.connect(delay);
  delay.connect(gain(ac, 0.28, e.music));
  return e;
}

// WaveShaper curve over input u in [-1, 1] for a signal s = 2u (the 0.5 pre-gain): linear up to 0.7,
// then bending smoothly towards 1.
function softClip() {
  const c = new Float32Array(1025);
  for (let i = 0; i < c.length; i++) {
    const s = 2 * ((2 * i) / (c.length - 1) - 1);
    const a = Math.abs(s);
    c[i] = Math.sign(s) * (a <= 0.7 ? a : 0.7 + 0.3 * Math.tanh((a - 0.7) / 0.3));
  }
  return c;
}

function fillNoise(d) {
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

function gain(ac, value, dest) {
  const g = ac.createGain();
  g.gain.value = value;
  if (dest) g.connect(dest);
  return g;
}

// Filter parameters run at k-rate: coefficients once per 128-sample block instead of every sample while
// a sweep, an LFO or a setTarget glide is active (inaudible here, and much cheaper on the audio thread).
function biquad(ac, type, freq, q = 0.7) {
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  if (KRATE) for (const p of [f.frequency, f.Q, f.gain]) p.automationRate = 'k-rate';
  return f;
}
const KRATE = typeof AudioParam !== 'undefined' && 'automationRate' in AudioParam.prototype;

function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  let ac;
  // 'balanced': a 10 ms buffer instead of 5 ms halves the audio thread's wake-ups; nothing here needs less.
  try { ac = new AC({ latencyHint: 'balanced' }); } catch { ac = new AC(); }
  A = engine(ac);
  document.addEventListener('visibilitychange', setLevels);
  return true;
}

// Bus levels, then run or park the context and the music scheduler to match.
function setLevels() {
  if (!A) return;
  const hid = isHidden();
  // Sound and Music are independent: Sound off silences effects and the fan hum, the music keeps playing
  const fx = state.muted ? 0 : curve(state.vol);
  glide(A.sfx.gain, LEVEL.sfx * fx, state.muted ? 0.15 : 0.08);
  glide(A.amb.gain, hid ? 0 : LEVEL.amb * fx, 0.4);
  const mus = musicOn() && !hid;
  glide(A.music.gain, mus ? LEVEL.music * curve(state.mvol) : 0, mus ? 0.8 : 0.25);
  linkHum(ambCards > 0 && fxOn() && !hid);
  clearTimeout(A.idle);
  if (!hid && (fxOn() || mus)) {
    if (A.ctx.state !== 'running') A.ctx.resume().catch(() => {});
    if (mus) startMusic();
    else stopMusic();
    return;
  }
  // Hidden tab, or nothing audible: fade, then suspend the context so the audio thread idles.
  stopMusic();
  A.idle = setTimeout(() => {
    if (A && (isHidden() || !(fxOn() || musicOn()))) A.ctx.suspend().catch(() => {});
  }, 400);
}

// Moves a parameter to a value with a linear ramp that ends. (A setTargetAtTime never ends: the parameter
// stays on the per-sample automation path for good, which measured ~40% more audio work for the hum.)
function glide(p, v, sec) {
  const t = A.ctx.currentTime;
  if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t);
  else {
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
  }
  p.linearRampToValueAtTime(v, t + sec);
}

// ---------- ambience (fan hum) ----------

function applyAmbience() {
  const h = A.hum;
  const key = ambCards + '|' + ambRoom;
  if (key === A.ambKey) return;
  A.ambKey = key;
  const r = ROOMS[ambRoom] || ROOMS.bedroom;
  // A steady hum: it fades in with the first few cards and then stays put, so a growing farm or a new
  // room never makes it creep louder. A brighter room filter is compensated (brighter noise sounds louder).
  const lvl = ambCards <= 0 ? 0 : 0.6 + 0.4 * Math.min(1, Math.log1p(ambCards) / Math.log1p(8));
  const comp = Math.pow(ROOMS.bedroom.lp / r.lp, 0.5) * 10 ** (-r.res[1] / 40);
  // The farm size changes texture only: a full farm sounds a little wider.
  const dens = Math.min(1, Math.log1p(ambCards) / Math.log1p(32));
  const w = r.width * (0.6 + 0.4 * dens);
  glide(h.out.gain, lvl * 0.335 * comp * r.level, 2.5);
  glide(h.wide.gain, w, 2.5);
  glide(h.narrow.gain, Math.sqrt(2 - w * w) - w, 2.5); // constant power for any width
  glide(h.lp.frequency, r.lp, 2.5);
  glide(h.res.frequency, r.res[0], 2.5);
  glide(h.res.gain, r.res[1], 2.5);
  glide(h.lfo.frequency, r.lfo[0], 2.5);
  glide(h.lfoDepth.gain, r.lfo[1], 2.5);
  glide(h.motor.frequency, r.tone, 2.5);
  linkHum(ambCards > 0 && fxOn() && !isHidden());
}

// The hum is wired into the mix only while it can be heard: a muted or empty farm costs no audio work.
// Unlinking waits for the fade-out.
function linkHum(want) {
  const h = A.hum;
  clearTimeout(A.humTimer);
  if (want && !h.linked) {
    h.out.connect(A.amb);
    h.linked = true;
  } else if (!want && h.linked) {
    A.humTimer = setTimeout(() => {
      h.out.disconnect();
      h.linked = false;
    }, 4000);
  }
}

// ---------- one-shot building blocks ----------

// Counts a one-shot source and disconnects its nodes when it ends.
function voice(src, nodes, t1) {
  const e = A;
  e.live++;
  if (e.live > e.peak) e.peak = e.live;
  src.stop(t1);
  src.onended = () => {
    e.live--;
    for (const n of nodes) n.disconnect();
  };
}

// Oscillator with an exponential envelope: o.type or o.wave (a baked spectrum), o.to + o.glide (pitch
// sweep), o.detune, o.attack.
function tone(t0, freq, dur, peak, o = {}) {
  seq([[t0, freq, dur, peak, o.to]], o);
}

// One oscillator playing notes [time, Hz, length, peak, sweep-to Hz?] in turn: a run of coins or an
// arpeggio costs two nodes instead of two per note. A note that is still ringing when the next one
// starts is cut there (from its current level, so no click).
function seq(notes, o = {}) {
  const ac = A.ctx;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  if (o.wave) osc.setPeriodicWave(A.waves[o.wave]);
  else osc.type = o.type || 'sine';
  if (o.detune) osc.detune.value = o.detune;
  const att = o.attack || 0.004;
  g.gain.setValueAtTime(0.0001, notes[0][0]);
  let end = 0;
  notes.forEach(([t, f, dur, peak, to], i) => {
    osc.frequency.setValueAtTime(f, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + (o.glide || dur));
    g.gain.exponentialRampToValueAtTime(peak, t + att);
    const next = notes[i + 1] ? notes[i + 1][0] : Infinity;
    if (next < t + dur) g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 1e-4 ** ((next - t - att) / (dur - att))), next);
    else g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    end = Math.max(end, t + dur);
  });
  osc.connect(g).connect(A.sfx);
  osc.start(notes[0][0]);
  voice(osc, [osc, g], end + 0.03);
}

// Filtered slice of the shared noise buffer: an exponential envelope, or a crackle curve (o.curve).
function noise(t0, dur, peak, o = {}) {
  const ac = A.ctx;
  const src = ac.createBufferSource();
  src.buffer = A.noise;
  src.loop = true; // a 1 s buffer, started at a random offset
  const f = biquad(ac, o.type || 'bandpass', o.freq || 1000, o.q || 0.8);
  f.frequency.setValueAtTime(o.freq || 1000, t0);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
  const g = ac.createGain();
  if (o.curve) {
    g.gain.setValueCurveAtTime(o.curve.map((v) => v * peak), t0, dur);
  } else {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + (o.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }
  src.connect(f).connect(g).connect(A.sfx);
  src.start(t0, Math.random() * 0.5);
  voice(src, [src, f, g], t0 + dur + 0.03);
}

// Coins: [time, Hz, length, peak] each. A small metal disc rings at f and at 2.76 f (inharmonic, so two
// oscillators); `pairs` oscillator pairs take turns so a coin keeps ringing while the next one lands.
// The strike itself is a 4 ms fall from 1.6 f (a hard edge without a noise burst).
function coins(list, pairs = 2) {
  for (let p = 0; p < Math.min(pairs, list.length); p++) {
    const mine = list.filter((_, i) => i % pairs === p);
    seq(mine.map(([t, f, dur, peak]) => [t, f * 1.6, dur, peak, f]), { attack: 0.002, glide: 0.004 });
    seq(mine.map(([t, f, dur, peak]) => [t, f * 2.76, dur * 0.35, peak * 0.35]), { attack: 0.002 });
  }
}

// Knocks and latches: a pitch that falls from f * k to f within a few ms reads as a hard click with a
// body, from one oscillator (no noise burst needed).
const knock = (t, f, dur, peak, k = 3) => [t, f * k, dur, peak, f];

// Music dips under a big effect for `hold` seconds (no-op when the music is silent anyway).
function duck(t, depth, hold) {
  const g = A.duck.gain;
  if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t);
  else g.cancelScheduledValues(t);
  g.linearRampToValueAtTime(depth, t + 0.08);
  g.setValueAtTime(depth, t + hold);
  g.linearRampToValueAtTime(1, t + hold + 1.2);
}

const crackle = () => A.crackle[(Math.random() * A.crackle.length) | 0];
const PENTA = [880, 1046.5, 1174.66, 1318.51, 1567.98, 1760]; // A minor pentatonic, A5..A6

// Effects. Brightness stays mostly under 4 kHz, pitches are diatonic to C major / A minor (the music's
// key), and the sounds that repeat a lot (click, box, install, collect) vary a little every time.
const FX = {
  // UI tap: a short wooden tok.
  click(t) {
    seq([knock(t, vary(520, 70), 0.05, 0.033, 2.8)], { glide: 0.012, attack: 0.001 });
  },
  // Order placed: a register drawer thunks, two coins go in.
  buy(t) {
    tone(t, 140, 0.12, 0.29, { to: 85, glide: 0.08, attack: 0.002 });
    coins([[t + 0.05, vary(1318.51, 10), 0.3, 0.145], [t + 0.12, vary(1760, 10), 0.45, 0.155]]);
  },
  // BLK to the wallet: a rising run of coins, a little different each time, into a pouch.
  collect(t) {
    duck(t, 0.85, 0.5);
    const n = Math.random() < 0.5 ? 4 : 5;
    const s = n === 5 ? 0 : Math.random() < 0.5 ? 1 : 2;
    const list = [];
    let dt = 0;
    for (let i = 0; i < n; i++) {
      list.push([t + dt, vary(PENTA[s + i], 8), 0.18 + 0.05 * i, 0.085 + 0.01 * i]);
      dt += 0.062 - i * 0.006 + rnd(-0.006, 0.006);
    }
    coins(list);
    tone(t + dt + 0.03, 120, 0.14, 0.18, { to: 75, glide: 0.1 });
  },
  // A parcel lands at the dock: cardboard thud.
  box(t) {
    tone(t, vary(105, 50), 0.26, 0.32, { to: 46, glide: 0.18, attack: 0.003 });
    noise(t, 0.16, 0.22, { type: 'lowpass', freq: vary(1000, 60), to: 180 });
  },
  // A gnome opens it: tape rip, two cardboard flaps.
  unbox(t) {
    noise(t, 0.3, 0.07, { freq: vary(1400, 80), to: 2000, q: 1.1, curve: crackle() });
    noise(t + 0.33, 0.07, 0.1, { type: 'lowpass', freq: 650 });
    seq([[t + 0.33, vary(170, 60), 0.08, 0.1, 115], [t + 0.46, vary(150, 60), 0.08, 0.07, 105]], { glide: 0.06 });
  },
  // The card slides into its slot, the latch and the clip snap, its fans spin up.
  install(t) {
    noise(t, 0.09, 0.045, { freq: 900, to: 1700, q: 1.5, attack: 0.03 });
    const f = vary(420, 60);
    seq([knock(t + 0.09, f, 0.06, 0.13, 4), knock(t + 0.2 + rnd(-0.015, 0.015), f * 1.25, 0.05, 0.08, 4)], { glide: 0.008, attack: 0.001 });
    noise(t + 0.26, 0.85, 0.03, { freq: 240, to: 880, q: 2.2, attack: 0.4 });
  },
  // Overclock: a charge-up with a slow beat, a bell when it is done.
  oc(t) {
    tone(t, 165, 0.52, 0.046, { type: 'triangle', to: 660, glide: 0.44, attack: 0.05 });
    tone(t, 165, 0.52, 0.038, { type: 'triangle', to: 668, glide: 0.44, attack: 0.05, detune: 14 });
    noise(t, 0.46, 0.053, { freq: 420, to: 2600, q: 2.5, attack: 0.18 });
    tone(t + 0.44, 1318.51, 0.32, 0.046, { wave: 'bell' });
  },
  // Sold: the latch lets go, two falling wooden notes, one coin.
  sell(t) {
    seq([knock(t, vary(460, 60), 0.05, 0.077, 4)], { glide: 0.008, attack: 0.001 });
    seq([[t + 0.06, 783.99, 0.24, 0.085], [t + 0.17, 523.25, 0.4, 0.092]], { wave: 'mallet' });
    coins([[t + 0.17, vary(1046.5, 8), 0.25, 0.04]], 1);
  },
  // Not possible: two short muffled buzzes, low and friendly.
  error(t) {
    seq([[t, 147, 0.1, 0.11], [t + 0.13, 147, 0.1, 0.11]], { wave: 'soft', attack: 0.006 });
    seq([[t, 148.5, 0.1, 0.07], [t + 0.13, 148.5, 0.1, 0.07]], { type: 'triangle', attack: 0.006 });
  },
  'event-good'(t) {
    duck(t, 0.7, 0.9);
    tone(t, 783.99, 0.9, 0.12, { wave: 'bell' });
    tone(t + 0.14, 1046.5, 1.2, 0.13, { wave: 'bell' });
  },
  'event-bad'(t) {
    duck(t, 0.7, 1.0);
    tone(t, 392, 0.8, 0.095, { wave: 'bell' });
    tone(t + 0.22, 311.13, 1.1, 0.1, { wave: 'bell' });
  },
  // Badge: a quick C major run, a warm chord and a few soft sparkles.
  badge(t) {
    duck(t, 0.5, 1.6);
    const run = [523.25, 659.25, 783.99, 1046.5].map((f, i) => [t + i * 0.085, f, 0.3, 0.15]);
    seq(run.filter((_, i) => i % 2 === 0), { type: 'triangle' });
    seq(run.filter((_, i) => i % 2 === 1), { type: 'triangle' });
    tone(t + 0.36, 261.63, 1.3, 0.08, { attack: 0.06 });
    for (const f of [523.25, 659.25, 783.99]) tone(t + 0.36, f, 1.3, 0.07, { type: 'triangle', attack: 0.06 });
    const sparkle = [1567.98, 2093, 2637, 3136];
    seq([0, 1, 2, 3].map((i) => [t + 0.42 + i * 0.14 + rnd(0, 0.04), sparkle[(Math.random() * 4) | 0], 0.3, 0.025]));
    noise(t + 0.35, 0.9, 0.025, { type: 'highpass', freq: 5000, attack: 0.2 });
  },
  // Moved to a bigger facility: a roller door goes up, then a warm F to C cadence.
  move(t) {
    duck(t, 0.5, 2.0);
    noise(t, 0.85, 0.15, { type: 'lowpass', freq: 200, to: 900, q: 0.8, attack: 0.25 });
    noise(t, 0.8, 0.04, { freq: 1200, q: 3, curve: crackle() });
    tone(t, 55, 0.85, 0.16, { to: 82, glide: 0.7, attack: 0.2 });
    // three voices move F A C -> G C E, a low C joins
    for (const [a, b] of [[349.23, 392], [440, 523.25], [523.25, 659.25]]) {
      seq([[t + 0.7, a, 0.55, 0.07], [t + 1.0, b, 1.4, 0.07]], { type: 'triangle', attack: 0.03 });
    }
    tone(t + 1.0, 261.63, 1.4, 0.07, { type: 'triangle', attack: 0.03 });
    tone(t + 1.0, 1046.5, 1.0, 0.05, { wave: 'bell' });
  },
  // A new rig: the steel frame clanks, a bolt, the payment.
  rig(t) {
    const f0 = vary(196, 20);
    const f1 = vary(293.66, 20);
    for (const [ratio, amp, len] of [[1, 1, 1], [2.32, 0.5, 0.5], [4.25, 0.3, 0.3]]) {
      seq([[t, f0 * ratio, 0.5 * len, 0.11 * amp], [t + 0.16, f1 * ratio, 0.3 * len, 0.06 * amp]], { attack: 0.002 });
    }
    tone(t, 90, 0.16, 0.2, { to: 60 });
    coins([[t + 0.24, 1318.51, 0.3, 0.07]], 1);
  },
  halving(t) {
    duck(t, 0.35, 2.2);
    noise(t, 1.4, 0.26, { type: 'lowpass', freq: 2400, to: 140, q: 0.7, attack: 0.25 });
    tone(t, 110, 1.3, 0.2, { to: 45 });
    tone(t, 220, 1.0, 0.07, { to: 90 }); // an octave up, so small speakers hear the drop too
    for (const f of [146.83, 220, 293.66, 349.23]) tone(t + 0.15, f, 1.5, 0.06, { type: 'triangle', attack: 0.12 });
  },
};

// ---------- music (lookahead scheduler on the audio clock) ----------

function musicVoice(type, freq, t0, dur, peak, attack, release, dest, detune = 0) {
  const ac = A.ctx;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  osc.detune.value = detune;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + attack);
  if (release > 0) {
    g.gain.setValueAtTime(peak, t0 + dur - release);
    g.gain.linearRampToValueAtTime(0, t0 + dur);
  } else {
    g.gain.setTargetAtTime(0, t0 + attack, dur / 5); // pluck: natural decay
  }
  osc.connect(g).connect(dest);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
  const e = A;
  e.voices.add(osc);
  osc.onended = () => { e.voices.delete(osc); osc.disconnect(); g.disconnect(); };
}

// Folds a note into the melody register.
function melReg(n) {
  while (n < MEL_LO) n += 12;
  while (n > MEL_HI) n -= 12;
  return n;
}

function scheduleStep(t) {
  const step = A.step;
  A.step = (step + 1) % MUSIC_STEPS;
  const bar = (step / 8) | 0;
  const beat = step % 8;
  const sec = SECTIONS[(bar / 4) | 0];
  const chord = CHORDS[sec.chords[bar % 4]];
  if (beat === 0) {
    if (bar % 4 === 0 && sec.lp !== A.padLp) {
      A.pad.frequency.setValueAtTime(A.padLp, t);
      A.pad.frequency.linearRampToValueAtTime(sec.lp, t + 4);
      A.padLp = sec.lp;
    }
    const len = EIGHTH * 8 + 0.8; // overlap into the next bar for a smooth crossfade
    const p = 0.05 * sec.pad;
    for (const n of chord.notes) {
      musicVoice('triangle', mtof(n), t, len, p, 0.9, 1.2, A.pad, -7);
      musicVoice('sine', mtof(n), t, len, p, 0.9, 1.2, A.pad, 7);
    }
    musicVoice('sine', mtof(chord.bass), t, len - 0.4, 0.09, 0.06, 0.9, A.pad);
  }
  // Sparse pluck melody from chord tones (plus the 9th), mostly stepping to a near note;
  // the last half bar of a section leaves room to breathe.
  let chance = (beat === 0 ? 0.35 : beat % 2 ? 0.15 : 0.25) * sec.mel;
  if (bar % 4 === 3 && beat >= 4) chance *= 0.3;
  if (Math.random() >= chance) return;
  const pool = [...chord.notes, chord.notes[0] + 2].map(melReg).filter((n) => n !== A.lastMel);
  const near = pool.filter((n) => Math.abs(n - A.lastMel) <= 4);
  const from = near.length && Math.random() < 0.7 ? near : pool;
  const n = from[(Math.random() * from.length) | 0];
  A.lastMel = n;
  musicVoice('triangle', mtof(n), t, 1.4, 0.07, 0.006, 0, A.pluck);
}

function scheduleMusic() {
  const now = A.ctx.currentTime;
  if (A.next < now) A.next = now + 0.05; // recover after a stall
  while (A.next < now + LOOKAHEAD) {
    scheduleStep(A.next);
    A.next += EIGHTH;
  }
}

function startMusic() {
  if (!A || A.timer || !musicOn() || isHidden()) return;
  A.step -= A.step % 8; // restart at a bar boundary
  A.next = A.ctx.currentTime + 0.15;
  A.timer = setInterval(scheduleMusic, TICK_MS);
  scheduleMusic();
}

function stopMusic() {
  if (!A || !A.timer) return;
  clearInterval(A.timer);
  A.timer = null;
  const t = A.ctx.currentTime + 0.4; // the bus fades out first, then voices stop
  for (const osc of A.voices) {
    try { osc.stop(t); } catch { /* already stopped */ }
  }
}

// ---------- public API ----------

export const sound = {
  // Called on every pointer and key press: cheap once the context runs.
  unlock() {
    try {
      if (A) {
        if (A.ctx.state !== 'running' && !isHidden() && (fxOn() || musicOn())) A.ctx.resume().catch(() => {});
        return;
      }
      if (!build()) return;
      applyAmbience();
      setLevels();
    } catch { /* audio unavailable: stay silent */ }
  },

  get muted() { return state.muted; },
  setMuted(v) {
    state.muted = !!v;
    saveState();
    setLevels();
  },

  // Effects and fan hum level, 0..1 (Sound off silences them; music is separate).
  get volume() { return state.vol; },
  setVolume(v) {
    state.vol = vol01(v);
    saveState();
    setLevels();
  },

  // Music level, 0..1.
  get musicVolume() { return state.mvol; },
  setMusicVolume(v) {
    state.mvol = vol01(v);
    saveState();
    setLevels();
  },

  get music() { return state.music; },
  setMusic(v) {
    state.music = !!v;
    saveState();
    setLevels();
  },

  ambience({ cards = 0, room = 'bedroom' } = {}) {
    ambCards = Math.max(0, Math.round(Number(cards) || 0));
    ambRoom = ROOMS[room] ? room : 'bedroom';
    if (A) applyAmbience();
  },

  play(name) {
    if (!A || !fxOn() || isHidden() || A.ctx.state !== 'running') return;
    const fx = FX[name];
    if (!fx) return;
    const now = performance.now();
    if (now - (lastPlay.get(name) ?? -1e9) < RATE_LIMIT_MS) return;
    if (A.live >= MAX_VOICES && !ALWAYS.has(name)) return;
    lastPlay.set(name, now);
    try { fx(A.ctx.currentTime + 0.005); } catch { /* ignore */ }
  },

  // Live numbers for the dev tools: context state, one-shot voices now and at most, music voices.
  stats() {
    if (!A) return null;
    return { state: A.ctx.state, live: A.live, peak: A.peak, music: A.voices.size, running: !!A.timer, latency: A.ctx.baseLatency };
  },
};

// Dev tools only (web/dev/sound-lab.html): builds a second engine on an OfflineAudioContext and
// schedules effects ([name, time] pairs), the hum of a room and the music on it. The live engine is
// untouched; the caller renders the context.
export const lab = {
  fx: () => Object.keys(FX),
  rooms: () => Object.keys(ROOMS),
  schedule(ac, { fx = [], room = 'bedroom', cards = 0, music = false, seconds = 4 } = {}) {
    const live = A;
    const keep = [ambCards, ambRoom];
    try {
      A = engine(ac);
      A.sfx.gain.value = LEVEL.sfx;
      A.amb.gain.value = LEVEL.amb;
      A.music.gain.value = music ? LEVEL.music : 0;
      ambCards = cards;
      ambRoom = room;
      applyAmbience();
      linkHum(cards > 0);
      for (const [name, t] of fx) FX[name](t);
      if (music) for (let t = 0.05; t < seconds; t += EIGHTH) scheduleStep(t);
      return A;
    } finally {
      A = live;
      [ambCards, ambRoom] = keep;
    }
  },
};
