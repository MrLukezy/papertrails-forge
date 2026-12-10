// 肉鸽流程：
//   无限世界里自由探索 → 走到石碑前触发「圈地」→ 三波小怪 → 区域 Boss → 纸门
//   走进纸门后领地消散，回到无限世界继续找下一块石碑（换群系、换 Boss）。
// 领地只在石碑被触发后才存在，平时没有任何围墙。

import { ZONES, zoneAt, isFinalZone } from './zones.js';
import { baseStats, rollUpgrades, UPGRADES, xpNeed } from './upgrades.js';
import { makeBoss } from './bosses.js';
import { ARENA_R } from './config.js';
import { TAU } from './util.js';

const STELE_DIST = 20;   // 石碑离玩家多远（第一块和换区后都用这个量级）
const STELE_NEAR = 3.0;  // 触发半径

export class Rogue {
  constructor(game) {
    this.game = game;
    this.stats = baseStats();
    this.taken = {};
    this.zoneIndex = 0;
    this.arena = null;
    this.stele = null;
    this.reset();
  }

  reset() {
    this.stats = baseStats();
    this.taken = {};
    this.level = 1;
    this.xp = 0;
    this.xpMax = xpNeed(1);
    this.zoneIndex = 0;
    this.wave = 0;
    this.stage = 'explore';     // explore | waves | boss | gate | clear
    this.pending = [];
    this.spawnT = 0;
    this.boss = null;
    this.gate = null;
    this.stele = null;
    this.arena = null;
    this.offer = [];
    this.killsHere = 0;
    this.applyZone(true);
  }

  get zone() {
    return zoneAt(this.zoneIndex);
  }

  get statsOut() {
    return this.stats;
  }

  /** 换群系、清场，回到「无限世界探索」，并在玩家附近放一块新石碑 */
  applyZone(first = false) {
    const g = this.game;
    const z = this.zone;
    this.arena = null;
    this.stele = null;
    if (g.removeArena) g.removeArena();
    g.world.keepClear = null;
    g.world.setZone(z);
    g.bullets.clearInk();
    for (const e of g.enemies) g.scene.remove(e.group);
    g.enemies.length = 0;
    g.pools.clear();
    g.shots.clear();
    if (g.hideStele) g.hideStele();
    if (first) {
      g.player.x = 0;
      g.player.z = 0;
    }
    g.player.hp = Math.min(g.player.hp, this.stats.maxHp);
    this.pending.length = 0;
    this.spawnT = 0;
    this.wave = 0;
    this.stage = 'explore';
    this.boss = null;
    this.gate = null;
    this.killsHere = 0;
    g.clearLater();
    this.placeStele();
    g.updateHud();
  }

  /** 在玩家前方随机方向放一块石碑，偏一点让玩家真的要走 */
  placeStele() {
    const g = this.game;
    const a = Math.random() * TAU;
    const d = STELE_DIST + Math.random() * 10;
    this.stele = { x: g.player.x + Math.sin(a) * d, z: g.player.z + Math.cos(a) * d, t: 0 };
    if (g.buildStele) g.buildStele(this.stele);
  }

  /** 触摸石碑：把此处圈成领地，开始第一波 */
  activateStele() {
    if (!this.stele || this.stage !== 'explore') return false;
    const g = this.game;
    this.arena = { x: this.stele.x, z: this.stele.z, r: ARENA_R };
    this.stele = null;
    if (g.hideStele) g.hideStele();
    // 围墙那一圈不长立牌
    g.world.keepClear = { x: this.arena.x, z: this.arena.z, r: this.arena.r, w: 1.6 };
    g.world.clear();
    g.buildArena();
    g.clampArena(g.player);
    g.banner('领地圈定', `${this.zone.name} · 三波之后见它`, 2.4);
    g.shake(0.4);
    g.sfx('roar');
    g.log.push({ t: g.time, ev: 'stele', zone: this.zone.key });
    this.beginWave(1);
    return true;
  }

  beginWave(n) {
    const g = this.game;
    this.wave = n;
    this.stage = 'waves';
    const cfg = this.zone.waves[Math.min(n - 1, this.zone.waves.length - 1)];
    const list = [];
    const scale = 1 + (this.zoneIndex * 0.15) + (g.loop - 1) * 0.3;
    for (const [kind, count] of Object.entries(cfg)) {
      for (let i = 0; i < Math.round(count * scale); i++) list.push(kind);
    }
    for (let i = list.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [list[i], list[j]] = [list[j], list[i]];
    }
    this.pending = list;
    this.spawnT = 0.6;
    g.banner(`${this.zone.name} · 第 ${n} 波`, `${Object.entries(cfg).map(([k, v]) => `${v} 只`).join(' · ')}`, 2.0);
    g.updateHud();
  }

  spawnBoss() {
    const g = this.game;
    this.stage = 'boss';
    const a = Math.random() * Math.PI * 2;
    const spec = this.zone.boss;
    const hpMul = 1 + this.zoneIndex * 0.12;
    // 刷在玩家前方一圈，场地大了不能还从原点冒出来
    const rr = 12;
    let bx = g.player.x + Math.sin(a) * rr;
    let bz = g.player.z + Math.cos(a) * rr;
    const dx = bx - this.arena.x;
    const dz = bz - this.arena.z;
    const d = Math.hypot(dx, dz);
    const lim = this.arena.r - 4;
    if (d > lim && d > 0.001) {
      bx = this.arena.x + (dx / d) * lim;
      bz = this.arena.z + (dz / d) * lim;
    }
    const boss = makeBoss(spec, bx, bz, g.loop * hpMul);
    boss.hp = boss.maxHp = Math.round(boss.maxHp);
    g.scene.add(boss.group);
    g.enemies.push(boss);
    g.boss = boss;
    this.boss = boss;
    g.banner(this.zone.bossName, this.zone.bossSub, 3.0);
    g.sfx('roar');
    g.shake(0.5);
    g.log.push({ t: g.time, ev: 'boss', zone: this.zone.key });
    g.updateHud();
  }

  /** 区域 Boss 倒下：开门（领地还在，走进门才离开） */
  bossDefeated() {
    const g = this.game;
    this.stage = 'gate';
    this.boss = null;
    const a = Math.random() * Math.PI * 2;
    const gr = this.arena.r * 0.82;
    this.gate = { x: this.arena.x + Math.sin(a) * gr, z: this.arena.z + Math.cos(a) * gr, t: 0 };
    g.toast('纸门开了 · 走进去回到纸页世界');
    g.updateHud();
  }

  /** 走进纸门：领地消散，换群系继续探索（最后一折直接通关） */
  nextZone() {
    const g = this.game;
    if (isFinalZone(this.zoneIndex)) {
      g.victory();
      return;
    }
    this.zoneIndex++;
    g.banner(`第 ${this.zoneIndex + 1} 折 · ${this.zone.name}`, this.zone.sub, 2.8);
    this.applyZone();
  }

  /** 区域 Boss 额外奖励一次三选一。 */
  offerBossReward() {
    this.game.offerUpgrade();
  }

  addXp(n) {
    const g = this.game;
    this.xp += n;
    while (this.xp >= this.xpMax) {
      this.xp -= this.xpMax;
      this.level++;
      this.xpMax = xpNeed(this.level);
      g.offerUpgrade();
    }
    g.updateHud();
  }

  pick(u) {
    const up = UPGRADES.find((x) => x.id === u.id);
    if (!up) return;
    up.apply(this.stats);
    this.taken[u.id] = (this.taken[u.id] || 0) + 1;
    if (up.heal) this.game.player.hp = Math.min(this.stats.maxHp, this.game.player.hp + up.heal);
    this.game.player.hp = Math.min(this.game.player.hp, this.stats.maxHp);
    this.game.toast(`${up.name} · ${up.desc}`);
    this.game.updateHud();
  }

  rollOffer(n = 3) {
    this.offer = rollUpgrades(this.stats, this.taken, n);
    return this.offer;
  }

  /** 供 HUD 用的一句话进度。 */
  get progress() {
    if (this.stage === 'explore') return '探索中 · 找石碑圈地';
    if (this.stage === 'boss') return '区域 Boss';
    if (this.stage === 'gate') return '纸门已开';
    const total = this.zone.waves.length;
    const alive = this.pending.length + this.game.enemies.filter((e) => !e.dead).length;
    return `第 ${this.wave}/${total} 波 · 剩 ${alive}`;
  }

  update(dt) {
    const g = this.game;
    if (g.state !== 'play') return;

    if (this.stage === 'explore') {
      const s = this.stele;
      if (s) {
        s.t += dt;
        const d = Math.hypot(g.player.x - s.x, g.player.z - s.z);
        if (d < STELE_NEAR) this.activateStele();
      }
      return;
    }

    if (this.stage === 'waves') {
      if (this.pending.length) {
        this.spawnT -= dt;
        if (this.spawnT <= 0) {
          this.spawnT = 0.32;
          const kind = this.pending.shift();
          // 场地变大了：刷在玩家外围一圈，而不是场地中心附近
          const a = Math.random() * TAU;
          const rr = 12 + Math.random() * 4;
          let sx = g.player.x + Math.sin(a) * rr;
          let sz = g.player.z + Math.cos(a) * rr;
          const dx = sx - this.arena.x;
          const dz = sz - this.arena.z;
          const d = Math.hypot(dx, dz);
          const lim = this.arena.r - 2.5;
          if (d > lim && d > 0.001) {
            sx = this.arena.x + (dx / d) * lim;
            sz = this.arena.z + (dz / d) * lim;
          }
          g.spawnEnemy(kind, sx, sz, true);
        }
      } else if (!g.enemies.some((e) => !e.dead)) {
        this.spawnT -= dt;
        if (this.spawnT <= -0.9) {
          if (this.wave < this.zone.waves.length) this.beginWave(this.wave + 1);
          else this.spawnBoss();
        }
      }
    } else if (this.stage === 'gate' && this.gate) {
      this.gate.t += dt;
      const d = Math.hypot(g.player.x - this.gate.x, g.player.z - this.gate.z);
      if (d < 1.8) this.nextZone();
    }
  }
}
