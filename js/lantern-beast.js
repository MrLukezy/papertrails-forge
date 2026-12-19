import * as T from 'three';
import {applyDefense,defPct} from './balance.js';
import {beat} from './lantern-feel.js';

// 只在正篇街灯前使用。三层墨甲各 910 点生命，破壳暴露核心的短窗口仍然保留。
export const streetHp=2730;
const phases=['墨甲','噬灯','烬心'];
const moves=[['slash','wave'],['seal','slash','wave'],['slash','seal','wave']];
const names={slash:'裂灯斩 · 移到红线之间',seal:'噬灯阵 · 回到青圈或撤远',wave:'墨环 · 迎着光圈翻滚'};
const tint=[0xffffff,0xffdfab,0xffac91];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const width=.47,gap=2.55,length=5.8,inside=2,outside=6.4,band=.32;
const span=16;

// 预警只用一张透明平面。着色与判定共用世界坐标和尺寸，纸纹里的金边显示剩余前摇。
function makeSign(stage){
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{
      kind:{value:0},charge:{value:0},flare:{value:0},axis:{value:new T.Vector2()},
      extra:{value:0},quiet:{value:0}
    },
    vertexShader:`
      varying vec2 point;
      void main(){
        point=vec2(position.x,-position.y)*${span.toFixed(1)};
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 point;
      uniform float kind,charge,flare,extra,quiet;
      uniform vec2 axis;
      float line(float d,float w){return 1.-smoothstep(w-.02,w+.02,abs(d));}
      void main(){
        vec3 vermilion=vec3(.86,.032,.007),gold=vec3(1.,.71,.13),ivory=vec3(1.,.96,.59);
        float mark,edge,progress;
        if(kind<.5){
          vec2 p=vec2(dot(point,axis),dot(point,vec2(-axis.y,axis.x)));
          float row=clamp(floor(p.y/${gap}+.5),-1.-extra,1.+extra);
          float side=abs(p.y-row*${gap});
          edge=max(abs(p.x)-${length},side-${width});
          progress=(p.x+${length})/(2.*${length});
          // 双排金色剪纸箭羽。命中后只短暂保留余火。
          float cut=abs(fract((p.x+.68*side)*.86-.75*charge*(1.-quiet))-.5);
          mark=max(line(cut,.036)*step(side,.36),line(side,.025)*.52);
        }else{
          float r=length(point);
          progress=fract(atan(point.x,point.y+.0001)/6.2831853+1.);
          if(kind<1.5){
            edge=max(r-${outside},${inside.toFixed(1)}-r);
            if(r<${inside.toFixed(1)}){
              float goldEdge=line(r-1.88,.044);
              float dash=step(fract(progress*12.),.58)*line(r-1.68,.042);
              gl_FragColor=vec4(mix(vec3(.01,.42,.34),vec3(.44,1.,.78),max(goldEdge,dash)),
                (.22+.78*max(goldEdge,dash))*(1.-flare));
              return;
            }
            // 十二瓣灯花向内合拢，让青色安全区始终留白。
            float fold=abs(fract(progress*12.)-.5);
            float petal=r+.95*fold;
            mark=max(line(petal-6.18,.063),line(petal-3.24,.052));
            mark=max(mark,line(petal-5.8+charge*3.2,.06));
            mark=max(mark,line(fold,.013)*smoothstep(3.8,5.,r)*.62);
          }else{
            edge=abs(r-1.23)-.24;
            mark=step(fract(progress*12.),.55)*line(r-1.24,.13);
          }
        }
        if(edge>.07)discard;
        float border=line(edge,.055);
        float fill=.2+.19*charge;
        vec3 dye=mix(vermilion,vec3(.4,.004,.028),extra*.36);
        vec3 ink=mix(dye,gold,mark*.8);
        ink=mix(ink,mix(vec3(.28,.008,.012),ivory,step(progress,charge)),border);
        float alpha=max(fill,max(border,.7*mark));
        if(flare>0.){
          ink=mix(gold,ivory,mark);
          alpha=max(alpha,.76-.34*quiet)*(1.-flare);
        }
        gl_FragColor=vec4(ink,alpha);
      }`
  });
  const o=new T.Mesh(new T.PlaneGeometry(1,1),mat);
  o.rotation.x=-Math.PI/2;o.scale.setScalar(span);o.renderOrder=1;
  o.visible=false;stage.root.add(o);
  return o;
}

// 以玩家位置为中心锁定平行纸锋，沿起手时兽与人的连线展开。二相之后会合拢灯阵。
function lock(b,kind,phase){
  const {g,leader:e,center}=b,p=g.player;
  const dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz);
  const origin=kind==='slash'?p:kind==='seal'?center:e;
  return {kind,x:origin.x,z:origin.z,u:d>.05?dx/d:0,v:d>.05?dz/d:1,
    wind:kind==='seal'?1.55:kind==='slash'?1.12:.94,extra:phase===2?1:0};
}
function hits(a,p){
  const x=p.x-a.x,z=p.z-a.z;
  if(a.kind==='seal'){
    const r=Math.hypot(x,z);
    return r>=inside&&r<=outside;
  }
  const side=Math.abs(z*a.u-x*a.v);
  const row=Math.min(1+a.extra,Math.round(side/gap));
  return Math.abs(x*a.u+z*a.v)<=length&&Math.abs(side-row*gap)<=width;
}

export class StreetBeast{
  constructor(b){
    this.sign=makeSign(b.stage);
    this.phase=0;this.index=0;
  }
  get title(){return '街灯兽 · '+phases[this.phase];}
  get color(){return tint[this.phase];}
  get motion(){return this.cast?'charge':this.flash>0?'release':null;}
  mount(body){
    body.material.transparent=true;
    body.material.forceSinglePass=true;
    body.renderOrder=2;
  }
  // 兽身是大幅立纸。守灯成功或回青圈时若挡住阿拾，让出人物和安全区。
  reveal(b,dt){
    const e=b.leader,p=b.g.player,m=b.body.material;
    const blocks=o=>Math.abs(e.x-o.x)<1.55&&e.z>=o.z-.15&&e.z<o.z+3.6;
    const alpha=blocks(p) ? .5 : this.cast?.kind==='seal'&&blocks(b.center) ? .62 : 1;
    m.opacity+=(alpha-m.opacity)*(1-Math.exp(-dt*21));
  }
  cancel(b){
    this.cast=null;this.flash=0;this.sign.visible=false;
    b.ringT=0;b.stage.wave.visible=false;
    b.attack=b.leader.diving?3.6:2.2;
  }
  // 纸钉命中还会走等级减伤。先反算本层最后一击，避免在实际生命尚未到线时越层。
  clip(e,n,left){
    // 街灯兽取入场时的玩家等级，交锋中玩家只可能升级，故无越级惩罚。
    return applyDefense(n,e.lv,e.lv)>=left?left/(1-defPct(e.lv)):null;
  }
  land(b){
    const {g,leader:e,center:o}=b,p=g.player;
    this.phase++;this.index=0;
    e.diving=false;e.plates--;
    const guarded=distance(p,o)<inside;
    b.durability-=guarded?6:52;
    g.sfx('break');beat(g,'boss',e);
    if(guarded){
      p.hp=Math.min(g.rogue.stats.maxHp,p.hp+2);
      g.syncHearts();g.toast('护灯成功 · 灯火回暖');
    }else g.toast('街灯受创 · 耐久 −52');
    g.fx.wave(o.x,o.z,inside,guarded?0x69f2bf:0xff7534);
    g.confetti.burst(o.x,.8,o.z,18,['#ffdf78','#ec582a','#fff3ac'],5);
    b.attack=.22;
  }
  release(b,a){
    const {g,leader:e}=b;
    this.cast=null;this.flash=.24;
    this.sign.material.uniforms.flare.value=.01;
    b.attack=[3.65,3.25,2.95][this.phase];
    this.index++;
    beat(g,'boss',e);
    if(a.kind==='wave'){
      b.origin=a;b.ringT=.001;g.sfx('spit');
      return;
    }
    g.sfx('break');
    if(a.kind==='slash'){
      for(let i=-1-a.extra;i<=1+a.extra;i++)
        g.sparks.burst(a.x-a.v*i*gap,a.z+a.u*i*gap,0xffce57,2);
    }else{
      g.fx.wave(a.x,a.z,outside,0xff6a39);
      g.fx.wave(a.x,a.z,inside,0x7af5d8);
    }
    if(hits(a,g.player))g.hurtPlayer(2,a.kind==='slash'?'裂灯斩':'噬灯阵');
  }
  tick(b,dt){
    const {leader:e,g,stage:s}=b,p=g.player;
    if(e.resting){this.cancel(b);return '回到街灯旁';}
    if(e.diving){
      if((b.attack-=dt)<=0)this.land(b);
      return '街灯兽扑灯 · 快回灯圈！';
    }
    const u=this.sign.material.uniforms;
    if(this.flash>0){
      this.flash-=dt;this.sign.visible=this.flash>0;
      u.flare.value=1-this.flash/.24;
    }
    if(b.ringT){
      const before=b.ringT*3.35,d=distance(p,b.origin);
      b.ringT+=dt;
      const r=b.ringT*3.35;
      s.wave.visible=true;s.wave.position.set(b.origin.x,.12,b.origin.z);s.wave.scale.setScalar(r);
      if(r>9){s.wave.visible=false;b.ringT=0;}
      if(!b.origin.spent&&d>=before-band&&d<=r+band){
        b.origin.spent=true;g.hurtPlayer(2,'墨环');
        if(b.fallen)return '';
      }
    }
    b.attack=Math.max(0,b.attack-dt);
    if(!this.cast&&b.attack<=0&&!b.ringT&&e.inView&&distance(e,p)<7){
      const order=moves[this.phase],a=this.cast=lock(b,order[this.index%order.length],this.phase);
      b.attack=a.wind;g.sfx('charge');
      this.sign.visible=true;this.sign.position.set(a.x,.105,a.z);
      u.kind.value=a.kind==='slash'?0:a.kind==='seal'?1:2;
      u.quiet.value=g.reducedMotion?1:0;
      u.axis.value.set(a.u,a.v);u.extra.value=a.extra;u.flare.value=0;
    }
    if(this.cast){
      const a=this.cast;
      u.charge.value=1-Math.max(0,b.attack)/a.wind;
      if(b.attack<=0)this.release(b,a);
      return names[a.kind];
    }
    if(b.ringT)return names.wave;
    return e.exposed>b.t?'核心显露，追击！':'连击破壳 '+e.shell;
  }
}
