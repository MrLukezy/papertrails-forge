import * as T from 'three';

// 每格从底部到不透明像素的距离（百分比）。用脚底作斜切原点，
// 避免尾巴、翅膀或翻滚帧的透明留白把影子推离角色。
const feet={
  'ashi-reel':[11,4,4,4,2,4,4,4,5,5,11,9,5,5,5,5],
  'aling-reel':[4,5,9,4,5,3,3,3,3,4,2,3,5,5,8,6],
  'fox-reel':[25,18,13,13,10,17,27,22,15,16,16,16,19,20,31,20],
  'home-reel':[4,4,4,4,7,8,7,8,6,6,6,6,11,11,11,10],
  'party-reel':[1,1,3,1,5,6,15,5,6,6,9,6,5,5,5,5],
  'ink-reel':[5,11,17,6,12,12,12,13,19,18,17,18],
  'mist-reel':[11,14,12,11,9,9,9,9],
  'wild-reel':[5,6,6,7,6,10,10,6,25,21,21,22,26,26,26,26]
};

// 同一批顶点同时绘制纸偶轮廓与靴底接触暗部。z 只用来区分两张纸。
function paper(){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([
    -.5,0,0, .5,0,0, -.5,1,0, .5,1,0,
    -.5,0,1, .5,0,1, -.5,1,1, .5,1,1
  ],3));
  geo.setIndex([0,1,2,2,1,3,4,5,6,6,5,7]);
  return geo;
}
const vertexShader=`
  uniform vec2 slope,dimensions,haze;
  #ifdef USE_INSTANCING
    attribute vec4 cell;
    attribute float foot;
  #else
    uniform vec4 cell;
    uniform float foot;
  #endif
  varying vec2 local;
  varying vec4 tile;
  varying vec3 shade;
  void main(){
    mat4 pose=modelMatrix;
    #ifdef USE_INSTANCING
      pose=pose*instanceMatrix;
    #endif
    vec3 origin=pose[3].xyz;
    float rise=max(0.,origin.y);
    local=position.xy+vec2(.5,0.);
    tile=cell;
    // 纸片向镜头后方倾斜，透明边距本身也有横向位移。
    // 仅修正图集留白和小狐已下移的部分，不抵消跑跳高度。
    vec3 heel=pose[1].xyz*(foot*dimensions.y);
    vec2 ground=origin.xz+heel.xz;
    ground.y-=.68*max(0.,heel.y+min(0.,origin.y));
    if(position.z>.5){
      ground+=(local-.5)*vec2(.77,.36)*dimensions.x*length(pose[0].xyz);
    }else{
      // 甲虫帧底边有下一排蜗牛的碎片，裁去脚底外的透明带。
      local.y=mix(max(0.,foot-.018),1.,position.y);
      vec2 card=vec2(position.x,local.y-foot)*dimensions;
      vec3 delta=mat3(pose)*vec3(card,0.);
      // 保留翻面和动作倾斜，削弱仅用于俯视相机的纸片后仰。
      ground+=vec2(delta.x,delta.z*.14)+slope*(delta.y+rise);
    }
    vec4 mv=viewMatrix*vec4(ground.x,.043,ground.y,1.);
    shade=vec3(position.z,rise,1.-smoothstep(haze.x,haze.y,-mv.z));
    gl_Position=foot<0.?vec4(2.,2.,2.,1.):projectionMatrix*mv;
  }`;
const fragmentShader=`
  uniform sampler2D sheet;
  uniform vec3 ink;
  uniform float density;
  varying vec2 local;
  varying vec4 tile;
  varying vec3 shade;
  void main(){
    float alpha;
    if(shade.x>.5){
      vec2 radius=2.*local-1.;
      float mask=max(0.,1.-dot(radius,radius));
      alpha=mask*mask*.46/(1.+shade.y*4.);
    }else{
      // 远离脚底时半影渐宽。限制采样在当前格内，避免带上相邻动作。
      float r=.004+.008*local.y+.006*min(1.,shade.y);
      vec2 d=r*tile.zw;
      vec2 p=tile.xy+clamp(local,vec2(r),vec2(1.-r))*tile.zw;
      float a=texture2D(sheet,p).a*.44;
      a+=.14*(texture2D(sheet,p+d).a+texture2D(sheet,p-d).a+
        texture2D(sheet,p+vec2(d.x,-d.y)).a+texture2D(sheet,p+vec2(-d.x,d.y)).a);
      alpha=a*density*(1.-.24*local.y)/(1.+.58*shade.y);
    }
    gl_FragColor=vec4(ink,alpha*shade.z);
    #include <colorspace_fragment>
  }`;

export class PaperShadows{
  constructor(){
    this.sunset=new T.Color('#15102f');
    this.light={
      slope:{value:new T.Vector2()},ink:{value:new T.Color()},
      density:{value:.46},haze:{value:new T.Vector2(14,34)}
    };
  }
  update(g,night){
    const {position:p,target,intensity}=g.sun,q=target.position;
    const {slope,ink,density,haze}=this.light;
    const h=Math.max(5,p.y-q.y),dark=night?1:g.world.night;
    slope.value.set((q.x-p.x)*1.36/h,(q.z-p.z)*1.16/h);
    ink.value.set('#562a35').lerp(this.sunset,dark);
    density.value=.3+.15*Math.min(1,intensity*.5)+.11*dark;
    haze.value.set(g.scene.fog.near,g.scene.fog.far);
  }
  attach(actor,sheet){
    const geo=paper(),{width,height}=actor.geometry.parameters;
    const uniforms={...this.light,dimensions:{value:new T.Vector2(width,height)},
      sheet:{value:actor.material.map},cell:{value:new T.Vector4()},foot:{value:0}};
    const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true});
    let shadow;
    if(actor.isInstancedMesh){
      // 与怪物共用位姿和 UV 缓冲，每张图集只追加一次绘制。
      const capacity=actor.instanceMatrix.count;
      shadow=new T.InstancedMesh(geo,mat,capacity);
      shadow.instanceMatrix=actor.instanceMatrix;shadow.count=0;
      geo.setAttribute('cell',actor.geometry.attributes.cell);
      const foot=new T.InstancedBufferAttribute(new Float32Array(capacity),1);
      geo.setAttribute('foot',foot.setUsage(T.DynamicDrawUsage));
      const offsets=feet[sheet+'-reel'];
      // 图集末行的散墨和命中特效没有落脚点。
      shadow.stamp=(i,n)=>foot.setX(i,n<offsets.length?offsets[n]*.01:-1);
      shadow.sync=()=>{
        shadow.count=actor.count;
        if(shadow.count)foot.needsUpdate=true;
      };
    }else{
      shadow=new T.Mesh(geo,mat);
      // 过场也会直接切帧，绘制前再读一次源图和裁剪框。
      shadow.onBeforeRender=()=>{
        const {uv}=actor.geometry.attributes,{sheet,frame}=actor.userData;
        uniforms.sheet.value=actor.material.map;
        uniforms.foot.value=(feet[sheet]?.[frame]||0)*.01;
        const x=uv.getX(2),y=uv.getY(2);
        uniforms.cell.value.set(x,y,uv.getX(1)-x,uv.getY(1)-y);
      };
    }
    shadow.renderOrder=-.5;shadow.frustumCulled=false;
    actor.add(shadow);
    return shadow;
  }
}
