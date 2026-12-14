// 用本机模拟事件验证游戏五个广告入口，不加载广告素材、不使用线上广告位。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.evaluateOnNewDocument(()=>{window.__PT_AD_UNITS__={reroll:'cards',shop:'shop',supply:'medicine',dye:'dye',chapter:'gold'};});
  await page.goto(process.argv[2]||'http://127.0.0.1:8806/?test=1');
  await page.waitForFunction(()=>window.__ready);
  const result=await page.evaluate(async()=>{
    const pt=window.__pt,g=pt.game(),r=g.rogue;
    cancelAnimationFrame(g.raf);
    g.ensureAudio=()=>{};pt.start();
    let complete,fail,shows=0;
    const wait=()=>new Promise(resolve=>setTimeout(resolve,0));
    const ids=[];
    window.wx={createRewardedVideoAd:({adUnitId})=>{ids.push(adUnitId);return ({
      onClose:f=>complete=f,onError:f=>fail=f,offClose:()=>{},offError:()=>{},
      load:()=>Promise.resolve(),show:()=>{shows++;return Promise.resolve();}
    });}};
    const click=id=>document.getElementById(id).click();
    g.offerUpgrade();click('reroll-ad');
    const initial=g.offer;
    click('reroll-ad');click('reroll-ad');await wait();
    const once=shows===1;
    complete({isEnded:false});
    const skipped=g.offer===initial;
    click('reroll-ad');await wait();fail();
    const failed=g.offer===initial;
    click('reroll-ad');await wait();complete({isEnded:true});
    const hand=g.offer;
    complete({isEnded:true});click('reroll-ad');await wait();
    const delivered=hand!==initial && g.offer===hand && shows===3 && r.adUses.reroll===1;
    g.chooseUpgrade(0);
    r.gold=0;r.giftUsed=true;
    g.openShop();
    const goods=()=>document.querySelector('#shop-list .shop-card').click();
    goods();goods();await wait();
    const quota=shows===3 && !r.merchant.stock[0].sold;
    g.closeShop();
    r.zoneIndex=1;r.placeMerchant(true);g.openShop();
    goods();await wait();
    const confirm=shows===3;
    goods();await wait();complete({isEnded:true});
    const bought=r.merchant.stock[0].sold && shows===4 && r.adUses.shop===2;
    g.closeShop();
    r.zoneIndex=2;
    g.player.inv=0;g.hurtPlayer(100,'debug');
    const hp=r.potions.heal, atk=r.potions.fury;
    click('ad-supply');await wait();complete({isEnded:true});
    const revived=g.state==='play' && r.potions.heal===hp+2 && r.potions.fury===atk+1 && shows===5;
    g.restart();
    g.offerUpgrade();click('reroll-ad');click('reroll-ad');await wait();
    g.chooseUpgrade(0);
    complete({isEnded:true});
    const stale=g.state==='play' && !r.adUses.reroll;
    click('route-btn');click('fold-8');click('fold-2');await wait();complete({isEnded:true});
    const dyed=g.look===2 && r.trial===2 && r.adUses.dye===1 && g.collection.active===0;
    click('fold-9');click('fold-9');r.zoneIndex=1;r.enterExplore(false);
    const expired=g.look===0 && !r.trial;
    const pageReward=r.zone;
    g.offerUpgrade(pageReward);
    const balance=r.gold;
    click('chapter-ad');await wait();complete({isEnded:true});complete({isEnded:true});
    const chapter=r.gold===balance+30 && g.state==='pick' && !document.getElementById('chapter-ad').classList.contains('on');
    const units=ids.join(',')==='cards,shop,medicine,dye,gold';
    return {chapter,units,once,skipped,failed,delivered,quota,confirm,bought,revived,stale,dyed,expired};
  });
  console.log(result);
  for(const [key,val] of Object.entries(result))assert.ok(val,key);
  assert.deepEqual(errors,[]);
  console.log('REWARD TEST: PASS');
}finally{await browser.close();}
