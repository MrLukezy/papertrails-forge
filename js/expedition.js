// 十折的驿站、异闻和纸鹤。每个地点只有一次相遇，画面只取当前折。
import { updateRiver } from './river.js';
export const STOPS = [
  ['木匠婆婆','晴风','浅滩','昨夜阿笺来借小锤，说要修好山上的钟。可她刚走，河上就传来一声巨响……','问她去了哪','问怎么过河','她往北去了。你得先从河岸的墨团手里夺回杉木梁，修好桥，再沿路找回两枚铜铃。','碧水浅，可蹚过去。蓝水深，先打倒岸边的墨团，拾起杉木梁。桥头的绳子我备好了。'],
  ['邮差阿翎','林雨','苔径','我跟着这封湿信走了半宿，雨水早把地址冲掉了。可一到苔径尽头，信封就扑棱棱地抖起来。','问怎么送信','问谁寄的','信鸟认得收信人的灯。沿着青苔走，脚步会轻快些，快到河边时留神看它往哪儿飞。','我认得阿笺的字。昨夜她冒雨来寄信，一只纸蛾叼走了半枚邮戳。'],
  ['捞沙人','沙岚','流沙','沙底传来敲门声。你敢回它几声？','回敲两下','侧耳听','两声过后，沙里伸出一只手，摊开一枚旧铜钱。','沙在念一串名字。你的名字后面，紧跟着阿笺。'],
  ['守炉童子','细雪','冰湖','火只够烤干一件东西。选信，还是选鞋？','先烤信','先烤鞋','水渍退开，露出两个字。别怕。','童子踢了踢鞋底。雪落下来，拼出了一行归雁。'],
  ['借花客','花雨','花田','借我一段记忆，好让这棵树开花。','讲个笑话','讲个梦','满树的花都在笑，其中一朵的声音很像她。','梦里的船停在窗边。客人折下一朵花，当作船票。'],
  ['夜巡纸狸','流萤','浅滩','昨晚有人借走了你的影子。拿什么赎？','一声口哨','一段小调','影子回来了。手里多出一盏小小的灯。','影子在草上跳舞。那支小调，只有你和妹妹会唱。'],
  ['听潮僧','骤雨','浅滩','潭底那句道歉，要带到岸上吗？','替她捎话','留在潭底','水面浮起一句回答。哥，等我一起说。','他把歉意封进一只蚌里。总有一天它会变成珍珠。'],
  ['摆渡姑娘','星沙','流沙','船上空着两个位子，你坐哪边？','靠船头','靠船尾','船头的纸鹤偏了偏脑袋，把第二张票塞进你手里。','船尾拖着一条灯河。每一盏灯，都有一个人等它。'],
  ['镜中少年','风雪','冰湖','镜里的你也在找人。要跟他交换吗？','换一盏灯','换一个名字','两盏灯在冰上相遇，灯芯都向同一边弯。','你喊了一声自己的名字。冰层下面，有人喊你哥哥。'],
  ['装订师','纸花','花田','最后一页该留白，还是沿虚线折起？','留一扇窗','折一条船','纸窗外有两双鞋。小的那双，鞋尖还挂着露水。','折痕恰好连上第一封信。船头朝着你们家的窗。']
];
export const RARE = ['衔信狐','风铃蛾','背灯龟'];
export function point(r,d,side=0) {
  const a=r.route, start=r.origin;
  return { x:start.x+Math.sin(a)*d+Math.cos(a)*side, z:start.z+Math.cos(a)*d-Math.sin(a)*side };
}
export function makeStop(r) {
  const first=r.firstTrail, z=r.zoneIndex;
  const [name,weather,land,ask,a,b,left,right]=STOPS[z];
  // 以本折入口为固定原点。驿舍、商摊分居两翼，主线和支线不抢同一段视野。
  const side=z%2?-1:1;
  const npc={...point(r,first?30:25,first?-2:-5*side),name,ask,a,b,left,right};
  // 封蜡残信随书签过折。不同异兽的信会替换下一位驿客的第一段对白。
  const mail=r.cargo;
  if(mail && mail.to===z){
    npc.ask=mail.ask;
    npc.a='交还原信';npc.b='读出暗字';
    npc.left=mail.left;npc.right=mail.right;
    npc.delivery=true;
  }
  const hub=first?124:82;
  const trail=[point(r,hub+17,8*side),point(r,hub+24,15*side),point(r,hub+31,12*side)];
  const crane={name:'青羽纸鹤',...trail[0],trail,step:0,travel:0};
  const shrine={...point(r,first?36:51,first?2.5:15*side),name:first?'补灯坊':'驿舍'};
  const gate=first?{...point(r,15),name:'小狐巷',open:true}:null;
  const bridge=first?{...point(r,116),name:'杉木桥',kind:'bridge',half:7,open:false}:null;
  if(first)Object.assign(r.stele,{kind:'tower',name:'钟楼'});
  const stop={start:r.origin,gate,bridge,letter:r.guide,stele:r.stele,shop:r.merchant,npc,weather,land,crane,shrine,
    terrain:point(r,first?61:38),ford:point(r,first?285:119),rarity:z%RARE.length};
  if(first){
    stop.terrain.half=10;
    Object.assign(stop.ford,{name:'听泉石径',half:30});
    stop.tasks=[[96,-4,'夺回杉木梁','杉木梁'],[169,5,'风铃坡','东铃'],[225,-6,'夕照岗','西铃']]
      .map(([d,x,name,item])=>({...point(r,d,x),name,item}));
  }
  if(z===1)forestStops(stop,r);
  stop.landmarks=[r.origin,r.guide,stop.gate,npc,r.merchant,shrine,stop.bridge,r.stele].filter(Boolean);
  return stop;
}

export function forestStops(s,route,passed=false){
  s.gate={...point(route,46),name:'引路信鸟',open:true};
  s.bridge={...point(route,72),name:'双灯渡口',half:7,open:passed};
  const b=s.bridge;
  b.lamps=[-1,1].map(d=>({x:b.x+d*4.4,z:b.z+9.6,name:d<0?'西岸引灯':'东岸引灯',lit:passed}));
  b.dock={x:b.x,z:b.z+7.6,name:'登上竹筏'};
  Object.assign(s.stele,{name:'引蛾灯',kind:'beacon',open:passed});
  s.ford=point(route,96);
}

export function chooseStop(r,answer) {
  const local=r.game.world.local||r.stop,npc=local?.npc;
  if (!npc || npc.choice || r.game.state!=='play' || Math.hypot(npc.x-r.game.player.x,npc.z-r.game.player.z)>3.8) return;
  npc.choice=answer?'b':'a';
  const g=r.game;
  if(answer) r.addPotion('fury');
  else { r.addGold(12); r.addPotion('heal'); }
  if(npc.delivery) {
    r.cargo=null;
    if(answer)r.addGold(24);
    else r.addPotion('swift');
  }
  g.fx.wave(npc.x,npc.z,2.4,0xffdb72);
  g.stick.release();g.keys.clear();
  g.conversation={npc,page:1,reply:answer?npc.right:npc.left,
    reward:npc.delivery?(answer?'增伤药与廿四金':'双药与十二金'):answer?'增伤药 ×1':'回血药 ×1 · 十二金'};
  g.scanHouse();
  g.sfx('chain');
  r.tales[local.index]=npc.choice;
  g.updateHud();
}

export const parcels=[
    ['狐狸叼的信，为什么盖着明天的邮戳？','我认得这道折痕。阿笺早就替你寄了回信，明天拆开吧。','将信举到灯下。暗字慢慢浮现，哥，别追我的影子。'],
    ['蛾翅上有字，你替我念一遍好吗？','信在掌心自己展平，夹着一片松针，针尖上挂着一轮月亮。','字都飞起来了，组成了你的名字。最后一笔是阿笺补上的。'],
    ['龟背藏的信，怎么还在跳？','封蜡里钻出一只会打嗝的萤火虫。它说自己是阿笺的句号。','纸面像心跳一样起伏。灯背后，藏着一张画了两个人的船票。'],
  ];
export function recoverMail(r,kind){
  if(![0,4,8].includes(r.zoneIndex))return;
  const parcel=parcels[kind];
  r.cargo={to:r.zoneIndex+1,ask:parcel[0],left:parcel[1],right:parcel[2]};
  r.game.showLetter('收件人是'+STOPS[r.zoneIndex+1][0]+'。下一折把它带给对方，听听这封信的来历。','异兽遗物 · 未拆的信');
}

// 目标在对岸时，先把路标指向过河的位置。
export function objective(r){
  const to=destination(r),s=r.stop,p=r.game.player;
  if(!to||!s?.bridge?.half)return to;
  const dir=Math.sign(to.z-p.z);
  for(const o of s.tasks && dir>0?[s.ford,s.bridge]:s.tasks?[s.bridge,s.ford]:[s.bridge]){
    if(!o.open && o!==s.ford || (o.z-p.z)*dir<o.half-.1 || (to.z-o.z)*dir<o.half)continue;
    return {x:o.x,z:o.z-dir*(o.half-2),name:o===s.ford?'听泉石径':o.lamps?'登上竹筏':'杉木桥'};
  }
  return to;
}
function destination(r) {
  if(r.stage==='clear')return r.portal;
  if(!r.stele||r.stage!=='explore')return null;
  const s=r.stop,p=r.game.player;
  if(!s)return r.stele;
  if(r.guide)return r.guide;
  const b=s.bridge;
  const side=s.detour;
  if(side && (!b || b.open || side.z>b.z+b.half))return side;
  if(!s.npc.visited && !s.npc.choice)return s.npc;
  if(b && !b.open){
    if(b.lamps)return b.lamps.find(l=>!l.lit)||b.dock;
    const t=s.tasks[0];
    return t.done?b:t.drop||t;
  }
  if(s.tasks){
    const t=s.tasks.find(a=>!a.done);
    if(t)return t.drop||t;
    if(p.z>=s.ford.z+s.ford.half-.1)return {x:s.ford.x,z:s.ford.z+s.ford.half-3,name:s.ford.name};
  }
  return r.stele;
}
export function updateStop(r,dt) {
  const s=r.stop,g=r.game,p=g.player;
  if(!s) return;
  const npc=s.npc;
  if(s.depart && Math.hypot(p.x-r.origin.x,p.z-r.origin.z)>5)s.depart=false;
  const dn=Math.hypot(p.x-npc.x,p.z-npc.z);
  if(!npc.visited && dn<3.6){
    npc.visited=true;
    g.sfx('pop');
    g.setHint(s.index===1?'跟随信鸟 · 走近两盏岸灯唤来竹筏':
      r.firstTrail?'钟楼断了音 · 听听木匠婆婆怎么说':'驿客在等你 · 听完再去找石碑');
  }
  if(npc.visited && dn>3.75)npc.met=true;
  const side=s.detour;
  if(side && (side===npc && (npc.choice || dn<3.55) ||
     side===s.shrine && (side.looted || Math.hypot(side.x-p.x,side.z-p.z)<3.35) ||
     side===s.crane && side.step>=3 || side===s.shop && (!r.merchant || r.merchant.greeted)))s.detour=null;
  updateLandscape(r,s,dt);
}
export function updateLandscape(r,s,dt){
  const g=r.game,p=g.player;
  // 支线只认实际靠近。纸鹤每次飞到下一站后等玩家，不倒计时。
  const f=s.crane;
  if(f.step<3) {
    if(f.travel>0) {
      f.travel=Math.max(0,f.travel-dt*1.47);
      const u=1-f.travel*f.travel,from=f.trail[f.step-1],to=f.trail[f.step];
      f.x=from.x+(to.x-from.x)*u;
      f.z=from.z+(to.z-from.z)*u;
    }
    const d=(p.x-f.x)**2+(p.z-f.z)**2;
    if(d<8**2 && !f.seen) {
      f.seen=true;g.setHint('奇遇 · 靠近青色纸鹤，跟它走');
    }
    if(!f.travel && p.moving && d<1.85**2){
      f.step++;g.sfx('chain');g.fx.wave(f.x,f.z,1.85,0x63ffde);
      if(f.step<3) {
        s.detour=f;f.travel=1;g.toast('追随纸鹤 · '+f.step+'/3');
      }else{
        s.detour=null;g.collect();r.addGold(16);r.addPotion('swift');
        const memory=['小纸鹤抖掉露珠。翅膀内侧，藏着阿笺画的一家人。','它落在树桩上，替你把一路的雨缝进信封。','风在翅上刻下一行字。走远了，也认得归途。','冰面上，纸鹤的倒影先一步飞进了家门。','一阵花香过后，它重新变回妹妹的旧作业纸。'];
        g.showLetter(memory[s.index%5],'青羽送信 · 十六金与轻身符');
      }
    }
  }
  if(s.bridge && p.z<(s.index===1?s.gate.z:s.bridge.z)+9)s.npc.visited=true;
  if(s.tasks || s.bridge?.lamps){
    updateRiver(r,s,dt);
    if(s.bridge.lamps)updateStones(r,s,1);
    return;
  }
  const kind=s.index===6?0:s.index%5;
  const t=s.terrain;
  const inside=((p.x-t.x)/5.3)**2+((p.z-t.z)/3.4)**2<1;
  if(inside && !s.inside){
    if(!s.used && kind===4){
      p.hp=Math.min(r.stats.maxHp,p.hp+1);
      g.fx.wave(p.x,p.z,1.4,0xffb1d4);
      s.used=true;
    }
    g.toast(s.land+' · '+['涉水减速，走石桥','顺苔径加速','沙丘减速','冰面加速','花田初遇回复一点'][kind]);
  }
  s.inside=inside;
  r.terrainSpeed=inside ? [Math.abs(p.x-t.x)<1?1:.76,1.2,.8,1.26,1][kind] : 1;
  updateStones(r,s,kind);
}

function updateStones(r,s,kind){
  const g=r.game,p=g.player;
  const ford=s.ford,dx=p.x-ford.x,dz=p.z-ford.z;
  const wading=Math.abs(dz)<5.9 && Math.abs(dx)<4.3;
  if(wading) {
    const j=Math.max(-3,Math.min(3,Math.round(dz/1.75)));
    const onStone=((dx-Math.sin(j*1.07)*1.28)/1.1)**2+((dz-1.75*j)/.95)**2<=1;
    r.terrainSpeed=onStone?1.26:[.7,.82,.64,1.3,.9][kind];
    if(!s.fordSeen){
      g.setHint((s.index===1?'苔石径':'渡灯汀')+' · 踏上白石可加速');
      s.fordSeen=true;
    }
    if(onStone && s.lastStone!==j && p.moving){
      s.lastStone=j;
      g.fx.wave(p.x,p.z,1.14,0x9afae6);
      g.audio.play('stream',[1,.84,1,.75,.63,.56,.5][j+3]);
    }
  }
}
