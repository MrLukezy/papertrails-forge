// 初灯用目录里的纸屋与花木。景物按地点合批，树木沿用世界的实例池。
import * as THREE from 'three';
import { Cards, paperHouse, travellerBody } from './paper-craft.js';
import { FOLD_SECONDS } from './expedition.js';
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

export class Meadow {
  constructor({tex,uv},world,scene,hero){
    this.hero=hero;
    this.normalBody=hero.geometry;
    this.paperBody=travellerBody(true);
    this.uv=uv;
    this.root=new THREE.Group();
    scene.add(this.root);
    this.mat=new THREE.MeshBasicMaterial({map:tex,vertexColors:true,side:THREE.DoubleSide,alphaTest:.42});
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
  }
  sync(world){
    const s=world.local;
    const active=!!s?.bridge;
    if(this.active!==active){
      this.active=this.root.visible=active;
      this.hero.geometry=active?this.paperBody:this.normalBody;
      world.paperProps=active?this.print:null;
      const props=active?this.print:this.original;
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
    const afterBridge=(t,offset)=>({x:bridge.x+t*(ford.x-bridge.x)+offset,z:bridge.z+t*(ford.z-bridge.z)});
    const path=world.meadowPath=[{x:start.x,z:start.z+23},start,terrain,letter,npc,
      {x:shrine.x+2.05,z:shrine.z},bridge,afterBridge(.22,-2.4),afterBridge(.46,-4.5),
      afterBridge(.76,1.7),ford,{x:stele.x,z:stele.z-1.57}];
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
        paper.quad('white',[last-w,.012,z],[last+w,.012,z],[x+half,.012,y],[x-half,.012,y],'#ffe5ae');
        for(const d of [-1,1]){
          const px=x+d*(1.23+random()*.28);
          if(j%3===1)paper.flat('white',x+d*half,.015,y,.13,.11,'#f7dda5');
          if(random()<.45)paper.flat('white',px,.014,y,.1+random()*.16,.06,'#ffe8aa');
          if(j>2 && j<n-2 && random()<.31)
            paper.stand(random()<.55?'wild':'rose',px+d*.44,y,1.25,.78,random()-.5);
        }
        last=x;z=y;w=half;
      }
      add(paper);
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
        stand(yard,'house',x,z,size,2.34*size,angle,roof);
        stand(yard,'lamp',x-d*1.35*size,z+size,1.26,1.83);
        stand(yard,d===1?'jade':'maple',x+d*1.35*size,z-.9,2.9,3.8);
      }
      return yard;
    };
    this.village=garden(start,[[-3.08,-4.6,1.25,-.38],[3.62,-7.5,1.03,.29,'slate']]);
    garden(npc,[[3.3,-1.88,1.28,.4],[-4.3,-4.45,1.13,-.35,'slate']]);
    garden(shrine,[[0,0,1.2,.3]]);
    const gate=new Cards(this.uv);
    for(const d of [-1,1])for(let j=0;j<4;j++){
      gate.stand(['rose','hedge','wild','hedge'][j],d*(1.72+.78*j),1.66+random()*.76,1.42,.89);
      gate.stand(j%2?'wild':'rose',d*(2.02+.8*j),-9.4+random()*.61,1.43,.9);
    }
    const entrance=add(gate,start);
    stand(entrance,'sign0',2.1,-2.3,1.8,1.48,-.13);
    stand(entrance,'maple',3.65,-2.85,2.35,3.02);
    const fox=new Cards(this.uv);
    fox.stand('fox',0,0,1.34,1.12);
    fox.stand('white',-.29,.015,.45,.26,.02,'#fff2ba',.28);
    fox.stand('white',-.29,.04,.1,.09,.02,'#ca3824',.34);
    this.fox=add(fox,start);
    this.foxAt=0;
    // 中段的纸河，两边可以绕行。一端固定，折板依次沿交替折痕展开。
    const river=new Cards(this.uv);
    river.flat('white',0,.02,0,19.3,5.4,'#fff2be');
    river.flat('white',0,.028,0,19,5.04,'#348c91');
    for(let i=0;i<72;i++)river.flat('white',random()*18-9,.032,random()*4.9-2.45,.16+random()*.73,.042,i%3?'#56b3b6':'#fff5c9');
    for(const d of [-1,1]){
      river.stand('rail',d*3.47,-2.89,3.46,1.08);
      for(let i=0;i<10;i++)river.stand(i%2?'hedge':'wild',d*(2+i*.74),3+random()*.38,1.36,.85);
    }
    const bank=add(river,bridge);
    for(const d of [-1,1])stand(bank,'lamp',d*1.86,2.99,1.58,2.1);
    this.folds=[];
    for(let i=0;i<6;i++){
      const leaf=new Cards(this.uv);
      leaf.flat('white',0,0,-.452,2.95,.904,i%2?'#c16d34':'#e99a43');
      for(const d of [-1,1])leaf.flat('white',d*1.29,.008,-.45,.09,.88,'#ffe191');
      this.folds.push(add(leaf,bridge));
    }
    const tower=new Cards(this.uv);
    tower.stand('wall',0,0,2.55,3.6);
    paperHouse(tower,0,-.75,1.42,-.06);
    tower.stand('front',0,.05,2.55,3.05,0,'#fff',2.69);
    tower.stand('clock',0,.16,1.64,1.66,0,'#fff',3.08);
    this.tower=add(tower,stele);this.tower.position.z-=1.67;
    for(const d of [-1,1])stand(this.tower,'lamp',d*1.83,.62,1.24,2.01);
    this.homes=garden(stele,[[-4.2,-2.79,1.36,-.45],[4.4,-3.91,1.23,.38,'slate']]);
    this.restored=0;
  }
  update(g,dt){
    if(!this.active)return;
    const s=this.stop,p=g.player,b=s.bridge,r=g.rogue;
    this.mat.color.setRGB(1-g.world.night*.57,1-g.world.night*.48,1-g.world.night*.23);
    this.village.scale.y=g.intro?ease(Math.min(1,.21+g.intro.t/1.05)):1;
    this.fox.visible=!!r.guide && r.zoneIndex===0;
    if(this.fox.visible){
      const progress=clamp((s.start.z-p.z+2.8)/(s.start.z-s.letter.z),0,1);
      this.foxAt=Math.max(this.foxAt,Math.min(progress,this.foxAt+dt*.36));
      const t=this.foxAt;
      this.fox.position.set(s.start.x+(s.letter.x-s.start.x)*t+.76*Math.cos(t*10),
        .06+Math.abs(Math.sin(g.time*7))*(progress>t?.32:.09),s.start.z+(s.letter.z-s.start.z)*t);
    }
    if(Math.abs(p.z-b.z)<27){
      const flat=b.open?1-(b.opening||0)/FOLD_SECONDS:0;
      const a=(1-ease(flat))*1.43;
      for(let i=0;i<6;i++){
        const leaf=this.folds[i];
        leaf.rotation.x=i%2?-a:a;
        leaf.position.set(b.x,.095+(i%2)*.904*Math.sin(a),b.z+2.71-i*.904*Math.cos(a));
      }
    }
    const restored=r.zoneIndex>0 || r.stage==='clear';
    this.restored=restored?Math.min(1,this.restored+dt*.92):0;
    this.homes.visible=restored;
    this.homes.scale.y=ease(this.restored);
    // 迎战时塔楼沿墙脚合拢，钟面折进小熊的胸前。撤墙后回到原址。
    const bear=r.boss?.sub==='slimeking' && r.boss.state==='entry'?r.boss:null;
    if(bear){
      this.tower.position.set(bear.x,0,bear.z-.28);
      this.tower.scale.y=1-ease(clamp((bear.t-.13)/.73,0,1));
    }else{
      this.tower.position.set(s.stele.x,0,s.stele.z-1.67);
      const upright=restored?this.restored:r.firstTrail&&r.stage==='explore'?1:0;
      this.tower.scale.y+= (upright-this.tower.scale.y)*Math.min(1,dt*6);
    }
    this.tower.visible=this.tower.scale.y>.02;
    for(const item of this.standees){
      const {mesh,h,anchor}=item;
      const x=anchor.position.x+item.x,z=anchor.position.z+item.z;
      const d2=(x-p.x)**2+(z-p.z)**2;
      mesh.visible=anchor.visible && d2<(g.world.presentR*TILE)**2;
      if(!mesh.visible)continue;
      mesh.position.set(x,anchor.position.y,z);
      mesh.scale.y=anchor.scale.y;
      mesh.rotation.x=propTilt(d2,g.world.revealR*TILE);
      setCardOpacity(mesh,this.mat,propOpacity(x,z,h,p.x,p.z,g.camera,g.boss));
    }
  }
}
