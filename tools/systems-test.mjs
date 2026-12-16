// 新系统自检：金币 / 装备 / 药水 / 商人 / 驿舍 / 零散野怪 / 昼夜 / 竖屏探索半径
// 用法：node tools/systems-test.mjs [url]
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://127.0.0.1:8806/?test=1';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'],
  defaultViewport: { width: 1280, height: 800 },
});
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

try {
  await page.goto(URL, { waitUntil: 'load', timeout: 30000 });
  await page.waitForFunction('window.__ready === true', { timeout: 20000 });
  await page.evaluate(() => { window.__pt.start(); window.__pt.god(true); });
  await sleep(1200);
  let s = await page.evaluate(() => window.__pt.state());

  // 初始经济状态
  check('开局金币为 0', s.gold === 0, `gold=${s.gold}`);
  check('开局带 1 瓶回血药', s.potions.heal === 1, JSON.stringify(s.potions));
  check('四个装备槽初始为空', Object.values(s.equipped).every((x) => x === null), JSON.stringify(s.equipped));

  // 出生点每次随机：重开一局，坐标应不同
  const spawn1 = { x: s.x, z: s.z };
  await page.evaluate(() => { window.__pt.game().restart(); window.__pt.god(true); });
  await sleep(900);
  const spawn2 = await page.evaluate(() => { const t = window.__pt.state(); return { x: t.x, z: t.z }; });
  check('出生点每次随机', Math.hypot(spawn1.x - spawn2.x, spawn1.z - spawn2.z) > 1, `${spawn1.x},${spawn1.z} → ${spawn2.x},${spawn2.z}`);
  s = await page.evaluate(() => window.__pt.state());

  // 确定性：强制放置驿站和商人，避免随机未生成导致偶发失败
  await page.evaluate(() => { window.__pt.game().rogue.placeStop(); window.__pt.game().rogue.placeMerchant(true); });

  // 数值锚点：1 级怪不可秒杀；升一级要杀约 10 只同级怪
  const bal = await page.evaluate(() => {
    const g = window.__pt.game();
    g.restart();
    const s = g.rogue;
    const mobHp = s.game.spawnEnemy('slime', 0, 0, true).maxHp;
    const one = s.game.rogue.constructor;
    return { lv: s.level, dmg: s.stats.dmg, mobHp, xpMax: s.xpMax };
  });
  await sleep(400);
  check('1 级小怪血量 ≥10（不能一下秒）', bal.mobHp >= 10, `mobHp=${bal.mobHp} playerDmg=${bal.dmg}`);
  check('1 级玩家至少要打 4 下', Math.ceil(bal.mobHp / bal.dmg) >= 4, `${Math.ceil(bal.mobHp / bal.dmg)} 下`);
  check('1 级升 2 级要 20 经验', bal.xpMax === 20, `xpMax=${bal.xpMax}`);
  const xpOne = await page.evaluate(() => window.__pt.game().constructor && 0);
  const { killXp, enemyXp, applyDefense } = await import('../js/balance.js');
  check('杀 1 级怪给 2 经验（10 只升一级）', killXp(1, 1, false) === 2, `killXp=${killXp(1, 1)}`);
  check('越级杀怪经验被封顶（防跳级）', killXp(10, 1, false) <= 6, `killXp(10,1)=${killXp(10, 1)}`);

  // 防御力与越级免伤
  check('同级伤害仅按防御小额衰减', applyDefense(20, 10, 10) > 15 && applyDefense(20, 10, 10) < 20, `同级 20 → ${applyDefense(20, 10, 10)}`);
  check('低 1 级打高 1 级伤害下降', applyDefense(20, 9, 10) < applyDefense(20, 10, 10), `9打10=${applyDefense(20, 9, 10)}`);
  check('等级差≥5 完全免伤', applyDefense(999, 5, 10) === 0 && applyDefense(999, 1, 10) === 0, `5打10=${applyDefense(999, 5, 10)}`);
  check('越级免伤在游戏内真实生效', await page.evaluate(async () => {
    const g = window.__pt.game();
    const e = g.spawnEnemy('slime', g.player.x + 4, g.player.z, true);
    e.setLevel(Math.min(99, g.rogue.level + 6));
    const before = e.hp;
    e.damage(50, 0, 1, g);
    return e.hp === before;
  }), '高 6 级怪免疫伤害');

  // 零散野怪：很少、可打、给金币和经验（先把索敌距离归零，避免自动攻击抢杀）
  const originalRange = await page.evaluate(() => window.__pt.game().rogue.stats.range);
  await page.evaluate(() => { window.__pt.game().rogue.stats.range = 0; window.__pt.wildNow(); window.__pt.move(.75,0); });
  await page.waitForFunction(()=>window.__pt.state().wild===2,{timeout:5000});
  s = await page.evaluate(() => window.__pt.state());
  check('探索时刷出零散野怪', s.wild >= 1, `wild=${s.wild}`);
  check('村口两侧各一只教学墨团', s.wild === 2, `wild=${s.wild}`);
  const beforeKill = { gold: s.gold, xp: s.xp, level: s.level };
  await page.evaluate(() => window.__pt.killAll());
  await sleep(500);
  s = await page.evaluate(() => window.__pt.state());
  await page.evaluate(()=>window.__pt.move(0,0));
  check('打野怪给金币', s.gold > beforeKill.gold, `${beforeKill.gold} → ${s.gold}`);
  check('打野怪给经验', s.xp > beforeKill.xp || s.level > beforeKill.level, `xp ${beforeKill.xp} → ${s.xp}`);
  await page.evaluate(n => { window.__pt.game().rogue.stats.range = n; }, originalRange);

  // 商人（先排空 pending 选卡，避免挡住开摊）
  for (let i = 0; i < 30; i++) {
    const st = await page.evaluate(() => window.__pt.state());
    if (st.state === 'pick') { await page.evaluate(() => window.__pt.pickUpgrade(0)); await sleep(200); } else break;
  }
  const hasShop = await page.evaluate(() => window.__pt.shopNow());
  await sleep(800);
  s = await page.evaluate(() => window.__pt.state());
  check('走近商人自动开摊（世界暂停）', hasShop && s.state === 'shop', `state=${s.state}`);
  await page.evaluate(() => { window.__pt.giveGold(300); window.__pt.buy(0); window.__pt.buy(3); });
  await sleep(400);
  s = await page.evaluate(() => window.__pt.state());
  check('商人买装备穿上', Object.values(s.equipped).some((x) => x !== null), JSON.stringify(s.equipped));
  check('商人买药水入库', s.potions.heal >= 2, `heal=${s.potions.heal}`);
  check('买装备后战力重算（伤害≥基础）', s.stats.dmg >= 2, `dmg=${s.stats.dmg}`);
  await page.evaluate(() => window.__pt.closeShop());
  await sleep(300);
  for (let i = 0; i < 30; i++) {
    const st = await page.evaluate(() => window.__pt.state());
    if (st.state === 'pick') { await page.evaluate(() => window.__pt.pickUpgrade(0)); await sleep(200); } else break;
  }
  s = await page.evaluate(() => window.__pt.state());
  check('离开摊子恢复游戏', s.state === 'play', `state=${s.state}`);

  // 商人一次交易机会：走远后收摊走人
  await page.evaluate(() => window.__pt.teleport(200, 200));
  await sleep(700);
  s = await page.evaluate(() => window.__pt.state());
  check('交易后走远商人收摊（限制次数）', s.merchant === null, `merchant=${JSON.stringify(s.merchant)}`);

  // 装备掉落自动换装
  await page.evaluate(() => window.__pt.giveItem(2));
  await sleep(300);
  s = await page.evaluate(() => window.__pt.state());
  check('掉装备自动穿上（四槽有货）', Object.values(s.equipped).filter((x) => x !== null).length >= 1, JSON.stringify(s.equipped));

  // 药水：回血 / 增益（先排空选卡/商店，避免挡住 usePotion）
  for (let i = 0; i < 12; i++) {
    const st = await page.evaluate(() => window.__pt.state());
    if (st.state === 'pick') { await page.evaluate(() => window.__pt.pickUpgrade(0)); await sleep(200); continue; }
    if (st.state === 'shop') { await page.evaluate(() => window.__pt.closeShop()); await sleep(200); continue; }
    break;
  }
  await page.evaluate(() => { window.__pt.god(false); window.__pt.game().player.inv = 0; window.__pt.hurtPlayer(2); });
  await sleep(300);
  const hurtHp = await page.evaluate(() => window.__pt.state().hp);
  await page.evaluate(() => { window.__pt.givePotion('heal'); window.__pt.potion('heal'); });
  await sleep(300);
  s = await page.evaluate(() => window.__pt.state());
  check('嗑回血药回血', s.hp > hurtHp, `${hurtHp} → ${s.hp}`);
  await page.evaluate(() => { window.__pt.god(true); window.__pt.givePotion('fury'); window.__pt.potion('fury'); window.__pt.givePotion('swift'); window.__pt.potion('swift'); });
  await sleep(300);
  s = await page.evaluate(() => window.__pt.state());
  check('嗑浓墨丸加攻击 buff', s.buffs.fury > 0, `fury=${s.buffs.fury}`);
  check('嗑轻身符加移速 buff', s.buffs.swift > 0, `swift=${s.buffs.swift}`);

  // 驿舍：走到门口开柜，给金币、回血药和一条线索。
  const house=await page.evaluate(()=>{
    const pt=window.__pt,g=pt.game(),r=g.rogue;
    const near=p=>{pt.teleport(p.x,p.z+1);g.step(1/30);};
    if(r.guide)near(r.guide);
    while(g.state==='pick')pt.pickUpgrade(0);
    near(r.stop.shrine);
    // 开柜可能同时掉落装备。单独记录自动换装的折价，仍严格校验药柜发放 12 金。
    const gold=r.gold,heal=r.potions.heal,equip=r.equipItem;
    let refund=0;
    r.equipItem=function(item){
      const result=equip.call(this,item);
      refund+=result.back;
      return result;
    };
    try { g.lootHouse(); } finally { r.equipItem=equip; }
    return {looted:r.stop.shrine.looted,gold:r.gold-gold-refund,refund,heal:r.potions.heal-heal,clues:r.clues};
  });
  check('驿舍开柜给金币、回血药和线索',house.looted&&house.gold===12&&house.heal===1&&house.clues===1,JSON.stringify(house));

  // 昼夜
  await page.evaluate(() => window.__pt.setNight(true));
  await sleep(2600);
  s = await page.evaluate(() => window.__pt.state());
  check('切夜晚（night→1）', s.night > 0.9, `night=${s.night}`);
  await page.evaluate(() => window.__pt.setNight(false));
  await sleep(2600);
  s = await page.evaluate(() => window.__pt.state());
  check('切白天（night→0）', s.night < 0.1, `night=${s.night}`);

  // 死亡复活：不直接重开；减半复活 / 看广告保留（放在探索之后，避免复活重掷驿站干扰）
  for (let i = 0; i < 10; i++) {
    const st = await page.evaluate(() => window.__pt.state());
    if (st.state === 'pick') { await page.evaluate(() => window.__pt.pickUpgrade(0)); await sleep(200); } else break;
  }
  await page.evaluate(() => { window.__pt.god(false); window.__pt.game().player.inv = 0; window.__pt.hurtPlayer(999); });
  await sleep(900);
  let ds = await page.evaluate(() => window.__pt.state());
  check('死亡进入死亡卡（不直接重开）', ds.state === 'dead', ds.state);
  const lvBefore = ds.level;
  await page.evaluate(() => document.getElementById('halve-revive').click());
  await sleep(500);
  ds = await page.evaluate(() => window.__pt.state());
  check('减半复活回到游戏', ds.state === 'play', ds.state);
  check('减半复活等级减半', ds.level <= Math.max(1, Math.floor(lvBefore / 2)), `${lvBefore} → ${ds.level}`);
  for (let i = 0; i < 10; i++) {
    const st = await page.evaluate(() => window.__pt.state());
    if (st.state === 'pick') { await page.evaluate(() => window.__pt.pickUpgrade(0)); await sleep(200); continue; }
    if (st.state === 'shop') { await page.evaluate(() => window.__pt.closeShop()); await sleep(200); continue; }
    break;
  }
  await page.evaluate(() => { window.__pt.god(false); window.__pt.game().player.inv = 0; window.__pt.hurtPlayer(999); });
  await sleep(900);
  await page.evaluate(() => document.getElementById('ad-revive').click());
  await sleep(3600);
  ds = await page.evaluate(() => window.__pt.state());
  check('纸灯复活保留并回到游戏', ds.state === 'play', `state=${ds.state} lv=${ds.level}`);
  await page.evaluate(() => window.__pt.god(true));

  // 未配广告位：刷新肉鸽三选一 / 商店旅人赠礼
  await page.evaluate(() => { window.__pt.god(true); window.__pt.xp(25); });
  await sleep(500);
  let ps = await page.evaluate(() => window.__pt.state());
  if (ps.state === 'pick') {
    const before = await page.evaluate(() => window.__pt.game().offer.map((u) => u.id).join(','));
    await page.evaluate(() => document.getElementById('reroll-ad').click());
    await sleep(3600);
    const after = await page.evaluate(() => window.__pt.game().offer.map((u) => u.id).join(','));
    const stillPick = await page.evaluate(() => window.__pt.state().state === 'pick');
    check('免费换牌', stillPick && after.length > 0 && before !== after, `${before} → ${after}`);
    await page.evaluate(() => window.__pt.pickUpgrade(0));
    await sleep(300);
  }
  let ss = { state: '' };
  for (let i = 0; i < 30; i++) {
    const st = await page.evaluate(() => window.__pt.state());
    if (st.state === 'pick') { await page.evaluate(() => window.__pt.pickUpgrade(0)); await sleep(250); continue; }
    await page.evaluate(() => { window.__pt.game().rogue.gold = 0; window.__pt.game().rogue.placeMerchant(true); window.__pt.shopNow(); });
    await sleep(600);
    ss = await page.evaluate(() => window.__pt.state());
    if (ss.state === 'shop') break;
  }
  if (ss.state === 'shop') {
    await page.evaluate(() => document.querySelector('#shop-list .shop-card').click());
    await sleep(3600);
    const sold = await page.evaluate(() => window.__pt.game().rogue.merchant.stock[0].sold);
    check('旅人赠礼', sold === true, `sold=${sold}`);
    const once = await page.evaluate(()=>{ const g=window.__pt.game();g.rogue.gold=0;document.querySelectorAll('#shop-list .shop-card')[1].click();return !g.rogue.merchant.stock[1].sold; });
    check('每局限一件赠礼',once);
    await page.evaluate(() => window.__pt.closeShop());
    await sleep(300);
  }
  const desktopReveal = s.revealR;

  // 竖屏探索半径更大
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.waitForFunction('window.__ready === true', { timeout: 20000 });
  await page.evaluate(() => { window.__pt.start(); window.__pt.god(true); });
  await sleep(1500);
  s = await page.evaluate(() => window.__pt.state());
  check('竖屏探索半径比桌面大', s.revealR > desktopReveal, `桌面 ${desktopReveal} → 竖屏 ${s.revealR}`);
  await page.screenshot({ path: 'logs/systems-portrait.png' });

  check('全程无 console 错误', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('测试执行', false, String(e && e.message ? e.message : e));
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length ? 'SYSTEMS TEST: FAIL' : 'SYSTEMS TEST: PASS'}  (${results.length - failed.length}/${results.length})`);
process.exit(failed.length ? 1 : 0);
