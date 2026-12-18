// 独立进程、随机端口、临时目录。永远不要向正式服务器写测试方案。
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {mkdtempSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {makeLand} from '../js/lantern-land.js';
import {mountainPass} from '../js/lantern-mountain.js';
import {fromScene,freshPoint,roster} from '../js/gm-route-data.js';
import {sceneFor} from '../js/gm-scenes.js';
import {newWorld,readWorld,readLayer} from '../js/world-plan.js';

const tmp = resolve(tmpdir());
const root = mkdtempSync(join(tmp, 'paperdesign-test-'));
const data = join(root, 'data'), config = join(root, 'config');
const token = randomBytes(32).toString('hex');
const env = {...process.env, PORT:'0', DATA_DIR:data, CONFIG_DIR:config, PAPERDESIGN_TOKEN:token, BOOK_ONLY:'0'};
const script = fileURLToPath(new URL('../server/paperdesign.mjs', import.meta.url));
const settings = n => join(config, n + '.json');
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const plan = json(new URL('../docs/GM示例-麦田巡灯.json', import.meta.url));
const draft = '/api/plans/' + plan.seed + '/1', level = '/api/levels/1';
let child, url, logs = '';

async function start() {
  child = spawn(process.execPath, [script], {env, windowsHide:true});
  for (const stream of [child.stdout,child.stderr]) stream.on('data', s => logs += s);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  const {signal} = controller;
  try {
    const [line] = await Promise.race([
      once(child.stdout, 'data', {signal}),
      once(child,'exit',{signal}).then(() => { throw Error('配置服务启动失败'); })
    ]);
    url = String(line).trim();
    assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
  } finally {
    controller.abort();
    clearTimeout(timeout);
  }
}
async function stop() {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const closed = once(child,'exit');
  child.kill();
  await closed;
}
async function request(path, options={}) {
  const {method='GET', auth=false, body, status=200, headers={}} = options;
  const r = await fetch(url + path, {
    method, signal:AbortSignal.timeout(10000),
    headers:{...auth ? {Authorization:'Bearer '+(auth===true?token:auth)} : {}, ...headers}, body
  });
  assert.match(r.headers.get('cache-control'), /no-store/);
  assert.equal(r.headers.get('etag'), null);
  const payload = method === 'HEAD' ? null : await r.json();
  assert.equal(JSON.stringify(payload).includes(token),false);
  if (status !== null) {
    assert.equal(r.status,status,method+' '+path+' 返回 '+r.status+' '+(payload?.error||''));
    return payload;
  }
  return {status:r.status,payload};
}
const put = (path,value,status=200,auth=true) => request(path,{
  method:'PUT',auth,status,headers:{'Content-Type':'application/json; charset=utf-8'},body:JSON.stringify(value)
});

function checkedWorld() {
  const land=makeLand(14567,8);
  const world=newWorld(land.id,land);
  assert.deepEqual(readWorld(world,land),world);
  const old=structuredClone(world),first=old.pages[0].points;
  for(const i of [0,1])Object.assign(first[i],{kind:'path',mobs:[]});
  first[6].mobs=[{type:'cap',count:10}];
  assert.deepEqual(readWorld(old,land),world,'旧正篇首关应随版本更新');
  old.custom=[1];
  assert.deepEqual(readWorld(old,land),old,'自绘点列不得随正篇调整');
  assert.equal(land.page,8);
  for (const seed of [0,4294967295]) assert.equal(readWorld(newWorld(seed)).seed,seed);
  assert.throws(()=>newWorld(4294967296));
  const path=(x,z)=>freshPoint({x,z},'路口');
  const fight=(x,z)=>({...path(x,z),kind:'ambush',mobs:[{type:'cap',count:4}]});
  const layer=(kind,...points)=>({kind,name:'图层',text:'试跑说明',radius:5,respawn:5,points});
  world.custom=[1,5,10];
  world.pages[0].points.at(-1).x=world.pages[1].points[0].x=-12;
  world.time='dusk';
  world.weather='storm';
  world.layers=[
    layer('side',path(22,18),path(34,19)),layer('patrol',fight(22,18),path(34,19)),
    layer('npc',path(4,48)),layer('safe',path(66,-58)),
    layer('camp',fight(32,18)),layer('elite',fight(38,22)),
    layer('territory',{...path(31,26),kind:'territory',boss:'beast'})
  ];
  assert.deepEqual(readWorld(world,land),world);
  for (const invalid of [
    layer('side',path(22,18)),layer('npc',fight(22,18)),layer('safe',fight(22,18)),
    layer('camp',path(22,18)),layer('elite',fight(-4,44)),layer('territory',fight(22,18)),
    layer('patrol',fight(22,18),fight(34,19)),layer('patrol',fight(22,18),path(-4,44)),
    layer('patrol',path(22,18),path(34,19)),layer('camp',fight(22,18),fight(34,19)),
    {...world.layers[2],name:' '},{...world.layers[2],radius:21},{...world.layers[2],respawn:301},
    {...world.layers[2],text:'长'.repeat(101)}, {...world.layers[2],kind:'invalid'}
  ]) assert.throws(()=>readLayer(invalid,land));
  for (const mutate of [
    w=>w.pages.pop(), w=>w.pages.reverse(), w=>w.pages[2].seed++,
    w=>w.pages[0].points.splice(1), w=>w.pages[1].points[0].x++,
    w=>w.pages[4].points[0]=fight(w.pages[4].points[0].x,w.pages[4].points[0].z),
    w=>w.pages[2].points[1].name='未启用自绘',
    w=>w.book=2,w=>w.time='unknown',w=>w.weather='unknown',
    w=>w.custom.push(10),w=>w.custom.push(0),w=>w.custom.push(11),
    w=>w.layers.push(layer('safe',path(24,16))), // 正篇起点
    w=>w.layers.push(layer('safe',path(43,22))), // 距精英恰好五步
    w=>w.layers.push(layer('camp',fight(66,-58))), // 图层顺序不得影响安全区
    w=>w.layers=Array(41).fill(w.layers[2]),
    w=>w.layers=Array(5).fill(layer('side',...Array(64).fill(path(22,18))))
  ]) {
    const invalid=structuredClone(world);
    mutate(invalid);
    assert.throws(()=>readWorld(invalid,land));
  }
  return world;
}

async function wholeBook() {
  const world=checkedWorld(), book='/api/worlds/1', library='/api/world-drafts', slot=library+'/'+world.seed;
  const initial={version:1,book:1,revision:0,world:null,updatedAt:null};
  const publish={revision:0,world};
  const old=await request(level), prologue=await request('/api/levels/0');
  const oldPlan=await request(draft,{auth:true});
  assert.equal(old.mode,'route');
  await stop();
  env.BOOK_ONLY='1';
  await start();
  assert.deepEqual(await request(level),old);
  await put(level,{revision:old.revision,mode:'story',plan:null},405);
  await put('/api/levels/10',{revision:1,mode:'story',plan:null},405);
  assert.deepEqual(await request(book),initial);
  await request(book,{method:'HEAD'});
  await request('/api/worlds/2',{status:404});
  await request(library+'/4294967296',{status:404});
  await request(library,{status:401});
  await request(slot,{status:401});
  await request(slot,{auth:true,status:404});
  await put(slot,publish,401,false);
  await put(book,publish,401,false);
  await put(book,{...publish,extra:'x'.repeat(1024*1024)},413);
  await put(library+'/0',publish,400);
  await put(slot,{revision:0,world:null},400);
  await put(book,{revision:0},400);
  const broken=structuredClone(publish);
  broken.world.pages.at(-1).points.at(-1).x=999;
  await put(slot,broken,400);
  await put(book,broken,400);
  assert.deepEqual(await request(library,{auth:true}),{drafts:[]});
  const saved=await put(slot,publish);
  assert.equal(saved.revision,1);
  assert.deepEqual(await request(slot,{auth:true}),saved);
  assert.deepEqual(await request(library,{auth:true}),{drafts:[{seed:world.seed,revision:1,updatedAt:saved.updatedAt}]});
  assert.equal((await put(slot,publish,409)).revision,1);
  assert.deepEqual(await request(level),old);
  assert.deepEqual(await request(book),initial);

  // 旧文件保留，整册发布一次替代十页。第十页配置缺失时整批保持旧版本。
  renameSync(settings(10),settings(10)+'.disabled');
  await put(book,publish,503);
  assert.deepEqual(await request(book),initial);
  assert.deepEqual(await request(level),old);
  renameSync(settings(10)+'.disabled',settings(10));
  const saves=await Promise.all(['day','night','dusk'].map(time=>put(book,{revision:0,world:{...world,time}},null)));
  assert.equal(saves.filter(s=>s.status===409&&s.payload.revision===1).length,2);
  assert.equal(saves.filter(s=>s.status===200).length,1);
  const live=saves.find(s=>s.status===200).payload;
  assert.deepEqual(await request(book),live);
  assert.deepEqual(await request('/api/levels/0'),prologue);
  const list=(await request('/api/levels')).levels;
  for (let page=1;page<=10;page++) {
    const hit=world.custom.includes(page), item=await request('/api/levels/'+page);
    assert.equal(item.worldRevision,1);
    assert.equal(item.revision,1);
    assert.equal(item.mode,hit?'route':'story');
    assert.deepEqual(item.plan,hit?world.pages[page-1]:null);
    assert.equal(list[page].mode,item.mode);
    assert.equal(list[page].revision,item.revision);
    assert.equal(item.settings.page,page);
  }
  assert.deepEqual(await request(draft,{auth:true}),oldPlan);
  await put(book,{...broken,revision:1},400);
  const reset={revision:1,world:null};
  const history=join(data,'worlds','history');
  renameSync(history,history+'.disabled');
  await put(book,reset,500);
  assert.deepEqual(await request(book),live);
  renameSync(history+'.disabled',history);
  await stop();
  env.BOOK_ONLY='0';
  await start();
  assert.deepEqual(await request(book),live);
  await put(level,{revision:1,mode:'story',plan:null},405);
  const restored=await put(book,reset);
  assert.equal(restored.revision,2);
  assert.equal(restored.world,null);
  assert.deepEqual(json(join(history,readdirSync(history)[0])),live);
  assert.deepEqual(await request(slot,{auth:true}),saved);
  for (let page=1;page<=10;page++) {
    const item=await request('/api/levels/'+page);
    assert.equal(item.mode,'story');
    assert.equal(item.worldRevision,0);
    assert.equal(item.plan,null);
  }
  await put(level,{revision:2,mode:'story',plan:null},405);
  await put('/api/levels/0',{revision:prologue.revision,mode:'story',plan:null});
  assert.deepEqual(await request(book),restored);
  assert.equal((await put(book,reset,409)).revision,2);

  // 允许十页和图层合计超过旧版的单页 256 KiB 上限。
  const dense=newWorld(14567);
  const point={...freshPoint({x:65.32543675332116,z:-58.98798791619832},'墨'.repeat(18)),
    kind:'territory',boss:'beast',mobs:Object.keys(roster(1)).map(type=>({type,count:10}))};
  dense.custom=dense.pages.map(p=>p.page);
  for (const page of dense.pages) page.points.splice(1,page.points.length-2,...Array(62).fill(point));
  dense.layers=Array(40).fill({...world.layers[2],text:'图'.repeat(100)});
  assert.ok(Buffer.byteLength(JSON.stringify(dense))>256*1024);
  assert.equal((await put(slot,{revision:1,world:dense})).revision,2);
  assert.equal(readdirSync(join(data,'world-drafts','history')).length,1);
  assert.deepEqual(await request(book),restored);
}

try {
  mkdirSync(config);
  for (let n=0;n<=10;n++) writeFileSync(settings(n),JSON.stringify({page:n,title:'初稿'+n}));
  await start();
  const initial = await request('/api/levels');
  assert.deepEqual(initial.levels,Array.from({length:11},(_,page)=>({page,mode:'story',revision:0,seed:null,updatedAt:null})));
  await request('/api/levels/01',{status:404});
  await request('/api/levels/11',{status:404});
  await request('/api/plans/4294967296/0',{status:404});
  await request(level,{method:'HEAD'});
  await request(level,{method:'POST',status:405});
  const route = {revision:0, mode:'route', plan};
  const story = {revision:0, mode:'story', plan:null};
  const startLevel = await request(level);
  assert.deepEqual(startLevel,{version:1,page:1,...story,worldRevision:0,updatedAt:null,settings:{page:1,title:'初稿1'}});

  await request('/api/plans',{status:401});
  await request(draft,{status:401,auth:'invalid'});
  await request(draft,{status:404,auth:true});
  await put(level,route,401,false);
  await put(draft,route,401,'0'.repeat(64));
  await request(level,{method:'PUT',auth:true,body:'{}',status:415});
  await request(level,{method:'PUT',auth:true,headers:{'Content-Type':'application/json'},body:'{',status:400});
  await put(level,{...route,oversize:'x'.repeat(262144)},413);
  await put(level,{...route,revision:'0'},400);
  await put(level,{...route,mode:'story'},400);
  await put(level,{...route,mode:'partial'},400);
  await put('/api/levels/3',route,400);
  await put('/api/plans/123/1',route,400);
  for (const invalid of [
    {version:2}, {points:[]}, {points:[{...plan.points[0],x:999}]},
    {points:[{...plan.points[1],x:-4,z:44}]}, // 灯村安全区
    {points:[{...plan.points[1],mobs:[{type:'cap',count:101}]}]},
    {points:[{...plan.points[1],mobs:[{type:'spitter',count:1}]}]}
  ]) await put(level,{...route,plan:{...plan,...invalid}},400);
  assert.deepEqual(await request(level),startLevel);

  const first = await put(draft,{plan,revision:0});
  assert.deepEqual(first.plan,plan);
  assert.equal(first.revision,1);
  assert.deepEqual(await request(draft,{auth:true}),first);
  assert.deepEqual((await request('/api/plans',{auth:true})).plans,[{
    seed:plan.seed,page:plan.page,revision:1,updatedAt:first.updatedAt
  }]);
  assert.deepEqual(await request(level),startLevel);
  assert.equal((await put(draft,{plan,revision:0},409)).revision,1);
  const updated = await put(draft,{plan,revision:1});
  assert.equal(updated.revision,2);

  const saves = await Promise.all(Array.from({length:6},(_,i)=>
    put(level,{...route,plan:{...plan,seed:i}},null)
  ));
  assert.equal(saves.filter(s=>s.status===200).length,1);
  assert.equal(saves.filter(s=>s.status===409&&s.payload.revision===1).length,5);
  const active = saves.find(s=>s.status===200).payload;
  assert.equal(active.mode,'route');
  assert.deepEqual((await request('/api/levels')).levels[1],{
    seed:active.plan.seed,page:1,revision:1,mode:'route',updatedAt:active.updatedAt
  });
  assert.deepEqual(await request(level+'?now=123'),active);

  // 同一个 URL 读取新资源。缺失、损坏时不发送上次成功的配置。
  writeFileSync(settings(1),'{"title":"最新配置"}');
  assert.deepEqual((await request(level)).settings,{title:'最新配置'});
  writeFileSync(settings(1),'{');
  await request(level,{status:503});
  await put(level,{...story,revision:1},503);
  renameSync(settings(1),settings(1)+'.disabled');
  await request(level,{status:503});
  writeFileSync(settings(1),JSON.stringify(startLevel.settings));
  assert.deepEqual(await request(level),active);

  // 写备份失败时旧版本必须仍然可读。恢复目录后可再次提交同一修订号。
  const history=join(data,'levels','history');
  renameSync(history,history+'.disabled');
  await put(level,{...story,revision:1},500);
  assert.deepEqual(await request(level),active);
  renameSync(history+'.disabled',history);
  const restored=await put(level,{...story,revision:1});
  assert.equal(restored.mode,'story');
  assert.equal(restored.plan,null);
  assert.equal(restored.revision,2);
  const snapshots = readdirSync(history);
  assert.equal(snapshots.length,1);
  assert.deepEqual(json(join(history,snapshots[0])).plan,active.plan);
  assert.equal(readdirSync(join(data,'levels')).some(n=>n.endsWith('.tmp')),false);
  await stop();
  await start();
  assert.deepEqual(await request(level),restored);
  assert.deepEqual(await request(draft,{auth:true}),updated);
  assert.equal((await put(level,{...route,revision:1},409)).revision,2);
  for (let n=0;n<=10;n++) {
    const land=makeLand(14567,n);
    if (!n) mountainPass(land);
    const template=fromScene(14567,sceneFor(land,n));
    const result=await put('/api/levels/'+n,{mode:'route',plan:template,revision:n===1?2:0});
    assert.deepEqual(result.plan,template);
    assert.deepEqual(await request('/api/levels/'+n),result);
  }
  await wholeBook();
  assert.equal(logs.includes(token),false);
  console.log('Paperdesign API PASS · 11 页兼容、整册与图层、进关重读、鉴权、并发、备份及恢复正篇');
} finally {
  await stop();
  if (dirname(root)===tmp && root.startsWith(join(tmp,'paperdesign-test-')))
    rmSync(root,{force:true,recursive:true});
}
