(()=>{
  const web=window.BTV_WEB, settings=web.settings;
  const config=settings.analytics;
  if(!config?.enabled||new URL(settings.canonical).origin!==location.origin||
    ['1','yes'].includes(navigator.doNotTrack)||navigator.globalPrivacyControl===true)return;
  // Preserve explicit opt-outs made with the earlier player.
  try{if(sessionStorage.getItem('btv-analytics-consent')==='no')return;}catch{}
  const allowed=new Set(['episode_open','poster_presented','play_requested','assets_ready','playback_start','playback_pause',
    'playback_resume','playback_seek','playback_milestone','replay_start','shot_enter','shot_complete','dialogue_presented',
    'dialogue_complete','audio_mute','audio_unmute','volume_change','buffering_start','buffering_end','asset_error',
    'playback_error','closing_enter','part02_announcement_presented','episode_complete']);
  const queue=[];
  let busy=false,trackerReady=false,trackerUnavailable=false,ready=false,active=false,last=0,milestone=0,started=false,terminal=false,watched=0;
  let run=crypto.randomUUID?.()??String(Date.now()), buffering=null,seenEnd=false;
  const validKeys=new Set(['ms','from_ms','to_ms','shot','dialogue','elapsed_ms','percent','audio_state','error']);
  const send=(n,props={})=>{
    if(trackerUnavailable||!allowed.has(n)||queue.length>=48)return;
    const payload={episode:'BTV_T01_P01',production:'V06.1',publication:'V01',playback_ref:run};
    for(const [k,v] of Object.entries(props)){
      if(validKeys.has(k)&&(Number.isSafeInteger(v)||typeof v==='string'&&/^[a-zA-Z0-9_-]{1,65}$/.test(v)))payload[k]=v;
    }
    queue.push({name:n,data:payload}); schedule();
  };
  const schedule=()=>{
    if(busy||!trackerReady||!queue.length)return;
    busy=true;
    setTimeout(async()=>{
      try{
        const item=queue.shift();
        await window.umami.track(item.name,item.data);
      }catch{}finally{busy=false;schedule();}
    },12);
  };
  const media=document.getElementById('candidate-c'), button=document.getElementById('begin'), poster=document.querySelector('.publication-poster');
  const script=document.createElement('script');
  script.id='btv-tracker';script.src=config.tracker;script.dataset.websiteId=config.siteId;
  script.dataset.autoTrack='false';script.dataset.excludeSearch='true';script.dataset.excludeHash='true';
  script.dataset.domains=location.hostname;script.dataset.doNotTrack='true';
  script.onerror=()=>{trackerUnavailable=true;queue.length=0;};
  script.onload=async()=>{
    if(!window.umami){script.onerror();return;}
    try{await window.umami.track();}catch{}
    trackerReady=true;
    schedule();
  };
  send('episode_open');
  if(poster.complete&&poster.naturalWidth)send('poster_presented');
  else poster.addEventListener('load',()=>send('poster_presented'),{once:true});
  document.head.append(script);
  button.addEventListener('click',()=>send('play_requested'));
  let pauseDebounce=0, seekFrom=null;
  media.addEventListener('seeking',()=>{seekFrom??=last;});
  media.addEventListener('seeked',()=>{if(seekFrom!==null&&Math.abs(seekFrom-Math.round(media.currentTime*1000))>400)
    send('playback_seek',{from_ms:seekFrom,to_ms:Math.round(media.currentTime*1000)});seekFrom=null;});
  media.addEventListener('waiting',()=>{if(started&&!media.paused&&buffering===null){buffering=performance.now();send('buffering_start',{ms:last});}});
  media.addEventListener('playing',()=>{if(buffering!==null){send('buffering_end',{ms:last,elapsed_ms:Math.round(performance.now()-buffering)});buffering=null;}});
  media.addEventListener('error',()=>send('playback_error',{error:'media_error',ms:last}));
  web.buffer=(waiting,ms,elapsed=0)=>send(waiting?'buffering_start':'buffering_end',waiting?{ms}:{ms,elapsed_ms:Math.round(elapsed)});
  web.assetError=ms=>send('playback_error',{error:'plate_unavailable',ms});
  let muted=media.muted, level=media.volume;
  media.addEventListener('volumechange',()=>{if(muted!==media.muted){muted=media.muted;send(muted?'audio_mute':'audio_unmute',{ms:last});}
    if(level!==media.volume){level=media.volume;send('volume_change',{percent:Math.round(level*100)});}});
  for(const target of ['cinema-replay','complete'])document.getElementById(target)?.addEventListener('click',()=>{
    run=crypto.randomUUID?.()??String(Date.now());started=false;terminal=false;seenEnd=false;watched=0;milestone=0;last=0;
    send('replay_start');
  });
  web.sample=()=>{
    const s=window.BTVNarrative?.snapshot();
    if(!s)return;
    const now=s.t;
    if(s.ready&&!ready){ready=true;send('assets_ready');}
    if(s.playing&&!active){send(started?'playback_resume':'playback_start',{ms:now});started=true;}
    if(!s.playing&&active&&now<509100&&performance.now()-pauseDebounce>700){pauseDebounce=performance.now();send('playback_pause',{ms:now});}
    const elapsed=now-last;
    if(s.playing&&active&&elapsed>=0&&elapsed<600){
      watched+=elapsed;
      const hits=[25,50,75,90];
      if(milestone<hits.length&&watched>=509100*hits[milestone]/100){send('playback_milestone',{ms:now,percent:hits[milestone++]});}
      if(now>=502100&&!seenEnd){seenEnd=true;send('closing_enter',{ms:now});}
    }
    if(now>=509100&&started&&!terminal&&watched>=509100*.95){terminal=true;send('episode_complete',{ms:509100,elapsed_ms:watched});}
    active=s.playing;last=now;
  };
  web.sample();
})();
