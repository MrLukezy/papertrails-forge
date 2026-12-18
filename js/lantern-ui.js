import {folioStyle,mountFolio} from './lantern-folio.js';
const style=`
.lantern #pause.on{z-index:41;cursor:auto}
.lantern #pause button{cursor:pointer}
.lantern :is(#panel-top,#pause-btn,#pointer,#route-btn,#brief,#stickHint,#fps){display:none!important}
#lantern-head,#lantern-leaf,#last-night{position:fixed;z-index:30;color:#fff1cf;font:600 14px/1.5 "STKaiti","KaiTi",var(--serif);pointer-events:none}
#lantern-head{top:calc(10px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:min(94vw,500px);text-align:center}
#lantern-head header{display:flex;align-items:center;justify-content:space-between;border:1px solid #d7ab63;box-shadow:0 3px 0 #422e2466}
#lantern-head b{white-space:nowrap;font-size:clamp(12px,3.4vw,15px);letter-spacing:0}
#lantern-head span{color:#ffda84}
#lantern-head button{pointer-events:auto;color:#ffe6af;background:#ffffff13;border:1px solid #f5ce88aa;border-radius:50%;width:34px;height:34px;font-weight:bold}
#lantern-head p{margin:0 auto;width:fit-content;border-radius:0 0 8px 8px}
#lantern-head meter{width:74%;height:15px;accent-color:#ff9b59}
#lantern-leaf,#last-night{inset:0;background:#081f29a8;display:grid;place-items:center;pointer-events:auto}
#lantern-leaf[hidden],#last-night[hidden],.picking #lantern-head{display:none}
#lantern-leaf article{box-sizing:border-box;width:min(90vw,460px);max-height:92dvh;overflow:auto;background:linear-gradient(100deg,#f3dbac,#fff6d9 50%,#f6e3b9);color:#513721;padding:24px;border:4px double #a27442;outline:6px solid #f9edcb;border-radius:6px;box-shadow:0 14px 60px #130e0dd6}
#lantern-leaf small{color:#a34022;letter-spacing:.15em}
#lantern-leaf h2{color:#184c49;margin:6px 0;font-size:25px}
#lantern-leaf p{white-space:pre-line;font-size:16px;line-height:1.8;margin:10px 0 20px}
#lantern-leaf label{display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px dashed #b99e70;color:#26645b}
#lantern-leaf input{accent-color:#205452;width:18px;height:18px}
#lantern-leaf button{display:block;width:100%;padding:11px 14px;margin-top:9px;text-align:left;background:#205452;color:#fff4cd;border:1px solid #b39354;border-radius:5px;font:inherit;cursor:pointer}
#lantern-leaf button:hover{background:#a94325}
#lantern-leaf strong{color:#ffda80;font-size:16px;margin-right:12px}
#last-night{background:#040818;font-size:21px;letter-spacing:.2em;transition:none}
.lantern :is(#light-btn,#crane-btn)[hidden]{display:none!important}
.lantern.cutting :is(#panel-bottom,#lantern-head,#potions,#light-btn,#roll-btn,#crane-btn,#stickZone,#prompt,#build,#chain){display:none!important}
#lantern-head .hp-gauge{flex:1;text-align:left;font:700 12px/1.35 system-ui;color:#fff2c8}
.hp-gauge em{float:right;font:inherit;font-variant-numeric:tabular-nums}
.hp-gauge i{display:block;height:9px;border-radius:5px;background:#321f2a;overflow:hidden;margin-top:3px;box-shadow:0 0 0 1px #ffdd9966}
.hp-gauge u{height:100%;display:block;background:linear-gradient(#97f2a5,#38b68f);transform-origin:left;transition:transform .13s}
#foe-life{margin:7px auto 0;width:77%;background:#2b172bdf;border:1px solid #ce9453;border-radius:3px 3px 13px 13px;padding:3px 13px 7px}
#foe-life u{background:linear-gradient(#ffad63,#df453b)}
#foe-life i{height:11px}
#lantern-head .recover u{background:#daffb0}
#lantern-head .recover{color:#bcffbb}
#lantern-head p:empty,.lantern [hidden]{display:none!important}
.lantern #build{display:none}
#lantern-head .hp-gauge u{background:linear-gradient(90deg,#2bd6b3,#93f79a 69%,#fff09b);box-shadow:0 0 8px #82ffe5}
#lantern-head #foe-life u{background:linear-gradient(90deg,#c93165,#fa5947 65%,#ffa941);box-shadow:0 0 8px #ff7260}
#lantern-head #foe-life{background:linear-gradient(120deg,#40142cec,#23162eed);border-color:#ffc671;box-shadow:inset 0 0 0 2px #8136448c,0 4px 10px #1f132975}
#lantern-head #foe-life i{background:repeating-linear-gradient(105deg,#321f2a 0 6px,#4f2738 7px 10px)}
#lantern-head header{background:linear-gradient(165deg,#266762,#12333c 42%,#221d35);border-color:#ffde90;border-radius:28px 10px 10px 28px;box-shadow:inset 0 0 0 2px #182e34,inset 0 0 0 3px #b58c514f,0 3px 8px #18172c82;padding:4px 6px 4px 4px;gap:8px}
#lantern-head .portrait{flex:none;width:39px;height:39px;overflow:hidden;background:radial-gradient(ellipse at top,#ffe2a4,#bd6041);border-radius:50%;border:1px solid #ffe0a2;position:relative}
#lantern-head .portrait img{width:180%;position:absolute;top:0;left:-42%}
#lantern-head .portrait.day img{width:315%;left:-41%}
#lantern-head button{cursor:pointer}
#lantern-head #intro-profile-btn{position:absolute;left:0;top:0;width:48px;height:53px;border:none;background:transparent;touch-action:manipulation}
#intro-profile-btn::after{content:'属性';position:absolute;left:6px;bottom:0;min-width:35px;background:#8f2927;color:#fff1ce;border:1px solid #ffc567;font:700 10px/14px var(--serif);border-radius:3px}
#lantern-head #intro-profile-btn:focus-visible{outline:2px solid #ffe39b}
#lantern-head p{background:linear-gradient(90deg,transparent,#201c2acc 11%,#201c2acc 89%,transparent);color:#fff0c1;padding:5px 26px;max-width:100%;text-shadow:0 1px 2px #1b131b}
@media(min-width:800px) and (min-aspect-ratio:6/5){
  #lantern-head{left:1.5vw;transform:none;width:min(350px,34vw)}
  #foe-life{position:fixed;top:10px;left:50%;transform:translateX(-50%);margin:0;width:min(390px,28vw)}
  #lantern-head p{font-size:15px;padding:5px 16px}
  #lantern-head b{font-size:13px}
}
@media(max-width:365px),(min-width:800px) and (max-width:995px) and (min-aspect-ratio:6/5){
  #lantern-head header{gap:5px}
  #lantern-head b{font-size:12px}
  #lantern-head .hp-gauge{font-size:11px}
  #lantern-head .portrait{width:32px;height:32px}
  #lantern-head p{font-size:13px;padding-inline:13px}
}
body.lantern.journey:not(.cutting):not(.picking) :is(#panel-top,#pause-btn){display:block!important}
body.lantern.journey.picking :is(#panel-bottom,#prompt,#hint,#banner){display:none}
body.lantern.journey :is(#prompt,#hint){background:#20564ce6;border-radius:2px;box-shadow:0 2px #61351885}
body.lantern.journey #lantern-head header,body.lantern.journey #lantern-head p{display:none}
body.lantern.journey #lantern-head{top:calc(93px + env(safe-area-inset-top));pointer-events:none}
body.lantern.journey #lantern-head meter{height:11px;display:block;margin-left:6vw;width:min(59vw,255px)}
body.lantern.journey #lantern-head meter[hidden]{display:none}
body.lantern.journey #lantern-head #foe-life{background:linear-gradient(110deg,#843329,#5f291c);border-color:#ffe2ab;border-radius:2px;box-shadow:0 2px #542518}
body.lantern.journey #lantern-head #foe-life i{background:#b58965;box-shadow:none;height:9px}
body.lantern.journey #lantern-head #foe-life u{background:linear-gradient(#ffa561,#ed552c);box-shadow:none}
@media(min-width:800px) and (min-aspect-ratio:6/5){body.lantern.journey #foe-life{top:8px;left:max(50%,calc(360px + 14vw))}}
@media(min-width:520px) and (max-width:799px) and (max-height:540px) and (orientation:landscape){
  body.lantern.journey #lantern-head:has(#foe-life:not([hidden])){top:63px;left:auto;right:94px;transform:none;width:216px}
  body.lantern.journey #lantern-head #foe-life{margin:0;width:100%;padding:2px 9px 5px}
  body.lantern.journey #lantern-head #foe-life i{height:6px}
}
body.lantern.journey #upgrade{z-index:42}
body.lantern.journey #reroll-ad[hidden]{display:none}
${folioStyle}
`;
export function mountBook(){
  if(!window.__PT_MOBILE__){const css=document.createElement('style');css.textContent=style;document.head.append(css);}
  document.body.classList.add('lantern');
  document.body.insertAdjacentHTML('beforeend',`
    <div id="lantern-head"><header><div class="portrait"></div><b></b><div class="hp-gauge" id="hero-life"><em></em><span></span><i><u></u></i></div><button aria-label="暂停">Ⅱ</button><button id="intro-profile-btn" aria-label="阿绫的属性与旅途信息" title="人物属性 C · 旅途信息 I"></button></header>
    <div class="hp-gauge" id="foe-life" hidden><em></em><span></span><i><u></u></i></div><p></p><meter min="0" max="1" hidden></meter></div>
    <section id="lantern-talk" hidden><header><span></span><div></div></header><article><h3></h3><p></p><footer><small></small><button></button></footer></article></section>
    <section id="farewell-page" hidden></section>
    <div id="night-caption" hidden></div>
    <section id="lantern-leaf" hidden><article><small></small><h2></h2><p></p><aside></aside><div></div></article></section>
    <div id="last-night" hidden>引灯没有回来。</div>`);
  if(window.__PT_MOBILE__)return;
  document.getElementById('intro-profile-btn').onclick=()=>document.getElementById('profile-btn').click();
  document.getElementById('farewell-page').append(mountFolio('farewell'));
  document.getElementById('lantern-talk').prepend(mountFolio('vigil'),mountFolio('morning'));
}

export function portrait(day){
  const hp=document.getElementById('hp');
  hp.face=document.getElementById(day?'home-cast':'aling');
  hp.boy=day;
  if(window.__PT_MOBILE__)return;
  const slot=document.querySelector('#lantern-head .portrait');
  const img=document.getElementById(day?'home-cast':'aling').cloneNode();
  img.removeAttribute('id');
  slot.classList.toggle('day',day);
  slot.replaceChildren(img);
}
export function showLeaf(g,title,body,buttons,gear=[]){
  g.state='leaf';g.keys.clear();g.stick.release();
  document.body.classList.add('picking');
  const el=document.getElementById('lantern-leaf');
  el.querySelector('small').textContent=g.story.page?'第一册　初灯草甸　·　'+g.story.page+' / 10':'序章　最后一盏灯';
  el.querySelector('h2').textContent=title;
  el.querySelector('p').textContent=body;
  const aside=el.querySelector('aside');
  aside.replaceChildren();
  gear.forEach((item,i)=>{
    const label=document.createElement('label'),radio=document.createElement('input');
    radio.type='radio';radio.name='gear';radio.value=i;radio.checked=!i;
    label.append(radio,item);aside.append(label);
  });
  const actions=el.querySelector('div');
  actions.replaceChildren();
  for(const [name,desc,fn] of buttons){
    const b=document.createElement('button'),strong=document.createElement('strong');
    strong.textContent=name;b.append(strong,desc);
    b.onclick=()=>{
      if(el.hidden)return;
      el.hidden=true;document.body.classList.remove('picking');
      g.state='play';fn(Number(aside.querySelector('input:checked')?.value||0));
    };
    actions.append(b);
  }
  el.hidden=false;el.querySelector('article').scrollTop=0;
}

export const dialogue=[
  [
    ['阿笺　·　临行前','娘，灯市都散了。\n你还要去给谁送灯呀？'],
    ['阿绫','还有一盏落灯。有人走的时候，没来得及把话说完。娘替他送去。'],
    ['阿笺','那我留着门口的灯。你和引灯，谁先回来，我就给谁开门。'],
    ['阿绫　·　灯市外山道','风停了。灯穗怎么还在往后飘？\n墨潮来了，得护住这盏灯！'],
    ['山顶还有一盏灯','向上拖动，跟着流萤沿山道走位。\n纸钉自动追敌、吸血。被困时用燃灯破围。']
  ],
  [
    ['草甸灯灵','拾灯人，初灯草甸的星光能化作祝福。击退墨怪，拾光升级后点「选祝福」，让纸钉飞得更远，或让灯火更旺！']
  ]
];
export function lineAt(page,index){
  const el=document.getElementById('lantern-talk');
  const lines=dialogue[page],last=index===lines.length-1;
  el.hidden=false;
  if(!index){
    el.classList.toggle('home',!!page);
    el.querySelectorAll('.folio-art').forEach((art,i)=>art.hidden=i!==page);
    el.querySelector('header span').textContent=page?'第一册 · 初灯草甸':'序章 · 灯市外山道';
    el.querySelector('header div').textContent=page?'草甸初灯':'最后一盏灯';
  }
  el.classList.toggle('playable',!!page||last);
  const desk=!window.__PT_MOBILE__&&navigator.maxTouchPoints===0;
  el.querySelector('h3').textContent=lines[index][0];
  const message=el.querySelector('p');
  message.textContent=last&&desk?lines[index][1].replace('向上拖动','按 W 或 ↑'):lines[index][1];
  if(index&&!window.__PT_MOBILE__&&!matchMedia('(prefers-reduced-motion:reduce)').matches)
    message.animate([{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:215});
  const marks=el.querySelector('small');
  if(last&&!page&&desk)marks.textContent='空格 燃灯 · K 纸鹤 · J 翻滚';
  else{
    marks.setAttribute('aria-label','第 '+(index+1)+' 句，共 '+lines.length+' 句');
    marks.replaceChildren(...lines.map((_,i)=>{
      const mark=document.createElement('i');
      mark.className=i===index?'now':i<index?'passed':'';
      return mark;
    }));
  }
  el.querySelector('button').textContent=last?(page?'出发':'迎战墨潮'):'继续';
  return last;
}
export function gauge(id,name,hp,max){
  const el=document.getElementById(id);
  el.hidden=false;
  const value=Math.ceil(hp)+' / '+max;
  if(el.dataset.hp===value&&el.dataset.name===name)return;
  el.dataset.hp=value;el.dataset.name=name;
  el.querySelector('em').textContent=value;
  el.querySelector('span').textContent=name;
  el.querySelector('u').style.transform='scaleX('+Math.max(0,hp/max)+')';
}
