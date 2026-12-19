import {beat} from './lantern-feel.js';
import * as THREE from 'three';
import { P, part, merge, poly } from './geo.js';
import { impact } from './impact.js';

export const ROLL_CD=1.75, CRANE_CD=5, ROLL_TIME=.29;
export function resetActions(g){
  g.roll=null;
  g.rollCd=g.craneCd=0;
  if(g.cranes)g.cranes.count=0;
  if(g.flight)g.flight.length=0;
  g.playerGroup?.rotation.set(0,g.player.rot,0,'YXZ');
}
export function roll(g){
  if(g.state!=='play'||g.rollCd>0||g.rogue.stage==='clear')return false;
  const p=g.player,K=g.keys;
  let {x,z}=g.stick.vec;
  if(!x&&!z){
    x=Number(K.has('d')||K.has('arrowright'))-Number(K.has('a')||K.has('arrowleft'));
    z=Number(K.has('s')||K.has('arrowdown'))-Number(K.has('w')||K.has('arrowup'));
  }
  if(Math.hypot(x,z)<.06){x=Math.sin(p.rot);z=Math.cos(p.rot);}
  const len=Math.hypot(x,z);
  g.skipIntro();
  g.roll={x:x/len,z:z/len,t:0};
  if(g.story){
    const b=g.story;
    b.stage.motion.enter('roll',ROLL_TIME);
    b.steer.x=b.steer.z=0;
    beat(g,'roll',p,g.roll.x,g.roll.z);
  }
  g.rollCd=ROLL_CD;
  g.story?.records?.move('roll');
  p.attackT=0;
  p.inv=Math.max(p.inv,ROLL_TIME+.14);
  g.fx.wave(p.x,p.z,1.07,0xffdc7a);
  g.sfx('swing');
  g.updateHud();
  return true;
}
function paperBird(){
  const pieces=[part(P.taper,'#ffac22',{sy:.88,sx:.2,sz:.24,rx:1.24})];
  for(const d of [-1,1]){
    pieces.push(poly([[0,-.38],[.68*d,-.28],[.23*d,.25],[0,.12]],'#fff9dc').rotateZ(.39*d));
    pieces.push(poly([[.02,-.17],[.63*d,-.24],[.23*d,.21]],'#57ced6',.018).rotateZ(.39*d));
  }
  return merge(pieces);
}
export function launchCranes(g){
  if(g.story?.sheltered||g.state!=='play'||g.craneCd>0||g.rogue.stage==='clear')return false;
  g.skipIntro();
  g.markTargets();
  const p=g.player;
  const dist=e=>(e.x-p.x)**2+(e.z-p.z)**2;
  const targets=g.enemies.filter(e=>e.targetable&&!e.dead && dist(e)<=36).sort((a,b)=>dist(a)-dist(b));
  if(!targets.length){g.toast('靠近墨怪再放纸鹤');return false;}
  if(!g.story&&!g.cranes){
    g.cranes=new THREE.InstancedMesh(paperBird(),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),5);
    g.cranes.frustumCulled=false;
    g.cranes.count=0;
    g.scene.add(g.cranes);
    g.flight=[];
  }
  const count=g.rogue.taken.multi?5:3;
  if(g.story){
    g.flight??=[];
    g.story.stage.skills.cranes(g,targets,count);
  }else for(let i=0;i<count;i++)g.flight.push({e:targets[i%targets.length],x:p.x,z:p.z,t:0,side:i-(count-1)*.5});
  g.craneCd=CRANE_CD;
  g.story?.records?.move('crane');
  g.sfx('chain');
  g.updateHud();
  return true;
}
const pose=new THREE.Object3D();
export function tickActions(g,dt){
  g.rollCd=Math.max(0,g.rollCd-dt);
  g.craneCd=Math.max(0,g.craneCd-dt);
  const skills=g.story?.stage.skills;
  skills?.tick(g,dt);
  if(!g.flight?.length)return;
  const birds=skills?skills.birds:g.cranes;
  if(skills)birds.geometry.userData.flap(g.reducedMotion?.25:.26+.61*Math.sin(g.time*26));
  const stats=g.rogue.stats;
  let count=0;
  for(let i=g.flight.length-1;i>=0;i--){
    const f=g.flight[i];
    if(skills&&!skills.fly(g,f,dt,count)){
      if(f.start)count++;
      continue;
    }
    const e=f.e;
    const t=skills?1:Math.min(1,(f.t+=dt)/(.48+.07*f.side));
    const dx=e.x-f.x,dz=e.z-f.z,d=Math.hypot(dx,dz)||1;
    if(e.dead||!e.targetable||d>8||t>=1){
      g.flight.splice(i,1);
      if(!e.dead && e.targetable && d<=8 && t>=1){
        const hp=e.hp;
        e.damage(Math.round(stats.dmg*2.5),dx/d,dz/d,g);
        if(e.hp<hp){
          skills?.contact(g,e,dx/d,dz/d);
          impact(g,e,dx/d,dz/d,stats,1.18);
          if(stats.slow)e.slowT=Math.max(e.slowT||0,stats.slow);
          if(stats.explode){
            const radius=Math.min(2.5,stats.explode);
            g.fx.pulse(e.x,e.z,radius,0xff8a34);
            for(const other of g.enemies){
              if(other===e||other.dead||!other.targetable)continue;
              const x=other.x-e.x,z=other.z-e.z;
              if(x*x+z*z<radius*radius){
                const range=Math.hypot(x,z)||1;
                other.damage(stats.dmg,x/range,z/range,g);
              }
            }
          }
          g.fx.hit(e,hp-e.hp,false,stats.slow?0x83e9ff:stats.tint);
          g.sparks.burst(e.x,e.z,0x95faff,4);
          g.sfx('hit');
        }
      }
      continue;
    }
    const lift=Math.sin(t*Math.PI),a=f.side*lift*1.48/d;
    pose.position.set(f.x+t*dx-a*dz,.82+lift*1.61,f.z+t*dz+a*dx);
    pose.rotation.set((t-.5)*1.8,Math.atan2(dx,dz),f.side*lift*.46,'YXZ');
    pose.updateMatrix();g.cranes.setMatrixAt(count++,pose.matrix);
  }
  birds.count=count;
  if(count)birds.instanceMatrix.needsUpdate=true;
}
