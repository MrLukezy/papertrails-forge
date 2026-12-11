// 固定公式数值表：等级/血量/伤害/经验/评估统一从这里出，不散落魔法值。
//
// 锚点（可直接核对的硬约束）：
//   1 级小怪 10 血；玩家 1 级每发纸钉 2 伤 → 5 下打死一只，不能秒杀。
//   1 级升 2 级要 20 经验；1 级小怪给 2 经验 → 正好 10 只升一级。
//   之后每级需求按幂函数走（前期陡 20/50/150，后期越来越慢）。
//   敌人血/伤随等级增长，玩家伤害随等级增长，同级始终约 5~8 下。

/** 升级所需经验：1→2=20、2→3=50、3→4=150，之后 150×(lv/3)^1.7（l4≈245, l10≈1185, l100≈61667）。 */
export const xpNeed = (l) => {
  if (l <= 0) return 1;
  if (l === 1) return 20;
  if (l === 2) return 50;
  if (l === 3) return 150;
  return Math.round(150 * Math.pow(l / 3, 1.7));
};

/** 小怪血量：10 血 × 种类系数 × lv^1.15（1 级正好 10 血档）。 */
export const enemyHp = (base, lv) => {
  const kind = (base || 3) / 3; // 史莱姆 3→1、飞蛾 2→0.67、吐墨 4→1.33
  return Math.max(10, Math.round(10 * kind * Math.pow(Math.max(1, lv), 1.15)));
};

/** 小怪伤害：基础 × (1 + 0.12·(lv−1))，1 级恒定为基础值。 */
export const enemyDmg = (base, lv) => Math.max(1, Math.round(base * (1 + 0.12 * (Math.max(1, lv) - 1))));

/** Boss 血量：约为同级小怪的 12 倍（150 基础 × lv^1.15 × 0.8）。 */
export const bossHp = (base, lv) => Math.round(base * Math.pow(Math.max(1, lv), 1.15) * 0.8);

/** Boss 伤害：基础 × (1 + 0.12·(lv−1))，下限 2。 */
export const bossDmg = (base, lv) => Math.max(2, Math.round(base * (1 + 0.12 * (Math.max(1, lv) - 1))));

/** 击杀小怪经验：同级约 11 只升一级（xpNeed/11），下限 2。 */
export const enemyXp = (lv) => Math.max(2, Math.round(xpNeed(Math.max(1, lv)) / 11));

/** Boss 经验：约 1.5 级（按玩家当前等级给，不按 Boss 绝对等级，避免越级跳十几级）。 */
export const bossXp = (playerLv) => Math.round(xpNeed(Math.max(1, playerLv)) * 1.5);

/** 单次击杀最多给当前等级需求的 30%，硬性防跳级。 */
export const xpCap = (playerLv) => Math.max(2, Math.round(xpNeed(Math.max(1, playerLv)) * 0.3));

/** 玩家每次纸钉伤害倍率（线性成长，形成等级压制）。 */
export const playerDmgMul = (lv) => 1 + 0.28 * (Math.max(1, lv) - 1);

/** 玩家每 5 级 +1 心上限。 */
export const playerHpAdd = (lv) => Math.floor((Math.max(1, lv) - 1) / 5);

/**
 * Boss 战三波小怪等级：跟着玩家走，逐波 +1，最多到 Boss 等级。
 * 玩家 1 级打 10 级 Boss → 1/2/3 级波次；玩家 9 级 → 9/10/10 级。
 */
export const waveLv = (bossLv, waveIndex, playerLv) =>
  Math.min(Math.max(1, bossLv), Math.max(1, playerLv) + Math.min(waveIndex, 2));

/** 野怪等级：跟玩家同级（偶有 -1），不超过该折 Boss 等级。 */
export const wildLv = (bossLv, playerLv, rnd = Math.random()) =>
  Math.min(Math.max(1, bossLv), Math.max(1, playerLv + (rnd < 0.45 ? -1 : 0)));

/** 经验结算：按敌人等级取经验，再用当前等级 30% 封顶（防一跳多级）。 */
export const killXp = (enemyLv, playerLv) => Math.min(enemyXp(enemyLv), xpCap(playerLv));

/** 等级差 ≥ 此值时完全免伤（打不动）。 */
export const DEF_GAP_IMMUNE = 5;

/** 防御力：按等级换算成减伤百分比（1 级 0%，封顶 40%）。 */
export const defPct = (lv) => Math.min(0.4, 0.012 * (Math.max(1, lv) - 1));

/**
 * 伤害结算（攻击方 atkLv 打防御方 defLv）：
 *   1) 等级差 ≥5 → 0（越级完全打不动）
 *   2) 每低 1 级 -18%（最低削到 10%）
 *   3) 再按防御方防御力减伤（Boss 额外 +10%）
 */
export function applyDefense(raw, atkLv, defLv, isBoss = false) {
  const gap = Math.max(1, defLv) - Math.max(1, atkLv);
  if (gap >= DEF_GAP_IMMUNE) return 0;
  const gapMul = gap > 0 ? Math.max(0.1, 1 - gap * 0.18) : 1;
  const pct = Math.min(0.85, defPct(defLv) + (isBoss ? 0.1 : 0));
  return Math.max(0, Math.round(raw * gapMul * (1 - pct)));
}

/** 开战前综合评估：玩家等级+装备评分 vs Boss 等级。 */
export function assess(playerLv, gearScore, bossLv) {
  const power = playerLv + gearScore * 0.5;
  const gap = power - bossLv;
  const tier = gap >= 3 ? '碾压' : gap >= -1 ? '可战' : gap >= -6 ? '苦战' : '难以战胜';
  return { power: Math.round(power), need: bossLv, gap: Math.round(gap), tier, warn: gap < -1 };
}