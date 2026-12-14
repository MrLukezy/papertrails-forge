// 肉鸽成长：升级池 + 玩家数值。
// 每次升级从 3 张里挑 1 张，Boss 战后额外给一次三选一。

export function baseStats() {
  return {
    dmg: 2,          // 每发纸钉伤害
    cd: 0.32,        // 开火间隔（秒）
    shotSpeed: 16,   // 弹速
    count: 1,        // 每次齐射的弹数
    spread: 0.14,    // 多弹时的扇形角度
    pierce: 0,       // 可穿透的额外目标数
    homing: 0,       // 追踪强度（0 不追）
    crit: 0.05,      // 暴击率
    critMul: 2,
    explode: 0,      // 命中爆炸半径（0 不炸）
    slow: 0,         // 命中减速秒数
    range: 2.6,      // 以角色中心为原点，仍须通过视野判断
    lightRadius: 2.8,
    picks: 0, glow: 0, stagger: .035, push: .13, force: 0, sealCd: 10,
    quill: 0, burn: 0, rime: 0, close: 0, fault: 0, quake: 0,
    bolt: 0, jumps: 0, surge: 0, thunderCrit: 0, shock: 0,
    moons: 0, spin: 2.65, orbitPower: 1.28, mark: 0, nova: 0,
    move: 1,         // 移速倍率
    maxHp: 6,
    pickup: 2.0,     // 拾取半径
    lifesteal: 0,    // 击杀回血（每 N 杀回 1 点，0 = 不触发）
    luck: 0,         // 掉落概率加成
  };
}

export const UPGRADES = [
  { id: 'edge', name: '锋锐', desc: '纸钉伤害 +1', icon: '✎', max: 8, apply: (s) => { s.dmg += 1; } },
  { id: 'haste', name: '疾射', desc: '开火间隔 -12%', icon: '⌁', max: 6, apply: (s) => { s.cd = Math.max(0.09, s.cd * 0.88); } },
  { id: 'multi', name: '分羽', desc: '每次齐射 +1 枚纸钉', icon: '≡', max: 4, apply: (s) => { s.count += 1; } },
  { id: 'pierce', name: '穿透', desc: '纸钉多穿透 1 个目标', icon: '➶', max: 4, apply: (s) => { s.pierce += 1; } },
  { id: 'homing', name: '追踪', desc: '纸钉会拐向最近的墨怪', icon: '≈', max: 4, apply: (s) => { s.homing = Math.min(6, s.homing + 1.4); } },
  { id: 'burst', name: '爆裂', desc: '范围爆炸，首领与异兽额外受伤 +1', icon: '✷', max: 4, apply: (s) => { s.explode = (s.explode || 1.45) + 0.65; } },
  { id: 'crit', name: '暴击', desc: '暴击率 +12%', icon: '✦', max: 5, apply: (s) => { s.crit = Math.min(0.75, s.crit + 0.12); } },
  { id: 'frost', name: '凝墨', desc: '命中让墨怪变慢 0.5 秒', icon: '❄', max: 3, apply: (s) => { s.slow = Math.min(1.6, s.slow + 0.5); } },
  { id: 'swift', name: '轻羽', desc: '移动速度 +10%', icon: '➤', max: 6, apply: (s) => { s.move = Math.min(2, s.move * 1.1); } },
  { id: 'paper', name: '厚纸', desc: '生命上限 +1，并回复 1 点', icon: '▭', max: 5, apply: (s) => { s.maxHp += 1; }, heal: 1 },
  { id: 'blood', name: '血墨', desc: '每 8 杀回血，叠加后少需 2 杀', icon: '❥', max: 3, apply: (s) => { s.lifesteal = (s.lifesteal || 0) + 1; } },
  { id: 'range', name: '远目', desc: '纸钉射程额外 +0.9 步', icon: '◎', max: 4, apply: (s) => { s.range = s.range + 0.9; } },
  { id: 'luck', name: '拾荒', desc: '墨怪更容易掉落补给', icon: '∈', max: 3, apply: (s) => { s.luck += 0.12; } },
  { id:'quill', name:'回翎', desc:'每三轮追加 50% 羽刃伤害', icon:'羽', max:4, apply:s=>s.quill+=.5 },
  { id:'ember', name:'余烬', desc:'点燃目标，每半秒灼烧 25%', icon:'炎', max:4, apply:s=>s.burn+=.25 },
  { id:'rime', name:'碎雪', desc:'再击减速目标，碎冰伤害 +50%', icon:'冰', max:4, apply:s=>{s.rime+=.5;} },
  { id:'impact', name:'叩山', desc:'硬直 +60 毫秒，击退 +0.25 步', icon:'山', max:3, apply:s=>{s.stagger+=.06;s.push+=.25;} },
  { id:'close', name:'寸劲', desc:'三步内纸钉伤害 +15%', icon:'近', max:4, apply:s=>s.close+=.15 },
  { id:'fault', name:'破甲', desc:'破势 +35%，打硬直增伤 15%', icon:'裂', max:3, apply:s=>s.fault++ },
  { id:'quake', name:'震荡', desc:'震波伤害 +50%，震退敌群', icon:'震', max:4, apply:s=>s.quake+=.5 },
  { id:'pulse', name:'鼓鸣', desc:'燃灯冷却减 1 秒，冲力增强', icon:'鼓', max:3, apply:s=>s.sealCd-- },
  { id:'bolt', name:'落雷', desc:'雷击额外伤害 +60%', icon:'雷', max:4, apply:s=>s.bolt+=.6 },
  { id:'jump', name:'引弧', desc:'闪电多跳 1 个目标', icon:'弧', max:3, apply:s=>s.jumps++ },
  { id:'surge', name:'奔流', desc:'落雷后射速 +15%，持续 2 秒', icon:'电', max:3, apply:s=>s.surge+=.15 },
  { id:'thunderCrit', name:'霹雳', desc:'雷击暴击率 +15%', icon:'霹', max:4, apply:s=>s.thunderCrit+=.15 },
  { id:'shock', name:'麻痹', desc:'雷击硬直 +100 毫秒', icon:'缚', max:3, apply:s=>s.shock+=.1 },
  { id:'moon', name:'伴星', desc:'召出飞星，额外增加 1 枚', icon:'星', max:3, apply:s=>s.moons++ },
  { id:'spin', name:'逐月', desc:'飞星转速 +30%', icon:'月', max:4, apply:s=>s.spin+=.795 },
  { id:'orbitPower', name:'星芒', desc:'飞星碰撞伤害 +40%', icon:'芒', max:4, apply:s=>s.orbitPower+=.4 },
  { id:'mark', name:'月蚀', desc:'星痕使纸钉增伤 15%，持续 2 秒', icon:'蚀', max:3, apply:s=>s.mark+=.15 },
  { id:'nova', name:'星碎', desc:'飞星溅射周围敌人，伤害 +35%', icon:'碎', max:3, apply:s=>s.nova+=.35 },
  { id: 'fastshot', name: '快箭', desc: '纸钉飞行速度 +18%', icon: '↗', max: 4, apply: (s) => { s.shotSpeed = Math.min(26, s.shotSpeed * 1.18); } },
];

export { xpNeed } from './balance.js';

// 每张专精牌都计入一条线路。可以混搭，达到门槛即生效，不占额外选牌次数。
export const PATHS = [
  { name: '飞羽', color: '#357568', ids: ['multi','pierce','homing','fastshot','quill'], tint:0x63ffcc, perks: ['每四轮追加两枚追踪羽','飞羽齐射全部追踪'] },
  { name: '朱砂', color: '#b74728', ids: ['burst','crit','edge','haste','ember'], tint:0xff7442, perks: ['暴击引爆周围墨怪','暴击伤害升至三倍'] },
  { name: '霜灯', color: '#486697', ids: ['frost','blood','paper','swift','rime'], tint:0x74dbff, perks: ['每 10 秒抵挡一次伤害','凝墨目标多受 60% 伤害'] },
  { name:'震山', color:'#95601f', tint:0xffc24c, ids:['impact','close','fault','quake','pulse'], perks:['每四轮震退周围敌人','震波每三轮触发并增伤'] },
  { name:'鸣雷', color:'#7053a7', tint:0xc197ff, ids:['bolt','jump','surge','thunderCrit','shock'], perks:['每两轮落雷并多跳一次','双雷，群伤翻倍，主雷 +35%'] },
  { name:'星环', color:'#a13c72', tint:0xff83cd, ids:['moon','spin','orbitPower','mark','nova'], perks:['额外一颗护身飞星','燃灯后飞星加速并翻倍伤害'] },
];
export const pathOf = id => PATHS.find(p => p.ids.includes(id));
export const points = (p, taken) => p.ids.reduce((n,id) => n + (taken[id] || 0), 0);
export const nextPerk = (p, n) => n < 3 ? p.perks[0] : p.perks[1];

// 基础射程随前四次选牌和前十二次升级成长，叠加远目和装备。读档与重算共用。
export function applyGrowth(s,taken,level){
  s.picks=Object.values(taken).reduce((sum,n)=>sum+n,0);
  const bonus=.4*Math.min(4,s.picks)+.2*Math.min(12,Math.max(0,level-1));
  s.range=+(s.range+bonus).toFixed(1);
  s.lightRadius=Math.min(5.2,+(s.lightRadius+bonus).toFixed(1));
  // 控制随有效选牌提升，关卡等级与角色等级不会直接给控制。
  s.pathPoints??=PATHS.map(path=>points(path,taken));
  const growth=Math.min(12,s.picks);
  s.stagger=+(.01*growth+s.stagger).toFixed(3);
  s.push=+(.045*growth+s.push).toFixed(3);
  s.force=(3+growth*.44+Math.min(6,s.pathPoints[3])*1.65)*(1+s.fault*.35);
  const focus=Math.max(...s.pathPoints);
  s.dominant=focus?PATHS[s.pathPoints.indexOf(focus)]:null;
  s.tint=s.dominant?.tint||0xffdc68;
  s.glow=focus>=6?3:focus>=3?2:s.picks?1:0;
}

export function applyPaths(s, taken) {
  s.pathPoints=PATHS.map(p=>points(p,taken));
  const [feather, fire, ice, mountain, thunder, stars]=s.pathPoints;
  s.mountain=mountain;
  // 无法推移的大体型敌人承受震山额外冲击。
  s.crush=Math.min(3,mountain)*.13;
  if(mountain>=3)s.quake+=mountain>=6?1.4:.92;
  s.quakeEvery=mountain>=6?3:4;
  if(thunder){
    s.bolt+=1.24;
    s.boltEvery=thunder>=3?2:3;
    s.jumps+=thunder>=3?2:1;
    s.doubleBolt=thunder>=6;
  }
  if(stars)s.moons+=stars>=3?2:1;
  s.orbitRadius=Math.min(3.05,1.69+.17*stars);
  s.eclipse=stars>=6;
  if(s.rime)s.slow=Math.max(.5,s.slow);
  s.volley = feather >= 3;
  if (feather >= 6) s.homing = Math.max(s.homing, 3.5);
  s.flare = fire >= 3;
  if (fire >= 6) s.critMul = 3;
  s.ward = ice >= 3;
  s.shatter = ice >= 6;
  // 为只选了辅助牌的玩家补齐触发条件。
  if (s.ward) s.slow = Math.max(s.slow, 0.5);
  if (s.flare) s.crit = Math.max(s.crit, 0.2);
}

export function cardLabel(u, taken) {
  const p = pathOf(u.id);
  if (!p) return '行旅 · ' + ((taken[u.id] || 0) + 1) + '/' + u.max;
  const n = points(p, taken) + 1;
  return p.name + (n > 6 ? ' · 已成型' : ' · ' + n + '/' + (n <= 3 ? 3 : 6));
}

export function rollUpgrades(stats, taken, n = 3, previous = []) {
  const available = UPGRADES.filter(u => (taken[u.id] || 0) < u.max);
  const fresh = available.filter(u => !previous.includes(u));
  const pool = fresh.length >= n ? fresh : available;
  const out = [];
  function draw(predicate) {
    if (out.length >= n) return;
    const choices = pool.filter(u => !out.includes(u) && predicate(u));
    if (choices.length) out.push(choices[Math.floor(Math.random() * choices.length)]);
  }
  // 首封信有两套起手选择，免费换牌可以直接切到后三条线。
  if (!Object.keys(taken).length) {
    for (const p of PATHS) draw(u => u.id === p.ids[0]);
  }
  const paths=PATHS.slice().sort((a,b)=>points(b,taken)-points(a,taken));
  const main=paths[0];
  if(points(main,taken))draw(u=>pathOf(u.id)===main);
  // 保留一格输出，一格转流派或补齐第二专精。换牌时优先未见过的卡。
  const damage=['edge','crit','haste','multi','burst','quill','ember','rime','close','quake','bolt','orbitPower'];
  draw(u=>damage.includes(u.id)&&pathOf(u.id)!==main);
  if(points(paths[1],taken)&&Math.random()<.5)draw(u=>pathOf(u.id)===paths[1]);
  draw(u=>!out.some(v=>pathOf(v.id)===pathOf(u.id)));
  while (out.length < n && out.length < pool.length) draw(() => true);
  return out;
}
