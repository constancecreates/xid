// Vercel gives the function "/api/index" as the address, so the rewrite passes the real path in __path.
import { handle } from '../src/app.js';

export default function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  const raw = url.searchParams.get('__path') ?? req.query?.__path;

  if (raw === undefined || raw === null) {
    if (url.pathname.startsWith('/api/index')) {
      res.statusCode = 500;
      return res.end(`Routing v2: no path received (${req.url}). Check vercel.json.`);
    }
    return handle(req, res);
  }

  url.searchParams.delete('__path');
  url.searchParams.delete('path');
  const path = [].concat(raw).join('/').split('/').filter(Boolean).map(encodeURIComponent).join('/');
  req.url = `/${path}${url.search}`;
  return handle(req, res);
}
