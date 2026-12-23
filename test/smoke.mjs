// End-to-end check on a throwaway data folder. Needs ffmpeg (bundled ffmpeg-static or system).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xid-test-'));
Object.assign(process.env, { DATA_DIR: dir, ADMIN_USERNAME: 'olivia', ADMIN_PASSWORD: 'test-password',
  SESSION_SECRET: 'x'.repeat(40), DATABASE_URL: '', S3_BUCKET: '', FORCE_COUNTRY: '' });
const { handle } = await import('../src/app.js');
const { rank } = await import('../src/feed.js');
const { presign } = await import('../src/storage.js');

// AWS's published SigV4 query-signing example
const url = presign('GET', 'test.txt', { expires: 86400, now: new Date('2013-05-24T00:00:00Z'), env: {
  S3_ENDPOINT: 'https://examplebucket.s3.amazonaws.com', S3_REGION: 'us-east-1', S3_BUCKET: 'B',
  S3_ACCESS_KEY_ID: 'AKIAIOSFODNN7EXAMPLE', S3_SECRET_ACCESS_KEY: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY' } });
assert.match(url, /X-Amz-Signature=[0-9a-f]{64}$/);

const row = (id, tags) => ({ id, tags, createdAt: id });
const rows = [row(1, ['latina']), row(2, ['ebony']), row(3, ['white']), row(4, [])];
assert.deepEqual(rank(rows).map(v => v.id), [4, 3, 2, 1]);
assert.deepEqual(rank(rows, { watched: [1] }).map(v => v.id), [1, 4, 3, 2]);
assert.deepEqual(rank(rows, { region: 'africaCaribbean' }).map(v => v.id), [4, 2]);
assert.deepEqual(rank(rows, { region: 'europeAsia' }).map(v => v.id), [4, 3, 1]);
assert.deepEqual(rank(rows, { region: 'americas' }).map(v => v.id), [4, 3, 1, 2]);

const server = http.createServer(handle).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
let cookie = '';
const req = (p, o = {}) => fetch(base + p, { ...o, headers: { cookie, ...o.headers } });
const post = (p, body, method = 'POST') => req(p, { method, body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

assert.equal((await post('/api/admin/upload-url', { type: 'video/mp4' })).status, 401);
assert.equal((await post('/api/login', { username: 'olivia', password: 'no' })).status, 401);
cookie = (await post('/api/login', { username: 'olivia', password: 'test-password' })).headers.get('set-cookie').split(';')[0];

const sample = path.join(dir, 'sample.mp4');
execFileSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=25',
  '-t', '12', '-pix_fmt', 'yuv420p', sample]);
const { key, url: put } = await (await post('/api/admin/upload-url', { type: 'video/mp4' })).json();
assert.equal((await req(put, { method: 'PUT', body: fs.readFileSync(sample) })).status, 200);
const fields = { title: 'Sample Clip', categories: ['Amateur', 'Ebony'], tags: 'ebony, sample-secret-tag', attest: 'on' };
assert.equal((await post('/api/admin/videos', { ...fields, key, attest: undefined })).status, 400);
const { key: key2, url: put2 } = await (await post('/api/admin/upload-url', { type: 'video/mp4' })).json();
await req(put2, { method: 'PUT', body: fs.readFileSync(sample) });
const made = await post('/api/admin/videos', { ...fields, key: key2 });
assert.equal(made.status, 200, await made.clone().text());
const { id } = await made.json();
assert.equal((await post('/api/admin/videos', { ...fields, sourceUrl: 'https://127.0.0.1/a.mp4' })).status, 400);

for (const p of ['/', '/1', '/amateur', '/ebony', '/olivia/sample_clip', '/channel/olivia', '/search?q=sample', `/embed/${id}`]) {
  const r = await req(p), html = await r.text();
  assert.equal(r.status, 200, p);
  assert.ok(!html.includes('sample-secret-tag'), `tags leaked on ${p}`);
}
assert.match(await (await req('/olivia/sample_clip')).text(), /720p/);
for (const p of ['/2', '/nope', '/olivia/nope']) assert.equal((await req(p)).status, 404, p);
for (const p of ['/dashboard', '/dashboard/posts', '/dashboard/links']) assert.equal((await req(p)).status, 200, p);
assert.equal((await post('/api/admin/settings', { join: 'javascript:alert(1)' }, 'PUT')).status, 400);
assert.equal((await post('/api/admin/settings', { join: 'https://example.com/j', popunder: '<script>/*pop*/</script>' }, 'PUT')).status, 200);
assert.ok(!(await (await req('/')).text()).includes('/*pop*/'), 'admin must not get ad scripts');
const admin = cookie; cookie = '';
for (const p of ['/dashboard', '/dashboard/posts']) {
  const r = await req(p, { redirect: 'manual' });
  assert.equal(r.headers.get('location'), '/login', p);
}
assert.equal((await req('/login')).status, 200);
assert.ok(!(await (await req('/')).text()).match(/href="\/(login|dashboard)/), 'no admin link on public pages');
assert.ok((await (await req('/')).text()).includes('/*pop*/'));
cookie = admin;
assert.equal((await post(`/api/admin/videos/${id}`, { ...fields, title: 'Renamed' }, 'PUT')).status, 200);
// URL import, with the outside server faked
const realFetch = globalThis.fetch;
globalThis.fetch = (u, o) => String(u).startsWith('https://93.184.216.34/')
  ? Promise.resolve(new Response(fs.readFileSync(sample), { headers: { 'content-type': 'video/mp4', 'content-length': String(fs.statSync(sample).size) } }))
  : realFetch(u, o);
for (const [title, tags, shown] of [['From link ebony', 'ebony', true], ['From link latina', 'latina', false]]) {
  const out = (await (await post('/api/admin/videos', { ...fields, title, tags, sourceUrl: 'https://93.184.216.34/a.mp4', stream: true })).text()).trim().split('\n').map(JSON.parse);
  assert.ok(out.some(m => m.percent === 100) && out.at(-1).done, JSON.stringify(out));
  assert.ok((await (await req('/')).text()).includes(title), 'no region: visible');
  process.env.FORCE_COUNTRY = 'NG';
  assert.equal((await (await req('/')).text()).includes(title), shown, 'Nigeria: ' + title);
  process.env.FORCE_COUNTRY = '';
}
globalThis.fetch = realFetch;
await post('/content-removal', { url: 'https://a.example/x', email: 'a@b.co', reason: 'remove-me' });
const reportId = (await (await req('/dashboard/reports')).text()).match(/data-delete-report="(\d+)"/)[1];
assert.equal((await req(`/api/admin/reports/${reportId}`, { method: 'DELETE' })).status, 200);
assert.ok(!(await (await req('/dashboard/reports')).text()).includes('remove-me'));
if (!process.env.KEEP) {
  assert.equal((await req(`/api/admin/videos/${id}`, { method: 'DELETE' })).status, 200);
}
console.log('All checks passed');
if (process.env.KEEP) console.log('DATA_DIR=' + dir);
server.close();
server.closeAllConnections();
