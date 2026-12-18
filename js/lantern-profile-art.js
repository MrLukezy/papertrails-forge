// 网页和微信同用一页画稿和热区。横屏展开成左右对页，竖屏沿书脊合页。
const ink='#173f3c',jade='#25665c',rust='#a73c27',umber='#6a422a',brass='#ad7437';
const paper='#fff0c9',gold='#ffda87',dark='#172e33';
const face='Georgia,"STKaiti","KaiTi","Songti SC","Microsoft YaHei",serif';

export function drawProfile(c,W,H,top,bottom,m,bind){
  const wide=W>H*1.28&&H-top-bottom<566;
  const pw=wide?666:356,ph=wide?352:564;
  const scale=Math.min(1.3,(W-14)/pw,(H-top-bottom-14)/ph);
  if(scale<=0)return;
  const left=(W-pw*scale)/2,up=top+(H-top-bottom-ph*scale)/2;
  const hit=(id,x,y,w,h)=>bind(m.buttons[id],left+x*scale,up+y*scale,w*scale,h*scale);
  const line=(x1,y1,x2,y2,color,width=1)=>{
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  };
  const text=(s,x,y,size,color=ink,align='left',max=0,weight=700)=>{
    c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
    c.font=weight+' '+size+'px '+face;
    if(max>0&&c.measureText(String(s)).width>max)c.font=weight+' '+(size*max/c.measureText(String(s)).width)+'px '+face;
    c.fillText(String(s),x,y);
  };
  const poly=(color,...pts)=>{
    c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.closePath();c.fillStyle=color;c.fill();
  };
  const slab=(x,y,w,h,r,fill)=>poly(fill,x+r,y,x+w-r,y,x+w,y+r,x+w,y+h-r,x+w-r,y+h,x+r,y+h,x,y+h-r,x,y+r);
  const star=(x,y,r,fill)=>poly(fill,x-r,y,x-r*.24,y-r*.24,x,y-r*1.22,x+r*.24,y-r*.24,x+r,y,x+r*.24,y+r*.24,x,y+r*1.22,x-r*.24,y+r*.24);
  const tint=(x,len,...colors)=>{
    const a=c.createLinearGradient(x,0,x+len,0);
    colors.forEach((q,i)=>a.addColorStop(i/(colors.length-1),q));
    return a;
  };
  const rule=(x,y,w)=>{
    line(x,y,x+w,y,'#ceaa70',.85);star(x,y,3,brass);star(x+w,y,3,brass);
  };
  const title=(label,y,more='')=>{
    star(24,y,5,rust);
    text(label,36,y,16,ink);
    rule(111,y,more?74:219);
    if(more)text(more,333,y,12.5,brass,'right',139);
  };
  c.save();c.fillStyle='rgba(8,23,29,.73)';c.fillRect(0,0,W,H);
  c.translate(left,up);c.scale(scale,scale);
  // 叠纸断面、切角封皮和折线。
  slab(1,4,pw-2,ph-3,13,'#341f1a');
  slab(0,0,pw,ph-4,13,'#b47b3c');
  slab(1,1,pw-2,ph-9,12,'#ffe5a4');
  slab(3,3,pw-6,ph-13,11,ink);
  slab(6,6,pw-12,ph-19,9,tint(6,pw-12,'#f6d79f','#fff5d7','#fff2cb','#f5dbab'));
  for(let y=19;y<ph-20;y+=12)line(8,y,pw-8,y,'rgba(130,74,36,.046)',.55);
  if(wide){
    c.fillStyle=tint(295,35,'#673d1900','#a2643a50','#ffe6af44','#874c2400');
    c.fillRect(295,7,35,ph-21);
    line(310,9,310,ph-15,'#b88047');line(312,9,312,ph-15,'#fff7d5');
  }
  // 人物剪纸图与剧情页取自当前已载入的图集，不另发起图片请求。
  c.save();
  if(wide)c.scale(.882,.882);
  slab(7,7,342,143,9,dark);c.save();c.clip();
  const scene=document.getElementById(m.day?'morning':'vigil');
  if(scene.width){
    const w=scene.naturalWidth||scene.width,h=scene.naturalHeight||scene.height;
    c.drawImage(scene,w*.24,0,w*.76,Math.min(h*.22,w*.318),7,7,342,143);
  }
  c.fillStyle=tint(7,340,m.day?'#62451a14':'#7550413d','#12393248','#123f3ded','#123f3d','#112f3a');
  c.fillRect(7,7,342,143);
  const pic=document.getElementById(m.day?'home-cast':'aling');
  if(pic.width){
    const k=m.day?.5:1;
    c.drawImage(pic,0,0,(pic.naturalWidth||pic.width)*k,(pic.naturalHeight||pic.height)*k,
      m.day?-3:0,12,143,143);
  }
  for(const [x,y] of [[27,35],[63,18],[120,110],[136,46],[23,133],[126,78]])star(x,y,3,gold);
  text(m.name,144,37,26,paper);
  text(m.day?'Lv. '+m.level:'引灯人',208,37,15,gold);
  function bar(y,label,value,max,light,shadow){
    text(label,145,y,13,paper);text(value+' / '+max,324,y,13,paper,'right');
    slab(145,y+11,179,8,3,'#112127');
    const w=177*Math.min(1,Math.max(0,value/max));
    if(w>0)slab(146,y+12,w,6,Math.min(w/2,2),tint(146,177,shadow,light));
  }
  bar(68,'生命',m.hp,m.max,'#ffbd63','#dc3e3a');
  if(m.day)bar(105,'拾光经验',m.xp,m.need,'#b9f8a3','#3dd0b5');
  else{
    text('命中吸血',145,110,14,gold);text('序章限定',324,110,13,paper,'right');
    line(145,122,324,122,'#bc9a68');
  }
  c.restore();c.restore();

  const crossX=wide?284:326;
  slab(crossX-14,16,28,28,7,'#e7bb72');slab(crossX-13,17,26,26,6,'#a73625');
  for(const d of [-1,1])line(crossX-5,30+d*5,crossX+5,30-d*5,paper,2);
  hit(3,crossX-22,8,44,44);

  m.tabs.forEach((tab,i)=>{
    const on=i===m.tab,x=wide?24:10+i*113,y=wide?139+i*42:153,w=wide?264:110;
    slab(x,y+3,w,34,6,on?'#6b3822':'#b58950');
    slab(x,y,w,34,6,on?tint(x,w,'#ad3424','#c9532c','#a93622'):'#ebcd93');
    text(tab,x+w*.5,y+17,15.5,on?paper:umber,'center');
    if(on){
      star(x+13,y+17,4,gold);star(x+w-13,y+17,4,gold);
    }
    hit(i,x,y-2,w,40);
  });
  // 以下三个内页都在同一个 356 × 301 的版心内排版。
  c.save();c.translate(wide?307:0,wide?20:196);
  if(m.tab===0){
    title('战斗属性',16,'金钱  '+m.gold);
    m.stats.forEach(([name,value,unit],i)=>{
      const x=22+158*(i%2),y=48+Math.floor(i/2)*32;
      if(i%2===0)line(22,y+15,334,y+15,'#d6ab6b94');
      text(name,x+2,y,13.5,umber);text(value+' '+unit,x+150,y,15.5,i<4?rust:jade,'right',79);
    });
    line(177,35,177,156,'#d6ab6b94');
    title('流派修习',183,m.pending?'书签待领  '+m.pending:'第 3、6 层解锁专精');
    m.paths.forEach(([name,level,color],i)=>{
      const x=24+(i%3)*105,y=210+Math.floor(i/3)*24;
      text(name,x,y,13,level?color:umber);
      text(level,x+91,y,13,level?color:umber,'right');
      for(let j=0;j<6;j++){
        const u=x+33+j*7;
        poly(j<level?color:'#d7bc88',u,y+4,u+2,y-4,u+7,y-4,u+5,y+4);
      }
    });
    slab(18,256,320,40,7,ink);
    text(m.art,29,276,13.5,gold,'left',116);text(m.skill,326,276,12.5,paper,'right',178);
  }else if(m.tab===1){
    title('随身灯器',16,m.day?'本册生效':'仅本程生效');
    m.gear.forEach(([slot,name,stat],i)=>{
      const y=47+i*29;
      slab(22,y-10,38,20,4,stat?ink:'#c6a36b');
      text(slot,41,y,12,paper,'center');
      text(name,69,y,14,stat?umber:brass);
      text(stat,333,y,13,jade,'right',179);
      line(22,y+14,334,y+14,'#cca36c85');
    });
    const n=m.gifts.length;
    title(m.day?'本册祝福':'随行祝福',164,n?n+' 种   '+(m.page+1)+' / '+m.pages:'尚未选取');
    if(!n){
      text('拾取墨怪散落的光，升级后获得祝福。',178,216,15,umber,'center');
      text(m.pending?'已存入书签，返回后点左上角领取。':'奖励会存入书签，随时可以领取。',178,249,13,jade,'center');
    }
    m.visibleGifts.forEach(([name,desc],i)=>{
      const y=193+i*29;
      text(name,24,y,13.5,rust,'left',91);
      text(desc,333,y,13,ink,'right',210);
      line(22,y+14,334,y+14,'#cca36c85');
    });
  }else{
    title('当前目标',16,m.chapter);
    text(m.info.goal,23,45,17,rust,'left',307);
    text(m.info.now||m.info.hint,23,68,13.5,jade,'left',308);
    if(m.info.now)text(m.info.hint,23,90,13.2,umber,'left',308);
    const storyY=m.info.now?117:106;
    m.info.story.forEach((s,i)=>text(s,23,storyY+i*20,14,umber,'left',309,500));
    title('行路要诀',164,'边走边用技能');
    m.info.controls.forEach(([name,how],i)=>{
      const y=191+i*23;
      text(name,23,y,13.5,rust);text(how,68,y,13.3,ink,'left',263);
    });
  }
  c.restore();
  const base=wide?155:178,y=wide?279:505;
  slab(base-75,y+3,150,35,10,'#6c4428');
  slab(base-75,y,150,35,10,tint(base-75,150,'#184b45','#2c6757','#184b45'));
  text('继续前行',base,y+18,16,paper,'center');
  hit(4,base-75,y-4,150,45);
  if(m.tab===1&&m.pages>1){
    for(const d of [-1,1]){
      const x=base+111*d;
      text(d===1?'下页 〉':'〈 上页',x,y+17,14,rust,'center');
      hit(d===1?6:5,x-34,y-3,68,44);
    }
  }else{
    for(const d of [-1,1])rule(base+111*d-19,y+17,38);
  }
  c.restore();
}
