// 每折三幕。队形按进场方向组织，场地效果先教玩家识别墨主的招式。
import { B } from './world.js';

const pages = [
  ['meadow','草甸',B.MEADOW,'#a4bf69','slimeking','发条守钟熊','看见红圈就走开 · 它停下时靠近燃灯',
    '初灯','钟响了，纸屋一间间立了起来。小熊递来阿笺的信。「哥，我把回家的路折进了灯里。」',
    [[3,0,0],[3,1,0],[3,1,1]], ['迎面','两翼','缺口']],
  ['forest','松林',B.FOREST,'#659677','mothqueen','纸蛾母','红线锁定后，横穿俯冲路线',
    '扑火','蛾翅上粘着半枚邮戳。那夜阿笺冒雨出门，是去送一封没写完的信。',
    [[2,5,0],[4,4,1],[3,6,2]], ['两翼','回旋','迎面']],
  ['desert','沙丘',B.DESERT,'#e4bd78','sporeking','墨菇王','绕开孢子，在扇形两侧反击',
    '沙漏','孢子退去，沙下露出一排脚印。一行走向墨海，另一行只走到岸边。',
    [[4,0,3],[4,3,3],[4,4,4]], ['缺口','迎面','两翼'],'ink'],
  ['snow','雪原',B.SNOW,'#a0cedf','lanternwraith','灯影','远离闪光落点，侧移躲开冲撞',
    '照影','冰面映出那夜的我。是我打翻了砚台，却把这页从记忆里撕掉了。',
    [[3,6,0],[5,4,2],[3,6,4]], ['回旋','缺口','两翼'],'frost'],
  ['blossom','花林',B.BLOSSOM,'#e6a4ae','inkbeast','墨染巨兽','连撞后会力竭，靠近追击',
    '折痕','巨兽胸口藏着我撕掉的纸。阿笺用它折了条小船，独自去堵墨海的缺口。',
    [[6,3,1],[5,5,2],[6,5,3]], ['两翼','迎面','回旋'],'ink'],
  ['meadow2','暮草坡',B.MEADOW,'#cfab61','paperwolf','纸狼','避开狼群包抄，留意第二扑',
    '归途','纸狼叼来一截红线，线头系着船桨。它守在这里，等我循线去接她。',
    [[8,3,0],[6,6,1],[6,6,3]], ['迎面','两翼','缺口'],'ember'],
  ['forest2','碧墨潭',B.FOREST,'#429f9e','inkserpent','墨蛟','沿墨浪缺口走，避开蛟尾',
    '回声','潭底传来她的声音：「别擦掉那一晚。连同墨迹一起，我们也会消失。」',
    [[3,6,2],[5,5,4],[5,7,4]], ['回旋','迎面','回旋'],'ink'],
  ['desert2','长明渡',B.DESERT,'#e4894c','lanternking','灯王','双环有快慢，别急着折返',
    '引渡','灯王熄了最后一盏火，灯芯下压着一张船票。背面歪歪扭扭写着「两人」。',
    [[5,3,4],[6,4,5],[6,6,5]], ['缺口','两翼','迎面'],'ember'],
  ['snow2','镜雪岭',B.SNOW,'#879fd5','snowwitch','雪巫','绕出蓝色冰阵，躲开冰锥',
    '落款','冰封的信终于展开。收信人是我，最后一句只写到「等你来，我们一起……」',
    [[4,6,3],[6,5,5],[6,7,5]], ['两翼','缺口','回旋'],'frost'],
  ['origin','墨源',B.BLOSSOM,'#c37696','originink','墨源','三次变奏，循光躲过最后一笔',
    '同舟','我蘸着墨，替她补上「回家」。海面折成一页，小船载着我们，驶进窗前那盏灯。',
    [[5,6,3],[7,5,5],[7,7,6]], ['迎面','两翼','缺口'],'ink'],
];

// 每场沿用该折的战斗预算，增加一条侧翼和一批跟进怪。远射数量保持不变。
export function wavePlan([slime,moth,spitter]) {
  const n=slime+moth+spitter;
  const wings=Math.ceil(n*.26),reinforce=Math.round(n*.52)-wings;
  const aerial=Math.round(reinforce*moth/(slime+moth));
  return {slime:slime+reinforce-aerial,moth:moth+aerial,spitter,skitter:wings};
}
export const waveCount=cfg=>Object.values(cfg).reduce((a,b)=>a+b,0);
export const waveLimit=(i,n,low)=>Math.min(low?12:16,7+i+n*2);
export const ZONES = pages.map(([key,name,biome,accent,boss,bossName,bossSub,chapter,story,groups,forms,field], i) => ({
  key, name, biome, accent, boss, bossName, bossSub, chapter, story, forms, field,
  bossHpScale:i===0 ? .39 : 1.39+i*.062, waveHpScale:i===0 ? .57 : .82,
  lv: 3 * (i + 1), sub: `第 ${i + 1} 折 · ${chapter}`,
  waves: groups.map(wavePlan), waveBudget:groups.map(([a,b,c])=>a+b+c),
}));
export const zoneAt = (i) => ZONES[Math.min(i, ZONES.length - 1)];
export const isFinalZone = (i) => i >= ZONES.length - 1;
