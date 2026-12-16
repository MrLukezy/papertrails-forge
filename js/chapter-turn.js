import * as THREE from 'three';
import {clamp} from './util.js';

function ease(x){
  const a=clamp(x,0,1);
  return a*a*(3-2*a);
}

// 一张有厚度的双面立体地图。房子、树、旅人都保留各自的几何和深度。
// 装订轴沿行进方向，翻过书口时旧景收起，新景从纸上立起来。
export class ChapterTurn{
  constructor(g,index){
    this.game=g;
    this.reverse=index<g.rogue.zoneIndex || index===0;
    this.progress=0;
    const aspect=g.camera.aspect;
    this.w=clamp(23*aspect,14,43);
    this.h=clamp(26/aspect,22,32);
    const scene=this.scene=new THREE.Scene();
    scene.background=new THREE.Color('#56311d');
    this.camera=g.camera.clone();this.camera.far=250;this.camera.updateProjectionMatrix();
    this.disposables=new Set();
    const group=this.group=new THREE.Group();
    scene.add(group,new THREE.HemisphereLight('#fff5de','#be9175',1.93));
    const sun=new THREE.DirectionalLight(0xfff2ce,2.13);sun.position.set(-6,12,6);scene.add(sun);
    const desk=this.box(scene,240,.5,180,'#75442d',-23);
    desk.material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 plank;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nplank=position.xz;');
      shader.fragmentShader='varying vec2 plank;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',[
        'float k=plank.y*2.+.3*cos(plank.x*.34)+.12*sin(plank.x*.96+plank.y);',
        'float tone=sin(k)*.04+sin(k*5.)*.022+sin(k*21.)*.016;',
        'outgoingLight*=1.+tone-.42*exp(-.002*dot(plank,plank));',
        '#include <opaque_fragment>'].join('\n'));
    };
    for(let j=-5;j<=5;j++)this.box(scene,204,.05,.12,'#512a1c',-22.66).position.z=j*12;
    this.box(group,this.w+.48,.47,this.h+.48,'#773c1c',0);
    for(const d of [-1,1]){
      this.box(group,this.w+.29,.14,this.h+.29,'#fff1c1',d*.254);
      this.box(group,this.w+.36,.06,this.h+.36,'#d99a44',d*.335);
    }
    this.front=this.side(g,1);
    document.body.classList.add('chapter-turn');
    g.sfx('fold');
  }
  box(parent,w,h,d,color,y){
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color}));
    this.disposables.add(m.geometry);this.disposables.add(m.material);
    parent.add(m);m.position.y=y;return m;
  }
  side(g,sign){
    const root=new THREE.Group(),land=new THREE.Group();
    root.rotation.z=sign===1?0:Math.PI;root.position.y=sign*.37;
    this.group.add(root);root.add(land);
    const p=g.player,x=p.x,z=p.z,w=this.w,h=this.h;
    const floor=this.box(root,w,.08,h,0xffffff,-.04);
    const map=g.world.page.material.map;
    floor.material.color.copy(g.world.page.material.color);
    floor.material.map=map;
    const {uv,position}=floor.geometry.attributes;
    for(let j=0;j<uv.count;j++)uv.setXY(j,(x+position.getX(j))/240+.05,.05-(z+position.getZ(j))/240);
    const local=new THREE.Matrix4().makeTranslation(-x,0,-z);
    const point=new THREE.Vector3(),model=new THREE.Matrix4();
    const add=(m,matrix,copy=false)=>{
      const geo=m.geometry;
      if(!geo.boundingSphere)geo.computeBoundingSphere();
      point.copy(geo.boundingSphere.center).applyMatrix4(matrix);
      if(m.userData.road){
        if(Math.abs(point.z-z)>h*.5+geo.boundingSphere.radius)return;
      }else if(Math.abs(point.x-x)>w*.5-.58 || Math.abs(point.z-z)>h*.5-.56 || geo.boundingSphere.radius>Math.max(w,h)*.49)return;
      const geo2=copy?geo.clone():geo;
      if(copy)this.disposables.add(geo2);
      if(m.userData.road){
        // 路段用世界坐标绘制。将书口以外的部分裁到纸边。
        const v=geo2.attributes.position;
        for(let i=0;i<v.count;i++){
          v.setX(i,clamp(v.getX(i),x-w/2,x+w/2));
          v.setZ(i,clamp(v.getZ(i),z-h/2,z+h/2));
        }
        geo2.computeBoundingSphere();
      }
      const obj=new THREE.Mesh(geo2,m.material);
      obj.matrixAutoUpdate=false;obj.matrix.multiplyMatrices(local,matrix);
      land.add(obj);
    };
    // 实例池会在下一帧重用，只拷贝这张纸上的矩阵。
    for(const m of Object.values(g.world.propMesh)){
      for(let j=0;j<m.count;j++){
        m.getMatrixAt(j,model);add(m,model);
      }
    }
    for(const a of [g.meadow?.root,g.playerGroup,g.portal?.root,...g.vista.meshes]){
      if(!a?.visible)continue;
      a.updateWorldMatrix(true,true);
      a.traverseVisible(m=>{if(m.isMesh)add(m,m.matrixWorld,a===g.meadow?.root||a!==g.playerGroup&&a!==g.portal?.root);});
    }
    if(sign===1 && g.portal.root.visible){
      const len=g.world.local.stele.z-p.z-1.67;
      if(len>0 && len<h*.5)this.box(root,2.12,.012,len,0xeac991,.004).position.z=len*.5;
    }
    return land;
  }
  update(dt){
    this.progress=clamp(this.progress+dt/1.75,0,1);
    return this.progress===1;
  }
  draw(renderer){
    const g=this.game,t=this.progress,c=this.camera;
    if(!this.back && t>.14)this.back=this.side(g,-1);
    const f=ease((t-.18)/.64),rise=ease(t/.34)*ease((1-t)/.34);
    this.group.rotation.z=(this.reverse?-1:1)*Math.PI*f;
    this.front.scale.y=Math.max(.055,1-ease((t-.285)/.225));
    this.front.parent.visible=f<.502;
    if(this.back){
      this.back.scale.y=Math.max(.055,ease((t-.49)/.225));
      this.back.parent.visible=f>.498;
    }
    const far=1.36*Math.max(this.w/g.camera.aspect,this.h)/(2*Math.tan(c.fov*Math.PI/360));
    c.aspect=g.camera.aspect;c.updateProjectionMatrix();
    const p=g.player;
    c.position.copy(g.camera.position);c.position.x-=p.x;c.position.z-=p.z;c.position.y+=.37;
    c.position.lerp(new THREE.Vector3(0,far*.77,far*.64),rise);
    c.lookAt(0,.97*(1-rise),1.25*(1-rise));
    renderer.render(this.scene,c);
  }
  dispose(){
    document.body.classList.remove('chapter-turn');
    for(const resource of this.disposables)resource.dispose();
    this.disposables.clear();
  }
}
