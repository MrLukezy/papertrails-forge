// 肉鸽流程：
//   无限纸页世界探索（零散野怪 / 商人 / 纸符解谜 / 宝箱）→ 找到石碑触发「圈地」
//   → 三波小怪 → 区域 Boss → 领地消散 → 回到世界自己找下一块石碑（换群系、换 Boss）。
// 没有传送门：关卡之间靠走路探索衔接。领地只在石碑被触发后才存在。

import { zoneAt, isFinalZone } from './zones.js';
import { baseStats, rollUpgrades, UPGRADES, xpNeed } from './upgrades.js';
import { makeBoss } from './bosses.js';
import { ARENA_R } from './config.js';
import { TAU } from './util.js';
import { rollItem, itemScore, itemStatLine, rollStock, POTIONS, RARITY } from './gear.js';
import { playerDmgMul, playerHpAdd, waveLv, wildLv, assess } from './balance.js';

const STELE_NEAR = 3.0;      // 石碑触发半径
const MERCHANT_NEAR = 2.8;   // 商人开摊半径
const RUNE_NEAR = 1.25;      // 纸符踩亮半径
const WILD_MAX = 2;          // 探索时同屏野怪上限（刻意很少）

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
    this.taken = {};
    this.level = 1;
    this.xp = 0;
    this.xpMax = xpNeed(1);
    this.zoneIndex = 0;
    this.wave = 0;
    this.stage = 'explore';     // explore | waves | boss | clear
    this.pending = [];
    this.spawnT = 0;
    this.boss = null;
    this.stele = null;
    this.arena = null;
    this.offer = [];
    this.killsHere = 0;
    // 金币 / 装备 / 药水
    this.gold = 0;
    this.coinMul = 1;
    this.equipped = { weapon: null, armor: null, boots: null, charm: null };
    this.potions = { heal: 1, swift: 0, fury: 0 };
    this.buffs = { swift: 0, fury: 0 };
    // 探索内容
    this.merchant = null;
    this.puzzle = null;
    this.wildT = 4;
    this.clues = 0;
    this.revealed = false;
    this.recalc();
    this.applyZone(true);
  }

  get zone() {
    return zoneAt(this.zoneIndex);
  }

  /** 死亡减半：等级/装备/肉鸽构筑随机减半 */
  halve() {
    this.level = Math.max(1, Math.floor(this.level / 2));
    this.xp = 0;
    this.xpMax = xpNeed(this.level);
    for (const k of Object.keys(this.taken)) {
      const n = this.taken[k];
      const h = Math.random() < 0.5 ? Math.floor(n / 2) : Math.ceil(n / 2);
      if (h <= 0) delete this.taken[k];
      else this.taken[k] = h;
    }
    for (const slot of Object.keys(this.equipped)) {
      if (this.equipped[slot] && Math.random() < 0.5) this.equipped[slot] = null;
    }
    this.recalc();
  }

  /** 数值 = 基础 + 已选升级（重放）+ 装备加成。换装 / 升级后统一重算。 */
  recalc() {
    const s = baseStats();
    for (const [id, n] of Object.entries(this.taken)) {
      const up = UPGRADES.find((x) => x.id === id);
      if (up) for (let i = 0; i < n; i++) up.apply(s);
    }
    let coin = 1;
    for (const it of Object.values(this.equipped)) {
      if (!it) continue;
      s.dmg += it.dmg || 0;
      s.crit = Math.min(0.85, s.crit + (it.crit || 0));
      s.maxHp += it.hp || 0;
      s.move = Math.min(2.6, s.move * (1 + (it.move || 0)));
      s.range += it.range || 0;
      s.luck += it.luck || 0;
      s.pickup += it.pickup || 0;
      if (it.haste) s.cd = Math.max(0.09, s.cd / (1 + it.haste));
      coin += it.coin || 0;
    }
    this.coinMul = coin;
    // 玩家随等级成长（等级压制）：伤害线性、每 5 级 +1 心
    s.dmg = Math.round(s.dmg * playerDmgMul(this.level));
    s.maxHp += playerHpAdd(this.level);
    this.stats = s;
    const g = this.game;
    g.player.hp = Math.min(g.player.hp, s.maxHp);
    if (g.syncHearts) g.syncHearts();
    if (g.updateHud) g.updateHud();
  }

  /** 开局 / 重开：切到本折群系、随机出生点，再进入探索 */
  applyZone(first = false) {
    const g = this.game;
    this.arena = null;
    if (g.removeArena) g.removeArena();
    g.world.keepClear = null;
    g.world.setZone(this.zone);
    if (first) {
      // 出生点每次随机（群系由 setZone 强制，不受坐标影响）
      g.player.x = (Math.random() - 0.5) * 120;
      g.player.z = (Math.random() - 0.5) * 120;
    }
    this.enterExplore(first);
  }

  /** 进入探索态：清场 + 放石碑 / 商人 / 解谜。不切群系、不挪玩家（Boss 后原地保留） */
  enterExplore(first = false) {
    const g = this.game;
    this.stele = null;
    this.merchant = null;
    this.puzzle = null;
    g.bullets.clearInk();
    for (const e of g.enemies) g.scene.remove(e.group);
    g.enemies.length = 0;
    g.pools.clear();
    g.shots.clear();
    if (g.hideStele) g.hideStele();
    if (g.hideMerchant) g.hideMerchant();
    if (g.hidePuzzle) g.hidePuzzle();
    g.player.hp = Math.min(g.player.hp, this.stats.maxHp);
    this.pending.length = 0;
    this.spawnT = 0;
    this.wave = 0;
    this.stage = 'explore';
    this.boss = null;
    this.killsHere = 0;
    this.wildT = 3.5;
    this.clues = 0;
    this.revealed = false;
    g.clearLater();
    this.placeStele(first);
    this.placeMerchant(first);
    this.placePuzzle(first);
    g.updateHud();
  }

  /** 石碑：第一块 20-30 单位；之后 45-70 单位，Boss 彼此远距，真的要走一段去找 */
  placeStele(first = false) {
    const g = this.game;
    const a = Math.random() * TAU;
    const d = (first ? 20 : 45) + Math.random() * (first ? 10 : 25);
    this.stele = { x: g.player.x + Math.sin(a) * d, z: g.player.z + Math.cos(a) * d, t: 0 };
    if (g.buildStele) g.buildStele(this.stele);
  }

  /** 箱子/房子搜刮给一条"信件"线索；集齐 3 条揭示下一只 Boss 位置并启用萤火虫指引 */
  addClue() {
    if (this.revealed) return null;
    this.clues++;
    const z = this.zone;
    const texts = [
      `信笺残页 · 其一：「${z.bossName}」徘徊于${z.name}深处，等级约 ${z.lv}。`,
      `信笺残页 · 其二：其弱点与「${z.bossSub}」相关，切勿近身硬拼。`,
      `信笺残页 · 其三：墨迹指向已明——萤火虫将为你引路。`,
    ];
    const text = texts[Math.min(this.clues - 1, 2)];
    if (this.clues >= 3) {
      this.revealed = true;
      if (this.game.onClueComplete) this.game.onClueComplete();
    }
    if (this.game.updateHud) this.game.updateHud();
    return text;
  }

  /** 商人：第一折必出，之后 60% 概率在探索路上摆摊 */
  placeMerchant(first = false) {
    if (!first && Math.random() > 0.6) return;
    const g = this.game;
    const a = Math.random() * TAU;
    const d = 14 + Math.random() * 9;
    this.merchant = {
      x: g.player.x + Math.sin(a) * d,
      z: g.player.z + Math.cos(a) * d,
      stock: rollStock(this.zoneIndex, this.stats.luck || 0),
      t: 0,
      greeted: false,
    };
    if (g.buildMerchant) g.buildMerchant(this.merchant);
  }

  /** 纸符解谜：宝箱 + 三张散落的纸符，全部踩亮才开箱 */
  placePuzzle(first = false) {
    if (!first && Math.random() > 0.7) return;
    const g = this.game;
    const a = Math.random() * TAU;
    const d = 12 + Math.random() * 8;
    const cx = g.player.x + Math.sin(a) * d;
    const cz = g.player.z + Math.cos(a) * d;
    const runes = [];
    const base = Math.random() * TAU;
    for (let i = 0; i < 3; i++) {
      const ra = base + (i / 3) * TAU + (Math.random() - 0.5) * 0.7;
      const rd = 4.5 + Math.random() * 3;
      runes.push({ x: cx + Math.sin(ra) * rd, z: cz + Math.cos(ra) * rd, on: false, t: 0 });
    }
    this.puzzle = { x: cx, z: cz, runes, open: false, t: 0 };
    if (g.buildPuzzle) g.buildPuzzle(this.puzzle);
  }

  /** 触摸石碑：切到本折群系 + 整体翻板 + 围墙拔地而起，开始第一波 */
  activateStele() {
    if (!this.stele || this.stage !== 'explore') return false;
    const g = this.game;
    if (g.addCheckpoint) g.addCheckpoint(this.stele.x, this.stele.z);
    // 触碑才切群系：Boss 倒下后原地保留旧群系，直到玩家找到下一块碑
    g.world.setZone(this.zone);
    this.arena = { x: this.stele.x, z: this.stele.z, r: ARENA_R };
    this.stele = null;
    if (g.hideStele) g.hideStele();
    // 围墙那一圈不长立牌
    g.world.keepClear = { x: this.arena.x, z: this.arena.z, r: this.arena.r, w: 1.6 };
    if (g.arenaCine) g.arenaCine(this.arena); // 镜头移向围墙
    g.buildArena(); // 围墙缓缓拔地而起
    g.clampArena(g.player);
    // 圈地后野怪让位给战斗
    for (const e of g.enemies) if (e.wild) e.dead = true;
    // 开战前综合评估：玩家等级+装备 vs Boss 等级，打不过就明确警告
    const gearScore = Object.values(this.equipped).reduce((s, it) => s + (it ? (it.rarity + 1) * 2 : 0), 0);
    const a = assess(this.level, gearScore, this.zone.lv);
    if (a.warn) {
      g.banner(`评估：${a.tier}`, `你 Lv.${this.level}（战力${a.power}） vs ${this.zone.bossName} Lv.${this.zone.lv} · 建议先练级/换装`, 3.2);
    } else {
      g.banner('领地圈定', `${this.zone.name} · 评估${a.tier} · 三波之后见它`, 2.4);
    }
    g.shake(0.5);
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
    this.waveLv = waveLv(this.zone.lv, n - 1, this.level);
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
    const rr = 14;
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
    const boss = makeBoss(spec, bx, bz, g.loop * hpMul, this.zone.lv);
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

  /** Boss 倒下：只撤墙、不切场地。原地保留旧群系，下一块石碑靠玩家自己探索。
   *  清场延时到本帧迭代结束之后，避免在子弹/敌人遍历中途清数组。 */
  bossDefeated() {
    const g = this.game;
    this.boss = null;
    this.stage = 'clear';
    const cx = this.arena ? this.arena.x : g.player.x;
    const cz = this.arena ? this.arena.z : g.player.z;
    this.arena = null;
    if (g.retractArena) g.retractArena(cx, cz); // 镜头拉远 + 围墙缓缓撤下
    if (isFinalZone(this.zoneIndex)) {
      g.later(900, () => g.victory());
      return;
    }
    g.toast('领地散了 · 下一块石碑在更远的纸页里');
    g.later(1100, () => {
      if (g.state !== 'play' && g.state !== 'pick' && g.state !== 'shop') return;
      this.zoneIndex++;
      g.banner(`第 ${this.zoneIndex + 1} 折 · ${this.zone.name}`, '石碑藏在更远的纸页里 · 自己去找', 3.0);
      this.enterExplore(false); // 不切群系、不挪玩家，只清场放新碑
    });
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
    this.taken[u.id] = (this.taken[u.id] || 0) + 1;
    this.recalc();
    if (up.heal) this.game.player.hp = Math.min(this.stats.maxHp, this.game.player.hp + up.heal);
    this.game.toast(`${up.name} · ${up.desc}`);
    this.game.updateHud();
  }

  rollOffer(n = 3) {
    this.offer = rollUpgrades(this.stats, this.taken, n);
    return this.offer;
  }

  // ------------------------------------------------------------------ 金币 / 装备 / 药水

  addGold(n) {
    this.gold += Math.round(n);
    this.game.updateHud();
  }

  /** 击杀结算：金币 + 随机掉落（野怪掉率更高；Boss 给大量金币 + 保底金箔装备）。 */
  onKill(e) {
    const boss = e.kind === 'boss';
    const wild = !!e.wild;
    const base = boss ? 60 + this.zoneIndex * 20 : wild ? 2 : 1;
    const gold = Math.round(base * this.coinMul);
    this.gold += gold;
    const events = [{ type: 'gold', n: gold }];
    if (boss) {
      // Boss 必给一件金箔装备，60% 再给一件彩笺以上，外加一瓶回血
      events.push({ type: 'gear', item: rollItem(this.zoneIndex, (this.stats.luck || 0) + 0.3, 2) });
      if (Math.random() < 0.6) events.push({ type: 'gear', item: rollItem(this.zoneIndex, 0.3, 1) });
      events.push({ type: 'potion', kind: 'heal' });
    } else {
      const luck = this.stats.luck || 0;
      const r = Math.random();
      const gearP = wild ? 0.1 + luck * 0.3 : 0.035;
      const potP = wild ? 0.3 + luck * 0.4 : 0.1;
      if (r < gearP) events.push({ type: 'gear', item: rollItem(this.zoneIndex, luck) });
      else if (r < potP) {
        const kinds = ['heal', 'heal', 'swift', 'fury'];
        events.push({ type: 'potion', kind: kinds[(Math.random() * kinds.length) | 0] });
      }
    }
    this.game.updateHud();
    return events;
  }

  /** 捡装备：更强就换上（旧的折金币），否则直接折金币。 */
  equipItem(it) {
    const g = this.game;
    const cur = this.equipped[it.slot];
    const tag = `${RARITY[it.rarity].name}·${it.name}`;
    if (itemScore(it) > itemScore(cur)) {
      this.equipped[it.slot] = it;
      let back = 0;
      if (cur) {
        back = Math.max(3, Math.floor(cur.price * 0.35));
        this.gold += back;
      }
      this.recalc();
      g.toast(`装备 ${tag} · ${itemStatLine(it)}${back ? `（旧件折 ${back} 金币）` : ''}`);
      g.sfx('heal');
      return { equipped: true, back };
    }
    const back = Math.max(2, Math.floor(it.price * 0.3));
    this.gold += back;
    g.toast(`${tag} 不如身上这件 · 折成 ${back} 金币`);
    g.updateHud();
    return { equipped: false, back };
  }

  addPotion(kind) {
    if (!POTIONS[kind]) return;
    this.potions[kind] = (this.potions[kind] || 0) + 1;
    this.game.toast(`捡到 ${POTIONS[kind].name} · ${POTIONS[kind].desc}`);
    this.game.sfx('pick');
    this.game.updateHud();
  }

  usePotion(kind) {
    const g = this.game;
    if (g.state !== 'play' || !POTIONS[kind] || !(this.potions[kind] > 0)) return false;
    this.potions[kind]--;
    if (kind === 'heal') {
      if (g.player.hp >= this.stats.maxHp) {
        this.potions[kind]++;
        g.toast('生命已满 · 先留着');
        return false;
      }
      g.player.hp = Math.min(this.stats.maxHp, g.player.hp + 2);
      g.toast('纸浆饮 · 回复 2 点生命');
      g.confetti.burst(g.player.x, 1, g.player.z, 14, ['#8fbf6a', '#fbf6ea'], 4, 1);
    } else {
      this.buffs[kind] = 12;
      g.toast(`${POTIONS[kind].name} · ${POTIONS[kind].desc}`);
      g.confetti.burst(g.player.x, 1, g.player.z, 14, kind === 'swift' ? ['#6fa3d8', '#fbf6ea'] : ['#c8552a', '#ffc45a'], 4, 1);
    }
    g.sfx('heal');
    g.updateHud();
    return true;
  }

  /** 商人购买 */
  buy(i) {
    const g = this.game;
    const m = this.merchant;
    if (!m || !m.stock[i] || m.stock[i].sold) return false;
    const s = m.stock[i];
    const price = s.type === 'gear' ? s.item.price : POTIONS[s.kind].price;
    if (this.gold < price) {
      g.toast(`金币不够 · 还差 ${price - this.gold}`);
      return false;
    }
    this.gold -= price;
    s.sold = true;
    if (s.type === 'gear') this.equipItem(s.item);
    else {
      this.potions[s.kind] = (this.potions[s.kind] || 0) + 1;
      g.toast(`买下 ${POTIONS[s.kind].name}`);
      g.sfx('heal');
    }
    g.updateHud();
    return true;
  }

  /** 看广告免费拿走（金币不足时）：不扣金币，直接成交 */
  grantFree(i) {
    const g = this.game;
    const m = this.merchant;
    if (!m || !m.stock[i] || m.stock[i].sold) return false;
    const s = m.stock[i];
    s.sold = true;
    if (s.type === 'gear') this.equipItem(s.item);
    else {
      this.potions[s.kind] = (this.potions[s.kind] || 0) + 1;
      g.toast(`广告免费拿走 ${POTIONS[s.kind].name}`);
      g.sfx('heal');
    }
    g.updateHud();
    return true;
  }

  // ------------------------------------------------------------------ 探索内容

  /** 零散野怪：很少、很弱，打了给经验和掉落 */
  updateWild(dt) {
    const g = this.game;
    const wild = g.enemies.filter((e) => e.wild && !e.dead);
    // 走远了的野怪悄悄散掉
    for (const e of wild) {
      if (Math.hypot(e.x - g.player.x, e.z - g.player.z) > 30) e.dead = true;
    }
    this.wildT -= dt;
    if (this.wildT > 0 || wild.length >= WILD_MAX) return;
    this.wildT = 6.5 + Math.random() * 4;
    const a = Math.random() * TAU;
    const d = 11 + Math.random() * 6;
    const x = g.player.x + Math.sin(a) * d;
    const z = g.player.z + Math.cos(a) * d;
    const kind = Math.random() < 0.72 ? 'slime' : 'moth';
    const e = g.spawnEnemy(kind, x, z, true);
    e.wild = true;
    e.setLevel(wildLv(this.zone.lv, this.level));
    e.hp = e.maxHp = Math.max(2, Math.round(e.maxHp * 0.7));
  }

  /** 商人靠近开摊；交易过一次后走远即收摊走人（限制次数） */
  updateMerchant(dt) {
    const g = this.game;
    const m = this.merchant;
    if (!m) return;
    m.t += dt;
    const d = Math.hypot(g.player.x - m.x, g.player.z - m.z);
    if (m.leaving) {
      if (d > MERCHANT_NEAR + 1.6) {
        this.merchant = null;
        if (g.hideMerchant) g.hideMerchant();
        g.toast('商人收摊走了');
      }
      return;
    }
    if (d < MERCHANT_NEAR && !m.greeted && g.state === 'play') {
      m.greeted = true;
      g.openShop();
    } else if (d > MERCHANT_NEAR + 1.6) {
      m.greeted = false;
    }
  }

  /** 纸符解谜：踩亮三张纸符开箱 */
  updatePuzzle(dt) {
    const g = this.game;
    const pz = this.puzzle;
    if (!pz || pz.open) return;
    pz.t += dt;
    let lit = 0;
    for (const r of pz.runes) {
      r.t += dt;
      if (!r.on && Math.hypot(g.player.x - r.x, g.player.z - r.z) < RUNE_NEAR) {
        r.on = true;
        g.sfx('pop');
        g.confetti.burst(r.x, 0.4, r.z, 12, ['#ffc45a', '#fbf6ea'], 4, 1);
      }
      if (r.on) lit++;
    }
    if (lit === 3) {
      pz.open = true;
      const clue = this.addClue();
      if (clue && g.showLetter) g.showLetter(clue);
      const gold = Math.round((12 + this.zoneIndex * 3) * this.coinMul);
      this.gold += gold;
      g.toast(`纸符齐了 · 宝箱开启：${gold} 金币`);
      g.sfx('win');
      g.confetti.burst(pz.x, 0.8, pz.z, 30, ['#ffc45a', '#d9a441', '#fbf6ea'], 6, 1.3);
      const kinds = ['heal', 'swift', 'fury'];
      this.addPotion(kinds[(Math.random() * 3) | 0]);
      if (Math.random() < 0.4) this.equipItem(rollItem(this.zoneIndex, (this.stats.luck || 0) + 0.15));
      g.log.push({ t: g.time, ev: 'puzzle', zone: this.zone.key });
      g.updateHud();
    }
  }

  /** 供 HUD 用的一句话进度。 */
  get progress() {
    if (this.stage === 'explore') {
      return this.revealed ? '萤火虫引路 · 去找 Boss' : `探索中 · 信件线索 ${this.clues}/3`;
    }
    if (this.stage === 'boss') return '区域 Boss';
    if (this.stage === 'clear') return '领地正在消散…';
    const total = this.zone.waves.length;
    const alive = this.pending.length + this.game.enemies.filter((e) => !e.dead && !e.wild).length;
    return `第 ${this.wave}/${total} 波 · 剩 ${alive}`;
  }

  update(dt) {
    const g = this.game;
    if (g.state !== 'play') return;

    // buff 计时
    if (this.buffs.swift > 0) this.buffs.swift = Math.max(0, this.buffs.swift - dt);
    if (this.buffs.fury > 0) this.buffs.fury = Math.max(0, this.buffs.fury - dt);

    if (this.stage === 'explore') {
      this.updateWild(dt);
      this.updateMerchant(dt);
      this.updatePuzzle(dt);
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
          const we = g.spawnEnemy(kind, sx, sz, true);
          we.setLevel(this.waveLv || this.zone.lv);
        }
      } else if (!g.enemies.some((e) => !e.dead)) {
        this.spawnT -= dt;
        if (this.spawnT <= -0.9) {
          if (this.wave < this.zone.waves.length) this.beginWave(this.wave + 1);
          else this.spawnBoss();
        }
      }
    }
  }
}
