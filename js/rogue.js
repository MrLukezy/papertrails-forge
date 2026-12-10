// 肉鸽流程：一个区域 = 三波小怪 + 一只区域 Boss + 一道纸门。
// 打完 Boss 开门，走进门里进入下一个区域（换群系、换 Boss）。

import { ZONES, zoneAt, isFinalZone } from './zones.js';
import { baseStats, rollUpgrades, UPGRADES, xpNeed } from './upgrades.js';
import { makeBoss } from './bosses.js';
import { ARENA_R } from './config.js';
import { TAU } from './util.js';

export class Rogue {
  constructor(game) {
    this.game = game;
    this.stats = baseStats();
    this.taken = {};
    this.zoneIndex = 0;
    this.arena = { x: 0, z: 0, r: ARENA_R };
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
    this.stage = 'waves';      // waves | boss | gate | clear
    this.pending = [];
    this.spawnT = 0;
    this.boss = null;
    this.gate = null;
    this.offer = [];
    this.killsHere = 0;
    this.applyZone();
  }

  get zone() {
    return zoneAt(this.zoneIndex);
  }

  get statsOut() {
    return this.stats;
  }

  /** 换区：改群系、清场、重置波次。 */
  applyZone() {
    const g = this.game;
    const z = this.zone;
    this.arena = { x: 0, z: 0, r: ARENA_R };
    g.world.setZone(z);
    g.bullets.clearInk();
    for (const e of g.enemies) g.scene.remove(e.group);
    g.enemies.length = 0;
    g.pools.clear();
    g.shots.clear();
    g.player.x = 0;
    g.player.z = 0;
    g.player.hp = Math.min(g.player.hp, this.stats.maxHp);
    this.pending.length = 0;
    this.spawnT = 1.6;
    this.wave = 0;
    this.stage = 'waves';
    this.boss = null;
    this.gate = null;
    this.killsHere = 0;
    g.clearLater();
    if (g.buildArena) g.buildArena();
    this.beginWave(1);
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

  /** 区域 Boss 倒下：开门。 */
  bossDefeated() {
    const g = this.game;
    this.stage = 'gate';
    this.boss = null;
    const a = Math.random() * Math.PI * 2;
    const gr = this.arena.r * 0.82;
    this.gate = { x: Math.sin(a) * gr, z: Math.cos(a) * gr, r: gr, t: 0 };
    g.toast('纸门开了 · 走进去进入下一折');
    g.updateHud();
  }

  nextZone() {
    const g = this.game;
    if (isFinalZone(this.zoneIndex)) {
      g.victory();
      return;
    }
    this.zoneIndex++;
    g.banner(`第 ${this.zoneIndex + 1} 折 · ${this.zone.name}`, this.zone.sub, 2.8);
    this.applyZone();
    g.updateHud();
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
    if (this.stage === 'boss') return '区域 Boss';
    if (this.stage === 'gate') return '纸门已开';
    const total = this.zone.waves.length;
    const alive = this.pending.length + this.game.enemies.filter((e) => !e.dead).length;
    return `第 ${this.wave}/${total} 波 · 剩 ${alive}`;
  }

  update(dt) {
    const g = this.game;
    if (g.state !== 'play') return;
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
      if (d < 1.5) this.nextZone();
    }
  }
}


