// 只在内存中载入游戏源码。复用实际的蓄力、冲锋、弹道、地面效果与护甲结算。
import assert from 'node:assert/strict';
import path from 'node:path';
import {build} from 'esbuild';
import {species,rankWild,wildRanks} from '../js/lantern-enemies.js';
import {Motion} from '../js/lantern-motion.js';
import {makeLand} from '../js/lantern-land.js';
import {impact} from '../js/impact.js';

const {outputFiles}=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    export {LanternBook} from './js/lantern-book.js';
    export {Enemy,Bullets} from './js/actors.js';`},
  bundle:true,platform:'node',format:'esm',write:false,alias:{three:path.resolve('vendor/three.module.js')},
  footer:{js:'//# sourceURL=lantern-test-bundle.js'}
});
const {LanternBook,Enemy,Bullets}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

function encounter(skin,fps){
  const dt=1/fps,s=species[skin],hits=[],p={x:0,z:0,prevX:0,prevZ:0};
  const e=Object.assign(new Enemy(s.base,0,3),{skin,motion:new Motion(skin),id:1,age:1,t:0,cool:0,inView:true});
  const mesh=()=>({instanceMatrix:{},setMatrixAt(){}});
  const bullets=Object.assign(Object.create(Bullets.prototype),{
    inks:[],planes:[],freeInk:[],inkMesh:mesh(),planeMesh:mesh()
  });
  const g={time:0,player:p,fx:{wave(){}},sfx(){},bullets,
    hurtPlayer(n,source){hits.push({n,source});}};
  const b=Object.assign(Object.create(LanternBook.prototype),{
    g,page:2,t:0,pools:[],durability:100,active:true,build:{},hits:0,
    land:{safe:()=>false,water:()=>false,resolve(){},keepOutside(){}},
    stage:{ink:{hit(){}},ring:()=>({position:{set(){}},scale:{setScalar(){}},removeFromParent(){},
      geometry:{dispose(){}},material:{dispose(){}}})}
  });
  function tick(){
    b.t+=dt;g.time=b.t;
    b.hazards(dt);b.move(e,dt);
    assert.ok(Number.isFinite(e.x+e.y+e.z),skin+' 坐标');
  }
  function until(done,limit=2){
    const start=b.t;
    while(!done()&&b.t-start<limit)tick();
    assert.ok(done(),skin+' 等待超时 '+e.state);
    return b.t-start;
  }
  function wind(){
    tick();
    assert.equal(e.state,'wind');
    assert.equal(e.plan.wind,s.wind);
    assert.equal(e.plan.radius,s.radius);
    return {...e.plan};
  }
  return {s,e,p,g,b,hits,dt,tick,until,wind};
}

function duration(actual,expected,dt){
  assert.ok(actual>=expected-1e-8&&actual<=expected+dt+1e-8,'时长 '+actual+' 预期 '+expected);
}
function near(actual,expected){
  assert.ok(Math.abs(actual-expected)<1e-6,actual+' ≠ '+expected);
}

function attack(skin,fps,dodge,level){
  const {s,e,p,g,b,hits,dt,wind,until}=encounter(skin,fps);
  if(level){
    rankWild(b,e,level);
    b.nextBloom=99; // 单独验证此等级的原有技能，另测花印。
  }
  const damage=level?wildRanks[level-1].skill:1;
  const plan=wind();
  if(dodge)p.x=skin==='silk'?s.radius+1:2.5;
  duration(until(()=>e.state!=='wind'),s.wind,dt);
  assert.deepEqual(hits,[],'蓄力阶段不能命中');
  if(['lotus','pot','silk'].includes(skin)){
    assert.equal(e.state,'spit');
  }else{
    assert.equal(e.state,'dash');
    duration(until(()=>e.state!=='dash'),s.travel,dt);
    near(e.x,plan.tx);near(e.z,plan.tz);
    if(skin==='crow'){
      assert.equal(e.state,'wind');
      assert.equal(e.plan.back,true);
      assert.equal(hits.length,dodge?0:1);
      near(e.z,-s.overrun);
      duration(until(()=>e.state==='dash'),s.returnWind,dt);
      duration(until(()=>e.state!=='dash'),s.travel,dt);
      near(e.x,plan.x);near(e.z,plan.z);
    }
    assert.equal(e.state,'recover');
  }
  assert.equal(g.bullets.inks.length,skin==='lotus'?1:0);
  if(skin==='lotus'){
    const ink=g.bullets.inks[0];
    assert.equal(ink.dmg,damage);
    near(ink.vz,-s.bulletSpeed);near(ink.life,s.reach/s.bulletSpeed);
    // 独立推进实弹至过期，测量轨迹与玩家的最近距离。
    let closest=Infinity;
    for(let i=0;i<fps*3&&g.bullets.inks.length;i++){
      g.bullets.update(dt);
      closest=Math.min(closest,Math.hypot(ink.x-p.x,ink.z-p.z));
    }
    assert.equal(g.bullets.inks.length,0);
    assert.equal(closest<s.radius,!dodge);
  }else if(['snail','pot','wheat','silk'].includes(skin)){
    const [zone]=b.pools;
    assert.equal(b.pools.length,skin==='snail'?3:1);
    assert.equal(zone.radius,s.radius);
    assert.equal(zone.type,({snail:'ink',pot:'lob',wheat:'burst',silk:'moon'})[skin]);
    if(skin==='snail'){
      for(const [i,h] of b.pools.entries())near(h.z,plan.z-s.reach*(i+1)/3);
    }else{
      assert.deepEqual(hits,[]);
      near(zone.x,plan.tx);near(zone.z,plan.tz);
      assert.equal(zone.life,skin==='wheat'?s.fuse:s.travel);
    }
    // 单独结算这次施放，不让下一次攻击干扰观察。
    for(let i=0;i<fps*5&&b.pools.length;i++){
      b.hazards(dt);
      if((skin==='pot'||skin==='wheat')&&zone.left>0)assert.deepEqual(hits,[]);
    }
    assert.equal(b.pools.length,0);
    assert.equal(hits.length>0,!dodge);
    assert.ok(hits.every(hit=>hit.n===damage));
  }else{
    assert.equal(hits.length,dodge?0:skin==='crow'?2:1);
    for(const hit of hits)assert.deepEqual(hit,{n:damage,source:s.name});
  }
  duration(until(()=>e.state==='chase'),s.recover,dt);
  assert.equal(e.cool,s.cooldown);
  assert.equal(e.plan,null);
}

function ranked(skin,fps){
  const ranged=['silk','lotus','pot'].includes(skin);
  for(const dodge of [true,false]){
    const {s,e,p,g,b,hits,tick,until}=encounter(skin,fps);
    rankWild(b,e,4);
    e.motion.enter('recover');e.motion.age=s.recover;
    p.z=ranged?0:2;
    tick();until(()=>e.plan);
    assert.equal(e.plan.move,ranged?'pellet':'jab');
    assert.equal(e.plan.objective,undefined);
    const a=e.plan;
    if(dodge)p.x=2;
    until(()=>e.state==='spit');
    if(ranged){
      const [ink]=g.bullets.inks;
      assert.equal(ink.dmg,1);
      near(ink.vx,4.8*(a.tx-a.x)/5.2);
      near(ink.vz,4.8*(a.tz-a.z)/5.2);
    }else assert.deepEqual(hits,dodge?[]:[{n:1,source:s.name+'轻击'}]);
    assert.equal(e.basicReady,false);
  }
  for(const level of [5,6,7,8]){
    for(const dodge of [false,true]){
      const {e,p,b,hits,tick,until}=encounter(skin,fps);
      e.meadowElite=skin==='cap'&&level===6;
      rankWild(b,e,level);tick();
      assert.equal(e.plan.move,'bloom');
      const {points,radius}=e.plan;
      const crown=level>6||e.meadowElite;
      assert.equal(points.length,crown?5:['wheat','cap','silk'].includes(skin)?4:3);
      const first=points[1];
      const angle=Math.atan2(first.x,first.z)+(dodge?Math.PI/(points.length-1):0);
      p.x=2.64*Math.sin(angle);p.z=2.64*Math.cos(angle);
      assert.equal(points.some(o=>Math.hypot(p.x-o.x,p.z-o.z)<=radius),!dodge);
      until(()=>e.state==='spit');
      assert.deepEqual(hits,dodge?[]:[{n:wildRanks[level-1].burst,source:'墨花落印'}]);
      assert.ok(e.bloomAt>b.t&&b.nextBloom>b.t);
    }
  }
}

function progression(){
  const {b,e}=encounter('cap',60);
  for(const [page,leg,rank] of [[1,2,1],[2,0,1],[2,1,2],[2,2,3],[4,0,3],[5,0,4],[6,1,5],[8,1,6],[9,2,7],[10,2,8]]){
    b.page=page;b.leg=leg;e.maxHp=100;
    rankWild(b,e);
    assert.deepEqual([e.wildRank,e.hp],[rank,wildRanks[rank-1].health]);
  }
  for(const excluded of [{page:0},{land:{gmLegs:[]}},{g:{gm:{}}},{regions:{current:{}}}]){
    const foe={maxHp:11};
    rankWild({...b,...excluded},foe);assert.deepEqual(foe,{maxHp:11});
  }
}

function interrupt(skin,fps){
  const {e,b,g,hits,tick,until,dt}=encounter(skin,fps);
  e.inView=false;
  for(let i=0;i<fps*.2;i++){
    tick();assert.notEqual(e.state,'wind');
  }
  e.inView=true;
  until(()=>e.state==='wind');
  e.stun=.42;
  tick();
  assert.equal(e.state,'stun');assert.equal(e.plan,null);
  duration(dt+until(()=>e.state!=='stun'),.42,dt);
  assert.ok(e.cool>0);
  assert.equal(hits.length+b.pools.length+g.bullets.inks.length,0);
}

function protect(fps){
  for(const skin of ['reed','silk','crow','beetle']){
    for(const escape of [false,true]){
      const {e,p,s,b,wind,until}=encounter(skin,fps),target={x:0,z:0};
      if(skin==='reed'||skin==='silk')Object.assign(b,{type:'guard',guardTarget:target});
      else Object.assign(b,{escorting:true,friend:target});
      p.x=3;
      assert.equal(wind().objective,target);
      if(escape)target.x=8;
      until(()=>e.state==='recover'||e.state==='spit',3);
      if(skin==='silk'){
        assert.equal(b.durability,100);
        until(()=>!b.pools.length);
      }
      assert.equal(b.durability,escape?100:100-s.structure,skin+' 目标耐久');
    }
  }
  const {e,p,s,b,hits,wind,until}=encounter('reed',fps);
  Object.assign(b,{type:'guard',guardTarget:{x:0,z:0}});
  p.z=1.4;wind();
  until(()=>e.state==='stun');
  assert.equal(e.stun,s.intercept);assert.equal(b.durability,100);assert.deepEqual(hits,[]);

  // 营地怪和休整页的野怪不参与护送，目标进村也必须免伤。
  for(const reason of ['camp','peaceful','village']){
    const {e,b,p,wind,until}=encounter('beetle',fps);
    Object.assign(b,{escorting:true,friend:{x:0,z:0}});
    p.x=2;e.camp=reason==='camp';b.land.peaceful=reason==='peaceful';
    const plan=wind();
    assert.equal(plan.objective,reason==='village'?b.friend:null);
    b.land.safe=()=>reason==='village';
    until(()=>e.state==='recover');
    assert.equal(b.durability,100);
  }
}

function counters(fps){
  const frog=encounter('lotus',fps);
  frog.wind();frog.p.z=1;frog.tick();
  assert.equal(frog.e.stun,frog.s.stagger);
  const light={stagger:.035,push:.13};
  impact(frog.g,frog.e,0,1,light);
  assert.equal(frog.e.stun,frog.s.stagger,'追击不能提前解除贴身打断');
  frog.until(()=>frog.e.state!=='stun');
  assert.equal(frog.g.bullets.inks.length,0);

  const {e,b,p,s,wind,until}=encounter('beetle',fps);
  wind();near(b.strike(e,10),10*s.guard);
  p.z=5;near(b.strike(e,10),10);
  until(()=>e.state==='recover');near(b.strike(e,10),10*s.exposed);
  impact(b.g,e,0,1,light);
  assert.equal(e.stun,0,'轻击不打断甲虫的收招期');
  const cap=encounter('cap',fps);
  cap.wind();impact(cap.g,cap.e,0,1,light);cap.tick();
  assert.equal(cap.e.state,'wind');
  cap.g.fx.crack=()=>{};
  impact(cap.g,cap.e,0,1,{...light,stagger:.14});cap.tick();
  assert.equal(cap.e.state,'stun');assert.equal(cap.e.plan,null);

  // 减速只影响墨壶自身的动作时钟，不能放大对玩家速度的估计。
  for(const slowT of [0,2]){
    const pot=encounter('pot',fps);
    pot.e.slowT=slowT;
    Object.assign(pot.p,{prevX:-4/fps,moving:true});
    near(pot.wind().tx,4*pot.s.lead);
    pot.p.x=-2;
    const elapsed=pot.until(()=>pot.e.state==='spit');
    duration(elapsed,slowT?pot.s.wind/.55:pot.s.wind,pot.dt);
    near(pot.b.pools[0].x,4*pot.s.lead);
  }

  for(const reason of ['approach','strike','mark','timeout']){
    const {e,p,g,b,s,tick,until}=encounter('wheat',fps);
    Object.assign(e,{hidden:true,disguise:{visible:true},age:0});
    p.z=-3;tick();assert.equal(e.state,'lurk');
    if(reason==='approach')p.z=0;
    if(reason==='strike')b.strike(e,1);
    if(reason==='mark')e.seal=g.time+1;
    until(()=>!e.hidden,reason==='timeout'?s.hide:.1);
    assert.equal(e.disguise.visible,false);
    assert.equal(e.motion.name,'emerge');assert.ok(e.cool>0);
    if(reason==='timeout')duration(e.age,s.hide,1/fps);
  }
  for(const boundary of ['safe','water']){
    const {e,b,wind,until}=encounter('beetle',fps);
    b.land[boundary]=(x,z)=>z<1.5;
    const a=wind();assert.ok(a.tz>=1.5&&a.tz<1.75);
    until(()=>e.state==='recover');near(e.z,a.tz);
  }
  // 两只怪在同一帧靠近时，第二只需等第一只的预告已显示一段时间。
  const pair=encounter('cap',fps),second=encounter('reed',fps).e;
  pair.wind();
  const start=pair.b.t;
  pair.b.move(second,pair.dt);
  assert.notEqual(second.state,'wind');
  while(second.state!=='wind'&&pair.b.t-start<1){
    pair.tick();pair.b.move(second,pair.dt);
  }
  assert.equal(second.state,'wind');
  duration(pair.b.t-start,.19,pair.dt);
}

function chasePastHouse(fps){
  const land=makeLand(14567,1),hut=land.near(24,8);
  for(const offset of [-.4,0,.4]){
    const {e,p,b,tick}=encounter('cap',fps);
    b.land=land;
    Object.assign(e,{x:hut.x+offset,z:hut.z-2.5});
    Object.assign(p,{x:hut.x,z:hut.z+2.5});
    for(let i=0;i<fps*5&&!e.plan;i++){
      tick();
      assert.ok(Math.hypot(e.x-hut.x,e.z-hut.z)>=1.479,'赤伞穿过纸屋');
    }
    assert.ok(e.plan&&!land.aroundHut(e,p),'赤伞无法绕屋接敌');
  }
}
assert.equal(Object.keys(species).length,9);
progression();
for(const fps of [20,30,60]){
  for(const skin of Object.keys(species)){
    try{
      attack(skin,fps,false);attack(skin,fps,true);interrupt(skin,fps);
      attack(skin,fps,false,4);attack(skin,fps,false,8);ranked(skin,fps);
    }catch(err){err.message=skin+' '+fps+'fps '+err.message;throw err;}
  }
  protect(fps);counters(fps);chasePastHouse(fps);
  console.log('Nine monster skills, basic attacks, levels, seals, counters and objectives PASS @ '+fps+' fps');
}
