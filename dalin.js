/* Dalin's story, localization and the two synchronized music controls. */
window.Dalin = (() => {
  'use strict';
  const by = id => document.getElementById(id);
  const elements = [...document.querySelectorAll('[data-i]')];
  const chinese = Object.fromEntries(elements.map(n => [n.dataset.i,n.textContent]));
  const english = {
    play:'Play', tilt:'Head tilt', greet:'Say hi', nuzzle:'Nuzzle', sway:'Tail flick',
    visitors:'Visitors', views:'Page views', counting:'Loading counts…', unavailable:'Counts unavailable',
    privacy:'Busuanzi estimates visitors to this page. It receives the page address, IP address and browser information.',
    meet:'Meet Dalin', music:'Music', purr:'Purr', stroke:'Pet Dalin', spin:'Drag outside to turn',
    wheel:'Scroll to zoom', touch:'Pinch to zoom', home:'Full', face:'Face', side:'Side',
    back:'Back', paws:'Paws', pads:'Pads', reset:'Reset', bioTitle:'Hi, I’m Dalin',
    birthday:'Birthday', birthDate:'Unknown', adopt:'Home since', arrival:'Jun 13, 2018',
    story:'A group of kids from Central Asia lived in our neighborhood. On June 13, 2018, they gave me to my family. Nobody knows my exact birthday, but my family remembers the day we met. Can’t find me? Check your slippers. Both my white front paws fit in one.',
    lullaby:'Dalin’s lullaby', name:'Little Kitty’s Goodnight Dream', words:'Words & music', arrange:'Arrangement',
    songStory:'In a dream, a little cat swims with fish and soars above the clouds with birds. When a light comes on in a cottage far away, it’s time to go home.'
  };
  const labels = {
    title:['大林 · 撸猫模拟器','Pet Dalin · A 3D Cat Simulator'],
    desc:['摸摸灰白虎斑猫大林，给它挠挠下巴，听听它的呼噜声和《小喵喵的晚安梦》。','Pet Dalin, a gray and white tabby. Scratch under the chin, listen for a purr and play a lullaby.'],
    canvas:[document.querySelector('canvas').getAttribute('aria-label'),'A seated gray and white tabby. Stroke the cat to pet, drag the background to rotate, pinch or scroll to zoom. Arrow keys rotate, Space pets, Esc resets.'],
    loading:['大林正走过来…','Dalin is on the way…'],
    restore:['正在恢复视图…','Restoring the view…'], webgl:['请用支持 WebGL 2 的浏览器打开。','Please open this page in a browser with WebGL 2.'],
    retry:['没能加载大林，请刷新再试。','Dalin couldn’t load. Please refresh to try again.'],
    home:['看全身','Full view'], face:['摸摸头','Pet Dalin’s head'], side:['挠挠脸颊','Rub a cheek'],
    back:['顺顺背毛','Stroke the back'], paws:['白爪和尾巴','White paws and tail'], pads:['看看肉垫','See the toe beans'],
    reset:['恢复初始视角','Reset the view'], nav:['选择视角','Camera views'], likes:['亲密度','Affection'],
    play:['播放背景音乐','Play background music'], pause:['暂停背景音乐','Pause background music'],
    purrOn:['开启呼噜声','Turn purring on'], purrOff:['关闭呼噜声','Turn purring off'],
    seek:['歌曲进度','Seek in song'], close:['关闭','Close'], cover:['小喵喵的晚安梦封面','Cover of Little Kitty’s Goodnight Dream'],
    audioError:['浏览器暂不支持呼噜声','Purring is not supported in this browser.'],
    musicError:['音乐未能播放，点音乐重试','Couldn’t play the song. Tap Music to retry.'],
    wait:['等你摸摸','Pet me?'], more:['等你再摸摸','One more pet?'],
    fond:['有点喜欢你','I like you'], relax:['好放松呀','So relaxed…'], stay:['黏上你了','Stay with me'], love:['最喜欢你啦','You’re my favorite']
  };
  const phrases = {
    tilt:[['叫我吗？','You called?']], greet:[['嗨，碰个爪','Hi, paw five!']],
    nuzzle:[['蹭蹭你','Nuzzle, nuzzle']], sway:[['看我的小尾巴','Watch my tail!']],
    head:[['头顶好舒服','That feels nice'],['再摸一下嘛','More, please'],['就这里，喵～','Right there!']],
    chin:[['下巴再挠挠','Chin scratches!'],['舒服到眯眼','So dreamy…'],['呼噜呼噜…','Purrrrr…']],
    ear:[['耳朵有点痒','That tickles!'],['耳朵动了动','Ear wiggle!']],
    cheek:[['蹭蹭你的手','Nuzzle, nuzzle'],['这边也要摸','This side too!']],
    back:[['顺着毛摸呀','With the fur…'],['背上好舒服','Love a back rub'],['呼噜呼噜…','Purrrrr…']],
    body:[['软乎乎的','Soft and fluffy'],['轻轻拍拍我','Gentle pats'],['再靠近一点','Come closer']],
    paw:[['轻轻碰个爪','High five!'],['小爪借你捏','Soft paws!']],
    tail:[['尾巴摇一摇','Swish, swish'],['尾巴有点痒','Tickly tail!']]
  };
  let en = false, response = labels.wait, loadingKey = 'loading', purrOn = false;
  try { en = localStorage.getItem('dalin.lang') === 'en'; } catch {}
  const track = by('track'), seek = by('seek'), story = by('story');
  // Simple development servers often serve the song without byte ranges.
  // For those, use a seekable local blob. Keep normal streaming on Pages.
  async function prepareTrack(){
    if(!/^https?:/.test(track.src))return;
    try {
      const url = track.src;
      const info = await fetch(url,{method:'HEAD'});
      if(!info.ok || info.headers.get('Accept-Ranges')?.includes('bytes'))return;
      const response = await fetch(url);
      if(!response.ok)return;
      const recording = await response.blob();
      if(!track.paused || track.currentTime > 0) return;
      track.src = URL.createObjectURL(recording);
    } catch { /* Leave the native audio source available for playback. */ }
  }
  prepareTrack();
  const label = key => labels[key][+en];
  function button(id,text,pressed) {
    const n=by(id);
    n.title=text;
    n.setAttribute('aria-label',text);
    if(pressed!==undefined)n.setAttribute('aria-pressed',String(pressed));
  }
  function showAudio() {
    const playing = !track.paused && !track.error;
    for (const id of ['music','songToggle']) button(id, label(playing?'pause':'play'),playing);
    button('audio',label(purrOn?'purrOff':'purrOn'),purrOn);
  }
  function renderText(){
    const strings = en ? english : chinese;
    document.documentElement.lang = en?'en':'zh-CN';
    document.title=label('title');
    document.querySelector('meta[name=description]').content=label('desc');
    document.querySelector('canvas').setAttribute('aria-label',label('canvas'));
    document.querySelector('nav').setAttribute('aria-label',label('nav'));
    document.querySelector('.notes img').alt=label('cover');
    for(const n of elements)n.textContent=strings[n.dataset.i];
    for(const b of document.querySelectorAll('nav button'))b.title=label(b.id);
    by('origName').hidden=!en;
    by('lang').textContent=en?'中':'EN';
    by('lang').lang=en?'zh-CN':'en';
    button('lang',en?'切换到中文':'Switch to English');
    button('closeStory',label('close'));
    by('likes').setAttribute('aria-label',label('likes'));
    seek.setAttribute('aria-label',label('seek'));
    by('loading').textContent=label(loadingKey);
    by('reply').textContent=response[+en];
    if(!by('errorNote').hidden)by('errorNote').textContent=label(by('errorNote').dataset.code);
    showAudio();
  }
  by('lang').onclick=()=>{
    en=!en;
    renderText();
    try { localStorage.setItem('dalin.lang',document.documentElement.lang); } catch {}
    window.dispatchEvent(new Event('resize'));
  };
  by('about').onclick=()=>{story.showModal();story.scrollTop=0;};
  by('closeStory').onclick=()=>story.close();
  story.addEventListener('click',e=>{if(e.target===story)story.close();});
  let noteTimer;
  function notice(key){
    const note=by('errorNote');
    note.textContent=label(key);note.hidden=false;note.dataset.code=key;
    clearTimeout(noteTimer);noteTimer=setTimeout(()=>note.hidden=true,3200);
  }
  function stamp(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');}
  function sync(){
    if(!Number.isFinite(track.duration))return;
    seek.disabled=false;
    seek.max=track.duration;
    seek.value=track.currentTime;
    seek.style.setProperty('--pos',(100*track.currentTime/track.duration)+'%');
    const t=stamp(track.currentTime), total=stamp(Math.round(track.duration));
    by('elapsed').textContent=t;
    by('duration').textContent=total;
    seek.setAttribute('aria-valuetext',t+' / '+total);
  }
  seek.oninput=()=>{if(Number.isFinite(track.duration)){track.currentTime=+seek.value;sync();}};
  for(const name of ['loadedmetadata','durationchange','timeupdate','seeked'])track.addEventListener(name,sync);
  for(const name of ['play','pause','ended','error'])track.addEventListener(name,showAudio);
  try { track.volume=.38; } catch { /* Some phones use system volume only. */ }
  async function toggleSong(){
    if(!track.paused){track.pause();return;}
    if(track.error)track.load();
    try{ await track.play(); }
    catch(e){if(e.name!=='AbortError'){notice('musicError');showAudio();}}
  }
  by('music').onclick=by('songToggle').onclick=toggleSong;
  renderText();
  return {
    notice,
    loading(key){loadingKey=key;by('loading').textContent=label(key);},
    purr(on){purrOn=on;showAudio();},
    react(zone){const list=phrases[zone];response=list[Math.floor(Math.random()*list.length)];by('reply').textContent=response[+en];},
    rest(score){response=labels[score>=99?'love':score>=76?'stay':score>=51?'relax':score>=32?'fond':'more'];by('reply').textContent=response[+en];}
  };
})();

/* Only the canonical project page counts visits. All other builds stay local. */
(async function countPage(){
  const site='https://hreyulog.github.io', path='/the-cat-dalin/';
  if(location.origin!==site || ![path,path+'index.html'].includes(location.pathname))return;
  const stats=document.getElementById('visits');
  if(!stats || navigator.globalPrivacyControl || navigator.doNotTrack==='1')return;
  if(document.visibilityState!=='visible'){
    await new Promise(resolve=>{
      const ready=()=>{
        if(document.visibilityState!=='visible')return;
        document.removeEventListener('visibilitychange',ready);
        resolve();
      };
      document.addEventListener('visibilitychange',ready);ready();
    });
  }
  stats.hidden=false;
  const cancel=new AbortController(), timer=setTimeout(()=>cancel.abort(),6500);
  try{
    const reply=await fetch('https://busuanzi.9420.ltd/api',{
      method:'POST', credentials:'omit', referrerPolicy:'no-referrer', redirect:'error',
      headers:{'x-bsz-referer':site+path}, signal:cancel.signal
    });
    if(!reply.ok)throw Error('Unavailable');
    const result=await reply.json(), {page_pv:pv,page_uv:uv}=result.data;
    const valid=v=>Number.isSafeInteger(v)&&v>=0;
    if(result.success!==true || !valid(pv) || !valid(uv))throw Error('Invalid counter');
    document.getElementById('unique').textContent=uv.toLocaleString('en-US');
    document.getElementById('views').textContent=pv.toLocaleString('en-US');
  }catch{
    document.getElementById('countFail').hidden=false;
  }finally{
    document.getElementById('countStatus').hidden=true;
    clearTimeout(timer);
  }
})();
