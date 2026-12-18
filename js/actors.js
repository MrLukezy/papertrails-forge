// 角色：小旅人、小怪、Boss、子弹、纸屑粒子、补给
import * as THREE from 'three';
import {KINDS,smallModel,envoyModel,wingPaper} from './menagerie.js';
import { P, part, poly, merge, paperMat, makeGlowTexture } from './geo.js';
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
      // 飘起的双层信使披肩和帽缨
      part(P.box, '#ae3020', { y: 0.58, z: -0.31, sx: 0.45, sy: 0.1, sz: 0.62, rx: -0.34, ry: 0.28 }),
      part(P.box, '#ed642e', { x:-0.13, y: 0.52, z: -0.52, sx: 0.19, sy: 0.07, sz: 0.46, ry: 0.45 }),
      part(P.ico, '#b52a1f', { y:1.16, sx:0.14, sy:0.14, sz:0.14 }),
      part(P.taper, '#c8552a', { y: 0.34, sx: 0.5, sy: 0.62, sz: 0.42 }),
      part(P.taper, '#a8452a', { y: 0.2, sx: 0.56, sy: 0.34, sz: 0.48 }),
      part(P.ico1, '#fbf6ea', { y: 0.76, sx: 0.34, sy: 0.34, sz: 0.34 }),
      part(P.cone4, '#d9a441', { y: 1.0, sx: 0.81, sy: 0.29, sz: 0.81, ry: Math.PI / 4 }),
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
  // 朱砂折扇。红边、扇骨和黄铜扇钉合在一套几何里。
  const leaves=[part(P.box,'#66381f',{z:-.06,sx:.092,sy:.1,sz:.37})];
  const vertex=(a,r)=>[Math.sin(a)*r,Math.cos(a)*r];
  for(let i=0;i<9;i++){
    const a=(i-4.5)*.175,b=a+.175;
    for(const [inner,outer,tint] of [[.24,.81,i%2?'#ffd48d':'#fff7df'],[.81,.97,'#df3824']]){
      leaves.push(poly([vertex(a,inner),vertex(a,outer),vertex(b,outer),vertex(b,inner)].reverse(),tint,.008));
    }
    leaves.push(part(P.box,'#a55d2f',{x:Math.sin(a)*.45,z:Math.cos(a)*.45,ry:a,sx:.026,sy:.04,sz:.91}));
  }
  leaves.push(part(P.ico1,'#ffb631',{sx:.155,sy:.14,sz:.155}));
  const blade=mesh(merge(leaves));
  blade.position.set(-.32,.46,.1);
  g.add(blade);
  g.userData = { body, blade, bladeBase: blade.position.clone() };
  return g;
}

// ---------------------------------------------------------------- 小怪
export {envoyModel as courierGeometry, smallModel as enemyGeo} from './menagerie.js';

export const ENEMY = {
  courier: { hp: 12, r: .78, speed: 3.1, dmg: 2, score: 90, color: '#cd6537' },
  skitter: {hp: 2.6, r: .46, speed: 3.45, dmg: 1, score: 15, color:'#973f38'},
  slime: { hp: 3, r: 0.5, speed: 2.4, dmg: 1, score: 10, color: INK },
  moth: { hp: 2, r: 0.42, speed: 3.7, dmg: 1, score: 15, color: INK2 },
  spitter: { hp: 4, r: 0.55, speed: 1.5, dmg: 1, score: 20, color: INK },
  boss: { hp: 150, r: 1.75, speed: 2.3, dmg: 2, score: 500, color: INK },
};

// 用实例矩阵和顶点色打散队列中的同类个体。这里只改变绘制，判定半径和招式一致。
const variants=[
  [1.04,.96,1.72,1.03,.91],
  [.95,1.09,1.08,1.41,1.15],
  [1.02,1.03,1.31,.93,1.43],
  [1,1,1,1,1]
];
// 每个槽只保留本区的一套模型。过区换网格，避免所有地区的模型同时驻留。
export class MobBatch {
  constructor(scene) {
    this.scene=scene;
    this.meshes={};
    this.batches=[];
    this.wings=wingPaper(.17,0,15);
    this.envoyWings=wingPaper(.42,.87,7);
    this.prepare(0);
  }
  prepare(area){
    for(const kind of KINDS)this.batch(kind,area);
  }
  batch(key,area){
    let im=this.meshes[key];
    if(im?.userData.area===area)return im;
    const rare=typeof key==='number';
    const geo=rare?envoyModel(key,area):smallModel(key,area);
    if(!im){
      const mat=key==='moth'?this.wings:key===1?this.envoyWings:paperMat();
      im=new THREE.InstancedMesh(geo,mat,rare?3:32);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.setColorAt(0,_c.set('#ffffff'));
      im.instanceColor.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled=false;
      im.receiveShadow=true;
      im.visible=false;im.count=0;
      this.scene.add(im);
      this.meshes[key]=im;
      this.batches.push(im);
    }else{
      im.geometry.dispose();
      im.geometry=geo;
    }
    im.userData.area=area;
    return im;
  }
  sync(list,time){
    this.wings.userData.pulse.value=this.envoyWings.userData.pulse.value=time;
    for(const im of this.batches)im.count=0;
    for(const e of list){
      if(e.dead||e.kind==='boss'||e.kind==='courier'&&e.rare===undefined)continue;
      const im=this.batch(e.rare??e.kind,e.rare===undefined?e.area??0:e.den?.area??-1);
      if(im.count>=im.instanceMatrix.count)continue;
      e.group.updateMatrix();
      const style=variants[e.rare===undefined?e.id%4:3];
      _m.copy(e.group.matrix).scale(_s.set(style[0],style[1],style[0]));
      im.setMatrixAt(im.count,_m);
      if(e.hitT>0)_c.setRGB(3.5,3.1,2.8);
      else if(e.slowT>0)_c.setRGB(.65,1.65,2.8);
      else _c.setRGB(style[2],style[3],style[4]);
      im.setColorAt(im.count++,_c);
    }
    for(const im of this.batches){
      im.visible=!!im.count;
      if(im.visible)im.instanceMatrix.needsUpdate=im.instanceColor.needsUpdate=true;
    }
  }
}

// ---------------------------------------------------------------- 血条（实例化：全部怪的血条 2 个 drawcall）
const barGeo = new THREE.PlaneGeometry(1, 1);
const barBg = new THREE.MeshBasicMaterial({ color: '#2a1a12', transparent: true, opacity: 0.82, depthWrite:false, depthTest: false });
const barFg = new THREE.MeshBasicMaterial({ color: '#ff9158', transparent:true, depthWrite:false, depthTest: false });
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
    const inkGeo = new THREE.IcosahedronGeometry(0.26, 0);
    this.inkMesh = new THREE.InstancedMesh(inkGeo, new THREE.MeshLambertMaterial({ color: '#ca4778', emissive: '#792039', flatShading: true }), 96);
    for (const im of [this.planeMesh, this.inkMesh]) {
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.count = 0;
      im.frustumCulled = false;
      im.castShadow = false;
      scene.add(im);
    }
    this.freeInk = [];
  }

  firePlane(x, y, z, dx, dz) {
    if (this.planes.length >= 48) return;
    this.planes.push({ x, y, z, vx: dx * 17, vz: dz * 17, life: 1.0, rot: Math.atan2(dx, dz), t: 0 });
  }

  fireInk(x, y, z, dx, dz, speed, dmg = 1) {
    if (this.inks.length >= 96) return;
    const ink=Object.assign(this.freeInk.pop() || {}, { x, y, z, vx: dx * speed, vz: dz * speed, life: 3.9, dmg, t: 0 });
    this.inks.push(ink);
    return ink;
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
          if (list === this.inks) this.freeInk.push(b);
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
    for (const b of this.inks) this.freeInk.push(b);
    this.inks.length = this.inkMesh.count = 0;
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
    if (this.list.length >= 6) return;
    const m = mesh(HEART_GEO);
    m.position.set(x, 0.5, z);
    this.scene.add(m);
    this.list.push({ m, t: 0 });
  }

  update(dt, px, pz, onTake, radius = 2) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.t += dt;
      p.m.rotation.y += dt * 2.2;
      p.m.position.y = 0.5 + Math.sin(p.t * 4) * 0.08 + Math.min(p.t * 3, 1) * 0.1;
      const s = easeOutBack(clamp(p.t / 0.35, 0, 1));
      p.m.scale.setScalar(Math.max(0.01, s));
      const dx = p.m.position.x - px;
      const dz = p.m.position.z - pz;
      if (p.t > 14) { this.scene.remove(p.m); this.list.splice(i, 1); continue; }
      if (p.t > 0.3 && dx * dx + dz * dz < radius * radius) {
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
    this.slowT = 0;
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
    this.group = new THREE.Object3D();
    this.group.position.set(x, 0, z);

  }

  /** 按等级重算血量/伤害（超线性，越级打不动） */
  setLevel(lv) {
    this.lv = lv;
    const base = ENEMY[this.kind];
    this.def = { ...base, dmg: enemyDmg(base.dmg, lv) };
    this.maxHp = this.hp = Math.round(enemyHp(base.hp, lv) * this.loopMul);
  }

  damage(n, dirX, dirZ, game) {
    if (this.dead) return;
    // 防御力 + 越级免伤：等级差过大完全打不动
    const atkLv = game && game.rogue ? game.rogue.level : this.lv;
    if(game?.story){
      n=game.story.strike(this,n);
      if(n<=0)return;
    }
    const real = applyDefense(n, atkLv, this.lv, this.kind === 'boss');
    if (real <= 0) {
      this.immuneT = 0.5;
      if (game && game.onImmune) game.onImmune(this);
      return;
    }
    if(game?.story?.page===0)game.story.siphon(Math.min(real,this.hp));
    this.hp -= real;
    // 连续挨打时不要一直白成一块：限制闪白频率
    if (this.flashCd <= 0) {
      this.hitT = 0.08;
      this.flashCd = 0.5;

    }
    if(this.undying)this.hp=Math.max(1,this.hp);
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

    }
    if (this.flashCd > 0) this.flashCd -= dt;
    // 硬直暂停移动、蓄力和接触伤害。击退按真实时间积分，帧率不影响总距离。
    const elapsed=dt;
    const locked=this.stun>0;
    if(locked){this.stun=Math.max(0,this.stun-dt);this.t-=dt;}
    if (this.slowT > 0) { this.slowT -= dt; dt *= 0.55; }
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

    if(locked){
      y=this.y;face=this.rot;
      const bend=Math.min(1,this.stun*9);
      sy=1-.2*bend;sx=sz=1+.14*bend;
    }else if (this.kind==='courier') {
      y=this.rare===1?.56+.22*Math.sin(6*this.t):.08*Math.abs(Math.sin(6*this.t));
      if(this.state==='dash') {
        this.x+=this.ddx*dt*13;
        this.z+=this.ddz*dt*13;
        this.stateT-=dt;
        face=this.rot;
        if(this.stateT<=0){
          if(this.den&&!this.backDash){this.ddx*=-1;this.ddz*=-1;this.backDash=true;this.stateT=.33;}
          else {this.backDash=false;this.state='chase';}
        }
      } else if(this.state==='wind'){
        this.stateT-=dt;
        sy=.78; sx=sz=1.15;
        face=this.rot;
        if(this.stateT<=0){
          this.state='chase';
          this.cool=1.65;
          if(this.aspect && ++this.denCast%2===0){
            const [name,kind,offsets]=this.aspect;
            for(const [x,z] of offsets)game.pools.spawn(this.tx+x,this.tz+z,1.19,2.1,kind);
            game.toast(name+' · 闪开落点');
          }
          if(this.rare===0) {
            this.state='dash';this.stateT=.52;
          } else if(this.rare===1) {
            for(let j=-2;j<=2;j++) {
              const a=this.rot+j*.36;
              game.bullets.fireInk(this.x,1,this.z,Math.sin(a),Math.cos(a),6.1);
            }
            if(this.den)for(let j=-2;j<2;j++){
              const a=this.rot+(j+.5)*.36;game.bullets.fireInk(this.x,1,this.z,Math.sin(a),Math.cos(a),3.9);
            }
          } else {
            game.pools.spawn(this.tx,this.tz,2.4,2.5,'seal');
            if(this.den)for(const j of [-1,1])game.pools.spawn(this.tx+j*3.8,this.tz,1.58,2.35,'seal');
          }
          game.sfx('slam');
        }
      } else {
        const v=d>4.2 || !this.inView ? 3.7 : d<2.8 ? -1 : 0;
        this.x+=ux*v*dt; this.z+=uz*v*dt;
        if(this.inView && d<6.2 && (this.cool-=dt)<=0) {
          this.state='wind'; this.stateT=.85;
          this.rot=face;this.ddx=ux;this.ddz=uz;
          this.tx=px;this.tz=pz;
          game.sfx('warn');
        }
      }
    } else if((this.kind==='slime'||this.kind==='moth') && (this.rushT>0 || this.swoop>0)){
      const wing=this.kind==='moth';
      face=this.rushAngle;
      if(this.rushT>0){
        this.rushT-=dt;sy=.7;sx=1.24;y=wing?1.12:.05;
        if(this.rushT<=0)this.swoop=wing?.43:.37;
      }else{
        this.swoop-=dt;
        const f=1-this.swoop/(wing?.43:.37);
        const v=wing?11:7;
        this.x+=Math.sin(face)*v*dt;this.z+=Math.cos(face)*v*dt;
        y=wing?.87-.51*Math.sin(f*Math.PI):Math.sin(Math.PI*f)*1.01;
        if(this.swoop<=0){
          game.sparks.burst(this.x,this.z,wing?0xebbaf4:0xd98046,wing?1:0);
          if(!wing)game.fx.wave(this.x,this.z,1.05,0xe47539);
        }
      }
    } else if (this.kind === 'skitter') {
      // 从侧翼绕到近处再向锁定点横掠。出手后不追踪，扑空留出反击时间。
      const side=this.id%2?1:-1;
      if(this.swoop>0){
        this.swoop=Math.max(0,this.swoop-dt);
        face=this.rushAngle;
        this.x+=Math.sin(face)*dt*10;this.z+=Math.cos(face)*dt*10;
        sx=1.22;sy=.72;sz=1.1;
        if(!this.swoop){this.recover=.5;game.sparks.burst(this.x,this.z,0xff8a36,0);}
      }else if(this.rushT>0){
        this.rushT=Math.max(0,this.rushT-dt);
        face=this.rushAngle;sy=.6;sx=1.18;
        if(!this.rushT)this.swoop=.35;
      }else if(this.recover>0){
        this.recover-=dt;sy=.78;
      }else{
        // 首折收尾时，最后一只草螳不再和绕场的旅人同向兜圈。
        const alone=game.rogue.zoneIndex===0 && game.rogue.stage==='waves' &&
          !game.rogue.pending.length && game.enemies.length===1 && this.age>6;
        const flank=!alone && this.inView&&d<5.7&&d>2;
        const along=flank?.64:1,across=flank?side*.77:0;
        this.x+=(ux*along-uz*across)*this.def.speed*dt;
        this.z+=(uz*along+ux*across)*this.def.speed*dt;
        face-=across*.47;
        y=.045+.06*Math.abs(Math.sin(this.t*12));
        if(!alone && this.inView&&d<4.1&&d>1.25&&(this.cool-=dt)<=0){
          this.rushT=.64;this.rushAngle=Math.atan2(ux,uz);this.cool=1.85;
          game.fx.add(15,this.x+ux*1.75,.13,this.z+uz*1.75,1.45,3.6,0xff7629,.64,this.rushAngle-1.57,true,.93);
        }
      }
    } else if (this.kind === 'slime') {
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
      sy=.96+.04*Math.sin(this.t*9);
      face += Math.sin(this.t * 3.1) * 0.3;
    } else if (this.kind === 'spitter') {
      const want = this.inView ? 4.65 : 2.2;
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
      if (!this.inView) { this.shootT = Math.max(this.shootT, .65); this.wind = 0; }
      if (this.inView && this.shootT <= 0 && this.age > 0.8) {
        this.shootT = 2.3 + Math.random() * 0.8;
        this.wind = 0;
        game.bullets.fireInk(this.x + ux * 0.5, 0.75, this.z + uz * 0.5, ux, uz, 5.6 + (game.loop - 1) * 0.5);
        game.sfx('spit');
        sy = 1.25;
      }
    }

    if(!locked && (this.kind==='moth'||this.kind==='slime') && this.inView && d<(this.kind==='moth'?5:3.7) && d>1.25 &&
       !this.rushT && !this.swoop && (this.cool-=dt)<=0){
      this.rushT=.55;this.rushAngle=face;this.cool=2.25;
      game.fx.add(15,this.x+ux*1.5,.13,this.z+uz*1.5,2.4,3.6,0xfb6f41,.55,face-1.57,true,.9);
    }
    if(this.rushT<0)this.rushT=0;
    if(this.swoop<0)this.swoop=0;
    // 击退
    if (this.knock > 0) {
      const prev=this.knock;
      this.knock=Math.max(0,prev-elapsed);
      const f=(prev*prev-this.knock*this.knock)/(.16*.16);
      this.x+=this.kx*f;this.z+=this.kz*f;
    }
    game.clampArena(this);
    this.rot = angleDamp(this.rot, face, 9, dt);
    this.y = y;
    let pop = easeOutBack(clamp(this.age / 0.45, 0, 1));
    this.group.position.set(this.x, y - (1 - Math.min(pop, 1)) * 0.4, this.z);
    const tilt=locked?0:this.kind==='skitter'?.09*Math.sin(this.t*12):this.kind==='moth'?.16*Math.sin(this.t*3):0;
    this.group.rotation.set(-Math.min(.36,this.stun*2)+(this.swoop>0?.19:0),this.rot,tilt,'YXZ');
    if(this.den){
      const x=this.x-this.den.x,z=this.z-this.den.z,dist=Math.hypot(x,z);
      if(dist>11){this.x=this.den.x+x*11/dist;this.z=this.den.z+z*11/dist;}
      pop*=1.55;
    }
    this.group.scale.set(sx * pop, sy * pop, sz * pop);

    // 血条（实例化批次，朝向相机）
    if (this.kind !== 'boss') {
      const show = this.hp < this.maxHp && !this.dead;
      if (show && game.bars) {
        const k = this.hp / this.maxHp;
        const w = this.kind === 'spitter' ? 0.9 : 0.75;
        const yBar = this.kind==='courier'?2.36:this.kind==='spitter'?1.74:this.kind==='moth'?.83:1.34;
        game.bars.push(this.x, this.group.position.y + yBar * this.group.scale.y, this.z, w, k, game.camera.quaternion);
      }
    }
  }
}

export { INK, INK2, lerp, damp, rng, PLAYER, C };


