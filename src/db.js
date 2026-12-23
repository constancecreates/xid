// Two interchangeable stores: Postgres when DATABASE_URL is set, otherwise a JSON file (development).
import fs from 'node:fs/promises';
import path from 'node:path';

const FILE = path.join(process.env.DATA_DIR || 'data', 'db.json');
let store;

async function jsonStore() {
  let db;
  try { db = JSON.parse(await fs.readFile(FILE, 'utf8')); }
  catch (e) {
    if (e.code !== 'ENOENT') throw e; // never overwrite a file we could not read
    db = { seq: 0, videos: [], settings: {}, reports: [] };
  }
  let queue = Promise.resolve();
  const save = () => (queue = queue.then(async () => {
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE + '.tmp', JSON.stringify(db));
    await fs.rename(FILE + '.tmp', FILE);
  }));
  const find = id => db.videos.find(v => v.id === id);
  return {
    async all() { return db.videos.map(v => ({ ...v })); },
    async insert(v) { const row = { ...v, id: ++db.seq, views: 0, likes: 0, dislikes: 0 }; db.videos.push(row); await save(); return row; },
    async update(id, patch) { Object.assign(find(id) || {}, patch); await save(); },
    async bump(id, field) { const v = find(id); if (v) { v[field]++; await save(); } },
    async remove(id) { db.videos = db.videos.filter(v => v.id !== id); await save(); },
    async getSettings() { return db.settings; },
    async setSettings(s) { db.settings = s; await save(); },
    async addReport(r) { db.reports.push({ ...r, id: ++db.seq }); await save(); },
    async reports() { return db.reports.slice(-100).reverse().map(r => ({ ...r, id: r.id ?? r.at })); },
    async removeReport(id) { db.reports = db.reports.filter(r => (r.id ?? r.at) !== id); await save(); }
  };
}

async function pgStore() {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
  const q = (text, args) => pool.query(text, args).then(r => r.rows);
  await q(`CREATE TABLE IF NOT EXISTS videos (
      id SERIAL PRIMARY KEY, data JSONB NOT NULL,
      views INT NOT NULL DEFAULT 0, likes INT NOT NULL DEFAULT 0, dislikes INT NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS settings (id INT PRIMARY KEY, data JSONB NOT NULL);
    CREATE TABLE IF NOT EXISTS reports (id SERIAL PRIMARY KEY, data JSONB NOT NULL)`);
  const row = r => ({ ...r.data, id: r.id, views: r.views, likes: r.likes, dislikes: r.dislikes });
  return {
    async all() { return (await q('SELECT * FROM videos')).map(row); },
    async insert(v) { return row((await q('INSERT INTO videos (data) VALUES ($1) RETURNING *', [v]))[0]); },
    async update(id, patch) { await q('UPDATE videos SET data = data || $2::jsonb WHERE id = $1', [id, patch]); },
    async bump(id, field) {
      if (!['views', 'likes', 'dislikes'].includes(field)) return;
      await q(`UPDATE videos SET ${field} = ${field} + 1 WHERE id = $1`, [id]);
    },
    async remove(id) { await q('DELETE FROM videos WHERE id = $1', [id]); },
    async getSettings() { return (await q('SELECT data FROM settings WHERE id = 1'))[0]?.data || {}; },
    async setSettings(s) { await q('INSERT INTO settings VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET data = $1', [s]); },
    async addReport(r) { await q('INSERT INTO reports (data) VALUES ($1)', [r]); },
    async reports() { return (await q('SELECT id, data FROM reports ORDER BY id DESC LIMIT 100')).map(r => ({ ...r.data, id: r.id })); },
    async removeReport(id) { await q('DELETE FROM reports WHERE id = $1', [id]); }
  };
}

export function db() {
  if (!store) {
    if (process.env.VERCEL && !process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in Vercel.');
    store = (process.env.DATABASE_URL ? pgStore() : jsonStore()).catch(e => { store = null; throw e; });
  }
  return store;
}
