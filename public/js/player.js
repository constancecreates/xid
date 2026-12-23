// Player with a small VAST pre-roll: linear MP4/WebM creatives, wrappers, skip, click-through, tracking.
for (const box of document.querySelectorAll('[data-player]')) {
  const video = box.querySelector('video'), play = box.querySelector('.big-play');
  const skip = box.querySelector('.ad-skip'), click = box.querySelector('.ad-click');
  const source = video.getAttribute('src');
  let started = false, counted = false, inAd = false;

  const text = n => n?.textContent.trim() || '';
  const seconds = s => s.split(':').reduce((a, b) => a * 60 + +b, 0);
  const ping = urls => urls.forEach(u => { new Image().src = u; });

  async function loadVast(tag, depth = 0, track = { impression: [], start: [], complete: [], skip: [], click: [] }) {
    const xml = tag.startsWith('<') ? tag : await (await fetch(tag, { signal: AbortSignal.timeout(4000) })).text();
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const all = s => [...doc.querySelectorAll(s)].map(text).filter(Boolean);
    track.impression.push(...all('Impression'));
    track.click.push(...all('ClickTracking'));
    for (const name of ['start', 'complete', 'skip']) track[name].push(...all(`Tracking[event="${name}"]`));
    const wrapper = text(doc.querySelector('VASTAdTagURI'));
    if (wrapper) return depth < 3 ? loadVast(wrapper, depth + 1, track) : null;
    const media = [...doc.querySelectorAll('MediaFile')]
      .filter(m => ['video/mp4', 'video/webm'].includes(m.getAttribute('type')) && video.canPlayType(m.getAttribute('type')))
      .sort((a, b) => Math.abs(a.getAttribute('width') - 640) - Math.abs(b.getAttribute('width') - 640))[0];
    if (!media) return null;
    const offset = doc.querySelector('Linear')?.getAttribute('skipoffset');
    return { src: text(media), link: text(doc.querySelector('ClickThrough')), skipAfter: offset?.includes(':') ? seconds(offset) : 5, track };
  }

  function content() {
    inAd = false;
    skip.hidden = click.hidden = true;
    video.onended = video.ontimeupdate = video.onerror = null;
    video.controls = true;
    if (video.getAttribute('src') !== source) video.src = source;
    video.play().catch(() => {});
  }

  async function start() {
    if (started) return;
    started = true;
    play.hidden = true;
    let ad = null;
    // unlock playback inside the user's tap before waiting on the network (needed by iOS)
    video.load();
    try { if (box.dataset.vast) ad = await loadVast(box.dataset.vast); } catch {}
    if (!ad) return content();
    inAd = true;
    video.controls = false;
    video.src = ad.src;
    video.onerror = video.onended = null;
    video.onerror = content;
    video.onended = () => { ping(ad.track.complete); content(); };
    video.ontimeupdate = () => {
      const left = Math.ceil(ad.skipAfter - video.currentTime);
      skip.hidden = false;
      skip.disabled = left > 0;
      skip.textContent = left > 0 ? `Skip in ${left}` : 'Skip ad';
    };
    skip.onclick = () => { ping(ad.track.skip); content(); };
    if (/^https?:/i.test(ad.link)) { click.href = ad.link; click.hidden = false; click.onclick = () => ping(ad.track.click); }
    try { await video.play(); ping([...ad.track.impression, ...ad.track.start]); } catch { content(); }
  }

  play.addEventListener('click', start);
  video.addEventListener('play', () => {
    if (!started) { video.pause(); start(); return; }
    if (!inAd && !counted) { counted = true; fetch(`/api/view/${box.dataset.id}`, { method: 'POST' }); }
  });
  // some browsers need a tap to resume a paused ad, since its controls are hidden
  video.addEventListener('click', () => { if (inAd && video.paused) video.play(); });
}
