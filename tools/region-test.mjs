// 连通地图回归。跳过主线操作，验证边界撤回、旧站互动、领地退出和存档重建。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.goto(process.argv[2]||'http://127.0.0.1:8806/?test=1');
  await page.waitForFunction(()=>window.__ready);
  const res=await page.evaluate(async()=>{
    const {savePage,loadPage,restorePage}=await import('/js/bookmark.js');
    const {chooseStop}=await import('/js/expedition.js');
    const pt=window.__pt,g=pt.game(),r=g.rogue,w=g.world;
    const check=(value,reason)=>{if(!value)throw Error('第'+(r.zoneIndex+1)+'折 '+reason)};
    cancelAnimationFrame(g.raf);pt.start();pt.god();
    g.renderer.render=()=>{};g.sfx=()=>{};
    const step=n=>{for(let j=0;j<n;j++){
      while(g.state==='pick')pt.pickUpgrade(0);
      g.step(1/30);
    }};
    const near=(q,d=0)=>{pt.teleport(q.x+d,q.z);step(5)};
    const arenas=[],sights=[],lairs=[];
    for(let i=0;i<10;i++){
      const s=r.stop;r.wildT=1e4;
      near(s.terrain,1.6);
      check(w.local===s&&g.vista.stop===s&&g.wildlife.stop===s,'地貌切换');
      const water=g.vista.water;
      check(water.plane.visible===[0,1,3,5,6,8].includes(i),'水面 '+i);
      if(i!==1 && water.plane.visible)check(water.mirror.visible&&water.u.ice.value===+(i%5===3),'倒影');
      sights.push(g.wildlife.list.length);
      for(const d of s.dens){
        near(d,9);check(!r.guard,'远处不引战');
        near(d,6);check(r.guard?.den===d&&!g.wall&&r.stage==='explore','无墙的领地战');
        const e=r.guard;
        e.denCast=1;e.state='wind';e.tx=d.x;e.tz=d.z;e.stateT=.01;
        step(1);
        check(g.pools.list.length>=e.aspect[2].length,'地形技');
        near(d,15);check(!r.guard&&!g.pools.list.length&&!g.bullets.inks.length&&!d.down,'脱战回收');
        near(d,5);check(r.guard&&r.guard!==e,'可以再战');
        r.guard.kill(g);step(3);
        check(d.down&&!r.guard,'胜利');
        near(d,15);near(d,5);check(!r.guard,'不可再次领奖');
        lairs.push(d.name);
      }
      if(i===9)break;
      pt.goStele();step(3);check(g.wall&&r.stage==='waves','大首领战围墙');
      arenas.push(g.wall.uuid);
      pt.bossNow();step(7);check(!!g.boss,'首领登场');
      pt.hurtBoss(1e9);step(48);check(r.stage==='clear'&&r.portal,'必须走入传送口');pt.approachPortal();step(80);
      check(g.state==='play'&&!g.wall&&r.stage==='explore'&&w.local===r.stop,'收页后站点不正确');
      check(r.unread.length===i+1,'家书留待自选');
      const goal=r.goal;
      near(s.npc,1);
      g.scanHouse();check(g.nearNpc===s.npc,'折返可交谈');chooseStop(r,true);
      check(r.tales[i]==='b'&&!r.tales[i+1]&&goal===r.goal,'旧折不影响新剧情');
      near(r.stop.npc,1);check(w.local===r.stop,'进入下区');
      near(s.terrain,1.6);check(w.local===s&&g.vista.stop===s&&g.wildlife.stop===s,'回溯地貌');
    }
    savePage(g);
    const snapshot=loadPage();
    g.restart();restorePage(g,snapshot);step(5);
    check(w.regions.length===10&&r.unread.length===9,'读档区域与家书');
    for(const {stop:s} of w.regions){
      near(s.dens[0],4);
      check(w.local===s&&!r.guard&&s.dens.every(d=>d.down),'领地状态');
      check(g.wildlife.list.length===sights[s.index],'折返生态');
    }
    return {lairs:new Set(lairs).size,arenas:new Set(arenas).size,sights,letters:r.unread.length,regions:w.regions.length};
  });
  assert.deepEqual(errors,[]);assert.equal(res.lairs,30);assert.equal(res.regions,10);
  console.log(res,'REGION PASS');
}finally{await browser.close()}
