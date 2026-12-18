// 从源码验证序章招式和 Enemy 的配合，不改写网页包。
import assert from 'node:assert/strict';
import path from 'node:path';
import {build} from 'esbuild';
import {InkTide,tideAttacks} from '../js/lantern-tide.js';
import {mountainPass} from '../js/lantern-mountain.js';

const {outputFiles}=await build({entryPoints:['js/actors.js'],bundle:true,platform:'node',
  format:'esm',alias:{three:path.resolve('vendor/three.module.js')},write:false});
const {Enemy}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

function scene(){
  const shots=[],ink=[],g={
    player:{x:0,z:0},camera:{aspect:.46},enemies:[],rogue:{},sparks:{burst(){}},
    bullets:{fireInk(...args){shots.push(args)},clearInk(){shots.length=0}},
    fx:{draw(...args){ink.push(args)},wave(){}},sfx(){},clampArena(){}
  };
  const book={g,t:0,land:mountainPass({id:755}),stage:{dim(){}},
    boss(from){this.bossTime=this.t;this.at=from},
    spawn(kind,x,z){const e=new Enemy(kind,x,z);g.enemies.push(e);return e}
  };
  Object.assign(g.player,book.land.home);
  const tide=new InkTide(book);
  function place(kind,d){
    const e=g.enemies.find(e=>e.kind===kind);
    return Object.assign(e,{x:0,z:g.player.z-d,inView:true,age:1});
  }
  return {g,book,tide,place,shots,ink};
}

for(const fps of [20,30,60]){
  const dt=1/fps;
  for(const kind of ['slime','moth','skitter','spitter']){
    const {g,book,tide,place,shots,ink}=scene();
    const plan=tideAttacks[kind],d=kind==='spitter'?5:kind==='moth'?3.65:3;
    const e=place(kind,d);
    Object.assign(g.player,{moving:true,prevX:-6*dt,prevZ:g.player.z});
    book.t=plan.first;
    tide.chase(e,dt,book);
    assert.ok(e.rushT>0,kind+' 开始蓄力');
    tide.draw(g.fx);
    assert.equal(ink.length,kind==='spitter'?4:2,kind+' 预警');
    const angle=kind==='skitter'?Math.atan2(1.65,d):0;
    assert.ok(Math.abs(e.rushAngle-angle)<1e-6,kind+' 锁向');
    g.player.x=-1; // 突然反向，不再修正已亮出的路线
    const tick=()=>{book.t+=dt;tide.chase(e,dt,book)};
    while(e.rushT>0&&book.t<3.6)tick();
    assert.ok(Math.abs(book.t+dt-plan.first-plan.wind)<dt+.0001,kind+' 前摇时长');
    if(kind==='spitter'){
      assert.equal(shots.length,2);
      for(const [i,[,,,dx,dz,speed]] of shots.entries()){
        assert.ok(Math.abs(Math.atan2(dx,dz)-(i?1:-1)*.26)<1e-6);
        assert.equal(speed,5.6);
      }
    }else{
      assert.equal(e.swoop,plan.travel);
      while(e.swoop>0&&book.t<4)tick();
      const range=kind==='slime'?d:kind==='moth'?4.73:3.5;
      assert.ok(Math.hypot(e.x-range*Math.sin(angle),e.z-g.player.z+d-range*Math.cos(angle))<1e-6,kind+' 预警与实跑距离');
      if(kind==='skitter')assert.equal(e.recover,.5);
    }
  }
}

const {g,book,tide,place,ink,shots}=scene();
assert.equal(g.enemies.length,5);
assert.ok(g.enemies.every(e=>Math.hypot(e.x,e.z-g.player.z)>4));
const first=place('slime',3),second=place('moth',3.6),third=place('spitter',5);
book.t=4;
tide.chase(first,.02,book);
tide.chase(second,.02,book);
assert.equal(tide.cues.length,1,'同一帧不能集体蓄招');
book.t+=.32;
tide.chase(second,.02,book);
book.t+=.32;
tide.chase(third,.02,book);
assert.equal(tide.cues.length,2,'同屏最多两条预警');
first.dead=true;
second.inView=false;
tide.chase(second,.02,book);
tide.draw(g.fx);
assert.equal(ink.length,0,'死亡和离屏撤销预警');
tide.tick(book,g.enemies.length);
tide.chase(third,.02,book);
assert.ok(third.rushT>0);
for(const fps of [20,30,60]){
  const {book,g,tide}=scene(),{land}=book,p=g.player;
  const {center,gate}=land.pass;
  const tick=()=>{
    book.t+=1/fps;
    const tip=tide.tick(book,g.enemies.length);
    assert.doesNotMatch(tip,/秒|倒计时/,'不显示系统计时');
    assert.ok(g.enemies.length<=86,'限制过多同屏单位');
    return tip;
  };
  const encounter=[5,8,13,19,26,35,46,62];
  const total=encounter.reduce((a,b)=>a+b);
  let previous=0;
  for(const [i,depth] of [0,.17,.3,.41,.55,.68,.79,.9].entries()){
    p.z=land.home.z-(land.home.z-gate)*depth;p.x=center(p.z);
    for(let step=0;step<fps*3;step++)tick();
    assert.equal(g.enemies.length,encounter[i],'每处伏兵数量随深入增加');
    previous+=g.enemies.length;
    g.enemies.length=0;
    book.t+=90;
    assert.match(tick(),/继续上山/);
    assert.equal(book.at,undefined,'清空中途路段不召唤首领');
    p.z+=6;tick();p.z-=6;tick();
    assert.equal(tide.sent,previous,'停留或原路往返不刷怪');
  }
  assert.equal(tide.sent,total);
  Object.assign(p,land.home);tick();
  assert.equal(tide.sent,total,'回到山脚没有新怪');
  p.z=gate;tick();
  assert.equal(book.at,land.end,'先清怪再抵达山门');
}
for(const fps of [20,30,60]){
  const {book,g,tide,shots}=scene(),{land}=book,p=g.player;
  const {center,width,gate}=land.pass;
  let middle=0;
  for(let step=0;step<fps*14&&p.z>gate;step++){
    book.t=step/fps;
    p.z-=5.4*1.298/fps;
    land.constrain(p,true,false);
    land.constrain(p,true,false);
    assert.ok(Math.abs(p.x-center(p.z))<1e-6,'连续推杆顺路过弯');
    const tip=tide.tick(book,g.enemies.length);
    assert.doesNotMatch(tip,/秒|\d/,'不显示系统计时');
    assert.ok(tide.guide.z<=p.z,'流萤在前路');
    if(step===fps)assert.equal(g.enemies.length,5);
    if(step===fps*6)middle=g.enemies.length;
    assert.equal(book.at,undefined,'抵达山门不能跳过未清的伏兵');
  }
  assert.ok(middle>=25&&middle<=54);
  assert.ok(g.enemies.length>=65&&g.enemies.length<=86);
  assert.ok(Math.abs(book.t-13)<.6);
  assert.equal(p.z,gate);
  p.z+=.05; // 松杆与受击回弹
  let cleared=0;
  for(let step=0;step<fps*4;step++){
    book.t+=1/fps;
    cleared+=g.enemies.splice(1).length;
    tide.tick(book,g.enemies.length);
    assert.equal(book.at,undefined,'只剩一只也须等玩家打完');
  }
  assert.equal(cleared+1,214,'冲到山顶仍需击败全部沿途墨怪');
  shots.push([]);
  g.enemies.length=0;
  tide.tick(book,0);
  assert.equal(book.at,land.end,'先抵达再清怪');
  assert.ok(!shots.length,'进入镜头前清除余弹');
  for(const d of [-1,1]){
    p.x=d*100;p.z=75;
    land.constrain(p,true,false);
    assert.equal(p.x,center(p.z)+d*width(p.z),'山道两侧不能穿林');
  }
  p.z=78;land.constrain(p,true,true);
  assert.ok(p.z<=9,'首领战保持在灯阵');
}
console.log('序章墨潮通过 · 5 只起步 · 8 处伏兵不重生 · 直走约 13 秒 · 山门清场后出首领 · 4 种攻击 · 20/30/60 fps');
