// 先运行 node tools/build-web.mjs。逐点从 GM 菜单进入，检查真实任务推进和自由探索隔离。
import puppeteer from 'puppeteer-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {stops} from '../js/lantern-story.js';

const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  // 该种子的北岸任务点落在巡游圈内，直接体验对白时不得被巡游怪抢先。
  const seed=Number(process.env.SEED||14567);
  await page.goto(pathToFileURL('dist/gm.html')+'?test=1&seed='+seed);
  await page.waitForFunction('window.__ready');
  const total=await page.evaluate((seed,stops)=>{
    const g=__pt.game(),gm=g.gm,p=g.player;
    const key='papertrails.yindeng.1',original=localStorage.getItem(key);
    cancelAnimationFrame(g.raf);
    g.renderer.render=()=>{}; // 仅走逻辑帧，画布路线仍由菜单完整生成。
    function step(frames,x=0,z=0){
      g.stick.vec.x=x;g.stick.vec.z=z;
      for(let k=0;k<frames;k++)g.step(1/30);
      g.stick.release();
    }
    function walkTo(point){
      const dx=point.x-p.x,dz=point.z-p.z,d=Math.hypot(dx,dz);
      step(20,dx/d,dz/d);step(50);
    }
    const sizes=[9,7,4,4,4,5,4,4,4,4,5];
    let cases=0;
    for(const [n,size] of sizes.entries())for(const mode of ['story','roam'])for(let i=0;i<size;i++){
      if(gm.menu.hidden)gm.open();
      gm.selectPage(n,i);
      const point=gm.scene.points[i];
      const expect=(v,msg)=>{if(!v)throw Error([seed,n,i,point.name,mode,msg,p.x,p.z].join(' '));};
      expect(gm.scene.points.length===size&&gm.hits.length===size,'设计图或地点缺失');
      gm.enter(mode);
      const b=g.story;
      expect(b.page===n&&b.land.id===seed&&g.state==='play','地图或状态不符');
      if(mode==='story'&&n){
        expect(g.rogue.level===n,'直达任务基础等级不符');
        if(n===10)expect(b.gear.weapon?.name==='金箔纸钉'&&b.gear.armor?.name==='灯匠围裙','末页缺少前序灯器');
      }
      if(mode==='roam'){
        expect(!b.talk&&!b.leader&&!b.destination,'自由探索残留剧情');
        expect(Math.hypot(point.x-p.x,point.z-p.z)<.3,'落点不符');
        step(24,1);step(40);
        expect(!b.talk&&!b.encounter&&!g.enemies.length&&!b.warning&&!b.active,'触发战斗或任务');
        const map=document.getElementById('trail-map');
        const coords='X '+Math.round(p.x)+'　Z '+Math.round(p.z);
        expect((n?map:b.head).textContent.includes(coords),'缺少落点坐标');
        if(n&&!i){
          map.click();
          expect(g.state==='route'&&map.textContent.includes('本页路线')&&!map.textContent.includes('野怪'),'自由探索图例不符');
          map.click();
        }
        if(!n&&point.kind==='boss'){
          step(31,0,-1);expect(p.z<0,'无法进入山门');
          step(60,0,1);expect(p.z>4,'无法离开山门');
        }
      }else if(!i){
        expect(b.talk,'缺少开场');
      }else if(!n){
        if(point.kind==='boss'){
          expect(b.entrance&&b.leader&&!b.talk,'长影未出场');
          step(130);expect(b.duel,'长影未开战');
        }else{
          const t=b.tide;
          expect(t.section===i&&t.unlocked-t.sent+g.enemies.length===point.count,'伏击数量不符');
          step(34);expect(t.unlocked===t.sent,'伏兵未全部出场');
        }
      }else if(point.kind==='gate'||point.kind==='rest'){
        step(45);expect(b.inTown&&b.sheltered&&!b.encounter&&!b.talk,'灯村未休战');
        if(point.kind==='rest')expect(b.nearby,'无法探望阿笺');
      }else if(point.kind==='fox'){
        step(15);expect(b.reunion&&b.stage.fox.visible&&!b.talk,'小狐未跟随');
        walkTo(point);expect(b.talk?.actor===b.sister,'未与阿笺团聚');
      }else if(point.kind==='battle'||point.kind==='boss'){
        step(39);
        for(let line=0;b.talk&&line<12;line++)b.nextLine();
        step(122);expect(g.enemies.length,'未能进入战斗');
        if(point.kind==='boss')expect(b.leader,'街灯兽未出场');
      }else if(point.leg===2){
        step(60);expect(b.page===n&&!b.talk&&b.active,'提前翻页');
        walkTo(point);expect(b.page===n+1,'交付后未能翻页');
      }else if(!b.land.peaceful){
        step(44);expect(!b.talk&&b.leg===point.leg+1,'野外路点不应中断行进');
        expect(b.lastWords.includes(stops[n][point.leg][0][1]),'暂停页缺少沿途见闻');
      }else{
        step(44);expect(b.talk,'缺少任务对白');
        expect(!b.warning&&!b.encounter&&!g.enemies.length,'任务对白被巡游抢占');
        expect(JSON.stringify(b.talk.scene)===JSON.stringify(stops[n][point.leg]),'进入错误的任务对白');
      }
      expect(localStorage.getItem(key)===original,'覆盖主线存档');
      cases++;
    }
    return cases;
  },seed,stops);
  assert.deepEqual(errors,[]);
  console.log('GM 场景测试通过，种子 '+seed+'，共 '+total+' 次进入。');
}finally{await browser.close();}
