# PRIMA HOUSEWARE — Kasir & Inventory

Satu kode untuk **aplikasi HP (APK)** dan **web/laptop**. Data tersimpan di perangkat (HP), dan bisa
disinkronkan ke laptop lewat Wi-Fi yang sama.

**Login awal:** username `prima` • password `houseware` (bisa diganti di Pengaturan > Akun admin).

## Fitur
- **Kasir:** cari/scan barang → keranjang → diskon (Rp/%) → Tunai/QRIS/Transfer/Debit → kembalian → **struk** (cetak / PDF 58 mm atau 80 mm).
- **Scan barcode** dengan kamera HP (EAN-13, UPC, Code128, QR, dll). Scanner Bluetooth/USB juga bisa (ketik di kolom cari).
- **Scan & Analisa:** scan kode → langsung tampil stok, harga, untung, terjual 7/30 hari, perkiraan stok habis, supplier, dan saran beli. Kode belum terdaftar → langsung tambah barang baru.
- **Barang:** nama, kode, **foto**, kategori, jenis/tipe, **warna**, satuan, harga beli/jual, stok minimum, **supplier**. Cari dari nama/kode/warna/jenis/supplier. Urutkan **stok terbanyak / tersedikit**, harga, terbaru. Filter Perlu dibeli / Habis / Aman.
- **Stok:** barang masuk, koreksi stok (opname), riwayat tiap perubahan. Stok turun otomatis saat jual, naik lagi jika transaksi dibatalkan.
- **Supplier:** data supplier + tombol WhatsApp.
- **Daftar belanja:** otomatis dari barang menipis, jumlah beli bisa diubah, dikelompokkan per supplier → **PDF / Excel** / kirim WA ke supplier.
- **Notifikasi jam 08:00 setiap hari** (APK): daftar barang yang stoknya menipis. Jam bisa diubah di Pengaturan.
- **Transaksi:** riwayat, filter tanggal, cetak ulang struk, batalkan transaksi.
- **Laporan:** rekap penjualan per hari/bulan (omzet, laba kotor, barang terlaris, metode bayar) → **PDF / Excel**.
- **Dashboard:** penjualan hari ini, grafik 7 hari, stok menipis, nilai stok.
- **Ekspor:** Excel semua data, backup JSON, **seed SQL** (MySQL/PostgreSQL/SQLite) untuk pindah ke database nanti. Impor barang dari Excel/CSV (ada template).

---
## A. Membuat APK (tanpa PC khusus, dibuild otomatis di GitHub)

1. Buat repository baru di GitHub (mis. `prima-pos`).
2. Ekstrak zip ini, lalu di folder hasil ekstrak (Windows, cmd):
   ```
   git init
   git add -A
   git commit -m "PRIMA HOUSEWARE kasir dan inventory"
   git branch -M main
   git remote add origin https://github.com/NAMA-ANDA/prima-pos.git
   git push -u origin main
   ```
   Pastikan folder `.github` ikut ter-push (`git ls-files` harus menampilkan `.github/workflows/build-apk.yml`).
3. Buka tab **Actions** → tunggu **Build APK** hijau (sekitar 8–12 menit pertama).
4. Buka **Releases** → download `PRIMA-HOUSEWARE.apk` → install di HP (izinkan "sumber tidak dikenal").
5. Buka aplikasi → login → izinkan **Kamera** dan **Notifikasi**. Untuk notifikasi tepat waktu, matikan penghematan baterai untuk aplikasi ini.

**Update aplikasi:** push lagi → ambil APK terbaru → install **menimpa** yang lama. Data tetap aman karena kunci tanda tangan dibuat tetap (`tools/debug.keystore`).
**Jangan uninstall** aplikasi tanpa **Backup** dulu — data ada di dalam aplikasi.

## B. Versi web (opsional)
- Settings repo > **Pages** > Source: **GitHub Actions**, lalu jalankan workflow **Deploy Web**. Alamatnya `https://NAMA-ANDA.github.io/prima-pos/`.
- Di HP, buka alamat itu di Chrome > menu > **Tambahkan ke layar utama** (bisa dipakai seperti aplikasi, kamera jalan karena HTTPS).
- Catatan: web tidak bisa mengirim notifikasi saat tertutup (hanya APK), dan data web terpisah dari data APK (pakai Backup/Pulihkan atau Sinkron untuk memindahkan).

## C. Sinkron HP ↔ laptop (Wi-Fi yang sama)
Di laptop (butuh Node.js 20+):
```
npm install
npm run build
npm run server
```
Server menampilkan alamat seperti `http://192.168.1.10:3000`.
- **Laptop:** buka alamat itu di browser → otomatis tersambung, tampil sama dengan HP (update tiap ±10 detik).
- **HP (APK):** Pengaturan > Sinkron ke laptop > isi alamat tadi > **Simpan & sambung**.
- Data server tersimpan di `server/data/db.json`. Jika Windows Firewall bertanya, izinkan **Private network**.
- Sinkron menggabungkan per catatan (yang lebih baru menang), dan stok dihitung dari **log stok** sehingga penjualan dari dua perangkat tidak saling menimpa.
- Web di GitHub Pages (https) **tidak bisa** menyambung ke server http di LAN (diblokir browser). Pakai alamat server atau APK.

## D. Pindah ke database nanti
- **Seed SQL:** Pengaturan > Seed SQL (atau `http://IP:3000/api/export/seed.sql`). Berisi tabel `suppliers, products, sales, sale_items, stock_logs` + data. Waktu disimpan sebagai epoch milidetik. Foto tidak ikut.
- **Express:** `server/index.js` sudah ada endpoint baca: `/api/products`, `/api/suppliers`, `/api/sales?from=&to=`, `/api/export/backup.json`. Untuk database sungguhan, ganti penyimpanan `db.json` di file itu dengan query ke MySQL/PostgreSQL; bentuk datanya sama dengan seed.

## E. Catatan jujur
- **Login** hanya pintu depan di perangkat (data lokal, tidak dienkripsi). Jangan serahkan HP yang sudah login.
- **Cetak struk:** di laptop memakai dialog cetak browser (kertas 58/80 mm). Di HP, struk dibuat sebagai **PDF** lalu dibagikan (WhatsApp/Drive/aplikasi printer seperti RawBT atau Mopria). Cetak langsung ke printer thermal Bluetooth belum termasuk.
- **Notifikasi 08:00** berisi daftar stok saat terakhir ada perubahan/aplikasi dibuka. Android bisa menunda alarm jika penghematan baterai agresif.
- APK ini bertipe **debug** (tanda tangan tetap, bisa dipasang langsung). Untuk Play Store perlu build release terpisah.
- Build APK di GitHub belum bisa saya jalankan sendiri; logika, tampilan web, ekspor, dan sinkron sudah diuji. Jika Actions gagal, kirim log langkah yang merah.

## Menjalankan di komputer (pengembangan)
```
npm install
npm run dev      # buka http://localhost:5173
npm test         # tes logika (stok, rekap, sinkron, SQL)
```
