import {worldSession} from './gm-world-session.js';
import {installSettings} from './lantern-config.js';
import {sceneFor} from './gm-scenes.js';
import {clone,fromScene,readPlan,validKey} from './gm-route-data.js';

const $=id=>document.getElementById('re-'+id);
const bar=`
  <div class="re-cloud">
    <div id="re-live" aria-live="polite"></div>
    <button id="re-view" title="读取玩家当前使用的版本">查看线上</button>
    <button id="re-reload" title="重新读取当前种子的最新草稿及发布状态">重新读取</button>
    <button id="re-reset" hidden>恢复正篇</button>
    <button id="re-sign">管理登录</button>
  </div>
  <dialog id="re-login" aria-labelledby="re-login-title">
    <b id="re-login-title">云端设计 · 管理登录</b>
    <p>输入管理口令后可打开云端草稿。只有点「发布本关」才会修改玩家路线。</p>
    <input id="re-secret" aria-label="管理口令" type="password" autocomplete="off" placeholder="管理口令" autofocus>
    <small id="re-login-note" role="status"></small>
    <div><button id="re-cancel">取消</button><button id="re-enter" class="gm-go">登录</button></div>
  </dialog>`;

let serial=0;
const draftPath=(seed,page)=>'plans/'+seed+'/'+page;
const levelPath=page=>'levels/'+page;
const makeDraft=(plan,index)=>({
  plan,selected:Math.min(index,plan.points.length-1),past:[],future:[],
  saved:false,revision:0,baseline:JSON.stringify(plan)
});

// Only the active canvas and its undo history live in memory. Every open fetches
// the level again. Draft revisions and live revisions are independent.
export class CloudEditor {
  constructor(editor,terrain,chapter){
    this.editor=editor;this.terrain=terrain;this.chapter=chapter;
    this.autoSeed=new URLSearchParams(location.search).has('seed')?null:editor.gm.seed;
    this.plans=[];
    const {root}=editor;
    root.classList.add('re-online');
    root.querySelector('.re-head').insertAdjacentHTML('afterend',bar);
    $('save').insertAdjacentHTML('afterend','<button id="re-publish" hidden>发布本关</button>');
    $('save').textContent='保存草稿';
    $('run').textContent='试玩路线';
    $('publish').onclick=()=>this.publish('route');
    $('reset').onclick=()=>this.publish('story');
    $('reload').onclick=()=>this.retry?this.retry():this.reopen({reload:true});
    $('view').onclick=()=>this.reopen({live:true});
    $('sign').onclick=()=>{
      if(!worldSession.token)return this.prompt();
      if(!this.discard())return;
      worldSession.token='';this.plans=[];this.library();
      // Drop the private undo stack immediately, even if the next GET fails.
      if(editor.draft)editor.install(editor.land,editor.original,makeDraft(clone(editor.original),0));
      this.reopen({reload:true});
    };
    $('enter').onclick=()=>this.login();
    $('cancel').onclick=()=>$('login').close();
    $('login').onclose=()=>{this.loginAttempt?.abort();$('secret').value='';};
    window.addEventListener('beforeunload',e=>{
      if(this.dirty||this.writing){e.preventDefault();e.returnValue='';}
    });
  }
  get dirty(){
    const {draft}=this.editor;
    return draft&&JSON.stringify(draft.plan)!==draft.baseline;
  }
  discard(){
    return !this.dirty||confirm('当前路线有未保存的修改。要放弃修改并继续吗？');
  }
  key(e,k){
    if(!$('login').open)return false;
    if(k==='enter'){
      if(e.target===$('cancel'))$('login').close();
      else if(!e.isComposing&&!e.repeat)this.login();
      return true;
    }
    if(k==='escape')$('login').close();
    if(k==='delete')return e.target!==$('secret');
    return k==='escape'||k==='f8'||(e.ctrlKey||e.metaKey)&&k==='s';
  }
  prompt(){
    $('login-note').textContent='口令仅用于本次访问，刷新后需重新登录。';
    $('login').showModal();
  }
  async login(){
    if(this.busy||$('enter').disabled)return;
    if(!window.isSecureContext){
      $('login-note').textContent='请使用 HTTPS 打开管理站点。';return;
    }
    const token=$('secret').value.trim();
    $('secret').value='';
    if(!token){$('login-note').textContent='请输入管理口令';return;}
    $('login-note').textContent='正在核对口令…';
    $('enter').disabled=true;
    const attempt=this.loginAttempt=new AbortController();
    const timeout=setTimeout(()=>attempt.abort(),10000);
    try{
      const data=await this.request('plans',null,token,attempt.signal);
      if(!$('login').open)return;
      if(!Array.isArray(data.plans))throw Error('草稿目录不可用');
      worldSession.token=token;$('login').close();
      this.reopen({login:true});
    }catch(e){
      $('login-note').textContent=e.message;
    }finally{clearTimeout(timeout);$('enter').disabled=false;}
  }
  async request(path,body,token,signal){
    const url=(window.__PAPERDESIGN_BASE__||'/')+'api/'+path+'?_='+Date.now()+'-'+(++serial);
    const headers={Accept:'application/json'};
    if(token)headers.Authorization='Bearer '+token;
    if(body)headers['Content-Type']='application/json';
    let response,data;
    try{
      response=await fetch(url,{
        method:body?'PUT':'GET',body:body?JSON.stringify(body):undefined,
        headers,mode:'same-origin',credentials:'omit',redirect:'error',cache:'no-store',signal
      });
      data=await response.json();
    }catch{
      throw Error(signal.aborted?'云端响应超时':'连接失败，请检查网络或服务地址');
    }
    if(!response.ok)throw Object.assign(Error(data.error||'云端请求失败'),{status:response.status});
    return data;
  }
  library(){
    const menu=$('library');
    menu.replaceChildren(new Option(worldSession.token?'云端草稿 · '+this.plans.length:'登录后打开云端草稿',''));
    menu.disabled=!worldSession.token||this.writing;
    for(const {page,seed} of this.plans){
      if(validKey({version:1,page,seed}))menu.add(new Option(this.chapter(page)+' / '+seed,seed+'-'+page));
    }
  }
  status(){
    const {editor,level}=this,signed=!!worldSession.token,ready=!!editor.draft;
    const locked=this.busy||!ready;
    for(const panel of editor.root.querySelectorAll('.re-itinerary,.re-paper,.re-inspector,.re-submit,.re-files')){
      panel.inert=locked;
    }
    editor.root.setAttribute('aria-busy',String(!!this.busy));
    $('page').disabled=!!this.writing;$('library').disabled=!signed||!!this.writing;
    $('sign').textContent=signed?'退出管理':'管理登录';
    $('sign').disabled=this.busy;
    $('view').disabled=this.busy;
    $('reload').disabled=this.busy;
    $('reload').textContent=this.retry?'重试':'重新读取';
    const whole=editor.gm.worldEditor&&editor.gm.page>0;
    $('publish').hidden=!signed||!!whole;
    $('reset').hidden=!signed||!!whole||level?.mode!=='route';
    $('reset').disabled=locked||this.blocked;
    const live=$('live');
    live.classList.toggle('re-error',!!this.error);
    live.textContent=this.busy||this.error||(!level?'尚未读取':
      '线上 · '+(level.mode==='route'?'自绘路线 '+level.plan.seed:'正篇')+' · v'+level.revision);
    if(!ready)return;
    const {draft}=editor;
    const same=level.mode==='route'&&JSON.stringify(level.plan)===JSON.stringify(draft.plan);
    $('state').textContent=this.dirty?'● 未保存':same?'与线上一致':draft.saved?'云草稿 v'+draft.revision:'原始路线';
    $('save').disabled=!!this.blocked&&signed;
    $('save').title=signed?'保存到云端，不修改线上关卡':'请先登录管理账号';
    $('publish').disabled=locked||this.blocked||!draft.saved||this.dirty||same;
    $('publish').title=same?'已是线上版本':'请先保存草稿，再发布给玩家';
  }
  reopen(options){
    const {seed,page}=this.editor.draft?.plan||this.editor.gm;
    return this.load(seed,page,options);
  }
  async run(message,action,retry,writing=false){
    if(this.writing)return;
    this.active?.abort();
    const control=this.active=new AbortController();
    const timeout=setTimeout(()=>control.abort(),12000);
    this.writing=writing;this.busy=message;this.error='';this.retry=null;
    this.status();
    try{
      await action(control.signal);
    }catch(e){
      if(this.active!==control)return;
      if(e.status===401){
        worldSession.token='';this.plans=[];this.library();
        this.error='口令无效，请重新登录';
      }else if(e.status===409){
        this.error='云端已有新版本。请先导出修改，再重新读取。';
      }else{
        this.error=e.message+(writing&&!e.status?'，请重读核对结果':'');
        this.retry=retry;
      }
      this.blocked=!e.status||e.status===409||!writing;
    }finally{
      clearTimeout(timeout);
      if(this.active===control){
        this.busy='';this.writing=false;this.status();
      }
    }
  }
  async load(seed,page,options={}){
    const ed=this.editor,{gm}=ed,{live,reload,imported,login}=options;
    document.querySelector('.gm-end span').textContent='云端设计 · 发布后生效';
    const old=ed.draft,keep=this.dirty&&!live&&!reload&&!imported&&
      seed===old.plan.seed&&page===old.plan.page;
    $('library').value='';
    if(this.writing)return;
    if(!keep&&!this.discard()){
      gm.seed=old.plan.seed;gm.page=old.plan.page;$('page').value=gm.page;
      return;
    }
    $('page').value=page;
    await this.run('正在读取云端…',async signal=>{
      const [level,list]=await Promise.all([
        this.request(levelPath(page),null,'',signal),
        worldSession.token?this.request('plans',null,worldSession.token,signal):{plans:[]}
      ]);
      if(level.page!==page||!Number.isInteger(level.revision)||!Array.isArray(list.plans)||
         !(level.mode==='story'&&level.plan===null||level.mode==='route'&&validKey(level.plan)&&level.plan.page===page))
        throw Error('关卡数据格式有误');
      if(level.plan&&(live||!old&&seed===this.autoSeed&&!imported&&!reload))seed=level.plan.seed;
      const entry=list.plans.find(p=>p.page===page&&p.seed===seed);
      const stored=entry&&!live?await this.request(draftPath(seed,page),null,worldSession.token,signal):null;
      if(signal.aborted||ed.root.hidden||gm.menu.hidden)return;
      installSettings(page,level.settings);
      const land=this.terrain(seed,page),original=fromScene(seed,sceneFor(land,page));
      const data=stored?.plan||(level.plan?.seed===seed?level.plan:null);
      const plan=data?readPlan(data,land):clone(original);
      const revision=stored?.revision||entry?.revision||0;
      const draft={...makeDraft(plan,gm.page===page?gm.index:0),saved:!!stored,revision,overwrite:live&&!!entry};
      this.level=level;this.plans=list.plans;this.blocked=false;
      if(keep){
        if(login){old.revision=revision;old.overwrite=!!entry;}
        else if(old.revision!==revision){
          this.blocked=true;this.error='云端草稿已变更，请先导出修改再重新读取。';
        }
        gm.seed=seed;gm.page=page;this.library();
        ed.refresh('已保留未保存的修改');
      }else{
        ed.install(land,original,draft);
        if(imported)ed.change(()=>{draft.plan=imported;draft.selected=0;},'已导入，保存草稿后才会写入云端');
        else if(live)ed.hint(level.plan?'已打开线上路线':'线上使用原始剧情，图中为初始路线');
      }
    },()=>this.load(seed,page,options));
    if(!this.busy&&ed.draft&&!ed.root.hidden&&!gm.menu.hidden){
      gm.seed=ed.plan.seed;gm.page=ed.plan.page;$('page').value=gm.page;
    }
  }
  save(){
    if(this.busy)return;
    if(!worldSession.token)return this.prompt();
    const ed=this.editor,plan=ed.verified();
    if(!plan||this.blocked)return;
    const {seed,page}=plan,{draft}=ed;
    if(draft.overwrite&&!confirm('云端已有同一种子的草稿，确定用当前路线覆盖吗？'))return;
    return this.run('正在保存草稿…',async signal=>{
      const saved=await this.request(draftPath(seed,page),{plan,revision:draft.revision},worldSession.token,signal);
      const checked=readPlan(saved.plan,ed.land);
      Object.assign(draft,{plan:checked,baseline:JSON.stringify(checked),saved:true,revision:saved.revision,overwrite:false});
      this.plans=[{seed,page,revision:saved.revision},...this.plans.filter(p=>p.page!==page||p.seed!==seed)];
      this.library();ed.refresh('已保存到云端，玩家路线未变');
    },null,true);
  }
  publish(mode){
    const ed=this.editor,{draft}=ed;
    if(this.busy||!worldSession.token||this.blocked||!draft)return;
    const route=mode==='route';
    if(route&&(this.dirty||!draft.saved))return;
    const {seed,page}=ed.plan,plan=route?ed.verified():null;
    if(route&&!plan)return;
    if(page&&ed.gm.worldEditor)return ed.hint('第一册请转入整册编辑器后统一发布',true);
    const verb=route?'发布种子 '+seed+' 的路线':'恢复原始正篇';
    const detail=route?'开场后按自绘点位推进，替换本关原有任务和遭遇。':'原有任务和遭遇将恢复，草稿会保留。';
    if(!confirm(this.chapter(page)+'\n确定'+verb+'？'+detail+'玩家下次进入本关时生效。'))return;
    return this.run('正在更新线上关卡…',async signal=>{
      if(route){
        const latest=await this.request(draftPath(seed,page),null,worldSession.token,signal);
        if(latest.revision!==draft.revision)throw Object.assign(Error('云端草稿已变更'),{status:409});
      }
      this.level=await this.request(levelPath(page),{plan,mode,revision:this.level.revision},worldSession.token,signal);
      ed.refresh(route?'已发布，玩家下次进关生效':'已恢复正篇，云端草稿仍可编辑');
    },null,true);
  }
}
