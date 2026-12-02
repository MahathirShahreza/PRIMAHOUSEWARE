import { uid, DAY, startOfDay } from './lib/util.js';
import { putRaw, putLogs, saveSettings, S, afterChange, emit } from './store.js';

const ean = (n) => { // EAN-13 valid
  const d = ('899' + String(n).padStart(9, '0')).split('').map(Number);
  const s = d.reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0);
  return d.join('') + ((10 - (s % 10)) % 10);
};
const SUP = [
  { name: 'CV Sinar Plastik', phone: '081234567801', address: 'Tangerang' },
  { name: 'Grosir Maju Jaya', phone: '081234567802', address: 'Jakarta Barat' },
  { name: 'UD Kaca Indah', phone: '081234567803', address: 'Bekasi' },
];
// [nama, kategori, jenis, warna, supplier, beli, jual, min, stok sekarang, satuan]
const P = [
  ['Panci Anti Lengket 24cm', 'Dapur', 'Panci', 'Hitam', 1, 85000, 119000, 5, 12, 'pcs'],
  ['Wajan Penggorengan 28cm', 'Dapur', 'Wajan', 'Hitam', 1, 70000, 99000, 5, 3, 'pcs'],
  ['Teflon Granit 20cm', 'Dapur', 'Teflon', 'Abu-abu', 1, 55000, 79000, 4, 0, 'pcs'],
  ['Spatula Silikon Set 3pcs', 'Dapur', 'Spatula', 'Merah', 1, 22000, 35000, 6, 18, 'set'],
  ['Pisau Dapur Stainless 8"', 'Dapur', 'Pisau', 'Perak', 1, 18000, 29000, 6, 4, 'pcs'],
  ['Toples Kaca 1 Liter', 'Penyimpanan', 'Toples', 'Bening', 2, 14000, 22000, 10, 24, 'pcs'],
  ['Toples Plastik Set 5pcs', 'Penyimpanan', 'Toples', 'Biru', 0, 32000, 49000, 5, 9, 'set'],
  ['Kotak Makan Sekat 3', 'Penyimpanan', 'Kotak Makan', 'Hijau', 0, 16000, 27000, 10, 7, 'pcs'],
  ['Container Box 30 Liter', 'Penyimpanan', 'Box', 'Putih', 0, 48000, 69000, 4, 11, 'pcs'],
  ['Gelas Kaca Bening 250ml', 'Kaca & Gelas', 'Gelas', 'Bening', 2, 4500, 8000, 24, 60, 'pcs'],
  ['Piring Makan Keramik 9"', 'Kaca & Gelas', 'Piring', 'Putih', 2, 9000, 15000, 24, 18, 'pcs'],
  ['Mangkuk Sup Keramik', 'Kaca & Gelas', 'Mangkuk', 'Putih', 2, 7500, 13000, 20, 30, 'pcs'],
  ['Cangkir Kopi Motif Bunga', 'Kaca & Gelas', 'Cangkir', 'Pink', 2, 8000, 14000, 12, 2, 'pcs'],
  ['Teko Kaca 1,2 Liter', 'Kaca & Gelas', 'Teko', 'Bening', 2, 28000, 45000, 4, 6, 'pcs'],
  ['Sapu Lantai Ijuk', 'Kebersihan', 'Sapu', 'Coklat', 0, 12000, 20000, 8, 15, 'pcs'],
  ['Pel Lantai Putar', 'Kebersihan', 'Pel', 'Biru', 0, 65000, 95000, 3, 5, 'set'],
  ['Ember Plastik 12 Liter', 'Kebersihan', 'Ember', 'Merah', 0, 11000, 18000, 10, 1, 'pcs'],
  ['Serokan Sampah + Sikat', 'Kebersihan', 'Serokan', 'Hijau', 0, 14000, 23000, 6, 12, 'set'],
  ['Gantungan Baju Plastik 12pcs', 'Rumah Tangga', 'Hanger', 'Putih', 0, 9000, 15000, 12, 40, 'pak'],
  ['Keranjang Laundry Lipat', 'Rumah Tangga', 'Keranjang', 'Abu-abu', 0, 35000, 55000, 4, 8, 'pcs'],
  ['Rak Piring 2 Susun', 'Rumah Tangga', 'Rak', 'Hitam', 1, 60000, 89000, 3, 3, 'pcs'],
  ['Tempat Sendok Garpu', 'Dapur', 'Rak Sendok', 'Silver', 1, 15000, 25000, 6, 13, 'pcs'],
  ['Saringan Teh Stainless', 'Dapur', 'Saringan', 'Perak', 1, 6000, 12000, 10, 0, 'pcs'],
];

export async function loadDemo() {
  const t0 = Date.now();
  const sups = SUP.map((s) => ({ ...s, id: uid(), note: '', updatedAt: t0 }));
  const prods = P.map((r, i) => ({ id: uid(), code: ean(1000 + i * 7), name: r[0], category: r[1], type: r[2], color: r[3],
    supplierId: sups[r[4]].id, buyPrice: r[5], sellPrice: r[6], minStock: r[7], unit: r[9], note: '', photo: '', updatedAt: t0, deleted: false, _cur: r[8] }));
  const sold = new Map(); const sales = []; const logs = [];
  const today = startOfDay(t0);
  for (let d = 13; d >= 0; d--) {
    const nTrx = 3 + Math.floor(Math.random() * 6);
    for (let k = 0; k < nTrx; k++) {
      const at = today - d * DAY + (9 + Math.floor(Math.random() * 10)) * 3600000 + Math.floor(Math.random() * 3600000);
      const at2 = at > t0 ? t0 - 60000 - Math.floor(Math.random() * 3600000) : at;
      const items = [];
      const many = 1 + Math.floor(Math.random() * 3);
      for (let j = 0; j < many; j++) {
        const p = prods[Math.floor(Math.random() * prods.length)];
        if (items.find((x) => x.productId === p.id)) continue;
        const qty = 1 + Math.floor(Math.random() * 3);
        items.push({ productId: p.id, name: p.name, code: p.code, qty, price: p.sellPrice, cost: p.buyPrice });
        sold.set(p.id, (sold.get(p.id) || 0) + qty);
      }
      const subtotal = items.reduce((a, i) => a + i.qty * i.price, 0);
      const discount = Math.random() < 0.15 ? 5000 : 0;
      const total = subtotal - discount;
      const method = ['Tunai', 'Tunai', 'QRIS', 'Transfer'][Math.floor(Math.random() * 4)];
      const paid = method === 'Tunai' ? Math.ceil(total / 50000) * 50000 : total;
      sales.push({ id: uid(), no: '', at: at2, updatedAt: t0, items, subtotal, discount, total, paid, change: method === 'Tunai' ? paid - total : 0, method, note: '', cashier: S.user || 'prima', voided: false });
    }
  }
  sales.sort((a, b) => a.at - b.at);
  const per = new Map();
  for (const s of sales) {
    const day = new Date(s.at); const key = `${day.getFullYear()}${String(day.getMonth() + 1).padStart(2, '0')}${String(day.getDate()).padStart(2, '0')}`;
    const n = (per.get(key) || 0) + 1; per.set(key, n); s.no = `INV-${key}-${String(n).padStart(4, '0')}`;
    for (const it of s.items) logs.push({ id: uid(), productId: it.productId, delta: -it.qty, reason: 'jual', note: s.no, at: s.at, updatedAt: t0, by: 'prima', saleId: s.id });
  }
  for (const p of prods) logs.push({ id: uid(), productId: p.id, delta: p._cur + (sold.get(p.id) || 0), reason: 'stok awal', note: 'contoh', at: today - 15 * DAY, updatedAt: t0, by: 'prima' });
  const clean = prods.map(({ _cur, ...r }) => r);
  await putRaw('suppliers', sups); await putRaw('products', clean); await putRaw('sales', sales); await putLogs(logs);
  await saveSettings({ address: 'Jl. Contoh No. 1, Kota Anda', phone: '0812-3456-7890' });
  emit(); afterChange();
  return clean.length;
}
