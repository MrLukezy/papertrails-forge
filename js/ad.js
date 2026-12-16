// 只有明确点击激励入口才创建广告。正式微信包在构建时注入对应广告位。
const units=typeof __PT_AD_UNITS__==='object'?__PT_AD_UNITS__:{};
const videos=new Map();
let busy=false;
export function canWatch(g,slot){
  if(!units[slot] || typeof wx==='undefined' || typeof wx.createRewardedVideoAd!=='function')return false;
  const r=g.rogue;
  if(!r.zoneIndex && (g.time<30 || slot!=='supply'))return false;
  return !r.adUses[slot] && !Object.values(r.adUses).includes(r.zoneIndex+1);
}

export function watch(g,slot,valid,grant,notice){
  if(busy || !canWatch(g,slot) || !valid())return false;
  const usage=g.rogue.adUses,chapter=g.rogue.zoneIndex+1;
  const id=units[slot];
  let done=false,shown=false,video=videos.get(id),timer;
  busy=true;
  const log=result=>g.log.push({ev:'rewarded',t:g.time,slot,chapter,result});
  const current=()=>usage===g.rogue.adUses && chapter===g.rogue.zoneIndex+1 && valid();
  function finish(result){
    if(done)return;
    done=true;
    clearTimeout(timer);
    busy=false;
    video?.offClose?.(close);
    video?.offError?.(fail);
    if(shown && g.audio.actx?.state==='suspended' && !g.hidden)g.audio.actx.resume?.();
    if(!current()){log('stale');return;}
    log(result);
    if(result==='complete'){
      usage[slot]=chapter;
      grant();
    }else notice(result==='skip'?'视频未看完 · 奖励未领取':'视频暂不可用 · 可继续游戏');
  }
  const close=res=>finish(shown && res?.isEnded===true?'complete':'skip');
  const fail=()=>finish('error');
  timer=setTimeout(fail,15000);
  log('request');
  try{
    if(!video){
      video=wx.createRewardedVideoAd({adUnitId:id,disableFallbackSharePage:true,multiton:true});
      if(!video)throw Error('广告组件不可用');
      videos.set(id,video);
    }
    video.onError(fail);
    video.onClose(close);
    video.load().then(()=>{
      if(done)return;
      if(!current()||g.hidden){finish('stale');return;}
      shown=true;
      return video.show().then(()=>{
        if(done)return;
        clearTimeout(timer);
        // 宿主偶发丢失关闭回调时释放入口，超时绝不发奖。
        timer=setTimeout(fail,180000);
        log('show');
      });
    }).catch(fail);
  }catch{fail();}
  return true;
}
