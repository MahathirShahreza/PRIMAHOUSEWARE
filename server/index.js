// Server Express untuk sinkron ke laptop + menyajikan aplikasi web.
// Jalankan: npm run build && npm run server   (lalu buka http://IP-LAPTOP:3000)
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { buildSql } from '../src/lib/sql.js';
import { stockMap } from '../src/lib/merge.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DIST = path.join(__dirname, '..', 'dist');
const FILE = path.join(DATA_DIR, 'db.json');
const COLS = ['products', 'suppliers', 'sales'];

let db = { products: {}, suppliers: {}, sales: {}, logs: {}, settings: null };
try { db = { ...db, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; } catch { /* mulai kosong */ }

let timer;
const save = () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db)); fs.renameSync(tmp, FILE);
  }, 300);
};
const strip = ({ _s, ...r }) => r;
const all = (k) => Object.values(db[k]).map(strip);
const stock = () => stockMap(all('logs'));

const app = express();
app.use(cors());
app.use(express.json({ limit: '200mb' }));

app.get('/api/ping', (req, res) => res.json({ app: 'prima-pos', ok: true, time: Date.now() }));

// Sinkron dua arah: klien kirim perubahan sejak sinkron terakhir, server balas perubahan sejak "since".
app.post('/api/sync', (req, res) => {
  const { since = 0, data = {} } = req.body || {};
  const t = Date.now();
  for (const k of COLS) for (const r of data[k] || []) {
    if (!r || !r.id) continue;
    const cur = db[k][r.id];
    if (!cur || (r.updatedAt || 0) > (cur.updatedAt || 0)) db[k][r.id] = { ...r, _s: t };
  }
  for (const l of data.logs || []) if (l && l.id && !db.logs[l.id]) db.logs[l.id] = { ...l, _s: t };
  if (data.settings && (!db.settings || (data.settings.updatedAt || 0) > (db.settings.updatedAt || 0))) db.settings = { ...data.settings, _s: t };
  save();
  const out = {};
  for (const k of [...COLS, 'logs']) out[k] = Object.values(db[k]).filter((r) => r._s > since).map(strip);
  out.settings = db.settings && db.settings._s > since ? strip(db.settings) : null;
  res.json({ now: t, data: out });
});

// Endpoint baca (untuk integrasi / dashboard lain)
app.get('/api/products', (req, res) => { const s = stock(); res.json(all('products').filter((p) => !p.deleted).map((p) => ({ ...p, photo: undefined, stock: s.get(p.id) || 0 }))); });
app.get('/api/suppliers', (req, res) => res.json(all('suppliers').filter((s) => !s.deleted)));
app.get('/api/sales', (req, res) => {
  const from = Number(req.query.from) || 0, to = Number(req.query.to) || Infinity;
  res.json(all('sales').filter((s) => s.at >= from && s.at < to).sort((a, b) => b.at - a.at));
});
app.get('/api/export/seed.sql', (req, res) => {
  res.type('text/plain').send(buildSql({ products: all('products'), suppliers: all('suppliers'), sales: all('sales'), logs: all('logs'), stock: stock() }));
});
app.get('/api/export/backup.json', (req, res) => {
  res.json({ app: 'prima-pos', version: 1, exportedAt: Date.now(), settings: db.settings ? strip(db.settings) : null, products: all('products'), suppliers: all('suppliers'), sales: all('sales'), logs: all('logs') });
});

if (fs.existsSync(DIST)) {
  app.use(express.static(DIST));
  app.get('*', (req, res) => res.sendFile(path.join(DIST, 'index.html')));
} else {
  app.get('/', (req, res) => res.send('Folder dist belum ada. Jalankan: npm run build'));
}

app.listen(PORT, '0.0.0.0', () => {
  console.log('\nPRIMA HOUSEWARE server berjalan.\n');
  console.log(`  Di laptop ini : http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) for (const i of list || []) if (i.family === 'IPv4' && !i.internal) console.log(`  Dari HP (Wi-Fi sama): http://${i.address}:${PORT}   <- isi alamat ini di Pengaturan > Sinkron`);
  console.log(`\n  Data tersimpan di: ${FILE}\n`);
});
