// Only makes the site installable and shows a message offline. Videos and pages are not cached.
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response('<h1>You are offline</h1>', { headers: { 'content-type': 'text/html' } })));
});
