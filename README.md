# WarungKU (Warung-Tan) — Stok Barang & Arus Kas Warung Sembako

Aplikasi web full-stack untuk membantu warung sembako mengelola **stok barang**, **uang masuk**, **pengeluaran**, dan **riwayat mutasi stok**.

Mendukung **2 mode penyimpanan**:
- **Mode Cloud (Vercel Serverless + Neon PostgreSQL):** autentikasi email/password (scrypt hash + token HMAC-SHA256), database PostgreSQL serverless, dan sinkronisasi otomatis antar komputer warung & HP.
- **Mode Lokal (Offline):** jika dibuka lewat `file://` atau `DATABASE_URL` / `AUTH_SECRET` belum diset di Vercel, aplikasi otomatis menggunakan `localStorage`.

## Arsitektur & Teknologi
- **Frontend:** HTML5, CSS3 (responsif desktop/mobile + cetak laporan), Vanilla JavaScript (ES6+), SVG inline
- **Backend API:** Vercel Serverless Functions (`/api/health.js`, `/api/auth.js`, `/api/sync.js`)
- **Database:** **Neon Serverless PostgreSQL** (`@neondatabase/serverless`)
- **Keamanan:** Parameterized SQL queries, hashing password `crypto.scryptSync` + salt acak, verifikasi `timingSafeEqual`, signed token HMAC-SHA256
- **Hosting:** Vercel (`vercel.json` + `package.json`)

## Cara Menghubungkan Neon DB ke Vercel (Gratis)
1. Buka **[neon.tech](https://neon.tech)** → daftar/login → klik **Create Project** (beri nama misal `warung-tan`).
2. Di Neon Console, buka **SQL Editor** → salin seluruh isi file **[db/schema.sql](db/schema.sql)** → klik **Run**.
3. Di Neon Dashboard → klik **Connect** → salin **Connection string** (`postgresql://...`).
4. Buka **Vercel Dashboard → Project `warung-tan` → Settings → Environment Variables**, tambahkan **2 variabel**:
   - `DATABASE_URL` = *(paste connection string dari Neon DB)*
   - `AUTH_SECRET` = *(string acak panjang, minimal 32 karakter — misalnya kombinasi huruf & angka bebas yang sulit ditebak)*
5. Di Vercel → tab **Deployments** → klik menu `...` pada deployment terbaru → **Redeploy**.
6. Buka web `warung-tan.vercel.app` → klik **Login Cloud → Daftar Baru** di kiri bawah!

## Struktur File
- `index.html`, `style.css`, `app.js` — Antarmuka & logika aplikasi
- `backend.js` — Client adapter ke `/api/*` dengan fallback otomatis ke `localStorage`
- `api/_lib.js` — Koneksi Neon DB, hashing password (`scrypt`), dan token HMAC-SHA256
- `api/health.js` — Pengecekan koneksi database
- `api/auth.js` — Endpoint Register, Login, dan verifikasi sesi
- `api/sync.js` — Endpoint CRUD terautentikasi (`stores`, `items`, `cash_transactions`, `stock_mutations`)
- `db/schema.sql` — Skema PostgreSQL lengkap untuk Neon DB
- `package.json` & `vercel.json` — Konfigurasi dependency & Vercel
