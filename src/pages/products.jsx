import { useState } from 'preact/hooks';
import { Search, ScanLine, Plus, Package } from 'lucide-preact';
import { useStore, stockOf, prods, supName, go, S, findByCode } from '../store.js';
import { matchQuery, stockStatus, rp } from '../lib/util.js';
import { Thumb, StatusBadge, Empty } from '../ui.jsx';
import { ScanModal } from './scan.jsx';

const SORTS = [['name', 'Nama A–Z'], ['stockDesc', 'Stok terbanyak'], ['stockAsc', 'Stok tersedikit'], ['priceDesc', 'Harga tertinggi'], ['priceAsc', 'Harga terendah'], ['newest', 'Terbaru']];

export default function Products() {
  const s = useStore();
  const nav = S.nav; S.nav = null;
  const [q, setQ] = useState(''), [filter, setFilter] = useState((nav && nav.filter) || 'all'), [sort, setSort] = useState('name'), [cat, setCat] = useState('all'), [scan, setScan] = useState(false), [limit, setLimit] = useState(60);
  const all = prods().map((p) => ({ p, stock: stockOf(p.id), sup: supName(p.supplierId) }));
  const st = (x) => stockStatus(x.stock, x.p.minStock || 0);
  const cnt = { all: all.length, need: all.filter((x) => st(x) !== 'ok').length, out: all.filter((x) => st(x) === 'out').length, ok: all.filter((x) => st(x) === 'ok').length };
  const cats = [...new Set(all.map((x) => x.p.category).filter(Boolean))].sort();
  let list = all.filter((x) => (cat === 'all' || x.p.category === cat) && matchQuery(`${x.p.name} ${x.p.code} ${x.p.category} ${x.p.type} ${x.p.color} ${x.sup}`, q));
  if (filter === 'need') list = list.filter((x) => st(x) !== 'ok'); else if (filter === 'out') list = list.filter((x) => st(x) === 'out'); else if (filter === 'ok') list = list.filter((x) => st(x) === 'ok');
  const cmp = { name: (a, b) => a.p.name.localeCompare(b.p.name, 'id'), stockDesc: (a, b) => b.stock - a.stock, stockAsc: (a, b) => a.stock - b.stock, priceDesc: (a, b) => b.p.sellPrice - a.p.sellPrice, priceAsc: (a, b) => a.p.sellPrice - b.p.sellPrice, newest: (a, b) => b.p.updatedAt - a.p.updatedAt }[sort];
  list = [...list].sort(cmp);
  const onScan = (c) => { const p = findByCode(c); if (p) go('product/' + p.id); else setQ(c); };
  return (
    <div>
      <div class="inrow" style="margin-bottom:12px">
        <div class="search"><Search size={20} /><input class="in" placeholder="Cari nama, kode, warna, jenis, supplier…" value={q} onInput={(e) => { setQ(e.target.value); setLimit(60); }} /></div>
        <button class="btn icon soft" onClick={() => setScan(true)} aria-label="Scan"><ScanLine size={22} /></button>
        <button class="btn icon pri" onClick={() => go('product/new')} aria-label="Tambah"><Plus size={24} /></button>
      </div>
      <div class="chips">
        {[['all', 'Semua'], ['need', 'Perlu dibeli'], ['out', 'Habis'], ['ok', 'Aman']].map(([k, l]) => <button key={k} class={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{l} ({cnt[k]})</button>)}
      </div>
      {cats.length > 0 && <div class="chips">
        <button class={'chip' + (cat === 'all' ? ' on' : '')} onClick={() => setCat('all')}>Semua kategori</button>
        {cats.map((c) => <button key={c} class={'chip' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>)}
      </div>}
      <div class="inrow" style="margin-bottom:12px;align-items:center">
        <span class="muted sm" style="flex:1">{list.length} barang</span>
        <select class="in" style="flex:0 0 190px;min-height:42px" value={sort} onChange={(e) => setSort(e.target.value)}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      {list.length === 0 ? <div class="card"><Empty icon={Package} text={all.length ? 'Tidak ada barang yang cocok.' : 'Belum ada barang. Tekan tombol + untuk menambah.'} /></div> : (
        <div class="list">
          {list.slice(0, limit).map((x) => { const sx = st(x); return (
            <a key={x.p.id} class="item" href={'#/product/' + x.p.id}>
              <Thumb p={x.p} />
              <div class="grow">
                <div class="nm">{x.p.name}</div>
                <div class="meta">{[x.p.code, x.p.category, x.p.type, x.p.color].filter(Boolean).join(' • ')}</div>
                <div class="meta"><span class="price">{rp(x.p.sellPrice)}</span>{x.sup ? ` • ${x.sup}` : ''}</div>
              </div>
              <div class={'qty ' + sx}><b>{x.stock}</b><span class="sm muted">{x.p.unit}</span><div style="margin-top:4px"><StatusBadge status={sx} /></div></div>
            </a>); })}
          {list.length > limit && <button class="btn block" onClick={() => setLimit(limit + 60)}>Tampilkan lebih banyak</button>}
        </div>
      )}
      {scan && <ScanModal onCode={onScan} onClose={() => setScan(false)} />}
    </div>
  );
}
