import assert from 'node:assert/strict';
import { rp, parseNum, hashPw, matchQuery, dailyRows, topProducts, analyze, shoppingList, ymd, DAY, compact } from '../src/lib/util.js';
import { mergeList, unionLogs, stockMap } from '../src/lib/merge.js';
import { buildSql } from '../src/lib/sql.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('ok -', name); };

t('format rupiah & parse', () => { assert.equal(rp(15000), 'Rp 15.000'); assert.equal(parseNum('Rp 1.250.000'), 1250000); assert.equal(parseNum(''), 0); assert.equal(compact(1500000), '1.5jt'); });
t('hash password', () => { assert.equal(hashPw('houseware'), hashPw('houseware')); assert.notEqual(hashPw('houseware'), hashPw('Houseware')); });
t('pencarian multi kata', () => { assert.ok(matchQuery('Panci Anti Lengket 24cm Hitam', 'panci hitam')); assert.ok(!matchQuery('Panci', 'wajan')); assert.ok(matchQuery('x', '')); });
const now = new Date(2026, 11, 1, 12).getTime();
const P = { id: 'p1', name: 'Panci', sellPrice: 100000, buyPrice: 60000, minStock: 5, unit: 'pcs' };
const sales = [
  { id: 's1', at: now - DAY, total: 190000, discount: 10000, items: [{ productId: 'p1', name: 'Panci', qty: 2, price: 100000, cost: 60000 }] },
  { id: 's2', at: now - 2 * DAY, total: 100000, discount: 0, voided: true, items: [{ productId: 'p1', name: 'Panci', qty: 1, price: 100000, cost: 60000 }] },
  { id: 's3', at: now, total: 100000, discount: 0, items: [{ productId: 'p1', name: 'Panci', qty: 1, price: 100000, cost: 60000 }] },
];
t('rekap harian (void diabaikan, laba dikurangi diskon)', () => {
  const r = dailyRows(sales, now - 5 * DAY, now + DAY);
  assert.equal(r.length, 2); assert.equal(r[0].omzet, 190000); assert.equal(r[0].profit, 80000 - 10000 + 0); assert.equal(r[0].items, 2);
});
t('produk terlaris', () => { const r = topProducts(sales, now - 7 * DAY, now + DAY); assert.equal(r[0].qty, 3); });
t('analisa barang', () => {
  const a = analyze(P, 3, sales, now);
  assert.equal(a.status, 'low'); assert.equal(a.q30, 3); assert.ok(a.suggest >= 1); assert.equal(a.margin, 40000); assert.ok(a.notes.length >= 2);
  assert.equal(analyze(P, 0, [], now).status, 'out');
});
t('daftar belanja', () => {
  const l = shoppingList([P, { id: 'p2', name: 'Gelas', minStock: 2 }, { id: 'p3', name: 'X', minStock: 1, deleted: true }], (id) => ({ p1: 3, p2: 10, p3: 0 })[id]);
  assert.equal(l.length, 1); assert.equal(l[0].buy, 7);
});
t('gabung: updatedAt terbaru menang', () => {
  const a = [{ id: '1', v: 'lokal', updatedAt: 10 }, { id: '2', v: 'a', updatedAt: 5 }];
  const b = [{ id: '1', v: 'remote', updatedAt: 20 }, { id: '2', v: 'lama', updatedAt: 1 }, { id: '3', v: 'baru', updatedAt: 1 }];
  const { list, changed } = mergeList(a, b);
  assert.equal(list.find((x) => x.id === '1').v, 'remote'); assert.equal(list.find((x) => x.id === '2').v, 'a'); assert.equal(changed.length, 2); assert.equal(list.length, 3);
});
t('log stok: union tanpa duplikat & stok konsisten dua perangkat', () => {
  const l1 = [{ id: 'a', productId: 'p', delta: 10 }, { id: 'b', productId: 'p', delta: -2 }];
  const l2 = [{ id: 'a', productId: 'p', delta: 10 }, { id: 'c', productId: 'p', delta: -3 }];
  const { list } = unionLogs(l1, l2); assert.equal(list.length, 3); assert.equal(stockMap(list).get('p'), 5);
});
t('seed SQL aman dari tanda kutip', () => {
  const sql = buildSql({ products: [{ id: 'p1', name: "Gelas 'Kaca'", code: '123', sellPrice: 5000, buyPrice: 3000, minStock: 2, updatedAt: 1 }], suppliers: [], sales: [], logs: [], stock: new Map([['p1', 7]]) });
  assert.ok(sql.includes("'Gelas ''Kaca'''")); assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS products')); assert.ok(/VALUES \('p1', '123', 'Gelas ''Kaca'''/.test(sql));
});
console.log(`\n${n} tes lulus`);
