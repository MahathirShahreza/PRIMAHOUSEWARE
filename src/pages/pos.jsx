import { useState } from 'preact/hooks';
import { Search, ScanLine, Minus, Plus, Trash2, ShoppingCart, Printer, Share2, CircleCheck } from 'lucide-preact';
import { useStore, stockOf, prods, supName, cartAdd, cartSet, cartClear, checkout, findByCode, ask, toast, S } from '../store.js';
import { rp, matchQuery, num, parseNum, compact } from '../lib/util.js';
import { beep } from '../lib/platform.js';
import { Thumb, StatusBadge, Modal, Empty, MoneyInput, ReceiptView, printReceipt } from '../ui.jsx';
import { ScanModal } from './scan.jsx';
import { pdfReceipt } from '../lib/exportData.js';
import { stockStatus } from '../lib/util.js';

function CartPanel({ onPaid }) {
  const s = useStore();
  const lines = s.cart.map((c) => ({ c, p: s.products.find((x) => x.id === c.productId) })).filter((x) => x.p && !x.p.deleted);
  const subtotal = lines.reduce((a, x) => a + x.c.qty * (x.p.sellPrice || 0), 0);
  const [dtype, setDtype] = useState('rp'), [dval, setDval] = useState(0), [method, setMethod] = useState('Tunai'), [paid, setPaid] = useState(0);
  const discount = Math.min(subtotal, dtype === 'pct' ? Math.round((subtotal * Math.min(100, dval)) / 100) : dval);
  const total = subtotal - discount, change = paid - total;
  const quick = [...new Set([total, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000, Math.ceil(total / 100000) * 100000])].filter((v) => v >= total && v > 0).slice(0, 4);
  const can = lines.length > 0 && (method !== 'Tunai' || paid >= total);
  const pay = async () => {
    const over = lines.filter((x) => x.c.qty > stockOf(x.p.id));
    if (over.length && !(await ask('Stok tidak cukup', over.map((x) => `${x.p.name} (stok ${stockOf(x.p.id)})`).join(', ') + '. Tetap jual?', 'Tetap jual'))) return;
    const sale = await checkout({ discount, method, paid: method === 'Tunai' ? paid : total });
    setPaid(0); setDval(0); onPaid(sale);
  };
  if (lines.length === 0) return <Empty icon={ShoppingCart} text="Keranjang kosong. Scan barcode atau pilih barang." />;
  return (
    <div>
      <div class="list" style="gap:8px;margin-bottom:12px">
        {lines.map(({ c, p }) => (
          <div key={p.id} class="item" style="box-shadow:none;border:1px solid var(--line);cursor:default">
            <div class="grow"><div class="nm">{p.name}</div><div class="meta">{rp(p.sellPrice)} × {c.qty} = <b>{rp(p.sellPrice * c.qty)}</b></div>
              {c.qty > stockOf(p.id) && <div class="meta" style="color:var(--bad)">Stok tinggal {stockOf(p.id)}</div>}</div>
            <div class="stepper"><button onClick={() => cartSet(p.id, c.qty - 1)} aria-label="Kurang"><Minus size={18} /></button><b>{c.qty}</b><button onClick={() => cartAdd(p.id)} aria-label="Tambah"><Plus size={18} /></button></div>
          </div>
        ))}
      </div>
      <div class="total"><span>Subtotal</span><b>{rp(subtotal)}</b></div>
      <div class="inrow" style="margin:6px 0">
        <div class="seg" style="flex:0 0 108px"><button class={dtype === 'rp' ? 'on' : ''} onClick={() => setDtype('rp')}>Rp</button><button class={dtype === 'pct' ? 'on' : ''} onClick={() => setDtype('pct')}>%</button></div>
        <input class="in" inputMode="numeric" placeholder="Diskon" value={dval ? num(dval) : ''} onInput={(e) => setDval(parseNum(e.target.value))} />
      </div>
      {discount > 0 && <div class="total"><span>Diskon</span><b style="color:var(--bad)">-{rp(discount)}</b></div>}
      <div class="total big"><span>TOTAL</span><span>{rp(total)}</span></div>
      <div class="chips" style="padding-top:10px">{['Tunai', 'QRIS', 'Transfer', 'Debit'].map((m) => <button key={m} class={'chip' + (method === m ? ' on' : '')} onClick={() => setMethod(m)}>{m}</button>)}</div>
      {method === 'Tunai' && <>
        <MoneyInput value={paid} onChange={setPaid} placeholder="Uang diterima" />
        <div class="chips" style="padding-top:8px">{quick.map((v, i) => <button key={v} class="chip" onClick={() => setPaid(v)}>{i === 0 ? 'Uang pas' : compact(v)}</button>)}</div>
        <div class="total"><span>Kembalian</span><b style={'color:' + (change < 0 ? 'var(--bad)' : 'var(--ok)')}>{change < 0 ? 'kurang ' + rp(-change) : rp(change)}</b></div>
      </>}
      <div class="btns" style="margin-top:12px"><button class="btn" onClick={async () => { if (await ask('Kosongkan keranjang?', 'Semua barang di keranjang dihapus.', 'Kosongkan', true)) cartClear(); }}><Trash2 size={20} /></button>
        <button class="btn pri" style="flex:4" disabled={!can} onClick={pay}>Bayar {rp(total)}</button></div>
    </div>
  );
}

export default function Pos() {
  const s = useStore();
  const [q, setQ] = useState(''), [scan, setScan] = useState(false), [cartOpen, setCartOpen] = useState(false), [done, setDone] = useState(null), [limit, setLimit] = useState(50);
  const all = prods().map((p) => ({ p, stock: stockOf(p.id), sup: supName(p.supplierId) }));
  const list = all.filter((x) => matchQuery(`${x.p.name} ${x.p.code} ${x.p.category} ${x.p.type} ${x.p.color}`, q)).sort((a, b) => a.p.name.localeCompare(b.p.name, 'id'));
  const cartN = s.cart.reduce((a, c) => a + c.qty, 0);
  const cartTotal = s.cart.reduce((a, c) => { const p = s.products.find((x) => x.id === c.productId); return a + (p ? p.sellPrice * c.qty : 0); }, 0);
  const add = (p) => { cartAdd(p.id); beep(); };
  const onScan = (code) => { const p = findByCode(code); if (!p) return `Kode ${code} belum terdaftar`; cartAdd(p.id); return `✓ ${p.name}`; };
  const submitSearch = (e) => { e.preventDefault(); const p = findByCode(q); if (p) { add(p); setQ(''); } };
  const paid = (sale) => { setCartOpen(false); setDone(sale); };
  return (
    <div>
      <div class="pos">
        <div>
          <form class="inrow" style="margin-bottom:12px" onSubmit={submitSearch}>
            <div class="search"><Search size={20} /><input class="in" placeholder="Cari barang / scan kode…" value={q} onInput={(e) => { setQ(e.target.value); setLimit(50); }} /></div>
            <button type="button" class="btn icon pri" onClick={() => setScan(true)} aria-label="Scan"><ScanLine size={22} /></button>
          </form>
          {list.length === 0 ? <div class="card"><Empty text="Barang tidak ditemukan." /></div> : <div class="list">
            {list.slice(0, limit).map((x) => { const sx = stockStatus(x.stock, x.p.minStock || 0); return (
              <button key={x.p.id} class="item" onClick={() => add(x.p)}>
                <Thumb p={x.p} />
                <div class="grow"><div class="nm">{x.p.name}</div><div class="meta">{[x.p.color, x.p.type].filter(Boolean).join(' • ') || x.p.code}</div><div class="price">{rp(x.p.sellPrice)}</div></div>
                <div class={'qty ' + sx}><b>{x.stock}</b><span class="sm muted">{x.p.unit}</span></div>
                <span class="btn icon pri sm" style="pointer-events:none"><Plus size={20} /></span>
              </button>); })}
            {list.length > limit && <button class="btn block" onClick={() => setLimit(limit + 50)}>Tampilkan lebih banyak</button>}
          </div>}
        </div>
        <div class="cartpanel card"><h2><ShoppingCart size={22} />Keranjang {cartN > 0 && <span class="badge info">{cartN}</span>}</h2><CartPanel onPaid={paid} /></div>
      </div>
      {cartN > 0 && <button class="cartbar" onClick={() => setCartOpen(true)}><ShoppingCart size={24} /><span style="flex:1">{cartN} barang</span><b>{rp(cartTotal)}</b><span>Bayar ›</span></button>}
      {cartOpen && <Modal title="Keranjang" onClose={() => setCartOpen(false)}><CartPanel onPaid={paid} /></Modal>}
      {scan && <ScanModal continuous title="Scan untuk keranjang" onCode={onScan} onClose={() => setScan(false)} />}
      {done && (
        <Modal title="Pembayaran berhasil" onClose={() => setDone(null)}>
          <div class="center" style="color:var(--ok);margin-bottom:10px"><CircleCheck size={44} /></div>
          {done.method === 'Tunai' && done.change > 0 && <div class="hero" style="text-align:center;padding:14px"><small>Kembalian</small><div class="big" style="font-size:30px">{rp(done.change)}</div></div>}
          <ReceiptView sale={done} st={s.settings} />
          <div class="btns" style="margin-top:14px">
            <button class="btn pri" onClick={() => printReceipt(done, s.settings)}><Printer size={20} />Cetak struk</button>
            <button class="btn soft" onClick={() => pdfReceipt(done, s.settings)}><Share2 size={20} />Bagikan PDF</button>
          </div>
          <button class="btn block" style="margin-top:10px" onClick={() => setDone(null)}>Transaksi baru</button>
        </Modal>
      )}
    </div>
  );
}
