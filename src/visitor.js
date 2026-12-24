// Remembers a visitor by a random cookie. As a short fallback it also recognises the same
// browser on the same IP address. Only a keyed hash is stored, never the IP itself.
import crypto from 'node:crypto';
import { db } from './db.js';
import { cookies } from './auth.js';
import { emptyProfile } from './feed.js';

const IP_DAYS = 7;
const useIp = () => process.env.IP_MEMORY !== 'off';

const ipKey = (req, ip) => 'ip:' + crypto.createHmac('sha256', process.env.SESSION_SECRET || '')
  .update([ip, req.headers['user-agent'], req.headers['accept-language']].join('|')).digest('hex');

const cookie = (value, age, secure) =>
  `xxtapes_vid=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;

export async function visitor(req, res, ip, secure) {
  if (/bot|crawl|spider|slurp|bingpreview|google-inspectiontool/i.test(req.headers['user-agent'] || ''))
  return { profile: emptyProfile(), remember() {}, async save() {}, async forget() {} };
  const data = await db();
  let id = cookies(req).xxtapes_vid;
  const known = /^[a-f0-9]{32}$/.test(id || '');
  if (!known) id = crypto.randomBytes(16).toString('hex');
  const keys = [`v:${id}`, ...(useIp() ? [ipKey(req, ip)] : [])];
  let profile = known ? await data.getProfile(keys[0]) : null;
  if (!profile && keys[1]) profile = await data.getProfile(keys[1], IP_DAYS);
  profile ||= emptyProfile();
  return {
    profile,
    // call only on page loads, so parallel requests cannot hand out different ids
    remember() { if (!known) res.setHeader('set-cookie', cookie(id, 31536000, secure)); },
    async save() { for (const key of keys) await data.saveProfile(key, profile); },
    async forget() {
      for (const key of [`v:${id}`, ipKey(req, ip)]) await data.removeProfile(key);
      res.setHeader('set-cookie', cookie('', 0, secure));
    }
  };
}
