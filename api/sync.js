import { getSql, requireAuth, sendJson, parseBody, isAuthConfigured } from "./_lib.js";

function mapItem(row) {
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

function mapCash(row) {
  const dateStr = row.tanggal instanceof Date
    ? row.tanggal.toISOString().slice(0, 10)
    : String(row.tanggal || "").slice(0, 10);
  return {
    id: row.id,
    tanggal: dateStr,
    type: row.type,
    kategori: row.kategori,
    nominal: Number(row.nominal) || 0,
    metode: row.metode || "Tunai",
    keterangan: row.keterangan,
    itemId: row.item_id || null,
  };
}

function mapMutation(row) {
  const dateStr = row.tanggal instanceof Date
    ? row.tanggal.toISOString().slice(0, 10)
    : String(row.tanggal || "").slice(0, 10);
  return {
    id: row.id,
    tanggal: dateStr,
    itemId: row.item_id || null,
    itemName: row.item_name,
    satuan: row.satuan || "pcs",
    type: row.type,
    qty: Number(row.qty) || 0,
    after: Number(row.after_qty) || 0,
    note: row.note || "-",
  };
}

export default async function handler(req, res) {
  if (!isAuthConfigured()) {
    return sendJson(res, 500, {
      error: "DATABASE_URL atau AUTH_SECRET belum diset di Vercel.",
    });
  }

  const user = requireAuth(req, res);
  if (!user) return;
  const uid = user.id;

  try {
    const sql = getSql();

    // GET /api/sync -> Fetch seluruh data warung user ini
    if (req.method === "GET") {
      const [stores, items, cash, mutations] = await Promise.all([
        sql`SELECT name FROM public.stores WHERE user_id = ${uid} LIMIT 1`,
        sql`SELECT * FROM public.items WHERE user_id = ${uid} ORDER BY nama ASC`,
        sql`SELECT * FROM public.cash_transactions WHERE user_id = ${uid} ORDER BY tanggal DESC, created_at DESC`,
        sql`SELECT * FROM public.stock_mutations WHERE user_id = ${uid} ORDER BY created_at DESC LIMIT 200`,
      ]);

      return sendJson(res, 200, {
        storeName: stores[0]?.name || "Warung Saya",
        items: items.map(mapItem),
        cash: cash.map(mapCash),
        mutations: mutations.map(mapMutation),
      });
    }

    // POST /api/sync -> Mutasi data terautentikasi
    if (req.method === "POST") {
      const body = parseBody(req);
      const { action } = body;

      if (action === "saveStoreName") {
        const name = String(body.name || "Warung Saya").trim() || "Warung Saya";
        await sql`
          INSERT INTO public.stores (user_id, name)
          VALUES (${uid}, ${name})
          ON CONFLICT (user_id) DO UPDATE SET name = EXCLUDED.name, updated_at = NOW()
        `;
        return sendJson(res, 200, { ok: true });
      }

      if (action === "upsertItem") {
        const it = body.item;
        if (!it?.id || !it?.nama) return sendJson(res, 400, { error: "Data barang tidak lengkap." });
        await sql`
          INSERT INTO public.items (id, user_id, kode, nama, kategori, satuan, harga_beli, harga_jual, stok, min_stok)
          VALUES (
            ${it.id}, ${uid}, ${it.kode || ""}, ${it.nama},
            ${it.kategori || "Lainnya"}, ${it.satuan || "pcs"},
            ${Number(it.hargaBeli) || 0}, ${Number(it.hargaJual) || 0},
            ${Number(it.stok) || 0}, ${Number(it.minStok) || 0}
          )
          ON CONFLICT (id) DO UPDATE SET
            kode = EXCLUDED.kode,
            nama = EXCLUDED.nama,
            kategori = EXCLUDED.kategori,
            satuan = EXCLUDED.satuan,
            harga_beli = EXCLUDED.harga_beli,
            harga_jual = EXCLUDED.harga_jual,
            stok = EXCLUDED.stok,
            min_stok = EXCLUDED.min_stok,
            updated_at = NOW()
          WHERE public.items.user_id = ${uid}
        `;
        return sendJson(res, 200, { ok: true });
      }

      if (action === "deleteItem") {
        await sql`DELETE FROM public.items WHERE id = ${body.id} AND user_id = ${uid}`;
        return sendJson(res, 200, { ok: true });
      }

      if (action === "upsertCash") {
        const tx = body.tx;
        if (!tx?.id || !tx?.keterangan) return sendJson(res, 400, { error: "Data kas tidak lengkap." });
        await sql`
          INSERT INTO public.cash_transactions (id, user_id, tanggal, type, kategori, nominal, metode, keterangan, item_id)
          VALUES (
            ${tx.id}, ${uid}, ${tx.tanggal}, ${tx.type}, ${tx.kategori},
            ${Number(tx.nominal) || 0}, ${tx.metode || "Tunai"},
            ${tx.keterangan}, ${tx.itemId || null}
          )
          ON CONFLICT (id) DO UPDATE SET
            tanggal = EXCLUDED.tanggal,
            type = EXCLUDED.type,
            kategori = EXCLUDED.kategori,
            nominal = EXCLUDED.nominal,
            metode = EXCLUDED.metode,
            keterangan = EXCLUDED.keterangan,
            item_id = EXCLUDED.item_id
          WHERE public.cash_transactions.user_id = ${uid}
        `;
        return sendJson(res, 200, { ok: true });
      }

      if (action === "deleteCash") {
        await sql`DELETE FROM public.cash_transactions WHERE id = ${body.id} AND user_id = ${uid}`;
        return sendJson(res, 200, { ok: true });
      }

      if (action === "insertMutation") {
        const m = body.mut;
        if (!m?.id || !m?.itemName) return sendJson(res, 400, { error: "Data mutasi tidak lengkap." });
        await sql`
          INSERT INTO public.stock_mutations (id, user_id, tanggal, item_id, item_name, satuan, type, qty, after_qty, note)
          VALUES (
            ${m.id}, ${uid}, ${m.tanggal}, ${m.itemId || null},
            ${m.itemName}, ${m.satuan || "pcs"}, ${m.type},
            ${Number(m.qty) || 0}, ${Number(m.after) || 0}, ${m.note || "-"}
          )
          ON CONFLICT (id) DO NOTHING
        `;
        return sendJson(res, 200, { ok: true });
      }

      if (action === "replaceAllData") {
        const payload = body.payload || {};
        const storeName = String(payload.storeName || "Warung Saya").trim() || "Warung Saya";
        const items = Array.isArray(payload.items) ? payload.items : [];
        const cash = Array.isArray(payload.cash) ? payload.cash : [];
        const mutations = Array.isArray(payload.mutations) ? payload.mutations : [];
        const itemIdSet = new Set(items.map((i) => i.id));

        await sql`
          INSERT INTO public.stores (user_id, name)
          VALUES (${uid}, ${storeName})
          ON CONFLICT (user_id) DO UPDATE SET name = EXCLUDED.name, updated_at = NOW()
        `;
        await sql`DELETE FROM public.stock_mutations WHERE user_id = ${uid}`;
        await sql`DELETE FROM public.cash_transactions WHERE user_id = ${uid}`;
        await sql`DELETE FROM public.items WHERE user_id = ${uid}`;

        for (const it of items) {
          await sql`
            INSERT INTO public.items (id, user_id, kode, nama, kategori, satuan, harga_beli, harga_jual, stok, min_stok)
            VALUES (
              ${it.id}, ${uid}, ${it.kode || ""}, ${it.nama},
              ${it.kategori || "Lainnya"}, ${it.satuan || "pcs"},
              ${Number(it.hargaBeli) || 0}, ${Number(it.hargaJual) || 0},
              ${Number(it.stok) || 0}, ${Number(it.minStok) || 0}
            )
            ON CONFLICT (id) DO NOTHING
          `;
        }

        for (const tx of cash) {
          const safeItemId = tx.itemId && itemIdSet.has(tx.itemId) ? tx.itemId : null;
          await sql`
            INSERT INTO public.cash_transactions (id, user_id, tanggal, type, kategori, nominal, metode, keterangan, item_id)
            VALUES (
              ${tx.id}, ${uid}, ${tx.tanggal}, ${tx.type}, ${tx.kategori},
              ${Number(tx.nominal) || 0}, ${tx.metode || "Tunai"},
              ${tx.keterangan}, ${safeItemId}
            )
            ON CONFLICT (id) DO NOTHING
          `;
        }

        for (const m of mutations) {
          const safeItemId = m.itemId && itemIdSet.has(m.itemId) ? m.itemId : null;
          await sql`
            INSERT INTO public.stock_mutations (id, user_id, tanggal, item_id, item_name, satuan, type, qty, after_qty, note)
            VALUES (
              ${m.id}, ${uid}, ${m.tanggal}, ${safeItemId},
              ${m.itemName}, ${m.satuan || "pcs"}, ${m.type},
              ${Number(m.qty) || 0}, ${Number(m.after) || 0}, ${m.note || "-"}
            )
            ON CONFLICT (id) DO NOTHING
          `;
        }

        return sendJson(res, 200, { ok: true });
      }

      if (action === "clearAllData") {
        const storeName = String(body.storeName || "Warung Saya").trim() || "Warung Saya";
        await sql`DELETE FROM public.stock_mutations WHERE user_id = ${uid}`;
        await sql`DELETE FROM public.cash_transactions WHERE user_id = ${uid}`;
        await sql`DELETE FROM public.items WHERE user_id = ${uid}`;
        await sql`
          INSERT INTO public.stores (user_id, name)
          VALUES (${uid}, ${storeName})
          ON CONFLICT (user_id) DO UPDATE SET name = EXCLUDED.name, updated_at = NOW()
        `;
        return sendJson(res, 200, { ok: true });
      }

      return sendJson(res, 400, { error: "Aksi tidak dikenal." });
    }

    return sendJson(res, 405, { error: "Method not allowed" });
  } catch (err) {
    console.error("Sync API error:", err);
    return sendJson(res, 500, { error: err.message || "Gagal memproses database Neon." });
  }
}
