// 松林里的信鸟、驿站、双灯渡与引蛾灯，共用书页图集。
import { Cards } from './paper-craft.js';
import { clamp } from './util.js';

const pine='#174f50',green='#409183',paper='#fff2bf',red='#c44222',gold='#ffc844',wood='#733c24';
const tri=(c,a,b,d,tint)=>c.quad('white',a,b,d,d,tint);

function lamp(c,x,y,z,k){
  const bar=(w,h,v,f,off)=>c.stand('white',x,z+off,w*k,h*k,0,f,y+v*k);
  bar(.06,.53,-.78,red,0);
  bar(.47,1.04,-.52,wood,.005);
  bar(.76,.87,-.43,red,.01);
  bar(.94,.59,-.29,'#e85b24',.015);
  bar(.58,.79,-.39,gold,.02);
  bar(.29,.76,-.38,paper,.025);
  for(const d of [-1,1])bar(.77,.05,d*.35,gold,.03);
}

function eaves(c,w,y,k,z){
  for(const d of [-1,1]){
    c.quad('slate',[0,y,z],[d*w,y+.17*k,z],[d*w*.57,y+.63*k,z-.57*k],[0,y+.84*k,z-.57*k]);
    c.quad('white',[0,y-.12*k,z],[d*w,y+.06*k,z],[d*w,y+.18*k,z],[0,y+.01*k,z],gold);
    c.quad('slate',[0,y+.84*k,z-.57*k],[d*w*.57,y+.63*k,z-.57*k],
      [d*w,y+.17*k,z-1.14*k],[0,y,z-1.14*k],green);
  }
}

export function beacon(c){
  c.stand('wall',0,0,2.38,1.69);
  c.stand('white',0,.02,1.11,1.58,0,pine);
  for(const d of [-1,1]){
    c.stand('white',d*.47,.04,.085,1.59,0,gold);
    c.stand('white',d*.83,.02,.16,2.9,0,wood,1.37);
    lamp(c,d*1.26,3.25,.17,.56);
    c.stand('white',d*1.26,.14,.04,.7,0,red,3.42);
  }
  eaves(c,1.82,1.52,.66,.49);
  c.stand('white',0,-.15,1.64,2.26,0,pine,1.75);
  lamp(c,0,2.98,.12,1.55);
  eaves(c,1.67,3.97,1.02,.54);
  c.stand('white',0,-.06,.085,1,0,wood,4.46);
  for(const d of [-1,1])tri(c,[0,5.64,0],[.19*d,5.36,0],[0,5.14,0],gold);
}

function mailRack(c){
  for(const d of [-1,1]){
    c.stand('white',d*2.36,0,.16,2.78,0,wood);
    c.stand('white',d*2.36,.01,.28,.15,0,gold,2.39);
    lamp(c,d*2.36,1.94,.045,.65);
    for(let i=0;i<3;i++){
      const a=2.35-i*.69,b=a-.69,h=2.43+(a*a)*.042,l=2.43+(b*b)*.042;
      c.quad('white',[d*a,h,0],[d*b,l,0],[d*b,l+.047,0],[d*a,h+.047,0],red);
      c.stand('white',d*b,.011,.3,.47,0,paper,l-.43);
      c.stand('white',d*b,.018,.16,.045,0,red,l-.14);
    }
  }
}

export class ForestArt{
  constructor(s,uv,add,light,stand){
    const rack=new Cards(uv);mailRack(rack);
    const post=add(rack,s.npc);post.position.z-=1.53;
    for(const d of [-1,1]){
      stand(post,'pine',d*3.57,-2.27,3.3,4.5);
      stand(post,'lamp',d*2.2,2.7,1.25,1.84);
    }
    const body=new Cards(uv);
    for(const d of [-1,1]){
      tri(body,[0,0,.81],[d*.23,.11,-.31],[0,.39,-.44],paper);
      tri(body,[0,0,.81],[d*.23,.11,-.31],[0,-.16,-.08],gold);
      tri(body,[d*.17,.07,-.24],[0,.41,-1.09],[0,.45,-.36],d>0?paper:'#ffc468');
    }
    tri(body,[0,.41,-1.09],[0,.64,-.87],[.14,.44,-.74],red);
    this.bird=add(body,null,light);
    this.wings=[-1,1].map(d=>{
      const wing=new Cards(uv);
      tri(wing,[0,0,.51],[d*1.42,0,-.22],[0,0,-.32],paper);
      tri(wing,[0,.016,.51],[d*1.42,.016,-.22],[d*.46,.016,.39],'#efb155');
      tri(wing,[d*.93,.02,-.25],[d*1.42,.02,-.22],[d*1.08,.02,-.06],red);
      return add(wing,null,light);
    });
    // 林间小径通往偏离主路的驿舍，铜色点线留出支路入口。
    const side=new Cards(uv);
    for(let j=1;j<21;j++){
      const t=j/21;
      side.flat('white',(s.shrine.x-s.gate.x)*t,.039,(s.shrine.z-s.gate.z)*t-2*Math.sin(Math.PI*t),.39,.23,'#ffdf90');
    }
    add(side,s.gate);
    const shine=new Cards(uv);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,cs=Math.cos(a),sn=Math.sin(a);
      const tip=(r,k)=>[cs*r-sn*k,sn*r+cs*k,0];
      tri(shine,tip(.93,-.053),tip(.93,.053),tip(i%2?1.22:1.52,0),gold);
    }
    this.shine=add(shine,null,light);
  }
  update(g,s,u,bridge,tower){
    const a=s.gate,b=s.bridge,p=g.player,t=g.reducedMotion?0:g.time;
    const fly=clamp((a.z-p.z+4)/(a.z-b.z),0,1);
    const bird=this.bird;
    bird.visible=!b.open && g.rogue.stop===s && p.z<a.z+11;
    if(bird.visible){
      bird.position.set(a.x+(b.x-a.x)*fly+.93*Math.sin(t*1.67)*u,
        .12+u*(1.58+.19*Math.cos(t*4)),a.z+(b.z+8-a.z)*fly);
      bird.scale.setScalar(u);
    }
    this.wings.forEach((m,i)=>{
      m.visible=bird.visible;
      if(!m.visible)return;
      m.position.copy(bird.position);m.scale.copy(bird.scale);
      m.rotation.z=(i?1:-1)*(.47+.58*Math.sin(t*8));
    });
    const boss=g.boss;
    this.shine.visible=!!boss?.weak || tower.visible&&tower.scale.y>.95&&tower.rotation.x>-.12;
    if(boss?.weak)this.shine.position.set(boss.x,1.72,boss.z+.06);
    else this.shine.position.set(tower.position.x,2.98,tower.position.z+.18);
    this.shine.rotation.z=t*.38;
    this.shine.scale.setScalar((boss?.weak?1.48:.9)+.064*Math.sin(t*4));
  }
}
