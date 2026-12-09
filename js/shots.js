// 自动攻击的纸钉：玩家不需要瞄准，系统朝最近的墨怪发射。
// 弹数 / 穿透 / 追踪 / 爆裂 / 暴击 / 减速都由 upgrades.js 的数值驱动。

import * as THREE from 'three';
import { P, part, merge, paperMat } from './geo.js';
import { TAU, clamp } from './util.js';

const MAX = 120;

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
    this.pool = [];
    this.list = [];
    this.fired = 0;
    this.hits = 0;
  }

  _take() {
    let m = this.pool.pop();
    if (!m) {
      m = new THREE.Mesh(this.geo, this.mat);
      m.castShadow = true;
      this.scene.add(m);
      m.visible = false;
    }
    m.visible = true;
    return m;
  }

  /** 朝 (dx,dz) 方向打出一组纸钉；角度 fan 由 count 决定。 */
  fire(x, z, dx, dz, stats, game) {
    const base = Math.atan2(dx, dz);
    const n = Math.max(1, Math.round(stats.count));
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : (i - (n - 1) / 2) * stats.spread;
      const a = base + off;
      const mesh = this._take();
      mesh.position.set(x, 0.62, z);
      mesh.rotation.set(0, a, 0);
      this.list.push({
        mesh,
        x,
        z,
        vx: Math.sin(a) * stats.shotSpeed,
        vz: Math.cos(a) * stats.shotSpeed,
        life: 1.5,
        dmg: stats.dmg,
        pierce: stats.pierce,
        homing: stats.homing,
        explode: stats.explode,
        crit: Math.random() < stats.crit,
        critMul: stats.critMul,
        slow: stats.slow,
        hit: new Set(),
        game,
      });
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
          s.mesh.rotation.y = a;
        }
      }
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.mesh.position.set(s.x, 0.62 + Math.sin(s.life * 14) * 0.02, s.z);

      // 命中判定
      for (const e of enemies) {
        if (e.dead || s.hit.has(e.id)) continue;
        const rr = e.r + 0.22;
        if (Math.abs(e.x - s.x) > rr + 0.5 || Math.abs(e.z - s.z) > rr + 0.5) continue;
        if (Math.hypot(e.x - s.x, e.z - s.z) > rr) continue;
        s.hit.add(e.id);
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
        s.mesh.visible = false;
        this.pool.push(s.mesh);
        this.list.splice(i, 1);
      }
    }
  }

  clear() {
    for (const s of this.list) {
      s.mesh.visible = false;
      this.pool.push(s.mesh);
    }
    this.list.length = 0;
  }
}