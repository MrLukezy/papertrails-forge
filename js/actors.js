// 角色：小旅人、小怪、Boss、子弹、纸屑粒子、补给
import * as THREE from 'three';
import { P, part, merge, paperMat, flashMat, makeGlowTexture } from './geo.js';
import { TAU, clamp, lerp, damp, angleDamp, easeOutBack, rng } from './util.js';
import { PLAYER, C } from './config.js';
import { enemyHp, enemyDmg, applyDefense } from './balance.js';

const INK = '#2a2740';
const INK2 = '#4a4470';
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

function mesh(geom, doubleSide = false) {
  const m = new THREE.Mesh(geom, paperMat(doubleSide));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- 小旅人
export function makePlayer() {
  const g = new THREE.Group();
  const body = mesh(
    merge([
      part(P.taper, '#c8552a', { y: 0.34, sx: 0.5, sy: 0.62, sz: 0.42 }),
      part(P.taper, '#a8452a', { y: 0.2, sx: 0.56, sy: 0.34, sz: 0.48 }),
      part(P.ico1, '#fbf6ea', { y: 0.76, sx: 0.34, sy: 0.34, sz: 0.34 }),
      part(P.cone4, '#d9a441', { y: 1.0, sx: 0.62, sy: 0.26, sz: 0.62, ry: Math.PI / 4 }),
      part(P.box, '#f1e4c6', { y: 0.6, z: 0.06, sx: 0.34, sy: 0.1, sz: 0.3 }),
      part(P.box, '#7c5634', { y: 0.44, z: -0.24, sx: 0.3, sy: 0.34, sz: 0.16 }),
      part(P.box, '#2a1a12', { x: -0.11, y: 0.04, z: 0.02, sx: 0.12, sy: 0.09, sz: 0.18 }),
      part(P.box, '#2a1a12', { x: 0.11, y: 0.04, z: 0.02, sx: 0.12, sy: 0.09, sz: 0.18 }),
      part(P.box, '#2a1a12', { x: -0.07, y: 0.78, z: 0.17, sx: 0.045, sy: 0.07, sz: 0.02 }),
      part(P.box, '#2a1a12', { x: 0.07, y: 0.78, z: 0.17, sx: 0.045, sy: 0.07, sz: 0.02 }),
      // 手提灯笼
      part(P.box, '#5a3a28', { x: 0.36, y: 0.52, z: 0.1, sx: 0.03, sy: 0.03, sz: 0.3 }),
      part(P.box, '#ffc45a', { x: 0.36, y: 0.4, z: 0.26, sx: 0.16, sy: 0.2, sz: 0.16 }),
      part(P.cone4, '#5a3a28', { x: 0.36, y: 0.54, z: 0.26, sx: 0.22, sy: 0.09, sz: 0.22, ry: Math.PI / 4 }),
    ])
  );
  g.add(body);
  // 纸扇刃（右手）
  const blade = mesh(
    merge([
      part(P.box, '#fbf6ea', { x: 0.0, y: 0, z: 0.42, sx: 0.05, sy: 0.2, sz: 0.78 }),
      part(P.box, '#e8d3ac', { x: 0.0, y: 0, z: 0.42, sx: 0.06, sy: 0.06, sz: 0.8 }),
      part(P.box, '#5a3a28', { x: 0.0, y: 0, z: 0.0, sx: 0.07, sy: 0.07, sz: 0.16 }),
    ])
  );
  blade.position.set(-0.3, 0.46, 0.1);
  g.add(blade);
  g.userData = { body, blade, bladeBase: blade.position.clone() };
  return g;
}

// ---------------------------------------------------------------- 小怪
const ENEMY_GEO = {
  slime: () =>
    merge([
      part(P.ico1, INK, { y: 0.3, sx: 0.95, sy: 0.72, sz: 0.95 }),
      part(P.ico, INK2, { x: -0.2, y: 0.5, z: -0.1, sx: 0.3, sy: 0.22, sz: 0.3 }),
      part(P.box, '#fffaf2', { x: -0.17, y: 0.38, z: 0.4, sx: 0.15, sy: 0.17, sz: 0.06 }),
      part(P.box, '#fffaf2', { x: 0.17, y: 0.38, z: 0.4, sx: 0.15, sy: 0.17, sz: 0.06 }),
      part(P.box, '#c8552a', { x: -0.17, y: 0.37, z: 0.435, sx: 0.07, sy: 0.08, sz: 0.02 }),
      part(P.box, '#c8552a', { x: 0.17, y: 0.37, z: 0.435, sx: 0.07, sy: 0.08, sz: 0.02 }),
    ]),
  moth: () => {
    const wing = (sx) => [
      part(P.box, INK2, { x: sx * 0.36, y: 0.0, sx: 0.6, sy: 0.03, sz: 0.46, ry: sx * -0.25 }),
      part(P.box, '#fffaf2', { x: sx * 0.46, y: 0.02, z: 0.06, sx: 0.16, sy: 0.035, sz: 0.16, ry: sx * -0.25 }),
      part(P.box, INK, { x: sx * 0.28, y: 0.0, z: -0.3, sx: 0.34, sy: 0.03, sz: 0.26, ry: sx * 0.3 }),
    ];
    return merge([
      part(P.box, INK, { y: 0, sx: 0.14, sy: 0.14, sz: 0.6 }),
      part(P.ico, '#c8552a', { y: 0.02, z: 0.34, sx: 0.2, sy: 0.18, sz: 0.2 }),
      part(P.box, '#fffaf2', { x: -0.07, y: 0.1, z: 0.42, sx: 0.03, sy: 0.12, sz: 0.03, rz: 0.4 }),
      part(P.box, '#fffaf2', { x: 0.07, y: 0.1, z: 0.42, sx: 0.03, sy: 0.12, sz: 0.03, rz: -0.4 }),
      ...wing(1),
      ...wing(-1),
    ]);
  },
  spitter: () =>
    merge([
      part(P.taper, '#f1e4c6', { y: 0.3, sx: 0.36, sy: 0.6, sz: 0.36 }),
      part(P.dome, INK, { y: 0.52, sx: 1.05, sy: 0.72, sz: 1.05 }),
      part(P.cyl, INK2, { y: 0.56, sx: 0.28, sy: 0.3, sz: 0.28, rx: -0.5 }),
      part(P.ico, '#fffaf2', { x: 0.28, y: 0.92, z: 0.1, sx: 0.14, sy: 0.07, sz: 0.14 }),
      part(P.ico, '#fffaf2', { x: -0.24, y: 0.95, z: -0.12, sx: 0.12, sy: 0.06, sz: 0.12 }),
      part(P.ico, '#ef8a3c', { x: 0.02, y: 1.06, z: 0.22, sx: 0.11, sy: 0.06, sz: 0.11 }),
      part(P.box, '#2a1a12', { x: -0.1, y: 0.3, z: 0.18, sx: 0.05, sy: 0.09, sz: 0.02 }),
      part(P.box, '#2a1a12', { x: 0.1, y: 0.3, z: 0.18, sx: 0.05, sy: 0.09, sz: 0.02 }),
    ]),
  boss: () => {
    const parts = [
      part(P.ico1, INK, { y: 1.25, sx: 3.3, sy: 2.7, sz: 3.0 }),
      part(P.ico1, '#1c130d', { y: 0.7, sx: 3.7, sy: 1.5, sz: 3.3 }),
      part(P.ico, INK2, { x: -1.25, y: 2.2, z: -0.5, sx: 1.3, sy: 1.0, sz: 1.2 }),
      part(P.ico, INK2, { x: 1.3, y: 2.1, z: -0.4, sx: 1.2, sy: 1.0, sz: 1.2 }),
      part(P.cone, '#f1e4c6', { x: -1.05, y: 2.75, z: 0.2, sx: 0.5, sy: 1.2, sz: 0.5, rz: 0.5 }),
      part(P.cone, '#f1e4c6', { x: 1.05, y: 2.75, z: 0.2, sx: 0.5, sy: 1.2, sz: 0.5, rz: -0.5 }),
      part(P.cone, '#f1e4c6', { x: -0.5, y: 2.95, z: -0.2, sx: 0.34, sy: 0.8, sz: 0.34, rz: 0.2 }),
      part(P.cone, '#f1e4c6', { x: 0.5, y: 2.95, z: -0.2, sx: 0.34, sy: 0.8, sz: 0.34, rz: -0.2 }),
      // 獠牙与嘴
      part(P.box, '#1c130d', { y: 0.95, z: 1.42, sx: 1.7, sy: 0.5, sz: 0.3 }),
      part(P.cone4, '#fbf6ea', { x: -0.6, y: 0.92, z: 1.56, sx: 0.2, sy: 0.36, sz: 0.2, rx: Math.PI }),
      part(P.cone4, '#fbf6ea', { x: 0.6, y: 0.92, z: 1.56, sx: 0.2, sy: 0.36, sz: 0.2, rx: Math.PI }),
      part(P.cone4, '#fbf6ea', { x: -0.2, y: 1.2, z: 1.56, sx: 0.16, sy: 0.3, sz: 0.16 }),
      part(P.cone4, '#fbf6ea', { x: 0.2, y: 1.2, z: 1.56, sx: 0.16, sy: 0.3, sz: 0.16 }),
    ];
    // 背上的纸刺
    for (let i = 0; i < 5; i++) {
      const a = (i / 5 - 0.5) * 1.9;
      parts.push(part(P.cone4, i % 2 ? '#c8552a' : '#d9a441', { x: Math.sin(a) * 1.2, y: 2.7 - Math.abs(a) * 0.35, z: -0.9, sx: 0.34, sy: 0.8, sz: 0.34, rx: -0.5 }));
    }
    return merge(parts);
  },
};

export const ENEMY = {
  slime: { hp: 3, r: 0.5, speed: 2.4, dmg: 1, score: 10, color: INK },
  moth: { hp: 2, r: 0.42, speed: 3.7, dmg: 1, score: 15, color: INK2 },
  spitter: { hp: 4, r: 0.55, speed: 1.5, dmg: 1, score: 20, color: INK },
  boss: { hp: 150, r: 1.75, speed: 2.3, dmg: 2, score: 500, color: INK },
};

export function makeEnemy(kind) {
  const g = new THREE.Group();
  const body = mesh(enemyGeo(kind));
  g.add(body);
  if (kind === 'boss') {
    const eyes = new THREE.Mesh(
      merge([
        part(P.box, '#ef8a3c', { x: -0.62, y: 1.72, z: 1.36, sx: 0.44, sy: 0.26, sz: 0.1, rz: 0.25 }),
        part(P.box, '#ef8a3c', { x: 0.62, y: 1.72, z: 1.36, sx: 0.44, sy: 0.26, sz: 0.1, rz: -0.25 }),
        part(P.box, '#ffc45a', { x: -0.6, y: 1.72, z: 1.42, sx: 0.14, sy: 0.16, sz: 0.04, rz: 0.25 }),
        part(P.box, '#ffc45a', { x: 0.6, y: 1.72, z: 1.42, sx: 0.14, sy: 0.16, sz: 0.04, rz: -0.25 }),
      ]),
      new THREE.MeshBasicMaterial({ vertexColors: true })
    );
    g.add(eyes);
    g.userData.eyes = eyes;
  }
  g.userData.body = body;
  return g;
}

// 几何缓存：每种怪只构建一次，避免每次刷怪重建几何+上传 GPU（卡顿尖峰源）
const _geoCache = {};
export function enemyGeo(kind) {
  return _geoCache[kind] || (_geoCache[kind] = ENEMY_GEO[kind]());
}

// ---------------------------------------------------------------- 血条（实例化：全部怪的血条 2 个 drawcall）
const barGeo = new THREE.PlaneGeometry(1, 1);
const barBg = new THREE.MeshBasicMaterial({ color: '#2a1a12', transparent: true, opacity: 0.75, depthTest: false });
const barFg = new THREE.MeshBasicMaterial({ color: '#c8552a', depthTest: false });
const BAR_MAX = 96;
export class BarBatch {
  constructor(scene) {
    this.bg = new THREE.InstancedMesh(barGeo, barBg, BAR_MAX);
    this.fg = new THREE.InstancedMesh(barGeo, barFg, BAR_MAX);
    for (const im of [this.bg, this.fg]) {
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.count = 0;
      im.frustumCulled = false;
      scene.add(im);
    }
    this.bg.renderOrder = 20;
    this.fg.renderOrder = 21;
    this.n = 0;
  }
  begin() { this.n = 0; }
  push(x, y, z, w, k, camQ) {
    if (this.n >= BAR_MAX) return;
    const i = this.n++;
    _q.copy(camQ);
    _p.set(x, y, z); _s.set(w + 0.06, 0.12, 1);
    _m.compose(_p, _q, _s); this.bg.setMatrixAt(i, _m);
    _p.set(-w * 0.5 * (1 - k), 0, 0.01).applyQuaternion(camQ);
    _p.x += x; _p.y += y; _p.z += z;
    _s.set(Math.max(0.001, w * k), 0.07, 1);
    _m.compose(_p, _q, _s); this.fg.setMatrixAt(i, _m);
  }
  end() {
    this.bg.count = this.n; this.fg.count = this.n;
    for (const im of [this.bg, this.fg]) {
      im.instanceMatrix.clearUpdateRanges();
      im.instanceMatrix.addUpdateRange(0, this.n * 16);
      im.instanceMatrix.needsUpdate = true;
    }
  }
}

// ---------------------------------------------------------------- 接触阴影贴片（实例化 1 drawcall，低画质无阴影时保证落地感）
const BLOB_MAX = 128;
export class BlobBatch {
  constructor(scene, tex) {
    this.im = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: tex, color: '#140a04', transparent: true, opacity: 0.2, depthWrite: false }),
      BLOB_MAX
    );
    this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.im.count = 0;
    this.im.frustumCulled = false;
    this.im.renderOrder = 1;
    scene.add(this.im);
    this.n = 0;
    _e.set(-Math.PI / 2, 0, 0);
    this.q = new THREE.Quaternion().setFromEuler(_e);
  }
  begin() { this.n = 0; }
  push(x, z, r) {
    if (this.n >= BLOB_MAX) return;
    _p.set(x, 0.085, z); _s.set(r * 2.4, r * 2.4, 1);
    _m.compose(_p, this.q, _s);
    this.im.setMatrixAt(this.n++, _m);
  }
  end() {
    this.im.count = this.n;
    this.im.instanceMatrix.clearUpdateRanges();
    this.im.instanceMatrix.addUpdateRange(0, this.n * 16);
    this.im.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- 纸屑粒子
export class Confetti {
  constructor(scene, max = 360) {
    this.max = max;
    this.items = [];
    this.free = [];
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.012, 0.11), new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), max);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.setColorAt(0, _c.set('#ffffff'));
    im.count = 0;
    im.frustumCulled = false;
    scene.add(im);
    this.im = im;
  }

  burst(x, y, z, n, colors, power = 4, spread = 1) {
    for (let i = 0; i < n && this.items.length < this.max; i++) {
      const a = Math.random() * TAU;
      const sp = (0.35 + Math.random() * 0.65) * power;
      // 对象池：战斗高频 burst 不产生 GC 垃圾
      const p = this.free.pop() || {};
      p.x = x; p.y = y; p.z = z;
      p.vx = Math.cos(a) * sp * spread;
      p.vy = 1.5 + Math.random() * power * 0.9;
      p.vz = Math.sin(a) * sp * spread;
      p.rx = Math.random() * TAU;
      p.ry = Math.random() * TAU;
      p.wx = (Math.random() - 0.5) * 16;
      p.wy = (Math.random() - 0.5) * 16;
      p.life = 0.6 + Math.random() * 0.7;
      p.age = 0;
      p.s = 0.7 + Math.random() * 0.9;
      p.c = colors[(Math.random() * colors.length) | 0];
      this.items.push(p);
    }
  }

  update(dt) {
    const it = this.items;
    for (let i = it.length - 1; i >= 0; i--) {
      const p = it[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.free.push(p);
        it[i] = it[it.length - 1];
        it.pop();
        continue;
      }
      p.vy -= 11 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.09) {
        p.y = 0.09;
        p.vy *= -0.25;
        p.vx *= 0.6;
        p.vz *= 0.6;
        p.wx *= 0.4;
        p.wy *= 0.4;
      }
      p.rx += p.wx * dt;
      p.ry += p.wy * dt;
    }
    const im = this.im;
    const n = Math.min(it.length, this.max);
    for (let i = 0; i < n; i++) {
      const p = it[i];
      const k = 1 - p.age / p.life;
      _e.set(p.rx, p.ry, 0);
      _q.setFromEuler(_e);
      _p.set(p.x, p.y, p.z);
      _s.setScalar(p.s * (0.35 + 0.65 * k));
      _m.compose(_p, _q, _s);
      im.setMatrixAt(i, _m);
      im.setColorAt(i, _c.set(p.c));
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- 子弹
export class Bullets {
  constructor(scene) {
    this.planes = [];
    this.inks = [];
    const planeGeo = merge([
      part(P.box, '#fbf6ea', { y: 0, sx: 0.34, sy: 0.02, sz: 0.6 }),
      part(P.box, '#e8d3ac', { x: 0.1, y: 0.05, sx: 0.02, sy: 0.1, sz: 0.5, rz: 0.4 }),
      part(P.box, '#e8d3ac', { x: -0.1, y: 0.05, sx: 0.02, sy: 0.1, sz: 0.5, rz: -0.4 }),
      part(P.cone4, '#c8552a', { y: 0, z: 0.34, sx: 0.1, sy: 0.05, sz: 0.16, rx: Math.PI / 2 }),
    ]);
    // 墨弹提亮加自发光，正常深度测试；遮挡问题靠「挡路的树变半透明」解决（见 world.js）
    this.planeMesh = new THREE.InstancedMesh(planeGeo, paperMat(true), 48);
    const inkGeo = new THREE.IcosahedronGeometry(0.26, 1);
    this.inkMesh = new THREE.InstancedMesh(inkGeo, new THREE.MeshLambertMaterial({ color: '#5b4b9e', emissive: '#2a1a6a', flatShading: true }), 220);
    for (const im of [this.planeMesh, this.inkMesh]) {
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.count = 0;
      im.frustumCulled = false;
      im.castShadow = true;
      scene.add(im);
    }
    this.glowTex = makeGlowTexture();
  }

  firePlane(x, y, z, dx, dz) {
    if (this.planes.length >= 48) return;
    this.planes.push({ x, y, z, vx: dx * 17, vz: dz * 17, life: 1.0, rot: Math.atan2(dx, dz), t: 0 });
  }

  fireInk(x, y, z, dx, dz, speed, dmg = 1) {
    if (this.inks.length >= 220) return;
    this.inks.push({ x, y, z, vx: dx * speed, vz: dz * speed, life: 4.2, dmg, t: 0 });
  }

  update(dt) {
    for (const list of [this.planes, this.inks]) {
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.life -= dt;
        b.t += dt;
        if (b.life <= 0) {
          list[i] = list[list.length - 1];
          list.pop();
        }
      }
    }
    let n = 0;
    for (const b of this.planes) {
      _e.set(0, b.rot, Math.sin(b.t * 14) * 0.25);
      _q.setFromEuler(_e);
      _p.set(b.x, b.y + Math.sin(b.t * 20) * 0.03, b.z);
      _s.setScalar(1);
      _m.compose(_p, _q, _s);
      this.planeMesh.setMatrixAt(n++, _m);
    }
    this.planeMesh.count = n;
    this.planeMesh.instanceMatrix.needsUpdate = true;
    n = 0;
    for (const b of this.inks) {
      const pulse = 1 + Math.sin(b.t * 12) * 0.12;
      _q.identity();
      _p.set(b.x, b.y + Math.sin(b.t * 9) * 0.05, b.z);
      _s.setScalar(pulse);
      _m.compose(_p, _q, _s);
      this.inkMesh.setMatrixAt(n++, _m);
    }
    this.inkMesh.count = n;
    this.inkMesh.instanceMatrix.needsUpdate = true;
  }

  clearInk() {
    this.inks.length = 0;
  }
}

// ---------------------------------------------------------------- 挥砍弧光
export class Slashes {
  constructor(scene, n = 4) {
    this.pool = [];
    const geo = new THREE.RingGeometry(1.0, 2.15, 20, 1, -Math.PI * 0.36, Math.PI * 0.72);
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(-Math.PI / 2); // 弧心朝 +Z
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#fffaf2', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
      m.visible = false;
      m.renderOrder = 10;
      scene.add(m);
      this.pool.push({ m, t: 1 });
    }
  }

  fire(x, y, z, rot, scale = 1) {
    const s = this.pool.reduce((a, b) => (b.t > a.t ? b : a));
    s.t = 0;
    s.m.visible = true;
    s.m.position.set(x, y, z);
    s.m.rotation.set(0, rot, 0);
    s.m.scale.setScalar(scale);
  }

  update(dt) {
    for (const s of this.pool) {
      if (s.t >= 1) continue;
      s.t = Math.min(1, s.t + dt / 0.2);
      s.m.material.opacity = 0.85 * (1 - s.t);
      s.m.scale.multiplyScalar(1 + dt * 1.6);
    }
  }
}

// ---------------------------------------------------------------- 补给（纸药箱）
const HEART_GEO = merge([
  part(P.box, '#fbf6ea', { sx: 0.4, sy: 0.4, sz: 0.4 }),
  part(P.box, '#c8552a', { z: 0.205, sx: 0.26, sy: 0.08, sz: 0.02 }),
  part(P.box, '#c8552a', { z: 0.205, sx: 0.08, sy: 0.26, sz: 0.02 }),
  part(P.box, '#c8552a', { z: -0.205, sx: 0.26, sy: 0.08, sz: 0.02 }),
  part(P.box, '#c8552a', { z: -0.205, sx: 0.08, sy: 0.26, sz: 0.02 }),
  part(P.box, '#e8d3ac', { y: 0.22, sx: 0.2, sy: 0.06, sz: 0.2 }),
]);
export class Pickups {
  constructor(scene) {
    this.list = [];
    this.scene = scene;
  }

  spawn(x, z) {
    const m = mesh(HEART_GEO);
    m.position.set(x, 0.5, z);
    this.scene.add(m);
    this.list.push({ m, t: 0 });
  }

  update(dt, px, pz, onTake) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.t += dt;
      p.m.rotation.y += dt * 2.2;
      p.m.position.y = 0.5 + Math.sin(p.t * 4) * 0.08 + Math.min(p.t * 3, 1) * 0.1;
      const s = easeOutBack(clamp(p.t / 0.35, 0, 1));
      p.m.scale.setScalar(Math.max(0.01, s));
      const dx = p.m.position.x - px;
      const dz = p.m.position.z - pz;
      if (p.t > 0.3 && dx * dx + dz * dz < 1.0) {
        onTake(p.m.position.x, p.m.position.z);
        this.scene.remove(p.m);
        this.list.splice(i, 1);
      }
    }
  }

  clear() {
    for (const p of this.list) this.scene.remove(p.m);
    this.list.length = 0;
  }
}

// ---------------------------------------------------------------- 敌人实体
let ENEMY_ID = 1;
export class Enemy {
  constructor(kind, x, z, loop = 1) {
    this.id = ENEMY_ID++;
    this.kind = kind;
    const def = ENEMY[kind];
    this.def = def;
    this.lv = 1;
    this.loopMul = kind === 'boss' ? 1 + (loop - 1) * 0.5 : 1 + (loop - 1) * 0.3;
    this.maxHp = Math.round(def.hp * this.loopMul);
    this.hp = this.maxHp;
    this.r = def.r;
    this.x = x;
    this.z = z;
    this.y = 0;
    this.rot = 0;
    this.vx = 0;
    this.vz = 0;
    this.t = Math.random() * 10;
    this.age = 0;
    this.hitT = 0;
    this.flashCd = 0;
    this.knock = 0;
    this.kx = 0;
    this.kz = 0;
    this.dead = false;
    this.shootT = 1.2 + Math.random() * 1.4;
    this.wind = 0;
    this.phase = kind === 'boss' ? 1 : 0;
    this.state = 'chase';
    this.stateT = 0;
    this.cool = 1.4;
    this.last = '';
    this.spiralA = 0;
    this.spiralT = 0;
    this.chain = 0;
    this.stun = 0;
    this.deathT = 0;
    this.group = makeEnemy(kind);
    this.group.position.set(x, 0, z);
    this.setFlash(false);
  }

  /** 按等级重算血量/伤害（超线性，越级打不动） */
  setLevel(lv) {
    this.lv = lv;
    const base = ENEMY[this.kind];
    this.def = { ...base, dmg: enemyDmg(base.dmg, lv) };
    this.maxHp = this.hp = Math.round(enemyHp(base.hp, lv) * this.loopMul);
  }

  setFlash(on) {
    const b = this.group.userData.body;
    b.material = on ? flashMat : paperMat();
  }

  damage(n, dirX, dirZ, game) {
    if (this.dead) return;
    // 防御力 + 越级免伤：等级差过大完全打不动
    const atkLv = game && game.rogue ? game.rogue.level : this.lv;
    const real = applyDefense(n, atkLv, this.lv, this.kind === 'boss');
    if (real <= 0) {
      this.immuneT = 0.5;
      if (game && game.onImmune) game.onImmune(this);
      return;
    }
    this.hp -= real;
    // 连续挨打时不要一直白成一块：限制闪白频率
    if (this.flashCd <= 0) {
      this.hitT = 0.08;
      this.flashCd = 0.5;
      this.setFlash(true);
    }
    if (this.kind !== 'boss') {
      this.knock = 0.16;
      const k = this.kind === 'spitter' ? 3 : 7;
      this.kx = dirX * k;
      this.kz = dirZ * k;
    }
    if (this.hp <= 0) this.kill(game);
  }

  kill(game) {
    if (this.dead) return;
    this.dead = true;
    this.hp = 0;
    game.onEnemyKilled(this);
  }

  update(dt, game) {
    const px = game.player.x;
    const pz = game.player.z;
    this.t += dt;
    this.age += dt;
    if (this.hitT > 0) {
      this.hitT -= dt;
      if (this.hitT <= 0) this.setFlash(false);
    }
    if (this.flashCd > 0) this.flashCd -= dt;
    let dx = px - this.x;
    let dz = pz - this.z;
    let d = Math.hypot(dx, dz) || 0.001;
    const ux = dx / d;
    const uz = dz / d;
    let face = Math.atan2(ux, uz);
    let y = 0;
    let sx = 1;
    let sy = 1;
    let sz = 1;

    if (this.kind === 'slime') {
      const hop = (this.t * 1.7) % 1;
      const moving = hop < 0.62;
      const sp = this.def.speed * (moving ? 1 : 0.1);
      this.x += ux * sp * dt;
      this.z += uz * sp * dt;
      const h = moving ? Math.sin((hop / 0.62) * Math.PI) : 0;
      y = h * 0.55;
      sy = 1 + h * 0.22 - (moving ? 0 : 0.12);
      sx = sz = 1 - h * 0.1 + (moving ? 0 : 0.1);
    } else if (this.kind === 'moth') {
      const wob = Math.sin(this.t * 3.1) * 0.9;
      const side = Math.cos(this.t * 2.3);
      this.x += (ux * this.def.speed + -uz * wob * 0.8) * dt;
      this.z += (uz * this.def.speed + ux * wob * 0.8) * dt;
      y = 1.05 + Math.sin(this.t * 5) * 0.16 + side * 0.05;
      sy = 0.6 + Math.abs(Math.sin(this.t * 22)) * 0.5;
      face += Math.sin(this.t * 3.1) * 0.3;
    } else if (this.kind === 'spitter') {
      const want = 6.5;
      const sp = d > want + 1 ? this.def.speed : d < want - 1.5 ? -this.def.speed * 0.8 : 0;
      this.x += ux * sp * dt;
      this.z += uz * sp * dt;
      this.shootT -= dt;
      if (this.shootT < 0.45 && this.wind === 0) this.wind = 1;
      if (this.wind) {
        const k = clamp((0.45 - this.shootT) / 0.45, 0, 1);
        sy = 1 - k * 0.18;
        sx = sz = 1 + k * 0.12;
      }
      if (this.shootT <= 0 && this.age > 0.8) {
        this.shootT = 2.3 + Math.random() * 0.8;
        this.wind = 0;
        game.bullets.fireInk(this.x + ux * 0.5, 0.75, this.z + uz * 0.5, ux, uz, 5.6 + (game.loop - 1) * 0.5);
        game.sfx('spit');
        sy = 1.25;
      }
    } else {
      // ---------------- Boss ----------------
      const ratio = this.hp / this.maxHp;
      const phase = ratio > 0.62 ? 1 : ratio > 0.32 ? 2 : 3;
      if (phase !== this.phase) {
        this.phase = phase;
        game.onBossPhase(phase);
        this.state = 'roar';
        this.stateT = 0.9;
        this.knock = 0;
      }
      this.stateT -= dt;
      this.cool -= dt;
      const speedMul = 1 + (phase - 1) * 0.16;
      if (this.state === 'chase') {
        this.x += ux * this.def.speed * speedMul * dt;
        this.z += uz * this.def.speed * speedMul * dt;
        this.rot = angleDamp(this.rot, face, 5, dt);
        y = Math.abs(Math.sin(this.t * 2.6)) * 0.22;
        sy = 1 + Math.sin(this.t * 5.2) * 0.03;
        if (this.cool <= 0) {
          const opts = phase === 1 ? ['charge', 'ring'] : phase === 2 ? ['charge', 'ring', 'spiral', 'summon'] : ['charge', 'ring', 'spiral', 'charge', 'ring'];
          let pick = opts[(Math.random() * opts.length) | 0];
          if (pick === this.last) pick = opts[(Math.random() * opts.length) | 0];
          if (pick === 'summon' && game.enemies.filter((e) => e !== this && !e.dead).length >= 4) pick = 'ring';
          this.last = pick;
          this.state = pick === 'charge' ? 'aim' : pick === 'ring' ? 'swell' : pick === 'spiral' ? 'swell' : 'summon';
          this.stateT = pick === 'charge' ? 0.8 : pick === 'summon' ? 0.7 : 0.55;
          if (pick === 'charge') this.chain = phase === 3 ? 2 : 1;
          if (pick === 'summon') game.sfx('roar');
          game.setTelegraph(this, pick);
        }
      } else if (this.state === 'roar') {
        const k = 1 - clamp(this.stateT / 0.9, 0, 1);
        y = Math.sin(k * Math.PI) * 0.7;
        sx = sz = 1 + Math.sin(k * Math.PI) * 0.1;
        if (this.stateT <= 0) {
          this.state = 'chase';
          this.cool = 0.5;
        }
      } else if (this.state === 'aim') {
        this.rot = angleDamp(this.rot, face, 9, dt);
        const k = 1 - clamp(this.stateT / 0.8, 0, 1);
        this.x -= ux * 0.9 * dt * k;
        this.z -= uz * 0.9 * dt * k;
        sx = sz = 1 - k * 0.1;
        sy = 1 + k * 0.08;
        if (this.stateT <= 0) {
          this.state = 'charge';
          this.stateT = 0.78;
          this.cdx = Math.sin(this.rot);
          this.cdz = Math.cos(this.rot);
          this.hitPlayer = false;
          game.sfx('charge');
        }
      } else if (this.state === 'charge') {
        const sp = 15 * speedMul;
        this.x += this.cdx * sp * dt;
        this.z += this.cdz * sp * dt;
        y = Math.abs(Math.sin(this.t * 18)) * 0.12;
        sx = 1.08;
        sz = 0.92;
        if (Math.random() < dt * 40) game.confetti.burst(this.x, 0.3, this.z, 1, ['#efe0c2', '#b98a5e'], 2, 0.6);
        if (this.stateT <= 0) {
          this.chain--;
          if (this.chain > 0) {
            this.state = 'aim';
            this.stateT = 0.45;
            game.setTelegraph(this, 'charge');
          } else {
            this.state = 'tired';
            this.stateT = 1.0;
          }
        }
      } else if (this.state === 'tired') {
        sy = 0.88 + Math.sin(this.t * 9) * 0.02;
        sx = sz = 1.06;
        if (this.stateT <= 0) {
          this.state = 'chase';
          this.cool = 0.7;
        }
      } else if (this.state === 'swell') {
        const k = 1 - clamp(this.stateT / 0.55, 0, 1);
        sx = sz = 1 + k * 0.16;
        sy = 1 - k * 0.1;
        this.rot = angleDamp(this.rot, face, 6, dt);
        if (this.stateT <= 0) {
          if (this.last === 'ring') {
            const n = 10 + (phase - 1) * 4;
            const off = Math.random() * TAU;
            for (let i = 0; i < n; i++) {
              const a = off + (i / n) * TAU;
              game.bullets.fireInk(this.x, 0.8, this.z, Math.sin(a), Math.cos(a), 5.2 + phase * 0.5);
            }
            game.sfx('ring');
            game.shake(0.25);
            this.state = 'tired';
            this.stateT = 0.7;
          } else {
            this.state = 'spiral';
            this.stateT = 2.6;
            this.spiralT = 0;
            this.spiralA = face;
          }
        }
      } else if (this.state === 'spiral') {
        this.rot += dt * 1.2;
        this.spiralT -= dt;
        this.spiralA += dt * (2.6 + phase * 0.5);
        while (this.spiralT <= 0) {
          this.spiralT += 0.085;
          const arms = phase === 3 ? 4 : 3;
          for (let i = 0; i < arms; i++) {
            const a = this.spiralA + (i / arms) * TAU;
            game.bullets.fireInk(this.x, 0.8, this.z, Math.sin(a), Math.cos(a), 5.0 + phase * 0.4);
          }
          if (Math.random() < 0.3) game.sfx('spit');
        }
        if (this.stateT <= 0) {
          this.state = 'tired';
          this.stateT = 0.8;
        }
      } else if (this.state === 'summon') {
        const k = 1 - clamp(this.stateT / 0.7, 0, 1);
        y = Math.sin(k * Math.PI) * 0.5;
        if (this.stateT <= 0) {
          const n = phase === 3 ? 3 : 2;
          for (let i = 0; i < n; i++) {
            const a = Math.random() * TAU;
            const kind = i === 0 ? 'slime' : Math.random() < 0.5 ? 'moth' : 'slime';
            game.spawnEnemy(kind, this.x + Math.sin(a) * 3.2, this.z + Math.cos(a) * 3.2);
          }
          this.state = 'chase';
          this.cool = 1.1;
        }
      }
      this.y = y;
      this.group.position.set(this.x, y, this.z);
      this.group.rotation.y = this.rot;
      this.group.scale.set(sx, sy, sz);
      return;
    }

    // 击退
    if (this.knock > 0) {
      this.knock -= dt;
      this.x += this.kx * dt;
      this.z += this.kz * dt;
    }
    this.rot = angleDamp(this.rot, face, 9, dt);
    this.y = y;
    const pop = easeOutBack(clamp(this.age / 0.45, 0, 1));
    this.group.position.set(this.x, y - (1 - Math.min(pop, 1)) * 0.4, this.z);
    this.group.rotation.y = this.rot;
    this.group.scale.set(sx * pop, sy * pop, sz * pop);

    // 血条（实例化批次，朝向相机）
    if (this.kind !== 'boss') {
      const show = this.hp < this.maxHp && !this.dead;
      if (show && game.bars) {
        const k = this.hp / this.maxHp;
        const w = this.kind === 'spitter' ? 0.9 : 0.75;
        const yBar = this.kind === 'spitter' ? 1.6 : this.kind === 'moth' ? 0.75 : 1.05;
        game.bars.push(this.x, this.group.position.y + yBar * this.group.scale.y, this.z, w, k, game.camera.quaternion);
      }
    }
  }
}

export { INK, INK2, lerp, damp, rng, PLAYER, C };


