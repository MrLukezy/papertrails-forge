// 网页及微信 HUD 共用纸灯小猫。底图与纸纹按尺寸绘一次，外层决定动画帧率和进度文字。
export function lanternArt(createCanvas){
  const {sin,cos,PI}=Math;
  let c,w,h,dpr,unit,cy;
  const still=createCanvas();
  let motes=[],skyLights=[];
  // 只用 2D 原生命令，小游戏里没有供网页 SVG 路径使用的 Path2D。
  const M=(x,y)=>c.moveTo(x,y),L=(x,y)=>c.lineTo(x,y),Z=()=>c.closePath();
  const Q=(x,y,u,v)=>c.quadraticCurveTo(x,y,u,v);
  const C=(x,y,u,v,a,b)=>c.bezierCurveTo(x,y,u,v,a,b);
  function path(trace,color,edge,width=1){
    c.beginPath();trace();
    if(color){c.fillStyle=color;c.fill();}
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
  }
  function oval(x,y,r,ry,color){
    c.fillStyle=color;c.beginPath();
    if(c.ellipse)c.ellipse(x,y,r,ry,0,0,2*PI);
    else{
      c.save();c.translate(x,y);c.scale(r,ry);c.arc(0,0,1,0,2*PI);c.restore();
    }
    c.fill();
  }
  function grad(g,colors){
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  const fade=(y,dy,...colors)=>grad(c.createLinearGradient(0,y,0,y+dy),colors);
  function glow(x,y,r,tint){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,tint);g.addColorStop(1,tint.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function star(x,y,r,color){
    c.save();c.translate(x,y);c.scale(r,r);
    path(()=>{M(0,-1.3);Q(0.12,-0.16,1,0);Q(0.12,0.12,0,1.3);Q(-0.12,0.12,-1,0);Q(-0.12,-0.14,0,-1.3)},color);
    c.restore();
  }
  function lamp(x,y,s,opacity=1){
    c.save();c.translate(x,y);c.scale(s,s);c.globalAlpha=opacity;
    glow(0,0,59,'#ff9e376e');
    path(()=>{M(-15,-20);Q(0,-23,15,-20);L(12,13);Q(0,17,-12,13);Z()},fade(-20,36,'#ff774d','#ffce67','#fffcbd'),'#ffb258',1.2);
    path(()=>{M(-7,-20);Q(-5,1,-6,14);M(7,-20);Q(5,1,6,14)},null,'#e3833a88');
    oval(0,14,11.5,2,'#c76732');oval(0,12,8,2,'#fff8be');
    c.restore();
  }
  function house(x,y,s,rng){
    c.save();c.translate(x,y);c.scale(s,s);
    c.fillStyle='#143944';c.fillRect(-21,-26,42,31);
    c.fillStyle=rng()>.4?'#ffc15e':'#8b7853';
    for(let i=-16;i<=13;i+=16)c.fillRect(i,-18,7,11);
    path(()=>{M(-34,-22);Q(-15,-24,-4,-42);L(4,-42);Q(15,-24,34,-22);L(22,-19);L(-22,-19);Z()},'#092d38','#547a70',1.4);
    path(()=>{M(-12,-28);Q(-3,-32,0,-40);Q(6,-30,14,-28)},'#1f4b50');
    glow(-10,-12,26,'#ffad3a40');
    c.restore();
  }
  function pine(x,y,s,color){
    c.save();c.translate(x,y);c.scale(s,s);
    path(()=>{M(-2,9);L(-3,-8);Q(-18,-3,-27,-10);Q(-17,-13,-8,-31);L(-21,-27);Q(-9,-43,-6,-53);L(-15,-49);Q(-4,-71,0,-91);Q(4,-65,15,-49);L(6,-53);Q(12,-39,23,-27);L(9,-31);Q(15,-14,26,-10);Q(15,-3,3,-8);L(2,9);Z()},color);
    c.restore();
  }
  function scenery(){
    // 底图与纸纹只在尺寸变化时绘制，火星和纸灯使用独立的动画层。
    still.width=Math.ceil(w*dpr);still.height=Math.ceil(h*dpr);
    c=still.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.lineJoin='round';
    let seed=9143;
    const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const horizon=h*.54;
    c.fillStyle=fade(0,horizon,'#092135','#124457','#408684','#feb673');
    c.fillRect(0,0,w,h);
    glow(w/2,cy,275*unit,'#f4d68666');
    for(let i=0;i<w*h/2600;i++){
      const x=rng()*w,y=rng()*horizon,r=.35+rng();
      oval(x,y,r,r,'#ffedb96e');
    }
    // 轻薄云纹与满月的纸边。
    const mx=w/2,my=cy-12*unit;
    glow(mx,my,215*unit,'#ffefadb0');
    oval(mx,my,125*unit,125*unit,'#f4cc86c7');
    oval(mx,my,122*unit,122*unit,fade(my-122*unit,244*unit,'#fff8cf','#ffcc7e'));
    c.save();c.translate(mx,my);c.scale(unit,unit);
    c.strokeStyle='#ffe3a28c';c.lineWidth=1.3;c.beginPath();c.arc(0,0,133,0,2*PI);c.stroke();
    for(const k of [-1,1]){
      c.save();c.scale(k,1);c.translate(105,k*36);
      path(()=>{M(-33,0);C(-27,-13,-13,-14,-5,-9);Q(6,-30,25,-19);C(35,-42,80,-39,87,-9);Q(109,-17,119,0);Z()},'#ffecbbce');
      path(()=>{M(-43,5);L(48,5);M(65,5);L(132,5);M(20,10);L(83,10)},null,'#fff4c594',2);
      c.restore();
    }
    c.restore();
    // 三层远山与剪纸松林压住水岸。
    ['#52948b','#296b70','#174c57'].forEach((color,i)=>{
      let x=-20,shore=h*(.45+.035*i);
      c.beginPath();c.moveTo(-20,horizon+8);
      while(x<w){
        const dx=75*unit+rng()*150*unit;
        const amp=Math.min(1,Math.abs((x+dx*.5)/w-.5)*3.4+.12);
        const height=amp*(.07+.18*rng())*Math.min(h,unit*800)*(1-i*.29);
        c.quadraticCurveTo(x+dx*.25,shore-height*.8,x+dx*.46,shore-height);
        c.quadraticCurveTo(x+dx*.65,shore-height*1.03,x+dx,shore-10*unit);
        x+=dx;
      }
      c.lineTo(w,horizon+8);c.closePath();
      c.fillStyle=color;c.fill();c.strokeStyle='#f2dd982c';c.stroke();
    });
    for(let x=0;x<w;x+=unit*(5+rng()*12)){
      const k=Math.min(1,Math.abs(x/w-.5)*4.2);
      pine(x,horizon-2,unit*(.17+.57*rng())*k,'#154653');
    }
    for(let x=10;x<w;x+=unit*(18+rng()*32)){
      if(Math.abs(x-w/2)>Math.min(110*unit,.1*w))house(x,horizon-2,unit*(.48+.69*rng()),rng);
    }
    c.fillStyle=fade(horizon,h-horizon,'#195560','#0a313e','#071f31');c.fillRect(0,horizon,w,h-horizon);
    for(let i=0;i<w*h/930;i++){
      const x=rng()*w,y=horizon+rng()*(h-horizon),r=2+11*rng();
      oval(x,y,r,.33+.72*rng(),i%5?'#8cd5c424':'#ffcc7763');
    }
    c.fillStyle=fade(horizon,(h-horizon)*.73,'#051b283f','#071e30d9','#061b2ea6');c.fillRect(0,horizon,w,h-horizon);
    for(const side of [1,-1]){
      c.save();c.translate(side===1?0:w,0);c.scale(side,1);
      const bank=Math.min(.21*w,290*unit);
      for(let i=0;i<17;i++)pine(rng()*bank,h*.615,(.43+rng()*2.05)*unit,'#0b3440');
      path(()=>{M(0,h*.51);Q(bank*.52,h*.61,bank*1.3,h*.644);L(0,h*.655)},'#092b37');
      for(let i=0;i<12;i++)pine(rng()*bank*.61,h*.763,(1.15+rng()*2.7)*unit,'#082331');
      path(()=>{M(0,h*.7);Q(bank,h*.74,bank*.98,h*.77);L(0,h*.782)},'#082331');
      c.restore();
    }
    // 纸纤维，使用本地随机流，和地图种子解耦。
    if(c.createPattern&&c.createImageData&&c.putImageData){
      const tile=createCanvas();tile.width=tile.height=96;
      const t=tile.getContext('2d'),pixels=t.createImageData(96,96);
      for(let i=0;i<pixels.data.length;i+=4){
        pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=rng()>.5?255:0;
        pixels.data[i+3]=rng()*13;
      }
      t.putImageData(pixels,0,0);
      c.fillStyle=c.createPattern(tile,'repeat');c.fillRect(0,0,w,h);
    }
    motes=Array.from({length:Math.min(90,Math.ceil(w*h/7000))},()=>[rng()*w,rng()*h,1.4+2.3*rng(),6.28*rng()]);
    skyLights=Array.from({length:Math.max(10,Math.min(24,Math.round(w/74)))},(_,i)=>{
      const k=36*unit,edge=Math.max(0,w/2-120*unit-k);
      return [(i%2?1:-1)*(120*unit+rng()*edge),rng(),(.32+.7*rng())*unit];
    });
  }

  function spirit(t,failed){
    c.save();
    c.translate(w/2,cy+6*unit*sin(t*2.57));c.scale(unit,unit);
    c.rotate(.06*sin(t*1.85));
    const gold='#ffdf89',red='#ab3824',russet='#76301c',cream='#fff4ca';
    // 朱绳、金扣与流苏沿相反方向摆动。
    c.save();c.translate(0,56);c.rotate(.21*sin(t*2.57-.8));
    path(()=>{M(0,0);L(0,26)},null,russet,4);
    path(()=>{M(-5,22);L(-10,49);Q(0,56,11,49);L(5,22);Z()},'#ef5231',russet,2.5);
    path(()=>{M(-2,26);L(-4,45);M(2,29);L(3,48)},null,'#ff9760',2);
    oval(0,21,8,5,russet);oval(0,21,6,3,gold);
    c.restore();
    path(()=>{M(-37,48);L(-32,66);Q(0,79,32,66);L(37,48);Z()},red,russet,4);
    path(()=>{M(-30,62);Q(0,72,30,62)},null,gold,4);
    oval(0,-87,19,22,russet);oval(0,-87,16,19,gold);oval(0,-87,12,15,'#aa5626');
    oval(0,-87,10,13,'#fff1b9');
    // 桔色灯笼的两侧压纸与猫耳。
    for(const side of [1,-1]){
      c.save();c.scale(side,1);
      path(()=>{M(30,-52);Q(40,-83,65,-90);Q(75,-90,78,-49);L(71,-17);Z()},fade(-90,58,'#ffb545','#f57132'),russet,4);
      path(()=>{M(43,-54);Q(51,-73,65,-79);Q(69,-79,69,-44);Z()},'#ffdad0',red,2);
      c.restore();
    }
    const paper=()=>{M(-50,-56);Q(0,-81,50,-56);C(97,-39,99,32,50,52);Q(0,74,-50,52);C(-99,32,-97,-39,-50,-56);Z()};
    path(paper,fade(-67,130,'#ff8844','#ffce61','#ff8c31'),russet,5);
    path(paper,null,'#fff6c8',1.5);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      path(()=>{M(42,-54);C(79,-40,83,29,42,53);M(50,-54);C(91,-27,90,25,48,49)},null,'#bc4939ad',3);
      path(()=>{M(48,51);Q(67,39,71,20)},null,'#ffed84',2.2);
      c.restore();
    }
    path(()=>{M(-46,-48);Q(0,-69,46,-48);C(73,-29,76,24,44,47);Q(0,68,-44,47);C(-76,24,-73,-29,-46,-48);Z()},
      fade(-54,113,'#ffb14d','#fff8d9','#ffda83'),'#d5782d',2.6);
    path(()=>{M(-55,-51);L(-46,-73);Q(0,-91,46,-73);L(55,-51);Q(0,-66,-55,-51);Z()},fade(-82,30,'#ff7440','#b6281a'),russet,3.8);
    path(()=>{M(-42,-70);Q(0,-85,42,-70);M(-48,-56);Q(0,-70,48,-56)},null,gold,3.6);
    path(()=>{M(-17,-64);L(0,-77);L(17,-64);L(0,-44);Z()},gold,russet,2.6);
    star(0,-61,8,'#e65b29');
    path(()=>{M(-5,-40);Q(-1,-34,0,-28);Q(1,-34,5,-40);M(-20,-38);L(-12,-29);L(-12,-39);M(20,-38);L(12,-29);L(12,-39)},'#ed853a');
    const blink=failed ? .34 : 1-Math.pow(Math.max(0,cos(t*2.36+2)),140);
    for(const side of [1,-1]){
      c.save();c.scale(side,1);
      oval(39,12,13,7.5,'#ff9967');
      path(()=>{M(33,9);L(30,14);M(41,9);L(38,14);M(49,9);L(46,14)},null,'#ef6b3e',1.8);
      c.save();c.translate(27,-3);c.scale(1,Math.max(.06,blink));
      oval(0,0,8,11,'#4c291e');oval(-2,-4,3.2,3.2,'#fff');oval(2,5,1.6,1.6,'#f89a3d');
      c.restore();
      path(()=>{M(13,22);Q(22,18,33,23)},null,'#ffd688',2);
      c.save();c.translate(55,43+3*sin(t*2+side));c.rotate(.32+.09*sin(t*2+side));
      path(()=>{M(-17,1);Q(-18,-13,-3,-16);Q(10,-18,14,-4);Q(20,7,7,13);Q(-7,18,-17,1);Z()},cream,'#a74a21',3);
      path(()=>{M(2,9);L(1,4);M(8,7);L(6,3)},null,'#d88a49',2);
      c.restore();
      c.restore();
    }
    path(()=>{M(-7,15);Q(0,32,7,15);Z()},'#fd8159',russet,2.6);
    path(()=>{M(-14,12);Q(-6,21,0,9);Q(6,21,14,12)},null,russet,3.6);
    path(()=>{M(-4,5);Q(0,3,4,5);Q(4,8,0,10);Q(-4,8,-4,5)},'#ae4028');
    star(46,-32,7,cream);star(-45,-25,4,cream);
    c.restore();
  }

  function paint(ctx,width,height,scale,t,failed){
    if(width!==w||height!==h||scale!==dpr){
      w=width;h=height;dpr=scale;
      cy=h*(h<540 ? .28 : .31);
      unit=Math.min(h/710,w/455,1.8);
      scenery();
    }
    c=ctx;
    c.setTransform(1,0,0,1,0,0);c.drawImage(still,0,0);
    c.setTransform(dpr,0,0,dpr,0,0);c.lineJoin=c.lineCap='round';
    for(const [x,f,s] of skyLights){
      const u=(f+t*s*.047)%1;
      lamp(w/2+x+9*unit*sin(t*s+f*29),h*(.55-u*.63),s,Math.min(1,u*5,(1-u)*8));
    }
    for(const [x,y,r,f] of motes){
      const px=x+13*sin(t*.83+f),py=(y+h-t*(5+r)%h)%h;
      if(py>h*.51&&py<h*.86&&Math.abs(px-w/2)<245)continue;
      const a=.65+.35*sin(t*2.1+f);
      if(r>2.55)glow(px,py,7*r*a,'#ffcd5166');
      star(px,py,r*a,'#ffe297');
    }
    glow(w/2,cy,(161+11*sin(t*3))*unit,'#ffb74c80');
    spirit(t,failed);
    for(let i=0;i<4;i++){
      const f=t*1.2+i*PI*.5,x=w/2+unit*(i%2?-1:1)*(94+19*sin(f)),y=cy+unit*77*cos(f);
      glow(x,y,unit*25,'#ffd443ec');star(x,y,unit*(6+3*cos(f*3)),'#fffbd8');
    }
  }
  function release(){
    still.width=still.height=1;
    c=w=h=null;
  }
  return {paint,release};
}
