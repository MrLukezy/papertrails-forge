// 小游戏中心和游戏内好友榜共用两份数据。单位为完成折数和整秒。
export const rankKeys=['pt_pages_v1','pt_time_v1'];
export const validScore=n=>Number.isInteger(n)&&n>0&&n<=2147483647;
export const beats=(tab,value,old)=>validScore(value)&&(!validScore(old)||(tab?value<old:value>old));

export function formatScore(tab,value){
  if(!validScore(value))return '暂无记录';
  if(!tab)return value+' 折';
  return Math.floor(value/60)+' 分 '+String(value%60).padStart(2,'0')+' 秒';
}
export function readScores(list){
  return rankKeys.map(key=>{
    const kv=Array.isArray(list)&&list.find(v=>v?.key===key);
    try{
      const raw=JSON.parse(kv.value).wxgame;
      if(validScore(raw.score))return raw.score;
    }catch{}
    return 0;
  });
}
export function scoresToWrite(local,cloud,now){
  const entries=[];
  for(let i=0;i<rankKeys.length;i++){
    if(beats(i,local[i],cloud[i])){
      const wxgame={score:local[i],update_time:now};
      entries.push({key:rankKeys[i],value:JSON.stringify({wxgame})});
    }
  }
  return entries;
}
export function sortedFriends(data,tab){
  const rows=[];
  for(const user of data){
    const value=readScores(user?.KVDataList)[tab];
    if(value)rows.push({name:String(user.nickname||'无名旅人'),value});
  }
  rows.sort((a,b)=>tab?a.value-b.value:b.value-a.value);
  for(let i=0;i<rows.length;i++){
    rows[i].place=i && rows[i].value===rows[i-1].value ? rows[i-1].place : i+1;
  }
  return rows;
}
