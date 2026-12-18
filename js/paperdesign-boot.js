// 内联在在线 HTML 中，网络较慢或第一份文件请求失败时也能画出读条和重试。
import './lantern-loading.js';

window.__PAPERDESIGN__=true;
const base=window.__PAPERDESIGN_BASE__=new URL('./',location.href).pathname;
const loading=window.paperLoading;
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));

async function download(file,notify,signal){
  const response=await fetch(base+file+'?_='+Date.now(),{cache:'no-store',signal});
  if(!response.ok)throw Error(file+' '+response.status);
  if(!response.body){
    const blob=await response.blob();notify(blob.size);return blob;
  }
  const reader=response.body.getReader(),chunks=[];
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    chunks.push(value);notify(value.byteLength);
  }
  return new Blob(chunks,{type:response.headers.get('content-type')||''});
}
async function boot(){
  const group=new AbortController(),urls=[];
  const pictures=Array.from(document.querySelectorAll('img[data-file]'));
  const total=GAME_BYTES+pictures.reduce((sum,img)=>sum+Number(img.dataset.bytes),0);
  const url=blob=>{const src=URL.createObjectURL(blob);urls.push(src);return src;};
  let bytes=0,timer;
  const watch=()=>{
    clearTimeout(timer);timer=setTimeout(()=>group.abort(),30000);
  };
  function count(size){
    if(group.signal.aborted)return;
    watch();
    bytes+=size;
    loading.progress(.05+.83*Math.min(1,bytes/total),'展开画卷 · '+(bytes/1048576).toFixed(1)+' / '+(total/1048576).toFixed(1)+' MB');
  }
  loading.show(-1,'拾灯记');
  loading.progress(.01,'翻开灯簿');
  watch();
  try{
    const list=await fetch(base+'api/levels?_='+Date.now(),{cache:'no-store',signal:group.signal});
    if(!list.ok||(await list.json()).levels?.length!==11)throw Error('灯簿暂不可用');
    // 角色图集由各页与 GM 共用。只保留本次页面的图像对象，不写入磁盘或离线库。
    const [bundle]=await Promise.all([download('game.js',count,group.signal),...pictures.map(async img=>{
      const blob=await download(img.dataset.file,count,group.signal);
      img.src=url(blob);
      await img.decode();
    })]);
    clearTimeout(timer);
    loading.progress(.92,'装订纸偶与灯影');
    await frame();
    const script=document.createElement('script');
    script.src=url(bundle);
    await new Promise((resolve,reject)=>{
      script.onload=resolve;script.onerror=()=>reject(Error('启动脚本不可用'));
      document.body.append(script);
    });
    URL.revokeObjectURL(script.src);
    // 画册中的图还会被 cloneNode，保留 Object URL 直至本页关闭。
    if(!window.__ready||window.__bootError)throw Error('画卷未能打开');
    loading.progress(1,'灯已点亮');
    await frame();await frame();
    if(!window.__PAPERDESIGN_ENTERING__)loading.hide();
  }catch(err){
    group.abort();clearTimeout(timer);
    for(const src of urls)URL.revokeObjectURL(src);
    console.error(err);
    loading.error(window.__bootError?'画卷未能打开，请检查浏览器的图形支持。':'未能取回灯簿或图集，请检查网络。',()=>location.reload());
  }
}
boot();
