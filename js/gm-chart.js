import {brushes} from './book-art.js';
import {chapters} from './lantern-story.js';
import {clamp,rng} from './util.js';
import {routeLeg} from './gm-route-land.js';

const ink='#173e3c',red='#b33e25',paper='#f6e5bf',ivory='#fff3d5',bronze='#8d5e35';
const width=1200,height=900,bottom=814;
const font=size=>'bold '+size+'px "Kaiti SC",KaiTi,"Microsoft YaHei",serif';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

// 与游戏共用实际地形、路网和山道宽度。全图始终使用同一比例，切页时不挪动村落。
function projection(land,scene,all){
  if(land.pass){
    // 将狭长山路斜放进横幅，等比旋转，罗盘同步转动。
    const angle=1.19,k=10.53,s=Math.sin(angle),c=Math.cos(angle),mid=(land.home.z+land.end.z)/2;
    return {k,angle,xy:({x,z})=>({x:600+k*(x*c-(z-mid)*s),y:411+k*(x*s+(z-mid)*c)})};
  }
  const start=(scene.page-1)*3;
  const homeward=land.plan(land.roads[30],land.cottage);
  const route=scene.page===1?[land.paths[0],land.woodland]:land.paths.slice(start,start+3);
  if(scene.page===10)route.push(homeward);
  const focus=[...scene.points,...route.flat()];
  for(const h of land.hamlets){
    if(!focus.some(p=>land.village(p.x,p.z)===h))continue;
    focus.push({x:h.x-h.rx,z:h.z-h.rz},{x:h.x+h.rx,z:h.z+h.rz});
  }
  const xs=focus.map(p=>p.x),zs=focus.map(p=>p.z);
  const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
  const k=all?Math.min(537/land.halfX,371/land.halfZ):Math.min(29,826/(x1-x0),577/(z1-z0));
  const mx=all?0:(x0+x1)*.5,mz=all?0:(z0+z1)*.5;
  const xy=({x,z})=>({x:600+(x-mx)*k,y:411+(z-mz)*k});
  return {k,xy,angle:0,route,homeward};
}

function parchment(b,rand){
  const {c,line,oval,grad}=b;
  c.fillStyle=grad(0,0,170,height,'#e0bf87',paper,'#fff0c9',paper,'#d3a772');
  c.fillRect(0,0,width,height);
  for(let i=0;i<220;i++)oval(rand()*width,rand()*bottom,10+rand()*140,5+rand()*52,i%3?'#fff4ce23':'#a3633008');
  for(let i=0;i<4800;i++){
    const x=rand()*width,y=rand()*height;
    line(i%2?'#995f3317':'#fffce756',.4+rand(),x,y,x+rand()*5,y+rand()*2);
  }
}

// 留白处用云气、远山和飞鹤收边。实际地界另描细线。
function margins(b){
  const {at,poly,line,grad,crane}=b;
  for(const side of [-1,1])at(side===-1?width:0,0,side,()=>{
    for(const [x,y,h] of [[36,426,202],[158,270,245],[16,304,180],[260,587,275],[123,490,238],[40,662,203]]){
      poly(grad(0,y,0,y+h,'#456b5b4d','#a3915b00'),x-80,y+h,x-48,y+83,x-28,y+68,x,y,x+25,y+68,x+53,y+103,x+112,y+h);
      poly('#fff2c952',x-80,y+h,x-48,y+83,x-28,y+68,x,y,x-14,y+61,x-25,y+85,x-39,y+91);
      line('#ffedc39c',6,x-36,y+105,x+72,y+105);
      line('#ffedc39c',3,x-8,y+116,x+128,y+116);
    }
    crane(119,206,1.32);crane(63,244,.8);
  },1);
}

function pine(b,x,y,s,color){
  const {poly,oval,line,at}=b;
  at(x,y,s,()=>{
    oval(2,1,12,3,'#53471726');
    line('#785536',3,0,-14,0,0);
    poly(color,-12,-4,-6,-14,-9,-13,-3,-23,-6,-22,0,-35,7,-21,4,-22,10,-11,7,-12,12,-4);
    poly('#ffe99e64',0,-35,-6,-22,-3,-23,-9,-13,-6,-14,-12,-4,0,-9);
    line('#fff5cf8c',1,-9,-13,-3,-23,-6,-22,0,-35);
  });
}

function passTerrain(b,land,view,rand){
  const {at,poly,oval,line,grad}=b,{xy,k}=view,{center,width:span}=land.pass;
  // 山脊剪影。山道两侧的松林都在实际可走边界外。
  for(let i=0;i<3;i++){
    for(let j=0;j<11;j++){
      const x=j*126+rand()*94-70,y=i*79+rand()*115-20+x*.045;
      at(x,y,1,()=>{
        poly(grad(0,0,0,190,['#9d906458','#6183746b','#395f5770'][i],'#ab9e6700'),
          -174,189,-81,94,-63,86,-17,26,0,0,15,36,31,47,63,108,92,130,160,183);
        poly('#fff4bc52',0,0,-17,26,-63,86,-81,94,-130,140,-62,99,-49,88,-36,57,-17,55);
      });
    }
  }
  const z0=land.home.z+2.6,z1=-7.6,a=[],d=[],route=[];
  for(let i=0;i<=160;i++){
    const z=z0+(z1-z0)*i/160;
    a.push(xy({x:center(z)-span(z),z}));d.push(xy({x:center(z)+span(z),z}));
    if(z<=land.home.z&&z>=land.end.z)route.push(xy({x:center(z),z}));
  }
  for(let i=0;i<380;i++){
    const z=z1+rand()*(z0-z1),side=i%2?1:-1,x=center(z)+side*(span(z)+1.4+rand()*29),p=xy({x,z});
    if(!view.edit&&(p.y<0||p.y>bottom||p.x<0||p.x>width))continue;
    pine(b,p.x,p.y,.54+rand()*1.18,['#798454','#426358','#65774a','#bd7738'][i%4]);
  }
  const path=a.concat(d.reverse()).flatMap(p=>[p.x,p.y]);
  poly('#9d6b3c',...path);b.stroke('#795538',6);
  poly(grad(0,0,width,bottom,'#ffe296','#f6c273','#e5ac70'),...path);b.stroke('#fff1bf',3);
  for(let i=0;i<500;i++){
    const z=z1+rand()*(z0-z1),x=center(z)+(rand()-.5)*1.8*span(z),p=xy({x,z});
    oval(p.x,p.y,rand()*6+1,rand()*2+1,i%2?'#9f532727':'#fff3bc74');
  }
  // 场地边界和门槛，首领标记落在真实可抵达的点。
  const gate=xy({x:0,z:land.pass.gate});
  at(gate.x,gate.y,k,()=>{
    b.c.rotate(view.angle);
    for(const side of [-1,1]){
      line('#7c3427',1.5,side*7.8,0,side*2,0);
      line('#f6db93',.32,side*7.8,-.35,side*2,-.35);
      for(const x of [2,7.4]){b.dot(side*x,0,1.13,'#6f3021');b.dot(side*x,0,.68,'#ffc569');}
    }
  });
  return route;
}

function town(b,land,view){
  const {xy,k}=view,{line,poly,oval,at}=b;
  for(const h of land.hamlets){
    const p=xy(h),w=h.rx*k,t=h.rz*k;
    if(h!==land.town){
      oval(p.x,p.y,w,t,'#9dc99dcd');b.stroke('#497864',3);
      oval(p.x,p.y,w-5,t-5,'#fff4bb2c');b.stroke('#f7ecc0',1.5);
      continue;
    }
    const {left,right,north,south,gates,gap}=h,[east,west]=gates;
    const point=(x,z)=>{const p=xy({x,z});return [p.x,p.y]};
    poly('#a6c99c',...point(left,north),...point(right,north),...point(right,south),...point(left,south));
    for(const [x,z,u,v] of [[-20,52,8,52],[-20,44,8,44],[-4,39,-4,52],...gates.map(o=>[o.x,north,o.x,52])])
      line('#fbdf9e',k*1.42,...point(x,z),...point(u,v));
    for(const [color,size] of [['#32584d',.86],['#628865',.43]]){
      line(color,k*size,...point(west.x-gap,north),...point(left,north),...point(left,south),...point(right,south),
        ...point(right,north),...point(east.x+gap,north));
      line(color,k*size,...point(west.x+gap,north),...point(east.x-gap,north));
    }
    for(const g of gates)for(const side of [-1,1]){
      const x=g.x+side*gap;
      line('#713728',k*.94,...point(x,north-1),...point(x,north+1));
      line('#efaf54',k*.35,...point(x,north-1),...point(x,north+1));
    }
  }
  for(const o of land.blocked){
    const {x,y}=xy(o);
    at(x,y,k*.079,()=>{
      poly('#fff0b2',-16,-9,15,-9,15,11,-16,11);b.stroke('#765230',1.8);
      poly('#814231',-21,-4,-11,-18,11,-18,20,-4);
      line('#f19d4d',2,-10,-16,10,-16,16,-7);
      poly('#63503c',-4,11,-4,1,3,1,3,11);
    });
  }
}

function flag(b,x,y,s){
  b.at(x,y,s,()=>{
    b.oval(0,2,10,3,'#693e2259');
    b.line('#734322',3,0,0,0,-32);
    b.poly('#893245',0,-29,26,-29,19,-21,26,-12,0,-12);b.stroke(ivory,1.6);
    b.star(9,-21,6,'#ffd886');
  });
}

function river(b,land,view){
  const {xy,k}=view,{line,poly,at}=b;
  const stream=[];
  for(let x=-land.halfX;x<=land.halfX;x+=.5){
    const p=xy({x,z:land.riverAt(x)});stream.push(p.x,p.y);
  }
  for(const [color,size] of [['#fff1bb',6.8],['#7bbab0',6.4],['#4e938e',3.93],['#4e8d94',2.8]])line(color,k*size,...stream);
  for(let x=-land.halfX;x<land.halfX;x+=2.4){
    const z=land.riverAt(x)+1.51*Math.sin(x*9),p=xy({x,z});
    line('#e9ffd689',k*.11,p.x,p.y,p.x+k*.8,p.y,p.x+k*1.4,p.y-k*.12);
  }
  for(const x of land.crossings){
    const p=xy({x,z:land.river});
    at(p.x,p.y,k,()=>{
      poly('#9e6238',-2.02,-3.5,2.02,-3.5,2.02,3.5,-2.02,3.5);
      for(let i=0;i<10;i++)line('#ecbd74',.56,-1.9,i*.7-3.15,1.9,i*.7-3.15);
      for(const u of [-2,2])line('#7c482b',.39,u,-3.7,u,3.7);
    });
  }
}

function landmarks(c,land,view){
  const atlas=c.canvas.ownerDocument?.getElementById('valley-art');
  if(!atlas?.naturalWidth)return;
  const {xy,k}=view,w=atlas.naturalWidth/3,h=atlas.naturalHeight/3;
  const icon=(tile,x,z,scale)=>{
    const p=xy({x,z}),s=k*scale;
    c.drawImage(atlas,tile%3*w+3,Math.floor(tile/3)*h+3,w-6,h-6,p.x-s/2,p.y-s*.81,s,s);
  };
  // 只标最易识别的风车、麦田、芦苇和泊船。位置与谷地立体纸景一致。
  for(const [i,tile] of [[13,3],[14,2],[15,3],[16,4],[23,4],[25,3],[26,2],[27,2]]){
    const {x,z}=land.roads[i];
    icon(tile,x+(i%3?i%2?3.6:-3.7:0),z+(i%3?-1.83:-4.2),tile===2?5.54:3.44);
  }
  for(const x of land.crossings)icon(1,x+4.1,land.riverAt(x+4.1)+.34,3.43);
}

function valley(b,land,view,rand,all){
  const {c,line,oval}=b,{xy,k}=view;
  const left=xy({x:-land.halfX,z:-land.halfZ});
  c.save();c.beginPath();c.rect(0,0,width,bottom);c.rect(left.x,left.y,land.halfX*2*k,land.halfZ*2*k);c.clip('evenodd');
  margins(b);c.restore();
  c.save();c.beginPath();c.rect(left.x,left.y,land.halfX*2*k,land.halfZ*2*k);c.clip();
  for(const n of land.nodes){
    const {x,z}=n,p=xy(n);
    if(Math.abs(z)<4||land.village(x,z))continue;
    if(!view.edit&&(p.x< -90||p.x>1290||p.y< -90||p.y>904))continue;
    const wheat=x<2&&z< -27||x>27&&z>22;
    oval(p.x+(rand()-.5)*k*2,p.y+(rand()-.5)*k*2,(3+rand()*2)*k,(2+rand()*2)*k,wheat?'#e2a53047':n.height>.2?'#817e3441':'#a2945215');
    if(n.road||n.house)continue;
    if(wheat){
      for(let j=0;j<4;j++){
        const x=p.x+k*(j-1.6),y=p.y+k*(.5+rand());
        line('#ba783966',k*.12,x,y,x+k*.62,y-k*2);
        line('#ffefad99',k*.19,x+k*.42,y-k*1.45,x+k*.62,y-k*2);
      }
    }else if(n.height>0||rand()<.21){
      pine(b,p.x,p.y+k,k*(.062+rand()*.061),rand()<.24?'#b58239':n.height>.7?'#48675a':'#84904d');
    }
  }
  town(b,land,view);
  const paths=land.paths.map(path=>path.map(xy).flatMap(p=>[p.x,p.y]));
  c.save();
  if(view.edit)c.globalAlpha=.58;
  for(const [color,pad] of [['#ba8a52',3],['#ffefc5',0]]){
    for(const path of paths)line(color,clamp(k*1.28,5,26)+pad,...path);
  }
  c.restore();
  river(b,land,view);
  if(!all)landmarks(c,land,view);
  for(const camp of view.edit?[]:land.camps){
    const p=xy(camp);flag(b,p.x,p.y,all?.63:1.13);
  }
  for(const o of view.edit?[]:land.forks){
    const {x,y}=xy(o);
    b.star(x,y,all?10:17,'#ffac28');b.stroke('#8f5117',2);
  }
  c.restore();c.beginPath();c.rect(left.x,left.y,land.halfX*2*k,land.halfZ*2*k);b.stroke('#94734083',2);
}

function tracks(b,paths,size,color,arrows=false){
  const routes=paths.filter(path=>path.length>1).map(path=>path.flatMap(p=>[p.x,p.y]));
  for(const [fill,w] of [[ivory,size+5],[color,size]]){
    for(const path of routes)b.line(fill,w,...path);
  }
  if(!arrows)return;
  for(const path of paths){
    let step=65,spacing=96;
    if(arrows==='even'){
      const length=path.reduce((d,p,i)=>i?d+distance(p,path[i-1]):0,0);
      if(length<52)continue;
      spacing=length/Math.max(1,Math.round(length/105));step=spacing/2;
    }
    for(let i=1;i<path.length;i++){
      const a=path[i-1],p=path[i],d=distance(a,p);
      for(;step<d;step+=spacing){
        b.at(a.x+(p.x-a.x)*step/d,a.y+(p.y-a.y)*step/d,size/13,()=>{
          b.c.rotate(Math.atan2(p.y-a.y,p.x-a.x));
          b.poly(ivory,-6,-5,6,0,-6,5,-3,0);
        });
      }
      step-=d;
    }
  }
}

function compass(b,view){
  const {c,at,line,poly,dot}=b;
  const ticks=view.k>65?1:view.k>34?2:view.k>19?4:view.k>8?10:20,w=view.k*ticks;
  plate(b,{x:25,y:27,w:w+28,h:56},'#fff2cdf5','#ab875589');
  c.font=font(22);c.fillStyle=ink;
  c.fillText(ticks+' 步',39+w/2,52);
  line(ink,3,39,68,39+w,68);
  for(let i=0;i<5;i++)line(ink,3,39+i*w/4,i%2?65:62,39+i*w/4,73);
  at(1108,101,1,()=>{
    c.rotate(view.angle);dot(0,0,43,'#fff1c5ae');b.stroke(bronze,2);
    dot(0,0,33,'#edd19382');b.stroke(bronze,1);
    for(let j=0;j<8;j++){
      const h=j%2?30:49;
      poly(j?ink:red,-9,0,0,-h,9,0);
      poly('#e9bd6d',0,0,0,-h,9,0);
      c.rotate(Math.PI/4);
    }
    dot(0,0,6,ink);b.stroke('#fff0ad',2);
    c.translate(0,-62);c.rotate(-view.angle);c.fillStyle=ink;c.font=font(25);c.fillText('北',0,0);
  });
}

function legend(b,all,pass,player,boss){
  const {c,line,dot,poly,star}=b;
  c.fillStyle='#f8e7bf';c.fillRect(0,bottom,width,height-bottom);
  line('#986338',2,12,bottom,1188,bottom);
  const keys=pass?['山路','可走范围','伏兵','首领']:['本页',all?'全册':'支路','安全区','营地','拾取',boss?'首领':'遭遇'];
  if(player)keys.push('玩家');
  for(const [i,key] of keys.entries()){
    const x=29+(i+.5)*1142/keys.length-32,y=852;
    if(key==='本页'||key==='山路')line(red,10,x-16,y,x+16,y);
    if(key==='支路'||key==='全册')line(key==='支路'?'#bc8d53':ink,7,x-17,y,x+17,y);
    if(key==='安全区'||key==='可走范围'){
      poly(key==='安全区'?'#a6c99c':'#fac374',x-17,y-10,x+17,y-10,x+17,y+10,x-17,y+10);b.stroke(key==='安全区'?'#497864':bronze,2);
    }
    if(key==='营地')flag(b,x-9,y+14,.94);
    if(key==='拾取'){star(x,y,16,'#ffac28');b.stroke('#8f5117',2);}
    if(key==='玩家')playerMark(b,x,y);
    if(key==='遭遇'||key==='伏兵')dot(x,y,12,red);
    if(key==='首领')poly('#682346',x-15,y,x,y-15,x+15,y,x,y+15);
    c.font=font(26);c.textAlign='left';c.fillStyle=ink;c.fillText(key,x+26,y+1);c.textAlign='center';
  }
}

function playerMark(b,x,y){
  b.dot(x,y,12,'#07528c');b.stroke('#fffbee',3);b.dot(x,y,6,'#5ce7ff');
}

function overlap(a,b,pad=0){
  return a.x<b.x+b.w+pad&&a.x+a.w+pad>b.x&&a.y<b.y+b.h+pad&&a.y+a.h+pad>b.y;
}
const square=(p,r)=>({x:p.x-r,y:p.y-r,w:r*2,h:r*2});
function sampleRoads(paths){
  const samples=[];
  for(const path of paths){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],steps=Math.ceil(distance(a,b)/16);
      for(let j=0;j<steps;j++)samples.push(square({x:a.x+(b.x-a.x)*j/steps,y:a.y+(b.y-a.y)*j/steps},9));
    }
  }
  return samples;
}

// 从近到远寻找空白处。硬性避开编号、已排的文字和图饰，优先让出真实走线。
function placeLabel(p,w,h,taken,roads,offset){
  let best,score=Infinity;
  for(const gap of [offset,offset+32,offset+70,offset+118,offset+184]){
    for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0],[-1,-1],[1,-1],[-1,1],[1,1]]){
      const box={x:clamp(p.x+dx*(w/2+gap)-w/2,29,width-w-29),y:clamp(p.y+dy*(h/2+gap)-h/2,28,bottom-h-16),w,h};
      const d=Math.hypot(p.x-(box.x+w/2),p.y-(box.y+h/2))*.5+
        Math.hypot(p.x-clamp(p.x,box.x,box.x+w),p.y-clamp(p.y,box.y,box.y+h));
      const penalty=taken.filter(a=>overlap(a,box,7)).length*10000+roads.filter(a=>overlap(a,box,3)).length*125;
      if(penalty+d<score){score=penalty+d;best=box;}
    }
    if(score<gap+35)break;
  }
  return best;
}

// 程序生成可能让连续两个任务共用一格。只挪编号，两条引线仍然指向实际落点。
function spreadPins(b,points,minimum){
  const anchors=points.map(({x,y})=>({x,y}));
  for(let n=0;n<6;n++){
    for(const [i,a] of points.entries())for(const p of points.slice(i+1)){
      const d=distance(a,p);
      if(d>=minimum)continue;
      const move=(minimum-d)/2;
      const dx=d?(p.x-a.x)/d*move:move,dy=d?(p.y-a.y)/d*move:0;
      a.x-=dx;a.y-=dy;p.x+=dx;p.y+=dy;
    }
  }
  for(const [i,p] of points.entries()){
    const a=anchors[i];
    if(distance(a,p)<12)continue;
    b.line(ivory,9,a.x,a.y,p.x,p.y);b.line(ink,4,a.x,a.y,p.x,p.y);b.dot(a.x,a.y,4,ink);
  }
}

function plate(b,box,color,edge){
  const {x,y,w,h}=box,t=8;
  b.poly(color,x+t,y,x+w-t,y,x+w,y+t,x+w,y+h-t,x+w-t,y+h,x+t,y+h,x,y+h-t,x,y+t);
  b.stroke(edge,2);
}

function markers(b,land,scene,view,opts,route){
  const {c,line,dot,poly}=b,{all,selected,player}=opts,{xy}=view;
  const radius=all?16:22,size=all?23:30;
  const points=scene.points.map((o,index)=>({...xy(o),index,o}));
  spreadPins(b,points,radius*2+17);
  const taken=[{x:20,y:22,w:164,h:62},{x:1040,y:18,w:138,h:146},...points.map(p=>square(p,radius+5))];
  const roads=sampleRoads(route);
  if(player)taken.push(square(xy(player),18));
  for(const p of points){
    const {o}=p;
    p.color=o.kind==='boss'?'#682346':o.count?red:o.branch?'#426d52':ink;
    const count=o.count&&o.kind!=='boss'?(land.pass?' ·':' · ')+o.count+'只':'';
    p.text=o.name+count;
    c.font=font(size);
    const w=Math.ceil(c.measureText(p.text).width)+28,h=size+20;
    // 山道狭长，按行进顺序上下交错，长影的出场地点留在门槛上。
    const ribbon={x:clamp(p.x-w/2,29,width-w-29),y:p.y+(p.index%2?p.index%4===3?-162:-135:102),w,h};
    p.box=land.pass&&!taken.some(a=>overlap(a,ribbon,5))?ribbon:
      placeLabel(p,w,h,taken,roads,land.pass?90:radius+15);
    taken.push(p.box);
  }
  const pages=[];
  if(all){
    // 页名切到该段路线，带编号的地点选择进入位置。
    roads.push(...sampleRoads(land.paths.slice(0,30).map(path=>path.map(xy))));
    for(let i=1;i<chapters.length;i++){
      const p=xy(land.roads[(i-1)*3+1]),name=i+' · '+chapters[i][0];
      c.font=font(23);
      const box=placeLabel(p,Math.ceil(c.measureText(name).width)+14,34,taken,roads,22);
      taken.push(box);pages.push({page:i,box});
      const x=box.x+box.w/2,y=box.y+17,color=scene.page===i?red:ink;
      const u=clamp(p.x,box.x,box.x+box.w),v=clamp(p.y,box.y,box.y+box.h);
      line(ivory,5,p.x,p.y,u,v);line(color,2,p.x,p.y,u,v);
      dot(p.x,p.y,5,ivory);b.stroke(color,2);
      plate(b,box,'#ffefd0db','#96652a43');c.fillStyle=color;c.fillText(name,x,y);
    }
  }
  for(const p of points){
    const {x,y,w,h}=p.box;
    line(ivory,6,p.x,p.y,clamp(p.x,x,x+w),clamp(p.y,y,y+h));
    line(p.color,2.6,p.x,p.y,clamp(p.x,x,x+w),clamp(p.y,y,y+h));
  }
  for(const p of points){
    const {box,color,index,o,x,y}=p,active=index===selected;
    plate(b,{...box,y:box.y+4},'#713c233d','#713c2317');
    plate(b,box,active?color:ivory,active?'#ffc85e':color);
    c.fillStyle=active?ivory:color;c.font=font(size);c.fillText(p.text,box.x+box.w*.5,box.y+box.h*.5+1);
    const r=radius;
    if(active){dot(x,y,r+9,'#ffbf35');b.stroke('#963b19',2);}
    if(o.kind==='boss')poly(color,x-r-5,y,x,y-r-5,x+r+5,y,x,y+r+5);
    else dot(x,y,r,color);
    b.stroke(ivory,3);
    c.font='bold '+(all?20:27)+'px Georgia,serif';c.fillStyle=ivory;c.fillText(index+1,x,y+1);
  }
  if(player){
    const p=xy(player);
    if(p.x>22&&p.x<1178&&p.y>22&&p.y<795){
      if(points.some(o=>distance(p,o)<radius+10)){p.x+=radius*.89;p.y-=radius*.89;}
      playerMark(b,p.x,p.y);
    }
  }
  return {points,pages};
}

// 图内标记和文字都可点。返回画布像素，外层只需将鼠标坐标按 CSS 显示比例换算一次。
export function drawChart(canvas,land,scene,opts={}){
  const c=canvas.getContext('2d'),b=brushes(c),sx=canvas.width/width,sy=canvas.height/height;
  const all=!!opts.all&&!land.pass,rand=rng(land.id+374),view=projection(land,scene,all);
  c.save();c.setTransform(sx,0,0,sy,0,0);c.lineJoin=c.lineCap='round';c.textAlign='center';c.textBaseline='middle';
  parchment(b,rand);
  c.save();c.beginPath();c.rect(13,13,width-26,bottom-13);c.clip();
  let route;
  if(land.pass){
    route=[passTerrain(b,land,view,rand)];
  }else{
    const {xy}=view;
    valley(b,land,view,rand,all);
    if(all)tracks(b,[...land.paths.slice(0,30),view.homeward].map(path=>path.map(xy)),6,ink);
    route=view.route.map(path=>path.map(xy));
    for(const p of scene.points.filter(o=>o.branch)){
      c.setLineDash([9,7]);tracks(b,[land.plan(land.master,p).map(xy)],all?4:8,'#426d52');c.setLineDash([]);
    }
  }
  tracks(b,route,all?9:14,red,!all);
  c.restore();
  compass(b,view);
  legend(b,all,land.pass,opts.player,scene.points.some(o=>o.kind==='boss'));
  const hits=markers(b,land,scene,view,{...opts,all},route);
  for(const d of [7,13]){
    c.beginPath();c.rect(d,d,width-d*2,height-d*2);b.stroke(bronze,d===7?3:1.5);
  }
  c.restore();
  const scale=box=>({x:box.x*sx,y:box.y*sy,w:box.w*sx,h:box.h*sy});
  return {
    points:hits.points.map(({x,y,index,box})=>({x:x*sx,y:y*sy,index,box:scale(box)})),
    pages:hits.pages.map(({page,box})=>({page,box:scale(box)}))
  };
}

// 编辑图使用固定的世界坐标。增加、删除或移动路点时，底图、焦点和缩放都保持不动。
function editorView(land,zoom,center){
  const pass=land.pass,angle=pass?1.19:0,k=(pass?9.85:Math.min(537/land.halfX,371/land.halfZ))*zoom;
  const co=Math.cos(angle),si=Math.sin(angle);
  const mx=center.x,mz=center.z;
  const xy=({x,z})=>({x:600+k*((x-mx)*co-(z-mz)*si),y:411+k*((x-mx)*si+(z-mz)*co)});
  const world=({x,y})=>({x:mx+((x-600)*co+(y-411)*si)/k,z:mz+((y-411)*co-(x-600)*si)/k});
  return {k,xy,world,angle,edit:true};
}

// 纸纹和树木只在底图或视口变化时重绘，鼠标移动只需画路线、点位和试画的连线。
const editorCache=new WeakMap();
function backdrop(canvas,land,view,center){
  const old=editorCache.get(canvas),doc=canvas.ownerDocument;
  const key=[view.k,center.x,center.z,doc.getElementById('valley-art')?.naturalWidth].join(',');
  if(old?.land===land&&old.key===key)return old;
  const image=old?.image||doc.createElement('canvas');
  image.width=width;image.height=height;
  const c=image.getContext('2d'),b=brushes(c),rand=rng(land.id+374);
  c.lineJoin=c.lineCap='round';c.textAlign='center';c.textBaseline='middle';
  parchment(b,rand);
  c.save();c.beginPath();c.rect(13,13,width-26,bottom-13);c.clip();
  if(land.pass)passTerrain(b,land,view,rand);
  else valley(b,land,view,rand,false);
  c.restore();
  compass(b,view);
  const base={land,key,image,legs:old?.land===land?old.legs:new Map()};
  editorCache.set(canvas,base);
  return base;
}

// 拖动一个点时，只重算与它相连的两段。缓存只保留当前点列，不累积拖动时的历史坐标。
function editorLegs(base,points,xy){
  const next=new Map();
  const legs=points.slice(1).map((b,i)=>{
    const a=points[i],key=[a.x,a.z,b.x,b.z].join(',');
    const path=base.legs.get(key)||routeLeg(base.land,a,b);
    next.set(key,path);
    return path.map(xy);
  });
  base.legs=next;
  return legs;
}

const kinds={path:['路点',ink],ambush:['伏击',red],boss:['首领','#732040'],territory:['领地','#3f4093']};
function badge(b,kind,x,y,r){
  const color=kinds[kind][1];
  if(kind==='boss'){
    r*=1.38;
    b.poly(color,x-r,y,x,y-r,x+r,y,x,y+r);
  }else if(kind==='ambush'){
    b.poly(color,x-r,y-r*.58,x,y-r*1.15,x+r,y-r*.58,x+r,y+r*.58,x,y+r*1.15,x-r,y+r*.58);
  }else{
    if(kind==='territory'){
      b.dot(x,y,r+5,color);b.stroke(ivory,2);
    }
    b.dot(x,y,r,color);
  }
  b.stroke(ivory,2.7);
}

function editorLegend(b,pass,player){
  const {c,line}=b;
  c.fillStyle='#f8e7bf';c.fillRect(0,bottom,width,height-bottom);
  line('#986338',2,12,bottom,1188,bottom);
  const keys=['路线',...Object.keys(kinds),pass?'山道':'安全区'];
  if(player)keys.push('玩家');
  c.textAlign='left';c.font=font(26);c.textBaseline='middle';
  for(const [i,key] of keys.entries()){
    const x=29+(i+.5)*1142/keys.length-37,y=852;
    if(key==='路线'){
      line(red,11,x-19,y,x+16,y);
      b.poly(ivory,x-5,y-5,x+5,y,x-5,y+5,x-2,y);
    }else if(key==='玩家')playerMark(b,x,y);
    else if(kinds[key])badge(b,key,x,y,13);
    else{
      b.poly(pass?'#fac374':'#a6c99c',x-16,y-11,x+16,y-11,x+16,y+11,x-16,y+11);
      b.stroke(pass?bronze:'#497864',2);
    }
    c.fillStyle=ink;c.fillText(kinds[key]?.[0]||key,x+26,y);
  }
  c.textAlign='center';
}

function editorPins(b,view,points,legs,{selected,player}){
  const {c,line}=b,{xy,k}=view;
  const visible=({x,y})=>x>=18&&y>=18&&x<=width-18&&y<bottom-5;
  const pins=points.map((p,index)=>({...xy(p),index})).filter(visible);
  // 同格点位也可以分别拖动。线段、触发圈和反算始终使用真实落点。
  spreadPins(b,pins,48);
  const taken=[{x:20,y:22,w:175,h:62},{x:1040,y:18,w:138,h:146}];
  for(const p of pins)taken.push(square(p,25));
  if(player)taken.push(square(xy(player),21));
  const roads=sampleRoads(legs).filter(visible);
  const size=k>8?26:24;
  c.font=font(size);
  // 选中点位时只改变绘制顺序，不重新排版。
  const rank=p=>points[p.index].kind!=='path'?1:0;
  const order=pins.slice().sort((a,b)=>rank(b)-rank(a));
  for(const pin of order){
    const p=points[pin.index],color=kinds[p.kind][1],active=pin.index===selected;
    const n=p.mobs.reduce((sum,m)=>sum+m.count,0);
    const name=p.name||kinds[p.kind][0];
    const short=Array.from(name).slice(0,8).join('');
    const count=p.kind==='boss'||p.kind==='territory'?'随从 '+n:n+'只';
    const text=short+(short!==name?'…':'')+(n?' · '+count:'');
    const w=Math.ceil(c.measureText(text).width)+24,h=size+18;
    const box=placeLabel(pin,w,h,taken,roads,32);
    if(!active&&taken.some(o=>overlap(o,box,4))){
      pin.box=square(pin,16);
      continue;
    }
    pin.box=box;taken.push(box);
    const x=clamp(pin.x,box.x,box.x+w),y=clamp(pin.y,box.y,box.y+h);
    line(ivory,6,pin.x,pin.y,x,y);line(color,2.3,pin.x,pin.y,x,y);
    pin.text=text;
  }
  for(const pin of order.sort((a,b)=>Number(a.index===selected)-Number(b.index===selected))){
    const {x,y,index,box,text}=pin,kind=points[index].kind,active=index===selected;
    const color=kinds[kind][1];
    if(text){
      plate(b,{...box,y:box.y+3},'#53271635','#5327161c');
      plate(b,box,active?color:ivory,active?'#f7bc54':color);
      c.fillStyle=active?ivory:color;
      c.font=font(size);c.fillText(text,box.x+box.w/2,box.y+box.h/2+1);
    }
    if(active){b.dot(x,y,29,'#ffbf35');b.stroke('#963b19',2);}
    badge(b,kind,x,y,18);
    c.font='bold 22px Georgia,serif';c.fillStyle=ivory;c.fillText(index+1,x,y+1);
  }
  if(player){
    const p=xy(player);
    if(visible(p)){
      if(pins.some(o=>distance(p,o)<31)){p.x+=23;p.y-=23;}
      playerMark(b,p.x,p.y);
    }
  }
  return pins;
}

export function drawEditor(canvas,land,plan,opts={}){
  const {selected,player,hover,hoverFrom=plan.points.length-1,zoom=1}=opts;
  const center=opts.center||{x:0,z:land.pass?44.5:0};
  const view=editorView(land,zoom,center),{xy,k}=view;
  const sx=canvas.width/width,sy=canvas.height/height,c=canvas.getContext('2d'),b=brushes(c);
  const {points}=plan;
  c.save();c.setTransform(sx,0,0,sy,0,0);c.lineJoin=c.lineCap='round';c.textAlign='center';c.textBaseline='middle';
  const base=backdrop(canvas,land,view,center);
  c.drawImage(base.image,0,0);
  c.save();c.beginPath();c.rect(13,13,width-26,bottom-13);c.clip();
  opts.background?.(c,view);
  for(const [i,p] of points.entries()){
    const territory=p.kind==='territory';
    if(!territory&&i!==selected)continue;
    const r=(territory?p.radius:2.5)*k,color=kinds[p.kind][1],{x,y}=xy(p);
    b.dot(x,y,r,color+(territory?'2c':'12'));
    c.setLineDash([9,7]);b.stroke(color,3);c.setLineDash([]);
  }
  // 过桥和穿门与实际铺路复用同一条折线。
  const legs=editorLegs(base,points,xy);
  const inserting=hover&&points[hoverFrom]&&points[hoverFrom+1];
  tracks(b,inserting?legs.filter((_,i)=>i!==hoverFrom):legs,11,red,'even');
  if(hover){
    const p=xy(hover),from=points[hoverFrom];
    if(from){
      c.setLineDash([13,10]);
      const preview=[routeLeg(land,from,hover).map(xy)];
      if(inserting)preview.push(routeLeg(land,hover,inserting).map(xy));
      tracks(b,preview,6,ink);
      c.setLineDash([]);
    }
    b.dot(p.x,p.y,10,ivory);b.stroke(ink,3);
  }
  const pins=editorPins(b,view,points,legs,{selected,player});
  c.restore();
  editorLegend(b,land.pass,player);
  for(const d of [7,13]){
    c.beginPath();c.rect(d,d,width-d*2,height-d*2);b.stroke(bronze,d===7?3:1.5);
  }
  c.restore();
  // 以下坐标均为 canvas 像素，CSS 大小换算留给输入层。
  const scaled=({x,y})=>({x:x*sx,y:y*sy});
  const world=({x,y})=>view.world({x:x/sx,y:y/sy});
  function inside(p){
    if(p.x<13*sx||p.x>(width-13)*sx||p.y<13*sy||p.y>=bottom*sy)return false;
    const {x,z}=world(p);
    return land.pass?z>=-8.6&&z<=97.6&&Math.abs(x-land.pass.center(z))<=land.pass.width(z)+1.2:
      Math.abs(x)<=land.halfX+1e-5&&Math.abs(z)<=land.halfZ+1e-5;
  }
  const locations=pins.map(p=>({...scaled(p),index:p.index,box:{...scaled(p.box),w:p.box.w*sx,h:p.box.h*sy}}));
  function hit(p,labels=true){
    let result=null,d=25;
    for(const pin of locations){
      const delta=Math.hypot((p.x-pin.x)/sx,(p.y-pin.y)/sy);
      if(delta<d){result=pin;d=delta;}
    }
    if(!result&&labels)result=locations.find(({box:o})=>p.x>=o.x&&p.y>=o.y&&p.x<o.x+o.w&&p.y<o.y+o.h);
    return result||null;
  }
  return {xy:p=>scaled(xy(p)),world,hit,inside,center,zoom,k:k*sx,pins:locations};
}
