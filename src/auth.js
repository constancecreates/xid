import crypto from 'node:crypto';

const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters.');
  return s;
};
const sign = v => crypto.createHmac('sha256', secret()).update(v).digest('base64url');
const same = (a, b) => crypto.timingSafeEqual(
  crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());

export const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';')
  .map(c => c.trim().split('=')).filter(c => c[1] !== undefined));

export function checkLogin(username, password) {
  const u = process.env.ADMIN_USERNAME, p = process.env.ADMIN_PASSWORD;
  if (!u || !p) return false;
  const okUser = same(String(username), u), okPass = same(String(password), p);
  return okUser && okPass;
}

export function sessionCookie(user, secure) {
  const body = Buffer.from(JSON.stringify({ u: user, exp: Date.now() + 12 * 3600e3 })).toString('base64url');
  const value = user ? `${body}.${sign(body)}` : '';
  return `xxtapes_admin=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${user ? 43200 : 0}${secure ? '; Secure' : ''}`;
}

export function currentAdmin(req) {
  const [body, mac] = (cookies(req).xxtapes_admin || '').split('.');
  if (!body || !mac || !same(mac, sign(body))) return null;
  const data = JSON.parse(Buffer.from(body, 'base64url'));
  return data.exp > Date.now() && data.u === process.env.ADMIN_USERNAME ? data.u : null;
}

// Per-instance throttle. Put a firewall rule in front of /api/login for stronger protection.
const tries = new Map();
export function throttled(ip, max = 8) {
  const now = Date.now();
  const recent = (tries.get(ip) || []).filter(t => now - t < 15 * 60e3);
  recent.push(now);
  tries.set(ip, recent);
  return recent.length > max;
}
