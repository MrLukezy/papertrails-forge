// 对实际驿站和地图块采样，检查固定地标、随机建筑的间距与重访一致性。
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
  const page=await browser.newPage();
  await page.goto(process.argv[2]||'http://127.0.0.1:8806/?test=1');
  await page.waitForFunction('window.__ready');
  const data=await page.evaluate(async()=>{
    const {buildingAt}=await import('/js/world.js');
    const {TILE}=await import('/js/config.js');
    const pt=window.__pt,g=pt.game(),r=g.rogue;
    cancelAnimationFrame(g.raf);
    pt.start();
    const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
    let fixed=Infinity,random=Infinity,clear=Infinity,visits=0;
    const gaps=[];
    for(let i=0;i<10;i++){
      if(i){
        pt.teleport(i%2?43:-63,32-i*137);
        r.zoneIndex=i;r.enterExplore(false);
      }
      const s=r.stop,sites=[s.npc,s.shrine,s.shop,s.puzzle,s.chimes,s.stele].filter(Boolean);
      for(let j=0;j<sites.length;j++)for(let k=j+1;k<sites.length;k++)fixed=Math.min(fixed,dist(sites[j],sites[k]));
      if(!i)gaps.push(...[dist(s.shrine,s.puzzle),dist(s.puzzle,s.chimes),dist(s.chimes,s.stele)].map(x=>+x.toFixed(2)));
      const tx=Math.round(s.puzzle.x/TILE),tz=Math.round(s.puzzle.z/TILE),found=[];
      for(let x=tx-94;x<tx+94;x++)for(let z=tz-94;z<tz+94;z++){
        // 候选范围会跨越折界，核对该坐标所属的驿站。
        const owner=g.world.regionAt(z*TILE).stop;
        const kind=buildingAt(x,z,owner);
        if(!kind)continue;
        const here={x:x*TILE,z:z*TILE};
        const tile=g.world.spawnTile(x,z);
        if(tile.props.length!==1 || tile.props[0].kind!==kind || tile.colliders.length!==1)throw Error('建筑与碰撞不一致');
        if(buildingAt(x,z,owner)!==kind)throw Error('重复加载时的建筑不一致');
        for(const p of found)random=Math.min(random,dist(here,p));
        for(const p of owner.landmarks)clear=Math.min(clear,dist(here,p));
        found.push(here);visits++;
      }
      g.world.clear();
    }
    return {fixed,random,clear,visits,gaps};
  });
  console.log(data);
  assert.ok(data.fixed>=32 && data.random>=30 && data.clear>=28 && data.visits>400);
  assert.ok(data.gaps[0]>38 && data.gaps[1]>=50 && data.gaps[2]>=45);
  console.log('LAYOUT PASS');
}finally{await browser.close();}
