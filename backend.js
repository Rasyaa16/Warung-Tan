/* =====================================================================
   WarungKU Backend Adapter — Vercel Serverless API + Neon PostgreSQL
   - Saat dibuka lokal (file://) atau DATABASE_URL / AUTH_SECRET belum diset
     di Vercel, aplikasi otomatis berjalan dalam Mode Lokal (localStorage).
   ===================================================================== */
(() => {
  "use strict";

  const TOKEN_KEY = "warungku_auth_token";
  const isHttp = location.protocol === "http:" || location.protocol === "https:";

  let isConfigured = false;
  let currentUser = null;
  let authToken = "";

  try {
    authToken = localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    authToken = "";
  }

  function saveToken(token) {
    authToken = token || "";
    try {
      if (authToken) localStorage.setItem(TOKEN_KEY, authToken);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {}
  }

  async function apiRequest(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request gagal (${res.status})`);
    }
    return data;
  }

  window.WarungBackend = {
    get isConfigured() {
      return isConfigured;
    },
    isSignedIn: () => Boolean(isConfigured && currentUser && authToken),
    getUser: () => currentUser,

    async initSession(onAuthChange) {
      if (!isHttp) {
        isConfigured = false;
        currentUser = null;
        return null;
      }

      try {
        const health = await apiRequest("/api/health", { method: "GET" });
        isConfigured = Boolean(health.configured);
      } catch {
        isConfigured = false;
        currentUser = null;
        return null;
      }

      if (!isConfigured || !authToken) {
        currentUser = null;
        if (typeof onAuthChange === "function") onAuthChange(null);
        return null;
      }

      try {
        const data = await apiRequest("/api/auth", {
          method: "POST",
          body: JSON.stringify({ action: "me" }),
        });
        currentUser = data.user || null;
      } catch {
        saveToken("");
        currentUser = null;
      }

      if (typeof onAuthChange === "function") onAuthChange(currentUser);
      return currentUser;
    },

    async signIn(email, password) {
      const data = await apiRequest("/api/auth", {
        method: "POST",
        body: JSON.stringify({ action: "login", email, password }),
      });
      saveToken(data.token);
      currentUser = data.user;
      return data.user;
    },

    async signUp(email, password) {
      const data = await apiRequest("/api/auth", {
        method: "POST",
        body: JSON.stringify({ action: "register", email, password }),
      });
      saveToken(data.token);
      currentUser = data.user;
      return { user: data.user, session: Boolean(data.token) };
    },

    async signOut() {
      saveToken("");
      currentUser = null;
    },

    async fetchAll() {
      if (!this.isSignedIn()) return null;
      return apiRequest("/api/sync", { method: "GET" });
    },

    async saveStoreName(name) {
      if (!this.isSignedIn()) return;
      await apiRequest("/api/sync", {
        method: "POST",
        body: JSON.stringify({ action: "saveStoreName", name }),
      });
    },

    async upsertItem(item) {
      if (!this.isSignedIn()) return;
      await apiRequest("/api/sync", {
        method: "POST",
        body: JSON.stringify({ action: "upsertItem", item }),
      });
    },

    async deleteItem(id) {
      if (!this.isSignedIn()) return;
      await apiRequest("/api/sync", {
        method: "POST",
        body: JSON.stringify({ action: "deleteItem", id }),
      });
    },

    async upsertCash(tx) {
      if (!this.isSignedIn()) return;
      await apiRequest("/api/sync", {
        method: "POST",
        body: JSON.stringify({ action: "upsertCash", tx }),
      });
    },

    async deleteCash(id) {
      if (!this.isSignedIn()) return;
      await apiRequest("/api/sync", {
        method: "POST",
        body: JSON.stringify({ action: "deleteCash", id }),
      });
    },

    async insertMutation(mut) {
      if (!this.isSignedIn()) return;
      await apiRequest("/api/sync", {
        method: "POST",
        body: JSON.stringify({ action: "insertMutation", mut }),
      });
    },

    async replaceAllData(payload) {
      if (!this.isSignedIn()) return;
      await apiRequest("/api/sync", {
        method: "POST",
        body: JSON.stringify({ action: "replaceAllData", payload }),
      });
    },

    async clearAllData(storeName) {
      if (!this.isSignedIn()) return;
      await apiRequest("/api/sync", {
        method: "POST",
        body: JSON.stringify({ action: "clearAllData", storeName }),
      });
    },
  };
})();
