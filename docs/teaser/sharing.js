import {releaseDate} from './release.js';
import { settings } from './config.js';
import { emit } from './analytics.js';

const shareDialog = document.querySelector('#shareDialog');
const status = document.querySelector('#shareStatus');
const link = document.querySelector('#publicLink');
const text = `BTV presents — Advent 2026 Comic Series

Two friends. Two perspectives. One purpose.

Starting from ${releaseDate.display}`;
const slogan = "Truth · Transparency · Responsibility";
const shareText = url => `${text}\n\nWatch the official teaser:\n${url}\n\n${slogan}`;
const like = document.querySelector('#like');
const native = document.querySelector('#nativeShare');
const fileButton = document.querySelector('#nativePoster');
const whatsapp = document.querySelector('#whatsAppShare');
let liked = false;
let poster = null;
let previousFocus;
try { liked = localStorage.getItem('btv_advent_like') === 'yes'; } catch {}
function campaign(source) {
  const url = new URL(settings.canonical);
  url.searchParams.set('utm_source',source);
  url.searchParams.set('utm_medium','share');
  url.searchParams.set('utm_campaign','btv_advent_2026');
  return url.href;
}
function reflectLike() {
  like.setAttribute('aria-pressed',String(liked));
  like.textContent = liked ? 'Unlike' : 'Like';
}
reflectLike();
like.addEventListener('click',() => {
  liked = !liked;
  try { localStorage.setItem('btv_advent_like',liked ? 'yes' : 'no'); } catch {}
  reflectLike();
  emit(liked ? 'like' : 'unlike');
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
  emit('share_click');
  if (!nativeSupport()) note('Use WhatsApp, save the poster or copy the link. System sharing depends on your browser.');
  else if (!poster) note('The poster is being prepared. You can share the link now.');
  else if (fileButton.disabled) note('This browser supports link sharing. Use Save poster for the image.');
  else note('');
  shareDialog.showModal();
});
whatsapp.addEventListener('click',() => emit('whatsapp_share_attempt',{ share_method:'whatsapp' }));
document.querySelector('#savePoster').addEventListener('click',() => {
  emit('poster_download_request',{ share_method:'download' });
  note('Poster download requested. Open the saved image in WhatsApp to add it to Status.');
});
function handoff(method, data) {
  emit('share_attempt',{ share_method:method });
  try {
    // Call share synchronously within the click. The File is already prepared.
    Promise.resolve(navigator.share(data)).then(() => {
      emit('share_handoff',{ share_method:method });
      note('Share request handed to the system.');
    },error => {
      const cancelled = error.name === 'AbortError';
      emit(cancelled ? 'share_cancel' : 'share_failure',{ share_method:method });
      note(cancelled ? 'Sharing cancelled or no app was selected.' : 'Sharing could not open. You can copy the link or save the poster.');
    });
  } catch {
    emit('share_failure',{ share_method:method });
    note('Sharing could not open. You can copy the link or save the poster.');
  }
}
native.addEventListener('click',() => {
  if (nativeSupport()) handoff('system',{ title:'BTV | Advent 2026 Comic Series', text:`${text}\n\n${slogan}`, url:campaign('system') });
});
fileButton.addEventListener('click',() => {
  if (poster && nativeSupport()) handoff('poster',{ files:[poster], title:'BTV | Advent 2026 Comic Series', text:shareText(campaign('poster')) });
});
document.querySelector('#copyLink').addEventListener('click',async () => {
  try {
    if (window.isSecureContext && navigator.clipboard?.writeText) await navigator.clipboard.writeText(link.value);
    else {
      link.focus();
      link.select();
      if (!document.execCommand('copy')) throw Error('manual');
    }
    emit('copy_link_success',{ share_method:'copy' });
    note('Link copied.');
  } catch {
    link.focus();
    link.select();
    emit('copy_link_manual',{ share_method:'copy' });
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


