// 连续纸面与分块植被。地面覆盖整个视锥，探索半径只用于地图与立牌。
import { makeSheet, moveSheet } from './landscape.js';
import { FadedProps, propOpacity, propTilt } from './prop-visibility.js';
import {inWater} from './river.js';
import * as THREE from 'three';
import { PLAYER, TILE, R_REVEAL, R_PRESENT, MAX_TILES, SEED } from './config.js';
import { hash2, fbm, clamp, rng } from './util.js';
import { P, part, merge, paperMat, makeGlowTexture } from './geo.js';

export const B = { MEADOW: 0, FOREST: 1, DESERT: 2, SNOW: 3, BLOSSOM: 4, PATH: 5, RIVER: 6 };
export const BIOMES = [
  { name: '草甸', color: '#9cc468', map: '#8fbf5e' },
  { name: '松林', color: '#6f9a62', map: '#5f8f58' },
  { name: '沙丘', color: '#ecd9ae', map: '#e6cf9f' },
  { name: '雪原', color: '#dfe9f7', map: '#d3e2f5' },
  { name: '花林', color: '#f3c3d0', map: '#f0b4c6' },
  { name: '小径', color: '#e2b878', map: '#dcae6c' },
  { name: '溪流', color: '#6fb0ad', map: '#5e9c9a' },
];
// ---------- 立牌零件 ----------
export const GEO = {
  tree: () =>
    merge([
      part(P.taper, '#7c5634', { y: 0.36, sx: 0.24, sy: 0.72, sz: 0.24 }),
      part(P.ico1, '#2d654e', { y: 1.15, sx: 1.3, sy: 1.2, sz: 1.3 }),
      part(P.ico, '#539755', { y: 1.62, x: 0.22, sx: 1.18, sy: 1, sz: 1.14 }),
      part(P.ico, '#88b653', { y: 1.93, x:-0.13, sx: .86, sy:.65, sz:.8 }),
      part(P.ico, '#6ca54e', { y: 1.48,x:-.53,z:-.16,sx:.77,sy:.56,sz:.8 }),
    ]),
  blossom: () =>
    merge([
      part(P.taper, '#7c5634', { y: 0.36, sx: 0.24, sy: 0.72, sz: 0.24 }),
      part(P.ico1, '#f7bfcd', { y: 1.15, sx: 1.3, sy: 1.2, sz: 1.3 }),
      part(P.ico, '#f29db4', { y: 1.6, x: -0.22, sx: 0.72, sy: 0.6, sz: 0.72 }),
    ]),
  pine: () =>
    merge([
      part(P.taper, '#7c5634', { y: 0.2, sx: 0.2, sy: 0.4, sz: 0.2 }),
      part(P.cone, '#3f7f6a', { y: 0.72, sx: 1.05, sy: 0.9, sz: 1.05 }),
      part(P.cone, '#4a8c72', { y: 1.18, sx: 0.8, sy: 0.8, sz: 0.8 }),
      part(P.cone, '#57996f', { y: 1.6, sx: 0.52, sy: 0.7, sz: 0.52 }),
    ]),
  snowpine: () =>
    merge([
      part(P.taper, '#7c5634', { y: 0.2, sx: 0.2, sy: 0.4, sz: 0.2 }),
      part(P.cone, '#55766a', { y: 0.72, sx: 1.05, sy: 0.9, sz: 1.05 }),
      part(P.cone, '#f6f1e6', { y: 0.98, sx: 0.74, sy: 0.5, sz: 0.74 }),
      part(P.cone, '#55766a', { y: 1.2, sx: 0.8, sy: 0.8, sz: 0.8 }),
      part(P.cone, '#f6f1e6', { y: 1.62, sx: 0.5, sy: 0.6, sz: 0.5 }),
    ]),
  bush: () =>
    merge([
      part(P.ico1, '#5e8a52', { y: 0.26, sx: 0.82, sy: 0.56, sz: 0.82 }),
      part(P.ico, '#2d654e', { y: 0.3, x: 0.3, z: 0.12, sx: 0.5, sy: 0.42, sz: 0.5 }),
    ]),
  flower: () =>
    merge([
      part(P.cyl, '#5e8a52', { y: 0.14, sx: 0.045, sy: 0.28, sz: 0.045 }),
      part(P.ico, '#f3a6c0', { y: 0.33, sx: 0.26, sy: 0.14, sz: 0.26 }),
      part(P.ico, '#ffc45a', { y: 0.37, sx: 0.1, sy: 0.07, sz: 0.1 }),
    ]),
  flower2: () =>
    merge([
      part(P.cyl, '#5e8a52', { y: 0.14, sx: 0.045, sy: 0.28, sz: 0.045 }),
      part(P.ico, '#fff4f2', { y: 0.33, sx: 0.26, sy: 0.14, sz: 0.26 }),
      part(P.ico, '#f6c64a', { y: 0.37, sx: 0.1, sy: 0.07, sz: 0.1 }),
    ]),
  tuft: () =>
    merge([
      part(P.cone, '#7fae5a', { y: 0.14, sx: 0.12, sy: 0.3, sz: 0.12 }),
      part(P.cone, '#8e9a5b', { y: 0.12, x: 0.1, z: 0.05, sx: 0.1, sy: 0.24, sz: 0.1, rz: -0.3 }),
      part(P.cone, '#7fae5a', { y: 0.12, x: -0.09, z: -0.04, sx: 0.1, sy: 0.26, sz: 0.1, rz: 0.3 }),
    ]),
  rock: () =>
    merge([
      part(P.dodeca, '#a9bcbb', { y: 0.2, sx: 0.78, sy: 0.5, sz: 0.66, ry: 0.4 }),
      part(P.dodeca, '#98adae', { y: 0.12, x: 0.36, z: 0.16, sx: 0.36, sy: 0.3, sz: 0.36, ry: 1.1 }),
    ]),
  cactus: () =>
    merge([
      part(P.cyl, '#5e9c6a', { y: 0.55, sx: 0.3, sy: 1.1, sz: 0.3 }),
      part(P.dome, '#5e9c6a', { y: 1.1, sx: 0.3, sy: 0.16, sz: 0.3 }),
      part(P.cyl, '#5e9c6a', { x: 0.27, y: 0.55, sx: 0.13, sy: 0.3, sz: 0.13, rz: Math.PI / 2 }),
      part(P.cyl, '#5e9c6a', { x: 0.4, y: 0.72, sx: 0.13, sy: 0.36, sz: 0.13 }),
      part(P.cyl, '#4d8a5c', { x: -0.27, y: 0.42, sx: 0.13, sy: 0.3, sz: 0.13, rz: Math.PI / 2 }),
      part(P.cyl, '#4d8a5c', { x: -0.4, y: 0.58, sx: 0.13, sy: 0.34, sz: 0.13 }),
      part(P.ico, '#f3a6c0', { y: 1.28, sx: 0.12, sy: 0.1, sz: 0.12 }),
    ]),
  dune: () => merge([part(P.dome, '#f1dfb6', { y: 0, sx: 1.5, sy: 0.34, sz: 1.0 })]),
  drift: () => merge([part(P.dome, '#fbf6ee', { y: 0, sx: 1.4, sy: 0.4, sz: 0.95 })]),
  house: () =>
    merge([
      part(P.box, '#f1e4c6', { y: 0.42, sx: 1.25, sy: 0.84, sz: 1.0 }),
      part(P.cone4, '#b9603f', { y: 1.13, sx: 1.62, sy: 0.62, sz: 1.36, ry: Math.PI / 4 }),
      part(P.box, '#7c5634', { y: 0.22, z: 0.505, sx: 0.26, sy: 0.44, sz: 0.02 }),
      part(P.box, '#ffc878', { x: 0.36, y: 0.5, z: 0.505, sx: 0.2, sy: 0.2, sz: 0.02 }),
      part(P.box, '#ffc878', { x: -0.36, y: 0.5, z: 0.505, sx: 0.2, sy: 0.2, sz: 0.02 }),
      part(P.box, '#c98374', { x: -0.34, y: 1.24, z: -0.2, sx: 0.16, sy: 0.42, sz: 0.16 }),
    ]),
  windmill: () => {
    const parts = [
      part(P.taper, '#fbf6ea', { y: 0.9, sx: 0.95, sy: 1.8, sz: 0.95 }),
      part(P.cone, '#b9603f', { y: 2.02, sx: 1.0, sy: 0.52, sz: 1.0 }),
      part(P.box, '#7c5634', { y: 0.24, z: 0.44, sx: 0.22, sy: 0.46, sz: 0.04 }),
      part(P.cyl, '#5a3a28', { y: 1.62, z: 0.42, sx: 0.12, sy: 0.3, sz: 0.12, rx: Math.PI / 2 }),
    ];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      parts.push(
        part(P.box, '#e8d3ac', {
          x: Math.cos(a) * 0.62,
          y: 1.62 + Math.sin(a) * 0.62,
          z: 0.56,
          sx: 0.2,
          sy: 1.1,
          sz: 0.03,
          rz: a - Math.PI / 2,
        })
      );
    }
    return merge(parts);
  },
  lantern: () =>
    merge([
      part(P.cyl, '#5a3a28', { y: 0.55, sx: 0.07, sy: 1.1, sz: 0.07 }),
      part(P.box, '#5a3a28', { x: 0.1, y: 1.06, sx: 0.28, sy: 0.05, sz: 0.05 }),
      part(P.box, '#ffc45a', { x: 0.2, y: 0.88, sx: 0.2, sy: 0.26, sz: 0.2 }),
      part(P.cone4, '#5a3a28', { x: 0.2, y: 1.06, sx: 0.3, sy: 0.12, sz: 0.3, ry: Math.PI / 4 }),
    ]),
  mushroom: () =>
    merge([
      part(P.taper, '#fbf6ea', { y: 0.14, sx: 0.2, sy: 0.28, sz: 0.2 }),
      part(P.dome, '#c8552a', { y: 0.25, sx: 0.58, sy: 0.4, sz: 0.58 }),
      part(P.ico, '#fffaf2', { x: 0.14, y: 0.5, z: 0.1, sx: 0.09, sy: 0.05, sz: 0.09 }),
      part(P.ico, '#fffaf2', { x: -0.12, y: 0.52, z: -0.06, sx: 0.08, sy: 0.05, sz: 0.08 }),
    ]),
  log: () =>
    merge([
      part(P.cyl, '#7c5634', { y: 0.17, sx: 0.3, sy: 0.95, sz: 0.3, rz: Math.PI / 2 }),
      part(P.cyl, '#e6cf9f', { x: 0.48, y: 0.17, sx: 0.24, sy: 0.02, sz: 0.24, rz: Math.PI / 2 }),
      part(P.ico, '#5e8a52', { x: 0.2, y: 0.36, sx: 0.2, sy: 0.12, sz: 0.2 }),
    ]),
  snowman: () =>
    merge([
      part(P.ico1, '#fbf6ee', { y: 0.3, sx: 0.7, sy: 0.62, sz: 0.7 }),
      part(P.ico1, '#fbf6ee', { y: 0.76, sx: 0.48, sy: 0.44, sz: 0.48 }),
      part(P.cone, '#ef8a3c', { y: 0.78, z: 0.26, sx: 0.08, sy: 0.2, sz: 0.08, rx: Math.PI / 2 }),
      part(P.cyl, '#2a1a12', { y: 1.02, sx: 0.3, sy: 0.04, sz: 0.3 }),
      part(P.cyl, '#2a1a12', { y: 1.12, sx: 0.2, sy: 0.2, sz: 0.2 }),
    ]),
  reed: () =>
    merge([
      part(P.cyl, '#8e9a5b', { y: 0.3, sx: 0.04, sy: 0.6, sz: 0.04 }),
      part(P.cyl, '#8e9a5b', { x: 0.12, y: 0.24, sx: 0.04, sy: 0.48, sz: 0.04, rz: -0.12 }),
      part(P.cyl, '#7c5634', { y: 0.64, sx: 0.08, sy: 0.18, sz: 0.08 }),
      part(P.cyl, '#7c5634', { x: 0.15, y: 0.52, sx: 0.08, sy: 0.16, sz: 0.08, rz: -0.12 }),
    ]),
  sign: () =>
    merge([
      part(P.cyl, '#7c5634', { y: 0.35, sx: 0.07, sy: 0.7, sz: 0.07 }),
      part(P.box, '#f1e4c6', { y: 0.66, sx: 0.6, sy: 0.26, sz: 0.05, rz: 0.06 }),
      part(P.box, '#5a3a28', { y: 0.66, z: 0.03, sx: 0.36, sy: 0.04, sz: 0.01, rz: 0.06 }),
    ]),
};
const KIND_NAMES = Object.keys(GEO);
const TREES = new Set(['pine', 'tree', 'blossom', 'snowpine']);
const CAP = 256;
// 树/花树/松/雪松不挡路（用户要求）；房子/风车/石头等保留碰撞
export const COLLIDE = { house: 0.95, windmill: 0.7, rock: 0.42, cactus: 0.3, snowman: 0.36, log: 0.45, lantern: 0.14, sign: 0.14 };

// 立牌按高度计算远景折叠和近景透明度，房屋保持实色并写入深度。
const PROP_H = { tree: 2.3, blossom: 2.3, pine: 2.7, snowpine: 2.7, house: 2.1, windmill: 3.3, bush: 1.1, cactus: 1.7, snowman: 1.6, mushroom: 0.9, log: 0.8, reed: 1.3, lantern: 1.5, sign: 1.4, rock: 0.9 };
export const TABLE = [
  [['tree', 2.8], ['pine', 1.3], ['bush', 1.6], ['flower', 3], ['flower2', 1.6], ['tuft', 2.6], ['rock', 1], ['lantern', 0.4], ['mushroom', 0.5]],
  [['pine', 4.2], ['tree', 2.4], ['bush', 1.4], ['mushroom', 1.8], ['rock', 0.8], ['log', 0.9], ['lantern', 0.25]],
  [['cactus', 2.8], ['rock', 1.6], ['dune', 2.4], ['tuft', 0.5]],
  [['snowpine', 4.2], ['drift', 2.6], ['rock', 0.6], ['snowman', 0.6], ['lantern', 0.2]],
  [['blossom', 4.2], ['flower', 2.4], ['flower2', 1.6], ['bush', 1], ['lantern', 0.5]],
  [['lantern', 0.9], ['sign', 0.7], ['tuft', 1.2], ['flower', 0.6]],
  [['reed', 3]],
];
export const DENSITY = [0.83, 0.9, 0.46, 0.62, 0.78, 0.2, 0.22];

// 每个 42 步方格只取一个大型建筑候选点，中心抖动 ±6 步。
// 相邻候选点最短 30 步，独立于地图块加载顺序，负坐标和折返时结果一致。
export function buildingAt(tx,tz,stop){
  const gx=Math.floor(tx/21),gz=Math.floor(tz/21);
  if(tx!==gx*21+7+Math.floor(hash2(gx,gz,SEED+81)*7) ||
     tz!==gz*21+7+Math.floor(hash2(gx,gz,SEED+82)*7))return null;
  const x=tx*TILE,z=tz*TILE;
  if(stop){
    for(const p of stop.landmarks)if((p.x-x)**2+(p.z-z)**2<28**2)return null;
    for(const p of stop.crane.trail)if((p.x-x)**2+(p.z-z)**2<10**2)return null;
  }
  return hash2(gx,gz,SEED+83)<.8?'house':'windmill';
}

// 沿用原来四个摆放位的二分插入顺序。随机比较器交给 Array.sort 时，
// 引擎优化前后调用次数可能不同，折返重建同一块地就会抽到另一种物件。
function propSlots(r) {
  const slots = [0, 1, 2, 3];
  for (let i = 1; i < slots.length; i++) {
    let lo = 0, hi = i;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (r() < .5) hi = mid;
      else lo = mid + 1;
    }
    for (let j = i; j > lo; j--) slots[j] = slots[j - 1];
    slots[lo] = i;
  }
  return slots;
}

function pick(table, r) {
  let total = 0;
  for (const t of table) total += t[1];
  let x = r() * total;
  for (const t of table) {
    x -= t[1];
    if (x <= 0) return t[0];
  }
  return table[0][0];
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const HALF = TILE / 2;
const TOP_Y = 0.015;

export class World {
  constructor(scene) {
    this.scene = scene;
    this.tiles = new Map();
    this.list = [];
    this.regions=[];this.local=null;
    this.explored = new Map(); // key -> biome（只记录展开过的纸片，供小地图使用）
    this.exploredCount = 0;
    this.night = 0;
    this.nightTarget = 0;
    // 地图探索距离和植被生成半径
    this.revealR = R_REVEAL;
    this.presentR = R_PRESENT;
    // 围墙那一圈不长立牌；领地位置每次不同，由 rogue 触发时写进来
    this.keepClear = null;

    this.page = makeSheet();
    scene.add(this.page);
    this.shade = [];
    this.page.name = 'page';

    // 立牌按种类合批，可遮挡视线的物件另备少量半透明实例。
    this.propMesh = {};
    this.faded = {};
    const pmat = paperMat();
    const crown=pmat.clone();crown.flatShading=false;
    for (const k of KIND_NAMES) {
      const cap = TREES.has(k) ? 480 : CAP;
      const geo=GEO[k]();
      const leaves=k==='tree'||k==='blossom'||k==='bush';
      if(leaves){
        const v=geo.attributes.position,n=geo.attributes.normal,t=new THREE.Vector3();
        for(let j=0;j<v.count;j++){
          if(v.getY(j)<.72&&k!=='bush')continue;
          t.fromBufferAttribute(v,j);t.y-=k==='bush'?.24:1.26;t.normalize();
          n.setXYZ(j,t.x*.75+n.getX(j)*.25,t.y*.75+.18+n.getY(j)*.25,t.z*.75+n.getZ(j)*.25);
        }
      }
      const im = new THREE.InstancedMesh(geo,leaves?crown:pmat,cap);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.count = 0;
      im.castShadow = true;
      im.receiveShadow = true;
      im.frustumCulled = false;
      scene.add(im);
      this.propMesh[k] = im;
      if (PROP_H[k] && k !== 'house') this.faded[k] = new FadedProps(scene, im);
    }
    this.propCount = new Array(KIND_NAMES.length).fill(0);
    this.kindIndex = Object.fromEntries(KIND_NAMES.map((k, i) => [k, i]));

    // 玩家放下的灯：光晕精灵
    this.glowTex = makeGlowTexture();
    this.glows = [];
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: this.glowTex, color: '#ffc45a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      sp.scale.set(4.2, 4.2, 1);
      sp.visible = false;
      scene.add(sp);
      this.glows.push(sp);
    }
    this.lastTileKey = null;
    this.scanTimer = 0;
  }

  static key(tx, tz) {
    return (tx + 32768) * 65536 + (tz + 32768);
  }

  // 仅新局重置世界。区域沿纸卷向北延伸，折返时依然用原来一侧的地貌和地标。
  register(s,zone){
    const i=s.index;
    const rec={stop:s,zone,border:s.start.z+10,color:new THREE.Color(['#94c878','#6fa68a','#f1ca80','#d1e5fc','#ffcade'][zone.biome]).lerp(_c.set(zone.accent),.29)};
    if(s.bridge)rec.color.set(i===1?'#86a98a':'#bfba7d');
    this.regions[i]=rec;
    if(!this.local||i===0)this.local=s;
    // 新解锁区域可能已在旧战场远景缓存中。只刷新边界以北的未进入地块。
    for(let j=this.list.length-1;j>=0;j--){
      const tile=this.list[j];
      if(tile.cz>rec.border)continue;
      this.tiles.delete(tile.key);this.list.splice(j,1);
    }
    this.scanTimer=0;
  }
  regionAt(z){
    const list=this.regions;
    for(let i=list.length-1;i>0;i--)if(list[i]&&z<=list[i].border)return list[i];
    return list[0]||list.find(Boolean);
  }
  locate(z){
    const reg=this.regionAt(z);
    if(!reg)return;
    const i=reg.stop.index;
    this.local=reg.stop;
    this.forceBiome=reg.zone.biome;
    const next=this.regions[i+1],prev=this.regions[i-1];
    const color=this.page.material.color.copy(reg.color);
    if(next && z-next.border<11)color.lerp(next.color,(11-z+next.border)/22);
    else if(prev && reg.border-z<11)color.lerp(prev.color,(11+z-reg.border)/22);
  }
  setZone(zone) {
    this.regions=[];this.local=null;
    this.forceBiome = zone?.biome ?? B.MEADOW;
    const colors = ['#94c878','#6fa68a','#f1ca80','#d1e5fc','#ffcade'];
    this.page.material.color.set(colors[this.forceBiome] || '#a6cc79');
    if (zone?.accent) this.page.material.color.lerp(_c.set(zone.accent), 0.29);
    this.clear();
    if (zone && zone.fog) {
      this.scene.fog.color.set(zone.fog);
      if (this.scene.background && this.scene.background.isColor) this.scene.background.set(zone.bg || zone.fog);
    }
    this.lastTileKey = null;
    this.scanTimer = 0;
  }

  clear() {
    this.tiles.clear();
    this.list.length = 0;
    this.explored.clear();
    this.exploredCount = 0;
    for (const k of KIND_NAMES) this.propMesh[k].count = 0;
    for (const k in this.faded) {
      this.faded[k].mesh.count = 0;
      this.faded[k].flush();
    }
  }

  /** 群系判定：气候噪声 + 河流 / 小径噪声带；进入肉鸽模式后由区域强制指定 */
  biomeAt(tx, tz) {
    const local=this.regionAt(tz*TILE);
    if(local)return local.zone.biome;
    if (this.forceBiome !== null && this.forceBiome !== undefined) return this.forceBiome;
    const d = Math.hypot(tx, tz);
    if (d > 3.2) {
      const r = fbm(tx * 0.05, tz * 0.05, SEED + 11, 2);
      if (Math.abs(r - 0.5) < 0.02) return B.RIVER;
      const p = fbm(tx * 0.062 + 50, tz * 0.062 - 20, SEED + 23, 2);
      if (Math.abs(p - 0.5) < 0.017) return B.PATH;
    }
    if (d < 2.6) return B.MEADOW;
    const n1 = fbm(tx * 0.045 + 9.1, tz * 0.045 + 3.7, SEED + 3, 2);
    const n2 = fbm(tx * 0.06 + 31.7, tz * 0.06 - 12.3, SEED + 5, 2);
    if (n1 < 0.4) return B.SNOW;
    if (n1 > 0.6) return B.DESERT;
    if (n2 < 0.44) return B.FOREST;
    if (n2 > 0.63) return B.BLOSSOM;
    return B.MEADOW;
  }

  spawnTile(tx, tz) {
    const biome = this.biomeAt(tx, tz);
    const r = rng(Math.floor(hash2(tx, tz, SEED + 99) * 4294967295));
    const t = {
      tx,
      tz,
      key: World.key(tx, tz),
      biome,
      cx: tx * TILE,
      cz: tz * TILE,
      p: 0,
      revealed: false,
      props: [],
      colliders: [],
      dist: 0,
    };
    const y = biome === B.RIVER ? -0.05 : 0;
    t.y = y;
    const d = Math.hypot(tx, tz);
    const stop=this.regionAt(t.cz)?.stop||this.stop;
    const building=biome<B.PATH && buildingAt(tx,tz,stop);
    if(building){
      t.props.push({kind:building,x:t.cx,z:t.cz,rot:0,s:1});
      t.colliders.push({x:t.cx,z:t.cz,r:COLLIDE[building]});
    }else if (d > 1.2 && r() < DENSITY[biome]) {
      const n = r() < 0.32 ? 2 : 1;
      const slots = propSlots(r);
      for (let i = 0; i < n; i++) {
        const kind = stop?.index===6 && biome===1 && r()<.44?'reed':pick(TABLE[biome], r);
        const sx = slots[i] % 2 === 0 ? -1 : 1;
        const sz = slots[i] < 2 ? -1 : 1;
        const jx = 0.14 + r() * 0.34;
        const jz = 0.14 + r() * 0.34;
        const s = 0.85 + r() * 0.4;
        // 探索区的实心摆件不能夹成死角，碰撞范围连同角色半径不跨越格边。
        // 只约束生成时的位置，树草、战场和玩家移动时的地貌都不受影响。
        const solid=stop && COLLIDE[kind];
        if(solid && t.colliders.length)continue;
        const limit=solid?Math.max(0,HALF-PLAYER.radius-solid*s-.04):HALF;
        const x=t.cx+sx*Math.min(limit,HALF*jx*1.25);
        const z=t.cz+sz*Math.min(limit,HALF*jz*1.25);
        // 场地围墙那一圈别长树/房子，不然立牌会插在墙上
        const kc = this.keepClear;
        if (kc && Math.abs(Math.hypot(x - kc.x, z - kc.z) - kc.r) < kc.w) continue;
        if (kc && PROP_H[kind] > 1 && r() < 0.64) continue;
        // 石碑周围给接近和离场留出空间。只筛掉硬障碍，地表与植被保持自然分布。
        const stele=stop?.stele;
        if(stele && COLLIDE[kind] && (x-stele.x)**2+(z-stele.z)**2<7.5**2)continue;
        t.props.push({ kind, x, z, rot: r() * Math.PI * 2, s });
        if (COLLIDE[kind]) t.colliders.push({ x, z, r: COLLIDE[kind] * s });
      }
    }
    this.tiles.set(t.key, t);
    this.list.push(t);
    return t;
  }

  /** 先由游戏按玩家位置定位并切换纸模，再生成 / 展开 / 折叠 / 回收地块。 */
  update(dt, px, pz, cam, boss) {
    dt = Math.min(dt, 0.05);
    const ptx = Math.round(px / TILE);
    const ptz = Math.round(pz / TILE);
    this.scanTimer -= dt;
    const moved = ptx !== this.lastTileKey?.x || ptz !== this.lastTileKey?.y;
    if (moved || this.scanTimer <= 0) {
      this.scanTimer = 0.3;
      this.lastTileKey = { x: ptx, y: ptz };
      const R = Math.ceil(this.presentR) + 1;
      const R2 = (this.presentR * TILE) ** 2;
      // 限流 + 近优先：按 |dz|/|dx| 升序环状迭代，保证玩家身边先补满；
      // 每次扫描最多 80 块（增量流式摊平尖峰，但不再饿死近处行）
      let spawned = 0;
      if (!this.order || this.order.length !== 2*R+1) {
        this.order = [0];
        for (let d = 1; d <= R; d++) this.order.push(d,-d);
      }
      const order = this.order;
      for (const dz of order) {
        for (const dx of order) {
          const tx = ptx + dx;
          const tz = ptz + dz;
          const k = World.key(tx, tz);
          if (this.tiles.has(k)) continue;
          const ddx = tx * TILE - px;
          const ddz = tz * TILE - pz;
          if (ddx * ddx + ddz * ddz > R2) continue;
          if (this.list.length >= MAX_TILES) continue;
          this.spawnTile(tx, tz);
          if (++spawned >= 80) break;
        }
        if (spawned >= 80) break;
      }
      if (spawned >= 80) this.scanTimer = 0;
    }

    const reveal2 = (this.revealR * TILE) ** 2;
    const hold2 = ((this.revealR + 1.1) * TILE) ** 2;
    const drop2 = ((this.presentR + .35) * TILE) ** 2;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const t = this.list[i];
      const ddx = t.cx - px;
      const ddz = t.cz - pz;
      const d2 = ddx * ddx + ddz * ddz;
      t.dist = Math.sqrt(d2);
      if (t.revealed) {
        if (d2 > hold2) t.revealed = false;
      } else if (d2 < reveal2) {
        t.revealed = true;
        if (!this.explored.has(t.key)) {
          this.explored.set(t.key, t.biome);
          this.exploredCount++;
        }
      }
      // 远处的树叶在雾中淡入，地面本身始终固定。
      t.p = clamp((this.presentR*TILE-1-t.dist)/4,0,1);
      if (d2 > drop2) {
        this.tiles.delete(t.key);
        this.list[i] = this.list[this.list.length - 1];
        this.list.pop();
      }
    }

    // 写实例矩阵（每帧全量重写：实测 ~1ms，稳定槽位方案在真机/部分驱动上不渲染，回退保正确性）
    const counts = this.propCount.fill(0);
    for (const k in this.faded) this.faded[k].mesh.count = 0;
    this.shade.length = 0;
    for (const t of this.list) {
      if (cam && cam.aspect < .78 && Math.abs(t.cx-px) > 12 && t.cz > pz-9) continue;
      const pp = t.p;
      if (pp > 0.03 && t.props.length) {
        const sy = pp;
        const sxz = 0.72 + 0.28 * Math.min(pp, 1);
        for (const pr of t.props) {
          if(pr.kind==='house')pr.visible=false;
          if(this.reserved(pr))continue;
          const ki = this.kindIndex[pr.kind];
          const pi = counts[ki];
          const cap = this.propMesh[pr.kind].instanceMatrix.count;
          if (pi >= cap) continue;
          if(pr.kind==='house')pr.visible=true;
          _p.set(pr.x, t.y + TOP_Y, pr.z);
          const paper = this.paperProps?.[pr.kind];
          const faded = this.faded[pr.kind];
          const h = PROP_H[pr.kind] || 0;
          const alpha = faded ? propOpacity(pr.x, pr.z, (paper?.height || h) * pr.s, px, pz, cam, boss) : 1;
          // 路灯、路牌、房屋等高立牌只在远景翻折。矮小地物保持原来的朝向。
          const tilt = h > 1 ? propTilt((pr.x - px) ** 2 + (pr.z - pz) ** 2, this.revealR * TILE) : 0;
          if (h >= .8 && pp > .35 && t.dist < 15) this.shade.push(pr);
          _e.set(tilt, paper ? Math.sin(pr.rot)*.38 : pr.rot, 0);
          _q.setFromEuler(_e);
          if (tilt) _s.setScalar(pp * pr.s);
          else _s.set(sxz * pr.s, sy * pr.s, sxz * pr.s);
          _m.compose(_p, _q, _s);
          if (alpha < 1 && faded.add(_m, alpha)) continue;
          counts[ki] = pi + 1;
          this.propMesh[pr.kind].setMatrixAt(pi, _m);
        }
      }
    }
    for (let k = 0; k < KIND_NAMES.length; k++) {
      const im = this.propMesh[KIND_NAMES[k]];
      this.faded[KIND_NAMES[k]]?.flush();
      im.count = counts[k];
      if (!im.count) continue;
      im.instanceMatrix.clearUpdateRanges();
      im.instanceMatrix.addUpdateRange(0, im.count * 16);
      im.instanceMatrix.needsUpdate = true;
    }
    moveSheet(this.page,px,pz);

    // 昼夜
    this.night += (this.nightTarget - this.night) * (1 - Math.exp(-3 * dt));
  }

  /** 圆形碰撞：把 pos 推出立牌；返回被推时的法线（用于正面顶住时贴边滑行） */
  reserved(p) {
    const k=this.keepClear;
    if(k && Math.abs(Math.hypot(p.x-k.x,p.z-k.z)-k.r)<k.w)return true;
    const s=this.regionAt(p.z)?.stop||this.stop;
    if(!s)return false;
    // 只给地图上固定的交互点留出落脚处。移动和切换追踪目标不会改变沿途树石。
    if(s.bridge){
      if(inWater(s,p.z,1.9) || s.bridge.lamps?.some(l=>Math.hypot(p.x-l.x,p.z-l.z)<3)||
         s.tasks?.some(a=>Math.hypot(p.x-(a.post||a).x,p.z-(a.post||a).z)<4))return true;
      if(Math.abs(p.z-s.stele.z+15)<10 && Math.abs(p.x-s.stele.x)<3.5)return true;
      if(s.gate && Math.abs(p.z-s.gate.z+1.5)<5 && Math.abs(p.x-s.gate.x)<6)return true;
      if(s.secret && Math.hypot(p.x-s.secret.x,p.z-s.secret.z)<2)return true;
      if(Math.abs(p.z-s.bridge.z)<4 && Math.abs(p.x-s.bridge.x)<10)return true;
      if(Math.abs(p.z-s.start.z+3)<5 && Math.abs(p.x-s.start.x)<5)return true;
      if(Math.abs(p.z-s.stele.z)<5 && Math.abs(p.x-s.stele.x)<5)return true;
      const path=this.meadowPath;
      if(path && p.z<path[0].z && p.z>path[path.length-1].z){
        // 按两端固定的路标插值，回头时花草、碰撞与道路仍在原处。
        for(let i=1;i<path.length;i++){
          const a=path[i-1],b=path[i];
          if(p.z<b.z)continue;
          if(Math.abs(p.x-a.x-(b.x-a.x)*(p.z-a.z)/(b.z-a.z))<1.5)return true;
          break;
        }
      }
    }
    return (p.x-s.start.x)**2+(p.z-s.start.z)**2<3.24 ||
      (p.x-s.stele.x)**2+(p.z-s.stele.z)**2<9 ||
      (s.letter && (p.x-s.letter.x)**2+(p.z-s.letter.z)**2<5) ||
      (s.shop && (p.x-s.shop.x)**2+(p.z-s.shop.z)**2<5) ||
      (Math.abs(p.x-s.ford.x)<5.1 && Math.abs(p.z-s.ford.z)<6.9) ||
      (p.x-s.shrine.x)**2+(p.z-s.shrine.z)**2<6 ||
      (p.x-s.npc.x)**2+(p.z-s.npc.z)**2<5 ||
      ((p.x-s.terrain.x)/6)**2+((p.z-s.terrain.z)/4)**2<1;
  }

  resolve(pos, radius, out) {
    const tx0 = Math.round(pos.x / TILE);
    const tz0 = Math.round(pos.z / TILE);
    let pushed = false;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const t = this.tiles.get(World.key(tx0 + dx, tz0 + dz));
        if (!t || !t.colliders.length || t.p < 0.5) continue;
        for (const c of t.colliders) {
          if(this.reserved(c)) continue;
          const ddx = pos.x - c.x;
          const ddz = pos.z - c.z;
          const rr = c.r + radius;
          const d2 = ddx * ddx + ddz * ddz;
          if (d2 < rr * rr && d2 > 1e-6) {
            const d = Math.sqrt(d2);
            const nx = ddx / d;
            const nz = ddz / d;
            pos.x = c.x + nx * rr;
            pos.z = c.z + nz * rr;
            pushed = true;
            if (out) {
              out.nx = nx;
              out.nz = nz;
            }
          }
        }
      }
    }
    return pushed;
  }

  biomeNameAt(x, z) {
    const t = this.tiles.get(World.key(Math.round(x / TILE), Math.round(z / TILE)));
    return t ? BIOMES[t.biome].name : '未知';
  }

  setGlows(list, time) {
    for (let i = 0; i < this.glows.length; i++) {
      const sp = this.glows[i];
      const l = list[i];
      if (!l) {
        sp.visible = false;
        continue;
      }
      sp.visible = true;
      sp.position.set(l.x, 0.75, l.z);
      const flick = 1 + Math.sin(time * 9 + i * 2.1) * 0.04 + Math.sin(time * 23 + i) * 0.02;
      sp.material.opacity = (0.4 + this.night * 0.38) * flick;
      sp.scale.set(5.0 * flick, 5.0 * flick, 1);
    }
  }

  /** 纸片当前是否已展开（敌人出生 / 特效用） */
  isRevealed(x, z) {
    const t = this.tiles.get(World.key(Math.round(x / TILE), Math.round(z / TILE)));
    return !!t && t.revealed;
  }
}

export { clamp };





