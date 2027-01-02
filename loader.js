/* V6.1: same V6 mesh, observable and recoverable startup. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const lite = params.has('lite'), direct = params.has('direct');
  const words = {
    boot:['正在启动大林 V6.1…','Starting Dalin V6.1…'],
    download:['正在下载大林的 3D 模型…','Downloading Dalin’s 3D model…'],
    unpack:['正在解压原版模型…','Unpacking the original model…'],
    shader:['正在准备 3D 渲染…','Preparing 3D rendering…'],
    texture:['正在加载毛色和眼睛…','Loading fur and eyes…'],
    first:['正在绘制大林…','Drawing Dalin…'],
    ready:['大林来了！','Dalin is here!'],
    fail:['大林暂时没能走过来','Dalin could not arrive'],
    restore:['3D 渲染连接已中断','3D rendering connection was interrupted'],
    webgl:['当前浏览器无法启动 WebGL 2','This browser could not start WebGL 2'],
    network:['下载中断。请重新加载或尝试原文件。','Download interrupted. Retry or try the original file.'],
    script:['网页脚本没有完整加载。请重新加载。','A page script did not load completely. Please retry.'],
    gpu:['设备未能完成 3D 初始化。请尝试兼容模式。','3D initialization failed. Try compatibility mode.'],
    incompatible:['试试系统 Safari 或 Chrome；当前设备可能不支持 3D。','Try system Safari or Chrome; this device may not support 3D.'],
    retry:['重新加载','Retry'], lite:['兼容模式','Compatibility mode'], direct:['原文件加载','Original file'],
    version:['V6.1','V6.1'],
    starting:['连接网站…','Connecting to site…'],
    raw:['原版文件','Original file'], chunks:['无损压缩 · 分段下载','Lossless compression · segmented download'],
    liteMode:[' · 低负载',' · Low load'],
    retrying:[' · 正在重试',' · Retrying'],
    decompression:['模型形状与纹理保持 V6 原样','Original V6 geometry and textures'],
    rendering:['根据设备准备渲染资源','Preparing device graphics resources']
  };
  let key='boot', detailKey='starting', detailText='', progress=0, failed=false, ready=false, retrying=0, timer;
  const lang = () => document.documentElement.lang === 'en' ? 1:0;
  const tr = k => words[k]?.[lang()] || k;
  const fmt = n => (n/1000000).toFixed(2);
  function render(){
    $('loading').textContent=tr(key);
    $('loadProgress').value=progress;
    $('loadProgress').setAttribute('aria-label',lang()?'Loading progress':'加载进度');
    $('loadDetail').textContent=(detailKey ? tr(detailKey) : '')+detailText+(retrying&&!failed?tr('retrying'):'');
    $('retryLoad').textContent=tr('retry');
    $('liteLoad').textContent=tr('lite');
    $('directLoad').textContent=tr('direct');
    $('previewVersion').textContent=tr('version')+(lite?tr('liteMode'):'');
    $('msg').classList.toggle('failed',failed);
    $('retryLoad').hidden=!(failed||key==='download');
    $('liteLoad').hidden=lite||!failed;
    $('directLoad').hidden=direct||!failed||!['network','script'].includes(detailKey);
    $('loadProgress').hidden=failed;
  }
  function arm(){
    clearTimeout(timer);
    // Detect stalled scripts / GPU initialization, independent of fetch timeouts.
    if(!ready && !failed)timer=setTimeout(()=>fail(key==='boot'?'script':key==='download'?'network':'gpu','timeout'),45000);
  }
  function stage(k,n,detail='',text=''){
    if(failed||ready)return;
    key=k;progress=n;detailKey=detail;detailText=text;retrying=0;render();arm();
  }
  function download(done,total,packed){
    if(failed||ready)return;
    key='download';progress=Math.min(78,2+76*done/total);
    detailKey=packed?'chunks':'raw';detailText=' · '+fmt(done)+' / '+fmt(total)+' MB · '+Math.floor(100*done/total)+'%';
    render();arm();
  }
  function fail(reason, diagnostic=''){
    clearTimeout(timer);failed=true;ready=false;
    key=reason==='webgl'?'webgl':reason==='restore'?'restore':'fail';
    detailKey=reason==='webgl'?'incompatible':reason==='restore'?'gpu':reason;
    const capped=String(diagnostic).replace(/[\r\n]+/g,' ').slice(0,110);
    detailText=capped?' · '+capped:'';
    $('msg').hidden=false;$('hud').hidden=true;$('mood').hidden=true;$('audio').disabled=true;
    render();
  }
  function reload(mode){
    const u=new URL(location.href);
    if(mode==='lite')u.searchParams.set('lite','1');
    if(mode==='direct')u.searchParams.set('direct','1');
    // Allowed asset caches are retained so successful segments need not download again.
    if(u.href===location.href)location.reload();else location.replace(u.href);
  }
  $('retryLoad').onclick=()=>reload('');
  $('liteLoad').onclick=()=>reload('lite');
  $('directLoad').onclick=()=>reload('direct');
  window.addEventListener('error',e=>{
    if(ready||failed)return;
    if(e.target instanceof HTMLScriptElement){fail('script',new URL(e.target.src,location.href).pathname.split('/').pop());}
    else if(e.message){fail('script',e.message);}
  },true);
  window.dalinLoader={
    lite,direct,stage,download,fail,render,
    retry(on){retrying=Math.max(0,retrying+(on?1:-1));render();arm();},
    get failed(){return failed;},
    complete(){if(failed)return false;ready=true;clearTimeout(timer);$('msg').hidden=true;return true;}
  };
  render();arm();
})();
