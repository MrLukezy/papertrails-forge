// 纸兽谱。每折四类小怪、三位领主共用一套纸色和地域纹样。
// 造型朝本地 +Z，脸和翅斑向上倾斜，在俯视镜头里也能看清。
import * as T from 'three';
import {P,part,merge,paperMat} from './geo.js';

export const KINDS=['slime','moth','spitter','skitter'];
export const FORMS=[
  ['麦芽墨团','赤纹纸蛾','斑伞墨菇','镰足草螳'],
  ['松果精','翠翎夜枭','松塔木灵','锹角山甲'],
  ['刺球砂灵','金翅天蛾','陶壶砂妖','赤尾沙蝎'],
  ['小雪鬼','霜羽冰蝠','冰棱雪偶','晶钳雪蟹'],
  ['桃面团','绯尾凤蝶','重瓣花妖','落樱花螳'],
  ['麦穗狮','暮火鸦','烛台妖','追风幼狼'],
  ['莲叶蛙','碧鳍飞鱼','莲蓬水鬼','青瓷河蟹'],
  ['炭火灯','金鳍灯鲤','引魂灯笼','铜钩灯蝎'],
  ['双角冰灵','镜羽雪隼','霜冠法偶','裂镜雪狼'],
  ['封印墨丸','断简墨鸢','悬笔砚灵','朱印剪兽']
];
const palette=[
  ['#293052','#6162a0','#e44628','#ffd153','#a6d836'],
  ['#103c42','#1b8180','#ed6332','#fdd96a','#93dc72'],
  ['#462044','#b53939','#ff7215','#ffda58','#32d7bd'],
  ['#293269','#447cdb','#89eeff','#fff5e0','#fc496c'],
  ['#542246','#b43268','#ff82a6','#ffe184','#87ebc0'],
  ['#442136','#a43b27','#ef5c19','#ffbb34','#ffe88c'],
  ['#0f344f','#1875a0','#4adbb8','#f8e474','#ff7967'],
  ['#392343','#8d222a','#fc3c17','#ffb62c','#ffe585'],
  ['#2e214c','#6542af','#65cbff','#e3fcff','#fa7ad2'],
  ['#251930','#4b375f','#ec2c34','#f6be45','#f2f1df']
];
const ivory='#fff1cf',black='#180f29',red='#ee3322',gold='#ffbd35';
const both=[-1,1],TAU=Math.PI*2;

// 具有中脊的折纸片。两条折线共用尖点，厚度由 h 决定，每片仅八个三角形。
const leaf=new T.OctahedronGeometry(.5);
function kit(i) {
  const [ink,mid,hot,lit,tip]=palette[i];
  const pieces=[];
  const put=(geo,c,x,y,z,sx,sy,sz,rz=0,rx=0,ry=0)=>{
    pieces.push(part(geo,c,{x,y,z,sx,sy,sz,rz,rx,ry}));
  };
  const orb=(...a)=>put(P.ico,...a);
  const gem=(...a)=>put(leaf,...a);
  const box=(...a)=>put(P.box,...a);
  const tooth=(...a)=>put(P.cone4,...a);
  // 以两点为轴，宽度朝向局部 X。用于翼尖、叶脉、尾鳍、角与下摆。
  function fold(c,x,y,z,X,Y,Z,w,h,tilt=0){
    const u=X-x,v=Y-y,d=Z-z,L=Math.hypot(u,v,d);
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(-Math.atan2(v,Math.hypot(u,d)),Math.atan2(u,d),tilt,'YXZ'));
    m.setPosition((x+X)/2,(y+Y)/2,(z+Z)/2);
    pieces.push(part(leaf,c,{sx:w,sy:h,sz:L}).applyMatrix4(m));
  }
  function face(y,z,r=1,eye=lit,wide=false){
    orb(black,0,y,z,.78*r,.48*r,.34*r,0,-.45);
    for(const d of both){
      box(eye,d*.148*r,y+.067*r,z+.132*r,(wide?.196:.11)*r,(wide?.084:.166)*r,.065*r,d*.31,-.43);
    }
  }
  function flower(x,y,z,s,c,n=5){
    for(let j=0;j<n;j++){
      const a=j*TAU/n;
      fold(c,x,y,z,x+Math.cos(a)*s,y+.15*s,z+Math.sin(a)*s,.69*s,.35*s);
    }
    orb(gold,x,y+.14*s,z,.68*s,.54*s,.68*s);
  }
  function crown(x,y,z,s){
    // 十种区域标志，按形体缩放后用于领主的冠、背饰、甲壳。
    const spike=(c,d,dx,dy,dz,w)=>fold(c,x,y,z,x+d*dx*s,y+dy*s,z+dz*s,w*s,.24*s);
    switch(i){
      case 0:for(const d of both)spike(tip,d,.58,.43,-.12,.32);spike(lit,0,0,.77,-.15,.34);break;
      case 1:for(let n=0;n<3;n++)tooth(n===2?tip:mid,x,y+s*(.16+n*.26),z,s*(1-.21*n),.67*s,s*(1-.21*n));break;
      case 2:orb(hot,x,y+s*.26,z,.66*s,.65*s,.65*s);for(const d of both)spike(lit,d,.6,.72,-.1,.19);break;
      case 3:case 8:
        for(const d of both)spike(i===8?tip:lit,d,i===8?.83:.54,.64,-.1,.31);
        spike(hot,0,0,1,0,.5);if(i===8)gem(lit,x,y+.45*s,z+.15*s,.26*s,.54*s,.12*s);break;
      case 4:flower(x,y,z,s*.72,hot);break;
      case 5:case 7:
        for(const d of both)spike(hot,d,.33,.59,-.13,.46);
        spike(lit,0,0,i===7?1.15:.86,.09,.5);if(i===7)box(gold,x,y,z,.94*s,.13*s,.8*s);break;
      case 6:for(let n=0;n<5;n++)spike(n%2?hot:tip,1,(n-2)*.35,.82-Math.abs(n-2)*.18,-.16,.4);break;
      case 9:box(ivory,x,y+.3*s,z,.56*s,.78*s,.09*s,-.27);box(red,x,y+.38*s,z+.05*s,.32*s,.33*s,.018*s,-.27);break;
    }
  }
  const done=()=>merge(pieces);
  return {ink,mid,hot,lit,tip,put,orb,gem,box,tooth,fold,face,flower,crown,done};
}

export function smallModel(kind,i=0){
  const {ink,mid,hot,lit,tip,put,orb,gem,box,tooth,fold,face,flower,crown,done}=kit(i);
  if(kind==='slime'){
    // 大嘴面具、短腿和弹跳身，顶部轮廓随区域改变。
    const coat=[ink,mid,tip,ivory,hot,ink,hot,hot,mid,ink][i];
    put(i===3?P.dodeca:P.ico,coat,0,.39,0,1.09,.87,1.02);
    for(const d of both){
      orb(ink,d*.25,.12,.17,.38,.25,.47);
      gem(i===3?hot:mid,d*.38,.42,.19,.27,.38,.34,d*.47);
    }
    if(i===0||i===3||i===8){
      for(const d of both)tooth(i===3?mid:hot,d*.35,.7,-.02,.29,i===8?.74:.36,.32,-d*.49);
    }else if(i===1){
      for(const d of both)for(let j=0;j<2;j++)fold(j?ink:mid,0,.48+j*.17,-.06,d*.63,.34+.18*j,-.16,.54,.33);
    }else if(i===2){
      for(let n=0;n<7;n++){
        const a=TAU*n/7;tooth(lit,.47*Math.cos(a),.52,.39*Math.sin(a),.17,.39,.2,-Math.cos(a)*.87,Math.sin(a)*.7);
      }
    }else if(i===4||i===5){
      for(let j=0;j<8;j++){
        const a=j*TAU/8;
        fold(j%2?mid:hot,0,.39,-.05,.69*Math.cos(a),.54,.69*Math.sin(a)-.06,.44,.38);
      }
    }else if(i===6){
      put(P.cyl,'#5ca237',0,.74,0,1.18,.09,1.12,0,-.1);
      for(const d of both)orb(lit,d*.27,.75,.32,.26,.23,.23);
    }else if(i===7){
      for(const y of [.19,.76])put(P.cyl,ink,0,y,0,.76,.13,.76);
      box(lit,0,.53,0,1.01,.055,.19);
    }else{
      for(const d of both)fold(ivory,d*.2,.49,0,d*.48,.86,-.47,.31,.09);
    }
    face(.45,.39,1,i===0?gold:lit);
    crown(0,.74,-.1,i===6?.3:.5);
  }else if(kind==='moth'){
    const bird=[1,5,8,9].includes(i),fish=i===6||i===7;
    const span=[.92,.83,.98,.89,1,.94,.87,.86,1,.99][i];
    for(const d of both){
      if(bird){
        for(let n=0;n<3;n++){
          const z=.16-n*.24;
          fold(n===1?hot:mid,d*.08,0,z*.44,d*(span-n*.09),.18-n*.05,z-.19,.44,.115);
        }
        fold(lit,d*.15,.09,.2,d*span,.24,-.01,.14,.08);
        tooth(ink,d*.16,.23,.29,.15,.28,.21,-d*.45);
      }else if(fish){
        fold(hot,d*.05,0,.23,d*span,.16,-.38,.54,.18);
        fold(lit,d*.12,.07,.24,d*span,.21,-.36,.13,.08);
        fold(tip,0,.05,-.28,d*.36,.28,-.86,.41,.13);
      }else{
        fold(mid,d*.06,0,0,d*span,.29,.34,.78,.15);
        fold(i===3?hot:ink,d*.09,0,.03,d*(span-.12),.15,-.55,.58,.15);
        fold(hot,d*.12,.04,.04,d*span,.32,.33,.52,.11);
        gem(ink,d*.59,.247,.177,.25,.09,.26,0,.14);
        gem(lit,d*.59,.283,.185,.12,.07,.17);
        fold(i===4?hot:tip,d*.14,0,-.18,d*.53,.07,i===4?-.91:-.65,.25,.12);
        fold(lit,d*.08,.11,.32,d*.29,.39,.55,.07,.06);
      }
    }
    orb(ink,0,0,0,fish?.6:.41,.42,fish?1.3:.99);
    gem(hot,0,.14,-.08,.28,.18,.67);
    orb(bird?ivory:ink,0,.07,.34,bird?.62:.44,.4,.44);
    face(.106,.484,.57,lit,true);
    if(bird)gem(gold,0,.02,.61,.19,.19,.32);
    if(i===3)for(const d of both)tooth(ink,d*.136,.22,.31,.23,.49,.17,-d*.4);
    if(i===5)for(const d of both)fold(hot,d*.04,0,-.16,d*.22,.12,-.93,.24,.14);
    if(i===8)for(const d of both)fold(lit,d*.19,.08,.11,d*1.12,.31,.14,.26,.13);
    if(i===9)for(const d of both)box(ivory,d*.55,.22,-.22,.13,.07,.87,0,0,-.24*d);
    if(i===2||i===7||i===9)crown(0,.17,-.19,.31);
  }else if(kind==='spitter'){
    // 各地远射怪保留高帽、橙色喷口和蓄力缩身的共同提示。
    put(P.taper,i===3||i===0?ivory:ink,0,.43,0,.69,.88,.64);
    for(const d of both)orb(ink,d*.21,.11,.13,.33,.23,.41);
    if(i===0){
      put(P.dome,hot,0,.76,0,1.37,1.04,1.29);
      put(P.cyl,lit,0,.75,0,1.38,.09,1.3);
      for(let j=0;j<5;j++)orb(ivory,.42*Math.sin(j*TAU/5),1.15,.42*Math.cos(j*TAU/5),.2,.1,.21);
    }else if(i===1){
      for(let n=0;n<3;n++)tooth(n===2?tip:mid,0,.89+n*.27,0,1.35-.28*n,.72,1.35-.28*n);
    }else if(i===2||i===5||i===7){
      put(i===7?P.cyl:P.dodeca,i===5?mid:hot,0,.7,0,1.04,.88,1.01);
      for(const y of [.38,1.06])put(P.cyl,i===7?ink:lit,0,y,0,.95,.11,.96);
      for(const d of both)box(ink,d*.47,.74,0,.108,.58,.17);
      if(i===2)put(P.cyl,ink,0,1.14,0,.66,.08,.62);
      else crown(0,1.1,0,.44);
    }else if(i===4||i===6){
      for(let n=0;n<7;n++){
        const a=n*TAU/7;
        fold(n%2?hot:mid,0,.69,0,.74*Math.cos(a),1.18,.74*Math.sin(a),.55,.38);
      }
      orb(lit,0,1.02,0,.71,.48,.73);
      if(i===6)for(const d of both)orb(ink,d*.133,1.225,.07,.134,.054,.14);
    }else if(i===9){
      box(red,0,.78,0,1.12,.15,.98,.09);
      put(P.taper,ivory,0,1,0,.81,.58,.81);
      tooth(ink,0,1.42,0,.4,.48,.4,-.27);
    }else{
      put(P.cone,hot,0,.94,0,1.28,.66,1.2);
      for(const d of both)gem(lit,d*.42,1.13,-.1,.37,.71,.38,-.37*d);
      crown(0,1.02,0,.56);
    }
    face(.61,i===2||i===5||i===7?.478:.43,1.09,lit,true);
    put(P.cyl,gold,0,.36,.45,.306,.45,.31,0,1.24);
    put(P.cyl,black,0,.439,.67,.22,.04,.22,0,1.24);
  }else if(kind==='skitter'){
    const wolf=i===5||i===8,scorpion=i===2||i===7,crab=i===3||i===6;
    orb(ink,0,.31,-.02,.93,.62,1.13);
    for(const d of both){
      for(let j=0;j<2;j++)fold(ink,d*.21,.35,.24-j*.51,d*.56,.01,.41-j*.78,.22,.22);
      fold(mid,d*.09,.54,.18,d*.33,.28,-.58,.46,.34);
      if(wolf){
        tooth(hot,d*.21,.66,.27,.32,.54,.3,-d*.33);
        fold(lit,d*.16,.31,.28,d*.46,.52,-.31,.36,.38);
      }else{
        fold(hot,d*.23,.24,.12,d*.69,.36,.57,.29,.33);
        if(crab||scorpion)orb(hot,d*.61,.35,.45,.44,.39,.48);
        fold(lit,d*.68,.33,.43,d*.46,crab?.55:.69,.79,.21,.15);
        if(i===1||i===9)fold(i===1?tip:ivory,d*.23,.44,.27,d*.22,.55,.96,.19,.16);
      }
    }
    if(i===7){
      fold(gold,0,.12,-.21,.22,1.03,-.76,.21,.27);
      fold(gold,.2,.86,-.71,0,1.34,-.17,.17,.21);
      put(P.cyl,hot,0,.996,-.19,.43,.53,.43);
      tooth(lit,0,1.28,-.19,.65,.22,.65);
      tooth(lit,0,.69,-.19,.24,.31,.23,Math.PI);
    }else if(scorpion){
      fold(mid,0,.15,-.19,0,.88,-.78,.36,.3);
      fold(hot,0,.73,-.68,0,.99,-.23,.33,.29);
      tooth(lit,0,.81,-.23,.19,.37,.19,Math.PI,.4);
    }else if(wolf)fold(hot,0,.19,-.2,0,.83,-.87,.46,.4);
    else crown(0,.5,-.23,.45);
    face(.39,.4,.9,lit,true);
    if(wolf)gem(ink,0,.32,.63,.33,.29,.48);
    if(i===8){
      for(const d of both)for(let n=0;n<2;n++)
        fold(n?hot:lit,d*.07,.38,.14-n*.24,d*(.61-.14*n),.85+n*.14,-.27-n*.31,.28,.26);
      gem(tip,0,.68,-.17,.21,.66,.35,0,-.36);
    }
  }else throw Error('未知纸兽 '+kind);
  return done();
}

export function envoyModel(kind,area=-1){
  const den=area>=0;
  const {ink,mid,hot,lit,tip,put,orb,gem,box,tooth,fold,face,flower,crown,done}=kit(den?area:[0,8,6][kind]);
  const fur=den?mid:['#d84c24','#8f48bf','#1d9180'][kind];
  if(kind===0){
    // 送信的狐狸与三尾领主。耳背、尾尖和围巾让背影也能辨认。
    orb(fur,0,.52,-.15,1.1,1.04,1.38);
    for(const d of both){
      orb(ink,d*.35,.25,.24,.33,.54,.38);
      const tail=den?[1,.53,.39,1.24,.93,.6,1.16,.71,1.24,.91][area]:.97;
      const lift=den?[1,1.37,.67,.87,1.08,1.09,.52,.89,1.23,.93][area]:.85;
      fold(fur,d*.17,.31,-.32,d*.91*tail,1.24*lift,-.96,.64,.72);
      fold(den?tip:ivory,d*.62*tail,.84*lift,-.71,d*1.04*tail,1.54*lift,-.99,.52,.48);
      if(area===1)for(let j=0;j<3;j++)fold(j===1?tip:mid,d*.36,.46,-.09,d*(1.4-.33*j),1.2+j*.5,-.51,.44,.51);
      if(area===2)fold(hot,d*.14,.41,.46,d*1.21,.37,-.37,.37,.39);
      if(area===3||area===8)fold(ivory,d*.12,.44,.26,d*1.1,.69,-.12,.72,.73);
      if(area===4)flower(d*.82,1.48,-.89,.51,hot);
      if(area===5)for(let j=0;j<4;j++)fold(j%2?lit:hot,d*.16,.74,.19,d*(1.16-.07*j),.4+j*.39,.06,.72,.67);
      if(area===6)for(let j=0;j<3;j++)fold(j===1?tip:hot,d*.41,.91,.38,d*(1.25-.15*j),.78+j*.39,.09,.23,.44);
      if(area===7){
        fold(gold,d*.39,.52,-.43,d*1.07,1.68,-.46,.14,.17);
        put(P.cyl,hot,d*1.04,1.26,-.46,.45,.59,.45);
        tooth(gold,d*1.04,1.64,-.46,.62,.23,.59);
      }
      if(area===8)fold(hot,d*.24,.55,-.53,d*.69,2.26,-.76,.59,.5);
      if(area===9)fold(ivory,d*.2,.54,-.08,d*1.26,1.21,.05,.62,.32);
    }
    if(den)fold(hot,0,.29,-.42,0,1.55,-1.18,.67,.74);
    orb(fur,0,.94,.34,1.46,1.17,1.22);
    for(const d of both){
      const ear=area===2?1.66:area===3||area===5?.7:1;
      const angle=area===2?.74:area===1||area===9?.14:.31;
      tooth(ink,d*.42,1.39,.35,.55*ear,.95*ear,.57,-angle*d);
      tooth(hot,d*.424,1.41,.47,.38*ear,.68*ear,.48,-angle*d);
      fold(ivory,0,.66,.93,d*.84,.92,.32,.51,.47);
      gem(black,d*.25,1.035,.836,.24,.19,.1,d*.32,-.4);
      gem(lit,d*.25,1.06,.883,.145,.112,.04,d*.32);
    }
    gem(ivory,0,.81,.87,.72,.41,.56);
    gem(black,0,.88,1.105,.21,.15,.15);
    gem(gold,0,1.26,.751,.22,.34,.09,0,-.7);
    if(den)crown(0,1.42,.18,area===4?1.23:.73);
    if(area===9){
      box(red,0,1.41,.74,.51,.51,.1,.79,-.51);
      gem(ivory,0,1.43,.83,.19,.37,.1,0,-.51);
    }
  }else if(kind===1){
    orb(ink,0,.68,0,.77,1.03,1.21);
    for(const d of both){
      const span=den?[1,1.06,.78,1.11,.86,.79,1.19,.91,.88,1.1][area]:.96;
      const rise=den?[.9,.58,1.25,.8,1.1,1.29,.42,1.24,1.1,.79][area]:.94;
      const nWing=[3,5,2,4,3,4,3,2,5,4][area]||3;
      for(let n=0;n<nWing;n++){
        const u=n/(nWing-1),x=(1.81-u*(area===4?.19:.51))*span;
        const y=.82+(.99-u*1.55)*rise,z=-.42+.39*u;
        if(area===4||area===2){
          fold(mid,d*.12,.89,.17,d*x*.72,y*.86,z,.29,.37);
          orb(n?hot:mid,d*x*.67,y*.86,z,.98,1.32,.38,d*(n?.56:-.5));
          orb(n?mid:lit,d*x*.69,y*.91,z+.1,.69,.91,.27,-.5*d);
        }else{
          fold(n%2?hot:fur,d*.11,.85,0,d*x,y,z,.4,3.56/nWing,1.03*d);
          fold(n%2?lit:tip,d*.45,.89,.11,d*x,y,z+.15,.15,.96/nWing,.85*d);
        }
      }
      if(area===1||area===6||area===9)fold(area===9?ivory:lit,d*.49,.96,-.26,d*1.29,.28,-1.48,.38,.23);
      if(area===3||area===8)for(let n=0;n<3;n++)gem(n===1?lit:hot,d*(.74+n*.39),1.38-n*.21,-.18,.42,1.35-.27*n,.33,-.28*d);
      if(area===4)flower(d*.93,1.53,.07,.53,hot);
      if(area===7){
        put(P.cyl,hot,d*1.07,1.33,.04,.58,.92,.54);
        tooth(gold,d*1.07,1.88,.04,.89,.26,.81);
      }
      orb(ink,d*span,1.09+.28*rise,.014,.48,.44,.16);
      gem(lit,d*span,1.11+.28*rise,.11,.3,.29,.13);
      fold(gold,d*.12,1,.39,d*.44,1.8,.63,.115,.14);
      orb(gold,d*.45,1.8,.63,.15,.16,.16);
      put(P.taper,gold,d*1.02,.29,.08,.33,.38,.33);
    }
    orb(fur,0,.93,.44,.96,.92,.94);
    face(.97,.79,1,lit);
    if(den)crown(0,1.26,.11,.72);
  }else{
    put(P.dome,ink,0,.29,-.21,1.87,1.77,1.77);
    for(let j=0;j<6;j++){
      const a=j*TAU/6,x=Math.cos(a),z=Math.sin(a);
      fold(j%2?fur:hot,0,1.12,-.2,x,.42,z-.2,.71,.37);
    }
    for(const d of both)for(const z of [.35,-.69])orb(fur,d*.61,.22,z,.55,.45,.61);
    orb(fur,0,.59,.56,1.06,.98,.97);
    face(.62,.87,1.04,lit);
    if(den){
      put(P.cyl,gold,0,1.19,-.34,1.04,.19,1.05);
      if(area===0){
        box(ink,0,1.56,-.32,.75,.91,.47);
        for(let j=0;j<3;j++)box(lit,0,1.37+.19*j,-.07,.36-j*.06,.09,.06);
        box(mid,0,2.05,-.32,1.05,.18,.75);
      }else if(area===1){
        put(P.cyl,'#6a4538',0,1.41,-.33,.32,.58,.36);
        crown(0,1.48,-.35,1.31);
        for(const d of both)crown(.62*d,1.01,-.3,.76);
      }else if(area===2){
        for(const d of both){
          fold(hot,d*.15,1.09,0,d*1.21,.68,.53,.76,.66);
          fold(lit,d*.91,.44,.34,d*.86,.94,1.14,.34,.31);
        }
        tooth(gold,0,1.51,-.36,.93,.77,.97);
      }else if(area===3||area===8){
        for(let n=-2;n<=2;n++){
          const y=1.65-.23*Math.abs(n);
          gem(n%2?hot:lit,n*.39,y,-.43,.63,1.59-.27*Math.abs(n),.71,-n*.24);
        }
        if(area===8)gem(tip,0,1.55,-.04,.62,1.17,.35);
      }else if(area===4){
        for(let n=0;n<7;n++)fold(mid,0,.86,-.28,1.28*Math.sin(TAU*n/7),1.41,1.21*Math.cos(TAU*n/7)-.23,.78,.54);
        flower(0,1.42,-.35,1.1,hot,7);
      }else if(area===5){
        for(const d of both)crown(d*.69,.84,-.26,.82);
        put(P.cyl,hot,0,1.55,-.39,.68,.67,.68);
        put(P.cone,ink,0,1.99,-.39,1.31,.44,1.32);
      }else if(area===6){
        for(let j=-1;j<=1;j++)put(P.dodeca,j?mid:hot,j*.51,1.36-.14*Math.abs(j),-.32,.76,.72,.86);
        for(const d of both)fold(tip,d*.65,.66,-.49,d*1.47,1.12,-.03,.58,.34);
      }else if(area===7){
        box(ink,0,1.64,-.33,.12,1.68,.12);
        for(const d of both)fold(gold,0,1.12,-.37,d*1.47,1.73,-.27,.36,.3);
        for(let j=0;j<3;j++)box(j===1?hot:lit,-.17+j*.07,1.56+.31*j,-.28,1.36-.33*j,.28,.18);
      }else{
        for(let j=0;j<3;j++)box(j===1?ivory:mid,0,1.29+j*.21,-.37,1.35,.19,.98,0,0,.25*j);
        box(red,0,1.95,-.34,.64,.3,.58);
        gem(gold,0,2.16,-.34,.34,.42,.39);
      }
    }else{
      put(P.cyl,gold,0,1.47,-.33,.57,.67,.57);
      put(P.cone,fur,0,1.89,-.33,1.09,.36,1.09);
    }
  }
  // 邮封与朱砂印使信使区别于领地守卫。
  if(!den){
    box(ivory,0,.46,.86,.64,.34,.12);
    box(red,0,.47,.94,.19,.19,.05,.78);
  }else{
    put(P.cyl,gold,0,.43,.11,1.28,.14,1.25);
    gem(hot,0,.43,.89,.32,.4,.2);
  }
  return done();
}

// 翼面围绕翼根转动。批次内按实例位置错开拍动，不为两侧翅膀拆分网格。
export function wingPaper(hinge,y,speed){
  const mat=paperMat().clone();
  const pulse={value:0};
  mat.userData.pulse=pulse;
  mat.customProgramCacheKey=()=> 'wing-'+hinge+'-'+y+'-'+speed;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.wingTime=pulse;
    shader.vertexShader='uniform float wingTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase = wingTime * ${speed.toFixed(1)};
      #ifdef USE_INSTANCING
        phase += instanceMatrix[3].x * 0.84 + instanceMatrix[3].z * 0.31;
      #endif
      float hinge = ${hinge.toFixed(2)};
      float dist = abs(position.x) - hinge;
      if(dist > 0.0){
        float turn = sin(phase)*0.36*smoothstep(0.0,hinge,dist);
        float height = position.y - ${y.toFixed(2)};
        transformed.x=sign(position.x)*(hinge+dist*cos(turn)-height*sin(turn));
        transformed.y+=dist*sin(turn)+height*(cos(turn)-1.0);
      }
    `);
  };
  return mat;
}

// 十位墨主的主体。面部与肩背的主纹样都集中在俯视角可见的一侧。
export function lordModel(i){
  const {ink,mid,hot,lit,tip,put,orb,gem,box,tooth,fold,face,flower,crown,done}=kit(i);
  function medallion(x,y,z,r){
    box(gold,x,y,z,r,r,r*.22,.785,-.36);
    box(red,x,y+.045*r,z+r*.14,r*.69,r*.69,r*.16,.785,-.36);
    gem(ivory,x,y+.12*r,z+r*.26,r*.27,r*.56,r*.14,0,-.36);
  }
  function eyes(y,z,w,eye){
    for(const d of both){
      gem(black,w*d,y,z,.77,.51,.19,d*.32,-.36);
      gem(eye,w*d,y+.05,z+.076,.61,.268,.139,d*.32,-.36);
      gem(ivory,w*d,y+.08,z+.139,.11,.22,.04,0,-.36);
    }
  }
  function lamp(x,y,z,r){
    put(P.dodeca,'#ff7e16',x,y,z,.81*r,1.04*r,.81*r);
    orb('#ffef87',x,y,z+.17*r,.6*r,.86*r,.67*r);
    for(const d of both){
      put(P.cyl,ink,x,y+.41*r*d,z,.68*r,.12*r,.68*r);
      box(gold,x+.32*d*r,y,z+.18*r,.06*r,.78*r,.07*r);
    }
    put(P.cone,hot,x,y+.58*r,z,.97*r,.27*r,.97*r);
    gem(red,x,y-.67*r,z,.21*r,.56*r,.22*r);
  }
  if(i===0){
    // 守钟熊的黄铜发条、绒纸耳和胸前表盘。脸与表盘向上倾斜。
    const fur='#a64826',nut='#71321f',honey='#eb953d',brass='#f6ac31',coal='#381e27';
    put(P.dodeca,nut,0,1,0,2.45,2.23,1.99);
    put(P.dodeca,fur,0,2.13,0,2.59,2.01,2.06);
    for(const d of both){
      put(P.dodeca,brass,d*.94,2.9,-.13,.93,.93,.53);
      put(P.dodeca,nut,d*.94,2.94,.01,.63,.62,.48);
      put(P.dodeca,fur,d*1.22,1.23,.22,.97,1.41,1.25,.25*d);
      put(P.cyl,brass,d*1.33,1.19,.41,1.03,.23,1.16,.24*d,-.29);
      put(P.dodeca,nut,d*1.39,.89,.67,1.12,1.02,1.24);
      for(let n=-1;n<=1;n++)box(honey,d*1.39+n*.23,.96,1.21,.147,.25,.13,0,-.26);
      put(P.dodeca,fur,d*.74,.32,.31,1.11,.73,1.49);
      orb('#db6032',d*.8,2.26,.83,.39,.19,.1,0,-.49);
      put(P.dodeca,coal,d*.49,2.59,.81,.32,.35,.21);
      orb(ivory,d*.49-.03,2.69,.89,.13,.13,.11);
      box(nut,d*.56,2.78,.69,.47,.11,.12,d*.36);
      put(P.cyl,brass,d*.26,3.33,-.56,.61,.18,.61,0,1.24);
      put(P.cyl,nut,d*.26,3.35,-.48,.3,.19,.3,0,1.24);
    }
    box(brass,0,3.02,-.5,.19,.6,.17);
    put(P.dodeca,'#ffe4ab',0,2.26,1.04,1.14,.81,.56);
    gem(coal,0,2.51,1.31,.55,.35,.24,0,-.4);
    put(P.cyl,red,0,1.65,.12,2.48,.29,2.19);
    put(P.cyl,brass,0,1.02,1.07,1.25,.21,1.25,0,1.18);
    put(P.cyl,ivory,0,1.08,1.21,1,.1,1,0,1.18);
    box(nut,0,1.28,1.21,.09,.47,.11,0,-.39);
    box(nut,.14,1.08,1.27,.34,.09,.11);
    orb(red,0,1.09,1.31,.2,.2,.19);
  }else if(i===1){
    // 主翼、尾突和翅眼分层折叠，拍翼时都绕同一翼根。
    for(const d of both){
      fold(ink,.13*d,1.38,0,3.31*d,2.2,1.04,2.21,.37);
      fold(mid,.27*d,1.49,0,3.15*d,2.21,.99,1.85,.35);
      fold(lit,.36*d,1.59,.21,3.07*d,2.28,1.13,.36,.15);
      fold(ink,.29*d,1.41,0,2.63*d,1.74,-1.88,1.76,.34);
      fold(hot,.35*d,1.49,0,2.38*d,1.87,-1.82,1.35,.22);
      fold(tip,.46*d,1.53,-.15,1.41*d,1.58,-2.41,.43,.17);
      for(let j=0;j<3;j++)gem([gold,ink,tip][j],1.86*d,2.07+.07*j,.57,.93-j*.26,.14,.94-j*.27,0,.04,.5);
      for(let j=0;j<3;j++)gem(ivory,(2.17-j*.34)*d,1.816,-1.16+.21*j,.18,.11,.29);
      fold(gold,.24*d,1.84,.83,.91*d,2.66,1.47,.13,.12);
      gem(lit,.88*d,2.64,1.47,.25,.38,.24);
    }
    orb(ink,0,1.43,-.19,1.07,1.15,2.68);
    orb(mid,0,1.57,.89,1.49,1.27,1.24);
    face(1.61,1.34,1.65,lit,true);
    crown(0,2.07,.79,.81);
  }else if(i===2){
    put(P.taper,ivory,0,.83,0,1.73,1.8,1.64);
    put(P.dome,mid,0,1.54,0,3.61,2.41,3.36);
    put(P.cyl,ink,0,1.54,0,3.71,.18,3.42);
    for(let n=0;n<9;n++){
      const a=TAU*n/9,x=Math.cos(a),z=Math.sin(a);
      fold(n%2?gold:hot,.27*x,2.82,.27*z,1.94*x,1.61,1.79*z,.72,.41);
      orb(lit,x*1.17,2.444,z*1.12,.39,.23,.41);
    }
    for(const d of both){
      orb(ink,1.25*d,.66,.03,1.1,1.36,1.24);
      put(P.dome,hot,1.25*d,.91,.12,1.45,1.26,1.39);
      gem(tip,1.25*d,1.39,.62,.37,.43,.26);
    }
    face(.94,.55,1.88,lit,true);crown(0,2.73,0,.76);
  }else if(i===3||i===8){
    const witch=i===8;
    put(P.taper,ink,0,1.04,-.12,2.21,2.11,1.89);
    for(let n=0;n<9;n++){
      const a=TAU*n/9,x=Math.cos(a),z=Math.sin(a);
      fold(n%2?mid:hot,x*.4,1.79,z*.4-.14,x*1.49,.14,z*1.26-.24,.69,.45);
    }
    orb(witch?ivory:mid,0,2.09,0,1.66,1.63,1.52);
    face(2.13,.56,1.54,witch?tip:lit,true);
    for(const d of both){
      fold(mid,d*.52,1.86,.1,d*1.25,.68,.66,.83,.86);
      fold(hot,d*.82,.78,-.12,d*1.92,2.35,-.83,.57,.34);
      if(witch){
        for(let n=0;n<3;n++)gem(n%2?lit:hot,d*(1.04+n*.34),2.84-n*.33,-.61,.38,.96,.36,-.48*d);
      }else lamp(1.22*d,1.06,.78,.76);
    }
    if(witch){
      put(P.cone,mid,0,2.77,0,2.9,.57,2.57);
      tooth(ink,0,3.32,-.18,1.53,1.57,1.44,.22,-.21);
      for(let j=0;j<6;j++){
        const a=j*TAU/6;
        fold(lit,0,1.42,1.11,Math.cos(a)*.72,1.42+.72*Math.sin(a),1.11,.17,.18);
      }
      gem(tip,0,1.42,1.11,.45,.56,.38);
    }else{
      lamp(0,1.01,1.07,1.21);crown(0,2.72,0,.99);
      gem(gold,0,2.56,.485,.32,.51,.21);
    }
  }else if(i===4||i===5){
    const wolf=i===5;
    // 绯樱狮用放射状鬃毛，纸狼用前伸长吻与向后掠的鬃毛。
    put(P.dodeca,ink,0,1,-.36,wolf?1.97:3.18,wolf?1.69:2.19,2.73);
    for(const d of both)for(const z of [-1.05,.84]){
      const x=d*(wolf?.65:1.2);
      orb(mid,x,.52,z,wolf?.69:1.04,1.22,.97);
      orb(ink,x,.23,z+.17,wolf?.67:1.15,.54,.95);
      for(const n of [-1,0,1])gem(ivory,x+n*(wolf?.13:.24),.21,z+.55,.155,.24,.4);
    }
    if(wolf){
      fold(hot,0,.52,-1,0,1.86,-2.38,.95,.92);
      fold(ivory,0,1.36,-1.86,0,2.04,-2.57,.72,.64);
      for(const d of both)for(let n=0;n<3;n++)fold(n===1?hot:lit,d*.13,1.57,.73,d*(.82+n*.21),2.27-.45*n,-.81,.79,.63);
    }else{
      for(let n=0;n<11;n++){
        const a=n*TAU/11,x=Math.cos(a),y=Math.sin(a);
        fold(n%2?hot:mid,.45*x,1.54+.39*y,.99,x*2.21,1.74+1.45*y,.12,.91,.91);
      }
      flower(-1.15,2.49,.59,.71,hot);
    }
    orb(wolf?ivory:ink,0,1.5,.74,wolf?1.81:2.61,1.68,1.82);
    for(const d of both){
      tooth(ink,d*.68,2.14,.5,.74,wolf?1.3:1.6,.73,-.32*d);
      tooth(wolf?mid:lit,d*.71,2.17,.63,.49,wolf?.86:1.32,.56,-.31*d);
      fold(wolf?ivory:gold,d*.12,1.22,1.53,d*1.42,1.68,.58,.54,.59);
      tooth(ivory,d*.37,.97,1.57,.22,.47,.21,Math.PI);
    }
    eyes(1.71,1.46,wolf?.39:.56,hot);
    orb(wolf?mid:hot,0,1.22,1.45,1.06,.74,wolf?1.19:.84);
    gem(black,0,1.41,wolf?1.97:1.83,.53,.35,.31);
    if(wolf)fold(red,0,1.26,1.84,-1.31,.76,1.74,.17,.16);
    else medallion(0,2.14,1.32,.48);
  }else if(i===6){
    // 以弧形分节甲片勾出盘蛟，尾鳍从左后方挑出。
    for(let n=0;n<10;n++){
      const a=.06+n*.53,r=1.3-.058*n,x=Math.cos(a)*r,z=-Math.sin(a)*r;
      const sz=.82+.074*n,y=.54+n*.101;
      orb(n%2?mid:ink,x,y,z,sz,sz,sz);
      gem(hot,x,y+.34*sz,z-.1,.34,.74,.38,0,-.41);
    }
    for(const d of both){
      fold(tip,1,.48,-.32,1.68+d*.46,.86,1.03,.53,.27);
      fold(gold,d*.39,2.03,.42,d*1.39,3.12,-.67,.21,.22);
      fold(gold,d*.77,2.39,-.02,d*.88,3.01,-.29,.18,.15);
      for(let j=0;j<3;j++)fold(j%2?hot:mid,d*.55,1.88,.58,d*(1.62-j*.18),2.12-j*.37,-.42,.68,.52);
      fold(lit,d*.29,1.61,1.47,d*1.57,1.35,1.83,.12,.11);
      fold(lit,d*1.51,1.35,1.82,d*1.97,1.84,1.27,.08,.08);
    }
    orb(mid,0,1.93,.52,2.02,1.46,1.91);
    orb(hot,0,1.55,1.39,1.37,.66,1.09);
    for(const d of both)gem(ink,d*.24,1.82,1.68,.17,.09,.22);
    eyes(2.08,1.21,.45,lit);
    gem(lit,0,2.54,1.02,.34,.55,.32);
  }else if(i===7){
    lamp(0,1.52,0,2.81);
    put(P.cyl,ink,0,1.58,0,2.49,.8,2.44);
    eyes(1.6,1.18,.54,lit);
    for(const d of both){
      fold(ink,d*.69,1.49,0,d*2.09,2.34,-.09,.34,.32);
      lamp(d*1.93,1.46,.06,1.14);
      fold(gold,d*.74,2.64,0,d*1.84,3.13,.03,.17,.18);
      for(let j=0;j<3;j++)gem(hot,d*(.53+.17*j),.51,.26,.13,.99-j*.14,.14);
    }
    medallion(0,2.39,1.06,.44);
    crown(0,3,0,.87);
  }else{
    // 中空砚轮、悬空符纸与内收的多重笔锋。
    for(let n=0;n<16;n++){
      const a=n*TAU/16,x=Math.cos(a),y=Math.sin(a);
      box(n%2?gold:mid,1.77*x,2.09+1.67*y,-.87,.72,.17,.22,a-1.57);
      if(n%2===0){
        box(ivory,2.11*x,2.11+1.93*y,-.86,.37,.72,.09,a-1.57);
        box(red,2.11*x,2.11+1.93*y,-.79,.23,.28,.08,a-1.57);
      }
    }
    put(P.taper,ink,0,1.17,0,2.51,2.51,2.47);
    for(const d of both){
      for(let n=0;n<4;n++){
        fold(n%2?mid:ink,d*.19,1.38,.23,d*(2.65-n*.39),2.8-n*.85,-.35,.92,.91);
        fold(n%2?ivory:hot,d*.53,1.53,.31,d*(2.65-n*.39),2.8-n*.85,-.29,.39,.39);
      }
      fold(red,d*.41,.81,.52,d*1.86,.12,1.11,.44,.2);
    }
    orb(ink,0,2.14,.26,1.99,1.81,1.83);
    gem(ivory,0,2.18,.95,1.47,1.87,.64);
    gem(black,0,2.29,1.21,1.15,.62,.24);
    gem(red,0,2.34,1.34,.38,.58,.11);
    gem(gold,0,2.36,1.41,.15,.39,.08);
    medallion(0,1.11,1.08,.65);
  }
  return done();
}

