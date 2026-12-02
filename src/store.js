import Dexie from 'dexie';
import { useState, useLayoutEffect, useRef } from 'preact/hooks';
import { uid, ymd, hashPw, shoppingList, startOfDay } from './lib/util.js';
import { mergeList, unionLogs, stockMap } from './lib/merge.js';
import { scheduleLowStock, startWebReminder } from './lib/notify.js';
import { isNative } from './lib/platform.js';

export const db = new Dexie('prima-pos');
db.version(1).stores({ products: 'id,updatedAt', suppliers: 'id,updatedAt', sales: 'id,at,updatedAt', logs: 'id,productId,at,updatedAt', meta: 'k' });

export const DEFAULT = {
  storeName: 'PRIMA HOUSEWARE', address: '', phone: '', footer: 'Terima kasih sudah berbelanja!',
  paper: 58, adminUser: 'prima', adminHash: hashPw('houseware'), defMin: 5, updatedAt: 0,
};
const DEV0 = { notifyOn: true, notifyHour: 8, notifyMin: 0, syncUrl: '', autoSync: true, since: 0, lastPush: 0 };

export const S = {
  ready: false, user: null, products: [], suppliers: [], sales: [], logs: [], settings: { ...DEFAULT },
  stock: new Map(), cart: [], sync: { state: 'off', msg: '', last: 0 }, toasts: [], confirm: null, nav: null,
};
const subs = new Set();
let ver = 0;
export const emit = () => { ver++; subs.forEach((f) => f()); };
export function useStore() {
  const [, set] = useState(0);
  const seen = useRef(ver); seen.current = ver;
  // layout effect = jalan sinkron setelah render, jadi tidak ada perubahan data yang terlewat
  useLayoutEffect(() => {
    const f = () => set((n) => n + 1);
    subs.add(f);
    if (seen.current !== ver) f();
    return () => { subs.delete(f); };
  }, []);
  return S;
}

export const dev = () => { try { return { ...DEV0, ...JSON.parse(localStorage.getItem('pp_dev') || '{}') }; } catch { return { ...DEV0 }; } };
export const setDev = (p) => { localStorage.setItem('pp_dev', JSON.stringify({ ...dev(), ...p })); emit(); };

export const now = () => Date.now();
export const stockOf = (id) => S.stock.get(id) || 0;
export const prods = () => S.products.filter((p) => !p.deleted);
export const supName = (id) => (S.suppliers.find((s) => s.id === id && !s.deleted) || {}).name || '';
export const lowList = () => shoppingList(S.products, stockOf);
export const findByCode = (code) => { const c = String(code || '').trim().toLowerCase(); return c ? prods().find((p) => String(p.code || '').trim().toLowerCase() === c) : null; };
const rebuildStock = () => { S.stock = stockMap(S.logs); };
const upsert = (arr, rec) => { const i = arr.findIndex((x) => x.id === rec.id); if (i >= 0) arr[i] = rec; else arr.push(rec); };

/* ---------- UI global: toast & konfirmasi ---------- */
export function toast(msg, kind = 'ok') {
  const t = { id: uid(), msg, kind }; S.toasts.push(t); emit();
  setTimeout(() => { S.toasts = S.toasts.filter((x) => x.id !== t.id); emit(); }, 2800);
}
export const ask = (title, msg, okLabel = 'Ya', danger = false) => new Promise((res) => {
  S.confirm = { title, msg, okLabel, danger, done: (v) => { S.confirm = null; emit(); res(v); } }; emit();
});
export const go = (path, state) => { S.nav = state || null; location.hash = '#/' + path; };

/* ---------- Muat & sesi ---------- */
let timersOn = false;
export async function load() {
  try { await loadInner(); } catch (e) {
    console.error(e); S.ready = true; S.loadError = String((e && e.message) || e); emit();
  }
}
async function loadInner() {
  const [products, suppliers, sales, logs, meta] = await Promise.all([db.products.toArray(), db.suppliers.toArray(), db.sales.toArray(), db.logs.toArray(), db.meta.get('settings')]);
  Object.assign(S, { products, suppliers, sales, logs });
  S.settings = { ...DEFAULT, ...((meta && meta.v) || {}) };
  rebuildStock();
  try { const s = JSON.parse(localStorage.getItem('pp_session') || 'null'); if (s && Date.now() - s.t < 30 * 86400000) S.user = s.u; } catch { /* abaikan */ }
  S.ready = true; emit();
  if (!timersOn) {
    timersOn = true;
    setInterval(() => { const d = dev(); if (d.syncUrl && d.autoSync && document.visibilityState !== 'hidden') syncNow(); }, 10000);
    startWebReminder(lowList, dev);
    detectServer().then(() => { syncNow(); });
    scheduleLowStock(lowList(), dev());
  }
}
export function login(u, p) {
  const ok = String(u).trim().toLowerCase() === String(S.settings.adminUser).toLowerCase() && hashPw(p) === S.settings.adminHash;
  if (ok) { S.user = S.settings.adminUser; localStorage.setItem('pp_session', JSON.stringify({ u: S.user, t: Date.now() })); emit(); }
  return ok;
}
export function logout() { S.user = null; localStorage.removeItem('pp_session'); emit(); }

let tAfter;
export function afterChange() {
  clearTimeout(tAfter);
  tAfter = setTimeout(() => { scheduleLowStock(lowList(), dev()); if (dev().syncUrl) syncNow(); }, 2500);
}

/* ---------- Barang & stok ---------- */
export async function addLog(productId, delta, reason, note = '', extra = {}) {
  const l = { id: uid(), productId, delta, reason, note, at: now(), updatedAt: now(), by: S.user || '', ...extra };
  S.logs.push(l); S.stock.set(productId, (S.stock.get(productId) || 0) + delta); await db.logs.put(l); return l;
}
export async function saveProduct(p, initStock = 0) {
  const isNew = !p.id;
  const rec = { ...p, id: p.id || uid(), updatedAt: now(), deleted: false };
  upsert(S.products, rec); await db.products.put(rec);
  if (isNew && initStock > 0) await addLog(rec.id, initStock, 'stok awal', '');
  emit(); afterChange(); return rec;
}
export async function deleteProduct(id) {
  const p = S.products.find((x) => x.id === id); if (!p) return;
  const rec = { ...p, deleted: true, updatedAt: now() }; upsert(S.products, rec); await db.products.put(rec);
  S.cart = S.cart.filter((c) => c.productId !== id); emit(); afterChange();
}
export async function restock(id, qty, { buyPrice, supplierId, note } = {}) {
  const p = S.products.find((x) => x.id === id);
  if (buyPrice || supplierId) { const rec = { ...p, buyPrice: buyPrice || p.buyPrice, supplierId: supplierId || p.supplierId, updatedAt: now() }; upsert(S.products, rec); await db.products.put(rec); }
  await addLog(id, qty, 'barang masuk', note || ''); emit(); afterChange();
}
export async function setStock(id, actual, note) {
  const diff = actual - stockOf(id); if (diff === 0) return;
  await addLog(id, diff, 'koreksi', note || 'stok opname'); emit(); afterChange();
}

/* ---------- Supplier ---------- */
export async function saveSupplier(s) {
  const rec = { ...s, id: s.id || uid(), updatedAt: now(), deleted: false };
  upsert(S.suppliers, rec); await db.suppliers.put(rec); emit(); afterChange(); return rec;
}
export async function deleteSupplier(id) {
  const s = S.suppliers.find((x) => x.id === id); if (!s) return;
  const rec = { ...s, deleted: true, updatedAt: now() }; upsert(S.suppliers, rec); await db.suppliers.put(rec); emit(); afterChange();
}

/* ---------- Keranjang & penjualan ---------- */
export const cartAdd = (productId, qty = 1) => {
  const c = S.cart.find((x) => x.productId === productId);
  if (c) c.qty += qty; else S.cart.push({ productId, qty }); emit();
};
export const cartSet = (productId, qty) => { S.cart = S.cart.map((c) => (c.productId === productId ? { ...c, qty } : c)).filter((c) => c.qty > 0); emit(); };
export const cartClear = () => { S.cart = []; emit(); };

export async function checkout({ discount = 0, method = 'Tunai', paid = 0, note = '' }) {
  const items = S.cart.map((c) => { const p = S.products.find((x) => x.id === c.productId); return { productId: p.id, name: p.name, code: p.code || '', qty: c.qty, price: p.sellPrice || 0, cost: p.buyPrice || 0 }; });
  const subtotal = items.reduce((a, i) => a + i.qty * i.price, 0);
  const total = Math.max(0, subtotal - discount);
  const t = now(), day = ymd(t).replace(/-/g, '');
  const n = S.sales.filter((s) => ymd(s.at) === ymd(t)).length + 1;
  const sale = { id: uid(), no: `INV-${day}-${String(n).padStart(4, '0')}`, at: t, updatedAt: t, items, subtotal, discount, total,
    paid: method === 'Tunai' ? paid : total, change: method === 'Tunai' ? Math.max(0, paid - total) : 0, method, note, cashier: S.user || '', voided: false };
  S.sales.push(sale); await db.sales.put(sale);
  for (const it of items) await addLog(it.productId, -it.qty, 'jual', sale.no, { saleId: sale.id });
  S.cart = []; emit(); afterChange(); return sale;
}
export async function voidSale(id) {
  const s = S.sales.find((x) => x.id === id); if (!s || s.voided) return;
  const rec = { ...s, voided: true, updatedAt: now() }; upsert(S.sales, rec); await db.sales.put(rec);
  for (const it of s.items) await addLog(it.productId, it.qty, 'batal jual', s.no, { saleId: s.id });
  emit(); afterChange();
}

/* ---------- Pengaturan ---------- */
export async function saveSettings(patch) {
  S.settings = { ...S.settings, ...patch, updatedAt: now() };
  await db.meta.put({ k: 'settings', v: S.settings }); emit(); afterChange();
}

/* ---------- Backup / impor ---------- */
export const snapshot = () => ({ app: 'prima-pos', version: 1, exportedAt: Date.now(), settings: S.settings, products: S.products, suppliers: S.suppliers, sales: S.sales, logs: S.logs });
export async function wipeAll() {
  await Promise.all([db.products.clear(), db.suppliers.clear(), db.sales.clear(), db.logs.clear()]);
  Object.assign(S, { products: [], suppliers: [], sales: [], logs: [], cart: [] }); rebuildStock(); emit(); afterChange();
}
export async function importSnapshot(o, replace) {
  if (!o || o.app !== 'prima-pos') throw new Error('Bukan file backup PRIMA HOUSEWARE');
  if (replace) await wipeAll();
  applyRemote({ products: o.products, suppliers: o.suppliers, sales: o.sales, logs: o.logs, settings: o.settings });
  resetSyncCursor(); // data hasil pulihkan bertanggal lama: kirim ulang semuanya saat sinkron berikutnya
  afterChange();
}
export async function bulkSaveProducts(list) {
  const recs = list.map((p) => ({ ...p, id: p.id || uid(), updatedAt: now(), deleted: false }));
  for (const r of recs) upsert(S.products, r); await db.products.bulkPut(recs);
  for (const r of recs) if (r._init > 0) { await addLog(r.id, r._init, 'stok awal', 'impor'); }
  emit(); afterChange(); return recs.length;
}
export async function putRaw(table, recs) { for (const r of recs) upsert(S[table], r); await db[table].bulkPut(recs); }
export async function putLogs(logs) { S.logs.push(...logs); await db.logs.bulkPut(logs); rebuildStock(); emit(); afterChange(); }

/* ---------- Sinkron ke server (laptop / Express) ---------- */
function applyRemote(d) {
  if (!d) return;
  for (const k of ['products', 'suppliers', 'sales']) {
    const { list, changed } = mergeList(S[k], d[k] || []);
    if (changed.length) { S[k] = list; db[k].bulkPut(changed); }
  }
  const u = unionLogs(S.logs, d.logs);
  if (u.added.length) { S.logs = u.list; db.logs.bulkPut(u.added); rebuildStock(); }
  if (d.settings && (d.settings.updatedAt || 0) > (S.settings.updatedAt || 0)) {
    S.settings = { ...DEFAULT, ...d.settings }; db.meta.put({ k: 'settings', v: S.settings });
  }
  emit();
}
const base = (u) => String(u || '').trim().replace(/\/+$/, '');
let syncing = false;
export async function syncNow() {
  const d = dev(); if (!d.syncUrl || syncing) return;
  syncing = true; S.sync = { ...S.sync, state: 'syncing' }; emit();
  try {
    const t0 = Date.now(), lp = d.lastPush;
    const push = {
      products: S.products.filter((x) => x.updatedAt >= lp), suppliers: S.suppliers.filter((x) => x.updatedAt >= lp),
      sales: S.sales.filter((x) => x.updatedAt >= lp), logs: S.logs.filter((x) => x.updatedAt >= lp),
      settings: S.settings.updatedAt >= lp ? S.settings : null,
    };
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 20000);
    const r = await fetch(base(d.syncUrl) + '/api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ since: d.since, data: push }), signal: ctl.signal });
    clearTimeout(to);
    if (!r.ok) throw new Error('Server membalas ' + r.status);
    const j = await r.json();
    applyRemote(j.data);
    localStorage.setItem('pp_dev', JSON.stringify({ ...dev(), since: j.now, lastPush: t0 }));
    S.sync = { state: 'ok', msg: 'Tersambung', last: Date.now() };
  } catch (e) {
    S.sync = { state: 'err', msg: e.name === 'AbortError' ? 'Server tidak merespons' : 'Gagal: ' + (e.message || e), last: S.sync.last };
  } finally { syncing = false; emit(); }
}
export const resetSyncCursor = () => setDev({ since: 0, lastPush: 0 });

// Jika halaman dibuka dari server Express (laptop), otomatis tersambung ke server itu.
async function detectServer() {
  if (isNative() || dev().syncUrl) return;
  try {
    const r = await fetch(new URL('api/ping', location.href).href, { cache: 'no-store' });
    const j = await r.json();
    if (j && j.app === 'prima-pos') setDev({ syncUrl: location.origin, autoSync: true, since: 0, lastPush: 0 });
  } catch { /* bukan dari server, abaikan */ }
}
