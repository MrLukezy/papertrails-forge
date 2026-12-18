import {installSettings} from './lantern-config.js';
import {chapters} from './lantern-story.js';
import {makeLand} from './lantern-land.js';
import {mountainPass} from './lantern-mountain.js';
import {readPlan} from './gm-route-data.js';
import {readWorld} from './world-plan.js';
import {applyRoute,applyWorld} from './gm-route-land.js';
import {GMRouteRun} from './gm-route-run.js';

const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const loading=()=>window.paperLoading;

function published(data,n){
  if(data.version!==1||data.page!==n||!Number.isInteger(data.revision))throw Error('灯路版本不匹配');
  if(data.mode==='story'&&data.plan===null)return null;
  if(data.mode!=='route'||!data.plan)throw Error('关卡缺少路线');
  const land=makeLand(data.plan.seed,n);
  if(!n)mountainPass(land);
  const plan=readPlan(data.plan,land);
  applyRoute(land,plan);
  return {plan,land};
}

function createWorld(value,n,revision){
  const land=makeLand(value.seed,n);
  return applyWorld(land,readWorld(value,land),revision);
}

function browserRequest(path,onHeaders){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),15000);
  const promise=fetch(window.__PAPERDESIGN_BASE__+path,{
    cache:'no-store',signal:controller.signal,redirect:'error',mode:'same-origin'
  }).then(response=>{
    if(!response.ok)throw Object.assign(Error('取回灯路失败 '+response.status),{
      playerMessage:'关卡服务返回 '+response.status+'，请稍后重试'
    });
    onHeaders();
    return response.json();
  }).finally(()=>clearTimeout(timeout));
  return {promise,abort:()=>controller.abort()};
}

export class LanternCloud {
  constructor(game,requestPage=browserRequest){
    this.requestPage=requestPage;
    this.game=game;
    this.sequence=0;
  }
  // 每页都拿新配置。只有当前场景仍在使用同一整册修订时，才保留现有地形。
  async fetchPage(n,id,ui,joining){
    const fetchJSON=async path=>{
      const request=this.pending=this.requestPage('api/'+path+'?_='+Date.now()+'-'+id,()=>{
        if(id===this.sequence)ui.progress(.32,'核对地图与伏击点');
      });
      const data=await request.promise.catch(error=>{
        if(error?.playerMessage)throw error;
        const playerMessage=error instanceof SyntaxError?'关卡数据无法解析，请重新加载':
          error?.name==='AbortError'?'连接超时，请重新加载':'无法连接关卡服务，请检查网络';
        throw Object.assign(Error(error?.message||playerMessage),{playerMessage});
      });
      if(id!==this.sequence)throw Error('已切换关卡');
      return data;
    };
    const data=await fetchJSON('levels/'+n);
    if(data.version!==1||data.page!==n||!Number.isInteger(data.revision))throw Error('灯路版本不匹配');
    let route=null;
    if(!this.game.gm){
      const old=this.game.story.land;
      if(n&&data.worldRevision){
        const reuse=joining&&old?.worldRevision===data.worldRevision&&old?.world;
        let land=old;
        if(!reuse){
          const live=await fetchJSON('worlds/1');
          if(live.revision!==data.worldRevision||!live.world)throw Error('整册版本发生变化，请重新加载');
          land=createWorld(live.world,n,live.revision);
        }
        const custom=land.world.custom.includes(n);
        if(custom!==(data.mode==='route')||custom&&JSON.stringify(data.plan)!==JSON.stringify(land.world.pages[n-1]))
          throw Error('关卡与整册版本不一致');
        route={land,plan:custom?data.plan:null};
      }else route=published(data,n);
    }
    installSettings(n,data.settings);
    this.revision=data.revision;
    return {route,title:data.settings.chapter[0]};
  }
  async load(n,open,joining=false){
    const g=this.game,ui=loading(),id=++this.sequence;
    this.pending?.abort();
    const previous=g.state==='loading'?this.previous:g.state;
    this.previous=previous;
    g.state='loading';g.keys.clear();g.stick.release();
    window.__PAPERDESIGN_ENTERING__=true;
    // 连续步行时快速响应直接衔接，不闪过一帧全屏加载图。慢网仍展示进度和重试。
    let shown=false,building=false;
    const show=()=>{if(id!==this.sequence)return;shown=true;ui.show(n,chapters[n][0]);ui.progress(.08,'取回最新灯路');};
    const delayed=joining?setTimeout(show,240):null;
    if(!joining)show();
    try{
      const {route,title}=await this.fetchPage(n,id,ui,joining);
      if(id!==this.sequence)return;
      building=true;
      clearTimeout(delayed);
      ui.progress(.64,'铺开山路 · '+title);
      if(shown)await frame();
      await frame();await frame();
      if(id!==this.sequence)return;
      g.state=previous;
      open(route);
      g.invalidated=true;
      g.last=performance.now();
      ui.progress(1,'流萤已就位');
      await frame();await frame();
      if(id!==this.sequence)return;
      window.__PAPERDESIGN_ENTERING__=false;
      ui.hide();
    }catch(error){
      if(id!==this.sequence)return;
      g.state='loading';
      console.warn('关卡读取失败',n,error?.message);
      if(!shown)show();
      const reason=building?'场景初始化失败，请重新加载':'关卡配置或版本不匹配，请重新加载';
      ui.error(error?.playerMessage||reason,()=>this.load(n,open,joining));
    }finally{
      clearTimeout(delayed);
      if(id===this.sequence)this.pending=null;
    }
  }
  enter(book,n,retry,joining){
    const go=route=>this.openPage(book,n,retry,joining,route);
    if(this.preview){
      const preview=()=>this.openPreview(book,n,retry,joining);
      return book.g.cloud?book.g.cloud.load(n,preview,joining):preview();
    }
    return this.load(n,go,joining);
  }
  openPreview(book,n,retry=false,joining=false){
    const land=joining?book.land:createWorld(this.preview,n,0);
    this.openPage(book,n,retry,joining,{land,plan:land.world.custom.includes(n)?land.world.pages[n-1]:null});
  }
  openPage(book,n,retry,joining,route){
    const g=book.g,old=book.land;
    const connect=joining&&(route?.land===old&&!!old?.world||!route&&!this.run&&!old?.world);
    this.continuing=connect;
    if(this.run?.marker)this.run.marker.visible=false;
    this.run=this.waitingPlan=null;this.completeTime=0;
    g.state='play';
    document.getElementById('lantern-talk').hidden=true;
    document.body.classList.remove('cutting');
    book.enterLoaded(n,retry&&!route?.plan&&n!==0,connect,route?.land);
    if(route?.plan){
      this.waitingPlan=route.plan;
      if(!book.talk)this.beginRoute(book);
    }
    g.updateHud();
  }
  beginRoute(book){
    if(!this.waitingPlan||book.talk)return;
    const plan=this.waitingPlan;
    this.waitingPlan=null;
    this.run=new GMRouteRun(book,plan,this.continuing);
  }
  tick(book,dt){
    this.run.tick(dt);
    if(!this.run.done||book.collecting||book.g.roll)return;
    this.completeTime+=dt;
    if(this.completeTime<1.15)return;
    if(!book.page)book.finishPrologue();
    else book.finish();
  }
}
