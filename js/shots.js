// 自动攻击的纸钉：玩家不需要瞄准，系统朝最近的墨怪发射。
// 弹数 / 穿透 / 追踪 / 爆裂 / 暴击 / 减速都由 upgrades.js 的数值驱动。

import * as THREE from 'three';
import { P, part, merge, paperMat } from './geo.js';
import { TAU, clamp } from './util.js';

const MAX = 120;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

function dartGeometry() {
  return merge([
    part(P.box, '#fbf6ea', { z: 0.16, sx: 0.07, sy: 0.03, sz: 0.42 }),
    part(P.box, '#e8d3ac', { z: -0.12, sx: 0.12, sy: 0.02, sz: 0.16 }),
    part(P.box, '#c8552a', { z: 0.34, sx: 0.05, sy: 0.02, sz: 0.06 }),
  ]);
}

export class Shots {
  constructor(scene) {
    this.scene = scene;
    this.geo = dartGeometry();
    this.mat = paperMat();
    // 实例化：全部纸钉 1 个 drawcall（含阴影 pass），替代逐发 Mesh
    this.im = new THREE.InstancedMesh(this.geo, this.mat, MAX);
    this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.im.count = 0;
    this.im.castShadow = true;
    this.im.frustumCulled = false;
    scene.add(this.im);
    this.list = [];
    this.free = [];
    this.fired = 0;
    this.hits = 0;
  }

  /** 朝 (dx,dz) 方向打出一组纸钉；角度 fan 由 count 决定。 */
  fire(x, z, dx, dz, stats, game) {
    const base = Math.atan2(dx, dz);
    const n = Math.max(1, Math.round(stats.count));
    for (let i = 0; i < n; i++) {
      if (this.list.length >= MAX) break;
      const off = n === 1 ? 0 : (i - (n - 1) / 2) * stats.spread;
      const a = base + off;
      const s = this.free.pop() || { hit: [] };
      s.hit.length = 0;
      s.x = x; s.z = z; s.a = a;
      s.vx = Math.sin(a) * stats.shotSpeed;
      s.vz = Math.cos(a) * stats.shotSpeed;
      s.life = 1.5;
      s.dmg = stats.dmg;
      s.pierce = stats.pierce;
      s.homing = stats.homing;
      s.explode = stats.explode;
      s.crit = Math.random() < stats.crit;
      s.critMul = stats.critMul;
      s.slow = stats.slow;
      s.game = game;
      this.list.push(s);
      this.fired++;
    }
  }

  update(dt, game) {
    const enemies = game.enemies;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      s.life -= dt;
      // 追踪：朝最近的墨怪慢慢转向
      if (s.homing > 0) {
        let best = null;
        let bd = 1e9;
        for (const e of enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - s.x, e.z - s.z);
          if (d < bd && d < 9) { bd = d; best = e; }
        }
        if (best) {
          const want = Math.atan2(best.x - s.x, best.z - s.z);
          const cur = Math.atan2(s.vx, s.vz);
          let diff = ((want - cur + Math.PI) % TAU + TAU) % TAU - Math.PI;
          const turn = clamp(diff, -s.homing * dt, s.homing * dt);
          const a = cur + turn;
          const sp = Math.hypot(s.vx, s.vz);
          s.vx = Math.sin(a) * sp;
          s.vz = Math.cos(a) * sp;
          s.a = a;
        }
      }
      s.x += s.vx * dt;
      s.z += s.vz * dt;

      // 命中判定
      for (const e of enemies) {
        if (e.dead || s.hit.includes(e.id)) continue;
        const rr = e.r + 0.22;
        if (Math.abs(e.x - s.x) > rr + 0.5 || Math.abs(e.z - s.z) > rr + 0.5) continue;
        if (Math.hypot(e.x - s.x, e.z - s.z) > rr) continue;
        s.hit.push(e.id);
        this.hits++;
        const dmg = s.crit ? s.dmg * s.critMul : s.dmg;
        const ux = s.vx / (Math.hypot(s.vx, s.vz) || 1);
        const uz = s.vz / (Math.hypot(s.vx, s.vz) || 1);
        e.damage(dmg, ux, uz, game);
        if (s.slow && e.slowT !== undefined) e.slowT = Math.max(e.slowT, s.slow);
        game.confetti.burst(s.x, 0.6, s.z, s.crit ? 7 : 3, s.crit ? ['#d9a441', '#fbf6ea'] : ['#fbf6ea', '#e8d3ac'], 3.2, 0.8);
        if (s.explode > 0) {
          game.confetti.burst(s.x, 0.5, s.z, 8, ['#2a2740', '#4a4470'], 4, 1);
          for (const o of game.enemies) {
            if (o === e || o.dead) continue;
            if (Math.hypot(o.x - s.x, o.z - s.z) <= s.explode) o.damage(Math.max(1, Math.round(dmg * 0.5)), ux, uz, game);
          }
        }
        if (s.pierce > 0) s.pierce--;
        else { s.life = 0; break; }
      }

      if (s.life <= 0) {
        this.free.push(s);
        this.list.splice(i, 1);
      }
    }
    // 写实例矩阵（位置 + 朝向 + 轻微浮动）
    const n = this.list.length;
    for (let i = 0; i < n; i++) {
      const s = this.list[i];
      _p.set(s.x, 0.62 + Math.sin(s.life * 14) * 0.02, s.z);
      _e.set(0, s.a, 0);
      _q.setFromEuler(_e);
      _s.set(1, 1, 1);
      _m.compose(_p, _q, _s);
      this.im.setMatrixAt(i, _m);
    }
    this.im.count = n;
    this.im.instanceMatrix.clearUpdateRanges();
    this.im.instanceMatrix.addUpdateRange(0, n * 16);
    this.im.instanceMatrix.needsUpdate = true;
  }

  clear() {
    this.list.length = 0;
    this.im.count = 0;
    this.im.instanceMatrix.needsUpdate = true;
  }
}