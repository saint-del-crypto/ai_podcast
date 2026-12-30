(()=>{'use strict';
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const series={
 'frontier-ai':{name:'前沿 AI 每日',short:'前沿 AI',cover:'cover-frontier-ai.jpg',class:'ai'},
 'taiwan-news':{name:'台灣大事對話',short:'台灣大事',cover:'cover-taiwan-news.jpg',class:'tw'},
 'special':{name:'特別集',short:'特別集',cover:null,class:'special'}
};
const eps=EPISODES.map(e=>({...e,id:e.filename.replace(/\.mp3$/,''),seriesInfo:series[e.series]||series.special})).sort((a,b)=>b.date.localeCompare(a.date)||a.series.localeCompare(b.series));
const map=new Map(eps.map(e=>[e.id,e]));
const read=(key,initial)=>{try{return JSON.parse(localStorage.getItem('morning.'+key))??initial}catch{return initial}};
const put=(key,val)=>{try{localStorage.setItem('morning.'+key,JSON.stringify(val))}catch{}}; 
const normalizeState=v=>v&&typeof v==='object'?v:{};
let data=normalizeState(read('library',{})), saved=new Set(Array.isArray(data.saved)?data.saved.filter(id=>map.has(id)):[]), queue=Array.isArray(data.queue)?[...new Set(data.queue.filter(id=>map.has(id)))]:[], progress=normalizeState(data.progress), currentId=map.has(data.current)?data.current:null;
let filter='all', limit=10, libraryOnly=false, timer=null, lastPersist=0, toastTimer, pendingSeek=null, active=null, playing=false, playAttempt=0, failed=false, bufferTimer=null, wantsPlay=false;
const audio=$('audio'), player=$('player'), search=$('search'), dateFilter=$('date-filter'), statusFilter=$('status-filter'), sortFilter=$('sort-filter');
const seconds=v=>{let n=Math.floor(Number(v)||0);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
const duration=v=>Math.floor(Number(v)/60)+' 分鐘'+(v%60?' '+v%60+' 秒':'');
const title=e=>e.title.replace(/^(前沿 AI 每日|台灣大事對話)\s*[：:]\s*/,'');
const cover=e=>e.seriesInfo.cover?'<img class="cover" src="'+e.seriesInfo.cover+'" alt="'+esc(e.seriesInfo.name)+'封面" loading="lazy">':'<div class="cover special-cover" aria-hidden="true">冬</div>';
const label=e=>'<a href="#series='+encodeURIComponent(e.series)+'" class="series-tag '+e.seriesInfo.class+'">'+esc(e.seriesInfo.name)+'</a>';
const link=e=>'#episode='+encodeURIComponent(e.id);
const safeUrl=u=>{try{const p=new URL(u,location.href);return ['http:','https:'].includes(p.protocol)?p.href:''}catch{return ''}};
const meta=e=>'<div class="meta"><span>'+esc(e.date)+'</span><span>·</span><span>'+duration(e.duration_sec)+'</span></div>';
const tags=e=>'<div class="tags">'+(e.tags||[]).map(t=>'<button class="tag" data-tag="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</div>';
const state=e=>progress[e.id]?.complete?'complete':Number(progress[e.id]?.time)>0?'progress':'unplayed';
function progressMarkup(e){const s=state(e),p=Number(progress[e.id]?.time)||0;return s==='unplayed'?'': '<div class="progress-text" data-progress-label="'+e.id+'">'+(s==='complete'?'已聽完':'收聽至 '+seconds(p))+'</div><div class="progress-bar"><span data-progress-bar="'+e.id+'" style="width:'+Math.min(100,Math.round(p/e.duration_sec*100))+'%"></span></div>'}
function buttons(e){return '<div class="card-actions"><button class="primary" data-play="'+e.id+'">'+(state(e)==='progress'?'▶ 繼續':'▶ 播放')+'</button><a class="outline" href="'+link(e)+'">節目詳情</a><button class="icon-btn '+(saved.has(e.id)?'saved':'')+'" data-save="'+e.id+'" aria-pressed="'+saved.has(e.id)+'" aria-label="'+(saved.has(e.id)?'取消收藏':'收藏')+'">'+(saved.has(e.id)?'★':'☆')+'</button><button class="icon-btn" data-queue="'+e.id+'" aria-label="加入待播清單" title="加入待播清單">＋</button></div>'}
function note(e){return e.summary_source==='title-guide'?'收聽導引 · 依標題整理，尚非音檔核實摘要':'節目摘要'}
function latestCard(e){return '<article class="latest-card"><div class="latest-top">'+cover(e)+'<div>'+label(e)+meta(e)+'<a class="episode-title" href="'+link(e)+'">'+esc(title(e))+'</a></div></div><p class="guide"><span class="guide-label">'+(e.summary_source==='title-guide'?'收聽導引 · ':'摘要 · ')+'</span>'+esc(e.summary||'')+'</p>'+tags(e)+progressMarkup(e)+buttons(e)+'</article>'}
function archiveCard(e){return '<article class="archive-card"><div class="archive-top">'+cover(e)+'<div>'+label(e)+meta(e)+'<a class="episode-title" href="'+link(e)+'">'+esc(title(e))+'</a></div></div><p class="guide"><span class="guide-label">'+(e.summary_source==='title-guide'?'收聽導引 · ':'摘要 · ')+'</span>'+esc(e.summary||'')+'</p>'+tags(e)+progressMarkup(e)+'<details><summary>展開收聽導引</summary><p class="small">'+esc(note(e))+'</p><p>'+esc(e.summary||'')+'</p><ul>'+(e.questions||[]).map(q=>'<li>'+esc(q)+'</li>').join('')+'</ul></details>'+buttons(e)+'</article>'}
function persist(){put('library',{saved:[...saved],queue,progress,current:currentId});$('queue-count').textContent=queue.length}
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2300)}
function filterList(){const q=search.value.trim().toLowerCase(), date=dateFilter.value,s=statusFilter.value;let matching=eps.filter(e=>(filter==='all'||e.series===filter)&&(date==='all'||e.date===date)&&(!libraryOnly||saved.has(e.id))&&(s==='all'||s==='saved'&&saved.has(e.id)||s===state(e))&&(!q||[e.title,e.date,e.summary,e.transcript,...(e.tags||[]),...(e.questions||[])].join(' ').toLowerCase().includes(q)));if(sortFilter.value==='old')matching.reverse();if(sortFilter.value==='short')matching.sort((a,b)=>a.duration_sec-b.duration_sec);return matching}
function renderArchive(){let filtered=filterList();$('result-count').textContent=filtered.length+' 集';$('archive-title').textContent=libraryOnly?'我的收藏':location.hash.startsWith('#series=')&&filter!=='all'?series[filter].name:'探索集數';$('archive-list').innerHTML=filtered.length?filtered.slice(0,limit).map(archiveCard).join(''):'<div class="empty">'+(libraryOnly?'還沒有符合條件的收藏。點選星號即可收藏集數。':'找不到符合條件的集數，試試其他關鍵字或清除篩選。')+'</div>';$('show-more').hidden=filtered.length<=limit;document.querySelectorAll('[data-filter]').forEach(b=>{b.classList.toggle('active',b.dataset.filter===filter);b.setAttribute('aria-pressed',b.dataset.filter===filter)})}
function renderContinue(){const history=eps.filter(e=>state(e)==='progress').sort((a,b)=>(progress[b.id]?.updated||0)-(progress[a.id]?.updated||0)).slice(0,3);$('continue-section').hidden=!history.length||libraryOnly;$('continue-list').innerHTML=history.map(e=>'<div class="continue-card">'+cover(e)+'<div class="flex"><strong>'+esc(title(e))+'</strong><div class="small muted">'+esc(e.seriesInfo.name)+' · '+seconds(progress[e.id].time)+' / '+seconds(e.duration_sec)+'</div></div><button class="primary" data-play="'+e.id+'">▶ 繼續</button></div>').join('')}
const recent=['frontier-ai','taiwan-news'].map(key=>eps.find(e=>e.series===key)).filter(Boolean);
function renderLatest(){$('latest').innerHTML=recent.map(latestCard).join('')}
function renderDetail(e){$('home-view').hidden=true;$('detail-view').hidden=false;const chapters=(e.chapters||[]).filter(c=>Number.isFinite(Number(c.start))&&c.title), sources=(e.sources||[]).filter(s=>safeUrl(s.url)), related=eps.filter(x=>x.series===e.series&&x.id!==e.id).sort((a,b)=>Math.abs(new Date(a.date)-new Date(e.date))-Math.abs(new Date(b.date)-new Date(e.date))).slice(0,3);
$('detail-view').innerHTML='<article class="detail"><button data-nav="archive" class="text-btn">← 返回所有集數</button><div class="detail-header">'+cover(e)+'<div>'+label(e)+meta(e)+'<h1>'+esc(title(e))+'</h1><p class="small muted">主持：Muse 與林衡</p>'+tags(e)+progressMarkup(e)+'<div class="card-actions"><button class="primary" data-play="'+e.id+'">▶ '+(state(e)==='progress'?'繼續收聽':'播放本集')+'</button><button class="icon-btn '+(saved.has(e.id)?'saved':'')+'" data-save="'+e.id+'" aria-label="收藏" aria-pressed="'+saved.has(e.id)+'">'+(saved.has(e.id)?'★':'☆')+'</button><button class="icon-btn" data-queue="'+e.id+'" aria-label="加入待播清單">＋</button><button class="outline" data-share="'+e.id+'">分享</button><a class="outline" href="'+esc(safeUrl(e.audio_url))+'" download>下載 MP3 ↗</a></div></div></div><div class="detail-content"><div class="detail-copy"><section><h2>'+ (e.summary_source==='title-guide'?'收聽導引':'本集摘要')+'</h2><p>'+esc(e.summary||'暫無摘要')+'</p><div class="note">'+esc(note(e))+'</div><h2 style="margin-top:20px">收聽時可思考</h2><ul>'+(e.questions||[]).map(q=>'<li>'+esc(q)+'</li>').join('')+'</ul>'+(e.deep_summary?'<h2>深度摘要</h2><p>'+esc(e.deep_summary)+'</p>':'')+'</section><section><h2>章節時間戳</h2>'+(chapters.length?chapters.map(c=>'<button class="chapter" data-chapter="'+esc(c.start)+'" data-id="'+e.id+'"><strong>'+seconds(c.start)+'</strong>'+esc(c.title)+'</button>').join(''):'<p>尚未完成音檔章節校對。</p>')+'</section><section><h2>完整逐字稿</h2>'+(e.transcript?'<p class="transcript">'+esc(e.transcript)+'</p>':'<p>逐字稿尚未提供。</p>')+'</section><section><h2>參考資料</h2>'+(sources.length?sources.map(s=>'<a class="source-link" href="'+esc(safeUrl(s.url))+'" target="_blank" rel="noopener">'+esc(s.title||s.url)+'</a><br>').join(''):'<p>尚未提供節目原始參考來源。</p>')+'</section></div><aside class="detail-aside"><section><h2>同系列節目</h2>'+ (related.length?related.map(r=>'<a class="related" href="'+link(r)+'">'+esc(title(r))+'<div class="meta">'+esc(r.date)+'</div></a>').join(''):'<p class="muted">目前只有這一集。</p>')+'</section><section><h2>訂閱節目</h2>'+(e.seriesInfo.cover?'<a class="outline" href="feeds/'+esc(e.series)+'.xml">RSS 訂閱 ↗</a><button class="text-btn" data-copy-feed="'+esc(e.series)+'">複製 RSS 連結</button>':'<button class="text-btn" id="detail-subscribe">查看其他節目 RSS</button>')+'</section></aside></div></article>';
document.title=title(e)+'｜晨間讀聲';window.scrollTo({top:0,behavior:'instant'})}
function nav(view){libraryOnly=view==='library';if(view==='home'){filter='all';search.value='';dateFilter.value=statusFilter.value='all';limit=10}if(view==='archive'||view==='library'){filter='all';search.value='';dateFilter.value=statusFilter.value='all';limit=10}const newHash=view==='home'?'':view==='archive'?'#archive':'#library';if(location.hash!==newHash){location.hash=newHash;return}route()}
function route(){const hash=location.hash||'';if(hash.startsWith('#series=')){const key=decodeURIComponent(hash.slice(8));if(series[key]){filter=key;libraryOnly=false;search.value='';dateFilter.value=statusFilter.value='all';limit=10}}if(hash.startsWith('#episode=')){let e;try{e=map.get(decodeURIComponent(hash.slice(9)))}catch{}if(e){renderDetail(e);return}}$('home-view').hidden=false;$('detail-view').hidden=true;document.title='晨間讀聲｜每日 Podcast';libraryOnly=hash==='#library';document.querySelectorAll('.navlink').forEach(b=>b.classList.toggle('active',b.dataset.nav===(libraryOnly?'library':(hash==='#archive'||hash.startsWith('#series='))?'archive':'home')));renderArchive();renderContinue();renderLatest();$('week').hidden=libraryOnly||hash.startsWith('#series=');if(hash==='#archive'||hash==='#library'||hash.startsWith('#series='))requestAnimationFrame(()=>$('archive').scrollIntoView({behavior:'instant'}));else window.scrollTo({top:0,behavior:'instant'})}
function refreshButtons(id){document.querySelectorAll('[data-save="'+id+'"]').forEach(b=>{const yes=saved.has(id);b.textContent=yes?'★':'☆';b.classList.toggle('saved',yes);b.setAttribute('aria-pressed',yes);b.setAttribute('aria-label',yes?'取消收藏':'收藏')});if(libraryOnly||statusFilter.value==='saved')renderArchive()}
function updateProgress(){if(!active)return;const p=Number(audio.currentTime)||0;if(!audio.getAttribute('src')||audio.readyState===0||pendingSeek!==null||failed)return;const old=progress[active.id]||{};const complete=old.complete||!!audio.ended||p>=active.duration_sec-3;progress[active.id]={time:p,complete,updated:Date.now()};persist()}
function showPlayer(e){player.hidden=false;document.body.classList.add('playing-ui');$('now-title').textContent=title(e);$('now-title').href=link(e);$('now-series').textContent=e.seriesInfo.name;$('player-cover').innerHTML=cover(e);$('total').textContent=seconds(e.duration_sec);$('seek').max=e.duration_sec;$('player-message').textContent='';$('direct-audio').href=safeUrl(e.audio_url);$('queue-count').textContent=queue.length;document.querySelectorAll('[data-play]').forEach(b=>{if(b.dataset.play===e.id&&playing)b.textContent='⏸ 暫停';else if(b.dataset.play===e.id)b.textContent='▶ 繼續';else b.textContent=state(map.get(b.dataset.play))==='progress'?'▶ 繼續':'▶ 播放'})}
function setPlayState(on){playing=on;$('toggle').textContent=on?'Ⅱ':'▶';$('toggle').setAttribute('aria-label',on?'暫停':'播放');if(active){document.querySelectorAll('[data-play="'+active.id+'"]').forEach(b=>b.textContent=on?'⏸ 暫停':'▶ 繼續');if('mediaSession'in navigator)navigator.mediaSession.playbackState=on?'playing':'paused'}}
function setStatus(message=''){ $('player-message').textContent=message; }
function clearBuffer(){clearTimeout(bufferTimer);bufferTimer=null}
function nativeControls(show){if(show)offerFullAudio();else if(!failed)$('full-audio').hidden=true;audio.controls=show;$('native-toggle').textContent=show?'收合原生播放器':'原生播放器';$('native-toggle').setAttribute('aria-expanded',String(show))}
// Only use same-origin files that were shipped with this version.
const mirrored=new Set([
  "taiwan-news-2026-12-30.mp3",
  "frontier-ai-2026-12-30.mp3",
  "taiwan-news-2026-12-29.mp3",
  "frontier-ai-2026-12-29.mp3",
  "taiwan-news-2026-12-28.mp3",
  "frontier-ai-2026-12-28.mp3",
  "taiwan-news-2026-12-27.mp3",
  "frontier-ai-2026-12-27.mp3",
  "taiwan-news-2026-12-26.mp3",
  "frontier-ai-2026-12-26.mp3",
  "taiwan-news-2026-12-25.mp3",
  "frontier-ai-2026-12-25.mp3",
  "taiwan-news-2026-12-24.mp3",
  "frontier-ai-2026-12-24.mp3",
  "taiwan-news-2026-12-23.mp3",
  "frontier-ai-2026-12-23.mp3",
  "taiwan-news-2026-12-22.mp3",
  "special-2026-12-22.mp3",
  "frontier-ai-2026-12-22.mp3"
]);
let localAudio='', download=null;
function streamUrl(ep){
  return mirrored.has(ep.filename) ? new URL('audio/'+encodeURIComponent(ep.filename), location.href).href : safeUrl(ep.audio_url);
}
function releaseAudio(){
  if(download)download.abort();
  download=null;
  if(localAudio)URL.revokeObjectURL(localAudio);
  localAudio='';
  $('full-audio').hidden=true;
  $('full-audio').disabled=false;
}
function offerFullAudio(){
  if(active && mirrored.has(active.filename) && !localAudio){
    $('full-audio').textContent='完整載入（'+(active.size_bytes/1e6).toFixed(1)+' MB）';
    $('full-audio').hidden=false;
  }
}
async function fetchFullAudio(){
  if(!active || download)return;
  const ep=active, controller=new AbortController();
  pausePlayback();
  download=controller;
  $('full-audio').disabled=true;
  setStatus('正在完整載入本集…');
  const timeout=setTimeout(()=>controller.abort(),90000);
  try{
    const res=await fetch(streamUrl(ep),{signal:controller.signal,cache:'reload'});
    if(!res.ok)throw Error('HTTP '+res.status);
    const blob=await res.blob();
    if(download!==controller)return;
    if(blob.size!==ep.size_bytes)throw Error('音檔不完整');
    localAudio=URL.createObjectURL(blob.slice(0,blob.size,'audio/mpeg'));
    download=null;
    $('full-audio').hidden=true;
    prepareSource(true);
    nativeControls(true);
    setStatus('已完整載入，請按播放。');
  }catch(err){
    if(download===controller)setStatus('完整載入失敗，可直接開啟 MP3。');
  }finally{
    clearTimeout(timeout);
    if(download===controller)download=null;
    if(!download)$('full-audio').disabled=false;
  }
}
$('full-audio').onclick=fetchFullAudio;
function waiting(){if(!wantsPlay)return;setStatus('正在載入音訊…');clearBuffer();bufferTimer=setTimeout(()=>{if(wantsPlay&&audio.readyState<3){offerFullAudio();setStatus('音訊載入較久，可試試完整載入。');$('retry-audio').hidden=false}},12000)}
function playbackFailure(err){offerFullAudio();clearBuffer();wantsPlay=false;failed=true;setPlayState(false);$('retry-audio').hidden=false;nativeControls(true);const code=audio.error?.code;let msg=err?.name==='NotAllowedError'?'瀏覽器未允許自訂播放，請點原生播放器的播放鍵。':code===2?'音訊串流連線失敗，請重新載入或直接開啟 MP3。':code===3?'瀏覽器無法解碼串流，請試試直接開啟 MP3。':code===4||err?.name==='NotSupportedError'?'瀏覽器無法載入此音訊來源，可直接開啟 MP3。':'未能開始播放，請重新載入或使用原生播放器。';setStatus(msg+'（'+(code?'媒體錯誤 '+code:err?.name||'播放錯誤')+'）')}
function prepareSource(reload=false){if(!active)return;if(!reload&&audio.getAttribute('src'))return;const pos=pendingSeek??(audio.readyState>0?audio.currentTime:Number(progress[active.id]?.time)||0);pendingSeek=progress[active.id]?.complete&&pos>=active.duration_sec-3?0:pos;failed=false;audio.preload='auto';audio.src=localAudio||streamUrl(active);audio.load();$('retry-audio').hidden=true}
function requestPlay(forceReload=false){if(!active)return;if(download){download.abort();download=null;$('full-audio').disabled=false;}const attempt=++playAttempt;wantsPlay=true;try{prepareSource(forceReload||failed||!!audio.error);waiting();const result=audio.play();if(result&&typeof result.catch==='function')result.catch(err=>{if(attempt!==playAttempt||!wantsPlay)return;playbackFailure(err)})}catch(err){if(attempt===playAttempt)playbackFailure(err)}}
function pausePlayback(){++playAttempt;wantsPlay=false;clearBuffer();audio.pause();setPlayState(false);if(!failed)setStatus('')}
function loadEpisode(id,autoplay=true,at=null){const e=map.get(id);if(!e)return;if(active?.id===id){if(at!==null)seekTo(at);if(autoplay)requestPlay();return}if(active)updateProgress();pausePlayback();releaseAudio();audio.removeAttribute('src');audio.preload='none';active=e;currentId=id;failed=false;$('retry-audio').hidden=true;pendingSeek=at!==null?Number(at):(progress[id]?.complete?0:Number(progress[id]?.time)||0);showPlayer(e);$('seek').value=pendingSeek;$('current').textContent=seconds(pendingSeek);persist();if('mediaSession'in navigator){try{navigator.mediaSession.metadata=new MediaMetadata({title:title(e),artist:'Muse 與林衡',album:e.seriesInfo.name,artwork:e.seriesInfo.cover?[{src:new URL(e.seriesInfo.cover,location.href).href,type:'image/jpeg'}]:[]})}catch{}}if(audio.controls)offerFullAudio();if(autoplay)requestPlay();else if(audio.controls)prepareSource()}
function togglePlay(id){if(active?.id===id&&wantsPlay&&!audio.paused){pausePlayback();return}loadEpisode(id,true)}
function seekTo(v){if(!active)return;const max=Number.isFinite(audio.duration)?audio.duration:active.duration_sec;let t=Math.max(0,Math.min(Number(v)||0,max));if(audio.readyState===0){pendingSeek=t}else{try{if(Math.abs(audio.currentTime-t)>.05)audio.currentTime=t;pendingSeek=null}catch{pendingSeek=t}}$('seek').value=t;$('current').textContent=seconds(t)}
function forward(step){if(active)seekTo((pendingSeek??audio.currentTime)+step)}
function nextEpisode(fromEnd=false){if(queue.length){let id=queue.shift();persist();renderQueue();loadEpisode(id,true);return}if(!active)return;let idx=eps.findIndex(e=>e.id===active.id);let next=eps.slice(idx+1).find(e=>e.series===active.series);if(next)loadEpisode(next.id,true);else{setPlayState(false);if(!fromEnd)toast('已到本系列最後一集')}}
function previousEpisode(){if(!active)return;if(audio.currentTime>5){seekTo(0);return}let idx=eps.findIndex(e=>e.id===active.id);let previous=eps.slice(0,idx).reverse().find(e=>e.series===active.series);if(previous)loadEpisode(previous.id,true);else seekTo(0)}
function renderQueue(){$('queue-list').innerHTML=queue.length?queue.map((id,i)=>{const e=map.get(id);return '<div class="queue-row"><div><strong>'+esc(title(e))+'</strong><small>'+esc(e.seriesInfo.name)+' · '+duration(e.duration_sec)+'</small></div><button class="icon-btn" data-queue-play="'+id+'" aria-label="播放待播節目">▶</button><button class="icon-btn" data-up="'+i+'" aria-label="向上移動" '+(i===0?'disabled':'')+'>↑</button><button class="icon-btn" data-remove="'+id+'" aria-label="移除">×</button></div>'}).join(''):'<p class="muted">沒有待播節目。點選集數旁的 ＋ 以加入。</p>';$('clear-queue').disabled=!queue.length;$('queue-count').textContent=queue.length}
function openDialog(id){let d=$(id);if(!d.open)d.showModal()}
async function copyText(v){try{await navigator.clipboard.writeText(v);toast('已複製連結')}catch{window.prompt('請複製此連結',v)}}
function feedUrl(key){return new URL('feeds/'+key+'.xml',location.href.split('#')[0]).href}
function rssDialog(){$('rss-list').innerHTML=['frontier-ai','taiwan-news'].map(k=>'<div class="rss-row"><div><strong>'+series[k].name+'</strong><small>'+esc(feedUrl(k))+'</small></div><button class="outline" data-copy-feed="'+k+'">複製</button><a class="text-btn" href="feeds/'+k+'.xml">開啟</a></div>').join('');openDialog('subscribe-dialog')}
document.addEventListener('click',ev=>{const b=ev.target.closest('button,a[data-nav]');if(!b)return;const d=b.dataset;if(d.nav){ev.preventDefault();nav(d.nav)}else if(d.filter){filter=d.filter;limit=10;if(location.hash.startsWith('#series=')){location.hash=filter==='all'?'#archive':'#series='+filter}else renderArchive()}else if(d.tag){search.value=d.tag;filter='all';if($('home-view').hidden){location.hash='#archive';libraryOnly=false}limit=10;renderArchive();$('archive').scrollIntoView()}else if(d.play){togglePlay(d.play)}else if(d.save){let id=d.save;if(saved.has(id)){saved.delete(id);toast('已取消收藏')}else{saved.add(id);toast('已加入收藏')}persist();refreshButtons(id)}else if(d.queue){if(!queue.includes(d.queue)&&d.queue!==active?.id){queue.push(d.queue);persist();renderQueue();toast('已加入待播清單')}else toast('此集已在待播清單或正在播放')}else if(d.close){$(d.close).close()}else if(d.copyFeed){copyText(feedUrl(d.copyFeed))}else if(d.share){copyText(new URL(link(map.get(d.share)),location.href.split('#')[0]).href)}else if(d.chapter!==undefined){loadEpisode(d.id,true,Number(d.chapter))}else if(d.remove){queue=queue.filter(id=>id!==d.remove);persist();renderQueue()}else if(d.up!==undefined){let i=Number(d.up);if(i>0){[queue[i-1],queue[i]]=[queue[i],queue[i-1]];persist();renderQueue()}}else if(d.queuePlay){queue=queue.filter(id=>id!==d.queuePlay);persist();renderQueue();loadEpisode(d.queuePlay,true)}else if(b.id==='detail-subscribe'){rssDialog()}});
$('theme').addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;try{localStorage.setItem('morning.theme',next)}catch{}updateTheme()});
function updateTheme(){$('theme').textContent=document.documentElement.dataset.theme==='dark'?'☀':'◐';$('theme').setAttribute('aria-label',document.documentElement.dataset.theme==='dark'?'切換淺色主題':'切換深色主題')}
$('subscribe').onclick=rssDialog;$('privacy').onclick=()=>openDialog('privacy-dialog');$('play-today').onclick=()=>recent[0]&&togglePlay(recent[0].id);$('open-queue').onclick=$('archive-queue').onclick=()=>{renderQueue();openDialog('queue-dialog')};$('clear-queue').onclick=()=>{queue=[];persist();renderQueue()};$('show-more').onclick=()=>{limit+=10;renderArchive()};
$('reset-filters').onclick=()=>{if(location.hash.startsWith('#series='))location.hash='#archive';search.value='';dateFilter.value=statusFilter.value='all';sortFilter.value='new';filter='all';limit=10;renderArchive()};
[search,dateFilter,statusFilter,sortFilter].forEach(el=>el.addEventListener(el===search?'input':'change',()=>{limit=10;renderArchive()}));
$('toggle').onclick=()=>wantsPlay&&!audio.paused?pausePlayback():requestPlay();$('retry-audio').onclick=()=>requestPlay(true);$('native-toggle').onclick=()=>{if(!audio.controls){prepareSource(failed||!!audio.error);nativeControls(true)}else nativeControls(false)};$('prev').onclick=previousEpisode;$('next').onclick=()=>nextEpisode();$('back15').onclick=()=>forward(-15);$('forward30').onclick=()=>forward(30);$('seek').oninput=()=>seekTo($('seek').value);$('player-minimize').onclick=()=>{const collapsed=player.classList.toggle('collapsed');$('player-minimize').textContent=collapsed?'⌃':'⌄';$('player-minimize').setAttribute('aria-expanded',String(!collapsed))};
$('speed').value=String(read('speed',1));if(!$('speed').value)$('speed').value='1';$('speed').onchange=()=>{audio.playbackRate=Number($('speed').value);put('speed',Number($('speed').value))};
$('sleep').onchange=()=>{clearTimeout(timer);timer=null;const mins=Number($('sleep').value);if(mins){toast('已設定 '+mins+' 分鐘後暫停');timer=setTimeout(()=>{pausePlayback();$('sleep').value='0';toast('睡眠定時結束')},mins*60000)}else toast('已取消定時')};
audio.addEventListener('loadedmetadata',()=>{if(!active||audio.readyState===0)return;if(pendingSeek!==null)seekTo(pendingSeek);if(Number.isFinite(audio.duration)){$('total').textContent=seconds(audio.duration);$('seek').max=audio.duration}try{audio.playbackRate=Number($('speed').value)}catch{}});
audio.addEventListener('play',()=>{if(download){download.abort();download=null;$('full-audio').disabled=false}wantsPlay=true;waiting();setPlayState(true)});
audio.addEventListener('playing',()=>{wantsPlay=true;failed=false;clearBuffer();if(!audio.controls)$('full-audio').hidden=true;$('retry-audio').hidden=true;setStatus('');setPlayState(true)});
audio.addEventListener('waiting',waiting);audio.addEventListener('stalled',waiting);
audio.addEventListener('pause',()=>{if(!audio.paused||wantsPlay&&audio.readyState===0&&!audio.error)return;wantsPlay=false;clearBuffer();setPlayState(false);if(!failed&&!download&&!localAudio)setStatus('');updateProgress();renderContinue()});
audio.addEventListener('timeupdate',()=>{if(!active||pendingSeek!==null||audio.readyState===0||failed)return;$('seek').value=audio.currentTime;$('current').textContent=seconds(audio.currentTime);if(Date.now()-lastPersist>2000){lastPersist=Date.now();updateProgress();document.querySelectorAll('[data-progress-label="'+active.id+'"]').forEach(x=>x.textContent='收聽至 '+seconds(audio.currentTime));document.querySelectorAll('[data-progress-bar="'+active.id+'"]').forEach(x=>x.style.width=Math.min(100,audio.currentTime/active.duration_sec*100)+'%')}});
audio.addEventListener('ended',()=>{updateProgress();if(active)progress[active.id]={time:active.duration_sec,complete:true,updated:Date.now()};persist();renderArchive();renderLatest();renderContinue();nextEpisode(true)});
audio.addEventListener('error',()=>{if(active&&audio.error&&audio.getAttribute('src'))playbackFailure(audio.error)});
window.addEventListener('pagehide',updateProgress);window.addEventListener('hashchange',route);
if('mediaSession'in navigator){[['play',requestPlay],['pause',pausePlayback],['previoustrack',previousEpisode],['nexttrack',()=>nextEpisode()],['seekbackward',()=>forward(-15)],['seekforward',()=>forward(30)],['seekto',d=>seekTo(d.seekTime)]].forEach(([action,fn])=>{try{navigator.mediaSession.setActionHandler(action,fn)}catch{}})}
$('export-data').onclick=()=>{updateProgress();const blob=new Blob([JSON.stringify({version:1,saved:[...saved],queue,progress,current:currentId},null,2)],{type:'application/json'});let u=URL.createObjectURL(blob);let a=document.createElement('a');a.href=u;a.download='morning-listening-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);toast('已匯出本機紀錄')};
$('import-data').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{const x=JSON.parse(await file.text());if(x.version!==1||!Array.isArray(x.saved)||!Array.isArray(x.queue)||!x.progress||typeof x.progress!=='object')throw Error('invalid');saved=new Set([...saved,...x.saved.filter(id=>map.has(id))]);queue=[...new Set([...queue,...x.queue.filter(id=>map.has(id))])];for(const [id,p] of Object.entries(x.progress)){if(map.has(id)&&p&&Number.isFinite(p.time)){const ep=map.get(id);if(!progress[id]||(Number(p.updated)||0)>(Number(progress[id].updated)||0))progress[id]={time:Math.max(0,Math.min(ep.duration_sec,p.time)),complete:!!p.complete,updated:Number(p.updated)||0}}}persist();route();toast('收聽紀錄已合併')}catch{toast('無法讀取這個備份檔案')}e.target.value=''};
const dates=[...new Set(eps.map(e=>e.date))];dateFilter.innerHTML='<option value="all">所有日期</option>'+dates.map(d=>'<option>'+esc(d)+'</option>').join('');$('edition-date').textContent=(dates[0]||'')+' 最新一期';$('latest-date').textContent=dates[0]||'';updateTheme();renderQueue();route();
const lastDate=dates[0]?new Date(dates[0]+'T00:00:00Z'):new Date();const weekDates=dates.filter(d=>(lastDate-new Date(d+'T00:00:00Z'))/86400000<7);
$('week-list').innerHTML=weekDates.map(d=>'<div class="week-day"><strong>'+esc(d)+'</strong><div>'+eps.filter(e=>e.date===d).map(e=>'<a class="week-link" href="'+link(e)+'"><span class="series-tag '+e.seriesInfo.class+'">'+esc(e.seriesInfo.short)+'</span> '+esc(title(e))+'</a>').join('')+'</div></div>').join('');
$('week-toggle').onclick=()=>{let open=$('week-list').hidden;$('week-list').hidden=!open;$('week-toggle').setAttribute('aria-expanded',open);$('week-toggle').textContent=open?'收合回顧':'展開回顧'};

if(currentId&&progress[currentId]&&!progress[currentId].complete){loadEpisode(currentId,false)}
})();
