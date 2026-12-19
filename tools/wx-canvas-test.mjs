// Chromium 提供小游戏宿主的最小实现，运行打包产物，验证 Canvas 合成和输入。不能代替真机。
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import esbuild from 'esbuild';
import path from 'node:path';
import {newWorld,readWorld} from '../js/world-plan.js';
import {freshPoint} from '../js/gm-route-data.js';
import {blessingLayout} from '../js/lantern-blessing-art.js';

// 只在宿主模拟测试内存中注入本地组件名。正式包永远不包含模拟广告。
const blessingAds=process.argv.includes('--blessing-ads');
const testAds=blessingAds||process.argv.includes('--ads');
const bundledPreview=blessingAds||process.argv.includes('--bundled-preview');
const storyImages=blessingAds?Object.fromEntries(
  JSON.parse(fs.readFileSync('dist/wechat/project.config.json','utf8')).packOptions.include
    .filter(p=>p.value.startsWith('lantern/')).map(p=>[path.parse(p.value).name,p.value])
):{};
const slots=blessingAds?{reroll:'local-reroll',blessing:'local-blessing'}:{chapter:'local-chapter'};
function publishedWorld(seed,revision){
  const world=newWorld(seed);
  world.custom=[1,2];
  world.time=revision===6?'night':'day';
  world.weather=revision===6?'rain':'clear';
  world.pages[0].points=[freshPoint({x:24,z:16},'东林'),freshPoint({x:12,z:24},'归途灯穗')];
  world.pages[1].points=[freshPoint({x:12,z:24},'归途灯穗'),freshPoint({x:-32,z:20},'院外灯路')];
  world.pages[2].points[0].x=-32;
  world.layers=[{kind:'npc',name:'看灯人',text:'整册对白 '+revision,radius:8,respawn:0,
    points:[freshPoint({x:4,z:48},'家灯')]}];
  return readWorld(world);
}
// --cloud 使用正式微信包，只有模拟宿主提供 wx.request。绝不访问或修改线上数据。
const cloud=process.argv.includes('--cloud')?{
  settings:[0,1,2,3].map((await import('../js/lantern-config.js')).pageSettings),
  worlds:{6:publishedWorld(14567,6),7:publishedWorld(230,7)},
  plan:JSON.parse(fs.readFileSync('docs/GM示例-麦田巡灯.json','utf8'))
}:null;
const js=testAds?(await esbuild.build({
  entryPoints:['platform/wx/entry.js'],bundle:true,platform:'browser',format:'iife',write:false,
  target:'es2018',minify:true,alias:{three:path.resolve('vendor/three.module.js')},
  define:{__PT_STORY_ASSETS__:JSON.stringify(storyImages),__PT_AD_UNITS__:JSON.stringify(slots),
    __PT_BUNDLED_PREVIEW__:JSON.stringify(bundledPreview),__PT_SELFTEST__:'false',__BUILD_ID__:'"test"'}
})).outputFiles[0].text:fs.readFileSync('dist/wechat/game.js','utf8');
const subdomain=process.argv.includes('--rank')?fs.readFileSync('dist/wechat/open-data/index.js','utf8'):'';

async function checkBlessingAds(page,w,h,top,bottom,snap){
  await page.waitForFunction(()=>!!pt.game());
  await page.evaluate(()=>pt.game().start(0,true));
  await page.waitForFunction(()=>pt.game().story?.page===1&&pt.game().story.stage?.spirit.visible,{timeout:10000});
  await page.evaluate(()=>{
    const g=pt.game(),b=g.story;
    while(b.talk)b.nextLine();
    g.rogue.level=3;
    b.bankLevels(2);
  });
  await page.waitForFunction(()=>pt.game().story.t>.3&&pt.game().story.tip==='blessing'&&ads.ready(),{timeout:6000});
  // 宽屏点书签，窄屏直接点引导纸签。
  await page.evaluate(([x,y])=>tap(x,y+125),[w>350?66:163,top]);
  await page.evaluate(()=>{
    const g=pt.game();
    if(g.state!=='pick'||!g.story.blessing)throw Error('点击书签没有打开草甸祝福');
    // 从真实书签打开后检查概率边界，再固定本次抽签命中，测试不依赖运气。
    g.story.blessing.roll=.001;
    g.renderUpgrade();
    if(!ads.el('blessing-bonus').hidden)throw Error('天赐出现概率超过边界');
    g.story.blessing.roll=0;
    g.renderUpgrade();
  });
  const hand=()=>page.evaluate(()=>{
    const g=pt.game();
    return {ids:g.offer.map(u=>u.id),remaining:g.story.rewards.length,bonus:!ads.el('blessing-bonus').hidden,
      taken:g.story.build,arrows:g.rogue.stats.count,pierce:g.rogue.stats.pierce};
  });
  const press=async key=>{
    await page.waitForFunction(()=>!pt.game().hidden&&ads.el('upgrade-list').reveal===1&&ads.ready(),{timeout:6000});
    const info=await hand();
    const sheet=blessingLayout(w,h,top,bottom,info.ids.length,false,info.bonus);
    const [x,y,width,height]=typeof key==='number'?sheet.list[key]:sheet[key];
    const cx=sheet.x+(x+width/2)*sheet.k,cy=sheet.y+(y+height/2)*sheet.k;
    assert.ok(cx>0&&cx<w&&cy>top&&cy<h-bottom,'可点选的祝福热区 '+key);
    await page.evaluate(([x,y])=>tap(x,y),[cx,cy]);
  };
  const video=async(key,slot,ended,n)=>{
    await press(key);
    assert.deepEqual(await page.evaluate(()=>[ads.id,ads.shows,pt.game().hidden,
      ads.el('upgrade-list').children.every(b=>b.disabled)]),['local-'+slot,n,true,true]);
    await page.evaluate(isEnded=>{
      events.Show();
      ads.finish({isEnded});
      ads.finish({isEnded:true}); // 宿主重复通知，已取消的奖励也不能补发。
    },ended);
    assert.equal(await page.evaluate(()=>pt.game().state),'pick');
    return hand();
  };
  await snap('blessing-ads',900);
  const initial=await hand();
  assert.equal(initial.bonus,true);
  assert.equal(initial.ids.length,3);
  await press('ribbon');
  assert.equal(await page.evaluate(()=>ads.shows),0,'点金签说明不能播放视频');
  await press('swap');
  const free=await hand();
  assert.equal(await page.evaluate(()=>ads.shows),0,'首次免费换签不能播放视频');
  assert.ok(free.ids.every(id=>!initial.ids.includes(id)));
  await page.evaluate(()=>ads.failNext=true);
  await press('swap');
  await page.waitForFunction(()=>!pt.game().story.videoHand&&!ads.el('reroll-ad').disabled,{timeout:4000});
  assert.deepEqual(await hand(),free,'加载出错仍能选原来的祝福，也能再次尝试');
  assert.deepEqual(await video('swap','reroll',false,1),free,'中途关闭不换签');
  const paid=await video('swap','reroll',true,2);
  assert.ok(paid.ids.length===3&&paid.ids.every(id=>![...initial.ids,...free.ids].includes(id)));
  assert.equal(await page.evaluate(()=>ads.el('reroll-ad').disabled),true,'看完视频后本次不能再换签');
  assert.equal(paid.remaining,2);
  assert.equal(paid.bonus,true);
  assert.deepEqual(await video('bonus','blessing',false,3),paid,'中途关闭不发天赐祝福');
  const gifted=await video('bonus','blessing',true,4);
  assert.deepEqual(gifted,{...paid,bonus:false,taken:{twinFeather:1},arrows:paid.arrows+2,pierce:paid.pierce+1},
    '天赐只发一次，保留原三张签和两次普通领取');
  const bookmark=()=>page.evaluate(()=>JSON.parse(ads.storage['papertrails.yindeng.1']));
  const saved=await bookmark();
  assert.deepEqual([saved.build,saved.rewards,saved.blessing.ids,saved.blessing.swaps,saved.blessing.roll],
    [gifted.taken,[0,0],gifted.ids,2,0],'微信书签保留金签效果、普通奖励、候选项和换签记录');
  // 清空当前选择，从微信本地书签重进第一册。
  await page.evaluate(()=>{
    const g=pt.game(),b=g.story;
    g.state='play';g.offer=[];b.rewards=[];b.blessing=null;b.build={};
    b.start();
  });
  await page.waitForFunction(()=>pt.game().story.rewards.length===2&&pt.game().state==='play');
  await page.evaluate(()=>pt.game().story.openReward());
  assert.deepEqual(await hand(),gifted,'续读复原天赐效果，不重复发放或重抽候选项');
  assert.equal(await page.evaluate(()=>ads.el('reroll-ad').disabled),true);
  await press(0);
  const next=await hand();
  assert.equal(await page.evaluate(()=>pt.game().state),'pick','立即打开下一份');
  assert.ok(!next.bonus&&next.remaining===1&&next.taken[paid.ids[0]]===1);
  assert.match(await page.evaluate(()=>ads.el('reroll-ad').textContent),/免费/,'下一份恢复免费换签');
  await press(1);
  assert.deepEqual(await page.evaluate(()=>[pt.game().state,pt.game().story.rewards.length,ads.shows,blockedRequests]),['play',0,4,0]);
  const expected={...next.taken};
  expected[next.ids[1]]=(expected[next.ids[1]]||0)+1;
  assert.deepEqual(await page.evaluate(()=>pt.game().story.build),expected);
  const complete=await bookmark();
  assert.deepEqual([complete.build,complete.rewards,complete.blessing],[expected,[],null]);
}

fs.mkdirSync('logs',{recursive:true});
const browser = await puppeteer.launch({headless:true,executablePath:process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {
  for (const [w,h,top,bottom,level] of [[390,844,46,34,34],[320,568,20,0,11]]) {
    const page=await browser.newPage();
    const errors=[];
    page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|GL_INVALID|SHADER_ERROR/i.test(m.text()))errors.push(m.text().slice(-700))});
    page.on('pageerror',e=>{errors.push(e.message); console.error(e.message);});
    await page.setViewport({width:w,height:h,deviceScaleFactor:1});
    // file: 图片会污染 Chromium 的 Canvas。将微信包原图作为同源图像送入模拟宿主。
    const images={};
    for(const file of fs.readdirSync('dist/wechat/lantern').filter(name=>/\.(jpg|png)$/.test(name))){
      const mime=file.endsWith('.png')?'png':'jpeg';
      images['lantern/'+file]='data:image/'+mime+';base64,'+fs.readFileSync('dist/wechat/lantern/'+file,'base64');
    }
    page.on('console',m=>{if(m.type()==='warning'&&m.text().includes('texImage'))errors.push(m.text().slice(0,140));});
    await page.evaluate(({js,w,h,top,bottom,level,subdomain,testAds,images,cloud,bundledPreview,blessingAds})=>{
      document.body.replaceChildren();
      document.body.style.margin='0';
      const host={location:{search:blessingAds?'?test=1&chapter=1':'?test=1'}};
      host.globalThis=host;
      let main;
      const events={}, data = {};
      window.buzz=[];
      const wx = {
        vibrateShort:({type})=>window.buzz.push(type),
        getWindowInfo:()=>({windowWidth:w,windowHeight:h,pixelRatio:3,safeArea:{top,bottom:h-bottom}}),
        getDeviceInfo:()=>({platform:'android',benchmarkLevel:level}),
        getMenuButtonBoundingClientRect:()=>({bottom:top+36}),
        createWebAudioContext:()=>new window.AudioContext(),
        createImage:()=>{
          const image=new Image();
          Object.defineProperty(image,'src',{set(path){
            if(!images[path])throw Error('包内图片不存在 '+path);
            image.setAttribute('src',images[path]);
          },get(){return image.getAttribute('src');}});
          return image;
        },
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
      if(bundledPreview){
        // 真机有 wx.request。即使域名未获允许，随包试玩也要能从序章玩到草甸。
        window.blockedRequests=0;
        wx.request=({fail})=>{
          window.blockedRequests++;
          fail({errMsg:'request:fail url not in domain list'});
        };
      }
      if(cloud){
        window.cloudLoading=()=>host.window.paperLoading;
        const mock=window.levelServer={calls:[],storage:data,mode:'story',revision:0};
        wx.request=options=>{
          const {url,method,dataType,header,enableCache,timeout,success,fail}=options;
          const path=new URL(url),n=Number(path.pathname.split('/').pop());
          const {mode,revision}=mock;
          mock.calls.push({url,method,dataType,header,enableCache,timeout});
          const timer=setTimeout(()=>{
            if(mock.disconnect){mock.disconnect=false;fail({errMsg:'request:fail network'});return;}
            if(mode==='error'){success({statusCode:503,data:{error:'维护中'}});return;}
            if(path.pathname.endsWith('/api/worlds/1')){
              const rev=mock.stale?revision-1:revision;
              success({statusCode:200,data:{version:1,book:1,revision:rev,world:structuredClone(cloud.worlds[rev])}});
              return;
            }
            const settings=structuredClone(cloud.settings[n]);
            settings.chapter[0]='来自云端 '+revision;
            if(mode==='world'){
              const world=cloud.worlds[revision],custom=world.custom.includes(n);
              success({statusCode:200,data:{version:1,page:n,revision,worldRevision:revision,
                mode:custom?'route':'story',plan:custom?structuredClone(world.pages[n-1]):null,settings}});
              return;
            }
            const plan=mode==='route'?structuredClone(cloud.plan):null;
            if(plan)plan.points[1].mobs[0].count=revision;
            success({statusCode:200,data:{version:1,page:n,revision,mode,plan,settings}});
          },mock.calls.length===1?900:90);
          return {abort:()=>clearTimeout(timer)};
        };
      }
      if(testAds){
        window.ads={shows:0,storage:data,el:id=>host.document.getElementById(id),ready:()=>!host.__wxAdapter.hud.isDirty()};
        wx.createRewardedVideoAd=opts=>{
          return {
            load:async()=>{if(ads.failNext){ads.failNext=false;throw Error('模拟加载失败');}},onError(){},offError(){},
            onClose:f=>ads.finish=f,offClose(){},
            show:async()=>{ads.id=opts.adUnitId;ads.shows++;events.Hide();},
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
      window.hudReady=()=>!host.__wxAdapter.hud.isDirty();
      window.coverModel=()=>host.__wxAdapter.hud.el('title').model;
      window.events=events;
      window.send=(type,x,y,id=1)=>events['Touch'+type]({changedTouches:[{clientX:x,clientY:y,identifier:id}]});
      window.tap=(x,y)=>{send('Start',x,y,2);send('End',x,y,2);};
      if (!pt) throw Error(host.window.__bootError || '未加载自检接口');
    },{js,w,h,top,bottom,level,subdomain,testAds,images,cloud,bundledPreview,blessingAds});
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
    if(cloud){
      const enter=(mode,revision,disconnect=false)=>page.evaluate(([mode,revision,disconnect])=>{
        Object.assign(levelServer,{mode,revision,disconnect});
        pt.game().story.enter(1);
      },[mode,revision,disconnect]);
      const loaded=(n,rev)=>page.waitForFunction((n,rev)=>{
        const g=pt.game();
        return g.state==='play'&&g.story?.page===n&&g.cloud?.revision===rev&&!g.cloud.pending;
      },{timeout:10000},n,rev);
      await page.evaluate(()=>pt.game().start(0,true));
      await page.waitForFunction(()=>cloudLoading()?.visible&&levelServer.calls.length===1,{timeout:6000});
      await snap('cloud-loading',160);
      await loaded(0,0);
      assert.equal(await page.evaluate(()=>pt.game().story.talk.index),0);
      assert.match(await page.evaluate(()=>pt.game().story.head.querySelector('b').textContent),/来自云端 0/);
      await enter('story',1,true); // 主域连接失败时由同机备用域获取。
      await loaded(1,1);
      assert.equal(await page.evaluate(()=>pt.game().story.talk.index),0);
      for(const revision of [2,3]){
        await enter('route',revision);
        await loaded(1,revision);
        await page.evaluate(()=>{
          const b=pt.game().story;
          for(let i=0;i<12&&b.talk;i++)b.nextLine();
        });
        await page.waitForFunction(()=>!!pt.game().story.routeRun,{timeout:4000});
        assert.deepEqual(await page.evaluate(()=>{
          const b=pt.game().story;
          return [b.type,b.land.id,b.land.gmLegs.length,b.routeRun.plan.points[1].mobs[0].count];
        }),['route',cloud.plan.seed,cloud.plan.points.length-1,revision]);
      }
      await enter('error',4);
      await page.waitForFunction(()=>pt.game().state==='loading'&&!pt.game().cloud.pending&&cloudLoading().retryBox,{timeout:5000});
      await snap('cloud-retry',140);
      assert.match(await page.evaluate(()=>cloudLoading().text),/HTTP 503/);
      assert.equal(await page.evaluate(()=>levelServer.calls.length),6,'HTTP 503 不读备用域或缓存');
      await page.evaluate(()=>{
        Object.assign(levelServer,{mode:'story',revision:5});
        const {x,y,w,h}=cloudLoading().retryBox;
        tap(x+w/2,y+h/2);
      });
      await loaded(1,5);
      assert.equal(await page.evaluate(()=>pt.game().story.routed),false);
      assert.match(await page.evaluate(()=>pt.game().story.head.querySelector('b').textContent),/来自云端 5/);

      // 真实微信包经 wx.request 读取整个第一册，自绘第 1、2 页后接回正篇第 3 页。
      await enter('world',6);
      await loaded(1,6);
      assert.deepEqual(await page.evaluate(()=>{
        const b=pt.game().story;
        while(b.talk)b.nextLine();
        window.firstWorld={land:b.land,stage:b.stage};
        return [b.land.id,b.land.worldRevision,b.land.world.weather,b.regions.nodes[0].visit.words,b.routeRun.plan];
      }),[14567,6,'rain','整册对白 6',cloud.worlds[6].pages[0]]);
      const advance=async revision=>{
        const result=await page.evaluate(rev=>{
          const g=pt.game(),b=g.story,p=g.player,run=b.routeRun;
          levelServer.revision=rev;
          const x=run.point.x+.5,z=run.point.z;
          Object.assign(p,{x,z,prevX:x,prevZ:z});
          b.clamp(p);g.playerGroup.position.set(p.x,0,p.z);b.camera(0);
          for(let i=0;i<180&&g.state==='play';i++)g.step(1/30);
          return {done:run.done,state:g.state,pos:[p.x,p.z]};
        },revision);
        assert.equal(result.done,true);
        assert.equal(result.state,'loading');
        return result.pos;
      };
      const pos=await advance(6);
      await loaded(2,6);
      assert.deepEqual(await page.evaluate(()=>{
        const g=pt.game(),b=g.story,opening=!!b.talk&&!b.routeRun;
        while(b.talk)b.nextLine();
        return [opening,b.land===firstWorld.land,b.stage===firstWorld.stage,[g.player.x,g.player.z],
          b.routeRun.plan,b.land.world.weather];
      }),[true,true,true,pos,cloud.worlds[6].pages[1],'rain']);
      await advance(7);
      await loaded(3,7);
      assert.deepEqual(await page.evaluate(()=>{
        const b=pt.game().story;
        return [b.land!==firstWorld.land,b.stage!==firstWorld.stage,b.land.id,b.land.worldRevision,
          b.land.world.weather,b.regions.nodes[0].visit.words,b.type,!!b.routeRun];
      }),[true,true,230,7,'clear','整册对白 7','search',false]);

      // 主动重进即使修订号相同也要取整册。拿到旧修订时留在重试页，不拼接两份配置。
      await page.evaluate(()=>{levelServer.stale=true;pt.game().story.enter(1);});
      await page.waitForFunction(()=>pt.game().state==='loading'&&!pt.game().cloud.pending&&cloudLoading().retryBox,{timeout:5000});
      assert.equal(await page.evaluate(()=>pt.game().story.page),3);
      assert.match(await page.evaluate(()=>cloudLoading().text),/版本/);
      await page.evaluate(()=>{
        levelServer.stale=false;
        const {x,y,w,h}=cloudLoading().retryBox;
        tap(x+w/2,y+h/2);
      });
      await loaded(1,7);
      assert.deepEqual(await page.evaluate(()=>{
        const b=pt.game().story;
        while(b.talk)b.nextLine();
        return [b.land.id,b.land.worldRevision,b.routeRun.plan];
      }),[230,7,cloud.worlds[7].pages[0]]);
      const {calls,storage}=await page.evaluate(()=>levelServer);
      const primary='https://design.lukezystudio.cn/paperdesign/api/levels/';
      const backup='https://paperdesign.lukezystudio.cn/api/levels/';
      const whole='https://design.lukezystudio.cn/paperdesign/api/worlds/1';
      assert.deepEqual(calls.map(c=>c.url.split('?')[0]),[primary+0,primary+1,backup+1,...Array(4).fill(primary+1),
        primary+1,whole,primary+2,primary+3,whole,primary+1,whole,primary+1,whole]);
      assert.equal(new Set(calls.map(c=>c.url)).size,calls.length);
      for(const call of calls){
        assert.match(call.url,/\?_=.+/);
        assert.equal(call.method,'GET');
        assert.equal(call.dataType,'json');
        assert.equal(call.enableCache,false);
        assert.match(call.header['Cache-Control'],/no-store/);
        assert.equal(call.header.Pragma,'no-cache');
        assert.ok(call.timeout>0);
      }
      assert.doesNotMatch(JSON.stringify(storage),/来自云端|麦田伏兵|整册对白|院外灯路|归途灯穗/);
      assert.deepEqual(errors,[]);
      console.log('WX CLOUD PASS',w,h,'序章 / 备用域 / 单页与整册 / 相邻页续行 / 改版重建 / 冲突与 503 重试 / 无缓存');
      await page.close();continue;
    }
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
    if(blessingAds){
      await checkBlessingAds(page,w,h,bookTop,bottom,snap);
      assert.deepEqual(errors,[]);
      console.log('WX BLESSING ADS PASS',w,h,'免费换签 / 视频换签 / 取消 / 额外天赐 / 重复回调 / 连续领取');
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
    const storyCover=!!(await page.evaluate(()=>pt.game().records));
    const row=Math.min(55,(bookHeight-84)/(storyCover?11:10));
    await page.evaluate(y=>tap(innerWidth/2,y),bookTop+bookHeight/2-(storyCover?4:4.5)*row+18);
    await page.waitForFunction(()=>pt.game().book.index===0&&pt.game().book.near,{timeout:6000});
    await snap('back',310);
    if(process.argv.includes('--lantern')||bundledPreview){
      await tapCover(w/2,.813);
      await page.waitForFunction(()=>pt.game().story?.talk?.index===0,{timeout:6000});
      await snap('prologue');
      await page.evaluate(()=>tap(147,365));
      await page.waitForFunction(()=>pt.game().story.talk.index===1,{timeout:3500});
      await page.evaluate(()=>pt.game().story.enter(1));
      await page.waitForFunction(()=>pt.game().story.talk?.index===0&&pt.game().story.stage.spirit.visible,{timeout:3500});
      await snap('spirit',300);
      // 每次触摸后 HUD 会清掉上一页热区，等下一张纸签真正画好再点。
      for(let i=0;i<12;i++){
        await page.waitForFunction(i=>hudReady()&&pt.game().story.talk?.index===i,{timeout:4000},i);
        if(await page.evaluate(()=>pt.game().story.talk.last))break;
        await page.evaluate(()=>tap(151,390));
      }
      assert.ok(await page.evaluate(()=>pt.game().story.talk.index>=5&&pt.game().story.talk.last),'灯灵介绍与操作');
      await page.evaluate(()=>tap(151,390));
      await page.waitForFunction(()=>!pt.game().story.talk&&pt.game().story.t>.5,{timeout:3500});
      await snap('outskirts');
      assert.ok(await page.evaluate(()=>!pt.game().story.sheltered&&!pt.game().enemies.length&&pt.game().story.warning?.members.length===1));
      await page.evaluate(()=>{
        const g=pt.game(),b=g.story,render=g.renderer.render;
        g.renderer.render=()=>{};
        try{
          for(let frame=0;frame<600&&b.leg===0&&!b.talk;frame++){
            if(g.enemies.some(e=>!e.dead&&e.inView&&Math.hypot(e.x-g.player.x,e.z-g.player.z)<3)){
              g.releaseLight();g.sendCranes();
            }
            g.step(1/30);
          }
        }finally{g.renderer.render=render;}
        if(b.leg!==1||b.rewards[0]!==0||g.rogue.level!==2||b.talk)throw Error('missing first woodland blessing');
      });
      await page.evaluate(()=>Object.assign(pt.game().player,pt.game().story.land.cottage));
      await page.waitForFunction(()=>pt.game().story.sheltered,{timeout:3500});
      await snap('town');
      await page.evaluate(([w,y])=>tap(w-44,y+125),[w,bookTop]);
      await snap('area');
      assert.equal(await state(),'route');
      await page.evaluate(()=>tap(150,230));
      await page.evaluate(()=>{
        const g=pt.game(),camp=g.story.land.camps.find(o=>o.id===91);
        Object.assign(g.player,{x:camp.x-3,z:camp.z});
      });
      await page.waitForFunction(()=>pt.game().story.warning?.visible,{timeout:6000});
      await snap('warning',430);
      assert.ok(await page.evaluate(()=>!pt.game().enemies.length&&pt.game().story.warning?.spots.length===2));
      await page.waitForFunction(()=>pt.game().enemies.some(o=>!o.dead&&o.skin==='cap'),{timeout:9000});
      await page.waitForFunction(()=>pt.game().enemies.some(o=>!o.dead&&o.skin==='cap'&&o.inView)&&!pt.game().story.incoming.length,{timeout:10000});
      await snap('fight',300);
      assert.equal(await page.evaluate(()=>pt.game().story.incoming.length),0);
      const result=await page.evaluate(bottom=>{
        const g=pt.game();
        buzz.length=0; // 只检查这次触屏燃灯的落地反馈。
        send('Start',60,320);send('Move',112,320);
        tap(innerWidth-55,innerHeight-bottom-123);
        const out=[g.stick.vec.x,!!g.story.stage.skills.flare];
        send('End',112,320);return out;
      },bottom);
      assert.deepEqual(result,[1,true],'moving while throwing a lantern');
      await page.waitForFunction(()=>buzz.includes('heavy'),{timeout:4000});
      assert.equal(await page.evaluate(()=>pt.game().story.stage.skills.lamp.visible),false);
      await page.evaluate(()=>Object.assign(pt.game().player,pt.game().story.land.cottage));
      await page.waitForFunction(()=>pt.game().story.sheltered&&!pt.game().story.warning,{timeout:4000});
      assert.ok(await page.evaluate(()=>{
        const g=pt.game(),s=g.story.stage;
        return !s.afterglow.mesh.visible&&!g.shakeT&&!s.skills.flare;
      }),'village clears cast effects');
      await snap('pending');
      assert.equal(await state(),'play');
      await page.evaluate(y=>tap(66,y+125),bookTop);
      await snap('choose');
      assert.equal(await state(),'pick');
      await page.evaluate(()=>pt.game().chooseUpgrade(0));
      await page.waitForFunction(()=>hudReady()&&pt.game().state==='play');
      await page.evaluate(([x,y])=>tap(x,y),[w-33,bookTop+32]);
      await page.waitForFunction(()=>hudReady()&&pt.game().state==='pause',{timeout:3500});
      await snap('story-pause');
      await page.evaluate(([x,y])=>tap(x,y),[w*.72,h/2+114]);
      await page.waitForFunction(()=>hudReady()&&pt.game().state==='title',{timeout:5000});
      const scale=Math.min(1.16,w/360,bookHeight/578);
      await page.evaluate(([x,y])=>tap(x,y),[w/2-111*scale,h-bottom-65*scale]);
      await page.waitForFunction(()=>hudReady()&&coverModel().library?.kind===0,{timeout:4500});
      assert.ok(await page.evaluate(()=>coverModel().library.pages.some(o=>o.name==='阿拾')));
      await snap('biography');
      await page.evaluate(()=>{send('Start',240,310);send('Move',124,310);send('End',71,310);});
      await page.waitForFunction(()=>hudReady()&&coverModel().library.index===1&&!coverModel().library.turn,{timeout:4000});
      const rs=Math.min(1.32,(w-22)/336,(bookHeight-16)/579),ry=bookTop+(bookHeight-579*rs)/2+64*rs;
      for(const i of [1,2]){
        await page.evaluate(([x,y])=>tap(x,y),[w/2+(i-1)*111*rs,ry-38*rs]);
        await page.waitForFunction(kind=>hudReady()&&coverModel().library.kind===kind,{timeout:3500},i);
        assert.ok(await page.evaluate(()=>coverModel().library.pages.length>0));
        await snap(i===1?'creatures':'skills');
      }
      await page.evaluate(([x,y])=>tap(x,y),[w/2+140*rs,ry+27*rs]);
      await page.waitForFunction(()=>hudReady()&&!coverModel().library,{timeout:3500});
      await page.evaluate(([x,y])=>tap(x,y),[w-138*scale,bookTop+24*scale]);
      await page.waitForFunction(()=>hudReady()&&coverModel().shelf,{timeout:3500});
      await page.evaluate(y=>tap(innerWidth/2,y),bookTop+bookHeight/2-5*row+18);
      await page.waitForFunction(()=>pt.game().book.index===-1&&pt.game().book.near,{timeout:6000});
      await snap('snow');
      await tapCover(w/2,.813);
      await page.waitForFunction(()=>pt.game().story?.talk?.index===0&&pt.game().story.page===0,{timeout:6000});
      assert.equal(await page.evaluate(()=>pt.game().story.resumeAt),1);
      if(bundledPreview)assert.equal(await page.evaluate(()=>window.blockedRequests),0,'随包预览不依赖联网关卡');
      assert.deepEqual(errors,[]);
      console.log('PASS 微信画布引灯',w,h,bundledPreview?'随包预览 · 零关卡请求':'','outskirts / dialogue / fight / choice / return / library / snow / replay');
      await page.close();continue;
    }
    await page.evaluate(()=>pt.start());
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
