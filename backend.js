/* =====================================================================
   WarungKU Backend Adapter (Supabase PostgreSQL + Auth + RLS)
   - Jika SUPABASE_URL & SUPABASE_ANON_KEY kosong (atau offline/CDN gagal),
     aplikasi otomatis berjalan dalam Mode Lokal (localStorage).
   ===================================================================== */
(() => {
  "use strict";

  const cfg = window.WARUNGKU_CONFIG || {};
  const url = String(cfg.SUPABASE_URL || "").trim();
  const key = String(cfg.SUPABASE_ANON_KEY || "").trim();
  const hasSDK = Boolean(window.supabase && typeof window.supabase.createClient === "function");
  const isConfigured = Boolean(url && key && hasSDK);

  const client = isConfigured ? window.supabase.createClient(url, key) : null;
  let currentUser = null;

  // ---------- Mapper snake_case <-> camelCase ----------
  function itemFromDb(row) {
    return {
      id: row.id,
      kode: row.kode || "",
      nama: row.nama,
      kategori: row.kategori || "Lainnya",
      satuan: row.satuan || "pcs",
      hargaBeli: Number(row.harga_beli) || 0,
      hargaJual: Number(row.harga_jual) || 0,
      stok: Number(row.stok) || 0,
      minStok: Number(row.min_stok) || 0,
    };
  }

  function itemToDb(it, userId) {
    return {
      id: it.id,
      user_id: userId,
      kode: it.kode || "",
      nama: it.nama,
      kategori: it.kategori || "Lainnya",
      satuan: it.satuan || "pcs",
      harga_beli: Number(it.hargaBeli) || 0,
      harga_jual: Number(it.hargaJual) || 0,
      stok: Number(it.stok) || 0,
      min_stok: Number(it.minStok) || 0,
    };
  }

  function cashFromDb(row) {
    return {
      id: row.id,
      tanggal: row.tanggal,
      type: row.type,
      kategori: row.kategori,
      nominal: Number(row.nominal) || 0,
      metode: row.metode || "Tunai",
      keterangan: row.keterangan,
      itemId: row.item_id || null,
    };
  }

  function cashToDb(tx, userId) {
    return {
      id: tx.id,
      user_id: userId,
      tanggal: tx.tanggal,
      type: tx.type,
      kategori: tx.kategori,
      nominal: Number(tx.nominal) || 0,
      metode: tx.metode || "Tunai",
      keterangan: tx.keterangan,
      item_id: tx.itemId || null,
    };
  }

  function mutationFromDb(row) {
    return {
      id: row.id,
      tanggal: row.tanggal,
      itemId: row.item_id || null,
      itemName: row.item_name,
      satuan: row.satuan || "pcs",
      type: row.type,
      qty: Number(row.qty) || 0,
      after: Number(row.after_qty) || 0,
      note: row.note || "-",
    };
  }

  function mutationToDb(m, userId) {
    return {
      id: m.id,
      user_id: userId,
      tanggal: m.tanggal,
      item_id: m.itemId || null,
      item_name: m.itemName,
      satuan: m.satuan || "pcs",
      type: m.type,
      qty: Number(m.qty) || 0,
      after_qty: Number(m.after) || 0,
      note: m.note || "-",
    };
  }

  function ensureCloud() {
    if (!client || !currentUser) return null;
    return currentUser.id;
  }

  window.WarungBackend = {
    isConfigured,
    isSignedIn: () => Boolean(client && currentUser),
    getUser: () => currentUser,

    async initSession(onAuthChange) {
      if (!client) return null;
      const { data } = await client.auth.getSession();
      currentUser = data?.session?.user || null;

      client.auth.onAuthStateChange((_event, session) => {
        currentUser = session?.user || null;
        if (typeof onAuthChange === "function") onAuthChange(currentUser);
      });
      return currentUser;
    },

    async signIn(email, password) {
      if (!client) throw new Error("Supabase belum dikonfigurasi");
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      currentUser = data.user;
      return data.user;
    },

    async signUp(email, password) {
      if (!client) throw new Error("Supabase belum dikonfigurasi");
      const { data, error } = await client.auth.signUp({ email, password });
      if (error) throw error;
      currentUser = data.session ? data.user : null;
      return data;
    },

    async signOut() {
      if (!client) return;
      await client.auth.signOut();
      currentUser = null;
    },

    async fetchAll() {
      const uid = ensureCloud();
      if (!uid) return null;

      const [storeRes, itemsRes, cashRes, mutRes] = await Promise.all([
        client.from("stores").select("name").eq("user_id", uid).maybeSingle(),
        client.from("items").select("*").eq("user_id", uid).order("nama", { ascending: true }),
        client.from("cash_transactions").select("*").eq("user_id", uid).order("tanggal", { ascending: false }).order("created_at", { ascending: false }),
        client.from("stock_mutations").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(200),
      ]);

      if (itemsRes.error) throw itemsRes.error;
      if (cashRes.error) throw cashRes.error;
      if (mutRes.error) throw mutRes.error;

      return {
        storeName: storeRes.data?.name || "Warung Saya",
        items: (itemsRes.data || []).map(itemFromDb),
        cash: (cashRes.data || []).map(cashFromDb),
        mutations: (mutRes.data || []).map(mutationFromDb),
      };
    },

    async saveStoreName(name) {
      const uid = ensureCloud();
      if (!uid) return;
      const { error } = await client.from("stores").upsert({ user_id: uid, name });
      if (error) throw error;
    },

    async upsertItem(item) {
      const uid = ensureCloud();
      if (!uid) return;
      const { error } = await client.from("items").upsert(itemToDb(item, uid));
      if (error) throw error;
    },

    async deleteItem(id) {
      const uid = ensureCloud();
      if (!uid) return;
      const { error } = await client.from("items").delete().eq("id", id).eq("user_id", uid);
      if (error) throw error;
    },

    async upsertCash(tx) {
      const uid = ensureCloud();
      if (!uid) return;
      const { error } = await client.from("cash_transactions").upsert(cashToDb(tx, uid));
      if (error) throw error;
    },

    async deleteCash(id) {
      const uid = ensureCloud();
      if (!uid) return;
      const { error } = await client.from("cash_transactions").delete().eq("id", id).eq("user_id", uid);
      if (error) throw error;
    },

    async insertMutation(mut) {
      const uid = ensureCloud();
      if (!uid) return;
      const { error } = await client.from("stock_mutations").insert(mutationToDb(mut, uid));
      if (error) throw error;
    },

    async replaceAllData(payload) {
      const uid = ensureCloud();
      if (!uid) return;

      await client.from("stores").upsert({ user_id: uid, name: payload.storeName || "Warung Saya" });

      // Hapus data lama user ini (urutkan child -> parent)
      await client.from("stock_mutations").delete().eq("user_id", uid);
      await client.from("cash_transactions").delete().eq("user_id", uid);
      await client.from("items").delete().eq("user_id", uid);

      if (payload.items?.length) {
        const { error } = await client.from("items").upsert(payload.items.map((it) => itemToDb(it, uid)));
        if (error) throw error;
      }
      if (payload.cash?.length) {
        const { error } = await client.from("cash_transactions").upsert(payload.cash.map((tx) => cashToDb(tx, uid)));
        if (error) throw error;
      }
      if (payload.mutations?.length) {
        const itemIds = new Set((payload.items || []).map((i) => i.id));
        const safeMuts = payload.mutations.map((m) => ({
          ...mutationToDb(m, uid),
          item_id: m.itemId && itemIds.has(m.itemId) ? m.itemId : null,
        }));
        const { error } = await client.from("stock_mutations").insert(safeMuts);
        if (error) throw error;
      }
    },

    async clearAllData(storeName) {
      const uid = ensureCloud();
      if (!uid) return;
      await client.from("stock_mutations").delete().eq("user_id", uid);
      await client.from("cash_transactions").delete().eq("user_id", uid);
      await client.from("items").delete().eq("user_id", uid);
      await client.from("stores").upsert({ user_id: uid, name: storeName || "Warung Saya" });
    },
  };
})();
