// 不依赖参考答案求最短步数，检查题面、回退与提示。不需要启动游戏或渲染。
import assert from 'node:assert/strict';
import {makeBoard,actBoard,slideEnds,tickEcho,listening} from '../js/puzzles.js';
import {STOPS} from '../js/expedition.js';
const step=(b,i)=>actBoard(b,i+10);
const snapshot=b=>JSON.stringify([b.bits,b.path,b.actions]);
function countSolutions(b){
  const {kind,n,pieces}=b.rule;
  let wins=0;
  if(kind==='lamp'||kind==='ice'){
    const seen=new Set();
    const queue=[b];
    for(let k=0;k<queue.length;k++){
      const cur=queue[k];
      if(cur.solved)return {shortest:cur.actions.length};
      const choices=kind==='lamp'?Array.from({length:n*n},(_,j)=>j):slideEnds(cur);
      for(const i of choices){
        const copy={...cur,actions:cur.actions.slice(),path:cur.path.slice()};
        step(copy,i);
        const mark=kind==='lamp'?copy.bits:copy.path.at(-1);
        if(!seen.has(mark)){seen.add(mark);queue.push(copy);}
      }
    }
    throw Error('找不到可行解');
  }
  function search(b,start=0){
    if(b.solved){wins++;return;}
    for(let i=start;i<(pieces||n*n);i++){
      if(b.path.includes(i))continue;
      if(kind==='tree' && Math.floor(i/n)!==b.actions.length)continue;
      const copy={...b,actions:b.actions.slice(),path:b.path.slice()};
      step(copy,i);
      if(copy.actions.length===b.actions.length+1)search(copy,kind==='line'?0:i+1);
    }
  }
  search(b);
  return {wins};
}

const kinds=new Set();
for(let z=0;z<10;z++){
  const b=makeBoard(z),{kind,guide}=b.rule;
  kinds.add(kind);
  const proof=countSolutions(b);
  if(proof.shortest)assert.equal(proof.shortest,guide.length-b.path.length);
  else assert.equal(proof.wins,1);
  const initial=snapshot(b);
  step(b,guide[b.path.length]);actBoard(b,7);
  assert.equal(snapshot(b),initial);
  step(b,guide[b.path.length]);actBoard(b,6);
  assert.equal(snapshot(b),initial);
  for(let k=0;k<30&&!b.solved;k++){
    const before=snapshot(b);
    actBoard(b,8);
    assert.equal(snapshot(b),before);
    assert.ok(b.tip>=0);
    step(b,b.tip);
  }
  assert.ok(b.solved);
  const end=snapshot(b);
  actBoard(b,7);step(b,1);assert.equal(snapshot(b),end);
  console.log(z+1,STOPS[z][1],b.rule.name,proof);
}
assert.equal(kinds.size,5);
const echo=makeBoard('echo');
function hear(){
  const sounds=[];
  for(let i=0;i<200;i++)tickEcho(echo,1/30,v=>sounds.push(v));
  assert.ok(!listening(echo));
  return sounds;
}
step(echo,0);assert.equal(echo.actions.length,0);
const first=hear();
step(echo,(first[0]+1)%4);assert.equal(echo.mistakes,1);
step(echo,first[0]);actBoard(echo,8);
assert.deepEqual(hear(),first);assert.equal(echo.actions.length,1);
for(const i of first.slice(1))step(echo,i);
assert.equal(echo.round,1);
const second=hear();
for(const i of second)step(echo,i);
assert.ok(!echo.solved && echo.round===1);
actBoard(echo,6);assert.deepEqual(hear(),second);
for(const i of second.reverse())step(echo,i);
assert.ok(echo.solved);
console.log('PUZZLES PASS · 十座奇观与回声廊两曲');
