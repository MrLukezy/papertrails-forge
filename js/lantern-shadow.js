import {beat} from './lantern-feel.js';

// 长影只在收招和下一次起手之间追近。每招先锁定地面坐标，预告和伤害共用这次印下的轨迹。
const moves=[
  {id:'claw',name:'裂灯爪',tip:'侧移到爪缝',wind:.89,travel:.58,rest:.70,dmg:4,sound:'swing'},
  {id:'fall',name:'坠星灯',tip:'走出落点',wind:1.08,travel:.34,rest:.82,dmg:4,sound:'thunder'},
  {id:'ring',name:'食月环',tip:'避开扩散的墨环',wind:.76,travel:1.21,rest:.42,dmg:3,sound:'ring'},
  {id:'seal',name:'蚀灯阵',tip:'靠近长影，躲进青圈',wind:1.23,travel:.37,rest:.65,dmg:4,sound:'slam'},
  {id:'wall',name:'百灯潮',tip:'穿过青色缺口',wind:.75,travel:1.28,rest:.39,dmg:4,sound:'burst'}
];
const {sin,cos,hypot,abs,PI}=Math;
const sat=n=>Math.max(0,Math.min(1,n));
const clawWidth=.5,dropRadius=1.5,band=.37,shield=2.6,gap=1.28;

function lock(move,e,p){
  const {x,z}=e,dx=p.x-x,dz=p.z-z,d=hypot(dx,dz);
  const a={...move,x,z,released:false,spent:false};
  if(a.id==='claw'){
    a.length=Math.max(9,d+1);
    a.rays=[-.78,0,.78].map(offset=>{
      const angle=Math.atan2(dx,dz)+offset;
      return {angle,u:sin(angle),v:cos(angle)};
    });
  }else if(a.id==='fall'){
    const u=d?dz/d:1,v=d?-dx/d:0;
    a.drops=[-3.35,0,3.35].map(r=>({x:p.x+u*r,z:p.z+v*r}));
  }else if(a.id==='seal'){
    // 远离首领时延长蓄力，给边界上的玩家留足跑回青圈的时间。
    a.wind+=Math.max(0,d-8)/6;
  }else if(a.id==='wall'){
    a.gate=p.x+(p.x>0?-2.9:2.9);
    a.dir=dz>=0?1:-1;
    a.row=p.z-5.25*a.dir;
  }
  return a;
}

// 对移动的纸锋、环带和灯墙扫过前后两帧间的范围。多道爪锋交叠也只结算一次。
function touches(a,p,before,now){
  const dx=p.x-a.x,dz=p.z-a.z;
  switch(a.id){
    case 'claw':return a.rays.some(({u,v})=>{
      const along=dx*u+dz*v;
      return abs(dx*v-dz*u)<=clawWidth&&along>=before*a.length-.23&&along<=now*a.length+.23;
    });
    case 'fall':return a.drops.some(o=>hypot(p.x-o.x,p.z-o.z)<=dropRadius);
    case 'ring':{
      const d=hypot(dx,dz);
      return d>=ringRadius(before)-band&&d<=ringRadius(now)+band;
    }
    case 'seal':return hypot(dx,dz)>shield;
    case 'wall':{
      const along=(p.z-a.row)*a.dir;
      return abs(p.x-a.gate)>gap&&along>=before*10.5-.35&&along<=now*10.5+.35;
    }
  }
}
const ringRadius=t=>.85+t*10;

export class ShadowDuel{
  constructor(book){
    this.book=book;this.index=0;this.age=-.46;this.cast=null;
  }
  tick(dt){
    const b=this.book,{leader:e,g}=b,p=g.player;
    this.age+=dt;
    const last=this.cast;
    if(last&&this.age>=last.wind+last.travel+last.rest){
      this.age-=last.wind+last.travel+last.rest;
      this.index=(this.index+1)%moves.length;
      this.cast=null;
    }
    if(!this.cast&&this.age>=0){
      this.cast=lock(moves[this.index],e,p);
      g.sfx('charge');
    }
    const a=this.cast,elapsed=a&&this.age-a.wind;
    b.attack=a&&elapsed<0?-elapsed:2;
    this.motion=!a||elapsed>a.travel?null:elapsed<0?'charge':'release';
    if(!a||elapsed>a.travel){
      const dx=p.x-e.x,dz=p.z-e.z,d=hypot(dx,dz);
      if(d>4.15){
        const step=Math.min(d-4.15,dt*(d>7?5.2:2.5))/d;
        e.x+=dx*step;e.z+=dz*step;b.clamp(e);
      }
      return a?'趁长影收势，靠近反击':'留意长影脚下的灯印';
    }
    if(elapsed>=0){
      const strike=!a.released;
      if(strike){
        a.released=true;
        beat(g,'boss',e);g.sfx(a.sound);
        if(a.drops)for(const o of a.drops)g.fx.wave(o.x,o.z,dropRadius,0xff7437);
      }
      // 落灯与蚀灯阵只在落下那一刻判定。展开后的光晕可以安全穿过。
      if(!a.spent&&(strike||(a.id!=='fall'&&a.id!=='seal'))&&
         touches(a,p,sat((elapsed-dt)/a.travel),elapsed/a.travel)){
        a.spent=true;g.hurtPlayer(a.dmg,a.name);
      }
    }
    return a.name+' · '+a.tip;
  }
  // 叠在原有的浮动、受击和镜头倾角上。抛灯上扬，裂爪侧倾，释放后回摆收势。
  pose(){
    const a=this.cast;
    if(!a||this.age>=a.wind+a.travel)return;
    const {body,stage,g}=this.book;
    const wind=sat(this.age/a.wind),t=sat((this.age-a.wind)/a.travel);
    const charge=wind*wind*(1-sat(t*4)),swing=sin(PI*t)*(1-t)*2;
    const k=g.reducedMotion?.3:1;
    const lift=a.id==='fall'?.65:a.id==='seal'?.44:.18;
    const lean=a.id==='claw'?.18:a.id==='wall'?-.13:.04;
    body.position.y+=k*(lift*charge+.09*swing);
    body.rotation.x=-.43+k*(.21*swing-.17*charge);
    body.rotation.z+=k*lean*(charge-swing);
    stage.core.scale.setScalar(1.95+1.6*charge+1.15*swing+.15*sin(12*this.age));
  }
  draw(fx){
    const b=this.book,e=b.leader,a=this.cast;
    if(b.cut||!e)return;
    const age=this.age,wind=a&&age<a.wind,charge=wind?age/a.wind:0;
    if(!a||a.id!=='seal')circle(fx,e.x,e.z,1.94,VIOLET,.41+.42*charge,-b.t*.47,GLYPH);
    if(!a||age>=a.wind+a.travel)return;
    const t=wind?charge:(age-a.wind)/a.travel;
    if(a.id==='claw')claws(fx,a,t,wind);
    if(a.id==='fall')falling(fx,a,t,wind);
    if(a.id==='ring'||a.id==='seal')halo(fx,a,t,wind);
    if(a.id==='wall')wall(fx,a,t,wind);
  }
}

// 全部沿用战斗图集，首次绘制预警即占用批次，普通伤害数字不会盖掉尚未出招的危险区。
const LIGHT=10,FLASH=11,ARC=12,RING=13,TAIL=15,GLYPH=16,DROP=20,STAIN=21;
const RED=0xff5330,GOLD=0xffdf86,VIOLET=0xe688ff,MINT=0x63ffde,INK=0x321735;
function circle(fx,x,z,r,tint,alpha=1,angle=0,tile=RING){
  // 图集中的圆半径为 28 / 64，外圈直径与实际判定对齐。
  const side=r*64/28;
  fx.draw(tile,x,.15,z,side,side,tint,alpha,angle,true);
}
function claws(fx,a,t,wind){
  const L=a.length;
  for(const {angle,u,v} of a.rays){
    const x=a.x+u*L*.5,z=a.z+v*L*.5;
    if(wind){
      fx.draw(LIGHT,x,.12,z,2.3,L*1.45,RED,.48+.42*t,angle,true);
      for(const side of [-clawWidth,clawWidth])
        fx.draw(DROP,x+v*side,.16,z-u*side,.86,L*1.07,RED,1,angle,true);
      fx.draw(TAIL,x,.19,z,L,1.7,GOLD,.8,angle-PI/2,true);
    }
    const px=a.x+u*t*L,pz=a.z+v*t*L;
    if(!wind){
      fx.draw(TAIL,px-u*2,.2,pz-v*2,4.2,2.5,INK,.95,angle-PI/2,true);
      fx.draw(TAIL,px-u*1.6,.24,pz-v*1.6,3.36,1.52,RED,1,angle-PI/2,true);
      fx.draw(ARC,px,.26,pz,1.56,1.29,GOLD,1,angle,true);
    }
    fx.draw(FLASH,px,.3,pz,wind?.37:.88,wind?.54:1.22,GOLD,1,angle,false);
  }
}
function falling(fx,a,t,wind){
  for(const o of a.drops){
    if(wind){
      circle(fx,o.x,o.z,dropRadius,RED);
      circle(fx,o.x,o.z,dropRadius*t,GOLD,.93,t*PI,GLYPH);
      fx.draw(LIGHT,o.x,.12,o.z,3.9,3.9,RED,.46+.5*t,0,true);
      const x=a.x+(o.x-a.x)*t,z=a.z+(o.z-a.z)*t,y=.23+2.46*(1-t)+2.1*sin(PI*t);
      fx.draw(LIGHT,x,y,z,2.2,2.2,RED,.94,0,false);
      fx.draw(STAIN,x,y,z,1.02,1.17,INK,1,t*5,false);
      fx.draw(FLASH,x,y,z,.68,.97,GOLD,1,t*3,false);
    }else{
      fx.draw(STAIN,o.x,.14,o.z,3.7,3.7,INK,1-t,0,true);
      fx.draw(FLASH,o.x,1.3*t,o.z,1.74,4*t,GOLD,1-t,t,false);
    }
  }
}
function halo(fx,a,t,wind){
  const inside=a.id==='seal',r=inside?shield:wind?ringRadius(0):ringRadius(t);
  if(inside){
    fx.draw(LIGHT,a.x,.13,a.z,r*2.8,r*2.8,MINT,.76,0,true);
    circle(fx,a.x,a.z,r,MINT,1,t,GLYPH);
  }else{
    circle(fx,a.x,a.z,r-band,RED);
    circle(fx,a.x,a.z,r+band,RED);
    circle(fx,a.x,a.z,r,GOLD);
  }
  const d=inside?r+(wind?5*(1-t):t*4):wind?r+t*1.6:r;
  for(let i=0;i<12;i++){
    const phi=i*PI/6+(inside?-.62:.4)*t,x=a.x+d*sin(phi),z=a.z+d*cos(phi);
    if(inside)fx.draw(LIGHT,x,.12,z,5.3,5.3,RED,wind?.72:1-t,0,true);
    fx.draw(DROP,x,.2,z,2.52,wind?1.2:1,inside?RED:GOLD,1,inside?phi+PI:phi,true);
    if(!wind)fx.draw(FLASH,x,.34,z,.53,.8,inside?GOLD:VIOLET,1-t*.63,phi,false);
  }
}
function wall(fx,a,t,wind){
  const z=a.row+(wind?0:t*10.5)*a.dir;
  const pulse=1+.14*sin(PI*4*t);
  for(const side of [-1,1]){
    const gate=a.gate+side*gap;
    fx.draw(DROP,gate,.16,z+2.4*a.dir,1.36,6.3,MINT,.93,0,true);
    fx.draw(FLASH,gate,.35,z,.88,1.45,MINT,1,0,false);
    for(let j=0;j<9;j++){
      const x=gate+side*(j+.5)*1.67;
      if(abs(x)>9)continue;
      const y=.75+.085*sin(PI*4*t+j);
      fx.draw(LIGHT,x,.16,z,3.2,2.8,RED,.93,0,true);
      fx.draw(STAIN,x,y,z,1.72,1.93,INK,.95,side*j,false);
      fx.draw(GLYPH,x,y,z,1.12,1.38,RED,1,0,false);
      fx.draw(FLASH,x,y,z,.62,pulse,GOLD,1,0,false);
      fx.draw(DROP,x,y-.68,z,.66,.56,GOLD,1,0,false);
      if(wind)fx.draw(TAIL,x,.14,z+1.38*a.dir,2.6,1.8,RED,.9,-PI/2*a.dir,true);
    }
  }
}
