import {species} from './lantern-enemies.js';
import {tideAttacks} from './lantern-tide.js';
import {special} from './lantern-trail.js';
import {UPGRADES,pathOf} from './upgrades.js';
import {monsterSprite} from './lantern-cast.js';
import {learnedHints} from './lantern-guidance.js';

const key='papertrails.yindeng.records.1';
const people={
  阿绫:['提灯人','aling-reel',0,'收摊时，她总把最后一盏灯留给没能归家的人。灯纸破了可以补，灯里那句话，可不能丢在半路。','门环响两下，就是娘。'],
  阿笺:['守门灯的妹妹','home-cast',2,'她的手指还小，打起结来却比谁都牢。每次帮娘系灯线，她都要多绕一圈，才放心把灯递过去。','多绕一圈，风就吹不走了。'],
  阿拾:['小拾灯人','ashi-reel',0,'他会认灯线上的结，也认得妹妹的手艺。娘迟迟没有回家，第七天，他戴上斗笠，独自走进了草甸。','他想循着灯光，把娘接回来。'],
  草甸灯灵:['东林引路人','spirit',0,'两片叶翅，一点灯芯。流萤聚起来时，它就从灯罩里探出头，教小拾灯人把沿途拾到的微光化成祝福。','流萤停下的地方，常有一盏灯。'],
  师父:['灯村守艺人','party-reel',8,'村里的灯纸、灯签都经他手。比起催徒弟赶路，他更愿意先教阿拾在风里站稳，再把手里的灯护好。','一张薄纸，也能替灯芯挡风。'],
  阿远:['灯匠的儿子','party-reel',0,'离乡多年，袖里还揣着一颗旧钉。船快靠岸时，他却在渡口停住了脚步，心里反复练着进门后的第一句话。','他记得父亲肩头的高度。'],
  小满:['学堂里的孩子','party-reel',4,'散了学，她会在巷口举起一只兔子灯。兔耳朵一长一短，隔着整条街，家里人也能认出她。','长的那只，给娘认路。'],
  小狐:['衔线的旅伴','fox-reel',0,'它叼着一根带灯油味的蓝线，绕着阿拾的靴子打转。等得急了，就扯一扯他的围巾，转头望向松林。','身后多了一串小小的脚印。']
};
const notes={
  slime:'它挤在墨潮最前面。落地前，脚下的影子会先一步圈出它要扑向的地方。',
  moth:'纸翅一收，身子就沿着细线俯冲下来。留心从怪群后方穿出来的那一只。',
  skitter:'它喜欢沿着山道两侧抢到人前，照着你下一步要走的位置横切过来。',
  spitter:'躲在同伴身后，一次吐出两股分开的墨汁。越往远处去，两股墨汁分得越开。',
  cap:'伞沿一颤，整只就弹上半空。它盯着落地那一小块地方，挪开几步便能回身还击。',
  reed:'它循着灯火扑来。守灯时抢到它与灯之间，平日遇见就向侧面闪开。',
  lotus:'喉囊慢慢鼓圆，嘴里含满了墨。这时它还顾不上躲闪，正好抢上一步。',
  crow:'第一掠飞过去时，别急着追。它会在身后收翅转向，再掠回来一次。',
  wheat:'缩起身来像颗不起眼的石头。被照出原形后，它会跳起，在落地处散开一圈刺。',
  beetle:'最硬的甲在额前。等它冲过头，转身露出软处时，再把纸钉送过去。',
  snail:'螺壳滚过的地方会留下几摊浓墨。它走得慢，却很会把退路截成几段。',
  pot:'壶口仰起，墨汁越过头顶落下。它会猜你的去向，别一直朝同一边走。',
  silk:'月轮从翅下向外铺开。往后跑容易被追上，迎着亮边翻过它更稳妥。',
};
const bosses={
  king:['赤伞王','草甸精英','ink-reel',0,'它会在伞落之间展开四方花冠，脚下和四周的花印会同时绽开。','看准花印，往斜角的空隙走。'],
  shadow:['夜市长影','山门首领','long-shadow',0,'山灯一盏盏熄灭时，它从山门下立起。长长的墨影横过山道，拦住了送灯人。','避开地面的预警，留好翻滚。'],
  beast:['街灯兽','草甸首领','village-cast',3,'墨壳裹着熄灭的街灯。金印破壳后才是反击的好时候，破开墨壳还要提防墨环。','站进斩线间隙，迎着墨环翻滚。']
};
const moves={
  dart:['纸钉','自动攻击','weapon','靠近视野里的墨怪，纸钉就会自动飞向目标。边走边打，保持在射程内。','灯印会让纸钉优先追击目标。'],
  roll:['翻滚','闪避','boots','朝移动方向翻滚一段，穿过来袭的攻击。停着时会沿面朝的方向翻滚。','看准落点，让开脚下的墨迹。'],
  ignite:['燃灯','护身','行旅','点亮手里的灯，短暂护身并清去近处的墨弹。灯芯落地，还会击中周围的墨怪。','被弹幕包围时再点亮它。'],
  crane:['纸鹤','追击','飞羽','放出三只纸鹤追击附近的目标。纸鹤会分头追敌，只剩一个对手时也能合力围攻。','获得分羽后，一次放出五只。']
};

const catalog=[
  new Set(Object.keys(people)),
  new Set([...Object.keys(species),...Object.keys(tideAttacks),...Object.keys(bosses)]),
  new Set([...Object.keys(moves),...UPGRADES.map(u=>u.id),...special.map(u=>u.id)])
];
// 收录独立于进度书签，重温、重试、通关重置本册均保留。旧版只迁移有领取或施放记录的条目。
export function records(save){
  let data;
  try{data=JSON.parse(typeof wx!=='undefined'?wx.getStorageSync(key):localStorage.getItem(key));}catch{}
  const sets=catalog.map((allowed,i)=>new Set(Array.isArray(data?.[i])?data[i].filter(id=>allowed.has(id)):[]));
  function add(i,id){
    if(sets[i].has(id)||!catalog[i].has(id))return;
    sets[i].add(id);
    try{
      const json=JSON.stringify(sets.map(set=>[...set]));
      if(typeof wx!=='undefined')wx.setStorageSync(key,json);
      else localStorage.setItem(key,json);
    }catch{}
  }
  function acquired(build){
    for(const id in build)if(build[id]>0)add(2,id);
  }
  acquired(save?.build);
  const hints=learnedHints();
  for(const id of ['roll','crane','light'])if(hints.has(id))add(2,id==='light'?'ignite':id);
  return {
    person(name){add(0,name);},
    creature(e,page){
      if(e.hidden||e.resting||e.dead||e.inGate||e.pressed)return;
      const id=e.leader?(page?'beast':'shadow'):e.meadowElite?'king':e.skin||e.kind;
      add(1,id);
    },
    move(id){add(2,id);},acquired,
    pages(i){return [...sets[i]].map(id=>entry(i,id)).filter(Boolean);}
  };
}

function entry(i,id){
  if(i===0&&people[id]){
    const [tag,sheet,cell,body,tip]=people[id];
    return {name:id,tag,sheet,cell,body,tip};
  }
  if(i===1){
    if(bosses[id]){
      const [name,tag,sheet,cell,body,tip]=bosses[id];return {name,tag,sheet,cell,body,tip};
    }
    const spec=species[id]||tideAttacks[id];
    if(!spec)return;
    const [sheet,cell]=monsterSprite(id);
    return {name:spec.name,tag:spec.role+' · '+spec.attack,sheet:sheet+'-reel',cell,body:notes[id],tip:spec.answer};
  }
  if(i===2){
    if(moves[id]){
      const [name,tag,icon,body,tip]=moves[id];return {name,tag,icon,body,tip};
    }
    const u=UPGRADES.find(u=>u.id===id)||special.find(u=>u.id===id);
    if(!u)return;
    const path=pathOf(id);
    return {name:u.name,tag:(path?.name||'行旅')+' · 祝福',icon:path?.name||'行旅',body:u.desc,
      tip:u.max>1?'同名祝福最多叠加 '+u.max+' 次':'本册内生效'};
  }
}
