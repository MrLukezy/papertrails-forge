// 首折只用游戏时钟推进。没有模拟重置、冷却或改写碰撞判定。
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({headless:true,
  executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--enable-unsafe-swiftshader']});
const url=process.argv[2]||'http://127.0.0.1:8806/?test=1';
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await page.evaluateOnNewDocument(()=>{let seed=128;Math.random=()=>(seed=seed*16807%2147483647)/2147483647;});
  for(const mode of ['watch','skip','reduce']){
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:mode==='reduce'?'reduce':'no-preference'}]);
    await page.goto(url);
    await page.waitForFunction('window.__ready');
    const result=await page.evaluate(mode=>{
      const pt=window.__pt,g=pt.game(),r=g.rogue,p=g.player;
      cancelAnimationFrame(g.raf);g.renderer.render=()=>{};
      const check=(ok,label)=>{if(!ok)throw Error(mode+' '+label)};
      const step=n=>{for(let j=0;j<n;j++)g.step(1/60)};
      pt.start();step(1);
      check(!!g.intro===(mode!=='reduce'),'动态效果设置');
      const y=g.camera.position.y;
      if(mode==='skip')pt.move(0,-1);
      if(mode==='watch')check(g.intro.dur===1.2,'开场长度');
      step(mode==='watch'?75:2);
      check(!g.intro && !document.body.classList.contains('intro'),'镜头交还控制权');
      check(g.enemies.length===0&&p.hp===r.stats.maxHp,'开场安全');
      if(mode==='reduce'){
        pt.teleport(r.guide.x,r.guide.z);step(2);pt.pickUpgrade(0);step(2);
        check(!g.folds.target() && r.goal===r.stop.npc,'村口不再拦路');
        return mode;
      }
      if(mode==='skip')return mode;
      check(Math.abs(y-g.camera.position.y)>3 && r.goal===r.guide,'镜头落在村口');
      r.stop.start.metInk=true;
      check(!g.sendCranes() && !g.craneCd,'空放不耗冷却');
      const z=p.z;
      pt.move(0,-1);check(g.rollPaper()&&!g.rollPaper(),'翻滚冷却');
      pt.move(0,0);step(6);g.hurtPlayer(1,'debug');
      check(p.hp===r.stats.maxHp && g.playerGroup.rotation.x>0,'翻滚避伤');
      step(24);
      check(Math.abs(z-p.z-3.15)<.02 && !g.roll,'翻滚距离');
      const e=g.spawnEnemy('slime',p.x,p.z-3.3,true);
      e.age=1;e.update=()=>{};e.hp=e.maxHp=120;
      check(g.sendCranes() && g.flight.length===3 && !g.sendCranes(),'三只纸鹤');
      step(34);
      check(e.hp<120 && !g.cranes.count,'追踪命中与回收');
      g.enemies.length=0;
      const s=r.stop,b=s.bridge;
      pt.teleport(r.guide.x,r.guide.z);step(2);
      check(g.state==='pick','首封家书');
      pt.pickUpgrade(g.offer.findIndex(u=>u.id==='multi'));
      step(1);
      check(!g.folds.target()&&r.goal===s.npc,'指向村民');
      pt.teleport(s.npc.x,s.npc.z+1);step(2);g.lootHouse();
      check(r.goal===s.tasks[0],'指向偷梁墨团');
      pt.teleport(b.x,b.z+9);pt.move(0,-1);step(65);
      check(!g.atBridge && p.z>=b.z+b.half,'没材料不能架桥');
      s.tasks[0].done=true;step(2);
      p.hp=r.stats.maxHp-2;
      check(g.lootHouse() && !g.lootHouse(),'只可造桥一次');
      step(250);pt.move(0,0);
      check(b.open && p.hp===r.stats.maxHp-1 && p.z<b.z-7 && r.goal===s.tasks[1],'过桥后指向风铃坡');
      step(120);
      const m=g.spawnEnemy('slime',p.x,p.z-3,true);
      m.age=1;
      check(g.sendCranes() && g.flight.length===5,'分羽与纸鹤联动');
      g.restart();step(1);
      check(!g.cranes.count && !g.rollCd && !g.craneCd && !r.stop.bridge.open,'重开还原');
      return mode;
    },mode);
    assert.equal(result,mode);
  }
  assert.deepEqual(errors,[]);
  console.log('FIRST FOLD PASS · camera / skip / reduced motion / dodge / cranes / letter / bridge / restart');
}finally{await browser.close();}
