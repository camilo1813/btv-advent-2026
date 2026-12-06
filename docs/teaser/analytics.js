import { settings } from './config.js';

const page = new URL(settings.canonical);
const query = new URLSearchParams(location.search);
const allowedSources = new Set(['whatsapp', 'system', 'copy', 'poster']);
const incoming = allowedSources.has(query.get('utm_source')) && query.get('utm_campaign') === 'btv_advent_2026' ? query.get('utm_source') : '';
const production = location.origin === page.origin && location.pathname === page.pathname;
const staging = !production && settings.umami.staging.origin === location.origin;
const preview = query.has("events") || query.has("diagnostic");
const credentials = preview ? undefined : production ? settings.umami.production : staging ? settings.umami.staging : undefined;
const events = [];
let providerReady = false;
let mounted = false;
let playback = 'initial';
let played = false;
let last = null;
let windowStart = 0;
let watched = [];
let seen = new Set();
let samples = 0;
let slow = 0;
let gaps = 0;
let observedAct = null;
let points = [];
let nextProbe = 0;
let context = { act_id: 1, cue_id: 'C01', audio_s: 0 };
const milestone = [25, 50, 75, 90];
const duration = 137.137;

function mode() {
  return document.fullscreenElement ? 'fullscreen' : 'viewport';
}
function send(event) {
  if (!providerReady) return;
  try {
    Promise.resolve(window.umami.track(props => ({
      ...props, url: page.pathname, referrer: '', name: event.name, data: event.fields
    }))).catch(() => {});
  } catch {}
}
export function emit(name, fields = {}) {
  const event = { name, fields: { release: settings.release, ...context, playback, mode: mode(), ...(incoming ? { campaign_source: incoming } : {}), device: matchMedia('(pointer: coarse)').matches ? 'touch' : 'desktop', ...fields } };
  if (query.has('events') && !production) window.dispatchEvent(new CustomEvent('btv-staging-event', { detail: event }));
  if (providerReady) send(event);
  else if (credentials?.script && events.length < 180) events.push(event);
}
export function initAnalytics(cues) {
  if (mounted) return;
  mounted = true;
  points = cues.map((cue, index) => cue.lines.map((line, i) => ({
    id: `C${String(index+1).padStart(2,'0')}-N${i+1}`, at: line.at, text: line.text
  })));
  emit('landing_visit');
  if (incoming) emit('shared_link_arrival', { share_method: incoming });
  if (!credentials?.script || !credentials.websiteId || !window.isSecureContext || query.has('events') || query.has('diagnostic')) return;
  if (staging && credentials.websiteId === settings.umami.production.websiteId) return;
  let endpoint;
  try { endpoint = new URL(credentials.script); } catch { return; }
  if (endpoint.protocol !== 'https:') return;
  const script = document.createElement('script');
  script.defer = true;
  script.src = endpoint.href;
  script.dataset.websiteId = credentials.websiteId;
  script.dataset.autoTrack = 'true';
  script.dataset.autoPageview = 'false';
  script.dataset.excludeSearch = 'true';
  script.dataset.excludeHash = 'true';
  script.dataset.domains = location.hostname;
  script.onload = () => {
    providerReady = typeof window.umami?.track === 'function';
    if (!providerReady) return;
    try { Promise.resolve(window.umami.track(props => ({ ...props, url: page.pathname, referrer: '' }))).catch(() => {}); } catch {}
    events.splice(0).forEach(send);
  };
  document.head.append(script);
}
function once(key, name, fields = {}) {
  if (seen.has(key)) return;
  seen.add(key);
  emit(name, fields);
}
export function beginReplay() {
  performanceSummary();
  playback = 'replay';
  played = false;
  last = null;
  watched = [];
  seen = new Set();
  observedAct = null;
  samples = slow = gaps = 0;
  emit('replay');
}
export function playedAudio() {
  emit(played ? 'resume' : 'playback_start');
  if(!played&&playback==='replay')emit('replay_start');
  played = true;
  last = null;
}
export function markPause() { if (played) emit('pause'); last = null; }
export function markSeek(from, to) { last = null; emit('seek', { from_s: +from.toFixed(2), to_s: +to.toFixed(2) }); }
function addWatched(from, to) {
  const end = watched.at(-1);
  if (end && from >= end[0] && from - end[1] < .02) end[1] = Math.max(to,end[1]);
  else watched.push([from,to]);
}
function coverage() {
  const ordered = [...watched].sort((a,b) => a[0]-b[0]);
  let edge = 0, total = 0;
  for (const [a,b] of ordered) {
    total += Math.max(0,b - Math.max(a,edge));
    edge = Math.max(edge,b);
  }
  return total;
}
const normal = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
function visiblePoint(point, visible) {
  const text = normal(point.text);
  if (visible.some(l => normal(l) === text)) return true;
  if (text==='generousinofferings') return visible.includes('GENEROUS')&&visible.includes('OFFERINGS');
  if (text==='salvationthroughgracenotinheritedburdens') return visible.includes('SALVATION')&&visible.includes('inherited burdens');
  if (text.startsWith('lookbeyond')) return visible.includes('BEYOND') && visible.includes('the celebrations');
  if (text.startsWith('beyondtheappearances')) return visible.includes('BEYOND') && visible.includes('the appearances');
  if (text.startsWith('discoverwhathappens')) return visible.includes('BEHIND THE SCENES');
  if (text === 'justicemercyfaithfulness') return visible.includes('FAITHFULNESS');
  return false;
}
export function frame(t, act, scene, visible, gap, work) {
  if (!played || document.hidden) {last = null; return;}
  samples++;
  if (work > 8) slow++;
  if (gap > 42) gaps++;
  context = { act_id: act, cue_id: `C${String(scene).padStart(2,'0')}`, audio_s: +t.toFixed(2) };
  if (last === null || t < last || t-last > .35) {
    last = t;
    windowStart = t;
    nextProbe = t + .12;
    observedAct = null;
    return;
  }
  if (t > last) addWatched(last,t);
  last = t;
  if (t < nextProbe) return;
  nextProbe = t + .12;
  if (t-windowStart < .18) return;
  const id = context.cue_id;
  if (visible.length) {
    if (observedAct !== act) { once(`act${act}`,`act_${act}`); observedAct=act; }
    once(id,`scene_${id}`);
    for (const point of points[scene-1] || []) {
      if (t >= point.at+.12 && visiblePoint(point,visible)) once(point.id,`narration_${point.id}`,{ narration_id:point.id });
    }
    // The single opening identity persists across the adjoining PRESENTS window.
    if (scene===3 && visible.includes('PRESENTS')) once('C03-N1','narration_C03-N1',{ narration_id:'C03-N1' });
  }
  const percent = 100*coverage()/duration;
  for (const mark of milestone) if (percent >= mark) once(`completion${mark}`,`completion_${mark}`);
}
function performanceSummary() {
  if(samples) once('performance','render_summary',{ sampled_frames:samples, slow_cpu_frames:slow, long_callback_gaps:gaps });
}
export function finish(t) {
  if (last !== null && t>=last && t-last<.35) addWatched(last,t);
  emit('playback_end');
  if (coverage() >= duration-.65) once('completion100','completion_100');
  performanceSummary();
  last = null;
}
window.addEventListener('pagehide',performanceSummary);

