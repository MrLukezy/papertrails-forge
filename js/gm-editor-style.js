export const editorStyle=`
#gm-root .gm-top nav button{padding-inline:clamp(18px,2vw,36px)}
#gm-editor{
  display:grid;min-width:0;min-height:0;
  grid-template-columns:clamp(180px,16.5vw,248px) minmax(0,1fr) clamp(278px,23vw,340px);
  grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"head head head" "list paper props" "foot foot foot";
  background:#0b2427b0;border:1px solid #ddbe7d70;border-radius:14px;box-shadow:0 10px 45px #0013176b;overflow:hidden;
  font-size:14px;
}
#gm-editor *{scrollbar-width:thin;scrollbar-color:#c9ac745e transparent}
#gm-editor :is(input,select){color:#f8e7c4;min-width:0;font:inherit;line-height:1.5;background:#122f31;border:1px solid var(--gm-line);border-radius:5px;padding:6px 8px;user-select:text}
#gm-editor select{padding:8px 12px;cursor:pointer;max-width:280px}
#gm-editor input[type=number]{appearance:textfield;font-variant-numeric:tabular-nums}
#gm-editor input::-webkit-inner-spin-button,#gm-editor input::-webkit-outer-spin-button{appearance:none;margin:0}
#gm-editor button{font-size:14px;padding:7px 11px}
#gm-editor button:disabled{opacity:.38;cursor:default}
#gm-editor :is(.re-head,.re-files,.re-manage,.re-footer,.re-submit,.re-state,.re-line,.re-position,.re-info,.re-draw,.re-draw>div),#re-range,#re-mobs>div{
  display:flex;align-items:center;gap:8px;
}
.re-head{grid-area:head;padding:14px 18px;border-bottom:1px solid var(--gm-line)}
#gm-editor #re-page{color:var(--gm-gold);font:bold 20px/1.25 var(--gm-font)}
#re-seed{font:14px/1.6 Consolas,monospace;color:var(--gm-mist);margin-inline:8px}
#re-library{margin-left:auto}
#gm-editor .re-files button{color:var(--gm-gold)}
#gm-editor .re-itinerary{grid-area:list;display:flex;min-height:0;flex-direction:column;background:#fff9c905;border-right:1px solid var(--gm-line)}
#re-list{position:relative;min-height:0;overflow:auto;flex:1;padding:0 9px}
#gm-editor #re-list button{display:flex;align-items:center;gap:9px;border-color:transparent;text-align:left;width:100%;padding:10px 8px}
#gm-editor #re-list button[aria-pressed=true]{border-color:#dfbc73a6;background:linear-gradient(90deg,#c8994b32,#795a2d24)}
#re-list i,#re-number{font:15px/24px Georgia;color:#ffefd2;background:#1c524c;border:1px solid #efce9c88;border-radius:50%;min-width:26px;text-align:center}
#re-list .re-ambush i{background:#af4126}
#re-list .re-boss i{background:#76335a}
#re-list .re-territory i{background:#84421c}
#re-list span{font:600 17px var(--gm-font);overflow:hidden;text-overflow:ellipsis}
#re-list small{font-size:12px;color:#cfccab;margin-left:auto}
#gm-editor .re-manage{justify-content:center;border-top:1px solid var(--gm-line);padding:12px 6px}
#gm-editor .re-manage button{font-size:13px;padding:6px}
.re-paper{grid-area:paper;min-width:0;min-height:0;display:flex;flex-direction:column;padding:13px 18px 10px;gap:10px}
#gm-editor .re-draw{justify-content:space-between;gap:5px}
#gm-editor .re-draw>div{gap:3px}
#gm-editor .re-draw button{padding:6px 10px;color:#dfd6b9}
#gm-editor #re-fit{min-width:59px}
#gm-editor .re-draw button[aria-pressed=true],#gm-editor #re-roles button[aria-pressed=true]{background:linear-gradient(#fae3b3,#debd81);color:#1a3732;border-color:#edcc82}
.re-view{flex:1;min-height:0;min-width:0;display:flex;justify-content:center;align-items:center}
#re-chart{display:block;width:auto;height:auto;max-width:100%;max-height:100%;aspect-ratio:4/3;border-radius:5px;cursor:crosshair;touch-action:none;box-shadow:0 5px 18px #04171261}
#gm-editor .re-info{min-height:22px;justify-content:space-between;color:#c4d7c8;font-size:13px}
#re-xy{color:var(--gm-gold);font:12px Consolas,monospace;white-space:nowrap}
#re-hint.re-error{color:#ffad88}
.re-inspector{grid-area:props;scrollbar-gutter:stable;min-width:0;overflow:auto;border-left:1px solid var(--gm-line);background:#fff9c905;padding:17px}
#re-empty{color:#bdcec1;font:18px/1.8 var(--gm-font);text-align:center;margin:12vh auto}
#gm-editor .re-line{gap:5px}
#re-name{width:0;flex:1}
#gm-editor .re-line button{padding:6px 7px}
#gm-editor #re-remove{color:#ffb59c;font-size:13px}
.re-position{margin-top:10px}
.re-position label{display:flex;align-items:center;gap:8px;flex:1;color:var(--gm-mist);min-width:0;font-size:13px}
#gm-editor .re-position input{width:100%;padding-block:4px}
#re-roles{display:grid;grid-template-columns:1fr 1fr 1fr 1.4fr;gap:3px;margin:14px 0 10px}
#gm-editor #re-roles button{padding:7px 1px;font-size:13px}
#re-explain{font-size:13px;line-height:1.7;color:#c9daca}
#re-range{margin-top:9px;font-size:13px;color:var(--gm-gold);white-space:nowrap}
#gm-editor #re-radius{flex:1;accent-color:#e9bd6b;padding:0;margin:0}
#re-size{min-width:36px}
#re-spawns .gm-label{padding:12px 0 6px}
#gm-editor #re-mobs>div{padding:4px 6px;border-radius:6px;gap:4px}
#gm-editor #re-mobs>div.re-present{background:#f5ce7914}
#re-mobs canvas{height:31px;width:33px;object-fit:contain}
#re-mobs span{margin-right:auto;font-size:14px;color:#c4d0c0}
#re-mobs .re-present span{color:var(--gm-gold)}
#gm-editor #re-mobs button{padding:0;border-radius:5px;line-height:27px;width:29px;font-size:17px}
#gm-editor #re-mobs input{width:41px;text-align:center;background:#071d20a8;padding:3px 1px}
.re-footer{grid-area:foot;padding:12px 18px;border-top:1px solid var(--gm-line);justify-content:space-between;background:#173739}
#gm-editor .re-state{gap:15px;color:#c2d1c2}
#re-state{color:#a3d8b7;font-weight:500}
#re-state.re-dirty{color:#ffce8e}
#gm-editor #re-save{border-color:#e9ba72b3;color:var(--gm-gold);padding:10px 23px}
#gm-editor #re-run{padding:10px 28px;font:600 19px/1.28 var(--gm-font)}
@media(min-width:901px) and (max-height:900px){
 #gm-editor .re-inspector{padding-block:12px}
 #gm-editor #re-mobs>div{padding-block:2px}
 #gm-editor #re-mobs canvas{height:28px}
 #gm-editor #re-roles{margin:10px 0 6px}
 #gm-editor #re-spawns .gm-label{padding:7px 0 5px}
}
@media(max-width:1080px){
 #gm-editor{grid-template-columns:168px minmax(0,1fr) 254px}
 #gm-editor .re-inspector{padding:12px}
 #gm-editor .re-paper{padding-inline:10px}
 #gm-editor .re-draw button{padding:6px 7px;font-size:13px}
 #gm-editor .re-line button{padding:5px}
 #gm-editor #re-list button{padding:9px 4px;gap:5px}
 #gm-editor #re-list span{font-size:16px}
 #gm-editor .re-head{padding:10px}
 #gm-editor #re-library{max-width:200px}
 #gm-root .gm-top nav button{padding-inline:14px}
}
@media(max-width:900px){
 #gm-menu:has(#gm-editor:not([hidden])){display:block}
 .gm-shell:has(#gm-editor:not([hidden])){min-height:0;height:auto}
 #gm-editor{grid-template-columns:minmax(0,1fr);grid-template-rows:auto;grid-template-areas:"head" "paper" "list" "props" "foot";overflow:visible}
 #gm-editor .re-head{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px;padding:9px}
 #gm-editor #re-page{font-size:16px;padding:6px 8px;max-width:100%;width:100%}
 #re-seed{margin-left:auto;font-size:12px}
 #gm-editor #re-library{margin:0;width:100%;padding:6px 4px;font-size:12px;max-width:none}
 .re-files{margin-left:auto}
 #gm-editor .re-files button,#gm-editor .re-manage button{font-size:12px;padding:5px 8px}
 #gm-editor .re-itinerary{border:0;min-width:0}
 #gm-editor .re-itinerary>.gm-label{display:none}
 #gm-editor .re-manage{justify-content:flex-start;gap:6px;padding:6px 9px;border:0}
 #gm-editor .re-paper{padding:8px;gap:6px}
 #gm-editor .re-draw button{padding:6px;font-size:12px}
 #gm-editor #re-fit{min-width:43px}
 #re-chart{width:min(100%,620px)}
 #re-list{display:flex;flex:0 0 auto;gap:4px}
 #gm-editor #re-list button{border-color:var(--gm-line);max-width:165px;padding:5px;flex:0 0 auto;width:auto}
 #gm-editor .re-inspector{border:0;padding:10px;overflow:visible;scrollbar-gutter:auto}
 #gm-editor #re-empty{display:none}
 #gm-editor .re-info{font-size:12px}
 #gm-editor #re-xy{display:none}
 #gm-editor #re-roles{margin:9px 0}
 #re-mobs{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:3px}
 #gm-editor #re-mobs>div{gap:2px;padding:4px 2px}
 #gm-editor #re-mobs canvas{height:23px;width:23px}
 #gm-editor #re-mobs span{font-size:12px}
 #gm-editor #re-mobs input{width:30px}
 #gm-editor #re-mobs button{width:24px;line-height:28px}
 #gm-editor .re-footer{padding:8px;position:sticky;bottom:0;z-index:1;box-shadow:0 -4px 10px #08181844;gap:4px}
 #gm-editor .re-state{display:block;font-size:11px;white-space:nowrap}
 #re-state{display:block;font-size:12px}
 #gm-editor #re-save{padding:9px;font-size:13px}
 #gm-editor #re-run{padding:10px 12px;font-size:15px}
 #gm-editor .re-submit{gap:4px}
}
@media(max-width:590px){
 #gm-root .gm-top nav{order:3;width:100%}
 #gm-root .gm-top nav button{flex:1;padding:7px 6px;font-size:16px}
}
@media(max-width:365px){
 #gm-editor .re-draw button{padding:5px 4px}
 #gm-editor .re-files button{padding:5px}
 #gm-editor .re-footer{flex-wrap:wrap}
 #gm-editor #re-summary{display:none}
 #gm-editor .re-state{font-size:10px}
 #gm-editor #re-run,#gm-editor #re-save{padding-inline:7px}
 #gm-root .gm-top nav button{font-size:14px}
}
#gm-editor.re-online{
  grid-template-areas:"head head head" "cloud cloud cloud" "list paper props" "foot foot foot";
  grid-template-rows:auto auto minmax(0,1fr) auto;
}
#gm-editor.re-online .re-head{padding-block:8px}
#gm-editor.re-online .re-cloud{
  grid-area:cloud;display:flex;align-items:center;gap:6px;padding:7px 18px;
  background:linear-gradient(110deg,#2953478c,#15373578);border-bottom:1px solid var(--gm-line)
}
#gm-editor.re-online .re-cloud button{font-size:13px;padding:5px 10px}
#gm-editor.re-online #re-sign,#gm-editor.re-online #re-publish{color:var(--gm-gold);border-color:#e9ba72b3}
#gm-editor.re-online #re-publish{background:#d99a2829;padding:10px 18px}
#gm-editor.re-online #re-live{flex:1;color:#b5dbb9;font-size:13px}
#gm-editor.re-online #re-live::before{
  content:"";display:inline-block;margin-inline:4px 10px;width:7px;height:7px;background:currentColor;
  box-shadow:0 0 9px currentColor;transform:rotate(45deg)
}
#gm-editor.re-online[aria-busy=true] #re-live{color:var(--gm-gold)}
#gm-editor.re-online #re-live.re-error,#gm-editor.re-online #re-reset{color:#ffb89d}
#gm-editor.re-online [inert]{opacity:.5}
#gm-editor #re-login{
  max-width:min(390px,90vw);padding:24px;background:linear-gradient(140deg,#1d4742,#0e292d);
  color:var(--gm-cream);border:1px solid #f1c77c99;border-radius:14px;box-shadow:0 10px 55px #001317ab;margin:auto
}
#re-login::backdrop{background:#021a20b8;backdrop-filter:blur(4px)}
#re-login b{font:600 22px/1.4 var(--gm-font);color:var(--gm-gold)}
#gm-editor #re-login p{margin:12px 0 16px;line-height:1.7;color:#dce3ce}
#gm-editor #re-login input{width:100%;font-size:16px;padding:9px 12px}
#re-login small{display:block;margin:8px 0 18px;color:var(--gm-gold)}
#re-login>div{display:flex;gap:8px;justify-content:flex-end}
#gm-editor #re-login button{padding:7px 22px}
@media(max-width:900px){
 #gm-editor.re-online{grid-template-areas:"head" "cloud" "paper" "list" "props" "foot";grid-template-rows:auto}
 #gm-editor.re-online .re-head{display:grid;gap:7px}
 #gm-editor.re-online #re-seed{white-space:nowrap}
 #gm-editor.re-online .re-cloud{padding:7px 9px;gap:5px;flex-wrap:wrap}
 #gm-editor.re-online .re-cloud button{font-size:12px;padding:5px 7px}
 #gm-editor.re-online #re-live{font-size:12px;min-width:150px}
 #gm-editor.re-online #re-sign{margin-left:auto}
 #gm-editor.re-online :is(#re-save,#re-publish,#re-run){padding:9px 8px;font-size:13px;line-height:1.35}
}
@media(max-width:540px){
 #gm-editor.re-online #re-live{flex-basis:100%}
 #gm-editor.re-online #re-summary{display:none}
 #gm-editor.re-online #re-publish{font-size:13px}
}
`;
