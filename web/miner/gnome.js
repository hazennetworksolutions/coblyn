// Gnome technician: our own procedural character (not the official Gno.land logo or mascot art).
// It wanders along the rigs, walks over to install new cards, scratches its head when a card
// switches off, and wears a hat that reflects the player's badge or the seasonal theme.
import * as THREE from './vendor/three/three.module.js';

const S = (o) => new THREE.MeshStandardMaterial(o);

// Hat styles. `fur`/`pom` are the white trim and pompom of the winter (Santa) hat.
// Badge hats follow the badge ladder: metals, then stones (Onyx, Topaz, Sapphire: Gno.land testnet names; Pearl: our dev net).
export const HATS = {
  classic: { color: 0xc8352b },
  Copper: { color: 0xb5653a, metal: 0.7, band: 0x5a2e14 },
  Bronze: { color: 0xb87333, metal: 0.6, band: 0x5a3a1a },
  Silver: { color: 0xc9ced6, metal: 0.8, band: 0x6b7580 },
  Gold: { color: 0xe0b23c, metal: 0.85, band: 0x7a5a12, star: 0xfff1b0 },
  Platinum: { color: 0xe9eef5, metal: 0.9, band: 0x86a9d6, star: 0xbfe0ff, glow: true },
  Onyx: { color: 0x17181c, metal: 0.4, rough: 0.12, band: 0xd9b25a, star: 0xf4f4f4, glow: true },
  Topaz: { color: 0xe39b2e, metal: 0.45, rough: 0.14, band: 0x7a4a12, star: 0xffe08a, glow: true },
  Pearl: { color: 0xf2ece2, metal: 0.15, rough: 0.18, band: 0xd8c7e8, star: 0xfff6ea, glow: true },
  Sapphire: { color: 0x1f4fc4, metal: 0.5, rough: 0.15, band: 0xc9ced6, star: 0x9fd0ff, glow: true },
  Diamond: { color: 0xd4f1ff, metal: 0.95, rough: 0.06, band: 0xffffff, star: 0xffffff, glow: true },
  winter: { color: 0xc8202a, fur: 0xf6f6f2, pom: true },
};

// Shipping box for a new card, in gnome-local units (the scene scales it with the gnome).
// Four top flaps hinge open while a gnome unboxes it: parcel.userData.open(0..1).
let cardboardTex = null;
export function setCardboard(tex) {
  cardboardTex = tex;
}
export function makeParcel() {
  const W = 0.4, H = 0.2, D = 0.28;
  const g = new THREE.Group();
  const board = S({ color: cardboardTex ? 0xffffff : 0xb08a5a, map: cardboardTex, roughness: 0.9 });
  const tape = S({ color: 0xc9a86a, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), board);
  body.position.y = H / 2;
  body.receiveShadow = true; // moving: not in the shadow map (Scene draws it once per room)
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.01, D - 0.01), S({ color: 0x3a2a18, roughness: 1 }));
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = H + 0.001;
  g.add(body, inner);
  // a dark GPU visible inside once the flaps are open
  const gpu = new THREE.Mesh(new THREE.BoxGeometry(W * 0.8, 0.02, D * 0.5), S({ color: 0x1d2025, metalness: 0.6, roughness: 0.4 }));
  gpu.position.y = H + 0.004;
  gpu.visible = false;
  g.add(gpu);
  const flaps = [];
  for (const s of [-1, 1]) {
    // long flaps hinge on the front/back edges, short flaps on the sides
    const hz = new THREE.Group();
    hz.position.set(0, H + 0.003, (s * D) / 2);
    const fz = new THREE.Mesh(new THREE.BoxGeometry(W, 0.006, D / 2), board);
    fz.position.z = (-s * D) / 4;
    hz.add(fz);
    if (s > 0) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(W + 0.004, 0.008, 0.05), tape);
      t.position.z = -D / 2 + 0.012;
      hz.add(t);
    }
    flaps.push({ obj: hz, axis: 'x', dir: s });
    const hx = new THREE.Group();
    hx.position.set((s * W) / 2, H + 0.001, 0);
    const fx = new THREE.Mesh(new THREE.BoxGeometry(D / 2.2, 0.005, D - 0.02), board);
    fx.position.x = (-s * D) / 4.4;
    hx.add(fx);
    flaps.push({ obj: hx, axis: 'z', dir: -s });
    g.add(hz, hx);
  }
  g.userData.open = (p) => {
    const a = Math.min(1, Math.max(0, p)) * 2.3;
    for (const f of flaps) f.obj.rotation[f.axis] = f.dir * a;
    gpu.visible = p > 0.4;
    gpu.position.y = H + 0.004 + Math.max(0, p - 0.7) * 0.25;
  };
  g.userData.size = { W, H, D };
  return g;
}

// Hand truck the courier gnome pushes in the warehouse and the data center (gnome-local units).
function makeDolly() {
  const steel = S({ color: 0x9aa3ad, metalness: 0.8, roughness: 0.4 });
  const red = S({ color: 0xc8352b, metalness: 0.3, roughness: 0.5 });
  const rubber = S({ color: 0x15171a, roughness: 0.8 });
  const frame = new THREE.Group();
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.52, 8), red);
    rail.position.set(0.15 * s, 0.27, 0);
    frame.add(rail);
  }
  for (const y of [0.18, 0.36]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.3, 8), red);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, y, 0);
    frame.add(bar);
  }
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 8), rubber);
  grip.rotation.z = Math.PI / 2;
  grip.position.set(0, 0.53, 0);
  frame.add(grip);
  const toe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.16), steel);
  toe.position.set(0, 0.012, 0.08);
  frame.add(toe);
  const wheels = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16), rubber);
    w.rotation.z = Math.PI / 2;
    w.position.set(0.19 * s, 0.06, -0.03);
    frame.add(w);
    wheels.push(w);
  }
  // pivot at the wheels, leaning back toward the gnome
  const d = new THREE.Group();
  d.add(frame);
  d.position.set(0, 0, 0.36);
  d.rotation.x = -0.5;
  d.userData.wheels = wheels;
  d.userData.seat = new THREE.Vector3(0, 0.02, 0.155); // where a box sits (frame space)
  d.userData.frame = frame;
  return d;
}

// A dark, soft disc just above the ground (gnome units), shared by every gnome.
let blobGeo = null;
let blobMat = null;
function blobShadow() {
  if (!blobGeo) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)');
    grd.addColorStop(0.6, 'rgba(0,0,0,0.25)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    blobGeo = new THREE.PlaneGeometry(0.5, 0.5).rotateX(-Math.PI / 2);
    blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
  }
  const m = new THREE.Mesh(blobGeo, blobMat);
  m.position.y = 0.004;
  m.renderOrder = -1;
  return m;
}

export class Gnome {
  constructor(opt = {}) {
    this.root = new THREE.Group();
    this.mat = {
      skin: S({ color: opt.skin ?? 0xe8b796, roughness: 0.7 }),
      nose: S({ color: 0xd98a7a, roughness: 0.6 }),
      beard: S({ color: opt.beard ?? 0xf1ede6, roughness: 0.95 }),
      tunic: S({ color: opt.tunic ?? 0x2f5d8a, roughness: 0.85 }),
      pants: S({ color: 0x3b3f46, roughness: 0.9 }),
      boot: S({ color: 0x4a2f1f, roughness: 0.7 }),
      belt: S({ color: 0x1a1a1a, roughness: 0.6 }),
      buckle: S({ color: 0xd9b25a, metalness: 1, roughness: 0.3 }),
      eye: S({ color: 0x111111, roughness: 0.3 }),
      steel: S({ color: 0xb4bac1, metalness: 1, roughness: 0.3 }),
    };
    const m = (geo, mat, x = 0, y = 0, z = 0) => {
      const o = new THREE.Mesh(geo, mat);
      o.position.set(x, y, z);
      o.receiveShadow = true;
      return o;
    };
    const body = (this.body = new THREE.Group());
    this.root.add(body);
    // soft contact shadow on the ground: the shadow map is drawn once per room, so moving gnomes
    // cannot cast into it
    this.root.add(blobShadow());
    // legs (pivot at hip)
    this.legs = [-1, 1].map((s) => {
      const hip = new THREE.Group();
      hip.position.set(0.065 * s, 0.17, 0);
      hip.add(m(new THREE.CylinderGeometry(0.04, 0.045, 0.13, 10), this.mat.pants, 0, -0.065, 0));
      hip.add(m(new THREE.CapsuleGeometry(0.045, 0.06, 4, 10), this.mat.boot, 0, -0.145, 0.03).rotateX(Math.PI / 2));
      body.add(hip);
      return hip;
    });
    // tunic, belt, buckle
    body.add(m(new THREE.CylinderGeometry(0.12, 0.17, 0.3, 18), this.mat.tunic, 0, 0.32, 0));
    body.add(m(new THREE.CylinderGeometry(0.155, 0.155, 0.035, 18), this.mat.belt, 0, 0.26, 0));
    body.add(m(new THREE.BoxGeometry(0.05, 0.04, 0.02), this.mat.buckle, 0, 0.26, 0.155));
    // arms (pivot at shoulder)
    this.arms = [-1, 1].map((s) => {
      const sh = new THREE.Group();
      sh.position.set(0.14 * s, 0.43, 0);
      sh.add(m(new THREE.CapsuleGeometry(0.035, 0.14, 4, 10), this.mat.tunic, 0, -0.1, 0));
      sh.add(m(new THREE.SphereGeometry(0.04, 12, 10), this.mat.skin, 0, -0.2, 0));
      sh.rotation.z = 0.25 * s;
      body.add(sh);
      return sh;
    });
    // wrench in the right hand
    const wrench = new THREE.Group();
    wrench.add(m(new THREE.BoxGeometry(0.018, 0.13, 0.012), this.mat.steel, 0, -0.06, 0));
    wrench.add(m(new THREE.TorusGeometry(0.022, 0.009, 6, 12, Math.PI * 1.5), this.mat.steel, 0, -0.13, 0));
    wrench.position.set(0, -0.2, 0.02);
    this.arms[1].add(wrench);
    // head
    const head = (this.head = new THREE.Group());
    head.position.set(0, 0.55, 0);
    head.add(m(new THREE.SphereGeometry(0.105, 20, 16), this.mat.skin));
    head.add(m(new THREE.SphereGeometry(0.04, 12, 10), this.mat.nose, 0, -0.005, 0.105));
    for (const s of [-1, 1]) head.add(m(new THREE.SphereGeometry(0.013, 8, 6), this.mat.eye, 0.04 * s, 0.025, 0.093));
    const beard = m(new THREE.ConeGeometry(0.11, 0.24, 16), this.mat.beard, 0, -0.12, 0.045);
    beard.rotation.x = Math.PI + 0.25;
    head.add(beard);
    head.add(m(new THREE.SphereGeometry(0.07, 12, 10), this.mat.beard, 0, -0.035, 0.07));
    body.add(head);
    this.hatGroup = new THREE.Group();
    this.hatGroup.position.set(0, 0.07, 0);
    head.add(this.hatGroup);
    this.setHat('classic');

    this.state = 'idle';
    this.t = 0;
    this.timer = 2;
    this.dur = 2;
    this.target = null;
    this.queue = [];
    this.job = null;
    this.spots = [];
    this.speed = 0.6;
    this.scale = 1;
    this.held = null;
    this.cart = false;
    this.dolly = makeDolly();
    this.dolly.visible = false;
    this.root.add(this.dolly);
  }

  setHat(kind) {
    if (this.hatKind === kind) return;
    this.hatKind = kind;
    const h = HATS[kind] || HATS.classic;
    for (const o of [...this.hatGroup.children]) this.hatGroup.remove(o);
    const mat = S({ color: h.color, metalness: h.metal ?? 0, roughness: h.rough ?? (h.metal ? 0.35 : 0.85) });
    // two segments so the tip bends like a cloth hat
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.115, 0.2, 18), mat);
    base.position.y = 0.1;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 18), mat);
    tip.position.set(0, 0.09, 0);
    const bend = new THREE.Group();
    bend.position.y = 0.2;
    bend.rotation.z = -0.45;
    bend.add(tip);
    this.hatGroup.add(base, bend);
    if (h.band) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.113, 0.012, 8, 24), S({ color: h.band, metalness: 0.5, roughness: 0.5 }));
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.012;
      this.hatGroup.add(band);
    }
    if (h.star) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.03), S({ color: h.star, emissive: h.star, emissiveIntensity: h.glow ? 2.2 : 0.8 }));
      star.position.set(0, 0.2, 0);
      tip.add(star);
    }
    if (h.fur) {
      const fur = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.03, 10, 28), S({ color: h.fur, roughness: 1 }));
      fur.rotation.x = Math.PI / 2;
      fur.position.y = 0.01;
      this.hatGroup.add(fur);
    }
    if (h.pom) {
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), S({ color: h.fur ?? 0xffffff, roughness: 1 }));
      pom.position.y = 0.12;
      tip.add(pom);
    }
  }

  // Walkway: {x, y, z, fx, fz} stand points (one per rig; fx/fz = the rig to face), a scale, the
  // spot to start at, and `cart` = this gnome pushes the hand truck (the courier).
  setRoom(spots, scale, start = Math.floor(spots.length / 2), cart = false) {
    this.drop();
    this.spots = spots;
    this.root.scale.setScalar(scale);
    this.scale = scale;
    this.speed = 0.55 * Math.max(0.5, scale * 1.4);
    const p = spots[start % Math.max(1, spots.length)] ?? { x: 0, y: 0, z: 0 };
    this.root.position.set(p.x + 0.2 * scale, p.y, p.z);
    this.root.rotation.y = 0;
    this.state = 'idle';
    this.queue = [];
    this.job = null;
    this.cart = cart;
    this.dolly.visible = cart;
    this.timer = 1 + Math.random() * 1.5;
    this.dur = this.timer;
  }

  // Busy = has jobs from the game (wandering does not count).
  get busy() {
    return this.queue.length > 0 || (this.job !== null && this.job.act !== 'look');
  }
  get load() {
    return this.queue.length + (this.busy ? 1 : 0);
  }

  // Append jobs {to: {x, y, z, fx?, fz?}, act, dur, parcel?, onStart?, onEnd?}.
  // act: 'pickup' | 'drop' | 'unbox' | 'work' | 'scratch' | 'wait' (stays until job.until() is true).
  // A wandering gnome starts at once.
  enqueue(jobs) {
    const free = !this.busy;
    this.queue.push(...jobs);
    if (free) this.next();
  }

  // Small reactions ('oc', 'sell', 'hot'): only when the gnome has nothing else to do.
  poke(kind, spot) {
    if (this.busy || !spot) return false;
    this.enqueue([{ to: spot, act: kind === 'hot' ? 'scratch' : 'work', dur: kind === 'hot' ? 2.5 : 1.8 }]);
    return true;
  }
  event(kind, rig = 0) {
    return this.poke(kind, this.spots[Math.min(rig, this.spots.length - 1)]);
  }

  // Carry a parcel: on the hand truck if the gnome has one, otherwise in both arms.
  hold(parcel) {
    this.held = parcel;
    parcel.userData.open(0);
    parcel.rotation.set(0, 0, 0);
    parcel.scale.setScalar(parcel.userData.k ?? 1); // k: a bigger box for a whole-rig order
    if (this.cart) {
      this.dolly.userData.frame.add(parcel);
      parcel.position.copy(this.dolly.userData.seat);
    } else {
      this.root.add(parcel);
      parcel.position.set(0, 0.2, 0.3);
    }
  }
  // Set the held parcel down in front of the gnome, as a child of `world` (scene space).
  drop(world) {
    const p = this.held;
    if (!p) return null;
    this.held = null;
    p.parent?.remove(p);
    if (!world) return p;
    this.root.updateMatrixWorld(true);
    const v = new THREE.Vector3(0, 0, 0.32).applyMatrix4(this.root.matrixWorld);
    world.add(p);
    p.position.set(v.x, this.root.position.y, v.z);
    p.rotation.set(0, this.root.rotation.y, 0);
    p.scale.setScalar(this.scale * (p.userData.k ?? 1));
    return p;
  }

  next() {
    const job = this.queue.shift();
    if (job) {
      this.job = job;
      job.onStart?.();
      this.target = new THREE.Vector3(job.to.x, job.to.y, job.to.z);
      this.state = 'walk';
      return;
    }
    this.job = null;
    // wander along the rigs
    if (this.spots.length) {
      const s = this.spots[Math.floor(Math.random() * this.spots.length)];
      this.job = { act: 'look', dur: 2 + Math.random() * 3 };
      this.target = new THREE.Vector3(s.x + (Math.random() - 0.5) * 0.3 * this.scale, s.y, s.z + Math.random() * 0.25 * this.scale);
      this.state = 'walk';
    }
  }

  update(dt) {
    this.t += dt;
    const r = this.root;
    // reset pose
    this.body.position.y = 0;
    this.body.rotation.x = 0;
    for (const l of this.legs) l.rotation.x = 0;
    this.arms[0].rotation.x = 0;
    this.arms[1].rotation.x = 0;
    this.arms[0].rotation.z = -0.25;
    this.arms[1].rotation.z = 0.25;
    this.head.rotation.set(0, 0, 0);
    const hands = this.cart ? -1.15 : this.held ? -1.35 : null; // arms forward: pushing / carrying
    if (this.state === 'walk' && this.target) {
      const d = this.target.clone().sub(r.position);
      d.y = 0;
      const dist = d.length();
      if (dist < 0.02 * this.scale + 0.01) {
        this.state = this.job?.act ?? 'idle';
        this.timer = this.dur = this.job?.dur ?? 2;
        this.job?.onArrive?.(); // e.g. a sound when the work itself starts
        // at a rig or a parcel: face it (back to the camera); wandering: face the room
        const to = this.job?.to;
        if (to && to.fx !== undefined && this.state !== 'look') {
          r.rotation.y = Math.atan2(to.fx - r.position.x, to.fz - r.position.z);
        } else if (!this.cart) {
          r.rotation.y = 0;
        }
      } else {
        // on a job the gnome hurries; wandering is a stroll
        const step = Math.min(dist, this.speed * (this.busy ? 1.7 : 1) * dt);
        r.position.addScaledVector(d.normalize(), step);
        r.rotation.y = Math.atan2(d.x, d.z);
        const ph = this.t * 12;
        this.legs[0].rotation.x = Math.sin(ph) * 0.6;
        this.legs[1].rotation.x = -Math.sin(ph) * 0.6;
        if (hands !== null) {
          this.arms[0].rotation.x = this.arms[1].rotation.x = hands;
          this.arms[0].rotation.z = -0.1;
          this.arms[1].rotation.z = 0.1;
        } else {
          this.arms[0].rotation.x = -Math.sin(ph) * 0.4;
          this.arms[1].rotation.x = Math.sin(ph) * 0.4;
        }
        if (this.cart) for (const w of this.dolly.userData.wheels) w.rotation.x += step / (0.06 * this.scale);
        this.body.position.y = Math.abs(Math.sin(ph)) * 0.015;
      }
      return;
    }
    this.timer -= dt;
    const p = 1 - Math.max(0, this.timer) / this.dur; // progress of the current act
    if (this.state === 'work') {
      // reaching up and tightening with the wrench
      this.arms[1].rotation.x = -2.2 + Math.sin(this.t * 14) * 0.25;
      this.arms[0].rotation.x = -1.4;
      this.head.rotation.x = -0.35;
    } else if (this.state === 'scratch') {
      this.arms[0].rotation.x = -2.6;
      this.arms[0].rotation.z = -0.9 + Math.sin(this.t * 10) * 0.15;
      this.head.rotation.z = 0.15 * Math.sin(this.t * 3);
      this.head.rotation.x = -0.25;
    } else if (this.state === 'pickup' || this.state === 'drop') {
      // bend down to the box and straighten up again
      const k = Math.sin(p * Math.PI);
      this.body.rotation.x = 0.4 * k;
      this.arms[0].rotation.x = this.arms[1].rotation.x = -0.6 - 0.7 * k;
      this.head.rotation.x = -0.3 * k;
    } else if (this.state === 'unbox') {
      // kneel over the box, pull the flaps open, lift the card out
      this.body.rotation.x = 0.35;
      this.arms[0].rotation.x = -1.0 + Math.sin(this.t * 9) * 0.3;
      this.arms[1].rotation.x = -1.0 - Math.sin(this.t * 9) * 0.3;
      this.head.rotation.x = -0.45;
      this.job?.parcel?.userData.open(p * 1.4);
    } else {
      // idle / look: breathe and glance around
      this.body.position.y = Math.sin(this.t * 2) * 0.004;
      this.head.rotation.y = Math.sin(this.t * 0.8) * 0.6;
      this.head.rotation.x = -0.15;
      if (hands !== null) this.arms[0].rotation.x = this.arms[1].rotation.x = hands;
    }
    if (this.timer <= 0 && this.job?.until && !this.job.until()) this.timer = 0;
    else if (this.timer <= 0) {
      const j = this.job;
      this.state = 'idle';
      this.job = null;
      j?.onEnd?.();
      if (!this.job) this.next();
    }
  }
}

// Static figurine: a tiny gnome to put on a desk or shelf.
export function figurine(hat = 'classic') {
  const g = new Gnome();
  g.setHat(hat);
  g.head.rotation.y = 0.4;
  return g.root;
}
