// 选关用独立的小书场景，不推进战斗世界。纸片、纸屋与落影按折合批。
import * as THREE from 'three';
import { rng, clamp, damp, angleDamp, TAU } from './util.js';
import { P,part,merge,paperMat } from './geo.js';
import { ZONES } from './zones.js';
import { Cards,paperHouse,travellerBody } from './paper-craft.js';
import { paperAtlas } from './book-print.js';
import { coverLeaf, leafShadow, turnLeaf } from './book-leaf.js';
import { bookCast, foxZ } from './book-cast.js';
import { snowPass } from './book-snow.js';

const STEP=8.4, LAST=(ZONES.length-1)*STEP, D=9;
const {cos,sin,PI}=Math;
const papers=['#c6bf71','#a6ac70','#e8bd79','#c6d3ce','#ecb89a','#d9a455','#88ad85','#d69656','#a2bbca','#ae94a2'];
const way=i=>i*STEP;

// 路与折痕印在纸上。所有折使用相同的左右接缝和不同的地色。
function printGround(){
  const res=768,cv=document.createElement('canvas');cv.width=res/2;cv.height=res;
  const c=cv.getContext('2d'),r=rng(91);
  c.fillStyle='#fff';c.fillRect(0,0,384,res);
  for(let j=0;j<100;j++){
    const x=r()*384,y=r()*768,R=r()*82+5,g=c.createRadialGradient(x,y,0,x,y,R);
    g.addColorStop(0,'#592d0b13');g.addColorStop(1,'#a2824600');
    c.fillStyle=g;c.fillRect(x-R,y-R,R*2,R*2);
  }
  for(let i=0;i<1400;i++){
    const x=r()*384,y=r()*768;
    c.fillStyle=i%2?'#73412e55':'#59532344';
    c.beginPath();c.moveTo(x,y);c.lineTo(x+3+r()*4,y-3);c.lineTo(x+3,y+1);c.fill();
    if(i%6===0)c.fillRect(x+4,y-1,2,3);
  }
  const fold=c.createLinearGradient(0,0,384,0);
  for(const [x,f] of [[0,'#59250560'],[.055,'#885a1213'],[.12,'#0000'],[.88,'#0000'],[.97,'#7b481a12'],[1,'#51240044']])fold.addColorStop(x,f);
  c.fillStyle=fold;c.fillRect(0,0,384,768);
  // 套印的纸纤维用局部纹理而非跟着屏幕游走的噪声。
  for(let j=0;j<29000;j++){
    c.fillStyle=j%2?'#64320419':'#84471e13';
    c.fillRect(r()*384,r()*768,1+r()*2,.7+r());
  }
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}



function village(i,uv,mats,passed,legacy){
  const group=new THREE.Group(),cards=new Cards(uv),shadow=new Cards(uv),print=new Cards(uv),floor=new Cards({ground:[0,0,1,1]});
  const home=new Cards(uv),light=new Cards(uv);
  group.position.x=way(i);
  const r=rng(700+i),winter=i<0||i===3||i===8,dry=i===2||i===7;
  const main=['maple','pine','cactus','snow','peach','ochre','jade','maple','snow','peach'][i];
  const alt=['ochre','jade','rock','pine','maple','maple','pine','cactus','snow','jade'][i];
  const half=STEP/2;
  floor.quad('ground',[-half,0,D],[half,0,D],[half,0,-D],[-half,0,-D],i<0?'#94bbcf':papers[i]);
  group.add(floor.mesh(mats.ground));
  const contact=(x,z,w,h)=>shadow.flat('shade',x,.045,z,w,h,'#522712');
  function prop(key,x,z,w,h,a=0,cross=false){
    contact(x+.1,z,w*1.27,w*.52);
    cards.stand(key,x,z,w,h,a);
    if(cross)cards.stand(key,x,z,w*.81,h*.98,a-PI/2+.12,'#e4be96');
  }
  const tree=(key,x,z,h)=>prop(key,x,z,h*(key==='pine'||key==='snow'?.65:.81),h,r()*.65-.34,true);
  function hedge(x,z,s){
    const k=r();
    prop(winter&&k<.5?'rock':k<.31?'rose':k<.64?'wild':'hedge',x,z,s,s*.89,r()*.7-.35);
  }
  // 两条撕边纸带铺成驿路。沿书脊连接各折，支路通往纸屋。
  function strip(start,end,center,width,y,color,across=true){
    let pair;
    for(let j=0;j<=44;j++){
      const t=j/44,x=start+(end-start)*t,v=center(t),a=width+r()*.09,b=width+r()*.09;
      const next=across?[[x,y,v+a],[x,y,v-b]]:[[v-a,y,x],[v+b,y,x]];
      if(pair)print.quad('white',pair[0],next[0],next[1],pair[1],color);
      pair=next;
    }
  }
  const road=i<0?'#edf9ff':'#ffe3ae';
  strip(-half,half,t=>.9+sin(t*TAU)*.34,.62,.012,road);
  strip(i<0?-8.7:-4,8.7,t=>sin(t*TAU)*.26,.54,.016,road,false);
  strip(-half,half,t=>-6.5+sin(t*TAU)*.3,.79,.012,'#ffe7b3');
  strip(-half,half,t=>-6.5+sin(t*TAU)*.3,.67,.016,winter?'#a7d9dc':'#429b91');
  for(let j=0;j<25;j++){
    const x=r()*STEP-half;
    print.flat('white',x,.02,-6.5+.3*sin((x+half)/STEP*TAU)+r()-.5,.09+r()*.26,.027,'#ade1c4');
  }
  for(const d of [-1,1]){
    print.flat('white',0,.019,d*(D-.14),STEP,.28,'#f9dfab');
    print.flat('white',0,.023,d*(D-.31),STEP,.035,'#8f5e30');
  }
  // 跨河的木桥，木板与栏杆独立折起。
  for(let j=0;j<11;j++)print.flat('white',1.12,.027,-7.83+j*.22,1.26,.20,j%2?'#d5914e':'#eeb65e');
  for(const x of [.57,1.67])prop('rail',x,-6.75,2.05,.6,PI/2);
  for(let j=0;j<130;j++){
    const x=r()*STEP-half,z=r()*16-8;
    if(Math.abs(z-1)<.92||Math.abs(z+6.5)<.85||Math.abs(x)<.6)continue;
    print.flat('white',x,.027,z,.083,.028,'#fff9bf');
    print.flat('white',x,.028,z,.028,.083,'#fff9bf');
  }
  // 山墙、墙面和屋顶分别是实体折面，各折的屋脊颜色和尺寸随地貌变化。
  function house(sheet,x,z,s,a){
    paperHouse(sheet,x,z,s,a,winter?'frozen':i%3===1?'slate':'roof');
    contact(x+.2,z,4.5*s,3.8*s);
  }
  if(i<0)snowPass({cards,home,light,print,contact,prop,r});
  else{
    house(home,-.35,-2.84,1.18,i%2?.4:-.48);
    if(passed)house(cards,2.58,-7.73,.68,-.43);
    for(let j=0;j<6;j++){
      const x=-3.68+j*1.41;
      if(x>.25&&x<1.86)continue;
      tree(j%2?alt:main,x,-8.32+r()*.4,1.7+r()*2.1);
    }
    for(const d of [-1,1]){
      tree(main,d*3.2,-3.1+r(),2.7+r()*.74);
      tree(alt,d*2.45,-4.5,2.28);
      tree(main,d*3.12,5.81+r()*.56,2.41+r()*.77);
      tree(alt,d*1.98,6.87,2.22);
      for(let j=0;j<4;j++){
        hedge(d*(1.18+j*.86),-4.93,r()+.9);
        hedge(d*(1.04+j*.78),6.32+r(),r()+1.06);
      }
      hedge(d*3.5,-.66,1.38);hedge(d*2.39,-1.13,1.33);
      hedge(d*3.43,3.15,1.3);hedge(d*2.37,3.32,1.21);
      prop('rail',d*2.06,5.1,1.78,.88,.15*d);
      prop('rock',d*2.19,1.93,.52,.37,-d*.17);
      prop(dry?'cactus':'cap',d*3.16,2.53,.52,.81);
      prop('rock',d*1.73,-.52,.46,.37);
      prop('wild',d*1.2,4.61,1.15,.9);
    }
    prop('lamp',-1.51,-.53,1.01,1.83,.06);
    prop('sign'+i,1.37,-.6,1.76,1.86,-.09);
    light.stand('shade',-1.31,-.44,1.64,1.64,0,'#ffad39',.08);
    if(!winter&&!dry){
      for(const d of [-1,1]){
        for(let n=0;n<10;n++){
          const z=-1.9+n*.97+r()*.34,x=d*(1.09+r()*2.54);
          cards.flat('fallen',x,.006,z,.72*d,.68);
          if(Math.abs(z-1)>.76&&n%2)cards.stand('daisies',x,z,.43,.5,r()*.55-.23);
        }
        cards.stand('daisies',d*1.86,3.54,.55,.61);
      }
      if(!i){contact(2.99,4.81,1.48,.87);contact(-2.66,-5.24,2.14,1.24);}
    }
  }
  if(legacy)prop('fox',i%2?1.34:-1.36,3.76,.91,.96,.18);
  else contact((i%2?1:-1)*1.46,foxZ(i),1.42,.77);
  group.add(print.mesh(mats.print));
  const ao=shadow.mesh(mats.ao);
  ao.renderOrder=2;group.add(ao);
  // 先抬起两片山墙间的屋脊，花木随后撑开。折叠时收窄底面，避免房顶铺在驿路上。
  function layer(sheet,isHouse){
    const shape=sheet.mesh(mats.card),cast=new THREE.Mesh(shape.geometry,mats.cast);
    shape.matrixAutoUpdate=cast.matrixAutoUpdate=false;
    cast.renderOrder=1;group.add(cast,shape);
    return t=>{
      shape.visible=cast.visible=t>0;
      if(!shape.visible)return;
      const h=1+(t-1)**2*(3.05*t-1);
      const lean=(isHouse?.24:-.32)*sin(PI*t);
      const depth=isHouse?.08+.92*h:1,z=-2.84*(1-depth);
      shape.matrix.set(1,0,0,0, 0,h,0,.048, 0,lean,depth,z, 0,0,0,1);
      cast.matrix.set(1,.41*h,0,0, 0,0,0,.039, 0,lean+.27*h,depth,z, 0,0,0,1);
      shape.matrixWorldNeedsUpdate=cast.matrixWorldNeedsUpdate=true;
    };
  }
  const roof=layer(home,true),trees=layer(cards,false);
  const halo=light.mesh(mats.light);halo.renderOrder=3;group.add(halo);
  return {group,fold(t){
    roof(Math.min(1,t/.87));
    trees(Math.max(0,(t-.19)/.81));
    ao.visible=t>.1;
    halo.visible=t>.74;
  }};
}

function traveller(){
  const g=new THREE.Group(),torso=new THREE.Group(),feet=[];
  for(const d of [-1,1]){
    const shoe=new THREE.Mesh(part(P.box,'#4c241c',{sx:.16,sy:.15,sz:.26}),paperMat());
    shoe.position.set(d*.132,.08,0);feet.push(shoe);g.add(shoe);
  }
  torso.add(new THREE.Mesh(travellerBody(),paperMat()));g.add(torso);
  return {g,pose(t,walk,step){
    torso.position.y=walk?Math.abs(sin(step))*.089:sin(t*2)*.014;
    torso.rotation.z=walk?sin(step)*.084:0;
    feet.forEach((shoe,j)=>{
      shoe.position.z=walk?cos(step+PI*j)*.15:0;
      shoe.position.y=.08+(walk?Math.max(0,sin(step+PI*j))*.14:0);
    });
  }};
}

function binding(first){
  const a=[],left=way(first)-STEP/2,L=STEP*(ZONES.length-first),x=left+L/2;
  const box=(f,y,w,h,d,z=0,X=x)=>a.push(part(P.box,f,{x:X,y,z,sx:w,sy:h,sz:d}));
  box('#623923',-1.31,195,.4,140);
  const rand=rng(901);
  // 桌面沿木纹掠过的亮线和零散纸屑。
  for(let i=0;i<95;i++){
    const z=rand()*34-19;
    if(Math.abs(z)<8.9)continue;
    box(i%2?'#77482a':'#4b2a1c',-1.087,rand()*22,.022,.035+rand()*.06,z,rand()*98-10);
  }
  for(let i=0;i<26;i++){
    const X=i*3.55-5,z=-10.4-rand()*3.3;
    a.push(part(P.ico,i%2?'#9b4426':'#bd752b',{x:X,y:-1,z,sx:.34,sy:.076,sz:.71,ry:rand()*TAU}));
  }
  box('#782315',-.9,L+.61,.24,D*2+.56);
  box('#eca946',-.786,L+.64,.055,D*2+.6);
  box('#8a3421',-.72,L+.62,.09,D*2+.57);
  for(let j=0;j<10;j++)box(j%2?'#ebc485':'#ffedba',-.648+j*.064,L+.025*(j%3),.065,D*2+.039*(j%3));
  for(let i=first;i<ZONES.length;i++){
    const X=way(i)-STEP/2;
    box('#8c5928',.019,.046,.027,D*2,0,X);
    box('#ffeeae',.021,.022,.023,D*2,0,X+.047);
    box('#b58241',-.34,.045,.67,.093,D+.018,X);
    box('#efd19a',-.33,.55,.62,D*2-.046,0,X-.012);
    box('#ecd496',-.35,.16,.54,D*2+.073,0,X+.18);
    // 封面布签沿书口垂下，标出每一折。
    box('#af2418',.042,.68,.026,1.04,D-.48,way(i)+2.12);
    box('#c42f19',-.46,.68,1.0,.048,D+.053,way(i)+2.12);
    box('#eda94d',-.76,.68,.064,.051,D+.06,way(i)+2.12);
    if(i>first){
      for(const z of [-8.5,-7.8,6.94,7.58,8.25]){
        box('#6e381e',.032,.085,.024,.08,z,X-.17);
        box('#6e381e',.032,.085,.024,.08,z,X+.17);
        box('#d7a056',.061,.36,.038,.048,z,X);
      }
      box('#70321f',-.48,.16,.91,.1,D+.07,X);
    }
  }
  for(const d of [-1,1]){
    const X=x+d*L/2;
    box('#fff1c8',.005,.28,.048,D*2,0,X);
    box('#b4753a',.034,.032,.014,D*2-.34,0,X-d*.11);
    for(const z of [-8.93,8.93]){
      box('#ecb356',-.54,.42,1.08,.36,z,X);
      box('#9e4923',.006,.21,.026,.21,z,X);
    }
  }
  return new THREE.Mesh(merge(a),paperMat());
}

// 落叶和炊烟共用一次绘制。按世界位置摆放，移动镜头不牵动纸片。
function air(){
  const geo=new THREE.BufferGeometry(),count=144;
  const xyz=new THREE.BufferAttribute(new Float32Array(count*3),3);
  const tones=new THREE.BufferAttribute(new Float32Array(count*3),3);
  geo.setAttribute('position',xyz);geo.setAttribute('color',tones);
  const r=rng(319),seeds=[];
  for(let j=0;j<count;j++){
    const f=new THREE.Color(j>=72?'#ddf8ff':j<30?'#fff5d8':j>=54?'#ffdf76':j%2?'#ea7324':'#f7ba44');
    tones.setXYZ(j,f.r,f.g,f.b);seeds.push(r()*TAU);
  }
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,vertexColors:true,
    uniforms:{unit:{value:1}},
    vertexShader:`uniform float unit; varying vec3 tint; varying float mist,glint;
      void main(){
        tint=color;mist=step(.53,color.b);
        glint=step(.64,color.g)*(1.-mist);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=unit*mix(.13+mist*max(0.,position.y-2.9)*.23+.18*glint,.14+.05*sin(position.x*6.),step(.94,tint.b));
      }`,
    fragmentShader:`varying vec3 tint; varying float mist,glint;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float d=mix(length(vec2(uv.x+uv.y,uv.x-uv.y)*vec2(.78,1.7)),length(uv),mist);
        d=mix(d,abs(uv.x)+abs(uv.y)+5.*abs(uv.x*uv.y),glint);
        gl_FragColor=vec4(tint+.53*glint*(1.-smoothstep(0.,.8,d)),(1.-smoothstep(.33,1.,d))*(.95-.64*mist+.57*step(.94,tint.b)));
        #include <colorspace_fragment>
      }`
  });
  const points=new THREE.Points(geo,material);points.frustumCulled=false;
  return {points,material,update(t,scale,open){
    material.uniforms.unit.value=scale;
    const n=open<-.68?count:72;
    geo.setDrawRange(0,n);
    for(let j=0;j<n;j++){
      const a=seeds[j];
      if(j<30){
        const u=(t*.39+j/3)%1;
        const page=Math.floor(j/3);
        xyz.setXYZ(j,way(page)+.04+u*u*.41,Math.abs(open-page)<.16?3.23+u*1.42:-3,-3.22);
      }else if(j<54){
        const u=(t*.15+a)%1;
        xyz.setXYZ(j,(j-30)*LAST/24+sin(t*1.3+a)*.6,.13+3.65*(1-u),sin(a*11)*5+cos(a+t));
      }else if(j>=72){
        const u=(t*.148+a)%1;
        xyz.setXYZ(j,-STEP+sin(a)*3.63+.35*cos(t*1.52+a),.23+4.47*(1-u),cos(a*9)*7.6+sin(t+a));
      }else{
        // 金屑沿装订线散开，掉头时沿原路径回落。
        const hinge=Math.floor(open),lift=sin(PI*(open-hinge));
        const rise=lift*(.7+2.4*Math.abs(cos(a)));
        xyz.setXYZ(j,way(hinge+.5)+rise*sin(a)*1.52,rise-.28,(j-54)*.9-7.4+lift*cos(3*a));
      }
    }
    xyz.needsUpdate=true;
  }};
}

function focusPass(target){
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,2);
  const mat=new THREE.ShaderMaterial({
    uniforms:{image:{value:target.texture},ratio:{value:1}},
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 coord;uniform sampler2D image;uniform float ratio;
      void main(){
        vec2 q=coord-.5;
        float focus=smoothstep(.19,.49,abs(q.y));
        vec2 d=vec2(ratio,1.)*focus*.0062;
        vec3 col=texture2D(image,coord).rgb;
        if(focus>.01){
          vec3 sum=4.*col;
          for(int i=0;i<8;i++){
            float t=float(i)*.785398;
            sum+=texture2D(image,coord+d*vec2(cos(t),sin(t))).rgb;
          }
          col=sum/12.;
        }
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        col*=vec3(1.04,.978,.9)*(1.025-.48*dot(q,q)+.29*(grain-.5));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat));
  return {scene,camera,mat};
}

export class BookScene {
  constructor(g,m){
    this.renderer=g.renderer;this.m=m;this.rustle=()=>g.sfx('paper');
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#341e14');
    this.camera=new THREE.PerspectiveCamera(36,1,.5,90);
    const low=!!window.__PT_LOW_END__,{tex,uv}=paperAtlas(low);
    this.uv=uv;
    const mat=(map,opts)=>new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,...opts});
    this.mats={
      card:mat(tex,{alphaTest:.42,vertexColors:true}),
      ground:mat(printGround(),{vertexColors:true}),
      print:mat(tex,{vertexColors:true}),
      ao:mat(tex,{transparent:true,depthWrite:false,opacity:.63,vertexColors:true}),
      cast:mat(tex,{color:'#572b16',transparent:true,depthWrite:false,opacity:.16,alphaTest:.055}),
      light:mat(tex,{vertexColors:true,transparent:true,depthWrite:false,opacity:.59,blending:THREE.AdditiveBlending})
    };
    this.pages=new Map();this.elapsed=0;this.step=0;
    this.first=m.story?-1:0;
    this.open=m.firstPage?0:m.previewForest?1:m.current;
    this.lift=0;this.fast=0;
    this.shadow=leafShadow(STEP,D);
    this.scene.add(this.shadow.mesh);
    const arrival=way(this.open);
    // 无图集的开发者自检包仍可用几何纸偶测试输入。
    const legacy=window.__PT_MOBILE__&&!window.__PT_LANTERN__;
    this.cast=legacy?null:bookCast(this.scene,uv,this.mats.light);
    this.actor=legacy?traveller():{g:new THREE.Group()};
    this.actor.g.position.set(arrival,.071,m.firstPage||this.open ? .84 : 3.16);
    this.air=air();this.scene.add(this.air.points);
    this.camX=arrival;this.camZ=.2;this.yaw=.46;
    this.floorRay=new THREE.Raycaster();this.floorPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
    this.point=new THREE.Vector3();this.screen=new THREE.Vector2();
    this.scene.add(binding(this.first),this.actor.g,new THREE.HemisphereLight('#fff2db','#f2b477',2.12));
    const sun=new THREE.DirectionalLight('#fff1d9',2.1);sun.position.set(-5,9,4);this.scene.add(sun);
    const feet=new Cards(uv);
    feet.flat('shade',0,0,0,1.4,.86,'#351705');
    this.footprint=feet.mesh(this.mats.ao);
    this.scene.add(this.footprint);
    this.target=new THREE.WebGLRenderTarget(1,1);
    this.fx=focusPass(this.target);
    this.low=low;this.resize();
    this.update(0,0,0);
  }
  resize(){
    const w=window.innerWidth,h=window.innerHeight,aspect=w/h;
    this.camera.aspect=aspect;
    this.camera.updateProjectionMatrix();
    this.height=clamp(9.8/aspect,14,22.8);
    this.width=this.height*aspect;
    const scale=Math.min(this.renderer.getPixelRatio(),(this.low?950:1520)/Math.max(w,h));
    this.target.setSize(Math.round(w*scale),Math.round(h*scale));
    this.fx.mat.uniforms.ratio.value=1/aspect;
    this.view();
  }
  view(){
    const intro=this.m.reduced?0:Math.pow(Math.max(0,1-this.elapsed/1.12),2);
    const cam=this.camera,pitch=.863+intro*.12+this.lift*.09;
    // 雪山高出纸屋。短屏和微信胶囊下留出月轮的位置，平滑跟随走位，不改变纸页曲面。
    const summit=clamp(-this.camX/STEP,0,1);
    const top=(window.__PT_TOP__||0)+50;
    const room=clamp(9.4-this.height*(.5-top/window.innerHeight),0,5.1)*summit;
    const aimZ=this.camZ-room*.8;
    const dist=(this.height+room*.92)*(1+.2*intro+.075*this.lift)/(2*Math.tan(cam.fov*PI/360));
    const edge=Math.min(8,Math.max(0,this.width*.39-3.95));
    const x=clamp(this.camX,way(this.first)+edge,LAST-edge);
    cam.position.set(x+.063*dist,.45+dist*sin(pitch),aimZ+dist*cos(pitch));
    cam.lookAt(x,.45,aimZ);cam.updateMatrixWorld();
  }
  go(i){
    this.goal={x:way(i),z:.28};this.m.destination=i;
  }
  tap(x,y){
    const s=this.screen.set(x/window.innerWidth*2-1,1-y/window.innerHeight*2);
    this.floorRay.setFromCamera(s,this.camera);
    const hit=this.floorRay.ray.intersectPlane(this.floorPlane,this.point);
    if(!hit)return;
    const i=clamp(Math.round(hit.x/STEP),this.first,ZONES.length-1);
    if((i!==this.m.index&&Math.abs(hit.z)<D&&Math.abs(hit.x-way(i))<STEP/2)||
       (hit.z<0&&Math.abs(hit.x-way(i))<2.45)){this.go(i);return;}
    this.m.destination=null;
    this.goal={x:clamp(hit.x,way(this.first)-3.3,LAST+3.3),z:clamp(hit.z,-1.04,3.98)};
  }
  stop(){this.goal=null;this.m.destination=null;}
  // 横向移动牵住纸角，松手后靠向脚下那一折。中途掉头可直接沿原弧线翻回。
  flip(x,dx,dt,index){
    const q=clamp(x/STEP,this.first,ZONES.length-1),base=Math.floor(q);
    const target=base+clamp((q-base-.18)/.64,0,1);
    const prev=this.open,limit=Math.max(dt*1.84,Math.abs(dx)/(.64*STEP));
    const goal=!dx?index:(target-prev)*dx<0?prev:target;
    this.open=this.m.reduced?index:prev+clamp(goal-prev,-limit,limit);
    const left=Math.floor(this.open),f=this.open-left;
    const t=f*(.36+.64*f*(3-2*f));
    // 连翻多折时减小镜头起伏。纸声从揭起开始，经过书脊时收尾。
    this.fast=damp(this.fast,clamp((Math.abs(dx)/Math.max(.001,dt)-6)/8,0,1),10,dt);
    this.lift=sin(t*PI)*(1-.78*this.fast);
    if(!this.m.reduced&&((prev<=left+.18&&f>.18)||(prev>=left+.82&&f<.82&&f>0)))this.rustle();
    this.shadow.update(way(left+.5),t);
    return {left,t};
  }
  update(dt,mx,mz){
    const model=this.m,hero=this.actor.g,p=hero.position;
    this.elapsed+=dt;
    let amount=Math.hypot(mx,mz),speed=5.9*Math.min(1,amount);
    if(amount>.03)this.stop();
    else if(this.goal){
      mx=this.goal.x-p.x;mz=this.goal.z-p.z;
      // 跨页先并入横向驿路，接近纸屋时拐入支路，避免斜穿沿路花坛。
      if(model.destination!==null&&Math.abs(mx)>1.5){
        mz=.92-p.z;
        if(Math.abs(mz)>.36)mx=clamp(mx,-.45,.45);
      }
      amount=Math.hypot(mx,mz);
      if(amount<.035){this.stop();amount=0;}
      else speed=Math.min(amount/Math.max(.001,dt),this.m.reduced?20:15,5.9+Math.max(0,amount-5)*1.3);
    }
    const x=p.x,z=p.z;
    if(amount>.03){
      p.x=clamp(p.x+mx/amount*speed*dt,way(this.first)-3.32,LAST+3.32);
      p.z=clamp(p.z+mz/amount*speed*dt,-1.04,3.98);
      this.yaw=angleDamp(this.yaw,Math.atan2(mx,mz),18,dt);
    }
    const moved=Math.hypot(x-p.x,z-p.z);
    this.step+=Math.min(moved*3.15,21*dt);
    if(!this.cast){hero.rotation.y=this.yaw;this.actor.pose(this.elapsed,moved>.001,this.step);}
    const i=clamp(Math.round(p.x/STEP),this.first,ZONES.length-1);
    const {left,t}=this.flip(p.x,p.x-x,dt,i);
    this.footprint.position.set(p.x,.071,p.z);
    this.footprint.scale.setScalar(1-.28*this.lift);
    p.y=.071+.32*this.lift*this.lift;
    const near=Math.hypot(p.x-way(i),p.z+.68)<1.97&&!this.goal;
    const changed=model.index!==i||model.near!==near;
    model.index=i;model.near=near;
    this.camX=damp(this.camX,p.x,speed>9?16:10,dt);
    this.camZ=damp(this.camZ,p.z*.48-.23,8,dt);this.view();
    const count=Math.min(4,Math.max(1,Math.ceil(this.width*.62/STEP)));
    for(let j=Math.max(this.first,i-count);j<=Math.min(i+count,ZONES.length-1);j++){
      let page=this.pages.get(j);
      if(!page){
        page=village(j,this.uv,this.mats,this.m.restored>j,!this.cast);
        page.leaf=coverLeaf(j,this.mats.card.map,this.uv,this.low,STEP,D);
        page.group.add(page.leaf.mesh);
        this.pages.set(j,page);this.scene.add(page.group);
        page.age=0;
      }
      page.age+=dt;
      const turning=t>0&&(j===left||j===left+1);
      page.leaf.mesh.visible=turning||j!==left;
      if(page.turning&&!turning)page.leaf.flatten();
      page.turning=turning;
      // 先合上离开的纸屋，翻过书脊后才展开对页。落地时带一点回弹。
      const exposed=j===left?1-t:j===left+1?t:0;
      const k=model.reduced?exposed:Math.min(clamp((exposed-.48)/.52,0,1),clamp(page.age/.66,0,1));
      if(page.last!==k){
        page.fold(k*k*(3-2*k));
        page.last=k;
      }
    }
    this.cast?.pose(p,model.reduced?0:this.elapsed,this.step,moved>.001,this.yaw,i,this.pages.get(i).last,way(i));
    if(t>0)turnLeaf(this.pages.get(left).leaf,this.pages.get(left+1).leaf,t);
    for(const [j,page] of this.pages)if(Math.abs(j-i)>count+1){
      this.scene.remove(page.group);page.leaf.dispose();this.free(page.group);this.pages.delete(j);
    }
    this.air.points.visible=!model.reduced&&this.elapsed>.6;
    if(this.air.points.visible)this.air.update(this.elapsed,this.target.height/this.height,left+t);
    return changed;
  }
  draw(){
    const r=this.renderer;
    r.setRenderTarget(this.target);r.render(this.scene,this.camera);
    r.setRenderTarget(null);r.render(this.fx.scene,this.fx.camera);
  }
  free(group){
    const geo=new Set();group.traverse(o=>{if(o.geometry)geo.add(o.geometry);});
    for(const g of geo)g.dispose();
  }
  dispose(){
    this.cast?.dispose();
    this.free(this.scene);this.free(this.fx.scene);
    for(const page of this.pages.values())page.leaf.dispose();
    this.shadow.mesh.material.dispose();
    this.mats.ground.map.dispose();
    for(const m of Object.values(this.mats))m.dispose();
    this.air.material.dispose();this.fx.mat.dispose();this.target.dispose();this.pages.clear();
  }
}
