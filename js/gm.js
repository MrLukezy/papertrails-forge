import {xpNeed} from './balance.js';
import {equipment} from './lantern-book.js';
import {chapters} from './lantern-story.js';
import {makeLand} from './lantern-land.js';
import {mountainPass} from './lantern-mountain.js';
import {species} from './lantern-enemies.js';
import {tideAttacks} from './lantern-tide.js';
import {monsterSprite} from './lantern-cast.js';
import {rect} from './lantern-film.js';
import {sceneFor,enterPoint,skipOpening,roamTick} from './gm-scenes.js';
import {drawChart} from './gm-chart.js';
import {GMCombat} from './gm-combat.js';
import {gmStyle} from './gm-style.js';
import {RouteEditor} from './gm-editor.js';
import {LanternCloud} from './lantern-cloud.js';
import {WorldEditor} from './gm-world-editor.js';
import {applyRoute} from './gm-route-land.js';
import {GMRouteRun} from './gm-route-run.js';

const $=id=>document.getElementById(id);
const attacks={...tideAttacks,...species},kinds=Object.keys(attacks);
const pad=n=>String(n).padStart(2,'0');
const number=n=>n?pad(n):'序';
const pageLabel=n=>number(n)+'　'+chapters[n][0];
const tags={intro:'山道',home:'野战',guard:'守灯',search:'寻物',escort:'相遇',clear:'伏击',boss:'首领'};
const lamp='<svg viewBox="0 0 48 54" width="42" height="48" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"><path d="M24 1v6m-10 0h20l-2 5 10 7v13l-10 6 2 4H14l2-4-10-6V19l10-7z" fill="#c94c31"/><path d="M16 12h16M16 38h16M20 43v7m8-7v7m-4-8v12M6 19h36M6 32h36M18 13l-4 6v13l4 6m12-25 4 6v13l-4 6" stroke-width="1.6"/><path d="m24 21-3 5 3 4 3-4z" fill="currentColor"/></svg>';
const btn=(id,label,cl='')=>'<button id="gm-'+id+'" class="'+cl+'">'+label+'</button>';
const tiles=list=>Object.entries(list).map(([key,m])=>
  '<button data-mob="'+key+'"><canvas width="156" height="144"></canvas><b>'+m.name+'</b><small>'+m.attack+'</small></button>').join('');
const markup=`
<div id="gm-menu" role="dialog" aria-modal="true" aria-label="拾灯记 GM 工具">
 <div class="gm-shell">
  <div class="gm-top">
   <div class="gm-brand">${lamp}<b>拾灯记</b><small>GM</small></div>
   <nav>${btn('maps','场景与路线')}${btn('world','整册世界')}${btn('edit','路线编辑')}${btn('foes','小怪演武')}</nav>
   <div class="gm-end"><span>独立预览 · 不写入存档</span>${btn('back','继续游玩　×')}</div>
  </div>
  <div id="gm-atlas">
   <aside class="gm-pages">
    <div class="gm-label">场景目录 <small>11</small></div>
    <select id="gm-page" aria-label="切换场景">${chapters.map((_,i)=>'<option value="'+i+'">'+pageLabel(i)+'</option>').join('')}</select>
    <div id="gm-pages">${chapters.map(([title,type],i)=>'<button data-page="'+i+'"><i>'+number(i)+'</i><b>'+title+'</b><small>'+tags[type]+'</small></button>').join('')}</div>
   </aside>
   <div class="gm-meta"><div><h1 id="gm-title"></h1><span id="gm-description"></span></div>
    <div class="gm-seed"><label>种子 <input id="gm-seed" aria-label="地图种子" inputmode="numeric" maxlength="10"></label>${btn('random','换一张')}</div>
   </div>
   <div id="gm-sheet">
    <div class="gm-sheetbar"><nav>${btn('local','路径设计图')}${btn('all','全册总图')}</nav><div>${btn('save','导出 PNG')}${btn('zoom','放大查看')}</div></div>
    <div id="gm-viewport"><canvas id="gm-chart" width="1200" height="900" aria-label="点击路线标记选择进入地点"></canvas></div>
   </div>
   <aside class="gm-points">
    <div class="gm-label">选择落点 <small id="gm-length"></small></div>
    <div id="gm-points"></div>
    <div class="gm-actions"><b id="gm-here"></b><p id="gm-detail"></p>
     ${btn('story','体验任务　→','gm-go')}${btn('roam','自由探索')}
    </div>
   </aside>
  </div>
  <div id="gm-bestiary" hidden>
   <div class="gm-roster">
    <div class="gm-label">序章　山道伏兵 <small>04</small></div><div class="gm-tiles">${tiles(tideAttacks)}</div>
    <div class="gm-label">第一册　草甸野怪 <small>09</small></div><div class="gm-tiles">${tiles(species)}</div>
   </div>
   <aside class="gm-monster">
    <div class="gm-portrait"><canvas id="gm-face" width="420" height="360"></canvas></div>
    <div class="gm-notes">
     <span id="gm-role"></span><h1 id="gm-name"></h1>
     <div id="gm-stats"></div><p id="gm-answer"></p>
     <nav id="gm-target">${btn('player','攻击主角')}${btn('objective','攻击目标')}</nav>
     ${btn('play','预览攻击　→','gm-go')}
     <small>持续演武 · 点「重置」回到初始站位</small>
    </div>
   </aside>
  </div>
 </div>
</div>
<div id="gm-tools" hidden>
 ${btn('open','GM')}
 <div id="gm-fight" hidden>
  <div class="gm-fightname">${btn('prev','‹')}<div><b id="gm-fighter"></b><small id="gm-status"></small></div>${btn('next','›')}</div>
  <div class="gm-transport">${btn('speed','1×')}${btn('pause','暂停')}${btn('frame','单帧')}${btn('reset','重置')}${btn('kill','死亡')}</div>
 </div>
</div>`;

function sprite(canvas,key,frame=0){
  const [sheet,offset]=monsterSprite(key),id=sheet+'-reel',img=$(id);
  if(!img.naturalWidth)return;
  const box=rect(id,offset+frame),w=img.naturalWidth,h=img.naturalHeight;
  const c=canvas.getContext('2d'),sx=w*box.z,sy=h*box.w;
  const k=Math.min(canvas.width/sx,canvas.height/sy);
  c.clearRect(0,0,canvas.width,canvas.height);
  c.drawImage(img,w*box.x,h*(1-box.y-box.w),sx,sy,(canvas.width-sx*k)/2,(canvas.height-sy*k)/2,sx*k,sy*k);
}
function active(node,on){node.setAttribute('aria-pressed',String(on));}
function validSeed(n){return Number.isInteger(n)&&n>=0&&n<=0xffffffff;}
function randomSeed(){return Math.floor(Math.random()*4294967296);}

export function mountGM(game){
  game.gm=new GM(game);
}

class GM {
  constructor(game){
    const query=new URLSearchParams(location.search);
    this.g=game;this.speed=1;
    const page=Number(query.get('page')??1),seed=Number(query.get('seed'));
    this.seed=query.has('seed')&&validSeed(seed)?seed:randomSeed();
    this.page=Number.isInteger(page)&&chapters[page]?page:1;
    this.index=0;this.all=false;
    this.kind=kinds.includes(query.get('mob'))?query.get('mob'):kinds[0];
    this.tab=query.has('world')?'world':query.has('edit')?'edit':query.has('mob')?'foes':'maps';
    const style=document.createElement('style');style.textContent=gmStyle;document.head.append(style);
    const root=document.createElement('div');root.id='gm-root';root.innerHTML=markup;document.body.append(root);
    this.menu=$('gm-menu');this.canvas=$('gm-chart');
    this.editor=new RouteEditor(this,sprite);
    this.worldEditor=new WorldEditor(this,sprite);
    this.bind();this.open();
    for(const el of document.querySelectorAll('[data-mob]')){
      const key=el.dataset.mob,img=$(monsterSprite(key)[0]+'-reel');
      const draw=()=>sprite(el.querySelector('canvas'),key);
      if(img.naturalWidth)draw();else img.addEventListener('load',draw,{once:true});
    }
  }
  bind(){
    const on=(id,fn)=>$('gm-'+id).onclick=fn;
    for(const tab of ['maps','world','edit','foes'])on(tab,()=>this.show(tab));
    on('open',()=>this.open());on('back',()=>this.resume());
    for(const btn of document.querySelectorAll('[data-page]'))btn.onclick=()=>this.selectPage(+btn.dataset.page);
    $('gm-page').onchange=e=>this.selectPage(+e.target.value);
    const input=$('gm-seed');
    input.onchange=()=>{
      const n=Number(input.value);
      if(input.value.trim()&&validSeed(n))this.setSeed(n);
      else input.value=this.seed;
    };
    on('random',()=>this.setSeed(randomSeed()));
    on('all',()=>{this.all=true;this.chart();});
    on('local',()=>{this.all=false;this.chart();});
    on('zoom',()=>this.zoom(!this.zoomed));
    on('save',()=>{
      const a=document.createElement('a');
      a.download='拾灯记-'+(this.all?'全册-':'')+this.scene.name+'-'+this.seed+'.png';
      a.href=this.canvas.toDataURL();a.click();
    });
    const locate=e=>{
      const bounds=this.canvas.getBoundingClientRect();
      const x=(e.clientX-bounds.left)*this.canvas.width/bounds.width;
      const y=(e.clientY-bounds.top)*this.canvas.height/bounds.height;
      const inside=({box:b})=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h;
      return this.hits.find(h=>Math.hypot(h.x-x,h.y-y)<=28)||this.hits.find(inside)||this.pageHits.find(inside);
    };
    this.canvas.onmousemove=e=>{this.canvas.style.cursor=locate(e)?'pointer':'';};
    this.canvas.onclick=e=>{
      const hit=locate(e);
      if(!hit)return this.zoom(!this.zoomed);
      this.zoom(false);
      if(hit.page){this.all=false;this.selectPage(hit.page);}
      else this.selectPoint(hit.index);
    };
    on('roam',()=>this.enter('roam'));on('story',()=>this.enter('story'));
    for(const tile of document.querySelectorAll('[data-mob]'))tile.onclick=()=>this.choose(tile.dataset.mob);
    on('player',()=>this.target('player'));on('objective',()=>this.target('objective'));
    on('play',()=>this.enter('combat'));
    const cycle=dir=>{
      this.choose(kinds[(kinds.indexOf(this.kind)+dir+kinds.length)%kinds.length]);
      this.enter('combat');
    };
    on('prev',()=>cycle(-1));on('next',()=>cycle(1));
    $('gm-prev').ariaLabel='上一只';$('gm-next').ariaLabel='下一只';
    on('speed',()=>this.rate(this.speed===1?.5:this.speed===.5?.25:1));
    on('pause',()=>this.pause(this.g.state==='play'));
    on('frame',()=>{this.pause(true);this.g.state='play';this.g.step(1/60);this.pause(true);});
    on('reset',()=>{this.combat.reset();this.combatStatus();this.pause(false);});
    on('kill',()=>{this.combat.defeat();this.combatStatus();this.pause(false);});
    window.addEventListener('keydown',e=>{
      const key=e.key.toLowerCase();
      if(!this.menu.hidden&&((this.tab==='edit'&&this.editor.key(e,key))||
        (this.tab==='world'&&this.worldEditor.key(e,key)))){
        e.preventDefault();e.stopImmediatePropagation();return;
      }
      if(e.target===input&&key==='enter')input.blur();
      if(key==='f8'||key==='escape'){
        e.preventDefault();e.stopImmediatePropagation();
        if(!e.repeat){
          if(this.zoomed)this.zoom(false);
          else if(this.menu.hidden)this.open();else this.resume();
        }
      }else if(!this.menu.hidden||this.g.state==='gm-still'||this.combat&&['b','c','i','m','p','e','q','f','r'].includes(key)){
        e.stopImmediatePropagation();
      }
    },true);
  }
  open(){
    const g=this.g;
    this.before=g.state;g.state='gm';g.stick.release();g.keys.clear();
    if(g.story&&!this.combat){
      this.seed=g.story.seed;
      if(this.page!==g.story.page){this.page=g.story.page;this.index=0;}
    }
    this.menu.hidden=false;$('gm-tools').hidden=true;document.body.classList.add('gm-open');
    $('gm-back').hidden=!g.story;this.show(this.tab);
    this.timer=setInterval(()=>{if(this.tab==='foes')sprite($('gm-face'),this.kind,Math.floor(performance.now()/210)%4);},210);
  }
  close(){
    this.zoom(false);clearInterval(this.timer);
    this.menu.hidden=true;$('gm-tools').hidden=false;document.body.classList.remove('gm-open');
    $('atlas').focus({preventScroll:true});
    this.g.last=performance.now();this.g.invalidated=true;
  }
  resume(){
    if(!this.g.story)return;
    this.g.state=this.before;
    if(this.combat)this.choose(this.combat.kind,this.combat.variant);
    this.close();
  }
  show(tab){
    this.tab=tab;
    for(const k of ['foes','maps','world','edit'])active($('gm-'+k),tab===k);
    $('gm-bestiary').hidden=tab!=='foes';$('gm-atlas').hidden=tab!=='maps';
    this.editor.root.hidden=tab!=='edit';
    this.worldEditor.root.hidden=tab!=='world';
    document.querySelector('.gm-end span').textContent=tab==='world'?'第一册 · 初灯草甸':tab==='edit'?'独立方案 · 不影响正篇':'独立预览 · 不写入存档';
    if(tab==='world')return this.worldEditor.open();
    if(tab==='edit')this.editor.load(this.seed,this.page);
    else if(tab==='maps')this.selectPage(this.page,this.index);
    else this.choose(this.kind,this.variant);
  }
  setSeed(seed){
    this.seed=seed;this.selectPage(this.page,this.index);
  }
  selectPage(page,index=0){
    this.page=page;if(!page)this.all=false;
    $('gm-seed').value=this.seed;
    $('gm-page').value=page;
    for(const el of document.querySelectorAll('[data-page]'))active(el,+el.dataset.page===page);
    const land=this.land=makeLand(this.seed,page);
    if(!page)mountainPass(land);
    const scene=this.scene=sceneFor(land,page);
    $('gm-title').textContent=scene.name;
    $('gm-description').textContent=scene.description;
    $('gm-length').textContent=pad(scene.points.length);
    $('gm-story').textContent='体验任务'+(page>1?'  Lv.'+page:'')+'　→';
    $('gm-all').hidden=!page;
    $('gm-points').replaceChildren(...scene.points.map((p,i)=>{
      const item=document.createElement('button');
      item.innerHTML='<i>'+(i+1)+'</i><b>'+p.name+'</b>'+(p.count?'<small>'+(p.kind==='boss'?'首领':p.count+' 只')+'</small>':'');
      item.onclick=()=>this.selectPoint(i);
      return item;
    }));
    this.selectPoint(index);
  }
  selectPoint(index){
    this.index=index;
    const p=this.scene.points[index],list=$('gm-points');
    Array.from(list.children).forEach((el,i)=>active(el,i===index));
    const chosen=list.children[index];
    if(chosen.offsetTop<list.scrollTop||chosen.offsetTop+chosen.offsetHeight>list.scrollTop+list.clientHeight)
      list.scrollTop=chosen.offsetTop-list.clientHeight/2;
    $('gm-here').textContent=p.name;
    $('gm-detail').textContent=p.detail;
    if(chosen.offsetLeft<list.scrollLeft||chosen.offsetLeft+chosen.offsetWidth>list.scrollLeft+list.clientWidth)
      list.scrollLeft=chosen.offsetLeft-(list.clientWidth-chosen.offsetWidth)/2;
    this.chart();
  }
  chart(){
    const b=this.g.story;
    const player=b&&b.seed===this.seed&&!!b.page===!!this.page&&!this.combat?this.g.player:null;
    active($('gm-local'),!this.all);active($('gm-all'),this.all);
    const hits=drawChart(this.canvas,this.land,this.scene,{all:this.all,selected:this.index,player});
    this.hits=hits.points;this.pageHits=hits.pages;
  }
  zoom(on){
    this.zoomed=on;
    $('gm-sheet').classList.toggle('gm-large',on);
    $('gm-zoom').textContent=on?'收起大图':'放大查看';
    if(on){
      const pane=$('gm-viewport'),focus=this.hits[this.index];
      pane.scrollLeft=focus.x*this.canvas.clientWidth/this.canvas.width-pane.clientWidth/2;
      pane.scrollTop=focus.y*this.canvas.clientHeight/this.canvas.height-pane.clientHeight/2;
    }
  }
  choose(kind,variant='player'){
    this.kind=kind;
    const m=attacks[kind];
    for(const el of document.querySelectorAll('[data-mob]'))active(el,el.dataset.mob===kind);
    sprite($('gm-face'),kind);
    $('gm-name').textContent=m.name+' · '+m.attack;
    $('gm-role').textContent=(species[kind]?'第一册':'序章')+'　/　'+m.role;
    $('gm-stats').innerHTML=[['预警',m.wind+' 秒'],['起手距离',(m.reach??m.max)+' 步'],[m.interval?'间隔':'冷却',(m.interval??m.cooldown)+' 秒']].map(([a,b])=>'<span>'+a+'<b>'+b+'</b></span>').join('');
    $('gm-answer').textContent='应对　'+m.answer;
    $('gm-target').hidden=!m.structure;
    $('gm-objective').textContent=['silk','reed'].includes(kind)?'攻击灯柱':'攻击阿远';
    this.target(m.structure?variant:'player');
  }
  target(variant){
    this.variant=variant;
    for(const id of ['player','objective'])active($('gm-'+id),id===variant);
  }
  rate(speed){this.speed=speed;$('gm-speed').textContent=speed+'×';}
  pause(on){
    this.g.keys.clear();this.g.stick.release();
    this.g.state=on?'gm-still':'play';
    $('gm-pause').textContent=on?'继续':'暂停';
    $('atlas').focus({preventScroll:true});
  }
  playWorld(world,page){
    this.journey=new LanternCloud(this.g);
    this.journey.preview=JSON.parse(JSON.stringify(world));
    this.seed=world.seed;this.page=page;this.tab='world';
    this.enter('world');
  }
  prepareLand(land){applyRoute(land,this.planned);}
  enter(mode){
    if(this.g.cloud){
      const n=mode==='combat'?Number(!!species[this.kind]):mode==='route'?this.planned.page:this.page;
      return this.g.cloud.load(n,()=>this.enterLoaded(mode));
    }
    this.enterLoaded(mode);
  }
  enterLoaded(mode){
    const g=this.g,fast=this.combat&&mode==='combat'&&this.seed===g.story.seed&&!!species[this.kind]===!!g.story.page;
    this.mode=mode;this.sandbox=mode!=='story'&&mode!=='world';this.peaceful=mode==='combat'||mode==='roam';
    this.combat=null;this.run=null;
    if(mode==='route'){
      this.seed=this.planned.seed;this.page=this.planned.page;this.tab='edit';
    }
    if(mode!=='combat')this.rate(1);
    g.clearLater();g.keys.clear();g.stick.release();g.god=false;
    for(const id of ['upgrade','shop','pause','death','win','profile','banner','letter','hint'])$(id)?.classList.remove('on');
    $('profile').model=null;
    for(const id of ['lantern-talk','lantern-leaf','last-night','farewell-page','night-caption'])if($(id))$(id).hidden=true;
    $('night-caption')?.classList.remove('shadow-name');
    $('lantern-talk')?.classList.remove('scene','playable');
    $('trail-map')?.classList.remove('big');
    $('trail-map')?.setAttribute('aria-label','查看灯路图');
    document.body.classList.remove('cutting','picking');
    document.body.classList.toggle('gm-combat',mode==='combat');
    $('gm-fight').hidden=mode!=='combat';
    this.close();
    if(!g.story){g.state='title';g.start(0,true);}
    else{
      g.state='play';
      if(g.audio.actx?.state==='suspended')g.audio.actx.resume();
      this.prepare(g.story,fast);
    }
  }
  prepare(b,fast=false){
    const g=b.g,arena=this.mode==='combat';
    if(!fast){
      Object.assign(b,{seed:this.seed,build:{},gear:{},rewards:[],xp:0,art:false,explored:[],elapsed:0,resumeAt:0,introduced:false});
      Object.assign(g,{time:0,dayT:0,stateT:0,kills:0,delayedHp:0,hpHold:0,hurtFlash:0,healthFlash:0});
      g.rogue.gold=0;
      // 从后续页开始时补齐之前的灯器与基础等级。按正常游玩方式续页时不重复发放。
      if(!this.peaceful)for(let prev=1;prev<this.page;prev++){
        b.xp+=xpNeed(prev);
        const item=equipment[prev]?.[prev===6?1:0];
        if(item)b.gear[item.slot]={...item};
      }
      if(this.mode==='world')return this.journey.openPreview(b,this.page);
      b.enterLoaded(arena?Number(!!species[this.kind]):this.page);
    }
    if(arena){
      if(!fast)skipOpening(b);
      this.combat=new GMCombat(b,this.kind,this.variant);
      b.camera(0);
      $('gm-fighter').textContent=attacks[this.kind].name+' · '+attacks[this.kind].attack;
      this.combatStatus();
      this.pause(false);
    }else if(this.mode==='route'){
      this.run=new GMRouteRun(b,this.planned);
    }else enterPoint(b,this.scene,this.index,this.mode);
    g.updateHud();
  }
  combatStatus(){
    const label=$('gm-status'),status=this.combat.status,kill=$('gm-kill');
    if(label.textContent!==status)label.textContent=status;
    if(kill.disabled!==!!this.combat.enemy.dead)kill.disabled=!!this.combat.enemy.dead;
  }
  tick(b,dt){
    if(this.combat){
      this.combat.tick(dt);
      this.combatStatus();
    }else if(this.run)this.run.tick(dt);
    else roamTick(b,dt);
  }
}
