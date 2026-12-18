import * as T from 'three';
import {handPosition} from './lantern-motion.js';
import {crane,lantern,nail} from './lantern-skill-art.js';
import {beat} from './lantern-feel.js';

const {sin,cos,PI,hypot,min,max}=Math;
const hand=new T.Vector3(),pose=new T.Object3D();
const GOLD=0xffb52b,CYAN=0x74fff6,FLASH=11,GLYPH=16;
function cast(stage,kind,dx,dz,duration){
  const current=stage.cast;
  if(current&&(kind==='dart'&&current.kind!=='dart'||kind==='crane'&&current.kind==='light'&&current.age<.21))return;
  stage.cast={kind,dx,dz,age:0,duration};
  if(kind!=='dart')stage.motion.enter(kind,duration);
}

// 投射物记录最近一小段真实飞行路径，镜头跟随和转弯时尾迹仍然贴在出手点上。
function trace(f,pt){
  const path=f.path??=[];
  if(path.length&&path[0].distanceToSquared(pt)<.0001)return;
  const v=path.length<9?new T.Vector3():path.pop();
  path.unshift(v.copy(pt));
}

export class LanternSkills{
  constructor(stage){
    this.stage=stage;
    const paper=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false});
    this.birds=new T.InstancedMesh(crane(),paper,5);
    this.birds.frustumCulled=false;this.birds.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.lamp=new T.Mesh(lantern(),paper);
    this.nail=nail();
    this.halo=stage.glow(0,0,0,1,0xff8b22);
    stage.root.add(this.birds,this.lamp);
    this.clear();
  }
  clear(){
    this.lamp.visible=this.halo.visible=false;
    this.birds.count=0;
    if(this.flights)this.flights.length=0;
    this.pending=this.flare=null;
  }
  dart(dx,dz,target){
    this.pending={target,age:0};
    cast(this.stage,'dart',dx,dz,.19);
  }
  cranes(g,targets,count){
    const p=g.player,e=targets[0],d=hypot(e.x-p.x,e.z-p.z)||1;
    cast(this.stage,'crane',(e.x-p.x)/d,(e.z-p.z)/d,.46);
    this.flights=g.flight;
    this.struck=false;
    for(let i=0;i<count;i++){
      const side=(i%2?-1:1)*Math.ceil(i/2);
      g.flight.push({e:targets[i%targets.length],t:0,side,wait:.07+i*.043,center:new T.Vector3()});
    }
  }
  light(g,type,stats){
    const p=g.player;
    let dx=sin(p.rot),dz=cos(p.rot),distance=6;
    for(const e of g.enemies){
      if(e.dead||e.hidden||e.resting||e.diving||!e.inView)continue;
      const d=hypot(e.x-p.x,e.z-p.z);
      if(d<.01||d>=distance)continue;
      dx=(e.x-p.x)/d;dz=(e.z-p.z)/d;distance=d;
    }
    cast(this.stage,'light',dx,dz,.47);
    this.flare={age:0,dx,dz,reach:min(2.55,distance),type,stats};
    g.sfx('charge');
  }
  tick(g,dt){
    const p=g.player,s=this.stage;
    const dart=this.pending;
    if(dart&&(dart.age+=dt)>=.045){
      const {target:e}=dart;
      this.pending=null;
      if(!g.roll&&e.targetable&&!e.dead){
        handPosition(s,p,hand);
        const dx=e.x-hand.x,dz=e.z-hand.z,d=hypot(dx,dz)||1;
        g.shots.fire(hand.x,hand.z,dx/d,dz/d,g.rogue.stats,g,hand.y,e,Math.max(0,.045+dt-dart.age));
        g.sfx('swing');
      }
    }
    const f=this.flare,o=this.lamp;
    if(!f)return;
    f.age+=dt;
    const u=min(1,max(0,(f.age-.10)/.285));
    if(!f.start){
      handPosition(s,p,o.position);
      if(f.age>=.10){
        f.start=o.position.clone();
        let reach=f.reach;
        const land=g.story.land;
        while(reach>.01&&land.safe(p.x+f.dx*reach,p.z+f.dz*reach))reach=max(0,reach-.2);
        f.x=p.x+f.dx*reach;f.z=p.z+f.dz*reach;
        g.sfx('swing');
        trace(f,f.start);
      }
    }
    o.visible=this.halo.visible=true;
    const lift=sin(u*PI),arc=(g.reducedMotion?0:.75)*lift;
    if(f.start){
      const a=f.start;
      o.position.set(a.x+(f.x-a.x)*u+arc*f.dz,a.y*(1-u)+.37*u+lift*1.28,a.z+(f.z-a.z)*u-arc*f.dx);
      trace(f,o.position);
    }
    this.halo.position.copy(o.position);
    this.halo.scale.setScalar(1.05+lift*1.58);this.halo.material.opacity=.78;
    const k=min(1,f.age/.1);
    o.scale.setScalar((.26+.54*k+.42*lift)*(g.story.page?1:1.3));
    o.rotation.set(-.37,g.reducedMotion?0:u*PI*.9,-.44*f.dx*lift);
    if(u===1){
      o.visible=this.halo.visible=false;this.flare=null;
      g.burstLight(f,f.type,f.stats);
    }
  }
  // 纸鹤逐只离手。锁定点失效时先换目标，没有目标则飞完最后一段再散开。
  fly(g,f,dt,index){
    f.t+=dt;
    if(f.t<f.wait)return false;
    if(!f.start){
      f.start=handPosition(this.stage,g.player,new T.Vector3());
      f.x=f.start.x;f.z=f.start.z;
      const range=hypot(f.e.x-f.x,f.e.z-f.z)||1;
      f.span=.32+min(.15,range*.024);
      f.sideX=(f.z-f.e.z)/range;f.sideZ=(f.e.x-f.x)/range;
      f.goal=new T.Vector3(f.e.x,(f.e.y||0)+.64,f.e.z);
      f.center.copy(f.start);trace(f,f.start);
    }
    if(f.e.dead||!f.e.targetable){
      const replacement=f.t-f.wait<f.span*.75&&g.enemies.find(o=>!o.dead&&o.targetable&&hypot(o.x-f.x,o.z-f.z)<=6);
      if(replacement)f.e=replacement;
    }
    const t=min(1,(f.t-f.wait)/f.span);
    const e=f.e,to=f.goal;
    // 目标急转或倒地时，逐步修正落点，保持起飞时的两翼方向。
    if(!e.dead&&e.targetable)to.lerp(hand.set(e.x,(e.y||0)+.64,e.z),min(1,dt*15/max(.01,1-t)));
    const arc=sin(t*PI),wing=f.side*arc*1.04,u=t*(.68+.32*t);
    const x=f.x+(to.x-f.x)*u+f.sideX*wing,z=f.z+(to.z-f.z)*u+f.sideZ*wing;
    const y=f.start.y*(1-u)+to.y*u+arc*(.76+.14*Math.abs(f.side));
    pose.position.set(x,y,z);
    const heading=Math.atan2(x-f.center.x,z-f.center.z);
    pose.rotation.set((t-.48)*1.32,heading,f.side*arc*.35,'YXZ');
    pose.scale.setScalar((.28+.40*Math.min(1,t*5)+.082*arc)*(g.story.page?1:1.19));
    pose.updateMatrix();this.birds.setMatrixAt(index,pose.matrix);
    f.center.copy(pose.position);trace(f,f.center);
    return t>=1;
  }
  contact(g,e,dx,dz){
    if(this.struck)return;
    this.struck=true;
    beat(g,'crane',e,dx,dz);
  }
  draw(fx,g){
    const f=this.flare;
    const novice=g.rogue.stats.novice||0;
    if(f){
      const p=this.lamp.position;
      if(f.path)fx.ribbon(f.path,0xff7521,.44-.17*novice,1-.26*novice);
      fx.aura(p,1.95-.68*novice,GOLD);
      if(f.start){
        const t=(f.age-.1)/.285;
        if(!g.reducedMotion)for(let j=0;j<5-3*novice;j++){
          const a=j*2.51+t*3.8,d=.38+.38*t;
          fx.draw(FLASH,p.x+cos(a)*d,p.y+sin(a)*d,p.z,.12,.29,0xfff19c,.92,a,false);
        }
        fx.draw(GLYPH,f.x,.11,f.z,1.46+.9*t,1.46+.9*t,GOLD,.55+t*.38,-t*.7,true);
      }
    }
    if(this.birds.count)for(const bird of this.flights){
      if(!bird.path)continue;
      fx.ribbon(bird.path,0x11bcb8,.235-.106*novice,.94-.25*novice);
      fx.aura(bird.center,1.16-.44*novice,CYAN);
    }
  }
}
