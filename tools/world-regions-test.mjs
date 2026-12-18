// 构建在线包后运行。只向临时站点发布，手动推进模拟帧，逐一体验整册地图的七类图层。
import assert from 'node:assert/strict';
import {freshPoint} from '../js/gm-route-data.js';
import {newWorld,readWorld} from '../js/world-plan.js';
import {runPaperdesign} from './paperdesign-fixture.mjs';

const path=(x,z,name='路点')=>freshPoint({x,z},name);
const mob=(x,z,type,count=1)=>({...path(x,z),kind:'ambush',mobs:[{type,count}]});
const layer=(kind,name,points,options={})=>({kind,name,points,text:'',radius:7,respawn:0,...options});
const world=newWorld(14567);
world.custom=[1];
// 区域图层在主路未开战时才可交互。此自绘页把东林首队所在的起点改作普通路点。
world.pages[0].points[0]=path(24,16,'东林');
world.layers=[
  layer('side','西岭灯签',[path(-104,92),path(-92,92),path(-84,96)],{text:'三盏灯都亮起来了。'}),
  layer('npc','看灯老人',[path(-68,88)],{text:'前面是休息的地方。'}),
  layer('safe','灯下小憩',[path(-44,88)],{radius:10}),
  layer('camp','纸伞营地',[{...path(-16,88),kind:'ambush',mobs:[{type:'cap',count:3},{type:'reed',count:2}]}],{respawn:3}),
  layer('elite','甲虫小队',[mob(10,88,'beetle',3)]),
  layer('patrol','枫鸦巡逻',[mob(44,110,'crow'),path(56,110)]),
  layer('territory','东岭领主',[{...path(92,108),kind:'territory',boss:'beast',radius:9}],{radius:9})
];
const publish=readWorld(world);

await runPaperdesign(async({page,base,token})=>{
  const response=await fetch(base+'api/worlds/1',{method:'PUT',redirect:'error',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:JSON.stringify({revision:0,world:publish})});
  assert.equal(response.status,200,(await response.json()).error);
  await page.evaluate(()=>{g.start(0,true);});
  await page.waitForFunction(()=>!window.__PAPERDESIGN_ENTERING__&&document.getElementById('paper-loading').hidden);
  const setup=await page.evaluate(()=>{
    const b=g.story,p=g.player;
    while(b.talk)b.nextLine();
    g.god=true;
    g.autofireT=1000;
    const r=b.regions,nodes=Object.fromEntries(r.nodes.map(o=>[o.cfg.kind,o]));
    function step(frames=1){
      for(let i=0;i<frames;i++){
        if(g.state==='pick')g.chooseUpgrade(0);
        if(g.state!=='play')throw Error('模拟意外停止 '+g.state);
        g.step(1/30);
      }
    }
    function move({x,z}){
      Object.assign(p,{x,z,prevX:x,prevZ:z});
      b.clamp(p);
      g.playerGroup.position.set(p.x,0,p.z);
      b.camera(0);
      step(2);
    }
    function wait(predicate,reason,limit=600){
      for(let i=0;i<limit;i++){
        if(predicate())return;
        step();
      }
      throw Error(reason+' · '+[b.t,b.sheltered,b.collecting,r.current?.cfg.kind,b.warning?.visible,
        g.enemies.length,b.routeRun?.index,g.state].join('/'));
    }
    function start(kind){
      const node=nodes[kind];
      move(node.at);
      wait(()=>r.current===node&&b.warning?.visible,'未收到预警 '+kind);
      if(g.enemies.some(e=>!e.dead))throw Error('预警未结束即出场 '+kind);
    }
    function clear(kind){
      const warnings=[],enemies=[];
      let prev;
      for(let i=0;i<900&&r.battle;i++){
        if(b.warning?.visible&&prev!==b.warning){
          prev=b.warning;
          warnings.push([...prev.members]);
        }
        for(const e of [...g.enemies]){
          if(e.dead)continue;
          enemies.push([e.leader?'beast':e.skin,!!e.elite,e.maxHp]);
          e.kill(g);
        }
        step();
      }
      if(r.battle)throw Error('未能结束区域战斗 '+kind);
      wait(()=>!b.collecting,'收取掉落 '+kind);
      return {warnings,enemies,remaining:g.enemies.length,permanent:nodes[kind].ready===Infinity};
    }
    step(10);
    window.rig={b,p,r,nodes,step,move,start,wait,clear,run:b.routeRun,index:b.routeRun.index,center:b.center};
    return {page:b.page,initial:b.routeRun.index,kinds:Object.keys(nodes)};
  });
  assert.equal(setup.page,1);
  assert.deepEqual(setup.kinds,world.layers.map(l=>l.kind));

  // 支线每次对话移动标记，最后一站才结算。NPC 采用配置文案，重复靠近不能再领奖。
  async function visit(kind,index,last,expected){
    const before=await page.evaluate(({kind,index})=>{
      const {b,nodes,move,step}=rig,o=nodes[kind];
      move(o.cfg.points[index]);step(10);
      const v=o.visit;
      return {near:b.nearby===v,visible:v.obj.visible,light:v.light.visible,
        button:!document.getElementById('visit').hidden,reward:g.rogue.potions.heal};
    },{kind,index});
    assert.ok(before.near&&before.visible&&before.light&&before.button,kind+' 第 '+(index+1)+' 处不可交互 '+JSON.stringify(before));
    await page.tap('#visit');
    const words=await page.$eval('#lantern-talk',el=>!el.hidden&&el.querySelector('p').textContent);
    assert.ok(words);
    if(expected)assert.equal(words,expected);
    const after=await page.evaluate(kind=>{
      const {b,nodes,step}=rig,o=nodes[kind];
      while(b.talk)b.nextLine();
      step(6);
      return {index:o.next,done:b.explored.includes(o.visit.id),near:b.nearby===o.visit,
        reward:g.rogue.potions.heal};
    },kind);
    assert.deepEqual(after,{index:last?index:index+1,done:last,near:false,reward:before.reward+Number(last)});
  }
  await visit('side',0,false);
  await visit('side',1,false);
  await visit('side',2,true,world.layers[0].text);
  await visit('npc',0,true,world.layers[1].text);

  // 进入安全区会打断区域战斗、清空预警与残弹，停留可自然回血。
  const safe=await page.evaluate(()=>{
    const {b,p,r,nodes,move,step,start,wait}=rig;
    start('camp');
    wait(()=>g.enemies.some(e=>!e.dead),'营地小怪未实际入场');
    p.hp=g.rogue.stats.maxHp-2;
    const hp=p.hp;
    move(nodes.safe.at);step(72);
    return {sheltered:b.sheltered,zone:b.village?.name,healed:p.hp>hp,
      battle:!!r.battle,enemies:g.enemies.length,warning:!!b.warning,pools:b.pools.length,
      mark:nodes.safe.mark.visible,flag:nodes.safe.flag.visible};
  });
  assert.deepEqual(safe,{sheltered:true,zone:'灯下小憩',healed:true,
    battle:false,enemies:0,warning:false,pools:0,mark:true,flag:true});

  const camp=await page.evaluate(()=>{
    const {r,nodes,move,start,step,clear}=rig;
    start('camp');
    const first=clear('camp');
    step(125);
    const stayedClear=!r.battle&&nodes.camp.ready>0;
    move(nodes.safe.at);
    const reset=nodes.camp.ready===0;
    start('camp');
    const second=clear('camp');
    return {first,second,stayedClear,reset};
  });
  assert.ok(camp.stayedClear&&camp.reset);
  for(const result of [camp.first,camp.second]){
    assert.deepEqual(result.warnings,[['cap','reed','cap','reed'],['cap']]);
    assert.deepEqual(result.enemies.map(e=>e[0]),result.warnings.flat());
    assert.equal(result.remaining,0);
    assert.equal(result.permanent,false);
  }
  const elite=await page.evaluate(()=>{rig.start('elite');return rig.clear('elite');});
  assert.equal(elite.permanent,true);
  assert.deepEqual(elite.enemies.map(([type,isElite])=>[type,isElite]),
    [['beetle',true],['beetle',false],['beetle',false]]);
  assert.ok(elite.enemies[0][2]>elite.enemies[1][2]);
  const patrol=await page.evaluate(()=>{
    const {b,nodes,start,step,clear}=rig,o=nodes.patrol;
    const xs=[];
    for(let i=0;i<18;i++){xs.push(o.at.x);step(30);}
    start('patrol');
    const contact=[o.at.x,o.at.z];
    step(20);
    const fixed=b.warning?.visible&&o.at.x===contact[0]&&o.at.z===contact[1];
    return {xs,fixed,result:clear('patrol')};
  });
  assert.ok(Math.min(...patrol.xs)<46&&Math.max(...patrol.xs)>54&&patrol.fixed);
  assert.deepEqual(patrol.result.warnings,[['crow']]);
  assert.equal(patrol.result.permanent,true);

  const boss=await page.evaluate(()=>{
    const {b,nodes,r,start,move,step,wait,clear,run,index,center}=rig;
    start('territory');
    wait(()=>b.leader,'领主未现身');
    step(3);
    const visible=!document.getElementById('foe-life').hidden;
    b.leader.hp-=19;
    const hp=b.leader.hp;
    move(nodes.safe.at);
    const away=!b.leader&&!r.battle&&!g.enemies.length&&document.getElementById('foe-life').hidden;
    start('territory');
    wait(()=>b.leader,'重返领地时领主未现身');
    const restored=b.leader.hp;
    const result=clear('territory');
    move(nodes.safe.at);step(120);
    move(nodes.territory.at);step(100);
    const noReturn=!r.battle&&!b.leader&&!b.warning;
    return {visible,hp,away,restored,result,noReturn,
      resumed:b.routeRun===run&&run.index===index&&b.center===center};
  });
  assert.ok(boss.visible&&boss.away&&boss.noReturn&&boss.resumed);
  assert.equal(boss.restored,boss.hp);
  assert.equal(boss.result.permanent,true);
  assert.deepEqual(boss.result.enemies.map(e=>e[0]),['beast']);
},{bookOnly:true,query:'?test=1&chapter=1'});
console.log('World Regions PASS · 支线、人物、安全区、巡逻、分队与重生、精英、领主保血及主路恢复');
