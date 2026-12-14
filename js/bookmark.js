// 只存完整一折结算后的快照。没有储存权限时仍可正常游玩。
import { ZONES } from './zones.js';
import { xpNeed } from './balance.js';
const KEY = 'papertrails.page.v2';

function store(value) {
  try {
    if (typeof wx !== 'undefined') wx.setStorageSync(KEY, value);
    else localStorage.setItem(KEY, value);
  } catch { return false; }
  return true;
}
export const clearPage = () => store('');
export function loadPage() {
  try {
    const value = typeof wx !== 'undefined' ? wx.getStorageSync(KEY) : localStorage.getItem(KEY);
    if (!value) return null;
    const s = JSON.parse(value);
    if (!Number.isInteger(s.zoneIndex) || s.zoneIndex < 1 || !ZONES[s.zoneIndex] || !Number.isInteger(s.level) || s.level < 1 || !s.taken || !s.equipped || !s.potions) return null;
    return s;
  } catch { return null; }
}

export function savePage(g) {
  const {zoneIndex,level,xp,taken,gold,equipped,potions,giftUsed} = g.rogue;
  const {kills,score,time,loop} = g;
  const {buffs,wardT,tales,adUses,cargo} = g.rogue;
  const hp = g.player.hp;
  const unread=g.rogue.unread.map(page=>ZONES.indexOf(page));
  // 只序列化地标及互动状态，不保存场景、材质、碰撞或临时指针。
  const regions=g.world.regions.map(({stop})=>({...stop,detour:null,landmarks:undefined}));
  const trail={regions,x:g.player.x,z:g.player.z,houses:[...g.rogue.lootedHouses],unread,sites:g.rogue.wildSites};
  if (!store(JSON.stringify({trail,zoneIndex,level,xp,taken,gold,equipped,potions,giftUsed,kills,score,time,loop,hp,buffs,wardT,tales,adUses,cargo}))) {
    g.toast('本机无法存档 · 本局可继续');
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
      s.landmarks=[s.start,s.letter,s.npc,s.shop,s.shrine,s.puzzle,s.monument,s.chimes,s.stele].filter(Boolean);
      g.world.register(s,ZONES[s.index]);
    }
    const s=path.regions[zoneIndex];
    Object.assign(r,{origin:s.start,route:s.route,stop:s,stele:s.stele,puzzle:s.puzzle,guide:null,letterSpot:null,firstTrail:false,
      merchant:s.shop,wildSites:path.sites||[],lootedHouses:new Set(path.houses||[]),unread:path.unread.map(i=>ZONES[i]).filter(Boolean)});
    g.world.stop=s;g.world.locate(path.z);
    g.hideMerchant();if(s.shop)g.buildMerchant(s.shop);
    g.buildStele(s.stele);g.buildPuzzle(s.puzzle);
    g.vista.show(g.world.local,g.world.local.index);
    g.checkpoints=[{x:path.x,z:path.z}];
  }else r.enterExplore(false);
  g.updateHud();
}
