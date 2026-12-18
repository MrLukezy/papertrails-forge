import {PointBattle} from './gm-route-run.js';
import {paintMap} from './lantern-route.js';
import {gauge} from './lantern-ui.js';
import {updateWarnings} from './lantern-warning.js';
import {visits} from './lantern-stops.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const $=id=>document.getElementById(id);
const tint={npc:'#86cfff',safe:'#78eabc',side:'#fff093',camp:'#ff9469',elite:'#ff89ca',territory:'#c995ff',patrol:'#ffc46b'};
// 地图的米色纸面用深色油墨，场景光圈继续用亮色。
const mapInk={npc:'#25688b',safe:'#247957',side:'#a6700f',camp:'#bb3924',elite:'#b83268',territory:'#843e89',patrol:'#bc5c19'};

// 巡逻信号沿避开房屋、经桥折返的真实路线移动，接战位置在触发瞬间锁定。
function patrol(route){
  const segments=[];let length=0;
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],d=distance(a,b);
    if(!d)continue;
    segments.push({a,b,d,start:length});length+=d;
  }
  return (to,t)=>{
    if(!length)return;
    const at=length-Math.abs((t*1.75)%(2*length)-length);
    const {a,b,d,start}=segments.find(s=>at<=s.start+s.d)||segments[segments.length-1];
    to.x=a.x+(b.x-a.x)*(at-start)/d;to.z=a.z+(b.z-a.z)*(at-start)/d;
  };
}

export class WorldRegions {
  constructor(book){
    this.book=book;
    const {stage:s,land:l}=book;
    this.nodes=l.world.layers.map((cfg,i)=>{
      const {kind,name,points,radius,text}=cfg,o={cfg,at:{...points[0]},next:0,ready:0,elapsed:0};
      if(kind==='npc'||kind==='side'){
        const person=kind==='npc'?s.person(o.at.x,o.at.z,'elder'):null;
        if(person)person.userData.worldNPC=true;
        o.visit={...o.at,obj:person||s.stand('sign0',o.at.x,o.at.z,1.22,1.4),
          light:s.glow(o.at.x,1.62,o.at.z,1,0xffdb71),name,words:text||'灯亮了，路就在前面。',
          label:name,potion:'heal',actor:person,regional:true,id:'world-'+l.id+'-'+l.worldRevision+'-'+i,
          advance:()=>this.advance(o)};
        this.place(o);
        book.visits.push(o.visit);
      }else{
        o.mark=s.ring(tint[kind],.984);
        o.mark.scale.setScalar(radius);
        o.mark.material.transparent=true;o.mark.material.opacity=.57;o.mark.material.depthWrite=false;
        o.flag=s.stand(kind==='safe'?'lamp':'sign0',o.at.x,o.at.z,1.4,1.68);
        if(kind==='patrol')o.walk=patrol(l.layerPaths[i]);
      }
      return o;
    });
  }
  place(o){
    const v=o.visit,p=o.cfg.points[o.next];
    Object.assign(o.at,{x:p.x,z:p.z});
    v.x=p.x;v.z=p.z;
    v.obj.position.x=v.light.position.x=p.x;
    v.obj.position.z=v.light.position.z=p.z;
    if(!v.actor){
      v.label=o.cfg.name+' · '+(o.next+1)+' / '+o.cfg.points.length;
      v.words=o.next+1===o.cfg.points.length?o.cfg.text||'最后一盏灯亮了，取下给旅人的灯油。':
        '这盏灯已经点亮。沿着地图上的金线，去找下一盏。';
    }
  }
  advance(o){
    if(o.next+1===o.cfg.points.length)return true;
    o.next++;this.place(o);this.book.mapT=0;
    this.book.g.toast(o.visit.label);return false;
  }
  paint(c,k){
    c.save();
    for(const [i,o] of this.nodes.entries()){
      const {kind,radius}=o.cfg,p=o.at,color=mapInk[kind];
      if(o.ready||o.visit&&this.book.explored.includes(o.visit.id))continue;
      const route=this.book.land.layerPaths[i];
      c.strokeStyle=c.fillStyle=color;c.lineWidth=2/k;
      if(route.length){
        c.beginPath();for(const a of route)c.lineTo(a.x,a.z);
        c.globalAlpha=.68;c.stroke();c.globalAlpha=1;
      }
      if(!o.visit){
        c.beginPath();c.arc(p.x,p.z,radius,0,Math.PI*2);
        c.globalAlpha=.25;c.fill();c.globalAlpha=.74;c.stroke();c.globalAlpha=1;
      }
      c.beginPath();c.arc(p.x,p.z,5/k,0,Math.PI*2);c.fill();
    }
    c.restore();
  }
  tick(dt){
    const b=this.book,g=b.g,p=g.player,run=b.routeRun;
    let chosen;
    const idle=!this.battle&&!b.warning&&!b.sheltered&&!b.leader&&!b.active&&!b.encounter&&
      !b.reunion&&!b.completing&&!run?.encounter&&!run?.done&&b.t>=b.readyAt&&
      !g.enemies.some(e=>!e.dead&&!e.resting)&&!b.collecting;
    for(const o of this.nodes){
      if(o.visit)continue;
      const {cfg,at}=o;
      if(o.walk&&!o.ready&&o!==this.current)o.walk(at,o.elapsed+=dt);
      const d=distance(p,at);
      if(o.ready&&g.time>=o.ready&&d>cfg.radius+1)o.ready=0;
      o.mark.visible=o.flag.visible=d<cfg.radius+22&&!o.ready&&(cfg.kind==='safe'||!b.land.safe(at.x,at.z));
      o.mark.position.set(at.x,.06,at.z);
      o.flag.position.x=at.x;o.flag.position.z=at.z;
      if(idle&&cfg.kind!=='safe'&&d<=cfg.radius&&o.mark.visible&&(!chosen||d<distance(p,chosen.at)))chosen=o;
    }
    if(chosen){
      this.current=chosen;this.battle=new PointBattle(b);
      this.battle.elite=chosen.cfg.kind==='elite';
      this.saved={center:b.center,durability:b.durability,count:b.count,guardTarget:b.guardTarget};
      // 休眠的野怪留在原遭遇，免得计入当前图层的清场条件。
      this.resting=g.enemies.splice(0).filter(e=>!e.dead);
      this.pending=b.incoming.splice(0).filter(e=>!e.dead);
      for(const e of this.resting)if(e.disguise)e.disguise.visible=false;
      b.guardTarget=null;b.nearby=null;$('visit').hidden=true;
      this.battle.begin(chosen.at);g.toast(chosen.cfg.name);
    }
    if(!this.battle){
      if(run){visits(b);b.collectForks();}
      return false;
    }
    const o=this.current,point=o.at,r=g.rogue;
    b.t+=dt;b.pickup.tick(b,dt);b.hazards(dt);
    for(const key of ['swift','fury'])r.buffs[key]=Math.max(0,r.buffs[key]-dt);
    r.wardT=Math.max(0,r.wardT-dt);
    const away=b.sheltered||distance(p,point)>o.cfg.radius+2;
    if(away){
      // 离开区域就还原主线，未杀死的领主下次按残余血量接战。
      if(b.leader&&!b.leader.dead)o.remaining={hp:b.leader.hp,plates:b.leader.plates};
      this.end(false);return true;
    }
    const info=this.battle.battle(point,dt);
    if(o.remaining&&b.leader){
      Object.assign(b.leader,o.remaining);o.remaining=null;
    }
    if(this.battle.done){this.end(true);return true;}
    b.head.querySelector('p').textContent=o.cfg.name+' · '+info;
    gauge('hero-life','阿拾',p.hp,r.stats.maxHp);
    if(b.leader&&!b.leader.dead)gauge('foe-life',o.cfg.name,b.leader.hp,b.leader.maxHp);
    b.guide(point);updateWarnings(b);
    if((b.mapT-=dt)<=0){paintMap(b);b.mapT=.14;}
    return true;
  }
  end(clear){
    const {book:b,current:o}=this,g=b.g;
    if(clear){
      o.ready=o.cfg.respawn?g.time+o.cfg.respawn:Infinity;
      g.toast(o.cfg.name+' · 已清除');
    }
    if(b.body)b.body.visible=false;
    b.stage.wave.visible=false;b.ringT=0;
    b.leader=b.body=b.warning=null;
    for(const e of g.enemies)if(e.disguise)e.disguise.visible=false;
    g.enemies.length=b.incoming.length=0;
    if(b.outskirts)b.outskirts.length=0;
    if(b.inTown)b.outskirts=this.resting.filter(e=>!e.camp);
    else{
      g.enemies.push(...this.resting);b.incoming.push(...this.pending);
      for(const e of this.resting)if(e.disguise)e.disguise.visible=!!e.hidden;
    }
    this.resting=this.pending=null;
    b.clearAttacks();Object.assign(b,this.saved);b.mapT=0;
    this.battle=this.current=null;
    $('foe-life').hidden=true;updateWarnings(b);
  }
}
