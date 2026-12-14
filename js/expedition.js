import { makeBoard } from './puzzles.js';

// 十折的驿站、异闻和奇观。每个地点只有一次相遇，画面只取当前折。
export const STOPS = [
  ['裁云婆婆','悬灯塔','晴风','浅滩','你的灯芯，怎么缠着我孙女的红线？','还她红线','留作灯芯','她在红线上打了三个结。阿笺小时候，也这样记回家的路。','婆婆把线头凑到灯火旁。烟里浮起一座倒悬的塔。'],
  ['邮差阿翎','千羽门','林雨','苔径','这封没写地址的信，翅膀还在抖。','放飞信鸟','拆看背面','信鸟绕了三圈，衔回一片沾墨的松针。','背面有两行齿痕。有人叼着信，走过了整座松林。'],
  ['捞沙人','沉日轮','沙岚','流沙','沙底传来敲门声。你敢回它几声？','回敲两下','侧耳听','两声过后，沙里伸出一只手，摊开一枚旧铜钱。','沙在念一串名字。你的名字后面，紧跟着阿笺。'],
  ['守炉童子','浮冰舟','细雪','冰湖','火只够烤干一件东西。选信，还是选鞋？','先烤信','先烤鞋','水渍退开，露出两个字。别怕。','童子踢了踢鞋底。雪落下来，拼出了一行归雁。'],
  ['借花客','倒春树','花雨','花田','借我一段记忆，好让这棵树开花。','讲个笑话','讲个梦','满树的花都在笑，其中一朵的声音很像她。','梦里的船停在窗边。客人折下一朵花，当作船票。'],
  ['夜巡纸狸','长明塔','流萤','浅滩','昨晚有人借走了你的影子。拿什么赎？','一声口哨','一段小调','影子回来了。手里多出一盏小小的灯。','影子在草上跳舞。那支小调，只有你和妹妹会唱。'],
  ['听潮僧','双鱼门','骤雨','浅滩','潭底那句道歉，要带到岸上吗？','替她捎话','留在潭底','水面浮起一句回答。哥，等我一起说。','他把歉意封进一只蚌里。总有一天它会变成珍珠。'],
  ['摆渡姑娘','渡夜轮','星沙','流沙','船上空着两个位子，你坐哪边？','靠船头','靠船尾','船头的纸鹤偏了偏脑袋，把第二张票塞进你手里。','船尾拖着一条灯河。每一盏灯，都有一个人等它。'],
  ['镜中少年','逆雪舟','风雪','冰湖','镜里的你也在找人。要跟他交换吗？','换一盏灯','换一个名字','两盏灯在冰上相遇，灯芯都向同一边弯。','你喊了一声自己的名字。冰层下面，有人喊你哥哥。'],
  ['装订师','归心树','纸花','花田','最后一页该留白，还是沿虚线折起？','留一扇窗','折一条船','纸窗外有两双鞋。小的那双，鞋尖还挂着露水。','折痕恰好连上第一封信。船头朝着你们家的窗。']
];
export const RARE = ['衔信狐','风铃蛾','背灯龟'];
export function point(r,d,side=0) {
  const a=r.route, start=r.origin;
  return { x:start.x+Math.sin(a)*d+Math.cos(a)*side, z:start.z+Math.cos(a)*d-Math.sin(a)*side };
}
export function makeStop(r) {
  const first=r.firstTrail, z=r.zoneIndex;
  const [name,wonder,weather,land,ask,a,b,left,right]=STOPS[z];
  // 以本折入口为固定原点。驿舍、商摊分居两翼，主线和支线不抢同一段视野。
  const side=z%2?-1:1;
  const npc={...point(r,first?48:25,-5*side),name,ask,a,b,left,right};
  const hub=first?119:82;
  // 封蜡残信随书签过折。不同异兽的信会替换下一位驿客的第一段对白。
  const mail=r.cargo;
  if(mail && mail.to===z){
    npc.ask=mail.ask;
    npc.a='交还原信';npc.b='读出暗字';
    npc.left=mail.left;npc.right=mail.right;
    npc.delivery=true;
  }
  const puzzle={...point(r,hub,first?-6:-2*side),name:wonder,t:0,open:false,entered:false,board:makeBoard(z)};
  const trail=[point(r,hub+17,8*side),point(r,hub+24,15*side),point(r,hub+31,12*side)];
  const crane={name:'青羽纸鹤',...trail[0],trail,step:0,travel:0};
  const shrine={...point(r,first?82:51,first?5:15*side),name:first?'补灯坊':'驿舍',turns:first?[3,2,3,3,2,1]:null};
  const chimes=first?{...point(r,168,4),name:'回声廊',done:false,board:makeBoard('echo')}:null;
  const monument={x:puzzle.x,z:puzzle.z-8.4};
  const landmarks=[r.origin,r.guide,npc,r.merchant,shrine,puzzle,monument,chimes,r.stele].filter(Boolean);
  return {start:r.origin,letter:r.guide,stele:r.stele,shop:r.merchant,npc,wonder,weather,land,puzzle,crane,shrine,chimes,monument,landmarks,
    terrain:point(r,first?14:38),ford:point(r,first?191:119),rarity:z%RARE.length};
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
  g.showLetter(answer?npc.right:npc.left,npc.name+' · '+(npc.delivery?(answer?'增伤药与廿四金':'双药与十二金'):answer?'增伤药 ×1':'回血药 ×1 · 十二金'));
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

export function required(r){
  const s=r.stop;
  if(!s)return null;
  if(r.guide)return r.guide;
  if(!s.npc.visited && !s.npc.choice)return s.npc;
  if(!r.firstTrail)return !s.puzzle.open && !s.puzzle.skipped && !s.puzzle.entered?s.puzzle:null;
  if(!s.shrine.looted)return s.shrine;
  if(!s.puzzle.open)return s.puzzle;
  if(!s.chimes.done)return s.chimes;
  return null;
}

// 奇观只指向入口，谜面留给玩家自己解。后九折离开已访问的奇观后指向石碑。
export function objective(r) {
  if (!r.stele || r.stage!=='explore')return null;
  const p=r.game.player, s=r.stop, q=r.puzzle;
  if(!s || !q)return r.stele;
  if(s.detour)return s.detour;
  if(r.guide)return r.guide;
  if(!s.npc.visited && !s.npc.choice)return s.npc;
  if(r.firstTrail)return required(r)||r.stele;
  if(!q.open && !q.skipped && (!q.entered || Math.hypot(p.x-q.x,p.z-q.z)<9))return q;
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
    g.setHint(r.firstTrail?'红线通往补灯坊，先听听婆婆怎么说':'驿客在等你 · 也可以先去'+s.wonder);
  }
  if(npc.visited && dn>3.75)npc.met=true;
  const side=s.detour;
  if(side && (side===npc && (npc.choice || dn<3.55) ||
     side===s.shrine && (side.looted || Math.hypot(side.x-p.x,side.z-p.z)<3.35) ||
     side===s.crane && side.step>=3 || side===s.shop && (!r.merchant || r.merchant.greeted)))s.detour=null;
  const q=r.puzzle;
  if(!q.open && !q.entered && Math.hypot(p.x-q.x,p.z-q.z)<5.6){
    q.entered=true;
    g.sfx('wave');
  }
  updateLandscape(r,s,dt);
}
export function updateLandscape(r,s,dt){
  const g=r.game,p=g.player,q=s.puzzle;
  // 支线只认实际靠近。纸鹤每次飞到下一站后等玩家，不倒计时。
  const f=s.crane;
  if(f.step<3 && (q.open || !r.firstTrail)){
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
        s.detour=null;g.collect('crane');r.addGold(16);r.addPotion('swift');
        const memory=['小纸鹤抖掉露珠。翅膀内侧，藏着阿笺画的一家人。','它落在树桩上，替你把一路的雨缝进信封。','风在翅上刻下一行字。走远了，也认得归途。','冰面上，纸鹤的倒影先一步飞进了家门。','一阵花香过后，它重新变回妹妹的旧作业纸。'];
        g.showLetter(memory[s.index%5],'青羽送信 · 十六金与轻身符');
      }
    }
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
  const ford=s.ford,dx=p.x-ford.x,dz=p.z-ford.z;
  const wading=Math.abs(dz)<5.9 && Math.abs(dx)<4.3;
  if(wading) {
    const j=Math.max(-3,Math.min(3,Math.round(dz/1.75)));
    const onStone=((dx-Math.sin(j*1.07)*1.28)/1.1)**2+((dz-1.75*j)/.95)**2<=1;
    r.terrainSpeed=onStone?1.26:[.7,.82,.64,1.3,.9][kind];
    if(!s.fordSeen){
      g.setHint('渡灯汀 · 踏上白石可加速');
      s.fordSeen=true;
    }
    if(onStone && s.lastStone!==j && p.moving){
      s.lastStone=j;
      g.fx.wave(p.x,p.z,1.14,0x9afae6);
      g.audio.play('bell',1+j*.07);
    }
  }
}
