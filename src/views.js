import { CATEGORIES, SUBHEADER, MENU, FOOTER, PER_PAGE, MORE } from './config.js';
import { esc, catSlug, clock, compact, time } from './html.js';
import { publicUrl } from './storage.js';

const I = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
  add: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 8v8M8 12h8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.500-6 8-6s8 2 8 6"/>',
  eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.500"/>',
  up: '<path d="M7 11v9H3v-9zM7 11l4-8c2 0 3 1 2.500 3L13 9h6c2 0 2.500 1.500 2 3l-2 7c-.4 1-1 1-2 1H7"/>',
  down: '<path d="M7 13V4H3v9zM7 13l4 8c2 0 3-1 2.500-3L13 15h6c2 0 2.500-1.500 2-3l-2-7c-.4-1-1-1-2-1H7"/>',
  save: '<path d="M12 3v11m-5-5l5 5 5-5M4 20h16"/>',
  share: '<circle cx="18" cy="5" r="2.500"/><circle cx="6" cy="12" r="2.500"/><circle cx="18" cy="19" r="2.500"/><path d="M8 11l8-5M8 13l8 5"/>'
};
export const icon = n => `<svg class="size-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

export const logo = '<a href="/" class="logo" aria-label="Xid home"><b>X</b>id</a>';

export function head(title, { description = 'Xid videos', image = '', noindex = false } = {}) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<meta name="rating" content="RTA-5042-1996-1400-1577-RTA">
${noindex ? '<meta name="robots" content="noindex">' : ''}${image ? `<meta property="og:image" content="${esc(image)}">` : ''}
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#161616" media="(prefers-color-scheme: dark)">
<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icons/icon-192.png"><link rel="stylesheet" href="/app.css"></head>`;
}

const adLink = (links, key, label, cls = '') => links[key]
  ? `<a class="${cls}" href="${esc(links[key])}" rel="sponsored noopener nofollow" target="_blank">${label}</a>`
  : `<a class="${cls}" href="#" data-unset>${label}</a>`;

export function layout({ title, body, settings, admin, meta, scripts = '' }) {
  const links = settings.links || {};
  const badge = k => k === 'join' ? '<span class="red-tag">RED</span>' : '';
  // Ad scripts never run for a signed-in admin: a third-party script on this origin could use the admin session.
  const popunder = admin ? '' : settings.popunder || '';
  return `${head(title, meta)}<body>
<header class="topbar">
  <button class="icon-btn" data-open="menu" aria-label="Open menu">${icon('menu')}</button>
  <button class="icon-btn" data-search aria-label="Search">${icon('search')}</button>
  <div class="grow flex justify-center">${logo}</div>
  <button class="icon-btn" data-install aria-label="Add to Home screen" title="Add to Home screen">${icon('add')}</button>
  <a class="icon-btn" href="/dashboard" aria-label="Admin sign in">${icon('user')}</a>
</header>
<nav class="subheader">${SUBHEADER.map(([k, l]) => adLink(links, k, badge(k) + `<span>${l}</span>`)).join('')}</nav>
<form class="searchbar" action="/search" hidden><input name="q" type="search" placeholder="Search Xid videos" aria-label="Search videos" required><button aria-label="Search">${icon('search')}</button></form>
<dialog id="menu" class="drawer">
  <button class="icon-btn" data-close aria-label="Close menu">${icon('close')}</button>
  ${adLink(links, MENU[0][0], MENU[0][1], 'row')}
  <details><summary class="row">Categories</summary>${CATEGORIES.map(c => `<a class="row sub" href="/${catSlug(c)}">${esc(c)}</a>`).join('')}</details>
  ${MENU.slice(1).map(([k, l]) => adLink(links, k, l, 'row')).join('')}
</dialog>
<main>${body}</main>
<footer class="footer">
  <p><strong>Xid</strong> is a video site for adults aged 18 and over. Parents can block it: this site carries the RTA label.</p>
  <nav>${FOOTER.map(([k, l]) => adLink(links, k, l)).join('')}<a href="/content-removal">Content removal</a></nav>
</footer>
<dialog id="install-help" class="modal"><h2>Add Xid to your Home screen</h2>
  <p>iPhone or iPad: tap Share, then Add to Home Screen.</p><p>Android or desktop: open the browser menu, then choose Install app or Add to Home screen.</p>
  <button class="btn" data-close>Close</button></dialog>
<div id="age" class="age-gate" hidden><div><h2>Are you 18 or older?</h2><p>Xid has sexually explicit videos.</p>
  <button class="btn" data-age>Yes, enter</button><a class="btn btn-quiet" href="https://www.google.com">No, leave</a></div></div>
<script src="/js/site.js" defer></script>${scripts}${popunder}</body></html>`;
}

export function card(v) {
  return `<article><a class="card" href="/${esc(v.uploader)}/${esc(encodeURIComponent(v.slug))}" data-id="${v.id}" data-preview="${esc(publicUrl(v.previewKey))}">
  <span class="thumb"><img src="${esc(publicUrl(v.thumbKey))}" alt="" loading="lazy" width="640" height="360">
  <span class="badge">${v.quality}</span></span>
  <h2>${esc(v.title)}</h2>
  <p>${compact(v.views)} ${v.views === 1 ? 'view' : 'views'} - ${time(v.createdAt)} - <span class="pill">${clock(v.duration)}</span></p></a></article>`;
}

function pagination(base, page, pages) {
  if (pages < 2) return '';
  const url = n => `${base.path}${base.path.endsWith('/') ? '' : '/'}${n}${base.query}`;
  const nums = [...new Set([1, page - 2, page - 1, page, page + 1, page + 2, pages])]
    .filter(n => n >= 1 && n <= pages).sort((a, b) => a - b);
  let out = '', last = 0;
  for (const n of nums) {
    if (n - last > 1) out += '<span>…</span>';
    out += n === page ? `<b aria-current="page">${n}</b>` : `<a href="${url(n)}">${n}</a>`;
    last = n;
  }
  return `<nav class="pager" aria-label="Pages">${out}${page < pages ? `<a href="${url(page + 1)}" aria-label="Next page">›</a>` : ''}</nav>`;
}

export function listing({ heading, videos, total, page, base }) {
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const next = page * PER_PAGE;
  return `<h1 class="page-title">${esc(heading)}</h1>
${videos.length ? `<div class="grid-videos" id="grid">${videos.map(card).join('')}</div>` : '<p class="empty">No videos here yet. Try another category or check back soon.</p>'}
${next < total ? `<button class="btn show-more md:hidden" data-more data-offset="${next}" data-step="${MORE}">Show more</button>` : ''}
${pagination(base, page, pages)}`;
}

export function player(v, settings, admin) {
  return `<div class="player" data-player data-id="${v.id}" data-vast="${esc(admin ? '' : settings.vast || '')}">
  <video src="${esc(publicUrl(v.videoKey))}" poster="${esc(publicUrl(v.thumbKey))}" controls playsinline preload="metadata"></video>
  <button class="big-play" aria-label="Play video"></button>
  <a class="ad-click" target="_blank" rel="sponsored noopener" hidden>Visit advertiser</a>
  <button class="ad-skip" hidden></button></div>`;
}

export function videoPage({ v, related, settings, admin, origin }) {
  const url = `${origin}/${v.uploader}/${encodeURIComponent(v.slug)}`;
  const votes = v.likes + v.dislikes;
  const up = votes ? Math.round(v.likes / votes * 100) : 0;
  const link = settings.links?.download;
  return `<article class="watch">
<div class="watch-title"><h1>${esc(v.title)}</h1><span class="pill">${clock(v.duration)}</span><span class="pill">${v.quality}</span>${time(v.createdAt)}</div>
<div class="chips"><a class="chip chip-owner" href="/channel/${esc(v.uploader)}">${esc(v.uploader)}</a>
${v.categories.map(c => `<a class="chip" href="/${catSlug(c)}">${esc(c)}</a>`).join('')}</div>
${player(v, settings, admin)}
<div class="console">
  <span>${icon('eye')}${compact(v.views)}</span>
  <button data-vote="likes" data-id="${v.id}" aria-label="Like">${icon('up')}${up}%</button>
  <button data-vote="dislikes" data-id="${v.id}" aria-label="Dislike">${icon('down')}${votes ? 100 - up : 0}%</button>
  <a class="ml-auto" href="${esc(link || '#')}" ${link ? 'target="_blank" rel="sponsored noopener nofollow"' : 'data-unset'}>${icon('save')}Download</a>
  <button data-toggle="share">${icon('share')}Share</button>
</div>
<div id="share" class="share" hidden>
  <label>Page link<span><input readonly value="${esc(url)}"><button class="btn" data-copy>Copy</button></span></label>
  <label>Embed code<span><input readonly value="${esc(`<iframe src="${origin}/embed/${v.id}" width="640" height="360" allowfullscreen></iframe>`)}"><button class="btn" data-copy>Copy</button></span></label>
</div></article>
<section class="grid-related" aria-label="More videos">${related.map(card).join('')}</section>`;
}

export const removalPage = sent => `<div class="narrow"><h1 class="page-title">Content removal</h1>
${sent ? '<p>Report sent. We will review it.</p>' : `<p>If a video shows you or someone under 18, was shared without consent, or uses your work without permission, report it here.</p>
<form method="post" action="/content-removal" class="stack"><label>Video link<input name="url" type="url" required></label>
<label>Your email<input name="email" type="email" required></label><label>What is wrong<textarea name="reason" rows="4" required></textarea></label>
<button class="btn">Send report</button></form>`}</div>`;
