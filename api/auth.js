import {
  getSql,
  hashPassword,
  verifyPassword,
  signToken,
  requireAuth,
  sendJson,
  parseBody,
  newId,
  isAuthConfigured,
} from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  if (!isAuthConfigured()) {
    return sendJson(res, 500, {
      error: "Pastikan DATABASE_URL dan AUTH_SECRET sudah diset di Vercel Environment Variables.",
    });
  }

  const body = parseBody(req);
  const action = String(body.action || "").trim();

  try {
    const sql = getSql();

    if (action === "me") {
      const user = requireAuth(req, res);
      if (!user) return;
      return sendJson(res, 200, { user });
    }

    if (action === "register") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (!email || !email.includes("@")) {
        return sendJson(res, 400, { error: "Alamat email tidak valid." });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { error: "Password minimal 6 karakter." });
      }

      const existing = await sql`SELECT id FROM public.users WHERE email = ${email} LIMIT 1`;
      if (existing.length > 0) {
        return sendJson(res, 409, { error: "Email sudah terdaftar. Silakan masuk (login)." });
      }

      const userId = newId("usr");
      const passwordHash = hashPassword(password);
      await sql`
        INSERT INTO public.users (id, email, password_hash)
        VALUES (${userId}, ${email}, ${passwordHash})
      `;
      await sql`
        INSERT INTO public.stores (user_id, name)
        VALUES (${userId}, ${"Warung Saya"})
        ON CONFLICT (user_id) DO NOTHING
      `;

      const user = { id: userId, email };
      const token = signToken(user);
      return sendJson(res, 201, { user, token });
    }

    if (action === "login") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (!email || !password) {
        return sendJson(res, 400, { error: "Email dan password wajib diisi." });
      }

      const rows = await sql`
        SELECT id, email, password_hash FROM public.users WHERE email = ${email} LIMIT 1
      `;
      if (rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
        return sendJson(res, 401, { error: "Email atau password salah." });
      }

      const user = { id: rows[0].id, email: rows[0].email };
      const token = signToken(user);
      return sendJson(res, 200, { user, token });
    }

    return sendJson(res, 400, { error: "Aksi auth tidak dikenal." });
  } catch (err) {
    console.error("Auth API error:", err);
    return sendJson(res, 500, { error: err.message || "Terjadi kesalahan server." });
  }
}
