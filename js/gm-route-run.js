import {skipOpening} from './gm-scenes.js';
import {clone,total} from './gm-route-data.js';
import {gauge,showLeaf} from './lantern-ui.js';
import {ShadowDuel} from './lantern-shadow.js';
import {advanceWarning} from './lantern-encounter.js';
import {updateWarnings} from './lantern-warning.js';
import {chartPaper,chartRiver} from './lantern-route.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const $=id=>document.getElementById(id);
const leash=point=>point.kind==='territory'?point.radius:22;
const reach=point=>point.kind==='territory'?point.radius:2.5;

// 同一个点按种类交替分队，保留配置的精确数量，避免按种类分块清场。
function formation(point){
  const result=[];
  const size=total(point);
  for(let i=0;result.length<size;i++){
    for(const m of point.mobs)if(m.count>i)result.push(m.type);
  }
  return result;
}

// 预告与出场共用坐标。山道、首领和第一册没有足够纵深的边角单独选落点。
function spawnSpot(b,point,index,boss){
  const {land:l,g}=b,p=g.player;
  let best=null,score=-Infinity;
  for(let j=0;j<36;j++){
    // 先尝试远端，避免大体型首领在镜头前挡住角色。
    const angle=(boss?Math.PI:0)+index*2.399963+j*1.77;
    const r=boss?Math.min(leash(point)-.5,4.8):8.6+j%4;
    const o={x:point.x+Math.sin(angle)*r,z:point.z+Math.cos(angle)*r};
    if(l.pass){
      if(boss&&(o.z< -7.6||o.z>l.home.z+2.6||Math.abs(o.x-l.pass.center(o.z))>l.pass.width(o.z)))continue;
      if(!boss)o.x=l.pass.center(o.z)+Math.sin(angle)*l.pass.width(o.z);
    }else if(!l.pass&&(l.village(o.x,o.z,1.4)||l.water(o.x,o.z)))continue;
    b.clamp(o);
    if(l.safe(o.x,o.z)||l.water(o.x,o.z))continue;
    const d=distance(o,p);
    if(d>(boss?3.7:7.8)&&(!boss||distance(o,point)<leash(point)))return o;
    if(d>score){score=d;best=o;}
  }
  return best||{x:point.x,z:point.z};
}

// 主线路点和整册野外图层复用同一个预警、分队和首领战斗流程。
export class PointBattle{
  constructor(book){this.book=book;}
  next(){this.done=true;}
  begin(point){
    const b=this.book;
    b.center=point;b.count=0;
    this.encounter={members:formation(point),boss:!!point.boss,wait:0,release:0,returning:false};
    b.mapT=0;
  }
  announce(f,point){
    const b=this.book,group=f.members.slice(0,b.page?4:86);
    if(!f.boss&&b.page){
      b.pack(point,group.length,group,this.elite);
      if(b.warning){
        b.warning.members=group;
        f.members.splice(0,group.length);
      }
      return;
    }
    const shadow=!b.page;
    const members=f.boss?[point.boss]:group;
    const duration=Math.max(f.boss?2.5:1.06,b.readyAt-b.t);
    const label=f.boss?(shadow?'夜市长影':'街灯兽'):'山道伏兵';
    const spots=members.map((_,i)=>spawnSpot(b,point,i,f.boss));
    b.warning={members,spots,origin:point,label,duration,left:duration,visible:true,custom:true};
    if(!f.boss)f.members.splice(0,group.length);
    b.g.sfx('warn');b.mapT=0;
  }
  // 沿用长影的五招与街灯兽的破壳。随从只取编辑器配置，不生成额外的剧情援军。
  summon(point,spot){
    const b=this.book;
    b.boss(spot);
    const e=b.leader;
    e.home=e.anchor=point;e.leash=leash(point);
    if(!b.page){
      e.undying=false;e.hp=e.maxHp=4080;
      b.duel=new ShadowDuel(b);b.bossTime=b.t;
    }else{
      // 街灯兽的 780 生命按所在页缩放，首关没有高阶灯器。
      e.hp=e.maxHp=96+76*(b.page-1);
      b.durability=100;
    }
    b.g.fx.wave(e.x,e.z,3.5,0xe9a247);
  }
  warnings(f,point,dt){
    const b=this.book,w=b.warning;
    if(!w.custom){
      advanceWarning(b,dt);
      if(!b.warning){f.wait=3.6;return;}
      if(w.visible)return;
      // 自绘点可以靠近边缘、桥面或村墙，整队无法按原 9 步间距排开时仍须预告。
      w.spots=w.members.map((_,i)=>spawnSpot(b,point,i,false));
      w.visible=w.custom=true;w.left=w.duration;b.g.sfx('warn');
      return;
    }
    w.left-=dt;
    if(w.left>0)return;
    b.warning=null;
    if(f.boss){
      this.summon(point,w.spots[0]);f.boss=false;
    }else if(b.page){
      b.deploy(w);f.wait=3.6;
    }else{
      f.release=w;f.sent=0;f.wait=0;
    }
  }
  sendTide(f,point,dt){
    const b=this.book,g=b.g,w=f.release;
    let alive=g.enemies.filter(e=>!e.dead&&!e.leader).length;
    f.wait-=dt;
    while(alive<86&&f.sent<w.members.length&&f.wait<=0){
      const i=f.sent++,start=w.spots[i];
      const o=distance(start,g.player)<4?spawnSpot(b,point,i,false):start;
      const e=b.spawn(w.members[i],o.x,o.z);
      e.hp=e.maxHp=80+Math.floor(18*b.tide.progress);e.tideReady=0;
      b.incoming.push(e);f.wait+=.96/w.members.length;alive++;
    }
    if(f.sent===w.members.length){f.release=null;f.wait=0;}
  }
  battle(point,dt){
    const b=this.book,{g,leader:e}=b,p=g.player,f=this.encounter;
    let text='';
    const far=b.sheltered||distance(point,p)>leash(point);
    if(e&&!e.dead){
      // 跨出领地时收招并返回守点。再次进入时沿用同一只首领和剩余生命。
      if(f.returning!==far){
        f.returning=far;e.resting=far;e.targetable=false;
        if(far){
          b.clearAttacks();b.duel=null;b.attack=3.6;
        }else if(!b.page)b.duel=new ShadowDuel(b);
      }
      if(!far){
        if(b.page){
          b.fight(dt);
          text=e.diving?'街灯兽扑击':e.exposed>b.t?'追击核心':'连击破壳 · '+e.shell;
        }else text=b.duel.tick(dt);
      }
    }else if(e){
      b.stage.wave.visible=false;b.ringT=0;b.body.visible=false;
      b.duel=b.body=b.leader=null;
      g.fx.wave(e.x,e.z,3.6,0xf2cf72);
    }
    if(far){
      if(b.warning)b.warning.visible=false;
      return b.sheltered?'灯下休整 · 出村继续':'返回 '+point.name;
    }
    if(f.release)this.sendTide(f,point,dt);
    const alive=g.enemies.filter(enemy=>!enemy.dead&&!enemy.leader).length;
    if(b.warning){
      if(b.warning.custom&&!b.warning.visible){
        b.warning.visible=true;b.warning.left=b.warning.duration;g.sfx('warn');
      }
      this.warnings(f,point,dt);
    }else if(!f.release){
      f.wait-=dt;
      if(f.boss||f.members.length&&(!alive||alive<=1&&f.wait<=0))this.announce(f,point);
      else if(!f.members.length&&!alive&&!b.leader&&!b.outskirts?.length){
        this.encounter=null;
        this.next();
        return '守点已清';
      }
    }
    if(b.warning?.visible)return b.warning.label+' ×'+b.warning.members.length+' · 留意来路';
    return text||'清除伏兵 · 剩余 '+(alive+f.members.length+(f.release?f.release.members.length-f.sent:0));
  }
}

export class GMRouteRun extends PointBattle{
  constructor(book,plan,continuing=false){
    super(book);this.plan=clone(plan);this.index=0;this.done=false;
    this.encounter=null;
    const {g,stage:s,page,land}=book,p=g.player,first=this.plan.points[0];
    skipOpening(book);
    book.clearAttacks();
    // 去掉正篇的哨怪、任务灯、巡游和跟随者，路上的敌人全部出自本次方案。
    g.enemies.length=book.incoming.length=0;s.ink.sync([],g.time);
    book.forming=false;book.type='route';book.warning=null;book.mapT=0;
    book.ally=book.person=book.friend=book.guardTarget=null;
    for(const item of [...(book.items||[]),...(land.world?[]:s.bonus||[]),...s.people])item.visible=false;
    s.fox.visible=s.spirit.visible=false;
    if(page&&!land.world){
      for(const v of book.visits)v.obj.visible=v.light.visible=false;
      book.visits=[];
      for(const camp of land.camps)camp.readyAt=Infinity;
    }else if(!page)book.tide.cues.length=0;
    g.rogue.stage='waves';
    if(!continuing)Object.assign(p,{x:first.x,z:first.z,prevX:first.x,prevZ:first.z,chill:0,moving:false,rot:Math.PI});
    if(continuing&&first.kind==='path')this.index=1;
    book.clamp(p);g.playerGroup.position.set(p.x,0,p.z);
    g.playerGroup.rotation.set(0,p.rot,0);
    if(page)book.checkBoundary(0);
    book.camera(0);
    this.updateRoute(0);
  }
  get point(){return this.plan.points[this.index];}
  fail(reason){
    const g=this.book.g;
    if(g.state!=='play')return;
    g.sfx('lose');
    showLeaf(g,reason,(g.gm?'自绘路线 · ':'灯路 · ')+(this.index+1)+' / '+this.plan.points.length+'　'+(this.point?.name||'终点'),[
      ['重试路线','从起点重新出发',()=>g.gm?.mode==='route'?g.gm.enter('route'):this.book.enter(this.book.page,true)]
    ]);
  }
  next(){
    this.index++;this.book.mapT=0;
    if(!this.point){
      this.done=true;this.book.guide(null);this.marker.visible=false;
      this.book.clearAttacks();
      this.book.g.sfx('heal');this.book.g.toast(this.book.g.gm?.mode==='route'? '自绘路线完成 · 可继续探索':'灯路已通');
    }
  }
  tick(dt){
    const b=this.book,{g,stage:s}=b,p=g.player,r=g.rogue;
    b.t+=dt;
    r.wardT=Math.max(0,r.wardT-dt);
    for(const key of ['swift','fury'])r.buffs[key]=Math.max(0,r.buffs[key]-dt);
    if(b.page){
      b.pickup.tick(b,dt);b.hazards(dt);
      p.chill=b.land.depth(p.x,p.z)>.12?.09:0;
      let shown=0;
      for(const e of g.enemies)if(!e.dead&&!e.resting&&e.seal>g.time)s.mark(shown++,e);
      for(let i=shown;i<s.marks.length;i++)s.marks[i].visible=false;
    }else{
      const tide=b.tide;
      tide.progress=b.land.pass.depth(p.z);
      tide.cues=tide.cues.filter(e=>!e.dead&&e.rushT&&!e.resting);
      if(b.blood>=1&&b.t>=b.drainAt&&p.inv<.48&&p.hp>0&&p.hp<r.stats.maxHp){
        if(b.duel)b.drainAt=b.t+1.45;
        b.blood=0;b.healT=b.t+.58;p.hp++;g.fx.wave(p.x,p.z,1.13,0x7dffc5);
      }
    }
    this.updateRoute(dt);
  }
  updateRoute(dt){
    const b=this.book,{g}=b,p=g.player,point=this.point;
    if(!this.marker){
      this.marker=b.stage.ring('#ffe18a',.961);
      this.marker.material.transparent=true;this.marker.material.depthWrite=false;
    }
    let text='';
    if(point&&!this.encounter&&distance(p,point)<=reach(point)){
      if(point.kind==='path')this.next();
      else if(!b.sheltered)this.begin(point);
    }
    if(this.encounter)text=this.battle(point,dt);
    this.drawGuide();
    updateWarnings(b);
    gauge('hero-life',b.page?'阿拾':b.t<b.healT?'阿绫 · 吸血 +1':'阿绫 · 吸血',p.hp,g.rogue.stats.maxHp);
    $('hero-life').classList.toggle('recover',b.t<b.healT);
    if(b.leader&&!b.leader.dead&&!b.sheltered){
      const name=(point.kind==='territory'?'领地 · ':'')+(b.page?'街灯兽':'夜市长影');
      gauge('foe-life',name,b.leader.hp,b.leader.maxHp);
    }else $('foe-life').hidden=true;
    const title=b.head.querySelector('b'),hint=b.head.querySelector('p');
    const name=this.done?(g.gm?.mode==='route'?'自绘路线 · 完成':'灯路已通'):(g.gm?'自绘 ':'灯路 ')+ (this.index+1)+' / '+this.plan.points.length+'　'+this.point.name;
    const info=this.done?(g.gm?.mode==='route'?'路线已走完 · 可继续探索':'收起灯盏，翻往下一页'):text||'循流萤前行 · '+Math.ceil(distance(this.point,p))+' 步';
    if(title.textContent!==name)title.textContent=name;
    if(hint.textContent!==info)hint.textContent=info;
    if((b.mapT-=dt)<=0){this.paintMap($('trail-map'));b.mapT=.14;}
  }
  drawGuide(){
    const b=this.book,p=b.g.player,goal=this.point;
    b.destination=goal||null;
    if(!goal){b.guide(null);return;}
    const circle=this.marker;
    circle.visible=true;circle.position.set(goal.x,.1,goal.z);
    circle.scale.setScalar(reach(goal));
    circle.material.color.set(goal.kind==='territory'?'#ff804d':'#ffdf87');
    circle.material.opacity=.47+.14*Math.sin(b.t*3);
    let target=goal;
    // 只沿当前一段找前方拐点，绕过河岸和村墙。玩家可以直接走到下一节点。
    const leg=b.land.gmLegs[this.index-1];
    if(leg&&leg.length>2){
      let best=Infinity;
      for(let i=1;i<leg.length;i++){
        const a=leg[i-1],z=leg[i],dx=z.x-a.x,dz=z.z-a.z;
        const k=Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
        const d=Math.hypot(p.x-a.x-k*dx,p.z-a.z-k*dz);
        if(d<=best){best=d;target=distance(p,z)<1.8&&leg[i+1]||z;}
      }
    }
    b.guide(target);
  }
  paintMap(el){drawMap(el,this);window.__PT_LANTERN__?.dirty();}
}

// 路线图聚焦第一册或山道的实际可走范围。点击时仍由原小地图暂停、放大、恢复。
function drawMap(el,run){
  const b=run.book,l=b.land,p=b.g.player,pass=l.pass;
  const big=el.classList.contains('big'),scale=big?(pass?3.36:Math.min(163/l.halfX,176/l.halfZ)):(pass?8.2:5.9);
  const focus=big?{x:0,z:pass?44:0}:p;
  const c=el.querySelector('canvas').getContext('2d');
  el.hidden=false;
  if(pass){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,350,380);}
  else chartPaper(c);
  c.translate(175,190);c.scale(scale,scale);c.translate(-focus.x,-focus.z);
  c.lineJoin=c.lineCap='round';
  function line(path,color,width){
    c.beginPath();for(const o of path)c.lineTo(o.x,o.z);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function dot(o,r,color){
    c.beginPath();c.arc(o.x,o.z,r/scale,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  if(pass){
    c.fillStyle='#94774a87';c.beginPath();
    for(let z=-7.6;z<=96.6;z++)c.lineTo(pass.center(z)-pass.width(z),z);
    for(let z=96.6;z>=-7.6;z--)c.lineTo(pass.center(z)+pass.width(z),z);
    c.fill();
  }else{
    for(const path of l.paths)line(path,'#bd9a6b',.6);
    chartRiver(c,l);
    c.fillStyle='#68bd966f';
    const t=l.town;
    c.fillRect(t.left,t.north,t.right-t.left,t.south-t.north);
    for(const v of l.hamlets.slice(1)){c.beginPath();c.ellipse(v.x,v.z,v.rx,v.rz,0,0,Math.PI*2);c.fill();}
    for(const gate of t.gates)dot(gate,4,'#32775d');
  }
  b.regions?.paint(c,scale);
  const past=pass?'#8db8aa':'#538a73',trail=pass?'#cc9956':'#b25120';
  for(const [i,leg] of l.gmLegs.entries())line(leg,i<run.index-1?past:trail,3.2/scale);
  const current=l.gmLegs[run.index-1];
  if(current){
    if(!pass)line(current,trail,8/scale);
    line(current,pass?'#ffdf65':'#ffba38',pass?6/scale:4/scale);
  }
  for(const [i,o] of run.plan.points.entries()){
    if(o.kind==='territory'&&i>=run.index){
      c.beginPath();c.arc(o.x,o.z,o.radius,0,Math.PI*2);c.strokeStyle=pass?'#ff866b':'#c4422a';c.lineWidth=2/scale;c.stroke();
    }
    const color=pass?(i<run.index?'#92b6ae':o.kind==='path'?'#efcd8d':o.boss?'#f69bff':'#ff7968'):
      (i<run.index?past:o.kind==='path'?trail:o.boss?'#85388c':'#c93122');
    dot(o,o.boss?7:5,color);
  }
  if(run.point){dot(run.point,11,pass?'#ffdc4d':'#8d4518');dot(run.point,6,pass?'#984b19':'#ffbe14');}
  for(const e of b.g.enemies)if(!e.dead&&!e.hidden)dot(e,e.leader?9:4,pass?'#ff6043':'#b41915');
  if(b.warning?.visible)for(const o of b.warning.spots)dot(o,5,pass?'#ff9161':'#cb362d');
  dot(p,10,'#132831');dot(p,7,'#fff');
  const title=el.querySelector('b'),hint=el.querySelector('span');
  el.classList.toggle('safe',b.sheltered);
  title.textContent=big?(b.g.gm?'自绘路线 · ':'灯路 · ')+(run.done?'已完成':(run.index+1)+' / '+run.plan.points.length+'　'+run.point.name):
    b.sheltered?'灯下 · 安全':run.done?'行程完成':'目标 '+(run.index+1)+' / '+run.plan.points.length;
  hint.textContent=big?'白 · 你　金 · 目标　红 · 伏击　紫 · 首领':'X '+Math.round(p.x)+'　Z '+Math.round(p.z);
}
