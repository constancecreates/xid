import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import * as store from './storage.js';
import { processVideo, download } from './media.js';
import { currentAdmin, checkLogin, sessionCookie, cookies, throttled } from './auth.js';
import { rank, opened, watched, shown, hasTaste } from './feed.js';
import { visitor } from './visitor.js';
import { CATEGORIES, BLOCKED_TERMS, LINK_GROUPS, PER_PAGE, RELATED, MORE } from './config.js';
import { slugify, catSlug, esc } from './html.js';
import * as view from './views.js';
import * as dash from './dashboard.js';
import { LEGAL } from './legal.js';
import { robots, sitemap, videoSchema } from './seo.js';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.webm': 'video/webm' };

const send = (res, status, body, type = 'text/html; charset=utf-8', headers = {}) => {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff', rating: 'adult', 'referrer-policy': 'strict-origin-when-cross-origin', ...headers });
  res.end(body);
};
const json = (res, data, status = 200, headers) => send(res, status, JSON.stringify(data), 'application/json', headers);

function serveFile(req, res, file) {
  let stat;
  try { stat = fs.statSync(file); } catch { return false; }
  if (!stat.isFile()) return false;
  const headers = { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'accept-ranges': 'bytes' };
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
  let start = 0, end = stat.size - 1, status = 200;
  if (range && +range[1] < stat.size) {
    start = +range[1];
    if (range[2]) end = Math.min(+range[2], end);
    status = 206;
    headers['content-range'] = `bytes ${start}-${end}/${stat.size}`;
  }
  headers['content-length'] = end - start + 1;
  res.writeHead(status, headers);
  fs.createReadStream(file, { start, end }).pipe(res);
  return true;
}

async function readBody(req) {
  // Vercel may have parsed the body already
  if (req.body !== undefined) return typeof req.body === 'string' || Buffer.isBuffer(req.body) ? String(req.body) : req.body;
  let data = '';
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 200_000) throw new Error('Request too large.');
  }
  return data;
}
async function input(req) {
  const raw = await readBody(req);
  if (typeof raw !== 'string') return raw;
  if ((req.headers['content-type'] || '').includes('urlencoded')) return Object.fromEntries(new URLSearchParams(raw));
  return JSON.parse(raw || '{}');
}

const isKey = k => /^[0-9a-f-]{36}\.(mp4|webm)$/.test(k || '');

function cleanFields(body) {
  const title = String(body.title || '').trim().slice(0, 140);
  if (!title) throw new Error('Add a title.');
  const categories = [].concat(body.categories || []).filter(c => CATEGORIES.includes(c));
  if (!categories.length) throw new Error('Tick at least one category.');
  const tags = [...new Set(String(body.tags || '').toLowerCase().split(',').map(t => t.trim()).filter(Boolean))].slice(0, 30);
  const words = ` ${[title, ...tags].join(' ').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  const bad = BLOCKED_TERMS.find(t => words.includes(` ${t} `));
  if (bad) throw new Error(`"${bad}" is not allowed in titles or tags.`);
  return { title, categories, tags };
}

async function createVideo(body, admin, onProgress = () => {}) {
  const fields = cleanFields(body);
  if (!body.attest) throw new Error('Confirm age, consent and rights before uploading.');
  const data = await db();
  let videoKey = body.key, temp;
  try {
    if (body.sourceUrl) {
      // first half of the bar is fetching the link, second half is saving it to storage
      temp = await download(body.sourceUrl, f => onProgress(f * 50));
      videoKey = `${crypto.randomUUID()}.${temp.type === 'video/webm' ? 'webm' : 'mp4'}`;
      await store.putFile(videoKey, temp.file, temp.type, f => onProgress(50 + f * 50));
    } else if (!isKey(videoKey) || !(await store.exists(videoKey))) throw new Error('Choose a video file.');
    const rows = await data.all();
    if (rows.some(v => v.videoKey === videoKey)) throw new Error('That file is already posted.');
    onProgress(100);
    const media = await processVideo(videoKey, temp?.file);
    let slug = slugify(fields.title);
    for (let n = 2; rows.some(v => v.uploader === admin && v.slug === slug); n++) slug = `${slugify(fields.title)}_${n}`;
    return await data.insert({ ...fields, ...media, slug, videoKey, uploader: admin, createdAt: Date.now(), attestedAt: Date.now() });
  } catch (e) {
    if (isKey(videoKey) && !(await data.all()).some(v => v.videoKey === videoKey)) await store.remove(videoKey);
    throw e;
  } finally {
    if (temp) await fs.promises.rm(temp.file, { force: true });
  }
}

// Sends one JSON object per line while a video is imported and processed.
async function streamUpload(res, body, admin) {
  res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' });
  const line = data => res.write(JSON.stringify(data) + '\n');
  let last = -1;
  try {
    const video = await createVideo(body, admin, value => {
      const percent = Math.floor(value);
      if (percent > last) line({ percent: (last = percent) });
    });
    line({ done: true, id: video.id });
  } catch (e) {
    console.error(e);
    line({ error: e.message || 'Upload failed.' });
  }
  res.end();
}

async function api(req, res, route, admin, ip, secure) {
  const data = await db();
  const [, , a, b] = route.split('/');
  if (req.method === 'GET' && a === 'more') {
    const q = new URL(req.url, 'http://x').searchParams;
    // skip what is already on screen, because the order can change while someone browses
    const have = new Set((q.get('have') || '').split('.').map(Number));
    const { profile } = await visitor(req, res, ip, secure);
    const list = await feed(data, profile, q.get('path') || '/', q.get('q') || '');
    const left = (list?.rows || []).filter(v => !have.has(v.id));
    return json(res, { html: left.slice(0, MORE).map(view.card).join(''), done: left.length <= MORE });
  }
  // same-origin check for every state change
  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host) return json(res, { error: 'Bad origin.' }, 403);

  if (req.method === 'POST' && (a === 'view' || a === 'vote')) {
    const { field } = a === 'vote' ? await input(req) : { field: 'views' };
    const id = Number(b), name = a === 'vote' ? `xv${id}` : `xs${id}`;
    if (cookies(req)[name] || !['views', 'likes', 'dislikes'].includes(field)) return json(res, { counted: false });
    await data.bump(id, field);
    return json(res, { counted: true }, 200, { 'set-cookie': `${name}=1; Path=/; Max-Age=21600; SameSite=Lax` });
  }
  if (req.method === 'POST' && a === 'signal') {
    const body = await input(req);
    const rows = await data.all();
    const who = await visitor(req, res, ip, secure);
    const ids = new Set(rows.map(v => v.id));
    shown(who.profile, [].concat(body.seen || []).map(Number).filter(id => ids.has(id)).slice(0, 100));
    const video = rows.find(v => v.id === Number(body.watch?.id));
    if (video) watched(who.profile, video, Number(body.watch.seconds) || 0);
    await who.save();
    return json(res, { ok: true });
  }
  if (req.method === 'POST' && a === 'forget') {
    await (await visitor(req, res, ip, secure)).forget();
    return json(res, { ok: true });
  }
  if (req.method === 'POST' && a === 'login') {
    if (throttled(ip)) return json(res, { error: 'Too many tries. Wait 15 minutes.' }, 429);
    const { username, password } = await input(req);
    if (!checkLogin(username, password)) return json(res, { error: 'Wrong username or password.' }, 401);
    return json(res, { ok: true }, 200, { 'set-cookie': sessionCookie(username, secure) });
  }
  if (req.method === 'POST' && a === 'logout') return json(res, { ok: true }, 200, { 'set-cookie': sessionCookie('', secure) });

  if (a !== 'admin' || !admin) return json(res, { error: 'Sign in first.' }, 401);
  if (req.method === 'PUT' && b === 'local' && !store.isS3()) {
    const key = route.split('/')[4];
    if (!isKey(key)) return json(res, { error: 'Bad file name.' }, 400);
    await store.saveStream(key, req);
    return json(res, { ok: true });
  }
  if (req.method === 'POST' && b === 'upload-url') {
    const { type } = await input(req);
    const ext = { 'video/mp4': 'mp4', 'video/webm': 'webm' }[type];
    if (!ext) return json(res, { error: 'Use an MP4 or WebM file.' }, 400);
    const key = `${crypto.randomUUID()}.${ext}`;
    return json(res, { key, url: store.isS3() ? store.presign('PUT', key) : `/api/admin/local/${key}` });
  }
  if (b === 'videos') {
    const id = Number(route.split('/')[4]);
    if (req.method === 'POST') {
      const body = await input(req);
      if (body.stream) return await streamUpload(res, body, admin);
      return json(res, { id: (await createVideo(body, admin)).id });
    }
    const video = (await data.all()).find(v => v.id === id && v.uploader === admin);
    if (!video) return json(res, { error: 'Video not found.' }, 404);
    if (req.method === 'PUT') { await data.update(id, cleanFields(await input(req))); return json(res, { ok: true }); }
    if (req.method === 'DELETE') {
      await data.remove(id);
      await Promise.all([video.videoKey, video.thumbKey, video.previewKey].map(store.remove));
      return json(res, { ok: true });
    }
  }
  if (req.method === 'DELETE' && b === 'reports') {
    await data.removeReport(Number(route.split('/')[4]));
    return json(res, { ok: true });
  }
  if (req.method === 'PUT' && b === 'settings') {
    const body = await input(req);
    const links = {};
    for (const [, list] of LINK_GROUPS) for (const [key] of list) {
      const value = String(body[key] || '').trim();
      if (value && !/^https?:\/\//i.test(value)) throw new Error('Links must start with http:// or https://');
      if (value) links[key] = value;
    }
    await data.setSettings({ popunder: String(body.popunder || ''), vast: String(body.vast || '').trim(), links });
    return json(res, { ok: true });
  }
  return json(res, { error: 'Not found.' }, 404);
}

const RESERVED = new Set(['terms', 'privacy-policy', 'privacy-notice', 'login', 'dashboard', 'api', 'search', 'channel', 'embed', 'content-removal', 'uploads']);
// Resolves a listing path to its heading, page number and full ordered list of videos.
async function feed(data, profile, route, search = '') {
  const parts = route.split('/').filter(Boolean);
  const page = /^\d+$/.test(parts.at(-1) || '') ? Number(parts.pop()) : 1;
  if (page < 1) return null;
  const rows = await data.all();
  const list = (heading, base, items) => ({ heading, base, page, rows: rank(items, profile) });
  if (!parts.length) return list(hasTaste(profile) ? 'For you' : 'Newest videos', '/', rows);
  if (parts[0] === 'search' && parts.length === 1) {
    const q = search.toLowerCase();
    return list(`Results for "${search}"`, '/search', rows.filter(v => v.title.toLowerCase().includes(q)));
  }
  if (parts[0] === 'channel' && parts.length === 2)
    return list(parts[1], `/channel/${parts[1]}`, rows.filter(v => v.uploader === parts[1]));
  const category = parts.length === 1 && CATEGORIES.find(c => catSlug(c) === parts[0]);
  return category ? list(`${category} videos`, `/${parts[0]}`, rows.filter(v => v.categories.includes(category))) : null;
}

export async function handle(req, res) {
  try {
    const url = new URL(req.url, 'http://x');
    const route = decodeURIComponent(url.pathname).replace(/(.)\/+$/, '$1');
    const secure = Boolean(process.env.VERCEL) || req.headers['x-forwarded-proto'] === 'https';
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0];

    if (req.method === 'GET') {
      if (route.startsWith('/uploads/') && !store.isS3() && serveFile(req, res, store.localPath(route))) return;
      const asset = path.join(PUBLIC, path.normalize(route));
      if (asset.startsWith(PUBLIC + path.sep) && serveFile(req, res, asset)) return;
    }
    const admin = currentAdmin(req);
    if (route.startsWith('/api/')) return await api(req, res, route, admin, ip, secure);
    const data = await db();

    const redirect = location => send(res, 302, '', 'text/plain', { location });
    if (route === '/login') return admin ? redirect('/dashboard') : send(res, 200, dash.loginPage());
    if (route === '/dashboard' || route.startsWith('/dashboard/')) {
      if (!admin) return redirect('/login');
      if (route === '/dashboard') return send(res, 200, dash.uploadPage(admin));
      if (route === '/dashboard/posts') {
        const mine = (await data.all()).filter(v => v.uploader === admin).sort((a, b) => b.createdAt - a.createdAt);
        return send(res, 200, dash.postsPage(admin, mine));
      }
      if (route === '/dashboard/links') return send(res, 200, dash.linksPage(admin, await data.getSettings()));
      if (route === '/dashboard/reports') return send(res, 200, dash.reportsPage(admin, await data.reports()));
    }

    const settings = await data.getSettings();
    const origin = process.env.SITE_URL?.replace(/\/$/, '') || `${secure ? 'https' : 'http'}://${req.headers.host}`;
    const page = (title, body, extra = {}) => view.layout({ title, body, settings, admin, ...extra,
  meta: { canonical: origin + encodeURI(route), ...extra.meta } });
if (route === '/robots.txt') return send(res, 200, robots(origin), 'text/plain; charset=utf-8');
if (route === '/sitemap.xml') return send(res, 200, sitemap(await data.all(), origin), 'application/xml; charset=utf-8');
    const scripts = '<script src="https://cdn.fluidplayer.com/v3/current/fluidplayer.min.js" defer></script><script src="/js/player.js" defer></script>';
    const notFound = () => send(res, 404, page('Not found', '<p class="empty">That page does not exist. <a href="/">Go to the newest videos.</a></p>'));

    const legal = Object.hasOwn(LEGAL, route.slice(1)) && LEGAL[route.slice(1)];
    if (legal) return send(res, 200, page(`${legal.title} - xxtapes`, legal.html()));

    if (route === '/content-removal') {
      if (req.method !== 'POST') return send(res, 200, page('Content removal - xxtapes', view.removalPage(false)));
      if (throttled('report:' + ip)) return send(res, 429, 'Try again later.', 'text/plain');
      const b = await input(req);
      await data.addReport({ url: String(b.url || '').slice(0, 500), email: String(b.email || '').slice(0, 200), reason: String(b.reason || '').slice(0, 2000), at: Date.now() });
      return send(res, 200, page('Report sent - xxtapes', view.removalPage(true)));
    }

    const parts = route.split('/').filter(Boolean);
    if (parts[0] === 'embed') {
      const v = (await data.all()).find(x => x.id === Number(parts[1]));
      if (!v) return notFound();
      return send(res, 200, `${view.head(v.title, { noindex: true })}<body class="embed">${view.player(v, settings, admin)}${scripts}</body></html>`);
    }

    // video page: /admin_username/video_title_slug
    if (parts.length === 2 && !RESERVED.has(parts[0]) && !/^\d+$/.test(parts[1])) {
      const rows = await data.all();
      const v = rows.find(x => x.uploader === parts[0] && x.slug === parts[1]);
      if (!v) return notFound();
      const who = await visitor(req, res, ip, secure);
      who.remember();
      opened(who.profile, v);
      await who.save();
      const related = rank(rows, who.profile, { exclude: v.id }).slice(0, RELATED);
      return send(res, 200, page(`${v.title} - xxtapes`, view.videoPage({ v, related, settings, admin, origin }),
        { meta: { image: new URL(store.publicUrl(v.thumbKey), origin).href,
    description: `${v.title}. ${v.categories.join(', ')} video on xxtapes.` },
  scripts: scripts + videoSchema(v, origin) }));
    }

    const search = url.searchParams.get('q') || '';
    const who = await visitor(req, res, ip, secure);
    const list = await feed(data, who.profile, route, search);
    if (!list || (list.page > 1 && (list.page - 1) * PER_PAGE >= list.rows.length)) return notFound();
    who.remember();
    return send(res, 200, page(`${list.heading} - xxtapes`, view.listing({
      heading: list.heading, page: list.page, total: list.rows.length,
      videos: list.rows.slice((list.page - 1) * PER_PAGE, list.page * PER_PAGE),
      base: { path: list.base, query: search ? `?q=${encodeURIComponent(search)}` : '' }
    })));
  } catch (e) {
    console.error(e);
    if (res.headersSent) return res.end();
    const message = e.message || 'Something went wrong.';
    if (req.url.startsWith('/api/')) return json(res, { error: message }, 400);
    send(res, 500, `<p>${esc('The site is having trouble. Try again shortly.')}</p>`);
  }
}
