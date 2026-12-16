import * as T from 'three';

// 图集在书封阶段就随 HTML 加载。每张图在同一纸景内只上传一次。
const tiles = {
  mother: ['aling'], shadow: ['long-shadow'],
  boy: ['home-cast',0], back: ['home-cast',1], sister: ['home-cast',2], fox: ['home-cast',3],
  elder: ['village-cast',0], son: ['village-cast',1], child: ['village-cast',2], beast: ['village-cast',3],
  slime: ['inklings',0], moth: ['inklings',1], skitter: ['inklings',2], spitter: ['inklings',3]
};
export function cutout(maps,key,w,h){
  if(!tiles[key])return;
  const [id,tile]=tiles[key];
  if(!maps.has(id)){
    const img=document.getElementById(id);
    const map=new T.Texture(img);
    map.colorSpace=T.SRGBColorSpace;
    const ready=()=>{map.needsUpdate=true;};
    if(img.naturalWidth)ready();
    else img.addEventListener('load',ready,{once:true});
    maps.set(id,map);
  }
  const geometry=new T.PlaneGeometry(w,h).translate(0,h*.5,0);
  if(tile!==undefined){
    const uv=geometry.attributes.uv;
    // 留出分隔线，缩小到远景时不串入相邻角色。
    const left=tile%2===0, top=tile<2;
    const x=left?.004:id==='inklings'?.496:.505;
    const y=top?(id==='inklings'?.508:.496):.004;
    for(let i=0;i<uv.count;i++)
      uv.setXY(i,x+uv.getX(i)*(left?.485:.996-x),y+uv.getY(i)*(top?1-y:.481));
  }
  const material=new T.MeshBasicMaterial({map:maps.get(id),alphaTest:.42,side:T.DoubleSide});
  return {geometry,material};
}

// 每类共用一张立卡。脚下跟随实际碰撞位置，受击、弹跳和压扁取自原战斗状态。
export class InkCast{
  constructor(stage){
    this.batches={};
    this.pose=new T.Object3D();this.tint=new T.Color();
    for(const [key,size] of Object.entries({slime:1.38,moth:1.54,skitter:1.29,spitter:1.45})){
      const {geometry,material}=cutout(stage.maps,key,size,size);
      const mesh=new T.InstancedMesh(geometry,material,64);
      mesh.frustumCulled=false;mesh.count=0;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.setColorAt(0,this.tint);
      stage.root.add(mesh);
      this.batches[key]=mesh;
    }
  }
  sync(enemies,time){
    const {batches,pose,tint}=this;
    for(const m of Object.values(batches))m.count=0;
    for(const e of enemies){
      if(e.dead||e.leader||e.hidden)continue;
      const m=batches[e.kind],flying=e.kind==='moth';
      const phase=time*(flying?8:5)+e.id*2.39;
      pose.position.copy(e.group.position);
      pose.position.y+=(flying?.115:.042)*Math.sin(phase)-.065;
      pose.rotation.set(-.63,flying?.23*Math.cos(phase):.08*Math.sin(e.rot),Math.sin(phase)*(flying?.16:.09));
      pose.scale.copy(e.group.scale).multiplyScalar(.95+.09*Math.sin(e.id*31));
      pose.updateMatrix();
      m.setMatrixAt(m.count,pose.matrix);
      if(e.hitT>0)tint.setRGB(2.25,1.56,1.28);
      else if(e.slowT>0)tint.setRGB(.72,1.46,2);
      else tint.setRGB(1,1,1);
      m.setColorAt(m.count++,tint);
    }
    for(const m of Object.values(batches))if(m.count)
      m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
  }
}
