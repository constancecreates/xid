export const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const slugify = s => {
  const slug = String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 80);
  return !slug || /^\d+$/.test(slug) ? `video_${slug}` : slug;
};
export const catSlug = c => c.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const compact = n => n < 1000 ? String(n) : n < 1e6 ? `${+(n / 1e3).toFixed(1)}k` : `${+(n / 1e6).toFixed(1)}M`;

export function ago(ts, now = Date.now()) {
  const s = Math.max(0, (now - ts) / 1000);
  for (const [name, size] of [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]]) {
    const n = Math.floor(s / size);
    if (n) return `${n} ${name}${n > 1 ? 's' : ''} ago`;
  }
  return 'just now';
}
export const time = ts => `<time datetime="${new Date(ts).toISOString()}">${ago(ts)}</time>`;
