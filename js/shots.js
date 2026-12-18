import {beat} from './lantern-feel.js';
import {impact,nailHit} from './impact.js';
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
    this.im.castShadow = false;
    this.im.frustumCulled = false;
    scene.add(this.im);
    this.list = [];
    this.free = [];
    this.fired = 0;
    this.round=this.lastSkill=this.landed=this.arcId=0;
    this.hits = 0;
  }

  /** 朝 (dx,dz) 方向打出一组纸钉；角度 fan 由 count 决定。 */
  fire(x, z, dx, dz, stats, game, y=.62, target=null, wait=0) {
    const base = Math.atan2(dx, dz);
    this.round = (this.round || 0) + 1;
    const bonus = stats.volley && this.round % 4 === 0;
    const n = stats.count + (bonus ? 2 : 0);
    for (let i = 0; i < n; i++) {
      if (this.list.length >= MAX) break;
      // 主弹始终瞄准中心，偶数齐射不再从目标两侧擦过。
      const off = Math.ceil(i / 2) * (i % 2 ? -1 : 1) * stats.spread;
      const a = base + off;
      const s = this.free.pop() || { hit: [] };
      s.hit.length = 0;
      s.x = x; s.z = z; s.a = a;
      s.startY=s.endY=s.y=y;s.travel=0;s.wait=wait;s.length=1;
      if(target){
        s.endY=(target.y||0)+(target.leader?1.1:.62);
        s.length=Math.max(.2,Math.hypot(target.x-x,target.z-z));
      }
      s.round = this.round;s.stats=stats;
      s.feather=i>=stats.count;
      s.vx = Math.sin(a) * stats.shotSpeed;
      s.vz = Math.cos(a) * stats.shotSpeed;
      // 从角色中心算实际射程，扣掉出手点偏移。穿透和追踪也受同一段距离限制。
      s.ox=game.player.x;s.oz=game.player.z;s.range=stats.range;
      const offset=target?(x-s.ox)*Math.sin(a)+(z-s.oz)*Math.cos(a):Math.hypot(x-s.ox,z-s.oz);
      s.life=Math.max(0,stats.range-offset)/stats.shotSpeed;
      s.dmg = game.rogue.buffs.fury > 0 ? Math.round(stats.dmg * 1.5) : stats.dmg;
      s.pierce = stats.pierce;
      s.homing = i >= stats.count ? 5 : stats.homing;
      s.explode = stats.explode;
      s.core = game.rogue.taken.burst || 0;
      s.crit = Math.random() < stats.crit;
      s.critMul = stats.critMul;
      s.slow = stats.slow;
      s.shatter = stats.shatter;
      if (s.crit && stats.flare) s.explode = Math.max(s.explode, 2.7);
      s.game = game;
      this.list.push(s);
      this.fired++;
    }
  }

  update(dt, game) {
    const enemies = game.enemies;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      const step=Math.min(Math.max(0,dt-s.wait),s.life);
      s.wait=0;
      s.life-=step;
      // 追踪：朝最近的墨怪慢慢转向
      if (s.homing > 0) {
        let best = null;
        let bd = 1e9;
        for (const e of enemies) {
          if (e.dead || !e.targetable || s.hit.includes(e.id)) continue;
          const d = Math.hypot(e.x - s.x, e.z - s.z);
          if (d < bd && d < 9) { bd = d; best = e; }
        }
        if (best) {
          const want = Math.atan2(best.x - s.x, best.z - s.z);
          const cur = Math.atan2(s.vx, s.vz);
          let diff = ((want - cur + Math.PI) % TAU + TAU) % TAU - Math.PI;
          const turn = clamp(diff, -s.homing * step, s.homing * step);
          const a = cur + turn;
          const sp = Math.hypot(s.vx, s.vz);
          s.vx = Math.sin(a) * sp;
          s.vz = Math.cos(a) * sp;
          s.a = a;
        }
      }
      const x0 = s.x, z0 = s.z;
      s.x += s.vx * step;
      s.z += s.vz * step;
      if(game.story){
        s.travel+=step*s.stats.shotSpeed;
        const f=Math.min(1,s.travel/s.length);
        s.y=s.startY+(s.endY-s.startY)*f+.134*Math.sin(Math.PI*f);
      }

      // 命中判定
      for (const e of enemies) {
        if (e.dead || !e.targetable || s.hit.includes(e.id)) continue;
        const reach=s.range+(e.kind==='boss'?.8:0);
        if((e.x-s.ox)**2+(e.z-s.oz)**2>reach*reach)continue;
        const rr = e.r + 0.22;
        // 按本帧线段计算命中，低帧率下高速纸钉也不会穿过纸蛾。
        const dx = s.x - x0, dz = s.z - z0;
        const t = clamp(((e.x-x0)*dx + (e.z-z0)*dz) / (dx*dx + dz*dz || 1), 0, 1);
        if ((e.x-x0-t*dx)**2 + (e.z-z0-t*dz)**2 > rr*rr) continue;
        s.hit.push(e.id);
        this.hits++;
        const main = e.kind==='boss' || e.rare!==undefined ? s.dmg+s.core : s.dmg;
        const st=s.stats;
        const amp=1+(e.kind==='boss'||e.rare!==undefined?st.crush:0)+(st.close&&(e.x-s.ox)**2+(e.z-s.oz)**2<=9?st.close:0)
          +(e.stun>0||e.broken||e.state==='tired' ? .15*st.fault : 0)
          +(game.time<e.markUntil?st.mark:0);
        const dmg = Math.round(main * amp * (s.crit ? s.critMul : 1) * (s.shatter && e.slowT > 0 ? 1.6 : 1));
        const ux = s.vx / (Math.hypot(s.vx, s.vz) || 1);
        const uz = s.vz / (Math.hypot(s.vx, s.vz) || 1);
        // 同轮散射命中同一墨主时，额外纸钉造成三成伤害。穿透与群攻不打折。
        const duplicate = e.kind === 'boss' && e.lastVolley === s.round;
        e.lastVolley = s.round;
        const hp=e.hp;
        e.damage(duplicate ? Math.max(1, Math.round(dmg * 0.3)) : dmg, ux, uz, game);
        if (hp>e.hp) {
          const critical=s.crit||(game.story?.page>0&&e.criticalAt===game.time);
          if(!duplicate || critical) game.fx.hit(e,hp-Math.max(e.hp,0),critical,st.tint);
          nailHit(game,s,e,ux,uz);
          if (!duplicate) game.sfx(critical?'crit':'hit');
          if (critical && !duplicate && (game.critTime || 0) < game.time) {
            game.critTime=game.time+.54;
            if(game.story)beat(game,'crit',e,ux,uz);
            else game.shake(.11);
            if(!game.reducedMotion)game.hitStop=Math.max(game.hitStop,.031);
          }
        }
        game.confetti.burst(s.x, 0.6, s.z, s.crit ? 7 : s.stats.novice>.5?1:3, s.crit ? ['#d9a441', '#fbf6ea'] : ['#fbf6ea', '#e8d3ac'], 3.2, 0.8);
        if (e.hp<hp && s.explode > 0) {
          if ((game.burstTime || 0)<game.time) {
            game.burstTime=game.time+.15;
            if(e.undying){
              // 长影的接触范围较大，散射在外围交汇。把火花收在核心，别挡住阿绫。
              game.sparks.burst(e.x,e.z,0xffbd56,2);
            }else{
              game.fx.pulse(s.x,s.z,s.explode,0xff8739);
              game.sparks.burst(s.x,s.z,0xff4929,6);
            }
            game.sfx('burst');
          }
          game.confetti.burst(s.x, 0.5, s.z, 8, ['#2a2740', '#4a4470'], 4, 1);
          for (const o of game.enemies) {
            if (o === e || o.dead || !o.targetable) continue;
            const dx=o.x-s.x,dz=o.z-s.z,d=Math.hypot(dx,dz);
            if(d>s.explode)continue;
            const before=o.hp;
            o.damage(Math.max(1, Math.round(dmg*.5)),dx/(d||1),dz/(d||1),game);
            if(o.hp<before)impact(game,o,dx/(d||1),dz/(d||1),st,.7);
          }
        }
        if (s.pierce > 0) s.pierce--;
        else { s.life = 0; break; }
      }

      if (s.life <= 0) {
        this.free.push(s);
        this.list[i] = this.list[this.list.length - 1];
        this.list.pop();
      }
    }
    // 写实例矩阵（位置 + 朝向 + 轻微浮动）
    const n = this.list.length;
    this.im.geometry=game.story?game.story.stage.skills.nail:this.geo;
    for (let i = 0; i < n; i++) {
      const s = this.list[i];
      _p.set(s.x, game.story?s.y:.62 + Math.sin(s.life * 14) * .02, s.z);
      _e.set(0, s.a, game.story?.32*Math.sin(s.travel*3):0,'YXZ');
      _q.setFromEuler(_e);
      if(game.story)_s.setScalar((s.crit?1.23:.94)*Math.min(1,.55+s.travel));
      else _s.set(s.crit ? 2.3 : 1.6, 1, s.crit ? 1.65 : 1.2);
      _m.compose(_p, _q, _s);
      this.im.setMatrixAt(i, _m);
    }
    this.im.count = n;
    this.im.instanceMatrix.clearUpdateRanges();
    this.im.instanceMatrix.addUpdateRange(0, n * 16);
    this.im.instanceMatrix.needsUpdate = true;
  }

  clear() {
    this.round=this.lastSkill=this.landed=0;
    for (const s of this.list) this.free.push(s);
    this.list.length = 0;
    this.im.count = 0;
    this.im.instanceMatrix.needsUpdate = true;
  }
}