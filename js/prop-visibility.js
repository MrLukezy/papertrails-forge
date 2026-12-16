import * as THREE from 'three';
import { clamp } from './util.js';

// 只在探索圈外沿绕底边折下，折返时沿原轨迹立起。
export function propTilt(d2, radius) {
  const start = radius - 4.5;
  return -Math.PI * .49 * THREE.MathUtils.smoothstep(d2, start * start, radius * radius);
}

// 把角色到镜头的视线截到物件顶部，兼顾低机位下较远的遮挡。
function opacityAt(x, z, h, px, pz, eye) {
  const dx = x - px, dz = z - pz;
  const radius = Math.min(1.48, .5 + .32 * h);
  let d2 = dx * dx + dz * dz;
  if (d2 > 144) return 1;
  if (eye && h > .65) {
    const vx = eye.x - px, vz = eye.z - pz;
    const end = clamp((h - .65) / Math.max(.1, eye.y - .65), 0, 1);
    const t = clamp((dx * vx + dz * vz) / Math.max(.01, vx * vx + vz * vz), 0, end);
    d2 = (dx - vx * t) ** 2 + (dz - vz * t) ** 2;
  }
  return .36 + .64 * THREE.MathUtils.smoothstep(d2, radius * radius * .65, (radius + 1.15) ** 2);
}

export function propOpacity(x, z, height, px, pz, camera, boss) {
  const eye = camera?.position;
  const alpha = opacityAt(x, z, height, px, pz, eye);
  return boss && !boss.dead ? Math.min(alpha, opacityAt(x, z, height, boss.x, boss.z, eye)) : alpha;
}

// 复用纸张纹理、昼夜色调和原材质的纸纤维。先裁掉图集空白，再叠加每个物件的透明度。
const materials = new WeakMap();
function translucent(source) {
  if (materials.has(source)) return materials.get(source);
  const mat = source.clone();
  mat.color = source.color;
  mat.transparent = true;
  mat.depthWrite = false;
  mat.forceSinglePass = true;
  mat.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer);
    shader.vertexShader = 'attribute float propAlpha; varying float vPropAlpha;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPropAlpha = propAlpha;');
    shader.fragmentShader = 'varying float vPropAlpha;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= vPropAlpha;\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => source.customProgramCacheKey() + '-prop-alpha';
  materials.set(source, mat);
  return mat;
}

// 固定布景与散布的实例共用同一份透明材质。
export function setCardOpacity(mesh, source, opacity) {
  if (opacity >= 1) {
    mesh.material = source;
    return;
  }
  const geo = mesh.geometry;
  let attr = geo.attributes.propAlpha;
  if (!attr) {
    attr = new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count), 1);
    geo.setAttribute('propAlpha', attr);
  }
  attr.array.fill(opacity);
  attr.needsUpdate = true;
  mesh.material = translucent(source);
}

// 仅近处半透明物件另行合批，每种最多多一次绘制。
export class FadedProps {
  constructor(scene, source) {
    this.source = source;
    const capacity = 64;
    this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
    const mesh = this.mesh = new THREE.InstancedMesh(source.geometry, source.material, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = mesh.visible = false;
    mesh.receiveShadow = true;
    mesh.count = 0;
    scene.add(mesh);
  }

  add(matrix, opacity) {
    const m = this.mesh;
    if (m.count >= this.alpha.count) return false;
    if (!m.count) {
      // 初灯纸片与后续地块的立体模型可能在同一局内多次切换。
      m.geometry = this.source.geometry;
      if (m.geometry.attributes.propAlpha !== this.alpha) m.geometry.setAttribute('propAlpha', this.alpha);
      m.material = translucent(this.source.material);
    }
    this.alpha.setX(m.count, opacity);
    m.setMatrixAt(m.count++, matrix);
    return true;
  }

  flush() {
    const m = this.mesh;
    m.visible = m.count > 0;
    if (!m.visible) return;
    this.alpha.needsUpdate = true;
    m.instanceMatrix.clearUpdateRanges();
    m.instanceMatrix.addUpdateRange(0, m.count * 16);
    m.instanceMatrix.needsUpdate = true;
  }
}
