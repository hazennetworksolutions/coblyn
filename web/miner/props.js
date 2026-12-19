// Room props: furniture, clutter and machines that make each facility feel lived in. Everything is
// built from boxes, cylinders and a few canvas textures with cached materials, so Scene.batchStatic
// can merge a whole room's props into a handful of draw calls. Spinning fan blades are the only
// moving parts (registered in scene.spin, never merged).
import * as THREE from './vendor/three/three.module.js';
import { RoundedBoxGeometry } from './vendor/three/addons/geometries/RoundedBoxGeometry.js';
import { rigModel, gpuModel } from './models.js?v=7';
import { SERIES } from './economy.js?v=4';

const MOBILE = matchMedia('(max-width: 760px)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);

function tex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Simple seeded random: the same room always gets the same clutter (no reshuffle on a rebuild).
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class Props {
  constructor(scene) {
    this.sc = scene;
    this.mats = new Map();
    this.texs = new Map();
  }

  // ---------- materials and textures (cached: equal materials merge into one draw call) ----------
  m(color, rough = 0.7, metal = 0) {
    const k = `${color}|${rough}|${metal}`;
    if (!this.mats.has(k)) this.mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
    return this.mats.get(k);
  }
  glow(color, i = 1.2) {
    const k = `g${color}|${i}`;
    if (!this.mats.has(k)) this.mats.set(k, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: i }));
    return this.mats.get(k);
  }
  tm(key, make, o = {}) {
    if (!this.mats.has(key)) {
      const map = make();
      this.mats.set(key, new THREE.MeshStandardMaterial({ map, roughness: 0.6, ...(o.glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: o.glow } : {}), transparent: !!o.transparent }));
    }
    return this.mats.get(key);
  }
  sign(text, bg, fg, w = 512, h = 128, glow = 0) {
    return this.tm(`sign|${text}|${bg}|${fg}|${glow}`, () => tex(w, h, (g) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = fg;
      g.lineWidth = h * 0.05;
      g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
      g.fillStyle = fg;
      g.font = `700 ${Math.round(h * 0.42)}px "Space Grotesk", system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const lines = text.split('\n');
      lines.forEach((l, k) => g.fillText(l, w / 2, h / 2 + (k - (lines.length - 1) / 2) * h * 0.4, w * 0.9));
    }), { glow });
  }
  // the live farm monitor (screen.js), shared with every screen in the room
  dashboard() {
    return this.sc.mat.screen;
  }
  // Retail graphics-card boxes: one atlas texture with four designs (one per card series) and every
  // face mapped to its own region: printed sleeve on top (card illustration and series name), side
  // bands with the lid seam, barcode ends, a plain bottom. One material, so B() boxes made with it
  // still merge into a single draw call; the faces only get different UVs (see gpuBoxGeo).
  gpuBox() {
    if (!this.mats.has('gpubox')) {
      const map = tex(1024, 1024, (g) => {
        SERIES.forEach((sr, r) => {
          const col = `#${sr.color.toString(16).padStart(6, '0')}`;
          const y0 = r * 256;
          // top sleeve (0..512 × 256)
          const grd = g.createLinearGradient(0, y0, 512, y0 + 256);
          grd.addColorStop(0, '#101215');
          grd.addColorStop(1, '#1f242b');
          g.fillStyle = grd;
          g.fillRect(0, y0, 512, 256);
          g.save();
          g.beginPath();
          g.rect(0, y0, 512, 256);
          g.clip();
          g.globalAlpha = 0.85;
          g.fillStyle = col;
          g.beginPath();
          g.moveTo(0, y0 + 210);
          g.lineTo(512, y0 + 120);
          g.lineTo(512, y0 + 150);
          g.lineTo(0, y0 + 240);
          g.fill();
          g.globalAlpha = 1;
          // the card: shroud, three fans, a coloured edge
          g.translate(300, y0 + 128);
          g.rotate(-0.12);
          g.fillStyle = '#2b3038';
          g.beginPath();
          g.roundRect(-150, -52, 300, 104, 14);
          g.fill();
          g.fillStyle = col;
          g.fillRect(-150, 44, 300, 6);
          for (const fx of [-95, 0, 95]) {
            g.fillStyle = '#0c0e11';
            g.beginPath();
            g.arc(fx, -4, 42, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = '#555c66';
            g.lineWidth = 5;
            for (let k = 0; k < 7; k++) {
              const a = (k / 7) * Math.PI * 2;
              g.beginPath();
              g.arc(fx + Math.cos(a) * 18, -4 + Math.sin(a) * 18, 18, a + 1.2, a + 2.6);
              g.stroke();
            }
            g.fillStyle = col;
            g.beginPath();
            g.arc(fx, -4, 9, 0, Math.PI * 2);
            g.fill();
          }
          g.restore();
          g.fillStyle = col;
          g.font = '800 44px "Space Grotesk", system-ui, sans-serif';
          g.fillText(sr.name.toUpperCase(), 22, y0 + 52);
          g.fillStyle = '#e9e6df';
          g.font = '600 15px "Space Grotesk", system-ui, sans-serif';
          g.fillText('G R A P H I C S   C A R D', 24, y0 + 76);
          g.font = '700 18px monospace';
          g.fillText('8 GB', 450, y0 + 240);
          // side band (512..1024 × 128): lid seam on top, series band at the bottom
          g.fillStyle = '#14161a';
          g.fillRect(512, y0, 512, 128);
          g.fillStyle = '#3a4048';
          g.fillRect(512, y0 + 30, 512, 3);
          g.fillStyle = col;
          g.fillRect(512, y0 + 100, 512, 28);
          g.fillStyle = '#e9e6df';
          g.font = '800 34px "Space Grotesk", system-ui, sans-serif';
          g.fillText(`${sr.name.toUpperCase()}`, 530, y0 + 76);
          g.font = '600 18px "Space Grotesk", system-ui, sans-serif';
          g.fillStyle = '#9aa0a6';
          g.fillText('GRAPHICS CARD · 3 FANS', 720, y0 + 76);
          // end (512..768 × 128..256): name and a barcode
          g.fillStyle = '#14161a';
          g.fillRect(512, y0 + 128, 256, 128);
          g.fillStyle = '#3a4048';
          g.fillRect(512, y0 + 158, 256, 3);
          g.fillStyle = '#f4f1ea';
          g.fillRect(560, y0 + 176, 160, 60);
          g.fillStyle = '#111';
          let bx = 568;
          while (bx < 712) { const bw = 2 + ((bx * 7) % 5); g.fillRect(bx, y0 + 182, bw, 40); bx += bw + 2 + ((bx * 3) % 4); }
          g.fillStyle = col;
          g.fillRect(512, y0 + 240, 256, 16);
          // bottom (768..1024 × 128..256): plain board with a label
          g.fillStyle = '#1a1c20';
          g.fillRect(768, y0 + 128, 256, 128);
          g.fillStyle = '#9aa0a6';
          g.font = '500 14px monospace';
          g.fillText('MADE FOR MINERS', 790, y0 + 200);
        });
      });
      const m = new THREE.MeshStandardMaterial({ map, roughness: 0.42, metalness: 0.05 });
      m.userData.gpuAtlas = true;
      this.mats.set('gpubox', m);
    }
    return this.mats.get('gpubox');
  }
  // Box geometry with each face mapped to its region of the gpuBox atlas; the design (series) cycles.
  gpuBoxGeo(w, h, d) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const r = (this.gpuN = ((this.gpuN ?? -1) + 1) % 4);
    const row = r * 256;
    const reg = (x0, y0, x1, y1) => [x0 / 1024, 1 - (row + y1) / 1024, x1 / 1024, 1 - (row + y0) / 1024];
    const top = reg(0, 0, 512, 256);
    const side = reg(512, 0, 1024, 128);
    const end = reg(512, 128, 768, 256);
    const bottom = reg(768, 128, 1024, 256);
    const faces = [end, end, top, bottom, side, side]; // +x -x +y -y +z -z
    const uv = geo.attributes.uv;
    for (let f = 0; f < 6; f++) {
      const [u0, v0, u1, v1] = faces[f];
      for (let k = 0; k < 4; k++) {
        const i = f * 4 + k;
        uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
      }
    }
    return geo;
  }
  // Wall clock face, hands at 10:10 (the classic display pose).
  clockFace() {
    return this.tm('clock', () => tex(256, 256, (g, w) => {
      const c = w / 2;
      g.fillStyle = '#f4f1ea';
      g.beginPath();
      g.arc(c, c, c, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#222';
      g.lineCap = 'butt';
      for (let k = 0; k < 60; k++) {
        const a = (k / 60) * Math.PI * 2;
        const hour = k % 5 === 0;
        const quarter = k % 15 === 0;
        g.lineWidth = quarter ? 9 : hour ? 6 : 2;
        const r0 = c * (quarter ? 0.74 : hour ? 0.78 : 0.86);
        g.beginPath();
        g.moveTo(c + Math.sin(a) * r0, c - Math.cos(a) * r0);
        g.lineTo(c + Math.sin(a) * c * 0.92, c - Math.cos(a) * c * 0.92);
        g.stroke();
      }
      const hand = (turn, len, width, color, tail = 0.12) => {
        const a = turn * Math.PI * 2;
        g.strokeStyle = color;
        g.lineWidth = width;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(c - Math.sin(a) * c * tail, c + Math.cos(a) * c * tail);
        g.lineTo(c + Math.sin(a) * c * len, c - Math.cos(a) * c * len);
        g.stroke();
      };
      hand((10 + 10 / 60) / 12, 0.5, 11, '#1c1c1c'); // hour
      hand(10 / 60, 0.76, 7, '#1c1c1c'); // minute
      hand(35 / 60, 0.8, 2.5, '#c8402a', 0.2); // second
      g.fillStyle = '#c8402a';
      g.beginPath();
      g.arc(c, c, 8, 0, Math.PI * 2);
      g.fill();
    }));
  }
  stripes() {
    return this.tm('stripes', () => {
      const t = tex(128, 32, (g, w, h) => {
        g.fillStyle = '#e8c33a';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#1b1b1b';
        for (let x = -h; x < w; x += 32) {
          g.beginPath();
          g.moveTo(x, h);
          g.lineTo(x + 16, h);
          g.lineTo(x + 16 + h, 0);
          g.lineTo(x + h, 0);
          g.fill();
        }
      });
      t.wrapS = THREE.RepeatWrapping;
      return t;
    });
  }

  // ---------- primitives (added to a group; small parts cast no shadow) ----------
  mesh(g, geo, mat, x, y, z, cast = true) {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.castShadow = cast && !MOBILE;
    o.receiveShadow = true;
    g.add(o);
    return o;
  }
  B(g, mat, w, h, d, x, y, z, cast = true) {
    const geo = mat?.userData?.gpuAtlas ? this.gpuBoxGeo(w, h, d) : new THREE.BoxGeometry(w, h, d);
    return this.mesh(g, geo, mat, x, y, z, cast);
  }
  R(g, mat, w, h, d, r, x, y, z, cast = true) {
    return this.mesh(g, new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z, cast);
  }
  C(g, mat, r1, r2, h, x, y, z, seg = 16, cast = true) {
    return this.mesh(g, new THREE.CylinderGeometry(r1, r2, h, seg), mat, x, y, z, cast);
  }
  // horizontal cylinder along x (axis 'x') or z
  H(g, mat, r, len, x, y, z, axis = 'x', seg = 12, cast = true) {
    const o = this.C(g, mat, r, r, len, x, y, z, seg, cast);
    if (axis === 'x') o.rotation.z = Math.PI / 2;
    else o.rotation.x = Math.PI / 2;
    return o;
  }
  plane(g, mat, w, h, x, y, z, ry = 0) {
    const o = this.mesh(g, new THREE.PlaneGeometry(w, h), mat, x, y, z, false);
    o.rotation.y = ry;
    return o;
  }
  group(room, x, z, ry = 0, y = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    room.add(g);
    return g;
  }

  // ---------- props ----------
  pallet(room, x, z, ry = 0, y = 0) {
    const g = this.group(room, x, z, ry, y);
    const w = this.m(0xa8835a, 0.85);
    for (const dz of [-0.5, 0, 0.5]) this.B(g, w, 1.2, 0.1, 0.1, 0, 0.05, dz);
    for (let k = 0; k < 5; k++) this.B(g, w, 0.14, 0.025, 1.1, -0.52 + k * 0.26, 0.112, 0, false);
    return g;
  }
  // a pallet with shrink-wrapped boxes
  palletLoad(room, x, z, ry = 0, seed = 1) {
    const g = this.pallet(room, x, z, ry);
    const r = rng(seed);
    const cb = this.m(0xb08a5a, 0.9);
    const cb2 = this.m(0x9c7748, 0.9);
    const layers = 2 + Math.floor(r() * 2);
    for (let l = 0; l < layers; l++) {
      for (const dx of [-0.3, 0.3]) for (const dz of [-0.27, 0.27]) {
        if (l === layers - 1 && r() < 0.3) continue;
        this.B(g, r() < 0.5 ? cb : cb2, 0.56, 0.34, 0.5, dx, 0.3 + l * 0.35, dz, false);
      }
    }
    // shrink wrap: a pale translucent-looking shell (opaque, cheap)
    const wrap = this.m(0xd8dde2, 0.25, 0.05);
    this.B(g, wrap, 1.18, 0.008, 1.06, 0, 0.13 + layers * 0.35, 0, false);
    return g;
  }
  boxes(room, x, z, ry = 0, n = 3, seed = 2, gpu = false) {
    const g = this.group(room, x, z, ry);
    const r = rng(seed);
    const mat = gpu ? this.gpuBox() : this.m(0xb08a5a, 0.9);
    let y = 0;
    for (let k = 0; k < n; k++) {
      const w = gpu ? 0.35 : 0.35 + r() * 0.25;
      const h = gpu ? 0.085 : 0.22 + r() * 0.15;
      const d = gpu ? 0.2 : 0.3 + r() * 0.2;
      const b = this.B(g, mat, w, h, d, (r() - 0.5) * 0.06, y + h / 2, (r() - 0.5) * 0.06, k < 2);
      b.rotation.y = (r() - 0.5) * 0.4;
      y += h;
    }
    return g;
  }
  drum(room, x, z, color = 0x2f5d8a) {
    const g = this.group(room, x, z);
    const m = this.m(color, 0.5, 0.4);
    this.C(g, m, 0.29, 0.29, 0.88, 0, 0.44, 0, 16);
    for (const y of [0.3, 0.6]) this.C(g, m, 0.3, 0.3, 0.03, 0, y, 0, 16, false);
    this.C(g, this.m(0x1b1d21, 0.6), 0.04, 0.04, 0.02, 0.12, 0.89, 0.05, 8, false);
    return g;
  }
  cone(room, x, z) {
    const g = this.group(room, x, z);
    this.B(g, this.m(0x1b1d21, 0.8), 0.3, 0.03, 0.3, 0, 0.015, 0, false);
    this.C(g, this.m(0xe8612a, 0.6), 0.025, 0.12, 0.45, 0, 0.255, 0, 12);
    this.C(g, this.m(0xeeeeee, 0.5), 0.065, 0.085, 0.08, 0, 0.25, 0, 12, false);
    return g;
  }
  plant(room, x, y, z, s = 1, seed = 3) {
    const g = this.group(room, x, z, 0, y);
    g.scale.setScalar(s);
    const r = rng(seed);
    this.C(g, this.m(0xc9c3b8, 0.8), 0.17, 0.13, 0.32, 0, 0.16, 0, 14);
    this.C(g, this.m(0x3b2a1e, 1), 0.16, 0.16, 0.02, 0, 0.31, 0, 14, false);
    const leaf = [this.m(0x2f6b3a, 0.8), this.m(0x3f8a4a, 0.8)];
    const geo = new THREE.IcosahedronGeometry(0.1, 0);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + r();
      const t = 0.15 + r() * 0.25;
      const o = this.mesh(g, geo, leaf[k % 2], Math.cos(a) * t * 0.6, 0.45 + r() * 0.45, Math.sin(a) * t * 0.6, k < 3);
      o.scale.set(0.7, 2.2 + r(), 0.4);
      o.rotation.set((r() - 0.5) * 0.8, a, Math.cos(a) * 0.6);
    }
    return g;
  }
  bookshelf(room, x, z, ry = 0, w = 0.8, h = 1.8, seed = 4) {
    const g = this.group(room, x, z, ry);
    const wood = this.m(0x5b4330, 0.65);
    const d = 0.3;
    this.B(g, wood, 0.03, h, d, -w / 2, h / 2, 0);
    this.B(g, wood, 0.03, h, d, w / 2, h / 2, 0);
    this.B(g, wood, w, 0.02, d, 0, h, 0, false);
    this.B(g, this.m(0x4a3626, 0.8), w, h, 0.01, 0, h / 2, -d / 2 + 0.005, false);
    const r = rng(seed);
    const spines = [0x8a2f2a, 0x2f5d8a, 0xd9b25a, 0x3f7a4a, 0x1b1d21, 0xe9e6df, 0xd9692a].map((c) => this.m(c, 0.8));
    const shelves = 5;
    for (let s = 0; s < shelves; s++) {
      const y = 0.04 + (s * (h - 0.06)) / shelves;
      this.B(g, wood, w, 0.025, d, 0, y, 0, false);
      if (s === 0) continue;
      let bx = -w / 2 + 0.03;
      while (bx < w / 2 - 0.1) {
        if (r() < 0.12) { bx += 0.08; continue; }
        const bw = 0.025 + r() * 0.03;
        const bh = 0.17 + r() * 0.12;
        this.B(g, spines[Math.floor(r() * spines.length)], bw, bh, 0.2, bx + bw / 2, y + 0.0125 + bh / 2, 0.02, false);
        bx += bw + 0.004;
      }
    }
    return g;
  }
  // mini fridge with a few cans on top
  fridge(room, x, z, ry = 0) {
    const g = this.group(room, x, z, ry);
    this.R(g, this.m(0xe9e6df, 0.4, 0.1), 0.5, 0.85, 0.5, 0.03, 0, 0.425, 0);
    this.B(g, this.m(0x9aa0a6, 0.4, 0.6), 0.03, 0.3, 0.02, 0.18, 0.6, 0.26, false);
    this.B(g, this.m(0x1b1d21, 0.5), 0.48, 0.008, 0.01, 0, 0.62, 0.252, false);
    this.cans(g, 0, 0.85, 0, 4);
    return g;
  }
  cans(g, x, y, z, n = 3) {
    const cols = [0xd9692a, 0x2f5d8a, 0x3f7a4a, 0xb3261e];
    for (let k = 0; k < n; k++) this.C(g, this.m(cols[k % 4], 0.35, 0.6), 0.033, 0.033, 0.12, x - 0.1 + (k % 3) * 0.08, y + 0.06, z + (k > 2 ? 0.08 : 0), 10, false);
  }
  // floor drum fan pointed at the rigs (blades spin)
  drumFan(room, x, z, ry = 0, size = 0.7) {
    const g = this.group(room, x, z, ry);
    const steel = this.m(0x3d434a, 0.45, 0.85);
    const y = size * 0.62;
    // stand: two legs and a cross bar
    for (const s of [-1, 1]) this.B(g, steel, 0.04, y, 0.06, s * size * 0.52, y / 2, 0);
    this.B(g, steel, size * 1.08, 0.04, 0.3, 0, 0.02, 0, false);
    const ring = this.mesh(g, new THREE.TorusGeometry(size / 2, 0.03, 6, 24), steel, 0, y, 0);
    ring.castShadow = false;
    this.C(g, this.m(0x1b1d21, 0.6), size * 0.48, size * 0.48, 0.16, 0, y, -0.02, 24).rotation.x = Math.PI / 2;
    const blades = new THREE.Group();
    blades.position.set(0, y, 0.07);
    for (let k = 0; k < 3; k++) {
      const arm = new THREE.Group();
      arm.rotation.z = (k / 3) * Math.PI * 2;
      const b = this.B(arm, this.m(0x9aa0a6, 0.4, 0.7), size * 0.17, size * 0.4, 0.01, size * 0.03, size * 0.21, 0, false);
      b.rotation.y = 0.45;
      blades.add(arm);
    }
    this.C(blades, steel, size * 0.07, size * 0.07, 0.05, 0, 0, 0, 12, false).rotation.x = Math.PI / 2;
    g.add(blades);
    // front grille: each wire as long as the ring is wide at its height, so none sticks out of the ring
    for (let k = -2; k <= 2; k++) {
      const dy = k * size * 0.18;
      this.B(g, steel, 1.92 * Math.sqrt((size / 2) ** 2 - dy * dy), 0.006, 0.006, 0, y + dy, 0.1, false);
    }
    this.sc.spin.push({ obj: blades, axis: 'z', speed: 9 });
    return g;
  }
  officeChair(room, x, z, ry = 0, color = 0x15171a) {
    const g = this.group(room, x, z, ry);
    const c = this.m(color, 0.6, 0.2);
    const steel = this.m(0x3d434a, 0.45, 0.85);
    this.R(g, c, 0.5, 0.08, 0.48, 0.03, 0, 0.48, 0);
    this.R(g, c, 0.48, 0.6, 0.07, 0.03, 0, 0.84, 0.24);
    this.C(g, steel, 0.03, 0.03, 0.4, 0, 0.24, 0, 8);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const leg = this.B(g, steel, 0.3, 0.025, 0.04, Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15, false);
      leg.rotation.y = -a;
    }
    return g;
  }
  // desk with monitors showing the farm dashboard (faces +z)
  desk(room, x, z, ry = 0, w = 1.6, monitors = 2) {
    const g = this.group(room, x, z, ry);
    const top = this.m(0x2a2d33, 0.5, 0.2);
    const steel = this.m(0x3d434a, 0.45, 0.85);
    this.B(g, top, w, 0.04, 0.75, 0, 0.74, 0);
    for (const sx of [-1, 1]) this.B(g, steel, 0.05, 0.72, 0.6, sx * (w / 2 - 0.06), 0.36, 0);
    const black = this.m(0x15171a, 0.5, 0.3);
    const dash = this.dashboard();
    for (let k = 0; k < monitors; k++) {
      const mx = (k - (monitors - 1) / 2) * 0.62;
      const ang = (k - (monitors - 1) / 2) * -0.25;
      const mg = new THREE.Group();
      mg.position.set(mx, 0, -0.2);
      mg.rotation.y = ang;
      g.add(mg);
      this.B(mg, black, 0.6, 0.36, 0.03, 0, 1.08, 0);
      this.plane(mg, dash, 0.56, 0.32, 0, 1.08, 0.019); // 4 mm off the bezel face (1 mm flickered)
      this.B(mg, black, 0.05, 0.22, 0.05, 0, 0.87, -0.02, false);
      this.B(mg, black, 0.2, 0.012, 0.14, 0, 0.766, 0, false);
    }
    this.R(g, black, 0.44, 0.02, 0.14, 0.006, 0, 0.77, 0.15, false);
    this.R(g, black, 0.06, 0.02, 0.1, 0.008, 0.32, 0.77, 0.16, false);
    this.C(g, this.m(0xe9e6df, 0.6), 0.04, 0.035, 0.1, -0.5, 0.81, 0.15, 12, false);
    return g;
  }
  // forklift: counterweight body, overhead guard, mast and forks (faces +z)
  forklift(room, x, z, ry = 0, color = 0xe8b62a) {
    const g = this.group(room, x, z, ry);
    const body = this.m(color, 0.45, 0.3);
    const black = this.m(0x1b1d21, 0.7);
    const steel = this.m(0x3d434a, 0.45, 0.85);
    this.R(g, body, 1.1, 0.55, 1.6, 0.06, 0, 0.55, -0.1);
    this.R(g, black, 1.0, 0.45, 0.35, 0.08, 0, 0.75, -0.8); // counterweight
    for (const [wx, wz, r] of [[-0.5, 0.45, 0.28], [0.5, 0.45, 0.28], [-0.5, -0.65, 0.22], [0.5, -0.65, 0.22]]) {
      this.C(g, black, r, r, 0.22, wx, r, wz, 16).rotation.z = Math.PI / 2;
      this.C(g, steel, r * 0.5, r * 0.5, 0.23, wx, r, wz, 10, false).rotation.z = Math.PI / 2;
    }
    // seat, steering wheel
    this.R(g, black, 0.45, 0.1, 0.45, 0.04, 0, 0.88, -0.35);
    this.R(g, black, 0.45, 0.45, 0.08, 0.04, 0, 1.1, -0.58);
    this.C(g, black, 0.02, 0.02, 0.4, 0, 1.05, 0.25, 6, false).rotation.x = -0.5;
    this.mesh(g, new THREE.TorusGeometry(0.13, 0.015, 4, 16), black, 0, 1.22, 0.15, false).rotation.x = Math.PI / 2 - 0.5;
    // overhead guard
    for (const [px, pz] of [[-0.5, 0.35], [0.5, 0.35], [-0.5, -0.75], [0.5, -0.75]]) this.B(g, black, 0.06, 1.35, 0.06, px, 1.47, pz);
    this.B(g, black, 1.06, 0.05, 1.16, 0, 2.15, -0.2);
    for (let k = -2; k <= 2; k++) this.B(g, black, 0.03, 0.03, 1.1, k * 0.2, 2.13, -0.2, false);
    // mast and forks
    for (const s of [-1, 1]) this.B(g, steel, 0.09, 2.3, 0.12, s * 0.38, 1.2, 0.75);
    this.B(g, steel, 0.85, 0.08, 0.1, 0, 2.3, 0.75, false);
    this.B(g, black, 0.9, 0.35, 0.06, 0, 0.42, 0.83);
    for (const s of [-1, 1]) {
      this.B(g, steel, 0.1, 0.04, 1.0, s * 0.25, 0.1, 1.35);
      this.B(g, steel, 0.1, 0.4, 0.04, s * 0.25, 0.3, 0.86, false);
    }
    // beacon
    this.C(g, this.glow(0xf2a23a, 1.6), 0.05, 0.05, 0.08, 0.35, 2.22, -0.6, 10, false);
    return g;
  }
  // hand pallet jack (faces +z)
  palletJack(room, x, z, ry = 0) {
    const g = this.group(room, x, z, ry);
    const red = this.m(0xb3261e, 0.45, 0.3);
    for (const s of [-1, 1]) this.B(g, red, 0.16, 0.07, 1.15, s * 0.2, 0.06, 0.55);
    this.R(g, red, 0.55, 0.3, 0.2, 0.03, 0, 0.2, -0.05);
    this.C(g, this.m(0x1b1d21, 0.7), 0.025, 0.025, 1.0, 0, 0.75, -0.2, 6).rotation.x = -0.35;
    this.B(g, this.m(0x1b1d21, 0.7), 0.3, 0.04, 0.04, 0, 1.22, -0.37, false);
    return g;
  }
  // rolling crash cart with a monitor and a keyboard
  crashCart(room, x, z, ry = 0) {
    const g = this.group(room, x, z, ry);
    const steel = this.m(0x3d434a, 0.45, 0.85);
    const black = this.m(0x15171a, 0.5, 0.3);
    for (const [px, pz] of [[-0.28, -0.2], [0.28, -0.2], [-0.28, 0.2], [0.28, 0.2]]) {
      this.B(g, steel, 0.03, 0.95, 0.03, px, 0.52, pz);
      this.C(g, black, 0.04, 0.04, 0.03, px, 0.04, pz, 8, false).rotation.z = Math.PI / 2;
    }
    for (const y of [0.15, 0.55, 0.95]) this.B(g, steel, 0.6, 0.02, 0.44, 0, y, 0, y > 0.9);
    this.B(g, black, 0.5, 0.32, 0.03, 0, 1.18, -0.12);
    this.plane(g, this.dashboard(), 0.46, 0.28, 0, 1.18, -0.101); // 4 mm off the monitor face
    this.R(g, black, 0.4, 0.02, 0.13, 0.005, 0, 0.97, 0.1, false);
    this.boxes(g, 0, 0.16, 0, 2, 9, true).position.set(0, 0.16, 0);
    return g;
  }
  toolbox(room, x, y, z, ry = 0) {
    const g = this.group(room, x, z, ry, y);
    const red = this.m(0xb3261e, 0.45, 0.3);
    this.R(g, red, 0.45, 0.2, 0.22, 0.02, 0, 0.1, 0);
    this.B(g, this.m(0x1b1d21, 0.7), 0.25, 0.03, 0.03, 0, 0.23, 0, false);
    return g;
  }
  // gas cylinders (fire suppression) in a row
  cylinders(room, x, z, n = 3, ry = 0) {
    const g = this.group(room, x, z, ry);
    const red = this.m(0xb3261e, 0.4, 0.3);
    for (let k = 0; k < n; k++) {
      const cx = (k - (n - 1) / 2) * 0.32;
      this.C(g, red, 0.13, 0.13, 1.4, cx, 0.7, 0, 16);
      this.mesh(g, new THREE.SphereGeometry(0.13, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), red, cx, 1.4, 0, false);
      this.C(g, this.m(0x3d434a, 0.4, 0.8), 0.03, 0.03, 0.12, cx, 1.58, 0, 8, false);
    }
    this.B(g, this.m(0x3d434a, 0.45, 0.85), n * 0.32 + 0.1, 0.05, 0.05, 0, 1.0, -0.15, false);
    return g;
  }
  // electrical / control cabinet with gauges and a status light
  panel(room, x, z, ry = 0, w = 1.2, h = 1.9, label = null) {
    const g = this.group(room, x, z, ry);
    this.B(g, this.m(0xc9cdd2, 0.5, 0.4), w, h, 0.5, 0, h / 2, 0);
    for (let k = 0; k < 2; k++) this.B(g, this.m(0x3d434a, 0.4, 0.8), 0.02, 0.2, 0.03, k ? w * 0.04 : -w * 0.04, h * 0.55, 0.26, false);
    const gauge = this.m(0xf4f1ea, 0.4);
    for (let k = 0; k < 3; k++) this.C(g, gauge, 0.06, 0.06, 0.02, -w * 0.3 + k * w * 0.3, h * 0.8, 0.255, 16, false).rotation.x = Math.PI / 2;
    const lights = [this.glow(0x6fbf8e, 2), this.glow(0xf2a23a, 1.6), this.glow(0x6fbf8e, 2)];
    lights.forEach((l, k) => this.C(g, l, 0.025, 0.025, 0.02, -w * 0.3 + k * w * 0.3, h * 0.68, 0.255, 8, false).rotation.x = Math.PI / 2);
    this.plane(g, this.sign('⚡ HIGH VOLTAGE', '#e8c33a', '#1b1b1b'), w * 0.6, w * 0.15, 0, h * 0.35, 0.252);
    if (label) this.plane(g, label, w * 0.8, w * 0.2, 0, h + 0.2, 0);
    return g;
  }
  lockers(room, x, z, ry = 0, n = 4) {
    const g = this.group(room, x, z, ry);
    const cols = [this.m(0x2f5d8a, 0.5, 0.4), this.m(0x3a6a99, 0.5, 0.4)];
    for (let k = 0; k < n; k++) {
      const lx = (k - (n - 1) / 2) * 0.42;
      this.B(g, cols[k % 2], 0.4, 1.8, 0.45, lx, 0.9, 0);
      for (let s = 0; s < 4; s++) this.B(g, this.m(0x1b1d21, 0.6), 0.2, 0.012, 0.01, lx, 1.55 + s * 0.04, 0.228, false);
      this.B(g, this.m(0x9aa0a6, 0.4, 0.7), 0.02, 0.12, 0.02, lx + 0.14, 1.0, 0.235, false);
    }
    return g;
  }
  // coat hooks with parkas and helmets (arctic)
  parkas(room, x, y, z, ry = 0, n = 3) {
    const g = this.group(room, x, z, ry, y);
    this.B(g, this.m(0x5b4330, 0.7), n * 0.45, 0.08, 0.04, 0, 0, 0, false);
    const cols = [0xd9692a, 0x2f5d8a, 0xb3261e];
    for (let k = 0; k < n; k++) {
      const px = (k - (n - 1) / 2) * 0.45;
      this.R(g, this.m(cols[k % 3], 0.9), 0.36, 0.75, 0.16, 0.06, px, -0.42, 0.1);
      this.mesh(g, new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.m(0xe8c33a, 0.4), px, 0.04, 0.1, false);
    }
    return g;
  }
  tires(room, x, z, n = 3) {
    const g = this.group(room, x, z);
    const geo = new THREE.TorusGeometry(0.27, 0.1, 8, 20);
    for (let k = 0; k < n; k++) {
      const t = this.mesh(g, geo, this.m(0x1b1d21, 0.85), (k % 2) * 0.03, 0.1 + k * 0.2, 0, k < 2);
      t.rotation.x = Math.PI / 2;
    }
    return g;
  }
  ladder(room, x, z, ry = 0, h = 2.2) {
    const g = this.group(room, x, z, ry);
    const al = this.m(0xb8bcc2, 0.4, 0.8);
    const lean = 0.22;
    for (const s of [-1, 1]) {
      const rail = this.B(g, al, 0.05, h, 0.03, s * 0.2, h / 2, 0);
      rail.rotation.x = -lean;
    }
    // rungs along the rails (each rail turns about its own centre: top toward the wall at -z)
    for (let k = 1; k < 8; k++) {
      const u = k / 8 - 0.5;
      this.B(g, al, 0.4, 0.03, 0.04, 0, h / 2 + u * h * Math.cos(lean), -u * h * Math.sin(lean), false);
    }
    return g;
  }
  // round wall clock (on a wall facing +z)
  clock(room, x, y, z, ry = 0) {
    const g = this.group(room, x, z, ry, y);
    this.C(g, this.m(0x15171a, 0.5), 0.2, 0.2, 0.04, 0, 0, 0.02, 24, false).rotation.x = Math.PI / 2;
    const face = this.mesh(g, new THREE.CircleGeometry(0.18, 24), this.clockFace(), 0, 0, 0.042, false);
    face.castShadow = false;
    return g;
  }
  // flat sign on a wall facing +z (or rotated)
  wallSign(room, text, x, y, z, w, h, ry = 0, bg = '#1b1d21', fg = '#f2a23a', glow = 0) {
    const g = this.group(room, x, z, ry, y);
    this.B(g, this.m(0x15171a, 0.6), w + 0.04, h + 0.04, 0.02, 0, 0, 0.01, false);
    this.plane(g, this.sign(text, bg, fg, 512, Math.round((512 * h) / w), glow), w, h, 0, 0, 0.022);
    return g;
  }
  // power cable lying on the floor through the given [x, z] points
  floorCable(room, pts, r = 0.018, color = 0x15171a) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z, y = r]) => new THREE.Vector3(x, y, z)));
    const geo = new THREE.TubeGeometry(curve, pts.length * 8, r, 5, false);
    return this.mesh(room, geo, this.m(color, 0.6), 0, 0, 0, false);
  }
  // hazard tape rectangle on the floor
  floorTape(room, x0, z0, x1, z1, w = 0.07) {
    const mat = this.stripes();
    for (const [cx, cz, lx, lz] of [[(x0 + x1) / 2, z0, x1 - x0, w], [(x0 + x1) / 2, z1, x1 - x0, w], [x0, (z0 + z1) / 2, w, z1 - z0], [x1, (z0 + z1) / 2, w, z1 - z0]]) {
      const o = this.mesh(room, new THREE.PlaneGeometry(lx, lz), mat, cx, 0.004, cz, false);
      o.rotation.x = -Math.PI / 2;
    }
  }
  // rubber floor mat
  mat(room, x, z, w, d, color = 0x22252a) {
    const o = this.mesh(room, new THREE.PlaneGeometry(w, d), this.m(color, 0.95), x, 0.004, z, false);
    o.rotation.x = -Math.PI / 2;
    return o;
  }
  beanbag(room, x, z, color = 0xd9692a) {
    const g = this.group(room, x, z);
    const o = this.mesh(g, new THREE.SphereGeometry(0.42, 16, 10), this.m(color, 0.95), 0, 0.24, 0);
    o.scale.set(1, 0.6, 1);
    const top = this.mesh(g, new THREE.SphereGeometry(0.3, 12, 8), this.m(color, 0.95), -0.05, 0.42, 0.12, false);
    top.scale.set(1, 0.55, 0.9);
    return g;
  }
  nightstand(room, x, z, ry = 0) {
    const g = this.group(room, x, z, ry);
    const wood = this.m(0x5b4330, 0.65);
    this.R(g, wood, 0.45, 0.5, 0.4, 0.015, 0, 0.25, 0);
    this.B(g, this.m(0x9aa0a6, 0.4, 0.7), 0.12, 0.015, 0.02, 0, 0.36, 0.205, false);
    // lamp and an alarm clock
    this.C(g, this.m(0x15171a, 0.5), 0.06, 0.07, 0.03, 0.1, 0.515, -0.05, 12, false);
    this.C(g, this.m(0x15171a, 0.5), 0.01, 0.01, 0.25, 0.1, 0.64, -0.05, 6, false);
    this.C(g, this.m(0xe9dcc4, 0.9), 0.07, 0.11, 0.14, 0.1, 0.8, -0.05, 14, false);
    this.R(g, this.m(0x15171a, 0.5), 0.12, 0.06, 0.05, 0.01, -0.1, 0.53, 0.05, false);
    this.plane(g, this.sign('03:14', '#0d1117', '#ef5b57', 256, 128, 1.2), 0.1, 0.045, -0.1, 0.53, 0.0755);
    return g;
  }
  headphones(room, x, y, z, ry = 0) {
    const g = this.group(room, x, z, ry, y);
    const black = this.m(0x15171a, 0.5);
    const band = this.mesh(g, new THREE.TorusGeometry(0.08, 0.012, 4, 16, Math.PI), black, 0, 0.04, 0, false);
    band.rotation.x = -Math.PI / 2;
    for (const s of [-1, 1]) this.C(g, black, 0.04, 0.04, 0.03, s * 0.08, 0.04, 0, 12, false).rotation.z = Math.PI / 2;
    return g;
  }
  pizza(room, x, y, z, ry = 0, n = 2) {
    const g = this.group(room, x, z, ry, y);
    for (let k = 0; k < n; k++) {
      const b = this.B(g, this.m(0xc8a46e, 0.9), 0.36, 0.045, 0.36, (k % 2) * 0.03, 0.0225 + k * 0.046, 0, false);
      b.rotation.y = k * 0.2;
    }
    return g;
  }
  // wall shelf with small boxes and a plant (facing +z)
  wallShelf(room, x, y, z, ry = 0, w = 0.9, seed = 5, upto = w / 2 - 0.15) {
    const g = this.group(room, x, z, ry, y);
    this.B(g, this.m(0x5b4330, 0.65), w, 0.03, 0.22, 0, 0, 0.11);
    for (const s of [-1, 1]) this.B(g, this.m(0x15171a, 0.5), 0.02, 0.12, 0.15, s * (w / 2 - 0.08), -0.06, 0.08, false);
    const r = rng(seed);
    let bx = -w / 2 + 0.06;
    while (bx < upto) {
      const bw = 0.08 + r() * 0.12;
      const bh = 0.06 + r() * 0.12;
      this.B(g, r() < 0.5 ? this.m(0xb08a5a, 0.9) : this.gpuBox(), bw, bh, 0.14, bx + bw / 2, 0.015 + bh / 2, 0.1, false);
      bx += bw + 0.03 + r() * 0.05;
    }
    return g;
  }
  // stack of servers / spare parts on a wire shelf (facing +z)
  wireShelf(room, x, z, ry = 0, w = 1.2, h = 1.8, seed = 6) {
    const g = this.group(room, x, z, ry);
    const steel = this.m(0xb8bcc2, 0.4, 0.8);
    for (const [px, pz] of [[-w / 2, -0.22], [w / 2, -0.22], [-w / 2, 0.22], [w / 2, 0.22]]) this.C(g, steel, 0.015, 0.015, h, px, h / 2, pz, 6);
    const r = rng(seed);
    for (let s = 0; s < 4; s++) {
      const y = 0.15 + s * ((h - 0.2) / 3);
      this.B(g, steel, w, 0.015, 0.46, 0, y, 0, s === 3);
      let bx = -w / 2 + 0.05;
      while (bx < w / 2 - 0.2) {
        const bw = 0.18 + r() * 0.25;
        const bh = 0.1 + r() * 0.2;
        const mat = r() < 0.4 ? this.gpuBox() : r() < 0.6 ? this.m(0x15171a, 0.5, 0.3) : this.m(0xb08a5a, 0.9);
        this.B(g, mat, bw, bh, 0.36, bx + bw / 2, y + 0.008 + bh / 2, 0, false);
        bx += bw + 0.03 + r() * 0.08;
      }
    }
    return g;
  }
  // insulated pipe run along x with supports
  pipes(room, x0, x1, y, z, r = 0.09, color = 0xe9e6df, n = 2) {
    const len = x1 - x0;
    for (let k = 0; k < n; k++) this.H(room, this.m(color, 0.5, 0.1), r, len, (x0 + x1) / 2, y + k * (r * 2.6), z, 'x', 12);
    for (let x = x0 + 0.5; x < x1; x += 2) this.B(room, this.m(0x3d434a, 0.45, 0.85), 0.05, y + n * r * 2.6, 0.05, x, (y + n * r * 2.6) / 2, z + r + 0.04, false);
  }

  // ---------- bedroom: someone building their first rig ----------
  // Cork board with the build plan: a sketch of the open frame, card notes, the power sum, a to-do list.
  corkboard(room, x, y, z, w = 0.8, h = 0.55) {
    const g = this.group(room, x, z, 0, y);
    this.B(g, this.m(0x5b4330, 0.65), w + 0.04, h + 0.04, 0.025, 0, 0, 0.0125, false);
    const mat = this.tm('cork', () => tex(512, Math.round((512 * h) / w), (c, W, H) => {
      c.fillStyle = '#b88a57';
      c.fillRect(0, 0, W, H);
      const r = rng(41);
      for (let k = 0; k < 1400; k++) {
        c.fillStyle = r() < 0.5 ? 'rgba(90,60,30,0.25)' : 'rgba(230,200,150,0.25)';
        c.fillRect(r() * W, r() * H, 2, 2);
      }
      const note = (nx, ny, nw, nh, bg, rot, lines, pin) => {
        c.save();
        c.translate(nx + nw / 2, ny + nh / 2);
        c.rotate(rot);
        c.fillStyle = 'rgba(0,0,0,0.25)';
        c.fillRect(-nw / 2 + 4, -nh / 2 + 5, nw, nh);
        c.fillStyle = bg;
        c.fillRect(-nw / 2, -nh / 2, nw, nh);
        c.fillStyle = '#26221d';
        lines.forEach((l, k) => {
          c.font = k === 0 ? '700 22px "Barlow Condensed", Arial, sans-serif' : '500 15px "IBM Plex Mono", monospace';
          c.fillText(l, -nw / 2 + 10, -nh / 2 + 28 + k * 22);
        });
        c.fillStyle = pin;
        c.beginPath();
        c.arc(0, -nh / 2 + 8, 7, 0, Math.PI * 2);
        c.fill();
        c.restore();
      };
      // sketch of the rig: open frame, six slots
      c.save();
      c.translate(28, 26);
      c.rotate(-0.02);
      c.fillStyle = '#f4f1ea';
      c.fillRect(0, 0, 200, 150);
      c.strokeStyle = '#2f5d8a';
      c.lineWidth = 3;
      c.strokeRect(20, 50, 160, 70);
      c.beginPath();
      c.moveTo(20, 50);
      c.lineTo(50, 25);
      c.lineTo(190, 25);
      c.lineTo(180, 50);
      c.stroke();
      c.lineWidth = 2;
      for (let k = 0; k < 6; k++) c.strokeRect(34 + k * 24, 30, 14, 58);
      c.fillStyle = '#2f5d8a';
      c.font = '700 20px "Barlow Condensed", Arial, sans-serif';
      c.fillText('RIG #2  ·  6 SLOTS', 22, 144);
      c.fillStyle = '#b3261e';
      c.beginPath();
      c.arc(100, 8, 7, 0, Math.PI * 2);
      c.fill();
      c.restore();
      note(250, 22, 118, 96, '#f2d35c', 0.05, ['SPARK CORE', '20 MH/s', '133 W'], '#2f5d8a');
      note(380, 30, 112, 96, '#9ed3a8', -0.06, ['SPARK LITE', '8 MH/s', '80 W'], '#b3261e');
      note(234, 140, 168, 96, '#f4f1ea', -0.03, ['POWER', '6 × 133 = 798 W', 'PSU 1000 W ✓'], '#3f7a4a');
      note(408, 150, 100, 116, '#f7a8b8', 0.06, ['TO DO', '□ risers', '□ zip ties', '☑ PSU'], '#d9b25a');
    }));
    this.plane(g, mat, w, h, 0, 0, 0.027);
    return g;
  }
  // Box fan in the window, blowing the rig's heat outside (blades spin). Faces +z before ry.
  boxFan(room, x, y, z, ry = 0, size = 0.5) {
    const g = this.group(room, x, z, ry, y);
    const frame = this.m(0xe9e6df, 0.5);
    const d = 0.13;
    for (const s of [-1, 1]) {
      this.B(g, frame, size, 0.04, d, 0, s * (size / 2 - 0.02), 0);
      this.B(g, frame, 0.04, size, d, s * (size / 2 - 0.02), 0, 0);
    }
    const grill = this.m(0x9aa0a6, 0.4, 0.6);
    for (let k = -3; k <= 3; k++) this.B(g, grill, size - 0.06, 0.005, 0.005, 0, k * size * 0.12, d / 2 - 0.004, false);
    this.mesh(g, new THREE.TorusGeometry(size * 0.4, 0.006, 4, 24), grill, 0, 0, d / 2 - 0.004, false);
    const blades = new THREE.Group();
    blades.position.set(0, 0, 0);
    for (let k = 0; k < 5; k++) {
      const arm = new THREE.Group();
      arm.rotation.z = (k / 5) * Math.PI * 2;
      const b = this.B(arm, this.m(0x86a9d6, 0.3), size * 0.16, size * 0.36, 0.006, 0, size * 0.2, 0, false);
      b.rotation.y = 0.45;
      blades.add(arm);
    }
    this.C(blades, frame, size * 0.07, size * 0.07, 0.05, 0, 0, 0, 12, false).rotation.x = Math.PI / 2;
    g.add(blades);
    this.C(g, this.m(0x15171a, 0.5), 0.022, 0.022, 0.02, size / 2 - 0.08, -size / 2 + 0.08, d / 2 + 0.005, 10, false).rotation.x = Math.PI / 2;
    this.sc.spin.push({ obj: blades, axis: 'z', speed: 11 });
    return g;
  }
  // Wall socket (wall facing +z).
  socket(room, x, y, z, ry = 0) {
    const g = this.group(room, x, z, ry, y);
    this.R(g, this.m(0xe9e6df, 0.5), 0.08, 0.08, 0.012, 0.004, 0, 0, 0.006, false);
    for (const s of [-1, 1]) this.C(g, this.m(0x15171a, 0.5), 0.004, 0.004, 0.004, s * 0.011, 0, 0.013, 6, false).rotation.x = Math.PI / 2;
    return g;
  }
  // Power strip on the floor with a plug-in power meter showing the rig's draw (faces +z).
  powerStrip(room, x, z, ry = 0, watts = '318 W') {
    const g = this.group(room, x, z, ry);
    const white = this.m(0xe9e6df, 0.5);
    this.R(g, white, 0.34, 0.04, 0.07, 0.01, 0, 0.02, 0);
    for (let k = 0; k < 4; k++) this.B(g, this.m(0x9aa0a6, 0.5), 0.045, 0.004, 0.045, -0.12 + k * 0.065, 0.041, 0, false);
    this.R(g, this.m(0xb3261e, 0.45, 0.3), 0.018, 0.016, 0.03, 0.004, 0.17, 0.03, 0, false); // switch
    // power meter in the first socket, display toward the room
    this.R(g, white, 0.06, 0.09, 0.06, 0.008, -0.12, 0.085, 0);
    this.plane(g, this.sign(watts, '#0d1117', '#6fbf8e', 256, 128, 1.4), 0.046, 0.023, -0.12, 0.1, 0.0305);
    return g;
  }
  // The next rig, half built on the floor: frame, motherboard and power supply, no cards yet.
  rigFrame(room, x, z, ry = 0, n = 6) {
    const g = this.group(room, x, z, ry);
    const rig = rigModel(n);
    for (const p of rig.parts) this.mesh(g, p.geo, this.sc.mat[p.mat], 0, 0.004, 0, !!p.cast);
    return g;
  }
  // One graphics card lying on its back plate (tier t), e.g. on an anti-static bag.
  looseCard(room, x, y, z, ry = 0, t = 1) {
    const g = this.group(room, x, z, ry, y);
    const gm = gpuModel(t);
    const inner = new THREE.Group();
    inner.rotation.z = Math.PI / 2; // fans up
    inner.position.y = gm.dims.T / 2;
    g.add(inner);
    for (const p of gm.parts) this.mesh(inner, p.geo, this.sc.mat[p.mat], 0, -gm.dims.Hc / 2, 0, false);
    return g;
  }
  // Parts spread on the bed: an opened card box with foam, a card on its anti-static bag, a bundle of
  // risers, a screwdriver and a bag of zip ties.
  bedParts(room, x, y, z, ry = 0) {
    const g = this.group(room, x, z, ry, y);
    this.B(g, this.m(0x9aa3ad, 0.35, 0.3), 0.34, 0.004, 0.2, 0.05, 0.002, 0, false); // anti-static bag
    this.looseCard(g, 0.05, 0.004, 0, Math.PI / 2, 1);
    // open box: tray with foam, the lid next to it
    const box = this.gpuBox();
    this.B(g, box, 0.36, 0.08, 0.18, -0.12, 0.04, 0.28);
    this.B(g, this.m(0x2a2d33, 0.95), 0.33, 0.02, 0.15, -0.12, 0.075, 0.28, false); // foam
    const lid = this.B(g, box, 0.37, 0.012, 0.19, -0.1, 0.006, 0.5, false); // lid set down beside the tray
    lid.rotation.y = 0.12;
    // risers: small boards with a blue USB cable loop
    for (let k = 0; k < 3; k++) this.B(g, this.m(0x16301f, 0.6), 0.06, 0.004, 0.04, 0.28 + k * 0.012, 0.002 + k * 0.004, 0.22 + k * 0.01, false);
    this.mesh(g, new THREE.TorusGeometry(0.05, 0.003, 4, 20), this.m(0x2f5d8a, 0.5), 0.29, 0.004, 0.31, false).rotation.x = Math.PI / 2;
    // screwdriver
    this.H(g, this.m(0xd9692a, 0.5), 0.012, 0.09, 0.26, 0.012, -0.12, 'x', 8, false);
    this.H(g, this.m(0x9aa0a6, 0.4, 0.7), 0.003, 0.08, 0.345, 0.012, -0.12, 'x', 6, false);
    // zip ties in a clear bag
    this.B(g, this.m(0xe9e6df, 0.3), 0.1, 0.015, 0.07, 0.3, 0.008, 0.05, false);
    return g;
  }
  // Hoodie hung over a chair back (back at local z = back, top at y = top).
  hoodie(room, x, z, ry, top = 1.14, back = 0.24, color = 0xd9692a) {
    const g = this.group(room, x, z, ry);
    const c = this.m(color, 0.95);
    this.R(g, c, 0.44, 0.34, 0.03, 0.012, 0, top - 0.17, back + 0.052, false);
    this.R(g, c, 0.44, 0.24, 0.03, 0.012, 0, top - 0.12, back - 0.052, false);
    this.R(g, c, 0.44, 0.03, 0.134, 0.012, 0, top + 0.017, back, false);
    this.R(g, c, 0.2, 0.12, 0.07, 0.03, 0, top - 0.05, back + 0.102, false); // hood
    return g;
  }
  // Wi-Fi router with blinking status lights (on a shelf, facing +z).
  router(room, x, y, z, ry = 0) {
    const g = this.group(room, x, z, ry, y);
    this.R(g, this.m(0x15171a, 0.5, 0.3), 0.22, 0.035, 0.14, 0.008, 0, 0.0175, 0);
    for (const s of [-1, 1]) {
      const a = this.C(g, this.m(0x15171a, 0.5, 0.3), 0.005, 0.006, 0.13, s * 0.08, 0.1, -0.06, 6, false);
      a.rotation.z = s * -0.25;
    }
    for (let k = 0; k < 4; k++) {
      const l = this.B(g, this.glow(0x6fbf8e, 2), 0.008, 0.004, 0.003, -0.06 + k * 0.03, 0.022, 0.071, false);
      this.sc.blink.push({ obj: l, phase: k * 1.7, rate: 5 + k });
    }
    return g;
  }
  // Window ledge (side wall at -x, facing +x).
  ledge(room, x, y, z, len = 1.4, depth = 0.18) {
    const g = this.group(room, x, z, 0, y);
    this.B(g, this.m(0xe9e6df, 0.6), depth, 0.02, len, depth / 2, 0, 0);
    return g;
  }

  // ---------- garage: the hobby that took over the garage ----------
  // Flexible foil duct through the given points (heat from the rigs out through the garage door).
  flexDuct(room, pts, r = 0.1) {
    const mat = this.tm('foil', () => {
      const t = tex(64, 64, (g, w, h) => {
        const grd = g.createLinearGradient(0, 0, 0, h);
        grd.addColorStop(0, '#d9dde2');
        grd.addColorStop(0.5, '#9aa0a6');
        grd.addColorStop(1, '#e6e9ec');
        g.fillStyle = grd;
        g.fillRect(0, 0, w, h);
      });
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    });
    mat.metalness = 0.6;
    mat.roughness = 0.35;
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const geo = new THREE.TubeGeometry(curve, Math.round(curve.getLength() * 14), r, 10, false);
    mat.map.repeat.set(Math.round(curve.getLength() * 18), 1); // the ribs
    return this.mesh(room, geo, mat, 0, 0, 0, true);
  }
  // Inline duct fan (a short cylinder along x) on a bracket.
  // The open end (+x) draws the room's hot air in: a dark throat, a spinning impeller, a wire guard.
  ductFan(room, x, y, z, r = 0.13, len = 0.3) {
    const g = this.group(room, x, z, 0, y);
    this.H(g, this.m(0x3d434a, 0.45, 0.6), r, len, 0, 0, 0, 'x', 16);
    for (const s of [-1, 1]) this.H(g, this.m(0x15171a, 0.6), r * 1.06, 0.03, s * (len / 2 - 0.02), 0, 0, 'x', 16, false);
    this.B(g, this.m(0x15171a, 0.6), 0.1, 0.03, 0.03, 0, r + 0.015, 0, false); // power box
    const e = len / 2;
    this.H(g, this.m(0x08090b, 0.9), r * 0.93, 0.004, e + 0.002, 0, 0, 'x', 20, false); // the dark throat over the end cap
    const blades = new THREE.Group();
    blades.position.x = e + 0.008;
    const bm = this.m(0x6b7178, 0.45, 0.6);
    for (let k = 0; k < 5; k++) {
      const arm = new THREE.Group();
      arm.rotation.x = (k / 5) * Math.PI * 2;
      const b = this.B(arm, bm, 0.004, r * 0.62, r * 0.42, 0, r * 0.45, 0, false);
      b.rotation.y = 0.5; // blade pitch
      blades.add(arm);
    }
    this.H(blades, this.m(0x2a2d33, 0.5, 0.5), r * 0.2, 0.012, 0, 0, 0, 'x', 14, false); // hub
    g.add(blades);
    this.sc.spin.push({ obj: blades, axis: 'x', speed: 14 });
    // wire guard: two rings and four spokes, in front of the impeller
    const wire = this.m(0x9aa0a6, 0.4, 0.8);
    for (const rr of [r * 0.92, r * 0.62, r * 0.32]) {
      const ring = this.mesh(g, new THREE.TorusGeometry(rr, 0.004, 5, 28), wire, e + 0.02, 0, 0, false);
      ring.rotation.y = Math.PI / 2;
    }
    for (let k = 0; k < 4; k++) {
      const sp = this.B(g, wire, 0.006, r * 1.84, 0.006, e + 0.02, 0, 0, false);
      sp.rotation.x = (k / 4) * Math.PI;
    }
    this.H(g, wire, r * 0.1, 0.008, e + 0.022, 0, 0, 'x', 10, false); // guard centre
    return g;
  }
  // Round vent cut in a wall or door (facing +x by default: on the -x side wall).
  vent(room, x, y, z, r = 0.12) {
    const g = this.group(room, x, z, 0, y);
    this.C(g, this.m(0x9aa0a6, 0.4, 0.6), r * 1.25, r * 1.25, 0.02, 0, 0, 0, 16, false).rotation.z = Math.PI / 2;
    this.C(g, this.m(0x15171a, 0.6), r, r, 0.022, 0, 0, 0, 16, false).rotation.z = Math.PI / 2;
    return g;
  }
  // Breaker sub-panel for the rigs (wall facing +z) with a conduit down and along the wall to (cx, cy).
  breakerPanel(room, x, y, z, cx, cy) {
    const g = this.group(room, x, z, 0, y);
    this.R(g, this.m(0xc9cdd2, 0.5, 0.4), 0.36, 0.5, 0.09, 0.01, 0, 0, 0.045);
    this.B(g, this.m(0x9aa0a6, 0.45, 0.5), 0.3, 0.44, 0.004, 0, 0, 0.091, false); // door
    this.plane(g, this.sign('240 V · 30 A', '#e8c33a', '#1b1b1b', 512, 128), 0.24, 0.06, 0, 0.12, 0.096); // 3 mm off the door
    this.B(g, this.m(0x15171a, 0.6), 0.02, 0.06, 0.01, 0.12, -0.05, 0.096, false); // latch
    const pipe = this.m(0x9aa0a6, 0.45, 0.6);
    const down = y - 0.25 - cy;
    this.C(g, pipe, 0.016, 0.016, down, 0.1, -0.25 - down / 2, 0.035, 8);
    const run = x + 0.1 - cx;
    this.H(g, pipe, 0.016, run, 0.1 - run / 2, -0.25 - down, 0.035, 'x', 8);
    this.R(g, this.m(0xe9e6df, 0.5), 0.1, 0.1, 0.05, 0.01, cx - x, cy - y, 0.025, false); // heavy-duty outlet
    return g;
  }
  // Card repair spot on a bench top: a card with its fans up, a multimeter, a soldering station.
  repairKit(room, x, y, z, ry = 0) {
    const g = this.group(room, x, z, ry, y);
    this.B(g, this.m(0x2f5d8a, 0.9), 0.42, 0.004, 0.3, 0, 0.002, 0, false); // silicone work mat
    this.looseCard(g, -0.06, 0.004, -0.02, 0.3, 2);
    // multimeter: yellow body, grey display, dial
    this.R(g, this.m(0xe8c33a, 0.6), 0.08, 0.03, 0.15, 0.008, 0.16, 0.019, 0.02);
    this.plane(g, this.sign('12.06', '#9aa79a', '#1b1d21', 256, 128), 0.06, 0.03, 0.16, 0.0345, -0.025, 0).rotation.x = -Math.PI / 2;
    this.C(g, this.m(0x15171a, 0.6), 0.018, 0.018, 0.006, 0.16, 0.037, 0.04, 12, false);
    // soldering station: box with a red display, iron in its holder
    this.R(g, this.m(0x15171a, 0.5, 0.3), 0.11, 0.07, 0.09, 0.008, -0.2, 0.035, 0.08);
    this.plane(g, this.sign('350°', '#0d1117', '#ef5b57', 256, 128, 1.2), 0.05, 0.025, -0.2, 0.045, 0.1255);
    const iron = this.C(g, this.m(0x3d434a, 0.4, 0.7), 0.006, 0.01, 0.16, -0.2, 0.12, -0.02, 8, false);
    iron.rotation.x = 0.5;
    this.C(g, this.m(0x9aa0a6, 0.4, 0.7), 0.016, 0.016, 0.07, -0.2, 0.075, -0.042, 10, false).rotation.x = 0.5; // iron holder
    return g;
  }
  // Folding camp chair facing +z before ry.
  campChair(room, x, z, ry = 0, color = 0x2f5d8a) {
    const g = this.group(room, x, z, ry);
    const steel = this.m(0x3d434a, 0.45, 0.85);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const leg = this.C(g, steel, 0.012, 0.012, 0.5, sx * 0.22, 0.25, sz * 0.18, 6, false);
      leg.rotation.x = sz * 0.25;
    }
    const cloth = this.m(color, 0.95);
    this.B(g, cloth, 0.46, 0.03, 0.4, 0, 0.44, 0.02);
    const back = this.B(g, cloth, 0.46, 0.45, 0.03, 0, 0.68, -0.2);
    back.rotation.x = -0.18;
    for (const sx of [-1, 1]) this.B(g, steel, 0.03, 0.03, 0.42, sx * 0.25, 0.58, 0.02, false); // arm rests
    return g;
  }
  // Cool box with a laptop open on its lid (the laptop faces +z before ry).
  coolerLaptop(room, x, z, ry = 0, scale = 1) {
    const g = this.group(room, x, z, ry);
    g.scale.setScalar(scale);
    this.R(g, this.m(0xb3261e, 0.5, 0.1), 0.5, 0.34, 0.34, 0.03, 0, 0.17, 0);
    this.R(g, this.m(0xe9e6df, 0.5), 0.5, 0.04, 0.34, 0.015, 0, 0.36, 0, false); // lid
    this.laptopOn(g, 0.38);
    return g;
  }
  // An open laptop with the live farm monitor on its screen, its base at height y in group g (faces +z).
  laptopOn(g, y) {
    const black = this.m(0x15171a, 0.5, 0.3);
    this.R(g, black, 0.32, 0.015, 0.22, 0.005, 0, y + 0.0075, 0.02, false);
    // keyboard deck: a key grid and a trackpad, so it reads as a laptop from across the room
    const deck = this.tm('laptopDeck', () => tex(512, 352, (c, w, h) => {
      c.fillStyle = '#1d2024';
      c.fillRect(0, 0, w, h);
      const rows = [14, 14, 13, 12, 11];
      const kw = (w - 48) / 14.5;
      rows.forEach((n, k) => {
        const y = 22 + k * 36;
        const off = (14 - n) * kw * 0.5;
        for (let i = 0; i < n; i++) {
          c.fillStyle = '#0c0d0f';
          c.fillRect(24 + off + i * kw + 2, y, kw - 4, 30);
          c.fillStyle = 'rgba(242,162,58,0.22)'; // a little backlight under the keys
          c.fillRect(24 + off + i * kw + 2, y + 28, kw - 4, 2);
        }
      });
      c.fillStyle = '#0c0d0f';
      c.fillRect(24 + kw * 3.5, 22 + 5 * 36, kw * 7, 28); // space bar
      c.fillStyle = '#2a2e33';
      c.fillRect(w / 2 - 84, 238, 168, 96); // trackpad
      c.strokeStyle = '#3a4048';
      c.lineWidth = 2;
      c.strokeRect(w / 2 - 84, 238, 168, 96);
    }));
    this.plane(g, deck, 0.3, 0.205, 0, y + 0.0155, 0.025).rotation.x = -Math.PI / 2; // 0.5 mm over the deck
    const lid = new THREE.Group();
    lid.position.set(0, y + 0.015, -0.09);
    lid.rotation.x = -0.3;
    g.add(lid);
    this.B(lid, black, 0.32, 0.21, 0.01, 0, 0.105, 0, false);
    this.plane(lid, this.dashboard(), 0.29, 0.18, 0, 0.105, 0.0055);
    this.C(g, black, 0.006, 0.006, 0.3, 0, y + 0.018, -0.088, 8, false).rotation.z = Math.PI / 2; // hinge
  }
  // An open laptop standing on something at height y (faces +z before ry).
  laptop(room, x, y, z, ry = 0, scale = 1) {
    const g = this.group(room, x, z, ry, y);
    g.scale.setScalar(scale);
    this.laptopOn(g, 0);
    return g;
  }
  // Shop vacuum (for dusting the cards).
  shopVac(room, x, z) {
    const g = this.group(room, x, z);
    this.C(g, this.m(0xd9692a, 0.5, 0.1), 0.17, 0.15, 0.36, 0, 0.2, 0, 16);
    this.C(g, this.m(0x15171a, 0.6), 0.17, 0.17, 0.08, 0, 0.42, 0, 16);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      this.C(g, this.m(0x15171a, 0.6), 0.02, 0.02, 0.02, Math.cos(a) * 0.13, 0.01, Math.sin(a) * 0.13, 8, false);
    }
    const hose = new THREE.CatmullRomCurve3([[0, 0.43, 0.12], [0.05, 0.5, 0.2], [0.1, 0.4, 0.24], [0.12, 0.2, 0.2]].map((p) => new THREE.Vector3(...p)));
    this.mesh(g, new THREE.TubeGeometry(hose, 16, 0.022, 6, false), this.m(0x15171a, 0.6), 0, 0, 0, false);
    return g;
  }
  // Rolling whiteboard with the farm's log (faces +z before ry).
  whiteboard(room, x, z, ry = 0) {
    const g = this.group(room, x, z, ry);
    const steel = this.m(0xb8bcc2, 0.4, 0.8);
    for (const s of [-1, 1]) {
      this.B(g, steel, 0.03, 1.7, 0.03, s * 0.52, 0.9, 0);
      this.B(g, steel, 0.04, 0.03, 0.5, s * 0.52, 0.07, 0);
      for (const dz of [-0.22, 0.22]) this.C(g, this.m(0x15171a, 0.6), 0.03, 0.03, 0.025, s * 0.52, 0.03, dz, 8, false).rotation.z = Math.PI / 2;
    }
    this.B(g, this.m(0xb8bcc2, 0.4, 0.8), 1.04, 0.74, 0.025, 0, 1.25, 0);
    const board = this.sc.mat.board; // the farm's log in marker, drawn from the player's farm (screen.js FarmBoard)
    this.plane(g, board, 0.98, 0.69, 0, 1.25, 0.0135);
    this.B(g, steel, 0.6, 0.02, 0.06, 0, 0.87, 0.03, false); // marker tray
    this.B(g, steel, 0.6, 0.025, 0.006, 0, 0.885, 0.06, false); // its lip
    // three markers (blue, red, green: the colours on the board) and an eraser
    [[0x2456a6, -0.2], [0xc0352b, -0.1], [0x2f7d45, 0.0]].forEach(([c, mx]) => {
      const mk = new THREE.Group();
      mk.position.set(mx, 0.893, 0.035);
      mk.rotation.set(0, 0.08 * (mx * 10), Math.PI / 2);
      this.C(mk, this.m(0xe9e6df, 0.5), 0.009, 0.009, 0.1, 0, 0, 0, 10, false); // body
      this.C(mk, this.m(c, 0.5), 0.0095, 0.0095, 0.03, 0, 0.06, 0, 10, false); // cap
      g.add(mk);
    });
    this.R(g, this.m(0x2a2d33, 0.7), 0.11, 0.03, 0.045, 0.006, 0.17, 0.895, 0.035, false); // eraser
    this.B(g, this.m(0xe9e6df, 0.9), 0.1, 0.006, 0.04, 0.17, 0.913, 0.035, false); // its felt
    return g;
  }

  // ---------- container farm: an unattended mining container out in a field ----------
  // Frame of the container's open door end at x (posts, header, sill, corner castings) with the
  // owner code on the header. d = container depth (z), h = height.
  containerEnd(room, x, d, h, code = 'CBLN 000101 2') {
    const g = this.group(room, x, 0);
    const paint = this.m(0xb3261e, 0.6, 0.3);
    const dark = this.m(0x2a2d33, 0.7, 0.4);
    for (const s of [-1, 1]) {
      this.B(g, paint, 0.06, h, 0.1, -0.03, h / 2, s * (d / 2 - 0.05));
      for (const y of [0.06, h - 0.06]) this.B(g, dark, 0.07, 0.12, 0.12, -0.035, y, s * (d / 2 - 0.06), false); // corner castings
    }
    this.B(g, paint, 0.06, 0.16, d - 0.2, -0.03, h - 0.08, 0);
    this.B(g, dark, 0.06, 0.05, d - 0.2, -0.03, 0.025, 0, false); // sill
    const plate = this.sign(code, '#e9e6df', '#1b1d21', 512, 96);
    const pl = this.plane(g, plate, 0.9, 0.12, -0.065, h - 0.08, 0.3);
    pl.rotation.y = -Math.PI / 2;
    return g;
  }
  // Security camera hanging from a ceiling rail, looking toward +x by default, with a blinking LED.
  ipCamera(room, x, y, z, ry = 0) {
    const g = this.group(room, x, z, ry, y);
    const white = this.m(0xe9e6df, 0.4);
    this.B(g, this.m(0x9aa0a6, 0.4, 0.6), 0.02, 0.08, 0.02, 0, -0.04, 0, false);
    const body = this.R(g, white, 0.16, 0.07, 0.08, 0.02, 0.05, -0.11, 0, false);
    body.rotation.z = -0.35;
    this.C(g, this.m(0x15171a, 0.3, 0.4), 0.025, 0.025, 0.01, 0.135, -0.14, 0, 12, false).rotation.z = Math.PI / 2 - 0.35;
    const led = this.B(g, this.glow(0xef5b57, 2), 0.006, 0.006, 0.006, 0.12, -0.105, 0.03, false);
    this.sc.blink.push({ obj: led, phase: 0.3, rate: 3 });
    return g;
  }
  // Intake filter pads in front of a louvre (wall facing +z): pale, dusty toward the bottom.
  filterPad(room, x, y, z, w = 0.84, h = 0.44) {
    const g = this.group(room, x, z, 0, y);
    const mat = this.tm('filter', () => tex(128, 64, (c, W, H) => {
      const grd = c.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, '#eceae4');
      grd.addColorStop(1, '#a79f8f');
      c.fillStyle = grd;
      c.fillRect(0, 0, W, H);
      const r = rng(51);
      for (let k = 0; k < 500; k++) {
        c.fillStyle = `rgba(90,80,65,${0.08 + r() * 0.12})`;
        c.fillRect(r() * W, r() * H, 1.5, 1.5);
      }
    }));
    this.B(g, mat, w, h, 0.012, 0, 0, 0, false);
    this.B(g, this.m(0x9aa0a6, 0.45, 0.6), w + 0.02, 0.015, 0.02, 0, -h / 2 - 0.0075, 0, false); // holder rail
    return g;
  }
  // Dehumidifier with a humidity readout (faces +z before ry).
  dehumidifier(room, x, z, ry = 0, reading = '42%') {
    const g = this.group(room, x, z, ry);
    const white = this.m(0xe9e6df, 0.45);
    this.R(g, white, 0.34, 0.56, 0.26, 0.03, 0, 0.33, 0); // on its castors
    this.B(g, this.m(0x9aa0a6, 0.4, 0.5), 0.26, 0.012, 0.16, 0, 0.616, 0, false); // top grille
    this.plane(g, this.sign(reading, '#0d1117', '#6fbf8e', 256, 128, 1.4), 0.08, 0.04, 0, 0.51, 0.1305);
    this.B(g, this.m(0x86a9d6, 0.2, 0.1), 0.2, 0.12, 0.004, 0, 0.2, 0.131, false); // tank window
    for (const s of [-1, 1]) this.C(g, this.m(0x15171a, 0.6), 0.025, 0.025, 0.02, s * 0.12, 0.025, 0.08, 8, false).rotation.z = Math.PI / 2;
    return g;
  }

  // ---------- warehouse: the farm became a business ----------
  // Switchgear cabinet on a wall facing +z, with an overhead busway along x to above the rack and drop
  // cables down to the rack top at the given x positions.
  switchgear(room, x, z, w, h, bus) {
    const g = this.group(room, x, z);
    const grey = this.m(0xc9cdd2, 0.5, 0.4);
    this.B(g, grey, w, h, 0.45, 0, h / 2, 0.225);
    for (let k = 0; k < 3; k++) {
      const dx = (k - 1) * (w / 3);
      this.B(g, this.m(0x9aa0a6, 0.45, 0.5), w / 3 - 0.03, h - 0.1, 0.01, dx, h / 2, 0.455, false);
      this.B(g, this.m(0x15171a, 0.6), 0.03, 0.12, 0.02, dx + w / 6 - 0.06, h * 0.5, 0.465, false);
      this.C(g, this.glow(k === 1 ? 0xf2a23a : 0x6fbf8e, 1.6), 0.018, 0.018, 0.01, dx, h * 0.82, 0.46, 10, false).rotation.x = Math.PI / 2;
    }
    this.plane(g, this.sign('3~ 400 V · 125 A', '#e8c33a', '#1b1b1b'), w * 0.6, w * 0.12, 0, h * 0.68, 0.462);
    // busway: up from the cabinet, then along x at bus.y, cables dropping to the rack top
    const duct = this.m(0x9aa0a6, 0.45, 0.6);
    const by = bus.y;
    const rx = w / 2 - 0.1; // the riser at the cabinet's right edge (clear of anything on the wall beside it)
    this.B(g, duct, 0.16, by - h + 0.08, 0.16, rx, h + (by - h) / 2, 0.3);
    const len = x + rx - bus.x0;
    this.B(g, duct, len + 0.16, 0.16, 0.16, rx - len / 2, by, 0.3);
    for (const dx of bus.drops) {
      const lx = dx - x;
      this.B(g, this.m(0x15171a, 0.6), 0.08, 0.06, 0.1, lx, by - 0.11, 0.3, false); // tap-off box
      this.C(g, this.m(0x15171a, 0.6), 0.015, 0.015, by - 0.14 - bus.top, lx, (by - 0.14 + bus.top) / 2, 0.3, 6, false);
    }
    return g;
  }
  // Roll-up loading door on a side wall facing +x (x = wall), with bumpers and a bay number.
  rollupDoor(room, x, z, w = 2.0, h = 2.8, label = 'DOCK 2') {
    const g = this.group(room, x, z);
    const slats = this.tm('rollup', () => {
      const t = tex(64, 256, (c, W, H) => {
        c.fillStyle = '#b8bcc2';
        c.fillRect(0, 0, W, H);
        for (let y = 0; y < H; y += 16) {
          c.fillStyle = '#8f949a';
          c.fillRect(0, y, W, 3);
        }
      });
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    });
    const d = this.B(g, slats, 0.04, h, w, 0.02, h / 2, 0);
    d.material.metalness = 0.5;
    const frame = this.m(0x3d434a, 0.45, 0.85);
    for (const s of [-1, 1]) this.B(g, frame, 0.08, h + 0.1, 0.1, 0.04, (h + 0.1) / 2, s * (w / 2 + 0.05));
    this.B(g, frame, 0.3, 0.35, w + 0.3, 0.15, h + 0.27, 0); // roll box
    const tape = this.stripes();
    for (const s of [-1, 1]) {
      this.B(g, this.m(0x15171a, 0.7), 0.1, 0.3, 0.25, 0.05, 0.35, s * (w / 2 + 0.3)); // bumpers
      this.B(g, tape, 0.012, 0.3, 0.25, 0.106, 0.35, s * (w / 2 + 0.3), false);
    }
    const sign = this.plane(g, this.sign(label, '#1b1d21', '#e8c33a', 512, 160), 0.6, 0.19, 0.31, h + 0.27, 0);
    sign.rotation.y = Math.PI / 2;
    return g;
  }
  // High-volume, low-speed ceiling fan: drop rod from the ceiling, a hub and long blades (spin).
  hvlsFan(room, x, y, z, r = 1.3, ceiling = 4.4) {
    const g = this.group(room, x, z, 0, y);
    const steel = this.m(0x3d434a, 0.45, 0.85);
    this.C(g, steel, 0.03, 0.03, ceiling - y, 0, (ceiling - y) / 2, 0, 8);
    this.C(g, this.m(0xd9692a, 0.5, 0.3), 0.16, 0.18, 0.14, 0, -0.02, 0, 16);
    const blades = new THREE.Group();
    blades.position.y = -0.06;
    for (let k = 0; k < 6; k++) {
      const arm = new THREE.Group();
      arm.rotation.y = (k / 6) * Math.PI * 2;
      const b = this.B(arm, this.m(0xb8bcc2, 0.4, 0.7), 0.16, 0.02, r - 0.15, 0, 0, 0.15 + (r - 0.15) / 2, false);
      b.rotation.z = 0.12;
      blades.add(arm);
    }
    g.add(blades);
    this.sc.spin.push({ obj: blades, axis: 'y', speed: 1.2 });
    return g;
  }
  // Packing table with new card boxes, a tape gun, a stretch-wrap roll and a parcel scale (faces +z).
  packingTable(room, x, z, ry = 0) {
    const g = this.group(room, x, z, ry);
    const steel = this.m(0x3d434a, 0.45, 0.85);
    this.B(g, this.m(0xc8a46e, 0.7), 1.6, 0.05, 0.8, 0, 0.875, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.B(g, steel, 0.05, 0.85, 0.05, sx * 0.74, 0.425, sz * 0.34);
    this.B(g, steel, 1.5, 0.03, 0.7, 0, 0.2, 0, false); // lower shelf
    // a stack of new boxes, a box being taped
    const box = this.gpuBox();
    for (let k = 0; k < 3; k++) this.B(g, box, 0.34, 0.1, 0.16, -0.5, 0.95 + k * 0.1, -0.15 + (k % 2) * 0.02, false);
    this.B(g, this.m(0xb08a5a, 0.9), 0.4, 0.25, 0.3, 0.05, 1.025, 0.05, false);
    this.B(g, this.m(0xd9b25a, 0.4), 0.4, 0.004, 0.06, 0.05, 1.152, 0.05, false); // tape strip
    const gun = this.B(g, this.m(0xb3261e, 0.5), 0.05, 0.12, 0.16, 0.38, 0.96, 0.1, false);
    gun.rotation.y = 0.4;
    this.H(g, this.m(0xe6e9ec, 0.3, 0.1), 0.06, 0.3, 0.5, 0.96, -0.22, 'x', 12, false); // stretch wrap
    this.B(g, this.m(0x9aa0a6, 0.4, 0.6), 0.3, 0.04, 0.3, -0.5, 0.22 + 0.02, 0.05, false); // scale on the shelf
    this.plane(g, this.sign('2.4 kg', '#0d1117', '#6fbf8e', 256, 128, 1.2), 0.08, 0.04, -0.5, 0.243, 0.201);
    return g;
  }
  // Drinks vending machine with a lit front (faces +z before ry).
  vendingMachine(room, x, z, ry = 0) {
    const g = this.group(room, x, z, ry);
    this.R(g, this.m(0x2f5d8a, 0.5, 0.3), 0.8, 1.8, 0.7, 0.03, 0, 0.9, 0);
    const front = this.tm('vending', () => tex(256, 512, (c, W, H) => {
      c.fillStyle = '#0d1117';
      c.fillRect(0, 0, W, H);
      const cols = ['#d9692a', '#2f5d8a', '#3f7a4a', '#b3261e', '#e9e6df'];
      for (let row = 0; row < 6; row++) for (let k = 0; k < 5; k++) {
        c.fillStyle = cols[(row + k) % cols.length];
        c.fillRect(18 + k * 46, 30 + row * 66, 30, 50);
      }
      c.fillStyle = '#f2a23a';
      c.font = '700 26px "Barlow Condensed", Arial, sans-serif';
      c.fillText('COLD DRINKS', 60, 470);
    }), { glow: 0.8 });
    this.plane(g, front, 0.56, 1.3, -0.08, 1.05, 0.352);
    this.B(g, this.m(0x15171a, 0.6), 0.12, 0.5, 0.02, 0.28, 1.1, 0.355, false); // keypad
    this.B(g, this.m(0x15171a, 0.6), 0.5, 0.14, 0.03, -0.08, 0.25, 0.355, false); // tray
    return g;
  }

  // ---------- data center: a colocation hall ----------
  // Perforated raised-floor tiles (cold air), a row along x.
  ventTiles(room, x0, x1, z, step = 1.2, size = 0.6) {
    const mat = this.tm('venttile', () => tex(128, 128, (c, W, H) => {
      c.fillStyle = '#9aa3ad';
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#2a2d33';
      for (let y = 8; y < H - 4; y += 10) for (let x = 8; x < W - 4; x += 10) c.fillRect(x, y, 5, 5);
      c.strokeStyle = '#6d747c';
      c.lineWidth = 4;
      c.strokeRect(2, 2, W - 4, H - 4);
    }));
    for (let x = x0; x <= x1 + 1e-6; x += step) {
      const o = this.mesh(room, new THREE.PlaneGeometry(size, size), mat, x, 0.003, z, false);
      o.rotation.x = -Math.PI / 2;
    }
  }
  // Secured entrance on a side wall facing +x (x = wall): door, frame, badge reader, sign.
  secureDoor(room, x, z, w = 1.0, h = 2.2) {
    const g = this.group(room, x, z);
    const frame = this.m(0x3d434a, 0.45, 0.85);
    for (const s of [-1, 1]) this.B(g, frame, 0.06, h + 0.06, 0.06, 0.03, (h + 0.06) / 2, s * (w / 2 + 0.03));
    this.B(g, frame, 0.06, 0.06, w + 0.12, 0.03, h + 0.03, 0);
    this.B(g, this.m(0x5b636b, 0.5, 0.5), 0.04, h, w, 0.02, h / 2, 0);
    this.B(g, this.m(0x86a9d6, 0.15, 0.2), 0.005, 0.5, 0.25, 0.043, 1.5, -w * 0.2, false); // small window
    this.B(g, this.m(0x9aa0a6, 0.4, 0.7), 0.04, 0.03, 0.18, 0.06, 1.05, w * 0.32, false); // handle
    // badge reader beside the door
    this.R(g, this.m(0x15171a, 0.5, 0.3), 0.03, 0.12, 0.08, 0.008, 0.015, 1.2, w / 2 + 0.25);
    const led = this.B(g, this.glow(0x6fbf8e, 2), 0.004, 0.01, 0.03, 0.032, 1.24, w / 2 + 0.25, false);
    this.sc.blink.push({ obj: led, phase: 1.2, rate: 0.8 });
    const sign = this.plane(g, this.sign('AUTHORIZED STAFF ONLY', '#b3261e', '#f4f1ea', 768, 128), 0.9, 0.15, 0.004, h + 0.22, 0);
    sign.rotation.y = Math.PI / 2;
    return g;
  }
  // Yellow fiber raceway at height y: a run along x at z, a run along z back to the cabinet row at x
  // = back.x, and drops ("waterfalls") down into a cable tray that sits on the rack top at height top,
  // so the fiber visibly lands on the rigs' rack. Matte plastic yellow (a bright one glared in the light).
  fiberDuct(room, y, z, x0, x1, back, drops, top) {
    const g = this.group(room, 0, 0);
    const yel = this.m(0xc9a227, 0.8);
    this.B(g, yel, x1 - x0, 0.1, 0.15, (x0 + x1) / 2, y, z);
    this.B(g, yel, 0.15, 0.1, z - back.z, back.x, y, (z + back.z) / 2);
    const tube = this.m(0xb89220, 0.8);
    this.B(g, tube, 0.06, y - 0.05 - back.top, 0.06, back.x, (y - 0.05 + back.top) / 2, back.z, false); // into a cabinet top
    // cable tray on the rack top: an open channel the drops feed into
    const tray = this.m(0x3d434a, 0.5, 0.6);
    this.B(g, tray, x1 - x0, 0.012, 0.64, (x0 + x1) / 2, top + 0.006, z, false); // spans the rack's post pairs
    for (const s of [-1, 1]) this.B(g, tray, x1 - x0, 0.05, 0.012, (x0 + x1) / 2, top + 0.025, z + s * 0.314, false);
    this.B(g, yel, x1 - x0 - 0.1, 0.025, 0.12, (x0 + x1) / 2, top + 0.0245, z, false); // fiber bundle in the tray
    for (const dx of drops) {
      this.B(g, yel, 0.12, 0.05, 0.12, dx, y - 0.075, z, false); // spill-out fitting
      this.B(g, tube, 0.04, y - 0.1 - top - 0.037, 0.04, dx, (y - 0.1 + top + 0.037) / 2, z, false); // down into the tray
    }
    return g;
  }
  // An open raised-floor tile: a dark hole with cables in the plenum, the lifted tile beside it with a
  // suction lifter on top.
  openTile(room, x, z, size = 0.6) {
    const g = this.group(room, x, z);
    const hole = this.mesh(g, new THREE.PlaneGeometry(size - 0.02, size - 0.02), this.m(0x0b0d10, 1), 0, 0.002, 0, false);
    hole.rotation.x = -Math.PI / 2;
    const cols = [0x2f5d8a, 0xe8c33a, 0x15171a];
    for (let k = 0; k < 3; k++) this.H(g, this.m(cols[k], 0.6), 0.012, size - 0.04, 0, 0.004 + 0.012, -0.15 + k * 0.15, 'x', 6, false);
    // the lifted tile, flat on the floor beside the hole, and the lifter on it
    this.B(g, this.m(0xc9cdd2, 0.6, 0.2), size, 0.03, size, size + 0.15, 0.015, 0);
    for (const s of [-1, 1]) this.C(g, this.m(0x15171a, 0.6), 0.05, 0.05, 0.02, size + 0.15 + s * 0.09, 0.04, 0, 12, false);
    this.B(g, this.m(0x9aa0a6, 0.4, 0.7), 0.25, 0.02, 0.03, size + 0.15, 0.08, 0, false); // handle
    for (const s of [-1, 1]) this.B(g, this.m(0x9aa0a6, 0.4, 0.7), 0.02, 0.04, 0.02, size + 0.15 + s * 0.09, 0.06, 0, false);
    return g;
  }
  // A new server cabinet still on its pallet in stretch wrap (front faces +z before ry).
  wrappedCabinet(room, x, z, ry = 0) {
    const g = this.pallet(room, x, z, ry);
    this.B(g, this.m(0x15171a, 0.5, 0.4), 0.8, 2.0, 1.0, 0, 1.125, 0);
    this.B(g, this.m(0x8d99a6, 0.2, 0.15), 0.82, 1.2, 1.02, 0, 0.8, 0, false); // stretch wrap (lower part)
    this.plane(g, this.sign('RACK 15 · 42U', '#e9e6df', '#1b1d21', 512, 128), 0.4, 0.1, 0, 1.4, 0.515);
    return g;
  }

  // ---------- arctic hall: hydro power, waste heat sold to the town ----------
  // Plate heat exchanger on the floor (front faces +z) with two insulated pipes up and into the side
  // wall at x = wallX, and a sign: the rigs' waste heat goes to the town greenhouse.
  heatExchanger(room, x, z, wallX) {
    const g = this.group(room, x, z);
    const steel = this.m(0xb8bcc2, 0.4, 0.8);
    this.B(g, this.m(0x2f5d8a, 0.5, 0.4), 0.8, 0.2, 0.5, 0, 0.1, 0); // base
    for (let k = 0; k < 9; k++) this.B(g, steel, 0.06, 1.0, 0.42, -0.28 + k * 0.07, 0.7, 0, k === 0 || k === 8); // plates
    for (const s of [-1, 1]) this.B(g, this.m(0x2f5d8a, 0.5, 0.4), 0.04, 1.1, 0.46, s * 0.34, 0.75, 0); // end frames
    const ins = this.m(0xe9e6df, 0.6);
    const red = this.m(0xb3261e, 0.5, 0.2);
    // two pipes from the top, up to y 1.6, then along x into the side wall
    const run = x - wallX;
    for (const [dz, band] of [[-0.12, red], [0.12, this.m(0x2f5d8a, 0.5, 0.2)]]) {
      this.C(g, ins, 0.06, 0.06, 0.5, -0.2, 1.45, dz, 12); // up from the top of the plates (1.2)
      this.H(g, ins, 0.06, run - 0.2, -0.2 - (run - 0.2) / 2, 1.7 + (dz > 0 ? 0.16 : 0), dz, 'x', 12);
      this.C(g, ins, 0.06, 0.06, dz > 0 ? 0.2 : 0.04, -0.2, dz > 0 ? 1.76 : 1.68, dz, 12);
      this.C(g, band, 0.065, 0.065, 0.05, -0.2, 1.4, dz, 12, false);
    }
    this.plane(g, this.sign('WASTE HEAT → TOWN GREENHOUSE', '#1b1d21', '#f2a23a', 1024, 128), 0.7, 0.09, 0, 0.32, 0.252);
    return g;
  }
  // Snowmobile parked indoors (front faces +z before ry).
  snowmobile(room, x, z, ry = 0) {
    const g = this.group(room, x, z, ry);
    const body = this.m(0xd9692a, 0.4, 0.3);
    const black = this.m(0x15171a, 0.6, 0.2);
    // track and tunnel
    this.R(g, black, 0.5, 0.3, 1.9, 0.06, 0, 0.2, -0.35);
    this.R(g, body, 0.72, 0.35, 1.2, 0.08, 0, 0.5, 0.25); // hood and engine
    this.R(g, black, 0.42, 0.14, 0.9, 0.05, 0, 0.62, -0.55); // seat
    this.B(g, this.m(0x86a9d6, 0.15, 0.1), 0.6, 0.22, 0.03, 0, 0.78, 0.55, false); // windshield
    this.H(g, black, 0.014, 0.66, 0, 0.82, 0.35, 'x', 8, false); // handlebar
    // skis on short struts
    for (const s of [-1, 1]) {
      this.B(g, black, 0.04, 0.2, 0.04, s * 0.38, 0.2, 0.55, false);
      this.B(g, this.m(0x3d434a, 0.45, 0.6), 0.12, 0.03, 1.0, s * 0.38, 0.03, 0.7);
      const tip = this.B(g, this.m(0x3d434a, 0.45, 0.6), 0.12, 0.03, 0.16, s * 0.38, 0.07, 1.24, false);
      tip.rotation.x = -0.6;
    }
    return g;
  }
  // Warm-up corner: a table with a thermos and mugs, two stools and a heater with glowing elements
  // (the heater faces +z before ry).
  warmCorner(room, x, z, ry = 0) {
    const g = this.group(room, x, z, ry);
    const wood = this.m(0x9a7552, 0.6);
    const steel = this.m(0x3d434a, 0.45, 0.85);
    this.B(g, wood, 0.8, 0.04, 0.6, 0, 0.74, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.B(g, steel, 0.04, 0.72, 0.04, sx * 0.36, 0.36, sz * 0.26);
    this.C(g, this.m(0x2f5d8a, 0.4, 0.4), 0.045, 0.045, 0.28, -0.2, 0.9, 0.05, 12, false); // thermos
    for (const [mx, mz] of [[0.05, -0.08], [0.2, 0.1]]) this.C(g, this.m(0xe9e6df, 0.5), 0.04, 0.035, 0.09, mx, 0.805, mz, 12, false);
    for (const sx of [-1, 1]) {
      this.C(g, wood, 0.16, 0.16, 0.04, sx * 0.65, 0.46, 0, 14);
      this.C(g, steel, 0.02, 0.02, 0.44, sx * 0.65, 0.22, 0, 6);
      this.C(g, steel, 0.13, 0.13, 0.02, sx * 0.65, 0.01, 0, 14, false);
    }
    // heater beside the table
    this.R(g, this.m(0xe9e6df, 0.5), 0.36, 0.5, 0.18, 0.02, 0, 0.27, -0.55);
    for (let k = 0; k < 3; k++) this.B(g, this.glow(0xff7a2a, 2.2), 0.26, 0.015, 0.01, 0, 0.2 + k * 0.08, -0.455, false);
    return g;
  }
}
