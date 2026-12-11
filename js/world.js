// 无限纸世界：按玩家位置生成/回收纸片，靠近时「翻面 + 立牌弹起」
import * as THREE from 'three';
import { TILE, R_REVEAL, R_PRESENT, MAX_TILES, SEED } from './config.js';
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
const KRAFT = '#b98a5e';
const SIDE = '#efe0c2';

// ---------- 立牌零件 ----------
const GEO = {
  tree: () =>
    merge([
      part(P.taper, '#7c5634', { y: 0.36, sx: 0.24, sy: 0.72, sz: 0.24 }),
      part(P.ico1, '#4f6b4a', { y: 1.15, sx: 1.3, sy: 1.2, sz: 1.3 }),
      part(P.ico, '#67965a', { y: 1.62, x: 0.22, sx: 0.72, sy: 0.6, sz: 0.72 }),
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
      part(P.ico, '#4f6b4a', { y: 0.3, x: 0.3, z: 0.12, sx: 0.5, sy: 0.42, sz: 0.5 }),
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
const KIND_CAP = { flower: 1100, flower2: 1100, tuft: 1100 };
const CAP = 900;
// 树/花树/松/雪松不挡路（用户要求）；房子/风车/石头等保留碰撞
const COLLIDE = { house: 0.95, windmill: 0.7, rock: 0.42, cactus: 0.3, snowman: 0.36, log: 0.45, lantern: 0.14, sign: 0.14 };

// 立牌高度 / 冠幅：用来判断「这棵树是否挡住相机到玩家/怪物的视线」，挡住就变半透明
const PROP_H = { tree: 2.3, blossom: 2.3, pine: 2.7, snowpine: 2.7, house: 2.1, windmill: 3.3, bush: 1.1, cactus: 1.7, snowman: 1.6, mushroom: 0.9, log: 0.8, reed: 1.3, lantern: 1.5, sign: 1.4, rock: 0.9 };
const PROP_R = { tree: 1.15, blossom: 1.15, pine: 1.0, snowpine: 1.0, house: 1.3, windmill: 1.1, bush: 0.9, cactus: 0.55, snowman: 0.65, mushroom: 0.5, log: 0.85, reed: 0.5, lantern: 0.35, sign: 0.35, rock: 0.7 };

// 立牌专用材质：逐实例透明度（instanceAlpha）+ alphaHash 随机透明，
// 不需要排序就能让挡路的树半透明露出后面的子弹，且不影响共享的纸材质。
let _propMat = null;
function propMat() {
  if (_propMat) return _propMat;
  _propMat = paperMat().clone();
  _propMat.alphaHash = true;
  _propMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float instanceAlpha;\nvarying float vInstanceAlpha;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInstanceAlpha = instanceAlpha;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vInstanceAlpha;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vInstanceAlpha;');
  };
  return _propMat;
}

const TABLE = [
  [['tree', 2.2], ['bush', 1.6], ['flower', 3], ['flower2', 1.6], ['tuft', 2.6], ['rock', 1], ['house', 0.05], ['windmill', 0.04], ['lantern', 0.4], ['mushroom', 0.5]],
  [['pine', 4.2], ['tree', 2.4], ['bush', 1.4], ['mushroom', 1.8], ['rock', 0.8], ['log', 0.9], ['lantern', 0.25]],
  [['cactus', 2.8], ['rock', 1.6], ['dune', 2.4], ['tuft', 0.5], ['house', 0.04]],
  [['snowpine', 4.2], ['drift', 2.6], ['rock', 0.6], ['snowman', 0.6], ['house', 0.05], ['lantern', 0.2]],
  [['blossom', 4.2], ['flower', 2.4], ['flower2', 1.6], ['bush', 1], ['lantern', 0.5]],
  [['lantern', 0.9], ['sign', 0.7], ['tuft', 1.2], ['flower', 0.6]],
  [['reed', 3]],
];
const DENSITY = [0.62, 0.9, 0.46, 0.62, 0.78, 0.2, 0.22];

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

/** 纸片：上表面群系色，下表面牛皮纸色，侧面奶油色 */
function slabGeometry(topHex) {
  const g = new THREE.BoxGeometry(TILE * 0.955, 0.07, TILE * 0.955).toNonIndexed();
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const top = new THREE.Color(topHex);
  const bot = new THREE.Color(KRAFT);
  const side = new THREE.Color(SIDE);
  for (let i = 0; i < n; i++) {
    const ny = g.attributes.normal.getY(i);
    const c = ny > 0.5 ? top : ny < -0.5 ? bot : side;
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const HALF = TILE / 2;
const TOP_Y = 0.07;

export class World {
  constructor(scene) {
    this.scene = scene;
    this.tiles = new Map();
    this.list = [];
    this.explored = new Map(); // key -> biome（只记录展开过的纸片，供小地图使用）
    this.exploredCount = 0;
    this.night = 0;
    this.nightTarget = 0;
    // 翻牌半径：竖屏时由 game.resize 调大，保证画面边缘不是没翻开的纸
    this.revealR = R_REVEAL;
    this.presentR = R_PRESENT;
    this.onPop = null;
    // 围墙那一圈不长立牌；领地位置每次不同，由 rogue 触发时写进来
    this.keepClear = null;

    // 桌面（纸页）
    const pageTex = paperMat().map;
    const page = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshLambertMaterial({ color: '#2b1c12', map: pageTex })
    );
    page.rotation.x = -Math.PI / 2;
    page.receiveShadow = true;
    page.name = 'page';
    this.page = page;
    scene.add(page);

    // 纸片：每个群系一个 InstancedMesh
    this.tileMesh = BIOMES.map((b) => {
      const im = new THREE.InstancedMesh(slabGeometry(b.color), paperMat(), MAX_TILES);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.setColorAt(0, _c.set('#ffffff'));
      im.count = 0;
      // 纸片只接收阴影不投影：阴影 pass 几何量减半，翻面投影差异极小
      im.castShadow = false;
      im.receiveShadow = true;
      im.frustumCulled = false;
      scene.add(im);
      return im;
    });

    // 立牌：每种一个 InstancedMesh，带逐实例透明度（挡路变半透明）
    this.propMesh = {};
    this.propAlpha = {};
    const pmat = propMat();
    for (const k of KIND_NAMES) {
      const cap = KIND_CAP[k] || CAP;
      const im = new THREE.InstancedMesh(GEO[k](), pmat, cap);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const alpha = new Float32Array(cap).fill(1);
      const attr = new THREE.InstancedBufferAttribute(alpha, 1);
      attr.setUsage(THREE.DynamicDrawUsage);
      im.geometry.setAttribute('instanceAlpha', attr);
      im.count = 0;
      im.castShadow = true;
      im.receiveShadow = true;
      im.frustumCulled = false;
      scene.add(im);
      this.propMesh[k] = im;
      this.propAlpha[k] = { alpha, attr };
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

  /** 切到一个区域：锁定群系、清掉旧纸片，让新群系从当前位置重新长出来。 */
  setZone(zone) {
    this.forceBiome = zone && zone.biome !== undefined ? zone.biome : null;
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
    for (const im of this.tileMesh) im.count = 0;
    for (const k of KIND_NAMES) this.propMesh[k].count = 0;
  }

  /** 群系判定：气候噪声 + 河流 / 小径噪声带；进入肉鸽模式后由区域强制指定 */
  biomeAt(tx, tz) {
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
      f: 0,
      fv: 0,
      p: 0,
      pv: 0,
      revealed: false,
      axis: r() < 0.5 ? 0 : 1,
      tint: 0.9 + r() * 0.1,
      props: [],
      colliders: [],
      dist: 0,
    };
    const y = biome === B.RIVER ? -0.05 : 0;
    t.y = y;
    const d = Math.hypot(tx, tz);
    if (d > 1.2 && r() < DENSITY[biome]) {
      const n = r() < 0.32 ? 2 : 1;
      const slots = [0, 1, 2, 3].sort(() => r() - 0.5);
      for (let i = 0; i < n; i++) {
        const kind = pick(TABLE[biome], r);
        const sx = slots[i] % 2 === 0 ? -1 : 1;
        const sz = slots[i] < 2 ? -1 : 1;
        const big = kind === 'house' || kind === 'windmill';
        const jx = big ? 0 : 0.14 + r() * 0.34;
        const jz = big ? 0 : 0.14 + r() * 0.34;
        const x = t.cx + sx * HALF * jx * 1.25;
        const z = t.cz + sz * HALF * jz * 1.25;
        const s = 0.85 + r() * 0.4;
        // 场地围墙那一圈别长树/房子，不然立牌会插在墙上
        const kc = this.keepClear;
        if (kc && Math.abs(Math.hypot(x - kc.x, z - kc.z) - kc.r) < kc.w) continue;
        t.props.push({ kind, x, z, rot: big ? (r() < 0.5 ? 0 : Math.PI / 2) : r() * Math.PI * 2, s });
        if (COLLIDE[kind]) t.colliders.push({ x, z, r: COLLIDE[kind] * s });
      }
    }
    this.tiles.set(t.key, t);
    this.list.push(t);
    return t;
  }

  /** 每帧更新：生成 / 展开 / 折叠 / 回收 */
  update(dt, px, pz, cam, boss) {
    dt = Math.min(dt, 0.05);
    // 视线遮挡淡出：相机→玩家 / 相机→Boss 两条射线，挡在中间的立牌变半透明
    const fades = [];
    if (cam) {
      const C = cam.position;
      const add = (tx, ty, tz) => {
        const dx = tx - C.x;
        const dy = ty - C.y;
        const dz = tz - C.z;
        const len = Math.hypot(dx, dy, dz) || 1;
        fades.push({ cx: C.x, cy: C.y, cz: C.z, dx: dx / len, dy: dy / len, dz: dz / len, len });
      };
      add(px, 0.7, pz);
      if (boss && !boss.dead) add(boss.x, (boss.y || 0) + 1, boss.z);
    }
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
      const order = [];
      for (let d = 0; d <= R; d++) { order.push(d); if (d) order.push(-d); }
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
    }

    const reveal2 = (this.revealR * TILE) ** 2;
    const hold2 = ((this.revealR + 1.1) * TILE) ** 2;
    const drop2 = ((this.presentR + 1.6) * TILE) ** 2;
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
          if (this.onPop && t.props.length) this.onPop(t);
        }
      }
      // 弹簧：翻面（临界阻尼）+ 立牌弹起（欠阻尼，带回弹）
      const ft = t.revealed ? 1 : 0;
      t.fv += (95 * (ft - t.f) - 17 * t.fv) * dt;
      t.f += t.fv * dt;
      if (t.f < 0) {
        t.f = 0;
        t.fv = 0;
      }
      const pt = t.revealed && t.f > 0.72 ? 1 : 0;
      t.pv += (62 * (pt - t.p) - 5.2 * t.pv) * dt;
      t.p += t.pv * dt;
      if (t.p < 0) {
        t.p = 0;
        t.pv = 0;
      }
      if (!t.revealed && d2 > drop2 && t.f < 0.03) {
        this.tiles.delete(t.key);
        this.list[i] = this.list[this.list.length - 1];
        this.list.pop();
      }
    }

    // 写实例矩阵（每帧全量重写：实测 ~1ms，稳定槽位方案在真机/部分驱动上不渲染，回退保正确性）
    const counts = this.propCount.fill(0);
    const tc = new Array(BIOMES.length).fill(0);
    for (const t of this.list) {
      const ang = (1 - Math.min(t.f, 1)) * Math.PI;
      const lift = Math.sin(ang) * HALF * 0.96;
      if (t.axis === 0) _e.set(ang, 0, 0);
      else _e.set(0, 0, ang);
      _q.setFromEuler(_e);
      _p.set(t.cx, t.y + TOP_Y * 0.5 + lift, t.cz);
      _s.set(1, 1, 1);
      _m.compose(_p, _q, _s);
      const im = this.tileMesh[t.biome];
      const idx = tc[t.biome]++;
      if (idx < MAX_TILES) {
        im.setMatrixAt(idx, _m);
        im.setColorAt(idx, _c.setScalar(t.tint));
      }
      const pp = t.p;
      if (pp > 0.03 && t.props.length) {
        const sy = pp;
        const sxz = 0.72 + 0.28 * Math.min(pp, 1);
        _e.set(0, 0, 0);
        for (const pr of t.props) {
          const ki = this.kindIndex[pr.kind];
          const pi = counts[ki];
          const cap = this.propMesh[pr.kind].instanceMatrix.count;
          if (pi >= cap) continue;
          counts[ki] = pi + 1;
          _e.set(0, pr.rot, 0);
          _q.setFromEuler(_e);
          _p.set(pr.x, t.y + TOP_Y, pr.z);
          _s.set(sxz * pr.s, sy * pr.s, sxz * pr.s);
          _m.compose(_p, _q, _s);
          this.propMesh[pr.kind].setMatrixAt(pi, _m);
          // 挡在相机→玩家/Boss 视线上的高立牌 → 半透明露出后面的子弹
          let a = 1;
          const h = (PROP_H[pr.kind] || 0.5) * pr.s * sy;
          if (h > 0.7 && fades.length) {
            const r = (PROP_R[pr.kind] || 0.4) * pr.s * sxz;
            const by = t.y + TOP_Y;
            for (const f of fades) {
              const vx = pr.x - f.cx;
              const vy = by - f.cy;
              const vz = pr.z - f.cz;
              const tp = vx * f.dx + vy * f.dy + vz * f.dz;
              if (tp > 0.3 && tp < f.len) {
                const qx = vx - f.dx * tp;
                const qy = vy - f.dy * tp;
                const qz = vz - f.dz * tp;
                const perp = Math.hypot(qx, qy, qz);
                const rayY = f.cy + f.dy * tp;
                if (rayY < h + 0.2 && perp < r + 1.2) {
                  const k = clamp((perp - r * 0.4) / (r * 0.8 + 1.2), 0, 1);
                  a = Math.min(a, 0.1 + 0.9 * k);
                }
              }
            }
            // 玩家身边一圈、且更靠相机的高立牌也淡出，保证近战视野干净
            const hd = Math.hypot(pr.x - px, pr.z - pz);
            const f0 = fades[0];
            if (hd < 3.6 && f0) {
              const tp0 = (pr.x - f0.cx) * f0.dx + (pr.z - f0.cz) * f0.dz;
              if (tp0 < f0.len) a = Math.min(a, 0.15 + 0.85 * (hd / 3.6));
            }
          }
          this.propAlpha[pr.kind].alpha[pi] = a;
        }
      }
    }
    for (let b = 0; b < BIOMES.length; b++) {
      const im = this.tileMesh[b];
      im.count = Math.min(tc[b], MAX_TILES);
      im.instanceMatrix.clearUpdateRanges();
      im.instanceMatrix.addUpdateRange(0, im.count * 16);
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) {
        im.instanceColor.clearUpdateRanges();
        im.instanceColor.addUpdateRange(0, im.count * 3);
        im.instanceColor.needsUpdate = true;
      }
    }
    for (let k = 0; k < KIND_NAMES.length; k++) {
      const im = this.propMesh[KIND_NAMES[k]];
      im.count = counts[k];
      im.instanceMatrix.clearUpdateRanges();
      im.instanceMatrix.addUpdateRange(0, im.count * 16);
      im.instanceMatrix.needsUpdate = true;
      const al = this.propAlpha[KIND_NAMES[k]].attr;
      al.clearUpdateRanges();
      al.addUpdateRange(0, im.count);
      al.needsUpdate = true;
    }
    this.page.position.set(px, 0, pz);

    // 昼夜
    this.night += (this.nightTarget - this.night) * (1 - Math.exp(-3 * dt));
  }

  /** 圆形碰撞：把 pos 推出立牌；返回被推时的法线（用于正面顶住时贴边滑行） */
  resolve(pos, radius, out) {
    const tx0 = Math.round(pos.x / TILE);
    const tz0 = Math.round(pos.z / TILE);
    let pushed = false;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const t = this.tiles.get(World.key(tx0 + dx, tz0 + dz));
        if (!t || !t.colliders.length || t.p < 0.5) continue;
        for (const c of t.colliders) {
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





