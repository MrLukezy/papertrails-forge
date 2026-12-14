// 从运行中的游戏取网格和配置。输出单页文档，可嵌入设计站，无游戏逻辑和外部贴图依赖。
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const dir='dist/atlas';
fs.mkdirSync(dir,{recursive:true});
const chrome=process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser=await puppeteer.launch({headless:true,executablePath:chrome});
try{
  const page=await browser.newPage();
  await page.goto(process.argv[2]||'http://127.0.0.1:8806/?test=1');
  await page.waitForFunction(()=>window.__ready);
  const out=await page.evaluate(async()=>{
    cancelAnimationFrame(window.__pt.game().raf);
    const T=await import('three');
    const {GEO,BIOMES,TABLE,DENSITY,COLLIDE}=await import('/js/world.js');
    const {fauna,animal,WATER,habitat}=await import('/js/wildlife.js');
    const {makeBoss,SKILLS,PATTERNS}=await import('/js/bosses.js');
    const {resident,monument,restHouse,land,secondLand,belfry}=await import('/js/vista.js');
    const {courierGeometry,enemyGeo,ENEMY,makePlayer}=await import('/js/actors.js');
    const {dens,tricks,aspects}=await import('/js/regions.js');
    const {signatures}=await import('/js/spectacle.js');
    const {FORMS,KINDS}=await import('/js/menagerie.js');
    const {TRAIL_ENCOUNTERS}=await import('/js/rogue.js');
    const {ZONES,waveLimit,waveCount}=await import('/js/zones.js');
    const {STOPS,RARE,parcels}=await import('/js/expedition.js');
    const {barriers,borderPiece}=await import('/js/boundary.js');
    const {boards,tunes,weights,notes}=await import('/js/puzzles.js');
    const {rules,tile,order,corners}=await import('/js/ground.js');
    const {UPGRADES,PATHS,baseStats,applyPaths,applyGrowth}=await import('/js/upgrades.js');
    const {POTIONS,NAMES,SLOT_NAME,RARITY}=await import('/js/gear.js');
    const {TILE,CHUNK,R_REVEAL,R_PRESENT,MAX_TILES,ARENA_R,SEED,PLAYER,C}=await import('/js/config.js');
    const {xpNeed,defPct,playerDmgMul,enemyHp,enemyXp,playerHpAdd}=await import('/js/balance.js');
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1.25,1.25,1,-1,.01,500);
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
    renderer.setSize(350,280);
    scene.add(new T.HemisphereLight(0xfff6f0,0xbcc6e0,1.86));
    const sun=new T.DirectionalLight(0xfff6dc,2.24);
    sun.position.set(-3,7,4);scene.add(sun);
    const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
    const pics={},items=[];
    function photo(id,geo,pitch=.75,angle=.79){
      if(pics[id])return id;
      const obj=geo.isObject3D?geo:new T.Mesh(geo,mat);
      obj.traverse(c=>{if(c.isMesh)c.material=mat;});
      scene.add(obj);
      const center=new T.Box3().setFromObject(obj).getCenter(new T.Vector3());
      cam.position.set(angle,pitch,1.48).normalize().multiplyScalar(70).add(center);
      cam.lookAt(center);
      cam.updateMatrixWorld();obj.updateMatrixWorld(true);
      const box=new T.Box3(),v=new T.Vector3();
      obj.traverse(c=>{
        if(!c.isMesh||!c.visible)return;
        const attr=c.geometry.attributes.position;
        for(let i=0;i<attr.count;i++)box.expandByPoint(v.fromBufferAttribute(attr,i).applyMatrix4(c.matrixWorld).applyMatrix4(cam.matrixWorldInverse));
      });
      const dim=box.getSize(v),scale=.84*Math.min(2.5/dim.x,2/dim.y);
      if(!Number.isFinite(scale))throw Error(id);
      cam.zoom=scale;cam.updateProjectionMatrix();
      const shift=box.getCenter(v);cam.translateX(shift.x);cam.translateY(shift.y);
      renderer.render(scene,cam);
      pics[id]=renderer.domElement.toDataURL('image/webp',.9);
      scene.remove(obj);
      return id;
    }
    const add=(cat,name,sub,img,params,region=[])=>items.push({cat,name,sub,img,params,region});
    const list=(i)=>[...new Set([...fauna[habitat(i)],...([0,5].includes(habitat(i))?WATER:[])])];
    const habitats=['草甸','森林','荒漠','雪原','花林','湿地'];
    const meshNames={tree:'阔叶树',pine:'青松',snowpine:'雪松',blossom:'花树',bush:'灌木',flower:'粉花',flower2:'野花',tuft:'草簇',cactus:'仙人掌',reed:'芦苇',mushroom:'菌菇',log:'枯木',rock:'岩石',drift:'积雪',dune:'沙丘',house:'民居',windmill:'风车',snowman:'雪人',sign:'路牌',lantern:'纸灯'};
    const roster=Array.from(new Set([...fauna.flat(),...WATER]));
    const zones=ZONES.map(q=>q.name);
    const indexes=filter=>zones.map((_,i)=>i).filter(filter);
    const rulesText={...rules,scale:'配齐重量、火苗和砝码件数',echo:'听完再敲，第二句按倒序复奏'};
    for(const [i,z] of ZONES.entries()){
      const [who,wonder,weather,landmark,question,opt1,opt2,end1,end2]=STOPS[i];
      const region=[i],h=habitat(i);
      const title=z.name+' · '+weather;
      const mid=photo('mon'+i,monument(i),.6);
      const b=makeBoss(z.boss,0,0,1.39+i*.062,z.lv);
      const bid=photo('boss'+i,b.group.userData.body.geometry,.6);
      const waves=z.waves.map((w,j)=>z.forms[j]+' '+waveCount(w)+' 只　'+KINDS.map((k,m)=>FORMS[i][m]+' '+w[k]).join(' · '));
      const puzzle=boards[i];
      add('十折故事',z.name,z.sub+' · '+weather,mid,{章节:z.story,驿客:who,地貌:habitats[h],地标:landmark,奇观:wonder,机关:puzzle.name,区域首领:z.bossName,战场边界:barriers[i],驻地首领:dens[i],生灵:list(i),三波敌阵:waves,场地效果:z.field||'常规',主题色:z.accent,地图标识:z.key},region);
      add('驿客与奇观',who,title,photo('npc'+i,resident(i)),{开场:question,[opt1]:end1,[opt2]:end2,普通奖励:['回血药与十二金','增伤药'],投信:'带着异兽的封蜡信抵达时，驿客会改用回信对白。'},region);
      add('驿客与奇观',wonder,title,mid,{地面机关:puzzle.name,规则:rulesText[puzzle.kind],位置:'机关中心北侧 8.4 步'},region);
      add('地貌与渡口',z.name+' · '+landmark,habitats[h]+' / '+weather,photo('land'+i,land(i),1.68),{交互:['桥面常速，涉水移速 ×0.76','移速 ×1.2','移速 ×0.8','移速 ×1.26','首次进入回复 1 点生命','桥面常速，涉水移速 ×0.76'][h],密度:DENSITY[z.biome],植被权重:TABLE[z.biome].map(([k,v])=>meshNames[k]+' × '+v),分布:h===5?'44% 优先生成芦苇，其余按权重抽取':'从植被表按权重抽取',生灵:list(i),色彩:BIOMES[z.biome]},region);
      add('地貌与渡口',z.name+' · 渡灯汀',weather+' · 七级踏石',photo('ford'+i,secondLand(i),1.58),{踏石加速:1.26,石外移速:[.7,.82,.64,1.3,.9,.7][h],横向摆幅:1.28,石间距:1.75},region);
      add('机关',puzzle.name,z.name+' · '+wonder,'board'+i,{玩法:rulesText[puzzle.kind],格宽:tile,格号:'从左上角的 0 起逐行编号',...puzzle,...(puzzle.kind==='scale'?{砝码表_重量和火苗:weights}:{})},region);
      add('区域首领',z.bossName,title+' · Lv.'+z.lv,bid,{战法:z.bossSub,立体特效:signatures[i][0],首周目生命:b.maxHp,转阶段:b.phases===3?'66% / 30%':i?'43%':'55%',阶段伤害:PATTERNS[z.boss].map((_,j)=>{b.phase=j+1;return b.atkDmg;}),...Object.fromEntries(PATTERNS[z.boss].map((a,j)=>['第'+(j+1)+'阶段',a.map(k=>SKILLS[k])])),前置敌阵:waves,边界:barriers[i],模型:z.boss},region);
      add('战场边界',barriers[i],z.name+' · '+z.bossName,photo('bar'+i,borderPiece(i),.68,-.92),{半径:ARENA_R,触发:'读完线索后靠近界碑，手动唤醒',解除:'击败区域首领后原地撤下，留在同一片地图上'},region);
      KINDS.forEach((kind,m)=>add('墨怪与异兽',FORMS[i][m],z.name+' · '+['起跳扑落','振翅俯冲','蓄力远射','绕侧横掠'][m],photo('mob'+i+'-'+m,enemyGeo(kind,i),.92,.6),{类别:['跃击','飞行','远程','侧袭'][m],应对:['起跳后从侧面离开落点','避开直线俯冲，待折返时追击','蓄力时打断或侧移躲开墨弹','向侧翼绕行，锁定方向 0.64 秒后扑击。躲开后可追击半秒'][m],基础属性:ENEMY[kind],一级基础生命:enemyHp(ENEMY[kind].hp,1),各波数量:z.waves.map(w=>w[kind]),模型:kind},region));
      dens[i].forEach((name,k)=>add('领地首领',name,z.name+' · '+tricks[k],photo('guard'+i+'-'+k,courierGeometry(k,i),.85,.61),{原型:RARE[k],招式:tricks[k],每两次蓄力追加:aspects[i][0],属性:aspects[i][1],相对落点:aspects[i][2],预告距离:16,触发距离:8,脱战距离:14,生命倍率:5+i*.5,掉落:'彩笺或以上品质的装备，同一领地只结算一次'},region));
      b.inkMat.dispose();
    }
    add('驿客与奇观','驿舍','补灯坊与沿途驿舍',photo('house',restHouse()),{首折:'接通灯芯，解锁青萤',后续:'靠近搜寻补给与残页'});
    add('驿客与奇观','回声廊','草甸 · 梅兰竹菊',photo('bells',belfry()),{提示:'记住铃声与亮起的花纹，第二句倒序敲响'},[0]);
    add('机关','补灯坊 · 续接灯芯','草甸 · 旋转六片灯芯','patch',{玩法:rules.patch,初始旋转:[3,2,3,3,2,1],接线顺序:order,弯头朝向:corners,格宽:tile},[0]);
    add('机关','风过四君子','草甸 · 回声廊','echo',{玩法:rulesText.echo,琴键:'梅兰竹菊',音高:notes,播放顺序:tunes,节拍秒:.82},[0]);
    for(const name of roster){
      const region=indexes(i=>list(i).includes(name));
      const desc=WATER.includes(name)?'浅水游弋':/燕子|山雀|雪鸮|蓝鹊|丹顶鹤/.test(name)?'惊起飞行':/蝶|蜻蜓/.test(name)?'振翅停栖':/兔|蛙/.test(name)?'跳跃避让':/虫|蝎|金龟/.test(name)?'贴沙爬行':'地面避让';
      add('生灵',name,desc,photo('a'+name,animal(name).geo,/蝶|蜻蜓|虫|蝎|锦鲤/.test(name)?1.86:.74),{行为:desc,栖息地:region.map(i=>zones[i]),低配出现区域:region.filter(i=>WATER.includes(name)||fauna[habitat(i)].slice(0,4).includes(name)).map(i=>zones[i]),战斗:'不可攻击，不挡路，不提供经验与掉落。大首领战期间隐去。'},region);
    }
    for(const [id,build] of Object.entries(GEO)){
      const where=indexes(i=>TABLE[ZONES[i].biome].some(([k])=>id===k)||i===6&&id==='reed'||['house','windmill'].includes(id));
      const weights=Object.fromEntries(TABLE.flatMap((t,i)=>t.filter(([k])=>id===k).map(([,w])=>[BIOMES[i].name,w])));
      const cat=/tree|blossom|pine|bush|flower|tuft|cactus|reed|mushroom|log/.test(id)?'植物':'场景物件';
      add(cat,meshNames[id],where.length?where.map(i=>zones[i]).join(' · '):'备用素材',photo('p'+id,build()),{标识:id,生成权重:weights,碰撞半径:COLLIDE[id]||0,...(id==='reed'?{湿地优先概率:.44}:{}),...(['house','windmill'].includes(id)?{最小建筑间距:30,地标留白:28}:{})},where);
    }
    add('系统配置','怪群与队形','野外遭遇与三波敌阵','mob0-3',{遭遇上限:TRAIL_ENCOUNTERS,行进间隔:'实际移动 8 至 11 秒，停步不计时，已清地点 16 步内不再刷新',队形:'开场一只。后续最多一队，常规 3 至 5 只，地形受限时最少两只',安全区:'家书 9 步，机关 10 步，回声廊 13 步，石碑 10 步。领地首领单独出战',围圈:'每组一到两只，每四组另留 0.7 秒，末波清场后 2.6 秒触发墨主',各折同屏上限:ZONES.map((z,i)=>[z.name,...z.waves.map((_,j)=>waveLimit(i,j+1,false))]),低档上限:12,重燃:'保留构筑时从当前波次重新开始',草甸:'三波各 8、9、11 只，第二、三波前各回复一点。第三波前若没有回复药则补一瓶，挑战墨主时回满生命',波次生命:'第一折按基础生命 72%，后续按 82%',队伍奖励:'护卫经验与掉落系数 0.4，单次经验至少 1 点。波次按该波总预算分配经验与掉落。'});
    RARE.forEach((name,k)=>add('墨怪与异兽',name,['直线疾扑','扇形弹幕','落印震地'][k],photo('envoy'+k,courierGeometry(k)),{...ENEMY.courier,遗物:'在草甸、花林、镜雪岭捎来下一折的信',来信:parcels[k][0],交还原信:parcels[k][1],读出暗字:parcels[k][2]}));
    const initial=baseStats();applyPaths(initial,{});applyGrowth(initial,{},1);
    const hero=photo('hero',makePlayer(),.7);
    add('构筑', '拾灯人','折扇近挥 · 纸钉自动索敌',hero,{出发:PLAYER,基础属性:initial,自然射程:'2.6 至 6.6，前四次选牌各加 0.4，前十二次升级各加 0.2',灯彩:['初照 · 初始','青萤 · 修好灯芯','绯樱 · 在三折完成追鹤']});
    const styles=['扇形飞羽 · 穿透追击','火莲爆裂 · 余烬灼烧','蓝晶碎冰 · 护身霜灯','金色裂地 · 近战破势','双雷落地 · 连锁电弧','飞星绕身 · 月蚀星碎'];
    const mechanics=['回翎每三轮命中追加羽刃，四轮齐射与回翎可叠加','余烬每半秒灼烧一次，共三跳，再次命中刷新次数','碎雪再击减速目标，范围 1.92 步，同一目标间隔 1.1 秒','震荡波及 2.65 步，震山前三层每层对墨主与异兽额外增伤 13%','首轮命中即落雷，随后每三轮一次。电弧在 3.9 步内逐次跳转，每个目标只命中一次','首张即有飞星，最多五颗。每个目标有 0.29 秒的受击间隔，六层后燃灯强化四秒'];
    PATHS.forEach((p,i)=>add('构筑',p.name,styles[i],'style'+i,{起手:UPGRADES.find(u=>u.id===p.ids[0]).name,招式:mechanics[i],三层:p.perks[0],六层:p.perks[1],关联卡牌:p.ids.map(k=>UPGRADES.find(u=>u.id===k).name),专精色:p.color}));
    UPGRADES.forEach(u=>add('构筑',u.name,u.desc,'',{上限:u.max,效果:u.desc,路线:PATHS.find(p=>p.ids.includes(u.id))?.name||'通用',标识:u.id}));
    Object.entries(NAMES).forEach(([slot,all])=>all.forEach((names,i)=>add('装备与补给',RARITY[i].name+' · '+SLOT_NAME[slot],names.join(' · '),'',{名称:names,品质:RARITY[i],类型:slot,属性:{weapon:'伤害、暴击、攻速',armor:'生命、金币',boots:'移速、拾取',charm:'幸运、射程、暴击、金币'}[slot],价格基数:30+i*36,价格波动:'90% 至 115%',区域成长:'每折额外增加 10%'})));
    Object.values(POTIONS).forEach(p=>add('装备与补给',p.name,p.desc,'',{价格:p.price,按键:p.key}));
    add('系统配置','硬直与破势','打断、击退与墨主破势','style3',{
      普通直击:'初始 35 毫秒、击退 0.13 步。前 12 次选牌每次增加 10 毫秒和 0.045 步。',
      叩山:'每层再增加 60 毫秒、0.25 步，最多三层。暴击、震波与雷击另有加成，单次上限 420 毫秒、1.92 步。',
      打断:'单次硬直达到 140 毫秒，可打断普通敌人的冲刺、俯冲和蓄力。硬直结束后普通敌人有 0.39 秒抗性。',
      异兽:'普通异兽承受 55% 控制，领地首领承受 36%，硬直结束后有 0.78 秒抗性。',
      墨主:'免疫位移。金条积满 100 点，等到追击或收招时延长 0.68 秒破绽，随后 6 秒不再积累。',
      基础破势值:'（3 + 前十二次选牌数 × 0.44 + 前六层震山 × 1.65）×（1 + 破甲层数 × 0.35）'
    });
    add('系统配置','地图与光影','连续纸面 · 昼夜 · 水与冰','lake',{TILE,CHUNK,R_REVEAL,R_PRESENT,MAX_TILES,ARENA_R,SEED,纸面色板:C,地貌:BIOMES,水面:'倒映角色网格、扰动岸线、脚步涟漪与波光',冰面:'裂纹、冰蓝高光与角色倒影',立体特效上限:'低档 58，高档 118',生态数量:'陆地 4 或 7，浅滩另有 2 只水生动物'});
    add('系统配置','等级曲线','Lv.1 到 Lv.30 · 每级数值','frozen',Object.fromEntries(Array.from({length:30},(_,i)=>{const n=i+1;return ['Lv.'+n,'升级 '+xpNeed(n)+'　伤害 ×'+playerDmgMul(n).toFixed(2)+'　额外生命 '+playerHpAdd(n)+'　减伤 '+(100*defPct(n)).toFixed(1)+'%　同级基础经验 '+enemyXp(n)];})));
    add('系统配置','同行与补给','微信好友榜 · 可选激励视频','hero',{排行:'最高收复折数降序，十折通关用时升序，成绩改善才更新',广告:'商店、额外换牌、章节奖励、补给、试用灯彩。未配置广告位时隐藏。',频率:'每折至多领取一次，每个位置每局至多一次',触发:'主动点击，完整播放后发奖'});
    renderer.dispose();
    return {items,pics,zones};
  });
  const screenshots=[
    ['cover','封面与续读','新游戏、书签与好友榜'],['joystick','漫游与摇杆','半径 46 像素，死区 14%，松手归零'],
    ['seal','燃灯','冷却 10 秒，清弹并短暂无敌，五连破减 1.5 秒'],['route','灯路图','追踪目标、随时拆信和返回主线'],
    ['dyes','纸灯彩铺','初照、青萤与绯樱，收藏进度跨局保留'],['pick','选牌','首封信提供两组起手牌，后续每次选牌可免费换一组'],['new-paths','切换流派','震山、鸣雷、星环，起手可来回切换'],
    ['boss','墨主战','预警线、血条拖尾与阶段切换'],['reward','家书与奖励','撤墙后可从行程择时领取，结局直接展开'],
    ['npc','驿客对话','两种回答，书签保存选择'],['house','驿舍搜寻','翻柜得 12 金与回血药，读信得 30 金，另有 35% 概率获得装备'],
    ['shop','纸摊','首折和偶数折必出，其他折有 60% 概率出摊。每局一件旅人赠礼。'],
    ['pause','旅人手记','装备、构筑、灯彩、战绩与本局状态']
  ];
  const files={lake:'field-390-bridge',frozen:'field-390-ice',echo:'canvas-390-echo',patch:'canvas-390-patch',board0:'canvas-390-lamps'};
  for(const [id,name,sub] of screenshots){
    const img='screen'+id;files[img]='canvas-390-'+id;
    out.items.push({cat:'交互界面',name,sub,img,params:{实机比例:'390 × 844',来源:'本地微信画布适配测试',功能:sub},region:[]});
  }
  const audio=fs.readFileSync('js/audio.js','utf8');
  const track=key=>JSON.parse(audio.match(new RegExp('const '+key+'=(.*?);'))[1]);
  out.items.push({cat:'系统配置',name:'纸音与节奏',sub:'漫游、战斗和短音效',img:'bells',region:[],params:{声部上限:13,音阶:track('NOTES'),探索曲谱:track('THEME'),战斗曲谱:track('BATTLE'),事件:[...audio.matchAll(/case '([^']+)':/g)].map(m=>m[1]),触发最短间隔_秒:audio.match(/const LIMITS=\{(.*?)\}/)[1].split(',')}});
  for(let i=0;i<6;i++)files['style'+i]='path-style-'+i;
  for(let i=1;i<10;i++)files['board'+i]='field-390-puzzle'+i;
  for(const [k,f] of Object.entries(files)){
    const uri='data:image/png;base64,'+fs.readFileSync('logs/'+f+'.png').toString('base64');
    out.pics[k]=await page.evaluate(async ([url,full])=>{
      const im=new Image();im.src=url;await im.decode();
      const c=document.createElement('canvas');c.width=356;c.height=285;
      if(full){c.width=300;c.height=Math.round(300*im.height/im.width);c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/webp',.84);}
      const w=im.width;
      c.getContext('2d').drawImage(im,0,im.height*.465-w*.4,w,w*.8,0,0,356,285);
      return c.toDataURL('image/webp',.86);
    },[uri,k.startsWith('screen')]);
  }
  for(const row of out.items)assert.ok(!row.img||out.pics[row.img]?.length>250,row.name+' 缺图 '+row.img);
  const html=fs.readFileSync('tools/atlas.html','utf8').replace('/*CATALOG*/',()=>JSON.stringify(out).replaceAll('<','\\u003c'));
  fs.writeFileSync(dir+'/papertrails.html',html);
  const counts=Object.fromEntries([...new Set(out.items.map(x=>x.cat))].map(c=>[c,out.items.filter(x=>x.cat===c).length]));
  console.log(out.items.length,Object.keys(out.pics).length,counts);
  assert.equal(counts.生灵,24);assert.equal(counts.机关,12);assert.equal(counts.领地首领,30);assert.equal(counts.墨怪与异兽,43);
}finally{await browser.close()}
