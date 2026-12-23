import { CATEGORIES, LINK_GROUPS } from './config.js';
import { head, logo } from './views.js';
import { icon } from './icons.js';
import { esc, clock, compact, time } from './html.js';
import { publicUrl } from './storage.js';
import { hiddenIn } from './feed.js';

// applies a saved light/dark choice before the page paints; with none saved it follows the device
const themeScript = `<script>try{const t=localStorage.getItem('xid_theme');if(t)document.documentElement.dataset.theme=t}catch{}</script>`;

const NAV = [['/dashboard', 'upload', 'Upload video'], ['/dashboard/posts', 'posts', 'My Posts'],
  ['/dashboard/links', 'links', 'My Ad Links'], ['/dashboard/reports', 'reports', 'Removal reports'], ['/', 'site', 'View site']];

const themeButton = `<button type="button" class="square-btn" data-theme-toggle aria-label="Switch light or dark">
<span class="when-dark">${icon('sun')}</span><span class="when-light">${icon('moon')}</span></button>`;

function shell({ title, subtitle = '', body, admin, path }) {
  return `${head(title, { noindex: true })}${themeScript}<body class="dash">
<header class="dash-bar"><button type="button" class="square-btn" data-open="menu" aria-label="Open menu">${icon('menu')}</button>${themeButton}</header>
<dialog id="menu" class="side">
  <div class="side-top">${logo}<button type="button" class="square-btn plain" data-close aria-label="Close menu">${icon('close')}</button></div>
  <p class="side-label">${esc(admin)}</p>
  <nav>${NAV.map(([href, name, label]) => `<a href="${href}" ${href === path ? 'aria-current="page"' : ''}>${icon(name)}${label}</a>`).join('')}</nav>
  <div class="side-user"><span class="avatar">${esc(admin[0].toUpperCase())}</span><span><b>${esc(admin)}</b><small>Owner</small></span>
  <button type="button" class="square-btn plain" data-logout aria-label="Sign out">${icon('logout')}</button></div>
</dialog>
<main class="dash-main"><h1>${esc(title)}</h1>${subtitle ? `<p class="subtitle">${subtitle}</p>` : ''}${body}</main>
<script src="/js/dashboard.js" defer></script></body></html>`;
}

export const loginPage = () => `${head('Sign in', { noindex: true })}${themeScript}<body class="auth">
<main class="auth-card">${logo}<h1>Welcome back</h1><p class="subtitle">Sign in to upload and manage your videos.</p>
<form class="stack" data-login method="post">
<label>Username<input name="username" autocomplete="username" autocapitalize="none" required></label>
<label>Password<span class="password"><input name="password" type="password" autocomplete="current-password" required><button type="button" data-show>Show</button></span></label>
<button class="btn-main">Sign in</button><p class="status" role="status"></p></form></main>
<script src="/js/dashboard.js" defer></script></body></html>`;

function fields(v = {}) {
  const chosen = v.categories || [];
  return `<label><span class="label-row">Title<small data-count>${(v.title || '').length}/140</small></span>
<input name="title" maxlength="140" required placeholder="Give your video a title" value="${esc(v.title)}"></label>
<div class="field"><span>Categories</span><details class="dropdown"><summary><span data-picked>${chosen.length ? esc(chosen.join(', ')) : 'Select categories'}</span>${icon('chevron')}</summary>
<div class="checks">${CATEGORIES.map(c => `<label><input type="checkbox" name="categories" value="${c}" ${chosen.includes(c) ? 'checked' : ''}>${c}</label>`).join('')}</div></details></div>
<label>Tags<input name="tags" placeholder="Separate with commas (hidden from visitors)" value="${esc(v.tags?.join(', '))}"></label>`;
}

export const uploadPage = admin => shell({ title: 'Upload video', admin, path: '/dashboard',
  subtitle: 'Add the video details, choose a file or direct URL, then upload it.',
  body: `<form class="panel stack" data-upload>
${fields()}
<div class="label-row"><b>Selected media</b><small data-media-name>None selected</small></div>
<div class="media-box" data-media><p>Select one MP4 or WebM video.</p></div>
<div class="upload-box"><b>Upload video</b>
  <input type="file" name="file" accept="video/mp4,video/webm" aria-label="Video file">
  <p class="divider">or use a direct URL</p>
  <input type="url" name="sourceUrl" placeholder="https://cdn.example.com/video.mp4" aria-label="Direct video URL">
</div>
<label class="inline"><input type="checkbox" name="attest" checked required> Everyone shown is 18 or older, consented to this being published, and I hold the rights and keep proof of all three.</label>
<button class="btn-main">Upload</button>
<div class="loading-panel" data-loading role="status" hidden><span class="spinner"></span><p data-stage></p></div></form>
<dialog class="modal" data-popup><h2></h2><p></p><button type="button" class="btn-main px-8" data-close>OK</button></dialog>` });

const hiddenNote = tags => hiddenIn(tags).length
  ? `<p class="danger">Hidden from visitors in ${hiddenIn(tags).join(' and ')} because of its tags.</p>` : '';

export const postsPage = (admin, videos) => shell({ title: 'My Posts', admin, path: '/dashboard/posts', body: videos.length ? videos.map(v => `<article class="post panel">
<img src="${esc(publicUrl(v.thumbKey))}" alt="" loading="lazy">
<div><h2>${esc(v.title)}</h2><p>${compact(v.views)} views, ${clock(v.duration)}, ${v.quality}, ${time(v.createdAt)}</p>${hiddenNote(v.tags)}
<a href="/${esc(v.uploader)}/${esc(encodeURIComponent(v.slug))}">View</a> <button data-toggle="e${v.id}">Edit</button> <button class="danger" data-delete="${v.id}">Delete</button></div>
<form class="stack" id="e${v.id}" data-edit="${v.id}" hidden>${fields(v)}<button class="btn-main">Save changes</button><p class="status" role="status"></p></form></article>`).join('')
  : '<p class="empty">No posts yet. <a href="/dashboard">Upload your first video.</a></p>' });

export const linksPage = (admin, s) => shell({ title: 'My Ad Links', admin, path: '/dashboard/links', body: `<form class="panel stack" data-settings>
<label>Popunder scripts (runs on every public page)<textarea name="popunder" rows="5" spellcheck="false">${esc(s.popunder)}</textarea></label>
<label>Instream ad: VAST tag URL or VAST XML<textarea name="vast" rows="4" spellcheck="false">${esc(s.vast)}</textarea></label>
${LINK_GROUPS.map(([group, list]) => `<fieldset><legend>${group} links</legend>${list.map(([k, l]) =>
    `<label>${l}<input type="url" name="${k}" placeholder="https://" value="${esc(s.links?.[k])}"></label>`).join('')}</fieldset>`).join('')}
<button class="btn-main">Save links</button><p class="status" role="status"></p>
<p>Ads are switched off while you are signed in. Check them in a private window.</p></form>` });

export const reportsPage = (admin, reports) => shell({ title: 'Removal reports', admin, path: '/dashboard/reports', body: reports.length ? reports.map(r =>
  `<article class="post panel"><div><p>${time(r.at)}, ${esc(r.email)}</p><p class="break-all">${esc(r.url)}</p><p>${esc(r.reason)}</p><button type="button" class="danger" data-delete-report="${r.id}">Delete permanently</button></div></article>`).join('')
  : '<p class="empty">No reports.</p>' });
