// Dev only (web/dev is not part of the site build): finds furniture that sinks into other furniture,
// into the rigs, into the gnome walkway / box dock / winter tree spot, or through the room's walls.
// Every mesh is an oriented box (its geometry's bounds in its own frame); two boxes collide when
// they overlap on all 15 separating axes, and the depth is the smallest of those overlaps.
//
// In the miner page console (dev server):
//   const ov = await import('/dev/overlap.js');
//   ov.report(__miner.scene)            // current room
//   ov.report(__miner.scene, { tol: 0.005 })
// The room is rebuilt once without static batching so each prop is still a separate object.
import * as THREE from '../miner/vendor/three/three.module.js';
import { rigModel } from '../miner/models.js?v=4';
import { ROOMS } from '../miner/economy.js?v=4';

const HELPERS = new Set(['constructor', 'm', 'glow', 'tm', 'sign', 'dashboard', 'gpuBox', 'clockFace', 'stripes', 'mesh', 'B', 'R', 'C', 'H', 'plane', 'group']);
const f2 = (v) => (Math.abs(v) < 0.005 ? '0' : v.toFixed(2));
const fmtArgs = (a) => a.filter((v) => !(v && v.isObject3D)).map((v) => (typeof v === 'number' ? f2(v) : typeof v === 'string' ? JSON.stringify(v).slice(0, 18) : '…')).join(',');

// Name every prop after the Props call that made it, e.g. "bookshelf(1.85,-1.74,0,0.62,1.8,11)".
function tagProps(props) {
  if (props.__tagged) return;
  props.__tagged = true;
  const proto = Object.getPrototypeOf(props);
  let cur = null;
  for (const k of ['group', 'mesh']) {
    const f = proto[k];
    props[k] = function (...a) {
      const o = f.apply(this, a);
      if (cur && !o.userData.name) o.userData.name = cur;
      return o;
    };
  }
  for (const k of Object.getOwnPropertyNames(proto)) {
    if (HELPERS.has(k) || typeof proto[k] !== 'function') continue;
    const f = proto[k];
    props[k] = function (...a) {
      const outer = cur;
      if (!outer) cur = `${k}(${fmtArgs(a)})`;
      try { return f.apply(this, a); } finally { cur = outer; }
    };
  }
}

// Oriented box of a mesh (or of one instance of an instanced mesh) in world space.
const _m = new THREE.Matrix4();
function obb(geo, world) {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const c = bb.getCenter(new THREE.Vector3()).applyMatrix4(world);
  const h = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const e = world.elements;
  const ax = [];
  const he = [];
  for (let i = 0; i < 3; i++) {
    const v = new THREE.Vector3(e[i * 4], e[i * 4 + 1], e[i * 4 + 2]);
    const len = v.length() || 1;
    ax.push(v.divideScalar(len));
    he.push(h.getComponent(i) * len);
  }
  // world AABB for the broad phase
  const r = [0, 1, 2].map((j) => he.reduce((s, x, i) => s + x * Math.abs(ax[i].getComponent(j)), 0));
  return { c, ax, he, min: [c.x - r[0], c.y - r[1], c.z - r[2]], max: [c.x + r[0], c.y + r[1], c.z + r[2]] };
}
function boxOf(name, min, max) {
  const c = new THREE.Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
  return { c, ax: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], he: [0, 1, 2].map((i) => (max[i] - min[i]) / 2), min, max, name };
}
const aabbHit = (a, b) => a.min[0] < b.max[0] && b.min[0] < a.max[0] && a.min[1] < b.max[1] && b.min[1] < a.max[1] && a.min[2] < b.max[2] && b.min[2] < a.max[2];
// penetration depth (0 = apart or only touching)
const _L = new THREE.Vector3();
const _d = new THREE.Vector3();
function depth(A, B) {
  _d.subVectors(B.c, A.c);
  let best = Infinity;
  const test = (L) => {
    const len = L.length();
    if (len < 1e-6) return true;
    L.divideScalar(len);
    const ra = A.he[0] * Math.abs(A.ax[0].dot(L)) + A.he[1] * Math.abs(A.ax[1].dot(L)) + A.he[2] * Math.abs(A.ax[2].dot(L));
    const rb = B.he[0] * Math.abs(B.ax[0].dot(L)) + B.he[1] * Math.abs(B.ax[1].dot(L)) + B.he[2] * Math.abs(B.ax[2].dot(L));
    const o = ra + rb - Math.abs(_d.dot(L));
    if (o <= 0) return false;
    if (o < best) best = o;
    return true;
  };
  for (const a of A.ax) if (!test(_L.copy(a))) return 0;
  for (const b of B.ax) if (!test(_L.copy(b))) return 0;
  for (const a of A.ax) for (const b of B.ax) if (!test(_L.crossVectors(a, b))) return 0;
  return best;
}

const desc = (o) => {
  const g = o.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const s = g.boundingBox.getSize(new THREE.Vector3());
  const p = o.getWorldPosition(new THREE.Vector3());
  return `${g.type.replace('Geometry', '')} ${f2(s.x)}×${f2(s.y)}×${f2(s.z)} @${f2(p.x)},${f2(p.y)},${f2(p.z)}`;
};

// Collect units: each top-level child of the room (a prop group, or a single mesh the room builder
// added directly), each rig, and the reserved zones.
export function units(scene) {
  const room = scene.world.children[0];
  room.updateMatrixWorld(true);
  const i = scene.roomIndex;
  const out = [];
  const shell = [];
  room.children.forEach((top, k) => {
    const parts = [];
    top.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      if (o.isInstancedMesh) return;
      if (o.geometry.type === 'TubeGeometry') {
        // a cable: one thin box per piece of the curve, not one box around the whole curve
        const { path, radius } = o.geometry.parameters;
        const pts = path.getSpacedPoints(Math.max(8, Math.round(path.getLength() / 0.03)));
        for (let j = 1; j < pts.length; j++) {
          const a = pts[j - 1].clone().applyMatrix4(o.matrixWorld);
          const b = pts[j].clone().applyMatrix4(o.matrixWorld);
          const len = a.distanceTo(b);
          const g = new THREE.BoxGeometry(radius * 2, len, radius * 2);
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
          const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
          parts.push({ ...obb(g, m), mesh: o });
        }
        return;
      }
      parts.push({ ...obb(o.geometry, o.matrixWorld), mesh: o });
    });
    if (!parts.length) return;
    const name = top.userData.name || (top.isMesh ? desc(top) : `group#${k} ${desc(parts[0].mesh)}…`);
    const u = { name, parts, kind: 'prop' };
    u.min = [0, 1, 2].map((j) => Math.min(...parts.map((p) => p.min[j])));
    u.max = [0, 1, 2].map((j) => Math.max(...parts.map((p) => p.max[j])));
    // floor, walls and skirting boards are the shell, not furniture
    if (k < 5 && top.isMesh) shell.push(u);
    else out.push(u);
  });
  // rigs: union of the rig frame parts in rig space, one oriented box per rig
  const rig = rigModel(ROOMS[i].slots);
  const bb = new THREE.Box3();
  for (const p of rig.parts) { p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox); }
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.boundingBox = bb;
  scene.rigSpots(i).forEach((s, k) => {
    const o = obb(geo, _m.makeTranslation(s.x, s.y, s.z));
    out.push({ name: `rig ${k + 1}`, kind: 'rig', parts: [{ ...o, mesh: null }], min: o.min, max: o.max });
  });
  // gnome walkway: the stand points (and the dock) with the gnome's size around them
  const gs = scene.gScale;
  const ws = scene.workSpots;
  const dock = scene.dock;
  const g = scene.gnomes[0]?.root;
  let gh = 1.0 * gs;
  let gr = 0.25 * gs;
  if (g) {
    const b = new THREE.Box3().setFromObject(g);
    const s = b.getSize(new THREE.Vector3());
    gh = s.y;
    gr = Math.max(s.x, s.z) / 2;
  }
  const y0 = Math.min(...ws.map((s) => s.y)) + 0.01;
  const xs = ws.map((s) => s.x).concat(dock.x);
  const zs = ws.map((s) => s.z);
  const walk = boxOf('gnome walkway', [Math.min(...xs) - 0.15 * gs - gr, y0, Math.min(...zs) - gr], [Math.max(...xs) + 0.15 * gs + gr, y0 + gh, Math.max(...zs) + 0.25 * gs + gr]);
  out.push({ name: 'gnome walkway', kind: 'zone', parts: [walk], min: walk.min, max: walk.max });
  const dk = boxOf('box dock', [dock.x - 0.2 * gs - gr, dock.y + 0.01, dock.z - 0.2 * gs - gr], [dock.x + 0.2 * gs + gr, dock.y + gh, dock.z + 0.2 * gs + gr]);
  out.push({ name: 'box dock', kind: 'zone', parts: [dk], min: dk.min, max: dk.max });
  // the dock lanes: a gnome-wide strip from the dock straight to each stand point
  const lanes = ws.map((s) => {
    const a = new THREE.Vector3(dock.x, y0 + gh / 2, dock.z);
    const b = new THREE.Vector3(s.x, y0 + gh / 2, s.z);
    const len = Math.max(0.01, Math.hypot(b.x - a.x, b.z - a.z));
    const g = new THREE.BoxGeometry(2 * gr, gh, len);
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(b.x - a.x, b.z - a.z)), new THREE.Vector3(1, 1, 1));
    return { ...obb(g, m), mesh: null };
  });
  out.push({ name: 'dock lane', kind: 'zone', parts: lanes, min: [0, 1, 2].map((j) => Math.min(...lanes.map((l) => l.min[j]))), max: [0, 1, 2].map((j) => Math.max(...lanes.map((l) => l.max[j]))) });
  return { out, shell, gnome: { gh, gr } };
}

// Winter tree spot (same rule as Scene.winterDecor), reserved even outside winter.
function treeZone(scene) {
  const i = scene.roomIndex;
  const spot = scene.treeSpot(i);
  const h = { 0: 1.0, 1: 1.4, 2: 1.2, 3: 1.6, 4: 1.7, 5: 1.8 }[i];
  const r = 0.42 * h;
  return boxOf('winter tree', [spot[0] - r, 0, spot[1] - r], [spot[0] + r, 1.15 * h, spot[1] + r]);
}

// Rebuild the room without batching (props stay separate objects), measure, then rebuild normally.
export function collect(scene, { tree = true } = {}) {
  tagProps(scene.props);
  const keep = scene.batchStatic;
  scene.batchStatic = () => {};
  const i = scene.roomIndex;
  scene.roomIndex = -1;
  scene.buildRoom(i);
  scene.redraw();
  const u = units(scene);
  if (tree && !scene.winter) {
    const t = treeZone(scene);
    u.out.push({ name: 'winter tree', kind: 'zone', parts: [t], min: t.min, max: t.max });
  }
  const room = scene.world.children[0];
  const floor = room.children[0];
  floor.geometry.computeBoundingBox();
  const fs = floor.geometry.boundingBox.getSize(new THREE.Vector3());
  u.size = { w: fs.x, d: fs.y };
  scene.batchStatic = keep;
  scene.roomIndex = -1;
  scene.buildRoom(i);
  scene.redraw();
  return u;
}

export function overlaps(u, tol = 0.01, ignore = []) {
  const skip = (a, b) => ignore.some(([x, y]) => (a.startsWith(x) && b.startsWith(y)) || (a.startsWith(y) && b.startsWith(x)));
  const hits = [];
  const units = u.out;
  for (let a = 0; a < units.length; a++) {
    for (let b = a + 1; b < units.length; b++) {
      const A = units[a];
      const B = units[b];
      if (A.kind === 'zone' && B.kind === 'zone') continue;
      if ((A.kind === 'zone' && B.kind === 'rig') || (A.kind === 'rig' && B.kind === 'zone')) continue;
      if (!aabbHit(A, B) || skip(A.name, B.name)) continue;
      let worst = { d: 0 };
      for (const p of A.parts) for (const q of B.parts) {
        if (!aabbHit(p, q)) continue;
        const d = depth(p, q);
        if (d > worst.d) worst = { d, p, q };
      }
      if (worst.d > tol) hits.push({ a: A.name, b: B.name, depth: +worst.d.toFixed(3), pa: worst.p.mesh ? desc(worst.p.mesh) : A.name, pb: worst.q.mesh ? desc(worst.q.mesh) : B.name });
    }
  }
  // through the walls / under the floor
  const { w, d } = u.size;
  for (const U of units) {
    if (U.kind !== 'prop') continue;
    const out = Math.max(-w / 2 - U.min[0], -d / 2 - U.min[2], -U.min[1], U.max[0] - w / 2, U.max[2] - d / 2);
    if (out > tol) hits.push({ a: U.name, b: 'wall/floor', depth: +out.toFixed(3) });
  }
  return hits.sort((x, y) => y.depth - x.depth);
}

export function report(scene, { tol = 0.01, tree = true, ignore = [] } = {}) {
  const u = collect(scene, { tree });
  const hits = overlaps(u, tol, ignore);
  return {
    room: ROOMS[scene.roomIndex].name,
    units: u.out.length,
    gnome: { h: +u.gnome.gh.toFixed(3), r: +u.gnome.gr.toFixed(3) },
    hits,
  };
}

// Footprints of every unit (for planning a layout): name, min, max (m).
export function list(scene) {
  const u = collect(scene);
  return u.out.map((x) => ({ name: x.name, kind: x.kind, min: x.min.map((v) => +v.toFixed(2)), max: x.max.map((v) => +v.toFixed(2)) }));
}
