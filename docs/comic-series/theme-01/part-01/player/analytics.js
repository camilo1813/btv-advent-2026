(()=>{
  const web=window.BTV_WEB, settings=web.settings;
  const simulated=location.hostname==='127.0.0.1'&&new URLSearchParams(location.search).get('analytics')==='local';
  const allowed=new Set(['episode_open','poster_presented','play_requested','assets_ready','playback_start','playback_pause',
    'playback_resume','playback_seek','playback_milestone','replay_start','shot_enter','shot_complete','dialogue_presented',
    'dialogue_complete','audio_mute','audio_unmute','volume_change','buffering_start','buffering_end','asset_error',
    'playback_error','closing_enter','part02_announcement_presented','episode_complete']);
  const consent=()=>sessionStorage.getItem('btv-analytics-consent')==='yes';
  const canTrack=()=>simulated||(settings.analytics.enabled&&navigator.doNotTrack!=='1'&&!navigator.globalPrivacyControl&&consent());
  const queue=[];
  let busy=false,ready=false,active=false,last=0,index=-1,milestone=0,started=false,terminal=false,watched=0;
  let run=crypto.randomUUID?.()??String(Date.now()), buffering=null, requested=false, seenEnd=false;
  const validKeys=new Set(['ms','from_ms','to_ms','shot','dialogue','elapsed_ms','percent','audio_state','error']);
  const send=(n,props={})=>{
    if(!canTrack()||!allowed.has(n)||queue.length>=48)return;
    const payload={episode:'BTV_T01_P01',production:'V06.1',publication:'V01',playback_ref:run};
    for(const [k,v] of Object.entries(props)){
      if(validKeys.has(k)&&(Number.isSafeInteger(v)||typeof v==='string'&&/^[a-zA-Z0-9_-]{1,65}$/.test(v)))payload[k]=v;
    }
    queue.push({name:n,data:payload}); schedule();
  };
  const schedule=()=>{
    if(busy)return;
    busy=true;
    setTimeout(async()=>{
      let retry=false;
      try{
        if(!canTrack()){queue.length=0;return;}
        const item=queue[0];
        if(!item)return;
        if(simulated){
          const r=await fetch('/__events',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(item),signal:AbortSignal.timeout(3000)});
          if(!r.ok)throw Error('collector');
        }else if(window.umami)window.umami.track(item.name,item.data);
        else {queue.shift();return;}
        queue.shift();
      }catch{queue.shift();retry=true;}
      finally{busy=false;if(queue.length)retry?setTimeout(schedule,1000):schedule();}
    },12);
  };
  const media=document.getElementById('candidate-c'), button=document.getElementById('begin'), poster=document.querySelector('.publication-poster');
  if(settings.analytics.enabled&&!simulated){
    const activate=()=>{
      if(!canTrack()||document.getElementById('btv-tracker'))return;
      const script=document.createElement('script');
      script.id='btv-tracker';script.defer=true;script.src=settings.analytics.tracker;
      script.dataset.websiteId=settings.analytics.siteId;
      script.dataset.autoTrack='false';script.dataset.excludeSearch='true';script.dataset.excludeHash='true';
      script.dataset.domains=location.hostname;script.dataset.doNotTrack='true';
      script.onload=()=>{window.umami?.track();send('episode_open');if(poster.complete&&poster.naturalWidth)send('poster_presented');};
      document.head.append(script);
    };
    addEventListener('btv-consent-change',activate);activate();
    addEventListener('storage',activate);
    const consentControl=document.querySelector('[data-publication-consent]');
    consentControl?.removeAttribute('hidden');
  }
  if(simulated){send('episode_open'); if(poster.complete&&poster.naturalWidth)send('poster_presented');else poster.addEventListener('load',()=>send('poster_presented'),{once:true});}
  button.addEventListener('click',()=>{requested=true;send('play_requested');});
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
    run=crypto.randomUUID?.()??String(Date.now());started=false;terminal=false;seenEnd=false;watched=0;milestone=0;index=-1;last=0;requested=true;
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
  document.querySelector('[data-publication-consent]')?.addEventListener('click',e=>{
    const yes=!consent();sessionStorage.setItem('btv-analytics-consent',yes?'yes':'no');e.currentTarget.setAttribute('aria-pressed',String(yes));
    dispatchEvent(new Event('btv-consent-change'));
  });
})();
