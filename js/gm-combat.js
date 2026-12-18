import {resetActions} from './actions.js';
import {reveal} from './lantern-attacks.js';
import {species} from './lantern-enemies.js';
import {InkTide,tideAttacks} from './lantern-tide.js';

// 演武只在入场和手动重置时布阵。预警、命中、闪避和死亡走正篇的更新链。
export class GMCombat{
  constructor(book,kind,variant='player'){
    const {stage:s,land:l}=book;
    this.book=book;this.kind=kind;
    this.variant=variant==='objective'&&species[kind]?.structure?'objective':'player';
    const protect=this.variant==='objective',lamp=protect&&(kind==='reed'||kind==='silk');
    book.launch=null;book.forming=true;book.guide(null);
    book.ally=book.person=book.friend=book.guardTarget=null;
    book.active=protect;book.escorting=protect&&!lamp;
    book.type=lamp?'guard':protect?'escort':'practice';
    const {g}=book;
    this.kills=g.kills;this.gold=g.rogue.gold;
    g.rogue.stage='waves';
    // 关掉序章绕身的被动飞星，防止静止的星轨遮挡小怪预警。
    g.rogue.stats.moons=0;
    for(const o of [...s.people,...(book.items||[]),...(s.bonus||[])])o.visible=false;
    s.spirit.visible=s.fox.visible=false;
    if(s.practiceRock)s.practiceRock.visible=false;
    if(!book.page)book.tide??=new InkTide(book);

    // 西林空地与山路中段远离村界、河道和剧情触发点。护灯时直接对准场中的灯柱。
    const origin=book.page?l.end:l.field;
    const {x,z}=lamp?s.lights[book.page*3].post.position:{x:origin.x-1.1,z:origin.z+3.1};
    const target=this.target=protect?{x,z}:g.player;
    if(lamp)book.guardTarget=target;
    if(book.escorting){
      book.friend=target;
      book.person=s.practiceGuest??=s.person(x,z,'son');
      book.person.visible=true;book.threat=true;
    }
    this.start={x:x+(protect?1.86:0),z:z+(protect?.32:0)};
    const distance=book.page?Math.min(5.25,species[kind].reach+.65):tideAttacks[kind].max+.65;
    // 灯北侧有树丛，从东南方向进攻。斜向布阵让纸偶和折返线在竖屏上也能分开看。
    const dx=lamp?3.36:2.14;
    this.spawn={x:x+dx,z:z+(lamp?1:-1)*Math.sqrt(distance**2-dx**2)};
    this.reset();
  }
  // 镜头跟随玩家，略向对手偏移。拉开几十步时也不会把玩家留在屏幕外。
  get center(){
    const p=this.book.g.player,e=this.enemy;
    if(e.dead&&this.deadTime>=.6)return p;
    const x=e.x-p.x,z=e.z-p.z,k=Math.min(.5,3/Math.max(1,Math.hypot(x,z)));
    return {x:p.x+x*k,z:p.z+z*k};
  }
  reset(){
    const b=this.book,{g,stage:s}=b,p=g.player,{kind,start,spawn}=this;
    b.clearAttacks();resetActions(g);
    // 演示途中也可跑进村庄。丢弃村口暂存的旧怪，避免复位出村时恢复两只。
    b.outskirts=null;
    g.enemies.length=b.incoming.length=0;
    s.ink.sync([],g.time);
    for(const {o} of b.pickup.loot){o.visible=false;b.pickup.pool.push(o);}
    b.pickup.loot.length=0;
    b.count=b.nextWind=0;b.durability=100;
    g.kills=this.kills;g.rogue.gold=this.gold;
    this.elapsed=this.deadTime=0;
    this.retreat=false;
    Object.assign(p,start,{prevX:start.x,prevZ:start.z,rot:Math.atan2(spawn.x-start.x,spawn.z-start.z),
      hp:g.rogue.stats.maxHp,moving:false,chill:0,inv:0});
    g.playerGroup.position.set(p.x,0,p.z);
    g.lightCd=0;
    if(!b.page){
      const tide=b.tide;
      tide.cues.length=0;tide.nextCue=0;tide.ready[kind]=b.t+.35;
      this.enemy=b.spawn(kind,spawn.x,spawn.z);
      this.enemy.tideReady=0;
    }else{
      b.deploy({members:[kind],spots:[spawn],origin:spawn});
      const e=this.enemy=g.enemies[0];
      b.incoming.length=0;e.arriving=false;
      // 演武追人不受正篇守点半径限制。进入安全区依然停战。
      if(this.variant==='player')e.leash=Infinity;
      if(kind==='wheat'){
        // 提前进入埋伏期末段，保留灯印揭伪、近身惊动和自然破土三条路径。
        e.disguise=s.practiceRock??=s.stand('rock',e.x,e.z,1.06,.93);
        e.hidden=e.disguise.visible=true;e.age=species.wheat.hide-.94;
      }
      b.checkBoundary(0);
    }
    b.camera(0);
  }
  defeat(){
    if(this.enemy.dead)return;
    const g=this.book.g;
    if(this.enemy.hidden)reveal(this.enemy,g);
    this.enemy.kill(g);
    g.kills=this.kills;g.rogue.gold=this.gold;
  }
  tick(dt){
    const b=this.book,{g}=b,e=this.enemy;
    b.t+=dt;this.elapsed+=dt;
    b.hazards(dt);
    if(!b.page&&(!e.rushT||e.dead))b.tide.cues.length=0;
    if(e.dead){
      // 保留散墨和拾光的完整演出，但预览不累积经验或奖励。
      if(!this.deadTime){
        g.kills=this.kills;g.rogue.gold=this.gold;
        for(const a of b.pickup.loot)a.value=0;
      }
      b.pickup.tick(b,dt);
      this.deadTime+=dt;
      return;
    }
    if(b.page){
      // 走远后沿可通行路线追赶。回到近处再按各自的射程、走位和冷却接敌。
      if(this.variant==='player'&&!e.resting&&!e.plan&&e.motion.name==='chase'&&
          Math.hypot(g.player.x-e.x,g.player.z-e.z)>8)e.arriving=true;
    }else this.makeSpace(dt);
  }
  makeSpace(dt){
    // 序章原本由怪群轮番进攻。单只扑到脚下后，要先走出最短起手距离。
    const e=this.enemy,p=this.book.g.player,attack=tideAttacks[this.kind];
    if(e.rushT||e.swoop||e.recover>0||e.knock>0||e.stun>0)return;
    const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz);
    if(d<attack.min)this.retreat=true;
    if(!this.retreat)return;
    const gap=(attack.min+attack.max)*.5-d;
    if(gap<=0){this.retreat=false;return;}
    // 下一步仍会执行原有追击位移，后撤时抵消其向前分量。
    const step=Math.min(gap,(e.def.speed+3.2)*dt*(e.slowT>0?.55:1));
    e.x+=d?dx/d*step:0;e.z+=d?dz/d*step:-step;
    if(gap<=step)this.retreat=false;
  }
  get phase(){
    const b=this.book,e=this.enemy;
    if(e.dead)return this.deadTime<.6?'散墨':'已击败 · 点重置';
    if(this.book.sheltered)return '安全区 · 停战';
    if(e.hidden)return '伪装';
    if(e.motion.name==='emerge')return e.skin?'破土':'入场';
    if(e.stun)return '硬直';
    if(e.rushT||e.state==='wind')return e.plan?.back?'折返蓄力':'蓄力';
    if(e.swoop||e.state==='dash')return e.plan?.back?'回扑':'出招';
    if(b.pools.length)return {burst:'散刺',lob:'抛墨',moon:'月轮',ink:'墨迹'}[b.pools[0].type];
    if(b.g.bullets.inks.length)return '飞墨';
    if(e.resting)return '返回守点';
    if(this.retreat)return '拉开距离';
    return e.recover>0||e.state==='recover'||e.state==='spit'?'收招':'追击';
  }
  get status(){
    return !this.enemy.dead&&this.variant==='objective'?this.phase+' · '+this.book.durability+'%':this.phase;
  }
}
