-- =====================================================================
-- WarungKU (Warung-Tan) — Skema Database PostgreSQL untuk Supabase
-- Jalankan seluruh file ini di: Supabase Dashboard -> SQL Editor -> Run
-- =====================================================================

-- 1. Tabel Profil / Pengaturan Warung (1 akun = 1 warung)
CREATE TABLE IF NOT EXISTS public.stores (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  name TEXT NOT NULL DEFAULT 'Warung Saya',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Stok Barang
CREATE TABLE IF NOT EXISTS public.items (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  kode TEXT DEFAULT '',
  nama TEXT NOT NULL,
  kategori TEXT NOT NULL DEFAULT 'Lainnya',
  satuan TEXT NOT NULL DEFAULT 'pcs',
  harga_beli NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (harga_beli >= 0),
  harga_jual NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (harga_jual >= 0),
  stok NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (stok >= 0),
  min_stok NUMERIC(12,2) NOT NULL DEFAULT 5 CHECK (min_stok >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel Buku Kas (Uang Masuk & Pengeluaran)
CREATE TABLE IF NOT EXISTS public.cash_transactions (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  type TEXT NOT NULL CHECK (type IN ('masuk', 'keluar')),
  kategori TEXT NOT NULL,
  nominal NUMERIC(14,2) NOT NULL CHECK (nominal > 0),
  metode TEXT NOT NULL DEFAULT 'Tunai',
  keterangan TEXT NOT NULL,
  item_id TEXT REFERENCES public.items(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Tabel Riwayat Mutasi Stok
CREATE TABLE IF NOT EXISTS public.stock_mutations (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  item_id TEXT REFERENCES public.items(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  satuan TEXT NOT NULL DEFAULT 'pcs',
  type TEXT NOT NULL CHECK (type IN ('masuk', 'keluar')),
  qty NUMERIC(12,2) NOT NULL CHECK (qty > 0),
  after_qty NUMERIC(12,2) NOT NULL DEFAULT 0,
  note TEXT DEFAULT '-',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index untuk mempercepat filter per pengguna & tanggal
CREATE INDEX IF NOT EXISTS idx_items_user ON public.items(user_id);
CREATE INDEX IF NOT EXISTS idx_cash_user_date ON public.cash_transactions(user_id, tanggal DESC);
CREATE INDEX IF NOT EXISTS idx_mutations_user_date ON public.stock_mutations(user_id, created_at DESC);

-- Trigger otomatis memperbarui kolom updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_items_updated_at ON public.items;
CREATE TRIGGER trg_items_updated_at
  BEFORE UPDATE ON public.items
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_stores_updated_at ON public.stores;
CREATE TRIGGER trg_stores_updated_at
  BEFORE UPDATE ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- =====================================================================
-- Row Level Security (RLS) — Setiap user hanya bisa akses datanya sendiri
-- =====================================================================
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_mutations ENABLE ROW LEVEL SECURITY;

-- Policies: stores
DROP POLICY IF EXISTS "stores_owner_all" ON public.stores;
CREATE POLICY "stores_owner_all" ON public.stores
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Policies: items
DROP POLICY IF EXISTS "items_owner_all" ON public.items;
CREATE POLICY "items_owner_all" ON public.items
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Policies: cash_transactions
DROP POLICY IF EXISTS "cash_owner_all" ON public.cash_transactions;
CREATE POLICY "cash_owner_all" ON public.cash_transactions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Policies: stock_mutations
DROP POLICY IF EXISTS "mutations_owner_all" ON public.stock_mutations;
CREATE POLICY "mutations_owner_all" ON public.stock_mutations
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
