// Video pages use Fluid Player (loaded from its CDN) with downloads off and VAST pre-rolls.
for (const box of document.querySelectorAll('[data-player]')) {
  const video = box.querySelector('video');
  let counted = false;
  const count = () => {
    if (counted) return;
    counted = true;
    fetch(`/api/view/${box.dataset.id}`, { method: 'POST' });
  };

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
  player.on('playing', (...args) => { if (args.at(-1)?.mediaSourceType === 'source') count(); });
}
