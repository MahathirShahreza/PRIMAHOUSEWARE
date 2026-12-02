import { rp, num, dmy, dmyHm, longDate, ymd, DAY } from './util.js';
import { saveFile } from './platform.js';
import { buildSql } from './sql.js';

const loadPdf = async () => {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  return { jsPDF, autoTable };
};
const TEAL = [15, 118, 110];

function header(doc, st, title, sub) {
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(...TEAL);
  doc.text(st.storeName || 'TOKO', 14, 16);
  doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(90);
  const addr = [st.address, st.phone].filter(Boolean).join(' • ');
  if (addr) doc.text(addr, 14, 21);
  doc.setTextColor(20); doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
  doc.text(title, 14, 30);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90);
  if (sub) doc.text(sub, 14, 35);
  doc.setTextColor(20);
  return 40;
}
const pdfBlob = (doc) => doc.output('blob');

export async function pdfShopping(items, suppliers, st) {
  const { jsPDF, autoTable } = await loadPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = header(doc, st, 'DAFTAR BELANJA', `Dibuat ${longDate(Date.now())} • ${items.length} barang`);
  const groups = new Map();
  for (const it of items) { const k = it.supplierId || ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(it); }
  let grand = 0;
  for (const [sid, list] of groups) {
    const sp = suppliers.find((s) => s.id === sid);
    const sub = list.reduce((a, i) => a + i.buy * i.cost, 0); grand += sub;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
    doc.text(`Supplier: ${sp ? sp.name : '(belum ditentukan)'}${sp && sp.phone ? '  •  ' + sp.phone : ''}`, 14, y);
    autoTable(doc, {
      startY: y + 2, theme: 'grid', styles: { fontSize: 9, cellPadding: 1.8 }, headStyles: { fillColor: TEAL },
      head: [['✓', 'Barang', 'Kode', 'Stok', 'Min', 'Beli', 'Est. biaya']],
      body: list.map((i) => ['', i.name, i.code || '-', `${i.stock}`, `${i.min}`, `${i.buy} ${i.unit}`, rp(i.buy * i.cost)]),
      foot: [['', '', '', '', '', 'Subtotal', rp(sub)]], footStyles: { fillColor: [226, 232, 240], textColor: 20 },
      columnStyles: { 0: { cellWidth: 8 }, 3: { halign: 'right' }, 4: { halign: 'right' }, 6: { halign: 'right' } },
    });
    y = doc.lastAutoTable.finalY + 8;
    if (y > 265) { doc.addPage(); y = 16; }
  }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(`Perkiraan total belanja: ${rp(grand)}`, 14, y);
  await saveFile(`daftar-belanja-${ymd(Date.now())}.pdf`, pdfBlob(doc));
}

export async function pdfReport({ title, sub, rows, sum, top }, st) {
  const { jsPDF, autoTable } = await loadPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const y = header(doc, st, title, sub);
  autoTable(doc, {
    startY: y, theme: 'grid', styles: { fontSize: 9, cellPadding: 1.8 }, headStyles: { fillColor: TEAL },
    head: [['Tanggal', 'Transaksi', 'Barang terjual', 'Omzet', 'Laba kotor']],
    body: rows.map((r) => [dmy(r.date + 'T00:00:00'), r.trx, r.items, rp(r.omzet), rp(r.profit)]),
    foot: [['TOTAL', sum.trx, sum.items, rp(sum.omzet), rp(sum.profit)]], footStyles: { fillColor: [226, 232, 240], textColor: 20, fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
  });
  if (top && top.length) {
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8, theme: 'striped', styles: { fontSize: 9 }, headStyles: { fillColor: TEAL },
      head: [['Barang terlaris', 'Jumlah', 'Omzet']], body: top.map((t) => [t.name, t.qty, rp(t.omzet)]),
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
    });
  }
  await saveFile(`${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`, pdfBlob(doc));
}

// Struk: lebar kertas 58mm atau 80mm, tinggi mengikuti isi.
export async function pdfReceipt(sale, st) {
  const { jsPDF } = await loadPdf();
  const W = Number(st.paper) === 80 ? 80 : 58, M = 3, inner = W - M * 2;
  const meas = new jsPDF({ unit: 'mm', format: [W, 200] });
  meas.setFontSize(8);
  const rows = [];
  const add = (t, o = {}) => rows.push({ t, ...o });
  const wrap = (t, size = 8, bold = false) => { meas.setFont('helvetica', bold ? 'bold' : 'normal'); meas.setFontSize(size); return meas.splitTextToSize(String(t), inner); };
  wrap(st.storeName, 11, true).forEach((l) => add(l, { c: 1, b: 1, s: 11 }));
  if (st.address) wrap(st.address, 7).forEach((l) => add(l, { c: 1, s: 7 }));
  if (st.phone) add(st.phone, { c: 1, s: 7 });
  add('-'.repeat(60), { line: 1 });
  add(`No   : ${sale.no}`); add(`Waktu: ${dmyHm(sale.at)}`); add(`Kasir: ${sale.cashier || '-'}`);
  add('-'.repeat(60), { line: 1 });
  for (const it of sale.items) {
    wrap(it.name, 8, true).forEach((l) => add(l, { b: 1 }));
    add(`${it.qty} x ${num(it.price)}`, { r: num(it.qty * it.price) });
  }
  add('-'.repeat(60), { line: 1 });
  add('Subtotal', { r: num(sale.subtotal) });
  if (sale.discount) add('Diskon', { r: '-' + num(sale.discount) });
  add('TOTAL', { r: num(sale.total), b: 1, s: 10 });
  add(`Bayar (${sale.method})`, { r: num(sale.paid) });
  if (sale.method === 'Tunai') add('Kembali', { r: num(sale.change) });
  add('-'.repeat(60), { line: 1 });
  if (sale.voided) add('*** DIBATALKAN ***', { c: 1, b: 1 });
  wrap(st.footer || 'Terima kasih!', 8).forEach((l) => add(l, { c: 1 }));
  const lh = 3.7, H = rows.length * lh + 12;
  const doc = new jsPDF({ unit: 'mm', format: [W, Math.max(H, 40)] });
  let y = 7;
  for (const r of rows) {
    doc.setFont('helvetica', r.b ? 'bold' : 'normal'); doc.setFontSize(r.s || 8);
    if (r.line) { doc.setDrawColor(150); doc.setLineDashPattern([0.6, 0.6], 0); doc.line(M, y - 1.2, W - M, y - 1.2); doc.setLineDashPattern([], 0); }
    else if (r.c) doc.text(r.t, W / 2, y, { align: 'center' });
    else { doc.text(r.t, M, y); if (r.r !== undefined) doc.text(r.r, W - M, y, { align: 'right' }); }
    y += (r.s && r.s > 8 ? r.s / 8 : 1) * lh;
  }
  await saveFile(`struk-${sale.no}.pdf`, pdfBlob(doc));
}

export async function xlsxFile(filename, sheets) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ info: 'kosong' }]);
    ws['!cols'] = Object.keys(rows[0] || { a: 1 }).map((k) => ({ wch: Math.min(40, Math.max(10, k.length + 2)) }));
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  }
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  await saveFile(filename, new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}

export async function readSheet(file) {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
}

export function fullWorkbook(S, stockOf) {
  const sup = (id) => (S.suppliers.find((s) => s.id === id) || {}).name || '';
  return {
    Barang: S.products.filter((p) => !p.deleted).map((p) => ({ Kode: p.code, Nama: p.name, Kategori: p.category, Jenis: p.type, Warna: p.color, Supplier: sup(p.supplierId), Satuan: p.unit, 'Harga Beli': p.buyPrice, 'Harga Jual': p.sellPrice, 'Stok Minimum': p.minStock, Stok: stockOf(p.id), Catatan: p.note })),
    Supplier: S.suppliers.filter((s) => !s.deleted).map((s) => ({ Nama: s.name, Telepon: s.phone, Alamat: s.address, Catatan: s.note })),
    Penjualan: S.sales.map((s) => ({ 'No Struk': s.no, Waktu: dmyHm(s.at), Kasir: s.cashier, Metode: s.method, Subtotal: s.subtotal, Diskon: s.discount, Total: s.total, Bayar: s.paid, Kembali: s.change, Status: s.voided ? 'Batal' : 'Selesai' })),
    'Item Penjualan': S.sales.flatMap((s) => s.items.map((i) => ({ 'No Struk': s.no, Waktu: dmyHm(s.at), Barang: i.name, Kode: i.code, Qty: i.qty, Harga: i.price, 'Harga Beli': i.cost, Total: i.qty * i.price, Status: s.voided ? 'Batal' : 'Selesai' }))),
    'Log Stok': S.logs.map((l) => ({ Waktu: dmyHm(l.at), Barang: (S.products.find((p) => p.id === l.productId) || {}).name || l.productId, Perubahan: l.delta, Alasan: l.reason, Catatan: l.note, Oleh: l.by })),
  };
}

export const sqlText = (S) => {
  const stock = new Map(); for (const l of S.logs) stock.set(l.productId, (stock.get(l.productId) || 0) + l.delta);
  return buildSql({ products: S.products, suppliers: S.suppliers, sales: S.sales, logs: S.logs, stock });
};
export const jsonBlob = (obj) => new Blob([JSON.stringify(obj)], { type: 'application/json' });
