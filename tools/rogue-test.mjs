// 肉鸽流程自检：自动攻击 / 升级三选一 / 区域 Boss / 纸门换区 / 竖屏
// 用法：node tools/rogue-test.mjs [url]
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://127.0.0.1:8806/?test=1';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
}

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
  const boot = await page.evaluate(() => ({ ready: window.__ready, err: window.__bootError || null }));
  check('页面启动', boot.ready && !boot.err, boot.err || 'ready');

  await page.evaluate(() => window.__pt.start());
  await sleep(1200);
  let s = await page.evaluate(() => window.__pt.state());
  check('进入游戏', s.state === 'play', `state=${s.state}`);
  check('起始区域 = 草甸', s.zone.key === 'meadow' && s.zone.index === 0, `${s.zone.name} boss=${s.zone.boss}`);
  check('起始血量 = 6', s.maxHp === 6 && s.hp === 6, `hp=${s.hp}/${s.maxHp}`);

  // 开局是无限世界探索：没有领地、没有围墙，只有一块远处的石碑
  check('开局在世界里探索（无领地）', s.stage === 'explore' && s.arena === null && s.arenaWall === false, `stage=${s.stage} arena=${JSON.stringify(s.arena)}`);
  const stele0 = s.stele;
  check('世界里生成了石碑', !!stele0, stele0 ? `石碑 ${stele0.x},${stele0.z}` : '没有石碑');
  const far = stele0 ? Math.hypot(stele0.x - s.x, stele0.z - s.z) : 0;
  check('石碑在需要走过去的距离外', far >= 55, `${far.toFixed(1)} 单位`);

  // 任务追踪只显示目标与屏幕方向，不在地面铺路。
  await page.evaluate(() => window.__pt.reveal());
  await sleep(300);
  check('信件集齐后仍由方向标和行程引导',await page.evaluate(()=>{
    const g=window.__pt.game();
    return !g.world.trail && !g.world.path && !g.flies &&
      document.getElementById('wave').textContent.includes('家书') &&
      document.getElementById('route-btn').classList.contains('on');
  }));

  // 走到石碑旁：应该自动圈地并开第一波
  await page.evaluate(() => window.__pt.goStele());
  await page.waitForFunction("window.__pt.state().stage === 'waves'", { timeout: 15000 });
  s = await page.evaluate(() => window.__pt.state());
  check('触碰石碑后圈出领地', !!s.arena && s.arena.r >= 24 && s.arenaWall === true, `arena r=${s.arena && s.arena.r} wall=${s.arenaWall}`);
  check('石碑触发即开第一波', s.stage === 'waves' && s.wave === 1, `stage=${s.stage} wave=${s.wave}`);

  // 等第一波刷出来
  await page.waitForFunction('window.__pt.state().enemies.length > 0', { timeout: 15000 });
  check('圈地后隐藏行程入口',await page.evaluate(()=>!document.getElementById('route-btn').classList.contains('on')));
  s = await page.evaluate(() => window.__pt.state());
  check('第一波刷怪', s.enemies.length > 0, `enemies=${s.enemies.length}`);

  // 等第一波真正接近；用累计发射次数避免漏过短程纸钉的飞行帧。
  const beforeWave=await page.evaluate(()=>window.__pt.game().shots.fired);
  await page.waitForFunction(n=>window.__pt.game().shots.fired>n,{timeout:15000},beforeWave);
  const darts=await page.evaluate(()=>window.__pt.game().shots.fired);
  check('自动攻击生效',darts>beforeWave,'shots='+darts);

  // 升级：连续清怪直到出现三选一
  let picked = false;
  let offerCount = 0;
  let pauseOk = false;
  let pauseNote = '没赶上选卡';
  for (let i = 0; i < 14; i++) {
    const st = await page.evaluate(() => window.__pt.state());
    if (st.state === 'pick') {
      offerCount = await page.evaluate(() => document.querySelectorAll('#upgrade .up-card').length);
      // 选卡期间应该整场冻结：时间、血、子弹、已存在的怪位置都不许动
      const snap = () => page.evaluate(() => {
        const s = window.__pt.state();
        return { t: s.time, hp: s.hp, darts: s.darts, e: Object.fromEntries(s.enemies.map((x) => [x.id, `${x.x},${x.z}`])) };
      });
      const before = await snap();
      await sleep(900);
      const after = await snap();
      const moved = Object.keys(before.e).filter((id) => after.e[id] && after.e[id] !== before.e[id]);
      pauseOk = before.t === after.t && before.hp === after.hp && before.darts === after.darts && moved.length === 0;
      pauseNote = `time ${before.t}→${after.t} 位移怪 ${moved.length} 只`;
      await page.evaluate(() => window.__pt.pickUpgrade(0));
      await sleep(250);
      picked = true;
      break;
    }
    // 直接给足经验触发升级（避免 killAll 打空三波后顺手秒掉 Boss 引发换区）
    await page.evaluate(() => window.__pt.xp(window.__pt.game().rogue.xpMax));
    await sleep(420);
  }
  // 高经验可能一次升多级，排空 pending 选卡
  for (let i = 0; i < 30; i++) {
    const st = await page.evaluate(() => window.__pt.state());
    if (st.state === 'pick') { await page.evaluate(() => window.__pt.pickUpgrade(0)); await sleep(200); } else break;
  }
  s = await page.evaluate(() => window.__pt.state());
  check('升级三选一', picked && offerCount === 3, `cards=${offerCount} level=${s.level}`);
  check('选卡时整场暂停（时间/怪/子弹都停）', pauseOk, pauseNote);
  check('升级写入数值', Object.keys(s.upgrades).length > 0, JSON.stringify(s.upgrades));
  check('选卡后恢复游戏', s.state === 'play', `state=${s.state}`);

  // 强制进 Boss（击杀经验可能弹选卡，先排空）
  await page.evaluate(() => window.__pt.bossNow());
  for (let i = 0; i < 10; i++) {
    const st = await page.evaluate(() => window.__pt.state());
    if (st.state === 'pick') { await page.evaluate(() => window.__pt.pickUpgrade(0)); await sleep(200); } else break;
  }
  await page.waitForFunction("window.__pt.state().stage === 'boss'", { timeout: 15000 });
  s = await page.evaluate(() => window.__pt.state());
  check('区域 Boss 出场', !!s.boss && s.boss.name === '发条守钟熊', `${s.boss && s.boss.name} hp=${s.boss && s.boss.maxHp}`);
  check('Boss 满血时是一阶段', s.boss.phase === 1, `phase=${s.boss.phase} dmg=${s.boss.dmg}`);
  const bossDmgP1 = s.boss.dmg;

  // 打到 70%：还在一阶段
  await page.evaluate(() => window.__pt.hurtBoss(Math.round(window.__pt.state().boss.maxHp * 0.3)));
  await sleep(500);
  s = await page.evaluate(() => window.__pt.state());
  check('Boss 剩 70% 血仍是第一阶段', s.boss && s.boss.phase === 1, `phase=${s.boss && s.boss.phase} ratio=${s.boss && s.boss.ratio}`);

  // 生命降到 55%：进二阶段，伤害回到满值
  await page.evaluate(() => window.__pt.hurtBoss(Math.round(window.__pt.state().boss.maxHp * 0.22)));
  await sleep(600);
  s = await page.evaluate(() => window.__pt.state());
  check('守钟熊半血前变招并强化重击', s.boss && (s.boss.phase === 2 && s.boss.dmg > bossDmgP1), `phase=${s.boss && s.boss.phase} ratio=${s.boss && s.boss.ratio} dmg=${s.boss && s.boss.dmg}/${bossDmgP1}`);

  // 击杀 → 领地消散（没有纸门，回世界自己找石碑）
  const goldBeforeBoss = await page.evaluate(() => window.__pt.state().gold);
  await page.evaluate(() => window.__pt.hurtBoss(99999));
  await page.waitForFunction(()=>window.__pt.game().rogue.clearT<=0);
  s = await page.evaluate(() => window.__pt.state());
  check('Boss 倒下给一笔金币', s.gold - goldBeforeBoss >= 40, `+${s.gold - goldBeforeBoss}（总 ${s.gold}）`);
  check('Boss 必掉金箔装备', Object.values(s.equipped).some((x) => x && x.rarity === 2), JSON.stringify(s.equipped));
  check('Boss 倒下 → 撤墙不切场地', (s.stage === 'clear' || s.stage === 'explore') && s.biome === 0, `stage=${s.stage} biome=${s.biome}（应仍是草甸 0）`);

  await page.evaluate(()=>window.__pt.approachPortal());
  for (let i = 0; i < 20; i++) {
    const st = await page.evaluate(() => window.__pt.state());
    if (st.state === 'pick') { await page.evaluate(() => window.__pt.pickUpgrade(0)); await sleep(250); continue; }
    if (st.stage === 'explore' && st.zone.index === 1 && st.state === 'play') break;
    await sleep(300);
  }
  s = await page.evaluate(() => window.__pt.state());
  check('换区回到无限世界探索', s.zone.index === 1 && s.zone.key === 'forest' && s.stage === 'explore' && s.arena === null && s.arenaWall === false, `${s.zone.name} stage=${s.stage} arena=${JSON.stringify(s.arena)}`);
  check('收页后抵达松林入口', s.biome === 1, `biome=${s.biome}`);
  check('换区后给了新石碑', !!s.stele, s.stele ? `${s.stele.x},${s.stele.z}` : '没有石碑');
  check('换区后清场', s.enemies.length === 0 && s.darts === 0, `enemies=${s.enemies.length} darts=${s.darts}`);

  // 新石碑在需要走过去的位置：不自动开战
  await sleep(400);
  s = await page.evaluate(() => window.__pt.state());
  check('没走到石碑前不会自动开战', s.stage === 'explore' && !s.boss, `stage=${s.stage}`);

  // 走过去 → 圈地 → 第二区第一波（先清掉可能迟到的 Boss 奖励卡）
  for (let i = 0; i < 6; i++) {
    const st = await page.evaluate(() => window.__pt.state());
    if (st.state === 'pick') { await page.evaluate(() => window.__pt.pickUpgrade(0)); await sleep(250); } else break;
  }
  await page.evaluate(() => window.__pt.goStele());
  await page.waitForFunction("window.__pt.state().stage === 'waves'", { timeout: 15000 });
  s = await page.evaluate(() => window.__pt.state());
  check('第二区石碑圈地后开波', s.stage === 'waves' && s.wave === 1 && !!s.arena, `wave=${s.wave} arena r=${s.arena && s.arena.r}`);
  check('在松林进入引蛾灯战场', s.biome === 1, `biome=${s.biome}`);

  // 第二个区域能出另一只 Boss
  await page.evaluate(() => window.__pt.bossNow());
  await page.waitForFunction("window.__pt.state().stage === 'boss'", { timeout: 15000 });
  s = await page.evaluate(() => window.__pt.state());
  check('第二区是另一只 Boss', s.boss && s.boss.name === '纸蛾母', s.boss && s.boss.name);

  // 场地边界：把玩家推到极远也拉回圈内
  await page.evaluate(() => window.__pt.teleport(200, 200));
  await sleep(200);
  const clamped = await page.evaluate(() => {
    const st = window.__pt.state();
    return { x: st.x, z: st.z, r: st.arena.r, ax: st.arena.x, az: st.arena.z };
  });
  const off = Math.hypot(clamped.x - clamped.ax, clamped.z - clamped.az);
  check('场地边界生效', off <= clamped.r + 0.5, `距领地中心 ${off.toFixed(2)} / r=${clamped.r}`);
  const areaMul = (clamped.r / 10.5) ** 2;
  check('战斗场地约 5-6 倍面积', areaMul >= 5 && areaMul <= 7, `r=${clamped.r} 面积 ${areaMul.toFixed(1)} 倍`);

  // 死亡与重开
  await page.evaluate(() => { window.__pt.god(false); window.__pt.game().player.inv = 0; window.__pt.hurtPlayer(99); });
  await sleep(500);
  s = await page.evaluate(() => window.__pt.state());
  check('会死', s.state === 'dead', `state=${s.state}`);
  await page.evaluate(() => document.getElementById('retry-btn').click());
  await sleep(600);
  s = await page.evaluate(() => window.__pt.state());
  check('重开回到第一区', s.state === 'play' && s.zone.index === 0 && s.level === 1 && s.hp === 6, `state=${s.state} zone=${s.zone.index} lv=${s.level} hp=${s.hp}`);

  // 竖屏（切换移动端仿真会让页面重载，重载后重新开始）
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.waitForFunction('window.__ready === true', { timeout: 20000 });
  await page.evaluate(() => window.__pt.start());
  await sleep(800);
  const port = await page.evaluate(() => {
    const c = document.getElementById('atlas');
    const stick = document.getElementById('stickZone');
    const build = document.getElementById('build');
    const r = stick.getBoundingClientRect();
    return {
      canvas: [c.clientWidth, c.clientHeight],
      stick: [Math.round(r.width), Math.round(r.height)],
      buildRight: Math.round(build.getBoundingClientRect().right),
      vw: window.innerWidth,
      aspect: +(window.innerWidth / window.innerHeight).toFixed(3),
    };
  });
  check('竖屏画布铺满', port.canvas[0] === 390 && port.canvas[1] === 844, JSON.stringify(port.canvas));
  check('竖屏摇杆区可用', port.stick[0] > 200 && port.stick[1] > 400, JSON.stringify(port.stick));
  check('竖屏底部标识不溢出', port.buildRight <= port.vw, `right=${port.buildRight} vw=${port.vw}`);

  // 竖屏下摇杆真的能推动角色
  const before = await page.evaluate(() => ({ x: window.__pt.state().x, z: window.__pt.state().z }));
  await page.evaluate(() => window.__pt.move(0.9, -0.6));
  await sleep(700);
  await page.evaluate(() => window.__pt.move(0, 0));
  const after = await page.evaluate(() => ({ x: window.__pt.state().x, z: window.__pt.state().z }));
  check('摇杆向量驱动走位', Math.hypot(after.x - before.x, after.z - before.z) > 0.4, `${before.x},${before.z} → ${after.x},${after.z}`);

  check('无 console 错误', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('测试执行', false, String(e && e.message ? e.message : e));
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length ? 'ROGUE TEST: FAIL' : 'ROGUE TEST: PASS'}  (${results.length - failed.length}/${results.length})`);
process.exit(failed.length ? 1 : 0);



