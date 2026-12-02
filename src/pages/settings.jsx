import { useState } from 'preact/hooks';
import { Download, Upload, FileSpreadsheet, Database, Bell, RefreshCw, LogOut, Trash2, Sparkles, Store as StoreIc } from 'lucide-preact';
import { useStore, S, saveSettings, dev, setDev, syncNow, resetSyncCursor, snapshot, importSnapshot, wipeAll, bulkSaveProducts, lowList, toast, ask, logout, saveSupplier } from '../store.js';
import { hashPw, ymd, parseNum } from '../lib/util.js';
import { Field, MoneyInput } from '../ui.jsx';
import { xlsxFile, readSheet, fullWorkbook, sqlText, jsonBlob } from '../lib/exportData.js';
import { saveFile, isNative } from '../lib/platform.js';
import { testNotification, scheduleLowStock } from '../lib/notify.js';
import { loadDemo } from '../demo.js';

const Sec = ({ icon: I, title, children }) => <div class="card"><h2>{I && <I size={22} />}{title}</h2>{children}</div>;

export default function SettingsPage() {
  const s = useStore();
  const st = s.settings, d = dev();
  const [f, setF] = useState({ storeName: st.storeName, address: st.address, phone: st.phone, footer: st.footer, paper: st.paper, defMin: st.defMin });
  const [acc, setAcc] = useState({ user: st.adminUser, pw: '', pw2: '' });
  const [url, setUrl] = useState(d.syncUrl);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const saveStore = async () => { await saveSettings({ ...f, storeName: f.storeName.trim() || 'PRIMA HOUSEWARE', paper: Number(f.paper), defMin: Number(f.defMin) || 0 }); toast('Pengaturan toko tersimpan'); };
  const saveAcc = async () => {
    if (!acc.user.trim()) return toast('Username tidak boleh kosong', 'err');
    if (acc.pw && acc.pw.length < 4) return toast('Password minimal 4 karakter', 'err');
    if (acc.pw !== acc.pw2) return toast('Konfirmasi password tidak sama', 'err');
    await saveSettings({ adminUser: acc.user.trim().toLowerCase(), ...(acc.pw ? { adminHash: hashPw(acc.pw) } : {}) });
    setAcc({ ...acc, pw: '', pw2: '' }); toast('Akun admin diperbarui');
  };
  const setNotif = (p) => { setDev(p); scheduleLowStock(lowList(), { ...dev(), ...p }); };
  const time = `${String(d.notifyHour).padStart(2, '0')}:${String(d.notifyMin).padStart(2, '0')}`;
  const saveUrl = () => { setDev({ syncUrl: url.trim().replace(/\/+$/, ''), since: 0, lastPush: 0 }); if (url.trim()) { toast('Menyambung…'); syncNow(); } };

  const backup = () => saveFile(`backup-prima-${ymd(Date.now())}.json`, jsonBlob(snapshot())).then(() => toast('Backup dibuat'));
  const restore = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return;
    try {
      const o = JSON.parse(await file.text());
      const replace = await ask('Cara pulihkan data', 'Pilih "Ganti semua" untuk menghapus data sekarang lalu memakai isi backup. Pilih "Gabung" untuk menambahkan/menimpa yang lebih baru saja.', 'Ganti semua', true);
      await importSnapshot(o, replace); toast('Data dipulihkan');
    } catch (er) { toast(er.message || 'File tidak valid', 'err'); }
  };
  const importXlsx = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return;
    try {
      const rows = (await readSheet(file)).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [String(k).trim().toLowerCase(), v])));
      const g = (r, ...keys) => { for (const k of keys) if (r[k] !== undefined && r[k] !== '') return r[k]; return ''; };
      const list = [];
      for (const r of rows) {
        const name = String(g(r, 'nama', 'name', 'nama barang')).trim(); if (!name) continue;
        const code = String(g(r, 'kode', 'code', 'barcode')).trim();
        const old = code && S.products.find((p) => !p.deleted && String(p.code).trim() === code);
        const supN = String(g(r, 'supplier')).trim();
        let sup = supN && S.suppliers.find((x) => !x.deleted && x.name.toLowerCase() === supN.toLowerCase());
        if (supN && !sup) sup = await saveSupplier({ name: supN });
        list.push({ ...(old || { photo: '', note: '' }), code, name, category: String(g(r, 'kategori', 'category')), type: String(g(r, 'jenis', 'tipe', 'type')), color: String(g(r, 'warna', 'color')),
          unit: String(g(r, 'satuan', 'unit')) || 'pcs', buyPrice: parseNum(g(r, 'harga beli', 'beli', 'modal')), sellPrice: parseNum(g(r, 'harga jual', 'jual')), minStock: parseNum(g(r, 'stok minimum', 'minimum', 'min')) || st.defMin,
          supplierId: sup ? sup.id : (old && old.supplierId) || '', _init: old ? 0 : parseNum(g(r, 'stok', 'stock')) });
      }
      const n = await bulkSaveProducts(list); toast(`${n} barang diimpor`);
    } catch (er) { toast('Gagal impor: ' + (er.message || er), 'err'); }
  };
  const template = () => xlsxFile('template-impor-barang.xlsx', { Barang: [{ Kode: '8991234567890', Nama: 'Contoh Panci 24cm', Kategori: 'Dapur', Jenis: 'Panci', Warna: 'Hitam', Supplier: 'CV Contoh', Satuan: 'pcs', 'Harga Beli': 85000, 'Harga Jual': 119000, 'Stok Minimum': 5, Stok: 10 }] });
  const demo = async () => { if (await ask('Isi data contoh?', 'Menambahkan barang, supplier, dan penjualan contoh.', 'Isi')) toast(`${await loadDemo()} barang contoh ditambahkan`); };
  const wipe = async () => {
    if (!(await ask('Hapus SEMUA data?', 'Semua barang, supplier, transaksi, dan riwayat stok di perangkat ini akan dihapus. Buat backup dulu!', 'Lanjut', true))) return;
    if (await ask('Yakin?', 'Tindakan ini tidak bisa dibatalkan.', 'Ya, hapus semua', true)) { await wipeAll(); toast('Semua data dihapus'); }
  };
  const sy = s.sync;
  return (
    <div>
      <Sec icon={StoreIc} title="Data toko & struk">
        <Field label="Nama toko"><input class="in" value={f.storeName} onInput={set('storeName')} /></Field>
        <Field label="Alamat"><input class="in" value={f.address} onInput={set('address')} /></Field>
        <Field label="Telepon"><input class="in" value={f.phone} onInput={set('phone')} /></Field>
        <Field label="Pesan di bawah struk"><input class="in" value={f.footer} onInput={set('footer')} /></Field>
        <Field label="Lebar kertas struk"><div class="seg"><button class={+f.paper === 58 ? 'on' : ''} onClick={() => setF({ ...f, paper: 58 })}>58 mm</button><button class={+f.paper === 80 ? 'on' : ''} onClick={() => setF({ ...f, paper: 80 })}>80 mm</button></div></Field>
        <Field label="Stok minimum bawaan barang baru"><input class="in" inputMode="numeric" value={f.defMin} onInput={(e) => setF({ ...f, defMin: e.target.value.replace(/\D/g, '') })} /></Field>
        <button class="btn pri block" onClick={saveStore}>Simpan</button>
      </Sec>

      <Sec icon={Bell} title="Notifikasi stok menipis">
        <label class="inrow" style="align-items:center;margin-bottom:12px"><input type="checkbox" style="width:24px;height:24px" checked={d.notifyOn} onChange={(e) => setNotif({ notifyOn: e.target.checked })} /><span>Kirim pemberitahuan setiap hari</span></label>
        <Field label="Jam pemberitahuan"><input class="in" type="time" value={time} onInput={(e) => { const [hh, mm] = e.target.value.split(':').map(Number); if (!isNaN(hh)) setNotif({ notifyHour: hh, notifyMin: mm || 0 }); }} /></Field>
        <button class="btn soft block" onClick={() => testNotification(lowList()).then(() => toast('Notifikasi tes dikirim')).catch((e) => toast(e.message, 'err'))}>Tes notifikasi sekarang</button>
        <div class="hint" style="margin-top:10px">{isNative() ? 'Isi pemberitahuan diperbarui setiap ada transaksi atau perubahan stok. Buka aplikasi sesekali agar daftar tetap terbaru.' : 'Di web, pengingat hanya muncul saat halaman ini terbuka. Pasang aplikasi HP agar notifikasi tetap muncul jam 08:00.'}</div>
      </Sec>

      <Sec icon={RefreshCw} title="Sinkron ke laptop (satu Wi-Fi)">
        <div style="margin-bottom:10px"><span class={'dot ' + (d.syncUrl ? sy.state : '')} /> <b>{d.syncUrl ? (sy.state === 'ok' ? 'Tersambung' : sy.state === 'syncing' ? 'Menyinkronkan…' : sy.state === 'err' ? sy.msg : 'Menunggu') : 'Belum diatur'}</b>{sy.last ? <span class="muted sm"> • terakhir {new Date(sy.last).toLocaleTimeString('id-ID')}</span> : null}</div>
        <Field label="Alamat server" hint="Jalankan server di laptop (lihat README), lalu isi mis. http://192.168.1.10:3000"><input class="in" inputMode="url" autoCapitalize="none" value={url} onInput={(e) => setUrl(e.target.value)} placeholder="http://192.168.1.10:3000" /></Field>
        <label class="inrow" style="align-items:center;margin-bottom:12px"><input type="checkbox" style="width:24px;height:24px" checked={d.autoSync} onChange={(e) => setDev({ autoSync: e.target.checked })} /><span>Sinkron otomatis tiap 10 detik</span></label>
        <div class="btns"><button class="btn pri" onClick={saveUrl}>Simpan & sambung</button><button class="btn" onClick={() => { resetSyncCursor(); syncNow(); }}>Sinkron ulang penuh</button></div>
        {d.syncUrl && <button class="btn danger block" style="margin-top:10px" onClick={() => { setDev({ syncUrl: '' }); setUrl(''); }}>Putuskan sambungan</button>}
      </Sec>

      <Sec icon={Database} title="Backup, impor & ekspor">
        <div class="btns" style="margin-bottom:10px"><button class="btn pri" onClick={backup}><Download size={20} />Backup (JSON)</button>
          <label class="btn"><Upload size={20} />Pulihkan<input type="file" accept=".json,application/json" hidden onChange={restore} /></label></div>
        <div class="btns" style="margin-bottom:10px"><button class="btn soft" onClick={() => xlsxFile(`data-prima-${ymd(Date.now())}.xlsx`, fullWorkbook(S, (id) => S.stock.get(id) || 0))}><FileSpreadsheet size={20} />Semua data ke Excel</button>
          <button class="btn soft" onClick={() => saveFile(`seed-prima-${ymd(Date.now())}.sql`, new Blob([sqlText(S)], { type: 'text/plain' }))}><Database size={20} />Seed SQL</button></div>
        <div class="hint">Seed SQL berisi skema + data (MySQL/PostgreSQL/SQLite) untuk pindah ke database nanti. Backup JSON bisa dipulihkan di aplikasi ini.</div>
        <div class="btns" style="margin-top:10px"><label class="btn"><Upload size={20} />Impor barang dari Excel/CSV<input type="file" accept=".xlsx,.xls,.csv" hidden onChange={importXlsx} /></label><button class="btn" onClick={template}>Unduh template</button></div>
      </Sec>

      <Sec title="Akun admin">
        <Field label="Username"><input class="in" autoCapitalize="none" value={acc.user} onInput={(e) => setAcc({ ...acc, user: e.target.value })} /></Field>
        <Field label="Password baru" hint="Kosongkan jika tidak diganti"><input class="in" type="password" value={acc.pw} onInput={(e) => setAcc({ ...acc, pw: e.target.value })} /></Field>
        <Field label="Ulangi password baru"><input class="in" type="password" value={acc.pw2} onInput={(e) => setAcc({ ...acc, pw2: e.target.value })} /></Field>
        <button class="btn pri block" onClick={saveAcc}>Simpan akun</button>
        <div class="hint" style="margin-top:10px">Login ini hanya pengaman di perangkat (data tersimpan lokal), bukan enkripsi. Jangan serahkan HP yang sudah login ke orang lain.</div>
      </Sec>

      <Sec title="Lainnya">
        <div class="btns" style="margin-bottom:10px"><button class="btn" onClick={demo}><Sparkles size={20} />Isi data contoh</button><button class="btn danger" onClick={wipe}><Trash2 size={20} />Hapus semua data</button></div>
        <button class="btn block" onClick={logout}><LogOut size={20} />Keluar</button>
        <div class="hint" style="margin-top:12px">PRIMA HOUSEWARE Kasir & Inventory v1.0 • {isNative() ? 'Aplikasi HP' : 'Versi web'} • data tersimpan di perangkat ini.</div>
      </Sec>
    </div>
  );
}
