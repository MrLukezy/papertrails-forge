// 区域表：10 折，每折一个群系+一只带等级的 Boss。
// 开放世界漫游：Boss 彼此远距分布；线索（信件）集齐后萤火虫指引下一只。
// 难度随等级递增，最终 Boss 需角色 100 级+。

import { B } from './world.js';

export const ZONES = [
  { key: 'meadow',   name: '草甸', sub: '第一折 · 墨团爬满纸面', biome: B.MEADOW,  fog: '#1f2a19', bg: '#1a2416', accent: '#9cc468', boss: 'slimeking',    bossName: '墨团巨像', bossSub: '跳落震地 · 三连墨环', lv: 10,  waves: [{ slime: 12 }, { slime: 14, moth: 4 }, { slime: 12, moth: 6, spitter: 4 }] },
  { key: 'forest',   name: '松林', sub: '第二折 · 纸蛾循灯而来', biome: B.FOREST,  fog: '#16211a', bg: '#121b15', accent: '#6f9a62', boss: 'mothqueen',    bossName: '纸蛾母',   bossSub: '俯冲撕纸 · 鳞粉螺旋', lv: 20,  waves: [{ moth: 13 }, { moth: 12, slime: 8 }, { moth: 12, spitter: 6, slime: 8 }] },
  { key: 'desert',   name: '沙丘', sub: '第三折 · 墨菇在沙下齐射', biome: B.DESERT, fog: '#2b2418', bg: '#241d13', accent: '#ecd9ae', boss: 'sporeking',    bossName: '墨菇王',   bossSub: '五连孢子 · 毒圈封路', lv: 30,  waves: [{ spitter: 12 }, { spitter: 10, slime: 10 }, { spitter: 12, moth: 8, slime: 8 }] },
  { key: 'snow',     name: '雪原', sub: '第四折 · 灯影在雪里闪', biome: B.SNOW,    fog: '#1a2030', bg: '#151a28', accent: '#dfe9f7', boss: 'lanternwraith',bossName: '灯影',     bossSub: '瞬闪冲撞 · 灯火环爆', lv: 40,  waves: [{ slime: 15 }, { moth: 12, slime: 10 }, { moth: 10, spitter: 10, slime: 10 }] },
  { key: 'blossom',  name: '花林', sub: '第五折 · 墨染巨兽收笔', biome: B.BLOSSOM, fog: '#2a1620', bg: '#22121a', accent: '#f3c3d0', boss: 'inkbeast',     bossName: '墨染巨兽', bossSub: '两段变化 · 看清预警再闪避', lv: 50, waves: [{ slime: 15, moth: 8 }, { spitter: 12, moth: 12 }, { slime: 15, moth: 12, spitter: 12 }] },
  { key: 'meadow2',  name: '草甸·深', sub: '第六折 · 纸狼巡猎', biome: B.MEADOW,  fog: '#1f2a19', bg: '#1a2416', accent: '#9cc468', boss: 'paperwolf',    bossName: '纸狼',     bossSub: '群狼包抄 · 扑咬连击', lv: 60,  waves: [{ slime: 16, moth: 6 }, { moth: 14, spitter: 6 }, { slime: 16, moth: 10, spitter: 6 }] },
  { key: 'forest2',  name: '松林·深', sub: '第七折 · 墨蛟翻浪', biome: B.FOREST,  fog: '#16211a', bg: '#121b15', accent: '#6f9a62', boss: 'inkserpent',   bossName: '墨蛟',     bossSub: '蜿蜒冲撞 · 墨浪环喷', lv: 70,  waves: [{ moth: 16, slime: 8 }, { spitter: 14, moth: 8 }, { moth: 16, spitter: 10, slime: 8 }] },
  { key: 'desert2',  name: '沙丘·深', sub: '第八折 · 灯王焚野', biome: B.DESERT, fog: '#2b2418', bg: '#241d13', accent: '#ecd9ae', boss: 'lanternking',  bossName: '灯王',     bossSub: '火环连爆 · 灯柱封路', lv: 80,  waves: [{ spitter: 16, slime: 8 }, { slime: 16, moth: 10 }, { spitter: 16, moth: 12, slime: 8 }] },
  { key: 'snow2',    name: '雪原·深', sub: '第九折 · 雪巫唤寒', biome: B.SNOW,    fog: '#1a2030', bg: '#151a28', accent: '#dfe9f7', boss: 'snowwitch',    bossName: '雪巫',     bossSub: '寒环减速 · 冰锥齐射', lv: 90,  waves: [{ slime: 18, moth: 8 }, { moth: 16, spitter: 10 }, { slime: 18, moth: 12, spitter: 10 }] },
  { key: 'origin',   name: '墨源', sub: '终折 · 墨源收笔', biome: B.BLOSSOM, fog: '#2a1620', bg: '#22121a', accent: '#f3c3d0', boss: 'originink',    bossName: '墨源',     bossSub: '百级门槛 · 全招齐出', lv: 100, waves: [{ slime: 20, moth: 10 }, { spitter: 18, moth: 12 }, { slime: 20, moth: 14, spitter: 12 }] },
];

export const zoneAt = (i) => ZONES[Math.min(i, ZONES.length - 1)];
export const isFinalZone = (i) => i >= ZONES.length - 1;