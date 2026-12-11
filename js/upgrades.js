// 肉鸽成长：升级池 + 玩家数值。
// 每次升级从 3 张里挑 1 张，Boss 战后额外给一次三选一。

export function baseStats() {
  return {
    dmg: 2,          // 每发纸钉伤害
    cd: 0.46,        // 开火间隔（秒）
    shotSpeed: 11,   // 弹速
    count: 1,        // 每次齐射的弹数
    spread: 0.16,    // 多弹时的扇形角度
    pierce: 0,       // 可穿透的额外目标数
    homing: 0,       // 追踪强度（0 不追）
    crit: 0.05,      // 暴击率
    critMul: 2,
    explode: 0,      // 命中爆炸半径（0 不炸）
    slow: 0,         // 命中减速秒数
    range: 14.5,     // 自动索敌距离（场地变大后要够得着）
    move: 1,         // 移速倍率
    maxHp: 6,
    pickup: 2.0,     // 拾取半径
    lifesteal: 0,    // 击杀回血（每 N 杀回 1 点，0 = 不触发）
    luck: 0,         // 掉落概率加成
  };
}

export const UPGRADES = [
  { id: 'edge', name: '锋锐', desc: '纸钉伤害 +1', icon: '✎', max: 8, apply: (s) => { s.dmg += 1; } },
  { id: 'haste', name: '疾射', desc: '开火间隔 -12%', icon: '⌁', max: 6, apply: (s) => { s.cd = Math.max(0.09, s.cd * 0.88); } },
  { id: 'multi', name: '双发', desc: '每次齐射 +1 枚纸钉', icon: '≡', max: 5, apply: (s) => { s.count += 1; s.spread = Math.min(0.7, s.spread + 0.06); } },
  { id: 'pierce', name: '穿透', desc: '纸钉多穿透 1 个目标', icon: '➶', max: 4, apply: (s) => { s.pierce += 1; } },
  { id: 'homing', name: '追踪', desc: '纸钉会拐向最近的墨怪', icon: '≈', max: 4, apply: (s) => { s.homing = Math.min(6, s.homing + 1.4); } },
  { id: 'burst', name: '爆裂', desc: '命中时墨迹炸开，波及周围', icon: '✷', max: 4, apply: (s) => { s.explode = Math.min(3.2, (s.explode || 0) + 0.9); } },
  { id: 'crit', name: '暴击', desc: '暴击率 +12%', icon: '✦', max: 5, apply: (s) => { s.crit = Math.min(0.75, s.crit + 0.12); } },
  { id: 'frost', name: '凝墨', desc: '命中让墨怪变慢 0.5 秒', icon: '❄', max: 3, apply: (s) => { s.slow = Math.min(1.6, s.slow + 0.5); } },
  { id: 'swift', name: '轻羽', desc: '移动速度 +10%', icon: '➤', max: 6, apply: (s) => { s.move = Math.min(2, s.move * 1.1); } },
  { id: 'paper', name: '厚纸', desc: '生命上限 +1，并回复 1 点', icon: '▭', max: 5, apply: (s) => { s.maxHp += 1; }, heal: 1 },
  { id: 'blood', name: '血墨', desc: '每击败 5 只墨怪回复 1 点生命', icon: '❥', max: 3, apply: (s) => { s.lifesteal = (s.lifesteal || 0) + 1; } },
  { id: 'range', name: '远目', desc: '自动索敌距离 +1.6', icon: '◎', max: 4, apply: (s) => { s.range = Math.min(20, s.range + 1.6); } },
  { id: 'luck', name: '拾荒', desc: '墨怪更容易掉落补给', icon: '∈', max: 3, apply: (s) => { s.luck += 0.18; } },
  { id: 'fastshot', name: '快箭', desc: '纸钉飞行速度 +18%', icon: '↗', max: 4, apply: (s) => { s.shotSpeed = Math.min(26, s.shotSpeed * 1.18); } },
];

/** 每级需要的经验；前期快后期慢，配合"敌人按等级给经验"使 100 级可达。 */
export const xpNeed = (level) => 8 + Math.floor(level * 2);

/** 从还没满级的池子里抽 n 张不重复的卡。 */
export function rollUpgrades(stats, taken, n = 3) {
  const pool = UPGRADES.filter((u) => (taken[u.id] || 0) < u.max);
  const src = pool.length >= n ? pool.slice() : UPGRADES.slice();
  const out = [];
  while (out.length < n && src.length) out.push(src.splice((Math.random() * src.length) | 0, 1)[0]);
  return out;
}
