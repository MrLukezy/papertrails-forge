import {lanternPage} from './lantern-book.js';
import { BookScene } from './book-scene.js';
import { drawCover } from './cover.js';
import { ZONES } from './zones.js';
import { loadPage } from './bookmark.js';

const $=id=>document.getElementById(id);
function point(e,id){
  return e.changedTouches?e.changedTouches.find(t=>id===undefined||t.pointerId===id)
    :id===undefined||id===e.pointerId?e:null;
}

// 书页上的三维场景和角色共用游戏渲染器。两端复用同一组纸签及触控范围。
export function openBook(g){
  const native=window.__PT_MOBILE__,root=$('title'),cv=native?null:$('cover');
  const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const params=!native&&new URLSearchParams(location.search);
  const chapter=params&&params.get('chapter');
  const story=native?!!window.__PT_LANTERN__:chapter!=='2'&&!params.has('classic');
  const current=story?0:g.bookmark?.zoneIndex||0;
  const available=ZONES.map((_,i)=>i===0||i===current||!!loadPage(i));
  if(chapter==='2')available[1]=true;
  const m=root.model={
    current,available,index:current,rank:$('rank-title').textContent,
    story,saved:story&&lanternPage(),firstPage:chapter==='1',previewForest:chapter==='2',
    restored:Math.max(current,g.clearedFolds||0),
    reduced,shelf:false,destination:null,pad:null
  };
  const buttons={},webButtons=new Set();
  document.body.classList.add('in-book');
  let scene=new BookScene(g,m);
  let gesture=null,revision=0,spent=0,quiet=0;
  const keys=new Set();
  const on=(id,f)=>{
    const button=buttons[id]=$(id);
    if(f)button.addEventListener('click',()=>{if(g.state==='title')f();});
  };
  function paint(){
    if(g.state!=='title')return;
    quiet=0;
    if(native){
      root.style.setProperty('--page',String(++revision));return;
    }
    const w=window.innerWidth,h=window.innerHeight;
    const d=Math.min(window.devicePixelRatio||1,2,2400/Math.max(w,h));
    if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){
      cv.width=Math.round(w*d);cv.height=Math.round(h*d);
    }
    const ctx=cv.getContext('2d');
    ctx.setTransform(cv.width/w,0,0,cv.height/h,0,0);
    const safe=getComputedStyle(root);
    const active=new Set();
    drawCover(ctx,w,h,parseFloat(safe.paddingTop)||0,parseFloat(safe.paddingBottom)||0,m,(id,x,y,width,height,name)=>{
      const el=buttons[id];
      active.add(el);
      if(el.textContent!==name)el.textContent=name;
      Object.assign(el.style,{display:'block',left:x+'px',top:y+'px',width:width+'px',height:height+'px'});
    });
    for(const el of webButtons)if(!active.has(el))el.style.display='none';
    webButtons.clear();
    active.forEach(el=>webButtons.add(el));
  }
  function stop(){
    gesture=null;m.pad=null;keys.clear();scene?.stop();
  }
  function go(i){
    if(!ZONES[i]||!scene)return;
    stop();m.shelf=false;
    g.ensureAudio();if(i===m.index||reduced)g.sfx('paper');
    scene.go(i);m.near=false;paint();
  }
  function shelf(on){
    stop();m.shelf=on;paint();
    if(!native)buttons[on?'shelf-close':'shelf'].focus({preventScroll:true});
  }
  function enter(){
    if(m.shelf||g.state!=='title'||!m.near)return;
    if(!available[m.index]){go(current);return;}
    const i=m.index;
    if(!i){g.start(0,m.story);return;}
    if(i===1 && m.previewForest){
      g.previewForest=true;
      g.reducedMotion=reduced;g.ensureAudio();
      g.start(1);
      g.rogue.startForestPreview();
      return;
    }
    const data=i===current?g.bookmark:loadPage(i);
    if(!data){available[i]=false;paint();return;}
    g.resumeBook(data);
  }
  if(story)on('prologue-btn',()=>{
    if(!m.shelf&&m.near&&!m.index&&m.saved){g.revisit=true;g.start(0,true);}
  });
  on('start-btn',enter);on('continue-btn',enter);on('to-bookmark',()=>go(current));
  on('rank-title');buttons['rank-title'].addEventListener('click',stop);
  on('shelf',()=>shelf(true));on('shelf-close',()=>shelf(false));
  for(let i=0;i<ZONES.length;i++){
    const id='page-'+i;
    if(!native){
      const b=document.createElement('button');b.id=id;b.type='button';root.appendChild(b);
    }
    on(id,()=>go(i));
  }
  if(current)$('continue-btn').classList.add('on');
  root.addEventListener('pointerdown',e=>{
    if(g.state!=='title'||gesture||m.shelf||(!native && e.target!==cv))return;
    const p=point(e);if(!p)return;
    g.ensureAudio();stop();quiet=0;
    gesture={id:p.pointerId,x:p.clientX,y:p.clientY,dx:0,dy:0};
    if(!native)cv.setPointerCapture?.(p.pointerId);
  });
  window.addEventListener('pointermove',e=>{
    if(!gesture||g.state!=='title')return;
    const p=point(e,gesture.id);if(!p)return;
    const dx=p.clientX-gesture.x,dy=p.clientY-gesture.y;
    const len=Math.hypot(dx,dy);
    if(!m.pad&&len<7)return;
    const k=Math.min(1,39/Math.max(1,len));
    gesture.dx=dx*k;gesture.dy=dy*k;m.pad=gesture;paint();
  });
  function release(e,cancel){
    if(!gesture||!scene)return;
    const p=point(e,gesture.id);if(!p)return;
    if(!cancel&&!m.pad&&g.state==='title')scene.tap(p.clientX,p.clientY);
    gesture=null;m.pad=null;paint();
  }
  window.addEventListener('pointerup',e=>release(e,false));
  window.addEventListener('pointercancel',e=>release(e,true));
  window.addEventListener('resize',()=>{scene?.resize();paint();});
  window.addEventListener('pageshow',paint);
  window.addEventListener('pagehide',stop);
  window.addEventListener('blur',()=>{if(scene){stop();paint();}});
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  paint();
  return {
    get index(){return m.index;},
    get near(){return m.near;},
    refresh:paint,
    key(e,k){
      if(k==='escape'&&m.shelf){shelf(false);return;}
      if(m.shelf)return;
      if(k==='e'||((k==='enter'||k===' ')&&e.target?.tagName!=='BUTTON')){
        e.preventDefault();if(m.near)enter();else go(m.index);
      }
      if(['arrowright','arrowleft','arrowup','arrowdown','w','a','s','d'].includes(k)){
        e.preventDefault();g.ensureAudio();keys.add(k);quiet=0;
      }
    },
    tick(dt,force){
      if(!scene)return;
      const active=m.pad||keys.size||scene.goal;
      if(active)quiet=0;else quiet+=dt;
      spent+=dt;
      const fps=m.shelf?0:quiet>1.5?(reduced?0:8):(window.__PT_LOW_END__?30:60);
      if(!force&&(!fps||spent<.94/fps))return;
      const secs=Math.min(spent,.09);spent=0;
      const held=(a,b)=>Number(keys.has(a)||keys.has(b));
      const x=m.pad?m.pad.dx/39:held('d','arrowright')-held('a','arrowleft');
      const z=m.pad?m.pad.dy/39:held('s','arrowdown')-held('w','arrowup');
      if(!m.shelf&&scene.update(secs,x,z))paint();
      scene.draw();
    },
    close(){
      // 图集的所有权转给第一折，避免进场时再次绘制和上传。
      const atlas={tex:scene.mats.card.map,uv:scene.uv};
      stop();scene.dispose();scene=null;
      document.body.classList.remove('in-book');
      if(cv)setTimeout(()=>{cv.width=cv.height=1;},220);
      return atlas;
    }
  };
}
