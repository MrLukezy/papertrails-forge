// 首折保留 10 血、五发、十杀升级的起点。后续等级和构筑分别影响基础伤害与清场效率。
export const xpNeed = lv => 20 + 10 * (Math.max(1,lv) - 1);
export const playerDmgMul = lv => 1 + 0.22 * (Math.max(1, lv) - 1);
export const playerHpAdd = lv => Math.floor((Math.max(1, lv) - 1) / 5);

export function enemyHp(base, lv) {
  const depth = Math.max(0, lv - 1);
  return Math.max(10, Math.round(10 * (base / 3) * playerDmgMul(lv) * (1 + 0.095 * depth + 0.006 * depth * depth)));
}
export const enemyDmg = (base, lv) => base + (lv >= 18 ? 1 : 0);
export const bossDmg = (base, lv) => Math.min(4, base, 2 + Math.floor(lv / 12));
// 等级对应章节强度，不随玩家临时换装、服药或选牌补血。
export const bossHp = (base, lv) => Math.round(base * (0.68 + 0.048 * lv + 0.016 * (lv - 3) ** 2) * (0.95 + 0.24 * lv));

export const enemyXp = lv => Math.max(2, Math.round(xpNeed(lv) / Math.min(18, 10 + lv * 0.32)));
export const xpCap = lv => Math.max(2, Math.round(xpNeed(lv) * 0.3));
export const killXp = (enemyLv, playerLv) => Math.min(enemyXp(enemyLv), xpCap(playerLv));
export const bossXp = playerLv => xpNeed(playerLv);

export const waveLv = (bossLv, waveIndex, playerLv) =>
  Math.max(1, Math.min(bossLv, playerLv + (waveIndex === 2 ? 1 : 0)));
export const wildLv = (bossLv, playerLv, rnd = Math.random()) =>
  Math.max(1, Math.min(bossLv, playerLv - (rnd < 0.35 ? 1 : 0)));

/** 等级差 ≥ 此值时完全免伤（打不动）。 */
export const DEF_GAP_IMMUNE = 5;

/** 防御力：按等级换算成减伤百分比（1 级 0%，封顶 22%）。 */
export const defPct = (lv) => Math.min(0.22, 0.009 * (Math.max(1, lv) - 1));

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
  return Math.max(1, Math.round(raw * gapMul * (1 - pct)));
}
