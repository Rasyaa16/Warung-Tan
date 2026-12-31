import { isAuthConfigured, isDbConfigured, getSql, sendJson } from "./_lib.js";

export default async function handler(req, res) {
  const dbConfigured = isDbConfigured();
  const authConfigured = isAuthConfigured();

  if (!dbConfigured) {
    return sendJson(res, 200, { configured: false, authConfigured: false, dbOk: false });
  }

  try {
    const sql = getSql();
    await sql`SELECT 1 AS ok`;
    return sendJson(res, 200, {
      configured: authConfigured,
      dbConfigured: true,
      authConfigured,
      dbOk: true,
    });
  } catch (err) {
    return sendJson(res, 500, {
      configured: false,
      dbConfigured: true,
      authConfigured,
      dbOk: false,
      error: err.message,
    });
  }
}
