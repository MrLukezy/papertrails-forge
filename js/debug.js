// 调试钩子：供自检脚本（tools/*-test.mjs / perf-probe / wx-verify）驱动游戏。
import { rollItem } from './gear.js';
import { BUILD } from './build.js';

export function installDebug(game) {
  const api = {
    state: () => ({
      state: game.state,
      mode: game.mode,
      wave: game.rogue.wave,
      loop: game.loop,
      kills: game.kills,
      score: game.score,
      hp: game.player.hp,
      maxHp: game.rogue.stats.maxHp,
      x: +game.player.x.toFixed(2),
      z: +game.player.z.toFixed(2),
      time: +game.time.toFixed(2),
      fps: +game.fps.toFixed(1),
      tiles: game.world.list.length,
      arena: game.rogue.arena ? { x: game.rogue.arena.x, z: game.rogue.arena.z, r: game.rogue.arena.r } : null,
      stele: game.rogue.stele ? { x: +game.rogue.stele.x.toFixed(2), z: +game.rogue.stele.z.toFixed(2) } : null,
      arenaWall: !!game.wall,
      zone: { index: game.rogue.zoneIndex, key: game.rogue.zone.key, name: game.rogue.zone.name, boss: game.rogue.zone.boss },
      stage: game.rogue.stage,
      waves: game.rogue.zone.waves.length,
      level: game.rogue.level,
      xp: game.rogue.xp,
      xpMax: game.rogue.xpMax,
      upgrades: { ...game.rogue.taken },
      stats: { ...game.rogue.stats },
      gate: null,
      gold: game.rogue.gold,
      coinMul: +game.rogue.coinMul.toFixed(2),
      potions: { ...game.rogue.potions },
      buffs: { swift: +game.rogue.buffs.swift.toFixed(1), fury: +game.rogue.buffs.fury.toFixed(1) },
      equipped: Object.fromEntries(Object.entries(game.rogue.equipped).map(([k, it]) => [k, it ? { name: it.name, rarity: it.rarity, slot: it.slot } : null])),
      merchant: game.rogue.merchant ? { x: +game.rogue.merchant.x.toFixed(2), z: +game.rogue.merchant.z.toFixed(2), stock: game.rogue.merchant.stock.length } : null,
      puzzle: game.rogue.puzzle ? { open: game.rogue.puzzle.open, kind: game.rogue.puzzle.board.rule.kind, moves: game.rogue.puzzle.board.actions.length } : null,
      wild: game.enemies.filter((e) => e.wild && !e.dead).length,
      revealR: game.world.revealR,
      biome: game.world.forceBiome,
      wallAnim: game.wallAnim ? game.wallAnim.dir : 0,
      darts: game.shots.list.length,
      pools: game.pools.list.length,
      enemies: game.enemies.map((e) => ({ id: e.id, kind: e.kind, sub: e.sub || null, hp: e.hp, maxHp: e.maxHp, state: e.state, phase: e.phase, x: +e.x.toFixed(2), z: +e.z.toFixed(2) })),
      boss: game.boss ? { name: game.boss.name, sub: game.boss.sub, hp: game.boss.hp, maxHp: game.boss.maxHp, phase: game.boss.phase, ratio: +(game.boss.ratio || 0).toFixed(3), dmg: game.boss.atkDmg, state: game.boss.state } : null,
      night: +game.world.night.toFixed(2),
      quality: game.quality,
      log: game.log,
    }),
    start: () => game.start(),
    reveal: () => { game.rogue.clues = 3; game.rogue.revealed = true; if (game.onClueComplete) game.onClueComplete(); return true; },
    god: (on = true) => (game.god = on),
    teleport: (x, z) => {
      game.player.x = x;
      game.player.z = z;
    },
    attack: () => game.tryAttack(),
    killAll: () => {
      for (const e of [...game.enemies]) if (!e.dead) e.kill(game);
      if (game.rogue) game.rogue.pending.length = 0;
    },
    hurtBoss: (n) => game.boss && game.boss.damage(n, 0, 1, game),
    xp: (n = 20) => game.rogue.addXp(n),
    hurtPlayer: (n) => game.hurtPlayer(n, 'debug'),
    setNight: (on) => { game.nightMode = !!on; game.world.nightTarget = on ? 1 : 0; game.nightHold = 45; },
    move: (x, z) => { game.stick.vec.x = x; game.stick.vec.z = z; },
    mobs: (n = 20) => {
      const kinds = ['slime', 'moth', 'spitter','skitter'];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = 5 + (i % 4) * 1.6;
        game.spawnEnemy(kinds[i % kinds.length], game.player.x + Math.sin(a) * r, game.player.z + Math.cos(a) * r, true);
      }
      return game.enemies.length;
    },
    pickUpgrade: (i = 0) => game.chooseUpgrade(i),
    giveGold: (n = 100) => game.rogue.addGold(n),
    potion: (kind = 'heal') => game.rogue.usePotion(kind),
    givePotion: (kind = 'heal') => game.rogue.addPotion(kind),
    giveItem: (zone = 0) => game.rogue.equipItem(rollItem(zone, 0.3)),
    buy: (i = 0) => game.rogue.buy(i),
    shopNow: () => {
      const m = game.rogue.merchant;
      if (!m) return false;
      game.player.x = m.x;
      game.player.z = m.z + 1.5;
      return true;
    },
    closeShop: () => game.closeShop(),
    wildNow: () => {
      game.rogue.wildT = 0;
      return true;
    },
    puzzleNow: () => {
      const pz = game.rogue.puzzle;
      if (!pz) return false;
      game.player.x = pz.x;
      game.player.z = pz.z+2;
      return true;
    },
    stele: () => (game.rogue.stele ? { x: +game.rogue.stele.x.toFixed(2), z: +game.rogue.stele.z.toFixed(2) } : null),
    goStele: () => {
      const s = game.rogue.stele;
      if (!s) return false;
      // 流程用例跳到已解封的碑。解谜和锁定判定另在实走用例覆盖。
      if(game.rogue.locked) {
        game.rogue.guide=null;
        game.rogue.stop.shrine.looted=true;
        game.rogue.stop.npc.visited=true;
        if(game.rogue.stop.chimes)game.rogue.stop.chimes.done=true;
        const q=game.rogue.puzzle;
        q.open=true;
      }
      const a = Math.random() * Math.PI * 2;
      game.rogue.debugEnter=true;
      game.player.x = s.x + Math.sin(a) * 1.6;
      game.player.z = s.z + Math.cos(a) * 1.6;
      return true;
    },
    activate: () => game.rogue.activateStele(),
    bossNow: () => { if (game.rogue.stage === 'explore') game.rogue.activateStele(); game.rogue.pending.length = 0; for (const e of [...game.enemies]) if (!e.dead) e.kill(game); game.rogue.wave = game.rogue.zone.waves.length; game.rogue.spawnT = -9; return true; },
    build: BUILD,
    game: () => game,
  };
  window.__pt = api;
  return api;
}