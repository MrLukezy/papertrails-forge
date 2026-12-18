// 用一张 512 图集、一个动态网格绘制拖尾、印圈、暴击、飘字和飞花。
import * as THREE from 'three';
import { TAU, rng } from './util.js';
const LIGHT=10, FLASH=11, ARC=12, RING=13, LEAF=14, TAIL=15, GLYPH=16, WING=17, BADGE=18, LETTER=19, DROP=20, STAIN=21, BOLT=22, COMET=23;
const white=0xffffff, amber=0xffcf55, frost=0x78eaff, mint=0x79ffdc, vermilion=0xff6941;
const color=new THREE.Color();
const quadX=[-.5,.5,.5,-.5],quadY=[-.5,-.5,.5,.5];

function makeAtlas() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  const path=(...pairs)=>{
    c.beginPath();c.moveTo(pairs[0],pairs[1]);
    for(let i=2;i<pairs.length;i+=2)c.lineTo(pairs[i],pairs[i+1]);
    c.closePath();c.fill();
  };
  for(let k=0;k<=COMET;k++){
    c.save();
    // 两个全屏印圈独占图集下半部，每个 256 × 256。
    if(k===GLYPH || k===RING) {
      c.translate(k===RING?128:384,384);
      c.scale(4,4);
    } else c.translate((k%8)*64+32,Math.floor(k/8)*64+32);
    c.fillStyle=c.strokeStyle='white';
    if(k<10){
      c.font='bold 48px Georgia, serif'; c.textAlign='center'; c.textBaseline='middle';
      c.lineWidth=8; c.strokeStyle='#502a25'; c.lineJoin='round';
      c.strokeText(String(k),0,0);c.fillText(String(k),0,0);
    } else if(k===LIGHT){
      const g=c.createRadialGradient(0,0,0,0,0,31);
      g.addColorStop(0,'white');g.addColorStop(.25,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');
      c.fillStyle=g;c.fillRect(-32,-32,64,64);
    } else if(k===FLASH){
      path(0,-31,4,-5,28,0,4,4,0,31,-4,4,-28,0,-4,-5);
      c.rotate(.7);c.scale(.47,.47);path(0,-31,4,-5,28,0,4,4,0,31,-4,4,-28,0,-4,-5);
    } else if(k===ARC) {
      c.beginPath(); c.moveTo(-30,-16); c.quadraticCurveTo(0,18,30,-16); c.quadraticCurveTo(-3,33,-30,-16);c.fill();
    } else if(k===RING || k===GLYPH) {
      c.lineWidth=k===GLYPH ? 1.08 : 1.35; c.beginPath();c.arc(0,0,28,0,TAU);c.stroke();
      if(k===GLYPH){
        c.lineWidth=.65;c.beginPath();c.arc(0,0,23,0,TAU);c.stroke();
        for(let i=0;i<8;i++) {
          c.rotate(TAU/8);path(0,31,-2.5,25,0,22,2.5,25);
          c.beginPath();c.moveTo(-15,15);c.lineTo(0,22);c.lineTo(15,15);c.stroke();
        }
      }
    } else if(k===LEAF) {
      path(-16,26,-10,-7,20,-25,13,8);
      c.fillStyle='#bcd7ce';path(-16,26,20,-25,13,8);
    } else if(k===TAIL){
      const g=c.createLinearGradient(-31,0,31,0);
      g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,'white');c.fillStyle=g;
      path(-31,0,24,-13,31,0,24,13);
    } else if(k===WING){
      path(-31,-10,-7,-2,0,-15,6,-2,31,-10,14,9,0,15,-13,9);
      c.fillStyle='#d8b766';path(-31,-10,0,15,-13,9);path(31,-10,0,15,14,9);
    } else if(k===LETTER) {
      c.fillStyle='#8d4b22';c.fillRect(-29,-19,58,42);
      c.fillStyle='#fff4cc';c.fillRect(-27,-18,54,37);
      c.fillStyle='#dfae62';path(-27,19,0,-4,27,19);
      c.fillStyle='#fffbe2';path(-28,-19,0,4,28,-19);
      c.fillStyle='#d84c29';c.beginPath();c.arc(0,3,6,0,TAU);c.fill();
    } else if(k===DROP){
      c.fillStyle='rgba(255,255,255,.87)';
      path(0,30,-5,15,0,-31,4,15);
    } else if(k===STAIN){
      path(-24,4,-14,-7,-27,-17,-8,-12,1,-19,8,-10,24,-14,15,-3,28,6,12,8,16,19,0,13,-13,20,-11,10);
      for(const [x,y,r] of [[-24,13,3],[-15,-22,2],[19,-21,4],[25,16,2]]){
        c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
      }
    } else if(k===BOLT){
      path(4,-30,-18,4,-3,4,-10,30,20,-6,4,-6,16,-30);
    } else if(k===COMET){
      for(let j=0;j<4;j++){path(0,-31,8,0,-8,0);c.rotate(Math.PI/2);}
      c.fillStyle='#fff5bd';path(-14,-14,14,14,-14,14,14,-14);
    } else if(k===BADGE) {
      c.font='bold 42px serif'; c.textAlign='center';c.textBaseline='middle';
      c.strokeStyle='#711e0b';c.lineWidth=6;c.strokeText('暴',0,0);c.fillText('暴',0,0);
    }
    c.restore();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.minFilter=THREE.LinearFilter;
  map.generateMipmaps=false;
  return map;
}

export class InkFX {
  constructor(scene,low) {
    this.limit=low?110:185;
    this.max=low?45:79;
    this.items=[]; this.free=[];
    for(let i=0;i<this.max;i++)this.free.push({});
    this.geo=new THREE.BufferGeometry();
    const attr=(name,n)=>{
      const a=new THREE.BufferAttribute(new Float32Array(this.limit*4*n),n);
      a.setUsage(THREE.DynamicDrawUsage);this.geo.setAttribute(name,a);return a;
    };
    this.pos=attr('position',3); this.uv=attr('uv',2); this.col=attr('color',4);
    const indices=[];
    for(let i=0;i<this.limit*4;i+=4) indices.push(i,i+1,i+2,i,i+2,i+3);
    this.geo.setIndex(indices);
    this.geo.setDrawRange(0,0);
    const material=new THREE.MeshBasicMaterial({map:makeAtlas(),vertexColors:true,transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,fog:false});
    material.forceSinglePass=true;
    const mesh=new THREE.Mesh(this.geo,material);
    mesh.frustumCulled=false;
    mesh.renderOrder=12;
    scene.add(mesh);
    this.rand=rng(19831);
    this.motes=Array.from({length:low?16:32},()=>({x:this.rand()*18,z:this.rand()*23,y:this.rand()*2.8,a:this.rand()*TAU}));
  }
  clear() {
    while(this.items.length) this.free.push(this.items.pop());
    this.geo.setDrawRange(0,0);
  }
  add(k,x,y,z,size,end,tint,duration,rot=0,flat=false,opacity=1) {
    const p=this.free.pop();
    if(!p)return;
    Object.assign(p,{k,x,y,z,size,end,tint,duration,rot,flat,opacity,age:0,vx:0,vy:0,vz:0,spin:0});
    this.items.push(p);
    return p;
  }
  stain(x,z){
    this.add(STAIN,x,.21,z,1.18,2.25,0x302643,.88,x+z,true,.94);
  }
  pulse(x,z,r,tint){
    this.add(RING,x,.18,z,.54,r*2.28,tint,.34,0,true,.95);
    this.add(LIGHT,x,.46,z,1.21,r*1.82,tint,.28,0,false,.88);
  }
  wave(x,z,r,tint=amber) {
    this.add(RING,x,.18,z,.8,r*2.3,tint,.41,0,true,.95);
    this.add(GLYPH,x,.19,z,r*1.45,r*2.24,white,.64,0,true,.84);
    this.add(LIGHT,x,.32,z,1,r*2.2,tint,.36,0,true,.6);
  }
  seal(x,z,kind,radius,style) {
    const tint=style||(kind==='ice'?frost:kind==='fire'?vermilion:kind==='feather'?mint:amber);
    this.wave(x,z,radius,tint);
    this.add(FLASH,x,1,z,radius*.8,0,white,.32);
    const count=kind==='base'?5:10;
    for(let i=0;i<count;i++) {
      const a=TAU*i/count;
      const q=this.add(i%2?WING:LEAF,x,.64,z,1.25,.18,i%2?white:tint,.65,a);
      if(q){q.vx=Math.sin(a)*radius*1.5;q.vz=Math.cos(a)*radius*1.5;q.vy=1.8;q.spin=2.8;}
    }
  }
  // 选牌时展开短暂的流派纹样，无需给每个流派增加粒子系统。
  inscribe(p,path,id,n){
    const tint=path?.tint||amber;
    const icon=path?({飞羽:WING,朱砂:LEAF,霜灯:FLASH,震山:ARC,鸣雷:BOLT,星环:COMET})[path.name]:id==='luck'?FLASH:RING;
    const count=n===3||n===6?9:5;
    this.wave(p.x,p.z,count===9?2.45:1.52,tint);
    for(let i=0;i<count;i++){
      const a=TAU*i/count;
      const q=this.add(icon,p.x,.62,p.z,1,.2,tint,.68,a);
      if(q){q.vy=1.6;q.vx=Math.cos(a)*2.7;q.vz=Math.sin(a)*2.7;q.spin=2.1;}
    }
  }
  feathers(x,z,dx,dz,count){
    for(let i=0;i<count;i++){
      const side=i-(count-1)*.5;
      const f=this.add(WING,x,.71,z,.83,.19,mint,.33,side*.8);
      if(f){f.vx=dx*2-dz*side*4;f.vz=dz*2+dx*side*4;f.vy=2.5;}
    }
  }
  crack(x,z,dx,dz,push){
    const a=Math.atan2(dx,dz);
    this.add(ARC,x,.17,z,.55,2.1+push,0xffcf55,.24,a,true);
    this.add(FLASH,x,.9,z,.75,.11,0xffcf55,.2);
  }
  starHit(x,z,nova){
    this.add(COMET,x,.7,z,1.2,.2,0xffde89,.24,.55);
    if(nova)this.add(RING,x,.21,z,.44,3.56,0xff84ce,.34,0,true);
  }
  styleHit(e,st,dx,dz){
    const a=st.pathPoints,x=e.x,z=e.z;
    if(e.undying){
      this.add(FLASH,x,1.46,z,.54,.83,amber,.22,.83);
      return;
    }
    if(a[0])this.feathers(x,z,dx,dz,a[0]>=6?2:1);
    if(a[1]){
      const q=this.add(LEAF,x,.46,z,.76,.17,0xff6638,.37,-.6);
      if(q){q.vy=3.7;q.vx=dx;q.spin=2.4;}
    }
    if(a[2])this.add(FLASH,x,.84,z,.5,1.5,frost,.24,.83);
    if(a[3]&&st.push<=.8)this.add(ARC,x,.16,z,.44,1.76,0xffc34a,.23,Math.atan2(dx,dz),true);
    if(a[4])this.add(BOLT,x,1.24,z,.78,.25,0xe2b4ff,.23,-.19);
  }
  hit(e,n,critical,tint=amber) {
    if(n<=0||e.leader&&e.t<e.nextNumber)return;
    if(e.leader)e.nextNumber=e.t+.31;
    const y=(e.y||0)+(e.kind==='boss'?1.18:.61);
    const heavy=critical || n>65;
    this.add(FLASH,e.x,y,e.z,heavy?1.76:1.07,.12,white,.16,this.rand()*2);
    this.add(LIGHT,e.x,y,e.z,heavy?2.6:1.34,.22,tint,.18,0,false,.86);
    if(!e.dead && (e.floatT||0)>e.t && !critical) return;
    e.floatT=e.t+.19;
    const text=String(Math.round(n));
    const size=critical?.82:.64;
    const x=e.x+(this.rand()-.5)*.46;
    for(let i=critical?-1:0;i<text.length;i++){
      const p=this.add(i<0?BADGE:Number(text[i]),x+(i-(text.length-1)*.5)*size*.46,y+.59,e.z,size*1.21,size*.87,critical?0xffcf52:white,.48);
      if(p) p.vy=2.2;
    }
  }
  draw(k,x,y,z,w,h,tint,alpha,angle,flat) {
    if(this.count>=this.limit || alpha<=.01)return;
    const a=Math.cos(angle),b=Math.sin(angle);
    const c=this.cam;
    color.setHex(tint);
    const idx=this.count++*4;
    for(let i=0;i<4;i++){
      const u=quadX[i]*w,v=quadY[i]*h;
      const dx=a*u-b*v,dy=b*u+a*v;
      if(flat) this.pos.setXYZ(idx+i,x+dx,y,z-dy);
      else this.pos.setXYZ(idx+i,x+c[0]*dx+c[4]*dy,y+c[1]*dx+c[5]*dy,z+c[2]*dx+c[6]*dy);
      if(k===GLYPH || k===RING) this.uv.setXY(idx+i,(k===RING ? .25 : .75)+quadX[i]*.495,.25+quadY[i]*.495);
      else this.uv.setXY(idx+i,(k%8+.5+quadX[i]*.98)/8,1-(Math.floor(k/8)+.5-quadY[i]*.98)/8);
      this.col.setXYZW(idx+i,color.r,color.g,color.b,alpha);
    }
  }
  aura(p,size,tint){
    this.draw(LIGHT,p.x,p.y,p.z,size,size,tint,.7,0,false);
  }
  // 沿上一帧到这一帧的世界坐标铺一条收尖的带子，带宽始终面向镜头。
  ribbon(path,tint,width,alpha){
    if(path.length<2)return;
    const c=this.cam,n=path.length-1;
    let ax,ay,az;
    for(let i=0;i<=n;i++){
      const p=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(n,i+1)];
      const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z;
      const u=x*c[0]+y*c[1]+z*c[2],v=x*c[4]+y*c[5]+z*c[6];
      const f=1-i/n,scale=width*f/Math.max(.001,Math.hypot(u,v));
      const dx=(v*c[0]-u*c[4])*scale,dy=(v*c[1]-u*c[5])*scale,dz=(v*c[2]-u*c[6])*scale;
      if(i){
        if(this.count>=this.limit)return;
        const j=this.count*4,q=path[i-1];
        this.draw(LIGHT,0,0,0,1,1,tint,alpha*(.45+.55*f),0,false);
        this.pos.setXYZ(j,q.x+ax,q.y+ay,q.z+az);
        this.pos.setXYZ(j+1,q.x-ax,q.y-ay,q.z-az);
        this.pos.setXYZ(j+2,p.x-dx,p.y-dy,p.z-dz);
        this.pos.setXYZ(j+3,p.x+dx,p.y+dy,p.z+dz);
        // 取光斑横截面，接缝保持相同的明暗过渡。
        for(let k=0;k<4;k++)this.uv.setXY(j+k,(2.5+quadX[k]*.79)/8,.8125);
        if(i%3===0)this.draw(FLASH,p.x,p.y,p.z,width*.63,width*1.1,white,.85,0,false);
      }
      ax=dx;ay=dy;az=dz;
    }
  }
  // 与纸钉、飘字共享图集。近战时保留脚下净空，赤色圈指伤害，碧色光屑指拾光。
  lanternLight(g){
    const b=g.story,p=g.player,t=g.time;
    if(!b.page&&(!b.leader||b.routed))b.tide?.draw(this);
    b.duel?.draw(this);
    b.stage.skills.draw(this,g);
    const leader=b.leader;
    if(b.page&&leader&&!leader.dead&&!leader.resting){
      const k=Math.max(0,1-b.attack/1.1);
      const size=4.8+Math.sin(t*4)*.19;
      this.draw(GLYPH,leader.x,.135,leader.z,size,size,0xd589ff,.36+.46*k,-t*.47,true);
      if(k>0){
        for(let i=0;i<6;i++){
          const a=i*TAU/6+2.4*t,r=3.9-2.6*k;
          this.draw(COMET,leader.x+Math.cos(a)*r,.14+k,leader.z+Math.sin(a)*r,.42,.68,0xffc17d,k,a,false);
        }
      }
      if(b.ringT){
        const r=b.ringT*3.35;
        for(let i=0;i<12;i++){
          const a=i*TAU/12-t*.5;
          this.draw(FLASH,b.origin.x+Math.cos(a)*r,.21,b.origin.z+Math.sin(a)*r,.42,.63,0xffe4a7,.95,a,false);
        }
      }
    }
    if(!b.page){
      // 阿绫的金印随吸血回亮，靠灯簇点亮山道。
      const k=t%1,heal=b.t<b.healT;
      this.draw(GLYPH,p.x,.095,p.z,2.18,2.18,heal?mint:amber,.64,-t*.59,true);
      this.draw(LIGHT,p.x,.12,p.z,4.6,4.6,heal?mint:0xffab4b,.19+.1*Math.sin(Math.PI*k),0,true);
      for(const {post,glow} of b.stage.lights)if(glow.visible){
        const {x,z}=post.position;
        this.draw(LIGHT,x,.085,z,6,5.4,0xff934a,.38+.045*Math.sin(t*4+x),0,true);
      }
      return;
    }
    for(const h of b.pools){
      const f=1-h.left/h.life;
      const r=h.radius*(h.type==='moon'?f:1);
      if(h.type==='lob'){
        const x=h.fromX+(h.x-h.fromX)*f,z=h.fromZ+(h.z-h.fromZ)*f,y=.34+.47*(1-f)+1.75*Math.sin(f*Math.PI);
        this.draw(LIGHT,x,y,z,1.28,1.28,0xab56ff,.86,0,false);
        this.draw(STAIN,x,y,z,.72,.72,0x401341,1,t*6,false);
        this.draw(FLASH,x-.09,y+.11,z,.26,.28,0xffd8ff,1,t,false);
        this.draw(LIGHT,h.x,.12,h.z,r*2,r*2,0xcc3579,.42+f*.42,0,true);
      }else if(h.type==='burst'){
        this.draw(LIGHT,h.x,.1,h.z,r*2.4,r*2.4,0xff381a,.26+f*.54,0,true);
        this.draw(GLYPH,h.x,.121,h.z,r*2.24*f,r*2.24*f,0xffbd4c,.95,t*1.4,true);
      }else{
        const n=h.type==='moon'?9:5;
        for(let i=0;i<n;i++){
          const a=TAU*i/n+t;
          this.draw(FLASH,h.x+r*.89*Math.cos(a),.26,h.z+r*.89*Math.sin(a),.36,.51,0xffc3ff,.87,a,false);
        }
      }
    }
    if(b.pet.bolt&&b.pet.flame?.visible){
      const a=b.pet.bolt,e=a.target,k=Math.min(1,(a.t-.17)/.33);
      for(let i=1;i<=6;i++){
        const f=k-i*.055;if(f<0)break;
        this.draw(i%2?LIGHT:COMET,a.x+(e.x-a.x)*f,.65+.9*Math.sin(f*Math.PI),a.z+(e.z-a.z)*f,
          i%2?1.21:.3,i%2?1.21:.3,i%2?0xff944a:0xffdd81,1-i*.122,t*3,false);
      }
    }
    for(const drop of b.pickup.loot){
      const {x,y,z}=drop.o.position;
      this.draw(FLASH,x,y,z,.29,.54,0xc6fff7,.96,drop.t*3,false);
      const d=Math.hypot(x-p.x,z-p.z);
      if(drop.t>.48&&d>.4){
        const length=Math.min(1.32,drop.t*1.6);
        this.draw(TAIL,x+(x-p.x)*length*.5/d,y,z+(z-p.z)*length*.5/d,length,.34,0x5bffd9,.89,Math.atan2(z-p.z,p.x-x),true);
      }
    }
    if(g.roll){
      const a=Math.atan2(-g.roll.z,g.roll.x);
      for(const d of [-1,1]){
        const x=p.x-g.roll.x*.84+d*g.roll.z*.39,z=p.z-g.roll.z*.84-d*g.roll.x*.39;
        this.draw(TAIL,x,.38,z,1.78,.37,d<0?0xffc057:0xfff6b6,.84,a,true);
      }
    }
  }
  update(dt,g) {
    this.count=0;
    this.cam=g.camera.matrixWorld.elements;
    const t=g.time,p=g.player;
    const r=g.rogue, w=g.weather;
    if(g.story)this.lanternLight(g);
    const goal=r.goal;
    if(goal) {
      const local=g.world.local||r.stop;
      const f=local?.crane;
      if(f && f.step<3 && (f.x-p.x)**2+(f.z-p.z)**2<16**2) {
        const y=1.25+.22*Math.sin(t*4)+Math.sin(f.travel*Math.PI)*1.15;
        this.draw(GLYPH,f.x,.1,f.z,2.55,2.55,mint,.87,t*.68,true);
        this.draw(LIGHT,f.x,y,f.z,2.6,2.7,mint,.79,0,false);
        this.draw(WING,f.x,y,f.z,1.57,.95+.42*Math.sin(t*8),0x46ffdc,1,.13*Math.sin(t*3),false);
        this.draw(LETTER,f.x,y-.27,f.z,.62,.61,white,1,0,false);
      }
      const npc=local?.npc;
      if(npc && !npc.choice && (npc.x-p.x)**2+(npc.z-p.z)**2<15**2){
        this.draw(LETTER,npc.x,2.67+.16*Math.sin(3*t),npc.z,.97,.97,white,1,.06,false);
        this.draw(RING,npc.x,.12,npc.z,3.2,3.2,amber,.72,0,true);
      }
    }
    for(const e of g.enemies)if(e.rare!==undefined && !e.dead){
      this.draw(GLYPH,e.x,.14,e.z,2.6,2.6,amber,.82,t*.81,true);
      if(e.state==='wind') {
        this.draw(FLASH,e.x,1.7,e.z,1.26,1.27,vermilion,1,t,false);
        if(e.rare===0)for(let j=1;j<7;j++)this.draw(WING,e.x+e.ddx*j,.15,e.z+e.ddz*j,.82,.67,0xff5129,.92,e.rot+Math.PI,true);
        if(e.rare===2)this.draw(RING,e.tx,.16,e.tz,5.4,5.4,vermilion,1,0,true);
      }
    }
    for(const a of g.pools.list)if(a.kind==='seal' && a.age<1.05) {
      this.draw(GLYPH,a.x,.19,a.z,a.r*2.27,a.r*2.27,0xff6536,.98,-t*1.5,true);
      this.draw(RING,a.x,.21,a.z,a.r*a.age*2.16,a.r*a.age*2.16,white,.93,t,true);
    }
    const letter=!g.story&&g.rogue.guide;
    if(letter && Math.hypot(p.x-letter.x,p.z-letter.z)<16) {
      const y=.94+.17*Math.sin(4*t);
      this.draw(GLYPH,letter.x,.1,letter.z,2.8,2.8,white,.87,t*.67,true);
      this.draw(LIGHT,letter.x,y,letter.z,2.8,2.8,amber,.82,0,false);
      this.draw(LETTER,letter.x,y,letter.z,1.29,1.29,white,1,.09*Math.sin(t*3),false);
    }
    const boss=g.boss;
    if(boss?.state==='aim') {
      const f=1-boss.stateT/boss.wind;
      if(boss.move==='leap'||boss.move==='blink'){
        for(let j=0;j<6;j++){
          const a=t*1.9+j*TAU/6;
          const d=boss.radius*(1.24-.28*f);
          this.draw(FLASH,boss.tx+Math.sin(a)*d,.21,boss.tz+Math.cos(a)*d,.55,.55,white,.96,a,false);
        }
      }
      const glow=1+f*.8;
      this.draw(LIGHT,boss.x,boss.y+1.8,boss.z,glow,glow,0xff6131,f*.75,0,false);
    }
    if(g.rogue.stats.ward && g.rogue.wardT<=0) this.draw(GLYPH,p.x,.15,p.z,2.2,2.2,frost,.87,t*.85,true);
    const dye=g.look?0xff82bd:amber;
    const st=r.stats,glow=st.glow;
    if(st.moons){
      const starRadius=st.orbitRadius,full=t<r.eclipseUntil,sz=full?.91:.68;
      const warm=full||g.story?.page===0;
      for(let i=0;i<st.moons;i++){
        const a=r.orbit+TAU*i/st.moons;
        const x=p.x+starRadius*Math.cos(a),z=p.z+starRadius*Math.sin(a);
        this.draw(LIGHT,x,.59,z,1.44,1.44,warm?amber:0xff52bc,.98,0,false);
        this.draw(COMET,x,.64,z,sz,sz,warm?white:0xffccec,1,t*4+a,false);
        this.draw(TAIL,p.x+starRadius*Math.cos(a-.33),.56,p.z+starRadius*Math.sin(a-.33),1.28,.35,warm?amber:0xff6dc4,.94,.33-a-Math.PI*.5,true);
      }
    }
    if(st.surge&&t<r.surgeUntil)this.draw(BOLT,p.x+.72,1.25,p.z,.64,.84,0xc697ff,.93,.2,false);
    if(st.picks)for(const e of g.enemies){
      if(e.dead||!e.inView)continue;
      const y=e.y+(e.kind==='boss'?2.44:e.den?2.6:1.17);
      if(e.stun>.07)for(let i=0;i<2;i++){
        const a=t*13+i*Math.PI;
        this.draw(COMET,e.x+.33*Math.cos(a),y,e.z+.23*Math.sin(a),.29,.29,amber,1,a,false);
      }
      if(e.embers>0)this.draw(LEAF,e.x,y-.58,e.z,.55,.93+.19*Math.sin(18*t),vermilion,.99,-.37,false);
      if(t<e.markUntil)this.draw(COMET,e.x,y+.31,e.z,.56,.56,0xff83d2,.99,t,false);
    }
    if(glow>=2 && g.look){
      const petal=g.look===1;
      const sparks=glow===3?(g.quality?6:3):2;
      for(let j=0;j<sparks;j++){
        const a=TAU*j/sparks+t*1.95,d=.68+.21*Math.sin(t*2+j);
        this.draw(petal?LEAF:FLASH,p.x+d*Math.cos(a),.57+.33*Math.sin(a*2+t),p.z+d*Math.sin(a),.21,.31,dye,.88,a,false);
      }
    }
    if(glow){
      const size=.46+.36*glow;
      this.draw(LIGHT,p.x+.42*Math.cos(p.rot),.58,p.z-.42*Math.sin(p.rot),size,size,dye,.17+.18*glow+.09*Math.sin(t*5),0,false);
    }
    if(!g.story&&p.attackT>.09){
      const f=(.32-p.attackT)/.23;
      this.draw(ARC,p.x+Math.sin(p.aim)*.96,1,p.z+Math.cos(p.aim)*.96,2.35+f,1.85,glow?st.tint:0xffb765,1-f,Math.PI+p.aim,true);
    }
    for(let i=this.items.length-1;i>=0;i--){
      const it=this.items[i],f=(it.age+=dt)/it.duration;
      if(f>=1){
        this.free.push(it);
        this.items[i]=this.items[this.items.length-1];
        this.items.pop();
        continue;
      }
      const s=it.end+(it.size-it.end)*(1-f)**2;
      this.draw(it.k,it.x+it.vx*it.age,it.y+it.vy*it.age,it.z+it.vz*it.age,s,s,it.tint,it.opacity*Math.min(1,(1-f)*2.3),it.rot+it.spin*it.age,it.flat);
    }
    for(const s of g.shots.list) {
      if(!glow&&!s.crit&&!g.story)continue;
      const subtle=s.crit||s.feather?0:(s.stats.novice||0);
      const tail=g.story?Math.min(s.travel,s.crit?1.72:1.14+.1*glow-.71*subtle):s.crit?1.86:.49+.29*glow;
      const a=Math.atan2(-s.vz,s.vx);
      const tint=s.crit?amber:s.feather?mint:g.story&&!glow?0xffae44:s.stats.tint;
      if(g.story&&subtle<.65)this.draw(FLASH,s.x,s.y,s.z,.27,.27,0xfff2a9,.91,a,false);
      if(s.feather)this.draw(WING,s.x,s.y+.02,s.z,.88,.71,white,.94,a,true);
      this.draw(TAIL,s.x-Math.cos(a)*tail*.5,s.y,s.z+Math.sin(a)*tail*.5,tail,.44-.2*subtle,tint,.96-.38*subtle,a,true);
      if(subtle<.8)this.draw(LIGHT,s.x,s.y,s.z,.64,.64,tint,.74-.5*subtle,0,false);
    }
    // 天气最后提交，效果池接近满载时优先保留预警、角色和弹道。
    const rain=w.rain, snow=w.kind===3, dust=w.kind===2, petal=w.kind===4;
    const num=Math.ceil(this.motes.length*(g.quality===0?.75:1));
    for(let i=0;i<num;i++){
      const m=this.motes[i];
      const x=(m.x+t*(rain?2.3:dust?3.4:.8)+Math.sin(t+m.a)*.47-p.x)%18;
      const z=(m.z+t*.58-p.z)%23;
      const dx=(x+18)%18-9,dz=(z+23)%23-13;
      const y=rain||snow?((m.y*3-t*(rain?13:1.31))%7+7)%7:m.y+.45*Math.sin(t+m.a)+.52;
      const a=(.54+.36*Math.sin(t*2.5+m.a))*Math.min(1,9-Math.abs(dx),10-dz,dz+13)*w.strength;
      const size=.105+.11*m.y;
      const k=rain?DROP:dust?TAIL:petal?LEAF:snow?LIGHT:m.a>3?LEAF:FLASH;
      if(rain && y<1.5 && g.quality)this.draw(RING,p.x+dx,.15,p.z+dz,.56,.56,white,a*.82,0,true);
      this.draw(k,p.x+dx,y,p.z+dz,rain?.16:dust?1.75:size,rain?(w.storm?1.67:1.1):dust?.13:size,
        snow||rain?white:petal?0xffbbdc:w.dusk?0x81ffb3:0xffeca1,a,rain?.16+w.wind*.18:dust?.12:t+m.a,false);
    }
    this.geo.setDrawRange(0,this.count*6);
    for (const a of [this.pos,this.col,this.uv]) {
      a.clearUpdateRanges();a.addUpdateRange(0,this.count*4*a.itemSize);a.needsUpdate=true;
    }
  }
}
