// 十折通关自检：每块地形一只 Boss，打完撤墙，最后一折通关。
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://127.0.0.1:8806/?test=1';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const EXPECT = [
  ['meadow', '发条守钟熊'],
  ['forest', '纸蛾母'],
  ['desert', '墨菇王'],
  ['snow', '灯影'],
  ['blossom', '墨染巨兽'],
  ['meadow2', '纸狼'],
  ['forest2', '墨蛟'],
  ['desert2', '灯王'],
  ['snow2', '雪巫'],
  ['origin', '墨源'],
];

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
  await sleep(600);

  for (let zi = 0; zi < EXPECT.length; zi++) {
    const [key, bossName] = EXPECT[zi];
    let s = await page.evaluate(() => window.__pt.state());
    check(`第 ${zi + 1} 折地形`, s.zone.key === key && s.zone.index === zi, `${s.zone.name}（${s.zone.key}）`);
    check(`第 ${zi + 1} 折至少三波再打 Boss`, s.waves >= 3, `${s.waves} 波`);
    // 每折都要先在世界里找到石碑，才能圈地开战
    check(`第 ${zi + 1} 折先在世界里探索`, s.stage === 'explore' && s.arena === null && !!s.stele, `stage=${s.stage} stele=${JSON.stringify(s.stele)}`);

    // 清掉可能迟到的 Boss 奖励卡，再走过去圈地
    for (let i = 0; i < 6; i++) {
      const st = await page.evaluate(() => window.__pt.state());
      if (st.state === 'pick') { await page.evaluate(() => window.__pt.pickUpgrade(0)); await sleep(250); } else break;
    }
    await page.evaluate(() => window.__pt.goStele());
    await page.waitForFunction("window.__pt.state().stage === 'waves'", { timeout: 15000 });
    s = await page.evaluate(() => window.__pt.state());
    check(`第 ${zi + 1} 折石碑圈地开战`, !!s.arena && s.arenaWall === true && s.wave === 1, `r=${s.arena && s.arena.r} wave=${s.wave}`);

    await page.evaluate(() => window.__pt.bossNow());
    await page.waitForFunction("window.__pt.state().stage === 'boss'", { timeout: 20000 });
    s = await page.evaluate(() => window.__pt.state());
    check(`第 ${zi + 1} 折 Boss = ${bossName}`, s.boss && s.boss.name === bossName, s.boss && `${s.boss.name} hp=${s.boss.maxHp}`);

    // 短射程需要主动接近。等待真实命中并观察首领结束追逐、进入出招状态。
    await page.waitForFunction(()=>{
      const pt=window.__pt,g=pt.game(),b=g.boss;
      if(!b)return false;
      const dx=b.x-g.player.x,dz=b.z-g.player.z,d=Math.hypot(dx,dz);
      const pace=d>Math.min(g.rogue.stats.range-.2,3.8)?.8:0;
      pt.move(pace*dx/(d||1),pace*dz/(d||1));
      if(b.hp>=b.maxHp || b.state==='entry' || b.state==='chase')return false;
      pt.move(0,0);
      return true;
    },{timeout:15000,polling:65});
    s = await page.evaluate(() => window.__pt.state());
    const acting = !!s.boss && s.boss.hp < s.boss.maxHp;
    check(`第 ${zi + 1} 折 Boss 会动会打`, acting, `hp=${s.boss && Math.round(s.boss.hp)}/${s.boss && s.boss.maxHp} state=${s.boss && s.boss.state}`);

    await page.evaluate(() => window.__pt.hurtBoss(999999));
    if(zi<9){
      await page.waitForFunction(()=>window.__pt.game().rogue.clearT<=0);
      await page.evaluate(()=>window.__pt.approachPortal());
    }
    await sleep(600);
    // 等延时换区 / 终章胜利（期间可能弹 Boss 奖励卡）
    for (let i = 0; i < 20; i++) {
      const st = await page.evaluate(() => window.__pt.state());
      if (st.state === 'pick') { await page.evaluate(() => window.__pt.pickUpgrade(0)); await sleep(250); continue; }
      if (zi < EXPECT.length - 1) {
        if (st.stage === 'explore' && st.zone.index === zi + 1 && st.state === 'play') break;
      } else if (st.state === 'win') break;
      await sleep(300);
    }
    s = await page.evaluate(() => window.__pt.state());
    if (zi < EXPECT.length - 1) {
      check(`第 ${zi + 1} 折 Boss 倒下 → 领地消散`, s.stage === 'explore' && s.arena === null && s.arenaWall === false, `stage=${s.stage} arena=${JSON.stringify(s.arena)}`);
      check(`第 ${zi + 1} 折 → 第 ${zi + 2} 折（回世界找石碑）`, s.zone.index === zi + 1 && !!s.stele, `zone=${s.zone.index} ${s.zone.name} stele=${!!s.stele}`);
    } else {
      check('终章通关', s.state === 'win', `state=${s.state}`);
      const winInfo = await page.evaluate(() => document.getElementById('win-info').textContent);
      check('胜利卡有内容', /通关/.test(winInfo), winInfo);
      const score=await page.evaluate(()=>{
        document.getElementById('rank-win').click();
        const state=window.__pt.game().state;
        document.getElementById('record-0').click();
        return [state,window.__pt.game().state,...JSON.parse(localStorage.getItem('pt.records.v1'))];
      });
      check('十折纪录与战绩簿返回',score[0]==='rank'&&score[1]==='win'&&score[2]===10&&score[3]>0,JSON.stringify(score));
    }
  }

  // 下一周目
  await page.evaluate(() => document.getElementById('again-btn').click());
  await sleep(800);
  const s2 = await page.evaluate(() => window.__pt.state());
  check('下一周目回到第一折', s2.state === 'play' && s2.zone.index === 0 && s2.loop === 2, `state=${s2.state} zone=${s2.zone.index} loop=${s2.loop}`);

  check('全程无 console 错误', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('测试执行', false, String(e && e.message ? e.message : e));
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length ? 'ZONES TEST: FAIL' : 'ZONES TEST: PASS'}  (${results.length - failed.length}/${results.length})`);
process.exit(failed.length ? 1 : 0);

