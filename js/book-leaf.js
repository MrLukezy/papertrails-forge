// 选关书的彩印扉页。正反面共用一道书缝，横向每一小段保持原来的纸长。
import * as THREE from 'three';
import { brushes } from './book-art.js';
import { ZONES } from './zones.js';
import { clamp, rng } from './util.js';

const {sin,cos,PI}=Math;
const palettes=[
  ['#e6ae59','#c46e33','#843528'],['#91b498','#366e60','#163f3c'],
  ['#eda159','#ca6632','#863b29'],['#a6cdd6','#6794a7','#284962'],
  ['#e0a3a2','#b45963','#683444'],['#ec9950','#b95929','#753124'],
  ['#79b0a4','#236e6f','#173b48'],['#e89348','#ad4840','#583242'],
  ['#a3b6d0','#586e9c','#303553'],['#b490ae','#745174','#372a47']
];

// 纸背沿用立体书的屋瓦、花木和驿路，翻到哪一面就能读到那一折的题签。
export function chapterPrint(i,atlas,uv,low,tag){
  const cv=document.createElement('canvas'),scale=low?.6:1;
  cv.width=420*scale;cv.height=900*scale;
  const c=cv.getContext('2d'),{grad,line,poly,dot,star,crane,lamp}=brushes(c);
  const [mist,hill,ink]=i<0?['#a7dae4','#398195','#123859']:palettes[i],paper='#ffeec2',gold='#edbf70',red='#b03821';
  const r=rng(921+i),tree=i<0?'snow':['maple','pine','cactus','snow','peach','ochre','jade','maple','snow','peach'][i];
  const night=i<0||i>=6,winter=i<0||i===3||i===8,desert=i===2;
  c.scale(scale,scale);
  c.fillStyle=night?grad(0,0,0,442,ink,hill,mist):grad(0,0,0,483,mist,paper,'#ffe7b2',mist);
  c.fillRect(0,0,420,900);
  function stamp(key,x,y,w,h){
    const [l,b,a,t]=uv[key],img=atlas.image;
    c.drawImage(img,l*img.width,(1-t)*img.height,(a-l)*img.width,(t-b)*img.height,x-w/2,y-h,w,h);
  }
  function ridge(y,height,color){
    const a=[-4,y+height+5,-4,y];
    for(let j=0;j<=48;j++){
      const t=j/48;
      const crest=desert?.5+.31*sin(t*7+y)+.1*cos(t*10+i):.51+.33*sin(t*10+i)+.12*cos(t*23)+.12*r();
      a.push(t*422,y-height*crest);
    }
    poly(color,...a,422,y+height+5);
    line(gold+'94',1.6,...a.slice(2));
  }
  function cloud(x,y,w){
    c.beginPath();c.moveTo(x-w,y);c.lineTo(x+w*.78,y);
    c.bezierCurveTo(x+w*1.19,y-1,x+w*.97,y-25,x+w*.54,y-16);
    c.bezierCurveTo(x+w*.53,y-51,x-w*.25,y-43,x-w*.26,y-12);
    c.lineTo(x-w*.71,y-12);c.fillStyle=paper;c.fill();
    line(paper,3,x-w*.46,y+9,x+w*1.21,y+9);
  }
  if(night){
    for(let j=0;j<56;j++)star(18+385*r(),18+248*r(),1+5*r(),paper);
    dot(134,173,75,'#fff6c72b');dot(134,173,60,paper);
    cloud(94,236,61);cloud(351,180,68);
  }else{
    dot(122,234,74,'#f5ce77');dot(122,234,65,'#e96a37');
    cloud(64,209,61);cloud(341,135,81);cloud(269,277,73);
    for(let j=0;j<5;j++){
      const x=64+j*27,y=119-18*sin(j*.82),s=6+r()*6;
      poly(ink,x-s,y-5,x,y-1,x+s,y-7,x,y+3);
    }
  }
  ridge(328,75,mist);
  if(winter){
    for(const [x,y] of [[75,222],[179,173],[316,245]]){
      poly(hill,x-134,369,x,y,x+130,369);
      poly(ink,x,y,x+130,369,x+41,369);
      poly('#fff8da',x-54,y+76,x,y,x+52,y+76,x+16,y+54,x+6,y+80,x-21,y+53);
    }
  }
  ridge(373,85,hill);ridge(430,63,ink);
  c.fillStyle=mist;c.fillRect(0,418,420,110);
  for(const d of [-1,1]){
    for(let j=0;j<4;j++){
      const h=91+r()*91;
      stamp(tree,210+d*(79+j*42),407+j*13,h*.83,h);
    }
  }
  // 远处一间驿舍与纸页下方立起的房子相呼应。
  stamp('front',205,434,134,144);
  for(let j=0;j<7;j++)stamp(j%2?'wild':'hedge',28+61*j,460+r()*8,95,59);
  c.fillStyle=grad(0,525,0,860,mist,hill,ink);c.fillRect(0,525,420,375);
  for(let j=0;j<86;j++){
    const x=r()*420,y=548+r()*292;
    line('#ffe2a673',1.1,x,y,x+8+32*r(),y);
  }
  ridge(754,102,hill);ridge(814,97,ink);
  for(let j=0;j<3;j++){
    const x=80+122*j,y=687-j*37;
    if(i<0||i===7)lamp(x,y-31,1.6+j*.26);
    else crane(x,y,1.22+j*.48);
    star(x+37,y-45,6,gold);
  }
  // 书口双金线，跟随纸角一起弯曲。
  for(const inset of [6,12,17]){
    c.strokeStyle=inset===6?ink:gold;c.lineWidth=inset===6?12:2;
    c.strokeRect(inset,inset,420-inset*2,900-inset*2);
  }
  for(const x of [17,403])for(const y of [17,883])star(x,y,12,paper);
  for(const [w,col] of [[37,'#b57336'],[33,paper]]){
    c.beginPath();c.moveTo(-2,495);c.bezierCurveTo(162,555,258,435,422,495);
    c.strokeStyle=col;c.lineWidth=w*2;c.stroke();
  }
  // 全屏翻页只露出靠书口的一段纸背，题签跟着书口移动。
  c.save();
  if(tag){
    c.translate(tag.x,tag.y);
    c.scale(tag.width,tag.height);
    c.translate(-302,-141);
  }
  c.fillStyle=paper;c.fillRect(255,50,93,197);
  c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(255,50,93,197);
  c.strokeStyle=hill;c.lineWidth=1.5;c.strokeRect(262,56,79,185);
  c.textAlign='center';c.fillStyle=ink;c.font='bold 62px STSong,SimSun,serif';
  const name=i<0?'雪山':ZONES[i].chapter;
  for(let j=0;j<2;j++)c.fillText(name[j],302,141+76*j);
  c.fillStyle=red;c.fillRect(274,35,55,43);
  c.font='bold 32px Georgia,serif';c.fillStyle=paper;c.fillText(i<0?'序':String(i+1).padStart(2,'0'),301,67);
  c.restore();
  const edge=grad(0,0,420,0,'#48280c6b','#48280c00','#fff2bf14','#48280c00','#48280c6b');
  c.fillStyle=edge;c.fillRect(0,0,420,900);
  for(let n=0;n<6800;n++){
    c.fillStyle=n%2?'#411b061a':'#fff3be1d';c.fillRect(r()*420,r()*900,1+r()*3,.9);
  }
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}

// 每折只保留一面画签。翻动时取相邻两折的画签，反向缝在同一张曲面上。
export function coverLeaf(i,atlas,uv,low,width,halfDepth){
  const nx=low?18:36,nz=low?12:24;
  const geo=new THREE.PlaneGeometry(width,halfDepth*2,nx,nz).rotateX(-PI/2);
  const color=new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count*3).fill(1),3);
  geo.setAttribute('color',color);
  const mat=new THREE.MeshBasicMaterial({map:chapterPrint(i,atlas,uv,low),vertexColors:true});
  const mesh=new THREE.Mesh(geo,mat);
  mesh.name='book-leaf-'+i;
  mesh.frustumCulled=false;
  mesh.position.y=.034;
  return {mesh,nx,nz,width,halfDepth,
    flatten(){
      const a=geo.attributes;
      for(let k=0;k<a.position.count;k++)
        write(mesh,k,(a.uv.getX(k)-.5)*width,0,(.5-a.uv.getY(k))*2*halfDepth,1);
      a.position.needsUpdate=color.needsUpdate=true;
    },
    dispose(){mat.map.dispose();mat.dispose();}
  };
}

function write(mesh,k,x,y,z,brightness){
  const a=mesh.geometry.attributes;
  a.position.setXYZ(k,x,y,z);
  a.color.setXYZ(k,brightness,brightness,brightness);
}

export function turnLeaf(left,right,t){
  const {nx,nz,width,halfDepth}=left;
  const bend=sin(PI*t),ds=width/nx;
  for(let j=0;j<=nz;j++){
    const v=j/nz*2-1,z=v*halfDepth;
    let x=0,y=0;
    for(let k=0;k<=nx;k++){
      // 逐段积分切线。前角先被带起，页心滞后，落下前弧度收平。
      const u=(k-.5)/nx;
      const a=PI*t+bend*((u-.5)*1.94+.39*v+.24*sin(PI*u)*sin(2*PI*t));
      if(k){x+=ds*cos(a);y+=ds*sin(a);}
      const shine=.46*Math.pow(sin(a),12);
      const light=1+bend*(shine-.48*Math.abs(cos(a))-.58*Math.exp(-k*.48));
      write(right.mesh,j*(nx+1)+k,x-width/2,y,z,light);
      write(left.mesh,j*(nx+1)+nx-k,x+width/2,y,z,light-.27*bend);
    }
  }
  for(const {mesh} of [left,right]){
    mesh.geometry.attributes.position.needsUpdate=true;
    mesh.geometry.attributes.color.needsUpdate=true;
  }
}

// 页边在书面上投下柔影，贴着书脊的一端最深，远端随纸面抬高逐渐散开。
export function leafShadow(width,halfDepth){
  const geo=new THREE.PlaneGeometry(1,halfDepth*2).rotateX(-PI/2);
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{power:{value:0},center:{value:.5}},
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 coord;uniform float power,center;
      void main(){
        float x=coord.x-center;
        float blur=1.-smoothstep(0.,mix(center,1.-center,step(0.,x)),abs(x));
        gl_FragColor=vec4(.109,.039,.012,power*(blur*.67+.33*exp(-abs(x)*23.)));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(geo,mat);mesh.visible=false;
  return {mesh,update(seam,t){
    mesh.visible=t>0&&t<1;
    if(!mesh.visible)return;
    const l=clamp(1.22*t,.12,1),r=clamp(1.22*(1-t)+.2,.12,1);
    mesh.position.set(seam+(r-l)*width*.5,.038,0);
    mesh.scale.x=(l+r)*width;
    mat.uniforms.center.value=l/(l+r);
    mat.uniforms.power.value=sin(PI*t)*.85;
  }};
}
