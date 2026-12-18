import * as T from 'three';

// 余辉和纸屑在同一个透明批次，翻滚残像直接采样原纸偶，不复制屏幕纹理。
const halo=0,streak=1,chip=2,arc=3,echo=4;
const styles={
  // 世界半径、余辉寿命、底色、高光、飞纸数
  light:[3.55,.58,0xff6524,0xffdf71,16],
  boss:[2.72,.55,0x963bff,0xffbea1,10],
  break:[2.16,.52,0xff6e33,0xffec94,14],
  crane:[1.54,.39,0x19c3bf,0xcafffc,8],
  crit:[1.03,.26,0xff8c2a,0xfff0a1,5],
  hurt:[1.18,.32,0xf53822,0xffb780,6],
  roll:[.91,.48,0xf38124,0xffe99b,4]
};
const vertexShader=`
  attribute vec4 pigment;
  attribute float shape;
  varying vec4 ink;
  varying vec2 local;
  varying float kind;
  void main(){
    ink=pigment;local=uv;kind=shape;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader=`
  uniform sampler2D reel;
  varying vec4 ink;
  varying vec2 local;
  varying float kind;
  void main(){
    vec4 c=ink;
    if(kind<.5){
      float f=max(0.,1.-dot(local,local));
      c.a*=f*f*f;
    }else if(kind>3.5){
      vec4 source=texture2D(reel,local);
      c.rgb=mix(c.rgb*(.42+.62*source.r),source.rgb,.46);
      c.a*=source.a;
    }else{
      // 两端收尖的折痕。曲线按宽度抗锯齿，窄屏上的短线不会忽明忽暗。
      float x=local.x,y=local.y,edge;
      if(kind<1.5){
        edge=abs(y)-min((1.-x)*3.2,(1.+x)*.49);
      }else if(kind<2.5){
        edge=abs(x)+abs(y)-1.;
        if(y>.18*x)c.rgb*=.56;
      }else{
        float k=1.-x*x;
        edge=abs(y+.54-1.4*k)-.195*k;
      }
      float aa=max(.015,.65*fwidth(edge));
      c.a*=1.-smoothstep(-aa,aa,edge);
    }
    gl_FragColor=c;
    #include <colorspace_fragment>
  }`;

const {sin,cos,PI}=Math,color=new T.Color(),point=new T.Vector3();
const corners=[2,3,1,0];
export class Afterglow{
  constructor(stage){
    this.stage=stage;
    this.low=!!window.__PT_LOW_END__;
    this.max=this.low?44:90;
    this.events=[];
    this.copies=[];
    const geo=new T.BufferGeometry(),indices=[];
    for(let i=0;i<this.max*4;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3);
    geo.setIndex(indices);
    const attribute=(name,size)=>{
      const a=new T.BufferAttribute(new Float32Array(this.max*4*size),size);
      geo.setAttribute(name,a.setUsage(T.DynamicDrawUsage));return a;
    };
    this.pos=attribute('position',3);this.uv=attribute('uv',2);
    this.tint=attribute('pigment',4);this.shape=attribute('shape',1);
    this.reel={value:null};
    const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{reel:this.reel},
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
    this.mesh=new T.Mesh(geo,mat);
    this.mesh.frustumCulled=false;this.mesh.renderOrder=11;
    stage.root.add(this.mesh);this.clear();
  }
  clear(){
    this.events.length=this.copies.length=this.count=0;
    this.reel.value=null;
    this.mesh.visible=false;this.mesh.geometry.setDrawRange(0,0);
  }
  pulse(kind,x,y,z,dx=0,dz=0){
    // 同帧一组散射只留一个暴击余光，避免叠成白斑。
    if(kind==='crit'&&this.events.some(a=>a.kind===kind&&a.age<.16))return;
    if(this.events.length>=6)this.events.shift();
    const centre=kind==='break'||kind==='boss'?1.18:kind==='light'?.83:kind==='roll'?.23:.64;
    this.events.push({kind,x,y:Math.max(centre,y),z,angle:Math.atan2(-dz,dx),age:0});
  }
  quad(kind,x,y,z,w,h,a,tint,alpha,copy){
    if(alpha<.012||this.count===this.max)return;
    const c=this.cam,co=cos(a),si=sin(a),start=this.count++*4;
    color.setHex(tint);
    for(let i=0;i<4;i++){
      const j=start+i,k=corners[i];
      if(copy){
        point.fromBufferAttribute(copy.position,k).applyMatrix4(copy.matrix);
        this.pos.setXYZ(j,point.x,point.y,point.z);
        this.uv.setXY(j,copy.uv[2*k],copy.uv[2*k+1]);
      }else{
        const u=k%2?1:-1,v=k<2?1:-1;
        const r=(co*u*w-si*v*h)*.5,s=(si*u*w+co*v*h)*.5;
        this.pos.setXYZ(j,x+c[0]*r+c[4]*s,y+c[1]*r+c[5]*s,z+c[2]*r+c[6]*s);
        this.uv.setXY(j,u,v);
      }
      this.shape.setX(j,kind);this.tint.setXYZW(j,color.r,color.g,color.b,alpha);
    }
  }
  // 残像锁定在出发点和实际经过的位置。撞到树或村界原地翻滚时不向墙内延伸。
  trail(g,dt){
    const p=g.player;
    if(g.roll){
      const last=this.copies[this.copies.length-1];
      if(!last||Math.hypot(p.x-last.x,p.z-last.z)>(this.low?.88:.59)){
        const o=this.stage.motion.card;
        if(o){
          if(this.reel.value!==o.material.map)this.copies.length=0;
          this.reel.value=o.material.map;
          o.updateMatrix();
          const {position,uv}=o.geometry.attributes;
          this.copies.push({x:p.x,z:p.z,matrix:o.matrix.clone(),position,uv:uv.array.slice(),age:0});
        }
      }
    }
    for(const o of this.copies){
      const k=(1-o.age/.24)*Math.min(1,Math.hypot(o.x-p.x,o.z-p.z)*2);
      this.quad(echo,0,0,0,0,0,0,0xff7226,.76*k**1.16,o);
      o.age+=dt;
    }
    while(this.copies[0]?.age>=.24)this.copies.shift();
  }
  burst(e,g){
    const {kind,x,y,z,angle:a}=e,[r,duration,base,hot,n]=styles[kind];
    const t=e.age/duration,fade=1-t,out=1-fade*fade;
    const roll=kind==='roll',fan=kind==='crane'||kind==='crit'||roll;
    const diameter=r*(1.12+out);
    this.quad(halo,x,y,z,diameter,diameter,0,base,(g.reducedMotion?.26:.47)*fade*fade);
    if(g.reducedMotion)return;
    if(roll&&!g.roll){
      // 落脚时的弧光停留在实际落点，角色可继续移动。
      const q=e.land??={x:g.player.x,z:g.player.z,t:e.age};
      const k=(e.age-q.t)/(duration-q.t);
      this.quad(arc,q.x,.16,q.z+.16,1.2+k,.35,PI,hot,.95*(1-k));
    }else if(!roll){
      this.quad(halo,x,y,z,r*1.22,r*1.22,0,hot,.56*fade**3);
      const size=r*(.66+out);
      for(const side of [-1,1]){
        const b=a+side*(fan?1.48:1.06+t*.93),d=size*.51;
        this.quad(arc,x+cos(b)*d,y+sin(b)*d*this.cam[5],z+sin(b)*d*this.cam[6],
          size*1.45,r*.44,b-PI*.5,hot,.92*fade**2);
      }
    }
    const count=this.low?Math.ceil(n/2):n;
    for(let i=0;i<count;i++){
      const flick=i%2===0;
      const b=a+(fan?((i+.5)/count-.5)*2.72+(roll?PI:0):i*2*PI/count)+.18*sin(i*7);
      const d=r*(.17+out*(.86+.28*sin(i*5.3)));
      const height=sin(b)*d+(flick?0:r*(.35*sin(t*PI)-.27*t*t));
      const length=r*(flick?.93*fade:.21*(.65+.35*Math.abs(cos(i+t*9))));
      this.quad(flick?streak:chip,x+cos(b)*d,y+height*this.cam[5],z+height*this.cam[6],
        length,r*(flick?.052:.108),flick?b:b+5*t,i%3?hot:base,fade*.97);
    }
  }
  update(g,dt){
    if(!this.events.length&&!this.copies.length&&!this.mesh.visible)return;
    this.cam=g.camera.matrixWorld.elements;this.count=0;
    if(!g.reducedMotion)this.trail(g,dt);
    else this.copies.length=0;
    for(let i=this.events.length-1;i>=0;i--){
      const e=this.events[i];
      this.burst(e,g);
      if((e.age+=dt)>=styles[e.kind][1])this.events.splice(i,1);
    }
    this.mesh.visible=this.count>0;
    this.mesh.geometry.setDrawRange(0,this.count*6);
    if(this.count)for(const attr of [this.pos,this.uv,this.tint,this.shape]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,this.count*4*attr.itemSize);attr.needsUpdate=true;
    }
  }
}
