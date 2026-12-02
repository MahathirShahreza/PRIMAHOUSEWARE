// Fungsi bantu murni (tanpa DOM) supaya bisa dites di Node.
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
export const pad = (n) => String(n).padStart(2, '0');
export const num = (n) => Math.round(Number(n) || 0).toLocaleString('id-ID');
export const rp = (n) => 'Rp ' + num(n);
export const parseNum = (v) => parseInt(String(v ?? '').replace(/[^\d-]/g, ''), 10) || 0;
export const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const hm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const dmy = (t) => { const d = new Date(t); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
export const dmyHm = (t) => `${dmy(t)} ${hm(t)}`;
export const longDate = (t) => new Date(t).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const shortDay = (t) => new Date(t).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric' });
export const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const DAY = 86400000;
export const compact = (n) => {
  n = Math.round(n || 0);
  if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'M';
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'jt';
  if (n >= 1e3) return Math.round(n / 1e3) + 'rb';
  return String(n);
};
// Hash sederhana (cyrb53). Hanya untuk "pintu depan" login lokal, BUKAN keamanan sungguhan.
export const hashPw = (str) => {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
};

// Pencarian: semua kata harus cocok di salah satu kolom (nama, kode, kategori, dst).
export const matchQuery = (hay, q) => {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  const h = String(hay || '').toLowerCase();
  return words.every((w) => h.includes(w));
};

export const stockStatus = (stock, min) => (stock <= 0 ? 'out' : stock <= min ? 'low' : 'ok');
export const STATUS_LABEL = { out: 'Habis', low: 'Menipis', ok: 'Aman' };

// Rekap penjualan per hari. sales: [{at,total,discount,items:[{qty,price,cost}],voided}]
export function dailyRows(sales, fromTs, toTs) {
  const map = new Map();
  for (const s of sales) {
    if (s.voided || s.at < fromTs || s.at >= toTs) continue;
    const k = ymd(s.at);
    const r = map.get(k) || { date: k, trx: 0, items: 0, omzet: 0, profit: 0, discount: 0 };
    r.trx += 1;
    r.omzet += s.total;
    r.discount += s.discount || 0;
    for (const it of s.items) { r.items += it.qty; r.profit += (it.price - (it.cost || 0)) * it.qty; }
    r.profit -= s.discount || 0;
    map.set(k, r);
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function topProducts(sales, fromTs, toTs, limit = 5) {
  const m = new Map();
  for (const s of sales) {
    if (s.voided || s.at < fromTs || s.at >= toTs) continue;
    for (const it of s.items) {
      const r = m.get(it.productId) || { productId: it.productId, name: it.name, qty: 0, omzet: 0 };
      r.qty += it.qty; r.omzet += it.qty * it.price; m.set(it.productId, r);
    }
  }
  return [...m.values()].sort((a, b) => b.qty - a.qty).slice(0, limit);
}

// Analisa satu barang dari riwayat jual (30 hari terakhir).
export function analyze(p, stock, sales, now = Date.now()) {
  const d7 = now - 7 * DAY, d30 = now - 30 * DAY;
  let q7 = 0, q30 = 0, r30 = 0;
  for (const s of sales) {
    if (s.voided || s.at < d30) continue;
    for (const it of s.items) if (it.productId === p.id) {
      q30 += it.qty; r30 += it.qty * it.price;
      if (s.at >= d7) q7 += it.qty;
    }
  }
  const perDay = q30 / 30;
  const daysLeft = perDay > 0 ? stock / perDay : null;
  const margin = (p.sellPrice || 0) - (p.buyPrice || 0);
  const marginPct = p.sellPrice ? (margin / p.sellPrice) * 100 : 0;
  const status = stockStatus(stock, p.minStock || 0);
  const want = Math.max(0, Math.ceil(perDay * 14 - stock));
  const suggest = status !== 'ok' || (daysLeft !== null && daysLeft < 7) ? Math.max(want, (p.minStock || 0) * 2 - stock, 1) : 0;
  const notes = [];
  if (status === 'out') notes.push('Stok habis. Segera beli lagi dari supplier.');
  else if (status === 'low') notes.push(`Stok menipis (batas minimum ${p.minStock}).`);
  if (daysLeft !== null && status !== 'out') notes.push(`Dengan laju jual ±${perDay.toFixed(1)}/hari, stok cukup sekitar ${Math.floor(daysLeft)} hari.`);
  if (perDay === 0 && stock > 0) notes.push('Belum ada penjualan 30 hari terakhir (barang lambat laku).');
  if (margin <= 0 && p.sellPrice) notes.push('Perhatian: harga jual tidak di atas harga beli.');
  if (suggest > 0) notes.push(`Saran beli: ${suggest} ${p.unit || 'pcs'}.`);
  return { q7, q30, r30, perDay, daysLeft, margin, marginPct, status, suggest, notes };
}

// Daftar belanja: barang yang stoknya <= minimum.
export function shoppingList(products, stockOf) {
  return products
    .filter((p) => !p.deleted)
    .map((p) => ({ p, stock: stockOf(p.id) }))
    .filter((x) => x.stock <= (x.p.minStock || 0))
    .map((x) => ({ productId: x.p.id, name: x.p.name, code: x.p.code, supplierId: x.p.supplierId || '', unit: x.p.unit || 'pcs',
      stock: x.stock, min: x.p.minStock || 0, buy: Math.max(1, (x.p.minStock || 0) * 2 - x.stock), cost: x.p.buyPrice || 0 }))
    .sort((a, b) => a.stock - b.stock);
}
