// 预警阶段只预订来路，不创建敌人。位置供屏幕、地图和实际入场共用。
import {species,objective} from './lantern-enemies.js';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const TAU=Math.PI*2;
const firstCap=(b,w)=>w.encounter?.id==='lesson'&&b.leg===0&&w.encounter.next===1;
const valid=(l,o)=>Math.abs(o.x)<l.halfX-.8&&Math.abs(o.z)<l.halfZ-.8&&
  !l.village(o.x,o.z,1.6)&&!l.water(o.x,o.z)&&Math.abs(o.z-l.riverAt(o.x))>2.65&&
  !l.blocked?.some(h=>distance(o,h)<1.5);

// 从目标外围找可用的地块，优先向远离玩家的一侧展开。不得隔河、穿村或落在树干里。
function approachSpot(b,w,i,used){
  const {land:l,g}=b,p=g.player,a=w.origin;
  const old=w.spots[i];
  if(old){
    // 玩家冲向某张灯签时尽量沿同一条射线后撤，绝不延长倒计时。
    const heading=Math.atan2(old.z-p.z,old.x-p.x);
    for(const offset of [0,.18,-.18,.36,-.36]){
      const o={x:p.x+11.5*Math.cos(heading+offset),z:p.z+11.5*Math.sin(heading+offset)};
      if(valid(l,o)&&o.z*a.z>0&&!used.some(q=>distance(q,o)<1.9)&&!l.trees.some(t=>distance(t,o)<.93))return o;
    }
  }
  // 起点与玩家重合。首只赤伞优先走左下方的纸路入镜，避开河岸边遮挡视线的树丛。
  const opening=firstCap(b,w);
  const base=opening?Math.PI*.795:Math.atan2(a.z-p.z,a.x-p.x);
  const heading=base+(i-(w.members.length-1)*.5)*Math.min(1.6,4/w.members.length);
  let best,score=-Infinity;
  for(let j=0;j<48;j++){
    const angle=heading+(j%2?-1:1)*Math.ceil(j/2)*TAU/48;
    const x=Math.cos(angle),z=Math.sin(angle);
    for(const r of [10.8,9.4,12.4,14.2]){
      const o={x:a.x+x*r,z:a.z+z*r};
      const d=distance(o,p);
      if(d<9||o.z*a.z<0||!valid(l,o)||used.some(q=>distance(q,o)<1.9))continue;
      if(l.trees.some(t=>distance(t,o)<.93))continue;
      let clear=true;
      for(let k=1;k<=6;k++){
        const u=o.x+(a.x-o.x)*k/7,v=o.z+(a.z-o.z)*k/7;
        if(l.village(u,v,1)||l.water(u,v)){clear=false;break;}
      }
      if(!clear)continue;
      const value=2*Math.cos(angle-heading)-.18*Math.abs(r-(opening?9.4:10.8))-.10*Math.abs(d-11.5);
      if(value>score){best=o;score=value;}
    }
    if(j>=8&&best)break;
  }
  return best;
}

export function announce(b,origin,size,pool,elite=false,camp=false){
  if(b.warning||b.sheltered||b.land.safe(origin.x,origin.z))return;
  const boss=pool[0]==='beast';
  const members=Array.from({length:size},(_,i)=>pool[(i+b.count)%pool.length]);
  const label=members.length===1?boss?'街灯兽':species[members[0]].name:camp?'巡游墨怪':b.page===2?'三灯合围':'墨怪';
  b.warning={origin:{x:origin.x,z:origin.z},camp:camp?origin:null,boss,members,label,elite,
    spots:[],duration:boss?3.2:camp?2.15:2.5,left:0,visible:false};
  b.mapT=0;
}

export function advanceWarning(b,dt){
  const w=b.warning;
  if(!w)return;
  const p=b.g.player;
  // 开场的准备时间足够走出原来的警戒圈。在同岸野外继续走时，沿途迎敌，保留原倒计时。
  const opening=firstCap(b,w);
  if(opening&&!b.sheltered&&p.z*w.origin.z>0&&distance(p,w.origin)>7.5){
    w.encounter.origin=w.origin={x:p.x,z:p.z};
  }
  if(b.sheltered||distance(p,w.origin)>(w.camp?11:17)||p.z*w.origin.z<0){
    if(w.camp){
      const fork=b.land.forks.indexOf(w.camp);
      if(fork>=0)b.roam.delete(fork);
      b.warning=null;
    }
    w.visible=false;w.spots.length=0;
    return;
  }
  const first=!w.visible;
  if(first){
    w.duration=Math.max(w.duration,b.readyAt-b.t);
    w.left=w.duration;
  }
  // 有人主动冲向预告点时，向更远的林地退让并保留预告时间。
  for(let i=0;i<w.members.length;i++){
    if(w.spots[i]){
      const d=distance(w.spots[i],p);
      if(d>=8.5&&(!opening||d<=14))continue;
    }
    const place=approachSpot(b,w,i,w.spots.filter((o,j)=>j!==i));
    if(!place){w.visible=false;return;}
    w.spots[i]=place;
  }
  if(first){b.g.sfx('warn');b.mapT=0;}
  w.visible=true;
  w.left-=dt;
  if(w.left>0)return;
  b.warning=null;b.mapT=0;
  if(w.boss)b.boss(w.spots[0]);
  else b.deploy(w);
}

// 来敌先穿过远景，进入各自的攻击范围后交回原有的战斗状态机。
export function inbound(b,e,dt){
  if(!e.arriving)return false;
  const p=b.g.player;
  const target=objective(b,e)||p;
  // 渡口远处的来敌沿可行走路线靠近岸边，接敌后切回各自的攻速与走位。
  const escort=e.encounter?.id==='escort';
  const pursuit=escort||b.g.gm?.combat?.enemy===e;
  if(distance(e,p)<5.55||distance(e,target)<4.9||(!pursuit&&e.age>3.9)||e.stun>0||e.knock>0){
    e.arriving=false;
    e.cool=.32;
    e.motion.enter('chase');return false;
  }
  const aim=b.land.towards(e,target);
  const flying=e.kind==='moth',speed=flying?5.65:e.skin==='snail'?3.5:4.85;
  const step=Math.min(1,speed*dt/(distance(e,aim)||1));
  e.age+=dt;e.t+=dt;e.motion.tick(dt,'chase');e.state='chase';
  e.prevX=e.x;e.prevZ=e.z;e.x+=(aim.x-e.x)*step;e.z+=(aim.z-e.z)*step;
  e.y=flying?.68+.14*Math.sin(e.age*8):e.skin==='cap'?.36*Math.abs(Math.sin(e.age*7)):0;
  b.clamp(e);
  e.group.position.set(e.x,e.y,e.z);
  e.group.scale.setScalar((e.meadowElite?1.68:e.elite?1.35:1)*Math.min(1,e.age*4));
  return true;
}
