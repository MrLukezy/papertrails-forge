// 在线关卡配置。构建器与游戏共用页号、关卡类型和出战分组。
import {chapters,clues,lines,stops,cast,foxMeeting} from './lantern-story.js';
import {dialogue} from './lantern-ui.js';
import {formations} from './lantern-battle.js';
import {ambushes,kinds,tideAttacks} from './lantern-tide.js';
import {species} from './lantern-enemies.js';

const battles=[[],['lesson'],['first','second','third'],[],['escort'],[],['reeds'],['escort'],['levee'],['windmill'],[]];
export function pageSettings(n){
  return {
    chapter:chapters[n], opening:dialogue[n]??null, lines:lines[n]??null, clues:clues[n]??null,
    stops:stops[n]??null, cast:cast[n], fox:n===10?foxMeeting:null,
    // 兼容已发布的第一页数据结构，第二页重新取回自己的引子。
    lead:n===1?lines[2]:null,
    groups:Object.fromEntries(battles[n].map(key=>[key,formations[key]])),
    enemies:n?species:tideAttacks, ambushes:n?null:ambushes, kinds:n?null:kinds
  };
}

const written=v=>typeof v==='string'&&v.trim().length>0;
const list=(a,fn)=>Array.isArray(a)&&a.length>0&&a.every(fn);
const speech=v=>list(v,line=>Array.isArray(line)&&line.length===2&&line.every(written));
const roles=chapters.map(c=>c[1]);
const templates=[{...tideAttacks},{...species}];
// 必须整页验证通过才替换运行中用到的数据，不能把旧页或半份配置当作新一页。
export function installSettings(n,s){
  const invalid=()=>{throw Error('关卡配置格式有误');};
  if(!s||!Array.isArray(s.chapter)||s.chapter.length!==3||!s.chapter.every(written)||s.chapter[1]!==roles[n]||
    (n<2&&!speech(s.opening))||(n>=2&&!speech(s.lines))||(n===1&&!speech(s.lead))||
    (n&&(!list(s.clues,written)||s.clues.length!==3||!list(s.stops,speech)||s.stops.length!==(n===1?3:2)))||
    s.cast!==cast[n]||(n===10&&!speech(s.fox)))invalid();
  const defs=n?species:tideAttacks;
  for(const [type,ref] of Object.entries(templates[Number(!!n)])){
    const def=s.enemies?.[type];
    if(!def||def.base!==ref.base)invalid();
    for(const [key,value] of Object.entries(ref)){
      if(typeof value==='number'?(!Number.isFinite(def[key])||def[key]<0):typeof value!==typeof def[key])invalid();
    }
  }
  const has=key=>typeof key==='string'&&Object.prototype.hasOwnProperty.call(defs,key);
  if(!n&&(!list(s.ambushes,(pair,i)=>Array.isArray(pair)&&pair.length===2&&Number.isFinite(pair[0])&&
    pair[0]>(s.ambushes[i-1]?.[0]??0)&&pair[0]<1&&Number.isInteger(pair[1])&&pair[1]>0&&pair[1]<=100)||
    !list(s.kinds,has)))invalid();
  for(const key of battles[n])if(!list(s.groups?.[key],g=>list(g,has)))invalid();
  chapters[n]=s.chapter;
  if(n<2)dialogue[n]=s.opening;
  if(n>=2)lines[n]=s.lines;
  if(n===1)lines[2]=s.lead;
  if(n){clues[n]=s.clues;stops[n]=s.stops;}
  if(n===10)foxMeeting.splice(0,foxMeeting.length,...s.fox);
  if(!n){ambushes.splice(0,ambushes.length,...s.ambushes);kinds.splice(0,kinds.length,...s.kinds);}
  for(const key of battles[n])formations[key]=s.groups[key];
  for(const key of Object.keys(defs))defs[key]=s.enemies[key];
}
