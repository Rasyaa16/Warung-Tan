# WarungKU (Warung-Tan) — Aplikasi Stok Barang & Arus Kas Warung Sembako

Aplikasi web manajemen **stok barang**, **uang masuk**, **pengeluaran**, dan **riwayat mutasi stok** untuk warung sembako. Mendukung **2 mode penyimpanan**:
- **Mode Lokal (Offline):** jalan langsung di browser memakai `localStorage` tanpa server maupun konfigurasi.
- **Mode Cloud (Supabase PostgreSQL):** autentikasi Email/Password, database PostgreSQL dengan **Row Level Security (RLS)**, dan sinkronisasi otomatis antara komputer warung & HP.

## Fitur Utama
- **Ringkasan (Dashboard):** Saldo kas saat ini, uang masuk & pengeluaran (hari ini dan bulan ini), nilai modal stok, peringatan stok menipis, serta grafik arus kas 7 hari terakhir (SVG inline).
- **Stok Barang:** Tambah/edit/hapus barang, kategori & satuan lengkap (termasuk jumlah desimal seperti `0,5 kg`), tombol penyesuaian cepat `+ / −`, **Restok/Kulakan** (otomatis catat pengeluaran), dan **Jual** (otomatis catat uang masuk).
- **Uang Masuk & Keluar (Buku Kas):** Transaksi tunai & transfer/QRIS, filter bulan/tipe/pencarian, dan opsi menghubungkan transaksi langsung ke stok barang.
- **Laporan & Data:** Ringkasan arus kas per kategori, riwayat mutasi stok, cetak laporan, ekspor **CSV (ramah Excel)**, **Backup & Restore JSON**, serta tombol **Kirim Data Lokal ke Cloud**.
- **Backend Cloud (Opsional — Supabase):** Login/Daftar akun, data terisolasi per pengguna via RLS, tombol sinkronisasi manual & otomatis.

## Teknologi
- **Frontend:** HTML5, CSS3 (responsif desktop/mobile + print stylesheet), Vanilla JavaScript (ES6+), SVG inline
- **Backend / Database:** Supabase (**PostgreSQL**, **Auth**, **Row Level Security**)
- **Offline Fallback:** `localStorage`
- **Hosting:** Vercel (`vercel.json` sudah tersedia)

## Cara Mengaktifkan Backend Supabase (Gratis)
1. Buat akun & project baru di [supabase.com](https://supabase.com) (paket Free).
2. Buka **SQL Editor → New Query**, salin seluruh isi file **`supabase/schema.sql`**, lalu klik **Run**.
3. Buka **Project Settings → API**, salin **Project URL** dan **`anon public` key**.
   *(Jangan pernah memakai `service_role` key di frontend!)*
4. Tempel ke file **`supabase-config.js`**:
   ```js
   window.WARUNGKU_CONFIG = {
     SUPABASE_URL: "https://xxxxxxxx.supabase.co",
     SUPABASE_ANON_KEY: "eyJhbGciOi...",
   };
   ```
5. Commit & push ke GitHub → Vercel otomatis melakukan redeploy.
6. Buka aplikasi → klik **Login Cloud** di kiri bawah → **Daftar Baru** → login dengan email yang sama di komputer warung & HP!

## Struktur File
- `index.html` — Antarmuka aplikasi & modal autentikasi
- `style.css` — Styling responsif & cetak laporan
- `app.js` — Logika UI, stok, buku kas, ekspor CSV/JSON
- `supabase-config.js` — Konfigurasi URL & Anon Key Supabase
- `backend.js` — Adapter API & Auth Supabase (fallback otomatis ke `localStorage`)
- `supabase/schema.sql` — Skema PostgreSQL, trigger `updated_at`, index, dan RLS policies
- `vercel.json` — Konfigurasi deployment statis Vercel
