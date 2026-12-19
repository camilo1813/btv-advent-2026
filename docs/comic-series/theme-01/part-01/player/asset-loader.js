(async()=>{
  const load=async name=>{
    const r=await fetch(new URL(name,location.href));
    if(!r.ok)throw Error('Publication configuration unavailable');
    return r.json();
  };
  const script=name=>new Promise((resolve,reject)=>{
    const element=document.createElement('script');element.src=name;element.onload=resolve;element.onerror=reject;document.head.append(element);
  });
  try{
    const [settings,narrative,dialogue]=await Promise.all([
      load('./config/episode.json?v=4'),load('./config/narrative.json'),load('./config/dialogue.json'),
    ]);
    const locationBase=new URL(settings.mediaBase,location.href);
    const asset=path=>new URL(path,locationBase).href;
    const resolveMedia=value=>typeof value==='string'&&value.startsWith('media:')?asset(value.slice(6)):
      Array.isArray(value)?value.map(resolveMedia):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,resolveMedia(v)])):value;
    window.BTV_WEB={settings,narrative:resolveMedia(narrative),dialogue,asset};
    void script('./player/analytics.js?v=4').catch(()=>{});
    // The native cover receives bandwidth before the opening montage and decoded scene window.
    await document.querySelector('.publication-poster')?.decode().catch(()=>{});
    await script('./player/cinematic-engine.js?v=4');
  }catch(error){
    document.getElementById('prepare-status').textContent='The episode could not load. Refresh to try again.';
    console.error(error);
  }
})();
