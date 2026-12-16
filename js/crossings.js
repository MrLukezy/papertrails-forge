import {Cards} from './paper-craft.js';
import {stoneX,stoneZ,melody} from './river.js';
import {clamp} from './util.js';

const cream='#ffe6a7',wood='#763f29',gold='#f2a936',jade='#226158';
function disk(c,x,y,z,rx,rz,color){
  const pt=a=>[x+rx*Math.cos(a),y,z+rz*Math.sin(a)];
  for(let j=0;j<8;j++)c.quad('white',[x,y,z],pt(j*Math.PI/4),pt((j+1)*Math.PI/4),[x,y,z],color);
}
function light(c,x,z,lit){
  c.stand('white',x,z,.105,1.54,0,wood);
  c.stand('white',x,z+.013,.54,.65,0,wood,1.06);
  c.stand('white',x,z+.026,.67,.47,0,lit?'#f37a29':jade,1.15);
  c.stand('white',x,z+.04,.39,.54,0,lit?'#ffdf64':'#61968c',1.115);
  if(lit)c.stand('white',x,z+.05,.19,.42,0,'#fffbd0',1.19);
}
export class Crossings{
  constructor(s,uv,add,mat){
    const b=s.bridge;
    const group=()=>new Cards(uv);
    const bank=group();
    for(const d of [-1,1]){
      for(const sign of [-1,1]){
        bank.stand('rail',d*3.26,sign*(b.half+.25),3.26,1.1);
        for(let i=0;i<12;i++)bank.stand(i%3?'hedge':'wild',d*(2.8+i*.85),sign*(b.half+1+Math.sin(i)*.4),1.55,.93);
        if(sign<0)light(bank,d*1.62,sign*(b.half+.18),true);
      }
    }
    add(bank,b);
    if(s.tasks){
      const spans=group();
      for(let j=0;j<18;j++){
        const z=b.half-(j+.5)*2*b.half/18;
        spans.flat('white',0,.195,z,3.14,.79,wood);
        spans.flat('white',0,.205,z,3.09,.73,j%2?'#eab471':'#d99856');
        for(const d of [-1,1]){
          spans.flat('white',d*1.36,.21,z,.11,.1,wood);
          if(j%3===0)spans.stand('white',d*1.52,z,.135,.83,0,wood);
        }
      }
      for(const d of [-1,1])spans.flat('white',d*1.51,.76,0,.13,14,wood);
      this.span=add(spans,b);
      const stones=group(),f=s.ford;
      for(let i=0;i<melody.length;i++){
        const x=stoneX(i),z=stoneZ(f,i);
        disk(stones,x,.127,z,1.45,1.055,'#997858');
        disk(stones,x,.166,z-.065,1.41,1.02,i%4?'#ffedbb':'#f8ce85');
        const accent=i%4?'#e6b670':wood;
        for(const d of [-1,1]){
          stones.flat('white',x+d*.98,.17,z,.13,.28,accent);
          if(i%4===0)light(stones,x+d*1.82,z,true);
        }
        if(i%4===0){
          disk(stones,x,.175,z,.26,.25,wood);disk(stones,x,.18,z,.17,.16,cream);
        }
      }
      add(stones,f);
      const pads=group();
      for(let i=0;i<36;i++){
        const x=(i%2?1:-1)*(3.25+(i*7.9)%13),z=8.45*Math.sin(i*4.89);
        disk(pads,x,.099,z,.48,.33,i%3?'#429e70':'#78bf73');
        if(i%4===0)pads.stand('rose',x,z,.78,.46,0,'#ffffff',.11);
      }
      add(pads,s.terrain);
      this.posts=s.tasks.map((q,i)=>{
        const yard=group();
        for(const d of [-1,1]){
          yard.stand('rail',d*2.7,-2.7,3,1);
          yard.stand('lamp',d*2,-2.15,1.35,2.31);
          if(i)yard.stand('maple',d*4.5,-3.2,3.55,4.1);
        }
        add(yard,q.post||q);
        const item=group();
        disk(item,0,.13,0,.82,.54,'#ef9c32');disk(item,0,.135,0,.68,.43,'#fff4bd');
        if(i)light(item,0,0,true);
        else for(let k=0;k<3;k++){
          item.stand('white',0,k*.013,1.55,.27,0,wood,.25+k*.24);
          item.stand('white',0,k*.013+.008,1.45,.18,0,'#e4a05a',.29+k*.24);
        }
        for(const d of [-1,1])item.stand('white',d*.41,.056,.1,.81,0,cream,.22);
        return add(item,null,mat);
      });
    }else{
      this.beacons=b.lamps.map(l=>[false,true].map(on=>{
        const c=group();
        disk(c,0,.11,0,1.77,1.77,on?gold:jade);disk(c,0,.12,0,1.65,1.65,on?cream:'#dce9bf');
        disk(c,0,.13,0,1.43,1.43,on?gold:'#5b9486');
        light(c,0,-.38,on);
        return add(c,l,mat);
      }));
      const boat=group();
      for(let j=-4;j<=4;j++){
        const x=j*.355;
        boat.flat('white',x,.16,0,.36,3.5,wood);
        boat.flat('white',x,.175,0,.313,3.42,j%2?'#bd9e4c':'#daba60');
        for(const d of [-1,1])boat.flat('white',x,.18,d*1.09,.36,.15,wood);
      }
      for(const d of [-1,1])light(boat,d*1.48,-1.25,true);
      this.boat=add(boat,b,mat);
    }
  }
  update(g,s){
    const b=s.bridge;
    if(this.span){
      this.span.visible=b.open;
      const u=b.build==null||g.reducedMotion?1:clamp((g.time-b.build)*1.65,0,1);
      this.span.scale.z=u;this.span.position.z=b.z+b.half*(1-u);
      this.posts.forEach((m,i)=>{
        const a=s.tasks[i];
        m.visible=!a.done;
        const v=a.drop||a;
        m.position.set(v.x,a.drop?.13:1.65,v.z);
        if(!g.reducedMotion)m.position.y+=.13*Math.sin(4*g.time);
        m.scale.setScalar(a.drop?1:.65);
      });
    }else{
      for(const [i,l] of b.lamps.entries()){
        const [off,on]=this.beacons[i];off.visible=!l.lit;on.visible=l.lit;
      }
      this.boat.visible=b.lamps.every(l=>l.lit);
      const f=g.ferry;
      this.boat.position.set(f?f.x:b.x,.025*Math.sin(g.time*3),f?f.z:b.z+(b.far?-1:1)*(b.half-1.18));
    }
  }
}
