import * as T from 'three';
import {rng,clamp} from './util.js';
import {print} from './lantern-print.js';
import {FieldLife,canopyWind} from './lantern-breeze.js';

// 地图纸张只有一张。小幅纤维版平铺叠印，近景保留颗粒，不扩大整张地形的纹理。
function fibres(stage,clouds){
  const r=rng(124);
  const tile=print(({c,line,poly,dot})=>{
    c.fillStyle='#b9b9b9';c.fillRect(0,0,256,256);
    for(let j=0;j<13400;j++){
      c.fillStyle=j%2?'#fff8df59':'#53291b54';
      c.fillRect(r()*256,r()*256,.38+r()*1.42,.32+r()*.76);
    }
    // 目录地纸上的短纤维、稻壳和印白小花，随世界移动，近看仍有清楚的纸纹。
    for(let j=0;j<610;j++){
      const x=r()*250+3,y=r()*250+3;
      const w=.75+r()*2.24;
      poly(j%2?'#582d1a75':'#51431850',x-w,y,x+w,y-1.68,x+.2,y+.63);
      if(j%7===0)dot(x+2,y+1.55,.71,'#693c2788');
    }
    for(let j=0;j<86;j++){
      const x=r()*250+3,z=r()*250+3;
      dot(x,z,.48+r()*.66,'#fffce6');
      if(j%3===0){
        line('#fff8cc',.95,x-1.48,z,x+1.48,z);
        line('#fff8cc',.95,x,z-1.76,x,z+1.76);
      }
    }
    for(let j=0;j<244;j++){
      const x=r()*250+3,z=r()*250+3;
      line(j%2?'#ffffdc53':'#765a4b43',.79,x-1,z-.62,x,z,x+1.86,z-.47);
      if(!(j%3))poly('#fff7cc49',x,z,x+1,z-2.13,x+2.68,z-2.85,x+2,z-.68);
    }
  },512);
  tile.wrapS=tile.wrapT=T.RepeatWrapping;
  stage.maps.set('ground-detail',tile);
  // 云影用一张可平铺的低分辨率遮片。云缝之间透出一束暖光，夜晚和雨天减弱。
  const veil=print(({c,dot})=>{
    for(const [x,y,r] of [[33,41,41],[72,40,35],[84,19,29],[144,164,39],[181,152,55],[210,143,27],[11,247,32],[238,11,26],[20,124,19]]){
      for(const i of [-256,0,256])for(const j of [-256,0,256]){
        const ink=c.createRadialGradient(x+i,y+j,0,x+i,y+j,r);
        ink.addColorStop(0,'#ffffffde');ink.addColorStop(.53,'#ffffffc7');ink.addColorStop(1,'#ffffff00');
        dot(x+i,y+j,r,ink);
      }
    }
  },128);
  veil.wrapS=veil.wrapT=T.RepeatWrapping;
  stage.maps.set('cloud-shadow',veil);
  const mat=stage.floor.material;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.fibreMap={value:tile};shader.uniforms.veilMap={value:veil};shader.uniforms.clouds=clouds;
    shader.fragmentShader='uniform sampler2D fibreMap,veilMap;uniform vec2 clouds;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 trailUv=vMapUv*${stage.floor.geometry.parameters.width.toFixed(1)};
      vec3 stock=texture2D(fibreMap,trailUv*.106).rgb;
      float grain=stock.g-.475;
      vec2 drift=(trailUv-vec2(.71,.23)*clouds.x)*vec2(.031,.049);
      float cloud=texture2D(veilMap,drift).a;
      float sunbeam=texture2D(veilMap,drift*1.48+vec2(.26,.59)).a;
      // 用缓慢起伏和短纤维剪路缘，取景拉近时仍保持一条清楚的边线。
      float paperEdge=diffuseColor.a+.099*sin(dot(trailUv,vec2(4.3,-4.8)))
        +.054*sin(dot(trailUv,vec2(8.9,13.1)))+.092*grain;
      float grass=smoothstep(.42,.54,paperEdge);
      vec3 meadow=diffuseColor.rgb*(1.+grain*1.08)+max(0.,grain-.285)*vec3(2.,1.8,1.26);
      vec3 path=vec3(1.,.818,.516)*(1.+.187*grain);
      vec3 sunlit=vec3(.14,.09,.022)*sunbeam;
      diffuseColor.rgb=mix(path,meadow,grass)*(1.+clouds.y*(sunlit-cloud*vec3(.31,.23,.115)));
      diffuseColor.a=1.;
      `);
  };
  // 接触影只需椭圆衰减。缩远时不采相邻的白纸图格，避免灌木和屋檐下出现矩形细线。
  const [l,b,h,v]=stage.uv.shade;
  const tileUV=new T.Vector4((l+h)*.5,(b+v)*.5,2/(h-l),2/(v-b));
  stage.shadow.onBeforeCompile=shader=>{
    shader.uniforms.tileUV={value:tileUV};
    shader.fragmentShader='uniform vec4 tileUV;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 radius=(vMapUv-tileUV.xy)*tileUV.zw;
      diffuseColor.a*=.74*(1.-smoothstep(.0,.965,length(radius)));
    `);
  };
}

// 地上的灯晕和灯旁的萤点共用一次绘制。以深度衰减透明度，避免远景发光穿过雾层。
function lanterns(stage){
  const geo=new T.BufferGeometry(),pos=[],uv=[],params=[],indices=[];
  function light({x,z,r,y},id=-1){
    for(let k=y?4:0;k<(y?5:4);k++){
      const b=pos.length/3;
      for(let i=0;i<4;i++){
        pos.push(x,y||.012,z);uv.push(i%2*2-1,i<2?-1:1);params.push(r,id,k);
      }
      indices.push(b,b+1,b+2,b+2,b+1,b+3);
    }
  }
  for(const o of stage.lampPools)light(o);
  for(const o of stage.windowLights)light(o);
  stage.lights.forEach(({glow},i)=>light({x:glow.position.x,z:glow.position.z,r:3.85},i));
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('wick',new T.Float32BufferAttribute(params,3));
  geo.setIndex(indices);
  const glow=new T.Vector4(),haze=new T.Vector2();
  const mat=new T.ShaderMaterial({
    uniforms:{glow:{value:glow},haze:{value:haze}},transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`attribute vec3 wick;uniform vec4 glow;uniform vec2 haze;
      varying vec2 coord;varying float dim;
      void main(){
        coord=uv;
        vec3 p=position;
        float phase=position.x*7.+position.z*4.7+wick.z*19.;
        float t=glow.x+phase;
        float activeLight=wick.y < 0. ? .87 : (wick.y<=glow.z ? 1. : .45);
        vec4 mv;
        if(wick.z<.5){
          p.xz+=uv*wick.x;
          mv=modelViewMatrix*vec4(p,1.);
          dim=(.032+.63*glow.y)*(.93+.055*sin(3.*t)+.025*sin(7.*t));
        }else if(wick.z>3.5){
          mv=modelViewMatrix*vec4(p,1.);
          mv.xy+=uv*wick.x;
          dim=glow.w*glow.y*(.83+.13*sin(t*1.77)+.04*sin(t*5.41));
        }else{
          p+=vec3(sin(t*.73),.96+.59*sin(t*.84+phase),cos(t*.41))*vec3(1.43,1.,.79);
          mv=modelViewMatrix*vec4(p,1.);
          mv.xy+=uv*(.13+.047*sin(t));
          dim=(.34+.52*glow.y)*(.6+.39*sin(2.1*t))*glow.w;
        }
        dim*=activeLight*(1.-smoothstep(haze.x,haze.y,-mv.z));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying vec2 coord;varying float dim;
      void main(){
        float a=max(0.,1.-length(coord));
        gl_FragColor=vec4(1.,.54+.26*a,.14+.19*a,dim*a*a);
      }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.renderOrder=-.7;mesh.frustumCulled=false;
  stage.root.add(mesh);return {glow,haze};
}

// 远岸、深槽、浅水和涟漪都取样地图的河床，桥下保留原有的木板。
function riverSurface(stage,land){
  const width=stage.floor.geometry.parameters.width,bridges=land.crossings.length;
  const plane=new T.PlaneGeometry(width,6.4,width*2,2).rotateX(-Math.PI/2);
  const v=plane.attributes.position;
  for(let i=0;i<v.count;i++)v.setZ(i,v.getZ(i)+land.riverAt(v.getX(i)));
  const mat=new T.ShaderMaterial({
    fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),clock:{value:0},sun:{value:1},rain:{value:0},
      bed:{value:stage.floor.material.map},stepAt:{value:new T.Vector3(0,0,2)},last:{value:new T.Vector3(0,0,2)},bridges:{value:land.crossings}},
    vertexShader:`varying vec3 coords;
      #include <fog_pars_vertex>
      void main(){
        coords=vec3(position.x,(uv.y-.5)*6.4,position.z);
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`uniform float clock,sun,rain,bridges[${bridges}];
      uniform sampler2D bed;
      uniform vec3 stepAt,last;varying vec3 coords;
      #include <fog_pars_fragment>
      float ripple(vec3 centre){
        float d=length(coords.xz-centre.xy)-.1-centre.z*1.44;
        return (1.-smoothstep(.0,.061,min(abs(d),abs(d+.21))))*max(0.,1.-centre.z);
      }
      void main(){
        float x=coords.x,z=coords.y,t=clock;
        float bridge=10.;
        for(int i=0;i<${bridges};i++)bridge=min(bridge,abs(bridges[i]-x));
        if(bridge<2.025)discard;
        float flow=sin(x*.8-t*1.6+z*2.)+.43*sin(z*7.+x-t*.9);
        float shore=abs(z)+.073*flow;
        if(shore>3.12)discard;
        float crest=sin(z*14.+flow*1.6+t),wave=sin(x*3.1-t*2.9+z*.82+1.8*flow);
        vec2 offset=vec2(.06*flow+.064*crest,.062*crest+.036*wave);
        vec3 floorColor=texture2D(bed,.5+(vec2(coords.x,-coords.z)+offset)/${width.toFixed(1)}).rgb;
        float sky=.5+.5*sin(1.36*z+x*.42-t*.83+flow*.46);
        float shallow=smoothstep(1.77,2.18,shore);
        vec3 deep=mix(vec3(.008,.076,.17),vec3(.015,.28,.37),sky);
        vec3 mint=mix(vec3(.03,.44,.47),vec3(.35,.83,.61),sky);
        vec3 c=mix(mix(deep,mint,shallow),floorColor,.45+.18*shallow);
        float edge=1.-smoothstep(.01,.064,abs(shore-2.99));
        float foam=edge*(.45+.43*wave)+.24*(1.-smoothstep(.0,.042,abs(shore-1.98)));
        float fleck=smoothstep(1.62,1.97,crest+wave)*(.68+.32*sin(x*1.8+z*4.3-t));
        float wakes=ripple(stepAt)+ripple(last);
        if(rain>.0){
          vec2 tile=coords.xz*.89;
          vec3 hash=fract(floor(tile).xyx*vec3(.1031,.103,.0973));
          hash+=dot(hash,hash.yzx+33.33);
          hash=fract((hash.xxy+hash.yzz)*hash.zyx);
          float a=fract(t*.83+hash.z);
          float d=length(fract(tile)-.25-.5*hash.xy);
          wakes+=rain*max(0.,1.-a*2.07)*.35*(1.-smoothstep(.0,.022,abs(d-a*.47)));
        }
        c*=mix(vec3(.15,.27,.66),vec3(1.),sun);
        c+=vec3(.54,.88,.85)*(.48*foam+.66*wakes)*(.56+.44*sun);
        c+=mix(vec3(.3,.7,1.),vec3(1.,.88,.52),sun)*fleck*(.26+sky*.52);
        gl_FragColor=vec4(c*mix(.58,1.,smoothstep(2.,2.7,bridge)),1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  const water=new T.Mesh(plane,mat);
  water.position.y=.035;stage.root.add(water);return mat.uniforms;
}

// 只在遮住纸偶的部分让纸景透空。先照顾正在起手的敌人，避免树冠把攻击动作挡住。
function sightLine(material,focus,fox,foes){
  material.onBeforeCompile=shader=>{
    shader.uniforms.traveller={value:focus};shader.uniforms.partner={value:fox};
    shader.uniforms.foes=foes.points;shader.uniforms.visibleFoes=foes.count;
    shader.vertexShader='varying vec3 scenePoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #ifdef USE_INSTANCING
        scenePoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
        scenePoint=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif
      #include <project_vertex>`);
    shader.fragmentShader=`uniform vec3 traveller,partner;varying vec3 scenePoint;
    uniform vec3 foes[6];uniform int visibleFoes;
    float cover(vec3 point){
      vec3 dir=normalize(cameraPosition-point);
      vec3 off=scenePoint-point;
      float z=dot(dir,off);
      return z<.04?0.:(1.-smoothstep(.71,1.01,length(off-dir*z)));
    }
    `+shader.fragmentShader.replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      float mask=max(cover(traveller),cover(partner));
      for(int i=0;i<6;i++){
        if(i>=visibleFoes)break;
        mask=max(mask,cover(foes[i]));
      }
      if(mask>.01&&fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.005837))))<mask)discard;
    `).replace('#include <opaque_fragment>',`
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      outgoingLight*=vec3(1.,.979,.933)*(.878+.24*grain);
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey=()=> 'lantern-sight-v1';
}
const fixedTime={day:0,dusk:.276,night:.5},fixedWeather={clear:0,rain:1,storm:3};

// 固定昼夜只改日照相位，风、雨、水和萤火仍按真实经过的时间运动。
export function climate(t,world){
  const phase=fixedTime[world?.time]??(t%168)/168;
  const dark=clamp((.3-Math.cos(phase*Math.PI*2))*.99,0,1);
  const weather=fixedWeather[world?.weather];
  const cycle=weather??Math.floor(t/35)%4;
  const rain=cycle===1||cycle===3;
  const onset=weather===undefined?Math.min(1,t%35/3,(35-t%35)/3):1;
  return {phase,dark,cycle,rain,onset};
}

export class Atmosphere{
  constructor(stage,land){
    this.stage=stage;this.land=land;this.flow=riverSurface(stage,land);
    this.clouds={value:new T.Vector2()};
    fibres(stage,this.clouds);
    this.focus=new T.Vector3();this.fox=new T.Vector3();
    this.foes={points:{value:Array.from({length:6},()=>new T.Vector3())},count:{value:0}};
    this.field=new FieldLife(stage,land);
    for(const mat of new Set([stage.paper,stage.canopy,this.field.mesh.material,...stage.scenery.map(o=>o.material)]))
      sightLine(mat,this.focus,this.fox,this.foes);
    canopyWind(stage.canopy,this.field.wind);
    canopyWind(stage.gardenCast.material,this.field.wind);
    const random=rng(land.id),data=this.drops=[];
    for(let i=0;i<165;i++)data.push([random()*29-14.5,random()*28-14,random()*10]);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(data.length*6),3));
    this.stream=new T.LineSegments(geo,new T.LineBasicMaterial({transparent:true,depthWrite:false}));
    this.stream.frustumCulled=false;stage.root.add(this.stream);
    this.time=0;this.lastStep=-1;this.sky=0;
  }
  update(g,dt){
    const {stage:s,land:l,flow}=this,p=g.player;
    this.focus.set(p.x,.75,p.z);this.fox.copy(s.fox.visible?s.fox.position:this.focus);this.fox.y=.47;
    const {points,count:visible}=this.foes;
    visible.value=0;
    for(const threats of [true,false])for(const e of g.enemies){
      if(visible.value===points.value.length)break;
      if(e.dead||e.resting||e.hidden||!e.inView||!!(e.plan||e.leader)!==threats)continue;
      points.value[visible.value++].set(e.x,(e.y||0)+.52,e.z);
    }
    const t=this.time+=dt;
    const {phase,dark,cycle,rain,onset}=climate(t,l.world);
    this.name=(dark>.8?'夜':phase<.25||phase>.75?'昼':phase>.5?'晨':'暮')+' · '+['晴','细雨','落叶','风雨'][cycle];
    const shower=rain?onset:0;
    const light=(1-dark*.68)*(1-shower*.17);
    const dusk=(1-Math.abs(2*dark-1))*.46;
    g.world.night=dark;
    this.clouds.value.set(g.reducedMotion?0:t,(1-dark*.76)*(1-shower*.6));
    const angle=phase*Math.PI*2;
    g.sun.position.set(p.x-6.7*Math.cos(angle),14.5-dusk*8,p.z-4.9-3.3*Math.sin(angle));g.sun.target.position.set(p.x,0,p.z);
    const cast=s.gardenCast;
    cast.matrix.set(1,(p.x-g.sun.position.x)/g.sun.position.y,0,0, 0,0,0,.018, 0,(p.z-g.sun.position.z)/g.sun.position.y,1,0, 0,0,0,1);
    cast.matrixWorldNeedsUpdate=true;
    cast.material.opacity=(.205+.055*dusk)*light*(1-.36*shower);
    g.sun.intensity=light*(1.52-.32*shower);g.hemi.intensity=light*1.73+.36;
    g.sun.color.set(0xfff2dd).lerp(this.sunset??=new T.Color(0xff9864),dusk*1.67).lerp(this.moon??=new T.Color(0x87baff),dark);
    g.hemi.color.set(0xfafaff).lerp(this.cool??=new T.Color(0x9abafd),dark);
    g.lamp.intensity=.17+dark*4.75;
    const range=g.scene.fog.far;
    g.weather.update(g,dt);
    g.scene.fog.far=range;
    if(g.story.talk){g.scene.fog.near=13;g.scene.fog.far=29;}
    g.weather.layer.set(.09*Math.sin(t*.39),(.052+.026*Math.sin(t*.33))*light,cycle===3?Math.max(0,1-(t%11)*5)*.21:0,dusk+dark*.71);
    g.weather.state.z=Math.max(shower,dark);g.weather.state.w=.047+.038*dark;g.weather.mesh.visible=true;
    g.scene.fog.color.set(0xf4d09b).lerp(this.mist??=new T.Color(0xaddaca),shower*.72)
      .lerp(this.sunset,dusk).lerp(this.nightFog??=new T.Color(0x213066),dark);
    g.scene.background.copy(g.scene.fog.color);
    s.paper.color.set(0xfffcf5).lerp(this.eveningTint??=new T.Color(0xffd197),dusk*1.45)
      .lerp(this.nightTint??=new T.Color(0x9eb3f4),dark);
    s.canopy.color.copy(s.paper.color);
    // 屏外营地亮起警戒箭头时仍可观鸟，近身和起手时给战斗让出视野。
    const fighting=g.enemies.some(e=>!e.dead&&!e.resting&&!e.hidden&&e.inView&&
      (e.plan||e.leader||(p.x-e.x)**2+(p.z-e.z)**2<49));
    this.field.update(g,t,dark,rain,cycle===2,fighting);
    s.shadow.opacity=.64+.08*dark;
    for(const item of s.scenery){
      const tint=item.material.color.copy(s.paper.color).multiplyScalar(1.04-shower*.1);
      if(item.userData.lit)tint.lerp(this.candle??=new T.Color(0xffc686),dark*.52);
    }
    const {glow,haze}=this.halos??=lanterns(s);
    glow.set(g.reducedMotion?0:t,dark,3*(g.story.page-1)+g.story.leg,g.story.talk?0:1);
    haze.set(g.scene.fog.near,g.scene.fog.far);
    for(const [i,lamp] of s.lights.entries()){
      const active=i<=3*(g.story.page-1)+g.story.leg;
      lamp.glow.material.opacity=(active?.38:.12)+(active?.39:.32)*dark;
      lamp.glow.scale.setScalar(1.64+dark*(active?2.34:1.57));
      lamp.post.material.color.setScalar(active?1:.71+.14*dark);
    }
    flow.clock.value=t;flow.sun.value=light;flow.rain.value=rain?onset:0;
    const wet=l.depth(p.x,p.z);
    const step=Math.floor(p.bob/Math.PI);
    flow.last.value.z+=dt;flow.stepAt.value.z+=dt;
    if(wet&&p.moving&&this.lastStep!==step){
      flow.last.value.copy(flow.stepAt.value);
      flow.stepAt.value.set(p.x,p.z,0);
      this.lastStep=step;
    }
    const attr=this.stream.geometry.attributes.position;
    const wind=.75+.41*Math.sin(t);
    this.stream.visible=!g.reducedMotion;
    this.stream.material.color.set(rain?0xc6f3ff:cycle===2?0xf0a347:0xffef9f);
    this.stream.material.opacity=rain?onset*.58:.78;
    const count=rain?this.drops.length:cycle===2?66:35;
    this.stream.geometry.setDrawRange(0,count*2);
    for(let i=0;i<count;i++){
      const [u,v,y]=this.drops[i],k=t*(rain?14:cycle===2?1.47:.39);
      const a=(y+10-k%10)%10,b=rain?-a*.24:Math.sin(t+y)+a*.4;
      const x=p.x+u+b*wind,z=p.z+v;
      attr.setXYZ(i*2,x,a,z);attr.setXYZ(i*2+1,x+(rain?-.113:.079),a+(rain?.47:.048),z+.042);
    }
    attr.needsUpdate=true;
  }
}
