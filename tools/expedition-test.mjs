// 以实际游戏交互走完首折并验证离场后的下一站。截图覆盖小屏与长屏。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync('logs',{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try {
  for(const width of [390,320]){
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>{console.log(e.message);errors.push(e.message);});
    await page.setViewport({width,height:width===390?844:568,isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await page.goto(process.argv[2]||'http://127.0.0.1:8806/?test=1');
    await page.waitForFunction(()=>window.__ready);
    await page.tap('#shelf');await page.tap('#page-0');
    await page.waitForSelector('#start-btn',{visible:true,timeout:6000});
    await page.tap('#start-btn');
    await page.evaluate(()=>{
      window.pt=window.__pt;window.g=pt.game();window.r=g.rogue;
      cancelAnimationFrame(g.raf);
      const draw=g.renderer.render.bind(g.renderer);
      g.renderer.render=()=>{};
      window.run=(n=1)=>{
        for(let j=0;j<n;j++)g.step(1/30);
        draw(g.scene,g.camera);
      };
      window.near=(p,d=0,frames=25)=>{pt.teleport(p.x,p.z+d);run(frames);};
      pt.god();
      r.wildT=1000;
      run(85);
    });
    const shot=async name=>{await new Promise(f=>setTimeout(f,100));await page.screenshot({path:'logs/field-'+width+'-'+name+'.png'});};
    // 首折不可绕过选牌和折门直接唤醒钟楼。
    await page.evaluate(()=>near(r.stele,0,5));
    assert.equal(await page.evaluate(()=>r.stage),'explore');
    assert.equal(await page.evaluate(()=>g.lootHouse() || !!g.folds.target()),false);
    await page.evaluate(()=>{g.restart();pt.god();r.wildT=1000;run(85);});
    await page.tap('#route-btn');
    await shot('map');
    assert.equal(await page.evaluate(()=>g.state),'journal');
    await page.tap('#fold-8');await shot('lamps');
    await page.tap('#fold-9');await page.tap('#fold-7');
    await page.evaluate(()=>{near(r.guide);pt.pickUpgrade(0);run(12);});
    assert.ok(await page.evaluate(()=>{near(r.stop.npc,1.6);return !g.folds.target()&&g.nearNpc===r.stop.npc;}));
    await shot('npc');
    await page.tap('#talk-alt');
    assert.equal(await page.evaluate(()=>r.tales[0]),'b');
    // 补灯坊和沿途驿舍一样：走到门口开柜，没有机关。
    assert.deepEqual(await page.evaluate(()=>{
      const s=r.stop.shrine,gold=r.gold,heal=r.potions.heal;
      near(s,1.9);
      return {looted:!!s.looted,gold:r.gold-gold,heal:r.potions.heal-heal,title:document.getElementById('brief').dataset.title};
    }),{looted:false,gold:0,heal:0,title:'补灯坊 · 选一处搜寻'});
    await shot('house');
    await page.tap('#loot-btn');
    await page.evaluate(()=>run(2));
    assert.deepEqual(await page.evaluate(()=>({looted:r.stop.shrine.looted,clues:r.clues,mode:document.getElementById('brief').dataset.mode})),{looted:true,clues:1,mode:'letter'});
    await page.evaluate(()=>{r.stop.tasks.forEach(a=>a.done=true);near(r.stop.bridge,8);});
    await page.tap('#fold-btn');
    await page.evaluate(()=>run(45));
    const crane=await page.evaluate(()=>{
      const f=r.stop.crane,initial=r.gold;
      // 分开统计沿途击杀掉落，避免将队伍金币算入奇遇奖励。
      let combat=0;
      const kill=r.onKill;
      r.onKill=function(e){const start=this.gold;const events=kill.call(this,e);combat+=this.gold-start;return events;};
      for(let i=0;i<3;i++){
        // 命中停顿会减慢纸鹤，等它真正落地再跟上。
        if(f.travel>0)run(36);
        if(f.travel>0)throw Error('纸鹤未落地');
        pt.teleport(f.x,f.z);pt.move(.28,0);run(2);pt.move(0,0);run(4);
      }
      run(6);
      r.onKill=kill;
      return [f.step,r.gold-initial-combat];
    });
    assert.deepEqual(crane,[3,16]);
    await page.evaluate(()=>{near(r.stele,0,5);});
    assert.equal(await page.evaluate(()=>r.stage),'explore');
    await page.tap('#fold-btn');
    await page.evaluate(()=>run(45));
    assert.equal(await page.evaluate(()=>r.stage),'waves');
    await page.evaluate(()=>{pt.bossNow();run(6);pt.hurtBoss(9999999);run(12);});
    await page.evaluate(()=>{run(32);pt.approachPortal();run(83);});
    assert.ok(await page.evaluate(()=>r.zoneIndex===1&&r.goal===r.stop.npc && !g.world.path && !g.world.trail && !g.flies && document.getElementById('wave').textContent.includes('邮差阿翎')));
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('pt.records.v1'))),[1,0]);
    await shot('next');
    await page.evaluate(()=>{near(r.stop.terrain,1.4,90);});
    await shot('rain');
    for(let i=1;i<10;i++){
      await page.evaluate(i=>{r.zoneIndex=i;r.enterExplore(false);r.wildT=1000;near(r.stop.npc,1,3);near(r.stop.shrine,1.5,20);},i);
      if(width===390)await shot('vista'+i);
      assert.ok(await page.evaluate(()=>{
        const s=r.stop;
        return g.state==='play' && g.vista.meshes.length===4 && !s.puzzle && !s.chimes && !s.monument && document.getElementById('brief').dataset.mode==='house';
      }));
    }
    if(width===390) {
      await page.evaluate(()=>{r.zoneIndex=3;r.applyZone(false);r.wildT=1000;near(r.stop.terrain,2,72);});
      await shot('ice');
      await page.evaluate(()=>{g.restart();r.wildT=1000;run(76);near(r.stop.terrain,1.9);});
      await shot('bridge');
      // 木桥靠近家书保护区。到纸鹤附近的空地触发第三次遭遇。
      await page.evaluate(()=>{
        r.guide=null;r.stop.gate.open=r.stop.bridge.open=true;
        near(r.stop.crane,-3,1);
        r.wildT=0;r.wildSites=[r.origin,r.stop.npc];
        pt.move(0,-1);run(1);pt.move(0,0);run(53);
      });
      await shot('rare');
      assert.ok(await page.evaluate(()=>g.enemies.some(e=>e.rare===0)));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,'folds / dialogue / house / crane / transition / weather');
    await page.close();
  }
}finally{await browser.close();}
