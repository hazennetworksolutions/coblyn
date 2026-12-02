// Dev only: finds z-fighting, i.e. two surfaces that lie in the same plane, face the same way and
// overlap, so the GPU cannot tell which one is in front and they flicker as the camera moves (a window
// pane on its frame, a bookshelf back on the skirting board).
//
// In the miner page console (dev server):
//   const cp = await import('/dev/coplanar.js');
//   cp.report(__miner.scene)              // current room
// The room is rebuilt once without static batching so every part is still its own mesh.
import * as THREE from '../miner/vendor/three/three.module.js';

const EPS = 0.0015; // planes closer than 1.5 mm count as the same plane

// Faces of a box or plane mesh in world space: { n, c, u, v, hu, hv, name }.
function facesOf(mesh) {
  const g = mesh.geometry;
  const p = g.parameters;
  if (!p) return [];
  const m = mesh.matrixWorld;
  const out = [];
  const add = (n, c, u, v, hu, hv) => {
    const wn = n.clone().transformDirection(m);
    const wc = c.clone().applyMatrix4(m);
    const wu = u.clone().transformDirection(m);
    const wv = v.clone().transformDirection(m);
    const s = new THREE.Vector3().setFromMatrixScale(m);
    out.push({ n: wn, c: wc, u: wu, v: wv, hu: hu * Math.abs(u.x * s.x + u.y * s.y + u.z * s.z), hv: hv * Math.abs(v.x * s.x + v.y * s.y + v.z * s.z), mesh });
  };
  const X = new THREE.Vector3(1, 0, 0);
  const Y = new THREE.Vector3(0, 1, 0);
  const Z = new THREE.Vector3(0, 0, 1);
  if (g.type === 'PlaneGeometry') {
    add(Z, new THREE.Vector3(), X, Y, p.width / 2, p.height / 2);
  } else if (g.type === 'BoxGeometry' || g.type === 'RoundedBoxGeometry') {
    const w = p.width / 2, h = p.height / 2, d = p.depth / 2;
    for (const s of [-1, 1]) {
      add(X.clone().multiplyScalar(s), new THREE.Vector3(s * w, 0, 0), Z, Y, d, h);
      add(Y.clone().multiplyScalar(s), new THREE.Vector3(0, s * h, 0), X, Z, w, d);
      add(Z.clone().multiplyScalar(s), new THREE.Vector3(0, 0, s * d), X, Y, w, h);
    }
  }
  return out;
}

// Do two coplanar rectangles overlap by more than a sliver? (2D separating axis test in the plane)
function overlap(a, b) {
  const d = b.c.clone().sub(a.c);
  for (const ax of [a.u, a.v, b.u, b.v]) {
    const ra = a.hu * Math.abs(a.u.dot(ax)) + a.hv * Math.abs(a.v.dot(ax));
    const rb = b.hu * Math.abs(b.u.dot(ax)) + b.hv * Math.abs(b.v.dot(ax));
    if (Math.abs(d.dot(ax)) >= ra + rb - 0.002) return false;
  }
  return true;
}

const nameOf = (o) => {
  for (let x = o; x; x = x.parent) if (x.userData?.name || x.name) return x.userData?.name || x.name;
  return o.geometry?.type ?? 'mesh';
};

export function find(scene) {
  const keep = scene.batchStatic;
  scene.batchStatic = () => {};
  const i = scene.roomIndex;
  scene.roomIndex = -1;
  scene.buildRoom(i);
  scene.redraw();
  scene.scene.updateMatrixWorld(true);
  const faces = [];
  for (const root of [scene.world, scene.dyn]) root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.visible) faces.push(...facesOf(o)); });
  // bucket by normal direction and plane offset
  const buckets = new Map();
  const keyOf = (f, off) => {
    const n = f.n;
    return `${Math.round(n.x * 50)},${Math.round(n.y * 50)},${Math.round(n.z * 50)}|${off}`;
  };
  for (const f of faces) {
    f.off = Math.round(f.n.dot(f.c) / EPS);
    const k = keyOf(f, f.off);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(f);
  }
  const hits = [];
  const seen = new Set();
  for (const f of faces) {
    for (const dOff of [-1, 0, 1]) {
      for (const g of buckets.get(keyOf(f, f.off + dOff)) ?? []) {
        if (g === f || g.mesh === f.mesh || f.n.dot(g.n) < 0.999) continue;
        if (f.n.y < -0.9) continue; // undersides are not seen
        if (f.mesh.material === g.mesh.material) continue; // same material: a flush joint, no visible flicker
        if (Math.abs(f.n.dot(g.c.clone().sub(f.c))) > EPS) continue;
        if (!overlap(f, g)) continue;
        const a = nameOf(f.mesh), b = nameOf(g.mesh);
        const key = [f.mesh.uuid, g.mesh.uuid].sort().join();
        if (seen.has(key)) continue;
        seen.add(key);
        hits.push({ a, b, at: f.c.toArray().map((v) => +v.toFixed(3)), n: f.n.toArray().map((v) => +v.toFixed(2)) });
      }
    }
  }
  scene.batchStatic = keep;
  scene.roomIndex = -1;
  scene.buildRoom(i);
  scene.redraw();
  return hits;
}

export function report(scene) {
  const hits = find(scene);
  return { room: scene.roomIndex, count: hits.length, hits };
}
