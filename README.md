# WarungKU (Warung-Tan) — Aplikasi Stok Barang & Arus Kas Warung Sembako

Aplikasi web **offline-first** untuk membantu warung sembako mengelola **stok barang**, **uang masuk**, **pengeluaran**, dan **riwayat mutasi stok** secara praktis langsung di browser tanpa server maupun biaya hosting.

## Fitur Utama
- **Ringkasan (Dashboard):** Saldo kas saat ini, uang masuk & pengeluaran (hari ini dan bulan ini), nilai modal stok, peringatan stok menipis, serta grafik arus kas 7 hari terakhir (SVG inline).
- **Stok Barang:** Tambah/edit/hapus barang, kategori & satuan lengkap (termasuk jumlah desimal seperti `0,5 kg`), tombol penyesuaian cepat `+ / −`, **Restok/Kulakan** (opsional otomatis catat pengeluaran), dan **Jual** (opsional otomatis catat uang masuk).
- **Uang Masuk & Keluar (Buku Kas):** Pencatatan transaksi tunai & transfer/QRIS, filter bulan/tipe/pencarian, dan opsi menghubungkan transaksi langsung ke stok barang.
- **Laporan & Data:** Ringkasan arus kas per kategori, riwayat mutasi stok, cetak laporan, ekspor **CSV (ramah Excel)**, serta **Backup & Restore JSON**.

## Teknologi
- HTML5
- CSS3 (responsif desktop & mobile, print stylesheet)
- JavaScript (Vanilla ES6+)
- `localStorage` untuk penyimpanan lokal otomatis
- SVG inline (tanpa library / CDN eksternal)

## Cara Menjalankan
1. Unduh atau *clone* repository ini.
2. Buka `index.html` langsung di browser (Chrome/Edge), atau *deploy* sebagai web statis di **Vercel / GitHub Pages / Netlify**.

> **Catatan:** Data tersimpan di `localStorage` masing-masing perangkat/browser. Gunakan menu **Laporan & Data → Simpan Backup Lengkap (.json)** secara berkala untuk mengamankan data.
