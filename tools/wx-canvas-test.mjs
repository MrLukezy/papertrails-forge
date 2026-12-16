// Chromium 提供小游戏宿主的最小实现，运行打包产物，验证 Canvas 合成和输入。不能代替真机。
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import esbuild from 'esbuild';
import path from 'node:path';
// 只在宿主模拟测试内存中注入本地组件名。正式包永远不包含模拟广告。
const testAds=process.argv.includes('--ads');
const js=testAds?(await esbuild.build({
  entryPoints:['platform/wx/entry.js'],bundle:true,platform:'browser',format:'iife',write:false,
  target:'es2018',minify:true,alias:{three:path.resolve('vendor/three.module.js')},
  define:{__PT_AD_UNITS__:JSON.stringify({chapter:'local-chapter'}),__PT_SELFTEST__:'false',__BUILD_ID__:'"test"'}
})).outputFiles[0].text:fs.readFileSync('dist/wechat/game.js','utf8');
const subdomain=process.argv.includes('--rank')?fs.readFileSync('dist/wechat/open-data/index.js','utf8'):'';
fs.mkdirSync('logs',{recursive:true});
const browser = await puppeteer.launch({headless:true,executablePath:process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {
  for (const [w,h,top,bottom,level] of [[390,844,46,34,34],[320,568,20,0,11]]) {
    const page=await browser.newPage();
    const errors=[];
    page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|GL_INVALID|SHADER_ERROR/i.test(m.text()))errors.push(m.text().slice(-700))});
    page.on('pageerror',e=>{errors.push(e.message); console.error(e.message);});
    await page.setViewport({width:w,height:h,deviceScaleFactor:1});
    await page.evaluate(({js,w,h,top,bottom,level,subdomain,testAds})=>{
      document.body.style.margin='0';
      const host={location:{search:'?test=1'}};
      host.globalThis=host;
      let main;
      const events={}, data = {};
      const wx = {
        getWindowInfo:()=>({windowWidth:w,windowHeight:h,pixelRatio:3,safeArea:{top,bottom:h-bottom}}),
        getDeviceInfo:()=>({platform:'android',benchmarkLevel:level}),
        getMenuButtonBoundingClientRect:()=>({bottom:top+36}),
        createWebAudioContext:()=>new window.AudioContext(),
        createCanvas:()=>{
          const cv=document.createElement('canvas');
          if(!main) {
            main=cv; document.body.appendChild(cv);
            cv.style.width=w+'px'; cv.style.height=h+'px';
          }
          return cv;
        },
        setStorageSync:(k,v)=>{data[k]=v;}, getStorageSync:k=>data[k],
        showLoading(){}, hideLoading(){}, showModal:o=>{throw Error(o.content);},
      };
      for (const e of ['TouchStart','TouchMove','TouchEnd','TouchCancel','WindowResize','Show','Hide','Error']) wx['on'+e]=f=>{events[e]=f;};
      if(testAds){
        window.ads={shows:0};
        wx.createRewardedVideoAd=opts=>{
          ads.id=opts.adUnitId;
          return {
            load:()=>Promise.resolve(),onError(){},offError(){},
            onClose:f=>ads.finish=f,offClose(){},
            show:async()=>{ads.shows++;events.Hide();},
          };
        };
      }
      if(subdomain){
        const cv=document.createElement('canvas'),cloud=new Map();
        const kv=(key,score)=>({key,value:JSON.stringify({wxgame:{score,update_time:123456}})});
        cloud.set('pt_pages_v1',kv('pt_pages_v1',5).value);
        let receive;
        const tracker=window.tracker={cloud,actions:[],fetch:0,writes:0,deny:true,texts:[]};
        const c=cv.getContext('2d'),draw=c.fillText.bind(c);
        c.fillText=(str,...rest)=>{tracker.texts.push(str);draw(str,...rest);};
        new Function('wx',subdomain)({
          getSharedCanvas:()=>cv,onMessage:f=>receive=f,
          getUserCloudStorage:({success})=>success({KVDataList:[...cloud].map(([key,value])=>({key,value}))}),
          setUserCloudStorage:({KVDataList,success})=>{
            for(const it of KVDataList)cloud.set(it.key,it.value);
            tracker.writes++;success({});
          },
          getFriendCloudStorage:({success,fail})=>{
            tracker.fetch++;
            if(tracker.offline){fail({});return;}
            const data=[6,10,22,6,3,14,9].map((n,i)=>({
              nickname:'模拟旅人'+(i+1),KVDataList:[kv('pt_pages_v1',n),kv('pt_time_v1',700+n)]
            }));
            data.push({KVDataList:[{key:'pt_time_v1',value:'bad'}]});
            setTimeout(()=>success({data}),25);
          },
        });
        wx.requirePrivacyAuthorize=({success,fail})=>tracker.deny?fail({}):success({});
        wx.getOpenDataContext=()=>({canvas:cv,postMessage:m=>{tracker.actions.push(m.action);receive(m);}});
      }
      new Function('wx','host','with(host){'+js+'\n}')(wx,host);
      window.pt=host.window.__pt;
      window.events=events;
      window.send=(type,x,y,id=1)=>events['Touch'+type]({changedTouches:[{clientX:x,clientY:y,identifier:id}]});
      window.tap=(x,y)=>{send('Start',x,y,2);send('End',x,y,2);};
      if (!pt) throw Error(host.window.__bootError || '未加载自检接口');
    },{js,w,h,top,bottom,level,subdomain,testAds});
    if(process.argv.includes('--perf')){
      // 和交互测试共用小游戏宿主、真打包文件和 Canvas HUD。只测连续活动帧。
      await page.waitForFunction(()=>!!pt.game());
      await page.evaluate(()=>{pt.start();pt.god(true);});
      for(const combat of [false,true]){
        const data=await page.evaluate(async ([fight,stress])=>{
          const g=pt.game(),r=g.rogue;
          if(fight){
            pt.goStele();pt.bossNow();r.update(1/60);
            g.boss.hp=g.boss.maxHp=1e6;
            r.firstChoice=true; // 调试直达首领，停用跳过首封信才会出现的第三杀补选。
            r.xpMax=1e6;
            pt.mobs(20);
            if(stress){
              r.taken={multi:4,pierce:2,haste:6,crit:3,ember:2,rime:3,swift:3,impact:3,quake:3,bolt:3,jump:3,moon:3,spin:3};
              r.recalc();
              for(const e of g.enemies)e.hp=e.maxHp=1e7;
            }
          }else{
            const s=r.stop.terrain;pt.teleport(s.x,s.z+2);
            r.guide=null;r.wildT=500;
          }
          const frames=[],orig=g.step;
          let start=performance.now(),last=start,peak=0,fx=0,shards=0,mobDraws=0;
          g.step=function(dt){
            const now=performance.now(),t=(now-start)/1000;
            if(t>1.5)frames.push(now-last);
            last=now;
            pt.move(Math.cos(t*1.5)*.78,Math.sin(t*1.5)*.78);
            if(fight){
              if(g.enemies.length<13)pt.mobs(8);
              if(!g.lightCd)g.releaseLight();
            }
            orig.call(this,dt);
            peak=Math.max(peak,g.enemies.length);
            fx=Math.max(fx,g.fx.count);
            shards=Math.max(shards,g.sparks.mesh.count);
            let draws=0;
            for(const batch of g.mobs.batches)if(batch.visible&&batch.count)draws++;
            mobDraws=Math.max(mobDraws,draws);
          };
          await new Promise(f=>setTimeout(f,8000));
          g.step=orig;pt.move(0,0);
          frames.sort((a,b)=>a-b);
          return {fps:+(1e3*frames.length/frames.reduce((a,b)=>a+b,0)).toFixed(1),
            p95:+frames[Math.floor(frames.length*.95)].toFixed(1),over50:frames.filter(d=>d>50).length,
            animals:g.wildlife.mesh.visible?g.wildlife.list.length:0,peak,fx,shards,mobDraws,stress:fight&&stress,thunder:g.shots.arcId,quality:g.quality,ratio:g.renderer.getPixelRatio(),state:g.state};
        },[combat,process.argv.includes('--builds')]);
        console.log('WX-PERF',w,combat?'combat':'explore',JSON.stringify(data));
        assert.equal(data.state,'play');
        assert.equal(data.animals,combat?0:w===320?6:9);
        if(combat)assert.ok(data.peak>=20);
        if(data.stress)assert.ok(data.thunder>0&&data.shards>0&&data.mobDraws===4);
      }
      assert.deepEqual(errors,[]);
      await page.close();
      continue;
    }
    const snap=async(name,ms=260)=>{
      await new Promise(resolve=>setTimeout(resolve,ms));
      await page.screenshot({path:'logs/canvas-'+w+'-'+name+'.png'});
    };
    const state=()=>page.evaluate(()=>pt.state().state);
    const bookTop=top+36,bookHeight=h-bookTop-bottom;
    const tapCover=(x,ratio)=>page.evaluate(([x,y])=>tap(x,y),[x,bookTop+bookHeight*ratio]);
    if(subdomain){
      const wait=ms=>new Promise(done=>setTimeout(done,ms));
      const at=async(x,y)=>{
        const scale=Math.min(1.22,(w-20)/320,(h-top-36-bottom-10)/486);
        await page.evaluate(([x,y])=>tap(x,y),[w/2+(x-160)*scale,(h+top+36-bottom)/2+(y-243)*scale]);
        await wait(255);
      };
      await page.waitForFunction(()=>!!pt.game());
      await wait(450);
      await page.evaluate(()=>pt.game().recordPage(4));
      await page.evaluate(([x,y])=>tap(x,y),[w-48,bookTop+22]);
      await snap('rank-start');
      assert.equal(await state(),'rank');
      await at(160,395);
      assert.deepEqual(await page.evaluate(()=>tracker.actions),[]);
      await page.evaluate(()=>{tracker.deny=false;});
      await at(160,395);
      assert.deepEqual(await page.evaluate(()=>[tracker.writes,tracker.fetch,tracker.texts.includes('22 折')]),[0,1,true]);
      await snap('rank-mock');
      await at(110,440);
      assert.ok(await page.evaluate(()=>tracker.texts.includes('第 2 / 2 页     ·     7 位旅人')));
      await at(231,160);
      assert.ok(await page.evaluate(()=>tracker.texts.includes('11 分 43 秒')));
      await snap('rank-speed');
      await page.evaluate(()=>{tracker.offline=true;});
      await at(180,441);
      assert.ok(await page.evaluate(()=>tracker.texts.includes('好友榜暂不可用')));
      await at(260,440);
      assert.equal(await state(),'title');
      const saved=await page.evaluate(()=>{
        const count=tracker.fetch;
        pt.game().recordPage(2);pt.game().recordPage(10,725);pt.game().recordPage(10,902);
        return [tracker.writes,tracker.fetch-count,...[...tracker.cloud.values()].map(s=>JSON.parse(s).wxgame.score)];
      });
      assert.deepEqual(saved,[1,0,10,725]);
      assert.deepEqual(errors,[]);
      console.log('WX RANK PASS',w,'privacy / shared canvas / better-only sync / pages / speed / offline / close');
      await page.close();
      continue;
    }
    if(testAds){
      await page.waitForFunction(()=>!!pt.game());
      const initial=await page.evaluate(()=>{
        pt.start();
        const g=pt.game();
        g.rogue.finishPage();g.rogue.readReward();
        return g.rogue.gold;
      });
      await snap('ads-chapter');
      assert.equal(await state(),'pick');
      const press=()=>page.evaluate(([x,y])=>tap(x,y),[w*.72,h/2+(h<600?178:195)]);
      await press();
      assert.deepEqual(await page.evaluate(()=>[ads.id,ads.shows]),['local-chapter',1]);
      const close=done=>page.evaluate(done=>{
        events.Show();ads.finish({isEnded:done});ads.finish({isEnded:done});
        return pt.game().rogue.gold;
      },done);
      assert.equal(await close(false),initial);
      await snap('ads-skip');
      await press();
      assert.equal(await close(true),initial+30);
      await snap('ads-success');
      assert.deepEqual(await page.evaluate(()=>[ads.shows,pt.game().rogue.adUses.chapter]),[2,2]);
      assert.deepEqual(errors,[]);
      console.log('WX AD PASS',w,'opt-in / hide & show / skip / exactly once / quota');
      await page.close();
      continue;
    }
    await snap('cover',850);
    assert.equal(await state(),'title');
    await page.evaluate(()=>{send('Start',110,340);send('Move',176,340);});
    await page.waitForFunction(()=>pt.game().state==='title' && pt.game().book.index===1,{timeout:6000});
    await page.evaluate(()=>send('End',176,340));
    await snap('walk',350);
    assert.equal(await state(),'title');
    await page.evaluate(([x,y])=>tap(x,y),[w-(w<350?120:136),bookTop+21]);
    await snap('shelf');
    const row=Math.min(55,(bookHeight-84)/10);
    await page.evaluate(y=>tap(innerWidth/2,y),bookTop+bookHeight/2-4.5*row+18);
    await page.waitForFunction(()=>pt.game().book.index===0&&pt.game().book.near,{timeout:6000});
    await snap('back',310);
    await tapCover(w/2,.844);
    await snap('start',1200);
    assert.equal(await state(),'play');
    await page.evaluate(()=>{send('Start',90,370); send('Move',150,370);});
    await snap('joystick');
    const moving = await page.evaluate(bottom=>{
      const g=pt.game();
      g.player.hp=3;
      tap(innerWidth-144,innerHeight-bottom-42);
      return [g.stick.vec.x,g.player.hp,g.stick.knob.dx];
    },bottom);
    assert.deepEqual(moving,[1,5,46]);
    await snap('move',100);
    const light=await page.evaluate(bottom=>{
      const g=pt.game(),p=g.player;
      g.bullets.fireInk(p.x+2,.5,p.z,0,1,2);
      tap(innerWidth-55,innerHeight-bottom-123);
      return [g.stick.vec.x,g.lightCd,g.bullets.inks.length,g.audio.cache.has('seal')];
    },bottom);
    assert.deepEqual(light,[1,10,0,true]);
    await snap('seal',196);
    const active=await page.evaluate(b=>{
      const g=pt.game(),p=g.player;
      const e=g.spawnEnemy('slime',p.x,p.z-2,true);e.age=1;
      tap(innerWidth-55,innerHeight-b-197);
      tap(innerWidth-130,innerHeight-b-117);
      return [!!g.intro,g.rollCd>0,g.craneCd>0,g.flight?.length];
    },bottom);
    assert.deepEqual(active,[false,true,true,3]);
    await snap('actions',150);
    await page.evaluate(()=>{send('End',150,370);events.Hide();events.Show();});
    await snap('pause');
    assert.equal(await state(),'pause');
    await page.evaluate(()=>tap(innerWidth/2,innerHeight/2+112));
    assert.equal(await state(),'play');
    // 暂停卡收起，等游戏界面恢复触控区。
    await new Promise(f=>setTimeout(f,240));
    const fold=async(x,y)=>{
      const scale=Math.min(1.24,(w-18)/330,(h-top-36-bottom-12)/486);
      await page.evaluate(([x,y])=>tap(x,y),[w/2+(x-165)*scale,(h+top+36-bottom)/2+(y-243)*scale]);
      await new Promise(f=>setTimeout(f,150));
    };
    await page.evaluate(y=>tap(55,y),top+36+80);
    await snap('route');
    assert.equal(await state(),'journal');
    await fold(218,401);await snap('dyes');
    assert.equal(await page.evaluate(()=>pt.game().bookMode),'dyes');
    await fold(165,415);await fold(167,261);
    assert.ok(await page.evaluate(()=>pt.game().rogue.goal===pt.game().rogue.stop.shrine));
    await page.evaluate(()=>{const s=pt.game().rogue.stop;pt.teleport(s.shrine.x,s.shrine.z+1.7);});
    await snap('workshop',780);
    await page.evaluate(b=>tap(58,innerHeight-b-115),bottom);
    assert.ok(await page.evaluate(()=>pt.game().rogue.stop.shrine.looted && pt.game().rogue.clues===1));
    await page.evaluate(()=>{const b=pt.game().rogue.stop.bridge;pt.teleport(b.x,b.z+4);});
    await snap('bridge',560);
    await page.evaluate(b=>tap(82,innerHeight-b-115),bottom);
    await snap('cross',820);
    assert.equal(await page.evaluate(()=>pt.game().rogue.stop.bridge.open),true);
    await page.evaluate(()=>{const p=pt.game().rogue.guide;pt.teleport(p.x,p.z);});
    await page.waitForFunction(()=>pt.state().state==='pick');
    await snap('pick');
    assert.equal(await state(),'pick');
    const swapStarters=async()=>{
      await page.evaluate(()=>tap(innerWidth/2,innerHeight/2+(innerHeight<600?179:196)));
      await new Promise(f=>setTimeout(f,240));
      return page.evaluate(()=>pt.game().offer.map(u=>u.id));
    };
    assert.deepEqual(await swapStarters(),['impact','bolt','moon']);
    await snap('new-paths');
    assert.deepEqual(await swapStarters(),['multi','burst','frost']);
    await page.evaluate(()=>tap(innerWidth/2,innerHeight/2-70));
    assert.equal(await state(),'play');
    await page.evaluate(()=>{pt.god();pt.game().rogue.stop.npc.visited=true;});
    await page.evaluate(()=>{pt.goStele();pt.bossNow();});
    await page.waitForFunction(()=>pt.state().boss?.hp<pt.state().boss?.maxHp,{timeout:9000});
    await snap('boss',140);
    const b=await page.evaluate(()=>pt.state().boss);
    assert.ok(b && b.hp < b.maxHp);
    await page.waitForFunction(()=>pt.state().boss?.state==='tired',{timeout:8000});
    await snap('overlap',80);
    await page.evaluate(()=>pt.hurtBoss(999999));
    await page.waitForFunction(()=>pt.game().letterReward);
    await new Promise(f=>setTimeout(f,220));
    await page.evaluate(b=>tap(108,innerHeight-b-115),bottom);
    await snap('reward',1600);
    assert.equal(await state(),'pick');
    await page.evaluate(()=>tap(innerWidth/2,innerHeight/2-50));
    assert.equal(await state(),'play');
    assert.equal(await page.evaluate(()=>pt.state().zone.index),1);
    await snap('outbound',580);
    await page.evaluate(()=>{
      const s=pt.game().rogue.stop;pt.teleport(s.npc.x,s.npc.z+1.6);
    });
    await snap('npc',850);
    await page.evaluate(b=>tap(58,innerHeight-b-115),bottom);
    assert.equal(await page.evaluate(()=>pt.game().rogue.tales[1]),'a');
    await page.evaluate(()=>{const s=pt.game().rogue.stop;pt.teleport(s.shrine.x,s.shrine.z+1.5);});
    await snap('house',680);
    await page.evaluate(b=>tap(105,innerHeight-b-115),bottom);
    assert.ok(await page.evaluate(()=>pt.game().rogue.stop.shrine.looted));
    await page.evaluate(()=>{pt.game().rogue.placeMerchant(true);pt.shopNow();});
    await snap('shop');
    assert.equal(await state(),'shop');
    assert.deepEqual(errors,[]);
    console.log('PASS 微信适配层',w,h,'start / multitouch / seal / audio / pause / route / dyes / house / upgrade / boss / story / next / NPC / loot / shop');
    await page.close();
  }
} finally { await browser.close(); }
