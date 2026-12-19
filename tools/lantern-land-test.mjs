import assert from 'node:assert/strict';
import {announce,advanceWarning} from '../js/lantern-encounter.js';
import {makeLand} from '../js/lantern-land.js';
import {Motion} from '../js/lantern-motion.js';

const routes=new Set();
let distance=0,repeated=0,visits=0;
const signature=land=>JSON.stringify(land.paths.map(path=>path.map(({x,z})=>[x,z])));
for(let seed=1;seed<=120;seed++){
 const l=makeLand(seed,1),p={...l.home};
 routes.add(signature(l));
 // 对照玩家实际经过的正篇主路，不把可选的回村休整和主动折返算入主线。
 const used=new Set([l.home]);
 for(const path of [l.paths[0],l.woodland,...l.paths.slice(3,30)])for(let i=1;i<path.length;i++){
   const prev=path[i-1],node=path[i];
   distance+=Math.hypot(node.x-prev.x,node.z-prev.z);
   if(used.has(node))repeated++;
   visits++;used.add(node);
 }
 assert.ok(!l.safe(l.home.x,l.home.z)&&!l.safe(l.gate.x,l.gate.z),'outdoor spawn and clue');
 assert.ok(l.inTown(l.cottage.x,l.cottage.z)&&l.inTown(l.master.x,l.master.z),'family home and teacher inside the village');
 assert.equal(l.master,l.field);
 assert.ok(!l.safe(l.end.x,l.end.z),'lesson outdoors');
 const town=l.town;
 // 每条路都从实门进出，侧墙、背墙和两门之间的墙不能用翻滚穿过。
 const gates=route=>route.filter((o,i)=>i&&l.inTown(o.x,o.z)!==l.inTown(route[i-1].x,route[i-1].z)).map(o=>o.x);
 assert.deepEqual(gates(l.route[0]),[]);
 assert.deepEqual(gates(l.route[1]),[],'east and west woods connect outdoors');
 assert.equal(l.route[1],l.woodland);
 assert.ok(l.blocked.includes(l.near(24,8))&&l.near(24,8).house,'opening hut reserves a navigation node');
 assert.deepEqual(gates(l.paths[1]),[town.gates[0].x]);
 assert.deepEqual(gates(l.paths[2]),[town.gates[1].x]);
 for(const route of l.paths.slice(3,30))assert.deepEqual(gates(route),[],'later quests stay outside');
 for(const o of [l.end,l.gate,l.roads[4],l.roads[30],...l.camps.slice(0,2)]){
   assert.equal(gates(l.plan(o,l.cottage)).length,1,'return through one gate');
   assert.equal(gates(l.plan(l.cottage,o)).length,1,'leave through one gate');
 }
 for(const [x,z,dx,dz,open] of [
   [town.left,town.z,1,0,false],[town.right,town.z,-1,0,false],
   [town.x,town.south,0,-1,false],[town.x,town.north,0,1,false],
   ...town.gates.map(o=>[o.x,o.z,0,1,true])
 ])for(const dir of [-1,1]){
   const test={x:x+dx*dir,z:z+dz*dir,prevX:x-dx*dir,prevZ:z-dz*dir};
   l.resolve(test);
   assert.equal(l.inTown(test.x,test.z),open?dir===1:dir===-1,'crossing '+[x,z,dir]);
 }
 for(const i of [7,8,19,20])for(const o of l.paths[i]){
   assert.ok(l.safe(o.x,o.z),'village route left shelter '+[seed,i]);
 }
 for(const path of [...l.paths.slice(0,3),l.woodland])for(const o of path){
   assert.ok(l.camps.every(c=>Math.hypot(o.x-c.x,o.z-c.z)>7.5),'quiet opening trail');
 }
 if(seed===1)assert.equal(signature(l),signature(makeLand(seed,6)));
 assert.deepEqual([l.halfX,l.halfZ],[152,136]);
 assert.equal(l.crossings.length,9);
 assert.equal(l.nodes.length,77*68+l.crossings.length);
 for(const n of l.nodes)assert.equal(l.near(n.x,n.z),n,'wrong grid key');
 assert.equal(l.forks.length,52);
 for(const f of l.forks.slice(12))for(const site of l.roads){
   // 6 步触发巡游，1.65 步内可调查。两圈分开，避免主线调查时意外进战。
   assert.ok(Math.hypot(site.x-f.x,site.z-f.z)>=7.65,'fork overlaps quest '+[seed,site.x,site.z,f.x,f.z]);
 }
 assert.deepEqual(l.forks.slice(0,3).map(({x,z})=>[x,z]),[[-28,56],[-64,36],[-36,24]],'save slot order');
 assert.deepEqual(l.roads.slice(0,4).map(({x,z})=>[x,z]),[[24,16],[12,24],[-4,44],[-16,20]]);
 assert.ok(l.paths.slice(0,30).some(path=>path.some(p=>p.x< -90)));
 assert.ok(l.paths.slice(0,30).some(path=>path.some(p=>p.x>90)));
 for(const side of [-1,1])for(const bank of [-1,1]){
   const outer=p=>p.x*side>0&&p.z*bank>0&&(Math.abs(p.x)>76||Math.abs(p.z)>68);
   assert.ok(l.forks.filter(outer).length>=8,'missing branch');
   assert.ok(l.camps.filter(outer).length>=8,'missing outer camps');
 }
 const reachable=new Set([l.near(l.home.x,l.home.z)]);
 for(const n of reachable)for(const p of n.next)if(!p.house)reachable.add(p);
 for(const p of [...l.forks,...l.camps,...l.roads]){
   const n=l.near(p.x,p.z);
   assert.ok(reachable.has(n),'isolated point '+[seed,p.x,p.z]);
   if(Math.abs(p.x)>76||Math.abs(p.z)>68)assert.ok(n.road,'missing road '+[seed,p.x,p.z]);
 }
 for(const h of l.hamlets){
   assert.equal(l.village(h.x,h.z),h);
   for(let i=0;i<36;i++){
     const o={x:h.x+h.rx*.97*Math.cos(i),z:h.z+h.rz*.97*Math.sin(i),r:.8};
     assert.ok(l.safe(o.x,o.z));
     l.keepOutside(o);
     assert.ok(!l.safe(o.x,o.z),'enemy inside village');
   }
 }
 for(const camp of l.camps)assert.ok(!l.safe(camp.x,camp.z),'patrol inside village');
 // 主动迎敌也要按时刷在远处，警告位置与实际入场位置共用。
 for(const n of [1,2,4,5,6,8,9,10]){
   l.chapter(n);
   for(const dest of n===1?[l.home,l.gate,l.end]:l.stops.slice(1)){
     const player={...dest};
     let spawned=false;
     const b={g:{player,sfx(){}},land:l,page:n,t:0,readyAt:3.4,count:0,deploy(w){
       assert.ok(this.t>=3.39&&this.t<3.5,'reaction window '+this.t);
       for(const o of w.spots){
         assert.ok(!l.safe(o.x,o.z)&&!l.water(o.x,o.z)&&!l.blocked.some(h=>Math.hypot(h.x-o.x,h.z-o.z)<1.5),'invalid entry');
         assert.ok(o.z*player.z>0&&Math.hypot(o.x-player.x,o.z-player.z)>=8.49,'ambush too close');
       }
       spawned=true;
     }};
     announce(b,dest,n===1?6:3,['cap','reed','lotus']);
     for(let f=0;f<106&&!spawned;f++){
       b.t+=1/30;advanceWarning(b,1/30);
       if(spawned)break;
       assert.ok(b.warning?.visible,'missing warning '+[seed,n,dest.x,dest.z]);
       const length=o=>Math.hypot(o.x-player.x,o.z-player.z);
       const q=b.warning.spots.reduce((a,c)=>length(c)<length(a)?c:a);
       const delta=.19/length(q);
       const x=player.x+(q.x-player.x)*delta,z=player.z+(q.z-player.z)*delta;
       if(Math.hypot(x-dest.x,z-dest.z)<9&&z*dest.z>0&&!l.safe(x,z)&&!l.water(x,z)){
         player.x=x;player.z=z;
       }
     }
     assert.ok(spawned,'chasing a warning delayed the encounter');
   }
 }
 l.chapter(1);
 for(const x of l.crossings)assert.equal(l.depth(x,0),0);
 assert.ok(l.water(19,l.riverAt(19)));
 assert.ok(l.depth(19,l.riverAt(19)+2.4)>0&&!l.water(19,l.riverAt(19)+2.4));
 for(const path of l.paths)assert.ok(path.length&&path.every(n=>!n.house&&!l.water(n.x,n.z)));
 for(let page=1;page<=10;page++){
  const last=l.end;
  l.chapter(page);
  if(page>1)assert.equal(last,l.home);
  assert.equal(l.peaceful,[3,7].includes(page));
  for(const o of [l.gate,l.field,l.end])assert.equal(l.safe(o.x,o.z),l.peaceful||o===l.master,'wrong area for '+[seed,page,o.x,o.z]);
  for(const dest of l.stops.slice(1)){
    let arrived=false;
    for(let j=0;j<1200;j++){
      if(Math.hypot(dest.x-p.x,dest.z-p.z)<1.25){arrived=true;break;}
      const v=l.towards(p,dest),dx=v.x-p.x,dz=v.z-p.z;
      const k=Math.min(1,.33/Math.hypot(dx,dz));
      Object.assign(p,{prevX:p.x,prevZ:p.z});
      p.x+=dx*k;p.z+=dz*k;l.resolve(p);
      assert.ok(!l.water(p.x,p.z),'walked into water');
    }
    assert.ok(arrived,'unreachable stop '+[seed,page,dest.x,dest.z]);
  }
}
}
assert.equal(routes.size,120);
assert.ok(repeated/visits<.01&&distance/routes.size<810,'main route backtracks or exceeds length budget');
console.log('120 main routes · mean steps',Math.round(distance/routes.size),'reused road nodes',repeated,'of',visits);
// 原地图之外的树干跨越碰撞网格边界时，两侧都要生效。
const field=makeLand(14567,1);
field.trees.push({x:128.1,z:-95.9},{x:-128.1,z:95.9});
field.indexTrees();
for(const side of [-1,1]){
 const o={x:127.92*side,z:-96.1*side};
 field.resolve(o);
 assert.ok(Math.abs(Math.hypot(o.x-128.1*side,o.z+95.9*side)-.69)<1e-7);
}
console.log('120 connected 304 × 272 worlds, 1200 quests, 9 bridges, 52 pickups, camps, navigation and tree collisions PASS');

const hero=new Motion('boy');
hero.enter('light',.46);
hero.enter('fire');
assert.equal(hero.tick(.13,'run'),'light');
hero.enter('hurt',.28);
assert.equal(hero.tick(.13,'run'),'hurt');
hero.enter('roll',.29);
assert.equal(hero.tick(.01,'run'),'roll');
assert.equal(hero.tick(.32,'run'),'run');
hero.enter('fall',.38);
hero.enter('roll',.29);
assert.equal(hero.name,'fall');

console.log('Hero interrupts PASS');
await import('./lantern-enemies-test.mjs');
