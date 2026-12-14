// 以实际游戏交互解封首折并验证离场后的下一站。截图覆盖小屏与长屏。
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
    await page.tap('#route-btn');
    await shot('map');
    assert.equal(await page.evaluate(()=>g.state),'journal');
    await page.tap('#fold-8');await shot('lamps');
    await page.tap('#fold-9');await page.tap('#fold-7');
    await page.evaluate(()=>near(r.stele));
    assert.equal(await page.evaluate(()=>r.stage==='explore'&&r.locked),true);
    await page.evaluate(()=>{near(r.guide);pt.pickUpgrade(0);run(90);near(r.stop.npc,1.6);});
    await shot('npc');
    await page.tap('#talk-alt');
    assert.equal(await page.evaluate(()=>r.tales[0]),'b');
    await page.evaluate(()=>{run(2);near(r.stop.shrine,1.9);});
    await shot('house');
    const press=async k=>{
      await page.evaluate(i=>{const c=g.field.cell(i);pt.teleport(c.x,c.z);run(2);},k);
      await page.tap('#loot-btn');
    };
    await shot('patch');
    assert.equal(await page.evaluate(()=>g.field.kind),'patch');
    await page.tap('#talk-alt');
    assert.ok(await page.evaluate(()=>r.stop.shrine.turns[0]===3&&r.stop.shrine.tip===0));
    await press(0);
    await page.evaluate(()=>near(r.stop.npc));
    assert.ok(await page.evaluate(()=>!g.field.active && r.stop.shrine.turns[0]===0));
    await page.evaluate(()=>near(r.stop.shrine,1.6));
    for(const k of [3,4,4,1,1,2,5,5,5])await press(k);
    assert.ok(await page.evaluate(()=>{run(3);return g.look===1&&r.stop.shrine.looted&&!g.lootHouse();}));
    await page.evaluate(()=>near(r.puzzle,3.3));
    await shot('wonder');
    assert.ok(await page.evaluate(()=>!r.puzzle.open&&g.field.active===r.puzzle&&g.state==='play'));
    await press(4);await page.tap('#field-back');
    assert.equal(await page.evaluate(()=>r.puzzle.board.bits),150);
    for(const k of [0,2,5,7,8])await press(k);
    assert.ok(await page.evaluate(()=>r.puzzle.open&&r.locked&&r.goal===r.stop.chimes));
    const crane=await page.evaluate(()=>{
      const f=r.stop.crane,initial=r.gold;
      // 点亮悬灯塔会触发信使队。分开统计沿途击杀掉落，避免将队伍金币算入奇遇奖励。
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
    await page.evaluate(()=>{near(r.stele,0,1);});
    assert.ok(await page.evaluate(()=>r.locked));
    await page.evaluate(()=>{window.c=r.stop.chimes;near(c,3.5,29);});
    await shot('bells');
    assert.equal(await page.evaluate(()=>g.field.kind),'echo');
    await page.evaluate(()=>run(150));
    await press(2);
    assert.equal(await page.evaluate(()=>c.board.actions.length),0);
    await page.tap('#talk-alt');
    for(const seq of [[0,2,3,1],[2,1,3,0,2]]){
      await page.evaluate(()=>run(192));
      for(const k of seq)await press(k);
    }
    assert.ok(await page.evaluate(()=>c.done && !r.locked && r.goal===r.stele));
    await page.evaluate(()=>near(r.stele,0,5));
    assert.equal(await page.evaluate(()=>r.stage),'explore');
    await page.tap('#loot-btn');
    assert.equal(await page.evaluate(()=>r.stage),'waves');
    await page.evaluate(()=>{pt.bossNow();run(6);pt.hurtBoss(9999999);run(45);while(g.state==='pick')pt.pickUpgrade(0);run(30);});
    assert.ok(await page.evaluate(()=>r.zoneIndex===1&&r.goal===r.stop.npc && !g.world.path && !g.world.trail && !g.flies && document.getElementById('wave').textContent.includes('邮差阿翎')));
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('pt.records.v1'))),[1,0]);
    await shot('next');
    await page.evaluate(()=>{near(r.stop.terrain,1.4,90);});
    await shot('rain');
    for(let i=1;i<10;i++){
      await page.evaluate(i=>{r.zoneIndex=i;r.enterExplore(false);r.wildT=1000;near(r.stop.npc,1,3);near(r.puzzle,1.2,55);},i);
      if(width===390)await shot('vista'+i);
      assert.equal(await page.evaluate(()=>g.field.active===r.puzzle&&g.state==='play'),true);
      const seq=await page.evaluate(()=>{const b=r.puzzle.board;return b.rule.guide.slice(b.path.length);});
      await shot('puzzle'+i);
      for(const k of seq)await press(k);
      assert.ok(await page.evaluate(()=>{
        const earned=r.gold;r.finishPuzzle(r.puzzle);
        return earned===r.gold && r.puzzle.open && g.state==='play' && r.goal===r.stele;
      }));
    }
    if(width===390) {
      await page.evaluate(()=>{r.zoneIndex=3;r.applyZone(false);r.wildT=1000;near(r.stop.terrain,2,72);});
      await shot('ice');
      await page.evaluate(()=>{g.restart();r.wildT=1000;run(76);near(r.stop.terrain,1.9);});
      await shot('bridge');
      // 木桥靠近家书保护区。到纸鹤附近的空地触发第三次遭遇。
      await page.evaluate(()=>{
        near(r.stop.crane,3,1);
        r.wildT=0;r.wildSites=[r.origin,r.stop.npc];
        pt.move(0,-1);run(1);pt.move(0,0);run(53);
      });
      await shot('rare');
      assert.ok(await page.evaluate(()=>g.enemies.some(e=>e.rare===0)));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,'stele lock / dialogue / house / 10 wonders / echo / transition / weather');
    await page.close();
  }
}finally{await browser.close();}
