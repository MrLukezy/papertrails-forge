// 先构建在线发行包。用真实本地发布接口和 Chromium 验证同一张地图连续通关。
import assert from 'node:assert/strict';
import {newWorld,readWorld} from '../js/world-plan.js';
import {freshPoint} from '../js/gm-route-data.js';
import {runPaperdesign} from './paperdesign-fixture.mjs';

await runPaperdesign(async({base,page,token,requests,errors})=>{
  const point=(x,z,name)=>freshPoint({x,z},name);
  const world=newWorld(14567);
  const regionPages=[];
  world.custom=[1,2];
  world.time='night';
  world.weather='rain';
  world.layers=[{kind:'npc',name:'掌灯人',text:'夜来细雨。',radius:8,respawn:0,points:[point(4,48,'家灯')]}];
  world.pages[0].points=[point(24,16,'东林'),point(12,24,'灯穗')];
  world.pages[1].points=[point(12,24,'灯穗'),point(-32,20,'院外小路')];
  world.pages[2].points[0].x=-32;
  const publish=async (revision,value=world)=>{
    const r=await fetch(base+'api/worlds/1',{method:'PUT',redirect:'error',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
      body:JSON.stringify({revision,world:value&&readWorld(value)})});
    const result=await r.json();
    assert.equal(r.status,200,result.error);
    assert.equal(result.revision,revision+1);
    assert.deepEqual(result.world,value);
  };
  const wait=async n=>{
    await page.waitForFunction(()=>!window.__PAPERDESIGN_ENTERING__&&document.getElementById('paper-loading').hidden||
      !document.getElementById('paper-loading-retry').hidden,{timeout:25000});
    const current=await page.evaluate(()=>[g.state,g.story.page,document.getElementById('paper-loading').hidden]);
    assert.deepEqual(current,['play',n,true],'进关失败 '+n+' '+errors.join(' '));
    const expected=[['api/levels/'+n,200]];
    if(n===1)expected.push(['api/worlds/1',200]);
    assert.deepEqual(requests.slice(-expected.length).map(([name,status])=>[name,status]),expected);
  };
  async function checkPage(n,revision,weather,position){
    await wait(n);
    const actual=await page.evaluate(()=>{
      const b=g.story;
      while(b.talk)b.nextLine();
      g.step(1/30);
      const {stage,land,regions,routeRun}=b;
      window.firstStage??=stage;
      window.firstLand??=land;
      return {seed:land.id,revision:g.cloud.revision,world:land.world,type:b.type,
        regions:regions?.nodes[0]?.visit?.words,
        sameStage:stage===window.firstStage,sameLand:land===window.firstLand,
        plan:routeRun?.plan??null,active:!!g.cloud.run&&g.cloud.run===routeRun,
        weather:stage.atmosphere.name,rain:stage.atmosphere.flow.rain.value,
        pos:[g.player.x,g.player.z]};
    });
    assert.equal(actual.revision,revision);
    assert.equal(actual.seed,world.seed);
    if(actual.regions===world.layers[0].text)regionPages.push(n);
    assert.deepEqual(actual.world,world);
    assert.equal(actual.weather,weather);
    assert.equal(actual.rain,world.weather==='rain'?1:0);
    const custom=world.custom.includes(n);
    assert.equal(actual.active,custom);
    assert.deepEqual(actual.plan,custom?world.pages[n-1]:null);
    assert.equal(actual.type,custom?'route':'search');
    if(position){
      assert.ok(actual.sameStage&&actual.sameLand,'跨页时重建了地形或场景');
      assert.deepEqual(actual.pos,position,'跨页时玩家被移到了起点');
    }
  }
  async function finish(){
    const result=await page.evaluate(()=>{
      const b=g.story,p=g.player,run=g.cloud.run;
      // 偏离路点半步，区分保留实际落脚处与强制传送到下一页首点。
      const x=run.point.x+.5,z=run.point.z;
      Object.assign(p,{x,z,prevX:x,prevZ:z});
      b.clamp(p);
      g.playerGroup.position.set(p.x,0,p.z);
      b.camera(0);
      for(let i=0;i<200&&g.state!=='loading';i++)g.step(1/30);
      return {done:run.done,state:g.state,pos:[p.x,p.z],end:run.plan.points.at(-1).x};
    });
    assert.equal(result.done,true);
    assert.equal(result.state,'loading');
    assert.notEqual(result.pos[0],result.end);
    return result.pos;
  }

  await publish(0);
  await page.evaluate(()=>{g.start(0,true);});
  await checkPage(1,1,'夜 · 细雨');
  assert.deepEqual(await page.evaluate(()=>{
    const b=g.story,p=g.player,v=b.regions.nodes[0].visit;
    Object.assign(p,{x:v.x,z:v.z,prevX:v.x,prevZ:v.z});
    b.clamp(p);
    g.playerGroup.position.set(p.x,0,p.z);
    b.camera(0);
    for(let i=0;i<15;i++)g.step(1/30);
    return [v.actor.visible,v.light.visible,b.nearby?.label,!document.getElementById('visit').hidden];
  }),[true,true,'掌灯人',true]);
  await page.tap('#visit');
  assert.equal(await page.$eval('#lantern-talk',el=>!el.hidden&&el.querySelector('p').textContent),world.layers[0].text);
  assert.ok(await page.evaluate(()=>{
    const b=g.story;
    while(b.talk)b.nextLine();
    return b.explored.includes(b.regions.nodes[0].visit.id);
  }));
  await checkPage(2,1,'夜 · 细雨',await finish());
  await checkPage(3,1,'夜 · 细雨',await finish());
  assert.deepEqual(await page.evaluate(()=>{
    const l=g.story.land;
    return [l.link===l.route[0],l.stops[0]===l.home,l.link[0],l.link.at(-1),l.gate];
  }),[true,true,{x:-32,z:20},...Array(2).fill({x:world.pages[2].points[1].x,z:world.pages[2].points[1].z})]);
  const oldSeed=await page.evaluate(()=>g.story.seed);
  world.time='day';
  world.weather='clear';
  world.pages[0].points[1].name='雨后灯穗';
  world.layers[0].text='雨过天晴。';
  await publish(1);
  assert.equal(await page.evaluate(()=>g.story.land.world.weather),'rain');
  await page.evaluate(()=>{g.story.enter(1);});
  await checkPage(1,2,'昼 · 晴');
  assert.equal(await page.evaluate(()=>g.story.seed),oldSeed);
  // 发布之中当前场景不受影响。下一次过页重读修订号，恢复正篇后移除图层和自绘路线。
  await publish(2,null);
  await finish();
  await wait(2);
  assert.deepEqual(await page.evaluate(()=>{
    const b=g.story;
    return [b.land.id,b.type,!!b.land.world,!!b.regions,!!b.routeRun,!!g.cloud.run];
  }),[oldSeed,'guard',false,false,false,false]);
  assert.deepEqual(requests.map(([name])=>name),
    ['api/levels','api/levels/1','api/worlds/1','api/levels/2','api/levels/3','api/levels/1','api/worlds/1','api/levels/2']);
  assert.deepEqual(regionPages,[1,2,3,1],'逐页检查图层交互与战斗管理器');
},{bookOnly:true,query:'?test=1&chapter=1'});
console.log('Paperdesign World Web PASS · 两页自绘接正篇、原地续行、共享场景与天气、整册重读');
