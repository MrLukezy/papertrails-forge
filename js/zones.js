// 区域表：每个区域有自己的地面群系、雾色、小怪配比和 Boss。
// 玩家被限制在当前区域里，打败区域 Boss 才会开出通往下一区的纸门。

import { B } from './world.js';

export const ZONES = [
  {
    key: 'meadow',
    name: '草甸',
    sub: '第一折 · 墨团爬满纸面',
    biome: B.MEADOW,
    fog: '#1f2a19',
    bg: '#1a2416',
    accent: '#9cc468',
    boss: 'slimeking',
    bossName: '墨团巨像',
    bossSub: '跳落震地 · 三连墨环',
    waves: [
      { slime: 12 },
      { slime: 14, moth: 4 },
      { slime: 12, moth: 6, spitter: 4 },
    ],
  },
  {
    key: 'forest',
    name: '松林',
    sub: '第二折 · 纸蛾循灯而来',
    biome: B.FOREST,
    fog: '#16211a',
    bg: '#121b15',
    accent: '#6f9a62',
    boss: 'mothqueen',
    bossName: '纸蛾母',
    bossSub: '俯冲撕纸 · 鳞粉螺旋',
    waves: [
      { moth: 13 },
      { moth: 12, slime: 8 },
      { moth: 12, spitter: 6, slime: 8 },
    ],
  },
  {
    key: 'desert',
    name: '沙丘',
    sub: '第三折 · 墨菇在沙下齐射',
    biome: B.DESERT,
    fog: '#2b2418',
    bg: '#241d13',
    accent: '#ecd9ae',
    boss: 'sporeking',
    bossName: '墨菇王',
    bossSub: '五连孢子 · 毒圈封路',
    waves: [
      { spitter: 12 },
      { spitter: 10, slime: 10 },
      { spitter: 12, moth: 8, slime: 8 },
    ],
  },
  {
    key: 'snow',
    name: '雪原',
    sub: '第四折 · 灯影在雪里闪',
    biome: B.SNOW,
    fog: '#1a2030',
    bg: '#151a28',
    accent: '#dfe9f7',
    boss: 'lanternwraith',
    bossName: '灯影',
    bossSub: '瞬闪冲撞 · 灯火环爆',
    waves: [
      { slime: 15 },
      { moth: 12, slime: 10 },
      { moth: 10, spitter: 10, slime: 10 },
    ],
  },
  {
    key: 'blossom',
    name: '花林',
    sub: '终折 · 墨染巨兽收笔',
    biome: B.BLOSSOM,
    fog: '#2a1620',
    bg: '#22121a',
    accent: '#f3c3d0',
    boss: 'inkbeast',
    bossName: '墨染巨兽',
    bossSub: '两段变化 · 看清预警再闪避',
    waves: [
      { slime: 15, moth: 8 },
      { spitter: 12, moth: 12 },
      { slime: 15, moth: 12, spitter: 12 },
    ],
  },
];

export const zoneAt = (i) => ZONES[Math.min(i, ZONES.length - 1)];
export const isFinalZone = (i) => i >= ZONES.length - 1;

