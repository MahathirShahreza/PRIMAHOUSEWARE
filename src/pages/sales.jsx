import { useState } from 'preact/hooks';
import { Printer, Share2, Ban, Receipt as Rc, Search } from 'lucide-preact';
import { useStore, S, voidSale, ask, toast } from '../store.js';
import { rp, ymd, hm, startOfDay, DAY, longDate, matchQuery } from '../lib/util.js';
import { Modal, Empty, ReceiptView, printReceipt } from '../ui.jsx';
import { pdfReceipt } from '../lib/exportData.js';

export default function Sales() {
  const s = useStore();
  const nav = S.nav; S.nav = null;
  const d0 = startOfDay(Date.now());
  const [from, setFrom] = useState((nav && nav.day) || ymd(d0 - 6 * DAY)), [to, setTo] = useState((nav && nav.day) || ymd(d0)), [q, setQ] = useState(''), [sel, setSel] = useState(null);
  const f0 = new Date(from + 'T00:00:00').getTime(), t0 = new Date(to + 'T00:00:00').getTime() + DAY;
  const list = s.sales.filter((x) => x.at >= f0 && x.at < t0 && matchQuery(`${x.no} ${x.method} ${x.items.map((i) => i.name).join(' ')}`, q)).sort((a, b) => b.at - a.at);
  const ok = list.filter((x) => !x.voided);
  const groups = new Map(); for (const x of list) { const k = ymd(x.at); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); }
  const range = (a, b) => { setFrom(ymd(a)); setTo(ymd(b)); };
  const mo = new Date(); const monthStart = new Date(mo.getFullYear(), mo.getMonth(), 1).getTime();
  const sale = sel && s.sales.find((x) => x.id === sel);
  const doVoid = async () => { if (await ask('Batalkan transaksi?', `${sale.no} akan dibatalkan dan stok dikembalikan.`, 'Batalkan transaksi', true)) { await voidSale(sale.id); toast('Transaksi dibatalkan, stok dikembalikan'); } };
  return (
    <div>
      <div class="card">
        <div class="chips"><button class="chip" onClick={() => range(d0, d0)}>Hari ini</button><button class="chip" onClick={() => range(d0 - DAY, d0 - DAY)}>Kemarin</button><button class="chip" onClick={() => range(d0 - 6 * DAY, d0)}>7 hari</button><button class="chip" onClick={() => range(monthStart, d0)}>Bulan ini</button></div>
        <div class="two"><div class="fld"><label>Dari</label><input class="in" type="date" value={from} onInput={(e) => setFrom(e.target.value)} /></div><div class="fld"><label>Sampai</label><input class="in" type="date" value={to} onInput={(e) => setTo(e.target.value)} /></div></div>
        <div class="search"><Search size={20} /><input class="in" placeholder="Cari no. struk / nama barang / metode" value={q} onInput={(e) => setQ(e.target.value)} /></div>
        <div class="kv"><div><small>Transaksi</small><b>{ok.length}</b></div><div><small>Omzet</small><b>{rp(ok.reduce((a, x) => a + x.total, 0))}</b></div></div>
      </div>
      {list.length === 0 ? <div class="card"><Empty icon={Rc} text="Tidak ada transaksi pada rentang ini." /></div> :
        [...groups.entries()].map(([day, arr]) => (
          <div key={day}>
            <div class="bold" style="margin:14px 4px 8px;display:flex;justify-content:space-between"><span>{longDate(arr[0].at)}</span><span class="price">{rp(arr.filter((x) => !x.voided).reduce((a, x) => a + x.total, 0))}</span></div>
            <div class="list">{arr.map((x) => (
              <button key={x.id} class="item" onClick={() => setSel(x.id)} style={x.voided ? 'opacity:.55' : ''}>
                <div class="grow"><div class="nm">{x.no} {x.voided && <span class="badge out">Batal</span>}</div><div class="meta">{hm(x.at)} • {x.items.reduce((a, i) => a + i.qty, 0)} barang • <span class="badge gray">{x.method}</span></div><div class="meta">{x.items.map((i) => i.name).join(', ')}</div></div>
                <div class="price" style="font-size:17px">{rp(x.total)}</div>
              </button>))}</div>
          </div>))}
      {sale && (
        <Modal title="Detail transaksi" onClose={() => setSel(null)}>
          <ReceiptView sale={sale} st={s.settings} />
          <div class="btns" style="margin-top:14px"><button class="btn pri" onClick={() => printReceipt(sale, s.settings)}><Printer size={20} />Cetak</button><button class="btn soft" onClick={() => pdfReceipt(sale, s.settings)}><Share2 size={20} />PDF</button></div>
          {!sale.voided && <button class="btn danger block" style="margin-top:10px" onClick={doVoid}><Ban size={20} />Batalkan transaksi</button>}
        </Modal>
      )}
    </div>
  );
}
