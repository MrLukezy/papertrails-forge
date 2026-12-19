import * as T from 'three';
import {species} from './lantern-enemies.js';

// 一个矩形对应一次锁定，地面图案按世界单位描边。金边随实际蓄力时间推进。
const style={cap:1,wheat:2,pot:3,silk:4,interrupt:5,reed:6,lotus:7,crow:8,back:9,beetle:10,snail:11,intercept:12,
  jab:13,bloom:14,crown:15,elite:16};
const vertexShader=`
  attribute vec4 plan;
  varying vec4 attack;
  varying vec2 point;
  void main(){
    point=uv;attack=plan;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;

const fragmentShader=`
  varying vec4 attack;
  varying vec2 point;
  const vec3 dark=vec3(.26,.013,.018),red=vec3(.95,.046,.019);
  const vec3 gold=vec3(1.,.72,.22),ivory=vec3(1.,.935,.59);
  float aa;
  float line(float distanceToLine,float width){
    return 1.-smoothstep(width-aa,width+aa,abs(distanceToLine));
  }
  // 内圈保持半透明，外缘细暗线在麦田上可辨，金线在夜间可辨。
  vec4 paper(float edge,float phase,float t,vec3 dye,float opacity,float seal){
    float trim=line(edge,.094);
    float outline=line(edge,.064);
    float charged=step(phase,t);
    vec3 ink=mix(dye,dark,trim);
    ink=mix(ink,dye,outline);
    ink=mix(ink,mix(gold,ivory,charged),line(edge+.023,.021+.014*charged)*(.29+.71*charged));
    float alpha=max(opacity*(1.-smoothstep(-aa,aa,edge)),trim*.94);
    return vec4(mix(ink,gold,seal),max(alpha,seal*.92));
  }
  vec4 circle(int kind,float r,float t){
    float d=length(point),u=d/r;
    float phase=fract(atan(point.x,-point.y+.00001)/6.2831853+1.);
    float edge=d-r,fill=.17+.19*t,mark=0.;
    vec3 dye=red;
    if(kind==${style.jab}){
      // 普攻用短刻度的小红圈，不出现赤伞的长伞骨。
      mark=line(d-r*.47,.027)*step(.47,fract(phase*4.+.25));
    }else if(kind>=${style.bloom}){
      // 落印的花纹只在危险半径内。外沿的金线仍按真实蓄力进度走完一周。
      float petals=kind==${style.elite}?8.:kind==${style.crown}?6.:5.;
      float bend=abs(fract(phase*petals+.5)-.5);
      float opening=.28+.48*t;
      float tip=opening-bend*bend*.89;
      dye=kind==${style.elite}?vec3(.98,.075,.007):vec3(.68,.017,.127);
      mark=line(u-tip,.031)*.94;
      mark=max(mark,line(u-.16,.032));
      if(kind>=${style.crown}){
        mark=max(mark,line(u-(.79-.16*t),.03)*step(.23,bend));
        if(kind==${style.elite}){
          mark=max(mark,line(bend*d,.027)*smoothstep(.19,.32,u)*step(u,opening));
          mark=max(mark,line(edge+.126,.02)*step(bend,.39));
        }
      }
      fill=.25+.23*t;
    }else if(kind==${style.cap}){
      // 赤伞的八根伞骨和聚拢落点。
      float fold=abs(fract(phase*8.)-.5);
      mark=max(line(fold*d,.013)*.56,line(d-r*(.18+.65*t),.023)*.82);
      mark*=smoothstep(.08,.2,u)*(1.-smoothstep(.85,.91,u));
    }else if(kind==${style.wheat}){
      // 刺团的尖刺朝圈外张开。
      float spike=abs(fract(phase*12.)-.5);
      mark=(1.-smoothstep(.0,.045,spike-(1.-u)*1.27))*smoothstep(.69,.71,u);
    }else if(kind==${style.pot}){
      // 墨壶的泼墨点。
      dye=vec3(.68,.025,.125);
      float blobs=abs(fract(phase*7.)-.5);
      mark=line(length(vec2(blobs*d*.9,d-r*.73)),.086);
      mark=max(mark,line(d-r*.34,.034)*.78);
    }else if(kind==${style.silk}){
      // 月蛾的外圈只标出最远波及位置，月牙朝外，不把整片区域涂成危险区。
      dye=vec3(.80,.074,.29);fill=.045;
      vec2 q=vec2((fract(phase*8.)-.5)*d*.7854,d-r+.43);
      mark=line(length(q),.27)*(1.-line(length(q+vec2(.015,.11)),.246));
      mark*=step(.7,u);
      mark=max(mark,line(d-1.32,.054)*step(phase,t)*.91);
    }else{
      // 莲蛙的青环是贴身打断范围，内指三角与伤害圈区别开。
      float a=abs(fract(phase*10.)-.5);
      float tick=(1.-smoothstep(.0,.048,a-(u-.78)*1.24))*step(u,.95);
      float dash=step(a,.4)*line(edge,.056);
      return vec4(mix(vec3(.008,.31,.23),vec3(.34,1.,.81),max(tick,dash)),
        max(max(tick,dash),step(a,.4)*line(edge,.092)*.75));
    }
    return paper(edge,phase,t,dye,fill,mark);
  }
  vec4 lane(int kind,float r,float span,float t){
    // 图案坐标 x 顺着实际攻击方向，y 横跨攻击带。反扑时直接使用回程起终点。
    float x=point.x,y=abs(point.y),u=clamp(x/span,0.,1.),v=y/r;
    float edge=length(vec2(x-clamp(x,0.,span),y))-r;
    float mark=0.;
    vec3 dye=red;
    if(kind==${style.lotus}){
      // 莲蛙吐出单颗墨珠。
      float bead=fract(x/.65)-.5;
      mark=line(length(vec2(bead*.65,y)),.087);
      dye=vec3(.76,.037,.16);
    }else if(kind==${style.snail}){
      // 墨斑标在滚动路径的等分点，末端一枚延伸至圆头。
      const float stains=float(${species.snail.stains});
      float spot=clamp(floor(x/span*stains+.5),1.,stains)*span/stains;
      float d=length(vec2(x-spot,y));
      edge=d-r;
      mark=max(line(d-r*.62,.036),line(d,.095));
      dye=vec3(.65,.035,.193);
    }else{
      float head=span*.74;
      // 金色箭羽和进度前沿始终指向终点。
      float arrow=abs(fract((x+.57*y)/1.12)-.5);
      mark=line(arrow,.048)*(1.-smoothstep(.61,.75,v));
      if(kind==${style.reed}||kind==${style.intercept}){
        // 扑灯蜓的双翼与身轴。
        float wing=abs(x-head+.48*y);
        mark=max(mark,line(wing,.136*(1.-v))*step(v,.9));
        mark=max(mark,line(y,.019)*.8);
        // 扑灯时以青色翼纹引导拦截。营地扑人仍用红色危险带。
        if(kind==${style.intercept}){
          float edgeLine=line(edge,.072);
          mark*=step(0.,x)*step(x,span)*step(v,1.);
          float glow=max(mark,line(x-t*span,.046)*step(v,1.));
          vec3 teal=mix(vec3(.006,.25,.19),vec3(.25,1.,.82),max(glow,line(edge,.035)));
          return vec4(teal,max(max(edgeLine,glow),step(edge,0.)*.32));
        }
      }else if(kind==${style.crow}||kind==${style.back}){
        // 枫鸦去程单羽、回程双羽。
        float vane=fract((x+.75*y)/1.38)-.5;
        float quill=line(vane,.068*(1.-v))*(1.-smoothstep(.68,.8,v));
        mark=quill;
        if(kind==${style.back}){
          dye=vec3(.89,.046,.24);
          mark=max(mark,line(vane+.15,.055*(1.-v))*(1.-smoothstep(.52,.68,v)));
        }
      }else if(kind==${style.beetle}){
        // 甲虫正面盾牌。
        float forward=clamp(span*.34,.55,1.06),h=x-forward;
        float border=max(max(-h-.29,y-r*.64),h+.79*y-.44);
        mark=max(mark*step(.58,h),line(border,.047));
        mark=max(mark,line(y,.043)*step(border,0.));
      }
      mark*=step(0.,x)*step(x,span)*step(v,1.);
    }
    mark*=step(edge,.0);
    mark=max(mark,line(x-t*span,.039)*step(v,1.));
    return paper(edge,u,t,dye,.155+.14*step(u,t),mark);
  }
  void main(){
    aa=max(.012,.52*max(fwidth(point.x),fwidth(point.y)));
    int kind=int(attack.x+.5);
    gl_FragColor=kind<=${style.interrupt} || kind>=${style.jab} ? circle(kind,attack.y,attack.w) : lane(kind,attack.y,attack.z,attack.w);
    #include <colorspace_fragment>
  }`;

// 莲蛙另绘一个打断圈，高阶花印同一时间至多一组五枚，所有图案共用一个透明批次。
export class AttackSignals{
  constructor(stage){
    const slots=24,geo=new T.BufferGeometry(),indices=[];
    const attribute=(key,size)=>{
      const a=new T.BufferAttribute(new Float32Array(slots*4*size),size);
      geo.setAttribute(key,a.setUsage(T.DynamicDrawUsage));
      return a;
    };
    this.pos=attribute('position',3);
    this.uv=attribute('uv',2);
    this.plan=attribute('plan',4);
    for(let i=0;i<slots*4;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3);
    geo.setIndex(indices);
    const mat=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,
      depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
    const mesh=this.mesh=new T.Mesh(geo,mat);
    mesh.frustumCulled=false;mesh.renderOrder=2;
    stage.root.add(mesh);
    this.clear();
  }
  clear(){
    this.mesh.visible=false;
    this.mesh.geometry.setDrawRange(0,0);
    this.count=0;
  }
  shape(kind,x,z,tx,tz,r,t){
    if(this.count*4>=this.pos.count||!kind||!(r>0))return;
    const length=Math.hypot(tx-x,tz-z),pad=r+.19;
    const u=length?(tx-x)/length:1,v=length?(tz-z)/length:0;
    for(let j=0;j<4;j++){
      const i=this.count*4+j;
      const a=j===1||j===2?length+pad:-pad,b=j>=2?pad:-pad;
      this.pos.setXYZ(i,x+u*a-v*b,.085,z+v*a+u*b);
      this.uv.setXY(i,a,b);
      this.plan.setXYZW(i,kind,r,Math.max(length,.001),t);
    }
    this.count++;
  }
  update(g){
    this.clear();
    if(g.story?.sheltered||g.story?.talk)return;
    for(const e of g.enemies){
      const p=e.plan,state=e.motion?.name;
      if(!p||e.dead||e.resting||e.hidden||(state!=='wind'&&state!=='dash'))continue;
      const t=state==='dash'?1:Math.min(1,e.motion.age/p.wind);
      if(p.move){
        if(p.move==='pellet')this.shape(style.lotus,p.x,p.z,p.tx,p.tz,p.radius,t);
        else if(p.move==='jab')this.shape(style.jab,p.tx,p.tz,p.tx,p.tz,p.radius,t);
        else if(p.move==='bloom'){
          const kind=e.meadowElite?style.elite:e.wildRank>=7?style.crown:style.bloom;
          for(const o of p.points)this.shape(kind,o.x,o.z,o.x,o.z,p.radius,t);
        }
        continue;
      }
      const k=e.skin==='crow'&&p.back?style.back:
        e.skin==='reed'&&p.objective?style.intercept:style[e.skin];
      if(e.skin==='lotus')this.shape(style.interrupt,p.x,p.z,p.x,p.z,species.lotus.interrupt,t);
      if(k<=style.silk)this.shape(k,p.tx,p.tz,p.tx,p.tz,p.radius,t);
      else this.shape(k,p.x,p.z,p.tx,p.tz,p.radius,t);
    }
    if(!this.count)return;
    this.mesh.visible=true;
    this.mesh.geometry.setDrawRange(0,this.count*6);
    for(const a of [this.pos,this.uv,this.plan]){
      a.clearUpdateRanges();a.addUpdateRange(0,this.count*4*a.itemSize);a.needsUpdate=true;
    }
  }
}
