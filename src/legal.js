// Plain-language legal pages. They describe what this code actually does: update them if you change
// what is collected, and have a lawyer in your country review them.
import { esc } from './html.js';

const UPDATED = '24 December 2026';
const contact = () => process.env.CONTACT_EMAIL
  ? `email <a href="mailto:${esc(process.env.CONTACT_EMAIL)}">${esc(process.env.CONTACT_EMAIL)}</a>`
  : 'use our <a href="/content-removal">report form</a>';
const ipMemory = () => process.env.IP_MEMORY !== 'off';

const page = (title, sections) => ({ title, html: () =>
  `<article class="legal"><h1>${title}</h1><p>Last updated: ${UPDATED}</p>${sections()
    .map(([heading, text]) => `<h2>${heading}</h2>${text}`).join('')}</article>` });

export const LEGAL = {
  'privacy-notice': page('Privacy notice', () => [
    ['The short version', `<p>You can watch xxtapes without an account. To recommend videos, we remember what you open and how long you watch. Because this is an adult site, that history can be sensitive.</p>`],
    ['What we use', `<ul><li>A cookie with a random ID.</li>${ipMemory() ? '<li>A scrambled code made from your IP address, browser and language, used for up to 7 days.</li>' : ''}<li>Cookies and scripts set by our advertisers, which we do not control.</li></ul>`],
    ['Your choices', `<p>Press <b>Reset my recommendations</b> at the bottom of any page to delete your history with us. You can also block or clear cookies in your browser. To ask about your data, ${contact()}.</p>`],
    ['More detail', '<p>Read the full <a href="/privacy-policy">privacy policy</a>.</p>']
  ]),
  'privacy-policy': page('Privacy policy', () => [
    ['Who we are', `<p>xxtapes runs this website and decides how your data is used. To contact us, ${contact()}.</p>`],
    ['What we collect', `<ul>
<li><b>Viewing activity:</b> videos you open, thumbnails shown on your screen, watch time and the interests we work out from them.</li>
<li><b>Technical data:</b> your IP address, browser and language. ${ipMemory() ? 'We store a keyed hash of these to recognise the same browser for up to 7 days, not the address itself.' : 'We do not use these to build your history.'} Our hosting providers may keep their own server logs.</li>
<li><b>Removal reports:</b> the link, your email address and what you tell us.</li></ul>
<p>We do not ask visitors for names, accounts or payment details.</p>`],
    ['Why', '<p>To show and recommend videos, count views and votes, protect the site from abuse, handle removal requests and show advertising. Depending on where you live, we rely on your consent, our legitimate interests or a legal duty. You can withdraw consent by resetting your history, clearing cookies and leaving the site.</p>'],
    ['Cookies and browser storage', `<ul>
<li><b>xxtapes_vid:</b> random ID for recommendations, up to 1 year.</li>
<li><b>xv and xs cookies:</b> stop a vote or view being counted twice, 6 hours.</li>
<li><b>xxtapes_adult:</b> remembers that you confirmed your age, until you clear it.</li>
<li><b>xxtapes_admin and xxtapes_theme:</b> used only by site staff.</li></ul>`],
    ['Who else receives data', '<p>Our hosting, database and storage providers (including Cloudflare) process data to run the site. The video player loads from fluidplayer.com. Advertisers and ad networks may receive your IP address and set their own cookies through pop-under scripts, video ads and links, under their own policies. We may disclose data when the law requires it. These providers may be outside your country.</p>'],
    ['How long we keep it', `<p>Viewing history is deleted after about 90 days without a visit.${ipMemory() ? ' The hashed IP record is used for 7 days and then removed.' : ''} Removal reports are kept until we have dealt with them and delete them.</p>`],
    ['Your rights', `<p>Depending on your local law, such as the Nigeria Data Protection Act or the GDPR, you may ask to see, correct, delete or restrict your data, or object to its use. To do so, ${contact()}. You may also complain to your data protection authority.</p>`],
    ['Children', '<p>This site is only for adults aged 18 or over. We do not knowingly collect data from anyone younger.</p>']
  ]),
  terms: page('Terms and conditions', () => [
    ['Acceptance', '<p>By using xxtapes you agree to these terms. If you do not agree, leave the site.</p>'],
    ['Adults only', '<p>The site has sexually explicit material. You must be at least 18, or older if your local law requires it, and viewing such material must be legal where you are. Do not let minors use your device to access it. The site carries the RTA label for parental filters.</p>'],
    ['Acceptable use', '<ul><li>Use the site for personal, non-commercial viewing.</li><li>Do not copy, download, re-upload or sell videos without permission.</li><li>Do not scrape, attack or interfere with the site, or try to reach staff areas.</li></ul>'],
    ['Content standards', `<p>Only site staff upload videos, and each upload requires their confirmation that everyone shown is an adult who consented to publication, and that they hold the rights. We do not allow content involving minors, non-consensual or hidden recordings, sexual violence or anything illegal. We cooperate with law enforcement.</p>`],
    ['Reports and removal', `<p>If a video shows you, someone under 18, or something shared without consent, or uses your work without permission, use the <a href="/content-removal">content removal form</a>. We review reports and remove content where needed.</p>`],
    ['Advertising and links', '<p>The site shows ads, pop-unders and links to other services. We are not responsible for what those services offer or do.</p>'],
    ['No warranty and liability', '<p>The site is provided as it is, and may change or be unavailable. As far as the law allows, we are not liable for indirect losses from using it. Nothing here removes rights the law gives you.</p>'],
    ['Changes and contact', `<p>We may update these terms and will change the date above. To contact us, ${contact()}.</p>`]
  ])
};
