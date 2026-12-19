// 只维护两个标记之间的表格，战术意图和编排理由保留人工编辑。
import {readFileSync,writeFileSync} from 'node:fs';
import {species,wildRanks} from '../js/lantern-enemies.js';
import {tideAttacks} from '../js/lantern-tide.js';

const file=new URL('../docs/小怪战斗设计.md',import.meta.url);
const input=readFileSync(file,'utf8');
const begin='<!-- enemy-params:start -->',end='<!-- enemy-params:end -->';
if(input.split(begin).length!==2||input.split(end).length!==2||input.indexOf(begin)>input.indexOf(end)){
  throw Error('无法定位唯一的小怪参数表，请检查起止标记。');
}
const table=(labels,rows)=>[labels,labels.map(()=>'---'),...rows]
  .map(cells=>'| '+cells.join(' | ')+' |').join('\n');
const title=(k,s)=>s.name+' ('+k+')';
const identity=(k,s)=>[title(k,s),s.role,s.attack,s.answer];
const roles=['种类与代码','战术定位','招式','推荐应对'];
const tide=Object.entries(tideAttacks),wild=Object.entries(species);
const fields={
  travel:'位移时间',speed:'基础速度',lead:'预判时间',leadCap:'预判上限',fork:'分叉半角（弧度）',
  intercept:'截停硬直',structure:'目标耐久损失',interrupt:'贴身距离',stagger:'打断硬直',
  bulletSpeed:'弹速',returnWind:'折返前摇',overrun:'穿出距离',reveal:'破伪距离',hide:'潜伏上限',
  fuse:'落地延迟',guard:'正面承伤倍率',front:'正面夹角余弦阈值',exposed:'收招承伤倍率',
  stains:'墨迹数量',linger:'墨迹持续',band:'环带半宽'
};
function notes(s,common){
  const notes=[];
  for(const [key,n] of Object.entries(s)){
    if(common.includes(key))continue;
    if(!fields[key])throw Error('请为 '+s.name+' 的 '+key+' 补充参数说明。');
    notes.push(fields[key]+' '+n);
  }
  return notes.join('，')||'—';
}
const shared=['name','role','attack','answer','wind'];
const output=[
  '### 序章群体调度',
  table([...roles,'最早起手','起手距离','前摇','同类间隔','特殊参数'],tide.map(([k,s])=>[
    ...identity(k,s),s.first,s.min+'–'+s.max,s.wind,s.interval,notes(s,[...shared,'first','min','max','interval'])])),
  '### 第一册正篇野怪等级',
  table(['战斗等级','基础生命倍率','普攻伤害','特色技能伤害','花印伤害'],
    wildRanks.map((s,i)=>[i+1,s.health+'%',1,s.skill,s.burst||'—'])),
  '### 第一册招式',
  table([...roles,'基础体型','特殊参数'],wild.map(([k,s])=>[...identity(k,s),s.base,
    notes(s,[...shared,'base','speed','reach','radius','travel','recover','cooldown'])])),
  '### 第一册移动、范围与时间',
  table(['种类与代码','移速','起手距离','半径或半宽','前摇','位移或飞行','收招','冷却'],
    wild.map(([k,s])=>[title(k,s),s.speed,s.reach,s.radius,s.wind,s.travel,s.recover,s.cooldown]))
].join('\n\n');
const newline=input.includes('\r\n')?'\r\n':'\n';
const updated=input.slice(0,input.indexOf(begin)+begin.length)+newline+output.replaceAll('\n',newline)+newline+input.slice(input.indexOf(end));
if(input!==updated){
  if(process.argv.includes('--check'))throw Error('小怪参数表已过期。运行 node tools/sync-enemy-design.mjs，并检查手写战术说明。');
  writeFileSync(file,updated);
}
console.log('小怪设计参数已同步。序章 '+tide.length+' 种，第一册 '+wild.length+' 种。');
