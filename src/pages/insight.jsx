import { useState } from 'preact/hooks';
import { useStore, stockOf, supName, restock, setStock, toast } from '../store.js';
import { analyze, rp, parseNum, dmy } from '../lib/util.js';
import { Thumb, StatusBadge, Modal, Field, MoneyInput } from '../ui.jsx';

// Kartu analisa langsung dari kode barcode / nama barang.
export function Insight({ p }) {
  const s = useStore();
  const stock = stockOf(p.id), a = analyze(p, stock, s.sales);
  const lastIn = [...s.logs].filter((l) => l.productId === p.id && l.reason === 'barang masuk').sort((x, y) => y.at - x.at)[0];
  return (
    <div class="card">
      <div style="display:flex;gap:12px;align-items:center">
        <Thumb p={p} />
        <div class="grow">
          <div class="nm">{p.name}</div>
          <div class="meta">{[p.code, p.category, p.type, p.color].filter(Boolean).join(' • ')}</div>
          <div style="margin-top:6px"><StatusBadge status={a.status} /></div>
        </div>
        <div class={'qty ' + a.status}><b>{stock}</b><span class="sm muted">{p.unit}</span></div>
      </div>
      <div class="kv">
        <div><small>Harga jual</small><b>{rp(p.sellPrice)}</b></div>
        <div><small>Harga beli</small><b>{rp(p.buyPrice)}</b></div>
        <div><small>Untung per {p.unit || 'pcs'}</small><b>{rp(a.margin)} ({Math.round(a.marginPct)}%)</b></div>
        <div><small>Stok minimum</small><b>{p.minStock || 0}</b></div>
        <div><small>Terjual 7 hari / 30 hari</small><b>{a.q7} / {a.q30}</b></div>
        <div><small>Perkiraan stok habis</small><b>{a.daysLeft === null ? '-' : a.daysLeft < 1 ? 'hari ini' : `±${Math.floor(a.daysLeft)} hari`}</b></div>
        <div><small>Supplier</small><b>{supName(p.supplierId) || '-'}</b></div>
        <div><small>Terakhir barang masuk</small><b>{lastIn ? dmy(lastIn.at) : '-'}</b></div>
      </div>
      {a.notes.length > 0 && <div class="insights">{a.notes.map((n, i) => <div key={i}>{n}</div>)}</div>}
    </div>
  );
}

export function StockSheet({ p, mode, onClose }) {
  const s = useStore();
  const cur = stockOf(p.id);
  const [qty, setQty] = useState(mode === 'fix' ? String(cur) : '');
  const [buy, setBuy] = useState(p.buyPrice || 0);
  const [sup, setSup] = useState(p.supplierId || '');
  const [note, setNote] = useState('');
  const save = async () => {
    if (qty === '') return toast('Isi jumlahnya dulu', 'err');
    const n = parseNum(qty);
    if (mode === 'in') {
      if (n <= 0) return toast('Jumlah masuk harus lebih dari 0', 'err');
      await restock(p.id, n, { buyPrice: buy, supplierId: sup, note }); toast(`+${n} ${p.unit} stok masuk`);
    } else { await setStock(p.id, n, note); toast('Stok sudah dikoreksi'); }
    onClose();
  };
  return (
    <Modal title={mode === 'in' ? 'Barang masuk' : 'Koreksi stok'} onClose={onClose}>
      <div class="muted" style="margin-bottom:12px"><b>{p.name}</b> — stok sekarang <b>{cur} {p.unit}</b></div>
      <Field label={mode === 'in' ? 'Jumlah masuk' : 'Jumlah stok sebenarnya (hasil hitung)'}>
        <input class="in" inputMode="numeric" autoFocus value={qty} onInput={(e) => setQty(e.target.value.replace(/[^\d]/g, ''))} />
      </Field>
      {mode === 'in' && <>
        <Field label="Harga beli per satuan"><MoneyInput value={buy} onChange={setBuy} /></Field>
        <Field label="Dibeli dari supplier">
          <select class="in" value={sup} onChange={(e) => setSup(e.target.value)}>
            <option value="">— pilih —</option>{s.suppliers.filter((x) => !x.deleted).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </Field>
      </>}
      <Field label="Catatan (opsional)"><input class="in" value={note} onInput={(e) => setNote(e.target.value)} placeholder={mode === 'in' ? 'mis. nota #123' : 'mis. stok opname'} /></Field>
      <button class="btn pri block" onClick={save}>Simpan</button>
    </Modal>
  );
}
