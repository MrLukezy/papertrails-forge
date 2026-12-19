import {Vector3} from 'three';

const screen=new Vector3(),tau=Math.PI*2;
const red='#af2b30',gold='#ffe2a0';
// 金边朱砂灯签：外侧尖角指向来路，外圈倒计时。两端共用同一套投影和绘制。
function seal(c,x,y,angle,remaining,t,motion,count){
  const pulse=motion?.5+.5*Math.sin(t*7):.5;
  c.save();c.translate(x,y);
  c.scale(.88,.88);
  c.beginPath();c.arc(0,2,20,0,tau);c.fillStyle='#57271270';c.fill();
  c.rotate(angle);
  c.lineJoin='round';c.lineWidth=1.4;c.strokeStyle=gold;c.fillStyle=red;
  const d=22+pulse*3;
  c.beginPath();c.moveTo(d,-6);c.lineTo(d+9,0);c.lineTo(d,6);c.lineTo(d+2,0);c.closePath();c.fill();c.stroke();
  c.rotate(-angle);
  c.beginPath();c.arc(0,0,19,0,tau);c.fillStyle='#883820';c.fill();
  c.lineWidth=2.6;c.strokeStyle='#ffcf6f';
  c.beginPath();c.arc(0,0,19,-Math.PI/2,tau*remaining-Math.PI/2);c.stroke();
  c.rotate(Math.PI/4);
  c.fillStyle='#bc3a1e';c.fillRect(-10,-10,20,20);
  c.strokeStyle='#ffd088';c.lineWidth=1;c.strokeRect(-10,-10,20,20);
  c.rotate(-Math.PI/4);
  c.fillStyle='#fff7cd';
  c.beginPath();c.moveTo(-2.6,-9);c.lineTo(2.6,-9);c.lineTo(1.35,2);c.lineTo(-1.35,2);c.closePath();c.fill();
  c.beginPath();c.arc(0,6.2,2.1,0,tau);c.fill();
  if(count>1){
    c.fillStyle='#542333';c.beginPath();c.arc(13,12,8.5,0,tau);c.fill();c.stroke();
    c.fillStyle=gold;c.textAlign='center';c.textBaseline='middle';c.font='bold 12px sans-serif';c.fillText(String(count),13,12);
  }
  c.restore();
}
// 倒计时结束后缩成双金边，跟随敌人到第一次入镜，避免隔着屏幕边缘丢失来向。
function bearing(c,x,y,angle,t,motion){
  c.save();c.translate(x,y);c.rotate(angle);
  c.translate(motion?3*Math.sin(t*7):0,0);
  c.lineJoin='round';c.lineWidth=1.6;c.strokeStyle=gold;c.fillStyle=red;
  for(const d of [0,10]){
    c.beginPath();c.moveTo(d,-9);c.lineTo(d+10,0);c.lineTo(d,9);c.lineTo(d+3,0);
    c.closePath();c.fill();c.stroke();
  }
  c.restore();
}

export function drawWarnings(c,w,h,top,bottom,b){
  b.warningAnchors=null;
  const alert=b.warning?.visible?b.warning:null;
  const spots=alert?alert.spots:b.incoming;
  if(!spots?.length||b.sheltered||b.talk||b.g.state!=='play')return;
  const anchors=[],cx=w*.5,cy=h*.5;
  for(const spot of spots){
    screen.set(spot.x,.5,spot.z).project(b.g.camera);
    const dx=screen.x*cx,dy=-screen.y*cy,angle=Math.atan2(dy,dx);
    // 短屏把提示收进可见范围，避开状态栏、地图、摇杆与技能热区。
    const xlimit=cx-39;
    const topRoom=Math.max(42,cy-top-(b.leader?182:133));
    const bottomRoom=Math.max(42,cy-bottom-Math.min(246,h*.32));
    const k=Math.min(1,xlimit/(Math.abs(dx)||1),(dy<0?topRoom:bottomRoom)/(Math.abs(dy)||1));
    let x=cx+dx*k,y=cy+dy*k;
    const compact=h-top-bottom<565;
    if(x>w-124)y=Math.max(y,Math.min(cy,top+(compact?177:272)+(b.leader?49:0)));
    const sideTip=b.tip&&b.tip!=='blessing'&&w>=520&&h<=540&&w>h;
    if(x<(b.rewards.length?164:0)+(b.tip&&!sideTip?120:0))y=Math.max(y,Math.min(cy+18,top+182+(b.leader?49:0)));
    // 右下的纸鹤、连破和翻滚共用两列。窄横屏没有足够的纵向余量，向左收进战场。
    const controlsTop=h-bottom-(x>w-118?258:215);
    if(x>w-196&&y>controlsTop){
      if(controlsTop>=cy)y=controlsTop;
      else if(w>h)x=w-196;
    }
    const stacked=anchors.find(a=>Math.hypot(a.x-x,a.y-y)<48);
    if(stacked)stacked.count++;
    else anchors.push({x,y,angle,count:1});
  }
  for(const a of anchors){
    if(alert)seal(c,a.x,a.y,a.angle,alert.left/alert.duration,b.t,!b.g.reducedMotion,a.count);
    else bearing(c,a.x,a.y,a.angle,b.t,!b.g.reducedMotion);
  }
  b.warningAnchors=anchors;
}

export function updateWarnings(b){
  if(b.incoming.length)b.incoming=b.incoming.filter(e=>!b.sheltered&&!e.dead&&!e.resting&&!e.inView);
  const visible=!!(b.warning?.visible||b.incoming.length)&&!b.sheltered&&!b.talk;
  if(window.__PT_MOBILE__){
    if(visible||b.warnShown)window.__PT_LANTERN__?.dirty();
    b.warnShown=visible;return;
  }
  let canvas=b.warningLayer;
  if(!visible){b.warningAnchors=null;if(canvas&&!canvas.hidden)canvas.hidden=true;return;}
  if(!canvas){
    canvas=b.warningLayer=document.createElement('canvas');canvas.id='ink-alert';
    canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:5';
    document.body.append(canvas);
  }
  const w=window.innerWidth,h=window.innerHeight,scale=Math.min(2,window.devicePixelRatio||1);
  if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  }
  canvas.hidden=false;
  const c=canvas.getContext('2d');
  c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,w,h);
  drawWarnings(c,w,h,0,0,b);
}
