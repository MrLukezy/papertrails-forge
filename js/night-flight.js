import {reelFrame} from './lantern-film.js';
import * as T from 'three';
import {rng} from './util.js';
import {resetActions} from './actions.js';

const V=(...a)=>new T.Vector3(...a);
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const clamp=T.MathUtils.clamp;
const tau=2*Math.PI;

// 一条双面纸带。按曲线弧向更新顶点，使纸锋与拖尾沿同一条轨迹移动。
class Ribbon{
  constructor(root,color,segments=36){
    const geo=new T.BufferGeometry(),index=[];
    this.positions=new T.BufferAttribute(new Float32Array(6*(segments+1)),3);
    geo.setAttribute('position',this.positions);
    for(let j=0;j<segments*2;j+=2)index.push(j,j+1,j+2,j+1,j+3,j+2);
    geo.setIndex(index);
    this.mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,depthWrite:false}));
    this.mesh.frustumCulled=false;root.add(this.mesh);
  }
  trace(path,start,end,width,opacity){
    const m=this.mesh,attr=this.positions;
    m.visible=opacity>0&&end>start;
    if(!m.visible)return;
    m.material.opacity=opacity;
    const point=V(),side=V(),normal=V(0,.25,1);
    for(let i=0;i<attr.count;i+=2){
      const f=i/(attr.count-2),u=start+(end-start)*f;
      path.getPoint(u,point);path.getTangent(u,side);
      side.cross(normal).normalize().multiplyScalar(width*Math.sin(f*Math.PI)**.64);
      attr.setXYZ(i,point.x-side.x,point.y-side.y,point.z-side.z);
      attr.setXYZ(i+1,point.x+side.x,point.y+side.y,point.z+side.z);
    }
    attr.needsUpdate=true;
  }
}

// 让最后一只墨怪的消散动作收完，镜头再越过阿绫，追向灯阵中央冒出的长影。
export class ShadowEntrance{
  constructor(book){
    const {g,stage:s,body}=book;
    this.book=book;this.time=0;this.eye=g.camera.position.clone();this.angle=g.camera.quaternion.clone();
    this.caption=document.getElementById('night-caption');
    document.body.classList.add('cutting');
    g.rogue.stage='clear';book.forming=true;
    g.keys.clear();g.stick.release();g.player.moving=false;
    g.player.rot=g.player.x>0?-Math.PI*.65:Math.PI*.65;
    book.clearAttacks();resetActions(g);g.bullets.update(0);
    g.bars.begin();g.bars.end();g.blobs.begin();g.blobs.end();
    s.pointer.visible=s.goal.visible=body.visible=false;
    const group=this.group=new T.Group();s.root.add(group);
    group.position.copy(body.position);
    const glow=this.glow=s.glow(0,1.2,-.18,5,0xffac46);
    group.add(glow);
    this.seals=[.947,.991].map((r,i)=>{
      const o=s.ring(i?'#ffc97c':'#47294c',r);
      o.position.set(0,.075+i*.015,0);
      o.material.transparent=true;o.material.depthWrite=false;
      group.add(o);return o;
    });
    this.threads=Array.from({length:14},(_,i)=>{
      const side=i%2?-1:1,q=(i>>1)/6;
      const path=new T.CubicBezierCurve3(V(side*.42,.1,.14),V(side*(2+q),.28,-.36),
        V(side*(4.8-2*q),1+q*5,-1),V(side*(1.52+2.55*q),5.65-4.95*q,-.55));
      return {path,ribbon:new Ribbon(group,i%4<2?'#2e193f':'#160f29'),edge:new Ribbon(group,'#e8a357')};
    });
  }
  update(dt){
    const b=this.book,{g,stage:s,body,leader:e}=b,c=g.camera;
    const t=this.time+=dt,pan=ease(.31,1.08,t),rise=ease(.53,1.34,t),pulse=Math.sin(Math.PI*ease(1.12,1.61,t));
    s.ink.sync([],g.time+t,dt);
    const zoom=g.reducedMotion?0:pan;
    const back=Math.max(8.6,5.83/c.aspect)*(c.fov<50?1.09:1);
    c.position.set(.6*(1-rise),3.22-.51*rise+(c.aspect>1?1.52:0),e.z+back-.54*pulse);
    c.lookAt(e.x,2.27,e.z);
    c.position.lerp(this.eye,1-zoom);c.quaternion.slerp(this.angle,1-zoom);
    g.scene.fog.near=back+5+22*(1-zoom);g.scene.fog.far=g.scene.fog.near+14;
    s.pose(g,.43-.36*zoom,dt);
    s.dim(g,.11+.34*Math.sin(Math.PI*pan)+.12*pulse);
    if(t>=.61&&!this.cued){
      this.cued=true;g.sfx('roar');
      this.caption.classList.add('shadow-name');
      this.caption.hidden=false;this.caption.textContent='夜 市 长 影';
    }
    body.visible=rise>0;
    body.position.set(e.x,-1.86*(1-rise)+.14*Math.sin(t*3),e.z);
    body.scale.setScalar(.67+.33*rise+.075*pulse);
    body.rotation.z=(1-rise)*-.17;
    body.material.color.setScalar(.14+.86*ease(.86,1.48,t));
    s.core.scale.setScalar(1.85+2*pulse);
    this.glow.material.opacity=Math.sin(Math.PI*ease(.35,2.16,t))*.96;
    for(const [i,o] of this.seals.entries()){
      const k=ease(.28+i*.18,1.44+i*.22,t);
      o.scale.setScalar(.1+k*5.85);o.material.opacity=Math.sin(k*Math.PI);
    }
    for(const [i,{path,ribbon,edge}] of this.threads.entries()){
      const u=ease(.41+i*.025,1.25+i*.037,t),v=ease(1.27+i*.018,2.16,t);
      edge.trace(path,v,u,.178,.81);ribbon.mesh.renderOrder=1;
      ribbon.trace(path,v,u,.162,1);
    }
    g.renderer.render(g.scene,c);
    if(t<2.32)return false;
    this.caption.hidden=true;this.caption.classList.remove('shadow-name');this.group.visible=false;
    body.scale.setScalar(1);body.visible=true;
    return true;
  }
}

export class NightFlight{
  constructor(book){
    const {g,stage:s}=book;
    this.book=book;this.time=0;this.cue=0;
    this.eye=g.camera.position.clone();this.angle=g.camera.quaternion.clone();
    // 接住战斗的最后一帧，包括投掷、翻滚和受击时的姿态。推镜中先收势再抬灯。
    const last=this.last=s.motion.card||s.mother;
    this.hero=last.position.clone();
    this.facing=last.scale.clone();this.turn=last.quaternion.clone();
    this.enemyTurn=book.body.quaternion.clone();this.enemySize=book.body.scale.clone();
    this.lastLight=s.heroLight.visible?s.heroLight.material.opacity:0;
    s.motion.enter('resist');book.body.userData.motion.enter('drain');this.enemy=book.body.position.clone();
    this.black=document.getElementById('last-night');
    this.caption=document.getElementById('night-caption');
    this.page=document.getElementById('farewell-page');
    this.caption.hidden=false;this.caption.textContent='长 夜 吸 灯';
    document.body.classList.add('cutting');
    // 先清掉上一帧的战斗批次，特写中不绘制伤害字、飞星、击中特效与技能栏。
    book.clearAttacks();s.ink.sync([],0);
    resetActions(g);g.bullets.clearInk();g.bullets.update(0);
    g.bars.begin();g.bars.end();g.blobs.begin();g.blobs.end();
    g.confetti.update(2);g.sfx('roar');
    s.wave.visible=s.pointer.visible=s.goal.visible=false;
    s.sky.position.set(0,-.6,-14);
    s.marks.forEach(o=>o.visible=false);
    book.body.material.color.set('#fff');
    const r=rng(816),root=s.root;
    this.streams=s.lights.map(({glow},i)=>{
      const x=glow.position.x,z=glow.position.z,d=Math.sign(x)||1;
      const path=new T.CubicBezierCurve3(glow.position.clone(),V(x-d,5,z),V(-d*3,2+i%3,0),V(-.24,2.31,-2));
      return {path,light:s.glow(0,0,0,1.42,0xffb75d),ribbon:new Ribbon(root,'#ffba5b')};
    });
    this.shadows=Array.from({length:12},(_,i)=>{
      const d=i%2?1:-1,y=r()*5.3;
      const path=new T.CubicBezierCurve3(V(-.24+d*(.55+r()*.88),1.45+y*.53,-2),
        V(d*(2+r()),y+1.3,-1),V(d*(2.6+r()*1.4),-.4+y*.48,.2),V(.23+d*.25,1.12,1.48));
      const blade=new Ribbon(root,['#19122b','#301732','#231834'][i%3]);
      const foil=new Ribbon(root,i%3?'#9d5b47':'#ffbb61');
      // 同一层黑纸先印金边，再覆窄一圈的墨面，避免相机转动造成排序反转。
      foil.mesh.renderOrder=2*i+1;
      blade.mesh.renderOrder=2*i+2;
      return {path,ribbon:blade,foil};
    });
    this.light=s.glow(0,0,0,1,0xffcd75);
    this.flash=s.glow(0,0,0,1,0xcaffff);
    this.light.renderOrder=26;this.flash.renderOrder=27;
    this.hand=V();
    this.flight=new T.CubicBezierCurve3(V(.89,1.25,1.58),V(-.48,2.52,1.68),V(1.36,2.17,1.46),V(1.48,5.26,1.55));
    this.trail=new Ribbon(root,'#95faff');
    const triangle=new T.BufferGeometry().setFromPoints([V(-.53,0,0),V(.62,.38,0),V(.21,1,0)]);
    this.dust=Array.from({length:54},(_,i)=>({
      phase:r()*tau,rate:.5+r(),height:r()*5,
      chip:s.basic(triangle,i%3?'#fdcb78':'#82eaff',0,0,0,.07,.14,1)
    }));
    // 脚下的纸片阴影与人物一起移动。
    this.halo=s.ring('#ffc75c',.982);
    this.halo.material.transparent=true;
    this.halo.position.set(.26,.056,1.28);
  }
  update(dt){
    const {book:b}=this,{g,stage:s}=b,c=g.camera;
    const t=this.time+=dt,move=ease(0,1.42,t),rise=ease(2.88,4.76,t);
    if(t>=6.95){
      this.page.hidden=this.black.hidden=this.caption.hidden=true;
      g.sfx('paper');return true;
    }
    const cues=[[1.22,'charge','“连最后一点灯油也……”'],[2.57,'slam',''],[3.04,'ward','“去吧。”'],[3.91,'heal','“替我把那句话送到。”']];
    if(this.cue<cues.length&&t>=cues[this.cue][0]){
      const [,sound,words]=cues[this.cue++];g.sfx(sound);this.caption.textContent=words;
    }
    // 从玩家当前所在位置推近。构图在竖屏里也保留完整的灯与剪影。
    const close=clamp(.47/c.aspect,1,1.48)*(c.fov<50?1.18:1);
    const tilt=g.reducedMotion?0:Math.sin(t*1.12)*.38;
    c.position.set(tilt-.3,2.62+.51*rise,10.35*close-1.54*ease(1.2,3.56,t));
    c.lookAt(0,2.15+rise*.91,0);
    c.position.lerp(this.eye,1-move);c.quaternion.slerp(this.angle,1-move);
    g.scene.fog.near=14*close+(1-move)*16;g.scene.fog.far=g.scene.fog.near+14;
    const fold=ease(2.72,4.14,t),wind=ease(1.22,2.47,t),impact=ease(2.49,2.71,t);
    const recover=ease(0,.36,t);
    const mother=t<.19?this.last:t<2.56?s.frames.raise:s.frames.kneel;
    if(t>=.19)reelFrame(s,mother,t<2.56?8+Math.min(3,Math.max(0,Math.floor((t-1.24)*5))):12+Math.min(3,Math.floor((t-2.56)*4.6)));
    for(const o of Object.values(s.frames))o.visible=o===mother;
    s.motion.tick(dt,t<1.5?'resist':t<2.56?'light':t<2.86?'hurt':'farewell');
    b.body.userData.motion.tick(dt,t<2.56?'drain':'release');
    const size=.88+.12*move;
    mother.scale.setScalar(size).lerp(this.facing,1-recover);
    if(this.facing.x<0){
      const side=t<.19?-1:1;
      mother.scale.x=side*Math.max(.24,Math.abs(mother.scale.x));
    }
    s.heroLight.visible=!!this.lastLight&&recover<1;
    s.heroLight.material.opacity=this.lastLight*(1-recover);
    mother.position.copy(this.hero).lerp(V(-.52,.04,1.35),move);
    mother.rotation.set(-.53*(1-move)-.17*fold,0,.07*wind-.16*impact-.045*fold);
    mother.quaternion.slerp(this.turn,1-recover);
    mother.position.x-=.34*fold;
    s.handLamp.visible=t<2.72;
    this.hand.set(.72,.87+.66*wind,.04);
    mother.localToWorld(this.hand);
    mother.material.color.setScalar(1-.53*fold);
    b.body.position.copy(this.enemy).lerp(V(-.24,.23,-2.23),move);
    b.body.scale.setScalar(1+wind*.072-.14*impact).lerp(this.enemySize,1-recover);
    b.body.rotation.set(-.43*(1-move),0,.065*wind);
    b.body.quaternion.slerp(this.enemyTurn,1-ease(0,.46,t));
    b.body.material.color.setScalar(1-.82*rise);
    s.core.visible=true;s.core.scale.setScalar(1.4+1.6*wind);
    s.moon.material.color.setScalar(1-.72*move);
    s.moonGlow.material.opacity=1-.91*move;
    s.dim(g,.67+.33*ease(0,2.55,t));
    for(const [i,o] of this.streams.entries()){
      const u=ease(.14+i*.1,1.53+i*.105,t);
      // 光流从纸灯汇入正在移动的长影胸口，不提前落在特写的终点。
      o.path.v3.copy(b.body.position);o.path.v3.y+=2.1;o.path.v3.z+=.2;
      o.ribbon.trace(o.path,Math.max(0,u-.49),u,.044,Math.sin(u*Math.PI));
      o.light.visible=u>0&&u<1;
      if(o.light.visible)o.path.getPoint(u,o.light.position);
    }
    for(const [i,o] of this.shadows.entries()){
      const u=ease(1.22+i*.047,2.6+i*.017,t);
      const start=ease(2.7,3.48,t),width=.063+.044*(i%3);
      o.foil.trace(o.path,start,u,width+.011,.79);
      o.ribbon.trace(o.path,start,u,width,.985);
    }
    if(t>=2.57)g.player.hp=0;
    const push=ease(2.57,3.26,t);
    this.light.position.copy(this.hand);this.light.position.z+=.05;
    if(t<2.75)this.flight.v0.copy(this.hand);
    this.light.scale.setScalar((.45+1.56*wind)*(1-push));
    this.light.visible=t>1.32;
    this.halo.scale.setScalar(1.74*wind+1.1*impact);
    this.halo.material.opacity=wind*(1-impact);
    const fly=ease(2.72,4.59,t);
    this.flight.getPoint(fly,s.spirit.position);
    s.spirit.visible=t>=2.72;
    s.spirit.rotation.set(.05,0,.32*Math.sin(t*4));
    s.spirit.scale.setScalar(.58+fly*.52);
    this.trail.trace(this.flight,Math.max(0,fly-.33),fly,.065,.9);
    this.flash.position.set(.27,1.12,1.9);
    this.flash.scale.setScalar(impact*(1-push)*4.8);
    this.flash.visible=!g.reducedMotion&&t>=2.49&&t<3.26;
    for(const {chip,phase,rate,height} of this.dust){
      const a=phase+rate*t*1.94,r=3.85-2.68*wind+4*push;
      chip.position.set(r*Math.sin(a),((height+rate*t)%5.4)-.4,r*Math.cos(a)*.52-.4);
      chip.rotation.set(a*.3,t*3,a);chip.visible=t>.9;
    }
    // 引灯升至画面右上，接到同一位置的蓝灯插页。
    const reveal=ease(3.61,4.06,t);
    this.page.hidden=!reveal;
    this.page.style.opacity=String(reveal);
    if(t>5.15){
      this.black.hidden=false;this.black.style.opacity=String(ease(5.15,5.99,t));
    }
    if(reveal<1||window.__PT_DIRTY__?.())g.renderer.render(g.scene,c);
    return false;
  }
}
