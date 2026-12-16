// 初灯与松林共用目录里的纸屋与花木。景物按地点合批，树木沿用世界的实例池。
import * as THREE from 'three';
import { Cards, paperHouse, travellerBody } from './paper-craft.js';
import {Crossings} from './crossings.js';
import {inWater} from './river.js';
import { ForestArt, beacon } from './forest-art.js';
import { rng, clamp } from './util.js';
import { TILE } from './config.js';
import { propOpacity, setCardOpacity, propTilt } from './prop-visibility.js';

const decor={
  tree:['maple',2.66,3.1],pine:['ochre',2.43,2.85],bush:['hedge',1.66,1.1],
  flower:['rose',1.08,.75],flower2:['wild',1.16,.81],tuft:['wild',.68,.53],
  mushroom:['cap',.78,.89],lantern:['lamp',1.3,1.85],rock:['rock',1.1,.9],
  house:['front',2.2,2.6]
};
const ease=t=>t*t*(3-2*t);
const pop=t=>1+(t-1)**2*(2.46*(t-1)+1.46);

export class Meadow {
  constructor({tex,uv},world,scene,hero){
    this.hero=hero;
    this.normalBody=hero.geometry;
    this.paperBody=travellerBody(true);
    this.uv=uv;
    this.root=new THREE.Group();
    scene.add(this.root);
    this.mat=new THREE.MeshBasicMaterial({map:tex,vertexColors:true,side:THREE.DoubleSide,alphaTest:.42});
    this.light=this.mat.clone();
    // 与目录同色的纸纤维，直接在纸片着色时处理，无额外全屏缓冲。
    this.mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        outgoingLight*=vec3(1.,.979,.933)*(.878+.24*grain);
        #include <opaque_fragment>`);
    };
    this.shadow=new THREE.MeshBasicMaterial({map:tex,vertexColors:true,transparent:true,depthWrite:false,opacity:.68});
    this.original={};this.print={};
    for(const [kind,[key,w,h]] of Object.entries(decor)){
      const c=new Cards(uv);
      if(kind==='house')paperHouse(c,0,0,1,0);
      else c.stand(key,0,0,w,h);
      const m=world.propMesh[kind];
      this.original[kind]={geometry:m.geometry,material:m.material};
      this.print[kind]={geometry:c.mesh(this.mat).geometry,material:this.mat,height:h};
    }
    this.forestPrint={...this.print};
    for(const [kind,key,w,h] of [['tree','jade',2.65,3.45],['pine','pine',2.52,3.97],['house','slate',2.2,2.6]]){
      const c=new Cards(uv);
      if(kind==='house')paperHouse(c,0,0,1,0,key);
      else c.stand(key,0,0,w,h);
      this.forestPrint[kind]={geometry:c.mesh(this.mat).geometry,material:this.mat,height:h};
    }
  }
  sync(world){
    const s=world.local;
    const active=!!s?.bridge;
    const forest=s?.index===1;
    const props=active?(forest?this.forestPrint:this.print):this.original;
    if(this.props!==props){
      this.props=props;
      this.active=this.root.visible=active;
      this.hero.geometry=active?this.paperBody:this.normalBody;
      world.paperProps=active?props:null;
      for(const k in props){
        const {geometry,material}=props[k];
        Object.assign(world.propMesh[k],{geometry,material});
      }
    }
    if(!active || this.stop===s)return;
    for(const mesh of this.root.children)mesh.geometry.dispose();
    this.root.clear();
    this.stop=s;
    const {start,letter,npc,shrine,terrain,bridge,stele,ford}=s;
    const ends=o=>[{x:o.x,z:o.z+o.half+1},{x:o.x,z:o.z-o.half-1}];
    const road=forest?[npc,terrain,s.gate,...ends(bridge),ford]:
      s.tasks?[letter,s.gate,npc,{x:shrine.x+2.1,z:shrine.z},terrain,s.tasks[0],...ends(bridge),s.tasks[1],s.tasks[2],...ends(ford)]:
      [letter,npc,terrain,bridge,ford];
    const path=world.meadowPath=[{x:start.x,z:start.z+23},start,...road.filter(Boolean).map(a=>({...a.post||a})),{x:stele.x,z:stele.z-1.57}];
    const random=rng(2603);
    const add=(c,o,mat=this.mat)=>{
      const m=c.mesh(mat);
      if(o)m.position.set(o.x,0,o.z);
      this.root.add(m);return m;
    };
    // 暖色裁边与零星花圃压在地面，绝不跟随角色。每段独立剔除。
    for(let k=1;k<path.length;k++){
      const a=path[k-1],b=path[k],paper=new Cards(this.uv);
      const n=Math.ceil((a.z-b.z)/1.35);
      let last=a.x,z=a.z,w=1.1;
      for(let j=1;j<=n;j++){
        const t=j/n,x=a.x+(b.x-a.x)*t,y=a.z+(b.z-a.z)*t;
        const half=j===n?1.1:1.03+random()*.16;
        paper.quad('white',[last-w,.012,z],[last+w,.012,z],[x+half,.012,y],[x-half,.012,y],forest?'#f0da9d':'#ffe5ae');
        for(const d of [-1,1]){
          const px=x+d*(1.23+random()*.28);
          if(j%3===1)paper.flat('white',x+d*half,.015,y,.13,.11,'#f7dda5');
          if(random()<.45)paper.flat('white',px,.014,y,.1+random()*.16,.06,'#ffe8aa');
          if(j>2 && j<n-2 && !inWater(s,y,1.5) && random()<.31)
            paper.stand(random()<.55?'wild':'rose',px+d*.44,y,1.25,.78,random()-.5);
        }
        last=x;z=y;w=half;
      }
      add(paper).userData.road=true;
    }
    // 按遮挡物拆分，路灯变淡时同组的房屋、地面和河水不受影响。
    // anchor 只负责位置和剧情动画，物件在各自的底边翻折。
    this.standees=[];
    const stand=(anchor,key,x,z,w,h,angle=0,roof)=>{
      const c=new Cards(this.uv);
      if(key==='house')paperHouse(c,0,0,w,angle,roof);
      else c.stand(key,0,0,w,h,angle);
      this.standees.push({mesh:add(c),anchor,key,x,z,h});
    };
    const garden=(o,offsets)=>{
      const cards=new Cards(this.uv),shade=new Cards(this.uv);
      for(const [x,z,size,angle] of offsets){
        shade.flat('shade',x+.2,.018,z,5*size,3.9*size,'#603019');
        const d=Math.sign(x)||1;
        cards.stand('rail',x,z+1.55*size,2.5*size,.81*size,angle*.55);
        for(let j=0;j<5;j++)cards.stand(['hedge','wild','rose'][j%3],x+d*(j*.65-1),z+1.87*size+.25*random(),1.22,.82);
      }
      add(shade,o,this.shadow);
      const yard=add(cards,o);
      for(const [x,z,size,angle,roof] of offsets){
        const d=Math.sign(x)||1;
        stand(yard,'house',x,z,size,2.34*size,angle,forest?'slate':roof);
        stand(yard,'lamp',x-d*1.35*size,z+size,1.26,1.83);
        stand(yard,forest?'pine':d===1?'jade':'maple',x+d*1.35*size,z-.9,2.9,forest?4.25:3.8);
      }
      return yard;
    };
    this.village=garden(start,[[-3.08,-4.6,1.25,-.38],[3.62,-7.5,1.03,.29,'slate']]);
    this.gateHouses=s.gate?garden(s.gate,[[-3.35,-3.6,1.08,-.35,'slate'],[3.4,-4.4,1.18,.28]]):null;
    garden(npc,[[3.3,-1.88,1.28,.4]]);
    garden(shrine,[[0,0,1.2,.3]]);
    const gate=new Cards(this.uv);
    for(const d of [-1,1])for(let j=0;j<4;j++){
      gate.stand(['rose','hedge','wild','hedge'][j],d*(1.72+.78*j),1.66+random()*.76,1.42,.89);
      gate.stand(j%2?'wild':'rose',d*(2.02+.8*j),-9.4+random()*.61,1.43,.9);
    }
    const entrance=add(gate,start);
    stand(entrance,forest?'sign1':'sign0',2.1,-2.3,1.8,1.48,-.13);
    stand(entrance,forest?'pine':'maple',3.65,-2.85,2.35,3.02);
    const fox=new Cards(this.uv);
    fox.stand('fox',0,0,1.34,1.12);
    fox.stand('white',-.29,.015,.45,.26,.02,'#fff2ba',.28);
    fox.stand('white',-.29,.04,.1,.09,.02,'#ca3824',.34);
    this.fox=add(fox,start);
    this.foxAt=0;
    const bank={position:{x:bridge.x,y:0,z:bridge.z},scale:{y:1},visible:true};
    for(const d of [-1,1])stand(bank,'lamp',d*1.86,(bridge.half||3)+.32,1.53,2);
    this.crossings=bridge.half?new Crossings(s,this.uv,add,this.light):null;
    this.bridgeHouse=garden(bridge,[[forest?5.2:-4.4,-(bridge.half||3)-3.4,1.1,-.29]]);
    const tower=new Cards(this.uv);
    if(forest)beacon(tower);
    else{
      tower.stand('wall',0,0,2.55,3.6);
      paperHouse(tower,0,-.75,1.42,-.06);
      tower.stand('front',0,.05,2.55,3.05,0,'#fff',2.69);
      tower.stand('clock',0,.16,1.64,1.66,0,'#fff',3.08);
      tower.stand('white',0,.18,.09,1.02,0,'#a2521e',2.15);
      tower.stand('white',0,.21,.46,.3,0,'#ffb027',2.01);
    }
    this.tower=add(tower,stele);this.tower.position.z-=1.67;
    for(const d of [-1,1])stand(this.tower,'lamp',d*1.83,.62,1.24,2.01);
    this.homes=garden(stele,[[-4.2,-2.79,1.36,-.45],[4.4,-3.91,1.23,.38,'slate']]);
    this.restored=0;

    this.forest=forest?new ForestArt(s,this.uv,add,this.light,stand):null;
  }
  update(g,dt){
    if(!this.active)return;
    const s=this.stop,p=g.player,b=s.bridge,r=g.rogue;
    const short=g.reducedMotion;
    this.crossings?.update(g,s);
    this.mat.color.setRGB(1-g.world.night*.57,1-g.world.night*.48,1-g.world.night*.23);
    this.village.scale.y=g.intro?ease(Math.min(1,.21+g.intro.t/1.05)):1;
    if(this.gateHouses)this.gateHouses.scale.y=1;
    this.fox.visible=r.firstTrail && r.stage==='explore' && !s.npc.visited;
    if(this.fox.visible && r.guide){
      const progress=clamp((s.start.z-p.z+2.8)/(s.start.z-s.letter.z),0,1);
      this.foxAt=Math.max(this.foxAt,Math.min(progress,this.foxAt+dt*.36));
      const t=this.foxAt;
      this.fox.position.set(s.start.x+(s.letter.x-s.start.x)*t+.76*Math.cos(t*10),
        .06+Math.abs(Math.sin(g.time*7))*(progress>t?.32:.09),s.start.z+(s.letter.z-s.start.z)*t);
    }else if(this.fox.visible && s.gate){
      const u=1,a=s.gate;
      const follow=clamp((a.z-p.z-1)/(a.z-s.npc.z-5),0,1);
      const waitX=a.x-2.02+u*.7;
      const tx=waitX+(s.npc.x-waitX)*follow;
      const tz=a.z+.7-3.25*u+(s.npc.z-a.z+3.25)*follow;
      const rate=short?1:Math.min(1,dt*9);
      this.fox.position.x+=(tx-this.fox.position.x)*rate;
      this.fox.position.z+=(tz-this.fox.position.z)*rate;
      this.fox.position.y=.11+(short?0:Math.sin(u*Math.PI)*1.25+.08*Math.sin(g.time*5));
      this.fox.scale.x=-1;
    }
    const restored=r.zoneIndex>s.index || r.stage==='clear';
    this.restored=restored?(short?1:Math.min(1,this.restored+dt*1.36)):0;
    this.homes.visible=restored;
    this.homes.scale.y=pop(this.restored);
    const up=1;
    this.tower.position.set(s.stele.x,0,s.stele.z-1.67);
    this.tower.visible=restored||r.stage==='explore'&&!r.returning;
    this.tower.scale.y=1;
    this.forest?.update(g,s,1,+b.open,this.tower);
    for(const item of this.standees){
      const {mesh,h,anchor}=item;
      const x=anchor.position.x+item.x,z=anchor.position.z+item.z;
      const d2=(x-p.x)**2+(z-p.z)**2;
      mesh.visible=anchor.visible && d2<(g.world.presentR*TILE)**2;
      if(!mesh.visible)continue;
      mesh.position.set(x,anchor.position.y,z);
      mesh.scale.y=anchor.scale.y*(anchor===this.tower?up:1);
      mesh.rotation.x=propTilt(d2,g.world.revealR*TILE);
      if(item.key!=='house')setCardOpacity(mesh,this.mat,propOpacity(x,z,h,p.x,p.z,g.camera,g.boss));
    }
  }
}
