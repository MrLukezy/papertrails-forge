// 地面使用一张可平铺的纸纹，草叶、折痕与斑驳的天光只在启动时绘制。
import * as THREE from 'three';
import { rng } from './util.js';

const UNIT = 24, N = 512;
export function makeSheet() {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const a = c.getContext('2d');
  const r = rng(62743);
  const dot = (x,y,rad,color) => {
    a.beginPath(); a.arc(x,y,rad,0,Math.PI*2); a.fillStyle=color; a.fill();
  };
  a.fillStyle = '#e2e5d7'; a.fillRect(0,0,N,N);
  function stamp(size, paint) {
    const x=r()*N, y=r()*N;
    for (let i=-1;i<=1;i++) for (let j=-1;j<=1;j++) {
      const u=x+i*N,v=y+j*N;
      if (u < -size || v < -size || u > N+size || v > N+size) continue;
      a.save(); a.translate(u,v); paint(); a.restore();
    }
  }
  for (let k=0;k<45;k++) {
    const s=34+r()*88;
    const color = k%3 ? 'rgba(255,252,200,.37)' : 'rgba(22,96,110,.43)';
    stamp(s,()=>{
      const g=a.createRadialGradient(0,0,0,0,0,s);
      g.addColorStop(0,color); g.addColorStop(1,'rgba(226,229,215,0)');
      a.fillStyle=g; a.fillRect(-s,-s,2*s,2*s);
    });
  }
  for (let k=0;k<100;k++) {
    const s=14+r()*80, rot=r()*5;
    stamp(s,()=>{
      a.rotate(rot);
      a.fillStyle=k%3?'rgba(255,255,227,.095)':'rgba(47,110,94,.062)';
      a.beginPath();a.moveTo(-s,0);a.lineTo(0,-s*.47);a.lineTo(s,s*.21);a.closePath();a.fill();
    });
  }
  for(let k=0;k<205;k++) {
    const s=2+r()*3, light=r()>.5;
    stamp(12,()=>{
      a.fillStyle=light?'rgba(255,255,227,.59)':'rgba(31,106,85,.26)';
      for(let i=-1;i<=1;i++) {
        a.beginPath();a.moveTo(i*3,0);a.lineTo(i*4+3,-s*(i?1:1.75));a.lineTo(i*3+1.5,0);a.fill();
      }
    });
    if (k%5===0) stamp(6,()=>{
      dot(0,0,1.9,'#fffad5'); dot(4,2,1.2,'#fff6c0');dot(-2,3,1,'#fff1b0');
    });
  }
  for(let i=0;i<12000;i++){
    a.fillStyle=i%2?'rgba(70,69,49,.13)':'rgba(255,251,221,.28)';
    a.fillRect(r()*N,r()*N,1+r()*1.5,.7+r());
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10,10);
  tex.colorSpace=THREE.SRGBColorSpace;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(UNIT*10,UNIT*10),
    new THREE.MeshLambertMaterial({map:tex,color:'#a2cf87'}));
  mesh.rotation.x=-Math.PI/2;
  if(!window.__PT_LOW_END__){
    // 光斑按世界坐标取样，复用地面已有的绘制调用。
    const clock=mesh.userData.lightTime={value:0};
    mesh.material.onBeforeCompile=shader=>{
      shader.uniforms.paperTime=clock;
      shader.vertexShader='varying vec2 fieldXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfieldXZ=(modelMatrix*vec4(position,1.)).xz;');
      shader.fragmentShader='varying vec2 fieldXZ;uniform float paperTime;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
        `float streak=sin(dot(fieldXZ,vec2(.79,.42))+.52*sin(fieldXZ.y*1.3+paperTime*.46)+.33*sin(fieldXZ.x*1.8+paperTime*.36));
         float beam=smoothstep(-.7,.98,streak);
         outgoingLight*=mix(vec3(.74,.85,.92),vec3(1.12,1.08,.99),beam);
         #include <opaque_fragment>`);
    };
  }
  mesh.receiveShadow=true;
  return mesh;
}

export function moveSheet(mesh,x,z) {
  // 整个纹理周期为一步，移动时不滑动。
  mesh.position.set(Math.round(x/UNIT)*UNIT,0,Math.round(z/UNIT)*UNIT);
}
