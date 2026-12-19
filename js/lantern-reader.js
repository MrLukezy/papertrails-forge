import {rect} from './lantern-film.js';
import {lanternSprite} from './lantern-guides.js';
import {emblem} from './lantern-blessing-art.js';

const volumes=['人物传记','野怪图鉴','技能图鉴'];
const empty=['与他们相遇后，故事就会写在这里。','路上遇见的墨怪，会在这里留下招式和应对之法。','用过的招式和得到的祝福，都会记在这里。'];
const dyes=['#a43925','#155951','#815023'];
const dark='#4d291f',gold='#e7b86e',ivory='#fff1cc';
export const perSheet=8;
function print(c,str,x,y,size,color,max=300,weight=600){
  c.font=weight+' '+size+'px "Songti SC", "STSong", "SimSun", serif';
  c.textBaseline='middle';c.textAlign='center';c.fillStyle=color;c.fillText(str,x,y,max);
}
function paragraph(c,str,x,y,width,size){
  c.font='500 '+size+'px "Songti SC", "STSong", "SimSun", serif';
  const lines=[];let line='';
  for(const char of str){
    if(c.measureText(line+char).width>width&&!/[。，、！？”。）]/.test(char)){
      lines.push(line);line='';
    }
    line+=char;
  }
  if(line)lines.push(line);
  lines.forEach((s,i)=>print(c,s,x,y+(i-(lines.length-1)*.5)*size*1.57,size,dark,width+8,500));
}
function seal(b,i){
  const {line,poly,dot,oval,star}=b;
  if(i===0){
    dot(0,-1,4.8,ivory);
    poly(ivory,-9,9,-6,4,0,3,6,4,9,9);
    poly(gold,-11,-3,0,-10,11,-3);
    line(dyes[0],1.7,-3,4,1,9,4,4);
  }else if(i===1){
    poly(gold,-9,0,-10,-9,-2,-4,2,-4,10,-9,9,0);
    oval(0,1,9.5,7.5,ivory);
    for(const d of [-1,1])line(dyes[1],2,3*d,3,6*d,0);
  }else{star(0,0,11,ivory);star(7,-5,4,gold);star(-7,5,4,gold);}
}
// 横放的三册线装小书。册签和翻开的内页用同一套字号、签色和图章。
export function drawVolumes(b,x,y,s,bind,active=-1){
  const {c,at,poly,line}=b;
  volumes.forEach((name,i)=>{
    const X=x+(i-1)*111*s;
    at(X,y,s,()=>{
      c.rotate((i-1)*.017);
      const ink=dyes[i],selected=i===active;
      poly('#361a13aa',-52,-17,53,-17,53,22,-52,22);
      poly('#d19254',-52,-15,51,-15,51,19,-52,19);
      line(ivory,1,-48,17,50,17);
      poly(ink,-52,-18,52,-18,52,16,-52,16);
      c.lineWidth=1;c.strokeStyle=selected?ivory:gold;c.strokeRect(-50,-16,100,30);
      for(const j of [-10,-3,4,10])line(ivory,1,-54,j,-45,j);
      if(!selected)poly(ivory,-16,-13,47,-13,47,11,-16,11);
      at(-31,-1,.91,()=>seal(b,i));
      print(c,name,15,-1,14,selected?ivory:dark);
    });
    bind('volume-'+i,X-54*s,y-21*s,108*s,43*s,name);
  });
}

let spirit;
function portrait(b,item){
  const {c,at,dot,line,poly,star,oval,grad}=b;
  dot(0,0,98,'#d09346');dot(0,0,96,ivory);dot(0,0,92,grad(0,-90,0,90,'#13424b','#207269','#f0b865'));
  c.save();c.beginPath();c.arc(0,0,92,0,Math.PI*2);c.clip();
  dot(12,-20,62,'#ffe8a9');dot(12,-20,57,'#ffdc8b');
  for(const d of [-1,1])at(0,0,d,()=>{
    for(const [x,y] of [[73,-29],[49,2],[85,35]]){
      poly(y===35?'#154448':'#397c70',x-53,77,x-8,y+7,x,y,x+10,y+8,x+47,77);
      poly('#f4e6bb',x-15,y+18,x-8,y+7,x,y,x+10,y+8,x+14,y+16,x-1,y+10,x-6,y+17,x-8,y+11);
    }
    line('#ffedc080',2,43,-42,100,-42);line('#ffedc080',1,58,-37,87,-37);
    oval(53,93,86,37,'#123e40');
    star(52,-55,4,ivory);star(75,15,5,gold);star(61,27,2,ivory);
    for(let j=0;j<4;j++){
      const x=24+j*15,y=83-j*4;
      poly('#cd662e',x-4,y+4,x+5,y-3,x+10,y-13,x+1,y-10);
      star(x,y-14,j%2?5:3,ivory);
    }
  },1);
  oval(0,66,46,8,'#311a1644');
  if(!item)b.lamp(0,-6,2.83);
  else if(item.icon){
    dot(0,0,62,'#96371e');dot(0,0,59,gold);dot(0,0,56,'#96371e');
    at(0,0,1.88,()=>emblem(c,item.icon));
  }else{
    const {sheet,cell}=item;
    if(sheet==='spirit'&&!spirit)spirit=lanternSprite().image;
    const image=sheet==='spirit'?spirit:window.__PT_LANTERN__?.image?.(sheet)||document.getElementById(sheet);
    const w=image?.naturalWidth||image?.width,h=image?.naturalHeight||image?.height;
    if(w&&h&&image.complete!==false){
      let x=0,y=0,a=w,t=h;
      if(sheet.endsWith('-reel')){
        const uv=rect(sheet,cell);
        x=uv.x*w;y=(1-uv.y-uv.w)*h;a=uv.z*w;t=uv.w*h;
      }else if(sheet.endsWith('-cast')){
        x=(cell%2*.5+.008)*w;y=((cell>>1)*.5+.008)*h;a=.48*w;t=.48*h;
      }
      const k=Math.min(163/a,157/t);
      c.shadowColor='#2b150aaa';c.shadowBlur=4;c.shadowOffsetY=4;
      c.drawImage(image,x,y,a,t,-a*k/2,-t*k/2,a*k,t*k);
    }
  }
  c.restore();
}

// 主书沿用 BookScene 的翻折。随身小册独立绘制纸页，手势不传给书后的角色。
export function drawReader(b,W,H,top,bottom,reader,bind){
  const {c,poly,line,at,grad,dot,star}=b;
  const {kind,pages,index,turn,list}=reader,ink=dyes[kind],h=H-top-bottom;
  const current=list??index,total=list==null?pages.length:Math.ceil(pages.length/perSheet);
  const wide=h<W*.95, w=wide?615:336, height=wide?293:513;
  const s=Math.min(1.32,(W-22)/w,(h-16)/(height+66)),X=W/2,Y=top+(h-(height+66)*s)/2+64*s;
  c.fillStyle='#280f09d9';c.fillRect(0,0,W,H);
  drawVolumes(b,X,Y-38*s,s,bind,kind);
  const left=X-w*s/2;
  function button(id,x,y,width,name){
    bind('reader-'+id,left+(x-width/2)*s,Y+(y-21)*s,width*s,42*s,name);
  }
  at(left,Y,s,()=>{
    const mid=w/2+7;
    for(let j=4;j>0;j--){
      const dy=j*2.4;
      poly(j===4?ink:'#c9904c',-3,dy,w+dy*.6,dy,w+dy*.6,height+dy,-3,height+dy);
      line('#fce4ab',1,12,height+dy-1,w+dy*.6,height+dy-1);
    }
    poly(grad(0,0,w,0,'#dbad65','#fff2ce','#f7dcaa'),0,0,w,0,w,height,0,height);
    poly(ink,-4,-2,16,-2,16,height+5,-4,height+5);
    line(gold,1,12,0,12,height);
    for(let i=0;i<7;i++){
      const y=25+i*(height-50)/6;
      dot(8,y,2.5,'#612519');line(ivory,1.6,-5,y-1,9,y+1);
    }
    c.strokeStyle='#c99454';c.lineWidth=.9;c.strokeRect(22,7,w-29,height-14);
    for(let i=0;i<490;i++)dot(23+((i*97.13)%(w-31)),9+((i*59.2)%(height-17)),.64,'#7e47151c');
    const content=n=>{
      if(list!=null){
        print(c,volumes[kind]+' · 目录',mid,36,19,ink);
        const rows=wide?4:perSheet,cw=(w-61)/(wide?2:1),rh=wide?43:49;
        for(let j=0;j<perSheet;j++){
          const pos=n*perSheet+j,record=pages[pos];
          if(!record)break;
          const x=38+Math.floor(j/rows)*cw,y=58+(j%rows)*rh;
          if(pos===index){
            c.fillStyle=ink+'19';c.fillRect(x,y,cw-4,rh);
            star(x+cw-16,y+rh/2,5,ink);
          }
          line('#b788524d',.8,x,y,x+cw-5,y);
          print(c,String(pos+1).padStart(2,'0'),x+18,y+rh/2,14,ink);
          print(c,record.name,x+84,y+rh/2,17,dark,86);
          print(c,record.tag,x+193,y+rh/2,12,'#85512e',114);
          if(n===current)bind('entry-'+j,left+x*s,Y+y*s,(cw-4)*s,rh*s,record.name);
        }
        return;
      }
      const item=pages[n];
      const cx=wide?426:mid;
      at(wide?146:mid,wide?131:151,wide?.97:1.03,()=>portrait(b,item));
      if(wide)line('#a66b3447',1,266,32,266,height-32);
      print(c,item?.name||'尚未收录',cx,wide?64:282,27,ink,245,800);
      const sy=wide?101:317;
      const tag=item?.tag||volumes[kind],sw=tag.length*7+13;
      for(const d of [-1,1]){
        line('#bf8741',1,cx+d*(sw+5),sy,cx+d*(sw+33),sy);
        star(cx+d*sw,sy,4,'#b36d2b');
      }
      print(c,tag,cx,sy,14,'#87502b',220);
      paragraph(c,item?.body||empty[kind],cx,wide?158:379,wide?270:257,16);
      if(item)print(c,item.tip,cx,wide?218:441,14,ink,265);
    };
    content(current);
    if(turn){
      const edge=16+(w-16)*(1-turn.t),f=27*Math.sin(turn.t*Math.PI);
      const a=turn.dir>0?16:w+16-edge;
      const start=list==null?28:54;
      c.save();c.beginPath();c.rect(a,start,edge-16,height-start-56);c.clip();
      poly(grad(0,0,w,0,'#dbad65','#fff2ce','#f7dcaa'),23,start,w-8,start,w-8,height-56,23,height-56);
      content(current-turn.dir);
      c.restore();
      c.save();
      if(turn.dir<0){c.translate(w+16,0);c.scale(-1,1);}
      poly(grad(edge-f,0,edge+f+.01,0,'#59311700','#65391955','#ecc083'),edge-f,0,edge,0,edge+f,height,edge-f,height);
      poly(grad(edge,0,edge+2*f+.01,0,'#c89153','#fff3d0','#e4af5d'),edge,0,edge+f,8,edge+2*f,height-12,edge+f,height);
      c.restore();
    }
    if(pages.length){
      poly(ink,30,15,91,15,91,40,30,40);
      for(const y of [23,27,31])line(ivory,1.2,37,y,47,y);
      print(c,list==null?'目录':'返回',68,28,13,ivory);
      button('list',60,27,74,list==null?'本册目录':'返回正文');
    }else print(c,'拾灯记',54,27,12,'#996337');
    line(ink,2,w-34,21,w-22,33);line(ink,2,w-34,33,w-22,21);
    button('close',w-28,27,44,'回到选关');
    const foot=height-33;
    line('#bb8a54',.8,39,foot-21,w-24,foot-21);
    print(c,total?(current+1)+'  /  '+total:'待落笔',mid,foot,15,ink);
    for(const d of [-1,1]){
      const x=mid+d*(wide?204:98),enabled=current+d>=0&&current+d<total;
      const color=enabled?ink:'#ad9573';
      line(color,2,x+26*d,foot-5,x+32*d,foot,x+26*d,foot+5);
      const name=d<0?'上页':'下页';
      print(c,name,x,foot,15,color);
      if(enabled)button(d<0?'prev':'next',x,foot,88,name);
    }
  });
}
