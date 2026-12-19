const $=id=>document.getElementById(id);
const style=`
#lantern-talk.scene{background:linear-gradient(transparent 44%,#14101cbb 75%,#100e1afa)}
#lantern-talk.scene header,#lantern-talk.scene .folio-art{display:none}
#lantern-talk.scene::after{background:none}
#lantern-talk.scene article{width:min(86%,620px);left:50%;right:auto;transform:translateX(-50%);bottom:5vh}
#lantern-talk.scene h3{font-size:1.22em}
#lantern-talk.scene p{min-height:2.9em}
@media(max-height:510px) and (min-aspect-ratio:5/4){#lantern-talk.scene article{width:44%;left:54%;transform:none;bottom:2vh}#lantern-talk.scene{background:linear-gradient(90deg,transparent 32%,#0e0d17e6 64%)}}
#trail-map{position:fixed;z-index:6;right:12px;top:calc(108px + env(safe-area-inset-top));padding:3px;background:linear-gradient(160deg,#fff9e4,#ffe9bf);border:1px solid #c9975c;box-shadow:0 2px #99592f,1px 4px 2px #41240f52;border-radius:2px;overflow:hidden;cursor:pointer;color:#5d351e;font:600 12px var(--serif)}
#trail-map canvas{display:block;width:clamp(66px,18vw,74px);height:auto;margin:auto;background:#254b45;outline:1px solid #995d2e6e}
#trail-map b{display:block;line-height:20px;font-size:11px;color:#a63823}
#trail-map.safe b{color:#20564c}
#trail-map.big b{line-height:30px;font-size:14px}
#trail-tools{position:fixed;z-index:6;top:calc(105px + env(safe-area-inset-top));left:13px;display:flex;align-items:center;gap:6px;min-height:44px;max-width:calc(100vw - 113px);pointer-events:none}
#trail-gift{position:relative;pointer-events:auto;flex:none;font:600 14px/1.55 var(--serif);min-height:38px;border-radius:2px;border:1px solid #ffedb6;color:#fff5d6;padding:5px 12px;box-shadow:0 2px #743419,1px 4px 3px #54290e45;cursor:pointer;touch-action:manipulation;
  background:linear-gradient(112deg,transparent calc(var(--glint,-50%) - 18%),#ffefb76b var(--glint,-50%),transparent calc(var(--glint,-50%) + 18%)),linear-gradient(142deg,#c54525,#962d1f)}
#trail-hint{min-width:0;height:44px}
#trail-lamp{position:fixed;top:0;left:0;z-index:4;width:76px;height:36px;pointer-events:none}
#trail-tools.teach #trail-gift{outline:2px solid #ffcf55;outline-offset:2px}
#trail-tools.teach #trail-hint{cursor:pointer;pointer-events:auto;touch-action:manipulation}
@keyframes trail-point{to{transform:translateX(4px)}}
#trail-tools.point #trail-hint{animation:trail-point .65s ease-in-out infinite alternate}
#trail-gift:before{content:'✦';color:#ffe09b;margin-right:7px}
#trail-gift:after,#trail-map:after{content:'';position:absolute;top:0;right:0;border:4px solid transparent;border-top-color:#ebc48c;border-right-color:#ebc48c}
#trail-gift:active,#visit:active{translate:0 2px}
body:has(#foe-life:not([hidden])) #trail-tools{top:calc(152px + env(safe-area-inset-top))}
body:is(.cutting,.picking,:has(#pause.on,#profile.on,#trail-map.big)) :is(#trail-tools,#trail-lamp){display:none}
@media(max-height:670px) and (orientation:portrait){
  #visit{font-size:13px}
  #trail-map:not(.big) canvas{display:none}
  #trail-map:not(.big){min-width:76px}
}
#trail-map span{display:block;line-height:18px;padding-top:2px}
@media(max-width:799px),(max-aspect-ratio:6/5){
  body:has(#foe-life:not([hidden])) #trail-map:not(.big){top:calc(var(--boss-map-top,151px) + env(safe-area-inset-top))}
}
body:has(#trail-map.big) :is(#pause-btn,#light-btn,#roll-btn,#crane-btn,#potions .pot,#stickZone){pointer-events:none}
#trail-map.big{left:50%;right:auto;top:50%;transform:translate(-50%,-50%);z-index:31;box-shadow:0 0 0 150vmax #0f1b2699}
#trail-map.big canvas{width:min(82vw,calc(90dvh - 72px),410px);height:auto}
#trail-map.big span{padding:6px 6px 12px}
.cutting #ink-alert,.picking #ink-alert,body:has(#trail-map.big) #ink-alert{display:none}
.cutting #trail-map,.picking #trail-map,.cutting #visit,.picking #visit,#trail-map.big+#visit{display:none}
#visit{position:fixed;z-index:6;bottom:23%;left:50%;transform:translateX(-50%);padding:8px 16px;background:#20564c;color:#fff0c9;border:1px solid #ffda85;border-radius:2px;box-shadow:0 2px 0 #633720;cursor:pointer;font:600 14px var(--serif);white-space:nowrap}
#visit:before{content:'✦';margin-right:6px;color:#ffd36b}
@media(max-width:620px) and (orientation:portrait){#visit{bottom:calc(202px + env(safe-area-inset-bottom));max-width:92vw;overflow:hidden;text-overflow:ellipsis}}
@media(min-width:800px) and (min-aspect-ratio:6/5){#trail-map{top:79px}#trail-map canvas{width:98px}#trail-map:not(.big) b{font-size:12px}}
@media(max-height:540px){#trail-map:not(.big) canvas{display:none}#trail-map:not(.big){top:calc(72px + env(safe-area-inset-top));min-height:32px;min-width:78px}}
@media(max-height:540px) and (min-width:520px) and (orientation:landscape){
  body.lantern.journey #trail-map:not(.big){--boss-map-top:9px;top:calc(9px + env(safe-area-inset-top));right:72px}
  #trail-tools:not(.teach) #trail-hint{position:fixed;top:calc(62px + env(safe-area-inset-top));right:87px}
  body:has(#foe-life:not([hidden])) #trail-tools:not(.teach) #trail-hint{top:calc(104px + env(safe-area-inset-top))}
}
`;
export function routeUI(book){
  if(!book.g.routeMounted){
    book.g.routeMounted=true;
    if(!window.__PT_MOBILE__){const css=document.createElement('style');css.textContent=style;document.head.append(css);}
    document.body.insertAdjacentHTML('beforeend','<button id="trail-map" aria-label="查看灯路图" hidden><b></b><canvas width="350" height="380"></canvas><span></span></button>');
    document.body.insertAdjacentHTML('beforeend','<button id="visit" type="button" hidden></button>');
    document.body.insertAdjacentHTML('beforeend','<div id="trail-tools"><button id="trail-gift" type="button" hidden></button><canvas id="trail-hint" role="status" hidden></canvas></div><canvas id="trail-lamp" hidden></canvas>');
  }
  $('visit').onclick=()=>book.interact();
  $('trail-gift').onclick=()=>book.openReward();
  if(!window.__PT_MOBILE__)$('trail-hint').onclick=()=>{if(book.tip==='blessing')book.openReward();};
  const map=$('trail-map');
  map.onclick=()=>{
    if(book.g.state!=='play'&&book.g.state!=='route'||book.talk)return;
    const large=map.classList.toggle('big');
    const g=book.g;
    g.keys.clear();g.stick.release();
    g.state=large?'route':'play';
    map.setAttribute('aria-label',large?'收起灯路图':'查看灯路图');
    paintMap(book);
  };
}
// 正篇和自绘草甸使用同一张底纸与桥位。山道保留深色底图。
export function chartPaper(c){
  c.setTransform(1,0,0,1,0,0);
  // 同一张浅色地形图在网页和微信缩放。纸面经纬线只作底纹，不干扰实际路线。
  const paper=c.createLinearGradient(0,0,350,380);
  paper.addColorStop(0,'#e7c98e');paper.addColorStop(.5,'#ffeec2');paper.addColorStop(1,'#e8ca8e');
  c.fillStyle=paper;c.fillRect(0,0,350,380);
  c.beginPath();
  for(let i=15;i<380;i+=32){c.moveTo(i,0);c.lineTo(i,380);c.moveTo(0,i);c.lineTo(350,i);}
  c.lineWidth=1;c.strokeStyle='#92582f24';c.stroke();
}
export function chartRiver(c,land){
  c.strokeStyle='#439c9b';c.lineWidth=4;c.beginPath();
  for(let x=-land.halfX;x<=land.halfX;x++)c.lineTo(x,land.riverAt(x));
  c.stroke();
  c.fillStyle='#98603a';
  for(const x of land.crossings)c.fillRect(x-1.7,land.riverAt(x)-2.45,3.4,4.9);
}
export function paintMap(b){
  const el=$('trail-map'),land=b.land;
  if(b.routeRun)return b.routeRun.paintMap(el);
  el.hidden=!b.page;
  if(!b.page)return;
  const p=b.g.player,roam=b.g.gm?.mode==='roam',goal=roam?null:b.destination;
  const caption=roam?'X '+Math.round(p.x)+'　Z '+Math.round(p.z):b.stage.atmosphere.name||'灯路图';
  const c=el.querySelector('canvas').getContext('2d');
  window.__PT_LANTERN__?.dirty();
  chartPaper(c);
  const big=el.classList.contains('big'),town=land.town;
  const local=!big&&land.inTown(p.x,p.z),k=big?Math.min(163/land.halfX,176/land.halfZ):local?9.32:4.8;
  const focus=local?town:p;
  c.translate(175,190);c.scale(k,k);if(!big)c.translate(-focus.x,-focus.z);c.lineJoin=c.lineCap='round';
  const dot=(o,r,col)=>{c.beginPath();c.arc(o.x,o.z,r,0,Math.PI*2);c.fillStyle=col;c.fill()};
  const {left,right,north,south,gates,gap}=town;
  const [east,west]=gates;
  c.fillStyle='#68bd966f';c.fillRect(left,north,right-left,south-north);
  c.beginPath();c.moveTo(west.x-gap,north);c.lineTo(left,north);c.lineTo(left,south);c.lineTo(right,south);
  c.lineTo(right,north);c.lineTo(east.x+gap,north);c.moveTo(east.x-gap,north);c.lineTo(west.x+gap,north);
  c.strokeStyle='#32775d';c.lineWidth=1.04;c.stroke();
  if(local){
    // 入村后，近景图只显示当前街巷。若目标在外，先标亮通往目标的那扇门。
    c.fillStyle='#719269';for(const o of land.blocked)if(land.inTown(o.x,o.z))c.fillRect(o.x-1.34,o.z-1,2.68,2);
    c.strokeStyle='#fff2c2';c.lineWidth=.56;c.beginPath();
    for(const o of gates){c.moveTo(o.x,north);c.lineTo(o.x,52);}
    for(const z of [44,52]){c.moveTo(left+2,z);c.lineTo(right-2,z);}
    c.stroke();
    for(const [x,name] of [[east.x,'东门'],[west.x,'西门']]){
      c.fillStyle='#673319';c.font='bold 4.6px serif';c.textAlign='center';c.fillText(name,x,north-2.32);
    }
    dot(land.master,1.42,'#ad5635');dot(land.cottage,1.42,'#c8546c');
    if(goal){
      const route=land.plan(p,goal),gate=route.find(o=>o.z<north);
      const target=land.inTown(goal.x,goal.z)?goal:gates.find(o=>o.x===gate?.x);
      c.beginPath();c.moveTo(p.x,p.z);
      for(const o of route){
        if(!land.inTown(o.x,o.z))break;
        c.lineTo(o.x,o.z);
      }
      if(target){
        c.lineTo(target.x,target.z);c.strokeStyle='#ad5219';c.lineWidth=.83;c.stroke();
        dot(target,2.14,'#995216');dot(target,1.58,'#ffca2a');
      }
    }
    dot(p,2.07,'#182930');dot(p,1.58,'#fff');
    el.classList.add('safe');
    el.querySelector('b').textContent='灯村 · 安全';
    el.querySelector('span').textContent=caption;
    return;
  }
  for(const h of land.hamlets.slice(1)){
    c.save();c.translate(h.x,h.z);c.scale(h.rx,h.rz);
    c.beginPath();c.arc(0,0,1,0,Math.PI*2);
    c.fillStyle='#68bd966f';c.fill();
    c.strokeStyle='#32775d';c.lineWidth=.08;c.stroke();c.restore();
  }
  chartRiver(c,land);
  for(const [i,path] of land.paths.entries()){
    c.beginPath();for(const o of path)c.lineTo(o.x,o.z);
    const current=land.route.includes(path);
    c.strokeStyle=current?'#b25120':i<30?'#a87648':'#bd9a6b';c.lineWidth=current?2:1.03;c.stroke();
    if(current){c.strokeStyle='#ffba38';c.lineWidth=1;c.stroke();}
  }
  if(land.link){
    c.beginPath();for(const o of land.link)c.lineTo(o.x,o.z);
    c.strokeStyle='#b25120';c.lineWidth=2;c.stroke();
  }
  b.regions?.paint(c,k);
  for(const o of land.stops)dot(o,2.22,'#ac7656');
  if(!roam){
    for(const a of b.visits)if(!b.explored.includes(a.id))dot(a,1.65,'#d74c7c');
    land.forks.forEach((o,i)=>{if(b.stage.bonus[i].visible){
      dot(o,2.8,'#175c4e');dot(o,2.04,'#48d0b7');
    }});
    for(const v of land.camps)if(!v.readyAt){
      dot(v,big?2.08:1.85,'#742d2a');dot(v,big?1.5:1.24,'#dc472a');
    }
  }
  for(const e of b.g.enemies)if(!e.dead&&!e.hidden)dot(e,e.leader?3.65:1.86,'#b41915');
  if(big){
    c.fillStyle='#5d301e';c.strokeStyle='#ffeabd';c.lineWidth=3/k;c.font='bold '+(12/k)+'px serif';c.textAlign='center';
    for(const [name,x,z] of [['东林',24,10],['灯村',-6,65],['林灯道',-41,51],['旧院',-58,9],['渡口',-30,-8],['金麦田',-82,-103],['芦湾',14,-94],['学堂',55,-51],['堤岸',98,6],['风车',76,84]]){
      c.strokeText(name,x,z);c.fillText(name,x,z);
    }
  }
  if(goal){dot(goal,4.1,'#8d4518');dot(goal,3,'#ffbe14');dot(goal,1.15,'#fffad4');}
  if(b.warning?.visible)for(const o of b.warning.spots){
    dot(o,3.36,'#ffdf84');dot(o,2.64,'#cb362d');dot(o,1.08,'#fffddb');
  }
  dot(p,4.12,'#182930');dot(p,3.03,'#fff');
  const place=b.village;
  // 设计师可以自定义安全区名称。小签缩写长地名，保留「安全」。
  const safeName=place&&((place.name.length>3?place.name.slice(0,2)+'…':place.name)+' · 安全');
  el.classList.toggle('safe',!!place);
  if(roam){
    el.querySelector('b').textContent=big?'白 · 你　金 · 本页路线　碧色 · 安全区':safeName||'郊外 · 游览';
    el.querySelector('span').textContent=caption;
    return;
  }
  el.querySelector('b').textContent=big?'碧色 · 安全区　朱点 · 野怪':
    safeName||'郊外 · 警戒';
  el.querySelector('span').textContent=big?'白 · 你　金 · 目标　青 · 补给　粉 · 互动':caption;
}
export function roadLine(q){
  const el=$('lantern-talk'),line=q.scene[q.index];
  el.classList.add('scene','playable');el.hidden=false;
  el.querySelector('h3').textContent=line[0];
  el.querySelector('p').textContent=line[1];
  const label=el.querySelector('small');
  label.removeAttribute('aria-label');
  label.textContent='初灯草甸　·　'+(q.index+1)+' / '+q.scene.length;
  q.last=q.index===q.scene.length-1;
  el.querySelector('button').textContent=q.last?'动身':'继续';
}
