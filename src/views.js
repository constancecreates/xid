import { CATEGORIES, SUBHEADER, MENU, FOOTER, PER_PAGE, MORE } from './config.js';
import { esc, catSlug, clock, compact, time } from './html.js';
import { publicUrl } from './storage.js';
import { icon } from './icons.js';

export { icon };

export const logo = '<a href="/" class="logo" aria-label="xxtapes home"><b>xx</b>tapes</a>';

export function head(title, { description = 'xxtapes videos', image = '', noindex = false, canonical = '' } = {}) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<meta name="rating" content="RTA-5042-1996-1400-1577-RTA">
<meta name="rating" content="adult">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}
${[['google-site-verification', 'GOOGLE_VERIFY'], ['msvalidate.01', 'BING_VERIFY'], ['yandex-verification', 'YANDEX_VERIFY']]
  .map(([name, key]) => process.env[key] ? `<meta name="${name}" content="${esc(process.env[key])}">` : '').join('')}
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
// In the footer, an entry without a URL is plain text, so only real links are underlined.
const footerItem = (links, key, label, path) => path ? `<a href="${path}">${label}</a>`
  : links[key] ? adLink(links, key, label) : `<span>${label}</span>`;
const item = (key, label) => `${icon(key)}<span>${label}</span>`;

export function layout({ title, body, settings, admin, meta, scripts = '' }) {
  const links = settings.links || {};
  // Ad scripts never run for a signed-in admin: a third-party script on this origin could use the admin session.
  const popunder = admin ? '' : settings.popunder || '';
  return `${head(title, meta)}<body>
<header class="topbar site">
  <div class="flex"><button class="icon-btn" data-open="menu" aria-label="Open menu">${icon('menu')}</button>
  <button class="install-btn !w-auto gap-1.5 px-2.5 text-sm font-bold whitespace-nowrap" data-install aria-label="Install app" title="Add to Home screen"><span class="max-[22.4rem]:hidden">Install app</span>${icon('install')}</button></div>
  ${logo}
  <button class="install-btn" data-install aria-label="Add to Home screen" title="Add to Home screen">${icon('install')}</button>
</header>
<nav class="subheader">${SUBHEADER.map(([k, l]) => adLink(links, k, `<i class="${k === 'join' ? 'red-tag' : ''}">${icon(k)}</i><span>${l}</span>`)).join('')}</nav>
<form class="searchbar" action="/search" hidden><input name="q" type="search" placeholder="Search xxtapes videos" aria-label="Search videos" required><button aria-label="Search">${icon('search')}</button></form>
<dialog id="menu" class="drawer">
  <button class="icon-btn" data-close aria-label="Close menu">${icon('close')}</button>
  ${adLink(links, MENU[0][0], item(...MENU[0]), 'row')}
  <details><summary class="row">${item('categories', 'Categories')}${icon('chevron')}</summary>${CATEGORIES.map(c => `<a class="row sub" href="/${catSlug(c)}">${esc(c)}</a>`).join('')}</details>
  ${MENU.slice(1).map(([k, l]) => adLink(links, k, item(k, l), 'row')).join('')}
</dialog>
<main>${body}</main>
<footer class="footer">
  <p class="!text-left !leading-normal mb-2.5"><strong>xxtapes</strong> is a free hosting service for porn videos. We convert videos to various formats. You can grab our 'embed code' to display any video on another website. Every video uploaded, is shown on our indexes more or less three days after uploading. About 200 to 500 adult videos are uploaded each day. Our pages (everything that you see hosted on www.xxtapes.com) contain absolutely no spyware/adware/trojan/etc. There is no charge (no hidden charges either) for viewing our videos.</p>
<p class="!text-left !leading-normal"><strong>xxtapes</strong> is rated with RTA label. Parents, you can easily block access to this site. Please <a style="text-decoration: underline;" href="https://www.rtalabel.org/index.php?content=parents">read this page</a> for more informations.</p><hr class="my-3 border-0 border-t border-[var(--line)]" />
  <nav>${FOOTER.map(entry => footerItem(links, ...entry)).join('')}<a href="/content-removal">Content removal</a><button type="button" data-forget>Reset my recommendations</button></nav>
</footer>
<dialog id="install-help" class="modal"><h2>Add xxtapes to your Home screen</h2>
  <p>iPhone or iPad: tap Share, then Add to Home Screen.</p><p>Android or desktop: open the browser menu, then choose Install app or Add to Home screen.</p>
  <button class="btn" data-close>Close</button></dialog>
<div id="age" class="age-gate" hidden><div><h2>Are you 18 or older?</h2><p>xxtapes has sexually explicit videos.</p>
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
  const type = v.videoKey.endsWith('.webm') ? 'video/webm' : 'video/mp4';
  return `<div class="player" data-player data-id="${v.id}" data-vast="${esc(admin ? '' : settings.vast || '')}">
  <video id="xxtapes-player" poster="${esc(publicUrl(v.thumbKey))}" controls controlslist="nodownload" playsinline preload="metadata">
  <source src="${esc(publicUrl(v.videoKey))}" type="${type}"></video></div>`;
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
