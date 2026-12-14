// 每座奇观用独立题面。提示用的一条参考路线不参与判定，合法的其他解同样能开箱。
export const boards= [
  {kind:'lamp', name:'借火传灯', n:3, start:150, guide:[0,2,5,7,8]},
  {kind:'line', name:'飞羽寄信', n:4, rocks:[0,4,15], guide:[12,8,9,13,14,10,11,7,6,5,1,2,3]},
  {kind:'scale',name:'日晷配重', pieces:8, count:3, mass:15, heat:6, guide:[1,5,6]},
  {kind:'ice', name:'破冰引舟', n:5, rocks:[2,9,1,18,5,12], guide:[20,24,14,13,3,4]},
  {kind:'tree',name:'五色花圃', n:5, plots:'1334413444133320033200322', guide:[3,5,12,19,21]},
  {kind:'lamp', name:'万家灯火', n:4, start:1389, guide:[2,6,7,8,9,10,11]},
  {kind:'line', name:'双鱼衔书', n:5, rocks:[14,7], guide:[20,21,22,23,24,19,18,13,12,17,16,15,10,11,6,5,0,1,2,3,8,9,4]},
  {kind:'scale',name:'星沙天平', pieces:9, count:4, mass:22, heat:6, guide:[0,2,5,6]},
  {kind:'ice', name:'逆流归港', n:5, rocks:[12,17,10,9,13,2], guide:[20,15,16,1,0,5,8,3,4]},
  {kind:'tree',name:'四季归心', n:5, plots:'0022232222342224411144411', guide:[1,8,10,19,22]},
];

export const weights=[[3,2],[5,3],[9,1],[2,3],[8,2],[6,2],[4,1],[7,3],[1,1]];
export const bellNames='梅兰竹菊';
export const notes=[.89,1.06,1.33,1.59];
export const tunes=[[0,2,3,1],[2,0,3,1,2]];
export const instructions={
  lamp:['点一盏，它和上下左右同时明暗互换','把所有灯都点亮，已亮的灯也能点'],
  line:['从信封出发，点相邻的空格铺出邮路','只能横竖走，每格走一次，最后进朱印'],
  scale:['点选砝码，让重量和火苗都刚好达标','上方是重量，下方是火苗数，再点可取下'],
  ice:['点金箭头推船，遇冰山或岸边才停','船要停在红色渡口，路过不算'],
  tree:['每行、每列、每种字的花圃各种一株','花不能斜着挨在一起，再点可移走'],
  echo:['听四声，看铃上亮起的花纹','乐声停下后，照原来的顺序敲铃'],
};
export function makeBoard(zone){
  const rule=zone==='echo'?{kind:'echo',name:'风过四君子'}:boards[zone];
  const b={rule,round:0,mistakes:0,solved:false};
  resetBoard(b);
  return b;
}
export function resetBoard(b){
  const {kind,n,start}=b.rule;
  b.solved=false;
  b.actions=[];
  b.path=kind==='line'||kind==='ice'?[n*(n-1)]:[];
  b.bits=start||0;
  b.tip=-1;
  b.message='';
  if(kind==='echo') replay(b);
}

export function boardText(b){
  const {kind}=b.rule;
  return kind==='echo'&&b.round?['回声折返，把这五声从最后一声往前敲','最后响的铃先敲，最先响的铃最后敲']:instructions[kind];
}

function adjacent(i,j,n){
  return Math.abs(i%n-j%n)+Math.abs(Math.floor(i/n)-Math.floor(j/n))===1;
}
function has(b,i){return !!(b.bits & (1<<i));}
export function slideEnds(b){
  const {n,rocks}=b.rule, from=b.path[b.path.length-1],ends=[];
  for(const d of [-n,n,-1,1]){
    let j=from;
    while(j+d>=0 && j+d<n*n && adjacent(j,j+d,n) && !rocks.includes(j+d))j+=d;
    if(j!==from)ends.push(j);
  }
  return ends;
}
function conflicts(b,i){
  const {n,plots}=b.rule;
  for(let j=0;j<n*n;j++){
    if(!has(b,j))continue;
    const dx=Math.abs(i%n-j%n),dy=Math.abs(Math.floor(i/n)-Math.floor(j/n));
    if(!dy)return '这一行已经开花了';
    if(!dx)return '这一列已经开花了';
    if(plots[i]===plots[j])return '同字的花圃只能开一朵花';
    if(dx===1 && dy===1)return '两朵花不能斜着相邻';
  }
  return '';
}
export function totals(b){
  const {kind,n,pieces}=b.rule;
  let placed=0,mass=0,heat=0;
  for(let i=0;i<(kind==='scale'?pieces:n*n);i++)if(has(b,i)){
    placed++;
    if(kind==='scale'){mass+=weights[i][0];heat+=weights[i][1];}
  }
  return {placed,mass,heat};
}

export function replay(b){
  // 重听只影响播放，已奏对的音和已经过关的乐句都会留下。
  b.played=0;b.beat=.32;b.flash=-1;b.tip=-1;b.message='';
}
export function phrase(b){return tunes[b.round];}
export function listening(b){return b.played<phrase(b).length || b.beat>0;}
export function tickEcho(b,dt,sound){
  if(b.solved || b.beat<=0)return false;
  b.beat=Math.max(0,b.beat-dt);
  if(b.beat>0)return false;
  const song=phrase(b);
  if(b.played===song.length){b.flash=-1;return true;}
  b.flash=song[b.played++];
  sound(b.flash);
  b.beat=.82;
  return true;
}
function nextNote(b){
  const song=phrase(b);
  return song[b.round?song.length-1-b.actions.length:b.actions.length];
}
function strike(b,i){
  if(i!==nextNote(b)){
    b.mistakes++;
    b.actions.length=0;
    b.flash=-1;
    b.message='这一句走调了，重听或再试一次';
    return;
  }
  b.actions.push(i);b.flash=i;
  if(b.actions.length===phrase(b).length){
    if(b.round)b.solved=true;
    else {b.round=1;b.mistakes=0;resetBoard(b);b.beat=1.35;}
  }
}

function toggle(b,i){
  const {kind,n}=b.rule;
  b.bits^=1<<i;
  if(kind==='lamp')for(let j=0;j<n*n;j++)if(adjacent(i,j,n))b.bits^=1<<j;
}

// 6 重置当前题，7 撤销，8 提示或重听，9 留给折页关闭。格子从 10 开始编号。
export function actBoard(b,key){
  if(b.solved)return;
  const {kind,n,rocks,pieces,count,mass,heat}=b.rule;
  const echo=kind==='echo',path=kind==='line'||kind==='ice';
  if(echo && listening(b))return;
  b.message='';b.tip=-1;
  if(key===6){resetBoard(b);return;}
  if(key===7){
    if(!b.actions.length)return;
    const i=b.actions.pop();
    if(path)b.path.pop();
    else if(echo)b.flash=b.actions[b.actions.length-1]??-1;
    else toggle(b,i);
    return;
  }
  if(key===8){
    if(echo)replay(b);
    else hint(b);
    return;
  }
  const i=key-10;
  if(i<0 || i>=(echo?4:kind==='scale'?pieces:n*n))return;
  if(echo){strike(b,i);return;}
  if(path){
    if(kind==='line' && i===b.path[b.path.length-2]){actBoard(b,7);return;}
    if(rocks.includes(i)){b.message='这里有障碍，换个方向';return;}
    if(kind==='line'){
      if(!adjacent(b.path[b.path.length-1],i,n)){b.message='从金线末端，横竖走一格';return;}
      if(b.path.includes(i)){b.message='已经走过，试试退一步';return;}
      if(i===n-1 && b.path.length+1<n*n-rocks.length){b.message='先走完空格，最后一步再进朱印';return;}
    }else if(!slideEnds(b).includes(i)){b.message='小舟一滑到底，请点金箭头';return;}
    b.path.push(i);
    b.solved=i===n-1;
  }else{
    if(kind==='tree' && !has(b,i)){
      b.message=conflicts(b,i);
      if(b.message)return;
    }
    if(kind==='scale' && !has(b,i) && totals(b).placed===count){b.message='秤盘满了，先取下一枚';return;}
    toggle(b,i);
    const t=totals(b);
    if(kind==='lamp')b.solved=t.placed===n*n;
    if(kind==='tree')b.solved=t.placed===n;
    if(kind==='scale' && t.placed===count){
      b.solved=t.mass===mass && t.heat===heat;
      if(!b.solved)b.message=t.mass!==mass?(t.mass>mass?'太重了':'太轻了')+'，换一枚试试':'重量对了，再看看火苗数';
    }
  }
  b.actions.push(i);
}

function hint(b){
  const {kind,guide,n}=b.rule;
  if(kind==='line'||kind==='ice'){
    if(b.path.some((v,k)=>guide[k]!==v)){b.message='另一条路更好走，先退一步';return;}
    b.tip=guide[b.path.length];
  }else if(kind==='lamp'){
    // 同一盏灯按两次抵消。用按键奇偶性消去已做的步骤，偏离参考解也能给出下一步。
    let parity=0;
    for(const i of guide)parity^=1<<i;
    for(const i of b.actions)parity^=1<<i;
    for(let i=0;i<n*n;i++)if(parity & (1<<i)){b.tip=i;break;}
  }else{
    for(let i=0;i<25;i++)if(has(b,i)&&!guide.includes(i)){
      b.tip=i;b.message='试试取下金框里的这一枚';return;
    }
    b.tip=guide.find(i=>!has(b,i));
  }
  b.message='看金框，试试这一格';
}
