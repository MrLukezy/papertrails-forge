import * as THREE from 'three';
import {P,part,merge,paperMat} from './geo.js';
import {TAU,rng} from './util.js';
export const barriers=['风车麦垛','长青松阵','赤花仙人掌','蓝晶冰脊','垂樱花篱','晚灯芦苇','碧潭竹阵','引魂灯柱','镜雪石英','朱印纸舟'];
export function borderPiece(i){
  const parts=[];
  const add=(g,c,x,y,w,h,d=w,rz=0,z=0)=>parts.push(part(g,c,{x,y,z,sx:w,sy:h,sz:d,rz}));
  if(i===0){
    add(P.taper,'#a26b2c',0,.46,1.95,.95,1.36);
    add(P.dome,'#f8c254',0,.76,1.68,1.12,1.28);
    add(P.cyl,'#76462b',0,.42,1.72,.13,1.24);
    for(let n=0;n<4;n++)add(P.box,n%2?'#f85632':'#fff7c4',Math.sin(n*1.57)*.22,1.38+Math.cos(n*1.57)*.22,.17,.54,.13,-n*1.57+.26,-.34);
  }else if(i===1||i===4){
    add(P.taper,'#70472c',0,.54,.42,1.15);
    if(i===1)for(let j=0;j<3;j++)add(P.cone,['#17483d','#28725b','#80aa5b'][j],0,1+j*.62,2.2-j*.39,1.85);
    else for(const d of [-1,0,1]){
      add(P.ico1,d===0?'#ffadbf':d>0?'#ef6c88':'#c83d66',d*.53,1.45-d*d*.52,1.48,1.32);
      add(P.ico,'#fff2ce',d*.48,1.53-d*d*.54,.33,.36,.25,0,-.68);
    }
  }else if(i===2){
    add(P.cyl,'#287859',0,.91,.75,1.86);
    add(P.dome,'#7dc269',0,1.82,.77,.63);
    for(const d of [-1,1]){
      add(P.box,'#439966',.53*d,.87+.24*d,.69,.4,.48);
      add(P.cyl,'#499f63',.72*d,1.12+.22*d,.46,.82);
      add(P.ico,'#ffd976',.72*d,1.53+.22*d,.42,.38);
    }
    add(P.ico,'#ff5839',0,2.17,.45,.46);
  }else if(i===3||i===8){
    for(const d of [-1,0,1]){
      const h=d===0?2.69:1.63;
      add(i===3?P.cone4:P.taper,i===3?(d?'#78d7ee':'#b4f3ff'):(d?'#7194ed':'#bcbbfc'),d*.58,h*.45,1.3,h,1.34,-d*.21);
      add(P.cone4,'#f3fcff',d*.73,h*.84,i===8?.66:.42,.92,.5,-d*.21);
    }
  }else if(i===5||i===6){
    for(let j=0;j<4;j++){
      const x=j*.46-.69,h=1.21+.38*((j*2)%3);
      add(P.cyl,i===5?'#b7712b':'#217771',x,h*.5,.26,h,.28,-x*.18);
      add(i===5?P.ico:P.cone4,i===5?'#ffdc90':'#6fbd72',x*1.19,h,.49,1,.53,-x*.49);
      if(i===6)add(P.cyl,'#e0c899',x,h*.45,.31,.09);
    }
  }else if(i===7){
    add(P.taper,'#7e4134',0,.78,.65,1.64);
    add(P.ico1,'#ff822c',0,1.58,1.38,1.38);
    add(P.cyl,'#ffdc75',0,1.58,1.35,.31);
    add(P.cone4,'#573654',0,2.25,1.72,.64);
  }else{
    add(P.box,'#a42430',0,.41,2,.82,.54);
    for(const d of [-1,1])add(P.cone4,'#fff0c9',d*.55,.88,1.36,1.64,1.15,-d*.76);
    add(P.box,'#fff3cd',0,1.13,.71,1.36,.32);
    add(P.box,'#d43424',0,1.33,.45,.45,.38,.78);
  }
  return merge(parts);
}
export function buildBoundary(a,i){
  const group=new THREE.Group(),n=Math.ceil(TAU*a.r/1.58),random=rng(75+i);
  group.position.set(a.x,0,a.z);group.name='arenaWall';group.userData.theme=barriers[i];
  const row=new THREE.InstancedMesh(borderPiece(i),paperMat(),n);
  const o=new THREE.Object3D();
  for(let j=0;j<n;j++){
    const angle=TAU*j/n;
    o.position.set(a.r*Math.sin(angle),0,a.r*Math.cos(angle));
    o.rotation.y=angle+.12*(random()-.5);
    o.scale.set(1.04,(.89+random()*.26)*(1-.52*Math.max(0,Math.cos(angle))),1);
    o.updateMatrix();row.setMatrixAt(j,o.matrix);
  }
  row.receiveShadow=true;group.add(row);
  const edge=new THREE.Mesh(new THREE.RingGeometry(a.r-1.03,a.r+.1,n).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:i===8||i===3?0x4272b5:0x673d28,transparent:true,opacity:.29,depthWrite:false}));
  edge.position.y=.052;group.add(edge);
  return group;
}
