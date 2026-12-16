// 只存完整一折结算后的快照。没有储存权限时仍可正常游玩。
import { ZONES } from './zones.js';
import { xpNeed } from './balance.js';
import { forestStops } from './expedition.js';
const KEY = 'papertrails.page.v2';

function store(value, key=KEY) {
  try {
    if (typeof wx !== 'undefined') wx.setStorageSync(key, value);
    else localStorage.setItem(key, value);
  } catch { return false; }
  return true;
}
export const clearPage = () => store('');
const shelfKey=i=>KEY+'.fold.'+i;
// 老版本只有一个续读点。开始续读时先留住这一折，之后翻到下一折仍能从目录重游。
export function keepPage(data){
  if(data && !loadPage(data.zoneIndex))store(JSON.stringify(data),shelfKey(data.zoneIndex));
}
export function loadPage(index) {
  try {
    const key=index===undefined?KEY:shelfKey(index);
    const value = typeof wx !== 'undefined' ? wx.getStorageSync(key) : localStorage.getItem(key);
    if (!value) return null;
    const s = JSON.parse(value);
    if (index!==undefined && s?.zoneIndex!==index) return null;
    if (!Number.isInteger(s.zoneIndex) || s.zoneIndex < 1 || !ZONES[s.zoneIndex] || !Number.isInteger(s.level) || s.level < 1 || !s.taken || !s.equipped || !s.potions) return null;
    return s;
  } catch { return null; }
}

export function savePage(g) {
  if(g.previewForest)return;
  const {zoneIndex,level,xp,taken,gold,equipped,potions,giftUsed} = g.rogue;
  const {kills,score,time,loop} = g;
  const {buffs,wardT,tales,adUses,cargo} = g.rogue;
  const hp = g.player.hp;
  const unread=g.rogue.unread.map(page=>ZONES.indexOf(page));
  // 只序列化地标及互动状态，不保存场景、材质、碰撞或临时指针。
  const regions=g.world.regions.map(({stop})=>({...stop,detour:null,landmarks:undefined}));
  const trail={regions,x:g.player.x,z:g.player.z,houses:[...g.rogue.lootedHouses],unread,sites:g.rogue.wildSites};
  const value=JSON.stringify({trail,zoneIndex,level,xp,taken,gold,equipped,potions,giftUsed,kills,score,time,loop,hp,buffs,wardT,tales,adUses,cargo});
  // 重游期间不倒退主书签。每折最多留一份实存快照，不按战绩推算装备和等级。
  if (zoneIndex<=g.replayThrough) {
    if (!loadPage(zoneIndex)) store(value,shelfKey(zoneIndex));
    return;
  }
  if (!store(value)) {
    g.toast('本机无法存档 · 本局可继续');
  } else {
    store(value,shelfKey(zoneIndex));
  }
}

export function restorePage(g, data) {
  const {zoneIndex, level, xp, taken, gold, equipped, potions, giftUsed, kills, score, time, loop} = data;
  Object.assign(g, {kills,score,time,loop,lastPage:ZONES[zoneIndex - 1]?.story});
  const r = g.rogue;
  Object.assign(r, {zoneIndex,level,xp,taken,gold,equipped,potions,giftUsed,xpMax:xpNeed(level),firstChoice:true});
  if (data.buffs) Object.assign(r.buffs, data.buffs);
  r.wardT = data.wardT || 0;
  r.cargo=data.cargo||null;
  r.tales = data.tales || [];
  r.adUses = data.adUses || {};
  r.recalc();
  g.player.hp = Math.max(1, Math.min(r.stats.maxHp, data.hp ?? r.stats.maxHp));
  g.world.setZone(ZONES[zoneIndex - 1] || r.zone);
  const path=data.trail;
  if(path?.regions?.length===zoneIndex+1 && path.regions.every((s,i)=>s?.index===i && s.dens && s.stele && s.start)){
    g.player.x=path.x;g.player.z=path.z;g.camLook.set(path.x,.6,path.z);
    for(const s of path.regions){
      if(s.index===1 && !s.bridge?.lamps){
        forestStops(s,{origin:s.start,route:s.route},zoneIndex>1);
        // 旧版第二折可能存于钟楼脚下或松林途中。新书签按实际站位恢复。
        if(zoneIndex===1){
          if(path.z>s.start.z+10 && s.depart){
            g.player.x=s.start.x;g.player.z=s.start.z;g.camLook.set(g.player.x,.6,g.player.z);
          }
          if(g.player.z<s.bridge.z){
            s.bridge.open=s.bridge.far=true;
            s.bridge.lamps.forEach(l=>l.lit=true);
            if(g.player.z>s.bridge.z-s.bridge.half)g.player.z=s.bridge.z-s.bridge.half-2;
          }else if(g.player.z<s.bridge.z+s.bridge.half)g.player.z=s.bridge.z+s.bridge.half+2;
        }
      }
      s.landmarks=[s.start,s.letter,s.gate,s.npc,s.shop,s.shrine,s.bridge,s.stele].filter(Boolean);
      g.world.register(s,ZONES[s.index]);
    }
    const s=path.regions[zoneIndex];
    Object.assign(r,{origin:s.start,route:s.route,stop:s,stele:s.stele,guide:null,letterSpot:null,firstTrail:false,
      merchant:s.shop,wildSites:path.sites||[],lootedHouses:new Set(path.houses||[]),unread:path.unread.map(i=>ZONES[i]).filter(Boolean)});
    g.world.stop=s;g.world.locate(g.player.z);
    g.hideMerchant();if(s.shop)g.buildMerchant(s.shop);
    g.buildStele(s.stele);
    g.vista.show(g.world.local,g.world.local.index);
    g.checkpoints=[{x:g.player.x,z:g.player.z}];
  }else r.enterExplore(false);
  g.updateHud();
}
