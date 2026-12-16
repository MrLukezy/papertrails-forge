// 直接检查网页送给 WebGL 的矩阵和透明度，避免把改矮模型误判为透明。
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const browser=await puppeteer.launch({headless:true,
  executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.setViewport({width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await page.evaluateOnNewDocument(()=>{let s=128;Math.random=()=>(s=s*16807%2147483647)/2147483647});
  await page.goto(process.argv[2]||'http://127.0.0.1:8806/?test=1');
  await page.waitForFunction('window.__ready');
  const results=await page.evaluate(async()=>{
    const {TILE}=await import('/js/config.js');
    const pt=window.__pt,g=pt.game(),w=g.world,r=g.rogue;
    cancelAnimationFrame(g.raf);pt.start();g.skipIntro();pt.god();
    const draw=g.renderer.render.bind(g.renderer);
    g.renderer.render=()=>{};
    const check=(ok,msg)=>{if(!ok)throw Error(msg)};
    const step=n=>{for(let i=0;i<n;i++){
      if(g.state==='pick')pt.pickUpgrade(0);
      g.step(1/60);
    }};
    const go=(x,z)=>{
      pt.teleport(x,z);g.camLook.set(x,.6,z+1.2);step(20);
      draw(g.scene,g.camera);
    };
    function sample(prop){
      const solid=w.propMesh[prop.kind],faded=w.faded[prop.kind]?.mesh;
      const matches=[];
      for(const m of [solid,faded].filter(Boolean)){
        const a=m.instanceMatrix.array;
        for(let i=0;i<m.count;i++){
          const j=i*16;
          if(Math.hypot(a[j+12]-prop.x,a[j+14]-prop.z)>.001)continue;
          const alpha=m===solid?1:m.geometry.attributes.propAlpha.getX(i);
          if(m===faded)check(m.visible&&m.material.transparent&&!m.material.depthWrite&&m.geometry===solid.geometry,'透明批次');
          matches.push({alpha,up:a[j+5]/prop.s,lean:a[j+6]/prop.s});
        }
      }
      check(matches.length===1,prop.kind+' 在原位置应只绘制一次 '+JSON.stringify(matches));
      return matches[0];
    }
    r.wildT=1e4;
    go(r.guide.x,r.guide.z);
    const npc=r.stop.npc;
    go(npc.x,npc.z+1);
    const findTree=()=>w.list.flatMap(t=>t.props).find(p=>
      ['tree','pine'].includes(p.kind)&&!w.reserved(p)&&Math.hypot(p.x-g.player.x,p.z-g.player.z)<8);
    const tree=findTree(),{x,z}=tree;
    go(x+.35,z-1.1);
    const near=sample(tree);
    check(near.alpha>.25&&near.alpha<.5&&near.up>.999,'贴身保持原高且半透');
    const at=(dz,boss=null)=>{
      w.update(1/60,x,z+dz,g.camera,boss);
      return sample(tree);
    };
    const middle=at(1.8),clear=at(5),edge=w.revealR*TILE;
    check(near.alpha<middle.alpha&&middle.alpha<1&&clear.alpha===1&&clear.up>.999,'离开树荫渐变回实色');
    const tilting=at(edge-2),far=at(edge);
    check(tilting.up<.9&&tilting.up>.2&&far.up<.08&&far.lean<-.99,'仅远景绕根部倾倒');
    check(at(edge-2).up===tilting.up&&at(4).up>.999&&at(0).alpha===near.alpha,'折返立起');
    const boss=at(6,{x,z});
    check(boss.alpha<.5&&boss.up>.999,'首领旁边的树不压扁');
    g.view=2;go(x,z-3.1);
    check(sample(tree).alpha<.6,'低视角前景遮挡');
    g.view=0;
    // 同一位置依次放入不同场景物件，覆盖随机地图上本次没有生成的种类。
    const original=tree.kind;
    const standing=['lantern','sign','windmill','house','snowman','cactus','reed','bush','pine','tree','blossom','snowpine'];
    for(const kind of Object.keys(w.propMesh)){
      tree.kind=kind;
      const close=at(-.8),blocking=at(5,{x,z}),away=at(edge),back=at(0);
      check([close,blocking,back].every(m=>Math.abs(m.up-1)<.001&&!m.lean),kind+' 近景或折返时形变');
      if(kind==='house'){
        check([close,blocking,back,away].every(m=>m.alpha===1),'房屋应保持实色');
      }else if(standing.includes(kind)||kind==='rock'||kind==='mushroom'){
        check(close.alpha<.6&&blocking.alpha<.5&&back.alpha<.5&&away.alpha===1,kind+' 遮挡未正确半透');
      }
      if(standing.includes(kind))check(away.lean<-.99,kind+' 远景未折下');
      if(kind==='lantern'||kind==='house')draw(g.scene,g.camera);
    }
    tree.kind=original;
    for(const key of ['jade','lamp','house','sign0']){
      const item=g.meadow.standees.find(t=>t.key===key&&(key==='sign0'||t.anchor.position.z===npc.z));
      const {mesh,anchor}=item;
      go(anchor.position.x+item.x,anchor.position.z+item.z-.85);
      check(mesh.visible&&mesh.scale.y===1&&!mesh.rotation.x&&!anchor.material.transparent,key+' 独立于固定布景');
      if(key==='house')check(!mesh.material.transparent&&mesh.material.depthWrite,'庭院纸屋保持实色');
      else check(mesh.material.transparent&&mesh.geometry.attributes.propAlpha.getX(0)<.5,key+' 单独淡出');
    }
    const bridge=r.stop.bridge;
    go(bridge.x-1.86,bridge.z+bridge.half-.8);
    const lamps=g.meadow.standees.filter(t=>t.key==='lamp'&&t.anchor.position.z===bridge.z&&t.anchor!==g.meadow.bridgeHouse);
    check(lamps.length===2&&lamps[0].mesh.material.transparent&&!lamps[1].mesh.material.transparent,'桥头路灯各自半透');
    pt.goStele();step(3);pt.bossNow();step(7);pt.hurtBoss(1e9);step(92);pt.approachPortal();step(161);
    // 冻结投影，在同一帧对比有无旅人的颜色缓冲，捕捉着色器把旅人画到屋顶上的回归。
    const tower=w.regions[0].stop.stele;
    const gl=g.renderer.getContext(),wpx=gl.drawingBufferWidth,hpx=gl.drawingBufferHeight;
    function heroPixels(dx,dz){
      go(tower.x+dx,tower.z-1.67+dz);
      const read=()=>{
        const rgba=new Uint8Array(wpx*hpx*4);
        gl.readPixels(0,0,wpx,hpx,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
        return rgba;
      };
      const withHero=read();
      const shadows=g.renderer.shadowMap;
      const auto=shadows.autoUpdate;
      shadows.autoUpdate=g.playerGroup.visible=false;
      draw(g.scene,g.camera);
      const withoutHero=read();
      g.playerGroup.visible=true;
      shadows.autoUpdate=auto;
      let pixels=0;
      for(let i=0;i<withHero.length;i+=4){
        if(withHero[i]!==withoutHero[i]||withHero[i+1]!==withoutHero[i+1]||withHero[i+2]!==withoutHero[i+2])pixels++;
      }
      return pixels;
    }
    const behind=heroPixels(0,-2.3),side=heroPixels(1.34,-2.3),front=heroPixels(0,1.8);
    check(behind===0 && side>0 && side<front && front>100,'钟楼遮挡异常 '+JSON.stringify({behind,side,front}));
    go(r.stop.npc.x,r.stop.npc.z);
    const second=findTree();
    go(second.x,second.z-1);
    check(g.meadow.active&&g.meadow.forest&&sample(second).alpha<.5,'松林纸片树材质');
    go(x,z-1);
    check(g.meadow.active&&sample(tree).alpha<.5,'返回初灯恢复纸片树');
    w.clear();
    check(Object.values(w.faded).every(b=>!b.mesh.visible&&!b.mesh.count),'清空半透明批次');
    return {types:Object.keys(w.propMesh).length,near,middle,clear,tilting,far,behind,side,front};
  });
  assert.deepEqual(errors,[]);
  console.log('SCENERY PASS',results);
}finally{await browser.close()}
