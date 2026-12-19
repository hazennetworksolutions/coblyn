// Detailed hardware models: graphics card, open-frame rig, motherboard, power supply, cables.
// All generated in code (no model files). For speed each model is reduced to a few merged
// geometries and cached per tier; the scene shares and instances them.
import * as THREE from './vendor/three/three.module.js';
import { mergeGeometries } from './vendor/three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from './vendor/three/addons/geometries/RoundedBoxGeometry.js';
import { CARDS, card } from './economy.js?v=4';

// ---------- helpers ----------
const M4 = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
function place(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  E.set(rx, ry, rz);
  Q.setFromEuler(E);
  M4.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(sx, sy, sz));
  const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(M4);
  g.clearGroups();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
  return g;
}
const merge = (parts) => mergeGeometries(parts, false);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => place(BOX, x, y, z, rx, ry, rz, w, h, d);
const rbox = (w, h, d, r, x, y, z) => place(new RoundedBoxGeometry(w, h, d, 2, r), x, y, z);
const cyl = (r, h, x, y, z, rx = 0, ry = 0, rz = 0, seg = 20) => place(new THREE.CylinderGeometry(r, r, h, seg), x, y, z, rx, ry, rz);

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

// ---------- malzemeler ----------
export function makeMaterials() {
  const P = (o) => new THREE.MeshPhysicalMaterial(o);
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const pcbTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#16301f';
    g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = `rgba(${150 + Math.random() * 60},${170 + Math.random() * 50},90,${0.12 + Math.random() * 0.15})`;
      g.lineWidth = 1 + Math.random() * 2;
      let x = Math.random() * w;
      let y = Math.random() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 3; k++) {
        if (Math.random() < 0.5) x += (Math.random() - 0.5) * 140;
        else y += (Math.random() - 0.5) * 140;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = Math.random() < 0.5 ? '#1b1b1b' : '#a8a28e';
      g.fillRect(Math.random() * w, Math.random() * h, 4 + Math.random() * 14, 3 + Math.random() * 8);
    }
    g.fillStyle = 'rgba(230,230,210,0.5)';
    g.font = '14px monospace';
    for (let i = 0; i < 18; i++) g.fillText(['R', 'C', 'U', 'Q', 'L'][i % 5] + Math.floor(Math.random() * 400), Math.random() * w, Math.random() * h);
  });
  const grille = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#1e2124';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#060708';
    for (let y = 6; y < h; y += 12) for (let x = 6 + ((y / 12) % 2) * 6; x < w; x += 12) {
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.fill();
    }
  });
  const bracket = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#b9bec4';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#25282c';
    for (let y = 30; y < h - 30; y += 14) for (let x = 20; x < w - 20; x += 18) g.fillRect(x, y, 12, 8);
    g.fillStyle = '#111';
    g.fillRect(20, h - 70, 40, 26);
    g.fillRect(70, h - 70, 40, 26);
  });
  const backplate = canvasTex(512, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#3b4047');
    grd.addColorStop(1, '#2a2e33');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.06)';
    for (let x = 0; x < w; x += 3) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    g.fillStyle = '#121416';
    for (let k = 0; k < 9; k++) g.fillRect(w * 0.55 + k * 18, h * 0.25, 9, h * 0.5);
  });
  // mining motherboard: black PCB, thin traces, white silkscreen outlines and labels (top side)
  const mbTex = canvasTex(512, 416, (g, w, h) => {
    g.fillStyle = '#17191d';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) {
      g.strokeStyle = `rgba(${70 + Math.random() * 40},${80 + Math.random() * 40},${90 + Math.random() * 40},${0.25 + Math.random() * 0.2})`;
      g.lineWidth = 1 + Math.random();
      let x = Math.random() * w;
      let y = Math.random() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 3; k++) {
        if (Math.random() < 0.5) x += (Math.random() - 0.5) * 120;
        else y += (Math.random() - 0.5) * 120;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = '#8a8170';
    for (let i = 0; i < 140; i++) g.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 6, 2 + Math.random() * 4);
    g.strokeStyle = 'rgba(235,235,225,0.75)';
    g.lineWidth = 2;
    g.strokeRect(150, 70, 110, 110); // CPU
    for (const x of [330, 366]) g.strokeRect(x, 14, 14, 250); // DIMM
    g.strokeRect(470, 120, 26, 70); // 24 pin
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) g.strokeRect(50 + c * 148, 278 + r * 33, 34, 12);
    g.fillStyle = 'rgba(235,235,225,0.85)';
    g.font = '700 18px monospace';
    g.fillText('GNO-BTC 13', 398, 305);
    g.font = '13px monospace';
    g.fillText('PCIE1', 30, 244);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) g.fillText('P' + (2 + r * 3 + c), 88 + c * 148, 289 + r * 33);
    g.fillText('CPU1', 186, 196);
    g.fillText('DDR4', 330, 276);
    g.fillText('ATXPWR', 452, 210);
    g.fillText('CPU_FAN', 120, 60);
    for (const [x, y] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12], [w / 2, 12], [w / 2, h - 12]]) {
      g.beginPath();
      g.arc(x, y, 8, 0, Math.PI * 2);
      g.fillStyle = '#b8a76a';
      g.fill();
    }
  });
  // PSU modular panel: 24-pin, CPU, SATA and 8 PCIe sockets + printed labels
  const panelTex = canvasTex(512, 300, (g, w, h) => {
    g.fillStyle = '#16181b';
    g.fillRect(0, 0, w, h);
    const sockets = (cx, cy, cols, rows, cw = 14, ch = 14) => {
      const sw = cols * cw + 10;
      const sh = rows * ch + 10;
      g.fillStyle = '#2d3136';
      g.fillRect(cx - sw / 2, cy - sh / 2, sw, sh);
      g.fillStyle = '#050506';
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) g.fillRect(cx - sw / 2 + 5 + c * cw + 2, cy - sh / 2 + 5 + r * ch + 2, cw - 4, ch - 4);
    };
    g.fillStyle = 'rgba(230,230,220,0.85)';
    g.font = '700 18px monospace';
    const P = (u, v) => [u * w, v * h];
    sockets(...P(0.26, 0.28), 12, 2);
    sockets(...P(0.59, 0.28), 4, 2);
    sockets(...P(0.77, 0.28), 3, 2);
    sockets(...P(0.9, 0.28), 3, 2);
    for (let k = 0; k < 8; k++) sockets(...P([0.16, 0.38, 0.6, 0.82][k % 4], k < 4 ? 0.58 : 0.84), 4, 2);
    g.fillStyle = 'rgba(230,230,220,0.85)';
    g.fillText('MB', 0.23 * w, 0.12 * h);
    g.fillText('CPU', 0.55 * w, 0.12 * h);
    g.fillText('SATA', 0.79 * w, 0.12 * h);
    g.font = '700 15px monospace';
    g.fillText('PCI-E  12V', 0.03 * w, 0.44 * h);
    g.strokeStyle = 'rgba(230,230,220,0.5)';
    g.lineWidth = 2;
    g.strokeRect(6, 6, w - 12, h - 12);
  });
  // PSU side label (generic, no brand)
  const labelTex = canvasTex(512, 288, (g, w, h) => {
    g.fillStyle = '#c9ccd0';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#121416';
    g.fillRect(0, 0, w, 70);
    g.fillStyle = '#f2a23a';
    g.font = '700 40px sans-serif';
    g.fillText('MINER 1600', 20, 50);
    g.fillStyle = '#e9eef5';
    g.font = '700 22px sans-serif';
    g.fillText('80 PLUS PLATINUM', 290, 46);
    g.fillStyle = '#16191d';
    g.font = '18px monospace';
    const rows = [['AC INPUT', '100-240V~ 16A 50/60Hz'], ['DC OUTPUT', '+12V 133A  +5V 25A'], ['', '+3.3V 25A  +5Vsb 3A'], ['MAX POWER', '1600W']];
    rows.forEach(([a, b], i) => {
      g.fillText(a, 20, 110 + i * 32);
      g.fillText(b, 170, 110 + i * 32);
    });
    g.strokeStyle = '#16191d';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(450, 230);
    g.lineTo(490, 270);
    g.lineTo(410, 270);
    g.closePath();
    g.stroke();
    g.font = '700 26px sans-serif';
    g.fillText('!', 445, 264);
    g.font = '13px sans-serif';
    g.fillText('DO NOT OPEN · NO USER SERVICEABLE PARTS INSIDE', 20, 270);
  });
  // RGB: hue = (u + v); the scene shifts the offset so the colours flow (along the strip and around the ring)
  const rainbow = canvasTex(128, 128, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const hue = ((x / w + y / h) % 1) * 6;
      const f = hue - Math.floor(hue);
      const rgb = [[1, f, 0], [1 - f, 1, 0], [0, 1, f], [0, 1 - f, 1], [f, 0, 1], [1, 0, 1 - f]][Math.floor(hue) % 6];
      const i = (y * w + x) * 4;
      img.data[i] = rgb[0] * 255;
      img.data[i + 1] = rgb[1] * 255;
      img.data[i + 2] = rgb[2] * 255;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  rainbow.wrapS = rainbow.wrapT = THREE.RepeatWrapping;
  // Pump cap (Max cards), drawn once: smoked glass with mirrored rings that fall away into depth (an infinity
  // mirror), a bright outer ring with a chasing light and a soft halo, thin swept impeller blades and a dark hub.
  // mask: white where it glows (the series colour comes from the material); rgb: the hue runs around the circle.
  // The scene turns both about the centre, so the chasing light runs round and the blades spin.
  const pumpDraw = (rgb) => (g, w, h) => {
    const c = w / 2;
    const hueAt = (a) => `hsl(${((a / (Math.PI * 2)) * 360 + 360) % 360},100%,62%)`;
    let paint = '#ffffff';
    if (rgb && g.createConicGradient) {
      paint = g.createConicGradient(0, c, c);
      for (let k = 0; k <= 12; k++) paint.addColorStop(k / 12, hueAt((k / 12) * Math.PI * 2));
    } else if (rgb) paint = hueAt(0);
    // brightness that rises around the circle to a peak: the chasing light
    const chase = g.createConicGradient ? g.createConicGradient(0, c, c) : '#fff';
    if (typeof chase !== 'string') {
      chase.addColorStop(0, 'rgba(255,255,255,0.25)');
      chase.addColorStop(0.75, 'rgba(255,255,255,0.35)');
      chase.addColorStop(0.97, 'rgba(255,255,255,1)');
      chase.addColorStop(1, 'rgba(255,255,255,0.25)');
    }
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    const ring = (r, lw, alpha, style = paint, blur = 0) => {
      g.save();
      g.strokeStyle = style;
      g.globalAlpha = alpha;
      g.lineWidth = lw;
      if (blur) {
        g.shadowColor = '#fff';
        g.shadowBlur = blur;
      }
      g.beginPath();
      g.arc(c, c, r, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    };
    // infinity mirror: rings closer together and dimmer as they go deeper
    let r = c * 0.78;
    for (let k = 0; k < 9; k++) {
      ring(r, 4 - k * 0.35, 0.75 * Math.pow(0.74, k));
      r -= c * 0.075 * Math.pow(0.86, k);
    }
    // impeller: thin swept blades, faint, so the depth stays readable
    g.save();
    g.translate(c, c);
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      g.save();
      g.rotate((i / 9) * Math.PI * 2);
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(c * 0.22, 0);
      g.quadraticCurveTo(c * 0.36, c * 0.02, c * 0.5, c * 0.14);
      g.stroke();
      g.restore();
    }
    g.restore();
    if (rgb) {
      g.save();
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = paint;
      g.beginPath();
      g.arc(c, c, c * 0.8, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // hub: a dark disc with a lit edge
    g.fillStyle = '#000';
    g.beginPath();
    g.arc(c, c, c * 0.2, 0, Math.PI * 2);
    g.fill();
    ring(c * 0.2, 4, 0.9, paint, 8);
    ring(c * 0.12, 2, 0.35);
    // outer ring: a wide halo, the band, then the chasing light on top
    ring(c * 0.9, 18, 0.3, paint, 26);
    ring(c * 0.9, 9, 0.85, paint, 10);
    g.save();
    g.globalCompositeOperation = 'multiply';
    ring(c * 0.9, 22, 1, chase);
    g.restore();
    ring(c * 0.9, 2.5, 0.9, '#fff');
  };
  const pumpTex = (rgb) => {
    const t = canvasTex(512, 512, pumpDraw(rgb));
    t.center.set(0.5, 0.5);
    return t;
  };
  const pumpMask = pumpTex(false);
  const pumpRgb = pumpTex(true);
  return {
    pumpRgb: S({ color: 0x000000, emissive: 0xffffff, emissiveMap: pumpRgb, emissiveIntensity: 1.5, roughness: 0.15, metalness: 0.2 }),
    rgb: S({ color: 0xffffff, map: rainbow, emissive: 0xffffff, emissiveMap: rainbow, emissiveIntensity: 1.4, roughness: 0.35 }),
    mbPcb: S({ map: mbTex, metalness: 0.2, roughness: 0.6 }),
    psuPanel: S({ map: panelTex, metalness: 0.3, roughness: 0.6 }),
    psuLabel: S({ map: labelTex, metalness: 0.2, roughness: 0.5 }),
    shroud: P({ color: 0x24282d, metalness: 0.35, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35 }),
    shroudEdge: S({ color: 0x41474e, metalness: 0.8, roughness: 0.28 }),
    fin: S({ color: 0xc9ced3, metalness: 1, roughness: 0.28 }),
    copper: S({ color: 0xc27a4a, metalness: 1, roughness: 0.3 }),
    back: S({ map: backplate, metalness: 0.85, roughness: 0.38 }),
    bracket: S({ map: bracket, metalness: 0.9, roughness: 0.32 }),
    pcb: S({ map: pcbTex, metalness: 0.15, roughness: 0.55 }),
    gold: S({ color: 0xd9b25a, metalness: 1, roughness: 0.25 }),
    blackPlastic: S({ color: 0x141518, metalness: 0.05, roughness: 0.6 }),
    fanBlade: P({ color: 0x0f1012, metalness: 0.0, roughness: 0.45, clearcoat: 0.4 }),
    alu: S({ color: 0xb4bac1, metalness: 1, roughness: 0.32 }),
    aluDark: S({ color: 0x1a1c1f, metalness: 0.6, roughness: 0.5 }),
    psu: S({ map: grille, metalness: 0.7, roughness: 0.45 }),
    psuBody: S({ color: 0x1f2226, metalness: 0.7, roughness: 0.4 }),
    cable: S({ color: 0x151618, metalness: 0.0, roughness: 0.7 }),
    riser: S({ color: 0x2c63c9, metalness: 0.1, roughness: 0.5 }),
    ram: S({ color: 0x3a3f46, metalness: 0.8, roughness: 0.35 }),
    off: new THREE.MeshBasicMaterial({ color: 0x2c3036 }),
    tier: CARDS.map((c) => S({ color: c.color, emissive: c.color, emissiveIntensity: 1.1, roughness: 0.35 })),
    pump: CARDS.map((c) => S({ color: 0x000000, emissive: c.color, emissiveMap: pumpMask, emissiveIntensity: 1.3, roughness: 0.15, metalness: 0.2 })),
    logo: CARDS.map((c) => S({ map: logoTex(c), emissive: 0xffffff, emissiveMap: logoTex(c), emissiveIntensity: 0.55, transparent: true, roughness: 0.4 })),
    led: S({ color: 0x6fbf8e, emissive: 0x6fbf8e, emissiveIntensity: 2 }),
    ledOff: S({ color: 0x2b2f34 }),
    hot: S({ color: 0xef5b57, emissive: 0xef5b57, emissiveIntensity: 1.4 }),
  };
}

function logoTex(c) {
  return canvasTex(512, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = '700 40px "Barlow Condensed", Arial, sans-serif';
    g.fillStyle = hex(c.color);
    g.textBaseline = 'middle';
    const name = c.name.toUpperCase();
    g.fillText(name, 20, h / 2 + 2);
    g.fillRect(w - 120, h / 2 - 2, 100, 4);
  });
}

// ---------- graphics card ----------
// Dimensions (m): length L (z), height Hc (y), thickness T (x). The fan side faces +x.
// Size and cooling by class: Lite 1 fan, Core 2, Pro 3. Max is a hybrid liquid-cooled card (real
// examples: EVGA RTX 3080 FTW3 Hybrid, MSI RTX 4090 Suprim Liquid): a 2-slot card with one fan for the
// VRM/memory; the GPU heat goes through two hoses to a 240 mm radiator (2×120 mm fans) on the rig's top bar. Newer generations are a little longer and taller. t = model id (1..16).
export function gpuDims(t) {
  const { cls, gen } = card(t);
  return {
    L: 0.19 + cls * 0.034 + gen * 0.01,
    Hc: 0.1 + cls * 0.008 + gen * 0.005,
    T: [0.036, 0.042, 0.05, 0.05][cls],
    fans: [1, 2, 3, 1][cls],
    liquid: cls === 3,
  };
}

const fanCache = new Map();
// Fan rotor: hub + curved blades (merged geometry, radius 1, scaled later).
function rotorGeometry() {
  if (fanCache.has('rotor')) return fanCache.get('rotor');
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.05);
  shape.bezierCurveTo(0.35, -0.12, 0.7, -0.05, 0.92, 0.12);
  shape.bezierCurveTo(0.8, 0.26, 0.45, 0.24, 0.0, 0.07);
  shape.lineTo(0, -0.05);
  const blade = new THREE.ExtrudeGeometry(shape, { depth: 0.042, bevelEnabled: false, curveSegments: 4 }); // light: up to ~300 rotors spin at once
  // Blade: radial +x, chord y, thickness z → radial +y, chord z, thickness x (cyclic axis swap),
  // then ~20° pitch about the radial axis, then spread around the spin axis x.
  const P = new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
  const pitch = new THREE.Matrix4().makeRotationY(0.35);
  const parts = [];
  const n = 9;
  for (let k = 0; k < n; k++) {
    const m = new THREE.Matrix4().makeRotationX((k / n) * Math.PI * 2).multiply(pitch).multiply(P);
    parts.push(place(blade).applyMatrix4(m));
  }
  parts.push(cyl(0.26, 0.12, 0, 0, 0, 0, 0, Math.PI / 2, 12));
  const g = merge(parts);
  fanCache.set('rotor', g);
  return g;
}

const gpuCache = new Map();
// Returns: { parts: [{geo, mat}], fans: [{x,y,z,r}], dims }
export function gpuModel(t) {
  if (gpuCache.has(t)) return gpuCache.get(t);
  const { L, Hc, T, fans, liquid } = gpuDims(t);
  const sh = T * 0.42; // shroud thickness
  const xS = T / 2 - sh / 2; // shroud centre (fan side)
  const xB = -T / 2 + 0.002; // back plate
  // fan holes
  const fanR = liquid ? Math.min(Hc * 0.4, 0.045) : Math.min(Hc * 0.43, (L / fans) * 0.42);
  const fanZ = Array.from({ length: fans }, (_, f) => (liquid ? L * 0.24 : -L / 2 + (L * (f + 0.5)) / fans));
  // Shroud profile: chamfered corners, sharper lines as the tier goes up. The chamfers stop 3 mm short of the fan
  // holes: an outline that cuts a hole is an invalid shape, and its triangulation laid dark panels across the fans.
  const outline = (c) => [[-L / 2 + c, 0], [L / 2 - c * 2, 0], [L / 2, c * 1.5], [L / 2, Hc - c], [L / 2 - c, Hc],
    [-L / 2 + c * 3, Hc], [-L / 2 + c, Hc - c * 1.2], [-L / 2, Hc * 0.55], [-L / 2, c]];
  const clear = (c) => {
    const pts = outline(c);
    return pts.every(([ax, ay], i) => {
      const [bx, by] = pts[(i + 1) % pts.length];
      return fanZ.every((z) => {
        const k = Math.max(0, Math.min(1, ((z - ax) * (bx - ax) + (Hc / 2 - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
        return Math.hypot(ax + k * (bx - ax) - z, ay + k * (by - ay) - Hc / 2) >= fanR * 1.04 + 0.003;
      });
    });
  };
  let c = 0.012 + t * 0.002;
  while (c > 0.004 && !clear(c)) c -= 0.0005;
  const prof = new THREE.Shape();
  outline(c).forEach(([x, y], i) => (i ? prof.lineTo(x, y) : prof.moveTo(x, y)));
  prof.lineTo(-L / 2 + c, 0);
  const fanPos = [];
  for (let f = 0; f < fans; f++) {
    const z = fanZ[f];
    const hole = new THREE.Path();
    hole.absarc(z, Hc / 2, fanR * 1.04, 0, Math.PI * 2, true);
    prof.holes.push(hole);
    fanPos.push({ z, y: Hc / 2, r: fanR });
  }
  const shroudGeo = new THREE.ExtrudeGeometry(prof, { depth: sh, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 12 });
  // profile in the xy plane (x=z, y=y), depth along z → rotate: the profile's z axis along the card
  const shroud = place(shroudGeo, xS + sh / 2, 0, 0, 0, -Math.PI / 2, 0);

  // fan frames (the shroud's inner ring, metal)
  const rings = fanPos.map((f) => place(new THREE.TorusGeometry(f.r * 1.03, 0.0035, 6, 28), T / 2 + 0.0005, f.y, f.z, 0, Math.PI / 2, 0));
  // corner accent lines (metal)
  const edge = [box(0.003, 0.004, L * 0.7, T / 2 + 0.001, Hc - 0.006, -L * 0.05), box(0.003, 0.004, L * 0.5, T / 2 + 0.001, 0.006, L * 0.1)];

  // heatsink fins and heat pipes
  const finParts = [];
  const finX = (xB + 0.004 + (xS - sh / 2)) / 2;
  const finW = xS - sh / 2 - (xB + 0.004);
  for (let z = -L / 2 + 0.01; z < L / 2 - 0.006; z += 0.0045) finParts.push(box(Math.max(0.004, finW), Hc * 0.86, 0.0009, finX, Hc * 0.48, z));
  const pipes = [];
  for (let p = 0; p < 3 + (t >= 5 ? 2 : 0); p++) {
    const x = finX + (p - 1.5) * 0.004;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, Hc * 0.3, -L * 0.25),
      new THREE.Vector3(x, Hc + 0.006, -L * 0.2 + p * 0.004),
      new THREE.Vector3(x, Hc + 0.006, L * 0.3),
      new THREE.Vector3(x, Hc * 0.6, L * 0.42),
    ]);
    pipes.push(place(new THREE.TubeGeometry(curve, 16, 0.0028, 6, false)));
  }

  // back plate, PCB, gold fingers, bracket, power socket
  const back = box(0.003, Hc, L * 0.98, xB, Hc / 2, 0);
  const pcb = box(0.0016, Hc * 0.96, L * 0.96, xB + 0.004, Hc * 0.5, 0);
  const fingers = box(0.0018, 0.008, L * 0.35, xB + 0.004, -0.003, -L * 0.15);
  const bracket = box(0.002, Hc * 1.12, 0.018, 0, Hc * 0.55, -L / 2 - 0.009, 0, Math.PI / 2, 0);
  const plugs = [box(0.016, 0.012, 0.022, finX, Hc + 0.007, L * 0.32)];
  if (fans >= 2) plugs.push(box(0.016, 0.012, 0.022, finX, Hc + 0.007, L * 0.32 - 0.026));

  // Hybrid liquid cooling (Max). The card's base is at y=0.21 in the rig; the rig's top bar at y=0.46 → 0.25
  // in card coordinates. The radiator stands upright on that bar: 0.28 m long along z (240 mm),
  // 0.124 m tall, 0.027 m thick along x; two 120 mm fans on the +x face (same direction as the card fans).
  const liquidParts = { tubes: [], rad: [], frame: [] };
  const radFans = [];
  let coolant = null;
  let pumpHousing = null;
  let pumpLines = [];
  if (liquid) {
    const tx = 0.027;
    const rh = 0.124;
    const rl = 0.28;
    const ry = 0.25 + 0.012 + rh / 2; // radiator centre
    const rz = 0.02; // middle of the rig's depth
    // fin core and end tanks, top/bottom frame
    for (let z = rz - rl / 2 + 0.014; z < rz + rl / 2 - 0.013; z += 0.0026) liquidParts.rad.push(box(tx - 0.004, rh - 0.016, 0.0007, 0, ry, z));
    liquidParts.frame.push(
      box(tx, 0.008, rl, 0, ry + rh / 2 - 0.004, rz),
      box(tx, 0.008, rl, 0, ry - rh / 2 + 0.004, rz),
      rbox(tx + 0.004, rh + 0.004, 0.014, 0.002, 0, ry, rz - rl / 2 + 0.007),
      rbox(tx + 0.004, rh + 0.004, 0.014, 0.002, 0, ry, rz + rl / 2 - 0.007),
      // two brackets holding the radiator to the top bar
      box(0.02, 0.014, 0.012, 0, 0.25 + 0.007, rz - 0.09),
      box(0.02, 0.014, 0.012, 0, 0.25 + 0.007, rz + 0.09),
    );
    // two 120 mm fans: square frame + inner ring; the rotors spin in the scene
    const fx = tx / 2 + 0.0125;
    for (const dz of [-0.0675, 0.0675]) {
      const z = rz + dz;
      liquidParts.frame.push(
        box(0.025, 0.012, 0.12, fx, ry + 0.054, z),
        box(0.025, 0.012, 0.12, fx, ry - 0.054, z),
        box(0.025, 0.12, 0.012, fx, ry, z - 0.054),
        box(0.025, 0.12, 0.012, fx, ry, z + 0.054),
        place(new THREE.TorusGeometry(0.057, 0.003, 6, 32), fx + 0.012, ry, z, 0, Math.PI / 2, 0),
        cyl(0.012, 0.024, fx - 0.002, ry, z, 0, 0, Math.PI / 2, 14),
      );
      radFans.push({ x: fx + 0.004, y: ry, z, r: 0.052 });
    }
    // two braided hoses: from the pump outlet on top of the card to the front end of the radiator
    for (const [k, dz] of [[0, 0], [1, 0.028]]) {
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, Hc, -L * 0.18 + dz),
        new THREE.Vector3(0.012 * (k ? 1 : -1), Hc + 0.05, -L * 0.22 + dz),
        new THREE.Vector3(0.006 * (k ? 1 : -1), 0.26, rz - rl / 2 + 0.03 + dz),
        new THREE.Vector3(0, ry - rh / 2 + 0.01, rz - rl / 2 + 0.035 + dz),
      ]);
      liquidParts.tubes.push(place(new THREE.TubeGeometry(c, 24, 0.0055, 8, false)));
    }
    // pump outlet elbows
    liquidParts.frame.push(cyl(0.009, 0.014, 0, Hc + 0.005, -L * 0.18), cyl(0.009, 0.014, 0, Hc + 0.005, -L * 0.18 + 0.028));
    // pump cap: a round glass face in a dark bezel on the card's fan side; a glowing ring and impeller
    // arcs that spin (the scene turns the texture), in the series colour or, on RGB cards, a full rainbow
    const pr = Math.min(Hc * 0.5, L * 0.26) * 0.56;
    const pz = -L * 0.17;
    liquidParts.frame.push(cyl(pr * 1.12, 0.004, T / 2 + 0.003, Hc * 0.5, pz, 0, 0, Math.PI / 2, 40));
    coolant = place(new THREE.CircleGeometry(pr, 48), T / 2 + 0.0052, Hc * 0.5, pz, 0, Math.PI / 2, 0);
    // a hexagonal metal housing around the cap (merged into the shroud's metal edges: no extra draw call)
    pumpHousing = cyl(pr * 1.42, 0.003, T / 2 + 0.002, Hc * 0.5, pz, Math.PI / 6, 0, Math.PI / 2, 6);
    // light lines from the pump: two to the card's front end, one along the bottom to the fan
    // (merged into the tier strip, so they glow in the series colour, flow as a rainbow on RGB, go dark when off)
    const lx = T / 2 + 0.0026; // the shroud's front face is at T/2 + 0.002 (bevel); the lines tuck under the housing
    const lz0 = -L / 2 + 0.014;
    const lz1 = pz - pr * 1.15;
    pumpLines = [
      box(0.0016, 0.0016, lz1 - lz0, lx, Hc * 0.5 + pr * 0.42, (lz0 + lz1) / 2),
      box(0.0016, 0.0016, lz1 - lz0, lx, Hc * 0.5 - pr * 0.42, (lz0 + lz1) / 2),
      box(0.0016, 0.0016, L * 0.36, lx + 0.0004, 0.006, L * 0.06),
    ];
  }

  const model = {
    dims: { L, Hc, T },
    fans: [...fanPos.map((f) => ({ x: T / 2 - 0.004, y: f.y, z: f.z, r: f.r })), ...radFans],
    parts: [
      { geo: merge([shroud]), mat: 'shroud', cast: true },
      { geo: merge([...rings, ...edge, ...(pumpHousing ? [pumpHousing] : [])]), mat: 'shroudEdge' },
      { geo: merge(finParts), mat: 'fin' },
      { geo: merge(pipes), mat: 'copper' },
      { geo: merge([back]), mat: 'back', cast: true },
      { geo: merge([pcb]), mat: 'pcb' },
      { geo: merge([fingers]), mat: 'gold' },
      { geo: merge([bracket]), mat: 'bracket' },
      { geo: merge(plugs), mat: 'blackPlastic' },
      ...(liquid
        ? [
            { geo: merge(liquidParts.rad), mat: 'fin', cast: true },
            { geo: merge(liquidParts.frame), mat: 'aluDark', cast: true },
            { geo: merge(liquidParts.tubes), mat: 'cable' },
          ]
        : []),
    ],
    // tier light strip (top edge) and logo plate (top side)
    strip: merge([place(BOX, T / 2 - sh / 2, Hc + 0.0015, -L * 0.05, 0, 0, 0, sh * 0.9, 0.002, L * 0.62), ...pumpLines]),
    pump: coolant, // Max cards only
    logo: place(new THREE.PlaneGeometry(L * 0.62, sh * 0.8), T / 2 - sh / 2, Hc + 0.0035, -L * 0.05, -Math.PI / 2, 0, Math.PI / 2),
    // RGB version: a light ring around each fan (outer side)
    rings: merge(fanPos.map((f) => place(new THREE.TorusGeometry(f.r * 1.07, 0.0019, 5, 32), T / 2 + 0.0035, f.y, f.z, 0, Math.PI / 2, 0))),
    rotor: rotorGeometry(),
  };
  gpuCache.set(t, model);
  return model;
}

// ---------- rig parts ----------
const rigCache = new Map();
// Open frame + motherboard + power supply + risers. n = slot count.
export function rigModel(n) {
  if (rigCache.has(n)) return rigCache.get(n);
  const gap = 0.082;
  const W = n * gap + 0.26;
  const D = 0.40;
  const Hf = 0.46;
  const alu = [];
  const ext = (len, axis, x, y, z) => {
    // aluminium extrusion: rounded square + slot (dark) in a separate list
    const w = 0.02;
    if (axis === 'x') alu.push(rbox(len, w, w, 0.003, x, y, z));
    if (axis === 'y') alu.push(rbox(w, len, w, 0.003, x, y, z));
    if (axis === 'z') alu.push(rbox(w, w, len, 0.003, x, y, z));
  };
  for (const y of [0.01, 0.2, Hf]) for (const z of [-D / 2, D / 2]) ext(W, 'x', 0, y, z);
  for (const x of [-W / 2, W / 2]) {
    for (const z of [-D / 2, D / 2]) ext(Hf, 'y', x, Hf / 2, z);
    for (const y of [0.01, 0.2]) ext(D, 'z', x, y, 0);
  }
  ext(W, 'x', 0, 0.2, -0.02); // GPU support bar
  ext(W, 'x', 0, Hf, 0.02); // top middle bar: Max cards' radiators mount on it
  const grooves = [];
  for (const y of [0.01, 0.2, Hf]) for (const z of [-D / 2, D / 2]) grooves.push(box(W * 0.98, 0.004, 0.006, 0, y, z + (z > 0 ? 0.0105 : -0.0105)));
  const feet = [];
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) feet.push(cyl(0.014, 0.012, x, 0.006, z, 0, 0, 0, 12)) // resting on the shelf, not sunk into it;

  // ---------- motherboard: mining ATX board (1 x16 + 12 x1 PCIe), lower level, at the back ----------
  // Layout after real boards (e.g. 13-PCIe mining boards): rear I/O on the left edge, CPU and
  // stock cooler in the middle, two DIMMs, 24-pin ATX and SATA on the right edge, PCIe slots in front.
  const mbW = Math.min(W * 0.5, 0.3);
  const mbD = 0.244;
  const mbX = -W / 2 + mbW / 2 + 0.03;
  const mbZ = -0.045;
  const top = 0.0315; // top side of the board
  const bx = (u) => mbX - mbW / 2 + u * mbW;
  const bz = (v) => mbZ - mbD / 2 + v * mbD;
  const mb = box(mbW, 0.003, mbD, mbX, 0.03, mbZ);
  const black = [];
  const silver = [];
  const dark = [];
  const ramSticks = [];
  const gold = [];
  // standoffs
  for (const [u, v] of [[0.04, 0.05], [0.96, 0.05], [0.04, 0.95], [0.96, 0.95], [0.5, 0.05], [0.5, 0.95]]) dark.push(cyl(0.004, 0.02, bx(u), 0.019, bz(v), 0, 0, 0, 8));
  // rear I/O: metal shield + ports (left edge)
  silver.push(box(0.004, 0.036, mbD * 0.5, bx(0) - 0.002, top + 0.018, bz(0.27)));
  for (const [v, h, d] of [[0.08, 0.014, 0.014], [0.16, 0.012, 0.016], [0.24, 0.02, 0.016], [0.33, 0.014, 0.014], [0.42, 0.016, 0.012]]) black.push(box(0.03, h, d * 1.0, bx(0.06), top + h / 2, bz(v)));
  for (const v of [0.08, 0.33]) silver.push(box(0.031, 0.004, 0.012, bx(0.06), top + 0.016, bz(v))); // USB metal sockets
  // VRM heatsinks (left of and behind the CPU)
  dark.push(rbox(0.016, 0.022, 0.07, 0.002, bx(0.17), top + 0.011, bz(0.3)));
  dark.push(rbox(0.07, 0.022, 0.016, 0.002, bx(0.36), top + 0.011, bz(0.1)));
  // capacitors
  for (let k = 0; k < 6; k++) silver.push(cyl(0.0035, 0.009, bx(0.24 + k * 0.042), top + 0.0045, bz(0.17), 0, 0, 0, 10));
  for (let k = 0; k < 4; k++) silver.push(cyl(0.0035, 0.009, bx(0.235), top + 0.0045, bz(0.24 + k * 0.05), 0, 0, 0, 10));
  // CPU socket + stock cooler (radial aluminium fins + fan)
  const cpu = { x: bx(0.4), z: bz(0.32) };
  black.push(box(0.05, 0.003, 0.05, cpu.x, top + 0.0015, cpu.z));
  const cool = [];
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2;
    cool.push(box(0.03, 0.022, 0.0012, cpu.x + Math.cos(a) * 0.022, top + 0.014, cpu.z + Math.sin(a) * 0.022, 0, -a, 0));
  }
  cool.push(cyl(0.012, 0.024, cpu.x, top + 0.014, cpu.z, 0, 0, 0, 16));
  black.push(place(new THREE.TorusGeometry(0.041, 0.0035, 6, 32), cpu.x, top + 0.027, cpu.z, Math.PI / 2));
  for (let k = 0; k < 4; k++) black.push(box(0.008, 0.004, 0.084, cpu.x, top + 0.027, cpu.z, 0, (k / 4) * Math.PI + Math.PI / 4, 0));
  for (const [dx, dz] of [[-0.03, -0.03], [0.03, -0.03], [-0.03, 0.03], [0.03, 0.03]]) black.push(cyl(0.003, 0.03, cpu.x + dx, top + 0.015, cpu.z + dz, 0, 0, 0, 8));
  // 8-pin CPU power input (back left corner)
  black.push(box(0.018, 0.012, 0.01, bx(0.12), top + 0.006, bz(0.05)));
  // DIMM slots and RAM (right of the CPU)
  for (const u of [0.66, 0.73]) {
    black.push(box(0.008, 0.008, mbD * 0.58, bx(u), top + 0.004, bz(0.34)));
    ramSticks.push(box(0.005, 0.031, mbD * 0.55, bx(u), top + 0.023, bz(0.34)));
    for (const v of [0.04, 0.64]) black.push(box(0.009, 0.012, 0.006, bx(u), top + 0.006, bz(v)));
  }
  // 24-pin ATX and SATA (right edge)
  const atx = { x: bx(0.95), z: bz(0.36) };
  black.push(box(0.012, 0.014, 0.054, atx.x, top + 0.007, atx.z));
  for (let k = 0; k < 4; k++) black.push(box(0.012, 0.008, 0.01, bx(0.95), top + 0.004, bz(0.62 + k * 0.06)));
  // chipset heatsink
  dark.push(rbox(0.032, 0.012, 0.032, 0.002, bx(0.82), top + 0.006, bz(0.82)));
  for (let k = 0; k < 5; k++) dark.push(box(0.032, 0.006, 0.002, bx(0.82), top + 0.015, bz(0.82) - 0.012 + k * 0.006));
  // PCIe: one x16 (metal reinforced) and 3 columns × 4 rows of x1 slots
  black.push(box(mbW * 0.36, 0.011, 0.008, bx(0.27), top + 0.0055, bz(0.6)));
  silver.push(box(mbW * 0.36 + 0.002, 0.004, 0.0085, bx(0.27), top + 0.0095, bz(0.6)));
  const x1 = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
    const p = { x: bx(0.14 + c * 0.29), z: bz(0.69 + r * 0.08) };
    x1.push(p);
    black.push(box(0.025, 0.011, 0.0075, p.x, top + 0.0055, p.z));
  }
  // BIOS battery
  silver.push(cyl(0.01, 0.003, bx(0.58), top + 0.0015, bz(0.86), 0, 0, 0, 20));

  // ---------- power supply: 1600 W modular ATX, lower level, front right ----------
  // 140 mm fan on top, modular socket panel in front (the PCIe cables come out here), honeycomb grille
  // and C19 inlet at the back, label on the side.
  const psuX = W / 2 - 0.1;
  const PW = 0.15, PH = 0.086, PD = 0.16, pz = 0.06, py = 0.057;
  const psu = rbox(PW, PH, PD, 0.006, psuX, py, pz);
  const pTop = py + PH / 2;
  const front = pz + PD / 2;
  black.push(cyl(0.064, 0.002, psuX, pTop + 0.001, pz, 0, 0, 0, 40)); // fan opening
  const grill = [];
  for (const r of [0.016, 0.03, 0.044, 0.058]) grill.push(place(new THREE.TorusGeometry(r, 0.0011, 4, 40), psuX, pTop + 0.0075, pz, Math.PI / 2));
  for (let k = 0; k < 4; k++) grill.push(box(0.118, 0.0016, 0.0016, psuX, pTop + 0.0075, pz, 0, (k / 4) * Math.PI, 0));
  grill.push(cyl(0.009, 0.002, psuX, pTop + 0.0078, pz, 0, 0, 0, 16));
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) dark.push(cyl(0.0035, 0.008, psuX + dx * 0.058, pTop + 0.004, pz + dz * 0.058, 0, 0, 0, 8));
  const panel = place(new THREE.PlaneGeometry(PW - 0.012, PH - 0.01), psuX, py, front + 0.0006);
  const back = place(new THREE.PlaneGeometry(PW - 0.012, PH - 0.01), psuX, py, pz - PD / 2 - 0.0006, 0, Math.PI, 0);
  black.push(box(0.03, 0.022, 0.006, psuX + 0.04, py + 0.01, pz - PD / 2 - 0.003)); // C19 inlet
  dark.push(box(0.012, 0.018, 0.006, psuX + 0.04 - 0.028, py + 0.01, pz - PD / 2 - 0.003)); // switch
  const label = place(new THREE.PlaneGeometry(0.11, 0.062), psuX + PW / 2 + 0.0006, py, pz - 0.015, 0, Math.PI / 2, 0);
  // panel sockets: in the panel plane (u: 0..1 from the left, v: 0..1 from the top) → world
  const pw = PW - 0.012, ph = PH - 0.01;
  const sock = (u, v) => new THREE.Vector3(psuX - pw / 2 + u * pw, py + ph / 2 - v * ph, front);
  const pcie = (k) => sock([0.16, 0.38, 0.6, 0.82][k % 4], k < 4 ? 0.58 : 0.84);
  // 24-pin and CPU cables (fixed): from the PSU panel to the motherboard
  const cabl = [];
  const plugs = [];
  const pMB = sock(0.26, 0.28);
  const pCPU = sock(0.59, 0.28);
  plugs.push(box(0.05, 0.011, 0.012, pMB.x, pMB.y, front + 0.006), box(0.02, 0.009, 0.012, pCPU.x, pCPU.y, front + 0.006));
  const tube = (pts, r) => place(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 8, false));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  cabl.push(tube([V(pMB.x, pMB.y, front + 0.012), V(pMB.x, pMB.y - 0.01, front + 0.04), V((pMB.x + atx.x) / 2 + 0.02, 0.03, front + 0.03), V(atx.x + 0.04, 0.035, atx.z + 0.05), V(atx.x + 0.016, top + 0.009, atx.z)], 0.0065));
  black.push(box(0.012, 0.012, 0.05, atx.x + 0.012, top + 0.009, atx.z)); // 24-pin plug
  const cpuPlug = { x: bx(0.12), z: bz(0.05) };
  cabl.push(tube([V(pCPU.x, pCPU.y, front + 0.012), V(pCPU.x, pCPU.y + 0.02, front + 0.04), V(pCPU.x - 0.04, 0.16, pz + 0.04), V(bx(0.5), 0.15, mbZ - mbD / 2 - 0.01), V(cpuPlug.x, 0.08, cpuPlug.z - 0.01), V(cpuPlug.x, top + 0.02, cpuPlug.z)], 0.0035));

  // riser boards (under each slot, on top of the lower level)
  const risers = [];
  const riserConn = [];
  for (let k = 0; k < n; k++) {
    const x = -W / 2 + 0.16 + k * gap;
    risers.push(box(0.05, 0.003, 0.06, x, 0.205, 0.12));
    riserConn.push(box(0.012, 0.012, 0.05, x, 0.213, 0.12));
  }
  const model = {
    W, D, Hf, gap,
    slotX: (k) => -W / 2 + 0.16 + k * gap,
    parts: [
      { geo: merge(alu), mat: 'alu', cast: true },
      { geo: merge([...grooves, ...feet]), mat: 'aluDark' },
      { geo: merge([mb]), mat: 'mbPcb' },
      { geo: merge(risers), mat: 'pcb' },
      { geo: merge([...black, ...riserConn, ...plugs]), mat: 'blackPlastic' },
      { geo: merge(dark), mat: 'aluDark' },
      { geo: merge(silver), mat: 'fin' },
      { geo: merge(cool), mat: 'fin', cast: true },
      { geo: merge(ramSticks), mat: 'ram' },
      { geo: merge([psu]), mat: 'psuBody', cast: true },
      { geo: merge(grill), mat: 'alu' },
      { geo: merge([panel]), mat: 'psuPanel' },
      { geo: merge([back]), mat: 'psu' },
      { geo: merge([label]), mat: 'psuLabel' },
      { geo: merge(cabl), mat: 'cable', cast: true },
    ],
    // spinning fans (rotor axis y): PSU 140 mm and the CPU stock cooler
    fans: [
      { x: psuX, y: pTop + 0.0035, z: pz, r: 0.06 },
      { x: cpu.x, y: top + 0.029, z: cpu.z, r: 0.037 },
    ],
    psu: new THREE.Vector3(psuX, pTop, pz),
    psuFront: front,
    pcie,
    x1: (k) => x1[k % x1.length],
    mbTop: top,
  };
  rigCache.set(n, model);
  return model;
}

// Cables: from the PCIe sockets on the PSU panel to the cards (black, with plugs) and from the USB
// adapters in the motherboard's x1 slots to the risers (blue USB cable).
export function cableGeometry(rig, filled) {
  const power = [];
  const usb = [];
  filled.forEach((on, k) => {
    if (!on) return;
    const x = rig.slotX(k);
    const s = rig.pcie(k);
    power.push(box(0.017, 0.008, 0.012, s.x, s.y, rig.psuFront + 0.006)); // plug
    const p0 = new THREE.Vector3(s.x, s.y, rig.psuFront + 0.012);
    const top = new THREE.Vector3(x, 0.2 + on.Hc + 0.012, -0.02 + on.L * 0.32);
    const c = new THREE.CatmullRomCurve3([
      p0,
      p0.clone().add(new THREE.Vector3(0, 0.005, 0.03)),
      new THREE.Vector3(s.x - 0.02, 0.13, rig.psuFront + 0.05),
      new THREE.Vector3((s.x + x) / 2, 0.42, 0.16),
      top.clone().add(new THREE.Vector3(0, 0.05, 0.02)),
      top,
    ]);
    power.push(place(new THREE.TubeGeometry(c, 22, 0.0035, 5, false)));
    // USB adapter card + USB port in the x1 slot, and a cable from there to the riser
    const a = rig.x1(k);
    const y0 = rig.mbTop;
    usb.push(box(0.024, 0.02, 0.0016, a.x, y0 + 0.016, a.z), box(0.012, 0.006, 0.006, a.x, y0 + 0.028, a.z));
    const m0 = new THREE.Vector3(a.x, y0 + 0.031, a.z);
    const r1 = new THREE.Vector3(x, 0.213, 0.145);
    const u = new THREE.CatmullRomCurve3([m0, new THREE.Vector3(a.x, y0 + 0.06, a.z + 0.02), new THREE.Vector3((a.x + x) / 2, 0.1, 0.17), new THREE.Vector3(x, 0.15, 0.18), r1]);
    usb.push(place(new THREE.TubeGeometry(u, 14, 0.0022, 4, false)));
  });
  return { power: power.length ? merge(power) : null, usb: usb.length ? merge(usb) : null };
}
