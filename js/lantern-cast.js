import * as T from 'three';
import {rect,filmTexture} from './lantern-film.js';

// 图集在书封阶段就随 HTML 加载。每张图在同一纸景内只上传一次。
const pace={crow:7,reed:14,silk:10,beetle:14,snail:3,wheat:9,cap:6,lotus:3.6,pot:4.7};
const tiles = {
  ...Object.fromEntries(['shop','boat','mill','wheatField','reeds','rack','willow','shrine','arch'].map((k,i)=>[k,['valley-art',i]])),
  mother: ['aling'], shadow: ['long-shadow'],
  boy: ['home-cast',0], back: ['home-cast',1], sister: ['home-cast',2], fox: ['home-cast',3],
  elder: ['village-cast',0], son: ['village-cast',1], child: ['village-cast',2], beast: ['village-cast',3],
};
export function cutout(maps,key,w,h){
  if(!tiles[key])return;
  const [id,tile]=tiles[key];
  filmTexture(maps,id);
  const geometry=new T.PlaneGeometry(w,h).translate(0,h*.5,0);
  if(id==='valley-art'){
    const uv=geometry.attributes.uv;
    const x=tile%3/3,y=(2-Math.floor(tile/3))/3;
    for(let i=0;i<uv.count;i++)uv.setXY(i,x+.003+uv.getX(i)*.327,y+.004+uv.getY(i)*.325);
  }else if(tile!==undefined){
    const uv=geometry.attributes.uv;
    // 留出分隔线，缩小到远景时不串入相邻角色。
    const left=tile%2===0, top=tile<2;
    const x=left?.004:.505;
    const y=top?.496:.004;
    for(let i=0;i<uv.count;i++)
      uv.setXY(i,x+uv.getX(i)*(left?.485:.996-x),y+uv.getY(i)*(top?1-y:.481));
  }
  const material=new T.MeshBasicMaterial({map:maps.get(id),alphaTest:.42,side:T.DoubleSide});
  return {geometry,material};
}

const reels={
  cap:['ink',0],reed:['ink',4],lotus:['ink',8],scatter:['ink',12],
  wheat:['wild',0],crow:['wild',4],beetle:['wild',8],snail:['wild',12],
  silk:['mist',0],pot:['mist',4],splash:['mist',12]
};
const intro={slime:'cap',moth:'silk',skitter:'beetle',spitter:'pot'};
export function monsterSprite(kind){return reels[intro[kind]||kind];}

// 八枚等级签共用一张印版和一批几何。组内只写位置和图格，战斗时不重绘文字。
function rankBatch(stage){
  const page=document.createElement('canvas');
  page.width=512;page.height=128;
  const c=page.getContext('2d');
  c.textAlign='center';c.textBaseline='middle';c.font='bold 40px Georgia, serif';
  for(let i=0;i<8;i++){
    c.save();c.translate((i%4)*128,Math.floor(i/4)*64);
    c.beginPath();c.moveTo(7,7);c.lineTo(109,5);c.lineTo(122,18);
    c.lineTo(121,57);c.lineTo(18,59);c.lineTo(6,46);c.closePath();
    c.fillStyle=i<2?'#543629':i<4?'#943415':'#79203d';c.fill();
    c.strokeStyle=i<4?'#ffe3a0':'#ffbf3d';c.lineWidth=3;c.stroke();
    c.fillStyle='#fff3c6';c.fillText('Lv.'+(i+1),64,33);c.restore();
  }
  const tex=new T.CanvasTexture(page);
  tex.colorSpace=T.SRGBColorSpace;stage.maps.set('wild-ranks',tex);
  const geo=new T.PlaneGeometry(1,.5);
  const cell=new T.InstancedBufferAttribute(new Float32Array(32*2),2);
  geo.setAttribute('stamp',cell.setUsage(T.DynamicDrawUsage));
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.42,depthWrite:false,depthTest:false});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 stamp;\n'+shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nvMapUv=stamp+vMapUv*vec2(.25,.5);');
  };
  const mesh=new T.InstancedMesh(geo,mat,32);
  mesh.frustumCulled=false;mesh.count=0;mesh.renderOrder=3;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);stage.root.add(mesh);
  return mesh;
}
export class InkCast{
  constructor(stage){
    this.stage=stage;this.batches={};this.shadows={};this.remnants=[];this.bursts=[];
    this.pose=new T.Object3D();this.tint=new T.Color();
  }
  batch(key){
    const [sheet]=reels[key];
    if(this.batches[sheet])return this.batches[sheet];
    const geo=new T.PlaneGeometry(1,1).translate(0,.5,0);
    const uv=new T.InstancedBufferAttribute(new Float32Array(144*4),4);
    geo.setAttribute('cell',uv.setUsage(T.DynamicDrawUsage));
    const mat=new T.MeshBasicMaterial({map:filmTexture(this.stage.maps,sheet+'-reel'),alphaTest:.4,side:T.DoubleSide});
    mat.onBeforeCompile=shader=>{
      // 甲虫换帧时，格底会采到下一排蜗牛。画面和投影一起裁掉脚底外的留白，
      // 顶点与 UV 同步收窄，纸偶在世界中的高度不变。
      shader.vertexShader='attribute vec4 cell;\nattribute float foot;\n'+shader.vertexShader
        .replace('#include <uv_vertex>',`#include <uv_vertex>
          float bottom=max(0.,foot-.018);
          vMapUv.y=mix(bottom,1.,vMapUv.y);
          vMapUv=cell.xy+vMapUv*cell.zw;`)
        .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.y=mix(bottom,1.,transformed.y);');
    };
    const mesh=new T.InstancedMesh(geo,mat,144);
    mesh.frustumCulled=false;mesh.count=0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.setColorAt(0,this.tint);
    this.shadows[sheet]=this.stage.shadows.attach(mesh,sheet);
    geo.setAttribute('foot',this.shadows[sheet].geometry.attributes.foot);
    this.stage.root.add(mesh);this.batches[sheet]=mesh;return mesh;
  }
  put(key,index){
    const mesh=this.batch(key),[sheet,row]=reels[key];
    if(mesh.count>=144)return;
    const b=rect(sheet+'-reel',row+index),i=mesh.count++;
    this.pose.updateMatrix();mesh.setMatrixAt(i,this.pose.matrix);
    mesh.setColorAt(i,this.tint);
    mesh.geometry.attributes.cell.setXYZW(i,b.x,b.y,b.z,b.w);
    this.shadows[sheet].stamp(i,row+index);
  }
  hit(x,z){this.bursts.push({x,z,t:0});}
  fall(e){
    e.motion.enter('fall',.58);
    this.remnants.push(e);
  }
  sync(enemies,time,dt=0){
    if(!dt)this.remnants.length=this.bursts.length=0;
    const {batches,pose,tint}=this;
    for(const m of Object.values(batches))m.count=0;
    if(this.ranks)this.ranks.count=0;
    const draw=e=>{
      if(e.leader||e.hidden)return;
      const key=e.skin||intro[e.kind],motion=e.motion;
      if(!e.skin&&!e.dead)motion.tick(dt,e.stun?'stun':e.swoop?'dash':e.rushT||e.wind?'wind':e.age<.33?'emerge':'chase');
      const phase=time*(pace[key]||8)+e.id*2.39;
      const fall=e.dead?motion.age:0;
      const wind=motion.name==='wind',lunge=motion.name==='dash',shot=motion.name==='spit';
      const lean=wind?.26:lunge?-.24:motion.name==='stun'?-.38:shot?.35:0;
      const bank=key==='crow'?(lunge?(e.plan?.back?-.36:.36):.17*Math.sin(phase*.46)):
        key==='snail'&&lunge?motion.age*13.66:0;
      pose.position.copy(e.group.position);
      pose.position.y+=.034*Math.sin(phase)+.22*Math.sin(fall*6);
      pose.rotation.set(-.55+lean+Math.min(.94,fall*5),0,bank+Math.sin(phase)*.05+fall*2.4);
      const size=(e.kind==='moth'?1.54:1.38)*e.group.scale.x;
      pose.scale.setScalar(size*(1-Math.min(1,fall*3.7)));
      if(e.plan&&wind){
        const k=Math.min(1,motion.age/e.plan.wind);
        if(key==='cap'||key==='wheat'){pose.scale.y*=1-.29*k;pose.scale.x*=1+.14*k;}
        if(key==='lotus'){pose.scale.x*=1+.28*k;pose.scale.y*=1+.13*k;}
        if(key==='pot')pose.rotation.z-=.31*k;
        if(key==='reed'||key==='silk')pose.position.y+=.32*k;
      }
      if(key==='beetle'&&motion.name==='recover')pose.rotation.z+=.39;
      if(key==='snail'&&lunge){
        // 绕壳中心滚动，脚下墨迹保持在行进线上。
        const r=.44*size;
        pose.position.x+=r*Math.sin(bank);pose.position.y+=r*(1-Math.cos(bank));
      }
      if(wind&&e.plan?.move==='bloom'){
        const t=Math.min(1,motion.age/e.plan.wind);
        pose.position.y+=.36*t;
        pose.rotation.z+=.19*Math.sin(t*2*Math.PI);
        tint.setRGB(1.9,e.meadowElite?1.3:.65,e.meadowElite?.56:1.2);
      }else if(wind)tint.setRGB(1.7,.86,.65);
      else if(e.hitT>0)tint.setRGB(2.25,1.56,1.28);
      else if(e.slowT>0||e.stun>0)tint.setRGB(.72,1.46,2);
      else if(e.meadowElite)tint.setRGB(1.42,1.09,.73);
      else tint.setRGB(1,1,1);
      const loop=[0,1,2,3,2,1][Math.floor(phase*1.36)%6];
      const f=e.kind==='moth'?loop:e.kind==='spitter'?shot?3:wind?Math.min(2,Math.floor(motion.age*4)):0:
        key==='wheat'?lunge?3:wind?2:loop%2:key==='cap'?wind?0:lunge?2:loop:key==='snail'&&wind?3:loop;
      if(fall<.26)this.put(key,f);
      if(e.wildRank&&!e.meadowElite&&!e.resting&&!e.dead&&e.inView&&e.age>.32){
        const mesh=this.ranks??=rankBatch(this.stage);
        if(mesh.count<mesh.instanceMatrix.count){
          const i=mesh.count++,code=e.wildRank-1;
          pose.scale.setScalar(1.12);
          const top=wind?Math.max(e.y,pose.position.y):e.y;
          pose.position.set(e.x+((e.seal>time||e.elite)?.73:0),top+(e.kind==='moth'?1.91:1.75),e.z);
          pose.rotation.set(-.72,0,0);pose.updateMatrix();
          mesh.setMatrixAt(i,pose.matrix);
          mesh.geometry.attributes.stamp.setXY(i,(code%4)*.25,code<4?.5:0);
        }
      }
      if(fall>.13){
        pose.rotation.set(-.5,0,0);pose.scale.setScalar(size*1.52);
        pose.position.y-=.23;tint.setScalar(1.25);
        this.put('scatter',Math.min(3,Math.floor((fall-.13)*9)));
      }
    };
    for(const e of enemies)if(!e.dead)draw(e);
    if(this.ranks?.count)this.ranks.geometry.attributes.stamp.needsUpdate=this.ranks.instanceMatrix.needsUpdate=true;
    for(let i=this.remnants.length-1;i>=0;i--){
      const e=this.remnants[i];e.motion.tick(dt);
      if(e.motion.age>=.58)this.remnants.splice(i,1);else draw(e);
    }
    for(let i=this.bursts.length-1;i>=0;i--){
      const a=this.bursts[i];a.t+=dt;
      if(a.t>.3){this.bursts.splice(i,1);continue;}
      pose.rotation.set(-.65,0,0);pose.position.set(a.x,.11,a.z);
      pose.scale.setScalar(1.62);tint.setScalar(1.27);
      this.put('splash',Math.min(3,Math.floor(a.t*13.3)));
    }
    for(const [sheet,m] of Object.entries(batches)){
      this.shadows[sheet].sync();
      if(!m.count)continue;
      m.geometry.attributes.cell.needsUpdate=m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
    }
  }
}
