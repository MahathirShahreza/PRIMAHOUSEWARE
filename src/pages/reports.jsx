import { useState } from 'preact/hooks';
import { FileText, FileSpreadsheet } from 'lucide-preact';
import { useStore, go } from '../store.js';
import { rp, dailyRows, topProducts, dmy, ymd, DAY } from '../lib/util.js';
import { Empty } from '../ui.jsx';
import { pdfReport, xlsxFile } from '../lib/exportData.js';

const MON = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export default function Reports() {
  const s = useStore();
  const n = new Date();
  const [ym, setYm] = useState(`${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`);
  const [y, m] = ym.split('-').map(Number);
  const a = new Date(y, m - 1, 1).getTime(), b = new Date(y, m, 1).getTime();
  const rows = dailyRows(s.sales, a, b);
  const sum = rows.reduce((t, r) => ({ trx: t.trx + r.trx, items: t.items + r.items, omzet: t.omzet + r.omzet, profit: t.profit + r.profit }), { trx: 0, items: 0, omzet: 0, profit: 0 });
  const top = topProducts(s.sales, a, b, 10);
  const methods = {}; for (const x of s.sales) if (!x.voided && x.at >= a && x.at < b) methods[x.method] = (methods[x.method] || 0) + x.total;
  const title = `Rekap Penjualan ${MON[m - 1]} ${y}`;
  const pdf = () => pdfReport({ title, sub: `${rows.length} hari ada penjualan`, rows, sum, top }, s.settings);
  const xl = () => xlsxFile(`rekap-penjualan-${ym}.xlsx`, {
    'Rekap Harian': rows.map((r) => ({ Tanggal: dmy(r.date + 'T00:00:00'), Transaksi: r.trx, 'Barang Terjual': r.items, Omzet: r.omzet, 'Laba Kotor': r.profit })),
    'Terlaris': top.map((t) => ({ Barang: t.name, Jumlah: t.qty, Omzet: t.omzet })),
  });
  return (
    <div>
      <div class="card">
        <div class="fld"><label>Bulan</label><input class="in" type="month" value={ym} onInput={(e) => e.target.value && setYm(e.target.value)} /></div>
        <div class="grid g4">
          <div class="stat"><span>Omzet</span><b>{rp(sum.omzet)}</b></div><div class="stat"><span>Laba kotor</span><b>{rp(sum.profit)}</b></div>
          <div class="stat"><span>Transaksi</span><b>{sum.trx}</b></div><div class="stat"><span>Barang terjual</span><b>{sum.items}</b></div>
        </div>
        <div class="btns" style="margin-top:14px"><button class="btn pri" onClick={pdf} disabled={!rows.length}><FileText size={20} />Ekspor PDF</button><button class="btn soft" onClick={xl} disabled={!rows.length}><FileSpreadsheet size={20} />Ekspor Excel</button></div>
      </div>
      <div class="card"><h2>Rekap harian</h2>
        {rows.length === 0 ? <Empty text="Belum ada penjualan di bulan ini." /> : <div class="scroll"><table>
          <thead><tr><th>Tanggal</th><th class="r">Trx</th><th class="r">Barang</th><th class="r">Omzet</th><th class="r">Laba</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.date} style="cursor:pointer" onClick={() => go('sales', { day: r.date })}><td>{dmy(r.date + 'T00:00:00')}</td><td class="r">{r.trx}</td><td class="r">{r.items}</td><td class="r bold">{rp(r.omzet)}</td><td class="r">{rp(r.profit)}</td></tr>)}</tbody>
          <tfoot><tr><td>Total</td><td class="r">{sum.trx}</td><td class="r">{sum.items}</td><td class="r">{rp(sum.omzet)}</td><td class="r">{rp(sum.profit)}</td></tr></tfoot>
        </table></div>}
        {rows.length > 0 && <div class="hint" style="margin-top:8px">Ketuk baris untuk melihat transaksi hari itu.</div>}
      </div>
      <div class="cols">
        <div class="card"><h2>Barang terlaris</h2>{top.length === 0 ? <div class="muted">-</div> : <table><tbody>{top.map((t, i) => <tr key={t.productId}><td style="width:26px" class="bold">{i + 1}</td><td>{t.name}</td><td class="r">{t.qty}×</td><td class="r bold">{rp(t.omzet)}</td></tr>)}</tbody></table>}</div>
        <div class="card"><h2>Metode pembayaran</h2>{Object.keys(methods).length === 0 ? <div class="muted">-</div> : <table><tbody>{Object.entries(methods).map(([k, v]) => <tr key={k}><td>{k}</td><td class="r bold">{rp(v)}</td></tr>)}</tbody></table>}</div>
      </div>
    </div>
  );
}
