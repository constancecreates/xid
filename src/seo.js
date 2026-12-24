// robots.txt, sitemap and video structured data. Hidden tags are deliberately left out.
import { esc, catSlug } from './html.js';
import { CATEGORIES } from './config.js';
import { publicUrl } from './storage.js';

const videoUrl = (v, origin) => `${origin}/${v.uploader}/${encodeURIComponent(v.slug)}`;
const absolute = (key, origin) => new URL(publicUrl(key), origin).href;
const describe = v => `${v.title}. ${v.categories.join(', ')} video on xxtapes.`;

export const robots = origin => `User-agent: *
Disallow: /dashboard
Disallow: /login
Disallow: /search
Disallow: /api/

Sitemap: ${origin}/sitemap.xml
`;

export function sitemap(rows, origin) {
  const pages = ['/', ...CATEGORIES.filter(c => rows.some(v => v.categories.includes(c))).map(c => `/${catSlug(c)}`),
    '/terms', '/privacy-policy', '/privacy-notice'];
  const videos = [...rows].sort((a, b) => b.createdAt - a.createdAt).slice(0, 45000).map(v => `<url>
<loc>${esc(videoUrl(v, origin))}</loc>
<video:video>
<video:thumbnail_loc>${esc(absolute(v.thumbKey, origin))}</video:thumbnail_loc>
<video:title>${esc(v.title)}</video:title>
<video:description>${esc(describe(v))}</video:description>
<video:content_loc>${esc(absolute(v.videoKey, origin))}</video:content_loc>
<video:duration>${Math.min(Math.max(v.duration, 1), 28800)}</video:duration>
<video:publication_date>${new Date(v.createdAt).toISOString()}</video:publication_date>
<video:family_friendly>no</video:family_friendly>
</video:video>
</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${pages.map(p => `<url><loc>${esc(origin + p)}</loc></url>`).join('\n')}
${videos.join('\n')}
</urlset>`;
}

export function videoSchema(v, origin) {
  const data = {
    '@context': 'https://schema.org', '@type': 'VideoObject', name: v.title, description: describe(v),
    thumbnailUrl: absolute(v.thumbKey, origin), contentUrl: absolute(v.videoKey, origin),
    uploadDate: new Date(v.createdAt).toISOString(), duration: `PT${v.duration}S`, isFamilyFriendly: false
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}
