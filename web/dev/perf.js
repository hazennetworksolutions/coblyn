// Dev only (web/dev is not part of the site build): frame cost breakdown and stall hunting.
// Drives Scene.frame() itself (works with a hidden browser pane, where requestAnimationFrame stops),
// waits for the GPU after every frame (a 1-pixel read), and records:
//   cpu   - simulation inside frame(): gnomes, boxes, fan rotors
//   draw  - the rest of frame() on the CPU: controls, blink, render calls
//   gpu   - wait for the GPU to finish the frame
//   gap   - time the page spent on other tasks between two of our frames (timers, UI, GC)
//   heap  - JS heap after the frame (Chrome only): a drop means a garbage collection ran
// In the miner page console:
//   const pf = await import('/dev/perf.js'); await pf.run(__miner.scene, { frames: 600 })
export function stats(a) {
  const s = [...a].sort((x, y) => x - y);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  const avg = a.reduce((x, y) => x + y, 0) / a.length;
  return { avg: +avg.toFixed(2), p50: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2), p99: +q(0.99).toFixed(2), max: +s[s.length - 1].toFixed(2) };
}

export function run(scene, { frames = 600, pace = 0 } = {}) {
  const r = scene.renderer;
  // the page's own requestAnimationFrame loop (visible pane) would draw extra frames in between:
  // park it while measuring
  const ownFrame = Object.getPrototypeOf(scene).frame;
  scene.frame = () => {};
  const frame = () => ownFrame.call(scene);
  const gl = r.getContext();
  const px = new Uint8Array(4);
  // split frame() into simulation (gnomes, rotors) and the rest (controls, draw calls)
  let simMs = 0;
  const undo = ['step', 'updateRotors'].map((key) => {
    scene[key] = function (...a) {
      const t = performance.now();
      const out = Object.getPrototypeOf(scene)[key].apply(this, a);
      simMs += performance.now() - t;
      return out;
    };
    return () => delete scene[key];
  });
  r.info.autoReset = false;
  const rec = [];
  return new Promise((resolve) => {
    const ch = new MessageChannel();
    let k = 0;
    let last = performance.now();
    const t0 = last;
    ch.port1.onmessage = () => {
      const start = performance.now();
      const gap = start - last;
      r.info.reset();
      simMs = 0;
      frame();
      const mid = performance.now();
      const drawMs = mid - start - simMs;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const end = performance.now();
      rec.push({ t: start - t0, gap, cpu: simMs, draw: drawMs, gpu: end - mid, heap: performance.memory?.usedJSHeapSize ?? 0, calls: r.info.render.calls, tris: r.info.render.triangles });
      last = performance.now();
      if (++k < frames) {
        if (pace) setTimeout(() => ch.port2.postMessage(0), pace);
        else ch.port2.postMessage(0);
      } else {
        for (const u of undo) u();
        delete scene.frame;
        r.info.autoReset = true;
        resolve(summarize(rec, pace));
      }
    };
    ch.port2.postMessage(0);
  });
}

function summarize(rec, pace) {
  const total = rec.map((x) => x.cpu + x.draw + x.gpu);
  const gcs = [];
  for (let k = 1; k < rec.length; k++) {
    const d = rec[k].heap - rec[k - 1].heap;
    if (d < -256 * 1024) gcs.push({ at: +rec[k].t.toFixed(0), freedKB: Math.round(-d / 1024), gap: +rec[k].gap.toFixed(1) });
  }
  const span = (rec[rec.length - 1].t - rec[0].t) / 1000;
  let alloc = 0;
  for (let k = 1; k < rec.length; k++) alloc += Math.max(0, rec[k].heap - rec[k - 1].heap);
  const stalls = rec.filter((x) => x.gap > pace + 4).map((x) => ({ at: +x.t.toFixed(0), gap: +x.gap.toFixed(1) }));
  return {
    frames: rec.length,
    seconds: +span.toFixed(1),
    calls: rec[rec.length - 1].calls,
    tris: rec[rec.length - 1].tris,
    frame: stats(total),
    cpu: stats(rec.map((x) => x.cpu)),
    draw: stats(rec.map((x) => x.draw)),
    gpu: stats(rec.map((x) => x.gpu)),
    gap: stats(rec.map((x) => x.gap)),
    allocKBps: Math.round(alloc / 1024 / span),
    gcs,
    stalls: stalls.slice(0, 40),
  };
}

// Median GPU-synced time of one plain render (no post) of the current view, and what it costs
// without the area lights, without the environment map, and at a tiny size (fill-rate share).
export function breakdown(scene, N = 40) {
  const r = scene.renderer;
  const gl = r.getContext();
  const px = new Uint8Array(4);
  const time = () => {
    for (let k = 0; k < 4; k++) r.render(scene.scene, scene.camera);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const a = [];
    for (let k = 0; k < N; k++) {
      const t = performance.now();
      r.render(scene.scene, scene.camera);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      a.push(performance.now() - t);
    }
    a.sort((x, y) => x - y);
    return +a[N >> 1].toFixed(2);
  };
  const info = () => {
    r.info.autoReset = false;
    r.info.reset();
    r.render(scene.scene, scene.camera);
    const o = { calls: r.info.render.calls, tris: r.info.render.triangles };
    r.info.autoReset = true;
    return o;
  };
  const lights = [];
  scene.scene.traverse((o) => { if (o.isLight) lights.push(o); });
  const out = { lights: lights.map((l) => `${l.type}${l.castShadow ? '*' : ''}`).join(' '), ...info(), ms: time() };
  const rect = lights.filter((l) => l.isRectAreaLight);
  for (const l of rect) l.visible = false;
  out.noRect = time();
  for (const l of rect) l.visible = true;
  const env = scene.scene.environment;
  scene.scene.environment = null;
  out.noEnv = time();
  scene.scene.environment = env;
  scene.world.visible = false;
  out.noRoom = time();
  scene.world.visible = true;
  scene.dyn.visible = false;
  out.noRigs = time();
  scene.dyn.visible = true;
  const w = scene.canvas.clientWidth;
  const h = scene.canvas.clientHeight;
  r.setSize(128, 96, false);
  out.tiny = time();
  r.setSize(w, h, false);
  return out;
}

// "Compute the parts that never move only once": what each version of that idea would save.
// level: GFX level to measure at (0 Low … 2 High). Returns ms (median) and counts.
export async function staticIdeas(scene, level = 2, frames = 90) {
  const r = scene.renderer;
  const out = { level };
  scene.setQuality(['low', 'medium', 'high'][level]);
  for (let k = 0; k < 20; k++) scene.frame();
  const full = await run(scene, { frames });
  out.frame = full.frame.p50;
  out.calls = full.calls;
  // 1. shadow map drawn once (room build / quality change) instead of every frame
  if (r.shadowMap.enabled) {
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = true;
    const st = await run(scene, { frames });
    out.shadowOnce = st.frame.p50;
    out.shadowOnceCalls = st.calls;
    r.shadowMap.autoUpdate = true;
  }
  // 2. world matrices: what updateMatrixWorld costs a frame, and how many objects it walks
  let n = 0;
  let auto = 0;
  scene.scene.traverse((o) => { n++; if (o.matrixAutoUpdate) auto++; });
  const t0 = performance.now();
  for (let k = 0; k < 200; k++) scene.scene.updateMatrixWorld();
  out.matrixMs = +((performance.now() - t0) / 200).toFixed(3);
  out.objects = n;
  out.autoObjects = auto;
  // 3. moving parts: how many, and their share of a plain render
  const gl = r.getContext();
  const px = new Uint8Array(4);
  const time = (N = 40) => {
    for (let k = 0; k < 4; k++) r.render(scene.scene, scene.camera);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const a = [];
    for (let k = 0; k < N; k++) {
      const t = performance.now();
      r.render(scene.scene, scene.camera);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      a.push(performance.now() - t);
    }
    a.sort((x, y) => x - y);
    return +a[N >> 1].toFixed(2);
  };
  out.moving = { rotors: scene.rotors?.count ?? 0, spin: scene.spin.length, blink: scene.blink.length, gnomes: scene.gnomes.length, parcels: scene.parcels.children.length };
  out.plain = time();
  // 4. static layer cached: the frame would draw only the moving parts over a stored image
  const isMoving = (o) => o === scene.rotors || o.material === scene.mat.rgb;
  const hidden = [];
  scene.world.visible = false;
  for (const o of scene.dyn.children) if (!isMoving(o) && o.visible) { o.visible = false; hidden.push(o); }
  out.movingOnly = time();
  scene.world.visible = true;
  for (const o of hidden) o.visible = true;
  scene.setQuality('auto');
  return out;
}

// Room bench for the before/after table: default camera and an overview camera, at Low (plain render,
// GPU-synced median) and Medium / High (full frame median). Returns [draw calls, triangles, ms] each.
export async function bench(scene, overview = null, frames = 60) {
  const views = { default: () => scene.frameCamera() };
  if (overview) {
    views.overview = () => {
      scene.frameCamera();
      scene.bounds = null;
      scene.walls = null;
      scene.controls.maxDistance = 50;
      scene.camera.position.set(...overview[0]);
      scene.controls.target.set(...overview[1]);
      scene.controls.update();
    };
  }
  const out = {};
  for (const [name, cam] of Object.entries(views)) {
    const row = {};
    for (const q of ['low', 'medium', 'high']) {
      scene.setQuality(q);
      cam();
      for (let k = 0; k < 15; k++) scene.frame();
      if (q === 'low') {
        const b = breakdown(scene, 30);
        row.low = [b.calls, b.tris, b.ms];
      } else {
        const r = await run(scene, { frames });
        row[q] = [r.calls, r.tris, r.frame.p50];
      }
    }
    out[name] = row;
  }
  scene.setQuality('auto');
  scene.frameCamera();
  return out;
}
