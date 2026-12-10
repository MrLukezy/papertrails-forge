// 全局常量、配色与波次配置

export const TILE = 2; // 单块纸片边长（世界单位）
export const CHUNK = 8; // 区块边长（块），仅用于统计「已探索」
export const R_REVEAL = 13.5; // 展开半径（块）：进入后纸片与立牌弹起（要盖住整块战斗场地，否则远处纸片是翻面朝上的牛皮色）
export const R_PRESENT = 15; // 存在半径（块）：超出后折叠并回收（视野要盖住区域围墙外侧）
export const MAX_TILES = 800; // 同时存在的纸片上限（含折叠中的）
export const ARENA_R = 26; // 单个区域的战斗半径（场地面积约 2120 平方单位）
export const SEED = 20261209;

export const C = {
  bg: '#1c130d',
  bgNight: '#0b0a1c',
  page: '#241810',
  ink: '#2a2740',
  inkLight: '#4a4470',
  inkDark: '#1c130d',
  paper: '#f1e4c6',
  paperHi: '#fbf6ea',
  cream: '#fffaf2',
  text: '#5a3a28',
  lantern: '#ffc45a',
  ember: '#ef8a3c',
  red: '#c8552a',
  redDeep: '#a8452a',
  gold: '#d9a441',
};

export const PLAYER = { maxHp: 6, radius: 0.42, walk: 5.4, run: 8.4 };

/** 三波小怪配置；周目越高数量越多 */
export const WAVES = [
  { title: '第一波', sub: '墨团初现', list: { slime: 6 } },
  { title: '第二波', sub: '纸蛾扑灯', list: { slime: 4, moth: 4 } },
  { title: '第三波', sub: '墨菇齐射', list: { slime: 4, moth: 3, spitter: 3 } },
];

export const BOSS_NAME = '墨染巨兽';



