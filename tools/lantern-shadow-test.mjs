import assert from 'node:assert/strict';
import {ShadowDuel} from '../js/lantern-shadow.js';

function scene(){
  const hits=[],effects=[],casts=[],p={x:0,z:3.25},leader={x:0,z:-2.3};
  const g={player:p,hitStop:0,sfx(){},reducedMotion:false,
    fx:{wave(){},draw(...args){effects.push(args)}},
    hurtPlayer(amount,name){hits.push({amount,name,time:b.t,inv:p.inv})}};
  const b=g.story={leader,g,t:0,stage:{afterglow:{pulse(){}},core:{scale:{setScalar(){}}}},
    clamp(){},body:{position:{},rotation:{}}};
  const duel=new ShadowDuel(b);
  function step(dt){
    const last=duel.cast;
    b.t+=dt;
    const text=duel.tick(dt);
    b.body.position.y=b.body.rotation.z=0;
    duel.pose();
    effects.length=0;
    duel.draw(g.fx);
    assert.ok(effects.length<68,'低配画布仍有空间绘制角色和技能');
    for(const a of effects)assert.ok(a.slice(0,9).every(Number.isFinite));
    const cast=duel.cast;
    if(cast&&last!==cast)casts.push(cast);
    if(cast&&duel.age<cast.wind){
      assert.ok(text.includes(cast.name)&&text.includes(cast.tip));
      assert.ok(effects.length>=4,'蓄力时地面已有提示');
    }
    return cast;
  }
  return {step,p,b,hits,casts,effects,duel};
}

for(const fps of [20,30,60]){
  const dt=1/fps;
  {
    const {step,b,hits,casts,effects,duel}=scene();
    while(b.t<11.65)step(dt);
    assert.deepEqual(casts.map(c=>c.name),['裂灯爪','坠星灯','食月环','蚀灯阵','百灯潮']);
    assert.deepEqual(hits.map(h=>h.name),casts.map(c=>c.name),'站桩时每招只受一次伤');
    assert.deepEqual(hits.map(h=>h.amount),[4,4,3,4,4]);
    let t=.46;
    for(const [i,c] of casts.entries()){
      assert.ok(hits[i].time>=t+c.wind-1e-6&&hits[i].time<=t+c.wind+c.travel+dt);
      t+=c.wind+c.travel+c.rest;
    }
    b.cut={};effects.length=0;duel.draw(b.g.fx);
    assert.equal(effects.length,0,'吸灯特写不残留地面预警');
  }
  // 单独给每招相同的起手位，亮起预告后再走位。故意留到打击之后才走回落点。
  for(let i=0;i<5;i++){
    const {step,hits,duel,p}=scene();
    duel.index=i;
    while(!duel.cast)step(dt);
    const c=duel.cast;
    while(duel.age<c.wind+c.travel){
      if(duel.age>.16){
        if(c.id==='claw')p.x=Math.min(1.7,p.x+dt*6);
        if(c.id==='fall')p.z=duel.age>c.wind?3.25:Math.min(5.25,p.z+dt*6);
        if(c.id==='ring'){
          p.inv=duel.age>=c.wind&&duel.age<c.wind+.47;
          if(p.inv)p.z-=dt*9;
        }
        if(c.id==='seal')p.z=Math.max(c.z+1.9,p.z-dt*6);
        if(c.id==='wall')p.x=Math.min(c.gate,p.x+dt*6);
      }
      step(dt);
    }
    assert.equal(hits.filter(h=>!h.inv).length,0,c.name+' 按预警规避');
    if(c.id==='ring')assert.equal(hits.length,1,'翻滚穿环期间只请求一次伤害');
  }
  {
    // 模拟满血、霜灯冷却和持续满速吸血的最有利情况。实际扣血、过场由主线网页回归覆盖。
    const {step,b,hits}=scene();
    let hp=13,ward=0,heal=Infinity;
    while(hp>0&&b.t<20){
      const count=hits.length;
      step(dt);
      if(b.t>=heal){hp=Math.min(13,hp+1);heal=b.t+1.45;}
      if(hits.length>count){
        if(b.t>=ward)ward=b.t+10;
        else{hp-=hits.at(-1).amount;heal=b.t+1.6;}
      }
    }
    assert.ok(hp<=0&&b.t>=12&&b.t<=18,'长影连招足以击倒不走位的阿绫 '+b.t);
    console.log(fps+' fps · 站桩 '+b.t.toFixed(2)+' 秒 · '+hits.map(h=>h.time.toFixed(2)).join(' / '));
  }
}
console.log('长影通过 · 五招与反制 · 霜灯、翻滚、吸血 · 20/30/60 fps');
