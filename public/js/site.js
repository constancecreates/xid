const $ = (s, el = document) => el.querySelector(s);

// age gate
let adult = false;
try { adult = localStorage.getItem('xxtapes_adult') === '1'; } catch {}
if (!adult && $('#age') && !/bot|crawl|spider|slurp|google-inspectiontool/i.test(navigator.userAgent)) $('#age').hidden = false;

// lets iOS show :active styles on tap
document.addEventListener('touchstart', () => {}, { passive: true });

// add to home screen
let installPrompt;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
if (matchMedia('(display-mode: standalone)').matches) $('[data-install]')?.setAttribute('hidden', '');
navigator.serviceWorker?.register('/sw.js');

// Tell the server which thumbnails were really on screen, so the same ones are not repeated forever.
const signal = data => navigator.sendBeacon('/api/signal', JSON.stringify(data));
let seen = [], timer;
const sendSeen = () => { clearTimeout(timer); if (seen.length) signal({ seen: seen.splice(0, 100) }); };
const watcher = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) {
    seen.push(e.target.dataset.id);
    watcher.unobserve(e.target);
    clearTimeout(timer);
    timer = setTimeout(sendSeen, 2000);
  }
}, { threshold: 0.6 });
const watchCards = () => document.querySelectorAll('.card:not([data-watched])').forEach(c => { c.dataset.watched = 1; watcher.observe(c); });
watchCards();
addEventListener('pagehide', sendSeen);

function preview(card) {
  const thumb = $('.thumb', card);
  if (!card.dataset.preview) return null;
  let v = $('video', thumb);
  if (v) return v;
  v = document.createElement('video');
  // stays invisible over the thumbnail until it has frames, so no loading graphic ever shows
  Object.assign(v, { src: card.dataset.preview, poster: $('img', thumb).src, muted: true, loop: true, playsInline: true, preload: 'auto' });
  v.style.opacity = 0;
  v.addEventListener('playing', () => { v.style.opacity = 1; });
  thumb.append(v);
  v.play().catch(() => {});
  return v;
}
const stopPreview = card => { delete card.dataset.opening; $('.thumb video', card)?.remove(); };

// start fetching the preview the moment a finger or button goes down
document.addEventListener('pointerdown', e => { const c = e.target.closest('.card'); if (c) preview(c); });
document.addEventListener('pointercancel', e => { const c = e.target.closest('.card'); if (c) stopPreview(c); });
document.addEventListener('pointerover', e => {
  const card = e.target.closest('.card');
  if (card && e.pointerType === 'mouse') preview(card);
});
document.addEventListener('pointerout', e => {
  const card = e.target.closest('.card');
  if (card && e.pointerType === 'mouse' && !card.contains(e.relatedTarget) && !card.dataset.opening) stopPreview(card);
});
addEventListener('pageshow', () => document.querySelectorAll('.card').forEach(stopPreview));

document.addEventListener('click', async e => {
  const t = e.target;
  const card = t.closest('.card');
  if (card) {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    card.dataset.opening = 1;
    const video = preview(card);
    let gone = false;
    const go = () => { if (!gone) { gone = true; location.href = card.href; } };
    // leave as soon as the preview has had a moment on screen; it keeps playing while the page loads
    if (!video) return go();
    if (!video.paused && video.readyState > 2) setTimeout(go, 150);
    else video.addEventListener('playing', () => setTimeout(go, 150), { once: true });
    setTimeout(go, 500);
    return;
  }
  if (t.closest('[data-unset]')) e.preventDefault();
  if (t.closest('[data-age]')) { try { localStorage.setItem('xxtapes_adult', '1'); } catch {} $('#age').hidden = true; }
  const open = t.closest('[data-open]');
  if (open) document.getElementById(open.dataset.open).showModal();
  if (t.closest('[data-close]') || t.matches('dialog')) t.closest('dialog').close();
  if (t.closest('[data-search]')) { const f = $('.searchbar'); f.hidden = !f.hidden; if (!f.hidden) $('input', f).focus(); }
  if (t.closest('[data-install]')) {
    if (installPrompt) { installPrompt.prompt(); installPrompt = null; }
    else $('#install-help').showModal();
  }
  const toggle = t.closest('[data-toggle]');
  if (toggle) { const el = document.getElementById(toggle.dataset.toggle); el.hidden = !el.hidden; }
  const copy = t.closest('[data-copy]');
  if (copy) { await navigator.clipboard.writeText(copy.previousElementSibling.value); copy.textContent = 'Copied'; }
  if (t.closest('[data-forget]')) {
    await fetch('/api/forget', { method: 'POST' });
    location.href = '/';
  }
  const vote = t.closest('[data-vote]');
  if (vote) {
    const r = await fetch(`/api/vote/${vote.dataset.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ field: vote.dataset.vote }) });
    if ((await r.json()).counted) vote.setAttribute('aria-pressed', 'true');
  }
  const more = t.closest('[data-more]');
  if (more) {
    more.disabled = true;
    try {
      const q = new URLSearchParams({ have: [...document.querySelectorAll('#grid .card')].map(c => c.dataset.id).join('.'), path: location.pathname, q: new URLSearchParams(location.search).get('q') || '' });
      const r = await (await fetch(`/api/more?${q}`)).json();
      $('#grid').insertAdjacentHTML('beforeend', r.html);
      watchCards();
      if (r.done) more.remove();
    } finally { more.disabled = false; }
  }
});
