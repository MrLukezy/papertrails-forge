// 沿途的小事独立于主线进度。补给和读过的灯笺随书签保存。
const events=[
  [0,'阿笺的窗灯','阿笺','哥，我拿娘教的结系好了窗灯。给你留了两块饼，路上记得吃。','heal'],
  [2,'读灯笺','邻居留下的纸条','阿绫给我家孩子送灯那晚，雪下到膝盖。门口这盏，换我们替她守。','swift'],
  [8,'查看账簿','老灯匠的账簿','给学堂换灯纸，三十张。收了孩子们一袋松子，全数结清。','heal'],
  [11,'系紧渡绳','阿拾','绳结往里压一扣，船就不会碰坏桥脚了。船家留下了一小包朱砂。','fury'],
  [13,'拾麦穗','阿远的灯笺','我爹会把麦秆折成小动物。我也学过一阵，怎么折都像只小老鼠。','swift'],
  [16,'收芦花','阿远的灯笺','把芦花晒干，搓一搓。这样的芯子能让灯油多烧一夜。','heal'],
  [19,'看看兔子灯','小满的灯笺','兔子灯的耳朵是爷爷帮我粘的。灯光一透过去，像真的兔子一样。','heal'],
  [25,'拨动风车','阿拾','风吹起来了。你听，风车的轴心里有一串小铜铃。','fury'],
  [29,'辨认灯纹','阿拾','背面这个小小的梅花印……这盏灯，娘也修过。','heal']
];
export function initVisits(b){
  b.visits=events.map(([i,label,name,words,potion],j)=>{
    const p=i===0?b.land.cottage:b.land.roads[i],x=p.x+(i===0?-2.38:i===2?-3.55:i%2?-2.58:2.58),z=p.z+(i===0?-.8:i===2?-1.25:.86);
    const obj=b.stage.stand(['sign0','lamp','sign0'][j%3],x,z,1.27,1.38);
    const light=b.stage.glow(x,1.48,z,.93,0xffdb71);
    return {x,z,label,name,words,potion,obj,light,id:j+20};
  });
}
export function interact(b){
  const a=b.nearby;
  if(!a||b.g.state!=='play'||b.talk||b.warning?.visible||b.collecting||b.g.roll||(b.active||b.encounter)&&!b.sheltered)return false;
  b.nearby=null;document.getElementById('visit').hidden=true;
  const actor=a.actor||(a.name==='阿笺'?b.sister:null);
  b.scene([[a.name,a.words]],actor,()=>{
    if(a.actor)a.actor.position.set(a.x,0,a.z);
    if(a.advance&&!a.advance())return;
    if(!b.explored.includes(a.id)){
      b.explored.push(a.id);
      if(a.regional)b.bookmark();
      b.g.rogue.potions[a.potion]++;
      b.g.toast('收下'+({heal:'一瓶灯油',fury:'一罐朱砂',swift:'一包轻身散'})[a.potion]);
      b.g.sfx('chime');b.g.fx.wave(a.x,a.z,1.22,0xffdb84);
    }
  });
  return true;
}
export function visits(b){
  const {g}=b,p=g.player;
  let nearby=null;
  const available=!b.reunion&&!b.completing&&!b.warning?.visible&&!b.collecting&&!g.roll&&(b.sheltered||!b.active&&!b.encounter&&!b.routeRun?.encounter&&!g.enemies.some(e=>!e.dead&&!e.resting));
  for(const a of b.visits){
    const d=Math.hypot(a.x-p.x,a.z-p.z);
    const used=b.explored.includes(a.id);
    a.light.visible=!used&&d<12;
    if(a.light.visible)a.light.material.opacity=.53+.29*Math.sin(g.time*3);
    if(available&&d<3.06&&!used)nearby=a;
  }
  if(b.nearby===nearby)return;
  b.nearby=nearby;
  const btn=document.getElementById('visit');
  btn.hidden=!nearby;
  if(nearby)btn.textContent=nearby.label+(window.__PT_MOBILE__||navigator.maxTouchPoints?'':'　E');
}
