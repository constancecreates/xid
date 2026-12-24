import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { putFile, presign, isS3, localPath } from './storage.js';

async function ffmpegPath() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try { return (await import('ffmpeg-static')).default; } catch { return 'ffmpeg'; }
}

async function ffmpeg(args, allowFail = false) {
  const bin = await ffmpegPath();
  return new Promise((resolve, reject) => {
    execFile(bin, ['-hide_banner', '-protocol_whitelist', 'file,http,https,tcp,tls,crypto', ...args],
      { timeout: 200_000, maxBuffer: 8e6 }, (err, _out, stderr) => {
        if (err && !allowFail) reject(new Error('ffmpeg could not process this video.'));
        else resolve(stderr);
      });
  });
}

export async function probe(input) {
  const info = await ffmpeg(['-i', input], true);
  const size = info.match(/Video:.*?[ ,](\d{2,5})x(\d{2,5})/);
  const time = info.match(/Duration: (\d+):(\d+):([\d.]+)/);
  if (!size || !time) throw new Error('That file is not a playable video.');
  const short = Math.min(+size[1], +size[2]);
  return {
    duration: Math.round(time[1] * 3600 + time[2] * 60 + +time[3]),
    quality: short >= 1080 ? '1080p' : short >= 720 ? '720p' : '480p'
  };
}

// Writes thumbnail + short muted preview for a stored video and returns its metadata.
export async function processVideo(videoKey, knownFile) {
  const input = knownFile || (isS3() ? presign('GET', videoKey) : localPath(videoKey));
  const meta = await probe(input);
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'xxtapes-'));
  const id = crypto.randomUUID();
  try {
    const thumb = path.join(dir, 't.jpg'), preview = path.join(dir, 'p.mp4');
    const fit = (w, h) => `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2`;
    // "thumbnail" picks the most representative frame out of a batch, which avoids black frames
    await ffmpeg(['-ss', String(Math.floor(meta.duration * 0.2)), '-i', input,
      '-vf', `thumbnail=60,${fit(640, 360)}`, '-frames:v', '1', '-q:v', '4', '-y', thumb]);
    await ffmpeg(['-ss', String(Math.floor(meta.duration * 0.3)), '-t', '6', '-i', input, '-an',
      '-vf', fit(320, 180), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-y', preview]);
    await putFile(`${id}.jpg`, thumb, 'image/jpeg');
    await putFile(`${id}-preview.mp4`, preview, 'video/mp4');
    return { ...meta, thumbKey: `${id}.jpg`, previewKey: `${id}-preview.mp4` };
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true });
  }
}

const blocked = new net.BlockList();
for (const [ip, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16], ['224.0.0.0', 3]]) blocked.addSubnet(ip, bits);

async function assertPublic(url) {
  if (url.protocol !== 'https:') throw new Error('The video URL must start with https://');
  const addresses = await dns.lookup(url.hostname, { all: true });
  for (const { address, family } of addresses) {
    // IPv6: allow global unicast (2000::/3) only
    const bad = family === 4 ? blocked.check(address) : !/^[23]/.test(address);
    if (bad) throw new Error('That address is not allowed.');
  }
}

// Downloads a direct .mp4/.webm link to a temp file.
export async function download(source, onProgress = () => {}) {
  let url = new URL(source), res;
  for (let hop = 0; ; hop++) {
    await assertPublic(url);
    res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(240_000) });
    if (res.status < 300 || res.status >= 400) break;
    if (hop > 3) throw new Error('Too many redirects.');
    url = new URL(res.headers.get('location'), url);
  }
  const type = (res.headers.get('content-type') || '').split(';')[0];
  if (!res.ok || !['video/mp4', 'video/webm'].includes(type))
    throw new Error('Paste a direct link to an MP4 or WebM file, not a web page.');
  const max = Number(process.env.MAX_IMPORT_MB || 450) * 1024 * 1024;
  const file = path.join(os.tmpdir(), `xxtapes-${crypto.randomUUID()}`);
  let got = 0;
  const total = Number(res.headers.get('content-length')) || 0;
  const limit = new Transform({
    transform(chunk, _e, done) { got += chunk.length; if (total) onProgress(Math.min(got / total, 1)); done(got > max ? new Error('File is too large to import.') : null, chunk); }
  });
  try { await pipeline(Readable.fromWeb(res.body), limit, fs.createWriteStream(file)); }
  catch (e) { await fs.promises.rm(file, { force: true }); throw e; }
  return { file, type };
}
