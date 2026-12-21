// Mining facility: realistic 3D scene (three.js, PBR, environment reflections; shadows and bloom on desktop).
// Hardware models live in models.js; this file has the rooms, props, lights and the render loop.
// Cards and rigs are drawn with InstancedMesh: even 80 cards in the data center cost a few dozen
// draw calls. There are no model files; everything is generated in code with canvas textures.
import * as THREE from './vendor/three/three.module.js';
import { OrbitControls } from './vendor/three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from './vendor/three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from './vendor/three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from './vendor/three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from './vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from './vendor/three/addons/utils/BufferGeometryUtils.js';
import { ROOMS, card } from './economy.js?v=4';
import { makeMaterials, gpuModel, rigModel, cableGeometry } from './models.js?v=7';
import { Gnome, figurine, makeParcel, setCardboard } from './gnome.js?v=4';
import { Props } from './props.js?v=12';
import { FarmScreen, FarmBoard } from './screen.js?v=3';

const MOBILE = matchMedia('(max-width: 760px)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
RectAreaLightUniformsLib.init();

// ---------- graphics quality ----------
// Levels, cheapest first. Measured on an Apple M2 in the data center (80 cards, 968×693 canvas): pixel
// ratio 2 with every effect 57 ms a frame, 1.5 → 40 ms, 1 → 27 ms, 1 without GTAO 19.5 ms, 1 with no
// post-processing 15.7 ms. Auto starts at the device's default and steps down while frames are slow.
// area: rectangle area lights (soft window and ceiling panels). Without post-processing they are the
// most expensive part of a frame, since every pixel evaluates every area light, yet they add little
// light (measured on an M2, Low, plain render: data center 4 panels 11.5 → 3.8 ms for 2 % of the
// brightness; arctic hall 14.2 → 4.1 ms for 4 %; bedroom window 2.2 → 1.7 ms, none in the default
// view). Low leaves them out; Medium too (arctic hall at Medium 46.4 → 15.7 ms a frame, the user's
// choice 2026-11-23). High keeps only the window lights ('window'): the ceiling panels cost the most
// and showed no visible difference side by side (full arctic hall, High, pixel ratio 1.5:
// 38.6–43.6 → 23.9–27.1 ms; the user's choice 2026-11-23).
export const GFX_LEVELS = [
// GTAO (ambient occlusion) was on High until 0.6.64: its noisy, denoised occlusion blurred the thin rig frames
// and card edges, so High looked softer than Medium (the user's call 2026-12-06: off, High = sharper Medium).
  { name: 'Low', pr: MOBILE ? 1.25 : 1, shadows: false, bloom: false, area: false },
  { name: 'Medium', pr: 1.25, shadows: true, bloom: true, area: false },
  { name: 'High', pr: 1.5, shadows: true, bloom: true, area: 'window' },
];
export const GFX_MODES = ['auto', 'high', 'medium', 'low'];
const GFX_FIXED = { high: 2, medium: 1, low: 0 };
const GFX_KEY = 'coblyn:gfx';
const GFX_DEFAULT = MOBILE ? 0 : 2;
const SLOW_MS = 24; // a measured window slower than this (about 42 FPS) drops one level in auto
const IDLE_MS = 4000; // no input for this long: render every other frame (fans keep turning)
const LIGHTS_KEY = 'coblyn:lights';
function loadGfx() {
  try {
    const s = JSON.parse(localStorage.getItem(GFX_KEY) || '{}') || {};
    return { mode: GFX_MODES.includes(s.mode) ? s.mode : 'auto', auto: Number.isInteger(s.auto) ? s.auto : null };
  } catch {
    return { mode: 'auto', auto: null };
  }
}

// ---------- canvas textures ----------
function canvasTex(w, h, draw, repeat = [1, 1], srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function speckle(g, w, h, n, a) {
  for (let i = 0; i < n; i++) {
    const v = Math.random() * 255;
    g.fillStyle = `rgba(${v},${v},${v},${a})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}
const T = {
  wood: () => canvasTex(1024, 1024, (g, w, h) => {
    const rows = 10;
    for (let r = 0; r < rows; r++) {
      for (let seg = 0; seg < 3; seg++) {
        const base = 128 + Math.random() * 34;
        const x0 = ((seg + (r % 3) * 0.33) % 3) * (w / 3);
        g.fillStyle = `rgb(${base + 38},${base + 4},${base - 34})`;
        g.fillRect(x0 - w / 3, (r * h) / rows, w, h / rows);
      }
      for (let k = 0; k < 70; k++) {
        g.strokeStyle = `rgba(70,40,15,${0.04 + Math.random() * 0.08})`;
        g.lineWidth = 1 + Math.random() * 1.5;
        const y = (r * h) / rows + Math.random() * (h / rows);
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(w / 3, y + 3, (2 * w) / 3, y - 3, w, y + Math.random() * 3);
        g.stroke();
      }
      g.fillStyle = 'rgba(25,14,6,0.7)';
      g.fillRect(0, (r * h) / rows, w, 2);
      g.fillRect(((r * 3) % 7) * (w / 7), (r * h) / rows, 2, h / rows);
    }
  }, [2.2, 2.2]),
  concrete: () => canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#86878a';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 90000, 0.05);
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = 20 + Math.random() * 120;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, `rgba(30,28,25,${0.08 + Math.random() * 0.12})`);
      grd.addColorStop(1, 'rgba(30,28,25,0)');
      g.fillStyle = grd;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.strokeStyle = 'rgba(40,40,40,0.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(w / 2, 0);
    g.lineTo(w / 2, h);
    g.moveTo(0, h / 2);
    g.lineTo(w, h / 2);
    g.stroke();
  }, [2, 2]),
  epoxy: () => canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#5e666e';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 40000, 0.04);
    g.strokeStyle = '#d9a032';
    g.lineWidth = 18;
    g.strokeRect(40, 40, w - 80, h - 80);
    g.setLineDash([40, 30]);
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(w / 2, 40);
    g.lineTo(w / 2, h - 40);
    g.stroke();
  }, [1.5, 1.5]),
  raised: () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#b5b9be';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 8000, 0.04);
    g.fillStyle = 'rgba(60,64,70,0.55)';
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
      g.beginPath();
      g.arc(24 + i * 30, 24 + j * 30, 7, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = '#5e646b';
    g.lineWidth = 6;
    g.strokeRect(0, 0, w, h);
  }, [11, 8]),
  plaster: (c) => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = c;
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 20000, 0.035);
  }, [4, 2]),
  blocks: () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#9a9c9e';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 30000, 0.05);
    g.strokeStyle = 'rgba(60,60,60,0.6)';
    g.lineWidth = 4;
    for (let y = 0; y <= h; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
      for (let x = (y / 64) % 2 ? 0 : 64; x <= w; x += 128) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 64);
        g.stroke();
      }
    }
  }, [5, 2.5]),
  peg: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#a07c55';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a2b1c';
    for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) {
      g.beginPath();
      g.arc(x, y, 2.5, 0, Math.PI * 2);
      g.fill();
    }
  }, [2, 1]),
  rug: () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#3c4a5c';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9b48a';
    g.lineWidth = 10;
    g.strokeRect(30, 30, w - 60, h - 60);
    g.lineWidth = 4;
    g.strokeRect(60, 60, w - 120, h - 120);
    speckle(g, w, h, 30000, 0.06);
  }),
  skyWinter: () => canvasTex(256, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#2b3a55');
    grd.addColorStop(0.65, '#8fa4c2');
    grd.addColorStop(1, '#eef3f8');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(40,46,58,0.9)';
    for (let i = 0; i < 9; i++) g.fillRect(i * 30 + 4, h - 60 - (i % 3) * 25, 22, 60 + (i % 3) * 25);
    g.fillStyle = '#f4f7fb';
    for (let i = 0; i < 9; i++) g.fillRect(i * 30 + 4, h - 64 - (i % 3) * 25, 22, 6);
    g.fillRect(0, h - 26, w, 26);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 160; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }),
  sky: () => canvasTex(256, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#5b7fae');
    grd.addColorStop(0.7, '#c9b79c');
    grd.addColorStop(1, '#7c6a58');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(40,46,58,0.9)';
    for (let i = 0; i < 9; i++) {
      const bw = 18 + Math.random() * 30;
      const bh = 40 + Math.random() * 90;
      g.fillRect(i * 30 + Math.random() * 10, h - bh, bw, bh);
    }
  }),
  screen: () => canvasTex(512, 300, (g, w, h) => {
    g.fillStyle = '#0d1117';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6fbf8e';
    g.lineWidth = 3;
    g.beginPath();
    for (let x = 0; x <= w - 40; x += 8) {
      const y = h * 0.75 - (x / w) * h * 0.45 + Math.sin(x * 0.07) * 10 + Math.random() * 6;
      if (x === 0) g.moveTo(20 + x, y);
      else g.lineTo(20 + x, y);
    }
    g.stroke();
    g.fillStyle = '#ede7db';
    g.font = '600 26px monospace';
    g.fillText('HASHRATE', 22, 36);
    g.fillStyle = '#f2a23a';
    g.fillText('BLK', w - 80, 36);
  }),
  // Code poster: a Gno realm snippet.
  code: () => canvasTex(360, 480, (g, w, h) => {
    g.fillStyle = '#16191d';
    g.fillRect(0, 0, w, h);
    g.font = '600 16px monospace';
    const lines = [
      ['#c792ea', 'package miner'],
      ['', ''],
      ['#c792ea', 'import "chain/runtime"'],
      ['', ''],
      ['#82aaff', 'func Mine(cur realm) {'],
      ['#ede7db', '  h := hashrate(cur)'],
      ['#ede7db', '  reward(h)'],
      ['#82aaff', '}'],
      ['', ''],
      ['#82aaff', 'func Render(path string)'],
      ['#82aaff', '  string {'],
      ['#c3e88d', '  return "# GPU gnomes'],
      ['#c3e88d', '    at work"'],
      ['#82aaff', '}'],
    ];
    lines.forEach(([c, t], k) => {
      g.fillStyle = c || '#ede7db';
      g.fillText(t, 22, 44 + k * 28);
    });
    g.fillStyle = '#f2a23a';
    g.font = '700 22px sans-serif';
    g.fillText('WRITE A REALM', 22, h - 28);
  }),
  label: (txt) => canvasTex(320, 56, (g, w, h) => {
    g.fillStyle = '#1b1e22';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f2a23a';
    g.lineWidth = 3;
    g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#f2a23a';
    g.font = '700 28px monospace';
    g.fillText(txt, 14, 38);
  }),
  poster: () => canvasTex(256, 360, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#1f2a3a');
    grd.addColorStop(1, '#e09a45');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#121820';
    g.beginPath();
    g.moveTo(0, h);
    g.lineTo(w * 0.35, h * 0.55);
    g.lineTo(w * 0.55, h * 0.72);
    g.lineTo(w * 0.8, h * 0.45);
    g.lineTo(w, h * 0.65);
    g.lineTo(w, h);
    g.fill();
  }),
  cabinet: () => canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#121418';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#05060a';
    for (let y = 12; y < h - 12; y += 8) for (let x = 12 + ((y / 8) % 2) * 4; x < w - 12; x += 8) g.fillRect(x, y, 4, 4);
    g.fillStyle = '#2b3036';
    g.fillRect(w - 26, h / 2 - 40, 10, 80);
  }),
  // container: painted corrugated steel (vertical ribs)
  corrugated: () => canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#c9cdc6';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) {
      const grd = g.createLinearGradient(x, 0, x + 32, 0);
      grd.addColorStop(0, 'rgba(0,0,0,0.18)');
      grd.addColorStop(0.3, 'rgba(255,255,255,0.10)');
      grd.addColorStop(0.55, 'rgba(255,255,255,0.18)');
      grd.addColorStop(0.8, 'rgba(0,0,0,0.12)');
      grd.addColorStop(1, 'rgba(0,0,0,0.22)');
      g.fillStyle = grd;
      g.fillRect(x, 0, 32, h);
    }
    speckle(g, w, h, 6000, 0.05);
    g.fillStyle = 'rgba(120,70,30,0.25)';
    for (let i = 0; i < 40; i++) g.fillRect(Math.random() * w, h - Math.random() * 30, 2 + Math.random() * 4, 4 + Math.random() * 20);
  }, [10, 1]),
  // container floor: marine plywood with bolt rows
  plywood: () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#8a6a45';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 20000, 0.05);
    g.strokeStyle = 'rgba(60,40,20,0.25)';
    for (let i = 0; i < 60; i++) {
      g.lineWidth = 1 + Math.random() * 2;
      const y = Math.random() * h;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + 10, w * 0.6, y - 10, w, y + 4);
      g.stroke();
    }
    g.fillStyle = 'rgba(30,20,10,0.6)';
    g.fillRect(0, h / 2 - 2, w, 4);
    g.fillStyle = '#3a3a3a';
    for (let x = 16; x < w; x += 64) for (const y of [20, h / 2 + 20]) g.fillRect(x, y, 6, 6);
  }, [5, 2]),
  // arctic hall: insulated white sandwich panels
  panels: () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#dfe4e8';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 8000, 0.03);
    g.fillStyle = 'rgba(90,100,110,0.35)';
    for (let x = 0; x < w; x += 128) g.fillRect(x, 0, 3, h);
    g.fillStyle = 'rgba(255,255,255,0.4)';
    for (let x = 4; x < w; x += 128) g.fillRect(x, 0, 2, h);
    for (let y = 0; y < h; y += 16) {
      g.fillStyle = 'rgba(0,0,0,0.025)';
      g.fillRect(0, y, w, 8);
    }
  }, [6, 1]),
  // arctic view: night sky with aurora, snowy mountains, a lit hydro dam
  aurora: () => canvasTex(1024, 512, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#050a1c');
    sky.addColorStop(0.6, '#0d2238');
    sky.addColorStop(1, '#1b3348');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.7})`;
      g.fillRect(Math.random() * w, Math.random() * h * 0.6, 1.5, 1.5);
    }
    g.globalCompositeOperation = 'lighter';
    for (const [c, y0, amp] of [['rgba(80,255,170,0.10)', 0.22, 40], ['rgba(60,220,200,0.08)', 0.3, 55], ['rgba(170,110,255,0.05)', 0.16, 30]]) {
      for (let k = 0; k < 26; k++) {
        g.strokeStyle = c;
        g.lineWidth = 8 + k;
        g.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const y = h * y0 + Math.sin(x / 120 + k * 0.08) * amp + Math.sin(x / 47) * 8 + k * 2.2;
          if (x === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
    }
    g.globalCompositeOperation = 'source-over';
    const ridge = (base, amp, col, seed) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) g.lineTo(x, h * base - Math.abs(Math.sin(x / (90 + seed) + seed)) * amp - Math.sin(x / 31 + seed) * 6);
      g.lineTo(w, h);
      g.fill();
    };
    ridge(0.72, 110, '#9fb3c6', 1);
    ridge(0.8, 70, '#d9e4ee', 3);
    // dam wall with lights and the river below
    g.fillStyle = '#5d6b78';
    g.fillRect(w * 0.55, h * 0.74, w * 0.3, h * 0.08);
    g.fillStyle = '#ffd98a';
    for (let x = w * 0.56; x < w * 0.84; x += 18) g.fillRect(x, h * 0.75, 4, 3);
    g.fillStyle = '#eef3f7';
    g.fillRect(0, h * 0.82, w, h * 0.18);
    g.fillStyle = '#2a4258';
    g.fillRect(w * 0.6, h * 0.82, w * 0.12, h * 0.18);
  }),
  cardboard: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b08a5a';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 6000, 0.06);
    g.fillStyle = 'rgba(80,60,30,0.5)';
    g.fillRect(0, h / 2 - 10, w, 20);
    g.fillStyle = '#222';
    g.font = '700 22px monospace';
    g.fillText('FRAGILE', 20, 40);
  }),
};

// Hazen Network Solutions logo (the user's own company): used on signs and stickers.
// The texture is redrawn once the image has loaded.
const LOGO = new Image();
LOGO.src = new URL('./assets/hazen-logo-256.png', import.meta.url).href;
function logoTex(w, h, draw) {
  const tex = canvasTex(w, h, (g) => draw(g, w, h, null));
  const redraw = () => {
    const g = tex.image.getContext('2d');
    g.clearRect(0, 0, w, h);
    draw(g, w, h, LOGO);
    tex.needsUpdate = true;
  };
  if (LOGO.complete && LOGO.naturalWidth) redraw();
  else LOGO.addEventListener('load', redraw, { once: true });
  return tex;
}
// Small logo decal (transparent background).
const hazenDecal = () => logoTex(256, 256, (g, w, h, img) => {
  if (img) g.drawImage(img, 0, 0, w, h);
});

// Wall mural: our own flat gnome emblem (pointed hat, beard) with a Gno flavour. It is an
// original drawing, not the official Gno.land logo.
function gnomeMural(label) {
  return canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cx = w / 2;
    // disc and ring
    g.beginPath();
    g.arc(cx, 250, 220, 0, Math.PI * 2);
    g.fillStyle = '#1d2733';
    g.fill();
    g.lineWidth = 12;
    g.strokeStyle = '#f2a23a';
    g.stroke();
    // hat: tall cone with the tip bent to the right
    g.beginPath();
    g.moveTo(cx - 108, 236);
    g.quadraticCurveTo(cx - 40, 120, cx + 10, 58);
    g.quadraticCurveTo(cx + 70, 70, cx + 112, 112);
    g.quadraticCurveTo(cx + 60, 110, cx + 48, 130);
    g.quadraticCurveTo(cx + 80, 180, cx + 108, 236);
    g.closePath();
    g.fillStyle = '#ef5b57';
    g.fill();
    // face, then the hat band over the forehead (the hat sits on the head)
    g.beginPath();
    g.arc(cx, 292, 62, 0, Math.PI * 2);
    g.fillStyle = '#e8b796';
    g.fill();
    g.fillStyle = '#ede7db';
    g.beginPath();
    g.roundRect(cx - 118, 226, 236, 30, 12);
    g.fill();
    // beard
    g.beginPath();
    g.moveTo(cx - 92, 286);
    g.quadraticCurveTo(cx - 96, 380, cx, 430);
    g.quadraticCurveTo(cx + 96, 380, cx + 92, 286);
    g.quadraticCurveTo(cx + 46, 322, cx, 316);
    g.quadraticCurveTo(cx - 46, 322, cx - 92, 286);
    g.fillStyle = '#ede7db';
    g.fill();
    // eyes and nose
    g.fillStyle = '#16191d';
    for (const dx of [-24, 24]) {
      g.beginPath();
      g.arc(cx + dx, 280, 7, 0, Math.PI * 2);
      g.fill();
    }
    g.beginPath();
    g.arc(cx, 306, 17, 0, Math.PI * 2);
    g.fillStyle = '#d98a7a';
    g.fill();
    // a tiny wrench crossing the disc edge
    g.save();
    g.translate(cx + 150, 360);
    g.rotate(-0.7);
    g.fillStyle = '#9aa4ae';
    g.fillRect(-8, -60, 16, 90);
    g.beginPath();
    g.arc(0, -66, 20, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1d2733';
    g.fillRect(-7, -92, 14, 26);
    g.restore();
    if (label) {
      g.fillStyle = '#f2a23a';
      g.font = '700 30px "Barlow Condensed", Arial, sans-serif';
      g.textAlign = 'center';
      g.fillText(label, cx, 500);
    }
  });
}

// Each room, by its permanent key in the economy (ROOMS[i].key): size (m), floor, wall, lighting.
const LOOKS = {
  bedroom: { w: 4.4, d: 3.8, h: 2.7, floor: 'wood', wall: () => T.plaster('#cdbda8'), exposure: 0.95 },
  garage: { w: 6.6, d: 5.2, h: 3.0, floor: 'concrete', wall: () => T.blocks(), exposure: 0.95 },
  container: { w: 6.2, d: 2.4, h: 2.4, floor: 'plywood', wall: () => T.corrugated(), exposure: 0.95 },
  warehouse: { w: 10, d: 7.5, h: 4.4, floor: 'epoxy', wall: () => T.plaster('#7d848a'), exposure: 0.9 },
  datacenter: { w: 13, d: 9, h: 4.0, floor: 'raised', wall: () => T.plaster('#3d434b'), exposure: 0.9 },
  arctic: { w: 15, d: 10, h: 5.2, floor: 'concrete', wall: () => T.panels(), exposure: 0.95 },
};
// Room layout: rig racks (rigs per row, levels, first level height, x offset, distance from the back
// wall or a fixed z), gnome count and size, box dock (x from the rack's right end, z from the rack's
// z), winter tree height, the function that builds the room, rack beam colour.
const LAYOUTS = {
  bedroom: { gnomes: 1, tree: 1.0, build: 'bedroom' },
  garage: { rig: { per: 3, lv: 1, y0: 0.62, x: -0.5 }, gnomes: 1, gScale: 0.62, dock: [-0.05, 0.95], tree: 1.4, treeAt: [1.75, -0.7], build: 'garage' },
  container: { rig: { per: 4, lv: 1, y0: 0.55, x: 0.25, back: 0.5 }, gnomes: 2, gScale: 0.58, dock: [-0.1, 0.95], tree: 0.9, treeAt: [1.0, 0.75], build: 'container' },
  warehouse: { rig: { per: 3, lv: 2, y0: 0.42 }, gnomes: 2, gScale: 0.72, dock: [-0.2, 1.3], tree: 1.6, treeAt: [2.6, -1.85], build: 'depot', beam: 'orange' },
  datacenter: { rig: { per: 5, lv: 2, y0: 0.42, z: -0.6 }, gnomes: 3, gScale: 0.78, dock: [-0.3, 1.4], tree: 1.7, treeAt: [3.65, -0.65], build: 'datacenter' },
  arctic: { rig: { per: 7, lv: 2, y0: 0.42, back: 1.3 }, gnomes: 3, gScale: 0.8, dock: [-0.3, 1.5], tree: 1.8, treeAt: [4.85, -3.2], build: 'arctic' },
};
// Trophy shelf on a wall of each room (x, y, z of the shelf's back edge centre, y rotation, scale).
const TROPHY_AT = {
  bedroom: { x: -1.5, y: 1.2, z: -1.9, s: 0.75 },
  garage: { x: -1.54, y: 1.8, z: -2.6 },
  container: { x: -2.55, y: 1.2, z: -1.2, s: 0.85 },
  warehouse: { x: 0.1, y: 2.12, z: -3.75, s: 1.3 }, // above the rack tops (2.03 m), so it is not hidden behind the rigs
  datacenter: { x: -1.04, y: 2.5, z: -4.5 },
  arctic: { x: -0.7, y: 1.6, z: -5.0, s: 1.8 },
};
const LOOK = ROOMS.map((r) => LOOKS[r.key]);
const LAY = ROOMS.map((r) => LAYOUTS[r.key]);

export class Scene {
  constructor(canvas, onPick) {
    this.canvas = canvas;
    this.onPick = onPick;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    // The shadow map is drawn only when something that casts changes (room build, new cards, quality):
    // everything that moves (gnomes, boxes, fan blades) casts no shadow. Arctic hall, 112 cards,
    // Medium on an M2: 18.6–19.4 → 12.0–12.2 ms a frame.
    r.shadowMap.autoUpdate = false;
    this.gfx = loadGfx();
    // auto: last session's level, with one step up allowed (a slow start, e.g. a busy machine, is not final)
    this.level = this.gfx.mode === 'auto' ? Math.min(GFX_DEFAULT, (this.gfx.auto ?? GFX_DEFAULT) + 1) : GFX_FIXED[this.gfx.mode];
    this.applyLevel(false);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;
    this.scene.background = new THREE.Color(0x0b0d10);

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    // orbit (left drag / one finger), pan (right drag / two fingers), zoom toward the cursor; the
    // target stays near the rigs and the camera inside the room (frame() clamps both)
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.panSpeed = 0.8;
    this.controls.zoomToCursor = true;
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = 1.36;
    this.controls.addEventListener('start', () => { this.fly = null; });
    this.fly = null;

    this.mat = makeMaterials();
    const S = (o) => new THREE.MeshStandardMaterial(o);
    Object.assign(this.mat, {
      wood: S({ color: 0x9a7552, roughness: 0.55 }),
      woodDark: S({ color: 0x5b4330, roughness: 0.6 }),
      steel: S({ color: 0x3d434a, metalness: 0.85, roughness: 0.45 }),
      orange: S({ color: 0xd9692a, metalness: 0.5, roughness: 0.5 }),
      white: S({ color: 0xe9e6df, roughness: 0.6 }),
      fabric: S({ color: 0x4d5f78, roughness: 0.95 }),
      fabric2: S({ color: 0xd8cfc0, roughness: 0.95 }),
      black: S({ color: 0x15171a, roughness: 0.55, metalness: 0.3 }),
      red: S({ color: 0xb3261e, roughness: 0.45, metalness: 0.2 }),
      glow: (c, i = 1.2) => S({ color: c, emissive: c, emissiveIntensity: i }),
      select: new THREE.LineBasicMaterial({ color: 0xf2a23a }),
    });

    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.dyn = new THREE.Group();
    this.scene.add(this.dyn);
    this.spin = []; // {obj, axis, speed}
    this.blink = []; // blinking LEDs
    this.rotors = null;
    this.roomIndex = -1;
    // gnome crew: technician (blue), courier with the hand truck (orange), second technician (green)
    this.gnomePool = [{ tunic: 0x2f5d8a }, { tunic: 0xd9692a, beard: 0xd8d2c8 }, { tunic: 0x3f7a4a, beard: 0xe6dccb }].map((o) => new Gnome(o));
    this.gnomes = [];
    setCardboard(T.cardboard());
    this.parcels = new THREE.Group(); // boxes waiting at the dock or next to a rig
    this.scene.add(this.parcels);
    this.pending = new Map(); // card id -> latest reveal time (cards still in their box)
    this.lastData = null;
    this.labelTex = new Map();
    this.cableCache = new Map();
    this.sfx = () => {}; // set by the app: one-shot sounds for things that happen in the scene
    // geometries and materials shared by every rebuild of the hardware (no per-update allocations)
    this.shared = {
      led: new THREE.BoxGeometry(0.008, 0.004, 0.004),
      oc: new THREE.BoxGeometry(0.008, 0.004, 0.006),
      sticker: new THREE.PlaneGeometry(0.04, 0.04),
      label: new THREE.PlaneGeometry(0.2, 0.035),
      labelMat: new Map(),
    };
    const decal = hazenDecal();
    this.mat.hazenDecal = new THREE.MeshStandardMaterial({ map: decal, transparent: true, roughness: 0.5, depthWrite: false });
    // the live farm monitor (screen.js): one texture on every screen in every room
    this.farmScreen = new FarmScreen();
    const st = this.farmScreen.texture;
    this.mat.screen = new THREE.MeshStandardMaterial({ map: st, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: 0.4, roughness: 0.3 });
    this.screenMesh = null; // the bedroom monitor's screen: hover and click
    this.farmBoard = new FarmBoard(); // the garage whiteboard: the farm's log in marker
    this.mat.board = new THREE.MeshStandardMaterial({ map: this.farmBoard.texture, roughness: 0.4 });
    this.screenFocus = null; // camera position of the monitor close-up
    // room lights on or off (the light switch): off leaves the rigs, screens and string lights glowing
    this.lightsOn = (() => { try { return (localStorage.getItem(LIGHTS_KEY) ?? localStorage.getItem('coblyn.lights')) !== 'off'; } catch { return true; } })(); // coblyn.lights: the key of 0.6.87
    this.pickMap = [];
    this.props = new Props(this);
    this.batched = []; // merged geometries of the current room (disposed on a rebuild)

    this.applyLevel(false); // builds the post-processing chain if the level uses it

    this.raycaster = new THREE.Raycaster();
    let down = null;
    canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      // the bedroom monitor: the first click brings the camera to it, the next one opens the chain section
      const sh = this.screenHit(e.clientX, e.clientY);
      const ch = sh && this.hitAt(e.clientX, e.clientY);
      if (sh && (!ch || sh.distance < ch.distance)) {
        // still on the screen (the player has not orbited away since the close-up)
        if (this.screenFocus && !this.fly && this.camera.position.distanceTo(this.screenFocus) < 0.08) this.onScreen?.();
        else this.focusScreen();
        return;
      }
      this.pick(e.clientX, e.clientY);
    });
    // hover on the monitor: pointer cursor and a brighter screen (mouse only; throttled to one raycast a frame)
    let hoverAt = null;
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (!hoverAt) requestAnimationFrame(() => {
        const on = !!this.screenHit(hoverAt[0], hoverAt[1]);
        if (on !== this.screenHover) {
          this.screenHover = on;
          canvas.style.cursor = on ? 'pointer' : '';
        }
        hoverAt = null;
      });
      hoverAt = [e.clientX, e.clientY];
    });
    // double click / double tap: fly to the rig under the pointer, or back to the whole room
    canvas.addEventListener('dblclick', (e) => {
      if (this.screenHit(e.clientX, e.clientY)) return; // the monitor has its own clicks
      const hit = this.hitAt(e.clientX, e.clientY);
      if (hit) this.focusRig(this.rigNear(hit.point));
      else this.resetView();
    });
    window.addEventListener('resize', () => this.resize());
    this.clock = new THREE.Clock();
    this.time = 0;
    this.resize();
    // Frame pacing: every frame while the player interacts, every other frame when idle. Auto quality
    // measures the frame interval only while rendering every frame, after a settle time.
    this.lastInput = performance.now();
    for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart']) {
      addEventListener(ev, () => { this.lastInput = performance.now(); }, { passive: true });
    }
    this.controls.addEventListener('change', () => { this.lastInput = performance.now(); });
    this.settleUntil = performance.now() + 2500;
    this.meter = { last: 0, sum: 0, n: 0 };
    this.measured = false;
    let odd = false;
    const loop = (now) => {
      requestAnimationFrame(loop);
      if (document.hidden) { this.meter.last = 0; return; }
      // idle only once a full measuring window has run at this level (auto must see real frame times)
      const idle = this.measured && now - this.lastInput > IDLE_MS;
      odd = !odd;
      if (idle && odd) { this.meter.last = 0; return; }
      this.frame();
      if (!idle) this.measure(now);
      else this.meter.last = 0;
    };
    requestAnimationFrame(loop);
  }

  // ---------- graphics quality ----------
  get quality() {
    return { mode: this.gfx.mode, level: this.level, name: GFX_LEVELS[this.level].name };
  }
  setQuality(mode) {
    if (!GFX_MODES.includes(mode)) return;
    this.gfx.mode = mode;
    this.level = mode === 'auto' ? GFX_DEFAULT : GFX_FIXED[mode];
    this.saveGfx();
    this.applyLevel(true);
  }
  saveGfx() {
    try { localStorage.setItem(GFX_KEY, JSON.stringify(this.gfx)); } catch { /* storage unavailable */ }
  }
  applyLevel(live) {
    const L = GFX_LEVELS[this.level];
    const r = this.renderer;
    const pr = Math.min(window.devicePixelRatio || 1, L.pr);
    r.setPixelRatio(pr);
    const shadows = L.shadows && !MOBILE;
    r.shadowMap.needsUpdate = true;
    if (r.shadowMap.enabled !== shadows) {
      r.shadowMap.enabled = shadows;
      // materials compiled with (or without) shadow maps must recompile
      if (live) this.scene.traverse((o) => { for (const m of [].concat(o.material || [])) m.needsUpdate = true; });
    }
    const post = L.bloom;
    if (post && !this.composer && this.camera) {
      const target = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType });
      this.composer = new EffectComposer(r, target);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.28, 0.35, 0.9);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }
    this.usePost = post && !!this.composer;
    this.applyArea();
    if (this.composer) {
      this.bloom.enabled = L.bloom;
      this.composer.setPixelRatio(pr);
    }
    if (live) {
      this.resize();
      this.settleUntil = performance.now() + 2500; // shaders recompile: do not judge the next frames
      if (this.meter) this.meter = { last: 0, sum: 0, n: 0 };
      this.measured = false;
      this.onQuality?.(this.quality);
    }
  }
  // Area lights on Medium / High only (the light count changes: shaders recompile).
  applyArea() {
    const on = GFX_LEVELS[this.level].area;
    for (const a of this.areaLights ?? []) a.visible = on === true || (on === 'window' && a.userData.window);
  }
  // Auto: average the frame interval over 60 frames; slower than SLOW_MS drops one level.
  measure(now) {
    const m = this.meter;
    if (now < this.settleUntil) { m.last = 0; return; }
    if (m.last) {
      const d = now - m.last;
      if (d < 250) { m.sum += d; m.n++; } // a longer gap is a stall (tab switch, GC), not the GPU
    }
    m.last = now;
    if (m.n < 60) return;
    const avg = m.sum / m.n;
    m.sum = 0;
    m.n = 0;
    this.lastFrameMs = avg;
    this.measured = true;
    if (this.gfx.mode !== 'auto') return;
    if (avg > SLOW_MS && this.level > 0) {
      this.level--;
      this.gfx.auto = this.level;
      this.saveGfx();
      this.applyLevel(true);
    } else if (this.gfx.auto !== this.level) {
      this.gfx.auto = this.level;
      this.saveGfx();
    }
  }

  resize() {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setSize(w, h);
      this.bloom.setSize(w, h);
    }
    this.settleUntil = performance.now() + 1500;
    if (this.roomIndex >= 0) this.frameCamera();
  }

  // ---------- layout ----------
  rigSpots(i) {
    const L = LOOK[i];
    const n = ROOMS[i].slots;
    const rw = rigModel(n).W;
    const spots = [];
    if (i === 0) return [{ x: -0.75, y: 0.765, z: -L.d / 2 + 0.42, lv: 0, row: 0 }];
    const cfg = LAY[i].rig;
    const pitch = rw + 0.22;
    const z = cfg.z ?? -L.d / 2 + (cfg.back ?? 0.55);
    let k = 0;
    for (let lv = 0; lv < cfg.lv; lv++) {
      for (let c = 0; c < cfg.per; c++) {
        if (k++ >= ROOMS[i].rigs) break;
        spots.push({ x: (c - (cfg.per - 1) / 2) * pitch + (cfg.x ?? 0), y: cfg.y0 + lv * 0.78, z, lv, row: z });
      }
    }
    return spots;
  }

  frameCamera() {
    const i = this.roomIndex;
    const spots = this.rigSpots(i);
    const xs = spots.map((s) => s.x);
    const ys = spots.map((s) => s.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2 + 0.22;
    const cz = spots[0].z + 0.05;
    const spread = Math.max(1.0, Math.max(...xs) - Math.min(...xs) + rigModel(ROOMS[i].slots).W + 0.4);
    const portrait = this.camera.aspect < 1;
    const fit = spread / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * Math.min(1.6, this.camera.aspect));
    const close = /close/.test(location.hash) ? 0.28 : 1;
    // bedroom: the whole desk corner (rig, cork board, router, the half-built rig on the floor), not just the rig
    const wide = i === 0 ? { x: 0.5, y: -0.05, z: 0.2, k: 1.5 } : { x: 0, y: 0, z: 0, k: 1 };
    const dist = (fit * (portrait ? 1.25 : i === 0 ? 1.15 : 1.25) + 0.8) * close * wide.k;
    const dir = new THREE.Vector3(0.5, 0.38, 0.78).normalize();
    this.controls.target.set(cx + wide.x, cy + wide.y, cz + wide.z);
    this.camera.position.copy(this.controls.target).addScaledVector(dir, dist);
    this.controls.minDistance = 0.45;
    this.controls.maxDistance = Math.max(dist * 1.6, 3);
    this.controls.minAzimuthAngle = -0.6;
    this.controls.maxAzimuthAngle = 1.45;
    // panning keeps the target around the rigs; the camera stays in front of the two walls
    const L = LOOK[i];
    const rw = rigModel(ROOMS[i].slots).W;
    const top = Math.max(...ys) + 0.9;
    this.bounds = i === 0
      ? { x0: -1.6, x1: 1.6, y0: 0.5, y1: 1.9, z0: -L.d / 2 + 0.2, z1: 0.6 }
      : { x0: Math.min(...xs) - rw / 2 - 0.4, x1: Math.max(...xs) + rw / 2 + 0.6, y0: 0.2, y1: top, z0: cz - 0.4, z1: cz + 1.6 };
    this.walls = { x: -L.w / 2 + 0.15, z: -L.d / 2 + 0.15, y0: 0.15 }; // no ceiling is drawn: no upper limit
    this.home = { p: this.camera.position.clone(), t: this.controls.target.clone() };
    // test hook: #cam=px,py,pz,tx,ty,tz places the camera exactly (close-up screenshots)
    const cam = location.hash.match(/cam=([-\d.,]+)/);
    if (cam) {
      const v = cam[1].split(',').map(Number);
      this.controls.minDistance = 0.05;
      this.controls.minAzimuthAngle = -Infinity;
      this.controls.maxAzimuthAngle = Infinity;
      this.camera.position.set(v[0], v[1], v[2]);
      this.controls.target.set(v[3], v[4], v[5]);
      this.bounds = null;
      this.walls = null;
    }
    this.fly = null;
    this.controls.update();
  }

  // Keep the orbit target near the rigs and the camera inside the room (never behind a wall).
  clampView() {
    const t = this.controls.target;
    const c = this.camera.position;
    const b = this.bounds;
    let moved = false;
    if (b) {
      const tx = THREE.MathUtils.clamp(t.x, b.x0, b.x1);
      const ty = THREE.MathUtils.clamp(t.y, b.y0, b.y1);
      const tz = THREE.MathUtils.clamp(t.z, b.z0, b.z1);
      if (tx !== t.x || ty !== t.y || tz !== t.z) {
        // shift the camera with the target so the view does not swing
        c.x += tx - t.x;
        c.y += ty - t.y;
        c.z += tz - t.z;
        t.set(tx, ty, tz);
        moved = true;
      }
    }
    const w = this.walls;
    if (w) {
      const x = Math.max(c.x, w.x);
      const z = Math.max(c.z, w.z);
      const y = Math.max(c.y, w.y0);
      if (x !== c.x || y !== c.y || z !== c.z) {
        c.set(x, y, z);
        moved = true;
      }
    }
    if (moved) this.camera.lookAt(t);
  }
  // Smooth camera move (0.6 s); any drag or zoom by the player stops it.
  flyTo(p, t, dur = 0.6) {
    this.fly = { p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1: p.clone(), t1: t.clone(), t: 0, dur };
  }
  resetView() {
    this.screenFocus = null;
    this.farmScreen.fast = false;
    if (this.home) this.flyTo(this.home.p, this.home.t);
  }
  // ---------- the light switch ----------
  // A ceiling or desk lamp: it goes dark with the room lights.
  lampMat(color, i) {
    const m = this.mat.glow(color, i);
    m.userData.lamp = i;
    return m;
  }
  // Daylight through a window or a door gap: night tint [r, g, b] and an opacity factor when the lights are off.
  dayMat(m, night) {
    m.userData.daylight = night;
    return m;
  }
  setLights(on) {
    this.lightsOn = on;
    try { localStorage.setItem(LIGHTS_KEY, on ? 'on' : 'off'); } catch { /* storage unavailable */ }
    this.applyLights();
  }
  // Lights off: the room's lamps and daylight go out, the environment light drops to a trace, and small glows
  // stand in for what shines (the rigs' RGB, the screens, the tree). Night glows are switched by visibility,
  // so the shaders recompile once per toggle, not every frame.
  applyLights() {
    const off = !this.lightsOn;
    const tint = new THREE.Color();
    this.world.traverse((o) => {
      if (o.isLight) {
        if (o.userData.night) {
          o.visible = off;
          return;
        }
        o.userData.day ??= o.intensity;
        o.intensity = off ? o.userData.day * (o.isHemisphereLight ? 0.3 : 0.015) : o.userData.day;
        return;
      }
      const m = o.isMesh ? o.material : null;
      if (!m || Array.isArray(m)) return;
      if (m.userData.lamp !== undefined) m.emissiveIntensity = off ? 0.04 : m.userData.lamp;
      const d = m.userData.daylight;
      if (d) {
        m.userData.dayColor ??= m.color.clone();
        m.userData.dayOpacity ??= m.opacity;
        m.color.copy(m.userData.dayColor);
        if (off) m.color.multiply(tint.setRGB(d[0], d[1], d[2]));
        m.opacity = off && d[3] !== undefined ? m.userData.dayOpacity * d[3] : m.userData.dayOpacity;
      }
    });
    this.scene.environmentIntensity = off ? 0.05 : 0.5;
    this.renderer.shadowMap.needsUpdate = true;
    this.lastInput = performance.now();
  }
  // The night glows of a room: a cool light in front of the rigs (at most three along the row), one before each
  // screen (at most two) and a warm one in the winter tree. Hidden while the lights are on.
  addNightLights(room, i) {
    const add = (color, intensity, dist, x, y, z) => {
      const l = new THREE.PointLight(color, intensity, dist, 2);
      l.position.set(x, y, z);
      l.userData.night = true;
      l.visible = false;
      room.add(l);
    };
    const spots = this.rigSpots(i);
    // phones: one glow at the middle of the row, one screen, the tree (at most three extra lights)
    const mid = spots[Math.floor(spots.length / 2)];
    const pick = MOBILE ? (mid ? [mid] : []) : spots.length <= 3 ? spots : [spots[0], mid, spots[spots.length - 1]];
    for (const sp of pick) add(0x6f8fff, i === 0 ? 0.6 : 1.4, i === 0 ? 1.4 : 2.6, sp.x, sp.y + 0.35, sp.z + 0.5);
    room.updateMatrixWorld(true);
    let n = 0;
    const box = new THREE.Box3();
    const c = new THREE.Vector3();
    room.traverse((o) => {
      if (n >= (MOBILE ? 1 : 2) || !o.isMesh || o.material !== this.mat.screen || o.userData.noNightLight) return;
      box.setFromObject(o).getCenter(c);
      add(0x9cc4ff, 0.35, 1.6, c.x, c.y - 0.2, c.z + 0.6); // in front of and below the screen, so it lights the desk, not its own glass
      n++;
    });
    if (this.treeGlow) {
      const [x, y, z, h] = this.treeGlow;
      add(0xffb35c, 1.4 * h, 1.8 * h, x, y, z + 0.25 * h);
    }
  }
  // Soft glow for the monitor backlight (radial falloff; its opacity breathes in frame()).
  haloMat() {
    if (!this.mat.halo) {
      const map = canvasTex(256, 160, (g, w, h) => {
        const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        r.addColorStop(0, 'rgba(255,255,255,1)');
        r.addColorStop(0.35, 'rgba(255,255,255,0.55)');
        r.addColorStop(0.7, 'rgba(255,255,255,0.15)');
        r.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = r;
        g.fillRect(0, 0, w, h);
      }, [1, 1], false);
      this.mat.halo = new THREE.MeshBasicMaterial({ map, color: 0xf2a23a, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false });
    }
    return this.mat.halo;
  }
  // Live farm monitor: data from the app (hud), redrawn at most once a second.
  setScreen(info) {
    if (document.hidden) return;
    this.farmScreen.set(info);
    this.farmBoard.set(info);
  }
  screenHit(x, y) {
    if (!this.screenMesh || !this.screenMesh.parent) return null;
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.raycaster.intersectObject(this.screenMesh, false)[0] ?? null;
  }
  // Close-up of the bedroom monitor: the screen fills most of the view, seen a little from above.
  focusScreen() {
    const m = this.screenMesh;
    if (!m) return;
    m.updateMatrixWorld(true);
    const c = new THREE.Vector3();
    m.getWorldPosition(c);
    const q = new THREE.Quaternion();
    m.getWorldQuaternion(q);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    n.y = 0.26;
    n.normalize();
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    const fitW = 0.46 / (half * Math.min(this.camera.aspect, 1.9)); // the screen is 0.76 m wide, a margin around it
    const fitH = 0.29 / half;
    const dist = Math.max(fitW, fitH, this.controls.minDistance + 0.05);
    const p = c.clone().addScaledVector(n, dist);
    this.screenFocus = p; // where the close-up puts the camera
    this.farmScreen.fast = true;
    this.flyTo(p, c);
  }
  // Close-up of one rig, seen from the current side.
  focusRig(k) {
    const spots = this.rigSpots(this.roomIndex);
    const s = spots[Math.max(0, Math.min(k, spots.length - 1))];
    if (!s) return;
    const rw = rigModel(ROOMS[this.roomIndex].slots).W;
    const t = new THREE.Vector3(s.x, s.y + 0.2, s.z + 0.05);
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    if (dir.z < 0.45) dir.set(dir.x, Math.max(dir.y, 0.3), 0.6).normalize(); // never from behind the rack
    const dist = Math.max(0.8, rw * 2.15);
    this.flyTo(t.clone().addScaledVector(dir, dist), t);
  }

  // ---------- room and props ----------
  mesh(geo, mat, x, y, z, ry = 0, cast = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = cast && !MOBILE;
    m.receiveShadow = true;
    return m;
  }
  box(mat, w, h, d, x, y, z, ry = 0, cast = true) {
    return this.mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, ry, cast);
  }
  rbox(mat, w, h, d, r, x, y, z, ry = 0) {
    return this.mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, ry);
  }
  cyl(mat, r1, r2, h, x, y, z, seg = 24) {
    return this.mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat, x, y, z);
  }

  buildRoom(i) {
    this.settleUntil = performance.now() + 2500; // new meshes compile: auto quality waits
    this.measured = false;
    this.roomIndex = i;
    this.screenMesh = this.halo = this.screenFocus = null; // the bedroom monitor is built again if this is the bedroom
    this.screenHover = false;
    this.canvas.style.cursor = '';
    for (const o of [...this.world.children]) this.world.remove(o);
    for (const g of this.batched) g.dispose();
    this.batched = [];
    this.spin = [];
    this.blink = [];
    this.areaLights = [];
    this.treeGlow = null;
    const L = LOOK[i];
    this.renderer.toneMappingExposure = L.exposure;
    const room = new THREE.Group();
    const floorTex = T[L.floor]();
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      bumpMap: floorTex,
      bumpScale: L.floor === 'wood' || L.floor === 'plywood' ? 1.5 : 0.8,
      roughness: { wood: 0.55, concrete: 0.85, epoxy: 0.22, raised: 0.6, plywood: 0.75 }[L.floor],
      metalness: L.floor === 'epoxy' ? 0.15 : 0,
    });
    const floor = this.mesh(new THREE.PlaneGeometry(L.w, L.d), floorMat, 0, 0, 0, 0, false);
    floor.rotation.x = -Math.PI / 2;
    room.add(floor);
    const wallTex = L.wall();
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, bumpMap: wallTex, bumpScale: 0.6, roughness: 0.92 });
    const back = this.mesh(new THREE.PlaneGeometry(L.w, L.h), wallMat, 0, L.h / 2, -L.d / 2, 0, false);
    const side = this.mesh(new THREE.PlaneGeometry(L.d, L.h), wallMat, -L.w / 2, L.h / 2, 0, Math.PI / 2, false);
    room.add(back, side);
    room.add(this.box(i === 0 ? this.mat.white : this.mat.black, L.w, 0.09, 0.02, 0, 0.045, -L.d / 2 + 0.01, 0, false));
    room.add(this.box(i === 0 ? this.mat.white : this.mat.black, 0.02, 0.09, L.d, -L.w / 2 + 0.01, 0.045, 0, 0, false));
    room.add(new THREE.HemisphereLight(0xdde5ef, 0x2a2520, 0.22));
    this[LAY[i].build](room, L);
    this.decorate(room, i, L);
    if (this.winter) this.winterDecor(room, i, L);
    // anything that spins would leave a frozen shadow in the once-drawn shadow map
    for (const sp of this.spin) sp.obj.traverse((o) => { o.castShadow = false; });
    this.batchStatic(room);
    this.applyArea();
    this.world.add(room);
    this.addNightLights(room, i);
    this.applyLights();
    this.placeTrophies();
    this.renderer.shadowMap.needsUpdate = true;
    this.placeGnome(i);
    this.frameCamera();
  }

  // ---------- trophy shelf ----------
  // Trophies the player earned (daily streaks, achievements) on a small wall shelf in every room. A few
  // simple meshes with shared materials, rebuilt only when the list or the room changes.
  setTrophies(list) {
    const key = list.map((t) => t.id).join(',');
    if (key === this.trophyKey) return;
    this.trophyKey = key;
    this.trophyList = list;
    this.placeTrophies();
  }
  // "Old friends": two of the crew side by side, shot once with the real gnome models (an offscreen render at
  // 2x, scaled down for smooth edges) and printed as an old photo: warm sepia, grain, a soft vignette, a white
  // border and a handwritten caption. One small canvas texture, made the first time a shelf is built.
  friendsPhoto() {
    if (this.friendsTex) return this.friendsTex;
    const PW = 224;
    const PH = 240;
    const rt = new THREE.WebGLRenderTarget(PW * 2, PH * 2);
    const sc = new THREE.Scene();
    sc.background = new THREE.Color(0xc9b48e);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ color: 0x8a7556, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    sc.add(floor, new THREE.HemisphereLight(0xfff2dc, 0x6b5a44, 1.8));
    const key = new THREE.DirectionalLight(0xffe2b8, 2.4);
    key.position.set(1.2, 2.5, 3);
    sc.add(key);
    const a = new Gnome({ tunic: 0x2f5d8a });
    const b = new Gnome({ tunic: 0xd9692a, beard: 0xd8d2c8 });
    a.setHat('classic');
    b.setHat('Copper');
    a.root.position.set(-0.13, 0, 0);
    b.root.position.set(0.13, 0, 0);
    a.root.rotation.set(0, 0.18, -0.05); // turned a little to each other and leaning in, shoulder to shoulder
    b.root.rotation.set(0, -0.18, 0.05);
    sc.add(a.root, b.root);
    a.root.updateMatrixWorld(true);
    b.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(a.body).union(new THREE.Box3().setFromObject(b.body)); // the gnomes, not their floor shadow
    const ctr = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(30, PW / PH, 0.05, 30);
    const dist = Math.max(size.y * 0.56, size.x * 0.62 * (PH / PW)) / Math.tan((15 * Math.PI) / 180);
    cam.position.set(ctr.x, ctr.y + size.y * 0.08, ctr.z + dist);
    cam.lookAt(ctr.x, ctr.y - size.y * 0.02, ctr.z);
    const r = this.renderer;
    const prev = r.getRenderTarget();
    r.setRenderTarget(rt);
    r.render(sc, cam);
    const px = new Uint8Array(PW * 2 * PH * 2 * 4);
    r.readRenderTargetPixels(rt, 0, 0, PW * 2, PH * 2, px);
    r.setRenderTarget(prev);
    rt.dispose();
    // the render is linear: to sRGB, flipped (GL rows run bottom up), then aged
    const big = document.createElement('canvas');
    big.width = PW * 2;
    big.height = PH * 2;
    const bg = big.getContext('2d');
    const img = bg.createImageData(PW * 2, PH * 2);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < PH * 2; y++) {
      for (let x = 0; x < PW * 2; x++) {
        const i = ((PH * 2 - 1 - y) * PW * 2 + x) * 4;
        const o = (y * PW * 2 + x) * 4;
        const [R, G, B] = [0, 1, 2].map((k) => 255 * Math.min(1, Math.pow(px[i + k] / 255, 1 / 2.2)));
        const sr = 0.393 * R + 0.769 * G + 0.189 * B;
        const sg = 0.349 * R + 0.686 * G + 0.168 * B;
        const sb = 0.272 * R + 0.534 * G + 0.131 * B;
        const n = (rnd() - 0.5) * 18;
        img.data[o] = Math.min(255, R * 0.35 + sr * 0.65 + n);
        img.data[o + 1] = Math.min(255, G * 0.35 + sg * 0.65 + n);
        img.data[o + 2] = Math.min(255, B * 0.35 + sb * 0.65 + n);
        img.data[o + 3] = 255;
      }
    }
    bg.putImageData(img, 0, 0);
    this.friendsTex = canvasTex(256, 312, (g, w, h) => {
      g.fillStyle = '#f3eee2';
      g.fillRect(0, 0, w, h);
      g.drawImage(big, 16, 16, PW, PH);
      const v = g.createRadialGradient(16 + PW / 2, 16 + PH / 2, PH * 0.3, 16 + PW / 2, 16 + PH / 2, PH * 0.75);
      v.addColorStop(0, 'rgba(60,40,20,0)');
      v.addColorStop(1, 'rgba(60,40,20,0.45)');
      g.fillStyle = v;
      g.fillRect(16, 16, PW, PH);
      g.fillStyle = '#4a3d2e';
      g.font = 'italic 600 24px Georgia, "Times New Roman", serif';
      g.textAlign = 'center';
      g.fillText('old friends', w / 2, h - 22);
    }, [1, 1]);
    this.friendsTex.wrapS = this.friendsTex.wrapT = THREE.ClampToEdgeWrapping;
    return this.friendsTex;
  }
  placeTrophies() {
    if (this.trophyGroup) {
      this.world.remove(this.trophyGroup);
      this.trophyGroup.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      this.trophyGroup = null;
    }
    const list = this.trophyList || [];
    const at = TROPHY_AT[ROOMS[this.roomIndex]?.key];
    if (!at) return; // the shelf is always there: the old friends' photo stands on it, trophies join it
    this.trophyMats ??= new Map();
    const M = (color, metal = 0.85, rough = 0.28, glow = 0) => {
      const k = `${color}:${metal}:${rough}:${glow}`;
      if (!this.trophyMats.has(k)) this.trophyMats.set(k, new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, emissive: glow ? color : 0x000000, emissiveIntensity: glow }));
      return this.trophyMats.get(k);
    };
    const g = new THREE.Group();
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = false;
      g.add(m);
      return m;
    };
    const W = 0.86;
    const wood = M(0x5b3b24, 0, 0.7);
    add(new THREE.BoxGeometry(W, 0.03, 0.2), wood, 0, 0, 0.1);
    for (const x of [-W / 2 + 0.08, W / 2 - 0.08]) add(new THREE.BoxGeometry(0.025, 0.1, 0.12), M(0x2a2d33, 0.6, 0.5), x, -0.065, 0.06);
    // the photo frame at the right end: two of the crew, old friends (friendsPhoto)
    const FRAME = 0.2;
    const fr = new THREE.Group();
    fr.position.set(W / 2 - FRAME / 2, 0.015, 0.1);
    fr.rotation.set(-0.14, -0.12, 0); // leaning back on its stand, turned a little into the room
    const fw = 0.12;
    const fh = 0.148;
    const fm = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.012), wood);
    fm.position.y = fh / 2;
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(fw - 0.018, fh - 0.018), (this.friendsMat ??= new THREE.MeshStandardMaterial({ map: this.friendsPhoto(), roughness: 0.45 })));
    photo.position.set(0, fh / 2, 0.0085); // 2.5 mm off the frame face
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.006), wood);
    stand.position.set(0, 0.05, -0.03);
    stand.rotation.x = 0.45;
    fr.add(fm, photo, stand);
    g.add(fr);
    const n = list.length;
    const gap = (W - FRAME) / Math.max(n, 1);
    list.forEach((t, k) => {
      const x = -W / 2 + gap * (k + 0.5);
      const y = 0.015;
      const z = 0.1;
      const m = M(t.color);
      const base = M(0x1e2126, 0.3, 0.6);
      switch (t.kind) {
        case 'mug':
          add(new THREE.CylinderGeometry(0.03, 0.028, 0.07, 16), m, x, y + 0.035, z);
          add(new THREE.TorusGeometry(0.018, 0.005, 6, 12, Math.PI), m, x + 0.03, y + 0.037, z, 0, 0, -Math.PI / 2);
          break;
        case 'cup':
          add(new THREE.BoxGeometry(0.06, 0.02, 0.06), base, x, y + 0.01, z);
          add(new THREE.CylinderGeometry(0.008, 0.012, 0.04, 10), m, x, y + 0.04, z);
          add(new THREE.CylinderGeometry(0.038, 0.016, 0.06, 18, 1, true), m, x, y + 0.09, z);
          for (const sx of [-1, 1]) add(new THREE.TorusGeometry(0.014, 0.004, 6, 12, Math.PI), m, x + sx * 0.04, y + 0.092, z, 0, 0, sx * Math.PI / 2);
          break;
        case 'crystal':
          add(new THREE.BoxGeometry(0.06, 0.02, 0.06), base, x, y + 0.01, z);
          add(new THREE.OctahedronGeometry(0.04), M(t.color, 0.1, 0.05, 0.35), x, y + 0.065, z, 0, 0.4, 0).scale.set(0.8, 1.4, 0.8);
          break;
        case 'lamp':
          add(new THREE.CylinderGeometry(0.022, 0.026, 0.05, 12), M(0x3a3d42, 0.8, 0.35), x, y + 0.025, z);
          add(new THREE.SphereGeometry(0.02, 12, 8), M(t.color, 0, 0.3, 0.9), x, y + 0.065, z);
          break;
        case 'plaque':
          add(new THREE.BoxGeometry(0.09, 0.11, 0.012), wood, x, y + 0.055, z - 0.03, -0.12, 0, 0);
          add(new THREE.BoxGeometry(0.06, 0.07, 0.004), m, x, y + 0.058, z - 0.022, -0.12, 0, 0);
          break;
        case 'gnome':
          add(new THREE.CylinderGeometry(0.018, 0.026, 0.05, 12), m, x, y + 0.025, z);
          add(new THREE.SphereGeometry(0.016, 12, 8), m, x, y + 0.062, z);
          add(new THREE.ConeGeometry(0.018, 0.05, 12), m, x, y + 0.095, z);
          break;
      }
    });
    g.scale.setScalar(at.s ?? 1);
    g.position.set(at.x, at.y, at.z);
    g.rotation.y = at.ry ?? 0;
    g.userData.name = 'trophy shelf';
    this.batchStatic(g); // one draw call per material, not one per part
    this.trophyGroup = g;
    this.world.add(g);
    this.renderer.shadowMap.needsUpdate = true;
  }

  // Gnome crew and walkway: one stand point per rig (bedroom: plus spots on the desk), a dock where
  // new card boxes arrive, and 1 / 1 / 2 / 3 gnomes as the facility grows.
  placeGnome(i) {
    const L = LOOK[i];
    for (const g of this.gnomePool) {
      g.drop();
      g.root.parent?.remove(g.root);
    }
    for (const p of [...this.parcels.children]) this.parcels.remove(p);
    this.pending.clear();
    let spots;
    if (i === 0) {
      const zb = -L.d / 2;
      spots = [{ x: -0.42, y: 0.765, z: zb + 0.68, fx: -0.75, fz: zb + 0.42 }, { x: -0.05, y: 0.765, z: zb + 0.7 }, { x: 0.32, y: 0.765, z: zb + 0.7 }];
      this.gScale = 0.26;
      this.dock = { x: -0.28, y: 0.765, z: zb + 0.58 }; // in front of the rig, clear of the keyboard
    } else {
      const rs = this.rigSpots(i);
      spots = rs.map((s) => ({ x: s.x, y: 0, z: s.z + 0.62, fx: s.x, fz: s.z }));
      this.gScale = LAY[i].gScale;
      const rw = rigModel(ROOMS[i].slots).W;
      this.dock = { x: Math.max(...rs.map((s) => s.x)) + rw / 2 + LAY[i].dock[0], y: 0, z: rs[0].z + LAY[i].dock[1] };
    }
    this.workSpots = spots;
    this.gnomes = this.gnomePool.slice(0, LAY[i].gnomes);
    this.gnomes.forEach((g, k) => {
      g.setRoom(spots, this.gScale, Math.floor(spots.length / 2) + k * 2, this.gnomes.length >= 2 && k === 1);
      this.scene.add(g.root);
    });
  }
  // The courier pushes the hand truck (warehouse, data center); otherwise the technician fetches.
  get courier() {
    return this.gnomes.find((g) => g.cart) ?? this.gnomes[0];
  }
  // A free technician (not the courier), the least loaded one.
  technician(freeOnly) {
    const list = this.gnomes.filter((g) => !g.cart || this.gnomes.length === 1);
    const pool = freeOnly ? list.filter((g) => !g.busy) : list;
    return pool.sort((a, b) => a.load - b.load)[0] ?? null;
  }

  // Game events: 'install' (a new card: box delivery), 'oc', 'sell', 'hot'.
  gnomeEvent(kind, rig = 0, id = null) {
    if (!this.gnomes.length) return;
    const spot = this.workSpots[Math.min(rig, this.workSpots.length - 1)];
    if (kind === 'install') return this.deliver(spot, id);
    this.technician(true)?.poke(kind, spot);
  }

  // A cardboard box lands at the dock; the courier brings it to the rig, a technician unboxes the
  // card and installs it. The card stays hidden on the rig until then (or 30 s at most).
  // id: one card, or a list (a whole rig changed at once: one big box, a longer install).
  deliver(spot, id) {
    const sc = this.gScale;
    const ids = [].concat(id ?? []);
    if (ids.length) {
      for (const x of ids) this.pending.set(x, this.time + 30 + ids.length * 2);
      this.redraw();
    }
    const parcel = makeParcel();
    parcel.userData.k = ids.length > 1 ? 1.25 + Math.min(0.35, ids.length * 0.04) : 1;
    parcel.scale.setScalar(sc * parcel.userData.k);
    const waiting = this.parcels.children.filter((p) => p.userData.atDock).length;
    const dx = (waiting % 3) * 0.36 * sc;
    const dz = Math.floor(waiting / 3) * 0.3 * sc;
    const d = this.dock;
    parcel.position.set(d.x + dx, d.y + 0.8 * sc, d.z - dz);
    parcel.userData.atDock = true;
    parcel.userData.land = d.y;
    parcel.userData.vy = 0;
    this.parcels.add(parcel);
    const reveal = () => ids.forEach((x) => this.reveal(x));
    const workDur = 1.5 + Math.min(3, (ids.length - 1) * 0.4);
    const courier = this.courier;
    const tech = this.gnomes.length > 1 ? this.technician(false) : courier;
    const pick = { x: d.x + dx, y: d.y, z: d.z - dz + 0.34 * sc + (courier.cart ? 0.08 * sc : 0), fx: d.x + dx, fz: d.z - dz };
    const unbox = (g) => [
      { to: spot, act: 'unbox', dur: 1.3, parcel, onArrive: () => this.sfx('unbox'), onEnd: () => this.parcels.remove(parcel) },
      { to: spot, act: 'work', dur: workDur, onArrive: () => this.sfx('install'), onEnd: reveal },
    ];
    courier.enqueue([
      { to: pick, act: 'pickup', dur: 0.7, onEnd: () => {
        parcel.userData.atDock = false;
        courier.hold(parcel);
      } },
      { to: spot, act: 'drop', dur: 0.6, onEnd: () => {
        courier.drop(this.parcels);
        parcel.userData.ready = true;
        // the courier rolls the empty hand truck back to the dock
        if (courier.cart) courier.enqueue([{ to: { x: d.x + 0.45 * sc, y: d.y, z: d.z + 0.25 * sc }, act: 'look', dur: 1.5 }]);
      } },
      ...(tech === courier ? unbox(courier) : []),
    ]);
    // the technician walks to the rig, waits beside it for the box, then unboxes and installs
    if (tech !== courier) {
      const side = { ...spot, x: spot.x - 0.42 * sc, z: spot.z + 0.12 * sc };
      tech.enqueue([{ to: side, act: 'wait', dur: 0.3, until: () => parcel.userData.ready && !courier.held && courier.job?.to !== spot }, ...unbox(tech)]);
    }
  }
  reveal(id) {
    if (id === null || id === undefined || !this.pending.has(id)) return;
    this.pending.delete(id);
    this.redraw();
  }
  redraw() {
    if (this.lastData) this.update(this.lastData);
  }
  // Theme: gnome hats and the winter season decor (tree, string lights, snowy window).
  setTheme({ hat, winter = false }) {
    for (const g of this.gnomePool) g.setHat(winter ? 'winter' : hat);
    if (winter !== !!this.winter) {
      this.winter = winter;
      if (this.roomIndex >= 0) {
        const i = this.roomIndex;
        this.roomIndex = -1;
        this.buildRoom(i);
        this.redraw();
      }
    }
  }

  // Where the winter tree stands: next to the rigs (so it is in view), or the room's own spot (treeAt)
  // when that place is taken by furniture.
  treeSpot(i) {
    if (LAY[i].treeAt) return LAY[i].treeAt;
    if (i === 0) return [0.95, -LOOK[0].d / 2 + 0.45];
    const spots = this.rigSpots(i);
    const maxX = Math.max(...spots.map((p) => p.x)) + rigModel(ROOMS[i].slots).W / 2;
    return [maxX + 0.85, spots[0].z - 0.05];
  }
  winterDecor(room, i, L) {
    const zb = -L.d / 2;
    const bulbColors = [0xef5b57, 0xf2a23a, 0x6fbf8e, 0x86a9d6, 0xfff1c4];
    const bulbMats = bulbColors.map((c) => this.mat.glow(c, 2.2));
    // tree next to the rigs (so it is in view), string lights along the shelf / desk
    const spots = this.rigSpots(i);
    const rw = rigModel(ROOMS[i].slots).W;
    const maxX = Math.max(...spots.map((p) => p.x)) + rw / 2;
    const spot = this.treeSpot(i);
    const h = LAY[i].tree;
    const tree = new THREE.Group();
    const green = new THREE.MeshStandardMaterial({ color: 0x1f5a37, roughness: 0.85 });
    tree.add(this.cyl(this.mat.woodDark, 0.05 * h, 0.06 * h, 0.12 * h, 0, 0.06 * h, 0));
    for (let k = 0; k < 4; k++) {
      const r0 = (0.42 - k * 0.09) * h;
      const cone = this.mesh(new THREE.ConeGeometry(r0, 0.38 * h, 20), green, 0, (0.28 + k * 0.2) * h, 0);
      tree.add(cone);
    }
    const star = this.mesh(new THREE.OctahedronGeometry(0.06 * h), this.mat.glow(0xffd36b, 2.5), 0, 1.08 * h, 0, 0, false);
    tree.add(star);
    for (let k = 0; k < 36; k++) {
      const y = (0.2 + Math.random() * 0.78) * h;
      const rr = (0.44 - (y / h) * 0.4) * h;
      const a = Math.random() * Math.PI * 2;
      const b = this.mesh(new THREE.SphereGeometry(0.018 * h, 8, 6), bulbMats[k % bulbMats.length], Math.cos(a) * rr, y, Math.sin(a) * rr, 0, false);
      tree.add(b);
      this.blink.push({ obj: b, phase: Math.random() * 10, rate: 1 + Math.random() * 2 });
    }
    // presents: outside the lowest tier (its rim is 0.42 h wide just above them, so none cuts into the
    // branches), on the front and on the side away from the rigs (the rack is at -x), each turned to the trunk,
    // with a ribbon across the top and down the sides
    for (const [ang, size, c, rib] of [[-0.35, 0.15, 0x2f5d8a, 0xe9e6df], [0.35, 0.13, 0xd9b25a, 0xb3261e], [1.0, 0.16, 0xb3261e, 0xd9b25a]]) {
      const d = 0.52 * h;
      const w = size * h;
      const gift = new THREE.Group();
      gift.position.set(Math.sin(ang) * d, 0, Math.cos(ang) * d);
      gift.rotation.y = ang;
      const ribbon = this.mat.glow(rib, 0.05);
      gift.add(this.box(new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }), w, w * 0.8, w, 0, w * 0.4, 0));
      gift.add(this.box(ribbon, w * 1.02, w * 0.82, w * 0.16, 0, w * 0.4, 0, 0, false), this.box(ribbon, w * 0.16, w * 0.82, w * 1.02, 0, w * 0.4, 0, 0, false));
      tree.add(gift);
    }
    tree.position.set(spot[0], 0, spot[1]);
    tree.userData.name = 'winter tree';
    this.treeGlow = [spot[0], 0.55 * h, spot[1], h];
    room.add(tree);
    // string lights: along the desk's back edge in the bedroom, along the top shelf beam elsewhere
    const minX = i === 0 ? -1.35 : Math.min(...spots.map((p) => p.x)) - rw / 2 - 0.1;
    const maxL = i === 0 ? 0.45 : maxX + 0.1;
    const top = i === 0 ? 1.32 : Math.max(...spots.map((p) => p.y)) + 0.8;
    const lz = i === 0 ? zb + 0.03 : spots[0].z + 0.36; // in front of the rack posts
    const n = Math.round((maxL - minX) * 9);
    const wire = [];
    for (let k = 0; k <= n * 2; k++) {
      const u = k / (n * 2);
      wire.push(new THREE.Vector3(minX + u * (maxL - minX), top - Math.sin(u * Math.PI * 3) ** 2 * 0.08 + 0.012, lz));
    }
    const string = new THREE.Group();
    string.userData.name = 'string lights';
    room.add(string);
    string.add(this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), n * 4, 0.003, 4, false), this.mat.cable, 0, 0, 0, 0, false));
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      const x = minX + u * (maxL - minX);
      const y = top - Math.sin(u * Math.PI * 3) ** 2 * 0.08;
      const b = this.mesh(new THREE.SphereGeometry(0.016, 8, 6), bulbMats[k % bulbMats.length], x, y, lz, 0, false);
      string.add(b);
      this.blink.push({ obj: b, phase: k * 0.7, rate: 1.5 });
    }
  }

  // Static batching: every mesh of the room that never moves is merged with the others that share
  // its material (and shadow flag) into one mesh, so a room of hundreds of parts costs a few dozen
  // draw calls. Spinning parts stay separate; blinking LEDs are merged in a few phase groups that
  // blink together (by material, rate and phase bucket).
  batchStatic(root) {
    root.updateMatrixWorld(true);
    const skip = new Set();
    for (const sp of this.spin) sp.obj.traverse((o) => skip.add(o));
    const blinkOf = new Map(this.blink.map((b) => [b.obj, b]));
    const groups = new Map();
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || skip.has(o) || Array.isArray(o.material) || !o.visible) return;
      const g = o.geometry;
      if (Object.keys(g.attributes).sort().join(',') !== 'normal,position,uv' || g.morphAttributes.position) return;
      if (o.matrixWorld.determinant() < 0) return; // mirrored parts would turn inside out
      const b = blinkOf.get(o);
      let key = `${o.material.uuid}|${o.castShadow ? 1 : 0}|${g.index ? 1 : 0}`;
      if (b) key += `|b${Math.round(b.rate)}:${Math.floor((((b.phase % 6.283) + 6.283) % 6.283) / 1.571)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    });
    const m = new THREE.Matrix4();
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const geos = list.map((o) => o.geometry.clone().applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)));
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      const first = list[0];
      const mesh = new THREE.Mesh(merged, first.material);
      mesh.castShadow = first.castShadow;
      mesh.receiveShadow = true;
      root.add(mesh);
      this.batched.push(merged);
      for (const o of list) o.parent.remove(o);
      const b = blinkOf.get(first);
      if (b) {
        const gone = new Set(list);
        this.blink = this.blink.filter((x) => !gone.has(x.obj));
        this.blink.push({ obj: mesh, phase: b.phase, rate: b.rate });
      }
    }
  }

  // Extra furniture and clutter for each room (props.js); kept clear of the rig rows, the gnome
  // walkway in front of them, the dock and the winter tree.
  decorate(room, i, L) {
    const P = this.props;
    const zb = -L.d / 2;
    const PI = Math.PI;
    switch (LAY[i].build) {
      case 'bedroom': {
        // Someone building their first rig: the next one half built on the floor, parts spread on the bed,
        // the plan on a cork board, the power meter at the wall, a box fan blowing the heat out the window.
        P.bookshelf(room, 1.85, zb + 0.17, 0, 0.62, 1.8, 11); // its back panel 1 cm clear of the skirting board's face (they were coplanar)
        P.plant(room, 1.85, 1.81, zb + 0.22, 0.6, 12);
        P.boxes(room, 1.75, -0.95, 0.3, 4, 13, true); // empty graphics card boxes, kept for resale
        P.nightstand(room, -0.36, -0.03, PI / 2);
        P.beanbag(room, 1.3, 0.9).position.y = 0.012;
        P.pizza(room, 0.35, 0, 1.3, 0.3, 3);
        // desk: headphones and cans on the free left corner (clear of the gnome walkway and the box dock)
        P.headphones(room, -1.22, 0.765, zb + 0.66, 0.3);
        P.cans(P.group(room, -1.12, zb + 0.42, 0, 0.765), 0, 0, 0, 2);
        P.wallShelf(room, -1.45, 1.55, zb, 0, 0.6, 14, -0.26);
        P.router(room, -1.29, 1.565, zb + 0.11);
        P.clock(room, 0.4, 2.2, zb + 0.005);
        P.corkboard(room, 0.45, 1.65, zb, 0.8, 0.55); // above the winter string lights (top 1.34)
        // power: the rig's cable leaves the power supply over the frame's back bar, drops through the gap
        // behind the desk and plugs into the power meter on the strip; the strip goes to the wall socket
        P.floorCable(room, [[-0.556, zb + 0.38, 0.822], [-0.556, zb + 0.22, 0.81], [-0.556, zb + 0.06, 0.79], [-0.556, zb + 0.03, 0.788], [-0.556, zb + 0.017, 0.775], [-0.556, zb + 0.016, 0.74], [-0.556, zb + 0.014, 0.65], [-0.58, zb + 0.016, 0.3], [-0.7, zb + 0.03, 0.1], [-0.9, zb + 0.06, 0.2], [-1.02, zb + 0.15, 0.19], [-1.02, zb + 0.15, 0.136]], 0.006);
        P.socket(room, -1.05, 0.3, zb);
        P.powerStrip(room, -0.9, zb + 0.15, 0, '318 W');
        P.floorCable(room, [[-1.085, zb + 0.15, 0.012], [-1.12, zb + 0.08, 0.02], [-1.05, zb + 0.016, 0.1], [-1.05, zb + 0.014, 0.26]], 0.006);
        P.rigFrame(room, -1.85, -1.25, PI / 2, 6);
        P.bedParts(room, -1.45, 0.59, 0.85, 0.25);
        P.ledge(room, -L.w / 2, 0.915, -0.2, 1.3, 0.17);
        P.boxFan(room, -L.w / 2 + 0.135, 1.177, -0.2, PI / 2, 0.5);
        P.hoodie(room, -0.2, zb + 1.25, 0.35);
        break;
      }
      case 'garage': {
        P.fridge(room, -2.85, -1.75, 0);
        P.drumFan(room, -2.55, -0.85, 2.08, 0.75);
        P.tires(room, -2.75, 0.45, 4);
        P.cone(room, -2.2, 1.6);
        P.cone(room, -1.6, 1.95);
        P.ladder(room, -2.35, zb + 0.26, 0, 2.2);
        P.wireShelf(room, 3.0, -0.55, -PI / 2, 1.2, 1.8, 15);
        P.mat(room, -0.3, -1.35, 3.8, 0.9); // to the tree, under the laptop
        P.toolbox(room, 1.75, 0.925, -2.2, 0.2);
        P.boxes(room, 2.75, -2.3, -0.2, 2, 16, true).position.y = 0.925;
        P.clock(room, -1.55, 2.45, zb + 0.005);
        P.wallSign(room, 'MINING IN PROGRESS', 2.3, 2.42, zb + 0.005, 1.0, 0.26);
        P.floorCable(room, [[-1.9, -1.8, 0.026], [-2.25, -2.0, 0.026], [-2.45, -2.4, 0.026], [-2.5, -2.54, 0.035], [-2.5, -2.575, 0.12], [-2.5, -2.578, 0.27]], 0.02);
        P.socket(room, -2.5, 0.3, zb);
        // the hobby took over the garage: hot air ducted out through the door, its own breaker panel,
        // a card repair spot on the bench, a camp chair to watch the rigs from, the farm's log
        P.ductFan(room, -1.75, 1.6, -2.2);
        P.flexDuct(room, [[-1.9, 1.6, -2.2], [-2.3, 1.9, -1.6], [-2.7, 1.95, -0.3], [-3.0, 1.9, 0.2], [-3.21, 1.9, 0.2]], 0.1);
        P.vent(room, -L.w / 2 + 0.07, 1.9, 0.2);
        P.breakerPanel(room, 1.15, 1.45, zb, 0.95, 0.95);
        P.repairKit(room, 2.32, 0.925, -2.2, 0);
        P.campChair(room, -0.6, 0.55, PI + 0.3);
        P.coolerLaptop(room, 1.1, -1.5, 0.55, 1.15); // on the mat by the tree: clear of the rack's end post (0.97, -1.75), the dock (0.8, -1.1) where the gnome picks up and the gnome's lane (z -1.4); its screen to the room
        P.shopVac(room, 3.0, -1.55);
        P.whiteboard(room, -1.75, 0.6, 0.7);
        break;
      }
      case 'container': {
        P.mat(room, 0.25, 0.15, 4.9, 0.7);
        P.toolbox(room, -2.6, 0, 0.25, 0.3);
        P.boxes(room, 2.85, 0.85, 0.2, 4, 17, true);
        P.B(room, P.m(0xa8835a, 0.85), 0.42, 0.42, 0.42, -2.35, 0.21, 0.88); // crate with a laptop on it
        // open, the live farm monitor on it, turned to the room; no night light of its own (its screen glows anyway)
        P.laptop(room, -2.35, 0.42, 0.9, 0.45, 1.15).traverse((o) => { o.userData.noNightLight = true; });
        P.wallSign(room, '31°C  RH 42%', 2.85, 1.85, zb + 0.005, 0.32, 0.14, 0, '#0d1117', '#6fbf8e', 1.0); // between the last louvre and the door frame
        P.floorCable(room, [[2.76, -1.12, 0.33], [2.74, -1.12, 0.06], [2.6, -1.11, 0.02], [2.3, -1.1, 0.02], [1.4, -1.1, 0.02]], 0.016); // behind the rack posts
        // an unattended container out in a field: the door end frame with its owner code, a camera and a
        // 4G router for watching it remotely, dust filters on the intakes, a dehumidifier
        P.containerEnd(room, L.w / 2, L.d, L.h);
        P.ipCamera(room, -2.9, L.h - 0.07, 0.0, 0);
        P.router(room, -1.65, 1.545, zb + 0.09);
        for (let x = -2.2; x <= 2.2; x += 1.1) P.filterPad(room, x, 1.95, zb + 0.1);
        P.dehumidifier(room, -2.72, -0.72, 0.5);
        break;
      }
      case 'depot': {
        P.forklift(room, -2.5, 0.5, 0.5); // clear of the pallet stack
        P.palletLoad(room, -4.2, -2.9, 0, 21);
        P.palletLoad(room, -4.2, -1.6, 0.05, 22);
        for (let k = 0; k < 4; k++) P.pallet(room, -4.2, -0.4, 0.1 * (k % 2), k * 0.13);
        P.palletJack(room, 2.3, 2.3, -0.4); // out of the winter tree's spot
        P.drum(room, -4.35, 2.0);
        P.drum(room, -4.35, 1.4, 0x3f7a4a);
        P.cone(room, -0.9, 0.9);
        P.cone(room, 0.9, 0.9);
        P.floorTape(room, -2.1, -3.65, 2.2, -1.3);
        P.desk(room, -3.6, 2.9, PI / 2, 1.5, 2);
        P.officeChair(room, -2.85, 2.9, PI / 2);
        P.lockers(room, 4.6, 2.6, -PI / 2, 4);
        P.wireShelf(room, -2.85, -3.45, 0, 1.4, 1.8, 23);
        P.wallSign(room, 'SAFETY FIRST', -4.99, 2.0, -2.6, 1.2, 0.36, PI / 2, '#e8c33a', '#1b1b1b');
        P.clock(room, -1.2, 3.2, zb + 0.005);
        // the farm became a business: its own switchgear, a loading dock, a big
        // ceiling fan, a packing table for incoming cards, a drinks machine by the office corner
        P.switchgear(room, 2.75, zb, 1.0, 2.0);
        P.rollupDoor(room, -L.w / 2, 0, 2.0, 2.8);
        P.hvlsFan(room, -1.9, 3.5, 0.8, 1.3, L.h);
        P.packingTable(room, 0, 2.75, 0);
        P.vendingMachine(room, -4.62, 3.3, PI / 2);
        break;
      }
      case 'datacenter': {
        P.crashCart(room, 4.3, 1.4, -0.6);
        P.panel(room, 5.9, -3.8, 0, 1.0, 2.0, P.sign('UPS', '#1b1d21', '#6fbf8e', 512, 128, 0.8));
        P.cylinders(room, -6.15, -1.9, 3, PI / 2);
        P.desk(room, -3.4, 2.0, 0, 2.0, 3);
        P.officeChair(room, -3.4, 2.7, 0);
        P.wireShelf(room, -4.3, -0.9, PI / 2, 1.2, 1.8, 24);
        P.boxes(room, -3.5, 0.6, 0.3, 3, 25, true);
        P.clock(room, 0.6, 2.9, zb + 0.005);
        P.wallSign(room, 'COLD AISLE', 0, 2.35, zb + 0.005, 1.0, 0.24, 0, '#1b1d21', '#86a9d6', 0.6);
        // a colocation hall: perforated tiles in the cold aisle, a badge-reader door, a yellow fiber
        // raceway from the cabinet row down to the rigs, an open floor tile, new cabinets just delivered
        P.ventTiles(room, -4.8, 4.8, -2.95);
        P.secureDoor(room, -L.w / 2, 0.2);
        P.fiberDuct(room, 3.0, -0.6, -2.97, 2.97, { x: -2.47, z: -3.6, top: 2.1 }, [-2.3, 0, 2.3], 2.03); // tray on the rack's post tops
        P.openTile(room, 1.2, 2.0);
        P.wrappedCabinet(room, -5.4, 3.6, 0);
        P.wrappedCabinet(room, -4.0, 3.6, 0.06);
        break;
      }
      case 'arctic': {
        P.pipes(room, -6.5, 6.5, 0.35, -4.6, 0.1, 0xe9e6df, 2);
        P.forklift(room, -2.9, -0.2, 0.9);
        P.panel(room, 6.9, -2.6, -PI / 2, 1.4, 2.0, P.sign('HYDRO FEED', '#1b1d21', '#3fcfae', 512, 128, 0.8));
        P.lockers(room, 7.0, 0.3, -PI / 2, 4);
        P.parkas(room, -5.6, 1.9, zb + 0.02, 0, 3);
        P.palletLoad(room, 5.2, 0.6, 0.2, 31);
        P.palletLoad(room, 6.0, -0.8, -0.1, 32);
        P.cone(room, -0.95, 1.0); // clear of the forklift's forks
        P.cone(room, -0.55, 1.45);
        P.boxes(room, 4.8, -1.5, 0.3, 3, 33, true);
        P.wireShelf(room, 6.3, -4.12, 0, 1.2, 1.8, 34); // in front of the pipe run
        // hydro power and the rigs' waste heat sold to the town greenhouse; a snowmobile by the door, the
        // outside / inside temperature, a warm-up corner
        P.heatExchanger(room, -5.6, -4.05, -L.w / 2);
        P.snowmobile(room, -4.5, 3.2, 0.5);
        P.wallSign(room, 'OUTSIDE −31 °C  ·  HALL +18 °C', 6.1, 2.16, zb + 0.005, 1.3, 0.2, 0, '#0d1117', '#86a9d6', 1.0);
        P.warmCorner(room, 5.4, 3.7, Math.PI);
        break;
      }
    }
  }

  // Ice crystals growing in from the corners of a window pane (transparent overlay).
  frostMat() {
    if (!this.mat.frost) {
      const t = canvasTex(256, 128, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        let seed = 11;
        const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
        for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
          const grd = g.createRadialGradient(cx, cy, 0, cx, cy, h * 0.75);
          grd.addColorStop(0, 'rgba(235,245,255,0.85)');
          grd.addColorStop(1, 'rgba(235,245,255,0)');
          g.fillStyle = grd;
          g.fillRect(0, 0, w, h);
          g.strokeStyle = 'rgba(255,255,255,0.6)';
          g.lineWidth = 1;
          for (let k = 0; k < 18; k++) {
            const a = rnd() * Math.PI * 2;
            const len = 10 + rnd() * h * 0.5;
            g.beginPath();
            g.moveTo(cx, cy);
            g.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
            g.stroke();
          }
        }
      });
      this.mat.frost = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
    }
    return this.mat.frost;
  }
  // Named groups for the furniture a room builder adds piece by piece: each piece is one object for the
  // overlap check (web/dev/overlap.js). Batching (batchStatic) merges through groups as usual.
  namer(room) {
    const parts = new Map();
    return (name) => {
      if (!parts.has(name)) {
        const g = new THREE.Group();
        g.userData.name = name;
        room.add(g);
        parts.set(name, g);
      }
      return parts.get(name);
    };
  }
  keyLight(room, color, intensity, pos, target, angle = 0.8) {
    const s = new THREE.SpotLight(color, intensity, 0, angle, 0.75, 1.5);
    s.position.set(...pos);
    s.target.position.set(...target);
    s.castShadow = !MOBILE;
    s.shadow.mapSize.set(2048, 2048);
    s.shadow.bias = -0.0002;
    s.shadow.normalBias = 0.02;
    s.shadow.radius = 5;
    room.add(s, s.target);
    return s;
  }
  // A soft rectangle light: a window (kept on High) or a ceiling panel (see GFX_LEVELS area).
  areaLight(room, color, intensity, w, h, pos, look, window = false) {
    const a = new THREE.RectAreaLight(color, intensity, w, h);
    a.userData.window = window;
    a.position.set(...pos);
    a.lookAt(...look);
    room.add(a);
    this.areaLights.push(a);
    return a;
  }

  bedroom(room, L) {
    const zb = -L.d / 2;
    const part = this.namer(room);
    // desk
    part('desk').add(this.rbox(this.mat.wood, 1.9, 0.04, 0.78, 0.01, -0.45, 0.745, zb + 0.42));
    for (const x of [-1.35, 0.45]) for (const z of [zb + 0.1, zb + 0.74]) part('desk').add(this.box(this.mat.black, 0.04, 0.725, 0.04, x, 0.3625, z));
    part('desk').add(this.rbox(this.mat.woodDark, 0.42, 0.55, 0.6, 0.01, 0.2, 0.45, zb + 0.4)); // drawer unit
    // monitor: a slim, wide screen on an aluminium stand (16 Dec 2026), the live farm monitor on it
    // (screen.js), a soft backlight on the wall behind it; the chin keeps the Hazen logo
    const mon = new THREE.Group();
    mon.position.set(0.1, 0, zb + 0.17);
    mon.rotation.y = -0.15;
    part('monitor').add(mon);
    const panel = this.mat.screenPanel ??= new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.35, metalness: 0.6 });
    const alu = this.mat.alu ??= new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.32, metalness: 0.9 });
    mon.add(this.rbox(panel, 0.79, 0.465, 0.016, 0.006, 0, 1.1, 0)); // the panel: 1 cm bezels, a 2.5 cm chin
    const screen = this.mesh(new THREE.PlaneGeometry(0.764, 0.43), this.mat.screen, 0, 1.1075, 0.0105, 0, false); // 2.5 mm off the panel face (closer flickers)
    screen.userData.name = 'screen';
    mon.add(screen);
    this.screenMesh = screen;
    mon.add(this.rbox(panel, 0.36, 0.24, 0.03, 0.01, 0, 1.08, -0.02)); // back housing
    const neck = this.rbox(alu, 0.05, 0.3, 0.016, 0.006, 0, 0.935, -0.042);
    neck.rotation.x = 0.1; // the top leans into the housing, the foot sits behind
    mon.add(neck, this.rbox(alu, 0.27, 0.008, 0.17, 0.004, 0, 0.769, -0.02)); // neck and a thin round-cornered foot
    mon.add(this.mesh(new THREE.PlaneGeometry(0.018, 0.018), this.mat.hazenDecal, 0, 0.88, 0.0105, 0, false)); // logo on the chin
    // backlight: a soft amber glow on the wall behind the monitor, slowly breathing (frame())
    const halo = this.mesh(new THREE.PlaneGeometry(1.9, 1.15), this.haloMat(), 0.1, 1.1, zb + 0.012, 0, false);
    halo.userData.name = 'backlight';
    part('monitor').add(halo);
    this.halo = halo;
    part('keyboard').add(this.rbox(this.mat.black, 0.44, 0.02, 0.14, 0.006, 0.15, 0.775, zb + 0.44));
    // mug with a Hazen logo wrapped around its side (a curved strip that follows the taper, not a flat card)
    part('mug').add(this.cyl(this.mat.white, 0.04, 0.035, 0.1, 0.42, 0.815, zb + 0.45));
    const arc = 1.1; // radians of the logo around the mug, centred on the side facing the room
    const label = new THREE.CylinderGeometry(0.0391, 0.0368, 0.044, 24, 1, true, -arc / 2, arc);
    part('mug').add(this.mesh(label, this.mat.hazenDecal, 0.42, 0.815, zb + 0.45, 0, false));
    // chair
    const chair = new THREE.Group();
    chair.add(this.rbox(this.mat.black, 0.5, 0.08, 0.48, 0.03, 0, 0.48, 0), this.rbox(this.mat.black, 0.48, 0.6, 0.07, 0.03, 0, 0.84, 0.24));
    chair.add(this.cyl(this.mat.steel, 0.03, 0.03, 0.4, 0, 0.24, 0));
    for (let k = 0; k < 5; k++) {
      const leg = this.box(this.mat.steel, 0.3, 0.025, 0.04, Math.cos((k / 5) * Math.PI * 2) * 0.15, 0.05, Math.sin((k / 5) * Math.PI * 2) * 0.15, -(k / 5) * Math.PI * 2);
      chair.add(leg);
    }
    chair.position.set(-0.2, 0, zb + 1.25);
    chair.rotation.y = 0.35;
    chair.userData.name = 'chair';
    room.add(chair);
    // rug
    const rug = this.mesh(new THREE.PlaneGeometry(1.8, 1.3), new THREE.MeshStandardMaterial({ map: T.rug(), roughness: 1 }), -0.3, 0.003, zb + 1.35, 0, false);
    rug.rotation.x = -Math.PI / 2;
    part('rug').add(rug);
    // bed
    const bx = -L.w / 2 + 0.85;
    const bz = L.d / 2 - 1.15;
    part('bed').add(this.rbox(this.mat.woodDark, 1.5, 0.32, 2.1, 0.02, bx, 0.16, bz));
    part('bed').add(this.rbox(this.mat.white, 1.42, 0.2, 2.02, 0.06, bx, 0.42, bz));
    part('bed').add(this.rbox(this.mat.fabric, 1.48, 0.1, 1.4, 0.05, bx, 0.54, bz + 0.32));
    part('bed').add(this.rbox(this.mat.fabric2, 0.6, 0.12, 0.38, 0.06, bx - 0.35, 0.58, bz - 0.78), this.rbox(this.mat.fabric2, 0.6, 0.12, 0.38, 0.06, bx + 0.35, 0.58, bz - 0.78));
    part('bed').add(this.rbox(this.mat.woodDark, 1.5, 0.9, 0.06, 0.02, bx, 0.45, bz - 1.05));
    // window and curtains (side wall)
    const wz = -0.2;
    part('window').add(this.box(this.mat.white, 0.06, 1.25, 1.35, -L.w / 2 + 0.03, 1.55, wz));
    const glass = this.mesh(new THREE.PlaneGeometry(1.2, 1.1), this.dayMat(new THREE.MeshBasicMaterial({ map: this.winter ? T.skyWinter() : T.sky() }), [0.12, 0.15, 0.32]), -L.w / 2 + 0.065, 1.55, wz, Math.PI / 2, false); // 5 mm in front of the frame's face (-L.w/2 + 0.06): coplanar, the two flickered
    part('window').add(glass);
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) part('window').add(this.box(this.mat.fabric2, 0.05, 1.6, 0.06, -L.w / 2 + 0.12 + (k % 2) * 0.03, 1.45, wz + s * (0.72 + k * 0.05)));
    this.areaLight(room, 0xbcd4ff, 6, 1.2, 1.1, [-L.w / 2 + 0.1, 1.55, wz], [0, 1.2, wz], true);
    // Gno code poster above the desk and a gnome figurine next to the monitor
    part('code poster').add(this.box(this.mat.black, 0.5, 0.66, 0.02, -0.5, 1.75, zb + 0.01));
    part('code poster').add(this.mesh(new THREE.PlaneGeometry(0.46, 0.62), new THREE.MeshStandardMaterial({ map: T.code(), roughness: 0.5 }), -0.5, 1.75, zb + 0.025, 0, false));
    const fig = figurine('classic');
    fig.scale.setScalar(0.16);
    fig.position.set(0.48, 0.772, zb + 0.32);
    fig.rotation.y = -0.4;
    fig.userData.name = 'figurine';
    room.add(fig);
    // poster
    part('poster').add(this.box(this.mat.black, 0.5, 0.7, 0.02, 1.2, 1.65, zb + 0.01));
    part('poster').add(this.mesh(new THREE.PlaneGeometry(0.46, 0.66), new THREE.MeshStandardMaterial({ map: T.poster(), roughness: 0.5 }), 1.2, 1.65, zb + 0.025, 0, false));
    // desk lamp: at the desk's left end, next to the rig (desk x -1.4..0.5; rig -1.04..-0.46), lighting the rig
    const lx = -1.24;
    const lz = zb + 0.2;
    part('desk lamp').add(this.cyl(this.mat.black, 0.07, 0.08, 0.02, lx, 0.775, lz), this.box(this.mat.black, 0.015, 0.42, 0.015, lx, 0.98, lz));
    part('desk lamp').add(this.box(this.mat.black, 0.1, 0.012, 0.012, lx + 0.045, 1.19, lz + 0.03, 0, false));
    part('desk lamp').add(this.cyl(this.mat.black, 0.03, 0.08, 0.1, lx + 0.09, 1.15, lz + 0.05));
    // a soft reading light pointed down at the desk corner, not at the rig: aimed at the rig, a strong
    // spot left hot specular streaks on the aluminium frame (and bloom made them glare)
    part('desk lamp').add(this.mesh(new THREE.SphereGeometry(0.022, 12, 8), this.lampMat(0xffd9a0, 1.2), lx + 0.09, 1.115, lz + 0.05, 0, false));
    const lamp = new THREE.SpotLight(0xffc887, 1.6, 1.3, 0.62, 1, 2);
    lamp.position.set(lx + 0.09, 1.11, lz + 0.05);
    lamp.target.position.set(lx + 0.16, 0.765, lz + 0.42);
    room.add(lamp, lamp.target);
    // ceiling light (casts shadows)
    this.keyLight(room, 0xffe4c4, 9, [0.6, L.h - 0.05, 0.6], [-0.6, 0.6, zb + 0.4], 1.0);
  }

  garage(room, L) {
    const zb = -L.d / 2;
    const part = this.namer(room);
    // sectional door (side wall), left open a panel's height for air
    for (let k = 1; k < 6; k++) part('door').add(this.box(this.mat.white, 0.05, 0.4, 2.6, -L.w / 2 + 0.04, 0.22 + k * 0.42, 1.0));
    for (let k = 1; k < 6; k++) part('door').add(this.box(this.mat.steel, 0.06, 0.03, 2.62, -L.w / 2 + 0.06, 0.03 + k * 0.42, 1.0));
    // daylight under the door: the driveway outside and a pale spill of light on the floor
    const out = canvasTex(256, 64, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#fffaf0');
      grd.addColorStop(0.45, '#e9e2d2');
      grd.addColorStop(0.5, '#6d6a64');
      grd.addColorStop(1, '#4a4844');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
    });
    part('door').add(this.mesh(new THREE.PlaneGeometry(2.6, 0.42), this.dayMat(new THREE.MeshBasicMaterial({ map: out }), [0.1, 0.12, 0.22]), -L.w / 2 + 0.002, 0.21, 1.0, Math.PI / 2, false));
    const spill = this.mesh(new THREE.PlaneGeometry(0.7, 2.5), this.dayMat(new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.3, depthWrite: false }), [0.3, 0.4, 0.7, 0.15]), -L.w / 2 + 0.38, 0.006, 1.0, 0, false);
    spill.rotation.x = -Math.PI / 2;
    part('daylight').add(spill);
    part('door').add(this.box(this.mat.steel, 0.06, 2.6, 0.06, -L.w / 2 + 0.06, 1.3, -0.33), this.box(this.mat.steel, 0.06, 2.6, 0.06, -L.w / 2 + 0.06, 1.3, 2.33));
    // workbench + pegboard + tools
    const bx = L.w / 2 - 1.0;
    part('workbench').add(this.rbox(this.mat.wood, 1.8, 0.05, 0.65, 0.01, bx, 0.9, zb + 0.35));
    for (const x of [bx - 0.85, bx + 0.85]) for (const z of [zb + 0.08, zb + 0.62]) part('workbench').add(this.box(this.mat.steel, 0.05, 0.88, 0.05, x, 0.44, z));
    part('workbench').add(this.box(this.mat.steel, 1.75, 0.03, 0.55, bx, 0.25, zb + 0.35));
    part('code poster').add(this.mesh(new THREE.PlaneGeometry(0.6, 0.8), new THREE.MeshStandardMaterial({ map: T.code(), roughness: 0.5 }), -0.6, 2.05, zb + 0.02, 0, false));
    part('mural').add(this.mesh(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshStandardMaterial({ map: gnomeMural('GNOMES AT WORK'), transparent: true, roughness: 0.9 }), 0.7, 2.15, zb + 0.02, 0, false));
    const gfig = figurine('classic');
    gfig.scale.setScalar(0.22);
    gfig.position.set(L.w / 2 - 0.5, 0.935, zb + 0.5); // in front of the card boxes on the bench
    gfig.rotation.y = -0.5;
    gfig.userData.name = 'figurine';
    room.add(gfig);
    const peg = this.mesh(new THREE.PlaneGeometry(1.7, 0.9), new THREE.MeshStandardMaterial({ map: T.peg(), roughness: 0.8 }), bx, 1.55, zb + 0.015, 0, false);
    part('workbench').add(peg);
    const tools = [[-0.6, 1.6, 0.04, 0.32, this.mat.red], [-0.35, 1.55, 0.03, 0.26, this.mat.steel], [-0.1, 1.6, 0.05, 0.22, this.mat.black], [0.2, 1.5, 0.12, 0.05, this.mat.orange], [0.5, 1.6, 0.03, 0.34, this.mat.steel]];
    for (const [x, y, w, h, m] of tools) part('workbench').add(this.box(m, w, h, 0.02, bx + x, y, zb + 0.04));
    const tbx = -L.w / 2 + 0.45;
    part('tool cabinet').add(this.rbox(this.mat.red, 0.5, 0.75, 0.42, 0.02, tbx, 0.375, zb + 0.3)); // tool cabinet
    for (let k = 0; k < 3; k++) part('tool cabinet').add(this.box(this.mat.steel, 0.46, 0.015, 0.02, tbx, 0.18 + k * 0.22, zb + 0.515));
    // cardboard boxes, cable reel, trash bin
    const cb = new THREE.MeshStandardMaterial({ map: T.cardboard(), roughness: 0.9 });
    part('cardboard boxes').add(this.box(cb, 0.5, 0.36, 0.4, L.w / 2 - 0.5, 0.18, 0.6, 0.2), this.box(cb, 0.42, 0.3, 0.36, L.w / 2 - 0.55, 0.51, 0.62, -0.1));
    part('cable reel').add(this.cyl(this.mat.orange, 0.18, 0.18, 0.12, 1.0, 0.18, 1.2));
    part('trash bin').add(this.cyl(this.mat.steel, 0.2, 0.17, 0.55, L.w / 2 - 0.4, 0.275, 1.6));
    // fluorescent tubes + area light
    for (const x of [-1.6, 0, 1.6]) {
      part(`tube ${x}`).add(this.box(this.mat.white, 1.25, 0.05, 0.14, x, L.h - 0.06, -0.4, 0, false));
      part(`tube ${x}`).add(this.box(this.lampMat(0xfff6e4, 1.0), 1.2, 0.02, 0.05, x, L.h - 0.09, -0.4, 0, false));
      this.areaLight(room, 0xfff1dc, 7, 1.2, 0.1, [x, L.h - 0.1, -0.4], [x, 0, -0.4]);
    }
    this.keyLight(room, 0xfff0d8, 18, [1.2, L.h - 0.1, 1.2], [-0.4, 0.5, zb + 0.5], 0.95);
    this.shelving(room, this.roomIndex);
  }

  depot(room, L) {
    const zb = -L.d / 2;
    const part = this.namer(room);
    // steel columns (I-beams) at the side walls; none in the middle, where it stood in front of the racks
    for (const x of [-L.w / 2 + 1.2, L.w / 2 - 1.2]) {
      const g = new THREE.Group();
      g.add(this.box(this.mat.steel, 0.22, L.h, 0.02, 0, L.h / 2, -0.1), this.box(this.mat.steel, 0.22, L.h, 0.02, 0, L.h / 2, 0.1), this.box(this.mat.steel, 0.02, L.h, 0.2, 0, L.h / 2, 0));
      g.position.set(x, 0, 1.8);
      part(`column ${x}`).add(g);
      part(`column ${x}`).add(this.box(this.mat.glow(0xd9a032, 0.15), 0.26, 0.3, 0.26, x, 0.15, 1.8));
    }
    // pallet rack and boxes (background, right)
    const rx = L.w / 2 - 1.1;
    for (const z of [-1.4, 0.6]) {
      for (const y of [0.05, 1.2, 2.35]) part(`pallet rack ${z}`).add(this.box(this.mat.orange, 0.12, 0.1, 1.6, rx - 0.5, y + 0.05, z), this.box(this.mat.orange, 0.12, 0.1, 1.6, rx + 0.5, y + 0.05, z));
      for (const x of [rx - 0.5, rx + 0.5]) for (const zz of [z - 0.78, z + 0.78]) part(`pallet rack ${z}`).add(this.box(this.mat.steel, 0.08, 3.2, 0.08, x, 1.6, zz));
      const cb = new THREE.MeshStandardMaterial({ map: T.cardboard(), roughness: 0.9 });
      for (const y of [0.15, 1.3]) {
        part(`pallet rack ${z}`).add(this.box(this.mat.wood, 1.0, 0.12, 1.2, rx, y + 0.06, z));
        part(`pallet rack ${z}`).add(this.box(cb, 0.9, 0.7, 1.1, rx, y + 0.47, z));
      }
    }
    // cable tray (top of the back wall) and cable bundles
    part('cable tray').add(this.box(this.mat.steel, L.w * 0.9, 0.06, 0.35, 0, L.h - 0.7, zb + 0.35));
    for (let k = 0; k < 6; k++) part('cable tray').add(this.cyl(this.mat.cable, 0.02, 0.02, L.w * 0.88, 0, L.h - 0.64, zb + 0.22 + k * 0.05).rotateZ(Math.PI / 2));
    // industrial wall fan (spins)
    const fan = new THREE.Group();
    fan.add(this.box(this.mat.steel, 0.1, 1.2, 1.2, 0, 0, 0));
    const blades = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const b = this.box(this.mat.black, 0.03, 0.5, 0.16, 0.08, 0.25, 0);
      const arm = new THREE.Group();
      arm.rotation.x = (k / 4) * Math.PI * 2;
      arm.add(b);
      blades.add(arm);
    }
    fan.add(blades);
    fan.position.set(-L.w / 2 + 0.06, 3.5, -2.0); // high on the wall, beside the loading door
    part('wall fan').add(fan);
    this.spin.push({ obj: blades, axis: 'x', speed: 3 });
    part('code poster').add(this.mesh(new THREE.PlaneGeometry(1.2, 1.6), new THREE.MeshStandardMaterial({ map: T.code(), roughness: 0.5 }), -2.6, 2.6, zb + 0.02, 0, false));
    part('mural').add(this.mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshStandardMaterial({ map: gnomeMural('GNOMES AT WORK'), transparent: true, roughness: 0.9 }), 0.2, 3.0, zb + 0.03, 0, false)); // above the trophy shelf
    part('web screen').add(this.box(this.mat.black, 1.3, 0.78, 0.05, 2.2, 2.75, zb + 0.03));
    part('web screen').add(this.mesh(new THREE.PlaneGeometry(1.22, 0.69), this.mat.screen, 2.2, 2.75, zb + 0.06, 0, false)); // the live farm monitor
    // fire extinguisher
    part('extinguisher').add(this.cyl(this.mat.red, 0.08, 0.08, 0.5, -L.w / 2 + 0.15, 0.6, 1.8), this.box(this.mat.white, 0.02, 0.3, 0.3, -L.w / 2 + 0.02, 1.4, 1.8));
    // high-bay ceiling lamps
    for (const x of [-3, 0, 3]) {
      part(`lamp ${x}`).add(this.cyl(this.mat.steel, 0.12, 0.35, 0.28, x, L.h - 0.5, -0.6));
      part(`lamp ${x}`).add(this.cyl(this.lampMat(0xf6f8ff, 1.0), 0.3, 0.3, 0.01, x, L.h - 0.645, -0.6));
      part(`lamp ${x}`).add(this.cyl(this.mat.black, 0.006, 0.006, 0.5, x, L.h - 0.12, -0.6, 6));
    }
    this.keyLight(room, 0xf4f6ff, 40, [0, L.h - 0.6, 0.6], [0, 0.4, zb + 0.6], 1.05);
    this.keyLight(room, 0xf4f6ff, 18, [-3, L.h - 0.6, -0.4], [-2.5, 0.3, zb + 0.6], 0.9);
    this.shelving(room, this.roomIndex);
  }

  datacenter(room, L) {
    const zb = -L.d / 2;
    const part = this.namer(room);
    // back row: closed server cabinets (with blinking LEDs)
    const cab = new THREE.MeshStandardMaterial({ map: T.cabinet(), metalness: 0.6, roughness: 0.45 });
    const ledMats = [this.mat.glow(0x6fbf8e, 2), this.mat.glow(0x86a9d6, 2), this.mat.glow(0xf2a23a, 1.6)];
    for (let k = 0; k < 14; k++) {
      const x = -L.w / 2 + 0.75 + k * 0.82;
      part(`cabinet ${k}`).add(this.box(this.mat.black, 0.8, 2.1, 1.1, x, 1.05, zb + 0.7));
      part(`cabinet ${k}`).add(this.box(cab, 0.74, 2.0, 0.01, x, 1.05, zb + 1.26, 0, false));
      for (let j = 0; j < 10; j++) {
        const led = this.box(ledMats[(k + j) % 3], 0.02, 0.012, 0.005, x - 0.28 + ((j * 7) % 5) * 0.03, 0.35 + j * 0.15, zb + 1.27, 0, false);
        part(`cabinet ${k}`).add(led);
        this.blink.push({ obj: led, phase: Math.random() * 10, rate: 0.5 + Math.random() * 3 });
      }
    }
    // cold-aisle floor light and overhead cable ladder
    part('aisle light').add(this.box(this.mat.glow(0x86a9d6, 0.8), L.w * 0.85, 0.005, 0.04, 0, 0.004, zb + 1.9, 0, false));
    part('aisle light 2').add(this.box(this.mat.glow(0x86a9d6, 0.8), L.w * 0.85, 0.005, 0.04, 0, 0.004, 0.3, 0, false));
    for (const z of [zb + 0.7, -0.6]) {
      part(`ladder ${z}`).add(this.box(this.mat.steel, L.w * 0.92, 0.04, 0.03, 0, L.h - 0.6, z - 0.25), this.box(this.mat.steel, L.w * 0.92, 0.04, 0.03, 0, L.h - 0.6, z + 0.25));
      for (let k = -14; k <= 14; k++) part(`ladder ${z}`).add(this.box(this.mat.steel, 0.03, 0.03, 0.5, k * 0.42, L.h - 0.6, z, 0, false));
      for (let c = 0; c < 4; c++) part(`ladder ${z}`).add(this.cyl([this.mat.cable, this.mat.riser, this.mat.cable, this.mat.orange][c], 0.018, 0.018, L.w * 0.9, 0, L.h - 0.56, z - 0.15 + c * 0.1, 8).rotateZ(Math.PI / 2));
    }
    // fire sprinkler pipe and exit sign
    part('sprinkler').add(this.cyl(this.mat.red, 0.04, 0.04, L.w * 0.95, 0, L.h - 0.2, 0.8).rotateZ(Math.PI / 2));
    part('exit sign').add(this.box(this.mat.glow(0x3fcf6e, 1.4), 0.4, 0.16, 0.02, -L.w / 2 + 1.0, 2.6, zb + 0.02, 0, false));
    // gnome emblem on the wall (lit) and small Hazen decals on the cabinet doors
    const mural = gnomeMural('GNOMES AT WORK');
    part('mural').add(this.mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshStandardMaterial({ map: mural, emissive: 0xffffff, emissiveMap: mural, emissiveIntensity: 0.25, transparent: true, roughness: 0.8 }), -2.6, 3.0, zb + 0.03, 0, false));
    for (let k = 0; k < 14; k++) {
      const x = -L.w / 2 + 0.75 + k * 0.82;
      part(`cabinet ${k}`).add(this.mesh(new THREE.PlaneGeometry(0.11, 0.11), this.mat.hazenDecal, x, 1.95, zb + 1.272, 0, false));
    }
    part('web screen').add(this.box(this.mat.black, 1.5, 0.9, 0.05, 3.2, 3.0, zb + 0.03));
    part('web screen').add(this.mesh(new THREE.PlaneGeometry(1.42, 0.8), this.mat.screen, 3.2, 3.0, zb + 0.06, 0, false)); // the live farm monitor
    const dfig = figurine('classic');
    dfig.scale.setScalar(0.3);
    dfig.position.set(-L.w / 2 + 0.6, 2.013, 2.2); // standing on the CRAC unit
    dfig.rotation.y = 0.6;
    dfig.userData.name = 'figurine';
    room.add(dfig);
    // air conditioning (CRAC) unit
    part('CRAC').add(this.box(this.mat.white, 1.0, 2.0, 0.8, -L.w / 2 + 0.6, 1.0, 2.2));
    part('CRAC').add(this.box(this.mat.black, 0.8, 0.8, 0.01, -L.w / 2 + 1.105, 1.4, 2.2, Math.PI / 2, false));
    // ceiling panels
    for (const x of [-4, -1.3, 1.3, 4]) {
      part(`panel ${x}`).add(this.box(this.lampMat(0xe4eeff, 0.9), 1.1, 0.02, 0.5, x, L.h - 0.03, -0.1, 0, false));
      this.areaLight(room, 0xe4eeff, 5, 1.1, 0.5, [x, L.h - 0.05, -0.1], [x, 0, -0.1]);
    }
    this.keyLight(room, 0xe6efff, 30, [0, L.h - 0.3, 1.6], [0, 0.4, -0.6], 1.0);
    this.shelving(room, this.roomIndex);
  }

  // Big axial fan in a square frame (exhaust/intake); blades spin around the frame's normal.
  wallFan(room, size, x, y, z, ry, speed = 4) {
    const fan = new THREE.Group();
    fan.add(this.box(this.mat.steel, size, size, 0.08, 0, 0, 0));
    fan.add(this.cyl(this.mat.black, size * 0.46, size * 0.46, 0.09, 0, 0, 0, 32).rotateX(Math.PI / 2));
    const blades = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const arm = new THREE.Group();
      arm.rotation.z = (k / 5) * Math.PI * 2;
      const b = this.box(this.mat.steel, size * 0.16, size * 0.4, 0.012, size * 0.04, size * 0.21, 0.05, 0, false); // spins: no shadow
      b.rotation.y = 0.5;
      arm.add(b);
      blades.add(arm);
    }
    const hub = this.cyl(this.mat.steel, size * 0.07, size * 0.07, 0.06, 0, 0, 0.05, 16).rotateX(Math.PI / 2);
    hub.castShadow = false;
    blades.add(hub);
    fan.add(blades);
    for (let k = -2; k <= 2; k++) fan.add(this.box(this.mat.steel, size * 0.92, 0.008, 0.008, 0, k * size * 0.18, 0.1, 0, false));
    fan.position.set(x, y, z);
    fan.rotation.y = ry;
    fan.userData.name = `wall fan ${z}`;
    room.add(fan);
    this.spin.push({ obj: blades, axis: 'z', speed });
  }

  // 40 ft mining container: ribbed steel walls, plywood floor, exhaust fans in the end wall,
  // intake louvres above the racks, LED tubes, breaker panel, extinguisher.
  container(room, L) {
    const zb = -L.d / 2;
    // exhaust fans in the end wall (left)
    for (const z of [-0.45, 0.45]) this.wallFan(room, 0.8, -L.w / 2 + 0.06, 1.55, z, Math.PI / 2, 5);
    // intake louvres on the back wall, above the racks
    for (let x = -2.2; x <= 2.2; x += 1.1) {
      const lv = new THREE.Group();
      lv.userData.name = `louvre ${x.toFixed(1)}`;
      room.add(lv);
      lv.add(this.box(this.mat.steel, 0.9, 0.5, 0.03, x, 1.95, zb + 0.02));
      for (let k = 0; k < 6; k++) lv.add(this.box(this.mat.black, 0.84, 0.012, 0.05, x, 1.74 + k * 0.08, zb + 0.05, 0, false).rotateX(0.6));
    }
    // ceiling rail with LED tubes
    room.add(this.box(this.mat.steel, L.w, 0.06, 0.08, 0, L.h - 0.04, 0));
    for (const x of [-2.1, 0, 2.1]) {
      room.add(this.box(this.lampMat(0xf1f6ff, 1.4), 1.2, 0.03, 0.04, x, L.h - 0.09, 0.1, 0, false));
      this.areaLight(room, 0xf1f6ff, 6, 1.2, 0.1, [x, L.h - 0.1, 0.1], [x, 0, 0.1]);
    }
    // cable tray along the back wall
    const tray = new THREE.Group();
    tray.userData.name = 'cable tray';
    room.add(tray);
    tray.add(this.box(this.mat.steel, L.w * 0.9, 0.04, 0.22, 0.2, 1.5, zb + 0.13));
    for (let c = 0; c < 3; c++) tray.add(this.cyl([this.mat.cable, this.mat.orange, this.mat.cable][c], 0.014, 0.014, L.w * 0.88, 0.2, 1.53, zb + 0.07 + c * 0.06, 8).rotateZ(Math.PI / 2));
    // breaker panel with a warning label, near the door end
    const px = L.w / 2 - 0.34; // clear of the rack's end post and the door frame
    // (below the cable tray, which runs at 1.48–1.54 m)
    const panel = new THREE.Group();
    panel.userData.name = 'breaker panel';
    room.add(panel);
    panel.add(this.box(this.mat.steel, 0.45, 0.6, 0.14, px, 1.15, zb + 0.08));
    panel.add(this.box(this.mat.glow(0xf2c21a, 0.4), 0.12, 0.1, 0.005, px, 1.32, zb + 0.152, 0, false));
    for (let k = 0; k < 6; k++) panel.add(this.box(this.mat.black, 0.03, 0.06, 0.03, px - 0.15 + k * 0.06, 1.05, zb + 0.165));
    panel.add(this.cyl(this.mat.cable, 0.03, 0.03, 0.5, px, 0.6, zb + 0.08, 8));
    // fire extinguisher and the gnome emblem
    room.add(this.cyl(this.mat.red, 0.07, 0.07, 0.45, -L.w / 2 + 0.25, 0.25, 0.75, 16), this.cyl(this.mat.black, 0.02, 0.02, 0.08, -L.w / 2 + 0.25, 0.52, 0.75, 8));
    room.add(this.mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshStandardMaterial({ map: gnomeMural('GNOMES AT WORK'), transparent: true, roughness: 0.9 }), -L.w / 2 + 0.012, 0.75, 0, Math.PI / 2, false)); // end wall, below the exhaust fans
    this.keyLight(room, 0xfff3e0, 14, [1.2, L.h - 0.1, 1.0], [0, 0.6, zb + 0.5], 1.0);
    this.shelving(room, this.roomIndex);
  }

  // Arctic hall: a cold, hydro-powered hall. Insulated panels, a long window band with the aurora
  // and a lit dam, intake fans in the side wall with snow blown in, overhead ducts.
  arctic(room, L) {
    const zb = -L.d / 2;
    const part = this.namer(room);
    // window band on the back wall, above the racks
    const view = T.aurora();
    const winY = 3.3;
    for (const x of [-4.8, -1.6, 1.6, 4.8]) {
      part(`window ${x}`).add(this.mesh(new THREE.PlaneGeometry(3.0, 1.5), this.dayMat(new THREE.MeshBasicMaterial({ map: view }), [0.28, 0.32, 0.45]), x, winY, zb + 0.02, 0, false));
      part(`window ${x}`).add(this.box(this.mat.steel, 3.1, 0.08, 0.08, x, winY + 0.78, zb + 0.05), this.box(this.mat.steel, 3.1, 0.08, 0.08, x, winY - 0.78, zb + 0.05));
      for (const dx of [-1.55, 0, 1.55]) part(`window ${x}`).add(this.box(this.mat.steel, 0.08, 1.6, 0.08, x + dx, winY, zb + 0.05));
      part(`window ${x}`).add(this.mesh(new THREE.PlaneGeometry(3.0, 1.5), this.frostMat(), x, winY, zb + 0.03, 0, false)); // frost in the corners
    }
    this.areaLight(room, 0x7fd8c0, 3, 12, 1.4, [0, winY, zb + 0.1], [0, 1, 0], true);
    // intake fans in the side wall, frost and snow blown in
    for (const z of [-2.6, 0, 2.6]) this.wallFan(room, 1.3, -L.w / 2 + 0.07, 2.4, z, Math.PI / 2, 3);
    const snow = new THREE.MeshStandardMaterial({ color: 0xf4f8fb, roughness: 0.95 });
    let seed = 7; // fixed drifts: the same room on every rebuild
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let k = 0; k < 9; k++) {
      const sx = 1 + rnd() * 0.5;
      // a drift against the wall (half sunk into the floor, never through the wall)
      const m = this.mesh(new THREE.SphereGeometry(0.5, 16, 10), snow, -L.w / 2 + 0.5 * sx + 0.01 + rnd() * 0.3, -0.32, -3.3 + k * 0.8, 0, false);
      m.scale.set(sx, 0.75, 1.2);
      part('snow').add(m);
    }
    part('frost').add(this.box(new THREE.MeshStandardMaterial({ color: 0xdfeaf2, roughness: 0.3, metalness: 0.1, transparent: true, opacity: 0.6 }), 0.02, 4.4, L.d * 0.9, -L.w / 2 + 0.012, 2.4, 0, 0, false));
    // overhead cold-air duct along the back wall, above the windows
    part('duct').add(this.cyl(this.mat.white, 0.26, 0.26, L.w * 0.95, 0, L.h - 0.32, zb + 0.5, 24).rotateZ(Math.PI / 2));
    for (let x = -6; x <= 6; x += 3) part('duct').add(this.cyl(this.mat.steel, 0.28, 0.28, 0.06, x, L.h - 0.32, zb + 0.5, 24).rotateZ(Math.PI / 2));
    // ceiling light rows
    for (const x of [-5, -1.7, 1.7, 5]) {
      part(`ceiling light ${x}`).add(this.box(this.lampMat(0xe8f4ff, 1.0), 1.6, 0.03, 0.3, x, L.h - 0.05, -1.0, 0, false));
      this.areaLight(room, 0xe8f4ff, 5, 1.6, 0.3, [x, L.h - 0.07, -1.0], [x, 0, -1.0]);
    }
    // walkway markings and a lit sign: 100% hydro power
    part('walkway line').add(this.box(new THREE.MeshStandardMaterial({ color: 0xe8c33a, roughness: 0.6 }), L.w * 0.8, 0.004, 0.06, 0, 0.003, zb + 2.6, 0, false));
    part('walkway line 2').add(this.box(new THREE.MeshStandardMaterial({ color: 0xe8c33a, roughness: 0.6 }), L.w * 0.8, 0.004, 0.06, 0, 0.003, 1.6, 0, false));
    const mural = gnomeMural('GNOMES AT WORK');
    part('mural').add(this.mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshStandardMaterial({ map: mural, emissive: 0xffffff, emissiveMap: mural, emissiveIntensity: 0.25, transparent: true, roughness: 0.8 }), -L.w / 2 + 0.04, 2.4, 1.3, Math.PI / 2, false)); // side wall, between two intake fans
    part('hydro sign').add(this.box(this.mat.glow(0x3fcfae, 1.2), 1.9, 0.26, 0.04, L.w / 2 - 1.2, 1.75, zb + 0.04, 0, false));
    // a gnome figurine on a crate by the door
    part('crate').add(this.box(this.mat.wood, 0.6, 0.5, 0.6, L.w / 2 - 0.8, 0.25, 2.6));
    const fig = figurine('winter');
    fig.scale.setScalar(0.35);
    fig.position.set(L.w / 2 - 0.8, 0.515, 2.6);
    fig.rotation.y = -0.6;
    fig.userData.name = 'figurine';
    room.add(fig);
    this.keyLight(room, 0xdcecff, 34, [0, L.h - 0.3, 2.0], [0, 0.4, zb + 1.3], 1.0);
    this.shelving(room, this.roomIndex);
  }

  // Rig racks (part of the room's structure).
  shelving(room, i) {
    const spots = this.rigSpots(i).slice(0, ROOMS[i].rigs);
    const rw = rigModel(ROOMS[i].slots).W;
    const xs = spots.map((s) => s.x);
    const minX = Math.min(...xs) - rw / 2 - 0.12;
    const maxX = Math.max(...xs) + rw / 2 + 0.12;
    const levels = Math.max(...spots.map((s) => s.lv)) + 1;
    const z = spots[0].z;
    const y0 = spots[0].y;
    const w = maxX - minX;
    const cx = (minX + maxX) / 2;
    const beam = LAY[i].beam === 'orange' ? this.mat.orange : this.mat.steel;
    const g = new THREE.Group();
    for (let lv = 0; lv < levels; lv++) {
      const y = y0 + lv * 0.78 - 0.02;
      g.add(this.box(this.mat.steel, w, 0.02, 0.6, cx, y, z, 0, true));
      // beams 3 mm longer than the deck at each end, so their end faces do not share a plane with it
      g.add(this.box(beam, w + 0.006, 0.06, 0.04, cx, y - 0.03, z + 0.3), this.box(beam, w + 0.006, 0.06, 0.04, cx, y - 0.03, z - 0.3));
    }
    const top = y0 + levels * 0.78 + 0.05;
    // middle posts stand in the gaps between rigs (at most 2.2 m apart), never in front of a rig, where
    // one used to hide the garage's third rig label
    const posts = [minX, maxX];
    const cols = [...new Set(xs)].sort((a, b) => a - b);
    const gaps = cols.slice(1).map((x, k) => (x + cols[k]) / 2);
    let last = minX;
    gaps.forEach((gx, k) => {
      if ((gaps[k + 1] ?? maxX) - last > 2.2) {
        posts.push(gx);
        last = gx;
      }
    });
    for (const x of posts) for (const dz of [-0.3, 0.3]) g.add(this.box(beam, 0.05, top, 0.05, x, top / 2, z + dz));
    g.userData.name = 'rack';
    room.add(g);
  }

  // ---------- hardware (dynamic) ----------
  // d: { room, rigs: [[{id,t,oc,on}|null]], selected }
  update(d) {
    this.lastData = d;
    if (d.room !== this.roomIndex) this.buildRoom(d.room);
    this.renderer.shadowMap.needsUpdate = true; // rigs and cards are rebuilt below
    for (const o of [...this.dyn.children]) {
      this.dyn.remove(o);
      if (o.isInstancedMesh) o.dispose();
      if (o.isLineSegments) o.geometry.dispose(); // selection outline
    }
    this.pickMap = [];
    const spots = this.rigSpots(d.room);
    const n = ROOMS[d.room].slots;
    const rig = rigModel(n);
    const rigM = [];
    const cards = []; // {t, m, on, oc, id}
    const filledPerRig = [];
    d.rigs.forEach((slots, r) => {
      const s = spots[r];
      if (!s) return;
      const m = new THREE.Matrix4().makeTranslation(s.x, s.y, s.z);
      rigM.push(m);
      const filled = [];
      slots.forEach((c, k) => {
        if (!c || this.pending.has(c.id)) {
          filled.push(null);
          return;
        }
        const cm = m.clone().multiply(new THREE.Matrix4().makeTranslation(rig.slotX(k), 0.21, -0.02));
        cards.push({ ...c, m: cm });
        filled.push(gpuModel(c.t).dims);
      });
      filledPerRig.push({ m, filled });
    });

    // rig parts
    for (const p of rig.parts) {
      const im = new THREE.InstancedMesh(p.geo, this.mat[p.mat], rigM.length);
      rigM.forEach((m, k) => im.setMatrixAt(k, m));
      im.castShadow = !!p.cast && !MOBILE;
      im.receiveShadow = true;
      this.dyn.add(im);
    }
    // PSU LEDs
    const leds = new THREE.InstancedMesh(this.shared.led, this.mat.led, rigM.length);
    rigM.forEach((m, k) => leds.setMatrixAt(k, m.clone().multiply(new THREE.Matrix4().makeTranslation(rig.psu.x + 0.062, rig.psu.y + 0.002, rig.psuFront - 0.006))));
    this.dyn.add(leds);
    // Hazen sticker on each power supply
    rigM.forEach((m) => {
      const st = new THREE.Mesh(this.shared.sticker, this.mat.hazenDecal);
      // on the side of the power supply, next to its label
      st.applyMatrix4(m.clone().multiply(new THREE.Matrix4().makeTranslation(rig.psu.x + 0.0757, 0.057, rig.psu.z + 0.058)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)));
      this.dyn.add(st);
    });
    // realm path labels on each rig's front rail (r/miner/rig-01 …)
    rigM.forEach((m, k) => {
      const txt = `r/miner/rig-${String(k + 1).padStart(2, '0')}`;
      if (!this.labelTex.has(txt)) this.labelTex.set(txt, T.label(txt));
      if (!this.shared.labelMat.has(txt)) this.shared.labelMat.set(txt, new THREE.MeshStandardMaterial({ map: this.labelTex.get(txt), roughness: 0.8 }));
      const lab = new THREE.Mesh(this.shared.label, this.shared.labelMat.get(txt));
      // a plate clipped onto the rail's groove: in front of the groove strip (its face is at D/2 + 0.0135),
      // which used to cross the text as a dark line
      lab.applyMatrix4(m.clone().multiply(new THREE.Matrix4().makeTranslation(-rig.W / 2 + 0.12, 0.2, rig.D / 2 + 0.0155)));
      this.dyn.add(lab);
    });
    // cables (merged, in world coordinates)
    const power = [];
    const usb = [];
    for (const { m, filled } of filledPerRig) {
      // cable geometry is built once per (rig size, card layout) and shared; rigs place it by matrix
      const key = n + ':' + filled.map((f) => (f ? `${f.L.toFixed(3)},${f.Hc.toFixed(3)}` : '-')).join(';');
      if (!this.cableCache.has(key)) {
        if (this.cableCache.size > 300) this.cableCache.clear();
        this.cableCache.set(key, cableGeometry(rig, filled));
      }
      const c = this.cableCache.get(key);
      if (c.power) power.push([c.power, m]);
      if (c.usb) usb.push([c.usb, m]);
    }
    for (const [list, mat] of [[power, this.mat.cable], [usb, this.mat.riser]]) {
      for (const [geo, m] of list) {
        const cm = new THREE.Mesh(geo, mat);
        cm.applyMatrix4(m);
        cm.castShadow = false;
        this.dyn.add(cm);
      }
    }

    // cards: one InstancedMesh per tier × part
    const byTier = new Map();
    for (const c of cards) {
      if (!byTier.has(c.t)) byTier.set(c.t, []);
      byTier.get(c.t).push(c);
    }
    const fans = [];
    for (const [t, list] of byTier) {
      const model = gpuModel(t);
      for (const p of model.parts) {
        const im = new THREE.InstancedMesh(p.geo, this.mat[p.mat], list.length);
        list.forEach((c, k) => im.setMatrixAt(k, c.m));
        im.castShadow = !!p.cast && !MOBILE;
        im.receiveShadow = true;
        im.userData.pick = list.map((c) => c.id);
        this.pickMap.push(im);
        this.dyn.add(im);
      }
      const on = list.filter((c) => c.on && !c.rgb);
      const onRgb = list.filter((c) => c.on && c.rgb);
      const off = list.filter((c) => !c.on);
      for (const [grp, mat] of [[on, this.mat.tier[t - 1]], [onRgb, this.mat.rgb], [off, this.mat.off]]) {
        if (!grp.length) continue;
        const im = new THREE.InstancedMesh(model.strip, mat, grp.length);
        grp.forEach((c, k) => im.setMatrixAt(k, c.m));
        this.dyn.add(im);
      }
      // RGB edition: light rings around the fans (dark when the card is switched off)
      const rgbAll = list.filter((c) => c.rgb);
      for (const [grp, mat] of [[onRgb, this.mat.rgb], [rgbAll.filter((c) => !c.on), this.mat.off]]) {
        if (!grp.length) continue;
        const im = new THREE.InstancedMesh(model.rings, mat, grp.length);
        grp.forEach((c, k) => im.setMatrixAt(k, c.m));
        this.dyn.add(im);
      }
      // Max cards: the pump cap (series colour, rainbow on RGB cards, dark when the card is off)
      if (model.pump) {
        for (const [grp, mat] of [[on, this.mat.pump[t - 1]], [onRgb, this.mat.pumpRgb], [off, this.mat.off]]) {
          if (!grp.length) continue;
          const im = new THREE.InstancedMesh(model.pump, mat, grp.length);
          grp.forEach((c, k) => im.setMatrixAt(k, c.m));
          this.dyn.add(im);
        }
      }
      const logo = new THREE.InstancedMesh(model.logo, this.mat.logo[t - 1], list.length);
      list.forEach((c, k) => logo.setMatrixAt(k, c.m));
      this.dyn.add(logo);
      // overclock markers
      const ocs = list.flatMap((c) => Array.from({ length: c.oc }, (_, j) => c.m.clone().multiply(new THREE.Matrix4().makeTranslation(model.dims.T / 2 - 0.006, model.dims.Hc + 0.004, model.dims.L / 2 - 0.015 - j * 0.012))));
      if (ocs.length) {
        const im = new THREE.InstancedMesh(this.shared.oc, this.mat.hot, ocs.length);
        ocs.forEach((m, k) => im.setMatrixAt(k, m));
        this.dyn.add(im);
      }
      for (const c of list) {
        for (const f of model.fans) fans.push({ base: c.m.clone().multiply(new THREE.Matrix4().makeTranslation(f.x, f.y, f.z)), r: f.r, on: c.on, speed: 22 + t * 3 + c.oc * 6, a: Math.random() * 6 });
      }
    }
    // rig fans: power supply (140 mm, on top) and the CPU cooler; rotor axis turned to vertical
    const up = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
    for (const m of rigM) {
      for (const f of rig.fans) fans.push({ base: m.clone().multiply(new THREE.Matrix4().makeTranslation(f.x, f.y, f.z)).multiply(up), r: f.r, on: true, speed: 14, a: Math.random() * 6 });
    }
    this.fanList = fans;
    this.rotors = fans.length ? new THREE.InstancedMesh(gpuModel(1).rotor, this.mat.fanBlade, fans.length) : null;
    if (this.rotors) {
      this.rotors.castShadow = false;
      this.dyn.add(this.rotors);
      this.updateRotors(0);
    }
    // selected card outline
    const sel = cards.find((c) => c.id === d.selected);
    if (sel) {
      const { L, Hc, T: Th } = gpuModel(sel.t).dims;
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(Th + 0.012, Hc + 0.012, L + 0.012)), this.mat.select);
      edges.applyMatrix4(sel.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, Hc / 2, 0)));
      this.dyn.add(edges);
    }
  }

  updateRotors(dt) {
    const S = new THREE.Matrix4();
    const R = new THREE.Matrix4();
    this.fanList.forEach((f, k) => {
      if (f.on) f.a += dt * f.speed;
      R.makeRotationX(f.a);
      S.makeScale(f.r, f.r, f.r);
      this.rotors.setMatrixAt(k, f.base.clone().multiply(R).multiply(S));
    });
    this.rotors.instanceMatrix.needsUpdate = true;
  }

  hitAt(x, y) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.raycaster.intersectObjects(this.pickMap, false)[0] ?? null;
  }
  pick(x, y) {
    const hit = this.hitAt(x, y);
    this.onPick(hit && hit.instanceId !== undefined ? { id: hit.object.userData.pick[hit.instanceId] } : null);
  }
  // index of the rig closest to a world point
  rigNear(p) {
    const spots = this.rigSpots(this.roomIndex);
    let best = 0;
    let bd = Infinity;
    spots.forEach((s, k) => {
      const d = (s.x - p.x) ** 2 + (s.y + 0.2 - p.y) ** 2;
      if (d < bd) { bd = d; best = k; }
    });
    return best;
  }

  frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.time += dt;
    if (this.rotors) this.updateRotors(dt);
    this.mat.rgb.map.offset.x = (this.time * 0.22) % 1; // RGB colours flow (all cards in sync)
    this.mat.pump[0].emissiveMap.rotation = -this.time * 1.1; // pump impellers spin (one texture for every series)
    this.mat.pumpRgb.emissiveMap.rotation = -this.time * 1.1;
    if (this.halo?.parent) this.mat.halo.opacity = 0.34 + 0.12 * Math.sin(this.time * 0.6); // the amber backlight breathes
    this.mat.screen.emissiveIntensity = this.screenHover ? 0.58 : 0.4;
    if (!this.frozen) this.step(dt); // frozen: test screenshots of one moment
    for (const s of this.spin) s.obj.rotation[s.axis] += dt * s.speed;
    for (const b of this.blink) b.obj.visible = Math.sin(this.time * b.rate + b.phase) > -0.3;
    if (this.fly) {
      const f = this.fly;
      f.t = Math.min(1, f.t + dt / f.dur);
      const e = f.t * f.t * (3 - 2 * f.t);
      this.camera.position.lerpVectors(f.p0, f.p1, e);
      this.controls.target.lerpVectors(f.t0, f.t1, e);
      if (f.t >= 1) this.fly = null;
      this.lastInput = performance.now();
    }
    this.controls.update();
    this.clampView();
    if (this.usePost) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  // Simulation part of a frame (gnomes, boxes); also used by the test hook to fast-forward.
  step(dt) {
    for (const g of this.gnomes) g.update(dt);
    // boxes landing at the dock (a little drop and bounce)
    for (const p of this.parcels.children) {
      const u = p.userData;
      if (u.land === undefined || !u.atDock) continue;
      if (p.position.y > u.land || u.vy > 0) {
        u.vy -= 9.8 * this.gScale * dt;
        p.position.y += u.vy * dt;
        if (p.position.y <= u.land) {
          p.position.y = u.land;
          if (!u.thud) {
            u.thud = true;
            this.sfx('box'); // the box lands at the dock
          }
          u.vy = Math.abs(u.vy) > 0.4 * this.gScale ? -u.vy * 0.3 : 0;
        }
      }
    }
    // safety net: never leave a bought card hidden for long
    for (const [id, until] of this.pending) if (this.time > until) this.reveal(id);
  }
  advance(sec) {
    for (let t = 0; t < sec; t += 1 / 60) {
      this.time += 1 / 60;
      this.step(1 / 60);
    }
  }
}
