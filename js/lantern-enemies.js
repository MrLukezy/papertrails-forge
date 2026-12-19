// 第一册野怪。单位为地图步和秒。调整后运行 node tools/sync-enemy-design.mjs 更新本地参数表。
// reach 是允许开始蓄力的距离。radius 是判定半径，直线技能用半宽。cooldown 从收招后开始。
export const species={
  cap:{
    name:'赤伞',base:'slime',role:'落点压迫',attack:'伞落',answer:'侧移出伞圈',
    speed:1.72,reach:3.65,wind:.55,travel:.46,recover:.72,cooldown:1.05,radius:1.34
  },
  reed:{
    name:'扑灯蜓',base:'moth',role:'扑灯突袭',attack:'穿灯',answer:'挡在灯前截停',
    speed:2.63,reach:4.9,wind:.62,travel:.48,recover:.57,cooldown:1.22,radius:.69,
    intercept:.82,structure:12
  },
  lotus:{
    name:'莲蛙',base:'spitter',role:'定向远射',attack:'鼓腮吐墨',answer:'鼓腮时贴身打断',
    speed:1.25,reach:6.3,wind:.82,travel:0,recover:.44,cooldown:1.78,radius:.64,
    interrupt:2.32,stagger:1.16,bulletSpeed:4.1
  },
  crow:{
    name:'枫鸦',base:'moth',role:'侧翼折返',attack:'双掠',answer:'让开去路，等它回扑',
    speed:2.5,reach:5.25,wind:.48,travel:.45,recover:.76,cooldown:1.1,radius:.66,
    returnWind:.53,overrun:1.25,structure:7
  },
  wheat:{
    name:'刺团',base:'skitter',role:'伪装伏击',attack:'破土散刺',answer:'灯印揭伪，落地后拉开',
    speed:2.2,reach:3.45,wind:.46,travel:.32,recover:.86,cooldown:1.18,radius:1.92,
    reveal:3.25,hide:4,fuse:.67
  },
  beetle:{
    name:'甲虫',base:'skitter',role:'正面封路',attack:'架盾冲锋',answer:'躲开正面，收招时反击',
    speed:2.4,reach:5,wind:.78,travel:.43,recover:1.05,cooldown:1.28,radius:.78,
    guard:.22,front:.65,exposed:1.5,structure:10
  },
  snail:{
    name:'墨螺',base:'slime',role:'分割地面',attack:'拖墨滚行',answer:'绕过三处墨迹',
    speed:1.18,reach:3.95,wind:.72,travel:1.05,recover:.61,cooldown:1.55,radius:.87,
    stains:3,linger:3.14
  },
  pot:{
    name:'墨壶',base:'spitter',role:'预判封位',attack:'越顶泼墨',answer:'锁点后转向，别踩墨池',
    speed:1.39,reach:6.4,wind:.81,travel:.58,recover:.46,cooldown:1.94,radius:1.54,
    lead:.29,linger:2.4
  },
  silk:{
    name:'月蛾',base:'moth',role:'环形逼位',attack:'月轮',answer:'迎着光环翻滚',
    speed:2.25,reach:4.68,wind:.86,travel:1.54,recover:.7,cooldown:2.08,radius:5.8,
    band:.32,structure:9
  }
};

// 等级由战场决定。原 lv 只沿用共享系统的经验、等级差防御，避免把低等级玩家锁死。
export const wildRanks=[
  {health:100,skill:1,burst:0},
  {health:113,skill:1,burst:0},
  {health:125,skill:1,burst:0},
  {health:133,skill:2,burst:0},
  {health:141,skill:2,burst:2},
  {health:150,skill:2,burst:3},
  {health:160,skill:2,burst:3},
  {health:170,skill:3,burst:3}
];
const pageRanks=[0,1,1,2,3,4,5,5,6,7,8];
export function rankWild(b,e,level){
  if(!b.page||b.g.gm||b.land.gmLegs||b.regions?.current)return;
  const rank=level??(b.page===2?b.leg+1:pageRanks[b.page]);
  const stats=wildRanks[rank-1];
  e.wildRank=rank;
  e.hp=e.maxHp=Math.ceil(e.maxHp*stats.health/100);
}

export function objective(b,e){
  if(e.camp||b.land.peaceful)return;
  if(e.skin==='reed'&&b.type==='guard')return b.guardTarget;
  if(e.skin==='silk'&&b.type==='guard'&&b.active)return b.guardTarget;
  if(b.escorting&&b.friend&&(e.skin==='crow'||e.skin==='beetle')&&!b.land.safe(b.friend.x,b.friend.z))return b.friend;
}
