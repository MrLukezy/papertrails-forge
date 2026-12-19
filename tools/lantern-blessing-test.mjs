// 在真实第一册奖励入口测试两种选择。固定待领书签，避免依赖战斗掉落。
import puppeteer from 'puppeteer-core';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const viewport=(width,height)=>page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const shot=async name=>{
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(done)));
    await page.evaluate(()=>Promise.allSettled(document.getElementById('upgrade').getAnimations({subtree:true}).map(a=>a.finished)));
    assert.ok(await page.evaluate(()=>{
      const buttons=[...document.querySelectorAll('#upgrade .up-card,#upgrade #reroll-ad:not([hidden])')];
      return buttons.every(b=>{
        const {x,y,width:w,height:h}=b.getBoundingClientRect();
        return x>=0&&x+w<=innerWidth&&y>=0&&y+h<=innerHeight&&h>=38&&
          b.contains(document.elementFromPoint(x+w*.5,y+h*.5));
      });
    }),'visible, tappable choices '+name);
    if(process.env.SHOTS){
      mkdirSync('logs',{recursive:true});
      await page.evaluate(()=>g.renderer.render(g.scene,g.camera));
      await page.screenshot({path:'logs/blessing-'+name+'.png'});
    }
  };
  await viewport(390,844);
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto((process.env.BLESSINGS_URL||pathToFileURL('dist/papertrails.html').href)+'?test=1&chapter=1');
  await page.waitForFunction('window.__ready');
  await page.evaluate(()=>{
    const g=window.g=__pt.game();
    cancelAnimationFrame(g.raf);g.start(0,true);
    const s=window.s=g.story;
    s.seed=14567;s.enter(1);while(s.talk)s.nextLine();
    for(let i=0;i<30;i++)g.step(1/30);
    g.rogue.level=2;s.rewards=[];s.bankLevels(1);g.updateHud();
  });
  assert.equal(await page.$eval('#trail-gift',b=>b.textContent),'选祝福');
  await page.evaluate(()=>{s.bankLevels(1);s.rewards.push(1);s.bankLevels(1);});
  assert.equal(await page.$eval('#trail-gift',b=>b.textContent),'待领取 ×4');
  await page.tap('#trail-gift');
  assert.ok(await page.evaluate(()=>g.state==='pick'&&document.querySelector('#upgrade-title').textContent==='草甸祝福'&&
    document.querySelectorAll('#upgrade-list .up-card canvas').length===3&&document.querySelector('#upgrade-list').reveal===1));
  await shot('first');
  assert.match(await page.$eval('#upgrade-level',b=>b.textContent),/待领 4 份/);
  assert.equal(await page.$eval('#blessing-bonus',b=>b.hidden),true,'no video slot on web');
  await viewport(320,568);await shot('small');
  await viewport(844,390);await shot('wide');
  await page.tap('#reroll-ad');
  assert.ok(await page.evaluate(()=>g.rerolled&&s.rewards.length===4&&document.querySelector('#reroll-ad').disabled));
  await viewport(390,844);await shot('swap');
  const saved=await page.evaluate(()=>{
    const data=JSON.parse(localStorage.getItem('papertrails.yindeng.1'));
    return [data.blessing,g.offer.map(u=>u.id),s.blessing.roll];
  });
  assert.deepEqual(saved[0].ids,saved[1]);
  assert.equal(saved[0].swaps,1);
  // 退出游戏再进，保留当前选项、免费换签使用记录和天赐判定。
  await page.reload();await page.waitForFunction('window.__ready');
  await page.evaluate(()=>{
    window.g=__pt.game();cancelAnimationFrame(g.raf);g.start(0,true);
    window.s=g.story;while(s.talk)s.nextLine();
    window.firstTime=g.time;
  });
  await page.tap('#trail-gift');
  assert.deepEqual(await page.evaluate(()=>[g.offer.map(u=>u.id),s.blessing.roll,g.rerolled]),[saved[1],saved[2],true]);
  await page.evaluate(()=>{window.picked=g.offer[1].id;window.oldButton=document.querySelector('#upgrade-list .up-card');});
  await page.tap('#upgrade-list .up-card:nth-child(2)');
  assert.ok(await page.evaluate(()=>{
    oldButton.click();
    return g.state==='pick'&&g.rogue.taken[picked]===1&&s.rewards.length===3&&!s.prize&&
      !g.rerolled&&!document.querySelector('#reroll-ad').disabled;
  }),'next upgrade has its own free reroll and ignores old taps');
  assert.match(await page.$eval('#upgrade-level',b=>b.textContent),/待领 3 份/);
  await page.keyboard.press('2');
  assert.ok(await page.evaluate(()=>g.state==='pick'&&document.querySelector('#reroll-ad').hidden&&
    document.querySelector('#upgrade-list .up-card').card.label==='灯器 · 纸符'&&
    document.querySelector('#upgrade-list .up-card:last-child').card.label==='区域祝福'));
  await shot('gear');
  await page.keyboard.press('1');
  assert.ok(await page.evaluate(()=>g.state==='pick'&&s.rewards.length===1&&!s.prize&&
    !document.getElementById('reroll-ad').hidden&&g.time===firstTime),'gear followed by a blessing without resuming combat');
  await page.keyboard.press('3');
  assert.ok(await page.evaluate(()=>g.state==='play'&&s.rewards.length===0&&g.rogue.equipped.charm===s.gear.charm&&
    !!s.gear.charm&&document.querySelector('#trail-gift').hidden));
  assert.ok(await page.evaluate(()=>{
    g.rogue.taken={multi:2};
    return g.perkHint({id:'multi'}).includes('追加两枚追踪羽');
  }),'third layer shows the correct effect');
  assert.deepEqual(errors,[]);
  console.log('PASS 草甸祝福 · 窄屏 / 横屏 / 减弱动态 / 换签读档 / 连领四份 / 灯器 / 流派门槛');
}finally{await browser.close();}
