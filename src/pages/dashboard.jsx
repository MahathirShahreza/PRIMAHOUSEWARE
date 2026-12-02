import { ShoppingCart, ScanLine, PackagePlus, Package, TriangleAlert, Boxes, Ban, ClipboardList, Sparkles } from 'lucide-preact';
import { useStore, stockOf, prods, lowList, go, toast, ask } from '../store.js';
import { rp, startOfDay, DAY, ymd, dailyRows, topProducts, shortDay, longDate, compact } from '../lib/util.js';
import { BarChart, Empty, Thumb } from '../ui.jsx';
import { loadDemo } from '../demo.js';

export default function Dashboard() {
  const s = useStore();
  const t = Date.now(), d0 = startOfDay(t), hr = new Date(t).getHours();
  const hi = hr < 11 ? "Selamat pagi" : hr < 15 ? "Selamat siang" : hr < 18 ? "Selamat sore" : "Selamat malam";
  const rows = dailyRows(s.sales, d0 - 6 * DAY, d0 + DAY);
  const series = [];
  for (let i = 6; i >= 0; i--) { const dt = d0 - i * DAY; const r = rows.find((x) => x.date === ymd(dt)); series.push({ label: shortDay(dt).replace(/\s/g, ' '), value: r ? r.omzet : 0, today: i === 0 }); }
  const today = rows.find((x) => x.date === ymd(t)) || { omzet: 0, trx: 0, items: 0, profit: 0 };
  const list = prods();
  const low = lowList(), out = low.filter((x) => x.stock <= 0).length;
  const worth = list.reduce((a, p) => a + Math.max(0, stockOf(p.id)) * (p.buyPrice || 0), 0);
  const retail = list.reduce((a, p) => a + Math.max(0, stockOf(p.id)) * (p.sellPrice || 0), 0);
  const units = list.reduce((a, p) => a + Math.max(0, stockOf(p.id)), 0);
  const top = topProducts(s.sales, d0 - 6 * DAY, d0 + DAY, 5);
  const demo = async () => { if (await ask('Isi data contoh?', 'Akan menambahkan 23 barang, 3 supplier, dan penjualan 14 hari terakhir untuk mencoba aplikasi. Bisa dihapus lewat Pengaturan.', 'Isi data contoh')) { const n = await loadDemo(); toast(`${n} barang contoh ditambahkan`); } };
  return (
    <div>
      <div class="hero">
        <small>{hi}, {s.user} • {longDate(t)}</small>
        <div class="big">{rp(today.omzet)}</div><small>Penjualan hari ini</small>
        <div class="row2"><span><b>{today.trx}</b> transaksi</span><span><b>{today.items}</b> barang terjual</span><span>Laba ± <b>{rp(today.profit)}</b></span></div>
      </div>
      <div class="btns" style="margin-bottom:14px">
        <button class="btn pri" onClick={() => go('pos')}><ShoppingCart size={20} />Kasir</button>
        <button class="btn soft" onClick={() => go('scan')}><ScanLine size={20} />Scan</button>
        <button class="btn" onClick={() => go('product/new')}><PackagePlus size={20} />Tambah</button>
      </div>
      <div class="grid g4" style="margin-bottom:14px">
        <button class="stat blue" onClick={() => go('products')}><span class="ic"><Package size={20} /></span><b>{list.length}</b><span>Jenis barang</span></button>
        <button class="stat warn" onClick={() => go('products', { filter: 'need' })}><span class="ic"><TriangleAlert size={20} /></span><b>{low.length}</b><span>Perlu dibeli</span></button>
        <button class="stat bad" onClick={() => go('products', { filter: 'out' })}><span class="ic"><Ban size={20} /></span><b>{out}</b><span>Stok habis</span></button>
        <button class="stat" onClick={() => go('products')}><span class="ic"><Boxes size={20} /></span><b>{compact(worth)}</b><span>Nilai stok (modal)</span></button>
      </div>
      {list.length === 0 && (
        <div class="card"><Empty icon={Sparkles} text="Belum ada barang. Mulai dengan menambah barang, atau coba dulu dengan data contoh.">
          <div class="btns" style="margin-top:14px"><button class="btn pri" onClick={() => go('product/new')}>Tambah barang</button><button class="btn" onClick={demo}>Isi data contoh</button></div>
        </Empty></div>
      )}
      <div class="cols">
        <div class="card"><h2>Penjualan 7 hari terakhir</h2><BarChart data={series} /></div>
        <div class="card">
          <h2>Stok menipis <span class="badge low">{low.length}</span></h2>
          {low.length === 0 ? <div class="muted">Semua stok aman 👍</div> : <div class="list">
            {low.slice(0, 6).map((x) => { const p = s.products.find((q) => q.id === x.productId); return (
              <a key={x.productId} class="item" href={'#/product/' + x.productId} style="box-shadow:none;border:1px solid var(--line)"><Thumb p={p} /><div class="grow"><div class="nm">{x.name}</div><div class="meta">minimum {x.min} {x.unit}</div></div><div class={'qty ' + (x.stock <= 0 ? 'out' : 'low')}><b>{x.stock}</b><span class="sm muted">{x.unit}</span></div></a>); })}
          </div>}
          {low.length > 0 && <button class="btn soft block" style="margin-top:12px" onClick={() => go('shopping')}><ClipboardList size={20} />Buat daftar belanja</button>}
        </div>
        <div class="card"><h2>Terlaris 7 hari</h2>
          {top.length === 0 ? <div class="muted">Belum ada penjualan.</div> : <table><tbody>{top.map((x, i) => <tr key={x.productId}><td style="width:28px" class="bold">{i + 1}</td><td>{x.name}</td><td class="r bold">{x.qty}×</td></tr>)}</tbody></table>}
        </div>
        <div class="card"><h2>Ringkasan stok</h2>
          <div class="kv" style="margin-top:0"><div><small>Total unit di rak</small><b>{units}</b></div><div><small>Nilai modal</small><b>{rp(worth)}</b></div><div><small>Nilai jual</small><b>{rp(retail)}</b></div><div><small>Potensi laba</small><b>{rp(retail - worth)}</b></div></div>
        </div>
      </div>
    </div>
  );
}
