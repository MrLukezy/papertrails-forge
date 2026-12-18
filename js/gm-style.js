export const gmStyle=`
body.gm-open #cursor,body.gm-combat #cursor,#gm-root [hidden]{display:none!important}
body.gm-open,body.gm-combat{cursor:auto}
#gm-root{
  --gm-gold:#f3cf8e;--gm-cream:#faebcc;--gm-mist:#acc1b8;--gm-line:#d9be8638;
  --gm-font:"STKaiti","KaiTi","Noto Serif SC",var(--serif);
  color:var(--gm-cream);font:15px/1.5 system-ui,"Microsoft Yahei",sans-serif;letter-spacing:0;
}
#gm-menu,#gm-tools{visibility:visible!important;z-index:1000;cursor:auto;position:fixed}
#gm-root :is(h1,p){margin:0}
#gm-root h1{color:var(--gm-cream);font:bold clamp(24px,2.5vw,35px)/1.2 var(--gm-font);letter-spacing:.07em}
#gm-root button,#gm-root select,#gm-seed{
  color:inherit;background:transparent;font:inherit;letter-spacing:inherit;cursor:pointer;
  border:1px solid var(--gm-line);border-radius:6px;touch-action:manipulation;padding:8px 14px;
}
#gm-root button{white-space:nowrap;transition:color .15s, background .15s, border-color .15s}
#gm-root button:is(:hover,[aria-pressed=true]){background:#dcc38417;border-color:#e3bb70a1;color:var(--gm-gold)}
#gm-root :focus-visible{outline:2px solid #ffce74;outline-offset:-3px}
#gm-root button.gm-go{
  background:linear-gradient(#c25437,#9c331e);border-color:#e9a766;color:#fff3d3;
  font:bold 20px/1.3 var(--gm-font);letter-spacing:.08em;box-shadow:inset 0 0 0 3px #96301b,inset 0 0 0 4px #f7ba7759,0 3px 8px #10171152;
}
#gm-root button.gm-go:hover{background:#d85632}
#gm-menu{
  inset:0;display:grid;place-items:center;overflow:auto;overscroll-behavior:contain;
  background:radial-gradient(ellipse at 33% -14%,#34635b,transparent 66%),linear-gradient(135deg,#102f30,#091d22);
  padding:max(16px,env(safe-area-inset-top)) 2vw max(16px,env(safe-area-inset-bottom));
}
.gm-shell{width:min(100%,1510px);height:min(94dvh,955px);min-height:580px;min-width:0;display:grid;grid-template-rows:auto minmax(0,1fr)}
.gm-top,.gm-brand,.gm-end,#gm-root nav,.gm-meta,.gm-sheetbar,.gm-sheetbar>div,.gm-seed,.gm-label,#gm-tools,.gm-fightname,.gm-transport{display:flex;align-items:center;gap:10px}
.gm-top{padding:0 4px 16px;justify-content:space-between}
.gm-brand{color:var(--gm-gold);font:bold 28px/1 var(--gm-font);letter-spacing:.11em}
.gm-brand svg{filter:drop-shadow(0 2px 10px #f5b9434a)}
.gm-brand small{font:600 13px/1.1 system-ui;letter-spacing:.08em;border:1px solid #e7c08096;border-radius:4px;padding:3px 6px}
.gm-end{color:var(--gm-mist);font-size:13px;min-width:198px;justify-content:flex-end}
#gm-root #gm-back{color:var(--gm-gold)}
#gm-root nav{background:#04181c6b;border:1px solid var(--gm-line);border-radius:8px;padding:3px;gap:1px}
#gm-root nav button{border:0;color:#c2d3c3;padding:6px 12px}
#gm-root nav button[aria-pressed=true]{color:#183533;background:linear-gradient(#fae3b3,#debd81);box-shadow:0 1px 6px #0003}
#gm-root .gm-top nav button{padding:8px clamp(16px,3vw,46px);font:bold 19px/1.25 var(--gm-font);letter-spacing:.05em}
#gm-atlas,#gm-bestiary{
  min-height:0;min-width:0;display:grid;overflow:hidden;background:#0b2427b0;
  border:1px solid #ddbe7d70;box-shadow:0 10px 45px #0013176b,inset 0 0 0 4px #0c25252e;border-radius:14px;
}
#gm-atlas{grid-template-columns:clamp(192px,17vw,242px) minmax(0,1fr) clamp(228px,20vw,284px);grid-template-rows:auto minmax(0,1fr)}
.gm-pages,.gm-points{display:flex;flex-direction:column;min-height:0;background:#fff9c905}
.gm-pages{grid-row:span 2;border-right:1px solid var(--gm-line)}
.gm-points{border-left:1px solid var(--gm-line)}
.gm-label{font-size:14px;letter-spacing:.12em;color:var(--gm-gold);padding:18px 20px 12px;white-space:nowrap}
.gm-label:before{content:"";width:7px;height:7px;transform:rotate(45deg);background:#d8b575;box-shadow:0 0 9px #ffe29140}
.gm-label:after{content:"";height:1px;background:linear-gradient(90deg,var(--gm-line),transparent);flex:1}
.gm-label small{color:var(--gm-mist);letter-spacing:0}
#gm-page{display:none}
#gm-root :is(#gm-points,#gm-pages,.gm-roster,.gm-monster,#gm-viewport){scrollbar-width:thin;scrollbar-color:#c9ac744f transparent}
#gm-points,#gm-pages{padding:0 10px 12px;position:relative;overflow:auto}
#gm-root :is(#gm-pages,#gm-points) button{display:flex;gap:10px;align-items:center;width:100%;height:clamp(40px,6.5vh,59px);border:1px solid transparent;padding:0 8px;text-align:left}
#gm-root :is(#gm-pages,#gm-points) button[aria-pressed=true]{border-color:#e1c18b6e;background:linear-gradient(94deg,#b896572e,#795a2d28);color:#ffe2a8}
#gm-root :is(#gm-pages,#gm-points) b{font:600 clamp(16px,1.28vw,19px)/1.3 var(--gm-font)}
#gm-root :is(#gm-pages,#gm-points) small{margin-left:auto;font-size:12px;color:var(--gm-mist)}
#gm-pages i,#gm-points i{font:500 14px/26px Georgia,serif;width:24px;text-align:center;color:var(--gm-gold)}
#gm-pages button:first-child i{font:500 15px/26px var(--gm-font)}
#gm-root #gm-points button{height:clamp(36px,4.9vh,55px)}
#gm-points i{position:relative;border-radius:50%;background:#153637;border:1px solid #c9b78877;width:24px;height:24px;line-height:22px}
#gm-points button[aria-pressed=true] i{background:#ae4227;color:white;border-color:#edba6f}
#gm-points button+button i:before{content:"";background:#cfb57266;width:1px;height:calc(clamp(36px,4.9vh,55px) - 24px);position:absolute;bottom:23px;left:50%}
.gm-meta{grid-column:span 2;justify-content:space-between;min-width:0;padding:18px 24px;border-bottom:1px solid var(--gm-line)}
.gm-meta span{display:block;font-size:14px;color:#c6d2c4;margin-top:5px}
.gm-seed{color:var(--gm-gold);white-space:nowrap;font-size:13px}
.gm-seed label{background:#0002;border:1px solid var(--gm-line);border-radius:6px;padding-left:10px}
#gm-seed{user-select:text;cursor:text;font:14px/1.4 Consolas,monospace;width:107px;color:var(--gm-cream);padding:8px 9px;border:0}
#gm-sheet{display:flex;flex-direction:column;gap:12px;min-height:0;min-width:0;padding:16px 22px 22px}
.gm-sheetbar{justify-content:space-between;gap:5px;font-size:14px;color:var(--gm-gold)}
#gm-root .gm-sheetbar>div button{padding:7px 12px}
#gm-viewport{flex:1;min-height:0;min-width:0;overflow:auto;display:flex;align-items:center;justify-content:center}
#gm-chart{aspect-ratio:4/3;max-width:100%;max-height:100%;width:auto;height:auto;display:block;cursor:zoom-in;box-shadow:0 3px 16px #020d0a59;border-radius:5px}
#gm-sheet.gm-large{position:fixed;inset:0;z-index:2;background:#0a2125fa;padding:12px}
.gm-large #gm-chart{cursor:zoom-out}
.gm-large .gm-sheetbar{padding-top:env(safe-area-inset-top);width:min(100%,1180px);margin:auto}
.gm-actions{margin-top:auto;border-top:1px solid var(--gm-line);padding:13px 16px 14px;display:grid;gap:10px}
.gm-actions b{font:600 21px/1.2 var(--gm-font);color:var(--gm-gold)}
.gm-actions p{color:#c8d4c6;font-size:14px;min-height:1.5em}
#gm-root .gm-actions button{width:100%;padding:11px 4px}
#gm-bestiary{grid-template-columns:minmax(0,1.65fr) minmax(330px,1fr)}
.gm-roster,.gm-monster{overflow-y:auto;padding:0 clamp(15px,2vw,36px) 16px}
.gm-roster .gm-label{padding-left:4px}
.gm-tiles{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:clamp(6px,.9vw,16px)}
#gm-root .gm-tiles button{display:flex;flex-direction:column;align-items:center;gap:3px;padding:9px 3px 11px;background:radial-gradient(ellipse at 50% 35%,#9a936242,transparent),#2643415c}
#gm-root .gm-tiles button:is(:hover,[aria-pressed=true]){background:radial-gradient(ellipse at 50% 38%,#db9a4d80,#67341f85);border-color:var(--gm-gold)}
.gm-tiles canvas{height:clamp(68px,13vh,136px);width:100%;object-fit:contain;filter:drop-shadow(0 6px 4px #0004)}
.gm-tiles b{font:600 19px/1.3 var(--gm-font)}
.gm-tiles small,.gm-notes small{color:#c1cdbc;font-size:13px}
.gm-monster{display:flex;flex-direction:column;align-items:center;border-left:1px solid var(--gm-line);background:radial-gradient(ellipse at 50% 23%,#365954,#142e2e 72%)}
.gm-portrait{position:relative;min-height:150px;flex:1;width:100%;display:grid;place-items:center;isolation:isolate}
.gm-portrait:before{content:"";height:80%;aspect-ratio:1;position:absolute;border:1px solid #ecd19c45;z-index:-1;border-radius:50%;outline:1px dashed #e6c8923b;outline-offset:9px;background:radial-gradient(circle,#ffdc7b36,transparent 68%)}
#gm-face{position:absolute;width:85%;height:82%;object-fit:contain;filter:drop-shadow(0 9px 10px #0d211a8a)}
.gm-notes{display:grid;gap:clamp(10px,1.9vh,20px);width:100%;text-align:center}
#gm-role{color:var(--gm-gold);font-size:14px;letter-spacing:.1em}
#gm-stats{display:flex;padding:13px 0;border-block:1px solid var(--gm-line);color:#c6d9cc;font-size:13px}
#gm-stats span{flex:1}
#gm-stats b{display:block;color:var(--gm-cream);font-size:16px;margin-top:3px}
#gm-answer{font-size:15px}
#gm-root #gm-target button{flex:1}
#gm-root #gm-play{padding:13px}
#gm-tools{left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom))}
#gm-root #gm-open,#gm-fight{background:#0d2f30f2;box-shadow:0 2px 10px #0003;border:1px solid #e8b8788c;border-radius:10px}
#gm-root #gm-open{color:var(--gm-gold);font:bold 16px/22px Georgia;padding:10px 13px}
#gm-fight{display:flex;gap:20px;padding:8px;align-items:center}
.gm-fightname{text-align:center}
.gm-fightname div{min-width:150px}
.gm-fightname small{display:block;color:var(--gm-gold)}
#gm-root .gm-fightname button{font-size:24px;padding:0 12px}
#gm-root .gm-transport button{padding:7px 10px}
body.gm-combat.lantern :is(#panel-top,#pause-btn,#lantern-head,#trail-map,#trail-gift,#profile-btn,#visit,#prompt,#build){visibility:hidden!important;pointer-events:none!important}
body.gm-combat #gm-tools{left:50%;transform:translateX(-50%);bottom:auto;top:max(12px,env(safe-area-inset-top))}
@media(max-width:1080px){
 #gm-menu{padding-inline:12px}
 #gm-sheet{padding:12px}
 .gm-meta{padding:14px}
 #gm-atlas{grid-template-columns:187px minmax(0,1fr) 215px}
 #gm-pages,#gm-points{padding-inline:6px}
 #gm-root :is(#gm-pages,#gm-points) button{gap:6px}
 .gm-end span{display:none}
 #gm-root .gm-sheetbar button,#gm-root .gm-sheetbar>div button{font-size:13px;padding:7px}
}
@media(max-width:850px){
 #gm-menu{padding:10px;display:block;padding-top:max(10px,env(safe-area-inset-top))}
 .gm-shell{height:auto;min-height:0}
 .gm-top{flex-wrap:wrap;padding:0 0 10px;gap:7px}
 .gm-brand{font-size:22px;gap:5px}
 .gm-brand svg{height:34px;width:30px}
 .gm-end{min-width:0}
 .gm-end:has([hidden]){display:none}
 #gm-root .gm-top nav button{font-size:16px;padding:7px 12px}
 #gm-atlas{grid-template-columns:minmax(0,1fr);grid-template-rows:auto}
 .gm-pages,.gm-meta{grid-column:auto;grid-row:auto;padding:9px 12px}
 .gm-pages{border:0;flex-direction:row;align-items:center;gap:10px}
 .gm-label{padding:7px 0}
 #gm-pages,#gm-title{display:none}
 #gm-root #gm-page{display:block;flex:1;width:0;min-width:0;padding:9px;background:#153737;color:var(--gm-cream)}
 .gm-meta{flex-direction:column;align-items:flex-start;gap:8px;padding-top:2px}
 .gm-meta span{margin:0;font-size:13px}
 .gm-seed{width:100%;justify-content:space-between}
 #gm-root #gm-random,#gm-seed{padding-block:5px}
 #gm-sheet{gap:8px;padding:8px}
 .gm-sheetbar>div{gap:4px}
 #gm-root .gm-sheetbar button,#gm-root .gm-sheetbar>div button{font-size:12px;padding:7px 5px}
 #gm-sheet:not(.gm-large) #gm-chart{width:min(100%,65vh)}
 #gm-viewport{flex:auto}
 .gm-large #gm-viewport{justify-content:flex-start;align-items:flex-start;flex:1}
 .gm-large #gm-chart{width:min(1030px,200vw);min-width:min(1030px,200vw);max-width:none;max-height:none;margin:auto}
 .gm-points{min-width:0;padding:0 10px;border:none}
 .gm-points .gm-label{display:none}
 #gm-points{display:flex;padding:0 0 6px;gap:6px}
 #gm-root #gm-points button{width:auto;gap:5px;flex-shrink:0;padding:0 8px;border-color:var(--gm-line)}
 #gm-points button i:before,#gm-here{display:none}
 .gm-actions{grid-template-columns:1fr 1fr;gap:7px;padding:8px 0 12px}
 .gm-actions p{grid-column:span 2;min-height:0}
 #gm-bestiary{display:flex;flex-direction:column}
 .gm-roster,.gm-monster{overflow:visible;padding:4px 10px 10px}
 .gm-tiles{gap:6px}
 .gm-tiles canvas{height:clamp(44px,12vw,85px)}
 #gm-root .gm-tiles button{padding:4px 1px;gap:0}
 .gm-tiles b{font-size:15px}
 .gm-tiles small{display:none}
 .gm-monster{border-left:0;border-top:1px solid var(--gm-line);display:block}
 .gm-portrait{width:30%;float:left;min-height:120px}
 .gm-portrait:before{max-width:100%;height:auto;width:90%}
 .gm-notes{display:block}
 .gm-notes>*{margin-top:6px!important}
 #gm-root .gm-notes h1{font-size:21px}
 #gm-stats{padding:8px 0}
 #gm-stats b,#gm-answer{font-size:13px}
 #gm-root #gm-play{width:100%;padding:10px}
 .gm-notes small{display:block}
 #gm-fight{flex-direction:column;gap:4px;padding:5px}
 .gm-fightname{font-size:14px;justify-content:space-between;width:100%}
 .gm-transport{gap:5px;font-size:13px}
 #gm-root .gm-transport button{padding:7px}
 body.gm-combat #gm-tools{gap:4px;top:max(5px,env(safe-area-inset-top))}
 #gm-root #gm-open{font-size:14px;padding:7px}
}
@media(max-width:510px){
 #gm-root .gm-top nav{order:3;width:100%}
 #gm-root .gm-top nav button{flex:1}
 .gm-end{font-size:12px}
 #gm-root #gm-back{padding:5px 10px}
}
@media(max-height:500px) and (orientation:landscape){
 #gm-menu{display:block}
 #gm-fight{flex-direction:row;gap:8px}
 .gm-fightname small{display:inline-block;margin-left:6px}
 body.gm-combat #gm-tools{top:4px}
}
`;
