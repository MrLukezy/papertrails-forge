import {WorldRegions} from './world-regions.js';
import {beat,follow,settle} from './lantern-feel.js';
import {announce,advanceWarning,inbound} from './lantern-encounter.js';
import {updateWarnings} from './lantern-warning.js';
import {resetGuidance,updateGuidance,learnBlessing} from './lantern-guidance.js';
import {updateReward,special} from './lantern-trail.js';
import {drawBlessing,selectBlessingAction} from './lantern-blessings.js';
import {initVisits,visits,interact} from './lantern-stops.js';
import {progress,Fox,Sparks,guideLights} from './lantern-field.js';
import {frame} from './lantern-film.js';
import {LanternStage} from './lantern-stage.js';
import {NightFlight,ShadowEntrance} from './night-flight.js';
import {ShadowDuel} from './lantern-shadow.js';
import {StreetBeast,streetHp} from './lantern-beast.js';
import {beginBattle,advanceBattle} from './lantern-battle.js';
import {prepareReturnSites,rearmPatrols,revisit} from './lantern-return.js';
import {InkTide} from './lantern-tide.js';
import {mountainPass} from './lantern-mountain.js';
import {mountBook,portrait,showLeaf,gauge,lineAt,dialogue} from './lantern-ui.js';
import {resetActions} from './actions.js';
import {UPGRADES,PATHS} from './upgrades.js';
import {itemStatLine} from './gear.js';

import {P} from './geo.js';
import {Motion} from './lantern-motion.js';
import {species,objective,rankWild} from './lantern-enemies.js';
import {wildStep,hitObjective,reveal} from './lantern-attacks.js';
import {makeLand} from './lantern-land.js';
import {chapters as pages,cast,clues,lines,stops,foxMeeting,homecoming,trailVoices} from './lantern-story.js';
import {routeUI,roadLine,paintMap} from './lantern-route.js';

// 工具随册内书签保留。每次带出后可以偏向追击，也可以留出防护余量。
export const equipment={
  1:[{slot:'charm',name:'师父的灯签',range:.6},{slot:'armor',name:'旧灯纸',hp:1}],
  3:[{slot:'weapon',name:'铜头纸钉',dmg:1},{slot:'boots',name:'风纹纸履',move:.14}],
  6:[{slot:'charm',name:'灯芯结',crit:.14},{slot:'armor',name:'灯匠围裙',hp:3}],
  9:[{slot:'weapon',name:'金箔纸钉',dmg:2,haste:.12},{slot:'boots',name:'流光履',move:.24,hp:2}]
};
// 老存档将 20 至 28 用作灯笺编号。新增外圈拾取点使用独立键。
const forkKey=i=>i<12?i:'fork-'+i;
const checkpoint='papertrails.yindeng.1';
const $=id=>document.getElementById(id);
const at=(x,z)=>({x,z});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const limit=(n,a,b)=>Math.min(b,Math.max(a,n));
function approach(a,b,d){
  const k=Math.min(1,d/(dist(a,b)||1));
  a.x+=(b.x-a.x)*k;a.z+=(b.z-a.z)*k;
}
function read(){
  try{return JSON.parse(typeof wx!=='undefined'?wx.getStorageSync(checkpoint):localStorage.getItem(checkpoint))||{};}catch{return {};}
}
export function lanternPage(){return read().page||0;}
export {read as lanternSave};
function save(data){
  try{
    const value=JSON.stringify(data);
    if(typeof wx!=='undefined')wx.setStorageSync(checkpoint,value);
    else localStorage.setItem(checkpoint,value);
  }catch{}
}
export class LanternBook {
  constructor(g,atlas){
    this.atlas=atlas;
    g.playerGroup.visible=false;
    this.g=g;
    this.records=g.gm?null:g.records;
    mountBook(g);routeUI(this);
    $('lantern-talk').onclick=()=>this.nextLine();
    this.head=$('lantern-head');
    if(window.__PT_MOBILE__)this.head.model=this;
    this.head.querySelector('button').onclick=()=>g.togglePause();
    const r=g.rogue;
    r.stop=r.stele=g.world.local=g.world.stop=null;r.stage='waves';
    g.hideStele();g.hideMerchant();
    this.art=!g.gm&&!!read().art;
    this.gear={};this.rewards=[];this.sheltered=false;
  }
  start(){
    if(this.g.gm)return this.g.gm.prepare(this);
    const s=read();
    this.seed=s.seed??this.newSeed();this.explored=s.explored||[];this.g.rogue.gold=s.gold||0;this.elapsed=s.elapsed||0;
    if(this.g.revisit){
      this.resumeAt=s.page||0;this.enter(0);return;
    }
    if(new URLSearchParams(location.search).get('chapter')==='1'&&!s.page){
      this.build={};this.xp=0;this.explored=[];this.elapsed=0;this.enter(1);
    }else if(Number.isInteger(s.page)&&pages[s.page]&&s.page>0){
      this.build=s.build||{};this.xp=s.xp||0;this.gear=s.gear||{};
      this.rewards=(s.rewards||[]).filter(id=>id===0||equipment[id]);
      if(this.rewards[0]===0)this.blessing=s.blessing;
      this.introduced=!!s.introduced;
      this.enter(s.page);
    }else this.enter(0);
  }
  newSeed(){return Math.floor(Math.random()*4294967296);}
  pause(){
    $('pause-info').textContent=this.head.querySelector('b').textContent;
    $('memo').textContent=this.page?(this.lastWords||'灯村、旧院和学堂可安心休整。离村循着流萤走，也可以去地图上的朱点找野怪。'):pages[0][2];
    $('build-info').textContent=this.page?['识灯 · '+(this.art?'一阶':'修习中'),...Object.keys(this.build).map(id=>[...special,...UPGRADES].find(u=>u.id===id)?.name)].join('　'):'阿绫 · 六艺齐备　金箔灯器 × 4';
    $('loadout').textContent=[...Object.values(this.gear).map(it=>it.name+' '+itemStatLine(it)),this.head.querySelector('p').textContent].join('　');
  }
  get journey(){return this.g.gm?.mode==='world'?this.g.gm.journey:this.g.cloud;}
  get routeRun(){return this.g.gm?.run||this.journey?.run;}
  get routed(){return this.g.gm?.mode==='route'||!!this.journey?.run||!!this.regions?.battle;}
  enter(n,retry=false,joining=false){
    if(this.journey)return this.journey.enter(this,n,retry,joining);
    return this.enterLoaded(n,retry,joining);
  }
  enterLoaded(n,retry=false,joining=false,designedLand=null){
    const g=this.g,r=g.rogue,p=g.player;
    this.page=n;this.nearby=null;
    if(n)this.records?.person('阿拾');
    this.encounter=null;this.warning=null;this.incoming=[];this.readyAt=3.4;updateWarnings(this);
    if(!joining){this.lastWords='';this.sheltered=false;}
    if(!n){this.rewards=[];this.introduced=false;}
    this.videoHand=null;
    if(this.rewards[0]!==0)this.blessing=null;
    $('visit').hidden=true;
    portrait(!!n);document.body.classList.toggle('journey',!!n);
    this.talk=null;this.launch=null;this.forming=false;this.tide=null;
    this.blood=0;this.healT=this.drainAt=0;
    this.duel=this.entrance=null;this.bossTime=null;
    this.outskirts=null;this.reunion=false;this.inTown=false;this.townZoom=0;
    $('foe-life').hidden=true;
    $('hero-life').classList.remove('recover');
    const [name,type]=pages[n];
    g.confetti.update(2);g.bars.begin();g.bars.end();g.blobs.begin();g.blobs.end();
    this.type=type;
    if(joining){
      this.land.chapter(n);
      for(const o of this.items)o.visible=false;
      this.stage.spirit.visible=false;
      for(const o of this.stage.people)if(o!==this.sister)o.visible=false;
      this.elapsed=this.stage.atmosphere.time;
    }else{
      this.regions=null;
      this.land=designedLand||makeLand(this.seed,n);
      if(!n&&!designedLand)mountainPass(this.land);
      if(g.gm?.mode==='route')g.gm.prepareLand(this.land);
      this.stage?.dispose();
      this.stage=new LanternStage(g,n,this.land);
      this.pet=new Fox();this.pickup=new Sparks();
      if(n){
        this.stage.atmosphere.time=this.elapsed||0;
        initVisits(this);
        if(this.land.world)this.regions=new WorldRegions(this);
        this.stage.bonus.forEach((o,i)=>{if(this.explored?.includes(forkKey(i)))o.visible=false;});
      }
    }
    this.center=this.land.end;this.guardTarget=null;
    for(const h of this.pools||[]){
      h.o.removeFromParent();h.o.geometry.dispose();h.o.material.dispose();
    }
    this.completing=false;this.trials=new Set();this.pools=[];this.roam=new Set();
    this.lesson=null;this.prize=null;this.leg=0;this.meadowElite=null;
    this.active=false;this.working=false;this.escorting=false;
    this.t=this.count=this.repair=this.spawnT=this.ringT=this.hits=0;
    this.ending=this.fallen=0;
    this.cut=this.leader=this.body=this.friend=this.pupil=this.beam=null;
    this.durability=100;this.nextWind=0;
    $('build').textContent=n?'第一册 · 初灯草甸':'序章 · 最后一盏灯';
    this.searchTime=0;this.items=null;
    this.head.querySelector('b').textContent=n?n+' / 10　'+name:'序章 · '+name;
    this.head.querySelector('p').textContent='';
    this.head.querySelector('meter').hidden=true;
    for(const e of g.enemies)if(e.disguise)e.disguise.visible=false;
    g.enemies.length=0;g.shots.clear();g.bullets.clearInk();g.fx.clear();g.sparks.clear();
    settle(this);
    this.stage.ink.sync([],g.time);
    if(joining&&this.pet.bolt){
      this.pet.bolt=null;
      if(this.pet.flame)this.pet.flame.visible=false;
    }
    if(!joining){
      resetActions(g);g.lightCd=g.autofireT=g.hitStop=0;
      r.buffs={swift:0,fury:0};r.wardT=r.eclipseUntil=r.surgeUntil=0;
    }
    r.equipped={weapon:null,armor:null,boots:null,charm:null};
    if(!joining)r.potions=n?{heal:1,swift:+(n>=3),fury:+(n>=5)}:{heal:3,swift:3,fury:3};
    if(joining){
      r.potions.heal=Math.max(r.potions.heal,1);
      if(n===3)r.potions.swift++;if(n===5)r.potions.fury++;
    }
    if(!n){
      this.build={};this.xp=0;this.explored=[];this.elapsed=0;r.gold=0;
      r.taken=Object.fromEntries(PATHS.flatMap(path=>path.ids.map((id,i)=>[id,i===0?2:1])));
      for(const [slot,name,bonus] of [['weapon','金箔钉',{dmg:3}],['armor','金箔衣',{hp:6}],['boots','金箔履',{move:.18}],['charm','金箔铃',{haste:.24}]]){
        r.equipped[slot]={name,...bonus};
      }
    }else{
      r.taken={...this.build};
      Object.assign(r.equipped,this.gear);
    }
    progress(this);this.stats();g.syncHearts();
    if(!joining){
      Object.assign(p,this.land.home,{hp:r.stats.maxHp,inv:1,rot:Math.PI,attackT:0,moving:false});
      if(!n){p.inv=.68;r.wardT=6;}
      g.playerGroup.position.set(p.x,0,p.z);
      g.playerGroup.scale.setScalar(1.22);

    }else{
      p.hp=Math.min(r.stats.maxHp,p.hp+2);p.inv=.85;
    }
    clearTimeout(g.toastTimer);$('prompt').classList.remove('on');
    if(n)this.setupJourney();
    else{
      $('trail-gift').hidden=true;
      paintMap(this);
    }
    prepareReturnSites(this);
    resetGuidance(this);
    if(!joining)this.camera();
    if(n){
      this.checkBoundary(0);paintMap(this);
      this.bookmark();
      updateReward(this);
    }
    if((!n||n===1&&!this.introduced)&&!retry)this.opening();
    else if(n>1&&!retry){
      // 休整页和自绘入口保留对白。野外不用停下翻页，暂停时可以回读来由。
      const dialogue=joining&&!this.land.world?.custom.includes(n-1)?[[pages[n-1][0],pages[n-1][2]],...lines[n]]:lines[n];
      if(this.land.peaceful||this.land.gmLegs||g.gm?.mode==='story'&&!joining)this.scene(dialogue,null);
      else this.lastWords=dialogue.map(line=>line.join('　')).join('\n');
    }
    else if(n&&retry&&this.type==='guard'){
      Object.assign(p,this.center);p.z+=2;

      this.leg=2;this.destination=this.center;this.checkBoundary(0);this.activate();paintMap(this);
    }
    g.updateHud();
  }
  stats(){
    const r=this.g.rogue;
    r.recalc();
    const st=r.stats;
    if(!this.page){st.range+=2;st.sealCd=3;st.cd=.165;st.lightRadius=6;return;}
    if(r.taken.twinFeather){st.count+=2;st.pierce++;}
    // 纸钉由短、慢起步。装备和选牌的加成继续叠加在等级成长上。
    const mastery=Math.min(1,Math.max(0,r.level-1)/10);
    st.range=+(st.range+1.6*mastery).toFixed(2);
    st.cd*=1.8-.8*mastery;
    st.novice=1-mastery;
    if(this.page<=2)st.dmg=Math.max(1,st.dmg-1);
  }
  opening(){
    const g=this.g,s=this.stage;
    g.rogue.stage='clear';g.keys.clear();g.stick.release();
    document.body.classList.add('cutting');
    this.talk={t:0,index:0,last:lineAt(this.page,0)};
    this.records?.person(this.page?'阿拾':'阿绫');
    this.recordLine();
    this.forming=false;
    if(this.page){
      this.teacher.visible=false;
      const {x,z}=this.land.home;
      g.playerGroup.position.set(x,0,z);
      g.playerGroup.rotation.set(0,-.78,0);

      s.spirit.visible=true;
    }
    this.dialogueFrame(0);
  }
  recordLine(){
    const q=this.talk;
    const name=(q.scene||dialogue[this.page])[q.index][0].split('　')[0];
    this.records?.person(name);
  }
  dialogueFrame(dt){
    const {g,stage:s,talk:q}=this,c=g.camera;
    q.t+=dt;
    const shift=g.reducedMotion?0:Math.sin(q.t*.62)*.14;
    const w=limit(.65/c.aspect,c.aspect>.82?1.21:1,2.5);
    if(q.scene){
      const p=g.player;
      const k=g.reducedMotion?1:limit(q.t/.46,0,1);
      const mix=k*k*(3-2*k);
      for(const spot of q.spots){
        spot.point.x=spot.x+(spot.toX-spot.x)*mix;
        spot.point.z=spot.z+(spot.toZ-spot.z)*mix;
      }
      // 矮横屏的对白在右侧，给左侧纸偶留出完整的亮区。
      const halfWidth=Math.tan(c.fov*Math.PI/360)*Math.hypot(3.9,6.87*w)*c.aspect;
      const offset=window.innerHeight<=510&&c.aspect>1.24?.43*halfWidth:0;
      const x=p.x+q.offset+offset,z=p.z;
      q.from??=c.position.clone();q.angle??=c.quaternion.clone();
      c.position.set(x+shift,4.35,z+6.87*w);c.lookAt(x,c.aspect>1?.26:.45,z);
      const blend=1-mix;
      c.position.lerp(q.from,blend);c.quaternion.slerp(q.angle,blend);
      s.pose(g,.3,dt);g.renderer.render(g.scene,c);return;
    }
    if(!this.page){
      const z=this.land.home.z;
      c.position.set(.8+shift,2.5,z+5.54*w);
      c.lookAt(0,c.aspect>.82?.7:1.05,z-.24);
      g.playerGroup.position.set(0,.02+shift*.1,z);
    }else{
      const {x,z}=this.land.home;
      s.spirit.position.set(x-1.36,.84+(g.reducedMotion?0:.09*Math.sin(q.t*3)),z-.15);
      const short=window.innerHeight<=520&&c.aspect>=1.25;
      const offset=short?.42*Math.tan(c.fov*Math.PI/360)*Math.hypot(3.25,6.96*w)*c.aspect:0;
      c.position.set(x+.12+shift+offset,3.7,z-.55+6.96*w);
      c.lookAt(x-.52+offset,c.aspect>.82?.45:.98,z-.55);

    }
    s.pose(g,.09,dt);
    g.scene.fog.near=10;g.scene.fog.far=28;
    g.renderer.render(g.scene,c);
  }
  nextLine(){
    const q=this.talk,g=this.g;
    if(!q||g.state!=='play')return;
    g.sfx('paper');
    if(!q.last){
      if(q.scene){q.index++;roadLine(q);this.recordLine();return;}
      q.last=lineAt(this.page,++q.index);
      this.recordLine();
      if(q.last)this.dialogueFrame(0);
      return;
    }
    $('lantern-talk').hidden=true;
    this.talk=null;
    this.launch={from:g.camera.position.clone(),rotation:g.camera.quaternion.clone(),t:0};
    if(this.page)this.readyAt=this.t+3.4;
    if(q.scene){
      this.leaveScene(q);
      this.journey?.beginRoute(this);
      return;
    }
    if(this.page){
      this.stage.spirit.visible=false;
      this.introduced=true;this.bookmark();
      g.player.rot=-.78;
    }
    g.rogue.stage='waves';g.keys.clear();g.stick.release();
    document.body.classList.remove('cutting');
    if(!this.page){this.tide=new InkTide(this);this.forming=true;}
    this.journey?.beginRoute(this);
    g.sfx('wave');
  }
  camera(dt=0){
    const g=this.g,p=g.player,c=g.camera;
    const arena=g.gm?.combat?.center;
    const crowd=!this.page&&!this.leader&&!arena;
    const distant=this.routed&&this.leader&&(this.leader.resting||dist(p,this.leader)>11);
    const aim=this.reunion||distant?null:this.leader;
    const wideBoss=aim&&!this.page&&c.aspect>1;
    // 同一扇门两侧保留真实脚步坐标。走到村里时推近镜头，突出街巷和居民。
    const targetZoom=this.inTown?1:0;
    this.townZoom+=(targetZoom-this.townZoom)*(dt&&!g.reducedMotion?1-Math.exp(-dt*4.2):1);
    const h=arena?Math.max(10.7,7.5/c.aspect):crowd?Math.max(18.6,10.25/c.aspect):wideBoss?20:Math.max(aim?13:12.76,7.44/c.aspect)*(1-.135*this.townZoom);
    // 矮横屏给长影的头冠和顶部血条都留出余量。
    const weight=wideBoss?.5:.32;
    const x=arena?(p.x+arena.x)*.5:aim?p.x+(aim.x-p.x)*weight:p.x;
    const z=arena?(p.z+arena.z)*.5:aim?p.z+(aim.z-p.z)*weight-(c.aspect>1?1.34:.24):p.z;
    const meadow=this.page&&!arena&&!aim;
    g.scene.fog.near=h*1.37+(meadow?3:1);g.scene.fog.far=h*1.37+(meadow?21:16);
    // 把普通赶路的俯角抬到目录的角度，让树下和屋顶露出更多层次。
    c.position.set(x,h,z+h*(meadow?.84:crowd?.72:.91));
    c.lookAt(x,.42,meadow?z-.65:z);
    let tilt=.43;
    if(this.launch){
      const a=this.launch;
      a.t+=dt;
      const u=g.reducedMotion?1:limit(a.t/.84,0,1);
      const k=1-u*u*(3-2*u);
      c.position.lerp(a.from,k);c.quaternion.slerp(a.rotation,k);
      tilt-=k*.34;
      if(u===1)this.launch=null;
    }
    follow(this,x,z,h,dt);
    c.updateMatrixWorld();
    g.lamp.position.set(p.x,2,p.z);
    this.stage.pose(g,tilt,dt);
  }
  setupJourney(){
    const {g,land:l,stage:s,page:n}=this;
    this.leg=0;this.active=false;this.escorting=this.following=this.working=this.threat=false;
    this.mapT=0;this.person=this.ally=this.speaker=null;
    this.sites=n===1?[l.home,l.gate,l.end]:[l.gate,l.field,l.end];
    this.destination=this.sites[0];
    // 最后一盏同样在真实的防守点放灯芯，路边的灯架只是布景。
    const guardLamp=!g.gm&&!l.gmLegs&&(this.type==='guard'||n===10);
    this.items=this.sites.slice(0,guardLamp?3:2).map((o,i)=>{
      const key=this.type==='search'?'crate':'flame';
      if(n===1&&i===1){
        // 把红穗系到路边的纸灯上，清空路中央的拾取标记。
        const post=s.lights[1].post;
        const cord=s.basic(P.ico,'#dc492a',.31,.48,.01,.096,.096,.096);
        post.add(cord);
        for(let j=-1;j<=1;j++){
          const strand=s.basic(P.ico,'#b72b1c',j*.66,-2,.02,.36,2.5,.3);
          strand.rotation.z=j*.2;cord.add(strand);
        }
        return cord;
      }
      const mesh=s.card(key,o.x,key==='crate'?0:.39,o.z,1.06,1.3);
      if(key==='flame'){
        mesh.scale.setScalar(.72);mesh.add(s.glow(0,.54,0,1.47,0xffc758));
      }
      if(i===2)mesh.visible=false;
      return mesh;
    });
    if(!this.sister||!s.people.includes(this.sister)){
      const village=l.cottage;
      this.sister=s.person(village.x-2.74,village.z+.81,'sister');
    }
    // 师父和阿笺只属于灯村。师父不进入跟随队列，也不在郊外对白中瞬移。
    if(!this.teacher||!s.people.includes(this.teacher)){
      this.teacher=s.person(l.master.x+1.22,l.master.z,'elder');
    }
    if(n===1)this.items[0].visible=false;
    // 人物固定留在自己的场景。阿远在渡口等船，之后只在街灯复明的演出中出现。
    if(n===10){
      const role=cast[n];
      this.speaker=s.people.find(o=>!o.userData.worldNPC&&o.userData.motion.role===role)||s.person(l.end.x-1.6,l.end.z,role);
      this.speaker.visible=false;
    }
    if(this.type==='escort'){
      this.friend=at(l.field.x+1,l.field.z);
      this.person=s.person(this.friend.x,this.friend.z,n===7);
    }
    if(n===9){s.spirit.position.set(l.field.x+2.3,1.4,l.field.z-2);s.spirit.visible=true;}
    g.rogue.stage='waves';
    this.guide(this.destination);
  }
  scene(lines,actor,after){
    const {g}=this;
    g.keys.clear();g.stick.release();g.rogue.stage='clear';
    this.clearAttacks();
    g.player.moving=false;
    // 对话镜头让出说话人与小狐的位置，收起后人物回到原地。
    const p=g.player,spots=[];
    const place=(person,dx,dz)=>{
      const point=person.position;
      spots.push({point,x:point.x,z:point.z,toX:p.x+dx,toZ:p.z+dz});
    };
    const side=actor&&actor.position.x>p.x?1:-1;
    if(actor)place(actor,1.63*side,-.12);
    if(this.reunion)place(this.stage.fox,-side*1.45,.33);
    this.talk={t:0,index:0,scene:lines,actor,after,spots,offset:actor?side*.29:0};
    document.body.classList.add('cutting');
    roadLine(this.talk);this.recordLine();this.dialogueFrame(0);
  }
  leaveScene(q){
    const g=this.g;
    this.lastWords=q.scene[q.index].join('　');
    $('lantern-talk').classList.remove('scene');
    g.rogue.stage='waves';g.keys.clear();g.stick.release();
    document.body.classList.remove('cutting');
    if(q.actor===this.teacher){
      const {x,z}=this.land.master;
      this.teacher.position.set(x+1.22,0,z);
    }
    if(q.actor===this.sister){
      const village=this.land.cottage;
      this.sister.position.set(village.x-2.74,0,village.z+.81);
    }
    if(q.actor===this.person&&this.friend){
      this.person.position.set(this.friend.x,0,this.friend.z);
    }
    q.after?.();
  }
  clamp(o){
    if(!this.page)return this.land.constrain(o,o===this.g.player,!!this.leader);
    this.land.resolve(o);
    if(o!==this.g.player&&this.page)this.land.keepOutside(o);
  }
  get collecting(){
    return this.pickup.loot.length>0||this.stage.ink.remnants.length>0;
  }
  clearAttacks(){
    const {g,stage:s}=this;
    this.leader?.beast?.cancel(this);
    g.shots.clear();g.bullets.clearInk();g.pools.clear();g.fx.clear();
    g.sparks.clear();g.confetti.update(2);g.hurtFlash=g.sealFlash=0;
    settle(this);
    this.pet.bolt=null;if(this.pet.flame)this.pet.flame.visible=false;
    g.player.attackT=0;this.ringT=0;s.wave.visible=false;
    for(const h of this.pools){h.o.removeFromParent();h.o.geometry.dispose();h.o.material.dispose();}
    this.pools.length=0;
    for(const e of g.enemies)if(e.plan){e.plan=null;e.wind=e.swoop=0;e.motion.enter('chase');}
    for(const o of s.marks)o.visible=false;
  }
  checkBoundary(dt){
    const {land:l,g}=this,p=g.player;
    const village=l.village(p.x,p.z),inside=!!village;
    this.village=village;
    const town=l.inTown(p.x,p.z);
    this.teacher.visible=this.sister.visible=town;
    if(town){
      if(dist(p,this.teacher.position)<4)this.records?.person('师父');
      if(dist(p,this.sister.position)<4)this.records?.person('阿笺');
    }
    if(town!==this.inTown){
      this.inTown=town;
      this.mapT=0;
      if(dt)g.toast(town?'灯村 · 灯下休整':p.x<0?'郊外 · 西林':'郊外 · 东林');
      if(!town&&this.outskirts){
        // 从原来所在的战斗位置恢复。双方仍有距离，不在门口重新刷怪。
        g.enemies.push(...this.outskirts);
        this.outskirts=null;
        if(this.body)this.body.visible=!this.leader.dead;
        for(const e of g.enemies)if(e.disguise)e.disguise.visible=!!e.hidden;
      }
    }
    if(inside!==this.sheltered){
      this.sheltered=inside;this.restTime=0;this.mapT=0;
      if(inside){
        // 归村时熄灭双方飞行物和持续伤害，保留进度和未收取的经验。
        this.clearAttacks();
        if(dt){g.sfx('chime');this.bookmark();}
      }
    }
    if(inside&&p.hp<g.rogue.stats.maxHp){
      this.restTime=(this.restTime||0)+dt;
      if(this.restTime>=2){
        this.restTime=0;p.hp=Math.min(p.hp+1,g.rogue.stats.maxHp);
        g.fx.wave(p.x,p.z,1.1,0x83eaaa);
      }
    }else this.restTime=0;
    for(const e of g.enemies){
      if(e.dead||!e.home)continue;
      const calm=inside||dist(p,e.anchor||e.home)>(e.leash??(e.camp?15:22));
      if(calm===!!e.resting)continue;
      e.resting=calm;e.cool=.55;e.wind=e.swoop=e.knock=e.pressed=e.stun=0;
      e.plan=null;e.motion.enter(calm?'return':'chase');
      if(calm){e.seal=e.burnUntil=0;e.targetable=false;}
    }
    if(town&&!this.outskirts){
      // 休息时完全卸下郊外敌人，主线只保存存活者及剩余批次，巡游怪撤走。
      this.outskirts=g.enemies.filter(e=>!e.dead&&!e.camp);
      for(const e of g.enemies)if(e.disguise)e.disguise.visible=false;
      g.enemies.length=0;this.incoming.length=0;
      if(this.body)this.body.visible=false;
      this.stage.ink.sync([],g.time);
    }
  }
  blocksInk(b){
    return !!this.page&&(this.land.safe(b.x,b.z)||this.land.water(b.x,b.z));
  }
  spawn(kind,x,z,elite=false){
    const e=this.g.spawnEnemy(kind,x,z,true);
    e.lv=this.g.rogue.level;
    if(this.page)e.home=at(x,z);
    e.elite=elite;
    e.motion=new Motion(kind);
    e.hp=e.maxHp=(elite?2.55:1)*(this.page?4+Math.floor(this.page*.77):16);
    if(elite)e.r*=1.22;
    return e;
  }
  pack(origin,size,pool,elite=false,wild=false){
    announce(this,origin,size,pool,elite,wild);
  }
  deploy(w){
    const {members,spots,origin,camp}=w;
    for(const [i,skin] of members.entries()){
      const elite=i===w.chiefIndex;
      const o=spots[i],e=this.spawn(species[skin].base,o.x,o.z,elite||w.elite&&i===0);
      e.anchor=origin;e.arriving=true;
      if(camp)e.camp=camp;
      // 初学纸钉时让每只赤伞有一次扑击机会，第一轮纸鹤可瓦解一对来敌。
      // 三盏灯由阿拾独自应对，赤伞仍比东林时多承受两点伤害。
      const hp=this.page===1?5:this.page===2?(skin==='lotus'?8:7):9+this.page*2.15;
      if(w.encounter)e.encounter=w.encounter;
      e.maxHp=e.hp=Math.ceil(hp*(e.elite?1.65:1));
      e.skin=skin;e.motion=new Motion(skin);e.motion.enter('chase');e.cool=.4;
      if(elite){
        this.meadowElite=e;e.meadowElite=true;e.r*=1.24;
        e.hp=e.maxHp=38;
      }
      if(!this.routed)rankWild(this,e,elite?6:undefined);
      if(skin==='wheat'&&this.page===5){
        e.hidden=true;e.arriving=false;e.disguise=this.stage.stand('rock',e.x,e.z,1.06,.93);
      }else this.incoming.push(e);
    }
    if(w.encounter){
      w.encounter.arrived+=members.length;
      w.encounter.wait=w.encounter.id==='lesson'?1.9:3.6;
    }
    if(!camp)this.count++;
  }
  activate(){
    const {page:n,land:l}=this;
    if(!l.peaceful&&this.sheltered)return;
    this.active=true;this.spawnT=3.4;this.count=0;this.combatTime=0;
    if(this.type==='escort'){
      this.escorting=!l.peaceful;
      if(this.escorting)beginBattle(this,this.friend,'escort');
    }else if(this.type==='search'&&!l.peaceful){
      beginBattle(this,l.field,n===6?'reeds':'windmill');
    }else if(this.type==='guard'){
      this.guardTarget=l.end;beginBattle(this,l.end,n===2?'third':'levee');
    }else if(n===5){
      const road=l.route[2];
      this.meadow=[l.field,road[Math.floor(road.length/2)],l.end];
      this.pack(l.field,3,['wheat','cap','beetle']);
    }
    else if(n===10)this.pack(this.center,1,['beast']);
  }
  arrive(){
    const {page:n,leg:i,g}=this;
    if(i===2)return this.finish();
    this.items[i].visible=false;
    if(n===2){
      // 两次点灯是前期战斗的喘息点，恢复少量生命，不重置已经损失的守灯耐久。
      g.player.hp=Math.min(g.rogue.stats.maxHp,g.player.hp+2);
      g.fx.wave(g.player.x,g.player.z,1.4,0x86ffdd);g.sfx('heal');
    }
    this.searchTime=0;
    const advance=()=>{
      this.leg++;
      if(this.leg===2&&['escort','search','clear'].includes(this.type))this.activate();
      this.destination=this.sites[this.leg];this.guide(this.destination);paintMap(this);
    };
    if(this.land.peaceful){
      this.stage.motion.enter('bow',.31);g.sfx('chime');
      this.scene(stops[n][i],i===1?this.person:null,advance);
    }else{
      // 野外只留下可回读的路上见闻，不抢镜头、不打断破阵或拾光。
      this.lastWords=stops[n][i].map(line=>line.join('　')).join('\n');
      advance();
    }
  }
  boss(from){
    this.g.sfx('break');

    const e=this.leader=this.spawn('slime',from.x,from.z);
    e.leader=true;e.r=1.12;e.undying=!this.page;
    if(this.page){e.anchor=this.center;this.incoming.push(e);}
    if(this.page===10&&!this.routed)e.beast=new StreetBeast(this);
    e.hp=e.maxHp=e.beast?streetHp:this.page?780:12240;
    e.shell=6;e.exposed=0;e.plates=this.page?2:0;e.diving=false;
    this.body=this.stage.monster(!this.page);
    if(e.beast)e.beast.mount(this.body);
    this.body.position.set(e.x,0,e.z);
    if(!this.page){
      if(this.routed)return;
      this.entrance=new ShadowEntrance(this);
      return;
    }
    this.bossTime=this.t;this.attack=e.beast ? .65 : 4;
    this.g.sfx('wave');
  }
  strike(e,n){
    if(this.entrance||this.cut||this.sheltered||e.resting||e.diving)return 0;
    if(e.skin==='beetle'){
      const p=this.g.player,s=species.beetle;
      if(e.state==='wind'&&e.plan&&!e.plan.move){
        const front=(p.x-e.x)*Math.sin(e.rushAngle)+(p.z-e.z)*Math.cos(e.rushAngle);
        if(front>dist(p,e)*s.front)n*=s.guard;
      }else if(e.state==='recover')n*=s.exposed;
    }
    if(e.splash&&!e.leader)return n;
    const g=this.g;
    e.seal=g.time+3;
    if(e.hidden)reveal(e,g);
    if(!e.splash&&(this.build.link||this.build.fire)){
      let left=2;
      for(const a of g.enemies){
        if(a===e||a.dead||dist(a,e)>2.8)continue;
        if(this.build.link&&left-->0)a.seal=e.seal;
        if(this.build.fire&&dist(a,e)<1.8){
          a.splash=true;a.damage(1,0,0,g);a.splash=false;
        }
      }
    }
    const crit=++this.hits%(this.build.focus?3:4)===0;
    if(crit){
      e.criticalAt=g.time;
      n*=2;
      if(!e.leader||g.time>=(e.nextSpark||0)){
        g.sparks.burst(e.x,e.z,0xffcb4f,2);
        e.nextSpark=g.time+.34;
      }
    }
    if(e.undying||e.leader&&!this.page&&this.routed)return n*.42;
    if(e.leader){
      if(e.exposed<=this.t){
        e.shell-=crit?3:1;
        if(e.shell<=0){
          beat(g,'break',e);
          e.shell=6;e.exposed=this.t+3.5;g.toast('灯印破壳 · 核心显露');g.sfx('break');
        }
      }
      n*=e.exposed>this.t?1.5:.22;
      if(e.beast?.cast&&!e.beast.index){
        // 每相首招起手后锁住最后 1 点墨甲，强力齐射也能看到完整的预警和命中。
        const spare=e.hp-e.maxHp*e.plates/3-1;
        return e.beast.clip(e,n,spare)??n;
      }
      if(e.plates){
        // 每层壳脱落时，街灯兽先退到场边蓄力，再扑向街灯。
        const remaining=e.hp-e.maxHp*e.plates/3;
        const clipped=e.beast?e.beast.clip(e,n,remaining):n>=remaining?remaining:null;
        if(clipped!==null){
          n=Math.max(0,clipped);
          e.beast?.cancel(this);
          e.diving=true;e.exposed=0;e.shell=6;
          this.attack=3.6;
          this.flank=at(this.center.x+(e.plates===2?-4:4),this.center.z-3);
          g.fx.wave(e.x,e.z,3,0xb185ff);
          if(!this.routed)this.pack(this.center,5,['silk','crow']);
        }
      }
    }
    return n;
  }
  kill(e){
    const g=this.g;
    e.plan=null;
    if(!e.leader)this.stage.ink.fall(e);
    if(e.camp&&!g.enemies.some(a=>a!==e&&!a.dead&&a.camp===e.camp))
      e.camp.readyAt=g.time+(g.gm||this.land.gmLegs?38:0);
    g.kills++;g.sfx('hit');g.fx.stain(e.x,e.z);
    if(e.disguise)e.disguise.visible=false;
    g.confetti.burst(e.x,.6,e.z,10,['#fff0a4','#313454'],4);
    if(this.page){this.pickup.drop(this,e);g.rogue.gold+=e.elite?3:1;}
  }
  move(e,dt){
    const g=this.g,p=g.player;
    if(!this.page&&!e.leader){
      this.tide.chase(e,dt,this);
      return;
    }
    if(e.resting){
      const d=dist(e,e.home);
      e.age+=dt;e.t+=dt;e.hitT=0;e.y=0;
      if(d>.25){
        e.prevX=e.x;e.prevZ=e.z;
        approach(e,this.land.towards(e,e.home),dt*5.1);this.clamp(e);
      }
      e.motion.tick(dt,d>.25?'return':'idle');
      e.group.position.set(e.x,0,e.z);
      if(e.leader)this.body.position.set(e.x,.1,e.z);
      if(e.camp&&(d<.3||dist(p,e)>20)){
        if(e.disguise)e.disguise.visible=false;
        e.dead=true;
      }
      return;
    }
    if(e.leader){
      e.age+=dt;e.t+=dt;
      e.hitT=Math.max(0,e.hitT-dt);e.flashCd=Math.max(0,e.flashCd-dt);
      this.body.material.color.set(e.hitT>0?'#ffb6a0':e.beast?.color??'#ffffff');
      if(e.beast)e.beast.reveal(this,dt);
      const target=this.page&&!e.beast&&this.attack<1.3?this.center:p;
      if(e.diving)approach(e,this.attack>1.25?this.flank:this.center,dt*5.2);
      else if(!this.duel&&!e.beast?.motion&&e.exposed<this.t&&dist(e,target)>(target===p?1.18:.65))approach(e,target,dt*(target===p?(this.page&&dist(e,p)>5.6?3.85:1.38):5));
      this.clamp(e);
      const m=this.body.userData.motion;
      m.tick(dt,this.duel?.motion||e.beast?.motion||(e.diving?(this.attack>1.25?'retreat':'pounce'):e.exposed>this.t?'broken':!e.beast&&this.attack<.64?'charge':this.ringT&&this.ringT<.44?'release':e.hitT?'hurt':'stalk'));
      if(this.page)frame(this.body,this.stage.maps,'party-reel',12+(e.diving?3:m.name==='charge'?2:m.name==='release'?3:Math.floor(m.age*3)%2));
      const jump=m.name==='pounce'?Math.sin(this.attack*2.51):0;
      const bent=m.name==='broken'?.45:m.name==='charge'?-.23:m.name==='release'?.15:0;
      this.body.position.set(e.x,.1+.095*Math.sin(this.t*4)+jump*.86,e.z);
      this.body.rotation.z=e.diving?.12*Math.sin(this.t*10):m.name==='hurt'?.082:Math.sin(this.t*2)*.037;
      this.body.rotation.x+=bent;
      this.stage.core.visible=!this.page||e.exposed>this.t;
      this.stage.core.scale.setScalar((this.page?.8:1.95)+.22*Math.sin(8*this.t));
      this.duel?.pose();
      e.group.scale.setScalar(0);
      return;
    }
    if(e.skin&&inbound(this,e,dt))return;
    if(e.skin)wildStep(e,dt,this);
    else e.update(dt,g);
  }
  guide(to){guideLights(this,to);}
  collectForks(){
    const {land:l,stage:s,g}=this,p=g.player,r=g.rogue;
    for(const [i,spot] of l.forks.entries()){
      if(s.bonus[i].visible&&dist(spot,p)<1.74){
        this.explored.push(forkKey(i));s.bonus[i].visible=false;g.sfx('heal');
        p.hp=Math.min(r.stats.maxHp,p.hp+3);
        if(i%3===0){r.potions.swift++;g.toast('草药摊 · 取到一剂轻身散');}
        else if(i%3===1){r.potions.heal++;g.toast('点亮歇脚灯 · 补了一瓶灯油');}
        else{r.potions.fury++;g.toast('旧钉匣 · 取到一瓶朱砂');}
      }
    }
  }
  interact(){return interact(this);}
  patrol(goal){
    const {land:l,page:n,g,leg:i}=this,p=g.player;
    if(this.warning||this.encounter||this.sheltered||g.enemies.some(e=>!e.dead&&!e.resting))return;
    if(n===1&&!this.trials.has(i)){
      // 边走边清第一拨时可能已经越过红灯穗，此时直接在前往西林的途中接战。
      const passed=i===1&&p.x<=l.gate.x&&p.x>=l.end.x-7.5&&Math.abs(p.z-l.gate.z)<12;
      if(passed||dist(p,goal)<7.5){
        this.trials.add(i);beginBattle(this,passed?at(p.x,p.z):goal,'lesson');
        return;
      }
    }
    if(revisit(this))return;
    if(!i&&dist(p,l.home)<4)return;
    const camp=l.camps.find(o=>dist(o,p)<7.5&&!o.readyAt
      &&!g.enemies.some(e=>e.camp===o&&!e.dead));
    if(camp){
      this.pack(camp,n<=2?2:3,camp.pool,false,true);
      this.lesson='林间巡游 · 回村可休整';
      return;
    }
    if(this.active)return;
    if(n===2){
      if(i>=2||this.trials.has(i)||dist(p,goal)>5)return;
      this.trials.add(i);this.guardTarget=goal;
      beginBattle(this,goal,i?'second':'first');
      this.lesson=i?'站在灯前 · 截停扑灯蜓':'侧闪 · 避开赤伞的落点';
      return;
    }
    // 自由探索时才会惊动歇脚灯旁的巡游小队，主线保留完整的教学节奏。
    const pool={4:['crow','cap'],5:['wheat','beetle'],6:['snail','lotus'],8:['reed','silk'],9:['pot','beetle'],10:['crow','silk']}[n];
    if(!pool)return;
    const side=l.forks.findIndex((spot,j)=>!this.roam.has(j)&&(!this.explored.includes(forkKey(j))||spot.visited)&&dist(p,spot)<6);
    if(side<0)return;
    const spot=l.forks[side];
    if(spot.z*p.z<0||l.safe(spot.x,spot.z))return;
    this.roam.add(side);spot.visited=true;
    this.pack(spot,2,pool,false,true);
    this.lesson=({4:'回身截住绕后的枫鸦',5:'当心麦穗 · 靠近会惊醒刺团',6:'绕开墨迹 · 贴近莲蛙打断吐息',8:'穿过月蛾的光环 · 别离灯太远',9:'从甲虫侧后方下手',10:'当心枫鸦回扑'})[n];
  }
  pool(x,z,radius,life,type,extra){
    if(this.sheltered||this.land.safe(x,z))return;
    const o=this.stage.ring(type==='ink'?'#be79eb':'#ff8350',type==='ink'?.12:.9);
    o.position.set(x,.082,z);o.scale.setScalar(radius);
    o.material.transparent=true;o.material.depthWrite=false;
    this.pools.push({x,z,radius,life,left:life,type,o,...extra});
  }
  hazards(dt){
    const p=this.g.player;
    for(let i=this.pools.length-1;i>=0;i--){
      const h=this.pools[i],d=dist(p,h);
      h.left-=dt;
      const k=Math.min(1,1-h.left/h.life);
      h.o.material.opacity=h.type==='ink'?.37+.09*Math.sin(h.left*7):.6+.26*Math.cos(h.left*15);
      if(h.type==='moon'){
        const r=k*h.radius;
        h.o.scale.setScalar(r);
        if(h.objective&&Math.abs(dist(h,h.objective)-r)<=h.band){
          hitObjective(this,h.objective,h.loss);h.objective=null;
        }
      }
      if(h.type==='lob'&&h.left<=0){
        this.stage.ink.hit(h.x,h.z);
        this.pool(h.x,h.z,h.radius,h.linger,'ink',{damage:h.damage});
      }
      const hit=h.type==='ink'?d<h.radius:h.type==='moon'?Math.abs(d-k*h.radius)<=h.band:
        h.type==='burst'&&h.left<=0&&d<h.radius;
      if(h.type==='burst'&&h.left<=0)this.g.fx.wave(h.x,h.z,h.radius,0xff7833);
      if(hit&&!this.land.safe(p.x,p.z))this.g.hurtPlayer(h.damage||1,h.type==='moon'?'月轮':h.type==='burst'?'散刺':'墨迹');
      if(h.left<=0){
        h.o.removeFromParent();h.o.geometry.dispose();h.o.material.dispose();
        this.pools.splice(i,1);
      }
    }
  }
  tick(dt){
    if(this.g.gm?.sandbox)return this.g.gm.tick(this,dt);
    if(this.regions?.tick(dt)){updateGuidance(this);return;}
    if(this.journey?.run)return this.journey.tick(this,dt);
    const g=this.g,r=g.rogue,p=g.player,s=this.stage,n=this.page;
    this.t+=dt;if(!this.sheltered)this.spawnT-=dt;
    if(n){
      this.pickup.tick(this,dt);
      if(this.completing){
        if(!this.collecting&&!g.roll)this.finish();
        return;
      }
      advanceBattle(this,dt);advanceWarning(this,dt);updateWarnings(this);
      if(this.reunion)this.pet.tick(this,dt);
      this.hazards(dt);visits(this);
    }
    if(this.type==='guard'){
      const lamp=s.lights[n*3];
      lamp.glow.material.opacity=.52+.42*Math.cos(this.t*(this.durability<50?11:3));
      lamp.glow.material.color.set(this.durability<40?'#ff7744':'#ffca57');
    }
    for(const key of ['swift','fury'])r.buffs[key]=Math.max(0,r.buffs[key]-dt);
    r.wardT=Math.max(0,r.wardT-dt);
    if(n){
      p.chill=this.land.depth(p.x,p.z)>.12?.09:0;
    }
    if(this.reunion){
      // 回家途中小狐沿着脚印跟过村门。保留清静的尾声，让阿笺在家灯下接住这段故事。
      this.destination=this.land.cottage;
      this.guide(this.destination);
      this.head.querySelector('p').textContent='小狐同行 · 带它回家见阿笺';
      if((this.mapT-=dt)<=0){paintMap(this);this.mapT=.14;}
      if(dist(p,this.destination)<2&&!this.collecting&&!g.roll){
        this.scene(homecoming,this.sister,()=>this.finish());
      }
      return;
    }
    let count=0,alive=0;
    for(const e of g.enemies)if(!e.dead){
      alive++;
      if(!e.resting&&((n&&e.seal>g.time)||e.elite))s.mark(count++,e);
    }
    for(let i=count;i<s.marks.length;i++)s.marks[i].visible=false;
    let text='',goal=null,bar=null;
    if(!n){
      text=this.intro(dt,alive);
      if(!this.leader)goal=this.tide.guide;
    }else{
      const l=this.land;
      this.working=false;
      this.collectForks();
      rearmPatrols(this);
      if(!g.gm&&!l.gmLegs)for(const j of this.roam)if(dist(p,l.forks[j])>10)this.roam.delete(j);
      if(this.active&&l.peaceful)this.patrol(this.center);
      if(!this.active){
        goal=this.sites[this.leg];text=clues[n][this.leg];
        const aside=trailVoices[n]?.[Math.floor(this.t/3.2)];
        if(aside&&!this.leg&&!this.sheltered&&!g.gm&&!l.gmLegs)text=aside;
        else if(n!==1&&!this.leg&&this.t<5)text+=' · 跟随流萤';
        this.patrol(goal);alive=g.enemies.filter(e=>!e.dead).length;
        if(!alive&&!this.warning)this.lesson=null;
        // 路标不能在交战中抢走镜头。回到村界后，撤退中的怪不阻塞对白。
        const hostiles=g.enemies.filter(e=>!e.dead&&!e.resting);
        if(this.warning){
          this.searchTime=0;goal=this.warning.origin;
        }else if(hostiles.length){
          this.searchTime=0;
          const focus=hostiles.find(e=>e.plan)||hostiles.find(e=>e.skin&&e.inView);
          if(focus){
            const rule=species[focus.skin];
            text=rule.name+' · '+(focus.plan?.answer||(focus.skin==='reed'&&!objective(this,focus)?'侧闪避开直冲':rule.answer));
          }else text=this.lesson||'清出灯路 · '+hostiles.length+' 只';
          goal=focus||hostiles[0];
        }else if(this.encounter){
          this.searchTime=0;goal=this.encounter.origin;text='沿流萤回到林间';
        }else if(n===1){
          // 遭遇结束就换目标。不要求走到标记上，也不暂停输入。
          if(this.trials.has(this.leg)&&!this.sheltered&&!this.collecting&&!g.roll)return this.arrive();
        }else if(this.leg===2&&!l.peaceful){
          if(!this.sheltered&&dist(p,goal)<4.7){this.activate();return;}
        }else if(dist(p,goal)<1.65){
          const search=this.type==='search';
          this.searchTime+=dt;
          bar=Math.min(1,this.searchTime/(search?1.1:.38));
          if(search)text+=' · 正在查看';
          if(bar>=1&&!this.collecting&&!g.roll)return this.arrive();
        }else this.searchTime=0;
      }else if(this.warning&&!this.leader){
        goal=this.warning.origin;
        text='返回野外 · '+clues[n][2];
      }else if(!l.peaceful&&(this.sheltered||dist(p,this.center)>30&&this.type==='guard')){
        goal=this.type==='escort'?this.friend:this.center;
        text='返回野外 · '+clues[n][2];
        this.working=false;
      }else{
        this.combatTime+=dt;
        goal=this.center;
        if(this.type==='guard'){
          const waves=this.encounter?.groups.length||this.count;
          const lamp=s.lights[n*3];
          lamp.glow.material.opacity=.6+.38*Math.cos(this.t*(this.durability<50?11:3));
          this.working=n===8&&dist(p,goal)<2&&this.repair<3;
          if(this.working)this.repair=Math.min(3,this.repair+dt);
          bar=this.durability/100;
          text='守灯 '+this.count+'/'+waves+' · '+Math.ceil(this.durability)+'%'+(n===8?' · 靠近修灯 '+Math.floor(this.repair/3*100)+'%':' · 拦住飞虫');
          if(n===2){
            // 保留耐久。优先提示可拦截的来路，平时提示新加入的莲蛙。
            const stop=g.enemies.some(e=>e.skin==='reed'&&e.plan?.objective);
            const frog=g.enemies.find(e=>!e.dead&&e.skin==='lotus'&&e.inView&&!e.resting);
            if(!stop&&frog?.plan)goal=frog;
            if(stop||frog)text='灯 '+Math.ceil(this.durability)+'% · '+(stop?'站进青线截停扑灯蜓':'莲蛙'+(frog.plan?.answer||species.lotus.answer));
            const chief=this.meadowElite;
            if(chief&&!chief.dead&&!stop)text='赤伞王 · '+(chief.plan?.answer||'避开落点，收伞时反击');
          }
          if(!alive&&!this.encounter&&this.count>0&&(n===2||this.repair>=3)&&this.durability>0){
            text='靠近灯座 · 交还落灯';
            if(dist(p,goal)<2.35)return this.finish();
          }
        }else if(this.type==='search'){
          text=clues[n][2];
          if(this.encounter&&!alive)goal=this.encounter.origin;
          if(alive){
            goal=g.enemies.find(e=>!e.dead);
            text='清出灯路 · '+alive+' 只';this.searchTime=0;
          }else if(!this.encounter&&dist(p,goal)<1.92){
            this.searchTime+=dt;bar=Math.min(1,this.searchTime/1.45);
            if(bar>=1)return this.finish();
          }else this.searchTime=0;
        }else if(this.friend){
          // 先在渡口解围，阿远留在岸边。小满也始终留在学堂。
          const hostile=g.enemies.find(e=>!e.dead&&!e.resting);
          this.threat=!!hostile&&dist(hostile,this.friend)<2.4;
          if(this.encounter){
            goal=hostile||this.friend;
            text='渡口解围 · '+Math.ceil(this.durability)+'%';
            bar=this.durability/100;
          }else{
            this.escorting=false;
            text=clues[n][2];
            if(!hostile&&dist(p,this.center)<2.3&&this.durability>0)return this.finish();
          }
        }else if(n===5){
          if(alive){
            text='麦田 '+this.count+'/3 · 还剩 '+alive+' 只';
            goal=g.enemies.find(e=>!e.dead);
          }else{
            if(this.count>=3){
              if(dist(p,this.center)<2.3)return this.finish();
              text='走近草甸尽头的脚印';goal=this.center;
            }else{
              goal=this.meadow[this.count];
              text=this.count===1?'循着伏倒的麦穗走':'去草甸尽头找脚印';
              if(dist(p,goal)<4.5)this.pack(goal,4,['beetle','wheat','crow','cap'],this.count===2);
              else revisit(this);
            }
          }
        }else{
          if(this.leader.dead)return this.lightStreet();
          text=this.leader.beast.tick(this,dt)+' · 灯 '+Math.max(0,Math.ceil(this.durability))+'%';
        }
      }
      if(this.warning?.visible&&!this.leader?.diving){
        const w=this.warning;
        text=w.label+(w.members.length>1?' ×'+w.members.length:'')+' · 留意来路';
      }
      if(this.sheltered&&p.hp<r.stats.maxHp)text='灯下休整 · 恢复生命';
      this.destination=goal;
      if((this.mapT-=dt)<=0){paintMap(this);this.mapT=.14;}
    }
    if(this.durability<=0)return this.fail(this.friend?'渡口失守':'街灯熄灭');
    // 东林起点没有待拾物，流萤先从小径上引出第一只赤伞。接战期间交给来敌信号。
    const forest=n===1&&this.warning?.visible&&this.encounter?.id==='lesson';
    if(forest)this.guide(!this.leg&&this.encounter.next===1&&dist(p,this.land.home)<3.5?this.warning.spots[0]:null);
    else this.guide(goal);
    if(!n&&this.leader){
      const v=this.leader;
      if(dist(p,v)>6)this.guide(v);
    }
    gauge('hero-life',n?'阿拾':this.t<this.healT?'阿绫 · 吸血 +1':'阿绫 · 吸血',p.hp,r.stats.maxHp);
    $('hero-life').classList.toggle('recover',this.t<this.healT);
    const hint=this.head.querySelector('p');
    if(hint.textContent!==text)hint.textContent=text;
    const meter=this.head.querySelector('meter');
    if(this.leader&&!this.leader.dead&&!this.entrance&&!this.sheltered){
      gauge('foe-life',this.leader.beast?.title??(n?'墨壳 · 街灯兽':'夜市长影'),this.leader.hp,this.leader.maxHp);
      bar=null;
    }else if(this.meadowElite&&!this.meadowElite.dead&&!this.meadowElite.resting&&!this.sheltered){
      const e=this.meadowElite;
      gauge('foe-life','精英 · 赤伞王  Lv.'+e.wildRank,e.hp,e.maxHp);
    }else $('foe-life').hidden=true;
    meter.hidden=bar===null;meter.value=bar||0;
    updateGuidance(this);
  }
  siphon(damage){
    if(!this.cut&&!this.entrance&&this.t>=this.drainAt&&this.g.player.hp>0&&this.g.player.hp<this.g.rogue.stats.maxHp)
      this.blood+=damage*.12;
  }
  intro(dt,alive){
    const g=this.g,s=this.stage;
    g.rollCd=Math.max(0,g.rollCd-dt);g.craneCd=Math.max(0,g.craneCd-dt);
    if(this.blood>=1&&this.t>=this.drainAt&&g.player.inv<.48&&g.player.hp>0&&g.player.hp<g.rogue.stats.maxHp){
      if(this.duel)this.drainAt=this.t+1.45;
      this.blood=0;this.healT=this.t+.58;g.player.hp++;
      g.fx.wave(g.player.x,g.player.z,1.13,0x7dffc5);
    }
    if(this.leader){
      const e=this.leader,loss=limit(3*(1-e.hp/e.maxHp),0,1);
      s.dim(g,.11+.56*loss);
      if(3*e.hp<=2*e.maxHp||g.player.hp<=0){
        this.lastNight();
        return '长影攫住了引灯！';
      }
      return this.duel.tick(dt);
    }
    return this.tide.tick(this,alive);
  }
  lastNight(){
    if(this.cut)return;
    const g=this.g;
    this.duel=null;
    this.blood=0;g.keys.clear();g.stick.release();g.rogue.stage='clear';
    this.cut=new NightFlight(this);
  }
  fight(dt){
    const g=this.g,e=this.leader,s=this.stage;
    if((this.attack-=dt)<=0){
      this.attack=5.6;
      if(e.diving){
        e.diving=false;e.plates--;
        g.sfx('break');
      }
      if(this.page&&dist(e,this.center)<1.6&&e.exposed<this.t){
        this.durability-=dist(g.player,this.center)<2?3:26;
        g.fx.wave(this.center.x,this.center.z,2,0xff7534);
      }
      this.origin=at(e.x,e.z);this.ringT=.01;g.sfx('spit');
      beat(g,'boss',e);
    }
    if(this.ringT){
      this.ringT+=dt;
      const r=this.ringT*3.35;
      s.wave.visible=true;s.wave.position.set(this.origin.x,.12,this.origin.z);s.wave.scale.setScalar(r);
      if(Math.abs(dist(g.player,this.origin)-r)<.32)g.hurtPlayer(1,'墨环');
      if(r>9){s.wave.visible=false;this.ringT=0;}
    }
  }
  lightStreet(){
    const g=this.g,s=this.stage;
    resetGuidance(this);
    this.warning=null;this.incoming.length=0;updateWarnings(this);
    this.ending=.001;this.clearAttacks();resetActions(g);
    $('foe-life').hidden=true;
    g.rogue.stage='clear';g.stick.release();g.keys.clear();
    g.enemies.length=0;g.bullets.clearInk();g.shots.clear();
    this.body.visible=false;s.dim(g,0);s.wave.visible=false;
    if(this.items?.[2])this.items[2].visible=false;
    this.guide(null);
    const center=this.center;
    this.speaker.position.set(center.x-1.6,0,center.z);this.speaker.visible=true;
    g.player.attackT=0;g.player.moving=false;s.ink.sync([],g.time);
    // 小满举灯看街灯复明，然后循路回家，给新来的小狐留下画面空间。
    this.pupil=s.people.find(o=>o.userData.motion.role==='child')||s.person(center.x,center.z,true);
    this.pupil.position.set(center.x+1.33,0,center.z+1.68);this.pupil.visible=true;
    this.records?.person('小满');this.records?.person('阿远');
    $('night-caption').hidden=false;$('night-caption').textContent='阿远　“爹，往后我来修。”';
    s.spirit.visible=true;
    this.head.querySelector('p').textContent='阿远　“爹，往后我来修。”';
    this.head.querySelector('meter').hidden=true;
    g.sfx('heal');
    document.body.classList.add('cutting');
  }
  fall(){
    if(!this.page&&this.leader&&!this.routed)return this.lastNight();
    const g=this.g;
    this.clearAttacks();
    this.fallen=.001;g.rogue.stage='clear';g.player.moving=false;
    g.stick.release();g.keys.clear();this.guide(null);
    gauge('hero-life','阿拾',0,g.rogue.stats.maxHp);
  }
  cinematic(dt){
    if(this.entrance){
      if(this.entrance.update(dt)){
        const {g}=this;
        this.entrance=null;
        this.bossTime=this.t;this.blood=0;
        this.launch={from:g.camera.position.clone(),rotation:g.camera.quaternion.clone(),t:0};
        this.duel=new ShadowDuel(this);
        g.player.inv=.7;g.rogue.stage='waves';g.rogue.wardT=0;
        this.forming=false;document.body.classList.remove('cutting');
      }
      return true;
    }
    if(this.fallen){
      this.camera(dt);this.g.renderer.render(this.g.scene,this.g.camera);
      if((this.fallen+=dt)>.68){this.fallen=0;this.fail('家灯暗了');}
      return true;
    }
    if(this.talk){
      if(this.page||this.talk.scene||this.talk.last)this.dialogueFrame(dt);
      else if(window.__PT_MOBILE__&&(this.g.invalidated||window.__PT_DIRTY__?.())){
        this.g.invalidated=false;
        this.g.renderer.render(this.g.scene,this.g.camera);
      }
      return true;
    }
    if(this.ending){
      const g=this.g,s=this.stage,t=this.ending+=dt;
      const {x,z}=this.center;
      this.pickup.tick(this,dt);
      g.camera.position.set(x+2,6,z+8);g.camera.lookAt(x,1,z);
      if(t>1.58){
        this.pupil.position.x+=dt*2.73;
        this.pupil.position.z+=dt*1.04;
      }
      s.pose(g,.22,dt);
      s.spirit.position.set(x+t*t*.52,2+t*.72,z-t);
      g.renderer.render(g.scene,g.camera);
      if(t>3.4){
        $('night-caption').hidden=true;this.ending=0;document.body.classList.remove('cutting');
        // 街灯复明后才出现狐狸。它衔着蓝线走近，交谈后让玩家亲自带它回村。
        this.reunion=true;this.active=false;this.pupil.visible=false;
        s.spirit.visible=false;
        this.destination=this.land.cottage;this.lastWords='';
        const p=g.player;
        s.fox.visible=true;s.fox.position.set(p.x-4.3,0,p.z-1.44);
        this.records?.person('小狐');
        this.head.querySelector('b').textContent='10 / 10　小狐同行';
        this.speaker.position.set(p.x+1.76,0,p.z-.42);
        s.fox.userData.motion.enter('listen');
        this.scene(foxMeeting,this.speaker,()=>{
          this.pet.trail.length=0;this.mapT=0;this.guide(this.destination);
        });
      }
      return true;
    }
    if(!this.cut)return false;
    if(this.cut.update(dt))this.finishPrologue();
    return true;
  }
  finishPrologue(){
    const g=this.g;
    this.cut=null;g.kills=g.time=0;
    g.critTime=g.burstTime=g.chain=g.chainT=0;
    g.delayedHp=0;g.healthFlash=g.wardFlash=g.hitStop=0;
    g.playerGroup.rotation.set(0,Math.PI,0);
    this.enter(1);
  }
  fail(reason){
    if(this.g.state!=='play')return;
    if(this.routeRun)return this.routeRun.fail(reason);
    this.g.sfx('lose');
    showLeaf(this.g,reason,'灯火还在。已选祝福保留。',[
      [this.type==='guard'?'重试守灯':'重试本页',pages[this.page][0],()=>{
        this.enter(this.page,true);
      }],
      ...(!this.g.gm?[['回到选关','保留本页书签',()=>this.g.returnToBook()]]:[])
    ]);
  }
  finish(){
    const g=this.g,n=this.page;
    if(this.collecting||g.roll){
      this.completing=true;this.guide(null);return;
    }
    this.completing=false;
    g.sfx('heal');
    if(n===10){
      this.art=true;this.seed=this.newSeed();if(!g.gm)save({art:true,page:1,seed:this.seed});
      showLeaf(g,'识灯 · 刻入家灯',pages[n][2]+'\n永久灯艺「识灯」一阶已习得。',[
        ['重读第一册','重置本册祝福',()=>{this.rewards=[];this.build={};this.gear={};this.xp=0;this.explored=[];this.elapsed=0;g.rogue.gold=0;this.introduced=false;this.enter(1);}],
        ...(!g.gm ? [['回到选关','',()=>g.returnToBook(false)]] : [])
      ]);
      return;
    }
    if(equipment[n])this.rewards.push(n);
    this.enter(n+1,false,true);
  }
  bookmark(){
    if(this.g.gm)return;
    const {page,seed,build,xp,art,gear,explored,introduced,rewards}=this;
    if(page)this.records?.acquired(build);
    if(!page||this.resumeAt&&page<=this.resumeAt)return;
    save({page,seed,build,xp,art,gear,explored,introduced,rewards,blessing:this.blessing,
      elapsed:this.stage.atmosphere.time,gold:this.g.rogue.gold});
  }
  bankLevels(count){
    for(let i=0;i<count;i++)this.rewards.push(0);
    this.bookmark();updateReward(this);
  }
  openReward(){
    const g=this.g,n=this.rewards[0];
    if(n===undefined||g.state!=='play'||this.talk||this.ending||this.entrance||this.cut||this.fallen)return;
    g.keys.clear();g.stick.release();
    this.nextReward();
  }
  nextReward(){
    const g=this.g;
    while(this.rewards.length){
      const n=this.rewards[0];
      if(n){
        const options=equipment[n].map((item,i)=>({name:item.name,id:'gear'+i,max:1,desc:itemStatLine(item),item}));
        options.push({...special[[1,3,6,9].indexOf(n)],max:1});
        g.offer=this.prize=options;
      }else{
        this.prize=null;
        g.offer=drawBlessing(this);
        if(!g.offer.length){
          g.rogue.addGold(25);
          this.rewards.shift();this.bookmark();updateReward(this);
          continue;
        }
      }
      g.rerolled=!!this.blessing?.swaps;
      g.state='pick';g.stateT=0;g.pageReward=null;g.opening=false;
      g.renderUpgrade();g.sfx('pick');
      return true;
    }
    return false;
  }
  watchBlessing(slot){
    selectBlessingAction(this,slot);
  }
  claimReward(u){
    const r=this.g.rogue;
    if(this.prize){
      if(u.item)this.gear[u.item.slot]=r.equipped[u.item.slot]=u.item;
      else r.taken[u.id]=1;
    }else{
      r.pick(u);
      learnBlessing(this);
    }
    this.build={...r.taken};this.stats();
    this.g.player.hp=Math.min(this.g.player.hp,r.stats.maxHp);
    this.prize=this.blessing=null;
    this.rewards.shift();this.bookmark();updateReward(this);
  }
}
