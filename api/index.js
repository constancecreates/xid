// Vercel entry point. The rewrite passes the visitor's real path in __path.
import { handle } from '../src/app.js';

export default function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  const path = url.searchParams.get('__path');
  if (path !== null) {
    url.searchParams.delete('__path');
    req.url = '/' + path.split('/').filter(Boolean).map(encodeURIComponent).join('/') + url.search;
  }
  return handle(req, res);
}
