import {LanternScore} from './lantern-music.js';

// 每个事件预混为短单声道采样，首次使用时生成。爆裂与多重命中不会逐弹新建滤波器。
const TAU=2*Math.PI;
const LIMITS={star:.18,thunder:.23,break:.25,swing:.105,hit:.084,burst:.22,crit:.16,kill:.1,spit:.16,heal:.35,pop:.12,pick:.085,ring:.15};
const NOTES=[1,1.125,1.25,1.5,1.6875,2];
const THEME=[0,-1,2,3,4,-1,3,-1,1,2,0,-1,3,-1,-1,-1, 2,-1,3,4,5,-1,4,3,2,-1,1,2,0,-1,-1,-1];
const BATTLE=[0,3,2,3,0,2,3,4,0,3,2,5,4,2,3,1];

function sample(ac,name) {
  // 高频噪声的尾音与木质低音错开，保留手机扬声器能听清的中频。
  const layers=[];
  const tone=(freq,end,len,amp,delay=0,overtones=.18,attack=.003)=>layers.push({freq,end,len,amp,delay,overtones,attack});
  const brush=(len,amp,delay=0,filter=.65,attack=.003)=>layers.push({len,amp,delay,filter,attack});
  function pluck(f,vol,delay=0,len=.38){
    tone(f*1.013,f,len,vol,delay,.29);
    tone(f*2.004,f*2,len*.47,vol*.24,delay,.16);
    tone(f*1.001,f,len*.78,vol*.16,delay+.068,.07);
  }
  function knock(scale=1,vol=1,delay=0) {
    tone(340*scale,89*scale,.145,vol*.64,delay,.27);
    tone(1180*scale,260*scale,.038,vol*.27,delay,.25);
    brush(.064,.42*vol,delay,.82);
  }
  function drum(vol=1,delay=0) {
    tone(196,65,.38,vol*.71,delay,.35);
    tone(372,121,.18,vol*.34,delay,.42);
    brush(.19,.54*vol,delay,.25);
  }
  function notes(seq,step,vol,delay=0){seq.forEach((f,i)=>pluck(f,vol,delay+i*step));}
  switch(name){
    case 'voice':
      tone(302,368,.094,.35,0,.34,.012);tone(591,734,.065,.082,.012,.22,.009);break;
    case 'reply':
      tone(248,194,.102,.36,0,.3,.013);tone(490,405,.084,.085,0,.21);break;
    case 'stream':
      tone(221,220,1.43,.42,0,.08,.014);
      tone(441,440,1.06,.18,.008,.1,.018);
      tone(662,660,.51,.067,.014,.1,.01);
      tone(220.2,220,1.35,.1,.17,.1,.04);break;
    case 'fold':knock(1.26,.48);brush(.18,.24,.09,.36,.05);brush(.53,.42,.23,.74,.12);knock(.68,.47,.86);break;
    case 'chime':pluck(329.63,.54,0,1.64);pluck(660,.24,.045,1.36);pluck(987,.13,.12,1.08);break;
    case 'paper':brush(.17,.32,0,.42,.024);brush(.23,.44,.115,.7,.05);knock(.83,.16,.36);break;
    case 'bell':pluck(659,.43,0,.87);pluck(1318,.14,.055,.72);break;
    case 'bird':tone(1820,2980,.14,.12,0,.04,.02);tone(2380,3150,.13,.1,.16,.03,.02);break;
    case 'break':drum(.63);knock(.69,.82,.034);brush(.13,.45,.006);break;
    case 'thunder':brush(.2,.48,0,.34);tone(1280,85,.15,.21);drum(.48,.036);break;
    case 'star':pluck(1174,.22,0,.14);pluck(1568,.16,.028,.19);break;
    case 'hit':knock(.94,.8);break;
    case 'crit':knock(1.26);drum(.68);pluck(1174,.25,.021,.21);pluck(1760,.12,.055,.25);break;
    case 'swing':brush(.108,.25,0,.86,.013);tone(1030,295,.081,.119,0,.08,.011);break;
    case 'kill':knock(.72,.67);pluck(587.3,.36,.026,.23);brush(.13,.28,.02,.33);break;
    case 'chain':notes([587,880,1174,1760],.054,.28);break;
    case 'seal':drum();brush(.46,.67,.02,.52,.04);notes([294,440,587,880,1174],.048,.35);drum(.48,.29);break;
    case 'ward':notes([1174,1568,1760],.052,.3);break;
    case 'slam':drum();drum(.57,.094);brush(.49,.65,0,.21);tone(103,50,.55,.5,.03,.47);break;
    case 'burst':drum(.72);brush(.21,.45,0,.57);break;
    case 'hurt':knock(.65);tone(320,95,.29,.5,0,.74);tone(267,78,.23,.27,.04,.45);break;
    case 'warn':tone(587,587,.22,.32,0,.35);tone(880,880,.29,.31,.185,.16);break;
    case 'roar':drum();brush(.62,.55,.03,.18);tone(195,73,.68,.39,0,.74);tone(131,65,.61,.25,.11,.49);break;
    case 'charge':brush(.31,.62,0,.61,.032);tone(142,614,.28,.38,0,.46);break;
    case 'spit':tone(486,127,.14,.3,0,.23);break;
    case 'ring':tone(205,495,.29,.34,0,.32);brush(.29,.36,.012,.74,.022);break;
    case 'bossdie':drum();drum(.58,.112);brush(.73,.73,.03,.38);notes([220,294,440,587,880,1174],.105,.28,.13);break;
    case 'win':notes([293.66,370,440,587,880,1174],.107,.26);break;
    case 'lose':notes([392,329.6,293.66,196],.19,.29);break;
    case 'wave':notes([294,440,587],.127,.28);break;
    case 'pick':brush(.135,.3,0,.89);notes([440,659,880],.06,.23);break;
    case 'heal':notes([587,740,880],.09,.23);break;
    case 'music':pluck(293.66,.151,0,.72);break;
    case 'bass':tone(147,146.8,.74,.18,0,.29,.04);break;
    case 'beat':drum(.27);break;
    case 'tick':knock(1.7,.15);break;
    default:pluck(880,.2,0,.21);break;
  }
  const rate=Math.min(ac.sampleRate || 24000,24000);
  const length=Math.ceil(Math.max(...layers.map(l=>l.delay+l.len))*rate)+2;
  const buffer=ac.createBuffer(1,length,rate),data=buffer.getChannelData(0);
  let seed=17;
  for(const l of layers){
    const start=Math.floor(l.delay*rate),count=Math.floor(l.len*rate);
    let phase=0, filtered=0;
    for(let i=0;i<count;i++){
      const t=i/count,fall=1-t;
      const env=Math.min(1,i/(l.attack*rate))*fall*fall*fall*l.amp;
      if(l.filter) {
        seed=seed*16807%2147483647;
        filtered+=(seed/1073741824-1-filtered)*l.filter;
        data[i+start]+=filtered*env;
      }else{
        phase+=TAU*(l.end+(l.freq-l.end)*fall**12)/rate;
        data[i+start]+=(Math.sin(phase)+l.overtones*Math.sin(phase*2.01))*env;
      }
    }
  }
  for(let i=0;i<length;i++)data[i]=data[i]/(1+.55*Math.abs(data[i]));
  return buffer;
}

export class AudioSys {
  constructor(game) {
    this.g=game;
    this.actx=null;
    this.cache=new Map();
    this.deadlines={};
    this.voices=[];
    this.step=0;
    this.pitch=0;
  }
  ensure(){
    if(this.actx)return this.actx;
    try{
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC)return null;
      const ac=new AC();
      this.master=ac.createGain();
      this.master.gain.value=.48;
      this.master.connect(ac.destination);
      this.actx=ac;
    }catch{this.actx=null;}
    return this.actx;
  }
  play(name,ratio=1,priority=false){
    const ac=this.actx;
    if(!ac || this.g.hidden)return;
    const time=ac.currentTime;
    for(let i=this.voices.length-1;i>=0;i--)if(this.voices[i].until<=time)this.voices.splice(i,1);
    if(this.voices.length>=10 && !priority)return;
    if(this.voices.length>=13){
      const dropped=this.voices.shift();
      try{dropped.node.stop();}catch{}
    }
    try {
      this.playBuffer(ac,name,ratio,time);
    } catch(err) {
      // 部分机型的音频上下文切换后台时会失效，避免中断战斗帧。
      if(!this.warned) console.warn('音频播放暂不可用', err);
      this.warned=true;
    }
  }
  playBuffer(ac,name,ratio,time){
    let buffer=this.cache.get(name);
    if(!buffer){
      buffer=sample(ac,name);
      this.cache.set(name,buffer);
    }
    const node=ac.createBufferSource();
    node.buffer=buffer;
    if(node.playbackRate) {
      try { node.playbackRate.value=ratio; } catch { ratio=1; }
    } else ratio=1;
    node.connect(this.master);
    node.start(0);
    this.voices.push({node,until:time+buffer.duration/ratio});
  }
  sfx(name){
    if(!this.actx)return;
    const now=this.actx.currentTime;
    if(now<(this.deadlines[name]||0))return;
    this.deadlines[name]=now+(LIMITS[name]||.085);
    let rate=1;
    if(name==='kill')rate=NOTES[Math.min(5,Math.max(0,this.g.chain-1))];
    if(name==='hit'||name==='swing')rate=[1,1.068,.961,1.023][this.pitch++%4];
    this.play(name,rate,!LIMITS[name]||name==='crit');
  }
  startMusic(){
    if (!this.actx||this.timer||!this.g.musicOn)return;
    const tick=()=>{
      if(this.g.story){
        // 演出、走路和战斗共用一条时间轴。配乐不会被密集的命中音效抢掉声部。
        try{
          this.score??=new LanternScore(this.actx,this.master);
          this.score.update(this.g);
        }catch(err){
          this.score?.stop();
          console.warn('配乐暂不可用',err);
          this.timer=null;
          return;
        }
        this.timer=setTimeout(tick,this.g.hidden?300:55);
        return;
      }
      this.score?.stop();
      const boss=!!this.g.boss, battle=boss||this.g.rogue.stage==='waves';
      const stop=this.g.world.local;
      const listening=stop?.tasks && Math.abs(stop.ford.z-this.g.player.z)<stop.ford.half+4;
      if(this.g.state==='play' && !this.g.hidden && !listening){
        const i=this.step++%32;
        const note=boss?BATTLE[i%16]:THEME[i];
        if(note>=0)this.play('music',NOTES[note]*(boss?.75:1));
        if(i%4===0)this.play('bass',[1,.75,.84375,.75][i>>3]);
        if(battle && i%4===0)this.play('beat',boss?.91:1.08);
        if(boss && (i%4===2||i%8===7))this.play('tick',1.1);
      }
      this.timer=setTimeout(tick,boss?208:battle?260:355);
    };
    // Game.start 先启动音频、后挂载故事，等故事挂载后再决定第一拍。
    this.timer=setTimeout(tick,0);
  }
  stopMusic(){clearTimeout(this.timer);this.timer=null;this.score?.stop();}
}
