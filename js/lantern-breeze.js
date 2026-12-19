import * as T from 'three';
import {rng} from './util.js';
import {print} from './lantern-print.js';

// 两片树纸、果梗和地上投影共用风向及相位。松树只摇梢，不结柿子。
const {sin,cos,PI}=Math;
const bend=(t,phase)=>.55+.78*sin(t*1.83+phase)+.31*sin(t*3.7+phase);
const wrap=(x,base,d)=>x-Math.floor((x-base)/d)*d;
export function canopyWind(material,wind){
  const prev=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{
    prev.call(material,shader);
    shader.uniforms.windState=wind;
    shader.vertexShader='attribute vec2 bough;uniform vec2 windState;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float t=windState.x;
        transformed.x+=windState.y*bough.y*(.55+.78*sin(t*1.83+bough.x)+.31*sin(t*3.7+bough.x));`);
  };
  material.customProgramCacheKey=()=>material.transparent?'bough-shadow':'bough-paper';
}

function woodcuts(){
  return print(({c,at,oval,poly,line,stroke,dot})=>{
    const tile=(i,draw)=>at(i%4*64,(i>>2)*64,1,draw);
    // 柿子、金果、两张方向不同的狗尾草。
    for(let k=0;k<2;k++){
      tile(k,()=>{
        line('#653423',4,33,3,32,27);
        oval(32,39,21,18,'#812f1c');
        oval(32,38,18,16,k?'#e68619':'#cd3515');
        oval(30,34,16,11,k?'#ffda53':'#ff7120');
        poly('#375338',7,16,23,14,32,21,42,14,58,20,43,26,33,23,21,27);
        poly('#93a132',10,17,23,14,29,21);
        oval(24,33,5,3,'#fff5ac');dot(32,31,1.6,'#ffe491');
      });
      tile(2+k,()=>{
        oval(32,58,29,4,'#57281240');
        for(let i=-2;i<=2;i++){
          const x=32+i*4,y=9+i*i*6;
          const u=32+i*13+(k?-4:3);
          poly('#4c5327',x-3,59,x-5,y+13,u,y,x+5,y+15,x+4,59);
          poly(k?'#92a134':'#c3b045',x,57,u,y,x+5,y+15,x+4,57);
        }
        if(k)for(let i=0;i<2;i++){
          line('#605426',2,35,58,38+i*7,23-i*8);
          oval(40+i*7,18-i*8,4,7,'#fff0a6');
        }
      });
      tile(4+k,()=>{
        line('#873d20',3,4,33,20,32);
        poly(k?'#ffbb2d':'#e84d1a',12,33,18,18,36,14,59,31,37,49,22,47);
        stroke('#a94823',2);
        poly(k?'#eda225':'#b72e1c',13,33,57,31,37,48,22,46);
        line('#ffe190',2,12,33,44,31);
      });
    }
    // 纸燕的背、翼分版。翼根在 y=62，伸展时露出米白色飞羽。
    tile(6,()=>{
      poly('#243040',4,15,28,25,43,21,53,32,40,43,27,39,4,51,16,32);
      poly('#436275',14,25,40,23,44,33,28,32);
      poly('#ff9935',49,28,62,32,49,36);
      dot(45,32,10,'#212e39');dot(49,28,2.7,'#fff5c7');
      poly('#e15324',37,34,50,39,42,43,32,40);
    });
    tile(7,()=>{
      poly('#1e2b3a',3,4,36,16,51,38,51,62,21,62,19,46,15,32,17,32);
      poly('#3d5b69',36,16,51,38,51,59,39,51);
      poly('#fff3d0',14,23,40,35,44,46,20,35);
    });
    tile(8,()=>oval(32,32,27,19,'#4720184a'));
    tile(9,()=>{
      c.beginPath();c.moveTo(2,47);c.bezierCurveTo(24,57,53,2,62,21);
      c.bezierCurveTo(51,6,26,63,2,47);c.fillStyle='#fffbda8a';c.fill();
    });
    tile(10,()=>{
      // 远处留一层淡淡的云纸，云脚用两根细线收住。
      c.fillStyle='#fff9dd71';c.beginPath();c.moveTo(2,44);
      c.bezierCurveTo(7,29,16,31,19,34);
      c.bezierCurveTo(21,7,38,6,40,28);
      c.bezierCurveTo(49,16,58,29,59,44);c.fill();
      line('#fffada8c',1.7,7,48,44,48);line('#ffefc5ad',1.3,31,52,55,52);
    });
  },256);
}

// 局部活动纸片用一个动态网格，位置和 UV 缓冲复用。与关卡布局随机数完全分开。
export class FieldLife{
  constructor(stage,land){
    const noise=rng(land.id+615),geo=new T.BufferGeometry(),map=woodcuts();
    stage.maps.set('breeze',map);
    this.stage=stage;this.land=land;
    this.wind={value:new T.Vector2()};
    const attr=new T.BufferAttribute(new Float32Array(stage.garden.attributes.position.count*2),2);
    stage.garden.setAttribute('bough',attr);
    for(const tree of stage.boughs){
      const {x,z,w,h,angle,first}=tree;
      tree.phase=-x*.56+z*.31;
      for(let i=0;i<12;i++)attr.setXY(first+i,tree.phase,stage.garden.attributes.position.getY(first+i)*.032);
      if(tree.key==='pine'||noise()>.7)continue;
      tree.fruit=[];
      const side=noise()<.5?-1:1;
      for(let j=0,n=2+Math.floor(noise()*2);j<n;j++){
        const u=side*(j===1?-.23:j===0?.24:.088)*w;
        tree.fruit.push({x:x+cos(angle)*u,y:h*((j===2?.83:.63)+noise()*.083),
          z:z+sin(angle)*u+.075,d:w*(.165+noise()*.047),kind:tree.key==='maple'?1:0});
      }
    }
    this.grass=[];this.trees=[];
    this.leaves=Array.from({length:42},()=>({x:noise()*22,z:noise()*23,y:noise()*5,phase:noise()*PI*2}));
    this.limit=460;
    const index=[];
    for(let i=0;i<this.limit*4;i+=4)index.push(i,i+1,i+2,i+2,i+1,i+3);
    geo.setIndex(index);
    this.pos=new T.BufferAttribute(new Float32Array(this.limit*12),3).setUsage(T.DynamicDrawUsage);
    this.uv=new T.BufferAttribute(new Float32Array(this.limit*8),2).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position',this.pos);geo.setAttribute('uv',this.uv);
    this.mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true}));
    this.mesh.frustumCulled=false;stage.root.add(this.mesh);
  }
  // 只重采样跨过八步网格后看到的那片草地。随机数按地块固定，折返仍是同一簇。
  neighborhood(p){
    const cx=Math.round(p.x/8),cz=Math.round(p.z/8);
    if(cx===this.cx&&cz===this.cz)return;
    this.cx=cx;this.cz=cz;
    const l=this.land,s=this.stage;
    this.trees=s.boughs.filter(o=>o.fruit&&Math.abs(o.x-cx*8)<21&&Math.abs(o.z-cz*8)<25);
    this.grass.length=0;
    for(let i=cx-2;i<=cx+2;i++)for(let j=cz-3;j<=cz+2;j++){
      const r=rng(l.id+7919*i+3701*j);
      for(let k=0;k<10;k++){
        const x=(i+r()-.5)*8,z=(j+r()-.5)*8;
        const doorstep=z>7&&z<18&&Math.abs(x-24)<1.78;
        if(doorstep||s.overRoad(x,z,1.54)||l.gmRoad?.near(x,z,1.61)||Math.abs(l.riverAt(x)-z)<3.43||l.near(x,z)?.house)continue;
        const d=.34+r()*.42;
        this.grass.push({x,z,d,kind:k%2+2});
        if(r()<.6)this.grass.push({x:x+.41*d,z:z+.13,d:d*.65,kind:2});
      }
    }
  }
  // 左边缘向右的向量和底边向上的向量分别给出折纸在三维空间中的展开方向。
  quad(tile,x,y,z,dx,dy,dz,ux,uy,uz){
    if(this.n>=this.limit)return;
    const i=this.n++*4,a=this.pos,b=this.uv;
    const u=(tile%4)*.25,v=1-(tile>>2)*.25;
    a.setXYZ(i,x,y,z);a.setXYZ(i+1,x+dx,y+dy,z+dz);
    a.setXYZ(i+2,x+ux,y+uy,z+uz);a.setXYZ(i+3,x+dx+ux,y+dy+uy,z+dz+uz);
    b.setXY(i,u,v-.25);b.setXY(i+1,u+.25,v-.25);b.setXY(i+2,u,v);b.setXY(i+3,u+.25,v);
  }
  flock(p,t,cast){
    const pass=Math.floor(t/13),dir=pass%2?-1:1,u=t%13;
    if(u>8)return;
    if(this.pass!==pass){
      this.pass=pass;this.originX=p.x;this.originZ=p.z;
    }
    for(let i=0;i<3;i++){
      const x=this.originX+dir*(u*4.8-12.5-i*1.32),z=this.originZ-1.42+sin(u*.82+pass)*.72+[0,1.23,-1.26][i];
      const d=i===0 ? .85 : .72,w=dir*d,h=4.64+.27*cos(u*2+i);
      const flap=.81*sin(t*12+i*1.7)*(.52+.48*cos(t*2.32+i));
      this.quad(8,x+cast.elements[4]*h-d*.5,.047,z+cast.elements[6]*h+d*.22,d,0,0,0,0,-d*.44);
      for(const side of [-1,1]){
        this.quad(7,x-.26*w,h,z,.53*w,0,0,-.17*w,sin(flap)*d*.62,side*cos(flap)*d*.67);
      }
      this.quad(6,x-.51*w,h-.13*d,z+.28*d,w,0,0,0,.26*d,-.56*d);
    }
  }
  update(g,t,dark,rain,windy,busy){
    const m=this.mesh,p=g.player,still=g.reducedMotion;
    const strength=still?0:rain?1.42:windy?1.18:.87;
    this.wind.value.set(still?0:t,strength);
    m.visible=!g.story.talk;
    if(!m.visible)return;
    m.material.color.copy(this.stage.paper.color);
    if(still&&this.stillX===p.x&&this.stillZ===p.z)return;
    this.stillX=still?p.x:null;this.stillZ=still?p.z:null;
    this.neighborhood(p);this.n=0;
    for(const tree of this.trees){
      if(Math.abs(p.x-tree.x)>15||Math.abs(p.z-tree.z)>19)continue;
      const sway=strength*bend(t,tree.phase);
      for(const {x,y,z,d,kind} of tree.fruit){
        const a=strength*.28*sin(3*t+z)+.14*sway;
        this.quad(kind,x+y*.032*sway-d*.5+d*a,y-d,z+.08*d,d,0,0,-d*a,d,-.08*d);
      }
    }
    this.birds=!still&&!busy&&!rain&&dark<.55&&t%13<=8;
    if(this.birds)this.flock(p,t,this.stage.gardenCast.matrix);
    if(!still&&!rain){
      if(!busy&&dark<.55){
        for(let i=0;i<2;i++){
          const x=wrap(t*.71+14*i-5,p.x-18,29),z=p.z-5.64-i*.97;
          this.quad(10,x,4.25,z,4.46-i,0,0,0,1.26,-.52);
        }
      }
      const count=busy?8:window.__PT_LOW_END__?14:windy?42:26;
      for(let i=0;i<count;i++){
        const o=this.leaves[i],a=t*3.3+o.phase;
        const y=5-((t*.84+o.y)%5);
        const x=wrap(o.x+t*1.47,p.x-11,22)+.44*sin(a),z=wrap(o.z,p.z-14,23)+.71*cos(a*.61);
        const d=(.34+.13*sin(o.phase))*Math.min(1,y*3,(5-y)*3);
        this.quad(4+i%2,x,y,z,d*cos(a*.6),d*sin(a*.6),0,-.5*d*sin(a*.6),.5*d*cos(a*.6),-d*sin(a));
      }
      const u=(t+1)%7;
      if(!busy&&u<5.5){
        const x=p.x-13+4.7*u,z=p.z+3.85-.59*u;
        this.quad(9,x,.69,z,4.7,0,0,0,.93,-.96);
        this.quad(9,x+.8,.47,z+.2,2.86,0,0,0,.52,-.5);
      }
    }
    for(const {x,z,d,kind} of this.grass){
      if(Math.abs(x-p.x)>14||z<p.z-18||z>p.z+11)continue;
      const a=strength*bend(t,-x*.56+z*.31);
      this.quad(kind,x-.5*d,.015,z,d,0,0,.28*d*a,d*.73,-.27*d);
    }
    m.geometry.setDrawRange(0,this.n*6);
    this.pos.needsUpdate=this.uv.needsUpdate=true;
  }
}
