// 纸页内使用 330 × 486 逻辑坐标，按钮与画面一起缩放。只在落子、响铃或窗口变化时绘制。
import { boardText, totals, slideEnds, listening, phrase, bellNames, weights } from './puzzles.js';

const paper='#fff2c8',ink='#153f3c',jade='#237367',ruby='#b74527',gold='#ffd16b',muted='#87603a';
const colors=['#b4473a','#6268a3','#1c796b','#a76125','#42709a'];

export function drawPuzzle(c,b,{label,poly,hit,btn,dot}){
  const {kind,n,rocks,pieces,count,heat,mass,plots}=b.rule;
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const rim=(x,y,w,h,color,width=1)=>{c.lineWidth=width;c.strokeStyle=color;c.strokeRect(x,y,w,h);};
  const box=(x,y,w,h)=>{
    rect(x-4,y-4,w+8,h+10,'#885328');rect(x-3,y-3,w+6,h+6,gold);
    rect(x-1,y-1,w+2,h+2,ink);
  };
  const point=(x,y,r,color)=>poly(color,x,y-r,x+r*.7,y,x,y+r,x-r*.7,y);
  const [rule,desc]=boardText(b);
  label(rule,165,94,14);
  label(desc,165,113,12,muted);
  let status='';
  if(kind==='echo'){
    const song=phrase(b),playing=listening(b);
    box(29,143,272,178);
    rect(35,150,260,1,gold);
    for(let i=0;i<4;i++){
      const x=66+i*66,active=b.flash===i,dy=active?-5:0;
      const brass=active?'#ffe884':'#cb9245',y=218+dy+i*3;
      if(active)dot(x,y,31,'#39796a');
      rect(x-1,151,2,y-165,gold);
      poly(brass,x-16,y-21,x,y-32,x+16,y-21,x+20,y+14,x+25,y+21,x-25,y+21,x-20,y+14);
      rect(x-22,y+14,44,5,colors[i]);
      dot(x,y+26,6,brass);rect(x-1,y+26,2,17,ruby);
      point(x,y+43,7,colors[i]);
      dot(x,y-4,14,active?ruby:ink);
      label(bellNames[i],x,y-3,18,paper);
      if(active)for(const d of [-1,1])point(x+23*d,y-26,6,gold);
      label(['一','二','三','四'][i],x,297,16,active?gold:paper);
      hit(10+i,'敲'+bellNames[i]+'铃',x-32,161,64,155);
    }
    const length=song.length;
    for(let i=0;i<length;i++){
      const x=165+32*(i-(length-1)*.5);
      dot(x,346,12,i<b.actions.length?jade:playing&&i===b.played-1?ruby:'#dac395');
      if(i<b.actions.length)label(bellNames[b.actions[i]],x,346,14,paper);
      else if(!playing && b.mistakes>=2 && i===b.actions.length)label(bellNames[song[b.round?length-1-i:i]],x,346,13,ink);
      else dot(x,346,3,paper);
    }
    status=playing?'听铃中  '+b.played+' / '+length+'   ·   看哪只铃亮起来':b.round?'第二曲 · 倒着敲回去':'第一曲 · 照原顺序敲';
  }else if(kind==='scale'){
    const t=totals(b);
    box(29,139,272,56);
    for(const [i,num,target,s] of [[0,t.mass,mass,'重量'],[1,t.heat,heat,'火苗']]){
      const x=42+134*i;
      label(s+'  '+num+' / '+target,x+55,158,15,num===target?gold:paper);
      rect(x,173,111,7,'#496462');
      rect(x,173,111*Math.min(1,num/target),7,num>target?'#ff8657':num===target?gold:'#64cbb3');
    }
    const cols=count===3?4:3,w=264/cols,h=144/(count===3?2:3);
    for(let i=0;i<pieces;i++){
      const x=33+(i%cols)*w,y=208+Math.floor(i/cols)*h,xx=x+w*.5,yy=y+h*.5;
      const [num,fire]=weights[i],chosen=b.bits&(1<<i);
      rect(x+2,y+2,w-4,h-4,chosen?jade:'#fff8df');
      rim(x+3,y+3,w-6,h-6,i===b.tip?gold:chosen?ink:'#c78b47',i===b.tip?5:1.5);
      if(chosen)point(x+11,y+12,6,gold);
      label(String(num),xx,yy-7,21,chosen?paper:ink);
      for(let j=0;j<fire;j++)point(xx+(j-(fire-1)*.5)*11,yy+10,6,chosen?gold:ruby);
      hit(10+i,num+' 重，'+fire+' 火',x,y,w,h);
    }
    status='秤盘  '+t.placed+' / '+count+'    ·    两道刻度都要刚好';
  }else{
    const size=230/n, x0=50, y0=128;
    const cx=i=>x0+(i%n+.5)*size,cy=i=>y0+(Math.floor(i/n)+.5)*size;
    const ice=kind==='ice',line=kind==='line',lamp=kind==='lamp';
    const last=b.path[b.path.length-1],ends=ice?slideEnds(b):[];
    box(x0,y0,230,230);
    for(let i=0;i<n*n;i++){
      const x=cx(i),y=cy(i),r=size/2-1.3,lit=b.bits&(1<<i),rock=rocks?.includes(i);
      let name=(Math.floor(i/n)+1)+'行'+(i%n+1)+'列';
      const fill=lamp?(lit?'#166c5a':'#163539'):ice?'#326a7d':line?(b.path.includes(i)?jade:'#25514b'):colors[plots[i]];
      rect(x-r,y-r,r*2,r*2,fill);
      if(lamp){
        const d=size/68;
        c.save();c.translate(x,y);c.scale(d,d);
        rim(-29,-29,58,58,lit?'#d99b47':'#426666');
        rect(-1,-31,2,13,'#d4aa64');
        if(lit)dot(0,0,26,'#42836a');
        poly(lit?'#fd8c36':'#476769',-12,-17,12,-17,20,-7,20,8,11,18,-11,18,-20,8,-20,-7);
        poly(lit?gold:'#77938a',-7,-16,7,-16,11,-4,7,16,-7,16,-11,-4);
        rect(-12,-20,24,5,lit?ruby:ink);rect(-10,16,20,4,lit?ruby:ink);
        rect(-1,19,2,8,lit?gold:'#668881');
        if(lit)point(0,0,10,paper);
        else rect(-5,-1,10,2,ink);
        c.restore();name+=lit?'亮灯':'暗灯';
      }else if(kind==='tree'){
        const mark='风花雪月雨'[plots[i]];
        name+=mark+'圃';
        if(lit){
          for(let j=0;j<5;j++){
            const a=j*1.257;
            dot(x+9*Math.sin(a),y-9*Math.cos(a),7,paper);
          }
          dot(x,y,6,gold);
          label(mark,x+13,y+13,10,paper);
        }else label(mark,x,y,16,paper);
      }else if(rock){
        poly(ice?'#92c8d5':'#182f33',x-19,y+12,x-7,y-13,x+3,y-7,x+8,y-15,x+19,y+12);
        if(ice)poly('#d6f7fe',x-13,y,x-7,y-13,x+3,y-7,x+8,y-15,x+13,y-4,x+2,y+3);
      }else{
        if(line){
          const k=b.path.indexOf(i);
          if(k<0)dot(x,y,3,'#8db19a');
          else{
            for(const other of [b.path[k-1],b.path[k+1]])if(other!=null){
              rect(Math.min(x,(x+cx(other))/2)-3,Math.min(y,(y+cy(other))/2)-3,Math.abs(cx(other)-x)/2+6,Math.abs(cy(other)-y)/2+6,gold);
            }
            dot(x,y,i===last?9:5,i===last?paper:gold);
          }
          if(i===b.path[0]){
            rect(x-15,y-10,30,21,paper);
            poly('#c99c5b',x-15,y-10,x,y+3,x+15,y-10);
            dot(x,y,4,ruby);
          }
        }else{
          rect(x-16,y+12,14,1,'#80bdc9');
          rect(x+6,y+15,10,1,'#80bdc9');
          if(i===last){
            poly(gold,x-17,y+5,x+17,y+5,x+9,y+13,x-10,y+13);
            poly(paper,x-3,y+3,x-3,y-16,x+12,y+3);
            poly('#84e4e5',x-5,y+3,x-5,y-11,x-14,y+3);
          }
        }
        if(i===n-1){
          rect(x-16,y-16,32,32,ruby);rim(x-14,y-14,28,28,paper);
          label(ice?'渡':'印',x,y,18,paper);
        }
        if(ends.includes(i)){
          c.save();c.translate(x,y);c.rotate(Math.atan2(y-cy(last),x-cx(last)));
          const dx=i===n-1?13:0;
          poly(gold,dx-7,-10,dx+7,0,dx-7,10,dx-3,0);c.restore();
        }
      }
      if(i===b.tip)rim(x-r+2,y-r+2,2*r-4,2*r-4,gold,4);
      hit(10+i,name,x-size/2,y-size/2,size,size);
    }
    if(lamp)status='已点亮  '+totals(b).placed+' / '+n*n+'   ·   拨灯 '+b.actions.length+' 次';
    else if(line)status='已走  '+b.path.length+' / '+(n*n-rocks.length)+' 格';
    else if(ice)status='行舟  '+b.actions.length+' 次   ·   停在渡口才可靠岸';
    else status='已开花  '+totals(b).placed+' / 5   ·   同字只能一朵';
  }
  label(b.message||status,165,376,13,b.message?ruby:ink);
  btn(6,kind==='echo'?'重奏本句':'重置',22,392,87,36);
  btn(7,'退一步',121,392,87,36);
  btn(8,kind==='echo'?'再听一遍':'看提示',220,392,87,36,ruby);
  label('收起 · 本折保留进度',165,451,14);
  hit(9,'收起谜题',54,431,222,40);
}
