import { settings } from './config.js';

const PREVIOUS_CHOICE = 'btv.analytics.consent.v1';
const VIEWER_ID_KEY = 'btv.viewer.v1';
const page = new URL(settings.canonical);
const query = new URLSearchParams(location.search);
const production = location.origin === page.origin && location.pathname === page.pathname;
const preview = query.has('events') || query.has('diagnostic');
const test = !production && query.has('events');
function blocked() {
  if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1') return true;
  try { return localStorage.getItem(PREVIOUS_CHOICE)==='no'; } catch { return true; }
}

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

function getViewerId() {
  try {
    const stored = localStorage.getItem(VIEWER_ID_KEY);
    if (stored && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(stored)) return stored;
    const id = randomId();
    if (id) localStorage.setItem(VIEWER_ID_KEY,id);
    return id;
  } catch { return null; }
}
const source = ['whatsapp','system','copy','poster'].includes(query.get('utm_source')) && query.get('utm_campaign') === settings.campaign ? query.get('utm_source') : null;
const credentials = production && !preview ? settings.umami.production : null;
const agent=navigator.userAgent;
const browser=/Edg\//.test(agent)?'Edge':/Firefox|FxiOS/.test(agent)?'Firefox':/Chrome|CriOS/.test(agent)?'Chrome':/Safari/.test(agent)?'Safari':'Other';
const os=/Android/.test(agent)?'Android':/iPhone|iPad|iPod/.test(agent)?'iOS':/Windows/.test(agent)?'Windows':/Macintosh/.test(agent)?'macOS':/Linux/.test(agent)?'Linux':'Other';
const queue = [];
let enabled = false, ready = false, script;
let viewerId;

function send(record) {
  if (!enabled || !ready) return;
  try {
    const { name, fields } = record;
    const promise = window.umami.track(props=>({ ...props, url:page.pathname, referrer:'', ...(name ? {name,data:fields} : {}) }));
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
  const {playback_id,...metrics}=fields;
  dispatch({name,fields:{
    ...metrics, schema_version:2, event_id:event,
    ...(viewerId?{viewer_id:viewerId}:{}),
    content_id:settings.contentId, release_id:settings.release, event_at:new Date().toISOString(),
    environment:test?'test':'production', device:matchMedia('(pointer: coarse)').matches?'touch':'desktop',
    browser_family:browser,os_family:os,width_band:innerWidth<480?'under 480':innerWidth<900?'480–899':'900+',
    ...(source?{campaign_source:source,campaign:settings.campaign}:{})
  }});
}

export function setupAudience() {
  if (enabled || blocked() || (!test && !credentials?.websiteId)) return;
  enabled = true;
  viewerId = getViewerId();
  if (!test) {
    let endpoint;
    try { endpoint = new URL(credentials.script); } catch { enabled=false; return; }
    if (endpoint.protocol !== 'https:' || !isSecureContext) { enabled=false; return; }
    script = document.createElement('script');
    script.src = endpoint.href;
    script.async = true;
    Object.assign(script.dataset,{websiteId:credentials.websiteId,autoTrack:'false',excludeSearch:'true',excludeHash:'true',doNotTrack:'true',domains:page.hostname});
    if (viewerId) script.dataset.distinctId = viewerId;
    const installing=script;
    script.onload = () => {
      if (script!==installing || !enabled || typeof window.umami?.track !== 'function') return;
      ready = true;
      queue.splice(0).forEach(send);
    };
    script.onerror = () => { if(script===installing){queue.length=0;script=null;} };
    document.head.append(script);
  }
  dispatch({name:null});
  report('teaser_landing');
  if (source) report('shared_link_arrival',{share_method:source});
}
