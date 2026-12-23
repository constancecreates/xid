// Video pages use Fluid Player (loaded from its CDN) with downloads off and VAST pre-rolls.
for (const box of document.querySelectorAll('[data-player]')) {
  const video = box.querySelector('video');
  let counted = false;
  const count = () => {
    if (counted) return;
    counted = true;
    fetch(`/api/view/${box.dataset.id}`, { method: 'POST' });
  };

  // Report time spent on the video itself (not ads) so similar ones can be recommended.
  let main = !window.fluidPlayer, unsent = 0;
  const report = () => {
    if (unsent) navigator.sendBeacon('/api/signal', JSON.stringify({ watch: { id: box.dataset.id, seconds: unsent } }));
    unsent = 0;
  };
  setInterval(() => {
    // Fluid Player may replace the element's source, so look it up each time
    const v = box.querySelector('video');
    if (main && v && !v.paused && !document.hidden && ++unsent >= 10) report();
  }, 1000);
  addEventListener('pagehide', report);
  document.addEventListener('visibilitychange', () => { if (document.hidden) report(); });

  // If the CDN is blocked, the browser's own player still works (without video ads).
  if (!window.fluidPlayer) {
    video.addEventListener('play', count);
    continue;
  }

  // Fluid Player wants a URL, so pasted VAST XML is turned into one.
  let tag = box.dataset.vast.trim();
  if (tag.startsWith('<')) tag = URL.createObjectURL(new Blob([tag], { type: 'text/xml' }));

  const player = window.fluidPlayer(video.id, {
    layoutControls: {
      fillToContainer: true,
      primaryColor: '#d42300',
      allowDownload: false,
      playButtonShowing: true,
      posterImage: video.poster
    },
    vastOptions: {
      adList: tag ? [{ roll: 'preRoll', vastTag: tag }] : [],
      skipButtonCaption: 'Skip ad in [seconds]',
      skipButtonClickCaption: 'Skip ad',
      vastTimeout: 5000
    }
  });
  // count a view when the video itself plays, not the ad
  player.on('playing', (...args) => {
    main = args.at(-1)?.mediaSourceType === 'source';
    if (main) count();
  });
}
