import {flutter} from './lantern-guides.js';
import {frame} from './lantern-film.js';
import {P} from './geo.js';
import {xpNeed,killXp} from './balance.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function walk(a,b,length){
  const m=Math.min(1,length/(dist(a,b)||1));
  a.prevX=a.x;a.prevZ=a.z;
  a.x+=(b.x-a.x)*m;a.z+=(b.z-a.z)*m;
}

// 狐狸按玩家刚走过的轨迹跟随，走弯路和过桥时优先使用实际脚印。
export class Fox{
  constructor(){
    this.trail=[];this.cd=0;this.action='idle';this.direction=1;this.hits=0;
  }
  tick(b,dt){
    const {g,stage:s,land:l}=b,p=g.player,f=s.fox.position;
    this.cd-=dt;
    if(!this.trail.length||dist(this.trail[this.trail.length-1],p)>.36)this.trail.push({x:p.x,z:p.z});
    if(this.trail.length>6)this.trail.shift();
    const d=dist(f,p),isSafe=l.safe(p.x,p.z);
    if(!this.bolt&&this.cd<=0&&!isSafe&&!l.safe(f.x,f.z)){
      const target=g.enemies.filter(e=>e.targetable&&!e.dead&&!e.arriving&&dist(f,e)<7.2)
        .sort((a,c)=>Number(c.wind)-Number(a.wind)||dist(a,f)-dist(c,f))[0];
      if(target){
        this.bolt={target,t:0,x:f.x,z:f.z};this.cd=1.48;
        this.direction=Math.sign(target.x-f.x)||1;
      }
    }
    if(this.bolt){
      const a=this.bolt;
      if(a.target.dead)a.target=g.enemies.find(e=>!e.dead&&e.targetable&&!e.arriving&&dist(e,f)<7.2)||a.target;
      const e=a.target;
      a.t+=dt;this.action='cast';
      if(a.t>=.17){
        if(!this.flame){
          this.flame=s.card('flame',0,0,0,1.08,1.08);
          this.flame.add(s.glow(0,.47,0,1.58,0xffb139));
        }
        const k=Math.min(1,(a.t-.17)/.33),o=this.flame;
        frame(o,s.maps,'mist-reel',8+Math.floor(a.t*18)%4);
        o.visible=true;o.scale.x=this.direction;
        o.position.set(a.x+(e.x-a.x)*k,.24+.9*Math.sin(k*Math.PI),a.z+(e.z-a.z)*k);
        if(k===1){
          if(!e.dead&&!e.diving&&!e.resting&&!isSafe&&dist(p,e)<12){
            s.ink.hit(e.x,e.z);this.hits++;
            e.damage(Math.max(b.page<=2?1:2,Math.round(g.rogue.stats.dmg*.66)),0,0,g);
            g.fx.wave(e.x,e.z,.95,0xffd884);g.sfx('hit');
          }
          else if(e.dead)this.cd=.31;
          this.bolt=null;o.visible=false;
        }
      }
      return;
    }
    let aim=this.trail[0];
    if(d<1.9){
      const side=f.x>p.x?1:-1;
      aim={x:p.x+side*2.44,z:p.z+.86};
    }else if(d<2.48||dist(f,aim)<.24&&d<3.17)aim=null;
    else if(d>3.45)aim=p;
    if(aim){
      const target=d>3.7?l.towards(f,p):aim;
      if(Math.abs(target.x-f.x)>.1)this.direction=Math.sign(target.x-f.x);
      walk(f,target,dt*(d>3.2?8.1:d<2?3:5.9));l.resolve(f);
      this.action='follow';
    }else{
      this.direction=Math.sign(p.x-f.x)||this.direction;
      this.action=b.searchTime||s.bonus.some(o=>o.visible&&dist(o.position,f)<3)?'sniff':'idle';
    }
  }
}

export function progress(b){
  const r=b.g.rogue;
  r.level=1;r.xp=b.xp;
  while(r.xp>=xpNeed(r.level)){
    r.xp-=xpNeed(r.level);r.level++;
  }
  r.xpMax=xpNeed(r.level);
}
export class Sparks{
  constructor(){this.loot=[];this.pool=[];}
  drop(b,e){
    const s=b.stage;
    // 东林第一只赤伞的光足够升到二级。照常掉落、吸取并记入书签，读档或重试不重复赠送。
    const r=b.g.rogue,first=e.encounter?.id==='lesson'&&b.leg===0&&r.level===1&&!e.encounter.firstLight;
    if(first)e.encounter.firstLight=true;
    const value=e.leader?12:first?r.xpMax-r.xp:killXp(e.lv,r.level)*(e.elite?2:1);
    const count=e.leader?6:e.elite?4:2;
    for(let j=0;j<count;j++){
      const o=this.pool.pop()||s.basic(P.ico,0x91ffe4,0,0,0,.116,.16,.116);
      if(!o.children.length)o.add(s.glow(0,0,0,7,0x40ffc4));
      const a=j*2*Math.PI/count+e.id*1.9;
      o.visible=true;o.position.set(e.x,.5,e.z);
      this.loot.push({o,t:0,dx:Math.sin(a),dz:Math.cos(a),value:Math.floor(value/count)+(j<value%count?1:0)});
    }
  }
  tick(b,dt){
    const {g}=b,p=g.player,r=g.rogue;
    let earned=0;
    for(let i=this.loot.length-1;i>=0;i--){
      const a=this.loot[i],v=a.o.position,t=a.t+=dt;
      a.o.rotation.y=t*5;
      if(t<.43){
        v.x+=dt*a.dx*1.67;v.z+=dt*a.dz*1.67;
        v.y=.27+Math.sin(t*7.3)*.68;
      }else{
        const d=dist(p,v);
        v.y=.36+.12*Math.sin(t*7)+.29*Math.max(0,1-d/3);
        if(d<r.stats.pickup+3.4||t>1.26||b.completing)walk(v,p,dt*(7+Math.min(29,t*t*5)));
        if(dist(p,v)<.39){
          earned+=a.value;a.o.visible=false;this.pool.push(a.o);this.loot.splice(i,1);
        }
      }
    }
    if(earned){
      b.xp+=earned;const level=r.level;
      r.addXp(earned,false);g.sfx('chime');
      if(r.level>level){
        b.stats();g.syncHearts();b.bankLevels(r.level-level);
        g.fx.wave(p.x,p.z,2.6,0xffca53);g.sfx('heal');
      }
    }
  }
}

export function guideLights(b,to){
  const {stage:s,g,land:l}=b,p=g.player;
  s.goal.visible=false;
  s.pointer.visible=!!to&&!b.talk;
  if(!s.pointer.visible)return;
  const total=dist(p,to);
  if(total<1.7||to.skin||to.leader){
    s.pointer.visible=false;return;
  }
  let v={x:p.x,z:p.z};
  const path=[v];
  for(let j=0;j<5;j++){
    const next=b.page?l.towards(v,to):to;
    if(dist(v,next)<.02)break;
    path.push(next);v=next;
    if(next===to)break;
  }
  const t=b.page&&g.reducedMotion?0:g.time;
  const phase=b.page ? 0.1+t*.268 : t*.31;
  for(const [i,o] of s.flies.entries()){
    const cycle=(i/s.flies.length+phase)%1;
    o.visible=b.page?i<Math.max(1,Math.floor(total)):cycle<Math.min(1,(total-1.25)/4.9);
    if(!o.visible)continue;
    let a=path[0],d=b.page?1.04+cycle*Math.min(4.85,total-1.04):1.45+cycle*4.93;
    for(const n of path.slice(1)){
      const length=dist(a,n);
      if(length>d){
        const pt={x:a.x,z:a.z};walk(pt,n,d);a=pt;break;
      }
      d-=length;a=n;
    }
    if(b.page){
      o.position.set(a.x,0,a.z);
      flutter(o,i,t,cycle,g.reducedMotion);
      continue;
    }
    const pulse=.5+.5*Math.sin(i*3.75+t*5);
    const r=.21+cycle*.41;
    o.position.set(a.x+r*Math.sin(i*2.4+t*2),.42+.24*pulse+.3*cycle,a.z+r*Math.cos(2.4*i+2*t));
    o.scale.setScalar(.036+.025*pulse);
    o.children[0].scale.setScalar(7.8);o.children[0].material.opacity=.47+.26*pulse;
  }
}
