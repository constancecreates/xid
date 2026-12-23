// S3-compatible storage (signed with AWS Signature V4, no SDK), with a local-disk fallback.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export const isS3 = () => Boolean(process.env.S3_BUCKET);
export const LOCAL_DIR = path.resolve(process.env.DATA_DIR || 'data', 'media');
export const localPath = key => path.join(LOCAL_DIR, path.basename(key));

const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();

export function presign(method, key, { expires = 3600, now = new Date(), env = process.env } = {}) {
  const region = env.S3_REGION || 'auto';
  const url = new URL(env.S3_ENDPOINT);
  const uri = `${url.pathname.replace(/\/$/, '')}/${enc(env.S3_BUCKET)}/${key.split('/').map(enc).join('/')}`;
  const date = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const scope = `${date.slice(0, 8)}/${region}/s3/aws4_request`;
  const query = Object.entries({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${env.S3_ACCESS_KEY_ID}/${scope}`,
    'X-Amz-Date': date,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host'
  }).map(([k, v]) => `${enc(k)}=${enc(v)}`).sort().join('&');
  const canonical = [method, uri, query, `host:${url.host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', date, scope, crypto.createHash('sha256').update(canonical).digest('hex')].join('\n');
  const signingKey = [date.slice(0, 8), region, 's3', 'aws4_request'].reduce(hmac, `AWS4${env.S3_SECRET_ACCESS_KEY}`);
  return `${url.origin}${uri}?${query}&X-Amz-Signature=${hmac(signingKey, toSign).toString('hex')}`;
}

export const publicUrl = key =>
  !key ? '' : isS3() ? `${process.env.S3_PUBLIC_URL.replace(/\/$/, '')}/${key}` : `/uploads/${key}`;

export async function putFile(key, file, type, onProgress = () => {}) {
  if (!isS3()) {
    await fs.promises.mkdir(LOCAL_DIR, { recursive: true });
    await fs.promises.copyFile(file, localPath(key));
    return onProgress(1);
  }
  const { size } = await fs.promises.stat(file);
  let sent = 0;
  const counter = new Transform({
    transform(chunk, _e, done) { sent += chunk.length; onProgress(sent / size); done(null, chunk); }
  });
  const source = fs.createReadStream(file);
  source.on('error', e => counter.destroy(e));
  const res = await fetch(presign('PUT', key), {
    method: 'PUT', duplex: 'half', body: Readable.toWeb(source.pipe(counter)),
    headers: { 'content-length': String(size), 'content-type': type }
  });
  if (!res.ok) throw new Error(`Storage upload failed (${res.status}). Check the S3 settings.`);
}

export async function saveStream(key, stream) {
  await fs.promises.mkdir(LOCAL_DIR, { recursive: true });
  await pipeline(stream, fs.createWriteStream(localPath(key)));
}

export const exists = async key =>
  isS3() ? (await fetch(presign('HEAD', key), { method: 'HEAD' })).ok : fs.existsSync(localPath(key));

export async function remove(key) {
  if (!key) return;
  if (isS3()) await fetch(presign('DELETE', key), { method: 'DELETE' });
  else await fs.promises.rm(localPath(key), { force: true });
}
