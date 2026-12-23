import { CATEGORIES, LINK_GROUPS } from './config.js';
import { head, logo, icon } from './views.js';
import { esc, clock, compact, time } from './html.js';
import { publicUrl } from './storage.js';

function shell(title, body, admin) {
  return `${head(title, { noindex: true })}<body class="dash">
<header class="topbar">${admin ? `<button class="icon-btn" data-open="menu" aria-label="Open menu">${icon('menu')}</button>` : ''}<div class="grow px-2">${logo}</div>${admin ? `<span class="pr-3">${esc(admin)}</span>` : ''}</header>
${admin ? `<dialog id="menu" class="drawer"><button class="icon-btn" data-close aria-label="Close menu">${icon('close')}</button>
<a class="row" href="/dashboard">Upload video</a><a class="row" href="/dashboard/posts">My Posts</a><a class="row" href="/dashboard/links">My Ad Links</a>
<a class="row" href="/dashboard/reports">Removal reports</a><a class="row" href="/">View site</a><button class="row w-full text-left" data-logout>Sign out</button></dialog>` : ''}
<main class="narrow"><h1 class="page-title">${esc(title)}</h1>${body}</main>
<script src="/js/dashboard.js" defer></script></body></html>`;
}

export const loginPage = () => shell('Sign in', `<form class="stack" data-login>
<label>Username<input name="username" autocomplete="username" required></label>
<label>Password<input name="password" type="password" autocomplete="current-password" required></label>
<button class="btn">Sign in</button><p class="status" role="status"></p></form>`);

function fields(v = {}) {
  return `<label>Title<input name="title" maxlength="140" required value="${esc(v.title)}"></label>
<fieldset><legend>Categories (tick all that apply)</legend><div class="checks">${CATEGORIES.map(c =>
    `<label><input type="checkbox" name="categories" value="${c}" ${v.categories?.includes(c) ? 'checked' : ''}>${c}</label>`).join('')}</div></fieldset>
<label>Tags, separated by commas (never shown to visitors)<input name="tags" placeholder="ebony, amateur" value="${esc(v.tags?.join(', '))}"></label>`;
}

export const uploadPage = admin => shell('Upload video', `<form class="stack" data-upload>
${fields()}
<fieldset><legend>Video source</legend>
<label class="inline"><input type="radio" name="method" value="file" checked> Upload a file</label>
<label class="inline"><input type="radio" name="method" value="url"> Import from a URL</label></fieldset>
<label data-source="file">Video file (MP4 or WebM)<input type="file" name="file" accept="video/mp4,video/webm"></label>
<label data-source="url" hidden>Direct video link<input type="url" name="sourceUrl" placeholder="https://cdn.example.com/video.mp4"></label>
<label class="inline"><input type="checkbox" name="attest" required> Everyone shown is 18 or older, consented to this being published, and I hold the rights and keep proof of all three.</label>
<button class="btn">Upload</button><progress max="100" value="0" hidden></progress><p class="status" role="status"></p></form>`, admin);

export const postsPage = (admin, videos) => shell('My Posts', videos.length ? videos.map(v => `<article class="post">
<img src="${esc(publicUrl(v.thumbKey))}" alt="" loading="lazy">
<div><h2>${esc(v.title)}</h2><p>${compact(v.views)} views, ${clock(v.duration)}, ${v.quality}, ${time(v.createdAt)}</p>
<a href="/${esc(v.uploader)}/${esc(encodeURIComponent(v.slug))}">View</a> <button data-toggle="e${v.id}">Edit</button> <button class="danger" data-delete="${v.id}">Delete</button></div>
<form class="stack" id="e${v.id}" data-edit="${v.id}" hidden>${fields(v)}<button class="btn">Save changes</button><p class="status" role="status"></p></form></article>`).join('')
  : '<p class="empty">No posts yet. <a href="/dashboard">Upload your first video.</a></p>', admin);

export const linksPage = (admin, s) => shell('My Ad Links', `<form class="stack" data-settings>
<label>Popunder scripts (runs on every public page)<textarea name="popunder" rows="5" spellcheck="false">${esc(s.popunder)}</textarea></label>
<label>Instream ad: VAST tag URL or VAST XML<textarea name="vast" rows="4" spellcheck="false">${esc(s.vast)}</textarea></label>
${LINK_GROUPS.map(([group, list]) => `<fieldset><legend>${group} links</legend>${list.map(([k, l]) =>
    `<label>${l}<input type="url" name="${k}" placeholder="https://" value="${esc(s.links?.[k])}"></label>`).join('')}</fieldset>`).join('')}
<button class="btn">Save links</button><p class="status" role="status"></p>
<p>Ads are switched off while you are signed in. Check them in a private window.</p></form>`, admin);

export const reportsPage = (admin, reports) => shell('Removal reports', reports.length ? reports.map(r =>
  `<article class="post"><div><p>${time(r.at)}, ${esc(r.email)}</p><p class="break-all">${esc(r.url)}</p><p>${esc(r.reason)}</p></div></article>`).join('')
  : '<p class="empty">No reports.</p>', admin);
