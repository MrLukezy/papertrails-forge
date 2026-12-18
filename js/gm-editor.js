import {chapters} from './lantern-story.js';
import {makeLand} from './lantern-land.js';
import {mountainPass} from './lantern-mountain.js';
import {sceneFor} from './gm-scenes.js';
import {drawEditor} from './gm-chart.js';
import {pointProblem,snapPoint} from './gm-route-land.js';
import {roleNames,roster,bossFor,slot,clone,total,freshPoint,fromScene,readPlan,savedSlots,validKey,maxPoints,maxMobs} from './gm-route-data.js';
import {editorStyle} from './gm-editor-style.js';
import {CloudEditor} from './gm-cloud-editor.js';

const $=id=>document.getElementById('re-'+id);
const button=(id,label,tip='')=>'<button type="button" id="re-'+id+'" title="'+tip+'">'+label+'</button>';
const chapter=n=>(n?String(n).padStart(2,'0'):'序')+' · '+chapters[n][0];
const modes=Object.entries(roleNames).map(([k,name])=>'<button data-kind="'+k+'">'+name+'</button>').join('');
const layout=`
  <div class="re-head">
    <select id="re-page" aria-label="编辑场景">${chapters.map((_,i)=>'<option value="'+i+'">'+chapter(i)+'</option>').join('')}</select>
    <span id="re-seed"></span>
    <select id="re-library" aria-label="打开保存的方案"></select>
    <div class="re-files">
      ${button('import','导入','从 JSON 载入为草稿')}${button('export','导出','导出 JSON 方案')}${button('png','存图','保存路线设计图为 PNG')}
      <input id="re-file" type="file" accept=".json,application/json" hidden>
    </div>
  </div>
  <aside class="re-itinerary">
    <div class="gm-label">路线顺序 <small id="re-count"></small></div>
    <div id="re-list"></div>
    <div class="re-manage">${button('clear','清空重画','仅清空这条草稿，可撤销')}${button('restore','原始路线','还原本页的初始点位，可撤销')}</div>
  </aside>
  <div class="re-paper">
    <div class="re-draw">
      <div>${button('append','连线','点地图空白处，在末尾追加')}${button('insert','插点','把新点插在选中点之后')}</div>
      <div>${button('undo','撤销','Ctrl + Z')}${button('redo','重做','Ctrl + Y')}</div>
      <div>${button('minus','－','缩小')}${button('fit','全图','回到全图')}${button('plus','＋','以选中点为中心放大')}</div>
    </div>
    <div class="re-view"><canvas id="re-chart" width="1200" height="900" aria-label="点击连线，选择并拖动路点"></canvas></div>
    <div class="re-info"><span id="re-hint" role="status"></span><span id="re-xy"></span></div>
  </div>
  <aside class="re-inspector">
    <div id="re-empty">点击地图放下起点<br>再点一次，连成第一段路。</div>
    <div id="re-properties">
      <div class="re-line">
        <b id="re-number"></b><input id="re-name" aria-label="点名" maxlength="18" autocomplete="off">
        ${button('up','↑','上移')}${button('down','↓','下移')}${button('remove','删除','删除选中点')}
      </div>
      <div class="re-position"><label>X <input id="re-x" aria-label="X 坐标" type="number" step="any"></label><label>Z <input id="re-z" aria-label="Z 坐标" type="number" step="any"></label></div>
      <div id="re-roles">${modes}</div>
      <div id="re-explain"></div>
      <label id="re-range">领地半径<input id="re-radius" type="range" min="5" max="20" step="1"><span id="re-size"></span></label>
      <div id="re-spawns">
        <div class="gm-label"><span id="re-army"></span><small id="re-total"></small></div>
        <div id="re-mobs"></div>
      </div>
    </div>
  </aside>
  <div class="re-footer">
    <div class="re-state"><b id="re-state"></b><span id="re-summary"></span></div>
    <div class="re-submit">${button('save','保存方案')}${button('whole','转入整册')}<button class="gm-go" id="re-run" title="从首点开始试玩当前草稿">试玩路线　→</button></div>
  </div>`;

function terrain(seed,page){
  const land=makeLand(seed,page);
  if(!page)mountainPass(land);
  return land;
}

function download(url,name){
  const a=document.createElement('a');
  a.href=url;a.download=name;a.click();
}

export class RouteEditor {
  constructor(gm,sprite){
    this.gm=gm;this.sprite=sprite;this.drafts=new Map();
    const style=document.createElement('style');style.textContent=editorStyle;
    document.head.append(style);
    const root=this.root=document.createElement('div');
    root.id='gm-editor';root.innerHTML=layout;root.hidden=true;
    document.querySelector('.gm-shell').append(root);
    this.canvas=$('chart');this.bind();this.bindMap();
    if(window.__PAPERDESIGN__===true)this.cloud=new CloudEditor(this,terrain,chapter);
  }
  get plan(){return this.draft.plan;}
  get selected(){return this.draft.selected;}
  get point(){return this.plan.points[this.selected];}
  load(seed,page){
    if(this.cloud)return this.cloud.load(seed,page);
    const gm=this.gm,key=slot(seed,page);
    const land=terrain(seed,page),original=fromScene(seed,sceneFor(land,page));
    let error='';
    if(!this.drafts.has(key)){
      let saved=null;
      try{
        const data=localStorage.getItem(key);
        if(data)saved=readPlan(JSON.parse(data),land);
      }catch{error='本地方案读取失败，可使用导入恢复';}
      const plan=saved||clone(original);
      this.drafts.set(key,{plan,selected:Math.min(gm.page===page?gm.index:0,plan.points.length-1),past:[],future:[],
        saved:!!saved,baseline:JSON.stringify(plan)});
    }
    this.install(land,original,this.drafts.get(key),error);
  }
  install(land,original,draft,error=''){
    const {seed,page}=draft.plan,gm=this.gm;
    gm.seed=seed;
    if(gm.page!==page){gm.page=page;gm.index=0;}
    this.land=land;this.original=original;this.draft=draft;
    this.insert=false;this.zoom=1;this.center=null;this.drag=null;
    $('whole').hidden=!page||!gm.worldEditor;
    $('page').value=page;$('seed').textContent='种子 '+seed;
    this.mobFields(page);this.library();this.refresh(error,!!error);
  }
  library(){
    if(this.cloud)return this.cloud.library();
    const menu=$('library'),items=new Map();
    for(const {seed,page} of savedSlots())items.set(slot(seed,page),{seed,page});
    for(const [key,d] of this.drafts){
      if(JSON.stringify(d.plan)!==d.baseline)items.set(key,{...d.plan,dirty:true});
    }
    menu.replaceChildren(new Option('我的方案 · '+items.size,''));
    for(const {seed,page,dirty} of items.values())
      menu.add(new Option((dirty?'草稿 · ':'')+chapter(page)+' / '+seed,seed+'-'+page));
  }
  snapshot(){return {plan:clone(this.plan),selected:this.selected};}
  change(fn,message=''){
    const d=this.draft,last=this.snapshot();
    fn();
    if(JSON.stringify(last.plan)!==JSON.stringify(this.plan)){
      d.past.push(last);if(d.past.length>60)d.past.shift();
      d.future.length=0;
    }
    this.refresh(message);
  }
  undo(redo=false){
    const d=this.draft,[src,dest]=redo?[d.future,d.past]:[d.past,d.future];
    if(!src.length)return;
    dest.push(this.snapshot());Object.assign(d,src.pop());
    this.insert=false;this.refresh();
  }
  key(e,k){
    if(this.cloud?.key(e,k))return true;
    if(!this.draft||this.cloud?.busy)return false;
    if((e.ctrlKey||e.metaKey)&&k==='s'){e.target.blur?.();this.save();return true;}
    if(e.target.tagName==='INPUT'){
      if(k==='enter'){e.target.blur();return true;}
      return false;
    }
    if((e.ctrlKey||e.metaKey)&&(k==='z'||k==='y')){this.undo(k==='y'||e.shiftKey);return true;}
    if(k==='delete'&&this.point){this.remove();return true;}
    if(k==='escape'&&this.insert){this.insert=false;this.refresh();return true;}
    return false;
  }
  hint(text='',bad=false){
    $('hint').classList.toggle('re-error',bad);
    $('hint').textContent=text||(this.insert?'下一点插在第 '+(this.selected+1)+' 点后':this.plan.points.length?
      '点空白续画，拖动编号移点，放大后可拖图':'在图上点两下，画出第一段路');
  }
  verified(){
    try{return readPlan(this.plan,this.land);}
    catch(e){this.hint(e.message,true);return null;}
  }
  save(){
    if(this.cloud)return this.cloud.save();
    const plan=this.verified();if(!plan)return;
    const data=JSON.stringify(plan);
    try{localStorage.setItem(slot(plan.seed,plan.page),data);}
    catch{return this.hint('浏览器无法保存，请点「导出」保存文件',true);}
    Object.assign(this.draft,{plan,saved:true,baseline:data});
    this.library();this.refresh('已保存，可在「我的方案」中重新打开');
  }
  async import(file){
    if(!file)return;
    try{
      if(file.size>256*1024)throw Error('文件过大');
      const value=JSON.parse(await file.text());
      if(!validKey(value))throw Error('不是可读取的路线方案');
      const {seed,page}=value,plan=readPlan(value,terrain(seed,page));
      if(this.cloud)return this.cloud.load(seed,page,{imported:plan});
      this.load(seed,page);
      this.change(()=>{this.draft.plan=plan;this.draft.selected=0;},'方案已导入，可撤销。点保存才会写入本地');
      this.library();
    }catch(e){this.hint('导入失败 · '+e.message,true);}
  }
  bind(){
    const on=(id,fn)=>$(id).onclick=fn;
    $('page').onchange=e=>this.load(this.gm.seed,+e.target.value);
    $('library').onchange=e=>{
      if(!e.target.value)return;
      const [seed,page]=e.target.value.split('-').map(Number);
      if(this.cloud)this.cloud.load(seed,page,{reload:true});
      else this.load(seed,page);
    };
    on('import',()=>$('file').click());
    $('file').onchange=e=>{this.import(e.target.files[0]);e.target.value='';};
    on('export',()=>{
      const plan=this.verified();
      if(!plan)return;
      const data=new Blob([JSON.stringify(plan,null,2)],{type:'application/json'});
      const url=URL.createObjectURL(data);
      download(url,'拾灯记-'+chapters[plan.page][0]+'-'+plan.seed+'.json');
      setTimeout(()=>URL.revokeObjectURL(url),2000);
    });
    on('png',()=>{
      const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=900;
      drawEditor(canvas,this.land,this.plan,{selected:-1});
      download(canvas.toDataURL(),'拾灯记-自绘-'+chapters[this.plan.page][0]+'-'+this.plan.seed+'.png');
    });
    on('append',()=>{this.insert=false;this.refresh();});
    on('insert',()=>{this.insert=!this.insert;this.refresh();});
    on('fit',()=>{this.zoom=1;this.center=null;this.draw();});
    on('plus',()=>this.scale(1.5));on('minus',()=>this.scale(1/1.5));
    on('redo',()=>this.undo(true));on('undo',()=>this.undo());
    on('restore',()=>this.replace(clone(this.original.points)));
    on('clear',()=>this.replace([]));
    on('up',()=>this.swap(-1));on('down',()=>this.swap(1));
    on('remove',()=>this.remove());
    on('save',()=>this.save());
    on('whole',()=>{
      const plan=this.verified();
      if(plan&&plan.page)this.gm.worldEditor?.importPage(clone(plan));
    });
    on('run',()=>{
      const plan=this.verified();if(!plan)return;
      this.gm.planned=plan;this.gm.enter('route');
    });
    $('name').onchange=e=>this.change(()=>{this.point.name=e.target.value.trim()||this.point.name;});
    for(const axis of ['x','z'])$(axis).onchange=e=>{
      const n=e.target.valueAsNumber,p={...this.point,[axis]:n},problem=pointProblem(this.land,p);
      if(problem){this.refresh(problem,true);return;}
      this.change(()=>this.point[axis]=n);
    };
    $('radius').oninput=e=>{
      $('size').textContent=e.target.value+' 步';
      this.draw(this.plan.points.map((p,i)=>this.selected===i?{...p,radius:+e.target.value}:p));
    };
    $('radius').onchange=e=>this.change(()=>this.point.radius=+e.target.value);
    for(const el of $('roles').children)el.onclick=()=>this.setRole(el.dataset.kind);
  }
  replace(points){
    this.insert=false;this.zoom=1;this.center=null;
    this.change(()=>{this.plan.points=points;this.draft.selected=points.length?0:-1;});
  }
  remove(){
    if(!this.point)return;
    this.change(()=>{
      this.plan.points.splice(this.selected,1);
      this.draft.selected=Math.min(this.selected,this.plan.points.length-1);
      if(!this.point)this.insert=false;
    });
  }
  swap(dir){
    const pts=this.plan.points,i=this.selected;
    if(!pts[i+dir])return;
    this.change(()=>{[pts[i],pts[i+dir]]=[pts[i+dir],pts[i]];this.draft.selected+=dir;});
  }
  setRole(kind){
    const p=this.point;
    if(!p||p.kind===kind)return;
    const problem=pointProblem(this.land,{...p,kind});
    if(problem)return this.hint(problem,true);
    this.change(()=>{
      p.kind=kind;p.boss=kind==='territory'||kind==='boss'?bossFor(this.plan.page):'';
      if(kind==='path')p.mobs=[];
      if(kind==='ambush'&&!p.mobs.length)p.mobs.push({type:this.plan.page?'cap':'slime',count:1});
    });
  }
  setCount(type,n){
    const p=this.point;
    if(!p||p.kind==='path')return;
    const count=p.mobs.find(m=>m.type===type);
    if(!Number.isInteger(n)||n<0||n+total(p)-(count?.count||0)>maxMobs)
      return this.refresh('数量需为非负整数，每点最多 '+maxMobs+' 只小怪',true);
    this.change(()=>{
      if(n===0)p.mobs=p.mobs.filter(m=>m.type!==type);
      else if(count)count.count=n;
      else p.mobs.push({type,count:n});
    });
  }
  mobFields(page){
    const list=$('mobs');
    list.replaceChildren();
    for(const [type,def] of Object.entries(roster(page))){
      const row=document.createElement('div');
      row.dataset.type=type;
      row.innerHTML='<canvas width="74" height="70"></canvas><span></span><button>−</button><input type="number" min="0" max="100" inputmode="numeric"><button>＋</button>';
      row.querySelector('span').textContent=def.name;
      const preview=()=>this.sprite(row.firstElementChild,type);
      preview();
      if(document.readyState!=='complete')window.addEventListener('load',preview,{once:true});
      const input=row.querySelector('input'),[minus,plus]=row.querySelectorAll('button');
      input.setAttribute('aria-label',def.name+'数量');
      minus.setAttribute('aria-label','减少'+def.name);plus.setAttribute('aria-label','增加'+def.name);
      input.onchange=()=>this.setCount(type,input.valueAsNumber);
      minus.onclick=()=>this.setCount(type,+input.value-1);
      plus.onclick=()=>this.setCount(type,+input.value+1);
      list.append(row);
    }
  }
  select(i,focus=false){
    this.draft.selected=i;
    if(focus&&this.zoom>1)this.center={x:this.point.x,z:this.point.z};
    if(this.point)$('properties').parentElement.scrollTop=0;
    this.refresh();
  }
  refresh(msg='',bad=false){
    const {points,page}=this.plan,p=this.point;
    const list=$('list');
    list.replaceChildren(...points.map((o,i)=>{
      const b=document.createElement('button');
      b.className='re-'+o.kind;
      b.setAttribute('aria-pressed',String(i===this.selected));
      b.innerHTML='<i>'+(i+1)+'</i><span></span><small></small>';
      b.querySelector('span').textContent=o.name;
      b.querySelector('small').textContent=o.kind==='path'?(i===0?'起点':i+1===points.length?'终点':''):o.kind==='ambush'?total(o)+' 只':roleNames[o.kind];
      b.onclick=()=>this.select(i,true);
      return b;
    }));
    const item=list.children[this.selected];
    if(item){
      if(item.offsetTop<list.scrollTop||item.offsetTop+item.offsetHeight>list.scrollTop+list.clientHeight)
        list.scrollTop=item.offsetTop-(list.clientHeight-item.offsetHeight)/2;
      if(item.offsetLeft<list.scrollLeft||item.offsetLeft+item.offsetWidth>list.scrollLeft+list.clientWidth)
        list.scrollLeft=item.offsetLeft-(list.clientWidth-item.offsetWidth)/2;
    }
    $('properties').hidden=!p;$('empty').hidden=!!p;
    $('undo').disabled=!this.draft.past.length;$('redo').disabled=!this.draft.future.length;
    $('insert').disabled=!p;$('clear').disabled=!points.length;
    $('append').setAttribute('aria-pressed',String(!this.insert));$('insert').setAttribute('aria-pressed',String(this.insert));
    $('count').textContent=points.length+' 点';
    const count=points.reduce((n,o)=>n+total(o),0),bosses=points.filter(o=>o.boss).length;
    $('summary').textContent=points.length+' 点 · '+count+' 小怪 · '+bosses+' 首领';
    const dirty=JSON.stringify(this.plan)!==this.draft.baseline;
    $('state').textContent=dirty?'● 未保存':this.draft.saved?'已保存':'原始路线';
    $('state').classList.toggle('re-dirty',dirty);
    this.cloud?.status();
    if(p){
      $('name').value=p.name;$('number').textContent=this.selected+1;
      $('up').disabled=this.selected===0;$('down').disabled=this.selected===points.length-1;
      $('x').value=+p.x.toFixed(2);$('z').value=+p.z.toFixed(2);
      for(const el of $('roles').children)el.setAttribute('aria-pressed',String(el.dataset.kind===p.kind));
      const title=page?'街灯兽':'夜市长影';
      $('explain').textContent={
        path:this.land.safe(p.x,p.z)?'安全区内仅可通行。将点移到野外可以布置伏击。':'只指引方向，不刷怪。选择伏击或首领可配置怪群。',
        ambush:'靠近时预警，分队入场。清场后继续前进。',
        boss:title+' · 清场后继续，可另配随从。',
        territory:title+' · 进入领地触发，离开范围后归巢。'
      }[p.kind];
      $('range').hidden=p.kind!=='territory';$('radius').value=p.radius;$('size').textContent=p.radius+' 步';
      $('spawns').hidden=p.kind==='path';$('army').textContent=p.boss?'首领随从':'来敌编排';
      $('total').textContent=total(p)+' / '+maxMobs;
      for(const row of $('mobs').children){
        const m=p.mobs.find(m=>m.type===row.dataset.type);
        row.querySelector('input').value=m?.count||0;
        row.classList.toggle('re-present',!!m);
        row.querySelector('button').disabled=!m;
        row.lastElementChild.disabled=total(p)>=maxMobs;
      }
    }
    if(!msg&&p?.kind==='ambush'&&!p.mobs.length){msg='请添加小怪，或将伏击改为路点';bad=true;}
    this.hint(msg,bad);this.draw();
  }
  scale(factor,pos=this.point){
    this.zoom=Math.max(1,Math.min(5,this.zoom*factor));
    this.center=this.zoom===1?null:pos?{x:pos.x,z:pos.z}:this.center;
    this.draw();
  }
  draw(points=this.plan.points,hover){
    $('fit').textContent=this.zoom===1?'全图':+this.zoom.toFixed(1)+'×';
    $('minus').disabled=this.zoom===1;$('plus').disabled=this.zoom===5;
    const g=this.gm.g,b=g.story;
    const player=b&&b.seed===this.plan.seed&&!!b.page===!!this.plan.page&&!this.gm.combat?g.player:null;
    this.view=drawEditor(this.canvas,this.land,{...this.plan,points},{selected:this.selected,zoom:this.zoom,center:this.center,
      player,hover,hoverFrom:this.insert?this.selected:points.length-1});
  }
  bindMap(){
    const c=this.canvas;
    const pos=e=>{
      const r=c.getBoundingClientRect();
      return {x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height};
    };
    const rounded=p=>snapPoint(this.land,{x:Math.round(p.x*10)/10,z:Math.round(p.z*10)/10});
    c.onwheel=e=>{
      e.preventDefault();
      const q=pos(e),v=this.view,a=v.world(q);
      const next=Math.min(5,Math.max(1,this.zoom*(e.deltaY<0?1.25:.8)));
      const k=1-this.zoom/next;
      const focus={x:v.center.x+k*(a.x-v.center.x),z:v.center.z+k*(a.z-v.center.z)};
      this.scale(next/this.zoom,this.view.inside(q)?focus:v.center);
    };
    c.onpointerdown=e=>{
      if(this.drag||e.button!==0)return;
      document.activeElement?.blur();
      const q=pos(e),hit=this.view.hit(q,!e.shiftKey&&!this.insert),start=this.view.world(q);
      c.setPointerCapture(e.pointerId);
      this.drag={id:e.pointerId,q,start,index:hit?.index,center:this.view.center,view:this.view,x:e.clientX,y:e.clientY};
      if(hit)this.select(hit.index);
    };
    c.onpointermove=e=>{
      const q=pos(e),d=this.drag;
      if(d&&e.pointerId!==d.id)return;
      const cursor=(d?.view||this.view).world(q);
      $('xy').textContent='X '+cursor.x.toFixed(1)+'　Z '+cursor.z.toFixed(1);
      if(d){
        if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<5)return;
        d.moved=true;
        const dx=cursor.x-d.start.x,dz=cursor.z-d.start.z;
        if(d.index!==undefined){
          const p=this.plan.points[d.index];
          d.next=rounded({x:p.x+dx,z:p.z+dz});
          const problem=pointProblem(this.land,{...p,...d.next});
          this.hint(problem||'松开以放置 · X '+d.next.x.toFixed(1)+'　Z '+d.next.z.toFixed(1),!!problem);
          this.draw(this.plan.points.map((o,i)=>i===d.index?{...o,...d.next}:o));
        }else if(this.zoom>1){
          this.center=snapPoint(this.land,{x:d.center.x-dx,z:d.center.z-dz});
          this.draw();
        }
      }else{
        const hit=this.view.hit(q,!e.shiftKey&&!this.insert),inside=this.view.inside(q);
        c.style.cursor=hit?'grab':inside?'crosshair':'default';
        this.draw(this.plan.points,!hit&&inside?rounded(cursor):null);
      }
    };
    c.onpointerup=e=>{
      const d=this.drag;if(!d||e.pointerId!==d.id)return;
      this.drag=null;
      if(d.next){
        const problem=pointProblem(this.land,{...this.point,...d.next});
        if(problem)this.refresh(problem,true);
        else this.change(()=>Object.assign(this.point,d.next));
      }else if(!d.moved&&d.index===undefined){
        if(!d.view.inside(d.q))return this.hint('请点击地图上的可行走区域',true);
        if(this.plan.points.length>=maxPoints)return this.hint('每条路线最多 '+maxPoints+' 个点',true);
        const at=rounded(d.start),pts=this.plan.points;
        const i=this.insert?this.selected+1:pts.length;
        const p=freshPoint(at,pts.length?'路点 '+(pts.length+1):'起点');
        const problem=pointProblem(this.land,p);
        if(problem)return this.hint(problem,true);
        this.change(()=>{pts.splice(i,0,p);this.draft.selected=i;this.insert=false;});
      }
    };
    c.onpointercancel=()=>{this.drag=null;this.refresh();};
    c.onpointerleave=()=>{if(this.draft&&!this.drag){$('xy').textContent='';this.draw();}};
  }
}
