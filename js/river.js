// 水面、行走、落脚声共用同一组岸线。向北行走时 z 减小。
import {clamp} from './util.js';

export const melody=[0,4,7,9,7,4,2,0, 2,4,7,12,9,7,4,2, -3,0,4,7,4,2,0,-5, -3,0,2,4,7,4,2,0];
export const stoneX=i=>Math.sin(i*Math.PI/8)*.86;
export const stoneZ=(f,i)=>f.half-(i+.5)*2*f.half/melody.length;
export const inWater=(s,z,pad=0)=>s?.bridge?.half && (Math.abs(z-s.bridge.z)<s.bridge.half+pad ||
  s.tasks && (Math.abs(z-s.terrain.z)<s.terrain.half+pad || Math.abs(z-s.ford.z)<s.ford.half+pad));

export function safeZone(s,p){
  return !!s && (Math.hypot(p.x-s.npc.x,p.z-s.npc.z)<8 ||
    s.shop && Math.hypot(p.x-s.shop.x,p.z-s.shop.z)<5 ||
    s.bridge?.lamps && Math.abs(p.z-s.bridge.z)<14 ||
    s.tasks && Math.abs(p.z-s.ford.z)<s.ford.half+2);
}

export function constrainRiver(g,p){
  const r=g.rogue,s=g.world.local,b=s?.bridge;
  if(!b?.half||r.debugEnter||r.stage!=='explore'||r.returning)return false;
  if(g.ferry){
    p.x=g.ferry.x;p.z=g.ferry.z;
    return true;
  }
  for(const a of s.tasks?[b,s.ford]:[b]){
    if(Math.abs(p.z-a.z)>=a.half)continue;
    const sign=p.prevZ>=a.z?1:-1;
    const stone=a===s.ford;
    const u=(a.z+a.half-p.z)*melody.length/(2*a.half)-.5;
    const x=a.x+(stone?stoneX(u):0);
    const width=stone?1.03:1.25;
    if(!stone && (!b.open||b.lamps) || Math.abs(p.prevZ-a.z)>=a.half && Math.abs(p.x-x)>width+.4){
      p.z=a.z+sign*a.half;
      return true;
    }
    p.x=clamp(p.x,x-width,x+width);
  }
  return false;
}

function ferry(g,b,dt){
  const p=g.player;
  for(const l of b.lamps)if(!l.lit && Math.hypot(p.x-l.x,p.z-l.z)<1.85){
    l.lit=true;g.fx.wave(l.x,l.z,2.6,0xffdfa1);
    const ready=b.lamps.every(t=>t.lit);
    g.audio.play('chime',ready?1.25:.84);
    g.setHint(ready?'两灯相应 · 走到岸边登上竹筏':'岸灯亮了 · 再点亮另一盏');
    g.log.push({ev:'shore-light',t:g.time});
  }
  if(!b.lamps.every(l=>l.lit))return;
  // 从旧书签折返时，已开通的渡口应在玩家所在岸接人。
  if(!g.ferry && b.open && Math.abs(p.z-b.z)>=b.half)b.far=p.z<b.z;
  const side=b.far?-1:1;
  if(!g.ferry && Math.abs(p.x-b.x)<1.55 && Math.abs(p.z-b.z-side*b.half)<1.1 && p.moving && (p.z-p.prevZ)*side<=0){
    g.ferry={t:0,x:b.x,z:p.z,from:p.z,side};
    g.roll=null;g.sfx('bird');g.setHint('竹筏离岸 · 沿着灯影渡河');
  }
  const ride=g.ferry;
  if(!ride)return;
  const t=clamp(ride.t+=dt/3.45,0,1),u=t*t*(3-2*t);
  ride.x=b.x+1.25*Math.sin(u*Math.PI);
  ride.z=ride.from+(b.z-ride.side*(b.half+1.8)-ride.from)*u;
  p.x=ride.x;p.z=ride.z;
  if(t===1){
    b.far=!b.far;b.open=true;
    g.ferry=null;g.sfx('bell');
    g.log.push({ev:'land',t:g.time});
  }
}

export function updateRiver(r,s,dt){
  const g=r.game,p=g.player,b=s.bridge;
  r.terrainSpeed=1;
  if(b.lamps){
    const t=s.terrain;
    s.inside=((p.x-t.x)/5.4)**2+((p.z-t.z)/3.5)**2<1;
    if(s.inside)r.terrainSpeed=1.2;
    if(Math.abs(p.z-b.z)<15)ferry(g,b,dt);
    return;
  }
  const f=s.ford;
  s.inside=Math.abs(p.z-s.terrain.z)<s.terrain.half;
  if(s.inside)r.terrainSpeed=.72;
  const dz=f.z-p.z;
  if(Math.abs(dz)>=f.half || Math.abs(p.x-f.x)>2.1){
    s.lastStone=null;
    return;
  }
  // 保持连续步行的节拍。翻滚跨过两石时逐个触发。
  r.terrainSpeed=.79;
  const i=clamp(Math.floor((dz+f.half)*melody.length/(2*f.half)),0,melody.length-1);
  if(s.lastStone===i || !p.moving)return;
  const step=s.lastStone>i?-1:1;
  for(let k=s.lastStone==null?i:s.lastStone+step;;k+=step){
    g.audio.play('stream',2**(melody[k]/12));
    g.fx.wave(f.x+stoneX(k),f.z+stoneZ(f,k),1.48,0xffea97);
    g.log.push({ev:'note',key:k,t:g.time});
    if(k===i)break;
  }
  s.lastStone=i;
}

// 材料由携带它的怪实际掉落，离开后返回时未击败的守卫可以再次出现。
export function patrol(r){
  const s=r.stop,g=r.game,p=g.player;
  if(!s?.tasks)return;
  const i=s.tasks.findIndex(a=>!a.done);
  if(i<0||i>0&&!s.bridge.open)return;
  const a=s.tasks[i];
  if(a.drop){
    const d=a.drop;
    if(g.time>d.at && Math.hypot(d.x-p.x,d.z-p.z)<2.4){
      a.done=true;delete a.drop;
      g.sfx('chime');g.fx.wave(p.x,p.z,2.2,0xffdf76);
      g.player.hp=Math.min(r.stats.maxHp,g.player.hp+(i?4:2));
      g.banner('拾得'+a.item,['到深水河岸修桥','找回另一枚铜铃','踏过听泉石径 · 去钟楼'][i],2.25);
      g.log.push({ev:'material',item:a.item,t:g.time});
      g.addCheckpoint(a.x,a.z+2);
    }
    return;
  }
  const active=g.enemies.find(e=>!e.dead && e.carry===a);
  if(active){
    a.x=active.x;a.z=active.z;
    return;
  }
  if(a.post)Object.assign(a,a.post);
  if(Math.hypot(p.x-a.x,p.z-a.z)>12)return;
  a.post={x:a.x,z:a.z};
  if(i){
    // 两处钟铃各有两轮护卫。第一处从路两侧靠近，第二处从林中包抄。
    const guards=g.enemies.filter(e=>e.watch===a&&!e.dead);
    if(guards.length)return;
    if((a.wave||0)<2){
      if(!a.next)a.next=g.time+.35;
      if(g.time<a.next)return;
      a.wave=(a.wave||0)+1;
      for(let j=0;j<2;j++){
        const angle=i===1?Math.PI*(j-.5)+a.wave*.55:2*Math.PI*j/3+.63*a.wave;
        const m=g.spawnEnemy(j===1?'moth':a.wave===1?'slime':'skitter',a.x+5*Math.sin(angle),a.z+5*Math.cos(angle),true);
        m.wild=m.minion=true;m.watch=a;m.hp=m.maxHp=3+i;
      }
      a.next=g.time+5.5;
      g.player.hp=Math.min(r.stats.maxHp,g.player.hp+1);
      g.lightCd=0;
      g.banner(a.name+' · '+a.wave+' / 2','驱散墨影，唤出持铃守卫',2);
      return;
    }
  }
  if(i && g.time<a.next)return;
  const e=g.spawnEnemy(['slime','skitter','moth'][i],a.x,a.z,true);
  e.wild=true;e.carry=a;e.hp=e.maxHp=[13,24,32][i];
  e.name=['偷梁墨团','风铃守卫','夕照守卫'][i];e.rewardScale=.65;
  if(i)g.player.hp=Math.min(r.stats.maxHp,g.player.hp+1);
  g.banner(e.name,'击败它 · 取回'+a.item,2.3);g.sfx('warn');
}

export function materialDrop(g,e){
  const a=e.carry;
  if(!a||a.done||a.drop)return;
  Object.assign(a,a.post);
  // 击退可能把怪打到水里。将掉落留在可抵达的岸上。
  const s=g.rogue.stop;
  const z=inWater(s,e.z,1)?a.z:e.z;
  a.drop={x:e.x,z,at:g.time+.48,name:'拾取'+a.item};
  g.fx.wave(e.x,z,1.9,0xffbc41);g.setHint(a.item+'掉落了 · 靠近拾取');
}
