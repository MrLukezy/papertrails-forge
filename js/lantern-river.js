// 冰雪融成浅溪。带通水声打底，大小气泡的短促上滑音在水面交叠。
// 多算一小段水流叠回开头，既能无缝循环，也不用在游戏帧中安排每个气泡。
function current(ac){
  const rate=16000,n=rate*6,overlap=1600;
  const buffer=ac.createBuffer(1,n,rate),data=buffer.getChannelData(0);
  let seed=6851,low=0,mid=0,high=0;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<n+overlap;i++){
    const noise=rand()*2-1;
    low+=.034*(noise-low);mid+=.21*(noise-mid);high+=.72*(noise-high);
    const surge=.83+.12*Math.cos(i*4*Math.PI/n)+.09*Math.sin(i*14*Math.PI/n);
    const wave=surge*(.36*(mid-low)+.083*(high-mid));
    const j=i%n;
    if(i<n)data[j]=wave;
    else data[j]=data[j]*j/overlap+wave*(1-j/overlap);
  }
  for(let k=0;k<670;k++){
    const start=Math.floor(rand()*n),size=rand();
    const pitch=310+size*size*1930,life=Math.floor(rate*(.03+rand()*.048));
    const strength=(.037+rand()*.129)*(1-.36*size);
    for(let j=0;j<life;j++){
      const t=j/life;
      data[(start+j)%n]+=strength*Math.sin(2*Math.PI*pitch*j/rate*(1+.16*t))*
        Math.min(1,t*12)*(1-t)**3;
    }
  }
  return buffer;
}

export class RiverSound {
  constructor(ac,master){
    this.ac=ac;this.master=master;
  }
  update(g,cue){
    if(this.disabled)return;
    const b=g.story,p=g.player;
    if(g.state!=='play'||!b.page||!p||!b.land?.riverAt||b.land.river===null)return this.stop();
    const distance=Math.abs(p.z-b.land.riverAt(p.x));
    if(distance>=12)return this.stop(.25);
    const proximity=Math.min(1,(12-distance)/10);
    const duck=cue==='battle'||cue==='shadow' ? .45 : b.talk ? .6 : 1;
    const level=.56*proximity*proximity*(3-2*proximity)*duck;
    const ac=this.ac;
    if(!this.node){
      if(level<.005)return;
      try{
        this.buffer??=current(ac);
        this.bus=ac.createGain();this.bus.gain.value=0;this.bus.connect(this.master);
        const node=ac.createBufferSource();
        node.buffer=this.buffer;node.loop=true;node.connect(this.bus);node.start();
        this.node=node;
      }catch{
        // 某些小游戏运行时没有循环音源，保留主旋律。
        this.disabled=true;return;
      }
    }
    if(Math.abs(level-this.level)<.002)return;
    this.level=level;
    const gain=this.bus.gain;
    if(gain.setTargetAtTime)gain.setTargetAtTime(level,ac.currentTime,.13);
    else gain.value=level;
  }
  stop(release=.08){
    if(!this.node)return;
    const now=this.ac.currentTime,gain=this.bus.gain;
    if(gain.setTargetAtTime)gain.setTargetAtTime(0,now,release/5);
    else gain.value=0;
    try{this.node.stop(now+release);}catch{this.node.disconnect?.();}
    this.node=this.bus=null;this.level=0;
  }
}
