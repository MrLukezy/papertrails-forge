// 纸艺几何工具：带顶点色的低模零件 + 合并 + 纸纹材质
import * as THREE from 'three';
import { rng, TAU } from './util.js';

const _c = new THREE.Color();

/** 基础几何体（单位尺寸，按 sx/sy/sz 缩放成实际大小） */
export const P = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
  taper: new THREE.CylinderGeometry(0.2, 0.5, 1, 7), // 上窄下宽
  cone: new THREE.ConeGeometry(0.5, 1, 7),
  cone4: new THREE.ConeGeometry(0.5, 1, 4),
  ico: new THREE.IcosahedronGeometry(0.5, 0),
  ico1: new THREE.IcosahedronGeometry(0.5, 1),
  dodeca: new THREE.DodecahedronGeometry(0.5, 0),
  dome: new THREE.SphereGeometry(0.5, 8, 4, 0, TAU, 0, Math.PI / 2),
};

/** 给几何体写入统一顶点色（返回非索引副本） */
export function paint(geom, hex) {
  const g = geom.index ? geom.toNonIndexed() : geom.clone();
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  _c.set(hex);
  for (let i = 0; i < n; i++) {
    col[i * 3] = _c.r;
    col[i * 3 + 1] = _c.g;
    col[i * 3 + 2] = _c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** 上色 + 变换后的零件 */
export function part(geom, hex, o = {}) {
  const g = paint(geom, hex);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)),
    new THREE.Vector3(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1)
  );
  g.applyMatrix4(m);
  return g;
}

/** XZ 平面上的凸多边形薄片（法线朝上） */
export function poly(points, hex, y = 0) {
  const pos = [];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[0];
    const b = points[i];
    const c = points[i + 1];
    pos.push(a[0], y, a[1], c[0], y, c[1], b[0], y, b[1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  return paint(g, hex);
}

/** 合并多个带顶点色的零件为一个几何体 */
export function merge(parts) {
  let total = 0;
  for (const p of parts) total += p.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let o = 0;
  for (const p of parts) {
    const n = p.attributes.position.count;
    pos.set(p.attributes.position.array, o * 3);
    nor.set(p.attributes.normal.array, o * 3);
    col.set(p.attributes.color.array, o * 3);
    for (let i = 0; i < n; i++) {
      const k = (o + i) * 3;
      uv[(o + i) * 2] = (pos[k] + pos[k + 2]) * 0.55;
      uv[(o + i) * 2 + 1] = (pos[k + 1] + pos[k + 2] * 0.35) * 0.55;
    }
    o += n;
    p.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}

/** 纸纹：细颗粒 + 纤维 */
export function makeGrainTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const r = rng(7);
  for (let i = 0; i < size * size; i++) {
    const v = 228 + Math.floor(r() * 27);
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.globalAlpha = 0.07;
  ctx.strokeStyle = '#5a3a28';
  ctx.lineWidth = 1;
  for (let i = 0; i < 260; i++) {
    const x = r() * size;
    const y = r() * size;
    const a = r() * TAU;
    const l = 4 + r() * 14;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 柔光圆斑（灯柱光晕 / 粒子用） */
export function makeGlowTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let _paper = null;
let _paper2 = null;

/** 纸材质（单面 / 双面），按需创建 */
export function paperMat(doubleSide = false) {
  if (doubleSide) {
    if (!_paper2) {
      _paper2 = new THREE.MeshLambertMaterial({
        vertexColors: true,
        flatShading: true,
        map: _paper.map,
        side: THREE.DoubleSide,
      });
    }
    return _paper2;
  }
  if (!_paper) {
    _paper = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, map: makeGrainTexture() });
  }
  return _paper;
}

/** 受击闪白材质 */
export const flashMat = new THREE.MeshBasicMaterial({ color: '#fffaf2' });
