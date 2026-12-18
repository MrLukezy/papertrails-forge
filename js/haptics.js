// 微信按力度分档，网页按毫秒计。多枚纸鹤同帧命中只震一次，
// 密集普攻让位给翻滚、主动技能和受击，不补播已过时的触感。
const pattern={
  roll:   ['light', 12, 95],
  crane:  ['light', 18, 95],
  light:  ['heavy', 38, 95],
  hurt:   ['medium',27,280],
  break:  ['heavy', 42,125],
  boss:   ['heavy', 36,260],
  impact: ['light', 10,700]
};
const key='papertrails.haptics';
let vibrate,enabled=false,last=-Infinity;

export function haptic(kind){
  if(!enabled||document.hidden)return;
  const [type,ms,spacing]=pattern[kind];
  const now=performance.now();
  if(now-last<spacing)return;
  last=now;
  try{vibrate(type,ms);}catch{} // 禁止振动的宿主不影响战斗
}

export function bindHaptics(button){
  const native=window.__PT_MOBILE__&&typeof wx!=='undefined';
  if(native&&typeof wx.vibrateShort==='function'){
    vibrate=type=>wx.vibrateShort({type,fail(){}});
  }else if(!native&&typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'){
    vibrate=(_,ms)=>navigator.vibrate(ms);
  }
  button.hidden=!vibrate;
  if(!vibrate)return;

  // 玩家未手动选择前，跟随系统的减少动态效果偏好。
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let saved;
  try{saved=native?wx.getStorageSync(key):localStorage.getItem(key);}catch{}
  function sync(){
    enabled=saved==='1'||(saved!=='0'&&!reduced?.matches);
    button.textContent=enabled?'关闭振动':'开启振动';
    button.setAttribute('aria-pressed',String(enabled));
  }
  sync();
  reduced?.addEventListener?.('change',sync);
  button.addEventListener('click',()=>{
    saved=enabled?'0':'1';
    sync();
    try{
      if(native)wx.setStorageSync(key,saved);
      else localStorage.setItem(key,saved);
    }catch{}
    if(enabled)haptic('roll');
  });
}
