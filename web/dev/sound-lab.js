// Dev only (web/dev is not part of the site build): renders the sound engine on an OfflineAudioContext
// and measures it, optionally next to a local copy of an older sound.js at /dev/old/sound.js that
// exports the same `lab.schedule(ac, opts)` hook. Open /dev/sound-lab.html.
//   effects  - length, peak, loudest 46 ms (A-weighted), spectral centroid, share above 4 kHz, sources
//   rooms    - fan hum loudness per room and card count (A-weighted, steady part), stereo correlation
//   music    - loudness, centroid, share above 1 kHz (where the effects live)
//   bench    - 60 s of a full data-center mix with music and an effect every 0.5 s: render time,
//              i.e. the audio-thread cost as a share of one core, and the most sources alive at once
const RATE = 44100;

export async function engines() {
  const out = { new: (await import('/miner/sound.js')).lab };
  try { out.old = (await import('/dev/old/sound.js')).lab; } catch { /* no A/B copy */ }
  return out;
}

// Wraps a context so every source and node it creates is recorded: [start, stop] per source.
function traced(ac) {
  const src = [];
  let nodes = 0;
  for (const m of ['createOscillator', 'createBufferSource']) {
    const orig = ac[m].bind(ac);
    ac[m] = () => {
      const n = orig();
      nodes++;
      const rec = { a: 0, b: Infinity };
      src.push(rec);
      const start = n.start.bind(n);
      const stop = n.stop.bind(n);
      n.start = (t = 0, ...r) => { rec.a = t; return start(t, ...r); };
      n.stop = (t = 0) => { rec.b = Math.min(rec.b, t); return stop(t); };
      return n;
    };
  }
  for (const m of ['createGain', 'createBiquadFilter', 'createDelay', 'createDynamicsCompressor']) {
    const orig = ac[m].bind(ac);
    ac[m] = (...a) => { nodes++; return orig(...a); };
  }
  return { src, count: () => nodes };
}

function overlap(src) {
  const ev = [];
  for (const s of src) if (s.b !== Infinity) ev.push([s.a, 1], [s.b, -1]);
  ev.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  let cur = 0;
  let max = 0;
  for (const [, d] of ev) { cur += d; max = Math.max(max, cur); }
  return { oneShot: ev.length / 2, persistent: src.filter((s) => s.b === Infinity).length, maxAlive: max };
}

export async function render(eng, opts) {
  const seconds = opts.seconds || 3;
  const ac = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const tr = traced(ac);
  const t0 = performance.now();
  eng.schedule(ac, { ...opts, seconds });
  const sched = performance.now() - t0;
  const t1 = performance.now();
  const buf = await ac.startRendering();
  return { buf, renderMs: performance.now() - t1, schedMs: sched, nodes: tr.count(), ...overlap(tr.src) };
}

// ---------- analysis ----------

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b] * cr - im[b] * ci;
        const xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi;
        re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

function aWeight(f) {
  const f2 = f * f;
  const ra = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));
  return ra * 10 ** (2 / 20);
}
const N = 2048;
const AW = Float64Array.from({ length: N / 2 }, (_, k) => aWeight((k * RATE) / N) ** 2);
const HANN = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
const db = (p) => (p > 0 ? 10 * Math.log10(p) : -Infinity);

// Spectral numbers over [from, to] seconds of a rendered buffer (L+R mixed).
export function analyze(buf, from = 0, to = buf.duration) {
  const L = buf.getChannelData(0);
  const R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
  const a = Math.floor(from * RATE);
  const b = Math.min(L.length, Math.floor(to * RATE));
  let peak = 0;
  let last = a;
  let sl = 0, sr = 0, slr = 0;
  for (let i = a; i < b; i++) {
    const v = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    if (v > peak) peak = v;
    if (v > 0.001) last = i; // -60 dBFS
    sl += L[i] * L[i]; sr += R[i] * R[i]; slr += L[i] * R[i];
  }
  let maxA = 0, sumA = 0, frames = 0, pw = 0, cen = 0, hi = 0, hi1k = 0;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let s = a; s + N <= b; s += N / 2) {
    for (let i = 0; i < N; i++) { re[i] = ((L[s + i] + R[s + i]) / 2) * HANN[i]; im[i] = 0; }
    fft(re, im);
    let fa = 0;
    for (let k = 1; k < N / 2; k++) {
      const p = re[k] * re[k] + im[k] * im[k];
      const f = (k * RATE) / N;
      fa += p * AW[k];
      pw += p; cen += p * f;
      if (f > 4000) hi += p;
      if (f > 1000) hi1k += p;
    }
    maxA = Math.max(maxA, fa);
    sumA += fa;
    frames++;
  }
  const norm = 2 / (N * N * 0.375); // Hann power, one-sided
  return {
    len: +((last - a) / RATE).toFixed(2),
    peakDb: +db(peak * peak).toFixed(1),
    maxA: +db(maxA * norm).toFixed(1),
    meanA: +db((sumA / Math.max(1, frames)) * norm).toFixed(1),
    centroid: Math.round(cen / (pw || 1)),
    hi4k: +((100 * hi) / (pw || 1)).toFixed(1),
    hi1k: +((100 * hi1k) / (pw || 1)).toFixed(1),
    corr: +(slr / Math.sqrt(sl * sr || 1)).toFixed(2), // 1 = mono, 0 = fully wide
  };
}

// ---------- suites ----------

const OLD_NAME = { move: 'badge', rig: 'buy' }; // what the old engine played for the new events

export async function effects(eng, names) {
  const rows = {};
  for (const name of names) {
    const r = await render(eng, { fx: [[name, 0.05]], seconds: ['halving', 'move', 'badge'].includes(name) ? 4 : 2.5 });
    rows[name] = { ...analyze(r.buf), sources: r.oneShot, maxAlive: r.maxAlive, nodes: r.nodes, buf: r.buf };
  }
  return rows;
}

export async function rooms(eng, roomNames, cardsList = [1, 8, 80]) {
  const rows = {};
  for (const room of roomNames) {
    for (const cards of cardsList) {
      const r = await render(eng, { room, cards, seconds: 12 });
      rows[`${room}/${cards}`] = { ...analyze(r.buf, 5, 12), buf: r.buf };
    }
  }
  return rows;
}

export async function music(eng, seconds = 90) {
  const r = await render(eng, { music: true, seconds });
  return { ...analyze(r.buf, 2, seconds), maxAlive: r.maxAlive, sources: r.oneShot, renderMs: Math.round(r.renderMs), buf: r.buf };
}

// Same pseudo-random effect list for both engines.
function fxList(names, seconds, every = 0.5) {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const list = [];
  for (let t = 0.5; t < seconds - 1; t += every) list.push([names[(rand() * names.length) | 0], t]);
  return list;
}

export async function bench(eng, { seconds = 60, room = 'datacenter', cards = 80, runs = 3, names } = {}) {
  const known = eng.fx();
  const fx = fxList(names, seconds).map(([n, t]) => [known.includes(n) ? n : OLD_NAME[n], t]);
  const times = [];
  let last;
  for (let i = 0; i < runs; i++) {
    last = await render(eng, { room, cards, music: true, fx, seconds });
    times.push(last.renderMs);
  }
  times.sort((a, b) => a - b);
  const ms = times[(times.length / 2) | 0];
  return {
    renderMs: Math.round(ms),
    corePct: +((100 * ms) / (seconds * 1000)).toFixed(2),
    schedMs: +last.schedMs.toFixed(1),
    maxAlive: last.maxAlive,
    persistent: last.persistent,
    oneShot: last.oneShot,
    nodes: last.nodes,
  };
}
