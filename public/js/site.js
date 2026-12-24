const $ = (s, el = document) => el.querySelector(s);

// age gate
let adult = false;
try { adult = localStorage.getItem('xid_adult') === '1'; } catch {}
if (!adult && $('#age')) $('#age').hidden = false;

// lets iOS show :active styles on tap
document.addEventListener('touchstart', () => {}, { passive: true });

// add to home screen
let installPrompt;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
if (matchMedia('(display-mode: standalone)').matches) $('[data-install]')?.setAttribute('hidden', '');
navigator.serviceWorker?.register('/sw.js');

// remember what this visit clicked (ids only, cleared when the browser session ends)
function remember(id) {
  const old = (document.cookie.match(/(?:^|; )xid_watched=([^;]*)/)?.[1] || '').split('.').filter(x => x && x !== id);
  document.cookie = `xid_watched=${[...old, id].slice(-20).join('.')}; Path=/; SameSite=Lax`;
}

function preview(card) {
  const thumb = $('.thumb', card);
  if (!card.dataset.preview || $('video', thumb)) return;
  const v = document.createElement('video');
  Object.assign(v, { src: card.dataset.preview, muted: true, loop: true, playsInline: true });
  thumb.append(v);
  v.play().catch(() => {});
}
const stopPreview = card => { card.classList.remove('loading'); $('.thumb video', card)?.remove(); };

document.addEventListener('pointerover', e => {
  const card = e.target.closest('.card');
  if (card && e.pointerType === 'mouse') preview(card);
});
document.addEventListener('pointerout', e => {
  const card = e.target.closest('.card');
  if (card && e.pointerType === 'mouse' && !card.contains(e.relatedTarget) && !card.classList.contains('loading')) stopPreview(card);
});
addEventListener('pageshow', () => document.querySelectorAll('.card').forEach(stopPreview));

document.addEventListener('click', async e => {
  const t = e.target;
  const card = t.closest('.card');
  if (card) {
    remember(card.dataset.id);
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    preview(card);
    card.classList.add('loading');
    // short pause so the preview is visible, then it keeps playing while the next page loads
    setTimeout(() => { location.href = card.href; }, 700);
    return;
  }
  if (t.closest('[data-unset]')) e.preventDefault();
  if (t.closest('[data-age]')) { try { localStorage.setItem('xid_adult', '1'); } catch {} $('#age').hidden = true; }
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
  const vote = t.closest('[data-vote]');
  if (vote) {
    const r = await fetch(`/api/vote/${vote.dataset.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ field: vote.dataset.vote }) });
    if ((await r.json()).counted) vote.setAttribute('aria-pressed', 'true');
  }
  const more = t.closest('[data-more]');
  if (more) {
    more.disabled = true;
    try {
      const q = new URLSearchParams({ offset: more.dataset.offset, path: location.pathname, q: new URLSearchParams(location.search).get('q') || '' });
      const r = await (await fetch(`/api/more?${q}`)).json();
      $('#grid').insertAdjacentHTML('beforeend', r.html);
      more.dataset.offset = +more.dataset.offset + +more.dataset.step;
      if (r.done) more.remove();
    } finally { more.disabled = false; }
  }
});
