import { randomId, report, setupAudience } from './audience.js';

const aliases = { play_click:'play_clicked', fullscreen_attempt:'fullscreen_attempted', fullscreen_failure:'fullscreen_failed', image_decode_failure:'asset_load_error' };
let playback = 'initial';
let playbackId = null, phase = 'idle';
let last = null;
let foreground = 0, lastWall = 0;
let windowStart = 0;
let watched = [];
let seen = new Set();
let samples = 0;
let slow = 0;
let gaps = 0;
let points = [];
let acts, duration, media;
let nextProbe = 0;
let context = { act_id: 1, cue_id: 'C01', audio_s: 0 };
const milestone = [25, 50, 75, 90];
const seconds = value=>Number(value.toFixed(3));

export function emit(name, fields = {}) {
  report(aliases[name]||name,{...context, ...fields, playback_mode:playback,
    ...(playbackId?{playback_id:playbackId,foreground_s:seconds(foreground),watched_s:seconds(coverage())}:{}),
    fullscreen:!!document.fullscreenElement,audio_state:media?.muted||media?.volume===0?'muted':'enabled',
    playback_percent:seconds(Math.min(100,100*(fields.audio_s ?? context.audio_s)/duration))});
}

export function initAnalytics(cues, boundaries, length, audio) {
  acts = [...boundaries,length]; duration = length; media = audio;
  points = cues.map((cue, index) => cue.lines.map((line, i) => ({
    id: `C${String(index+1).padStart(2,'0')}-N${i+1}`, at: line.at, text: line.text
  })));
  setupAudience();
}
function once(key, name, fields = {}) {
  if (seen.has(key)) return;
  seen.add(key);
  emit(name, fields);
}
export function beginReplay() {
  emit('replay_clicked');
  if (phase==='playing' || phase==='paused') abandon('replay');
  playback = 'replay';
  phase = 'idle';
  playbackId = null;
  last = null;
  watched = [];
  seen = new Set();
  foreground = samples = slow = gaps = 0;
  context = { act_id:1, cue_id:'C01', audio_s:0 };
}
export function playedAudio() {
  if (phase==='playing') return;
  if (phase==='idle') {
    playbackId=randomId();
    emit('playback_started');
    if (playback==='replay') emit('replay_started');
    if (!media.muted && media.volume>0) emit('audio_started');
  } else if (phase==='paused') emit('playback_resumed');
  phase = 'playing';
  last = null;
}
export function markPause() { if (phase==='playing') { emit('playback_paused'); phase='paused'; } last=null; }
export function interrupt() { last=null; }
export function markSeek(from,to) { last=null; if(playbackId)emit('playback_seeked',{from_s:seconds(from),to_s:seconds(to)}); }
function addWatched(from, to) {
  const end = watched.at(-1);
  if (end && from >= end[0] && from - end[1] < .02) end[1] = Math.max(to,end[1]);
  else watched.push([from,to]);
}
function coverage(low=0,high=duration) {
  const ordered = [...watched].sort((a,b) => a[0]-b[0]);
  let edge = 0, total = 0;
  for (const [start,end] of ordered) {
    const a=Math.max(start,low), b=Math.min(end,high);
    if(b<=a) continue;
    total += Math.max(0,b-Math.max(a,edge));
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
  if (phase!=='playing' || document.hidden || media.seeking) {last = null; return;}
  const now=performance.now();
  samples++;
  if (work > 8) slow++;
  if (gap > 42) gaps++;
  context = { act_id: act, cue_id: `C${String(scene).padStart(2,'0')}`, audio_s: +t.toFixed(2) };
  if (last === null || t < last || t-last > .35) {
    last = t;
    lastWall=now;
    windowStart = t;
    nextProbe = t + .12;
    return;
  }
  if (t > last) { addWatched(last,t); foreground+=Math.min((now-lastWall)/1000,t-last); }
  last = t;
  lastWall=now;
  if (t < nextProbe) return;
  nextProbe = t + .12;
  if (t-windowStart < .18) return;
  const id = context.cue_id;
  if (visible.length) {
    once(`act${act}`,'act_entered');
    once(id,`scene_${id}`);
    for (const point of points[scene-1] || []) {
      if (t >= point.at+.12 && visiblePoint(point,visible)) once(point.id,'narration_checkpoint',{ narration_id:point.id });
    }
    // The single opening identity persists across the adjoining PRESENTS window.
    if (scene===3 && visible.includes('PRESENTS')) once('C03-N1','narration_checkpoint',{ narration_id:'C03-N1' });
  }
  const percent = 100*coverage()/duration;
  for (const mark of milestone) if (percent >= mark) once(`completion${mark}`,`progress_${mark}`);
  actCompletions();
}
function actCompletions() {
  for(let i=0;i<acts.length-1;i++){
    const reached=coverage(acts[i],acts[i+1]);
    if (reached>=acts[i+1]-acts[i]-.30) once(`actEnd${i+1}`,'act_completed',{act_id:i+1,act_watched_s:seconds(reached)});
  }
}
function actTotals() {
  return Object.fromEntries(acts.slice(0,-1).map((start,i)=>[`act_${i+1}_watched_s`,seconds(coverage(start,acts[i+1]))]));
}
function performanceSummary() {
  if(samples) once('performance','rendering_diagnostics',{ sampled_frames:samples, slow_cpu_frames:slow, long_callback_gaps:gaps });
}
export function finish(t) {
  if(phase!=='playing') return;
  if (last !== null && t>=last && t-last<.35) addWatched(last,t);
  context.audio_s=t;
  actCompletions();
  emit('playback_completed',{...actTotals(),fully_watched:coverage()>=duration-.65});
  if (coverage() >= duration-.65) once('completion100','progress_100');
  performanceSummary();
  phase='completed';
  last = null;
}
function abandon(reason) {
  once('abandon','playback_abandoned',{...actTotals(),reason});
  performanceSummary();
}
window.addEventListener('pagehide',event=>{
  if (!event.persisted && (phase==='playing'||phase==='paused')) abandon('pagehide');
});

