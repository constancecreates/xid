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
const putWithProgress = (url, file, onPercent) => new Promise((ok, fail) => {
  const x = new XMLHttpRequest();
  x.open('PUT', url);
  x.setRequestHeader('content-type', file.type);
  x.upload.onprogress = e => { if (e.lengthComputable) onPercent(Math.floor(e.loaded / e.total * 100)); };
  x.onload = () => x.status < 300 ? ok() : fail(new Error(`Upload failed (${x.status}).`));
  x.onerror = () => fail(new Error('Upload failed. Check your connection and the bucket CORS rule.'));
  x.send(file);
});

// Saves the post and reads the server's progress lines as they arrive.
async function publish(body, onMessage) {
  const r = await fetch('/api/admin/videos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, stream: true }) });
  if (r.status === 401) location.href = '/login';
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Server error (${r.status}).`);
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '', result;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const lines = (buffer + value).split('\n');
    buffer = lines.pop();
    for (const text of lines.filter(Boolean)) {
      const message = JSON.parse(text);
      if (message.error) throw new Error(message.error);
      if (message.done) result = message;
      else onMessage(message);
    }
  }
  if (!result) throw new Error('The server stopped before finishing. The file may be too large. Check My Posts before trying again.');
  return result;
}

function popup(title, message) {
  const box = $('[data-popup]');
  $('h2', box).textContent = title;
  $('p', box).textContent = message;
  box.showModal();
}

async function upload(form) {
  // read everything first: disabled fields are left out of FormData
  const body = values(form), file = form.elements.file.files[0];
  const panel = $('[data-loading]', form), stage = $('[data-stage]', form);
  if (!body.categories.length) { $('.dropdown', form).open = true; return popup('Upload failed', 'Tick at least one category.'); }
  if (!file && !body.sourceUrl) return popup('Upload failed', 'Choose a video file or paste a direct video URL.');
  const controls = [...form.querySelectorAll('input, button, textarea')];
  const lock = on => { controls.forEach(c => { c.disabled = on; }); form.classList.toggle('busy', on); };
  const show = (text, width) => { stage.textContent = text; $('[data-bar]', form).style.width = `${width}%`; };
  // the last tenth of the bar is for the thumbnail and preview
  const uploading = percent => percent >= 100 ? show('Finalising...', 95) : show(`Uploading video...${percent}%`, Math.max(3, percent * 0.9));
  const stay = e => e.preventDefault();
  lock(true);
  $('.dropdown', form).open = false;
  panel.hidden = false;
  show('Starting upload...', 3);
  addEventListener('beforeunload', stay);
  try {
    if (file) {
      delete body.sourceUrl;
      const { key, url } = await call('/api/admin/upload-url', 'POST', { type: file.type });
      await putWithProgress(url, file, uploading);
      body.key = key;
      show('Finalising...', 95);
    }
    const result = await publish(body, m => uploading(m.percent));
    lock(false);
    form.reset();
    showMedia(form);
    $('[data-picked]', form).textContent = 'Select categories';
    $('[data-count]', form).textContent = '0/140';
    show('Done', 100);
    popup('Upload successful', 'Your video is now on the site.');
  } catch (err) {
    popup('Upload failed', err.message);
  } finally {
    removeEventListener('beforeunload', stay);
    lock(false);
    panel.hidden = true;
  }
}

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
  const { name, form } = e.target;
  if (name === 'file') { form.elements.sourceUrl.value = ''; showMedia(form, 'file'); }
  if (name === 'sourceUrl') { if (e.target.value) form.elements.file.value = ''; showMedia(form, e.target.value ? 'url' : 'file'); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, status = $('.status', form);
  if (form.matches('[data-upload]')) return upload(form);
  const buttons = form.querySelectorAll('button:not([type=button])');
  buttons.forEach(x => { x.disabled = true; });
  status.textContent = '';
  try {
    if (form.matches('[data-login]')) { await call('/api/login', 'POST', values(form)); location.replace('/dashboard'); }
    if (form.matches('[data-settings]')) { await call('/api/admin/settings', 'PUT', values(form)); status.textContent = 'Links saved.'; }
    if (form.dataset.edit) { await call(`/api/admin/videos/${form.dataset.edit}`, 'PUT', values(form)); location.reload(); }
  } catch (err) { status.textContent = err.message; }
  buttons.forEach(x => { x.disabled = false; });
});

document.addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('[data-open]')) $('#menu').showModal();
  if (t.closest('[data-close]') || t.matches('dialog')) t.closest('dialog').close();
  if (t.closest('[data-theme-toggle]')) {
    const now = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = now === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('xxtapes_theme', next); } catch {}
  }
  const show = t.closest('[data-show]');
  if (show) {
    const input = show.previousElementSibling, hide = input.type === 'password';
    input.type = hide ? 'text' : 'password';
    show.textContent = hide ? 'Hide' : 'Show';
  }
  if (t.dataset.toggle) { const el = document.getElementById(t.dataset.toggle); el.hidden = !el.hidden; }
  if (t.closest('[data-logout]')) { await call('/api/logout', 'POST'); location.href = '/login'; }
  if (t.dataset.deleteReport && confirm('Delete this report permanently?')) {
    try { await call(`/api/admin/reports/${t.dataset.deleteReport}`, 'DELETE'); t.closest('.post').remove(); }
    catch (err) { alert(err.message); }
  }
  if (t.dataset.delete && confirm('Delete this video for good?')) {
    try { await call(`/api/admin/videos/${t.dataset.delete}`, 'DELETE'); t.closest('.post').remove(); }
    catch (err) { alert(err.message); }
  }
});
