// 先运行 node tools/build-paperdesign.mjs。
import assert from 'node:assert/strict';
import {renameSync,writeFileSync} from 'node:fs';
import {runPaperdesign} from './paperdesign-fixture.mjs';

await runPaperdesign(async({base,errors,requests,token,page,settings,config})=>{
  const visible=()=>page.evaluate(()=>[g.state,!document.getElementById('paper-loading').hidden]);
  async function wait(n){
    await page.waitForFunction(()=>!window.__PAPERDESIGN_ENTERING__&&document.getElementById('paper-loading').hidden||
      !document.getElementById('paper-loading-retry').hidden,{timeout:20000});
    assert.deepEqual(await page.evaluate(()=>[g.state,g.story.page,document.getElementById('paper-loading').hidden,
      document.querySelector('#paper-loading .lp-percent').textContent]),['play',n,true,'100%'],'未能进入第 '+n+' 页 '+errors.join(' '));
    assert.deepEqual(requests.at(-1)?.slice(0,2),['api/levels/'+n,200]);
  }
  async function enter(n,initial=false){
    const state=await page.evaluate((n,initial)=>{
      if(initial)g.start(0,true);
      else g.story.enter(n);
      return [g.state,document.getElementById('paper-loading').hidden];
    },n,initial);
    assert.deepEqual(state,['loading',false]);
    await wait(n);
  }
  const speech=()=>page.$eval('#lantern-talk',el=>!el.hidden&&el.querySelector('p').textContent);
  const intro=settings(0);
  await enter(0,true);
  assert.equal(await speech(),intro.opening[0][1]);
  intro.opening[0][1]='序章即时改稿，第一次重进。';
  writeFileSync(config(0),JSON.stringify(intro));
  await enter(0);
  assert.equal(await speech(),intro.opening[0][1]);

  // 让真实 API 返回 503，确保不拿上一次成功的配置继续。恢复后在重试时再取一次。
  renameSync(config(0),config(0)+'.disabled');
  await page.evaluate(()=>{g.story.enter(0);});
  await page.waitForSelector('#paper-loading-retry',{visible:true,timeout:8000});
  assert.deepEqual(await visible(),['loading',true]);
  assert.deepEqual(requests.at(-1).slice(0,2),['api/levels/0',503]);
  assert.match(await page.$eval('#paper-loading .lp-stage',el=>el.textContent),/503/);
  intro.opening[0][1]='重连后读取到的另一份新对白。';
  writeFileSync(config(0),JSON.stringify(intro));
  await page.tap('#paper-loading-retry');
  await wait(0);
  assert.equal(await speech(),intro.opening[0][1]);
  await enter(1);
  assert.equal(await speech(),settings(1).opening[0][1]);

  const plan={version:1,seed:14567,page:1,points:[
    {x:24,z:16,kind:'path',name:'东林',mobs:[],radius:10,boss:''},
    {x:12,z:24,kind:'ambush',name:'林间伏兵',mobs:[{type:'cap',count:1}],radius:10,boss:''}
  ]};
  const put=await fetch(base+'api/levels/1',{method:'PUT',redirect:'error',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:JSON.stringify({revision:0,mode:'route',plan})});
  assert.equal(put.status,200,await put.text());
  await enter(1);
  assert.equal(await speech(),settings(1).opening[0][1]);
  await page.evaluate(()=>{while(g.story.talk)g.story.nextLine();});
  assert.deepEqual(await page.evaluate(()=>g.cloud.run?.plan),plan);
  assert.deepEqual(await page.evaluate(()=>{
    const {story:b,player:p}=g,run=g.cloud.run;
    g.god=true;
    const {x,z}=run.point;
    Object.assign(p,{x,z,prevX:x,prevZ:z});
    b.clamp(p);g.playerGroup.position.set(p.x,0,p.z);b.camera(0);
    const enemies=[];
    for(let i=0;i<450&&g.state!=='loading';i++){
      if(g.state==='pick')g.chooseUpgrade(0);
      g.step(1/30);
      for(const e of g.enemies)if(!e.dead){enemies.push(e.skin);e.kill(g);}
    }
    return [run.done,enemies,g.state];
  }),[true,['cap'],'loading']);
  await wait(2);
  assert.equal(await page.evaluate(()=>!!g.cloud.run),false);
  for(let n=3;n<=10;n++){
    const data=settings(n);
    data.lines[0][1]='云端第 '+n+' 页的开场对白。';
    writeFileSync(config(n),JSON.stringify(data));
    await enter(n);
    if([3,7].includes(n))assert.equal(await speech(),data.lines[0][1]);
    else{
      assert.equal(await speech(),false);
      assert.ok((await page.evaluate(()=>g.story.lastWords)).includes(data.lines[0][1]));
    }
  }
  assert.deepEqual(requests.map(([name])=>name),['api/levels',...[0,0,0,0,1,1,2,3,4,5,6,7,8,9,10].map(n=>'api/levels/'+n)]);
  // 同一页死亡时设计师已恢复正篇，重试要重读，不能重放旧的内存路线。
  await enter(1);
  await page.evaluate(()=>{
    while(g.story.talk)g.story.nextLine();
    g.story.fail('重试云端路线');
  });
  const reset=await fetch(base+'api/levels/1',{method:'PUT',headers:{'Content-Type':'application/json',
    Authorization:'Bearer '+token},body:JSON.stringify({revision:1,mode:'story',plan:null})});
  assert.equal(reset.status,200);
  await page.tap('#lantern-leaf button');
  await wait(1);
  assert.deepEqual(await page.evaluate(()=>[g.cloud.revision,!!g.story.routeRun,g.story.type]),[2,false,'home']);
  // 自绘序章沿用开场对白，走完后进入最新版第一页。书签种子不被发布稿改写。
  const seed=await page.evaluate(()=>g.story.seed);
  await enter(0);
  const home=await page.evaluate(()=>({x:g.story.land.home.x,z:g.story.land.home.z}));
  const prologue=await fetch(base+'api/levels/0',{method:'PUT',headers:{'Content-Type':'application/json',
    Authorization:'Bearer '+token},body:JSON.stringify({revision:0,mode:'route',
      plan:{version:1,seed,page:0,points:[{...plan.points[0],...home}]}})});
  assert.equal(prologue.status,200,await prologue.text());
  await enter(0);
  assert.equal(await speech(),intro.opening[0][1]);
  await page.evaluate(()=>{
    while(g.story.talk)g.story.nextLine();
    for(let i=0;i<125&&g.state==='play';i++)g.step(1/30);
  });
  await wait(1);
  assert.deepEqual(await page.evaluate(()=>[g.story.seed,g.story.type,g.story.talk.index]),[seed,'home',0]);
});
console.log('Paperdesign Web PASS · 子路径启动、序章与第一册逐页读取、实时改稿、503 重试、发布路线与跨页通关');
