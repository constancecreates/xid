const $ = (s, el = document) => el.querySelector(s);

async function call(url, method, body) {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const data = await r.json().catch(() => ({ error: `Server error (${r.status}).` }));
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

document.addEventListener('change', e => {
  if (e.target.name === 'method')
    for (const el of document.querySelectorAll('[data-source]')) el.hidden = el.dataset.source !== e.target.value;
});

document.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, status = $('.status', form), button = $('.btn', form);
  button.disabled = true;
  try {
    if (form.matches('[data-login]')) { await call('/api/login', 'POST', values(form)); location.reload(); }
    if (form.matches('[data-settings]')) { await call('/api/admin/settings', 'PUT', values(form)); status.textContent = 'Links saved.'; }
    if (form.dataset.edit) { await call(`/api/admin/videos/${form.dataset.edit}`, 'PUT', values(form)); location.reload(); }
    if (form.matches('[data-upload]')) {
      const body = values(form), bar = $('progress', form);
      if (!body.categories.length) throw new Error('Tick at least one category.');
      if (body.method === 'file') {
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
      form.dispatchEvent(new Event('change'));
      for (const el of document.querySelectorAll('[data-source]')) el.hidden = el.dataset.source !== 'file';
      bar.hidden = true;
      status.textContent = 'Uploaded. It is now on the home page.';
    }
  } catch (err) { status.textContent = err.message; }
  button.disabled = false;
});

document.addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('[data-open]')) $('#menu').showModal();
  if (t.closest('[data-close]') || t.matches('dialog')) t.closest('dialog').close();
  if (t.dataset.toggle) { const el = document.getElementById(t.dataset.toggle); el.hidden = !el.hidden; }
  if (t.closest('[data-logout]')) { await call('/api/logout', 'POST'); location.href = '/dashboard'; }
  if (t.dataset.delete && confirm('Delete this video for good?')) {
    try { await call(`/api/admin/videos/${t.dataset.delete}`, 'DELETE'); t.closest('.post').remove(); }
    catch (err) { alert(err.message); }
  }
});
