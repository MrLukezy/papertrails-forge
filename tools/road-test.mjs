// 在正常帧循环中检查挂机临界升级、邮件交付、离场提示和灯彩保存。
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
fs.mkdirSync('logs',{recursive:true});
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  defaultViewport:{width:390,height:844,isMobile:true,hasTouch:true}});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(process.argv[2]||'http://127.0.0.1:8806/?test=1');
  await page.waitForFunction('window.__ready');
  const report=await page.evaluate(()=>{
    const pt=window.__pt,g=pt.game(),r=g.rogue,p=g.player;
    cancelAnimationFrame(g.raf);
    g.renderer.render=()=>{};g.ensureAudio=()=>{};pt.start();
    function run(n){for(let i=0;i<n;i++)g.step(1/30);}
    r.xp=r.xpMax-1;
    pt.move(0,-.6);run(14);pt.move(0,0);run(30*120);
    const still={level:r.level,xp:r.xp,pending:r.wildXP,kills:g.kills,active:g.enemies.length,state:g.state};
    pt.move(0,-1);run(20);pt.move(0,0);
    const resumed={level:r.level,pending:r.wildXP,state:g.state};
    pt.pickUpgrade(0);
    g.restart();pt.god();r.wildT=0;
    const s=r.stop;
    pt.teleport(s.npc.x,s.npc.z);run(2);g.lootHouse();
    pt.teleport(s.shrine.x,s.shrine.z+1.5);run(2);
    for(const k of [0,3,4,4,1,1,2,5,5,5]){
      const a=g.field.cell(k);pt.teleport(a.x,a.z);run(2);g.lootHouse();
    }
    const repaired=s.shrine.looted && g.look===1;
    r.wildSites=[{x:1e5,z:1e5},{x:1e5,z:0}];
    pt.teleport(s.crane.x,s.crane.z+3);pt.move(0,-1);run(1);pt.move(0,0);
    const e=g.enemies.find(m=>m.rare===0);
    if(!e)throw Error('未遇到衔信狐');
    e.kill(g);
    pt.goStele();pt.bossNow();run(5);pt.hurtBoss(100000);run(45);
    while(g.state==='pick')pt.pickUpgrade(0);
    run(30*24);
    return {still,resumed,repaired,next:r.goal?.name,delivery:r.stop.npc.delivery,departure:r.stop.depart,banner:document.getElementById('banner-title').textContent,
      visible:document.getElementById('banner').classList.contains('on')};
  });
  console.log(report);
  assert.deepEqual(report.still,{level:1,xp:19,pending:2,kills:1,active:0,state:'play'});
  assert.deepEqual(report.resumed,{level:2,pending:0,state:'pick'});
  assert.equal(report.next,'邮差阿翎');
  assert.ok(report.repaired && report.delivery && report.departure && !report.visible && report.banner.includes('松林'));
  await page.reload();await page.waitForFunction('window.__ready');await page.tap('#continue-btn');
  const advanced=await page.evaluate(()=>{
    const pt=window.__pt,g=pt.game(),r=g.rogue,s=r.stop;
    cancelAnimationFrame(g.raf);
    const render=g.renderer.render.bind(g.renderer);g.renderer.render=()=>{};
    window.jump=(x,z,t=36)=>{pt.teleport(x,z);for(let i=0;i<t;i++)g.step(1/30);render(g.scene,g.camera);};
    window.g=g;window.r=r;
    jump(s.npc.x,s.npc.z+1.86);
    return r.zoneIndex===1 && !s.depart && g.look===1 && r.cargo?.to===1 && s.npc.delivery;
  });
  assert.ok(advanced);
  const shot=async name=>{await new Promise(f=>setTimeout(f,200));await page.screenshot({path:'logs/road-'+name+'.png'});};
  await shot('letter');
  await page.tap('#talk-alt');
  assert.ok(await page.evaluate(()=>!r.cargo && r.tales[1]==='b'));
  for(let i=5;i<=9;i++){
    await page.evaluate(i=>{r.zoneIndex=i;r.enterExplore(false);jump(r.puzzle.x,r.puzzle.z+4.2);},i);
    await shot('vista'+i);
  }
  assert.deepEqual(errors,[]);
  console.log('ROAD TEST: PASS');
}finally{await browser.close();}
