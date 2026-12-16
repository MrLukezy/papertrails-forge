import * as T from 'three';
import {P} from './geo.js';
import {setCardOpacity} from './prop-visibility.js';
import {Cards,paperHouse} from './paper-craft.js';
import {rng} from './util.js';
import {InkCast,cutout} from './lantern-cast.js';
import {illustration,ground} from './lantern-print.js';

const gold='#ffcf61';
export class LanternStage {
  constructor(g,page,alley,center,boxes){
    const night=this.night=[0,2,8,9,10].includes(page),market=!page;
    this.root=new T.Group();g.scene.add(this.root);
    this.lights=[];this.marks=[];this.maps=new Map();this.tilted=[];
    const r=rng(901+page),{uv,tex}=g.story.atlas;
    const material=(opts={})=>new T.MeshBasicMaterial({side:T.DoubleSide,...opts});
    const paper=this.paper=material({map:tex,vertexColors:true,alphaTest:.38});
    this.shadow=material({map:tex,vertexColors:true,transparent:true,depthWrite:false,opacity:.62});
    this.uv=uv;this.glowMap=g.glowTex;
    const shade=new Cards(uv),gardens=new Cards(uv),homes=new Cards(uv);
    const contact=(x,z,w,h)=>shade.flat('shade',x,.025,z,w,h,night?'#160d28':'#552910');
    const add=(o,x=0,y=0,z=0)=>{o.position.set(x,y,z);this.root.add(o);return o;};
    g.scene.background.set(night?'#151533':'#f7d797');
    g.scene.fog=new T.Fog(night?'#282449':'#f8d58f',18,37);
    g.hemi.color.set(night?'#d3d8ff':'#fff6dc');
    g.hemi.groundColor.set(night?'#aa8599':'#ac7242');
    g.sun.color.set(night?'#ffc588':'#ffedcb');
    g.sun.position.set(-7,15,5);g.sun.target.position.set(0,0,0);
    this.floor=add(new T.Mesh(new T.PlaneGeometry(26,22),material({map:ground(page,night,alley)})));
    this.floor.rotation.x=-Math.PI/2;
    if(night){
      const sky=this.card('sky',0,-.6,-14,55,21);
      sky.material.fog=false;
    }
    const rim=new Cards(uv);
    for(let i=1;i<=4;i++)rim.flat('white',0,-i*.08,0,26+i*.17,22+i*.17,i%2?'#ffde9d':'#9b6233');
    rim.flat('white',0,-.42,0,140,140,night?'#222140':'#7c885f');
    add(rim.mesh(paper));
    const foliage=(x,z,size=1)=>{
      const key=['maple','ochre','jade'][Math.floor(r()*3)];
      gardens.stand(key,x,z,2.65*size,3.23*size,r()*.58-.29);
      contact(x,z,3.55*size,1.78*size);
    };
    const flowers=(x,z,n=3)=>{
      for(let i=0;i<n;i++){
        const u=x+(i-(n-1)*.5)*.56,v=z+r()*.43;
        gardens.stand(['rose','hedge','wild'][Math.floor(r()*3)],u,v,1+r()*.61,.52+r()*.42,r()*.72-.36);
        contact(u,v,1.59,.66);
      }
    };
    this.nearHomes=[];
    const cottage=(x,z,size,a,slate=false)=>{
      const nearby=page===1&&Math.abs(x)<5&&Math.abs(z)<4;
      const cards=nearby?new Cards(uv):homes;
      paperHouse(cards,x,z,size,a,slate?'slate':'roof');
      if(nearby)this.nearHomes.push({x,z,mesh:add(cards.mesh(paper))});
      contact(x,z,4.9*size,3.9*size);
      gardens.stand('rail',x,z+size*1.37,2.62*size,.83*size,a*.42);
      flowers(x,z+size*1.55,5);
    };
    for(const d of [-1,1]){
      for(let i=0;i<3;i++){
        const x=d*(2.6+i*3.85);
        cottage(x,-9.84+r()*.56,1.15+r()*.37,d*.25,!!(i%2));
        foliage(x+d*1.35,-9.9,1.18+r()*.48);
        if(market||i!==1)cottage(d*11.6,i*5.7-5.8,1.24,d*.56,i===2);
      }
      for(let i=0;i<9;i++){
        const z=-8+i*2.25;
        foliage(d*(10.5+r()),z,.82+r()*.55);
        flowers(d*9.93,z+.5,3);
        if(i<4&&!market)flowers(d*(2.3+i*2.29),8.8,4);
      }
      if(!market)for(let j=0;j<4;j++)gardens.stand('rail',d*(2.52+j*2.39),9.25,2.46,.83);
    }
    if(alley){
      for(let i=0;i<3;i++)cottage(.7+3.87*i,.95,1.21,-.19,i===1);
      for(let i=0;i<4;i++){
        foliage(.33+i*2.86,4+r()*2,1.16);flowers(i*2.6,6);
        gardens.stand('rail',-1.87,1.18+i*2.38,2.35,.94,1.55);
      }
      for(const [x,z] of boxes){this.card('crate',x,0,z,1.23,1.22);contact(x,z,1.7,1);}
    }else if(!market){
      if(page===1){
        cottage(-3.65,1,1.28,-.32);
        cottage(3.65,-1.44,1.22,.34,true);
        foliage(-5.12,.28,1.3);foliage(5.28,-1.6,1.32);
        gardens.stand('sign0',2.53,3.75,1.71,1.45,-.13);
        foliage(3.87,3.08,1.04);foliage(-4.9,6.36,1.1);
        flowers(3.61,3.95,4);flowers(-4.12,6.65,5);
        foliage(-3.67,7.46,1.04);foliage(4.17,8.47,1.22);
        flowers(2.96,6.97,4);flowers(-3.08,8.07,3);
        for(const d of [-1,1]){
          foliage(d*2.74,-4.94,1.15);
          flowers(d*2.76,-3.95,4);
          gardens.stand('rail',d*2.9,-5.61,2.36,.85,-d*.18);
        }
        gardens.stand('white',-3.64,2.86,.1,1.85,0,'#83391f');
        gardens.stand('white',-3.29,2.86,.73,.11,0,'#83391f',1.76);
      }
      for(let i=0;i<52;i++){
        const x=(i%2?1:-1)*(2.15+r()*7.35),z=r()*16-8;
        if(Math.abs(z)<1.2||Math.abs(Math.hypot(x,z)-5.6)<1.3)continue;
        flowers(x,z,1+Math.floor(r()*3));
      }
    }
    add(homes.mesh(paper));add(gardens.mesh(paper));add(shade.mesh(this.shadow));
    // 近景纸景的折边不与可走动角色争夺深度。
    this.paper.polygonOffset=true;
    this.paper.polygonOffsetFactor=1;
    this.paper.polygonOffsetUnits=1;
    const lamp=(x,z,h=2.1)=>{
      const post=this.stand('lamp',x,z,h*.74,h);
      const glow=this.glow(x+h*.145,h*.484,z+.05,night?2.48:1.64,0xffa42d);
      this.lights.push({post,glow});
    };
    if(market){
      for(const d of [-1,1]){
        for(const z of [-7,-3.4,.7,5.8])lamp(d*7.83,z,2.58);
        const row=this.card('garland',d*4.03,0,-7.8,8.3,5.4);
        row.material.alphaTest=.015;row.material.transparent=true;row.material.depthWrite=false;
      }
      this.moon=this.card('moon',-2.5,3,-10.3,4,4);
      this.moonGlow=this.glow(-2.5,5,-10.4,8,0xffad60);
      lamp(-3.62,-6.64,2.53);
    }else{
      for(const d of [-1,1])for(const i of [-1,1])lamp(d*8.7,i*5.8);
      if(page===1)lamp(-2.89,2.85,1.96);
      lamp(center.x-.46,center.z,2.33);
    }
    this.dim(g,0);
    this.goal=this.ring('#fff2a8',.92);this.boundary=this.ring('#ff7358',.976);this.wave=this.ring('#fa6947',.971);
    const rimLight=this.ring('#ffd982',.991);
    rimLight.rotation.x=0;rimLight.position.set(0,0,.012);
    this.wave.add(rimLight);
    const echo=this.ring('#b35276',.991);
    echo.rotation.x=0;echo.position.set(0,0,.01);echo.scale.setScalar(.931);
    this.wave.add(echo);
    this.pointer=this.basic(P.cone4,'#ffac20',0,1,0,.53,.57,.53);
    this.pointer.material.depthTest=false;this.pointer.renderOrder=5;
    this.pointer.add(this.glow(0,0,0,2,0xffb62c));
    this.goal.visible=this.pointer.visible=this.boundary.visible=this.wave.visible=false;
    this.spirit=this.card('spirit',0,1.7,0,.8,1.05);
    this.spirit.add(this.glow(0,.54,0,2.65,0x63deff));this.spirit.visible=false;
    this.ink=new InkCast(this);
    this.fox=this.card('fox',0,0,0,1.43,1.43);this.fox.visible=!!page;
    if(market){
      this.mother=this.hero=this.card('mother',0,0,0,2.17,2.23);
      this.handLamp=this.glow(.68,.97,.04,1.28,0xffab3a);
      this.mother.add(this.handLamp);
    }else{
      this.hero=this.card('boy',0,0,0,1.92,1.92);
      this.back=this.card('back',0,0,0,1.92,1.92);
      this.back.visible=false;
    }
    // 玩家在纸屋和密集墨怪之间始终可见。
    for(const o of [this.hero,this.back])if(o){
      o.material.depthTest=false;o.material.depthWrite=false;o.renderOrder=4;
    }
  }
  stand(key,x,z,w,h){
    const cards=new Cards(this.uv);cards.stand(key,0,0,w,h);
    const obj=cards.mesh(this.paper.clone());
    obj.position.set(x,0,z);this.root.add(obj);
    return obj;
  }
  card(key,x,y,z,w,h){
    const cut=cutout(this.maps,key,w,h);
    if(!cut&&!this.maps.has(key))this.maps.set(key,illustration(key));
    const mat=cut?.material??new T.MeshBasicMaterial({map:this.maps.get(key),alphaTest:.35,side:T.DoubleSide});
    const obj=new T.Mesh(cut?.geometry??new T.PlaneGeometry(w,h).translate(0,h/2,0),mat);
    obj.position.set(x,y,z);this.root.add(obj);
    if(!['garland','moon','sky'].includes(key))this.tilted.push(obj);
    return obj;
  }
  glow(x,y,z,size,color){
    const glow=new T.Sprite(new T.SpriteMaterial({map:this.glowMap,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    glow.scale.setScalar(size);glow.position.set(x,y,z);this.root.add(glow);return glow;
  }
  dim(g,f){
    const night=this.night;
    g.sun.intensity=(night?1.74:2.1)*(1-.85*f);
    g.hemi.intensity=(night?1.92:1.72)*(1-.67*f);
    g.lamp.intensity=(night?3:.35)*(1-f);
    this.paper.color.set(night?'#aba0d6':'#fff4dd').multiplyScalar(1-.86*f);
    this.floor.material.color.setScalar(1-.91*f);
    this.lights.forEach(({post,glow},i)=>{
      const lit=i>=Math.floor(f*this.lights.length);
      post.material.color.set(lit?'#ffffff':'#4a476c');glow.visible=lit;
    });
  }
  pose(g,angle=.44){
    for(const o of this.tilted)o.rotation.x=-angle;
    const p=g.player;
    for(const {x,z,mesh} of this.nearHomes){
      const distance=Math.hypot(x-p.x,z-p.z-.45);
      const opacity=g.story.talk?1:.12+.88*T.MathUtils.smoothstep(distance,1.3,2.74);
      setCardOpacity(mesh,this.paper,opacity);
    }
    const talk=g.story.talk;
    const face=p.moving?p.rot:p.attackT>0?p.aim:p.rot;
    const reverse=this.back&&!talk&&Math.cos(face)<-.48;
    this.hero.visible=!reverse;
    if(this.back)this.back.visible=!!reverse;
    const actor=reverse?this.back:this.hero;
    actor.position.copy(g.playerGroup.position);
    actor.rotation.x=-angle*1.4;
    if(talk){
      actor.rotation.z=Math.sin(talk.t*2.2)*.016;
      actor.scale.x=this.back?-1:1;
    }else{
      if(Math.abs(Math.sin(face))>.14)actor.scale.x=Math.sin(face)<0?-1:1;
      actor.rotation.z=g.roll?g.roll.t*21.67*(g.roll.x<0?1:-1):
        (p.moving?Math.sin(p.bob)*.079:0)-actor.scale.x*Math.sin(Math.max(0,p.attackT)*9.82)*.075;
      actor.material.color.setScalar(p.inv>0?1.1+.13*Math.sin(p.inv*22):1);
    }
    if(this.handLamp)this.handLamp.material.opacity=.35+.13*Math.sin(g.time*5);
    this.fox.rotation.x=-angle;
    this.fox.scale.x=p.x>this.fox.position.x?-1:1;
    this.fox.rotation.z=Math.sin(g.time*5)*.046;
    if(talk){
      if(!this.shade){
        const marks=new Cards(this.uv);
        const at=(x,z,w)=>marks.flat('shade',x,.035,z,w,w*.48,this.night?'#100823':'#68360c');
        at(actor.position.x,actor.position.z,1.92);
        if(this.back){at(-1.19,4.27,1.4);at(1.56,4.98,1.32);}
        this.shade=marks.mesh(this.shadow);
        this.root.add(this.shade);
      }
    }else if(this.shade)this.shade.visible=false;
  }
  basic(geo,color,x,y,z,w,h,d){
    const o=new T.Mesh(geo,new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    o.position.set(x,y,z);o.scale.set(w,h,d);this.root.add(o);return o;
  }
  ring(color,inner){
    const o=this.basic(new T.RingGeometry(inner,1,64),color,0,.05,0,1,1,1);
    o.rotation.x=-Math.PI/2;return o;
  }
  mark(i,e){
    const o=this.marks[i]??=this.basic(P.ico,gold,0,0,0,.29,.47,.29);
    o.visible=true;o.position.set(e.x,e.leader?3:e.y+1.65,e.z);
  }
  person(x,z,child=false){
    return this.card(typeof child==='string'?child:child?'child':'son',x,0,z,child===true?1.23:1.73,child===true?1.36:1.87);
  }
  monster(shadow){
    const w=shadow?4.9:3.9;
    const body=this.card(shadow?'shadow':'beast',0,0,0,w,w);
    if(shadow){
      this.core=this.glow(0,w*.435,.04,1,0xff9a28);
      body.add(this.core);
      return body;
    }
    this.core=this.card('flame',0,w*.144,.04,.96,1.33);
    body.add(this.core);
    this.core.add(this.glow(0,.5,.04,1.9,0xff9238));
    this.core.rotation.x=0;this.tilted.splice(this.tilted.indexOf(this.core),1);
    return body;
  }
  dispose(){
    this.root.removeFromParent();
    for(const map of this.maps.values())map.dispose();
    this.floor.material.map.dispose();
    const materials=new Set(),geometries=new Set();
    this.root.traverse(o=>{
      if(o.isMesh&&!Object.values(P).includes(o.geometry))geometries.add(o.geometry);
      if(o.isInstancedMesh)o.dispose();
      if(o.material)materials.add(o.material);
    });
    for(const geo of geometries)geo.dispose();
    for(const mat of materials)mat.dispose();
  }
}
