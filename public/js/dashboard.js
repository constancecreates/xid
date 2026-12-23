const $ = (s, el = document) => el.querySelector(s);

async function call(url, method, body) {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const data = await r.json().catch(() => ({ error: `Server error (${r.status}).` }));
  if (r.status === 401 && url !== '/api/login') location.href = '/login';
  if (!r.ok) throw new Error(data.error);
  return data;
}
const values = form => {
  const fd = new FormData(form), out = Object.fromEntries(fd);
  delete out.file;
  out.categories = fd.getAll('categories');
  return out;
};
const putWithProgress = (url, file, bar) => new Promise((ok, fail) => {
  const x = new XMLHttpRequest();
  x.open('PUT', url);
  x.setRequestHeader('content-type', file.type);
  x.upload.onprogress = e => { bar.value = e.loaded / e.total * 100; };
  x.onload = () => x.status < 300 ? ok() : fail(new Error(`Upload failed (${x.status}).`));
  x.onerror = () => fail(new Error('Upload failed. Check your connection and the bucket CORS rule.'));
  x.send(file);
});

function showMedia(form, source) {
  const box = $('[data-media]', form), name = $('[data-media-name]', form), file = form.elements.file.files[0];
  URL.revokeObjectURL(box.querySelector('video')?.src);
  box.innerHTML = '<p>Select one MP4 or WebM video.</p>';
  name.textContent = 'None selected';
  if (source === 'file' && file) {
    name.textContent = file.name;
    const video = Object.assign(document.createElement('video'), { src: URL.createObjectURL(file), controls: true, muted: true, playsInline: true });
    box.replaceChildren(video);
  } else if (source === 'url' && form.elements.sourceUrl.value) {
    name.textContent = 'Direct URL';
    box.firstChild.textContent = form.elements.sourceUrl.value;
  }
}

document.addEventListener('input', e => {
  const form = e.target.form;
  if (e.target.name === 'title') $('[data-count]', form).textContent = `${e.target.value.length}/140`;
  if (e.target.name === 'categories')
    $('[data-picked]', form).textContent = new FormData(form).getAll('categories').join(', ') || 'Select categories';
});
document.addEventListener('change', e => {
  if (e.target.name === 'file') showMedia(e.target.form, 'file');
  if (e.target.name === 'sourceUrl') showMedia(e.target.form, 'url');
});
// Enter in the URL box should import the URL, not press the first button
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.name === 'sourceUrl') { e.preventDefault(); $('button[value=url]', e.target.form).click(); }
});

document.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, status = $('.status', form);
  const buttons = form.querySelectorAll('button:not([type=button])');
  const method = e.submitter?.value;
  buttons.forEach(b => { b.disabled = true; });
  status.textContent = '';
  try {
    if (form.matches('[data-login]')) { await call('/api/login', 'POST', values(form)); location.replace('/dashboard'); }
    if (form.matches('[data-settings]')) { await call('/api/admin/settings', 'PUT', values(form)); status.textContent = 'Links saved.'; }
    if (form.dataset.edit) { await call(`/api/admin/videos/${form.dataset.edit}`, 'PUT', values(form)); location.reload(); }
    if (form.matches('[data-upload]')) {
      const body = values(form), bar = $('progress', form);
      if (!body.categories.length) { $('.dropdown', form).open = true; throw new Error('Tick at least one category.'); }
      if (method === 'file') {
        delete body.sourceUrl;
        const file = form.elements.file.files[0];
        if (!file) throw new Error('Choose a video file.');
        const { key, url } = await call('/api/admin/upload-url', 'POST', { type: file.type });
        bar.hidden = false;
        status.textContent = 'Uploading...';
        await putWithProgress(url, file, bar);
        body.key = key;
      } else if (!body.sourceUrl) throw new Error('Paste the video link.');
      status.textContent = 'Making the thumbnail and preview. Keep this page open.';
      await call('/api/admin/videos', 'POST', body);
      form.reset();
      showMedia(form);
      $('[data-picked]', form).textContent = 'Select categories';
      $('[data-count]', form).textContent = '0/140';
      bar.hidden = true;
      status.textContent = 'Uploaded. It is now on the home page.';
    }
  } catch (err) { status.textContent = err.message; }
  buttons.forEach(b => { b.disabled = false; });
});

document.addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('[data-open]')) $('#menu').showModal();
  if (t.closest('[data-close]') || t.matches('dialog')) t.closest('dialog').close();
  if (t.closest('[data-theme-toggle]')) {
    const now = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = now === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('xid_theme', next); } catch {}
  }
  const show = t.closest('[data-show]');
  if (show) {
    const input = show.previousElementSibling, hide = input.type === 'password';
    input.type = hide ? 'text' : 'password';
    show.textContent = hide ? 'Hide' : 'Show';
  }
  if (t.dataset.toggle) { const el = document.getElementById(t.dataset.toggle); el.hidden = !el.hidden; }
  if (t.closest('[data-logout]')) { await call('/api/logout', 'POST'); location.href = '/login'; }
  if (t.dataset.delete && confirm('Delete this video for good?')) {
    try { await call(`/api/admin/videos/${t.dataset.delete}`, 'DELETE'); t.closest('.post').remove(); }
    catch (err) { alert(err.message); }
  }
});
