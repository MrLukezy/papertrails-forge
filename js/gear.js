// 装备 / 金币 / 药水：
//   四个装备槽（纸兵 / 纸甲 / 纸靴 / 纸符），三档稀有度（素纸 / 彩笺 / 金箔）。
//   野怪与宝箱随机掉装备，商人随机摆摊卖装备和药水；捡到更强的自动换上，旧的折成金币。

export const SLOTS = ['weapon', 'armor', 'boots', 'charm'];
export const SLOT_NAME = { weapon: '纸兵', armor: '纸甲', boots: '纸靴', charm: '纸符' };
export const RARITY = [
  { name: '素纸', color: '#efe0c2', mul: 1 },
  { name: '彩笺', color: '#6fa3d8', mul: 1.7 },
  { name: '金箔', color: '#ffc45a', mul: 2.6 },
];

export const NAMES = {
  weapon: [['纸裁刀', '竹骨笔', '折纸剑'], ['彩笺长锋', '朱砂判笔', '云纹纸枪'], ['金箔裁云刃', '墨龙点睛笔', '千页断章']],
  armor: [['草纸护心', '牛皮纸甲', '硬壳纸铠'], ['彩笺叠甲', '蜡封纸胄', '云纹护页'], ['金箔百褶甲', '墨玉封页', '天工纸龙鳞']],
  boots: [['纸草鞋', '轻折履', '牛皮纸靴'], ['彩笺快靴', '风纹纸履', '踏云折靴'], ['金箔逐风靴', '流光纸翼', '千里一页']],
  charm: [['平安纸签', '墨点符', '折角书签'], ['彩笺福签', '朱印纸符', '回纹书扣'], ['金箔天书残页', '墨凤尾签', '万象纸印']],
};

/** 掷一件装备：zone 越深 / luck 越高，越容易出高档。minRarity 保底稀有度（Boss 掉落用）。 */
export function rollItem(zone = 0, luck = 0, minRarity = 0) {
  const r = Math.random() + zone * 0.045 + luck * 0.5;
  const rarity = Math.max(minRarity, r > 0.94 ? 2 : r > 0.66 ? 1 : 0);
  const m = RARITY[rarity].mul * (1 + zone * 0.1);
  const slot = SLOTS[(Math.random() * SLOTS.length) | 0];
  const it = { slot, rarity, name: NAMES[slot][rarity][(Math.random() * 3) | 0] };
  const j = () => 0.85 + Math.random() * 0.3;
  if (slot === 'weapon') {
    it.dmg = Math.max(1, Math.round(1.2 * m * j()));
    if (rarity >= 1) it.crit = +(0.05 * m * j()).toFixed(2);
    if (rarity === 2) it.haste = +(0.1 * j()).toFixed(2);
  } else if (slot === 'armor') {
    it.hp = Math.max(1, Math.round(1.1 * m * j()));
    if (rarity >= 1) it.coin = +(0.12 * m * j()).toFixed(2);
  } else if (slot === 'boots') {
    it.move = +(0.07 * m * j()).toFixed(2);
    it.pickup = +(0.4 * m * j()).toFixed(1);
    if (rarity === 2) it.move = +(it.move + 0.06).toFixed(2);
  } else {
    it.luck = +(0.1 * m * j()).toFixed(2);
    it.range = +(0.8 * m * j()).toFixed(1);
    if (rarity >= 1) it.crit = +(0.04 * m * j()).toFixed(2);
    if (rarity === 2) it.coin = +(0.15 * j()).toFixed(2);
  }
  it.price = Math.round((30 + rarity * 36) * (0.9 + Math.random() * 0.25));
  return it;
}

/** 装备评分：用来决定「捡到的要不要自动换上」。 */
export function itemScore(it) {
  if (!it) return -1;
  return (it.dmg || 0) * 3 + (it.hp || 0) * 2.6 + (it.move || 0) * 26 + (it.crit || 0) * 20 +
    (it.haste || 0) * 16 + (it.range || 0) * 0.8 + (it.luck || 0) * 6 + (it.pickup || 0) * 1.2 + (it.coin || 0) * 8 + it.rarity * 0.5;
}

/** 一行属性说明。 */
export function itemStatLine(it) {
  const bits = [];
  if (it.dmg) bits.push(`伤害+${it.dmg}`);
  if (it.hp) bits.push(`生命+${it.hp}`);
  if (it.move) bits.push(`移速+${Math.round(it.move * 100)}%`);
  if (it.crit) bits.push(`暴击+${Math.round(it.crit * 100)}%`);
  if (it.haste) bits.push(`攻速+${Math.round(it.haste * 100)}%`);
  if (it.range) bits.push(`索敌+${it.range}`);
  if (it.luck) bits.push(`掉落+${Math.round(it.luck * 100)}%`);
  if (it.pickup) bits.push(`拾取+${it.pickup}`);
  if (it.coin) bits.push(`金币+${Math.round(it.coin * 100)}%`);
  return bits.join(' · ');
}

export const POTIONS = {
  heal: { name: '纸浆饮', desc: '回复 2 点生命', icon: '⚗', price: 24, key: 'Q' },
  swift: { name: '轻身符', desc: '移速 +35% · 12 秒', icon: '➤', price: 32, key: 'E' },
  fury: { name: '浓墨丸', desc: '伤害 +50% · 12 秒', icon: '✦', price: 40, key: 'F' },
};

/** 商人进货：3 件装备 + 3 种药水。 */
export function rollStock(zone = 0, luck = 0) {
  const stock = [];
  for (let i = 0; i < 3; i++) stock.push({ type: 'gear', item: rollItem(zone, luck), sold: false });
  for (const kind of Object.keys(POTIONS)) stock.push({ type: 'potion', kind, sold: false });
  return stock;
}