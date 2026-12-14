import {registerRegion,guardArea,leaveDen} from './regions.js';
import {savePage} from './bookmark.js';
// 肉鸽流程：
//   无限纸页世界探索（零散野怪 / 商人 / 奇观解谜 / 宝箱）→ 找到石碑触发「圈地」
//   → 三波小怪 → 区域 Boss → 领地消散 → 回到世界自己找下一块石碑（换群系、换 Boss）。
// 没有传送门：关卡之间靠走路探索衔接。领地只在石碑被触发后才存在。

import { makeStop, objective, updateStop, updateLandscape, RARE, point, required, recoverMail } from './expedition.js';
import { zoneAt, isFinalZone, waveCount, waveLimit } from './zones.js';
import { baseStats, rollUpgrades, UPGRADES, xpNeed, applyPaths, applyGrowth, pathOf, points } from './upgrades.js';
import { makeBoss } from './bosses.js';
import { ARENA_R } from './config.js';
import { TAU } from './util.js';
import { rollItem, itemScore, itemStatLine, rollStock, POTIONS, RARITY } from './gear.js';
import { playerDmgMul, playerHpAdd, waveLv, wildLv } from './balance.js';

const STELE_NEAR = 3.0;      // 石碑触发半径
const MERCHANT_NEAR = 2.8;   // 商人开摊半径
// 赶路只在新地点遇敌。首只教学怪计入本段额度，停步与来回绕圈不能累积出怪。
export const TRAIL_ENCOUNTERS = 5;
const TRAIL_SPACING = 16;
const TRAIL_DELAY = 8;
const LETTER_REST = 9;
const STELE_REST = 10;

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
    this.unread=[];this.guard=null;this.exitPoint=null;
    this.game.sparks?.clear();
    this.game.burstTime=this.game.critTime=0;
    this.taken = {};
    this.game.chain = this.game.chainT = this.game.lightCd = 0;
    this.wardT = 0;
    this.orbit=0;this.surgeUntil=0;this.eclipseUntil=0;
    this.retryBoss = false;
    this.retryWave=0;
    this.firstChoice = false;
    this.giftUsed = false;
    this.tales = [];
    this.adUses = {};
    this.cargo = null;
    this.lootedHouses = new Set();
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
    applyPaths(s, this.taken);
    applyGrowth(s,this.taken,this.level);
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
    g.camLook.set(g.player.x, 0.6, g.player.z);
    this.enterExplore(first);
  }

  /** 进入探索态：清场 + 放石碑 / 商人 / 解谜。不切群系、不挪玩家（Boss 后原地保留） */
  enterExplore(first = false, retry = false) {
    const g = this.game;
    this.stele = null;
    this.merchant = null;
    this.puzzle = null;
    g.mobs.prepare(this.zoneIndex);
    g.bullets.clearInk();
    for (const e of g.enemies) g.removeEnemy(e);
    g.enemies.length = 0;
    g.pools.clear();
    g.shots.clear();
    g.fx.clear();
    g.chainT=0;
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
    this.wildT = first ? 0.35 : 3.5;
    this.wildSites = [];
    this.wildSteps = 0;
    this.wildXP = 0;
    this.wildX=g.player.x;this.wildZ=g.player.z;
    if(!retry && g.collection){g.look=g.collection.active;this.trial=0;}
    this.terrainSpeed = 1;
    this.stop = null;
    this.returning = retry;
    this.blocked = false;
    this.pressT = 0;
    g.world.stop = null;
    g.nearHouse = g.nearNpc = g.nearPuzzle = null;
    if(first)this.lootedHouses.clear();
    document.getElementById('letter').classList.remove('on');
    this.clues = 0;
    this.revealed = false;
    g.clearLater();
    g.world.keepClear = null;
    this.placeStele(first);
    // 捡起后 guide 会清空，原址仍留给玩家看信、试操作和选路。
    this.letterSpot = this.guide;
    this.origin = this.exitPoint || { x:g.player.x, z:g.player.z };
    this.exitPoint=null;
    if(!retry){
      this.placeMerchant(first);
      this.placePuzzle(first);
      registerRegion(this);
      g.world.locate(g.player.z);
      if(g.world.local===this.stop)updateStop(this,0);
    }
    const local=g.world.local||this.stop;
    g.vista.show(local,local?.index??this.zoneIndex);
    g.updateHud();
  }

  /** 石碑：首折沿故事路线布置在回声廊以北，后续为商人与奇遇留出岔路 */
  placeStele(first = false) {
    const g = this.game;
    const a = Math.PI + (Math.random() - 0.5) * (first ? .4 : 1.05);
    this.route = a;
    const d = first ? 213 : 142 + Math.random() * 10;
    this.firstTrail = first;
    this.guide = first ? {name:'家书',x:g.player.x+Math.sin(a)*23,z:g.player.z+Math.cos(a)*23} : null;
    const start=this.exitPoint||g.player;
    this.stele = { name:'石碑', x: start.x + Math.sin(a) * d, z: start.z + Math.cos(a) * d, t: 0 };
    if (g.buildStele) g.buildStele(this.stele);
  }

  /** 搜寻驿舍和解谜获得残页，集齐三条发放捎信奖励 */
  addClue() {
    if (this.revealed) return null;
    this.clues++;
    const z = this.zone;
    const texts = [
      `「${z.chapter}」的信封上，压着一片来自${z.name}的叶子。`,
      `页边的批注写着「${z.bossSub}」。`,
      '三片信纸拼出一幅山水画。山那头，有人也提着一盏灯。',
    ];
    const text = texts[Math.min(this.clues - 1, 2)];
    if (this.clues >= 3) {
      this.revealed = true;
      if (this.game.onClueComplete) this.game.onClueComplete();
    }
    if (this.game.updateHud) this.game.updateHud();
    return text;
  }

  /** 商人：首折和偶数折必出，其余折有 60% 概率在岔路摆摊 */
  placeMerchant(first = false) {
    if (!first && this.zoneIndex % 2 === 0 && Math.random() > 0.6) return;
    const g = this.game;
    this.merchant = {
      name:'纸摊商人', ...point(this,first?57:51,first?-36:(this.zoneIndex%2?25:-25)),
      stock: rollStock(this.zoneIndex, this.stats.luck || 0),
      t: 0,
      greeted: false,
    };
    if (g.buildMerchant) g.buildMerchant(this.merchant);
  }

  /** 每折只生成一座可解的奇观。 */
  placePuzzle() {
    this.stop = makeStop(this);
    this.game.world.stop = this.stop;
    this.puzzle = this.stop.puzzle;
    this.game.buildPuzzle(this.puzzle);
  }

  get goal() { return objective(this); }
  get locked() { return this.stage==='explore' && !!required(this); }

  /** 触摸石碑：切到本折群系 + 围墙拔地而起，开始第一波 */
  activateStele() {
    if (!this.stele || this.stage !== 'explore') return false;
    this.debugEnter=false;
    const g = this.game;
    if (this.locked) {
      if (!this.blocked) {
        this.blocked = true;
        this.stop.detour=null;
        g.banner('石碑尚未解封','请返回'+required(this).name+' · 点行程查看',2.5);
      }
      return false;
    }
    leaveDen(this);
    const retry = this.retryBoss;
    this.retryBoss = false;
    if (g.addCheckpoint) g.addCheckpoint(this.stele.x, this.stele.z);
    g.world.stop = null;
    this.stop = null;
    this.terrainSpeed = 1;
    this.pressX=g.player.x;this.pressZ=g.player.z;this.pressT=0;
    this.pressTip=false;
    // 战斗和探索共享同一片地形。
    document.getElementById('letter').classList.remove('on');
    g.bullets.clearInk(); g.pools.clear(); g.shots.clear();
    this.arena = { x: this.stele.x, z: this.stele.z, r: ARENA_R };
    this.stele = this.guide = this.letterSpot = null;
    if (g.hideStele) g.hideStele();
    // 围墙那一圈不长立牌
    g.world.keepClear = { x: this.arena.x, z: this.arena.z, r: this.arena.r, w: 1.6 };
    if (g.arenaCine) g.arenaCine(this.arena); // 镜头移向围墙
    g.buildArena(); // 围墙缓缓拔地而起
    g.clampArena(g.player);
    // 圈地后野怪让位给战斗
    for (const e of g.enemies) if (e.wild) e.dead = true;
    g.hideMerchant();
    g.hidePuzzle();
    this.merchant = null;
    this.puzzle = null;
    g.pickups.clear();
    g.player.inv = Math.max(g.player.inv, 0.55);
    g.shake(0.5);
    g.sfx('roar');
    g.log.push({ t: g.time, ev: 'stele', zone: this.zone.key });
    if (retry) {
      this.wave = this.zone.waves.length;
      this.spawnBoss();
    } else {
      if(this.retryWave)g.lightCd=0;
      this.beginWave(this.retryWave||1);
      this.retryWave=0;
    }
    return true;
  }

  beginWave(n) {
    const g = this.game;
    this.wave = n;
    if(n>1 && !this.zoneIndex && g.player.hp<this.stats.maxHp){
      g.player.hp++;
      g.fx.wave(g.player.x,g.player.z,1.2,0x7bffd2);
      g.toast('灯阵回暖 · 生命 +1');
    }
    if(!this.zoneIndex && n===this.zone.waves.length && !this.potions.heal){
      this.addPotion('heal');
    }
    if(n===1) {
      g.lightCd=0;
      g.setHint('右下点「燃灯」 · 震退敌人，消除近身墨弹');
    }
    this.stage = 'waves';
    const cfg = this.zone.waves[Math.min(n - 1, this.zone.waves.length - 1)];
    this.waveLv = waveLv(this.zone.lv, n - 1, this.level);
    const list = [];
    for (const [kind, count] of Object.entries(cfg)) {
      for (let i = 0; i < count; i++) list.push(kind);
    }
    this.waveScale=this.zone.waveBudget[n-1]/waveCount(cfg);
    // 每组以近战领队，队形留出的缺口随波次转动。
    this.pending = [];
    while (list.length) this.pending.push(list.splice(Math.floor(Math.random() * list.length),1)[0]);
    this.spawnIndex = 0;
    this.heading = Math.PI + (n - 1) * 2.1;
    this.spawnT = n === 1 ? 0.9 : 0.55;
    // 圈内按阵型分组，保持小队之间的反应时间。
    this.waveGap = Math.max(0.6, 1.05 - 0.05 * this.zoneIndex);
    this.fieldT = 4;
    const form = this.zone.forms[n - 1];
    const tip = { 迎面:'向两侧拉开距离', 两翼:'两侧来敌，穿过中路', 缺口:'沿包围圈的空隙突围', 回旋:'顺着来敌方向绕行' };
    g.banner(n === 1 ? this.zone.sub : form + '阵 · 第 ' + n + ' 波', tip[form], 1.9);
    g.updateHud();
  }

  spawnBoss() {
    const g = this.game;
    this.stage = 'boss';
    // 首折通过三波试炼，给第一次见到墨主的玩家一管完整生命。
    if(!this.zoneIndex && g.player.hp<this.stats.maxHp){
      g.player.hp=this.stats.maxHp;
      g.fx.wave(g.player.x,g.player.z,1.6,0x7bffd2);
      g.toast('灯阵点亮 · 生命回满');
    }
    g.lightCd = 0;
    g.chainT = 0;
    g.pools.clear();
    g.bullets.clearInk();
    const a = Math.PI + (Math.random() - 0.5) * 0.55;
    const spec = this.zone.boss;
    const hpMul = (1 + (g.loop - 1) * 0.45) * (1.39 + this.zoneIndex*.062);
    this.pressX=g.player.x;this.pressZ=g.player.z;this.pressT=0;
    const rr = 6.4;
    let bx = g.player.x + Math.sin(a) * rr;
    let bz = g.player.z + Math.cos(a) * rr;
    const dx = bx - this.arena.x;
    const dz = bz - this.arena.z;
    const d = Math.hypot(dx, dz);
    const lim = this.arena.r - 3;
    if (d > lim) {
      const inward = Math.atan2(this.arena.x - g.player.x, this.arena.z - g.player.z);
      bx = g.player.x + Math.sin(inward) * rr;
      bz = g.player.z + Math.cos(inward) * rr;
    }

    const boss = makeBoss(spec, bx, bz, hpMul, this.zone.lv);
    boss.hp = boss.maxHp = Math.round(boss.maxHp);
    g.scene.add(boss.group);
    g.enemies.push(boss);
    g.boss = boss;
    this.boss = boss;
    g.banner(this.zone.bossName, this.zone.bossSub, 1.35);
    document.getElementById('hint').classList.remove('on');
    g.fx.wave(bx,bz,2.6,0xff692c);
    g.sfx('roar');
    g.shake(0.5);
    g.log.push({ t: g.time, ev: 'boss', zone: this.zone.key });
    g.updateHud();
  }

  /** Boss 倒下：只撤墙、不切场地。原地保留旧群系，下一块石碑靠玩家自己探索。
   *  清场延时到本帧迭代结束之后，避免在子弹/敌人遍历中途清数组。 */
  bossDefeated() {
    const g = this.game;
    this.finishSeconds=isFinalZone(this.zoneIndex)?Math.max(1,Math.ceil(g.time)):0;
    g.recordPage((g.loop-1)*10+this.zoneIndex+1,this.finishSeconds);
    this.boss = null;
    this.stage = 'clear';
    const cx = this.arena ? this.arena.x : g.player.x;
    const cz = this.arena ? this.arena.z : g.player.z;
    this.exitPoint={x:cx,z:cz-38};
    this.arena = null;
    if (g.retractArena) g.retractArena(cx, cz); // 镜头拉远 + 围墙缓缓撤下
    this.clearT = 1.05;
    g.player.hp = Math.min(this.stats.maxHp, g.player.hp + 2);
    g.banner(this.zone.chapter + ' · 收复', '金箔入袋 · 纸灯回复 2 点生命', 1);
  }

  // 结算完全由游戏时钟驱动。终章不发牌，避免弹窗盖住结局。
  finishPage() {
    const g = this.game;
    if (isFinalZone(this.zoneIndex)) { g.victory(this.finishSeconds); return; }
    const page = this.zone;
    this.unread.push(page);
    this.zoneIndex++;
    this.enterExplore(false);
    g.lastPage=page.story;
    g.nextHeading();
    savePage(g);
  }

  readReward(){
    if(!this.unread.length||this.stage!=='explore'||this.game.state!=='play')return;
    this.game.offerUpgrade(this.unread[0]);
  }

  addXp(n, offer = true) {
    const g = this.game;
    this.xp += n;
    while (this.xp >= this.xpMax) {
      this.xp -= this.xpMax;
      this.level++;
      this.xpMax = xpNeed(this.level);
      this.recalc();
      if (offer) g.offerUpgrade();
    }
    g.updateHud();
  }

  pick(u) {
    const up = UPGRADES.find((x) => x.id === u.id);
    if (!up || (this.taken[u.id] || 0) >= up.max) return;
    this.taken[u.id] = (this.taken[u.id] || 0) + 1;
    this.recalc();
    if (up.heal) this.game.player.hp = Math.min(this.stats.maxHp, this.game.player.hp + up.heal);
    const path = pathOf(up.id);
    const n = path && points(path, this.taken);
    this.game.fx?.inscribe(this.game.player,path,up.id,n);
    this.game.toast(n === 3 || n === 6 ? path.name + '成型 · ' + path.perks[n/3-1] : up.name + ' · ' + up.desc);
    this.game.updateHud();
  }

  rollOffer(n = 3, previous = []) {
    this.offer = rollUpgrades(this.stats, this.taken, n, previous);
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
    const base = boss ? 60 + this.zoneIndex * 20 : wild && !e.escort ? 2 : 1;
    const gold = Math.round(base * this.coinMul);
    this.gold += gold;
    const events = [{ type: 'gold', n: gold }];
    if(e.den){
      e.den.down=true;this.guard=null;
      this.game.bullets.clearInk();this.game.pools.clear();
      this.gold+=24;
      events.push({type:'gear',item:rollItem(e.den.area,this.stats.luck||0,1)});
      this.game.banner(e.name+' · 平息','拾得二十四金与纸具',1.8);
    }else if (e.rare !== undefined) {
      recoverMail(this,e.rare);
      this.stop && (this.stop.caught=true);
      events.push({type:'gear',item:rollItem(this.zoneIndex,this.stats.luck||0,1)});
      this.game.fx.wave(e.x,e.z,2.6,0xffcc55);
    } else if (boss) {
      // Boss 必给一件金箔装备，60% 再给一件彩笺以上，外加一瓶回血
      events.push({ type: 'gear', item: rollItem(this.zoneIndex, (this.stats.luck || 0) + 0.3, 2) });
      if (Math.random() < 0.6) events.push({ type: 'gear', item: rollItem(this.zoneIndex, 0.3, 1) });
      events.push({ type: 'potion', kind: 'heal' });
    } else {
      const luck = this.stats.luck || 0;
      const r = Math.random();
      const gearP = (wild ? 0.1 + luck * 0.3 : 0.035)*(e.rewardScale??1);
      const potP = (wild ? 0.3 + luck * 0.4 : 0.1)*(e.rewardScale??1);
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
      g.toast(`获得 ${POTIONS[s.kind].name}`);
      g.sfx('heal');
    }
    g.updateHud();
    return true;
  }

  // ------------------------------------------------------------------ 探索内容

  /** 沿途只容纳一个小队，清场后还须走进新地块。 */
  updateWild(dt) {
    const g = this.game, p = g.player;
    const sites = this.wildSites;
    let occupied = false;
    for (const e of g.enemies) {
      if (!e.wild || e.dead) continue;
      if ((e.x-p.x)**2 + (e.z-p.z)**2 > 30*30) e.dead = true;
      else occupied = true;
    }
    if (!this.stele || this.returning || sites.length >= TRAIL_ENCOUNTERS) return;
    const start = this.origin;
    const nearStart = start && (start.x-p.x)**2 + (start.z-p.z)**2 < 10**2;
    const opening = this.firstTrail && !sites.length && nearStart;
    // 只有玩家主动走出距离才允许触发，出生点也不例外。
    if (!p.moving || !this.wildSteps) return;
    this.wildT = Math.max(0, this.wildT - dt);
    const firstRare=this.firstTrail && this.puzzle?.open && !this.stop?.hunted;
    if (occupied || (this.wildT > 0 && !firstRare)) return;
    const s = this.stele, letter = this.letterSpot, m = this.merchant;
    if ((s.x-p.x)**2 + (s.z-p.z)**2 < STELE_REST**2) return;
    if (letter && (letter.x-p.x)**2 + (letter.z-p.z)**2 < LETTER_REST**2) return;
    if (m && (m.x-p.x)**2 + (m.z-p.z)**2 < 5**2) return;
    const q=this.puzzle, npc=this.stop?.npc;
    if(q && (q.x-p.x)**2+(q.z-p.z)**2<10**2) return;
    if(npc && (npc.x-p.x)**2+(npc.z-p.z)**2<5**2) return;
    const house=this.stop?.shrine;
    if(house && (house.x-p.x)**2+(house.z-p.z)**2<5**2) return;
    const c=this.stop?.chimes;
    if(c && (c.x-p.x)**2+(c.z-p.z)**2<13**2)return;
    // 后续折从上一个首领战场出发，先给玩家走出战场的时间。
    if (!opening && !sites.length && nearStart) return;
    // 兼容旧书签中的单个出生点和击败点。新书签记录整组，绕圈不会刷第二队。
    const blocked=(x,z,range)=>sites.some(site=>{
      const near=pt=>pt&&(pt.x-x)**2+(pt.z-z)**2<range*range;
      return near(site)||near(site.spawn)||near(site.kill)||site.spawns?.some(near)||site.kills?.some(near);
    });
    if(blocked(p.x,p.z,TRAIL_SPACING))return;
    const rare=!opening && this.stop && !this.stop.hunted &&
      (firstRare || sites.length>=2 || !this.firstTrail);
    const site={x:p.x,z:p.z,spawns:[]};
    const a=this.route+(opening?0:(Math.random()-.5)*.6);
    const d=opening?5.8:6.25+Math.random()*1.1;
    const group=opening?['slime']:rare?['courier','skitter','moth']:
      sites.length%2?['slime','skitter','moth']:['skitter','slime','spitter','moth'];
    if(!opening&&this.zoneIndex>=3)group.push(this.zoneIndex%2?'moth':'slime');
    // 横向错开，近战先接触。不给第一封信、谜题和对话区域塞怪。
    const keepOut=(x,z)=>{
      const near=(pt,r)=>pt&&(pt.x-x)**2+(pt.z-z)**2<r*r;
      return near(letter,LETTER_REST)||near(m,4)||near(s,6)||near(q,7)||near(npc,4)||near(house,4)||near(c,9)||blocked(x,z,TRAIL_SPACING);
    };
    const slots=[0,-.43,.43,-.78,.78,-1.14,1.14,-1.62,1.62,-2.12,2.12,Math.PI];
    for(const offset of slots){
      if(site.spawns.length===group.length)break;
      const i=site.spawns.length,kind=group[i],reach=d+(kind==='spitter'?1.3:i%2*.6);
      const x=p.x+Math.sin(a+offset)*reach,z=p.z+Math.cos(a+offset)*reach;
      if(!opening && keepOut(x,z))continue;
      site.spawns.push({x,z});
    }
    if(!opening&&site.spawns.length<2)return;
    sites.push(site);
    this.wildT=TRAIL_DELAY+(opening?0:Math.random()*3);
    const lv=wildLv(this.zone.lv,this.level);
    for(const [i,{x,z}] of site.spawns.entries()){
      const kind=group[i],e=g.spawnEnemy(kind,x,z,true);
      e.wild=true;e.site=site;e.setLevel(lv);
      if(kind==='courier'){
        this.stop.hunted=true;
        e.hp=e.maxHp=Math.round(e.maxHp*(this.firstTrail?1.5:2.25));
        e.rare=this.stop.rarity;e.name=RARE[e.rare];e.cool=.46;
        g.banner(e.name+'出没',['横移躲开扑击','从扇形墨弹间穿过','离开脚下的墨印'][e.rare],2.1);
        g.sfx('warn');
      }else{
        e.escort=i>0;
        e.rewardScale=e.escort?.4:1;
        e.hp=e.maxHp=Math.max(2,Math.round(e.maxHp*(e.escort?.48:.7)));
      }
    }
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
        this.merchant = null;if(this.stop)this.stop.shop=null;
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

  finishPuzzle(place,s=this.stop) {
    const g=this.game;
    if(this.stage!=='explore'||!s||!place?.board.solved)return;
    if(place===s.chimes){
      if(place.done || required(this)!==place)return;
      place.done=true;
      g.banner('回声廊 · 双曲相和','风铃念出了阿笺的名字 · 去碑前听回声',3.2);
      g.log.push({ev:'chimes',t:g.time});
    }else{
      if(place!==s.puzzle || place.open)return;
      place.open=true;
      // 机关藏有整封家书。维持旧版三枚印记的线索与补给总量。
      while(s===this.stop && !this.revealed && this.clues<3)this.addClue();
      const gold=Math.round((12+s.index*3)*this.coinMul);
      this.gold+=gold;
      this.addPotion(['heal','swift','fury'][(Math.random()*3)|0]);
      if(Math.random()<.4)this.equipItem(rollItem(s.index,(this.stats.luck||0)+.15));
      g.toast('宝匣已开 · '+gold+' 金与补给');
      g.banner(place.name+' · '+place.board.rule.name,s!==this.stop?'旧日谜题已解 · 宝物已收好':this.firstTrail?'塔里传来风铃声 · 去回声廊':'宝物已收好 · 前往'+this.zone.name+'碑',2.6);
      g.log.push({t:g.time,ev:'puzzle',zone:zoneAt(s.index).key,kind:place.board.rule.kind});
    }
    s.detour=null;
    g.fx.wave(place.x,place.z,5,0xffce65);
    g.sealFlash=.38;
    document.getElementById('letter').classList.remove('on');
    g.sfx('win');
    g.confetti.burst(place.x,.8,place.z,30,['#ffc45a','#d9a441','#fbf6ea'],6,1.3);
    g.updateHud();
  }

  /** 供 HUD 用的一句话进度。 */
  get progress() {
    if (this.stage === 'explore') {
      if(this.guard)return this.guard.name+' · '+Math.ceil(Math.hypot(this.guard.x-this.game.player.x,this.guard.z-this.game.player.z))+' 步';
      const target=this.goal, q=this.puzzle;
      if(!target) return '寻碑';
      const d=Math.ceil(Math.hypot(this.game.player.x-target.x,this.game.player.z-target.z));
      if(this.game.field?.active)return '走上机关 · 站定操作';
      if(target===this.stop?.chimes && d<=5)return '回声廊 · 听铃';
      return (target===this.stele?this.zone.name+'碑':target.name)+' · '+d+' 步';
    }
    if (this.stage === 'boss') return this.zone.chapter + ' · 墨主';
    if (this.stage === 'clear') return '领地正在消散…';
    const total = this.zone.waves.length;
    const alive = this.pending.length + this.game.enemies.filter((e) => !e.dead && !e.wild).length;
    return `第 ${this.wave}/${total} 波 · 剩 ${alive}`;
  }

  update(dt) {
    const g = this.game;
    if (g.state !== 'play') return;

    this.wardT = Math.max(0, this.wardT - dt);
    if (this.stage === 'clear') {
      this.clearT -= dt;
      if (this.clearT <= 0) this.finishPage();
      return;
    }
    // buff 计时
    if (this.buffs.swift > 0) this.buffs.swift = Math.max(0, this.buffs.swift - dt);
    if (this.buffs.fury > 0) this.buffs.fury = Math.max(0, this.buffs.fury - dt);

    if (this.stage === 'explore') {
      const local=g.world.local;
      if(local && local!==g.vista.stop)g.vista.show(local,local.index);
      guardArea(this);
      const hero=g.player;
      if(hero.moving){
        this.wildSteps+=Math.min(.5,Math.hypot(hero.x-hero.prevX,hero.z-hero.prevZ));
        if(this.wildXP && (hero.x-this.wildX)**2+(hero.z-this.wildZ)**2>2.5**2){
          const xp=this.wildXP;this.wildXP=0;
          this.addXp(xp);
          if(g.state!=='play')return;
        }
      }
      if(local===this.stop)updateStop(this,dt);
      else {
        if(local)updateLandscape(this,local,dt);
        else this.terrainSpeed=1;
        if(this.stop?.depart && Math.hypot(hero.x-this.origin.x,hero.z-this.origin.z)<34)this.stop.depart=false;
      }
      if(!this.guard && !g.field?.active && local===this.stop){
        this.updateWild(dt);
        this.updateMerchant(dt);
      }
      if (g.state !== 'play') return;
      if(this.puzzle)this.puzzle.t+=dt;
      const s = this.stele;
      if (s) {
        s.t += dt;
        const d = Math.hypot(g.player.x - s.x, g.player.z - s.z);
        if(d>8)this.blocked=false;
        if (d < STELE_NEAR && (this.locked || this.returning || this.debugEnter)) {
          this.debugEnter=false;this.activateStele();
        }
        else if (this.guide && Math.hypot(g.player.x-this.guide.x,g.player.z-this.guide.z)<3.05) {
          this.guide = null;
          this.firstChoice = true;
          if (!Object.keys(this.taken).length) {
            g.addTrailReward();
            return;
          }
        }
      }
      return;
    }

    // 只在实战中对久留同一小块地面的角色落印。有明显预警，走出圈即规避。
    const p=g.player;
    if((this.stage==='boss'||this.stage==='waves') && g.enemies.some(e=>!e.dead)){
      if((p.x-this.pressX)**2+(p.z-this.pressZ)**2>2.3**2) {
        this.pressX=p.x; this.pressZ=p.z; this.pressT=0;
      } else if((this.pressT+=dt) >= (this.stage==='boss'?1.15:1.85)) {
        this.pressT=0;
        g.pools.spawn(p.x,p.z,this.stage==='boss'?2.9:2.55,1.95,'seal');
        g.sfx('warn');
        if (!this.pressTip) { g.setHint('脚下起墨 · 走出红圈再回击');this.pressTip=true; }
      }
    }
    if (this.stage === 'waves') {
      if (this.zone.field && this.wave > 1) {
        this.fieldT -= dt;
        if (this.fieldT <= 0) {
          this.fieldT = this.wave === 3 ? 4.4 : 6;
          g.pools.spawn(g.player.x, g.player.z, 1.7, 2.8, this.zone.field);
        }
      }
      if (this.pending.length) {
        this.spawnT -= dt;
        const cap=waveLimit(this.zoneIndex,this.wave,g.quality===0);
        if(this.spawnT<=0&&g.enemies.length<cap){
          const group=this.spawnIndex++;
          const size=group%2===0||this.wave===3?2:1;
          const form=this.zone.forms[this.wave-1];
          const angle=form==='迎面'?((group%5)-2)*.32
            :form==='两翼'?(group%2?1:-1)*(1.3+(group%3)*.23)
            :form==='回旋'?group*.81:(group%7-3)*.69;
          const n=Math.min(size,this.pending.length,cap-g.enemies.length);
          let lead;
          for(let j=0;j<n;j++){
            let index=this.pending.findIndex(k=>j===0?k!=='spitter':k!==lead);
            if(index<0)index=0;
            const kind=this.pending.splice(index,1)[0];
            if(j===0)lead=kind;
            const side=(j-(n-1)/2)*.38;
            const a=this.heading+angle+side;
            const rr=7.25+Math.random()*1.6+(kind==='spitter'?1:0);
            let sx=g.player.x+Math.sin(a)*rr,sz=g.player.z+Math.cos(a)*rr;
            if(Math.hypot(sx-this.arena.x,sz-this.arena.z)>this.arena.r-1.2){
              const inward=Math.atan2(this.arena.x-g.player.x,this.arena.z-g.player.z)+Math.sin(a-side)+side;
              sx=g.player.x+Math.sin(inward)*rr;
              sz=g.player.z+Math.cos(inward)*rr;
            }
            const we=g.spawnEnemy(kind,sx,sz,true);
            we.setLevel(this.waveLv);
            we.rewardScale=this.waveScale;
            we.maxHp=we.hp=Math.max(2,Math.round(we.hp*(this.zoneIndex?.82:.72)));
          }
          this.spawnT=this.pending.length?this.waveGap+(group%4===3?.7:0)
            :(this.wave===this.zone.waves.length?2.6:2.2);
        }
      } else if (!g.enemies.some((e) => !e.dead)) {
        this.spawnT -= dt;
        if (this.spawnT <= 0) {
          if (this.wave < this.zone.waves.length) this.beginWave(this.wave + 1);
          else this.spawnBoss();
        }
      }
    }
  }
}
