import { useState } from 'preact/hooks';
import { ArrowLeft, Camera, Image as Img, ScanLine, Trash2, PackagePlus, ClipboardCheck, ShoppingCart, Wand2 } from 'lucide-preact';
import { useStore, S, saveProduct, deleteProduct, stockOf, toast, ask, go, cartAdd, prods } from '../store.js';
import { resizeImage } from '../lib/platform.js';
import { MoneyInput, Field, Thumb } from '../ui.jsx';
import { dmyHm } from '../lib/util.js';
import { Insight, StockSheet } from './insight.jsx';
import { ScanModal } from './scan.jsx';

export default function ProductPage({ id }) {
  const s = useStore();
  const isNew = id === 'new';
  const p0 = isNew ? null : s.products.find((x) => x.id === id && !x.deleted);
  const nav = S.nav; S.nav = null;
  const [f, setF] = useState(() => p0 ? { ...p0 } : { code: (nav && nav.code) || '', name: '', category: '', type: '', color: '', supplierId: '', unit: 'pcs', buyPrice: 0, sellPrice: 0, minStock: s.settings.defMin, note: '', photo: '' });
  const [init, setInit] = useState(''), [scan, setScan] = useState(false), [sheet, setSheet] = useState(null), [busy, setBusy] = useState(false);
  if (!isNew && !p0) return <div class="card">Barang tidak ditemukan. <a href="#/products">Kembali</a></div>;
  const set = (k) => (e) => setF({ ...f, [k]: e.target ? e.target.value : e });
  const opts = (k) => [...new Set(prods().map((p) => p[k]).filter(Boolean))].sort();
  const autoCode = () => { let c; do { c = 'PH' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0'); } while (prods().some((p) => p.code === c)); setF({ ...f, code: c }); };
  const pick = async (e) => { const file = e.target.files && e.target.files[0]; if (!file) return; try { setF({ ...f, photo: await resizeImage(file) }); } catch (er) { toast(er.message, 'err'); } e.target.value = ''; };
  const save = async () => {
    if (!f.name.trim()) return toast('Nama barang wajib diisi', 'err');
    const dup = f.code && prods().find((p) => p.id !== f.id && String(p.code).trim().toLowerCase() === f.code.trim().toLowerCase());
    if (dup) return toast(`Kode sudah dipakai: ${dup.name}`, 'err');
    setBusy(true);
    const rec = await saveProduct({ ...f, name: f.name.trim(), code: f.code.trim(), sellPrice: f.sellPrice || 0, buyPrice: f.buyPrice || 0, minStock: Number(f.minStock) || 0 }, Number(init) || 0);
    setBusy(false); toast('Barang tersimpan'); go(isNew ? 'products' : 'product/' + rec.id);
  };
  const del = async () => { if (await ask('Hapus barang?', `“${p0.name}” akan dihapus dari daftar. Riwayat penjualan tetap tersimpan.`, 'Hapus', true)) { await deleteProduct(p0.id); toast('Barang dihapus'); go('products'); } };
  const logs = p0 ? s.logs.filter((l) => l.productId === p0.id).sort((a, b) => b.at - a.at).slice(0, 15) : [];
  return (
    <div>
      <a class="btn sm" href="#/products" style="margin-bottom:12px"><ArrowLeft size={18} />Daftar barang</a>
      {p0 && <>
        <Insight p={p0} />
        <div class="btns" style="margin-bottom:14px">
          <button class="btn pri" onClick={() => setSheet('in')}><PackagePlus size={20} />Stok masuk</button>
          <button class="btn soft" onClick={() => setSheet('fix')}><ClipboardCheck size={20} />Koreksi stok</button>
          <button class="btn" onClick={() => { cartAdd(p0.id); toast('Masuk keranjang'); go('pos'); }}><ShoppingCart size={20} />Jual</button>
        </div>
      </>}
      <div class="card">
        <h2>{isNew ? 'Barang baru' : 'Ubah data barang'}</h2>
        <Thumb p={f} lg />
        <div class="btns" style="margin:10px 0 14px">
          <label class="btn soft"><Camera size={20} />Ambil foto<input type="file" accept="image/*" capture="environment" hidden onChange={pick} /></label>
          <label class="btn"><Img size={20} />Dari galeri<input type="file" accept="image/*" hidden onChange={pick} /></label>
          {f.photo && <button class="btn danger" onClick={() => setF({ ...f, photo: '' })}>Hapus foto</button>}
        </div>
        <Field label="Kode / barcode" hint="Scan barcode di kemasan. Kalau tidak ada, buat kode otomatis lalu tempel stiker.">
          <div class="inrow"><input class="in" inputMode="text" value={f.code} onInput={set('code')} placeholder="mis. 8991234567890" />
            <button class="btn icon soft" onClick={() => setScan(true)} aria-label="Scan"><ScanLine size={22} /></button>
            <button class="btn icon" onClick={autoCode} aria-label="Kode otomatis" title="Kode otomatis"><Wand2 size={20} /></button></div>
        </Field>
        <Field label="Nama barang *"><input class="in" value={f.name} onInput={set('name')} placeholder="mis. Panci Anti Lengket 24cm" /></Field>
        <div class="two">
          <Field label="Kategori"><input class="in" list="dl-cat" value={f.category} onInput={set('category')} placeholder="Dapur, Plastik…" /></Field>
          <Field label="Jenis / tipe"><input class="in" list="dl-type" value={f.type} onInput={set('type')} placeholder="Panci, Gelas…" /></Field>
        </div>
        <datalist id="dl-cat">{opts('category').map((x) => <option key={x} value={x} />)}</datalist>
        <datalist id="dl-type">{opts('type').map((x) => <option key={x} value={x} />)}</datalist>
        <datalist id="dl-color">{opts('color').map((x) => <option key={x} value={x} />)}</datalist>
        <div class="two">
          <Field label="Warna"><input class="in" list="dl-color" value={f.color} onInput={set('color')} placeholder="Hitam, Bening…" /></Field>
          <Field label="Satuan"><input class="in" value={f.unit} onInput={set('unit')} placeholder="pcs, set, pak" /></Field>
        </div>
        <div class="two">
          <Field label="Harga beli (modal)"><MoneyInput value={f.buyPrice} onChange={(v) => setF({ ...f, buyPrice: v })} /></Field>
          <Field label="Harga jual"><MoneyInput value={f.sellPrice} onChange={(v) => setF({ ...f, sellPrice: v })} /></Field>
        </div>
        <div class="two">
          <Field label="Stok minimum" hint="Di bawah angka ini = perlu dibeli"><input class="in" inputMode="numeric" value={f.minStock} onInput={(e) => setF({ ...f, minStock: e.target.value.replace(/[^\d]/g, '') })} /></Field>
          {isNew && <Field label="Stok awal"><input class="in" inputMode="numeric" value={init} onInput={(e) => setInit(e.target.value.replace(/[^\d]/g, ''))} placeholder="0" /></Field>}
        </div>
        <Field label="Supplier (diambil dari mana)">
          <select class="in" value={f.supplierId || ''} onChange={set('supplierId')}><option value="">— belum dipilih —</option>{s.suppliers.filter((x) => !x.deleted).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        </Field>
        <Field label="Catatan"><textarea class="in" value={f.note} onInput={set('note')} /></Field>
        <button class="btn pri block" disabled={busy} onClick={save}>Simpan barang</button>
        {p0 && <button class="btn danger block" style="margin-top:10px" onClick={del}><Trash2 size={20} />Hapus barang</button>}
      </div>
      {p0 && logs.length > 0 && <div class="card"><h2>Riwayat stok</h2>
        <table><tbody>{logs.map((l) => <tr key={l.id}><td>{dmyHm(l.at)}<div class="muted sm">{l.reason}{l.note ? ` • ${l.note}` : ''}</div></td><td class="r bold" style={'color:' + (l.delta < 0 ? 'var(--bad)' : 'var(--ok)')}>{l.delta > 0 ? '+' : ''}{l.delta}</td></tr>)}</tbody></table></div>}
      {scan && <ScanModal onCode={(c) => setF({ ...f, code: c })} onClose={() => setScan(false)} />}
      {sheet && p0 && <StockSheet p={p0} mode={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}
