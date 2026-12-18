import {chapters} from './lantern-story.js';
import {makeLand} from './lantern-land.js';
import {clone,readPlan,roleNames,roster,total,freshPoint,maxMobs,maxPoints} from './gm-route-data.js';
import {pointProblem} from './gm-route-land.js';
import {newWorld,readWorld} from './world-plan.js';
import {WorldLayersEditor} from './world-layers-editor.js';
import {WorldStore} from './gm-world-store.js';
import {WorldMap} from './gm-world-map.js';
import {worldStyle} from './gm-world-style.js';

const $=id=>document.getElementById('gw-'+id);
const btn=(id,title,tip='')=>'<button type="button" id="gw-'+id+'" title="'+tip+'">'+title+'</button>';
const zero=n=>String(n).padStart(2,'0');
const layout=`
  <div class="gw-top">
    <label>全册种子 <input id="gw-seed" inputmode="numeric" maxlength="10" aria-label="全册地图种子"></label>
    ${btn('switch','打开')}${btn('random','换图','换一个随机种子，打开另一册地图')}
    <label>昼夜 <select id="gw-time"><option value="auto">自然</option><option value="day">白天</option><option value="dusk">黄昏</option><option value="night">夜晚</option></select></label>
    <label>天气 <select id="gw-weather"><option value="auto">自然</option><option value="clear">晴天</option><option value="rain">细雨</option><option value="storm">暴雨</option></select></label>
    <select id="gw-library" aria-label="已保存的整册草稿"></select>
    ${btn('import','导入')}${btn('export','导出')}${btn('sign','管理登录')}
  </div>
  <aside class="gw-chapters">
    <div class="gm-label">初灯草甸 <small id="gw-custom"></small></div>
    <div id="gw-pages"></div>
    <select id="gw-page-picker" aria-label="切换主线章节"></select>
    <div class="gw-actions">${btn('undo','撤销','Ctrl + Z')}${btn('redo','重做','Ctrl + Y')}</div>
  </aside>
  <div class="gw-map">
    <div id="gw-tabs"></div>
    <div class="gw-view"><canvas width="1200" height="900" id="gw-chart" aria-label="第一册世界路线图"></canvas></div>
    <div class="gw-mapbar">
      ${btn('all','全册路线','显示其他九段旅程')}${btn('focus','定位')}${btn('minus','－')}${btn('fit','全图')}${btn('plus','＋')}
      <span id="gw-xy"></span>
    </div>
    <div id="gw-hint" role="status"></div>
  </div>
  <aside class="gw-right">
    <div id="gw-main">
      <div class="gw-sub"><b id="gw-page"></b>${btn('restore','还原本页')}</div>
      <div class="gw-actions">${btn('append','连线')}${btn('insert','插点')}${btn('clear','清空重画')}</div>
      <div id="gw-points"></div>
      <div id="gw-details">
        <div class="gw-actions"><input id="gw-name" aria-label="路点名称" maxlength="18" autocomplete="off">
        ${btn('up','↑','向前移动')}${btn('down','↓','向后移动')}${btn('remove','删除')}</div>
        <div class="gw-actions"><label>X <input id="gw-x" type="number" step="any"></label><label>Z <input id="gw-z" type="number" step="any"></label></div>
        <div id="gw-roles">${Object.entries(roleNames).map(([k,v])=>'<button data-role="'+k+'">'+v+'</button>').join('')}</div>
        <p id="gw-note"></p>
        <label id="gw-radius">领地半径 <input type="range" min="5" max="20" step="1"><span></span></label>
        <div id="gw-pack"><div class="gw-sub"><span id="gw-army"></span><span id="gw-count"></span></div><div id="gw-mobs"></div></div>
      </div>
    </div>
    <div id="gw-layers" hidden></div>
  </aside>
  <footer class="gw-footer">
    <div class="gw-meta"><b id="gw-state"></b><span id="gw-live" role="status"></span></div>
    <div class="gw-actions" id="gw-cloud">${btn('view','查看线上')}${btn('reload','重读')}${btn('reset','恢复正篇')}</div>
    <div class="gw-actions">${btn('save','保存整册')}${btn('publish','发布整册')}${btn('test','试玩本页')}<button class="gm-go" id="gw-start">从头试玩</button></div>
  </footer>
  <dialog id="gw-login" aria-label="管理登录">
    <b>云端设计 · 管理登录</b><p>口令仅在本次访问中使用。保存的草稿需单独发布才对玩家生效。</p>
    <input id="gw-secret" type="password" autocomplete="off" placeholder="管理口令" aria-label="管理口令" autofocus>
    <small id="gw-message" role="status"></small>
    <div class="gw-actions">${btn('cancel','取消')}${btn('confirm','登录')}</div>
  </dialog>
  <dialog id="gw-importer" aria-label="导入世界">
    <b>导入第一册</b><p>选择整册 JSON 打开整张地图，或将单页方案并入同一种子的世界。导入后可继续编辑。</p>
    <select id="gw-pagesaved" aria-label="读取已保存的单页草稿"></select>
    <div class="gw-actions">${btn('close','取消')}${btn('json','打开 JSON')}${btn('merge','导入单页')}</div>
    <input id="gw-file" type="file" accept=".json,application/json" hidden>
  </dialog>`;

export class WorldEditor{
  constructor(gm,sprite){
    this.gm=gm;this.sprite=sprite;
    const style=document.createElement('style');style.textContent=worldStyle;document.head.append(style);
    this.root=document.createElement('div');this.root.id='gm-world-pane';
    this.root.hidden=true;this.root.innerHTML=layout;
    document.querySelector('.gm-shell').append(this.root);
    this.canvas=$('chart');this.active='main';this.page=gm.page||1;
    this.selected=0;this.layers=new WorldLayersEditor(this,$('layers'));
    this.map=new WorldMap(this);this.store=new WorldStore(this,$);
    this.bind();
  }
  get plan(){return this.world.pages[this.page-1];}
  get point(){return this.plan.points[this.selected];}
  get firstLocked(){return this.page>1&&this.selected===0;}
  get dirty(){return !!this.world&&JSON.stringify(this.world)!==this.baseline;}
  open(){
    const imported=this.transfer;this.transfer=null;
    return this.store.open(imported);
  }
  importPage(plan){
    this.transfer=clone(plan);
    return this.gm.show('world');
  }
  install(world,saved,page=this.page){
    this.world=world;this.baseline=JSON.stringify(world);this.saved=saved;
    this.past=[];this.future=[];this.map.reset();
    this.page=page;this.selected=0;this.active='main';this.insert=false;
    this.land=makeLand(world.seed,page);
    this.template=newWorld(world.seed);
    this.layers.reset?.();
    $('seed').value=world.seed;
    this.refresh();
  }
  key(e,k){
    const dialog=this.root.querySelector('dialog[open]');
    if(dialog){
      if(k==='escape'){dialog.close();return true;}
      if(k==='enter'&&e.target===$('secret')){$('confirm').click();return true;}
      return k==='f8'||(e.ctrlKey||e.metaKey)&&k==='s';
    }
    if(!this.world||this.store.busy)return false;
    if((e.ctrlKey||e.metaKey)&&k==='s'){e.target.blur?.();this.store.save();return true;}
    if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)){
      if(k==='enter'&&e.target.tagName==='INPUT'){
        if(e.target===$('seed'))$('switch').click();else e.target.blur();
        return true;
      }
      return false;
    }
    if((e.ctrlKey||e.metaKey)&&(k==='z'||k==='y')){this.undo(k==='y'||e.shiftKey);return true;}
    if(k==='delete'&&this.active==='main'){this.remove();return true;}
    if(k==='escape'&&this.insert){this.insert=false;this.refresh();return true;}
    return false;
  }
  snapshot(){return {world:clone(this.world),page:this.page,selected:this.selected};}
  change(fn,message=''){
    const prev=this.snapshot();
    try{fn();}
    catch(e){this.world=prev.world;this.selected=prev.selected;this.refresh(e.message,true);return;}
    if(JSON.stringify(prev.world)!==JSON.stringify(this.world)){
      this.past.push(prev);if(this.past.length>40)this.past.shift();
      this.future.length=0;
    }
    this.refresh(message);
  }
  undo(redo){
    const [from,to]=redo?[this.future,this.past]:[this.past,this.future];
    if(!from.length)return;
    to.push(this.snapshot());Object.assign(this,from.pop());
    this.land.chapter(this.page);this.layers.reset?.();this.insert=false;
    this.refresh();
  }
  edit(fn,message='',force=false){
    this.change(()=>{
      const before=JSON.stringify(this.plan);
      fn();
      if(!force&&before===JSON.stringify(this.plan))return;
      if(!this.world.custom.includes(this.page))this.world.custom.push(this.page);
      this.world.custom.sort((a,b)=>a-b);
      this.syncEnd();
    },message);
  }
  syncEnd(){
    const next=this.world.pages[this.page],end=this.plan.points.at(-1);
    if(next&&end)Object.assign(next.points[0],{x:end.x,z:end.z});
  }
  merge(raw){
    const n=raw.page;
    if(!n||raw.seed!==this.world.seed)throw Error('仅能并入同种子的第一册方案');
    const plan=readPlan(raw,makeLand(raw.seed,n));
    if(n>1){
      const {x,z}=this.world.pages[n-2].points.at(-1),p=plan.points[0];
      if(x!==p.x||z!==p.z||p.kind!=='path')plan.points.unshift(freshPoint({x,z},'上段终点'));
    }
    if(plan.points.length>maxPoints)throw Error('含衔接点不能超过 '+maxPoints+' 个路点');
    this.selectPage(n);
    this.edit(()=>{this.world.pages[n-1]=plan;},'已并入第 '+n+' 页，可撤销。',true);
  }
  selectPage(page){
    this.page=page;this.land.chapter(page);this.active='main';
    this.selected=0;this.insert=false;
    if(this.map.zoom>1)this.map.center=this.point||null;
    this.refresh();
  }
  selectTab(key){
    this.active=key;this.insert=false;
    if(key!=='main')this.layers.select(key);
    this.refresh();
  }
  select(index){
    this.selected=index;
    if(this.map.zoom>1)this.map.center=this.point;
    this.refresh();
  }
  focus(point=this.active==='main'?this.point:this.layers.selected?.points[this.layers.pos]){
    if(!point)return;
    this.map.zoom=Math.max(this.map.zoom,2.3);this.map.center={x:point.x,z:point.z};this.draw();
  }
  move(index,at){
    if(!index&&this.page>1)return this.refresh('此点与上页终点相连，请在上一页调整。',true);
    const p=this.plan.points[index],issue=pointProblem(this.land,{...p,...at});
    if(issue)return this.refresh(issue,true);
    this.edit(()=>Object.assign(p,at));
  }
  add(at){
    const points=this.plan.points;
    if(points.length>=maxPoints)return this.hint('本页最多 '+maxPoints+' 个路点',true);
    const p=freshPoint(at,points.length?'路点 '+(points.length+1):'起点');
    const issue=pointProblem(this.land,p);
    if(issue)return this.hint(issue,true);
    this.edit(()=>{
      this.selected=this.insert?this.selected+1:points.length;
      points.splice(this.selected,0,p);this.insert=false;
    });
  }
  remove(){
    if(!this.point||this.firstLocked)return;
    this.edit(()=>{
      this.plan.points.splice(this.selected,1);
      this.selected=Math.min(this.selected,this.plan.points.length-1);
      this.insert=false;
    });
  }
  role(kind){
    const p=this.point;
    if(!p||p.kind===kind||this.firstLocked)return;
    const issue=pointProblem(this.land,{...p,kind});
    if(issue)return this.hint(issue,true);
    this.edit(()=>{
      p.kind=kind;p.boss=['boss','territory'].includes(kind)?'beast':'';
      if(kind==='path')p.mobs=[];
      if(kind==='ambush'&&!p.mobs.length)p.mobs=[{type:'cap',count:1}];
    });
  }
  count(type){return this.point.mobs.find(m=>m.type===type)?.count||0;}
  mob(type,count){
    const p=this.point;
    if(!Number.isInteger(count)||count<0||total(p)-this.count(type)+count>maxMobs)
      return this.refresh('每点可放至多 '+maxMobs+' 只小怪',true);
    this.edit(()=>{
      const found=p.mobs.find(m=>m.type===type);
      if(!count)p.mobs=p.mobs.filter(m=>m!==found);
      else if(found)found.count=count;
      else p.mobs.push({type,count});
    });
  }
  bind(){
    $('page-picker').onchange=e=>this.selectPage(+e.target.value);
    for(const [key,label] of [['main','主线'],...this.layers.tabs]){
      const b=document.createElement('button');b.textContent=label;b.dataset.tab=key;
      b.onclick=()=>this.selectTab(key);$('tabs').append(b);
    }
    for(const [type,def] of Object.entries(roster(1))){
      const row=document.createElement('div');row.dataset.unit=type;
      row.innerHTML='<canvas width="78" height="72"></canvas><span></span><button>−</button><input type="number" min="0" max="100"><button>＋</button>';
      row.children[1].textContent=def.name;row.title=def.attack+' · '+def.role;
      row.children[2].onclick=()=>this.mob(type,this.count(type)-1);
      row.children[4].onclick=()=>this.mob(type,this.count(type)+1);
      row.children[3].setAttribute('aria-label',def.name+'数量');
      row.children[3].onchange=e=>this.mob(type,e.target.valueAsNumber);
      $('mobs').append(row);
    }
    for(const b of $('roles').children)b.onclick=()=>this.role(b.dataset.role);
    for(const key of ['time','weather'])$(key).onchange=e=>this.change(()=>this.world[key]=e.target.value);
    $('undo').onclick=()=>this.undo();$('redo').onclick=()=>this.undo(true);
    $('append').onclick=()=>{this.insert=false;this.refresh();};
    $('insert').onclick=()=>{this.insert=true;this.refresh();};
    $('clear').onclick=()=>this.edit(()=>{
      this.plan.points.splice(this.page>1?1:0);
      this.selected=this.plan.points.length-1;this.insert=false;
    });
    $('restore').onclick=()=>this.change(()=>{
      const i=this.page-1,plan=clone(this.template.pages[i]);
      if(i){const {x,z}=this.plan.points[0];Object.assign(plan.points[0],{x,z});}
      this.world.pages[i]=plan;this.world.custom=this.world.custom.filter(n=>n!==this.page);
      this.syncEnd();this.selected=0;this.insert=false;
    },'本页已恢复正篇，其余页保留。');
    $('remove').onclick=()=>this.remove();
    for(const [id,d] of [['up',-1],['down',1]])$(id).onclick=()=>this.edit(()=>{
      const ps=this.plan.points,i=this.selected;
      [ps[i],ps[i+d]]=[ps[i+d],ps[i]];this.selected+=d;
    });
    $('name').onchange=e=>this.edit(()=>this.point.name=e.target.value.trim()||this.point.name);
    for(const key of ['x','z'])$(key).onchange=e=>this.move(this.selected,{[key]:e.target.valueAsNumber});
    const slider=$('radius').querySelector('input');
    slider.oninput=()=>$('radius').lastElementChild.textContent=slider.value+' 步';
    slider.onchange=()=>this.edit(()=>this.point.radius=+slider.value);
    $('all').onclick=()=>{this.map.all=!this.map.all;this.draw();};
    $('minus').onclick=()=>this.map.scale(.67);$('plus').onclick=()=>this.map.scale(1.5);
    $('fit').onclick=()=>{this.map.reset();this.draw();};
    $('focus').onclick=()=>this.focus();
    for(const id of ['test','start'])$(id).onclick=()=>{
      try{this.gm.playWorld(readWorld(this.world),id==='start'?1:this.page);}
      catch(e){this.hint(e.message,true);}
    };
  }
  hint(msg='',bad=false){
    $('hint').classList.toggle('gw-error',bad);$('hint').textContent=msg;
  }
  refresh(msg='',bad=false){
    const {world,plan,point:p}=this,main=this.active==='main';
    $('undo').disabled=!this.past.length;$('redo').disabled=!this.future.length;
    $('time').value=world.time;$('weather').value=world.weather;
    $('custom').textContent=world.custom.length+' 页自绘';
    $('page-picker').replaceChildren(...world.pages.map(({page})=>new Option(
      zero(page)+' · '+chapters[page][0]+(world.custom.includes(page)?' · 自绘':''),String(page))));
    $('page-picker').value=this.page;
    $('pages').replaceChildren(...world.pages.map((page,i)=>{
      const n=i+1,b=document.createElement('button');
      b.dataset.pageNo=n;b.setAttribute('aria-pressed',String(n===this.page));
      b.innerHTML='<i>'+zero(n)+'</i><span></span><small></small>';
      b.children[1].textContent=chapters[n][0];
      b.children[2].textContent=world.custom.includes(n)?'自绘':page.points.length+' 点';
      b.onclick=()=>this.selectPage(n);return b;
    }));
    const current=$('pages').children[this.page-1];
    if(current.offsetLeft<$('pages').scrollLeft||current.offsetLeft+current.offsetWidth>$('pages').clientWidth+$('pages').scrollLeft)
      $('pages').scrollLeft=current.offsetLeft;
    if(current.offsetTop<$('pages').scrollTop||current.offsetTop+current.offsetHeight>$('pages').clientHeight+$('pages').scrollTop)
      $('pages').scrollTop=current.offsetTop;
    for(const b of $('tabs').children)b.setAttribute('aria-pressed',String(b.dataset.tab===this.active));
    $('main').hidden=!main;$('layers').hidden=main;
    this.hint(main?'点空白处连线，拖动编号移点。点彩色章标切页。':'');
    if(main){
      $('page').textContent=zero(this.page)+' · '+chapters[this.page][0];
      $('restore').disabled=!world.custom.includes(this.page);
      $('insert').disabled=!p;
      $('append').setAttribute('aria-pressed',String(!this.insert));$('insert').setAttribute('aria-pressed',String(this.insert));
      $('details').hidden=!p;
      $('points').replaceChildren(...plan.points.map((pt,i)=>{
        const b=document.createElement('button');
        b.setAttribute('aria-pressed',String(i===this.selected));
        b.dataset.kindMain=pt.kind;b.textContent=(i+1)+' '+pt.name;
        b.onclick=()=>this.select(i);return b;
      }));
      const current=$('points').children[this.selected];
      if(current)$('points').scrollLeft=current.offsetLeft-8;
      if(p)this.inspect(p);
      if(plan.points.length<2)this.hint('每页至少两个点，请在地图上继续连线。',true);
      else if(this.insert)this.hint('下一点插在第 '+(this.selected+1)+' 点后面。');
    }else this.layers.render();
    if(msg)this.hint(msg,bad);
    this.store.status();this.draw();
  }
  inspect(p){
    const locked=this.firstLocked;
    $('name').value=p.name;
    $('up').disabled=this.selected<=(this.page>1?1:0);
    $('down').disabled=locked||this.selected>=this.plan.points.length-1;
    $('remove').disabled=locked;
    for(const key of ['x','z']){$(key).value=+p[key].toFixed(2);$(key).disabled=locked;}
    for(const b of $('roles').children){b.dataset.role===p.kind?b.setAttribute('aria-pressed','true'):b.removeAttribute('aria-pressed');b.disabled=locked;}
    $('note').textContent=locked?'与上页终点衔接，位置请在上页调整。':
      this.land.safe(p.x,p.z)?'安全区仅允许通行。':({
        path:'路点不刷怪。移动终点会同步下一页起点。',ambush:'靠近时预警，分队出场。清场后继续前进。',
        boss:'街灯兽 · 击败首领和全部随从后通过。',territory:'街灯兽 · 靠近领地触发，离开后归巢。'
      })[p.kind];
    $('radius').hidden=p.kind!=='territory';
    $('radius').querySelector('input').value=p.radius;$('radius').lastElementChild.textContent=p.radius+' 步';
    $('pack').hidden=p.kind==='path';
    if(p.kind==='path')return;
    $('army').textContent=p.boss?'首领随从':'伏击怪群';$('count').textContent=total(p)+' / '+maxMobs;
    for(const row of $('mobs').children){
      const type=row.dataset.unit,n=this.count(type);
      this.sprite(row.children[0],type);
      row.children[2].disabled=!n;row.children[3].value=n;row.children[4].disabled=total(p)>=maxMobs;
      row.classList.toggle('gw-present',n>0);
    }
    if(p.kind==='ambush'&&!p.mobs.length)this.hint('请至少添加一只小怪。',true);
  }
  draw(){
    $('focus').disabled=this.active==='main'?!this.point:!this.layers.selected;
    $('all').setAttribute('aria-pressed',String(this.map.all));
    $('minus').disabled=this.map.zoom<=1;$('plus').disabled=this.map.zoom>=8;
    $('fit').textContent=this.map.zoom>1?+this.map.zoom.toFixed(1)+'×':'全图';
    this.map.draw();
  }
}
