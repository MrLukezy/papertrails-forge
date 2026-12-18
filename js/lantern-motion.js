// 逻辑时钟控制动作，受击、翻滚等事件可打断较低优先级的表演。
// 纸偶绕脚跟或腰部的折轴转动，抬灯、探查等动作使用独立画格。
const priority={fall:9,roll:8,hurt:7,light:6,crane:5,bow:4,cheer:4,fire:2};
export class Motion {
  constructor(role){
    this.role=role;this.name='idle';this.age=0;this.left=0;this.side=1;
  }
  enter(name,hold=0){
    if(this.left>0&&(priority[this.name]||0)>(priority[name]||0))return;
    if(name!==this.name||hold)this.age=0;
    this.name=name;this.left=hold;
  }
  tick(dt,want){
    this.age+=dt;this.left=Math.max(0,this.left-dt);
    if(this.left===0&&want)this.enter(want);
    return this.name;
  }
}
const {sin,cos,PI,abs}=Math;
// 每一格握灯的手，按裁切后画幅自左、下量取百分比。左右翻面、折轴、
// 抬手和起跳都由纸偶本身的矩阵带出，飞行物脱手后再独立运动。
const hands={
  'ashi-reel':[[74,52],[72,45],[71,39],[69,39],[69,51],[73,50],[74,43],[70,37],
    [68,44],[66,45],[67,47],[67,48],[62,41],[70,67],[74,75],[74,88]],
  'aling-reel':[[73,57],[76,60],[76,66],[75,59],[74,59],[71,54],[74,57],[72,57],
    [72,55],[73,69],[74,77],[78,91],[83,57],[72,47],[71,42],[65,38]],
  'home-reel':[null,null,null,null,[70,53],[68,46],[69,39],[76,35],
    [71,52],[63,59],[57,65],[58,60],[72,14],[55,12],[42,58],[81,42]]
};
const boyHand=[76,48],backHand=[72,41],motherHand=[78,67];
export function handPosition(stage,player,out){
  const o=stage.motion.card||stage.hero;
  if(!o)return out.set(player.x,.8,player.z);
  const {sheet,frame}=o.userData,{width,height}=o.geometry.parameters;
  const [x,y]=hands[sheet]?.[frame]||(o===stage.back?backHand:stage.mother?motherHand:boyHand);
  return o.localToWorld(out.set((x*.01-.5)*width,y*.01*height,.05));
}

// 半步对应一次落脚。以实际行进距离控制步频，急转时保留纸片重心的惯性，
// 收杆后只让身体回正，角色碰撞位置仍由输入系统控制。
function carriage(m,p,g,dt,walk,face,cast){
  const c=m.body??={x:0,z:0,pace:0,phase:0,facing:m.side,back:false,landing:0};
  const x=p.x-p.prevX,z=p.z-p.prevZ,d=Math.hypot(x,z);
  const stride=walk&&!g.roll&&!c.rolling&&dt>0&&d>0;
  const speed=stride?Math.min(1,d/(4.7*dt)):0;
  const blend=1-Math.exp(-dt*19);
  c.x+=((stride?x*speed/d:0)-c.x)*blend;
  c.z+=((stride?z*speed/d:0)-c.z)*blend;
  c.pace+=(speed-c.pace)*blend;
  if(stride)c.phase+=Math.max(dt*6,Math.min(dt*18,d*3.2));
  if(c.rolling&&!g.roll)c.landing=1;
  else c.landing*=Math.exp(-dt*17);
  c.rolling=!!g.roll;
  // 有明确投掷方向时先转身。普通走路用步向，避免自动索敌反复改变脚步朝向。
  const dx=stride&&!cast?x/d:sin(face),dz=stride&&!cast?z/d:cos(face);
  if(abs(dx)>.19)m.side=Math.sign(dx);
  c.back=dz<(c.back?-.57:-.74);
  const turn=dt*(cast?58:24);
  c.facing+=Math.max(-turn,Math.min(turn,m.side-c.facing));
  if(g.reducedMotion)c.facing=m.side;
  return c;
}

export function heroFrame(stage,g,angle,dt){
  const {player:p,story:b}=g,m=stage.motion;
  const near=b.talk&&!b.talk.scene,walk=p.moving&&!b.talk;
  const cast=!b.talk&&!g.roll&&stage.cast;
  const aim=cast||(!b.talk&&!g.roll&&p.attackT>.13);
  const a=cast?Math.atan2(cast.dx,cast.dz):aim?p.aim:p.rot;
  const c=carriage(m,p,g,dt,walk,a,aim);
  const line=b.talk?.scene?.[b.talk.index];
  if(near)c.facing=m.side=stage.back?-1:1;
  else if(b.reunion&&b.talk?.actor===b.speaker&&b.talk.index>0)c.facing=m.side=Math.sign(stage.fox.position.x-p.x)||1;
  else if(b.talk?.actor)c.facing=m.side=Math.sign(b.talk.actor.position.x-p.x)||1;
  const want=b.talk?(line?.[0]==='阿拾'?'speak':'listen'):g.roll?'roll':b.searchTime>0?'inspect':b.working?'mend':
    aim?(cast&&cast.kind!=='dart'?cast.kind:'fire'):walk?'run':'idle';
  const state=m.tick(dt,want),t=m.age;
  const casting=state==='light'||state==='crane'||state==='cheer';
  const throwing=casting||state==='fire';
  const elapsed=cast?cast.age:casting?t:.32-p.attackT;
  const release=state==='light'?.1:casting?.07:.046;
  const duration=cast?cast.duration:casting?.46:.19;
  const wind=Math.max(0,Math.min(1,elapsed/release));
  const settle=Math.max(0,Math.min(1,(elapsed-release)/(duration-release)));
  // 先收肘，出手这一拍伸展，短暂停住后沿相反顺序落灯。
  const lift=throwing?wind*(1-settle*settle*(3-2*settle)):0;
  const thrust=throwing?(wind*wind*Math.exp(-settle*6)-.65*sin(PI*wind))*(casting?1:.56):0;
  const roll=g.roll?g.roll.t/.29:0;
  let frame='idle',index=-1,gesture=-1;
  if(!near){
    if(stage.back&&g.roll){
      frame='kneel';gesture=12+Math.min(3,Math.floor(roll*4));
    }else if(state==='hurt'||state==='fall'){
      frame='hurt';
      if(stage.back)gesture=8+Math.min(state==='hurt'?3:2,Math.floor(t*15));
      else index=12+Math.min(2,Math.floor(t*11));
    }else if(state==='inspect'||state==='mend'||state==='bow'){
      frame='kneel';
      if(stage.back)gesture=4+(state==='bow'?3:Math.min(3,Math.floor(t*11)));
    }else if(throwing){
      frame='raise';
      index=(stage.back?12:8)+Math.round(lift*(casting?3:2));
    }else if(state==='run'){
      frame='stride';
      index=c.back&&stage.back?8+Math.floor(c.phase*.5)%4:Math.floor(c.phase)%8;
    }else if(stage.back&&c.back&&!b.talk)frame='back';
  }
  const visual=m.card=stage.frames[frame];
  if(gesture>=0)stage.gesture(visual,gesture);
  if(index>=0)stage.reel(visual,index);
  for(const o of Object.values(stage.frames))o.visible=o===visual;
  const side=Math.sign(c.facing)||m.side;
  const size=near?1:stage.mother?.88:.77;
  const motion=g.reducedMotion?.15:1,turn=1-abs(c.facing),jump=sin(PI*roll);
  const run=walk&&!g.roll?c.pace:0,step=cos(c.phase*PI/4);
  const bounce=run*step*step;
  const tilt=state==='speak'?.055*sin(t*8):state==='hurt'?.25:state==='fall'?1.2*Math.min(1,t/.48)**2:
    state==='mend'?.07*sin(t*13):state==='bow'?-.14:-.14*thrust;
  const stretch=motion*(.046*bounce-.025*run-.115*c.landing+.055*thrust+.009*sin(g.time*3));
  visual.scale.set(size*side*(1-.3*turn-.55*stretch),size*(1+stretch),size);
  visual.position.copy(g.playerGroup.position);
  if(!b.talk){
    visual.position.set(p.x+side*motion*(.13*thrust+.066*lift),motion*(.095*bounce+.062*lift),p.z);
    if(g.roll)visual.position.y=.22*jump*motion-.09*(stage.back?1:0);
  }
  const pitch=-angle*1.36+motion*(.026*sin(g.time*3)-.07*c.z);
  const lean=motion*(side*tilt-.09*c.x+.032*step*run+.011*sin(g.time*3));
  visual.rotation.set(pitch,motion*(side*turn*.58+.05*step*run),lean);
  if(g.roll&&!g.reducedMotion){
    const dir=g.roll.x<0?1:-1;
    if(stage.back)visual.rotation.z+=dir*.28*sin(roll*PI*2);
    else{
      // 阿绫没有团身画格，绕腰部旋转，保持中心沿人物路径前进。
      const spin=dir*roll*PI*2,h=.94*(1-cos(spin));
      visual.rotation.z=spin;
      visual.position.x+=.94*sin(spin);
      visual.position.y+=h*cos(pitch);
      visual.position.z+=h*sin(pitch);
    }
  }
  visual.material.color.setScalar(!near&&p.inv>0?1.1+.16*sin(p.inv*22):1);
  if(stage.handLamp)stage.handLamp.material.opacity=.32+.14*sin(t*5)+lift*.6;
  stage.heroLight.visible=throwing||state==='inspect'||state==='mend';
  if(stage.heroLight.visible){
    handPosition(stage,p,stage.heroLight.position);
    stage.heroLight.scale.setScalar(casting?1.34+lift:1.01);
    stage.heroLight.material.opacity=casting?.7:.36;
  }
}
export function companionFrame(o,dt,angle,state,facing,near){
  const m=o.userData.motion;
  const name=m.tick(dt,state),t=m.age,fox=m.role==='fox';
  const walking=name==='follow'||name==='lead';
  const n=m.role==='child'?1.28:m.role==='elder'?.75:1;
  const step=sin(t*n*(fox?15:10));
  const nod=sin(t*(name==='speak'?8:2.6));
  if(abs(facing)>.16)m.side=Math.sign(facing);
  const size=near?1:fox?.95:.77;
  o.scale.set(m.side*size,size,size);
  o.position.y=walking?abs(step)*(fox?.22:.13):name==='cheer'?abs(step)*.2:.015;
  if(fox)o.position.y=walking?abs(step)*.064:0;
  const bend=name==='scared'?.23:name==='bow'?-.24:name==='sniff'?-.21+.07*nod:
    name==='mend'?-.18+.12*step:walking?.088*step:name==='speak'?.07*nod:.025*nod;
  o.rotation.set(-angle*1.28+.045*nod,walking?.13*step:.055*nod,bend*m.side*(fox?-1:1));
}
