// 区域 Boss：每个群系一只，打法各不相同。
// 与 actors.js 的 Enemy 保持同一套鸭子接口（kind/x/z/r/hp/damage/kill/update/group），
// 这样 game.js 的碰撞、索敌、血条、结算都不用为它们开分支。

import * as THREE from 'three';
import { P, part, merge, paperMat, flashMat } from './geo.js';
import { TAU, clamp, angleDamp } from './util.js';
import { bossHp, bossDmg } from './balance.js';

const INK = '#2a2740';
const INK2 = '#4a4470';
const BONE = '#f1e4c6';
const RED = '#c8552a';
const GOLD = '#d9a441';

function body(parts) {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(merge(parts), paperMat());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  g.userData.body = mesh;
  return g;
}

let BOSS_ID = 9000;

class BossBase {
  constructor(kind, x, z, spec) {
    this.id = BOSS_ID++;
    this.kind = 'boss';
    this.sub = spec.key;
    this.name = spec.name;
    this.x = x;
    this.z = z;
    this.y = 0;
    this.r = 1.55;
    this.rot = 0;
    this.t = 0;
    this.age = 0;
    this.hp = spec.hp;
    this.maxHp = spec.hp;
    this.dead = false;
    this.phase = 1;
    this.state = 'chase';
    this.stateT = 0;
    this.cool = 1.6;
    this.hitT = 0;
    this.flashCd = 0;
    this.slowT = 0;
    this.def = { dmg: spec.dmg ?? 2, score: 500, boss: true };
    this.lv = spec.lv || 1;
    this.bar = null;
    this.knock = 0;
    this.kx = 0;
    this.kz = 0;
  }

  setFlash(on) {
    const b = this.group?.userData?.body;
    if (b) b.material = on ? flashMat : paperMat();
  }

  damage(n, dx, dz, game) {
    if (this.dead) return;
    this.hp -= n;
    // 自动攻击是持续的，闪白要限频，否则整只 Boss 会白成一块看不清出招
    if (this.flashCd <= 0) {
      this.hitT = 0.07;
      this.flashCd = 0.45;
      this.setFlash(true);
    }
    if (this.hp <= 0) this.kill(game);
  }

  kill(game) {
    if (this.dead) return;
    this.dead = true;
    this.hp = 0;
    game.onEnemyKilled(this);
  }

  /** 朝玩家的朝向角。 */
  faceTo(px, pz) {
    return Math.atan2(px - this.x, pz - this.z);
  }

  /** 血量比例 */
  get ratio() {
    return this.maxHp > 0 ? this.hp / this.maxHp : 1;
  }

  /**
   * 统一两阶段：血量 > 1/3 是第一阶段（攻击明显偏弱），
   * 只剩最后 1/3 才进第二阶段，用满强度。
   */
  get twoPhase() {
    return this.ratio > 1 / 3 ? 1 : 2;
  }

  /** 第一阶段接触/冲撞伤害减半（至少 1 颗心） */
  get atkDmg() {
    return this.phase === 1 ? Math.max(1, Math.round(this.def.dmg * 0.5)) : this.def.dmg;
  }

  /** 第一阶段出手更慢 */
  coolAt(sec) {
    return sec * (this.phase === 1 ? 1.85 : 0.82);
  }

  /** 第一阶段弹幕更稀、更慢 */
  weakN(n) {
    return this.phase === 1 ? Math.max(3, Math.round(n * 0.6)) : Math.round(n * 1.35);
  }

  weakSp(speed) {
    return this.phase === 1 ? speed * 0.78 : speed * 1.18;
  }

  /** 环形弹幕。 */
  ring(game, n, speed, y = 0.9) {
    const cnt = this.weakN(n);
    const sp = this.weakSp(speed);
    const off = Math.random() * TAU;
    for (let i = 0; i < cnt; i++) {
      const a = off + (i / cnt) * TAU;
      game.bullets.fireInk(this.x, y, this.z, Math.sin(a), Math.cos(a), sp);
    }
    game.sfx('ring');
    game.shake(0.18);
  }

  /** 扇形弹幕（朝玩家）。 */
  fan(game, n, spread, speed) {
    const cnt = this.weakN(n);
    const sp = this.weakSp(speed);
    const a0 = this.faceTo(game.player.x, game.player.z);
    for (let i = 0; i < cnt; i++) {
      const a = a0 + (cnt === 1 ? 0 : (i - (cnt - 1) / 2) * spread);
      game.bullets.fireInk(this.x, 0.9, this.z, Math.sin(a), Math.cos(a), sp);
    }
    game.sfx('spit');
  }

  /** 朝玩家的冲撞预警。 */
  aimCharge(game, dur = 0.75) {
    this.rot = this.faceTo(game.player.x, game.player.z);
    this.state = 'aim';
    this.stateT = dur;
    game.setTelegraph(this, 'charge');
  }

  startCharge(speed, dur) {
    this.state = 'charge';
    this.stateT = dur;
    this.cdx = Math.sin(this.rot);
    this.cdz = Math.cos(this.rot);
    this.csp = speed;
    this.hitPlayer = false;
  }

  /** 冲撞位移 + 撞人判定，子类在 update 里调用。 */
  stepCharge(dt, game) {
    const mul = this.slowT > 0 ? 0.55 : 1;
    this.x += this.cdx * this.csp * dt * mul;
    this.z += this.cdz * this.csp * dt * mul;
    this.y = Math.abs(Math.sin(this.t * 18)) * 0.1;
    if (Math.random() < dt * 30) game.confetti.burst(this.x, 0.3, this.z, 1, ['#efe0c2', '#b98a5e'], 2, 0.6);
    const p = game.player;
    if (!this.hitPlayer && !p.dead && Math.hypot(p.x - this.x, p.z - this.z) < this.r + 0.6) {
      this.hitPlayer = true;
      game.hurtPlayer(this.atkDmg, 'boss');
    }
  }

  /** 把位置限制在场地里。 */
  clampArena(game) {
    const A = game.arena;
    if (!A) return;
    const d = Math.hypot(this.x - A.x, this.z - A.z);
    const max = A.r - this.r - 0.4;
    if (d > max && d > 0.001) {
      this.x = A.x + ((this.x - A.x) / d) * max;
      this.z = A.z + ((this.z - A.z) / d) * max;
    }
  }

  /** 接触伤害。 */
  touch(dt, game) {
    const p = game.player;
    if (p.dead) return;
    if (Math.hypot(p.x - this.x, p.z - this.z) < this.r + 0.42) game.hurtPlayer(this.atkDmg, 'boss');
  }

  finish(dt) {
    this.t += dt;
    this.age += dt;
    if (this.hitT > 0) {
      this.hitT -= dt;
      if (this.hitT <= 0) this.setFlash(false);
    }
    if (this.flashCd > 0) this.flashCd -= dt;
    if (this.slowT > 0) this.slowT -= dt;
    if (this.knock > 0) this.knock -= dt;
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.rot;
  }
}

// ---------------------------------------------------------------- 墨团巨像
class SlimeKing extends BossBase {
  constructor(x, z, loop) {
    super('slimeking', x, z, { key: 'slimeking', name: '墨团巨像', hp: 270 * loop, dmg: 2 });
    this.group = body([
      part(P.ico1, INK, { y: 1.1, sx: 3.0, sy: 2.3, sz: 2.8 }),
      part(P.ico1, INK2, { y: 1.5, x: -0.5, z: -0.3, sx: 0.9, sy: 0.7, sz: 0.9 }),
      part(P.box, BONE, { x: -0.55, y: 1.35, z: 1.32, sx: 0.42, sy: 0.46, sz: 0.1 }),
      part(P.box, BONE, { x: 0.55, y: 1.35, z: 1.32, sx: 0.42, sy: 0.46, sz: 0.1 }),
      part(P.box, RED, { x: -0.55, y: 1.3, z: 1.38, sx: 0.2, sy: 0.24, sz: 0.04 }),
      part(P.box, RED, { x: 0.55, y: 1.3, z: 1.38, sx: 0.2, sy: 0.24, sz: 0.04 }),
      part(P.cone4, GOLD, { y: 2.32, sx: 0.7, sy: 0.5, sz: 0.7, ry: Math.PI / 4 }),
      part(P.cone4, GOLD, { y: 2.2, x: -0.62, sx: 0.4, sy: 0.3, sz: 0.4, ry: Math.PI / 4 }),
      part(P.cone4, GOLD, { y: 2.2, x: 0.62, sx: 0.4, sy: 0.3, sz: 0.4, ry: Math.PI / 4 }),
    ]);
    this.r = 1.7;
    this.hopT = 0;
    this.split = false;
  }

  update(dt, game) {
    this.stateT -= dt;
    this.cool -= dt;
    const mul = this.slowT > 0 ? 0.55 : 1;
    const ratio = this.hp / this.maxHp;
    const phase = ratio > 1 / 3 ? 1 : 2;
    if (phase !== this.phase) {
      this.phase = phase;
      game.onBossPhase(phase);
      this.state = 'roar';
      this.stateT = 0.9;
    }

    if (this.state === 'roar') {
      this.y = Math.sin((1 - clamp(this.stateT / 0.9, 0, 1)) * Math.PI) * 0.6;
      if (this.stateT <= 0) { this.state = 'hop'; this.stateT = 0.62; }
    } else if (this.state === 'hop') {
      const k = 1 - clamp(this.stateT / 0.62, 0, 1);
      this.y = Math.sin(k * Math.PI) * 1.5;
      const sp = (phase === 2 ? 5.4 : 3.4) * mul;
      const a = this.faceTo(game.player.x, game.player.z);
      this.x += Math.sin(a) * sp * dt;
      this.z += Math.cos(a) * sp * dt;
      this.rot = angleDamp(this.rot, a, 7, dt);
      if (this.stateT <= 0) {
        this.y = 0;
        this.ring(game, phase === 2 ? 14 : 10, 5.4);
        game.confetti.burst(this.x, 0.3, this.z, 24, ['#2a2740', '#4a4470', '#efe0c2'], 6, 1);
        if (phase === 2 && Math.random() < 0.5) game.spawnEnemy('slime', this.x + 2, this.z + 1.5);
        this.state = 'chase';
        this.stateT = 0;
        this.state = 'hop';
        this.stateT = 0.62;
      }
    } else {
      this.state = 'hop';
      this.stateT = 0.62;
    }

    if (!this.split && ratio <= 0.35) {
      this.split = true;
      game.toast('巨像裂开了');
      for (let i = 0; i < 3; i++) game.spawnEnemy('slime', this.x + Math.cos((i / 3) * TAU) * 2.4, this.z + Math.sin((i / 3) * TAU) * 2.4);
    }

    this.touch(dt, game);
    this.clampArena(game);
    this.finish(dt);
  }
}

// ---------------------------------------------------------------- 纸蛾母
class MothQueen extends BossBase {
  constructor(x, z, loop) {
    super('mothqueen', x, z, { key: 'mothqueen', name: '纸蛾母', hp: 240 * loop, dmg: 2 });
    this.group = body([
      part(P.box, INK, { y: 1.4, sx: 0.5, sy: 0.5, sz: 2.2 }),
      part(P.ico, RED, { y: 1.45, z: 1.25, sx: 0.7, sy: 0.6, sz: 0.7 }),
      part(P.box, INK2, { x: -1.5, y: 1.6, sx: 2.3, sy: 0.12, sz: 1.7, ry: 0.35 }),
      part(P.box, INK2, { x: 1.5, y: 1.6, sx: 2.3, sy: 0.12, sz: 1.7, ry: -0.35 }),
      part(P.box, BONE, { x: -1.7, y: 1.66, z: 0.2, sx: 0.7, sy: 0.1, sz: 0.6, ry: 0.35 }),
      part(P.box, BONE, { x: 1.7, y: 1.66, z: 0.2, sx: 0.7, sy: 0.1, sz: 0.6, ry: -0.35 }),
      part(P.box, BONE, { x: -0.22, y: 2.0, z: 1.1, sx: 0.06, sy: 0.7, sz: 0.06, rz: 0.4 }),
      part(P.box, BONE, { x: 0.22, y: 2.0, z: 1.1, sx: 0.06, sy: 0.7, sz: 0.06, rz: -0.4 }),
    ]);
    this.r = 1.5;
    this.hover = 1.25;
    this.y = this.hover;
  }

  update(dt, game) {
    this.stateT -= dt;
    this.cool -= dt;
    const mul = this.slowT > 0 ? 0.55 : 1;
    const ratio = this.hp / this.maxHp;
    const phase = ratio > 1 / 3 ? 1 : 2;
    if (phase !== this.phase) {
      this.phase = phase;
      game.onBossPhase(phase);
      this.state = 'roar';
      this.stateT = 0.8;
      if (phase === 2) for (let i = 0; i < 2; i++) game.spawnEnemy('moth', this.x + 2, this.z);
    }

    if (this.state === 'roar') {
      this.y = this.hover + Math.sin((1 - this.stateT / 0.8) * Math.PI) * 0.5;
      if (this.stateT <= 0) { this.state = 'hover'; this.cool = this.coolAt(0.6); }
    } else if (this.state === 'hover') {
      const a = this.faceTo(game.player.x, game.player.z);
      this.rot = angleDamp(this.rot, a, 5, dt);
      this.x += Math.sin(a) * 1.9 * mul * dt;
      this.z += Math.cos(a) * 1.9 * mul * dt;
      this.y = this.hover + Math.sin(this.t * 3) * 0.16;
      if (this.cool <= 0) {
        const pick = this.phase === 1 ? (Math.random() < 0.55 ? 'dive' : 'spiral') : (Math.random() < 0.5 ? 'dive' : Math.random() < 0.6 ? 'spiral' : 'dive');
        this.last = pick;
        if (pick === 'dive') this.aimCharge(game, 0.7);
        else { this.state = 'swell'; this.stateT = 0.4; }
      }
    } else if (this.state === 'aim') {
      this.rot = this.faceTo(game.player.x, game.player.z);
      this.y = this.hover + 0.35;
      if (this.stateT <= 0) this.startCharge(19, 0.42);
    } else if (this.state === 'charge') {
      this.stepCharge(dt, game);
      this.y = 0.35;
      if (this.stateT <= 0) { this.state = 'hover'; this.cool = this.coolAt(0.9); this.y = this.hover; }
    } else if (this.state === 'swell') {
      this.y = this.hover;
      if (this.stateT <= 0) { this.state = 'spiral'; this.stateT = 2.2; this.spiralT = 0; this.spiralA = this.rot; }
    } else if (this.state === 'spiral') {
      this.spiralT -= dt;
      this.spiralA += dt * 3.1;
      while (this.spiralT <= 0) {
        this.spiralT += 0.11;
        const arms = this.phase === 2 ? 4 : 3;
        for (let i = 0; i < arms; i++) {
          const a = this.spiralA + (i / arms) * TAU;
          game.bullets.fireInk(this.x, 0.9, this.z, Math.sin(a), Math.cos(a), 4.6);
        }
      }
      this.y = this.hover + Math.sin(this.t * 8) * 0.06;
      if (this.stateT <= 0) { this.state = 'hover'; this.cool = this.coolAt(1.1); }
    }

    this.touch(dt, game);
    this.clampArena(game);
    this.finish(dt);
  }
}

// ---------------------------------------------------------------- 墨菇王
class SporeKing extends BossBase {
  constructor(x, z, loop) {
    super('sporeking', x, z, { key: 'sporeking', name: '墨菇王', hp: 265 * loop, dmg: 2 });
    this.group = body([
      part(P.taper, BONE, { y: 0.75, sx: 0.95, sy: 1.5, sz: 0.95 }),
      part(P.dome, INK, { y: 1.5, sx: 3.0, sy: 1.8, sz: 3.0 }),
      part(P.ico, INK2, { y: 1.62, x: -0.7, z: 0.6, sx: 0.5, sy: 0.36, sz: 0.5 }),
      part(P.ico, INK2, { y: 1.62, x: 0.7, z: 0.5, sx: 0.36, sy: 0.3, sz: 0.36 }),
      part(P.box, BONE, { x: -0.28, y: 0.95, z: 0.42, sx: 0.18, sy: 0.2, sz: 0.08 }),
      part(P.box, BONE, { x: 0.28, y: 0.95, z: 0.42, sx: 0.18, sy: 0.2, sz: 0.08 }),
    ]);
    this.r = 1.6;
    this.wind = 0;
  }

  update(dt, game) {
    this.stateT -= dt;
    this.cool -= dt;
    const mul = this.slowT > 0 ? 0.55 : 1;
    const ratio = this.hp / this.maxHp;
    const phase = ratio > 1 / 3 ? 1 : 2;
    if (phase !== this.phase) {
      this.phase = phase;
      game.onBossPhase(phase);
      this.state = 'roar';
      this.stateT = 0.7;
    }
    const a = this.faceTo(game.player.x, game.player.z);
    const d = Math.hypot(game.player.x - this.x, game.player.z - this.z);

    if (this.state === 'roar') {
      this.y = Math.sin((1 - this.stateT / 0.7) * Math.PI) * 0.3;
      if (this.stateT <= 0) this.state = 'keep';
    } else if (this.state === 'keep') {
      this.rot = angleDamp(this.rot, a, 4, dt);
      const want = 7.2;
      const sp = d > want + 1 ? 2.4 : d < want - 1.4 ? -1.8 : 0;
      this.x += Math.sin(a) * sp * mul * dt;
      this.z += Math.cos(a) * sp * mul * dt;
      this.y = Math.abs(Math.sin(this.t * 2.2)) * 0.1;
      this.wind = 0;
      if (this.cool <= 0) this.aimCharge(game, 0.45);
    } else if (this.state === 'aim') {
      this.rot = angleDamp(this.rot, a, 6, dt);
      const k = 1 - clamp(this.stateT / 0.45, 0, 1);
      this.group.scale.set(1 + k * 0.1, 1 - k * 0.08, 1 + k * 0.1);
      if (this.stateT <= 0) {
        this.group.scale.set(1, 1, 1);
        const n = this.phase === 2 ? 7 : 5;
        this.fan(game, n, 0.16, 6.2);
        game.shake(0.16);
        this.cool = this.coolAt(this.phase === 2 ? 1.5 : 2.1);
        this.state = 'chase';
      }
    } else if (this.state === 'chase') {
      // 吐完孢子后原地喘一口气，再回到 keep
      this.y = Math.abs(Math.sin(this.t * 2.2)) * 0.1;
      if (this.cool <= 0) {
        this.state = 'keep';
        this.cool = this.coolAt(this.phase === 2 ? 1.5 : 2.1);
      } else if (this.phase === 2 && Math.random() < dt * 2.2) {
        // 毒圈：三块墨迹落在玩家附近，踩上去掉血
        const px = game.player.x + (Math.random() - 0.5) * 6;
        const pz = game.player.z + (Math.random() - 0.5) * 6;
        game.spawnPool(px, pz, 1.7, 3.2);
      }
    }

    this.touch(dt, game);
    this.clampArena(game);
    this.finish(dt);
  }
}

// ---------------------------------------------------------------- 灯影
class LanternWraith extends BossBase {
  constructor(x, z, loop) {
    super('lanternwraith', x, z, { key: 'lanternwraith', name: '灯影', hp: 250 * loop, dmg: 2 });
    this.group = body([
      part(P.taper, INK, { y: 1.0, sx: 1.5, sy: 2.0, sz: 1.5 }),
      part(P.ico1, INK, { y: 2.1, sx: 0.8, sy: 0.85, sz: 0.8 }),
      part(P.box, '#ffc45a', { x: -0.2, y: 2.1, z: 0.4, sx: 0.14, sy: 0.16, sz: 0.06 }),
      part(P.box, '#ffc45a', { x: 0.2, y: 2.1, z: 0.4, sx: 0.14, sy: 0.16, sz: 0.06 }),
      part(P.box, '#ffc45a', { y: 0.9, z: 0.5, sx: 0.42, sy: 0.5, sz: 0.42 }),
      part(P.cone4, '#5a3a28', { y: 1.18, z: 0.5, sx: 0.55, sy: 0.14, sz: 0.55, ry: Math.PI / 4 }),
      part(P.cone4, '#5a3a28', { y: 0.62, z: 0.5, sx: 0.55, sy: 0.14, sz: 0.55, ry: Math.PI / 4 }),
    ]);
    this.r = 1.4;
    this.blinkT = 2.4;
  }

  update(dt, game) {
    this.stateT -= dt;
    this.cool -= dt;
    const ratio = this.hp / this.maxHp;
    const phase = ratio > 1 / 3 ? 1 : 2;
    if (phase !== this.phase) {
      this.phase = phase;
      game.onBossPhase(phase);
    }

    if (this.state === 'chase') {
      const a = this.faceTo(game.player.x, game.player.z);
      this.rot = angleDamp(this.rot, a, 6, dt);
      this.x += Math.sin(a) * 2.2 * dt;
      this.z += Math.cos(a) * 2.2 * dt;
      this.y = Math.abs(Math.sin(this.t * 3)) * 0.14;
      this.blinkT -= dt;
      if (this.blinkT <= 0 && this.cool <= 0) {
        this.blinkT = 2.4;
        this.state = 'blink';
        this.stateT = 0.32;
        game.confetti.burst(this.x, 1.2, this.z, 18, ['#ffc45a', '#fbf6ea'], 5, 1);
        game.sfx('pop');
      }
      if (this.cool <= 0) this.aimCharge(game, 0.62);
    } else if (this.state === 'blink') {
      this.y = Math.sin((1 - this.stateT / 0.32) * Math.PI) * 0.9;
      if (this.stateT <= 0) {
        const a = Math.random() * TAU;
        const r = 3.2 + Math.random() * 2;
        this.x = game.player.x + Math.sin(a) * r;
        this.z = game.player.z + Math.cos(a) * r;
        this.clampArena(game);
        game.confetti.burst(this.x, 1.2, this.z, 20, ['#ffc45a', '#fbf6ea'], 5, 1);
        this.ring(game, this.phase === 2 ? 12 : 8, 5.0);
        this.state = 'chase';
        this.cool = this.coolAt(1.4);
      }
    } else if (this.state === 'aim') {
      this.rot = this.faceTo(game.player.x, game.player.z);
      if (this.stateT <= 0) this.startCharge(17, 0.5);
    } else if (this.state === 'charge') {
      this.stepCharge(dt, game);
      this.y = 0.2;
      if (this.stateT <= 0) { this.state = 'chase'; this.cool = this.coolAt(1.1); }
    }

    this.touch(dt, game);
    this.clampArena(game);
    this.finish(dt);
  }
}

// ---------------------------------------------------------------- 墨染巨兽（终章）
class InkBeast extends BossBase {
  constructor(x, z, loop) {
    super('inkbeast', x, z, { key: 'inkbeast', name: '墨染巨兽', hp: 350 * loop, dmg: 2 });
    this.group = body([
      part(P.ico1, INK, { y: 1.25, sx: 3.3, sy: 2.7, sz: 3.0 }),
      part(P.ico1, '#1c130d', { y: 0.7, sx: 3.7, sy: 1.5, sz: 3.3 }),
      part(P.box, '#fffaf2', { x: -0.62, y: 1.7, z: 1.42, sx: 0.5, sy: 0.58, sz: 0.1 }),
      part(P.box, '#fffaf2', { x: 0.62, y: 1.7, z: 1.42, sx: 0.5, sy: 0.58, sz: 0.1 }),
      part(P.box, RED, { x: -0.62, y: 1.64, z: 1.48, sx: 0.22, sy: 0.28, sz: 0.05 }),
      part(P.box, RED, { x: 0.62, y: 1.64, z: 1.48, sx: 0.22, sy: 0.28, sz: 0.05 }),
      part(P.cone4, '#1c130d', { x: -1.0, y: 2.6, sx: 0.7, sy: 0.9, sz: 0.7, rz: -0.5 }),
      part(P.cone4, '#1c130d', { x: 1.0, y: 2.6, sx: 0.7, sy: 0.9, sz: 0.7, rz: 0.5 }),
    ]);
    this.r = 1.85;
    this.chain = 0;
    this.spiralT = 0;
    this.spiralA = 0;
    this.last = '';
  }

  update(dt, game) {
    this.stateT -= dt;
    this.cool -= dt;
    const mul = this.slowT > 0 ? 0.55 : 1;
    const ratio = this.hp / this.maxHp;
    const phase = ratio > 1 / 3 ? 1 : 2;
    if (phase !== this.phase) {
      this.phase = phase;
      game.onBossPhase(phase);
      this.state = 'roar';
      this.stateT = 0.9;
    }
    const a = this.faceTo(game.player.x, game.player.z);

    if (this.state === 'roar') {
      this.y = Math.sin((1 - this.stateT / 0.9) * Math.PI) * 0.6;
      if (this.stateT <= 0) { this.state = 'chase'; this.cool = 0.5; }
    } else if (this.state === 'chase') {
      this.x += Math.sin(a) * 2.3 * mul * dt;
      this.z += Math.cos(a) * 2.3 * mul * dt;
      this.rot = angleDamp(this.rot, a, 5, dt);
      this.y = Math.abs(Math.sin(this.t * 2.6)) * 0.18;
      if (this.cool <= 0) {
        const opts = phase === 1 ? ['charge', 'ring'] : ['charge', 'ring', 'spiral', 'summon', 'charge', 'ring'];
        let pick = opts[(Math.random() * opts.length) | 0];
        if (pick === this.last) pick = opts[(Math.random() * opts.length) | 0];
        if (pick === 'summon' && game.enemies.filter((e) => e !== this && !e.dead).length >= 4) pick = 'ring';
        this.last = pick;
        if (pick === 'charge') this.aimCharge(game, 0.75);
        else if (pick === 'summon') { this.state = 'summon'; this.stateT = 0.7; game.sfx('roar'); }
        else { this.state = 'swell'; this.stateT = 0.55; }
      }
    } else if (this.state === 'aim') {
      this.rot = angleDamp(this.rot, a, 9, dt);
      this.y = 0.1;
      if (this.stateT <= 0) { this.startCharge(15, 0.78); this.chain = phase === 2 ? 2 : 1; }
    } else if (this.state === 'charge') {
      this.stepCharge(dt, game);
      if (this.stateT <= 0) {
        this.chain--;
        if (this.chain > 0) { this.aimCharge(game, 0.42); }
        else { this.state = 'tired'; this.stateT = 1.0; }
      }
    } else if (this.state === 'tired') {
      this.y = 0;
      if (this.stateT <= 0) { this.state = 'chase'; this.cool = 0.7; }
    } else if (this.state === 'summon') {
      if (this.stateT <= 0) {
        for (let i = 0; i < 3; i++) game.spawnEnemy('slime', this.x + Math.cos((i / 3) * TAU) * 2.6, this.z + Math.sin((i / 3) * TAU) * 2.6);
        this.state = 'chase';
        this.cool = 0.9;
      }
    } else if (this.state === 'swell') {
      const k = 1 - clamp(this.stateT / 0.55, 0, 1);
      this.group.scale.set(1 + k * 0.14, 1 - k * 0.08, 1 + k * 0.14);
      if (this.stateT <= 0) {
        this.group.scale.set(1, 1, 1);
        if (this.last === 'ring') {
          this.ring(game, 10 + (phase - 1) * 3, 5.0 + phase * 0.4);
          this.state = 'tired';
          this.stateT = 0.7;
        } else {
          this.state = 'spiral';
          this.stateT = 2.4;
          this.spiralT = 0;
          this.spiralA = a;
        }
      }
    } else if (this.state === 'spiral') {
      this.rot += dt * 1.2;
      this.spiralT -= dt;
      this.spiralA += dt * (2.6 + phase * 0.5);
      while (this.spiralT <= 0) {
        this.spiralT += 0.09;
        const arms = phase === 2 ? 4 : 3;
        for (let i = 0; i < arms; i++) {
          const ang = this.spiralA + (i / arms) * TAU;
          game.bullets.fireInk(this.x, 0.9, this.z, Math.sin(ang), Math.cos(ang), 4.8 + phase * 0.3);
        }
      }
      if (this.stateT <= 0) { this.state = 'tired'; this.stateT = 0.7; }
    }

    this.touch(dt, game);
    this.clampArena(game);
    this.finish(dt);
  }
}

// ---------------------------------------------------------------- 第六折 纸狼（群狼包抄）
class PaperWolf extends BossBase {
  constructor(x, z, loop) {
    super('paperwolf', x, z, { key: 'paperwolf', name: '纸狼', hp: 300 * loop, dmg: 3 });
    this.group = body([
      part(P.ico1, INK, { y: 0.9, sx: 2.2, sy: 1.4, sz: 2.6 }),
      part(P.cone4, BONE, { y: 1.6, x: -0.5, sx: 0.4, sy: 0.5, sz: 0.4 }),
      part(P.cone4, BONE, { y: 1.6, x: 0.5, sx: 0.4, sy: 0.5, sz: 0.4 }),
      part(P.box, RED, { x: -0.4, y: 1.1, z: 1.2, sx: 0.2, sy: 0.2, sz: 0.05 }),
      part(P.box, RED, { x: 0.4, y: 1.1, z: 1.2, sx: 0.2, sy: 0.2, sz: 0.05 }),
    ]);
    this.r = 1.5;
    this.hopT = 0;
    this.split = false;
  }
  update(dt, game) {
    this.stateT -= dt; this.cool -= dt;
    const mul = this.slowT > 0 ? 0.55 : 1;
    const phase = this.twoPhase;
    if (phase !== this.phase) { this.phase = phase; game.onBossPhase(phase); this.state = 'roar'; this.stateT = 0.8; }
    if (this.state === 'roar') {
      this.y = Math.sin((1 - clamp(this.stateT / 0.8, 0, 1)) * Math.PI) * 0.5;
      if (this.stateT <= 0) { this.state = 'hop'; this.stateT = 0.5; }
    } else if (this.state === 'hop') {
      const k = 1 - clamp(this.stateT / 0.5, 0, 1);
      this.y = Math.sin(k * Math.PI) * 1.2;
      const sp = (phase === 2 ? 6.2 : 4.2) * mul;
      const a = this.faceTo(game.player.x, game.player.z);
      this.x += Math.sin(a) * sp * dt; this.z += Math.cos(a) * sp * dt;
      this.rot = angleDamp(this.rot, a, 8, dt);
      if (this.stateT <= 0) {
        this.y = 0;
        this.ring(game, phase === 2 ? 12 : 8, 5.6);
        if (phase === 2 && Math.random() < 0.6) game.spawnEnemy('slime', this.x + 2, this.z + 1);
        this.state = 'hop'; this.stateT = 0.5;
      }
    } else { this.state = 'hop'; this.stateT = 0.5; }
    if (!this.split && this.ratio <= 0.4) {
      this.split = true; game.toast('纸狼唤群');
      for (let i = 0; i < 4; i++) game.spawnEnemy('slime', this.x + Math.cos((i / 4) * TAU) * 2.6, this.z + Math.sin((i / 4) * TAU) * 2.6);
    }
    this.touch(dt, game); this.clampArena(game); this.finish(dt);
  }
}

// ---------------------------------------------------------------- 第七折 墨蛟（蜿蜒冲撞+墨浪）
class InkSerpent extends BossBase {
  constructor(x, z, loop) {
    super('inkserpent', x, z, { key: 'inkserpent', name: '墨蛟', hp: 340 * loop, dmg: 3 });
    this.group = body([
      part(P.ico1, INK, { y: 1.0, sx: 1.6, sy: 1.2, sz: 3.2 }),
      part(P.ico1, INK2, { y: 1.2, z: -1.6, sx: 1.2, sy: 1.0, sz: 1.6 }),
      part(P.box, GOLD, { x: -0.4, y: 1.4, z: 1.5, sx: 0.2, sy: 0.2, sz: 0.05 }),
      part(P.box, GOLD, { x: 0.4, y: 1.4, z: 1.5, sx: 0.2, sy: 0.2, sz: 0.05 }),
    ]);
    this.r = 1.6; this.spiralA = 0; this.spiralT = 0;
  }
  update(dt, game) {
    this.stateT -= dt; this.cool -= dt;
    const mul = this.slowT > 0 ? 0.55 : 1;
    const phase = this.twoPhase;
    if (phase !== this.phase) { this.phase = phase; game.onBossPhase(phase); this.state = 'roar'; this.stateT = 0.8; }
    if (this.state === 'roar') {
      if (this.stateT <= 0) { this.state = 'spiral'; this.stateT = 1.6; }
    } else if (this.state === 'spiral') {
      this.rot += dt * 1.4;
      this.spiralT -= dt; this.spiralA += dt * (2.8 + phase * 0.5);
      while (this.spiralT <= 0) {
        this.spiralT += 0.08;
        const arms = phase === 2 ? 4 : 3;
        for (let i = 0; i < arms; i++) {
          const a = this.spiralA + (i / arms) * TAU;
          game.bullets.fireInk(this.x, 0.9, this.z, Math.sin(a), Math.cos(a), 5.2 + phase * 0.4);
        }
      }
      if (this.stateT <= 0) { this.state = 'tired'; this.stateT = 0.6; }
    } else if (this.state === 'tired') {
      if (this.stateT <= 0) { this.state = 'spiral'; this.stateT = 1.6; }
    } else { this.state = 'spiral'; this.stateT = 1.6; }
    this.touch(dt, game); this.clampArena(game); this.finish(dt);
  }
}

// ---------------------------------------------------------------- 第八折 灯王（火环连爆）
class LanternKing extends BossBase {
  constructor(x, z, loop) {
    super('lanternking', x, z, { key: 'lanternking', name: '灯王', hp: 380 * loop, dmg: 4 });
    this.group = body([
      part(P.ico1, INK, { y: 1.3, sx: 2.4, sy: 2.4, sz: 2.4 }),
      part(P.cone4, GOLD, { y: 2.6, sx: 0.9, sy: 0.8, sz: 0.9, ry: Math.PI / 4 }),
      part(P.box, RED, { x: -0.5, y: 1.4, z: 1.2, sx: 0.24, sy: 0.24, sz: 0.05 }),
      part(P.box, RED, { x: 0.5, y: 1.4, z: 1.2, sx: 0.24, sy: 0.24, sz: 0.05 }),
    ]);
    this.r = 1.7; this.hopT = 0;
  }
  update(dt, game) {
    this.stateT -= dt; this.cool -= dt;
    const mul = this.slowT > 0 ? 0.55 : 1;
    const phase = this.twoPhase;
    if (phase !== this.phase) { this.phase = phase; game.onBossPhase(phase); this.state = 'roar'; this.stateT = 0.8; }
    if (this.state === 'roar') {
      if (this.stateT <= 0) { this.state = 'hop'; this.stateT = 0.6; }
    } else if (this.state === 'hop') {
      const k = 1 - clamp(this.stateT / 0.6, 0, 1);
      this.y = Math.sin(k * Math.PI) * 1.4;
      const sp = (phase === 2 ? 5.0 : 3.2) * mul;
      const a = this.faceTo(game.player.x, game.player.z);
      this.x += Math.sin(a) * sp * dt; this.z += Math.cos(a) * sp * dt;
      this.rot = angleDamp(this.rot, a, 7, dt);
      if (this.stateT <= 0) {
        this.y = 0;
        this.ring(game, phase === 2 ? 16 : 12, 6.0);
        this.ring(game, phase === 2 ? 10 : 6, 3.4, 1.2);
        this.state = 'hop'; this.stateT = 0.6;
      }
    } else { this.state = 'hop'; this.stateT = 0.6; }
    this.touch(dt, game); this.clampArena(game); this.finish(dt);
  }
}

// ---------------------------------------------------------------- 第九折 雪巫（寒环+冰锥）
class SnowWitch extends BossBase {
  constructor(x, z, loop) {
    super('snowwitch', x, z, { key: 'snowwitch', name: '雪巫', hp: 420 * loop, dmg: 4 });
    this.group = body([
      part(P.taper, INK, { y: 1.2, sx: 1.6, sy: 2.2, sz: 1.6 }),
      part(P.ico1, BONE, { y: 2.4, sx: 0.8, sy: 0.8, sz: 0.8 }),
      part(P.cone4, INK2, { y: 3.0, sx: 0.7, sy: 0.6, sz: 0.7 }),
      part(P.box, RED, { x: -0.3, y: 2.4, z: 0.7, sx: 0.16, sy: 0.16, sz: 0.04 }),
      part(P.box, RED, { x: 0.3, y: 2.4, z: 0.7, sx: 0.16, sy: 0.16, sz: 0.04 }),
    ]);
    this.r = 1.5; this.spiralA = 0; this.spiralT = 0;
  }
  update(dt, game) {
    this.stateT -= dt; this.cool -= dt;
    const phase = this.twoPhase;
    if (phase !== this.phase) { this.phase = phase; game.onBossPhase(phase); this.state = 'roar'; this.stateT = 0.8; }
    if (this.state === 'roar') {
      if (this.stateT <= 0) { this.state = 'spiral'; this.stateT = 1.8; }
    } else if (this.state === 'spiral') {
      this.spiralT -= dt; this.spiralA += dt * (2.2 + phase * 0.4);
      while (this.spiralT <= 0) {
        this.spiralT += 0.1;
        const arms = phase === 2 ? 5 : 3;
        for (let i = 0; i < arms; i++) {
          const a = this.spiralA + (i / arms) * TAU;
          game.bullets.fireInk(this.x, 0.9, this.z, Math.sin(a), Math.cos(a), 4.4 + phase * 0.3);
        }
      }
      if (this.stateT <= 0) { this.state = 'tired'; this.stateT = 0.7; }
    } else if (this.state === 'tired') {
      if (this.stateT <= 0) { this.state = 'spiral'; this.stateT = 1.8; }
    } else { this.state = 'spiral'; this.stateT = 1.8; }
    this.touch(dt, game); this.clampArena(game); this.finish(dt);
  }
}

// ---------------------------------------------------------------- 终折 墨源（百级门槛·全招）
class OriginInk extends BossBase {
  constructor(x, z, loop) {
    super('originink', x, z, { key: 'originink', name: '墨源', hp: 600 * loop, dmg: 6 });
    this.group = body([
      part(P.ico1, INK, { y: 1.6, sx: 3.4, sy: 3.0, sz: 3.4 }),
      part(P.ico1, INK2, { y: 2.2, x: -0.8, sx: 1.2, sy: 1.0, sz: 1.2 }),
      part(P.ico1, INK2, { y: 2.2, x: 0.8, sx: 1.2, sy: 1.0, sz: 1.2 }),
      part(P.cone4, GOLD, { y: 3.4, sx: 1.0, sy: 0.9, sz: 1.0, ry: Math.PI / 4 }),
      part(P.box, RED, { x: -0.7, y: 1.8, z: 1.6, sx: 0.3, sy: 0.3, sz: 0.06 }),
      part(P.box, RED, { x: 0.7, y: 1.8, z: 1.6, sx: 0.3, sy: 0.3, sz: 0.06 }),
    ]);
    this.r = 2.0; this.spiralA = 0; this.spiralT = 0; this.split = false;
  }
  update(dt, game) {
    this.stateT -= dt; this.cool -= dt;
    const mul = this.slowT > 0 ? 0.55 : 1;
    const phase = this.twoPhase;
    if (phase !== this.phase) { this.phase = phase; game.onBossPhase(phase); this.state = 'roar'; this.stateT = 0.9; }
    if (this.state === 'roar') {
      this.y = Math.sin((1 - clamp(this.stateT / 0.9, 0, 1)) * Math.PI) * 0.7;
      if (this.stateT <= 0) { this.state = 'spiral'; this.stateT = 2.0; }
    } else if (this.state === 'spiral') {
      this.rot += dt * 1.0;
      this.spiralT -= dt; this.spiralA += dt * (3.0 + phase * 0.6);
      while (this.spiralT <= 0) {
        this.spiralT += 0.07;
        const arms = phase === 2 ? 5 : 4;
        for (let i = 0; i < arms; i++) {
          const a = this.spiralA + (i / arms) * TAU;
          game.bullets.fireInk(this.x, 0.9, this.z, Math.sin(a), Math.cos(a), 5.6 + phase * 0.5);
        }
      }
      if (this.stateT <= 0) { this.state = 'hop'; this.stateT = 0.6; }
    } else if (this.state === 'hop') {
      const k = 1 - clamp(this.stateT / 0.6, 0, 1);
      this.y = Math.sin(k * Math.PI) * 1.6;
      const sp = (phase === 2 ? 6.0 : 4.0) * mul;
      const a = this.faceTo(game.player.x, game.player.z);
      this.x += Math.sin(a) * sp * dt; this.z += Math.cos(a) * sp * dt;
      this.rot = angleDamp(this.rot, a, 7, dt);
      if (this.stateT <= 0) {
        this.y = 0;
        this.ring(game, phase === 2 ? 18 : 14, 6.2);
        this.state = 'spiral'; this.stateT = 2.0;
      }
    } else { this.state = 'spiral'; this.stateT = 2.0; }
    if (!this.split && this.ratio <= 0.35) {
      this.split = true; game.toast('墨源裂解');
      for (let i = 0; i < 5; i++) game.spawnEnemy('spitter', this.x + Math.cos((i / 5) * TAU) * 3, this.z + Math.sin((i / 5) * TAU) * 3);
    }
    this.touch(dt, game); this.clampArena(game); this.finish(dt);
  }
}

const TYPES = {
  slimeking: SlimeKing, mothqueen: MothQueen, sporeking: SporeKing, lanternwraith: LanternWraith, inkbeast: InkBeast,
  paperwolf: PaperWolf, inkserpent: InkSerpent, lanternking: LanternKing, snowwitch: SnowWitch, originink: OriginInk,
};

export function makeBoss(kind, x, z, loop = 1, lv = 10) {
  const C = TYPES[kind] || InkBeast;
  const b = new C(x, z, loop);
  b.lv = lv;
  // 固定公式：血量/伤害随等级超线性（balance.js）
  b.maxHp = b.hp = bossHp(b.hp, lv);
  b.def.dmg = bossDmg(b.def.dmg, lv);
  return b;
}

export const BOSS_NAMES = {
  slimeking: '墨团巨像', mothqueen: '纸蛾母', sporeking: '墨菇王', lanternwraith: '灯影', inkbeast: '墨染巨兽',
  paperwolf: '纸狼', inkserpent: '墨蛟', lanternking: '灯王', snowwitch: '雪巫', originink: '墨源',
};


