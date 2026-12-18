import {lanternArt} from './lantern-loading-art.js';
// 先于图集和 Three.js 执行。所有剪纸与特效在本地绘制，不增加启动时的网络请求。
const root=document.createElement('section');
root.id='paper-loading';
root.hidden=true;
// 选书页会隐藏书本以外的顶层节点，转场也必须完整盖住该页。
root.style.setProperty('visibility','visible','important');
root.setAttribute('aria-label','拾灯记 · 加载');
root.innerHTML=`
  <style>
    #paper-loading{position:fixed;inset:0;z-index:2147483600;isolation:isolate;background:#0b2331;cursor:auto;
      color:#ffecc7;overflow:hidden;text-align:center;touch-action:none;user-select:none;
      font-family:"STKaiti","KaiTi","Kaiti SC","Songti SC",serif;letter-spacing:0}
    #paper-loading[hidden],#paper-loading [hidden]{display:none!important}
    #paper-loading canvas,#paper-loading .lp-copy{position:absolute;inset:0;width:100%;height:100%}
    #paper-loading .lp-copy{top:55%;height:auto;display:flex;flex-direction:column;align-items:center;text-shadow:0 2px 8px #081b26}
    #paper-loading .lp-label{font-weight:600;font-size:clamp(12px,2.15vh,17px);line-height:1.4;letter-spacing:.18em;color:#ffd692;
      display:flex;align-items:center;gap:1em}
    #paper-loading .lp-label:before,#paper-loading .lp-label:after{content:'';height:1px;width:3em;background:linear-gradient(90deg,transparent,#f1bf76)}
    #paper-loading .lp-label:after{transform:scaleX(-1)}
    #paper-loading .lp-heading{display:flex;justify-content:center;align-items:center;gap:.14em;
      margin:.8vh 0 3vh;max-width:95%;font-size:min(clamp(28px,6.4vh,67px),10vw);font-weight:bold;line-height:1.25;letter-spacing:.105em}
    #paper-loading .lp-heading::after{content:"引灯";writing-mode:vertical-rl;display:block;color:#fff2cb;letter-spacing:.07em;
      background:#b33d27;border:1px solid #ffcc85;transform:rotate(5deg);padding:.24em .15em;
      font-size:.31em;line-height:1.05;box-shadow:0 2px 9px #061a24;text-shadow:none;border-radius:3px}
    #paper-loading .lp-gauge{box-sizing:border-box;position:relative;width:min(76%,428px);height:clamp(10px,1.86vh,17px);
      border-radius:20px;padding:2px;border:1px solid #e3bc77;background:#0b242f;
      box-shadow:0 2px 3px #07192385,0 0 0 2px #09243192,0 0 0 3px #c7a36761}
    #paper-loading .lp-gauge:after,#paper-loading .lp-gauge:before{content:"";position:absolute;width:6px;height:6px;
      background:#f1c77e;transform:rotate(45deg);left:-13px;top:calc(50% - 3px)}
    #paper-loading .lp-gauge:after{left:auto;right:-13px}
    #paper-loading .lp-fill{position:relative;display:block;height:100%;border-radius:9px;
      background:linear-gradient(90deg,#e85b37,#ffb544 50%,#ffef96);box-shadow:0 0 12px #ffb15187}
    #paper-loading .lp-fill::after{position:absolute;content:"";right:0;top:50%;width:14px;height:14px;
      background:#fffaca;transform:translate(50%,-50%) rotate(45deg);border-radius:65% 0 65% 0;
      box-shadow:0 0 14px #ffb12b,0 0 7px #ffef7e}
    #paper-loading .lp-words{width:min(76%,428px);display:flex;justify-content:space-between;gap:8px;
      align-items:center;margin-top:clamp(9px,2vh,18px);font-size:clamp(14px,2.22vh,19px);line-height:1.45;color:#ffedc4;letter-spacing:.065em}
    #paper-loading .lp-percent{font:600 1.12em Georgia,serif;color:#ffda8b}
    #paper-loading .lp-stage{overflow-wrap:anywhere;text-align:left}
    #paper-loading .lp-failed .lp-stage{text-align:center;max-height:4.2em;overflow:auto;touch-action:pan-y}
    #paper-loading .lp-failed .lp-words{margin:0;justify-content:center}
    #paper-loading-retry{font:inherit;letter-spacing:.12em;cursor:pointer;color:#fff2cd;padding:.54em 1.6em;
      background:linear-gradient(#cf5538,#a53521);border:1px solid #ffdf93;border-radius:8px;
      margin-top:1.8vh;box-shadow:0 0 0 3px #cf8e4f55,inset 0 0 0 2px #9e341f;touch-action:manipulation}
    #paper-loading-retry:focus-visible{outline:3px solid #fff7c4;outline-offset:4px}
    @media(max-height:540px){
      #paper-loading .lp-copy{top:55%}
      #paper-loading .lp-failed{top:min(55%,calc(100% - 153px))}
      #paper-loading .lp-heading{margin:.2vh 0 2.6vh}
      #paper-loading .lp-label{font-size:12px}
      #paper-loading .lp-failed .lp-label{display:none}
      #paper-loading .lp-failed .lp-stage{max-height:2.8em}
    }
  </style>
  <canvas aria-hidden="true"></canvas>
  <div class="lp-copy">
    <div class="lp-label"></div>
    <div class="lp-heading"></div>
    <div class="lp-gauge" role="progressbar" aria-label="加载进度" aria-valuemin="0" aria-valuemax="100"><i class="lp-fill"></i></div>
    <div class="lp-words"><span class="lp-stage" role="status"></span><span class="lp-percent"></span></div>
    <button type="button" id="paper-loading-retry" hidden>重新加载</button>
  </div>`;
document.body.append(root);
const get=selector=>root.querySelector(selector);
const canvas=get('canvas'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const stage=get('.lp-stage'),gauge=get('.lp-gauge'),fill=get('.lp-fill'),percent=get('.lp-percent'),retry=get('button');
const art=lanternArt(()=>document.createElement('canvas'));
let w,h,dpr,frame=0,prev=0,started=0,failed=false;
function paint(t){
  art.paint(canvas.getContext('2d'),w,h,dpr,t,failed);
}
function resize(){
  if(root.hidden)return;
  w=Math.max(1,root.clientWidth);h=Math.max(1,root.clientHeight);
  dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(2200000/(w*h)));
  canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr);
  paint(0);
}
function animate(now){
  frame=0;
  if(root.hidden||reduced.matches)return;
  if(now-prev>=30){prev=now;paint((now-started)*.001);}
  frame=requestAnimationFrame(animate);
}
function motion(){
  if(frame)cancelAnimationFrame(frame);
  frame=0;
  if(root.hidden)return;
  if(reduced.matches)paint(0);
  else frame=requestAnimationFrame(animate);
}
function progress(ratio,status){
  if(root.hidden||failed)return;
  const value=Math.max(0,Math.min(1,Number(ratio)||0));
  // 百分比仅由调用方的实际进度驱动，完成前不提前显示 100%。
  const n=Math.floor(value*100);
  gauge.setAttribute('aria-valuenow',n);fill.style.width=(value*100)+'%';
  percent.textContent=n+'%';
  if(status&&stage.textContent!==status)stage.textContent=status;
}
function show(page=-1,title){
  root.hidden=false;failed=false;retry.hidden=true;retry.onclick=null;
  root.setAttribute('aria-busy','true');
  gauge.hidden=percent.hidden=false;get('.lp-copy').classList.remove('lp-failed');
  get('.lp-label').textContent=page<0?'初灯入梦':page===0?'序章':'第一册 · 第'+page+'页';
  get('.lp-heading').textContent=title||'拾灯记';
  progress(0,'点亮引灯');
  started=performance.now();prev=0;
  resize();motion();
}
function hide(){
  root.hidden=true;retry.onclick=null;root.removeAttribute('aria-busy');
  motion();
  canvas.width=1;art.release(); // 进关后不占用两张全屏画布的显存。
}
function error(message,again){
  if(root.hidden)show();
  failed=true;root.setAttribute('aria-busy','false');
  get('.lp-copy').classList.add('lp-failed');gauge.hidden=percent.hidden=true;
  stage.textContent=message||'灯路暂时断开，请稍后重试。';
  retry.hidden=false;
  retry.onclick=()=>{
    retry.onclick=null;retry.hidden=true;
    again();
  };
  retry.focus({preventScroll:true});
  if(reduced.matches)paint(0);
}
window.addEventListener('resize',resize);
reduced.addEventListener?.('change',motion);
window.addEventListener('keydown',e=>{
  if(root.hidden)return;
  e.stopImmediatePropagation();
  if(e.metaKey||e.ctrlKey||e.altKey||e.key==='F5'||e.key==='F12')return;
  if(failed&&e.key==='Tab')retry.focus({preventScroll:true});
  if(!failed||!['Enter',' '].includes(e.key))e.preventDefault();
},true);
window.paperLoading={show,progress,hide,error};
