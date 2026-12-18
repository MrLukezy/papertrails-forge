import {haptic} from './haptics.js';

// 摇杆长度只应用一次。起步、转向、松手各用独立响应速度，急转时不沿原方向滑行。
export function steer(b,x,z,len,dt){
  const v=b.steer,go=len>.06;
  const amount=go?Math.pow((len-.06)/.94,.84):0;
  const k=go?amount/len:0;
  if(x*v.x+z*v.z<0){v.x*=.12;v.z*=.12;}
  const follow=1-Math.exp(-(go?32:46)*dt);
  v.x+=(x*k-v.x)*follow;v.z+=(z*k-v.z)*follow;
  if(!go&&v.x*v.x+v.z*v.z<.0016)v.x=v.z=0;
  return v;
}

const feedback={
  // 镜头偏移（按视高比例换算）、回弹时间、短暂的命中停顿。
  roll:[.075,.135,0],crane:[.14,.17,.024],light:[.34,.285,.05],
  crit:[.085,.12,0],hurt:[.20,.21,.02],break:[.32,.26,.045],boss:[.27,.27,0]
};
export function kick(g,amp,dx=.46,dz=-1,duration=.17){
  if(g.reducedMotion)return;
  if(g.shakeT>0&&amp<g.shakeAmp*g.shakeT/g.shakeDuration)return;
  const length=Math.hypot(dx,dz)||1;
  g.shakeX=dx/length;g.shakeY=-dz/length;
  g.shakeAmp=amp;g.shakeDuration=g.shakeT=duration;
}
export function beat(g,kind,where,dx,dz){
  const [amp,duration,stop]=feedback[kind];
  const p=g.player;
  if(dx===undefined||!(dx||dz)){
    dx=where.x-p.x;dz=where.z-p.z;
    if(!(dx||dz)){dx=.44;dz=-1;}
  }
  kick(g,amp,dx,dz,duration);
  if(stop&&!g.reducedMotion)g.hitStop=Math.max(g.hitStop,stop);
  if(kind!=='crit')haptic(kind);
  else if(g.story.page)haptic('impact');
  g.story.stage.afterglow.pulse(kind,where.x,where.y||.12,where.z,dx,dz);
}

// 相机使用小幅滞后吸收脚步抖动。冲击在相机局部坐标回弹，不影响输入方向和 UI。
export function follow(b,x,z,h,dt){
  const g=b.g,c=g.camera,f=b.focus;
  if(!f||!dt||g.reducedMotion||Math.hypot(x-f.x,z-f.z)>4){
    b.focus={x,z};
  }else{
    const a=1-Math.exp(-dt*(g.roll?14:18));
    f.x+=(x-f.x)*a;f.z+=(z-f.z)*a;
    c.position.x+=f.x-x;c.position.z+=f.z-z;
  }
  if(g.shakeT>0){
    g.shakeT=g.reducedMotion?0:Math.max(0,g.shakeT-dt);
    const t=1-g.shakeT/g.shakeDuration;
    const size=g.shakeAmp*h/16*(1-t)**1.75;
    const along=Math.cos(t*13)*size,across=Math.sin(t*17)*size*.46;
    c.translateX(g.shakeX*along-g.shakeY*across);
    c.translateY(g.shakeY*along+g.shakeX*across);
    c.translateZ(-size*.74*Math.sin(t*6));
    if(!g.shakeT)g.shakeAmp=0;
  }
}

export function settle(b){
  b.steer={x:0,z:0};b.focus=null;
  const g=b.g;
  g.shakeAmp=g.shakeT=g.hitStop=0;
  b.stage.cast=null;g.player.attackT=0;
  b.stage.skills.clear();
  b.stage.afterglow.clear();b.stage.signals?.clear();
}
