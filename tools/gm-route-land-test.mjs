import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {makeLand} from '../js/lantern-land.js';
import {mountainPass} from '../js/lantern-mountain.js';
import {sceneFor} from '../js/gm-scenes.js';
import {fromScene,readPlan} from '../js/gm-route-data.js';
import {applyRoute,pointProblem,routeLeg,snapPoint} from '../js/gm-route-land.js';
import {rng} from '../js/util.js';

function walk(l,leg){
  assert.ok(leg.length>=2);
  for(let i=1;i<leg.length;i++){
    const a=leg[i-1],b=leg[i],count=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.1);
    let prev=a;
    for(let j=1;j<=count;j++){
      const x=a.x+(b.x-a.x)*j/count,z=a.z+(b.z-a.z)*j/count;
      const obj={x,z,prevX:prev.x,prevZ:prev.z};
      if(l.pass)l.constrain(obj,true,false);else l.resolve(obj);
      // 转山自动顺弯允许少量横移，穿墙、踩深水和撞房子则不允许。
      assert.ok(Math.hypot(obj.x-x,obj.z-z)<(l.pass?.13:.0001),'路线碰撞 '+[l.id,l.page,x,z]);
      prev=obj;
    }
  }
}

for(const seed of [0,1,46,94,230,14567,0xffffffff]){
  for(let n=0;n<=10;n++){
    const l=makeLand(seed,n);
    if(!n)mountainPass(l);
    const plan=readPlan(fromScene(seed,sceneFor(l,n)),l);
    const base=()=>[l.id,l.roads,l.crossings,l.paths.map(p=>p.map(o=>[o.x,o.z])),l.nodes.map(o=>o.road)];
    const before=JSON.stringify(base());
    applyRoute(l,plan);
    assert.equal(JSON.stringify(base()),before,'原种子的地形、路网应保留');
    assert.equal(l.gmLegs.length,plan.points.length-1);
    for(const leg of l.gmLegs)walk(l,leg);
    if(n>1)continue;
    if(n){
      const a={x:32,z:24},b={x:66,z:58};
      assert.deepEqual(routeLeg(l,a,b),[a,b]);
      assert.ok(routeLeg(l,l.master,l.home).length>2);
      assert.ok(routeLeg(l,{x:16,z:-20},{x:16,z:20}).length>2);
      for(const p of l.hamlets)for(const kind of ['ambush','boss','territory'])
        assert.ok(pointProblem(l,{x:p.x,z:p.z,kind}));
      assert.ok(pointProblem(l,{x:l.town.left,z:l.town.z}));
      assert.ok(pointProblem(l,l.blocked[0]));
    }else{
      assert.ok(pointProblem(l,{x:23,z:30}));
      walk(l,routeLeg(l,l.home,l.end));
      walk(l,routeLeg(l,l.end,l.home));
    }
    const r=rng(seed+44);
    const pick=()=>snapPoint(l,n?{x:(2*r()-1)*l.halfX,z:(2*r()-1)*l.halfZ}:{x:12*r()-6,z:104*r()-7.6});
    for(let i=0;i<40;i++){
      const a=pick(),b=pick();
      assert.equal(pointProblem(l,a),'');assert.equal(pointProblem(l,b),'');
      walk(l,routeLeg(l,a,b));
    }
  }
}
console.log('GM 地形通过 · 77 个默认方案、560 对随机落点、桥梁、村门和山道');

// 在真实浏览器比较地表纹理与碰撞树位，避免只验证编辑器里的线。
if(process.argv.includes('--web')){
  const {default:puppeteer}=await import('puppeteer-core');
  const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage();
    await page.goto(pathToFileURL('dist/gm.html')+'?test=1&seed=14567');
    await page.waitForFunction(()=>window.__ready);
    await page.evaluate(()=>{
      const g=window.__pt.game(),gm=g.gm;
      cancelAnimationFrame(g.raf);
      gm.selectPage(1);gm.enter('roam');
      const original=g.story.land.trees;
      const run=(x,count)=>{
        gm.planned={version:1,seed:14567,page:1,points:[
          {x:16,z:20,name:'起点',kind:'path',radius:10,mobs:[],boss:''},
          {x,z:-24,name:'林地',kind:'ambush',radius:10,mobs:[{type:'cap',count}],boss:''}
        ]};
        gm.enter('route');
        const {land:l,stage:s}=g.story;
        const expected=original.filter(o=>!l.gmRoad.near(o.x,o.z,2.36));
        if(JSON.stringify(l.trees)!==JSON.stringify(expected))throw Error('路外树位变化或树木占道');
        const canvas=s.floor.material.map.image;
        return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      };
      const first=run(21,3);
      // 同一画布反复栅格化时，边缘像素上可能出现 1 个色阶的舍入差异。
      const changed=next=>first.some((value,i)=>Math.abs(value-next[i])>1);
      if(changed(run(21,29)))throw Error('更改数量改动了地面');
      if(!changed(run(-35,3)))throw Error('更改路径未重绘地面');
    });
    console.log('GM 地形 Chrome 通过 · 同路线改怪不改地表，改道路仅挪开挡路的树');
  }finally{await browser.close();}
}
