import {RiverSound} from './lantern-river.js';

// 《引灯》原创配乐。动机 D-A-B-F# 在告别段落变为 D-A-Bb-F。
// 每个音符占一个八分音符的位置，点号留空。低弦、拨弦和鼓随各段的和弦与拍型进入。
const pitches={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
function midi(note){
  if(note==='.')return null;
  return 12*(Number(note[note.length-1])+1)+pitches[note[0]]+(note[1]==='b'?-1:note[1]==='#'?1:0);
}
const chords={
  D:'D3 A3 D4 F#4',G:'G2 D3 B3 D4',A:'A2 E3 A3 C#4',Asus:'A2 E3 A3 D4',
  Em:'E3 B3 E4 G4',Bm:'B2 F#3 B3 D4',Dm:'D3 A3 D4 F4',Bb:'Bb2 F3 Bb3 D4',
  Gm:'G2 D3 Bb3 D4',F:'F3 C4 F4 A4',C:'C3 G3 C4 E4',Am:'A2 E3 A3 C4',
  Eb:'Eb3 Bb3 Eb4 G4'
};
for(const key in chords)chords[key]=chords[key].split(' ').map(midi);

// 伴奏数字索引和弦，鼓谱的 D 是堂鼓，d 是低鼓，x 是木击。不同曲段使用不同节拍。
function song(bpm,lead,pattern,drums,bars){
  return {step:30/bpm,lead,pattern,drums,bars:bars.map(([chord,melody])=>({
    harmony:chords[chord],notes:melody.split(' ').map(midi)
  }))};
}
const music={
  // 临行前，暖色的六拍摇篮曲。
  home:song(78,'flute','0.12.1','......',[
    ['D','D4 . A4 B4 . F#4'],['G','G4 . . . . E4'],['D','F#4 . A4 D5 . .'],['Asus','A4 . . . . .'],
    ['Bm','B4 . A4 F#4 . E4'],['G','D4 . . E4 . .'],['Asus','A4 . F#4 E4 . .'],['D','D4 . . . . .']
  ]),
  // 阿绫倒下时保留原来的起句，抽走木击与明亮的大三度。
  memory:song(57,'flute','0..1..','......',[
    ['Dm','D4 . A4 Bb4 . F4'],['Bb','D4 . . . . .'],['F','C5 . . A4 . .'],['C','G4 . . . . E4'],
    ['Gm','Bb4 . A4 G4 . D4'],['Dm','F4 . . . . .'],['Am','E4 . . A4 . E4'],['Dm','D4 . . . . .']
  ]),
  // 林间，前半取临行的动机，后半移到上方。笛声停顿处由高弦接句。
  woods:song(92,'flute','0.12.1..','....x...',[
    ['D','D4 . A4 B4 . F#4 . .'],['G','G4 . . . E4 . . .'],['Bm','F#4 . A4 . D5 . B4 A4'],['Asus','E4 . . . . . . .'],
    ['Em','G4 . B4 . E5 . . D5'],['G','B4 . . . A4 . . .'],['Asus','. . D5 . E5 . A4 .'],['D','D5 . . . . . . .'],
    ['Bm','D5 . . A4 B4 . F#4 .'],['G','G4 . B4 . E5 . . .'],['D','F#5 . E5 D5 . . B4 A4'],['Asus','E5 . . . . . . .'],
    ['G','B4 . A4 . G4 . . B4'],['Em','E5 . D5 . B4 . . .'],['Asus','A4 . . E4 . F#4 E4 .'],['D','D4 . . . . . . .']
  ]),
  // 灯灵、村子和孩子放学，拨弦与木击错拍问答。
  joy:song(107,'zither','0..2.1','x..xx.',[
    ['D','D5 . A4 B4 . F#4'],['G','G4 B4 . D5 . .'],['Bm','F#5 . E5 D5 . A4'],['Asus','E5 . . . A4 B4'],
    ['G','D5 . B4 G4 A4 .'],['D','F#4 . A4 D5 . E5'],['Asus','A4 . E5 D5 B4 .'],['D','D5 . . . . .']
  ]),
  // 起雾与敌情，低弦以 3 + 3 + 2 的拍型推进。
  tension:song(102,'bell','0..1..0.','d..x..d.',[
    ['Dm','A4 . . . . . D5 .'],['Bb','. . . D4 . . . .'],['Gm','Bb4 . . . . . A4 .'],['Asus','E4 . . . . . . .'],
    ['Dm','A4 . . F4 . . D5 .'],['Gm','D4 . . . . . . .'],['Bb','Bb4 . . A4 . . D4 .'],['A','C#4 . . . . . . .']
  ]),
  // 正式交锋，低弦急弓与堂鼓互相咬合，笛声从山脚的动机向上推。
  battle:song(156,'flute','012.1321','D.xD.dx.',[
    ['Dm','D5 . A4 Bb4 . F4 G4 A4'],['C','C5 . E5 . G5 . . E5'],['Bb','F5 . . D5 . C5 Bb4 .'],['A','A4 . . E5 . . . .'],
    ['Dm','D5 . F5 . A5 . G5 F5'],['F','E5 . C5 . A4 . . C5'],['Gm','D5 . Bb4 . G4 A4 Bb4 .'],['Asus','A4 . . E5 D5 . . .'],
    ['Bb','F5 . D5 . Bb4 . C5 D5'],['C','G5 . E5 . C5 . . .'],['Dm','F5 . . E5 . D5 . A4'],['Dm','D5 . A5 . . . G5 F5'],
    ['Gm','G5 . D5 . Bb4 . A4 G4'],['Bb','D5 . . F5 . D5 . .'],['Asus','E5 . D5 . A4 . E5 .'],['A','C#5 . . . . . A4 C#5']
  ]),
  // 长影与街灯兽，双鼓在第二、四小节加重。
  shadow:song(142,'zither','01.01.21','Dd.D.xDd',[
    ['Dm','D4 . A4 F4 . . D5 .'],['Eb','Eb5 . Bb4 . G4 . Eb4 .'],['Bb','D5 . A4 . F4 . . D4'],['A','C#4 . E4 . A4 . . .'],
    ['Dm','A4 . D5 F5 . D5 A4 .'],['C','G4 . C5 . E5 . G5 .'],['Eb','G5 . Eb5 . Bb4 G4 . .'],['A','E5 . C#5 . A4 . E4 .']
  ]),
  // 吸灯时余音下沉，最后一声重击留给演出本身。
  eclipse:song(92,'bell','0..1....','D.d.....',[
    ['Eb','Bb4 . . G4 . Eb4 . .'],['Dm','D4 . . . . . . .']
  ]),
  // 街灯重燃，开场的旋律抬起一个八度。
  dawn:song(83,'flute','0123.2','......',[
    ['D','D5 . A4 B4 . F#4'],['G','G4 . B4 D5 . .'],['Asus','E5 . . D5 . B4'],['D','A4 . . . . .'],
    ['G','B4 . D5 G5 . .'],['Bm','F#5 . E5 D5 . .'],['Asus','A4 . B4 E5 . .'],['D','D5 . . . . .']
  ])
};

export function cueFor(g){
  const b=g.story;
  if(!b||!g.musicOn||g.hidden||!['play','pick','leaf'].includes(g.state))return null;
  if(b.cut)return b.cut.cue<2?'eclipse':'memory';
  if(b.ending||b.reunion||g.state==='leaf'&&b.page===10&&b.leader?.dead)return 'dawn';
  if(b.fallen||g.state==='leaf')return 'memory';
  if(g.state==='pick')return 'joy';
  if(!b.page){
    if(b.talk)return 'home';
    if(b.leader)return 'shadow';
    return b.tide?.progress>=.34?'battle':'tension';
  }
  if(b.talk){
    if(b.page===1)return 'joy';
    if(b.page===7)return 'joy';
    if(b.page===3||b.page===4||b.page===5&&!b.leg)return 'memory';
    if(b.page===8||b.page===10&&b.leg>0)return 'tension';
    return 'home';
  }
  if(b.sheltered)return b.page===3?'memory':'joy';
  if(b.leader&&!b.leader.dead&&!b.leader.resting)return 'shadow';
  if(g.enemies.some(e=>!e.resting&&!e.dead))return 'battle';
  if(b.warning?.visible)return 'tension';
  const target=b.encounter?.origin;
  if(b.encounter&&(!target||Math.hypot(target.x-g.player.x,target.z-g.player.z)<=17))return 'battle';
  if(b.page===7)return 'joy';
  return 'woods';
}

// 乐器只合成一次。轻微弯音、泛音衰减和短反射写进采样，避免在战斗帧中创建效果链。
const instruments={
  // MIDI 参考音、采样秒数、起音秒数、音量
  flute:[69,1.6,.065,.17],zither:[64,1.18,.004,.14],bell:[74,2.15,.008,.123],
  string:[48,2.95,.17,.105],pluck:[52,.87,.006,.093],drum:[48,.51,.003,.26],rim:[65,.16,.001,.086],
  bow:[43,.28,.014,.16],cymbal:[64,.73,.002,.102]
};
function sample(ac,key,midiNote=instruments[key][0]){
  const [,duration,attack,level]=instruments[key];
  const rate=Math.min(ac.sampleRate||24000,24000),n=Math.ceil(duration*rate);
  const buffer=ac.createBuffer(1,n,rate),data=buffer.getChannelData(0);
  const tau=2*Math.PI,base=tau*440*2**((midiNote-69)/12);
  const {sin,exp}=Math;
  let seed=9173,noise=0;
  for(let i=0;i<n;i++){
    seed=seed*16807%2147483647;
    noise+=(seed/1073741824-1-noise)*.44;
    const t=i/rate,u=i/n,a=base*t;
    let wave;
    if(key==='flute'){
      const p=a-.52*(1-exp(-53*t))+.062*Math.min(1,t*3)*sin(tau*5.2*t);
      wave=(sin(p)+.19*sin(2*p)+.11*sin(3*p)+noise*(.06+.3*exp(-22*t)))*(1+.045*sin(29*t))*(1-u*u)**3;
    }else if(key==='string'){
      wave=(.45*sin(a)+.32*sin(a*1.005)+.23*sin(a*.996)+.26*sin(2*a)+.11*sin(3*a))*(1-u*u)**2;
    }else if(key==='bell'){
      wave=(sin(a)+.35*sin(2.005*a)+.16*sin(2.71*a)*exp(-5*t))*exp(-4*t);
    }else if(key==='drum'){
      const p=tau*(75*t+3.3*(1-exp(-39*t)));
      wave=(sin(p)+.36*sin(1.59*p)+.2*sin(2*p))*exp(-9*t)+noise*1.7*exp(-50*t);
    }else if(key==='rim'){
      wave=(sin(a*2.35)+.44*sin(a*3.92)+noise*2.3)*exp(-51*t);
    }else if(key==='bow'){
      wave=(sin(a)+.56*sin(2.006*a)+.3*sin(3*a)+.16*sin(5.02*a)+noise*.11)*exp(-9*t)*(1-u);
    }else if(key==='cymbal'){
      const shimmer=sin(a*7.13)+sin(a*8.72)+sin(a*11.23);
      wave=(noise*(2.2+.62*shimmer)+.16*shimmer)*exp(-6.4*t);
    }else{
      const p=a+.23*(1-exp(-58*t));
      wave=(sin(p)+.33*sin(2.002*p)+.24*sin(3.01*p)*exp(-4*t)+.3*sin(4.04*p)*exp(-18*t)
        +.6*noise*exp(-46*t))*exp(-(key==='pluck'?6:4.5)*t);
    }
    data[i]=level*wave*Math.min(1,t/attack,(1-u)*16);
  }
  for(const delay of [.097,.159]){
    const d=Math.round(rate*delay);
    for(let i=d;i<n;i++)data[i]+=.13*data[i-d]*(1-i/n);
  }
  return buffer;
}

function fade(bus,from,to,at,duration){
  const param=bus.gain;
  if(param.cancelScheduledValues&&param.setValueAtTime&&param.linearRampToValueAtTime){
    param.cancelScheduledValues(at);
    param.setValueAtTime(from,at);
    param.linearRampToValueAtTime(to,at+duration);
  }else param.value=to;
}

export class LanternScore{
  constructor(ac,master){
    this.ac=ac;this.master=master;this.samples={};this.cue=null;
    this.river=new RiverSound(ac,master);
  }
  stop(release=.08){
    this.river.stop(release);
    this.stopCue(release);
  }
  stopCue(release){
    if(!this.cue)return;
    const now=this.ac.currentTime;
    fade(this.bus,this.bus.gain.value,0,now,release);
    for(const v of this.voices)if(v.until>now){
      try{v.node.stop(now+release);}catch{}
    }
    this.voices=[];this.cue=null;this.bus=null;
  }
  note(key,pitch,at,hold){
    const node=this.ac.createBufferSource();
    // 部分小游戏音源不支持变速，按音高分别缓存。
    let rate=2**((pitch-instruments[key][0])/12),tuning;
    try{node.playbackRate.value=rate;}catch{rate=1;tuning=pitch;}
    const variant=tuning?key+pitch:key;
    const buffer=this.samples[variant]??=sample(this.ac,key,tuning);
    node.buffer=buffer;
    let until=at+buffer.duration/rate;
    // 笛子换气和低弦换和弦时短暂相叠，快曲中避免连续八分音符堆成和弦。
    if(hold&&until>at+hold+.09){
      const part=this.ac.createGain();
      if(part.gain.linearRampToValueAtTime&&part.gain.setValueAtTime){
        part.gain.setValueAtTime(1,at+hold-.057);
        part.gain.linearRampToValueAtTime(0,at+hold+.09);
        node.connect(part);part.connect(this.bus);
        until=at+hold+.09;
      }else node.connect(this.bus);
    }else node.connect(this.bus);
    node.start(at);
    if(until<at+buffer.duration/rate)node.stop?.(until);
    this.voices.push({node,until});
  }
  pulse(at){
    const {bars,pattern,lead,drums,step}=music[this.cue],width=pattern.length;
    const measure=Math.floor(this.index/width),i=this.index%width;
    const {notes,harmony}=bars[measure%bars.length];
    if(!i)this.note('string',harmony[0],at,step*width);
    const reply=measure%(2*bars.length)>=bars.length&&lead==='flute';
    if(notes[i]!=null){
      let beats=1;
      while(i+beats<width&&notes[i+beats]==null)beats++;
      this.note(reply?'zither':lead,notes[i],at+.017,lead==='flute'&&!reply?beats*step:0);
    }
    // 交锋后半句把重拍推迟，第四小节末留给两记收鼓。
    const answer=this.cue==='battle'&&measure%2;
    const string=(answer?'012.31.2':pattern)[i];
    const hit=(answer?'D.d.xDx.':drums)[i];
    if(string!=='.')this.note('pluck',harmony[string],at+.008);
    if(hit==='D'||hit==='d')this.note('drum',hit==='D'?50:44,at);
    if(hit==='x')this.note('rim',i%2?67:64,at+.014);
    if(this.cue==='woods'&&measure%2&&i>=6&&notes[i]==null){
      this.note('zither',harmony[i===6?3:2]+12,at+.024);
    }
    if(this.cue==='battle'||this.cue==='shadow'){
      if(i===0||i===3||i===6)this.note('bow',i===6?harmony[1]:harmony[0],at);
      if(!i&&measure%4===0)this.note('cymbal',this.cue==='battle'?65:59,at);
      if(i===4&&(this.cue==='shadow'||this.fierce))this.note('drum',53,at);
      if(i===7&&(this.fierce||measure%4===3)){
        this.note('drum',55,at);
        this.note('rim',71,at+.5*step);
      }
    }
    if(this.nearGate&&i===6)this.note('drum',51,at+.077);
    if(i===0&&measure%4===0&&['home','woods','dawn'].includes(this.cue))this.note('bell',harmony[2]+12,at+.05);
    this.index++;
  }
  update(g){
    const now=this.ac.currentTime;
    let next=cueFor(g);
    if(!next)return this.stop();
    // 山道窄处来回闪避时留出余量，不在同一条路线上来回切曲。
    if(next==='tension'&&this.cue==='battle'&&!g.story.page&&g.story.tide?.progress>.28)next='battle';
    this.nearGate=next==='battle'&&!g.story.page&&g.story.tide?.progress>.82;
    // 批次间的预警沿用战斗节奏，避免每组敌人都重新起鼓。
    if(next==='tension'&&this.cue==='battle'&&g.story.encounter&&!g.story.talk)next='battle';
    const mix=g.story.talk||g.story.cut?.cue>=2 ? .71 : next==='battle'?1.13:next==='shadow'?1.22:1;
    const elite=g.story.meadowElite;
    this.fierce=next==='battle'&&!!elite&&!elite.dead&&!elite.resting||
      next==='shadow'&&g.story.leader?.beast?.phase>0;
    this.river.update(g,next);
    if(this.cue!==next){
      const combat=next==='battle'||next==='shadow';
      const fast=combat||next==='eclipse'||this.cue==='eclipse';
      this.stopCue(fast?.21:.68);
      this.cue=next;this.index=0;this.next=now+.035;this.voices=[];
      this.bus=this.ac.createGain();this.bus.connect(this.master);
      fade(this.bus,combat?.74:.18,mix,now,fast?.13:.48);
    }else if(this.mix!==mix){
      fade(this.bus,this.bus.gain.value,mix,now,.4);
    }
    this.mix=mix;
    // 使用音频时钟提前排拍。切回前台时跳过错过的拍点，避免瞬间重叠。
    const step=music[this.cue].step;
    this.voices=this.voices.filter(v=>v.until>now);
    if(now-this.next>.05)this.next=now+.012;
    while(this.next<now+.16){
      this.pulse(this.next);this.next+=step;
    }
  }
}
