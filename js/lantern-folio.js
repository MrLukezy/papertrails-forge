// 画页固定在书框内，浮尘、火星及转场独立于角色图版。
export const folioStyle=`
#lantern-talk,#night-caption,#farewell-page{
  --gold:#ffda95;--base:#081824;--brush:"STKaiti","KaiTi","Kaiti SC","Songti SC",serif;
  position:fixed;inset:0;z-index:38;color:#fff3d7;overflow:hidden;
  font:400 clamp(17px,2.24vh,21px)/1.68 var(--brush);touch-action:manipulation
}
#lantern-talk{cursor:pointer;--pad:max(6.6vw,22px);isolation:isolate}
#lantern-talk.home{--base:#2b1815}
.folio-art,.folio-art img,.folio-art::after,#lantern-talk::after,.folio-dust{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.folio-art{background:var(--base);transition:opacity .52s ease-in-out}
.folio-art img{object-fit:cover;object-position:50% 44%;height:min(100%,190vw)}
.folio-art img:first-child{height:100%;opacity:.29;filter:blur(20px)}
.folio-art::after,#lantern-talk::after{content:""}
.folio-art::after{background:linear-gradient(transparent 62%,var(--base) 92%)}
#lantern-talk::after{background:linear-gradient(#120b19ad,transparent 24%,transparent 61%,#09081344 73%,#0f0d1c88)}
#lantern-talk.home::after{background:linear-gradient(#311b16c9,transparent 25%,transparent 61%,#2d191644 78%,#2d191655)}
#lantern-talk header,#lantern-talk article{position:absolute;z-index:2;left:var(--pad);right:var(--pad);text-shadow:0 2px 6px #180910e0}
#lantern-talk header{top:max(4.6vh,calc(env(safe-area-inset-top) + 14px))}
#lantern-talk header span{font:600 13px/1.7 var(--serif);letter-spacing:.34em;display:flex;align-items:center;gap:10px;color:var(--gold)}
#lantern-talk header span::after{content:"";width:4em;height:1px;background:linear-gradient(90deg,var(--gold),transparent)}
#lantern-talk header div{font:bold clamp(29px,4.7vh,50px)/1.42 var(--brush);letter-spacing:.09em;text-shadow:0 2px 6px #1b1010,0 0 15px #24122094}
#lantern-talk header div::after{content:"拾灯";display:inline-block;vertical-align:top;writing-mode:vertical-rl;margin:.5em 0 0 .45em;padding:3px 1px;background:#aa3322;border:1px solid #f8c691;color:#fff3c8;font:bold 11px/1.2 var(--brush);letter-spacing:1px;text-shadow:none;transform:rotate(4deg)}
#lantern-talk article{bottom:max(3.8vh,calc(env(safe-area-inset-bottom) + 12px))}
#lantern-talk h3{font:bold 1.04em/1.55 var(--brush);margin:0;display:flex;align-items:center;gap:12px;letter-spacing:.13em;color:var(--gold)}
#lantern-talk h3::after{content:"";flex:1;max-width:260px;height:1px;background:linear-gradient(90deg,#eab966ac,transparent)}
#lantern-talk p{margin:.38em 0 .5em;white-space:pre-line;min-height:3.36em;letter-spacing:.028em;text-wrap:pretty}
#lantern-talk footer{display:flex;align-items:center;justify-content:space-between}
#lantern-talk small{display:flex;gap:10px;align-items:center;color:var(--gold);font:14px var(--brush)}
#lantern-talk small i{display:block;width:6px;height:6px;border:1px solid #f5d3949c;transform:rotate(45deg)}
#lantern-talk small .passed{background:#dbac68}
#lantern-talk small .now{width:9px;height:9px;background:#ffdc90;box-shadow:0 0 8px #ffc24eb0}
#lantern-talk button{color:var(--gold);display:flex;align-items:center;gap:10px;font:600 16px/1.4 var(--brush);letter-spacing:.16em;border:0;cursor:pointer;background:none;padding:8px 4px 8px 16px;min-height:42px}
#lantern-talk button::after{content:"";width:10px;height:10px;border-right:1.5px solid;border-bottom:1.5px solid;transform:rotate(-45deg)}
#lantern-talk.playable .folio-art{opacity:0}
#lantern-talk.playable::after{background:linear-gradient(#110d1f6e,transparent 25%,transparent 48%,#110e1fdf 79%,#100d1ffa)}
#lantern-talk.playable button{padding:8px 17px;color:#fff2ce;background:#952f1e;border:1px solid #ebbc74;box-shadow:inset 0 0 0 3px #942a16,inset 0 0 0 4px #d9894f;border-radius:3px}
#lantern-talk.playable p{font-size:.92em}
#night-caption,#farewell-page{pointer-events:none}
#night-caption{z-index:39;display:flex;align-items:flex-end;justify-content:center;padding:0 18px 10vh;text-align:center;text-shadow:0 2px 6px #100827,0 1px 12px black;letter-spacing:.08em;font-size:clamp(19px,3vh,28px);background:linear-gradient(transparent 72%,#080618a8)}
#night-caption.shadow-name{align-items:flex-start;padding-top:max(10vh,env(safe-area-inset-top));color:#ffdc93;background:linear-gradient(#10091b9e,transparent 23%,transparent 84%,#10091b77);letter-spacing:.24em;font-size:clamp(22px,3.5vh,36px)}
#night-caption.shadow-name::before,#night-caption.shadow-name::after{content:"";width:11vw;height:1px;margin: .84em 12px;background:linear-gradient(90deg,transparent,#e9b870)}
#night-caption.shadow-name::after{transform:scaleX(-1)}
@media (orientation:landscape){#night-caption.shadow-name{align-items:center;justify-content:flex-start;padding:0 5vw;background:linear-gradient(90deg,#10091b88,transparent 32%,transparent 80%,#10091b44)}#night-caption.shadow-name::before,#night-caption.shadow-name::after{display:none}}
#farewell-page{--base:#16121f}
#farewell-page .folio-art img{object-position:55% 38%}
#farewell-page .folio-art::after{background:linear-gradient(transparent 72%,var(--base) 95%)}
#last-night{z-index:40;font-family:"STKaiti","KaiTi",serif}
.folio-dust{overflow:hidden}
.folio-dust i{width:4px;height:4px;position:absolute;border-radius:70% 0;background:#ffe398;box-shadow:0 0 6px #ffbc4e;animation:folio-drift ease-in-out infinite}
@keyframes folio-drift{0%,100%{opacity:0}10%,71%{opacity:.9}50%{transform:translate(25px,-14vh) rotate(120deg)}100%{transform:translate(-6px,-27vh) rotate(330deg)}}
@media(min-aspect-ratio:7/10){
  #lantern-talk:not(.playable) .folio-art img+img{width:max(50vw,55vh);height:100%;object-position:50% 45%;mask-image:linear-gradient(90deg,#000 74%,transparent)}
  #lantern-talk:not(.playable) .folio-art::after{background:linear-gradient(90deg,transparent 38%,var(--base) 64%,transparent)}
  #lantern-talk:not(.playable) :is(header,article){left:55%;right:6%}
  #lantern-talk:not(.playable) header{top:24%}
  #lantern-talk:not(.playable) article{bottom:22%}
  #lantern-talk.playable :is(header,article){width:min(88vw,490px);left:50%;transform:translateX(-50%)}
  #farewell-page .folio-art img+img{object-fit:contain;mask-image:linear-gradient(90deg,transparent calc(50% - 28.2vh),black calc(50% - 22vh),black calc(50% + 22vh),transparent calc(50% + 28.2vh));object-position:center}
}
@media(min-aspect-ratio:6/5){
  #lantern-talk:not(.playable) .folio-art img+img{width:58vw;object-position:50% 42%}
  #lantern-talk:not(.playable) :is(header,article){left:59%;right:9%}
  #lantern-talk:not(.playable) header div{font-size:clamp(34px,4vw,68px)}
}
@media(max-height:670px){
  #lantern-talk{font-size:16px}#lantern-talk article{bottom:max(12px,env(safe-area-inset-bottom))}
  #lantern-talk p{margin:.3em 0}
}
@media(max-height:520px){
  #lantern-talk{font-size:15px}
  #lantern-talk:not(.playable) header{top:10%}
  #lantern-talk:not(.playable) article{bottom:8%}
  #lantern-talk.playable header{display:none}
  #lantern-talk.playable article{width:44%;left:auto;right:3%;transform:none}
  #lantern-talk.playable::after{background:linear-gradient(90deg,transparent 40%,#120e20cc 67%,#120e20ef)}
  #lantern-talk.playable p{min-height:0}
}
/* 灯灵的小笺只在初见时翻开，战斗中的短提示仍交给常驻纸签。 */
#lantern-talk.home.playable:not(.scene)::after{background:linear-gradient(#4d260ca1,transparent 24%,transparent 64%,#512b1a65)}
#lantern-talk.home.playable:not(.scene) article{
  box-sizing:border-box;width:min(92vw,490px);left:50%;right:auto;transform:translateX(-50%);
  padding:14px clamp(17px,5vw,26px) 13px;color:#572e1a;text-shadow:none;
  border:1px solid #94512a;background:linear-gradient(115deg,#ffebbb,#fff6dc 56%,#f9db9f);
  box-shadow:inset 0 0 0 5px #fff0cd,inset 0 0 0 6px #ca9753,0 3px #c48a46,0 7px #6c3b1c,0 9px 12px #49230d66
}
#lantern-talk.home.playable:not(.scene) h3{color:#22564b}
#lantern-talk.home.playable:not(.scene) h3::before{content:"✦";color:#b53d1c}
#lantern-talk.home.playable:not(.scene) h3::after{background:linear-gradient(90deg,#c5793b,#c5793b19)}
#lantern-talk.home.playable:not(.scene) p{line-height:1.55}
#lantern-talk.home.playable:not(.scene) small{flex:1;margin-right:14px;background:#be7c383d;height:1px}
#lantern-talk.home.playable:not(.scene) small i{border-color:#c47a34;background:#ffe19e;box-shadow:none}
#lantern-talk.home.playable:not(.scene) small .now{background:#b94421}
@media(max-height:670px){
  #lantern-talk.home.playable:not(.scene) article{padding:10px 16px;font-size:15px;bottom:max(18px,env(safe-area-inset-bottom))}
  #lantern-talk.home.playable:not(.scene) button{min-height:36px;padding-block:5px}
}
@media(max-height:520px) and (min-aspect-ratio:5/4){
  #lantern-talk.home.playable:not(.scene) article{width:44%;left:auto;right:3%;bottom:50%;transform:translateY(50%)}
}
@media(prefers-reduced-motion:reduce){.folio-art{transition:none}.folio-dust{display:none}}
`;

export function mountFolio(id){
  const art=document.createElement('div'),dust=document.createElement('div');
  art.className='folio-art';dust.className='folio-dust';
  const img=document.getElementById(id);
  const wash=img.cloneNode();wash.removeAttribute('id');
  art.append(wash,img,dust);
  for(let i=0;i<26;i++){
    const mote=document.createElement('i');
    mote.style.cssText='left:'+i*43%100+'%;top:'+(15+(i*61)%98)+'%;animation-duration:'+(5+i%6)+'s;animation-delay:-'+(i*3.7%9)+'s';
    dust.append(mote);
  }
  return art;
}
