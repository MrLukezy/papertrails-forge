import {LanternStage} from './lantern-stage.js';
import {NightFlight} from './night-flight.js';
import {mountBook,portrait,showLeaf,gauge,lineAt} from './lantern-ui.js';
import {resetActions} from './actions.js';
import {UPGRADES,PATHS} from './upgrades.js';
import {itemStatLine} from './gear.js';

const pages=[
  ['灯市外街','intro','阿绫提起最后一盏灯。灯市散了，街尽头还有人在等她。'],
  ['村口灯场','find','师父把纸钉交给阿拾。“你娘不会回来了。引灯只认接过灯的人。先把别人的灯送到吧。”'],
  ['巷口街灯','guard','“爹，是在等我吗？”阿远伸手去接。灯却偏向门缝里几双小小的眼睛。'],
  ['灯匠院门','search','工具箱底压着半截灯芯。阿远把手伸进袖口，摸到一颗没钉上的钉子。'],
  ['阿远寻路','escort','“走那天我跟爹吵了一架。我怕他问，这些年，怎么连封信也没有。”阿远终于抬头看了看灯。'],
  ['藏墨灯场','clear','灯下多出一道静止的影子。阿拾弹出纸钉，墨迹散去，老灯匠的灯照进了巷子深处。'],
  ['箱底灯芯','search','灯芯上的旧指纹还在。纸条上只有一行小字，“孩子们散学晚，巷口得亮些。”'],
  ['孩子与灯','escort','“他答应灯会前修好的！”孩子们举起小纸灯，排成一支箭头。阿远顺着光看见了父亲没做完的活。'],
  ['巷口夜战','guard','阿远扶稳灯杆，孩子们踮起脚替他照明。头一回，整条巷子在灯下连成了一条路。'],
  ['最后一颗钉子','search','叮。最后一颗钉子落了进去。巷尾一抹蓝白闪过，小狐朝松林竖起了耳朵。'],
  ['墨壳街灯','boss','墨壳裂开，阿远接上灯芯。孩子们接住老灯匠的落灯，巷口的街灯亮了。\n“爹，往后我来修。”\n小狐追着蓝白灯影，跑向松林。家灯上多了一道金纹。']
];
const special=[
  {id:'link',name:'照见·连印',desc:'灯印跳向附近两只墨怪'},
  {id:'light',name:'灯下拾光',desc:'灯旁击杀双倍拾光，更快升级'},
  {id:'fire',name:'纸钉·回火',desc:'命中溅射余烬，灼伤近敌'},
  {id:'focus',name:'识灯·明芯',desc:'核心暴击从四击缩至三击'}
];
// 工具随册内书签保留。每次带出后可以偏向追击，也可以留出防护余量。
const equipment={
  1:[{slot:'charm',name:'师父的灯签',range:.6},{slot:'armor',name:'旧灯纸',hp:1}],
  3:[{slot:'weapon',name:'铜头纸钉',dmg:1},{slot:'boots',name:'风纹纸履',move:.14}],
  6:[{slot:'charm',name:'灯芯结',crit:.14},{slot:'armor',name:'灯匠围裙',hp:3}],
  9:[{slot:'weapon',name:'金箔纸钉',dmg:2,haste:.12},{slot:'boots',name:'流光履',move:.24,hp:2}]
};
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
  try{return JSON.parse(localStorage.getItem(checkpoint))||{};}catch{return {};}
}
export function lanternPage(){return read().page||0;}
function save(data){
  try{localStorage.setItem(checkpoint,JSON.stringify(data));}catch{}
}
export class LanternBook {
  constructor(g,atlas){
    this.atlas=atlas;
    g.playerGroup.visible=false;
    this.g=g;
    mountBook();
    $('lantern-talk').onclick=()=>this.nextLine();
    this.head=$('lantern-head');
    this.head.querySelector('button').onclick=()=>g.togglePause();
    const r=g.rogue;
    r.stop=r.stele=g.world.local=g.world.stop=null;r.stage='waves';
    g.hideStele();g.hideMerchant();
    this.art=!!read().art;
    this.gear={};
  }
  start(){
    const s=read();
    if(this.g.revisit){
      this.resumeAt=s.page||0;this.enter(0);return;
    }
    if(new URLSearchParams(location.search).get('chapter')==='1'&&!s.page){
      this.build={};this.xp=0;this.enter(1);
    }else if(Number.isInteger(s.page)&&pages[s.page]&&s.page>0){
      this.build=s.build||{};this.xp=s.xp||0;this.gear=s.gear||{};
      this.enter(s.page);
    }else this.enter(0);
  }
  pause(){
    $('pause-info').textContent=this.head.querySelector('b').textContent;
    $('memo').textContent=this.page?'阿笺守着门口灯。阿拾和小狐去找母亲未归的引灯。':pages[0][2];
    $('build-info').textContent=this.page?['识灯 · '+(this.art?'一阶':'修习中'),...Object.keys(this.build).map(id=>[...special,...UPGRADES].find(u=>u.id===id)?.name)].join('　'):'阿绫 · 六艺齐备　金箔灯器 × 4';
    $('loadout').textContent=[...Object.values(this.gear).map(it=>it.name+' '+itemStatLine(it)),this.head.querySelector('p').textContent].join('　');
  }
  enter(n,retry=false){
    const g=this.g,r=g.rogue,p=g.player;
    this.page=n;
    portrait(!!n);
    this.talk=null;this.launch=null;this.forming=false;
    this.drain=0;this.blood=0;this.healT=0;
    $('foe-life').hidden=true;
    $('hero-life').classList.remove('recover');
    const [name,type]=pages[n];
    g.confetti.update(2);g.bars.begin();g.bars.end();g.blobs.begin();g.blobs.end();
    this.type=type;
    this.alley=['guard','search'].includes(type);
    this.center=this.alley?at(-5,-4):at(0,0);
    this.boxes=type==='search'?[[0,-3],[3,-5.4],[-4,1]]:[];
    this.stage?.dispose();
    this.stage=new LanternStage(g,n,this.alley,this.center,this.boxes);
    this.t=this.count=this.progress=this.repair=this.wait=this.spawnT=this.ringT=this.hits=0;
    this.ending=0;
    this.cut=this.leader=this.friend=this.beam=null;
    this.durability=100;this.radius=9;this.wave=1;
    $('build').textContent=n?'第一册 · 初灯草甸':'序章 · 最后一盏灯';
    this.searchTime=0;this.items=null;this.lanternsFound=0;
    this.head.querySelector('b').textContent=n?n+' / 10　'+name:'序章 · '+name;
    this.head.querySelector('p').textContent='';
    this.head.querySelector('meter').hidden=true;
    g.enemies.length=0;g.shots.clear();g.bullets.clearInk();g.fx.clear();g.sparks.clear();
    resetActions(g);g.lightCd=g.autofireT=g.hitStop=0;
    r.buffs={swift:0,fury:0};r.wardT=r.eclipseUntil=r.surgeUntil=0;
    r.equipped={weapon:null,armor:null,boots:null,charm:null};
    r.potions=n?{heal:1,swift:+(n>=3),fury:+(n>=5)}:{heal:3,swift:3,fury:3};
    if(!n){
      this.build={};this.xp=0;
      r.taken=Object.fromEntries(PATHS.flatMap(path=>path.ids.map((id,i)=>[id,i===0?2:1])));
      for(const [slot,name,bonus] of [['weapon','金箔钉',{dmg:3}],['armor','金箔衣',{hp:6}],['boots','金箔履',{move:.18}],['charm','金箔铃',{haste:.24}]]){
        r.equipped[slot]={name,...bonus};
      }
    }else{
      r.taken={...this.build};
      Object.assign(r.equipped,this.gear);
      // 重温序章时不覆盖原书签，超过旧进度才恢复自动存档。
      if(!this.resumeAt||n>this.resumeAt)save({page:n,build:this.build,xp:this.xp,art:this.art,gear:this.gear});
    }
    this.baseXP=this.xp;
    r.level=1+Math.floor(this.xp/24);
    this.stats();
    Object.assign(p,this.alley?(type==='guard'?at(-5,-2):at(-5,7)):at(0,n?6:2),{hp:r.stats.maxHp,inv:1,rot:Math.PI,attackT:0});
    if(!n){p.z=0;p.inv=.68;r.wardT=6;}
    g.playerGroup.position.set(p.x,0,p.z);
    g.playerGroup.scale.setScalar(1.22);
    this.stage.fox.position.set(p.x+1,.05,p.z);
    clearTimeout(g.toastTimer);$('prompt').classList.remove('on');
    if(type==='escort'){
      this.friend=n===4?at(7,-5):at(-6,-5);
      this.person=this.stage.person(this.friend.x,this.friend.z,n===7);
      if(n===7){
        for(let i=0;i<4;i++)this.stage.person(-2+i*1.3,1.6,true);
        const fake=this.spawn('skitter',6,-5);
        fake.disguise.visible=false;fake.disguise=this.stage.person(6,-5,true);
        fake.fake=true;
      }
    }
    if(n===1){
      this.teacher=this.stage.person(1,0,'elder');
      this.trail=[at(-6,2),at(5,-5),this.center];
      for(const point of this.trail.slice(0,2)){
        point.mesh=this.stage.card('flame',point.x,.35,point.z,.85,1.17);
      }
    }
    if(type==='search'){
      this.items=n===3?[at(-5,-3),at(7,-4),at(-5,7)]:
        n===6?[at(8,-5.7),at(-6,-6),at(-5,7)]:[at(-3,-2.5),at(8,-2),at(-5,7)];
      this.items.slice(0,2).forEach(o=>o.mesh=this.stage.card('crate',o.x,0,o.z,1.24,1.21));
    }
    this.camera();
    if(n<2&&!retry)this.opening();
    else this.openWave();
    g.updateHud();
  }
  stats(){
    const r=this.g.rogue;
    r.recalc();
    r.stats.range+=this.page?1.6:2;
    if(!this.page){r.stats.sealCd=3;r.stats.cd=.165;r.stats.lightRadius=6;}
  }
  opening(){
    const g=this.g,s=this.stage;
    g.rogue.stage='clear';g.keys.clear();g.stick.release();
    document.body.classList.add('cutting');
    this.talk={t:0,index:0,last:lineAt(this.page,0)};
    this.forming=false;this.waitForWalk=false;
    if(this.page){
      this.teacher.visible=false;
      this.sister=s.person(-1.19,4.27,'sister');
      g.playerGroup.position.set(.28,0,4.55);
      g.playerGroup.rotation.set(0,-.78,0);
      s.fox.position.set(1.56,0,4.98);
      s.lights.at(-2).glow.scale.setScalar(2.62);
    }
    this.dialogueFrame(0);
  }
  dialogueFrame(dt){
    const {g,stage:s,talk:q}=this,c=g.camera;
    q.t+=dt;
    const shift=g.reducedMotion?0:Math.sin(q.t*.62)*.14;
    const w=limit(.65/c.aspect,c.aspect>.82?1.21:1,2.5);
    if(!this.page){
      c.position.set(.8+shift,2.5,5.54*w);
      c.lookAt(0,c.aspect>.82?.7:1.05,-.24);
      g.playerGroup.position.set(0,.02+shift*.1,0);
    }else{
      c.position.set(.12+shift,3.35,4+6.96*w);
      c.lookAt(.05,c.aspect>.82?.45:.98,4);
      s.fox.position.y=.05+Math.abs(shift)*.5;
      this.sister.rotation.z=shift*.1;
    }
    s.pose(g,.09);
    g.scene.fog.near=10;g.scene.fog.far=28;
    g.renderer.render(g.scene,c);
  }
  nextLine(){
    const q=this.talk,g=this.g;
    if(!q||g.state!=='play')return;
    g.sfx('paper');
    if(!q.last){
      q.last=lineAt(this.page,++q.index);
      if(q.last)this.dialogueFrame(0);
      return;
    }
    $('lantern-talk').hidden=true;
    this.talk=null;
    this.launch={from:g.camera.position.clone(),rotation:g.camera.quaternion.clone(),t:0};
    if(this.page){
      g.player.x=.52;g.player.z=4.55;g.player.rot=-.78;
      this.teacher.visible=true;
      this.sister.position.set(-1.31,0,3.47);
      this.waitForWalk=true;
    }
    g.rogue.stage='waves';g.keys.clear();g.stick.release();
    document.body.classList.remove('cutting');
    if(!this.waitForWalk)this.openWave();
    g.sfx('wave');
  }
  camera(dt=0){
    const g=this.g,p=g.player,c=g.camera;
    const crowd=!this.page&&!this.leader;
    const h=crowd?Math.max(18.6,10.25/c.aspect):Math.max(this.leader?12.3:11,6.65/c.aspect);
    const aim=this.leader;
    const focus=this.formation;
    const k=crowd&&focus?limit((this.t-this.arrival-.83)/.76,0,1):1;
    const x=aim?p.x*.68+aim.x*.32:crowd&&focus?focus.x*(1-k)+p.x*.72*k:p.x*.95;
    const z=aim?p.z*.68+aim.z*.32-(c.aspect>1?1.34:.24):crowd&&focus?focus.z*(1-k)+p.z*.63*k:p.z*.91;
    g.scene.fog.near=h*1.37+1;g.scene.fog.far=h*1.37+16;
    c.position.set(x,h,z+h*(crowd?.72:.91));
    c.lookAt(x,.42,z);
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
    c.updateMatrixWorld();
    g.lamp.position.set(p.x,2,p.z);
    this.stage.pose(g,tilt);
  }
  clamp(o){
    o.x=limit(o.x,-9.55,9.55);o.z=limit(o.z,-8,8);
    if(this.alley){
      o.x=Math.max(-7.55,o.x);o.z=Math.max(-6.55,o.z);
      if(o.z>-1.55&&o.x>-2.45){
        if(o.x+2.45<o.z+1.55)o.x=-2.45;else o.z=-1.55;
      }
      for(const [x,z] of this.boxes){
        const d=Math.hypot(o.x-x,o.z-z);
        if(d<.94){o.x=x+.94*(d?(o.x-x)/d:1);o.z=z+.94*(o.z-z)/(d||1);}
      }
    }
  }
  blocksInk(b){
    return this.alley&&((b.x>-2&&b.z>-1)||this.boxes.some(([x,z])=>Math.abs(x-b.x)<.58&&Math.abs(z-b.z)<.58));
  }
  spawn(kind,x,z,elite=false){
    // 巷口是撤离点，开页时给玩家留出走位空间。
    if(this.type==='search'&&Math.hypot(x-this.g.player.x,z-this.g.player.z)<2.6){
      if(z>0)z=Math.max(-5,z-4.5);
      else x=x>0?-6:8;
    }
    const e=this.g.spawnEnemy(kind,x,z,true);
    e.lv=this.g.rogue.level;
    e.elite=elite;e.hidden=kind==='skitter'&&!!this.page;
    e.hp=e.maxHp=(elite?3:1)*(this.page?4+Math.floor(this.page*.85):16);
    if(e.hidden)e.disguise=this.stage.stand('rock',x,z,1.05,.94);
    if(elite)e.r*=1.35;
    return e;
  }
  pack(size,kinds,elite=false){
    for(let i=0;i<size;i++){
      const a=2*Math.PI*i/size+this.count*.76;
      const side=(i+this.count)%2;
      const [x,z]=this.alley?(side&&this.page!==2?[9-i*.4,-5+i%3]:[-6+i%3,7-i*.32]):[8*Math.cos(a),7*Math.sin(a)];
      this.spawn(kinds[i%kinds.length],x,z,elite&&i===0);
    }
    this.count++;
  }
  openWave(){
    const n=this.page;
    if(!n)this.surround();
    if(n===1){this.spawn('slime',-6,2.9);this.spawn('moth',5,-3);this.spawn('slime',3,-5);}
    if(this.type==='guard')this.pack(n===2?4:7,['moth','moth','slime'],n===8);
    if(this.type==='search')this.pack(n===9?7:4,n===6?['moth','spitter']:['skitter','spitter'],n===9);
    if(this.friend)this.pack(6,n===7?['moth','skitter']:['skitter','slime'],n===7);
    if(n===5)this.pack(9,['skitter','moth','slime']);
    if(n===10)this.boss();
    this.spawnT=4;
  }
  surround(){
    const p=this.g.player;
    this.count++;
    this.formation=at(limit(p.x,-4,4),limit(p.z,-1.65,1.65));
    this.forming=true;this.arrival=this.t;
    if(this.count===2)this.launch={t:0,from:this.g.camera.position.clone(),rotation:this.g.camera.quaternion.clone()};
    const kinds=this.count===1?['slime','moth','slime','moth','spitter']:['skitter','moth','slime','spitter'];
    for(let j=0;j<3;j++){
      const total=14+j*6;
      for(let i=0;i<total;i++){
        const a=(i+j*.37+.23*Math.sin(i*3.65+j)+this.count*.92)*Math.PI*2/total;
        const spread=.36*Math.sin(7*a+j*1.74)+.24*Math.cos(3*a-this.count);
        const x=this.formation.x+(2.65+j*1.04+spread)*Math.cos(a);
        const z=this.formation.z+(3.40+j*1.62+spread)*Math.sin(a);
        const e=this.spawn(kinds[(i+j)%kinds.length],x,z,this.count===2&&j===2&&i===20);
        e.rush=at(x,z);
        e.hp=e.maxHp=(e.elite?4:1)*(this.count===1?48:59);
      }
    }
  }
  boss(){
    this.g.sfx('break');
    const p=this.g.player;
    if(!this.page)this.launch={from:this.g.camera.position.clone(),rotation:this.g.camera.quaternion.clone(),t:0};
    const e=this.leader=this.spawn('slime',this.page?3.5:p.x*.55,this.page?-1.5:limit(p.z-3.75,-6,4));
    e.leader=true;e.r=1.12;e.undying=!this.page;
    e.hp=e.maxHp=this.page?780:1930;
    e.shell=6;e.exposed=0;e.plates=this.page?2:0;e.diving=false;
    this.body=this.stage.monster(!this.page);
    this.body.position.set(e.x,0,e.z);
    this.bossTime=this.t;this.attack=this.page?4:1.35;
    this.g.sfx('wave');
  }
  strike(e,n){
    if(e.diving)return 0;
    if(e.splash&&!e.leader)return n;
    const g=this.g;
    e.seal=g.time+3;
    if(e.hidden){e.hidden=false;e.disguise.visible=false;g.fx.wave(e.x,e.z,1.2,0xffd85b);}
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
      n*=2;
      if(!e.leader||g.time>=(e.nextSpark||0)){
        g.sparks.burst(e.x,e.z,0xffcb4f,2);
        e.nextSpark=g.time+.34;
      }
    }
    if(e.undying)return n*.42;
    if(e.leader){
      if(e.exposed<=this.t){
        e.shell-=crit?3:1;
        if(e.shell<=0){
          e.shell=6;e.exposed=this.t+3.5;g.toast('灯印破壳 · 核心显露');g.sfx('break');
        }
      }
      n*=e.exposed>this.t?1.5:.22;
      if(e.plates){
        // 每层壳脱落时，街灯兽先退到场边蓄力，再扑向街灯。
        const left=e.hp-e.maxHp*e.plates/3;
        if(n>=left){
          n=Math.max(0,left);
          e.diving=true;e.exposed=0;e.shell=6;
          this.attack=3.6;
          this.flank=at(e.plates===2?-4:4,-3);
          g.fx.wave(e.x,e.z,3,0xb185ff);
          this.spawn('moth',-5,3);this.spawn('moth',5,3);
        }
      }
    }
    return n;
  }
  kill(e){
    const g=this.g;
    g.kills++;g.sfx('hit');g.fx.stain(e.x,e.z);
    if(e.disguise)e.disguise.visible=false;
    g.confetti.burst(e.x,.6,e.z,10,['#fff0a4','#313454'],4);
    if(this.page){
      this.xp+=this.build.light&&dist(g.player,this.center)<4?2:1;
      const level=1+Math.floor(this.xp/24);
      if(level>g.rogue.level){g.rogue.level=level;this.stats();g.toast('拾光 · 等级 '+level);}
    }
  }
  move(e,dt){
    const g=this.g,p=g.player;
    if(e.leader){
      e.age+=dt;e.t+=dt;
      e.hitT=Math.max(0,e.hitT-dt);e.flashCd=Math.max(0,e.flashCd-dt);
      this.body.material.color.set(e.hitT>0?'#ffb6a0':'#ffffff');
      const target=this.page&&this.attack<1.3?this.center:p;
      if(e.diving)approach(e,this.attack>1.25?this.flank:this.center,dt*5.2);
      else if(e.exposed<this.t&&dist(e,target)>(e.undying?2.56:target===p?1.18:.65))approach(e,target,dt*(target===p?1.38:5));
      this.body.position.set(e.x,e.diving?.55:.09*Math.sin(this.t*4),e.z);
      this.body.rotation.z=e.diving?.12*Math.sin(this.t*10):0;
      this.stage.core.visible=!this.page||e.exposed>this.t;
      this.stage.core.scale.setScalar((this.page?.8:1.95)+.22*Math.sin(8*this.t));
      e.group.scale.setScalar(0);
      return;
    }
    if(!this.page){
      if(this.forming){
        const age=this.t-this.arrival;
        const spread=Math.max(0,1-age/(this.count===1?1.76:1.29));
        const k=1+spread*spread*(.13+.16*Math.abs(Math.sin(e.id*19)));
        e.x=this.formation.x+(e.rush.x-this.formation.x)*k;
        e.z=this.formation.z+(e.rush.z-this.formation.z)*k;
        e.group.position.set(e.x,e.kind==='moth'?.53:.04,e.z);
        e.group.scale.setScalar(limit(age*3.8,.1,1));
        e.age+=dt;e.t+=dt;
        return;
      }
      if(this.t-this.arrival>5.6)approach(e,p,dt*3.65);
    }
    if(e.hidden){
      e.age+=dt;e.group.scale.setScalar(0);
      if(e.seal>g.time||dist(e,p)<2||(!e.fake&&e.age>7)){
        e.hidden=e.disguise.visible=false;
        e.cool=.1;g.fx.wave(e.x,e.z,1,0xd59aff);
      }
      return;
    }
    const moth=e.kind==='moth';
    const target=this.type==='guard'&&moth?this.center:this.friend&&this.progress?this.friend:null;
    if(target&&!e.stun){
      approach(e,target,dt*(e.elite?2.35:1.65));
      e.age+=dt;e.y=moth?.8+.15*Math.sin(e.age*6):0;
      e.group.position.set(e.x,e.y,e.z);
      e.group.rotation.y=Math.atan2(target.x-e.x,target.z-e.z);
      e.group.scale.setScalar(1);
      if(dist(e,target)<1)this.durability-=dt*(e.elite?24:13);
    }else{
      e.update(dt,g);
      if(this.alley&&((e.x>-2&&p.z>-1)||(e.z>-1&&p.x>-2)))approach(e,this.center,dt*2.7);
    }
    if(e.elite)e.group.scale.multiplyScalar(1.45);
  }
  guide(to){
    const s=this.stage,p=this.g.player;
    s.goal.visible=s.pointer.visible=!!to;
    if(!to)return;
    s.goal.position.set(to.x,.055,to.z);s.goal.scale.setScalar(1.25+.1*Math.sin(this.t*5));
    let next=to;
    if(this.alley&&((p.z>-2&&to.x>-2)||(p.x>-2&&to.z>-2)))next=this.center;
    const v=at(p.x,p.z);
    approach(v,next,Math.min(this.g.camera.aspect<.8?2.45:3.3,dist(p,next)));
    s.pointer.position.set(v.x,1.85+.19*Math.sin(this.t*5),v.z);
    s.pointer.rotation.z=Math.PI;
  }
  tick(dt){
    const g=this.g,r=g.rogue,p=g.player,s=this.stage,n=this.page;
    this.t+=dt;this.spawnT-=dt;
    if(this.type==='guard'){
      const lamp=s.lights.at(-1);
      lamp.glow.material.opacity=.52+.42*Math.cos(this.t*(this.durability<50?11:3));
      lamp.glow.material.color.set(this.durability<40?'#ff7744':'#ffca57');
    }
    for(const key of ['swift','fury'])r.buffs[key]=Math.max(0,r.buffs[key]-dt);
    r.wardT=Math.max(0,r.wardT-dt);
    const fox=s.fox.position;
    if(dist(fox,p)>1.32)approach(fox,p,dt*5.6);

    let count=0,alive=0;
    for(const e of g.enemies)if(!e.dead){
      alive++;
      if((n&&e.seal>g.time)||e.elite)s.mark(count++,e);
    }
    for(let i=count;i<s.marks.length;i++)s.marks[i].visible=false;
    let text='',goal=null,bar=null;
    if(!n){
      text=this.intro(dt,alive);
    }else if(n===1){
      goal=this.trail[this.lanternsFound];
      if(this.waitForWalk&&Math.hypot(p.x-.52,p.z-4.55)>1.65){
        this.waitForWalk=false;this.openWave();
      }
      text=this.lanternsFound===2?'走到灯杆下见师父':this.hits?'拾起灯火 '+this.lanternsFound+'/2 · 金印会引导纸钉':'跟随金标寻灯 · 纸钉命中留下灯印';
      if(this.waitForWalk)text='随小狐出村 · 拖动或用方向键走向金标';
      if(dist(p,goal)<1.45){
        if(this.lanternsFound===2)return this.finish();
        if(this.hits){
          goal.mesh.visible=false;this.lanternsFound++;g.sfx('heal');
          if(this.lanternsFound===1)this.pack(3,['slime','moth']);
        }else text='靠近墨怪 · 先用纸钉留下灯印';
      }
    }else if(this.type==='guard'){
      goal=this.center;
      if(this.spawnT<=0&&this.count<(n===8?4:3)){
        this.pack(n===8?5:3,['moth','moth','slime'],n===8&&this.count===3);
        this.spawnT=5;
      }
      if(n===8&&dist(p,goal)<1.8)this.repair=Math.min(4,this.repair+dt);
      bar=this.durability/100;
      text='守住街灯 '+Math.ceil(this.durability)+'% · 第 '+this.wave+' 波'+(n===8?' · 靠近修灯 '+Math.floor(this.repair*25)+'%':' · 优先截住扑灯蛾');
      if(!alive&&this.count===(n===8?4:3)&&(n===2||this.repair>=4)){
        if(this.wave===(n===8?3:2))return this.finish();
        this.wave++;this.count=0;this.openWave();g.toast('守住了 · 下一波');
      }
    }else if(this.type==='search'){
      const remaining=({3:62,6:51,9:43})[n]-this.t;
      if(remaining<=0)return this.fail('墨潮封住了巷口');
      goal=this.items[this.progress];
      const names=n===3?['工具箱','未修完的灯架']:n===6?['街灯灯芯','旧钉匣']:['最后的灯芯','最后一颗钉子'];
      text=Math.ceil(remaining)+' 秒 · '+(this.progress===2?'带回巷口撤离':'靠近搜寻'+names[this.progress])+'　'+this.progress+'/2';
      if(this.spawnT<=0&&alive<9){
        this.pack(this.progress?3:2,n===6?['moth','spitter']:['skitter','spitter'],n===9&&this.progress===2);
        this.spawnT=this.progress?4:7;
      }
      if(dist(p,goal)<1.28){
        this.searchTime+=dt;
        if(this.progress<2){
          bar=Math.min(1,this.searchTime/1.4);
          text='搜寻'+names[this.progress]+' · 留在金圈内 '+Math.floor(bar*100)+'%';
        }
      }else this.searchTime=0;
      if(this.searchTime>=(this.progress===2?.15:1.4)){
        this.searchTime=0;
        if(this.progress===2)return this.finish();
        goal.mesh.visible=false;this.progress++;g.sfx('paper');
        if(this.progress===2){
          this.spawn(n===6?'moth':'skitter',-4,-4,n===9);
          this.spawn('spitter',-6,2);
        }
        if(this.progress===2&&n===9){s.spirit.visible=true;s.spirit.position.set(9,1.7,-4);}
      }
    }else if(this.friend){
      const who=n===4?'阿远':'提黄灯的孩子';
      goal=this.progress?this.center:this.friend;
      text=this.progress?'护送'+who+'到灯杆 · '+Math.ceil(this.durability)+'%':'找到'+who+(n===7?' · 另一道影子是藏墨':'');
      if(!this.progress&&dist(p,this.friend)<1.6){
        this.progress=1;this.pack(4,['slime','moth']);this.spawn('moth',this.friend.x*.5,-2,n===7);g.sfx('heal');
      }
      if(this.progress){
        bar=this.durability/100;
        if(dist(p,this.friend)>5){text='等一等，'+who+'跟不上了';goal=this.friend;}
        else if(g.enemies.some(e=>!e.dead&&dist(e,this.friend)<2.4)){
          text=who+'被围住了 · 先清除身边墨怪';
          goal=this.friend;
        }else if(dist(p,this.friend)>.65)approach(this.friend,p,dt*1.7);
        this.person.position.set(this.friend.x,0,this.friend.z);
        if(dist(this.friend,this.center)<1.7&&dist(p,this.center)<2)return this.finish();
      }
    }else{
      this.radius=Math.max(n===5?3.3:4.1,9-this.t*(n===5?.15:.09));
      s.boundary.visible=true;s.boundary.scale.setScalar(this.radius);
      if(Math.hypot(p.x,p.z)>this.radius)g.hurtPlayer(1,'墨潮');
      if(g.state!=='play')return;
      if(n===5){
        text='留在红圈内 · 识破藏墨　'+alive+' 只';
        const e=g.enemies.find(a=>!a.dead);
        if(e)goal=e;
        if(!alive){
          if(this.count===4)return this.finish();
          this.pack(8,['moth','slime','skitter']);
        }
      }else{
        if(this.leader.dead)return this.lightStreet();
        this.fight(dt);
        if(this.leader.diving)goal=this.center;
        bar=this.leader.hp/this.leader.maxHp;
        text=this.leader.diving?'街灯兽扑灯 · 站进灯圈，翻滚躲墨环':'墨壳·街灯兽 · '+(this.leader.exposed>this.t?'核心显露，追击！':this.attack<1.3?'扑灯！守住灯杆':'连击破壳 '+this.leader.shell)+' · 灯 '+Math.ceil(this.durability)+'%';
      }
    }
    if(this.durability<=0)return this.fail(this.friend?'护送中断':'街灯熄灭');
    this.guide(goal);
    if(!n&&this.leader){
      const v=this.leader;
      if(dist(p,v)>6)this.guide(v);
    }
    gauge('hero-life',n?'阿拾':this.t<this.healT?'阿绫 · 吸血 +1':'阿绫 · 吸血',p.hp,r.stats.maxHp);
    $('hero-life').classList.toggle('recover',this.t<this.healT);
    const hint=this.head.querySelector('p');
    if(hint.textContent!==text)hint.textContent=text;
    const meter=this.head.querySelector('meter');
    if(this.leader){
      gauge('foe-life',n?'墨壳 · 街灯兽':'吸灯 · 夜市长影',this.leader.hp,this.leader.maxHp);
      bar=null;
    }
    meter.hidden=bar===null;meter.value=bar||0;
  }
  siphon(damage){
    if(!this.cut&&this.g.player.hp<this.g.rogue.stats.maxHp)
      this.blood+=damage*.12;
  }
  intro(dt,alive){
    const g=this.g,s=this.stage;
    g.rollCd=Math.max(0,g.rollCd-dt);g.craneCd=Math.max(0,g.craneCd-dt);
    if(this.blood>=1&&g.player.inv<.48&&g.player.hp<g.rogue.stats.maxHp){
      this.blood=0;this.healT=this.t+.58;g.player.hp++;
      g.fx.wave(g.player.x,g.player.z,1.13,0x7dffc5);
    }
    if(this.leader){
      const age=this.t-this.bossTime;
      s.dim(g,.11+.7*Math.min(1,age/8));
      if(age>(this.drain+1)*1.85){
        this.drain++;this.leader.hp=Math.min(this.leader.maxHp,this.leader.hp+Math.min(600,Math.round((this.leader.maxHp-this.leader.hp)*.56)));
        g.sfx('ward');g.fx.wave(this.leader.x,this.leader.z,3,0xb492ff);
      }
      this.fight(dt);
      if(age>=8.4){
        this.cut=new NightFlight(this);g.keys.clear();g.stick.release();g.rogue.stage='clear';
      }
      return age<2?'灯下有影，小心墨环！':'它在吸走街灯，恢复生命！';
    }
    this.forming=this.t-this.arrival<(this.count===1?1.76:1.29);
    if(alive)return (this.count===1?'墨潮围城':'最后一波')+' · '+alive+' 只　'+(this.count===1?'燃灯清场':'纸鹤追击');
    if(this.count===1){
      this.surround();g.sfx('warn');return '巷子里还有！';
    }
    if((this.wait+=dt)>.8)this.boss();
    return '风停了。灯焰怎么还在往后倒？';
  }
  fight(dt){
    const g=this.g,e=this.leader,s=this.stage;
    if((this.attack-=dt)<=0){
      this.attack=this.page?5.6:2.1;
      if(e.diving){
        e.diving=false;e.plates--;
        g.sfx('break');
      }
      if(this.page&&dist(e,this.center)<1.6&&e.exposed<this.t){
        this.durability-=dist(g.player,this.center)<2?3:26;
        g.fx.wave(0,0,2,0xff7534);
      }
      this.origin=at(e.x,e.z);this.ringT=.01;g.sfx('spit');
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
    this.ending=.001;
    g.rogue.stage='clear';g.stick.release();g.keys.clear();
    g.enemies.length=0;g.bullets.clearInk();g.shots.clear();
    this.body.visible=false;s.dim(g,0);s.wave.visible=s.boundary.visible=false;
    this.guide(null);
    s.person(-1.6,0);
    for(const x of [-1,0,1])s.person(x,1.8,true);
    s.spirit.visible=true;
    this.head.querySelector('p').textContent='阿远　“爹，往后我来修。”';
    this.head.querySelector('meter').hidden=true;
    g.sfx('heal');
    document.body.classList.add('cutting');
  }
  cinematic(dt){
    if(this.talk){
      if(this.talk.last)this.dialogueFrame(dt);
      return true;
    }
    if(this.ending){
      const g=this.g,s=this.stage,t=this.ending+=dt;
      g.camera.position.set(2,6,8);g.camera.lookAt(0,1,0);
      s.spirit.position.set(t*t*.52,2+t*.72,-t);
      g.renderer.render(g.scene,g.camera);
      if(t>3.4){
        this.ending=0;document.body.classList.remove('cutting');
        g.rogue.stage='waves';this.finish();
      }
      return true;
    }
    if(!this.cut)return false;
    if(this.cut.update(dt)){
      const g=this.g;
      this.cut=null;g.kills=g.time=0;
      g.critTime=g.burstTime=g.chain=g.chainT=0;
      g.delayedHp=0;g.healthFlash=g.wardFlash=g.hitStop=0;
      g.playerGroup.rotation.set(0,Math.PI,0);
      this.enter(1);
    }
    return true;
  }
  fail(reason){
    if(this.g.state!=='play')return;
    this.g.sfx('lose');
    const wave=this.wave;
    showLeaf(this.g,reason,'灯火还在。已选祝福保留。',[
      [this.type==='guard'?'重试本波':'重试本页',pages[this.page][0],()=>{
        this.xp=this.baseXP;this.enter(this.page,true);this.wave=wave;
      }]
    ]);
  }
  finish(){
    const g=this.g,n=this.page;
    g.sfx('heal');
    if(n===10){
      this.art=true;save({art:true,page:1});
      showLeaf(g,'识灯 · 刻入家灯',pages[n][2]+'\n永久灯艺「识灯」一阶已习得。',[
        ['重读第一册','重置本册祝福',()=>{this.build={};this.gear={};this.xp=0;this.enter(1);}],
        ['回到书封','',()=>location.reload()]
      ]);
      return;
    }
    const options=special.filter(u=>!this.build[u.id]);
    const pool=UPGRADES.filter(u=>PATHS.slice(0,2).some(p=>p.ids.includes(u.id))&&(this.build[u.id]||0)<u.max);
    const draw=list=>list.splice(Math.floor(Math.random()*list.length),1)[0];
    const cards=[draw(options.length?options:pool),draw(pool),draw(pool)];
    const gear=equipment[n]||[];
    const desc=gear.map(it=>{
      const old=this.gear[it.slot];
      return it.name+'　'+itemStatLine(it)+(old?'（换下'+old.name+'）':'');
    });
    showLeaf(g,pages[n][0]+' · 选一份祝福',pages[n][2]+(gear.length?'\n带上一件灯器，再选祝福。':''),cards.map(u=>[u.name,u.desc,i=>{
      if(gear.length)this.gear[gear[i].slot]=gear[i];
      this.build[u.id]=(this.build[u.id]||0)+1;this.enter(n+1);
    }]),desc);
  }
}
