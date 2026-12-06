import { settings } from './config.js';

const CHOICE = 'btv.analytics.consent.v1';
const VIEWER = 'btv.viewer.v1';
const MAX_AGE = 90 * 86400000;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const page = new URL(settings.canonical);
const query = new URLSearchParams(location.search);
const production = location.origin === page.origin && location.pathname === page.pathname;
const preview = query.has('events') || query.has('diagnostic');
const test = !production && query.has('events');
const blocked = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key,value) { try { localStorage.setItem(key,value); return true; } catch { return false; } },
  remove(key) { try { localStorage.removeItem(key); } catch {} }
};

export function randomId() {
  try {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
    return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
  } catch { return null; }
}
export function shareToken() { return enabled ? randomId() : null; }

const source = ['whatsapp','system','copy','poster'].includes(query.get('utm_source')) && query.get('utm_campaign') === settings.campaign ? query.get('utm_source') : null;
const referral = source && uuid.test(query.get('sid') || '') ? query.get('sid') : null;
const credentials = production && !preview ? settings.umami.production : null;
const agent=navigator.userAgent;
const browser=/Edg\//.test(agent)?'Edge':/Firefox|FxiOS/.test(agent)?'Firefox':/Chrome|CriOS/.test(agent)?'Chrome':/Safari/.test(agent)?'Safari':'Other';
const os=/Android/.test(agent)?'Android':/iPhone|iPad|iPod/.test(agent)?'iOS':/Windows/.test(agent)?'Windows':/Macintosh/.test(agent)?'macOS':/Linux/.test(agent)?'Linux':'Other';
const queue = [];
let visit, viewer, enabled = false, ready = false, script, started = false;
let choice = storage.get(CHOICE)==='yes';

function send(record) {
  if (!enabled || !ready) return;
  try {
    const { name, fields } = record;
    const promise = window.umami.track(props=>({ ...props, url:page.pathname, referrer:'', id:viewer, ...(name ? {name,data:fields} : {}) }));
    Promise.resolve(promise).catch(()=>{});
  } catch {}
}

function dispatch(record) {
  if (test) window.dispatchEvent(new CustomEvent('btv-staging-event',{detail:record}));
  if (ready) send(record);
  else if (script && queue.length<200) queue.push(record);
}

export function report(name,fields={}) {
  if (!enabled) return;
  const event = randomId();
  if (!event) return;
  dispatch({name,fields:{
    ...fields, schema_version:1, viewer_id:viewer, visit_id:visit, event_id:event,
    content_id:settings.contentId, release_id:settings.release, event_at:new Date().toISOString(),
    environment:test?'test':'production', device:matchMedia('(pointer: coarse)').matches?'touch':'desktop',
    browser_family:browser,os_family:os,width_band:innerWidth<480?'under 480':innerWidth<900?'480–899':'900+',
    ...(source?{campaign_source:source,campaign:settings.campaign}:{}), ...(referral?{referral_share_id:referral}:{})
  }});
}

function activate() {
  if (!choice || enabled || blocked() || (!test && !credentials?.websiteId)) return;
  let previous;
  try { previous = JSON.parse(storage.get(VIEWER)); } catch {}
  const returning = uuid.test(previous?.id || '') && Date.now() < previous.expires;
  viewer = returning ? previous.id : randomId();
  visit = randomId();
  if (!viewer || !visit) return;
  if (!returning) storage.set(VIEWER,JSON.stringify({id:viewer,expires:Date.now()+MAX_AGE}));
  enabled = true;
  if (!test && !started) {
    let endpoint;
    try { endpoint = new URL(credentials.script); } catch { enabled=false; return; }
    if (endpoint.protocol !== 'https:' || !isSecureContext) { enabled=false; return; }
    script = document.createElement('script');
    script.src = endpoint.href;
    script.async = true;
    Object.assign(script.dataset,{websiteId:credentials.websiteId,distinctId:viewer,autoTrack:'false',excludeSearch:'true',excludeHash:'true',domains:page.hostname});
    const installing=script;
    script.onload = () => {
      if (script!==installing || !enabled || typeof window.umami?.track !== 'function') return;
      ready = true;
      queue.splice(0).forEach(send);
    };
    script.onerror = () => { if(script===installing){queue.length=0;script=null;} };
    document.head.append(script);
  }
  started = true;
  dispatch({name:null});
  report('teaser_landing');
  report(returning?'repeat_visit':'first_visit');
  if (source) report('shared_link_arrival',{share_method:source});
}

function stop() {
  enabled = ready = false;
  queue.length = 0;
  script?.remove();
  script = null;
  started = false;
  viewer = visit = null;
  storage.remove(VIEWER);
}

export function setupAudience() {
  const dialog = document.querySelector('#privacyDialog');
  const notice = document.querySelector('#privacyState');
  const refresh = () => {
    notice.textContent = blocked()?'Off by browser preference.':enabled?'On for this browser.':'Off.';
    dialog.querySelector('#analyticsAllow').disabled = blocked() || (!test && !credentials?.websiteId);
  };
  const start = () => {
    if(navigator.locks?.request)navigator.locks.request(VIEWER,activate).then(refresh).catch(refresh);
    else {activate();refresh();}
  };
  for (const button of document.querySelectorAll('[data-privacy]')) button.addEventListener('click',()=>{
    const share = document.querySelector('#shareDialog');
    if (share?.open) share.close();
    refresh();
    dialog.showModal();
  });
  dialog.querySelector('#analyticsAllow').addEventListener('click',()=>{choice=true;storage.set(CHOICE,'yes');start();});
  dialog.querySelector('#analyticsDecline').addEventListener('click',()=>{choice=false;storage.set(CHOICE,'no');stop();refresh();});
  window.addEventListener('storage',event=>{
    if (event.key !== CHOICE && event.key !== null) return;
    choice=storage.get(CHOICE)==='yes';
    if (choice) start(); else stop();
    refresh();
  });
  if (choice) start();
  refresh();
}
