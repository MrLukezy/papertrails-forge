export const worldStyle=`
#gm-world-pane{
  display:grid;grid-template-columns:clamp(184px,16vw,240px) minmax(0,1fr) clamp(296px,23vw,350px);
  grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"tools tools tools" "pages map side" "foot foot foot";
  min-height:0;min-width:0;background:#0b2427b0;border:1px solid #ddbe7d73;border-radius:14px;
  box-shadow:0 10px 45px #0013176b;font-size:14px;overflow:hidden;
}
#gm-world-pane *{scrollbar-width:thin;scrollbar-color:#c9ac745e transparent}
#gm-world-pane button{padding:7px 10px;font-size:14px}
#gm-world-pane button:disabled{opacity:.43;cursor:default}
#gm-world-pane input,#gm-world-pane select{
  font:inherit;min-width:0;padding:6px 8px;border:1px solid var(--gm-line);border-radius:5px;
  color:var(--gm-cream);background:#102c2f;user-select:text
}
#gm-world-pane input[type=number]{appearance:textfield}
#gm-world-pane input::-webkit-inner-spin-button,#gm-world-pane input::-webkit-outer-spin-button{appearance:none}
#gm-world-pane :is(.gw-top,.gw-actions,.gw-mapbar,.gw-sub,.gw-footer),#gw-main label,.gw-top label,#gw-mobs>div{
  display:flex;align-items:center;gap:6px
}
#gm-world-pane .gw-top{grid-area:tools;flex-wrap:wrap;gap:8px;padding:10px 14px;border-bottom:1px solid var(--gm-line);background:#20474355}
.gw-top label{color:#afcbbc;font-size:13px;white-space:nowrap}
#gm-world-pane #gw-seed{width:106px;color:var(--gm-gold);font:15px/1.3 Consolas,monospace}
#gw-library{margin-left:auto;max-width:174px}
#gm-world-pane :is(#gw-sign,#gw-save,#gw-publish,#gw-export,#gw-import){color:var(--gm-gold)}
#gm-world-pane :is(#gw-save,#gw-publish){border-color:#d9af6f}
#gm-world-pane #gw-publish{background:#cb983229}
.gw-chapters{grid-area:pages;min-height:0;display:flex;flex-direction:column;border-right:1px solid var(--gm-line)}
#gw-page-picker{display:none}
#gw-pages{position:relative;overflow:auto;min-height:0;flex:1;padding:0 8px}
#gm-world-pane #gw-pages button{
  display:flex;width:100%;align-items:center;gap:7px;min-height:9.6%;border-color:transparent;
  font:600 17px var(--gm-font);text-align:left;padding:9px 5px
}
#gw-pages span{min-width:0;text-overflow:ellipsis;overflow:hidden}
#gm-world-pane #gw-pages button[aria-pressed=true]{background:linear-gradient(100deg,#c8994b40,#795a2d17);border-color:#d9ac68b0}
#gw-pages small{margin-left:auto;color:#c0cba8;font:12px system-ui}
#gw-pages i{font:14px/25px Georgia;text-align:center;color:var(--gm-cream);border:1px solid #e7c78080;border-radius:50%;min-width:27px;background:#22544f}
#gw-pages [aria-pressed=true] i{color:#21342e;background:var(--gm-gold)}
#gm-world-pane .gw-chapters .gw-actions{padding:10px;border-top:1px solid var(--gm-line)}
.gw-chapters .gw-actions button{flex:1}
.gw-map{grid-area:map;display:flex;flex-direction:column;min-width:0;min-height:0;gap:8px;padding:10px 14px;}
#gw-tabs{display:grid;grid-template-columns:repeat(8,1fr);gap:3px}
#gm-world-pane #gw-tabs button{font-size:13px;padding:7px 2px}
#gm-world-pane :is(#gw-tabs,#gw-main) button[aria-pressed=true]{background:linear-gradient(#ffe7b7,#dbbb7e);color:#173732;border-color:#efcb82}
.gw-view{display:flex;min-width:0;min-height:0;flex:1;align-items:center;justify-content:center}
#gw-chart{display:block;width:auto;height:auto;max-width:100%;max-height:100%;aspect-ratio:4/3;border-radius:6px;box-shadow:0 5px 16px #0417127f;cursor:crosshair;touch-action:none}
#gw-xy{margin-left:auto;color:var(--gm-gold);font:12px Consolas,monospace;white-space:nowrap}
#gm-world-pane .gw-mapbar button{padding:5px 8px;font-size:13px}
#gw-fit{min-width:48px}
#gw-hint{font-size:13px;line-height:1.6;min-height:22px;color:#c2d7c7}
#gm-world-pane :is(.gw-error,#gw-remove,#gw-reset){color:#ffb298}
.gw-right{grid-area:side;overflow:auto;min-width:0;border-left:1px solid var(--gm-line);padding:14px}
#gm-world-pane .gw-sub,#gm-world-pane #gw-main .gw-actions{justify-content:space-between;margin-bottom:10px}
#gw-page{color:var(--gm-gold);font:600 18px var(--gm-font)}
#gm-world-pane #gw-main button{padding:6px 8px;font-size:13px}
#gw-points{display:flex;position:relative;gap:5px;overflow:auto;padding-block:2px 9px;margin-bottom:7px}
#gw-points [data-kind-main=ambush]{color:#ffbd96}
#gw-points [data-kind-main=boss],#gw-points [data-kind-main=territory]{color:#f8afd8}
#gw-details .gw-actions label{min-width:0;flex:1;color:var(--gm-mist)}
#gw-details input{width:100%}
#gw-roles{display:grid;grid-template-columns:1fr 1fr 1fr 1.4fr;gap:3px}
#gm-world-pane #gw-roles button{padding:7px 2px}
#gm-world-pane #gw-note{font-size:13px;line-height:1.7;margin-block:8px;color:#c9daca}
#gw-radius{white-space:nowrap;color:var(--gm-gold);margin:6px 0}
#gw-radius input{flex:1;accent-color:var(--gm-gold)}
#gw-pack .gw-sub{color:var(--gm-gold);font-size:13px;margin:12px 0 5px}
#gw-mobs>div{padding:3px;border-radius:5px}
#gw-mobs canvas{height:29px;width:31px;object-fit:contain}
#gw-mobs span{margin-right:auto}
#gm-world-pane #gw-mobs input{width:42px;text-align:center;padding:3px}
#gm-world-pane #gw-mobs button{padding:0;width:28px;height:28px;font-size:16px}
#gw-mobs .gw-present{background:#f5ce7914;color:var(--gm-gold)}
#gm-world-pane .gw-footer{grid-area:foot;justify-content:space-between;gap:9px;padding:10px 14px;border-top:1px solid var(--gm-line);background:#153536}
.gw-meta{min-width:0;color:var(--gm-mist);font-size:12px}
.gw-meta b{display:block;font-size:14px;color:var(--gm-gold)}
#gm-world-pane #gw-start{padding:10px 16px;font:bold 17px var(--gm-font)}
#gm-world-pane dialog{
  max-width:min(390px,90vw);margin:auto;padding:24px;color:var(--gm-cream);background:linear-gradient(140deg,#1d4742,#0e292d);
  border:1px solid #efc36e88;border-radius:14px;box-shadow:0 10px 45px #001317a1
}
#gm-world-pane dialog::backdrop{background:#05191ec4;backdrop-filter:blur(3px)}
#gm-world-pane dialog b{font:600 22px var(--gm-font);color:var(--gm-gold)}
#gm-world-pane dialog p{margin-block:12px}
#gm-world-pane dialog :is(select,input){width:100%;font-size:16px}
#gm-world-pane dialog .gw-actions{margin-top:14px;justify-content:flex-end}
#gw-message{color:#ffd0a0}
#gm-world-pane [inert]{opacity:.55}
@media(max-width:1160px){
 #gm-root .gm-top nav button{padding-inline:10px;font-size:17px}
 #gm-root .gm-end span{display:none}
 #gm-root .gm-end{min-width:0}
 #gm-world-pane #gw-tabs{grid-template-columns:repeat(4,1fr)}
 #gm-world-pane .gw-top,#gm-world-pane .gw-footer{gap:5px;padding:8px;flex-wrap:wrap}
 #gm-world-pane .gw-map{padding:8px}
 #gm-world-pane .gw-right{padding:10px}
}
@media(max-width:950px){
 #gm-menu:has(#gm-world-pane:not([hidden])){display:block}
 .gm-shell:has(#gm-world-pane:not([hidden])){height:auto;min-height:0}
 #gm-world-pane{grid-template-columns:minmax(0,1fr);grid-template-areas:"tools" "pages" "map" "side" "foot";grid-template-rows:auto;overflow:visible}
 #gm-world-pane .gw-chapters{min-width:0;border:0;flex-direction:row;align-items:center}
 #gm-world-pane .gw-chapters .gm-label,#gw-xy{display:none}
 #gm-world-pane #gw-pages{display:none}
 #gm-world-pane #gw-page-picker{display:block;flex:1;color:var(--gm-gold);margin:6px 4px 0 8px;padding:6px;font:600 16px var(--gm-font)}
 #gm-world-pane .gw-chapters .gw-actions{padding:5px;border:0}
 #gm-world-pane .gw-view{flex:none}
 #gw-chart{width:min(100%,740px)}
 #gm-world-pane .gw-right{overflow:visible;border:0}
 #gm-world-pane .gw-footer{position:sticky;bottom:0;box-shadow:0 -4px 14px #00141865;z-index:1}
 #gm-world-pane :is(.gw-actions,.gw-top) button,#gm-world-pane .gw-mapbar button{font-size:12px;padding:6px}
 #gm-world-pane .gw-top{font-size:12px}
 #gm-world-pane .gw-top select{padding:6px}
 #gm-world-pane .gw-top label{font-size:12px;gap:4px}
 #gm-world-pane #gw-start{font-size:14px;padding:8px 10px}
 #gw-library{margin:0}
 #gw-mobs{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}
}
/* 单页增加转入整册入口后，文件栏和操作栏分别换行。 */
@media(max-width:900px){
 #gm-root #gm-editor .re-head{display:grid}
 #gm-root #gm-editor .re-footer{flex-wrap:wrap}
 #gm-root #gm-editor .re-submit{margin-left:auto;gap:4px}
 #gm-root #gm-editor .re-submit button{font-size:13px;padding:8px}
 #gm-root #gm-editor #re-seed{white-space:nowrap}
}
@media(max-width:480px){
 #gm-root #gm-editor #re-summary{display:none}
 #gm-root #gm-editor #re-run{font-size:13px;letter-spacing:0;padding-inline:5px}
}
@media(max-width:950px) and (max-height:660px){
 #gm-root #gm-world-pane .gw-footer,#gm-root #gm-editor .re-footer{position:static}
}
@media(max-width:630px){
 #gm-root .gm-top nav{width:100%;order:3;gap:1px}
 #gm-root .gm-top nav button{font-size:clamp(12px,3.5vw,16px);padding:8px 2px;flex:1;letter-spacing:0}
 #gm-world-pane .gw-meta{font-size:11px}
 #gm-world-pane .gw-footer .gw-actions:last-child{margin-left:auto}
 #gm-world-pane .gw-footer .gw-actions{gap:4px}
 #gm-world-pane .gw-footer{padding-block:6px}
 #gm-world-pane .gw-meta b{font-size:12px}
 #gm-world-pane #gw-tabs button{font-size:12px;padding:5px 2px}
 #gm-world-pane .gw-map{gap:6px}
 #gm-world-pane .gw-top{gap:6px}
 #gm-world-pane #gw-seed{width:92px}
 #gm-world-pane #gw-xy{display:none}
}
@media(max-width:365px){
 #gm-root .gm-top nav button{letter-spacing:0;font-size:12px;padding-inline:1px}
 #gm-world-pane .gw-footer .gw-actions button{font-size:12px;padding:6px 4px}
 #gm-world-pane .gw-footer #gw-start{font-size:13px;padding:8px 6px}
 #gm-world-pane .gw-top label{gap:3px}
 #gm-world-pane .gw-top button{padding:5px}
 #gm-world-pane .gw-top{gap:4px}
 #gm-world-pane .gw-top select{padding:5px}
 #gm-world-pane .gw-mapbar{gap:3px}
 #gm-world-pane .gw-mapbar button{padding:6px}
}
`;
