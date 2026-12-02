import { useState } from 'preact/hooks';
import { FileText, FileSpreadsheet, MessageCircle, ClipboardList, Bell } from 'lucide-preact';
import { useStore, lowList, toast } from '../store.js';
import { rp, parseNum } from '../lib/util.js';
import { Empty } from '../ui.jsx';
import { pdfShopping, xlsxFile } from '../lib/exportData.js';
import { waUrl } from './suppliers.jsx';
import { testNotification } from '../lib/notify.js';

export default function Shopping() {
  const s = useStore();
  const base = lowList();
  const [qtys, setQtys] = useState({}), [off, setOff] = useState({});
  const items = base.filter((x) => !off[x.productId]).map((x) => ({ ...x, buy: qtys[x.productId] !== undefined ? qtys[x.productId] : x.buy }));
  const groups = new Map(); for (const it of items) { const k = it.supplierId || ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(it); }
  const total = items.reduce((a, i) => a + i.buy * i.cost, 0);
  const supOf = (id) => s.suppliers.find((x) => x.id === id && !x.deleted);
  const xl = () => xlsxFile('daftar-belanja.xlsx', { 'Daftar Belanja': items.map((i) => ({ Supplier: (supOf(i.supplierId) || {}).name || '', Barang: i.name, Kode: i.code, 'Stok Sekarang': i.stock, Minimum: i.min, 'Jumlah Beli': i.buy, Satuan: i.unit, 'Harga Beli': i.cost, 'Est. Biaya': i.buy * i.cost })) });
  const wa = (sid, arr) => {
    const sp = supOf(sid); const msg = `Halo${sp ? ' ' + sp.name : ''}, saya dari ${s.settings.storeName}. Mau pesan:\n` + arr.map((i) => `- ${i.name} × ${i.buy} ${i.unit}`).join('\n') + '\nTerima kasih.';
    window.open(waUrl(sp && sp.phone, msg), '_blank');
  };
  if (base.length === 0) return <div class="card"><Empty icon={ClipboardList} text="Semua stok aman. Tidak ada yang perlu dibeli 👍" /></div>;
  return (
    <div>
      <div class="card">
        <div class="kv" style="margin-top:0"><div><small>Barang perlu dibeli</small><b>{items.length}</b></div><div><small>Perkiraan biaya</small><b>{rp(total)}</b></div></div>
        <div class="btns" style="margin-top:14px"><button class="btn pri" onClick={() => pdfShopping(items, s.suppliers, s.settings)} disabled={!items.length}><FileText size={20} />Ekspor PDF</button><button class="btn soft" onClick={xl} disabled={!items.length}><FileSpreadsheet size={20} />Excel</button></div>
        <div class="hint" style="margin:10px 0 0">Jumlah beli bisa diubah. Hilangkan centang untuk barang yang tidak jadi dibeli. Pemberitahuan harian jam 08:00 mengikuti daftar ini.</div>
      </div>
      {[...groups.entries()].map(([sid, arr]) => (
        <div class="card" key={sid || 'none'}>
          <h2>{(supOf(sid) || {}).name || 'Belum ada supplier'}{supOf(sid) && supOf(sid).phone && <button class="btn sm soft" style="margin-left:auto" onClick={() => wa(sid, arr)}><MessageCircle size={18} />Kirim WA</button>}</h2>
          <div class="list" style="gap:8px">{arr.map((i) => (
            <div key={i.productId} class="item" style="box-shadow:none;border:1px solid var(--line);cursor:default">
              <input type="checkbox" checked onChange={() => setOff({ ...off, [i.productId]: true })} style="width:22px;height:22px" />
              <div class="grow"><div class="nm">{i.name}</div><div class="meta">sisa <b style={'color:' + (i.stock <= 0 ? 'var(--bad)' : 'var(--warn)')}>{i.stock}</b> • min {i.min} • {rp(i.buy * i.cost)}</div></div>
              <div style="width:96px"><input class="in" style="min-height:42px;text-align:center" inputMode="numeric" value={i.buy} onInput={(e) => setQtys({ ...qtys, [i.productId]: parseNum(e.target.value) })} /><div class="meta center">{i.unit}</div></div>
            </div>))}</div>
        </div>
      ))}
      {Object.keys(off).length > 0 && <button class="btn block" onClick={() => setOff({})}>Tampilkan lagi {Object.keys(off).length} barang yang dihilangkan</button>}
    </div>
  );
}
