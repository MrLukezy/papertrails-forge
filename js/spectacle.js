import * as THREE from 'three';
import {TAU} from './util.js';

// 单一批次的立体纸晶。落点、冲刺和弹道全都读取当前战斗对象。
export const signatures=[
  ['裂地金箔',0xffa536],['月轮双翅',0xdb85ff],['孢雨',0xa4e756],['破空灯火',0x8feaff],
  ['花棘怒放',0xff6892],['苍牙追猎',0xffda83],['碧浪蛇行',0x46e3c7],['焰灯坠落',0xff591f],
  ['镜雪冰锥',0x8bdbff],['墨蚀归零',0xee88ff]
];
export class Effects3D{
  constructor(scene,low){
    this.cap=low?58:118;
    const m=this.mesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.5),
      new THREE.MeshBasicMaterial({toneMapped:false}),this.cap);
    m.frustumCulled=false;m.count=0;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(m);
    this.o=new THREE.Object3D();this.c=new THREE.Color();
    this.bursts=[];this.low=low;
    this.bolts=Array.from({length:7},()=>({life:0}));this.boltIndex=0;
  }
  shard(x,y,z,w,h,col,rx=0,ry=0,rz=0){
    const m=this.mesh;if(m.count>=this.cap)return;
    const o=this.o;
    o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');o.scale.set(w,h,w);o.updateMatrix();
    m.setMatrixAt(m.count,o.matrix);m.setColorAt(m.count++,this.c.setHex(col));
  }
  clear(){
    this.bursts.length=0;
    for(const b of this.bolts)b.life=0;
    this.mesh.count=0;
  }
  burst(x,z,tint,shape=0,big=false){
    if(this.bursts.length>=10)this.bursts.shift();
    this.bursts.push({x,z,tint,shape,big,age:0});
  }
  bolt(x,y,z,tx,ty,tz){
    const b=this.bolts[this.boltIndex++%this.bolts.length];
    b.x=x;b.y=y;b.z=z;b.tx=tx;b.ty=ty;b.tz=tz;b.life=.21;
  }
  // 电弧由相接的双锥体组成，可同时表示闪电从空中落下和跨目标跳跃。
  drawBolts(dt){
    for(const b of this.bolts){
      if(b.life<=0)continue;
      b.life=Math.max(0,b.life-dt);
      const n=this.low?4:6;
      let x=b.x,y=b.y,z=b.z;
      for(let i=1;i<=n;i++){
        const f=i/n,off=i===n?0:i%2?.21:-.19;
        const tx=b.x+(b.tx-b.x)*f+off,ty=b.y+(b.ty-b.y)*f+off*.86,tz=b.z+(b.tz-b.z)*f-off*.45;
        const dx=tx-x,dy=ty-y,dz=tz-z;
        this.shard((x+tx)*.5,(y+ty)*.5,(z+tz)*.5,.08+b.life*.82,Math.hypot(dx,dy,dz)*1.42,i%2?0xfaf8ff:0xbb8aff,Math.atan2(Math.hypot(dx,dz),dy),Math.atan2(dx,dz));
        x=tx;y=ty;z=tz;
      }
    }
  }
  update(g,dt){
    const m=this.mesh;m.count=0;
    const t=g.time,b=g.boss,i=g.rogue.guard?.den.area??g.rogue.zoneIndex,tint=signatures[i][1];
    for(const q of g.pools.list){
      const ice=q.kind==='frost',a=q.age/(q.kind==='seal'?1.05:.85);
      if(a>1.32)continue;
      const h=1-Math.min(1,a);
      const col=ice?0x83eeff:q.kind==='ember'?0xff7023:q.kind==='seal'?0xff5650:tint;
      for(let j=0;j<5;j++){
        const k=j*TAU/5+h*1.9,d=q.r*(.38+.34*h);
        this.shard(q.x+d*Math.cos(k),.18+h*h*6,q.z+d*Math.sin(k),ice?.23:.15,.35+1.3*h,col,.21,k);
      }
      if(a>=1&&a-dt/(q.kind==='seal'?1.05:.85)<1)this.burst(q.x,q.z,col,ice?4:0);
    }
    if(b && !b.dead){
      const aiming=b.state==='aim',charge=b.state==='charge';
      if(aiming||charge||b.state==='spiral'){
        const f=aiming?1-b.stateT/b.wind:1;
        const count=this.low?9:16;
        for(let j=0;j<count;j++){
          const k=j/count*TAU+t*2,side=j%2?1:-1;
          let x=b.x,z=b.z,y=.64+f,w=.2,h=.65,tilt=k;
          const u=j/count;
          switch(i){
            case 0:x=b.tx+Math.sin(k)*b.radius*.7;z=b.tz+Math.cos(k)*b.radius*.7;y=.2+5*(1-f);h=1.32;break;
            case 1:x+=side*(1+2*u);y+=Math.sin(u*3.14)*1.6;h=1.6-u;tilt=side*.73;break;
            case 2:x+=Math.cos(k)*1.8;z+=Math.sin(k)*1.8;y+=u*3*f;w=.37;h=.47;break;
            case 3:x=b.tx+Math.cos(k)*(1-f)*2;z=b.tz+Math.sin(k)*(1-f)*2;y+=u*3;h=1.5;break;
            case 4:x+=Math.cos(k)*2;z+=Math.sin(k)*2;y=.51+Math.abs(Math.sin(k*3))*f;w=.45;h=1.9;break;
            case 5:x+=Math.sin(b.rot)*u*4+Math.cos(b.rot)*side*.83;z+=Math.cos(b.rot)*u*4-Math.sin(b.rot)*side*.83;y=.88;h=1.1;tilt=1.2;break;
            case 6:x+=Math.cos(k)*2.3;z+=Math.sin(k)*2.3;y=1.1+Math.sin(3*k+t*4)*.82;h=1.35;break;
            case 7:x+=Math.sin(k)*1.65;z+=Math.cos(k)*1.65;y+=1+Math.sin(k*4);w=.49;h=.9;break;
            case 8:x+=Math.sin(k)*1.94;z+=Math.cos(k)*1.94;y=2.9-f*1.3;h=1.6;tilt=.23;break;
            case 9:x+=Math.sin(k)*(4.2-3*f);z+=Math.cos(k)*(4.2-3*f);y=1.5+Math.sin(k*2);h=1.32;w=.41;break;
          }
          this.shard(x,y,z,w,h,j%4?tint:0xfff4ce,tilt,k);
        }
      }
    }
    for(const e of g.enemies){
      if(!e.inView||e.dead||e===b)continue;
      if(e.swoop>0||e.state==='dash'){
        const a=e.den?e.rot:e.rushAngle??e.rot;
        for(let s=-1;s<=1;s+=2)this.shard(e.x+s*.32,e.y+.44,e.z,.15,1.86,0xffb6d3,1.57,a);
      }else if(e.wind||e.rushT>0||e.state==='wind')
        this.shard(e.x,e.y+1.5,e.z,.26,.55+.28*Math.sin(t*17),0xff5e3a);
      if(e.den)for(let j=0;j<3;j++)this.shard(e.x+Math.sin(t*4+j*2)*.53,e.y+2.31,e.z+Math.cos(t*4+j*2)*.53,.17,.59,tint);
    }
    this.drawBolts(dt);
    for(let n=this.bursts.length-1;n>=0;n--){
      const q=this.bursts[n],f=(q.age+=dt)/(q.big?.82:.48);
      if(f>=1){this.bursts.splice(n,1);continue;}
      const count=q.big?20:this.low?4:8;
      for(let j=0;j<count;j++){
        const k=TAU*j/count+f*(q.shape+1),a=q.big?2:1;
        let d=(.27+f)*a,y=.43+Math.sin(f*Math.PI)*(1+j%3*.52)*a;
        if(q.shape===1)y=.5+f*2.8;
        if(q.shape===2){d*=1-f;y=1.2-f;}
        if(q.shape===3){d=3*a*(1-f);y=.5+Math.sin(k*2)*d*.41+f*1.4;}
        if(q.shape===4)y=1.1*Math.sin(f*Math.PI);
        // 同一批实例表现飞羽开扇、火莲、冰簇和金色裂地。攻击轮廓与消散动画分开。
        if(q.shape>=5){
          const angle=TAU*j/count+f*.62;
          const fade=1-f;
          if(q.shape===5){
            const side=j%2?1:-1,u=Math.floor(j/2)/(count/2);
            this.shard(q.x+side*(.2+u*1.1+f),.83+u*.78+f,q.z-.18-f*.88,.21*fade,1.25*fade,j%3?0x66ffcc:0xfffee9,-.38,0,side*(.55+u*.72));
          }else{
            const flame=q.shape===6,ice=q.shape===7;
            const dist=flame?.43+f*1.28:ice?.81+f*.52:.7+f*2;
            const height=(flame?1.83:ice?2.42:1.26)*fade;
            const h=flame?.56+f*1.44:ice?height*.35:.16;
            this.shard(q.x+dist*Math.sin(angle),h,q.z+dist*Math.cos(angle),
              (flame?.55:ice?.33:.23)*fade,height,j%3?q.tint:flame?0xffd243:0xfffbd7,flame?.49:ice?.38:1.53,angle);
          }
          continue;
        }
        this.shard(q.x+d*Math.sin(k),y,q.z+d*Math.cos(k),.31*(1-f)*a,(q.shape===4?2.1:.95)*(1-f)*a,j%3?q.tint:0xfff4b7,q.shape===4?.2:k,k);
      }
    }
    for(const q of g.bullets.inks){
      if(m.count>=this.cap)break;
      this.shard(q.x-q.vx*.06,q.y,q.z-q.vz*.06,.14,.92,b?tint:0xdb92ea,1.57,Math.atan2(q.vx,q.vz));
    }
    m.visible=!!m.count;
    if(m.visible)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
  }
}
