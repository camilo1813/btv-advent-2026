import {releaseDate} from './release.js';
import { settings } from './config.js';
import { emit } from './analytics.js';
import { shareToken } from './audience.js';

const shareDialog = document.querySelector('#shareDialog');
const status = document.querySelector('#shareStatus');
const link = document.querySelector('#publicLink');
const text = `BTV presents — Advent 2026 Comic Series

Two friends. Two perspectives. One purpose.

Starting from ${releaseDate.display}`;
const slogan = "Truth · Transparency · Responsibility";
const shareText = url => `${text}\n\nWatch the official teaser:\n${url}\n\n${slogan}`;
const like = document.querySelector('#like');
const dislike = document.querySelector('#dislike');
const native = document.querySelector('#nativeShare');
const fileButton = document.querySelector('#nativePoster');
const whatsapp = document.querySelector('#whatsAppShare');
const reactionKey=`btv.reaction.${settings.contentId}.${settings.release}`;
let reaction='neutral';
let poster = null;
let previousFocus;
function savedReaction() {
  try {
    const saved = localStorage.getItem(reactionKey);
    const value=saved ?? (localStorage.getItem('btv_advent_like')==='yes'?'like':'neutral');
    return ['like','dislike','neutral'].includes(value)?value:'neutral';
  } catch { return reaction; }
}
reaction=savedReaction();
function campaign(source, id) {
  const url = new URL(settings.canonical);
  url.searchParams.set('utm_source',source);
  url.searchParams.set('utm_medium','share');
  url.searchParams.set('utm_campaign',settings.campaign);
  if(id)url.searchParams.set('sid',id);
  return url.href;
}
function reflectReaction() {
  like.setAttribute('aria-pressed',String(reaction==='like'));
  like.textContent = reaction==='like' ? 'Unlike' : 'Like';
  dislike.setAttribute('aria-pressed',String(reaction==='dislike'));
  dislike.textContent = reaction==='dislike' ? 'Undo dislike' : 'Dislike';
}
function changeReaction(target) {
  const apply=()=>{
    const previous=savedReaction();
    reaction=previous===target?'neutral':target;
    try { localStorage.setItem(reactionKey,reaction); } catch {}
    reflectReaction();
    const fields={reaction_state:reaction,previous_reaction_state:previous};
    const name=reaction==='like'?'reaction_like':reaction==='dislike'?'reaction_dislike':previous==='like'?'reaction_unlike':'reaction_dislike_withdrawn';
    emit(name,fields);
    emit('reaction_changed',fields);
  };
  if(navigator.locks?.request)navigator.locks.request(reactionKey,apply).catch(()=>{});
  else apply();
}
reflectReaction();
like.addEventListener('click',()=>changeReaction('like'));
dislike.addEventListener('click',()=>changeReaction('dislike'));
window.addEventListener('storage',event=>{
  if(event.key===reactionKey||event.key===null){reaction=savedReaction();reflectReaction();}
});
function note(message) { status.textContent = message; }
function nativeSupport() {
  return window.isSecureContext && typeof navigator.share === 'function';
}
native.disabled = !nativeSupport();
fileButton.disabled = true;
link.value = campaign('copy');
whatsapp.href = 'https://wa.me/?text='+encodeURIComponent(shareText(campaign('whatsapp')));
function close() {
  shareDialog.close();
  previousFocus?.focus();
}
document.querySelector('#closeShare').addEventListener('click',close);
shareDialog.addEventListener('close',() => previousFocus?.focus());
document.querySelector('#share').addEventListener('click',event => {
  previousFocus = event.currentTarget;
  emit('share_clicked');
  if (!nativeSupport()) note('Use WhatsApp, save the poster or copy the link. System sharing depends on your browser.');
  else if (!poster) note('The poster is being prepared. You can share the link now.');
  else if (fileButton.disabled) note('This browser supports link sharing. Use Save poster for the image.');
  else note('');
  shareDialog.showModal();
});
whatsapp.addEventListener('click',() => {
  const share_id=shareToken();
  whatsapp.href='https://wa.me/?text='+encodeURIComponent(shareText(campaign('whatsapp',share_id)));
  emit('share_whatsapp_attempted',{ share_method:'whatsapp',share_id });
});
document.querySelector('#savePoster').addEventListener('click',() => {
  emit('poster_download_clicked',{ share_method:'download',share_id:shareToken() });
  note('Poster download requested. Open the saved image in WhatsApp to add it to Status.');
});
function handoff(method, data, share_id) {
  const fields={share_method:method,share_id};
  emit(method==='poster'?'share_poster_attempted':'share_native_attempted',fields);
  try {
    // Call share synchronously within the click. The File is already prepared.
    Promise.resolve(navigator.share(data)).then(() => {
      emit('share_native_handoff',fields);
      note('Share request handed to the system.');
    },error => {
      const cancelled = error.name === 'AbortError';
      emit(cancelled ? 'share_cancelled' : 'share_failed',fields);
      note(cancelled ? 'Sharing cancelled or no app was selected.' : 'Sharing could not open. You can copy the link or save the poster.');
    });
  } catch {
    emit('share_failed',fields);
    note('Sharing could not open. You can copy the link or save the poster.');
  }
}
native.addEventListener('click',() => {
  if (!nativeSupport()) return;
  const id=shareToken();
  handoff('system',{ title:'BTV | Advent 2026 Comic Series', text:`${text}\n\n${slogan}`, url:campaign('system',id) },id);
});
fileButton.addEventListener('click',() => {
  if (!poster || !nativeSupport()) return;
  const id=shareToken();
  handoff('poster',{ files:[poster], title:'BTV | Advent 2026 Comic Series', text:shareText(campaign('poster',id)) },id);
});
document.querySelector('#copyLink').addEventListener('click',async () => {
  const share_id=shareToken();
  link.value=campaign('copy',share_id);
  try {
    if (window.isSecureContext && navigator.clipboard?.writeText) await navigator.clipboard.writeText(link.value);
    else {
      link.focus();
      link.select();
      if (!document.execCommand('copy')) throw Error('manual');
    }
    emit('share_link_copied',{ share_method:'copy',share_id });
    note('Link copied.');
  } catch {
    link.focus();
    link.select();
    emit('share_copy_manual',{ share_method:'copy',share_id });
    note('Select Copy in your browser to copy the highlighted link.');
  }
});
function preparePoster() {
  if (!nativeSupport() || typeof navigator.canShare !== 'function') return;
  fetch('assets/btv-advent-2026-storm.jpg').then(response => {
    if (!response.ok) throw Error('poster unavailable');
    return response.blob();
  }).then(blob => {
    poster = new File([blob],'btv-advent-2026-storm.jpg',{ type:'image/jpeg' });
    fileButton.disabled = !navigator.canShare({ files:[poster] });
    if (shareDialog.open) note(fileButton.disabled ? 'Use Save poster for the image.' : '');
  }).catch(() => {
    if (shareDialog.open) note('Use Save poster for the image.');
  });
}
if ('requestIdleCallback' in window) requestIdleCallback(preparePoster,{ timeout:3500 });
else setTimeout(preparePoster,900);
if (settings.publicCounter.enabled && settings.publicCounter.endpoint && location.origin === new URL(settings.canonical).origin) {
  let endpoint;
  try { endpoint = new URL(settings.publicCounter.endpoint); } catch {}
  if (endpoint?.protocol === 'https:') fetch(endpoint.href,{ credentials:'omit',cache:'no-store' }).then(response => response.ok ? response.json() : null).then(data => {
    if (!Number.isSafeInteger(data?.active) || data.active < 0) return;
    const counter = document.querySelector('#publicCounter');
    counter.textContent = `${data.active} estimated active sessions`;
    counter.hidden = false;
  }).catch(() => {});
}


