// 生灵没有敌人、碰撞或掉落组件。共用一份纸艺网格，只更新姿态和位置，不上传逐顶点动画。
import {inWater} from './river.js';
import * as THREE from 'three';
import { P, part, merge } from './geo.js';
import { TAU, rng, clamp } from './util.js';

const BIRDS=['燕子','山雀','雪鸮','蓝鹊','丹顶鹤'];
const INSECTS=['凤蝶','粉蝶','蜻蜓'];
export const WATER=['锦鲤','绿头鸭'];
const CRAWL=['琥珀钳蝎','铜背甲虫','星砂长角虫','风滚金龟'];
// 每组前四种用于低档。水生物仅分布在实际有水的浅滩。
export const fauna=[
  ['白兔','凤蝶','山雀','田鼠','燕子','粉蝶','蜻蜓'],
  ['松鼠','蓝鹊','刺猬','山雀','白兔','粉蝶','松鼠'],
  ['琥珀钳蝎','铜背甲虫','星砂长角虫','沙蜥','耳廓狐','铜背甲虫','风滚金龟'],
  ['雪兔','雪鸮','北极狐','雪鼠','雪兔','雪鸮','北极狐'],
  ['白兔','粉蝶','蓝鹊','凤蝶','燕子','松鼠','粉蝶'],
  ['青蛙','蜻蜓','丹顶鹤','燕子','青蛙','蜻蜓','丹顶鹤']
];
export const habitat=i=>i===6?5:i%5;
const spacing=[2,6,10,14,-5,-9,18];
const white='#fff9e5',ink='#263042',rose='#ff928a',amber='#f8ab32',teal='#196a71',brown='#a45b32';
const templates=new Map();
export function animal(name) {
  if(templates.has(name))return templates.get(name);
  const pieces=[],keys=[];
  // 局部 +Z 指向前。关节 1/2 为左右翼，3 尾，4 后腿，5 耳尖。
  function add(shape,col,x,y,z,a,b,c,j=0,rx=0,ry=0,rz=0) {
    const g=part(shape,col,{x,y,z,sx:a,sy:b,sz:c,rx,ry,rz});
    pieces.push(g);
    for(let k=0;k<g.attributes.position.count;k++)keys.push(j);
  }
  const oval=(...args)=>add(P.ico,...args);
  const tip=(...args)=>add(P.cone4,...args);
  const eyes=(x,y,z,r=.065)=>{for(const d of [-1,1])oval(ink,x*d,y,z,r,r*1.15,r);};
  if(CRAWL.includes(name)){
    const k=CRAWL.indexOf(name),shell=['#d86123','#a64c26','#4655b0','#097677'][k],trim=['#ffb632','#4ec3a1','#ffe0a2','#ffc344'][k];
    oval(ink,0,.15,.2,.35,.26,.34);
    oval(shell,0,.18,-.09,.54,.36,.58);
    for(const d of [-1,1]){
      for(let i=0;i<(k?3:4);i++)oval(ink,d*.24,.092,.19-.14*i,.39,.07,.095,i%2?4:0,0,d*(i-1)*.39,d*-.34);
      if(!k){
        oval(shell,d*.32,.21,.39,.21,.19,.37,0,0,d*.3);
        tip(trim,d*.32,.23,.57,.18,.24,.12,0,1.57,-d*.5);
      }else{
        oval(trim,d*.113,.26,-.12,.23,.22,.52);
        if(k===2)tip(trim,d*.21,.26,.49,.095,.64,.085,0,1.09,d*.37);
      }
    }
    if(!k){
      for(let i=0;i<4;i++)oval(i%2?trim:shell,0,.22+i*.113,-.31-.16*Math.sin(i),.16,.2,.21,3);
      tip(ink,0,.57,-.2,.12,.25,.11,3,1.84);
    }else if(k===3)oval('#bf7b39',0,.249,.6,.49,.49,.49,4);
    eyes(.107,.208,.31);
  }else if(INSECTS.includes(name)){
    const slim=name==='蜻蜓',pink=name==='粉蝶';
    const hue=slim?'#83deed':pink?'#ec5386':'#fa9324';
    oval(ink,0,0,0,.072,.074,slim?.72:.44);
    oval(slim?teal:ink,0,0,.21,.135,.14,.12);
    for(const d of [-1,1]){
      const j=d===1?1:2;
      for(const a of [-1,1]){
        const n=a===1?.36:.25;
        oval(slim?white:ink,n*d,0,a*.14,slim?.78:n*2,.059,slim?.16:n*1.45,j,0,-a*d*.33);
        oval(hue,n*d,.024,a*.14,slim?.69:n*1.74,.048,slim?.104:n*1.22,j,0,-a*d*.33);
        if(!slim)oval(pink?white:'#ffef80',1.23*n*d,.05,a*.17,.129,.028,.116,j);
      }
    }
  }else if(BIRDS.includes(name)||name==='绿头鸭') {
    const duck=name==='绿头鸭',crane=name==='丹顶鹤',owl=name==='雪鸮';
    const back=owl||crane?white:duck?'#a87549':name==='山雀'?amber:name==='蓝鹊'?'#247cbb':ink;
    const neck=crane?.53:owl?.18:.11;
    oval(back,0,0,0,.49,.45,.77);
    oval(white,0,-.075,.07,.42,.33,.64);
    if(crane)oval(white,0,.24,.33,.176,.69,.176,0,.18);
    oval(duck?teal:owl?white:ink,0,neck,.31,.38,.39,.39);
    if(crane)oval('#ce3027',0,neck+.17,.32,.24,.1,.26);
    if(owl)for(const d of [-1,1])oval(amber,.102*d,neck,.46,.14,.15,.08);
    eyes(.11,neck+.01,.47);
    tip(amber,0,neck-.03,.55,duck?.24:.125,crane?.43:.24,.12,0,Math.PI/2);
    for(const d of [-1,1]){
      const j=d>0?1:2, l=crane?.97:duck?.29:.6;
      oval(back,.57*d*l,.046,0,l*1.31,.15,.52,j,0,d*.35);
      tip(owl?'#95afc5':ink,d*1.36*l,.036,-.16,.32,l*.94,.44,j,.27,d*.39,-d*1.58);
      oval(white,.64*d*l,.099,.025,l*.62,.046,.25,j);
      tip(back,d*.095,0,-.42,.19,.37,.14,3,-1.58,-d*.21);
    }
  } else if(name==='锦鲤'){
    oval(white,0,0,0,.38,.26,.94);
    oval('#e14c2c',0,.082,.15,.34,.17,.34);
    oval('#f89a31',0,.073,-.19,.3,.13,.21);
    for(const d of [-1,1])oval('#e85c32',d*.113,0,-.5,.18,.08,.37,3,0,-d*.69);
    eyes(.1,.067,.3);
  } else {
    const fox=name==='耳廓狐'||name==='北极狐',bunny=name==='白兔'||name==='雪兔',squirrel=name==='松鼠',frog=name==='青蛙',lizard=name==='沙蜥',hog=name==='刺猬';
    const coat=name==='北极狐'?'#e2f2ff':name==='雪鼠'?'#9daecb':name==='雪兔'?'#e2ebff':fox?'#f2ae53':squirrel?'#d76425':bunny?white:frog?'#83c945':lizard?'#388d91':hog?brown:'#b39272';
    const low=frog||lizard||hog;
    oval(coat,0,.26,-.065,.59,low?.36:.55,lizard?.91:.7);
    oval(hog?'#ffdaaa':coat,0,low?.29:.47,.24,.5,.45,.47);
    oval(white,0,low?.23:.39,.392,.31,.2,.245);
    if(frog)for(const d of [-1,1])oval(white,d*.145,.455,.365,.19,.2,.16);
    eyes(.142,low?(frog?.47:.32):.51,.407,.083);
    if(!frog)oval(bunny?rose:ink,0,low?.25:.42,.515,.093,.07,.08);
    if(squirrel||fox){
      oval(coat,0,.52,-.47,.38,.92,.43,3,-.43);
      oval(fox?white:brown,0,.88,-.6,.34,.37,.43,3);
    } else if(lizard)tip(teal,0,.19,-.72,.22,.9,.24,3,-1.54);
    else if(bunny)oval(white,0,.32,-.41,.27,.27,.31,3);
    if(hog)for(let k=0;k<5;k++)tip(brown,(k-2)*.11,.48,-.12,.25,.41,.34,0,-.48,0,(2-k)*.28);
    for (const d of [-1,1]){
      oval(coat,.22*d,.14,-.13,.23,.27,.39,4);
      oval(frog?amber:coat,.16*d,.087,.23,.14,.157,.29);
      if(!low){
        const ear=bunny?.59:fox?.46:.24, a=d*(fox?-.65:-.27);
        oval(coat,.153*d,.58+ear*.36,.183,bunny?.174:.267,ear,.149,5,-.17,0,a);
        oval(bunny?rose:'#904328',.157*d,.58+ear*.36,.222,bunny?.103:.169,ear*.79,.111,5,-.17,0,a);
      }
    }
  }
  const geo=merge(pieces);
  const {color,normal}=geo.attributes;
  for(let k=0;k<color.count;k++){
    const v=.76+.24*normal.getY(k)-.12*normal.getX(k);
    color.setXYZ(k,color.getX(k)*v,color.getY(k)*v,color.getZ(k)*v);
  }
  const out={geo,keys};
  templates.set(name,out);
  return out;
}

const N=9;
const vectors=()=>Array.from({length:N},()=>new THREE.Vector4());
export class Wildlife {
  constructor(scene,low){
    this.place=vectors();
    this.pose=vectors();
    this.low=low;
    this.scene=scene;
    const mat=this.mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
    mat.onBeforeCompile=shader=>{
      shader.uniforms.place={value:this.place};
      shader.uniforms.pose={value:this.pose};
      shader.vertexShader=`attribute vec2 animalKey;
        uniform vec4 place[${N}];
        uniform vec4 pose[${N}];
      `+shader.vertexShader.replace('#include <begin_vertex>',`
        int slot=int(animalKey.x);
        vec4 origin=place[slot];
        vec4 turn=pose[slot];
        float joint=animalKey.y;
        vec3 local=position;
        if(joint==1.0||joint==2.0){
          local.y+=abs(local.x)*turn.z;
          local.x*=sqrt(max(.015,1.-turn.z*turn.z));
        }else if(joint==3.0)local.x+=turn.w*max(0.,-local.z-.21);
        else if(joint==4.0)local.z-=.12*turn.w;
        else if(joint==5.0)local.z+=turn.w*max(0.,local.y-.57)*.33;
        vec3 transformed=origin.xyz+vec3(turn.y*local.x+turn.x*local.z,local.y,turn.y*local.z-turn.x*local.x)*origin.w;
      `);
    };
  }
  populate(r) {
    const stop=r.stage==='explore'&&r.stop?(r.game.world.local||r.stop):null;
    if(stop===this.stop)return;
    this.stop=stop;
    if(!stop){if(this.mesh)this.mesh.visible=false;return;}
    const biome=habitat(stop.index),random=this.random=rng(7021+stop.index*31);
    const names=fauna[biome].slice(0,this.low?4:7);
    if(!biome||biome===5)names.push(...WATER);
    const start=r.game.player;
    this.list=names.map((name,i)=>{
      const flying=INSECTS.includes(name),bird=BIRDS.includes(name),water=WATER.includes(name);
      const x=start.x+(i%2?1:-1)*(1.75+random()*2.4);
      const z=water?stop.terrain.z:start.z-spacing[i]+random()-.5;
      return {i,name,x,z,y:0,a:(i%2?-.9:.9)+random()*.43,phase:random()*TAU,water,bird,flying,
        size:(flying?.72:bird?.85:1.09)*(.84+random()*.33),flight:0,wait:random()*2,hop:0,fade:1};
    });
    if(this.biome!==biome){
      this.biome=biome;
      const keys=[];
      const geo=merge(names.map((name,i)=>{
        const a=animal(name);
        for(const joint of a.keys)keys.push(i,joint);
        return a.geo;
      }));
      geo.setAttribute('animalKey',new THREE.Float32BufferAttribute(keys,2));
      if(!this.mesh){
        this.mesh=new THREE.Mesh(geo,this.mat);
        this.mesh.frustumCulled=false;
        this.scene.add(this.mesh);
      }else{
        this.mesh.geometry.dispose();
        this.mesh.geometry=geo;
      }
    }
    this.mesh.visible=true;
  }
  update(dt,g) {
    this.populate(g.rogue);
    if(!this.stop)return;
    const p=g.player,t=g.time,R=this.random,pond=this.stop.terrain;
    this.chirp=Math.max(0,(this.chirp||0)-dt);
    for(const a of this.list) {
      let x=a.x-p.x,z=a.z-p.z;
      const d2=x*x+z*z;
      if(!a.water && (Math.abs(x)>12 || z>12 || z< -20)){
        a.x=p.x+(R()>.5?1:-1)*(1.75+R()*4.15);
        a.z=p.z+(p.z>p.prevZ?8+R()*2:-10-R()*6);
        a.fade=0;a.flight=0;a.hop=0;
      }
      a.fade=Math.min(1,a.fade+dt*1.5);
      let wing=0,tail=Math.sin(t*4+a.phase)*.43;
      if(a.water) {
        const k=t*(a.name==='锦鲤'?.69:.32)+a.phase;
        const side=a.i%2?1:-1;
        a.x=pond.x+side*2.89+Math.cos(k)*1.13;
        a.z=pond.z+Math.sin(k)*1.62;
        a.y=a.name==='锦鲤'?.116:.24;
        a.a=Math.atan2(-Math.sin(k),1.43*Math.cos(k));
        tail=Math.sin(k*9)*.6;
      }else if(a.flying){
        const rest=Math.sin(t*.97+a.phase)<-.7;
        if(!rest || d2<6){
          a.a+=dt*(.85+Math.sin(t*1.73+a.phase)*2.3);
          a.x+=Math.sin(a.a)*dt*1.09;a.z+=Math.cos(a.a)*dt*1.09;
        }
        a.y+=((rest&&d2>6?.27:1.18+.41*Math.sin(t*2.2+a.phase))-a.y)*dt*3;
        wing=.46+.5*Math.sin(t*(rest?4:16)+a.phase);
      }else if(a.bird){
        const startled=d2<11 && a.flight<=0;
        if(startled || (a.wait-=dt)<0 && a.flight<=0){
          a.flight=2.55;a.wait=4.8+R()*5;
          a.a=startled?Math.atan2(x,z):a.a+R()*2-1;
          if(startled && !this.chirp){g.sfx('bird');this.chirp=9;}
        }
        a.flight=Math.max(0,a.flight-dt);
        const h=Math.sin(Math.PI*a.flight/2.55);
        a.y=.26+3.8*h;
        wing=a.flight>0?.73*Math.sin(t*13+a.phase):-.42;
        a.x+=Math.sin(a.a)*dt*4.5*h;
        a.z+=Math.cos(a.a)*dt*4.5*h;
      }else{
        const flee=d2<7.5;
        if(a.hop<=0 && (flee || (a.wait-=dt)<0)) {
          a.hop=.38;a.wait=.42+R()*2;
          a.a=flee?Math.atan2(x,z)+R()*.42-.21:a.a+R()*3-1.5;
          a.speed=flee?4.9:1.74;
        }
        a.hop=Math.max(0,a.hop-dt);
        const f=a.hop/.38;
        const leap=a.name==='白兔'||a.name==='雪兔'||a.name==='青蛙';
        a.y=.043+(leap?.39:CRAWL.includes(a.name)?.018:.11)*4*f*(1-f);
        if(f>0) {
          a.x+=Math.sin(a.a)*dt*a.speed;
          a.z+=Math.cos(a.a)*dt*a.speed;
          tail=Math.sin(f*TAU);
        }
      }
      const above=a.y>.44;
      const water=(!a.water && (this.biome===0||this.biome===5) && !above &&
        ((a.x-pond.x)/5.48)**2+((a.z-pond.z)/3.55)**2<1);
      const obscure=water || (!a.water && !a.bird && !a.flying && inWater(this.stop,a.z,.3)) || (!above && (a.x-this.stop.shrine.x)**2+(a.z-this.stop.shrine.z)**2<3);
      const size=a.size*a.fade*(obscure?0:1);
      this.place[a.i].set(a.x,a.y,a.z,size);
      this.pose[a.i].set(Math.sin(a.a),Math.cos(a.a),wing,tail);
      if(!a.flying && !a.water && size>.1 && d2<90)g.blobs.push(a.x,a.z,size*(a.bird?.34:.42));
    }
  }
}
