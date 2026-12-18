import * as T from 'three';
import {part,P,merge,poly} from './geo.js';

// 燃灯是一只八角纸灯。金属骨架、纸面、灯芯和流苏合在一个网格中。
export function lantern(){
  const gold='#ffd76a',red='#cf2919',bronze='#882917',parts=[];
  const band=(y,width,height,color)=>parts.push(part(P.cyl,color,{sx:width,sy:height,sz:width,y,ry:Math.PI/8}));
  band(0,.66,.48,'#ff6827');
  for(const side of [-1,1]){
    band(side*.255,.62,.07,red);band(side*.298,.5,.05,bronze);band(side*.329,.44,.035,gold);
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,x=Math.sin(a),z=Math.cos(a);
    for(const [r,w,h,color,rz] of [
      [.31,.212,.43,i%2?'#ffbc38':'#ffde64',0],
      [.32,.142,.142,red,Math.PI/4],
      [.33,.077,.077,'#fffbd2',Math.PI/4]
    ]){
      const panel=part(P.box,color,{sx:w,sy:h,sz:.012,rz});
      parts.push(panel.rotateY(a).translate(r*x,0,r*z));
    }
    const rib=a+Math.PI/8;
    parts.push(part(P.box,bronze,{x:.326*Math.sin(rib),z:.326*Math.cos(rib),sx:.032,sy:.49,sz:.032}));
  }
  parts.push(part(new T.TorusGeometry(.133,.021,4,12,Math.PI),gold,{y:.341}));
  band(-.383,.078,.11,red);band(-.43,.118,.048,gold);
  parts.push(part(P.taper,red,{y:-.54,sy:.19,sx:.15,sz:.15}));
  return merge(parts);
}

// 沿 +Z 飞行，折痕两面用不同纸色。头、喙、尾与可开合的双翼保留立体轮廓。
export function crane(){
  const parts=[
    poly([[0,-.88],[.11,-.13],[-.11,-.13]],'#ffeacf').rotateX(.48),
    poly([[-.15,-.27],[.15,-.27],[0,.44]],'#ffc55a'),
    part(P.cone4,'#fff4cd',{y:.14,z:.29,sx:.27,sy:.58,sz:.24,rx:.52}),
    part(P.cone4,'#b83819',{y:.38,z:.475,sy:.24,sx:.10,sz:.10,rx:1.94})
  ];
  const body=parts.reduce((n,o)=>n+o.attributes.position.count,0);
  for(const d of [-1,1]){
    parts.push(
      poly([[.04*d,-.18],[.99*d,-.38],[.225*d,.21],[.04*d,.245]],'#7dd9d1'),
      poly([[.04*d,.24],[.99*d,-.38],[.225*d,.21]],'#fffbe8',.012),
      poly([[.04*d,-.18],[.8*d,-.3],[.04*d,.24]],'#fff4c5',.014),
      poly([[.16*d,-.11],[.68*d,-.24],[.2*d,.04]],'#25b8bf',.022),
      poly([[.99*d,-.38],[.72*d,-.31],[.69*d,-.15]],'#ffa433',.026)
    );
  }
  const geo=merge(parts),pos=geo.attributes.position,rest=pos.array.slice();
  pos.setUsage(T.DynamicDrawUsage);
  geo.userData.flap=angle=>{
    const s=Math.sin(angle),c=Math.cos(angle);
    for(let i=body;i<pos.count;i++){
      const x=rest[3*i],y=rest[3*i+1],w=Math.abs(x)-.04;
      pos.setXY(i,Math.sign(x)*(.04+w*c-y*s),w*s+y*c);
    }
    pos.needsUpdate=true;
  };
  return geo;
}

export function nail(){
  const parts=[];
  for(const d of [-1,1]){
    parts.push(poly([[0,.48],[.142*d,-.19],[0,-.30]],d>0?'#ffae25':'#fff4c4'),
      poly([[0,.44],[.056*d,-.16],[0,-.20]],d>0?'#ffef85':'#fffdf2',.014),
      poly([[0,-.09],[.186*d,-.4],[0,-.29]],d>0?'#cb2c14':'#ff7221',.025));
  }
  parts.push(part(P.cone4,'#fff4b1',{sx:.12,sy:.62,sz:.15,rx:Math.PI/2,z:.11}));
  return merge(parts);
}
