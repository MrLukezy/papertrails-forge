// 固定公式数值表：所有等级/血量/伤害/经验/评估统一从这里出，避免散落魔法值。
// 设计参考（通用 roguelike/RPG 曲线范式，未联网核实具体游戏）：
//   经验曲线前期陡（20/50/150）后期指数，抑制"一波升十几级"；
//   敌人血量/伤害随等级超线性（幂函数），保证越级打不动；
//   玩家随等级线性成长，形成"等级压制"手感。

/** 升级所需经验：1→2=20, 2→3=50, 3→4=150，之后 ×2.2 指数增长（后期极难）。 */
export const xpNeed = (l) => (l <= 3 ? [20, 50, 150][l - 1] : Math.floor(150 * Math.pow(2.2, l - 3)));

/** 击杀普通怪经验：约为同级升级需求的 1/10（同级约 10 只升一级）。 */
export const enemyXp = (lv) => Math.max(1, Math.round(xpNeed(lv) / 10));

/** Boss 经验：约同级升级需求的 2 倍（一只 Boss ≈ 2 级，奖励丰厚但不会跳十几级）。 */
export const bossXp = (lv) => Math.round(xpNeed(lv) * 2);

/** 敌人血量：base × (lv/10)^1.6（超线性，越级打不动）。 */
export const enemyHp = (base, lv) => Math.max(2, Math.round(base * Math.pow(lv / 10, 1.6)));

/** 敌人伤害：base × (lv/10)^1.3。 */
export const enemyDmg = (base, lv) => Math.max(1, Math.round(base * Math.pow(lv / 10, 1.3)));

/** Boss 血量：base × (lv/10)^1.8（比小怪更陡）。 */
export const bossHp = (base, lv) => Math.round(base * Math.pow(lv / 10, 1.8));

/** Boss 伤害：base × (lv/10)^1.4。 */
export const bossDmg = (base, lv) => Math.max(2, Math.round(base * Math.pow(lv / 10, 1.4)));

/** 玩家伤害随等级线性成长（等级压制来源）。 */
export const playerDmgMul = (lv) => 1 + 0.15 * (lv - 1);

/** 玩家每 5 级 +1 心上限。 */
export const playerHpAdd = (lv) => Math.floor((lv - 1) / 5);

/** Boss 战三波小怪等级：boss.lv-4 / -2 / -0（如 10 级 Boss → 6/8/10 级波次）。 */
export const waveLv = (bossLv, waveIndex) => Math.max(1, bossLv - [4, 2, 0][Math.min(waveIndex, 2)]);

/** 开战前综合评估：玩家等级+装备评分 vs Boss 等级。 */
export function assess(playerLv, gearScore, bossLv) {
  const power = playerLv + gearScore * 0.5;
  const gap = power - bossLv;
  const tier = gap >= 3 ? '碾压' : gap >= -1 ? '可战' : gap >= -6 ? '苦战' : '难以战胜';
  return { power: Math.round(power), need: bossLv, gap: Math.round(gap), tier, warn: gap < -1 };
}