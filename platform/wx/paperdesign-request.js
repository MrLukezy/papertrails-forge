// 两个入口共用同一份发布数据。仅连接失败时换域，HTTP 和数据错误交给玩家重试。
const endpoints=['https://design.lukezystudio.cn/paperdesign/','https://paperdesign.lukezystudio.cn/'];
function failure(playerMessage,detail=playerMessage){
  return Object.assign(Error(detail),{playerMessage});
}
function connectionError(details){
  const reason=details[0],log=details.join(' / ');
  if(/not in domain list|not allowed.*domain|域名.*合法|合法域名/i.test(reason))
    return failure('微信未允许访问关卡域名',log);
  if(/timeout|timed out|超时/i.test(reason))return failure('连接关卡服务超时，请重试',log);
  if(/ENOTFOUND|DNS|resolve host|域名解析/i.test(reason))return failure('关卡域名解析失败，请重试',log);
  return failure('无法连接关卡服务，请检查网络',log);
}
export function requestPage(path,onHeaders){
  let task,cancel,cancelled=false;
  async function load(){
    const errors=[];
    for(const base of endpoints){
      let res;
      try{
        res=await new Promise((resolve,reject)=>{
          cancel=reject;
          task=wx.request({
            url:base+path,method:'GET',timeout:10000,dataType:'json',enableCache:false,
            header:{'Cache-Control':'no-store, no-cache',Pragma:'no-cache'},
            success:resolve,fail:reject
          });
        });
      }catch(err){
        if(cancelled)throw failure('请求已取消');
        errors.push(err?.errMsg||err?.message||'请求失败');
        continue;
      }finally{task=cancel=null;}
      if(cancelled)throw failure('请求已取消');
      const code=res?.statusCode;
      if(code!==200)throw failure(Number.isInteger(code)?'关卡服务返回 HTTP '+code:'关卡服务响应异常');
      onHeaders();
      let data=res.data;
      if(typeof data==='string'){
        try{data=JSON.parse(data);}catch{throw failure('关卡数据格式有误，请重试');}
      }
      if(!data||typeof data!=='object'||Array.isArray(data))throw failure('关卡数据格式有误，请重试');
      return data;
    }
    throw connectionError(errors);
  }
  return {promise:load(),abort(){
    if(cancelled||!cancel)return;
    cancelled=true;
    cancel(); // 部分宿主 abort 后不会触发 fail。
    task?.abort?.();
  }};
}
