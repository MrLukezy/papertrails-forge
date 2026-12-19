import {drawWarnings} from '../../js/lantern-warning.js';
import {drawGuidance} from '../../js/lantern-guidance.js';
import {drawProfile} from '../../js/lantern-profile-art.js';
import {paperSlip} from '../../js/panel.js';
// 共享引灯的台词和触摸事件。微信只绘制 Canvas，不依赖网页布局或 CSS 动画。
const cream='#fff1d4',gold='#ffda87',ink='#203b39';
// 限制自绘的地点名与坐标在纸签内。不同终端的中文、数字字宽不一致。
function chartText(c,label,x,y,w,size,color){
  c.save();c.textAlign='center';c.textBaseline='top';
  c.fillStyle=color;c.font='600 '+size+'px Georgia,"Songti SC","SimSun",serif';
  c.fillText(label,x,y,w);c.restore();
}
export function drawBookPage(c,W,H,top,bottom,ui){
  const {el,hit,txt,shadowTxt,paper,button,wrapText,rr}=ui;
  const head=el('lantern-head'),book=head.model;
  if(!book)return false;
  const profile=el('profile');
  if(profile.classList.contains('on')){
    hit(profile,0,0,W,H,true);
    drawProfile(c,W,H,top,bottom,profile.model,hit);
    return true;
  }
  const talk=el('lantern-talk'),leaf=el('lantern-leaf'),map=el('trail-map');
  function wash(alpha){
    c.fillStyle='rgba(9,13,25,'+alpha+')';c.fillRect(0,0,W,H);
  }
  function painting(id,opacity=1){
    const pic=document.getElementById(id);
    const k=Math.max(W/pic.width,Math.min(H,W*1.89)/pic.height);
    const w=pic.width*k,h=pic.height*k;
    c.save();c.globalAlpha=opacity;
    c.fillStyle='#0b1726';c.fillRect(0,0,W,H);
    c.drawImage(pic,(W-w)*.5,Math.min(0,(H-h)*.44),w,h);c.restore();
  }
  function shade(start){
    const fade=c.createLinearGradient(0,start,0,H);
    fade.addColorStop(0,'rgba(10,10,24,0)');
    fade.addColorStop(.6,'rgba(10,10,24,.87)');
    fade.addColorStop(1,'#0d1120');c.fillStyle=fade;c.fillRect(0,start,W,H-start);
  }
  const lines=(s,w,size)=>s.split('\n').flatMap(line=>wrapText(line,w,size));
  if(!talk.hidden){
    if(book.page===1&&talk.classList.contains('home')&&!talk.classList.contains('scene')){
      const wide=H<=520&&W/H>=1.25,small=H<680||W<350;
      const w=wide?W*.44:Math.min(W-26,490),x=wide?W*.97-w:(W-w)*.5;
      const size=small?14:16,step=size+7,margin=small?14:19;
      const body=lines(talk.querySelector('p').textContent,w-margin*2,size);
      const h=89+body.length*step,y=wide?(H-h)*.5:H-h-bottom-22;
      paperSlip(c,x,y,w,h);
      c.strokeStyle='#cb995d';c.lineWidth=1;c.strokeRect(x+6,y+6,w-12,h-12);
      txt('✦  '+talk.querySelector('h3').textContent,x+margin,y+14,17,ink,'left',700);
      body.forEach((text,i)=>txt(text,x+margin,y+39+i*step,size,'#572e1a'));
      paperSlip(c,x+w-margin-91,y+h-46,91,33,'#a5381b');
      txt(talk.querySelector('button').textContent+'  〉',x+w-margin-44,y+h-37,16,cream,'center',700);
      hit(talk,0,0,W,H);return true;
    }
    const opening=!talk.classList.contains('playable');
    if(opening){
      painting(book.page?'morning':'vigil');
      shadowTxt(talk.querySelector('header span').textContent,W/2,top+20,14,gold);
      shadowTxt(talk.querySelector('header div').textContent,W/2,top+47,28,cream,'center',700);
    }
    const pad=Math.max(21,W*.075),size=W<356?16:18;
    const body=lines(talk.querySelector('p').textContent,W-2*pad,size);
    const y=H-bottom-76,base=y-58-Math.max(2,body.length)*(size+9);
    shade(base-116);
    txt(talk.querySelector('h3').textContent,pad,base,19,gold,'left',700);
    body.forEach((line,i)=>txt(line,pad,base+37+i*(size+9),size,cream));
    const mark=talk.querySelector('small');
    if(mark.children.length){
      for(const [i,m] of mark.children.entries()){
        c.save();c.translate(pad+4+i*17,y+20);c.rotate(Math.PI/4);
        c.fillStyle=m.className==='now'?gold:m.className?'#bb8f59':'#74604a';
        c.fillRect(-3,-3,6,6);c.restore();
      }
    }else txt(mark.textContent,pad,y+13,12,gold);
    button(talk,talk.querySelector('button').textContent+'  〉',W-pad-108,y,108,41);
    hit(talk,0,0,W,H);
    return true;
  }
  if(!leaf.hidden){
    hit(leaf,0,0,W,H,true);wash(.55);
    const w=Math.min(W-28,420),x=(W-w)/2;
    const body=lines(leaf.querySelector('p').textContent,w-48,15);
    const list=leaf.querySelector('div').children,h=124+body.length*23+list.length*52;
    let y=(H-h+top-bottom)/2;
    paper(x,y,w,h);y+=22;
    txt(leaf.querySelector('small').textContent,W/2,y,12,'#8d4729','center');y+=26;
    txt(leaf.querySelector('h2').textContent,W/2,y,22,ink,'center',700);y+=39;
    body.forEach(line=>{txt(line,x+24,y,15,'#53352a');y+=23;});y+=12;
    for(const action of list){
      const title=action.querySelector('strong').textContent;
      button(action,title+(action.textContent?' · '+action.textContent:''),x+18,y,w-36,41);y+=52;
    }
    return true;
  }
  if(el('body').classList.contains('cutting')){
    hit(head,0,0,W,H,true);
    const end=el('farewell-page'),caption=el('night-caption'),black=el('last-night');
    if(!end.hidden)painting('farewell',Number(end.style.opacity));
    if(!caption.hidden){
      if(caption.classList.contains('shadow-name'))shadowTxt(caption.textContent,W/2,top+58,22,gold,'center',700);
      else{
        shade(H*.72);
        shadowTxt(caption.textContent,W/2,H-bottom-88,18,cream,'center',700);
      }
    }
    if(!black.hidden){
      c.save();c.globalAlpha=Number(black.style.opacity);
      c.fillStyle='#040818';c.fillRect(0,0,W,H);
      txt(black.textContent,W/2,H/2-10,21,cream,'center');c.restore();
    }
    return true;
  }
  if(!map.hidden&&map.classList.contains('big')){
    wash(.73);const w=Math.min(W-40,(H-top-bottom-75)*350/380,410);
    const h=w*380/350,x=(W-w)/2,y=(H+top-bottom-h-37)/2;
    const chartY=book.page?y+17:y;
    if(book.page){
      paperSlip(c,x-6,y-6,w+12,h+49);
      c.fillStyle=ink;c.fillRect(x,chartY,w,h);
    }else{c.fillStyle=ink;rr(x-6,y-6,w+12,h+49,12);c.fill();}
    c.drawImage(map.querySelector('canvas')._canvas,x,chartY,w,h);
    chartText(c,map.querySelector('b').textContent,W/2,book.page?y:y+h,w-6,12,book.page?'#9c3621':gold);
    chartText(c,map.querySelector('span').textContent,W/2,y+h+(book.page?22:19),w-6,W<350?10:12,book.page?'#5d351e':cream);
    hit(map,0,0,W,H);return true;
  }
  return false;
}

export function drawTrail(c,W,H,top,bottom,{el,hit,rr,txt,bar}){
  const head=el('lantern-head');
  if(!head.model)return;
  drawWarnings(c,W,H,top,bottom,head.model);
  const foe=el('foe-life'),map=el('trail-map'),visit=el('visit'),meter=head.querySelector('meter');
  let y=top+105;
  if(!foe.hidden){
    const w=Math.min(W-26,430),x=(W-w)*.5;
    if(head.model.page)paperSlip(c,x,y,w,42,'#722d21');
    else{c.fillStyle='#362032ed';rr(x,y,w,42,11);c.fill();}
    txt(foe.dataset.name,x+14,y+6,13,gold,'left',700);
    txt(foe.dataset.hp,x+w-14,y+6,12,cream,'right');
    const [hp,max]=foe.dataset.hp.split('/').map(Number);
    bar(x+14,y+25,w-28,9,hp/max,head.model.page?'#ed552c':'#df5141');y+=49;
  }else if(!meter.hidden)bar(21,y-6,Math.min(W*.57,228),6,meter.value,'#52ceae');
  if(!map.hidden){
    const small=H-top-bottom<565;
    const w=Math.max(66,Math.min(74,Math.round(W*.18))),h=small?0:w*380/350,x=W-w-16;
    paperSlip(c,x-4,y+3,w+8,h+44);
    chartText(c,map.querySelector('b').textContent,x+w/2,y+7,w,11,map.classList.contains('safe')?ink:'#a63823');
    if(h){
      c.fillStyle=ink;c.fillRect(x,y+24,w,h);
      c.drawImage(map.querySelector('canvas')._canvas,x,y+24,w,h);
    }
    chartText(c,map.querySelector('span').textContent,x+w/2,y+h+28,w,11,'#5d351e');
    hit(map,x-4,y,w+8,h+50);
  }
  const gift=el('trail-gift');
  let tipX=13;
  if(!gift.hidden){
    const w=gift.textContent.length>3?112:88;
    paperSlip(c,13,y+4,w,36,'#ad3820');
    txt('✦ '+gift.textContent,13+w/2,y+14,14,cream,'center',700);
    tipX+=w+6;
    hit(gift,12,y,head.model.tip==='blessing'?Math.min(w+111,W-111):w+3,44);
  }
  drawGuidance(c,head.model,W,H,top,bottom,tipX,y);
  if(!visit.hidden){
    const y=H-bottom-239,w=Math.min(172,W*.53),x=(W-w)/2;
    paperSlip(c,x,y,w,37,'#20564c');
    chartText(c,'✦ '+visit.textContent,x+w/2,y+10,w-12,15,gold);
    hit(visit,x,y-3,w,43);
  }
}
