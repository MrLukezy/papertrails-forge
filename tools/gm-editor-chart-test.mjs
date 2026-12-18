// 在真实 Canvas 上检查旋转山道、第一册、缩放、移动视口与 CSS 不同尺寸时的坐标。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import puppeteer from 'puppeteer-core';

const bundle=await build({
  stdin:{contents:`
    import {drawEditor} from './js/gm-chart.js';
    import {makeLand} from './js/lantern-land.js';
    import {mountainPass} from './js/lantern-mountain.js';
    Object.assign(window,{drawEditor,makeLand,mountainPass});`,resolveDir:process.cwd()},
  write:false,bundle:true,platform:'browser'
});
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
  const page=await browser.newPage();
  await page.setViewport({width:1200,height:900});
  await page.setContent('<body style="margin:0"><img id="valley-art" hidden src="data:image/webp;base64,'+
    readFileSync('assets/lantern/valley-art.webp').toString('base64')+'"><canvas width="1200" height="900"></canvas></body>');
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  for(const n of [0,1]){
    const count=await page.evaluate(n=>{
      const canvas=document.querySelector('canvas'),seed=14567;
      const land=makeLand(seed,n);
      if(!n)mountainPass(land);
      const data=n?[[24,16,'东林起点'],[12,24,'红灯穗'],[4,34,'东门'],[-4,44,'灯铺师父'],
        [-16,34,'西门'],[-16,20,'林间空地','ambush',10],[-44,-32,'渡口守卫','territory',3],[40,-32,'街灯兽','boss']]:
        [94,83,71,60,48,36,25,15,3].map((z,i)=>[land.pass.center(z),z,i===0?'灯市外':i===8?'夜市长影':'山路伏击 '+i,i===8?'boss':'ambush',i===8?0:i+5]);
      const points=data.map(([x,z,name,kind='path',count])=>({x,z,name,kind,mobs:count?[{type:n?'cap':'slime',count}]:[],radius:14}));
      const plan={seed,page:n,points};
      const included=points.map(({x,z})=>({x,z}));
      for(const width of [1200,600]){
        canvas.width=width;canvas.height=width*.75;
        for(const zoom of [1,2.5,4]){
          const center=zoom===1?undefined:points[4];
          const map=drawEditor(canvas,land,plan,{selected:4,center,zoom});
          if(!map.pins.length||map.inside({x:width*.5,y:width*.74}))throw Error('编辑图范围错误');
          if(zoom===1&&map.pins.length!==points.length)throw Error('全图未收齐点位');
          for(const [i,p] of included.entries()){
            const projected=map.xy(p),round=map.world(projected);
            if(Math.hypot(p.x-round.x,p.z-round.z)>1e-7)throw Error('逆变换坐标漂移');
            if(zoom===1&&!map.inside(projected))throw Error('落点不在地图中');
            if(map.pins.some(o=>o.index===i)&&map.hit(projected)?.index!==i)throw Error('编号未命中 '+i);
          }
          for(const {index,box:{x,y,w,h}} of map.pins){
            if(map.hit({x:x+w*.5,y:y+h*.5})?.index!==index)throw Error('文字未命中 '+index);
          }
        }
      }
      canvas.width=1200;canvas.height=900;
      const plain=drawEditor(canvas,land,{...plan,points:[]});
      const before=canvas.toDataURL();
      const view=drawEditor(canvas,land,plan,{selected:5,hover:n?{x:12,z:12}:null});
      if(canvas.toDataURL()===before)throw Error('未绘制连线与点位');
      drawEditor(canvas,land,{...plan,points:[]});
      if(canvas.toDataURL()!==before)throw Error('编辑污染底图');
      if(view.xy(points[0]).x!==plain.xy(points[0]).x)throw Error('编辑改变世界坐标');
      const shared={...plan,points:[points[1],points[4],{...points[4],name:'同地伏击',kind:'ambush'}]};
      const cluster=drawEditor(canvas,land,shared,{center:points[4],zoom:4,selected:1});
      for(const pin of cluster.pins){
        if(cluster.hit(pin)?.index!==pin.index)throw Error('同格编号被遮挡');
      }
      drawEditor(canvas,land,plan,{selected:5});
      return view.pins.length;
    },n);
    assert.equal(count,n?8:9);
    if(process.env.SHOTS)await page.screenshot({path:'logs/gm-editor-chart-'+n+'.png'});
  }
  console.log('GM 编辑图通过，山道与谷地的点位、缩放、逆变换、地形隔离均已验证');
}finally{await browser.close();}
