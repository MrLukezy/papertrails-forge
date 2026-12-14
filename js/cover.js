// 书封只在打开和屏幕尺寸改变时绘制，网页和小游戏共用纸雕插画。
export function drawCover(c, w, h) {
  c.save();
  const scale = Math.max(w/400,h/850);
  const sky = c.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#f8e7c4'); sky.addColorStop(0.57,'#f8e1b5'); sky.addColorStop(1,'#cf9959');
  c.fillStyle = sky;
  c.fillRect(0,0,w,h);
  c.translate(w/2, h*0.53);
  const u = Math.min(h/750, w/380);
  c.scale(u,u);
  const extent = Math.ceil(w/u/2)+10;
  function paper(fill, pts, shadow = true) {
    c.save();
    if (shadow) {
      c.shadowColor='rgba(65,36,19,.3)'; c.shadowOffsetY=4*u; c.shadowBlur=5*u;
    }
    c.fillStyle = fill;
    c.beginPath();
    for(let i=0;i<pts.length;i+=2) i ? c.lineTo(pts[i],pts[i+1]) : c.moveTo(pts[i],pts[i+1]);
    c.closePath(); c.fill(); c.restore();
  }
  function disc(x,y,r,color) {
    c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
  }
  const E=extent;
  // 两侧的悬灯、金线与剪纸云，让标题与下方山谷连起来。
  for (const side of [-1,1]) {
    for (let i=0;i<2;i++) {
      const x=side*(E-30-i*29),y=-175+28*i+side*14;
      c.save(); c.translate(x,y); c.scale(i?.61:.92,i?.61:.92);
      c.fillStyle='#bf8448';c.fillRect(-.65,-510,1.3,500);
      disc(0,1,25,'rgba(255,203,83,.22)');
      paper('#b6381e',[-12,-12,12,-12,16,-5,14,10,7,17,-7,17,-14,10,-16,-5]);
      paper('#ef6931',[-7,-12,7,-12,10,2,6,15,-6,15,-10,2],false);
      paper('#ffbf54',[-3,-12,3,-12,4,3,2,14,-2,14,-4,3],false);
      paper('#724225',[-12,-11,0,-18,12,-11],false);
      paper('#814526',[-10,13,10,13,6,17,-6,17],false);
      paper('#ca5929',[0,18,3,33,-3,33],false);disc(0,20,2.5,'#efb456');
      c.restore();
    }
    for(let i=0;i<7;i++){
      const x=side*(50+i*21),y=-158+12*Math.sin(i*6.75+side);
      paper('#edb663',[x,y-2,x+1.7,y,x,y+3,x-1.7,y],false);
    }
  }
  paper('#fff3d6',[-138,-126,-108,-130,-99,-142,-71,-144,-62,-134,-37,-132,-18,-126,-80,-123]);
  paper('#ffe1aa',[-111,-131,-70,-132,-59,-126,-108,-125],false);
  disc(76,-80,52,'#ed904f');
  paper('#fff3d5',[4,-99,76,-102,112,-99,150,-99,127,-94,32,-96]);
  paper('#fff3d5',[-192,-110,-100,-114,-48,-110,-108,-106]);
  for(const [x,y] of [[-50,-94],[-29,-116],[0,-104]]) {
    paper('#6d5440',[x-9,y-4,x,y-1,x+7,y-6,x+2,y+1,x,y+3],false);
  }
  paper('#92ad98',[-E,170,-E,-13,-183,-58,-139,-27,-74,-88,-12,-21,27,-59,86,-17,163,-75,E,-31,E,180]);
  paper('#779787',[-74,-88,-85,-31,-19,-25],false);
  paper('#ffedcd',[-111,-53,-74,-88,-43,-54,-74,-65,-87,-58,-87,-66],false);
  paper('#537e71',[-E,160,-E,15,-147,-27,-66,14,29,-30,85,-4,127,-41,E,12,E,185]);
  function tree(x,y,k,a,b) {
    c.save(); c.translate(x,y); c.scale(k,k);
    paper('#583931',[-3,5,-2,-35,2,-35,3,5],false);
    for(let i=0;i<3;i++) {
      const top=-95+19*i, width=17+i*5;
      paper(a,[-width,top+45,0,top,width,top+45,0,top+50]);
      paper(b,[0,top,0,top+50,width,top+45],false);
    }
    c.restore();
  }
  for(let x=-E;x<E;x+=21) tree(x,50+Math.sin(x*0.04)*15,0.48+0.18*Math.cos(x),'#385f51','#284d46');
  paper('#92a654',[-E,330,-E,15,-135,1,-70,30,8,41,97,16,153,20,E,9,E,320]);
  paper('#cfb55f',[-E,245,-E,49,-131,26,-27,58,105,29,E,55,E,230]);
  for (const d of [-1,1]) {
    tree(d*158,49,1.45,'#28574e','#163f3a');
    tree(d*109,63,0.86,'#467060','#234739');
    tree(d*184,86,1.2,'#3d6753','#244c3b');
  }
  paper('#718e48',[-E,320,-E,64,-144,86,-65,61,17,50,91,65,143,52,E,24,E,340]);
  paper('#e9c081',[-82,189,13,114,-11,93,-7,71,11,65,5,53,14,52,27,64,13,76,18,88,70,112,-15,186]);
  paper('#f8dea5',[-11,93,18,88,70,112,13,114],false);
  // 提灯的小旅人，衣摆、斗笠和披风都沿折线分色。
  paper('#42332a',[-15,44,-3,45,-6,65,-17,65]); paper('#42332a',[3,44,14,44,17,64,7,64]);
  paper('#b53f2b',[-10,8,12,8,24,49,0,55,-24,49]);
  paper('#e76b36',[0,12,12,8,24,49,0,55],false);
  paper('#963b29',[-8,13,-46,0,-80,6,-69,15,-82,20,-44,15,-10,23]);
  paper('#fff0cc',[-20,-16,21,-16,15,5,1,13,-14,5]);
  disc(-6,0,2.5,'#413126');disc(8,0,2.5,'#413126');
  paper('#bc6a23',[-39,-9,0,-38,39,-9,1,-3]);
  paper('#ffbd45',[-39,-9,0,-38,3,-7],false);
  paper('#e9962a',[3,-7,0,-38,39,-9],false);
  disc(0,-38,4,'#a33924');
  paper('#4c3623',[11,25,42,10,43,13,13,29],false);
  disc(39,27,17,'rgba(255,200,56,0.42)');
  paper('#f9cb57',[32,19,45,19,46,33,38,37,31,33]);
  paper('#fff1a2',[36,20,42,20,42,34,36,34],false);
  paper('#654327',[29,20,39,12,48,20]);
  for(let i=0;i<36;i++) {
    const x = ((i*137)%360)-180, y=44+((i*73)%63);
    if(Math.abs(x)<50) continue;
    paper(i%3?'#fbe494':'#ef8e47',[x,y-4,x+3,y,x,y+3,x-3,y],false);
  }
  paper('#315748',[-E,60,-124,83,-74,113,-16,122,75,93,116,95,E,52,E,500,-E,500]);
  paper('#193f37',[-E,74,-161,106,-83,135,18,128,115,117,E,78,E,h/u,-E,h/u]);
  for(let i=0;i<25;i++) {
    const x = Math.sin(i*74)*E, y=120+i*13;
    disc(x,y,i%3===0?1.4:0.7,'#b69c5e');
  }
  c.restore();
  c.save();
  let seed = 137;
  const roll=() => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for(let i=0;i<4500;i++) {
    c.fillStyle=i%2?'rgba(90,52,20,0.055)':'rgba(255,252,227,0.085)';
    c.fillRect(roll()*w,roll()*h,(roll()*2+0.6)*scale,0.7);
  }
  c.strokeStyle='rgba(189,150,88,0.8)'; c.lineWidth=1;
  c.strokeRect(10,10,w-20,h-20);
  c.restore();
}
