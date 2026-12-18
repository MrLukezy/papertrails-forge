import {newWorld,readWorld} from './world-plan.js';
import {slot,savedSlots,validKey} from './gm-route-data.js';
import {worldSession} from './gm-world-session.js';

const prefix='papertrails.gm.world.v1.';
const livePath='worlds/1';
const draftPath=seed=>'world-drafts/'+seed;
const valid=seed=>Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff;
let sequence=0;
export class WorldStore{
  constructor(editor,$){
    this.ed=editor;this.$=$;this.online=window.__PAPERDESIGN__===true;this.busy=false;
    this.index=[];this.revision=this.liveRevision=0;
    this.defaultSeed=new URLSearchParams(location.search).has('seed')?null:editor.gm.seed;
    $('seed').onblur=()=>{if(!$('seed').value.trim())$('seed').value=editor.world?.seed??editor.gm.seed;};
    $('switch').onclick=()=>this.load(Number($('seed').value),{force:true});
    $('random').onclick=()=>this.load(Math.floor(Math.random()*4294967296));
    $('library').onchange=e=>{if(e.target.value)this.load(+e.target.value,{force:true});};
    $('save').onclick=()=>this.save();
    $('view').onclick=()=>this.load(this.seed,{live:true});
    $('reload').onclick=()=>this.retry?this.retry():this.load(this.seed,{force:true});
    $('publish').onclick=()=>this.publish(false);$('reset').onclick=()=>this.publish(true);
    $('sign').onclick=()=>{
      if(!worldSession.token)return this.prompt();
      if(!this.discard())return;
      worldSession.token='';this.index=[];this.library();
      if(editor.world)editor.install(newWorld(this.seed),false);
      this.load(this.seed,{force:true});
    };
    $('cancel').onclick=()=>$('login').close();
    $('confirm').onclick=()=>this.login();
    $('login').onclose=()=>{this.attempt?.abort();$('secret').value='';};
    $('export').onclick=()=>{
      const a=document.createElement('a');
      a.download='初灯草甸-'+this.seed+'.json';
      a.href=URL.createObjectURL(new Blob([JSON.stringify(editor.world,null,2)],{type:'application/json'}));
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    };
    $('import').onclick=()=>this.importMenu();
    $('merge').onclick=()=>{
      const [seed,page]=$('pagesaved').value.split('-').map(Number);
      $('importer').close();this.load(seed,{source:page});
    };
    $('close').onclick=()=>$('importer').close();
    $('json').onclick=()=>$('file').click();
    $('file').onchange=async e=>{
      const file=e.target.files[0];if(!file)return;
      e.target.value='';$('importer').close();
      try{
        if(file.size>1024*1024)throw Error('文件超过 1 MB');
        const raw=JSON.parse(await file.text());
        if(raw.book===1)this.load(raw.seed,{whole:readWorld(raw)});
        else if(validKey(raw)&&raw.page)this.load(raw.seed,{imported:raw});
        else throw Error('请选择第一册方案');
      }catch(e){editor.hint('导入失败 · '+e.message,true);}
    };
    window.addEventListener('beforeunload',e=>{
      if(editor.dirty||this.writing){e.preventDefault();e.returnValue='';}
    });
  }
  get seed(){return this.ed.world?.seed??this.ed.gm.seed;}
  get signed(){return this.online&&!!worldSession.token;}
  discard(){return !this.ed.dirty||confirm('整册地图仍有未保存的修改，确定放弃并重新读取吗？');}
  prompt(){
    this.$('message').textContent='';
    this.$('login').showModal();
  }
  async login(){
    const {$}=this,token=$('secret').value.trim();
    $('secret').value='';
    if(!isSecureContext||!token){$('message').textContent='请在 HTTPS 站点输入管理口令';return;}
    $('confirm').disabled=true;
    this.attempt=new AbortController();
    const timeout=setTimeout(()=>this.attempt.abort(),12000);
    try{
      await this.api('world-drafts',null,this.attempt.signal,token);
      if(!$('login').open)return;
      worldSession.token=token;$('login').close();this.load(this.seed,{login:true});
    }catch(e){$('message').textContent=e.message;}
    finally{clearTimeout(timeout);$('confirm').disabled=false;}
  }
  async api(path,body,signal,token=worldSession.token){
    const headers={Accept:'application/json'};
    if(body)headers['Content-Type']='application/json';
    if(token&&(path!==livePath||body))headers.Authorization='Bearer '+token;
    let res,data;
    try{
      res=await fetch((window.__PAPERDESIGN_BASE__||'/')+'api/'+path+'?_='+Date.now()+'-'+(++sequence),{
        cache:'no-store',mode:'same-origin',credentials:'omit',redirect:'error',signal,headers,
        method:body?'PUT':'GET',body:body?JSON.stringify(body):undefined
      });
      data=await res.json();
    }catch{throw Error(signal.aborted?'读取超时，请重试':'网络连接失败，请重试');}
    if(!res.ok)throw Object.assign(Error(data.error||'操作失败'),{status:res.status});
    return data;
  }
  async task(message,fn,write=false,retry=null){
    if(this.busy)return;
    const control=new AbortController(),timer=setTimeout(()=>control.abort(),15000);
    this.busy=true;this.writing=write;this.progress=message;this.error='';this.retry=null;this.status();
    try{await fn(control.signal);}
    catch(e){
      this.error=e.status===409?'云端已有更新，请导出修改后重读':e.message;
      if(e.status===401){worldSession.token='';this.index=[];this.library();}
      this.retry=retry;
      this.blocked=this.online&&(!e.status||e.status===409||!write);
      this.ed.hint(this.error,true);
    }finally{
      clearTimeout(timer);this.writing=this.busy=false;this.progress='';
      if(this.ed.world)this.$('seed').value=this.seed;
      this.$('library').value='';this.status();
    }
  }
  open(imported){
    if(this.ed.world&&!this.online&&!imported){this.ed.refresh();return;}
    return this.load(imported?.seed??this.seed,{imported});
  }
  async load(seed,options={}){
    const ed=this.ed,{force,live,login,imported,source,whole}=options;
    if(!valid(seed)){this.$('seed').value=this.seed;return ed.hint('种子应为 0 到 4294967295 的整数。',true);}
    const merge=!!(source||imported);
    const keep=!!ed.world&&this.seed===seed&&!force&&!live&&!whole&&(ed.dirty||merge);
    if(!keep&&!this.discard()){this.$('seed').value=this.seed;this.$('library').value='';return;}
    if(merge&&!confirm('将单页并入种子 '+seed+'，覆盖第 '+(source||imported.page)+' 页路线并衔接下一页。继续吗？'))return;
    return this.task('正在打开整册…',async signal=>{
      let draft=null,entry=null,single=imported,liveWorld=null;
      if(this.online){
        const [published,list]=await Promise.all([this.api(livePath,null,signal),
          this.signed?this.api('world-drafts',null,signal):{drafts:[]}]);
        if(!Number.isInteger(published.revision)||!Array.isArray(list.drafts))throw Error('整册配置格式有误');
        liveWorld=published.world;
        if(liveWorld&&(live||!ed.world&&this.defaultSeed===seed&&!force&&!merge&&!whole))seed=liveWorld.seed;
        entry=list.drafts.find(d=>d.seed===seed);
        if(entry&&!live)draft=await this.api(draftPath(seed),null,signal);
        if(source)single=(await this.api('plans/'+seed+'/'+source,null,signal)).plan;
        this.index=list.drafts;this.liveRevision=published.revision;this.liveSeed=liveWorld?.seed;
      }else{
        let text;
        try{
          text=localStorage.getItem(prefix+seed);
          if(source)single=JSON.parse(localStorage.getItem(slot(seed,source)));
          this.index=Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>({seed:+k.slice(prefix.length)}));
        }catch{if(source)throw Error('无法读取单页草稿');}
        if(text)draft={world:JSON.parse(text)};
      }
      this.library();
      const revision=draft?.revision??entry?.revision??0;
      this.blocked=false;
      if(keep){
        if(!login&&this.revision!==revision){
          this.blocked=true;this.error='草稿已有更新，请导出后重读。';
        }else if(login){this.overwrite=!!entry;this.revision=revision;}
        ed.refresh('已保留整册修改。');
      }else{
        const raw=draft?.world||(liveWorld?.seed===seed?liveWorld:null);
        const world=raw?readWorld(raw):newWorld(seed);
        this.revision=revision;this.overwrite=live&&!!entry;
        ed.install(world,!!draft);
        if(whole){
          ed.change(()=>{ed.world=whole;ed.selected=0;},'已导入整册，记得保存。');
        }
      }
      if(single)ed.merge(single);
    },false,()=>this.load(seed,options));
  }
  importMenu(){
    const {$}=this;
    const display=plans=>{
      const list=$('pagesaved');list.replaceChildren();
      for(const {seed,page} of plans)if(page&&validKey({version:1,page,seed}))
        list.add(new Option('第 '+page+' 页 · 种子 '+seed,seed+'-'+page));
      $('merge').disabled=!list.length;
      if(!list.length)list.add(new Option(this.online&&!this.signed?'登录后可导入云端单页草稿':'没有已保存的单页方案',''));
      $('importer').showModal();
    };
    if(!this.online)return display(savedSlots());
    if(!this.signed)return display([]);
    return this.task('读取单页草稿…',async signal=>display((await this.api('plans',null,signal)).plans));
  }
  library(){
    const menu=this.$('library');
    menu.replaceChildren(new Option((this.online?'云草稿':'本地整册')+' · '+this.index.length,''));
    for(const {seed} of this.index)if(valid(seed))menu.add(new Option('种子 '+seed,String(seed)));
  }
  status(){
    const {ed,$,busy,online}=this,ready=!!ed.world;
    ed.root.setAttribute('aria-busy',String(busy));
    for(const p of ed.root.querySelectorAll('.gw-chapters,.gw-map,.gw-right'))p.inert=busy||!ready;
    for(const key of ['switch','random','sign','library','reload','view','seed'])$(key).disabled=busy;
    for(const key of ['import','export','test','start','time','weather','save','publish','reset'])$(key).disabled=busy||!ready;
    $('cloud').hidden=$('sign').hidden=!online;
    $('sign').textContent=this.signed?'退出管理':'管理登录';
    $('publish').hidden=!this.signed;$('reset').hidden=!this.signed||this.liveSeed==null;
    $('reload').textContent=this.retry?'重试':'重读';
    $('save').disabled||=this.blocked&&this.signed;
    $('publish').disabled||=this.blocked||ed.dirty||!ed.saved;
    $('publish').title='先保存草稿，再确认发布整册。';
    $('reset').disabled||=this.blocked;
    $('live').textContent=this.progress||this.error||(online?
      '线上 · '+(this.liveSeed==null?'正篇':'种子 '+this.liveSeed)+' · v'+this.liveRevision:'离线编辑 · 本地保存');
    $('live').classList.toggle('gw-error',!!this.error);
    $('state').textContent=ed.dirty?'● 整册未保存':ed.saved?(online?'云草稿 v'+this.revision:'已保存'):this.liveSeed===this.seed?'线上版本':'原始地图';
  }
  save(){
    if(this.online&&!this.signed)return this.prompt();
    if(this.blocked||this.busy)return;
    const ed=this.ed;
    let world;
    try{world=readWorld(ed.world);}catch(e){return ed.hint(e.message,true);}
    if(this.overwrite&&!confirm('此种子已有云草稿，确定覆盖吗？'))return;
    return this.task('正在保存整册…',async signal=>{
      if(this.online){
        const res=await this.api(draftPath(this.seed),{revision:this.revision,world},signal);
        this.revision=res.revision;
      }else{
        try{localStorage.setItem(prefix+this.seed,JSON.stringify(world));}
        catch{throw Error('保存失败，请导出 JSON 备份。');}
      }
      this.index=[{seed:this.seed},...this.index.filter(d=>d.seed!==this.seed)];
      ed.world=world;ed.baseline=JSON.stringify(world);ed.saved=true;this.overwrite=false;
      this.library();ed.refresh(this.online?'已保存云草稿，线上世界未变。':'已保存整册。');
    },true);
  }
  publish(reset){
    if(this.blocked||!this.signed||!reset&&(!this.ed.saved||this.ed.dirty))return;
    if(!confirm((reset?'恢复第一册十页正篇？':'发布种子 '+this.seed+' 的第一册十页世界？')+'玩家下次进入时生效。'))return;
    return this.task('正在更新线上版本…',async signal=>{
      if(!reset){
        const newest=await this.api(draftPath(this.seed),null,signal);
        if(newest.revision!==this.revision)throw Object.assign(Error('云草稿已有新版本'),{status:409});
      }
      const result=await this.api(livePath,{revision:this.liveRevision,world:reset?null:readWorld(this.ed.world)},signal);
      this.liveRevision=result.revision;this.liveSeed=result.world?.seed;
      this.ed.hint(reset?'已恢复原始正篇，整册草稿保留。':'已发布整册，玩家下次进关生效。');
    },true);
  }
}
