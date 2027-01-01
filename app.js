(() => {
  "use strict";

  const STORAGE_KEY = "warungku_sembako_v3";
  const isDemoMode = new URLSearchParams(location.search).get("demo") === "1";

  const ITEM_CATEGORIES = [
    "Beras & Pokok",
    "Minyak & Bumbu",
    "Mie & Instan",
    "Minuman",
    "Sabun & Kebersihan",
    "Gas & Kebutuhan",
    "Jajanan",
    "Lainnya",
  ];

  const CASH_CATEGORIES = {
    masuk: ["Penjualan Warung", "Pembayaran Utang", "Tambah Modal", "Lain-lain"],
    keluar: [
      "Kulakan / Belanja Stok",
      "Listrik & Air",
      "Gas & Operasional",
      "Gaji / Upah",
      "Pribadi / Prive",
      "Lain-lain",
    ],
  };

  let state = {
    storeName: "Warung Saya",
    items: [],
    cash: [],
    mutations: [],
  };

  let currentView = "dashboard";
  let confirmCallback = null;

  // ---------- Utilities ----------
  const $ = (id) => document.getElementById(id);

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatRp(num) {
    const n = Math.round(Number(num) || 0);
    const sign = n < 0 ? "-" : "";
    return `${sign}Rp ${Math.abs(n).toLocaleString("id-ID")}`;
  }

  function formatRpShort(num) {
    const n = Math.abs(Number(num) || 0);
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}jt`;
    if (n >= 1_000) return `${Math.round(n / 1_000)}rb`;
    return `${Math.round(n)}`;
  }

  function formatQty(num) {
    const n = Number(num) || 0;
    return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ",");
  }

  function todayISO() {
    const d = new Date();
    const offset = d.getTimezoneOffset();
    const local = new Date(d.getTime() - offset * 60000);
    return local.toISOString().slice(0, 10);
  }

  function daysAgoISO(days) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    const offset = d.getTimezoneOffset();
    const local = new Date(d.getTime() - offset * 60000);
    return local.toISOString().slice(0, 10);
  }

  function formatDateID(iso) {
    if (!iso) return "-";
    const [y, m, d] = iso.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function formatShortDay(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString("id-ID", {
      weekday: "short",
      day: "numeric",
    });
  }

  function formatMonthLabel(ym) {
    const [y, m] = ym.split("-").map(Number);
    const date = new Date(y, m - 1, 1);
    return date.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  }

  function getStockStatus(item) {
    if (item.stok <= 0) return "habis";
    if (item.stok <= item.minStok) return "menipis";
    return "aman";
  }

  function statusLabel(status) {
    if (status === "habis") return "Habis";
    if (status === "menipis") return "Menipis";
    return "Aman";
  }

  function showToast(message, type = "success") {
    const container = $("toast-container");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "all 0.2s";
      setTimeout(() => el.remove(), 220);
    }, 2800);
  }

  // ---------- Storage & Seed ----------
  function buildSampleData() {
    const items = [
      { id: "brg_1", kode: "BRS-01", nama: "Beras Pandan Wangi", kategori: "Beras & Pokok", satuan: "kg", hargaBeli: 13500, hargaJual: 15500, stok: 28, minStok: 10 },
      { id: "brg_2", kode: "GUL-01", nama: "Gula Pasir Gulaku", kategori: "Beras & Pokok", satuan: "kg", hargaBeli: 16000, hargaJual: 18000, stok: 4, minStok: 6 },
      { id: "brg_3", kode: "MYK-01", nama: "Minyak Goreng Bimoli 1L", kategori: "Minyak & Bumbu", satuan: "pcs", hargaBeli: 17500, hargaJual: 20000, stok: 14, minStok: 5 },
      { id: "brg_4", kode: "TLR-01", nama: "Telur Ayam Ras", kategori: "Beras & Pokok", satuan: "kg", hargaBeli: 26000, hargaJual: 29000, stok: 3, minStok: 5 },
      { id: "brg_5", kode: "MIE-01", nama: "Indomie Goreng Original", kategori: "Mie & Instan", satuan: "bks", hargaBeli: 2800, hargaJual: 3500, stok: 42, minStok: 15 },
      { id: "brg_6", kode: "KOP-01", nama: "Kopi Kapal Api Mix", kategori: "Minuman", satuan: "renteng", hargaBeli: 12500, hargaJual: 15000, stok: 9, minStok: 3 },
      { id: "brg_7", kode: "KCP-01", nama: "Kecap Manis ABC 275ml", kategori: "Minyak & Bumbu", satuan: "botol", hargaBeli: 14000, hargaJual: 17000, stok: 0, minStok: 4 },
      { id: "brg_8", kode: "SBN-01", nama: "Sabun Lifebuoy Merah", kategori: "Sabun & Kebersihan", satuan: "pcs", hargaBeli: 4200, hargaJual: 5500, stok: 18, minStok: 6 },
      { id: "brg_9", kode: "GAS-01", nama: "Gas LPG 3 kg", kategori: "Gas & Kebutuhan", satuan: "tabung", hargaBeli: 19000, hargaJual: 22000, stok: 2, minStok: 4 },
      { id: "brg_10", kode: "AIR-01", nama: "Aqua Botol 600ml", kategori: "Minuman", satuan: "botol", hargaBeli: 2700, hargaJual: 4000, stok: 24, minStok: 8 },
    ];

    const cash = [
      { id: "kas_1", tanggal: daysAgoISO(6), type: "masuk", kategori: "Tambah Modal", nominal: 1500000, metode: "Tunai", keterangan: "Modal kas awal warung" },
      { id: "kas_2", tanggal: daysAgoISO(5), type: "keluar", kategori: "Kulakan / Belanja Stok", nominal: 620000, metode: "Tunai", keterangan: "Kulakan beras, minyak & mie di Agen Jaya" },
      { id: "kas_3", tanggal: daysAgoISO(5), type: "masuk", kategori: "Penjualan Warung", nominal: 345000, metode: "Tunai", keterangan: "Penjualan harian warung" },
      { id: "kas_4", tanggal: daysAgoISO(4), type: "masuk", kategori: "Penjualan Warung", nominal: 410000, metode: "Transfer/QRIS", keterangan: "Rekap penjualan sembako" },
      { id: "kas_5", tanggal: daysAgoISO(4), type: "keluar", kategori: "Listrik & Air", nominal: 150000, metode: "Transfer/QRIS", keterangan: "Token listrik warung" },
      { id: "kas_6", tanggal: daysAgoISO(3), type: "masuk", kategori: "Penjualan Warung", nominal: 295000, metode: "Tunai", keterangan: "Penjualan pagi & sore" },
      { id: "kas_7", tanggal: daysAgoISO(2), type: "keluar", kategori: "Kulakan / Belanja Stok", nominal: 380000, metode: "Tunai", keterangan: "Restok telur, gula & minuman" },
      { id: "kas_8", tanggal: daysAgoISO(2), type: "masuk", kategori: "Penjualan Warung", nominal: 465000, metode: "Tunai", keterangan: "Penjualan harian" },
      { id: "kas_9", tanggal: daysAgoISO(1), type: "masuk", kategori: "Penjualan Warung", nominal: 390000, metode: "Transfer/QRIS", keterangan: "Penjualan sembako & gas" },
      { id: "kas_10", tanggal: daysAgoISO(1), type: "keluar", kategori: "Gas & Operasional", nominal: 65000, metode: "Tunai", keterangan: "Kantong plastik & kresek" },
      { id: "kas_11", tanggal: todayISO(), type: "masuk", kategori: "Penjualan Warung", nominal: 275000, metode: "Tunai", keterangan: "Penjualan pagi hari ini" },
      { id: "kas_12", tanggal: todayISO(), type: "keluar", kategori: "Pribadi / Prive", nominal: 50000, metode: "Tunai", keterangan: "Uang makan & kebutuhan dapur" },
    ];

    const mutations = [
      { id: "mut_1", tanggal: daysAgoISO(5), itemId: "brg_1", itemName: "Beras Pandan Wangi", satuan: "kg", type: "masuk", qty: 30, after: 30, note: "Kulakan Agen Jaya" },
      { id: "mut_2", tanggal: daysAgoISO(2), itemId: "brg_3", itemName: "Minyak Goreng Bimoli 1L", satuan: "pcs", type: "masuk", qty: 12, after: 14, note: "Restok mingguan" },
      { id: "mut_3", tanggal: daysAgoISO(1), itemId: "brg_7", itemName: "Kecap Manis ABC 275ml", satuan: "botol", type: "keluar", qty: 3, after: 0, note: "Terjual habis" },
      { id: "mut_4", tanggal: todayISO(), itemId: "brg_1", itemName: "Beras Pandan Wangi", satuan: "kg", type: "keluar", qty: 2, after: 28, note: "Pembeli Ibu Rina" },
    ];

    return {
      storeName: "Warung Berkah",
      items,
      cash,
      mutations,
    };
  }

  function loadState() {
    if (isDemoMode) {
      state = buildSampleData();
      return;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items) && Array.isArray(parsed.cash)) {
          state = {
            storeName: parsed.storeName || "Warung Saya",
            items: parsed.items,
            cash: parsed.cash,
            mutations: Array.isArray(parsed.mutations) ? parsed.mutations : [],
          };
          return;
        }
      }
    } catch (e) {
      console.warn("Gagal membaca data tersimpan:", e);
    }
    try {
      localStorage.removeItem("warungku_sembako_v1");
      localStorage.removeItem("warungku_sembako_v2");
    } catch (e) {}
    state = {
      storeName: "Warung Saya",
      items: [],
      cash: [],
      mutations: [],
    };
    saveState();
  }

  function saveState() {
    if (isDemoMode) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      showToast("Gagal menyimpan data ke browser", "error");
    }
  }

  function addMutation({ tanggal, item, type, qty, note, skipCloud = false }) {
    const id = uid("mut");
    const entry = {
      id,
      tanggal: tanggal || todayISO(),
      itemId: item.id,
      itemName: item.nama,
      satuan: item.satuan,
      type, // "masuk" | "keluar"
      qty,
      after: item.stok,
      note: note || "-",
    };
    state.mutations.unshift(entry);
    if (state.mutations.length > 200) {
      state.mutations = state.mutations.slice(0, 200);
    }
    if (!skipCloud) {
      cloudRun(() => window.WarungBackend?.insertMutation(entry));
    }
    return entry;
  }

  // ---------- Cloud Backend Helper (Neon PostgreSQL) ----------
  let authMode = "login";

  function cloudActive() {
    if (isDemoMode) return false;
    return Boolean(window.WarungBackend && window.WarungBackend.isSignedIn());
  }

  function cloudRun(fn) {
    if (!cloudActive()) return;
    Promise.resolve()
      .then(fn)
      .catch((err) => {
        console.error("Cloud sync error:", err);
        showToast(`Gagal sinkron ke Cloud: ${err.message || "cek koneksi"}`, "error");
      });
  }

  function updateCloudUI() {
    const wb = window.WarungBackend;
    const card = $("cloud-card");
    const label = $("cloud-label");
    const userEl = $("cloud-user-email");
    const btnAuth = $("btn-cloud-auth");
    const btnSync = $("btn-cloud-sync");
    const btnLogout = $("btn-cloud-logout");
    const btnUpload = $("btn-upload-local-cloud");
    const mobileBtn = $("mobile-cloud-btn");
    const mobileBtnText = $("mobile-cloud-btn-text");
    const note = $("storage-note");

    if (isDemoMode) {
      $("demo-banner").classList.remove("hidden");
      card.classList.add("is-online");
      label.textContent = "Mode Demo Portofolio";
      userEl.textContent = "Data contoh (aman untuk dicoba)";
      userEl.classList.remove("hidden");
      btnAuth.classList.add("hidden");
      btnSync.classList.add("hidden");
      btnLogout.classList.add("hidden");
      btnUpload.classList.add("hidden");
      mobileBtn.classList.add("hidden");
      note.textContent = "Perubahan di mode demo tidak memengaruhi data asli.";
      return;
    }

    if (!wb || !wb.isConfigured) {
      card.classList.remove("is-online");
      label.textContent = "Mode Lokal (Offline)";
      userEl.classList.add("hidden");
      btnAuth.classList.add("hidden");
      btnSync.classList.add("hidden");
      btnLogout.classList.add("hidden");
      btnUpload.classList.add("hidden");
      mobileBtn.classList.add("hidden");
      mobileBtn.classList.remove("is-online");
      note.textContent = "Data tersimpan di browser ini. Set DATABASE_URL & AUTH_SECRET di Vercel untuk aktifkan Neon DB.";
      return;
    }

    const user = wb.getUser();
    if (user) {
      card.classList.add("is-online");
      label.textContent = "Cloud Terhubung";
      userEl.textContent = user.email || "Akun aktif";
      userEl.classList.remove("hidden");
      btnAuth.classList.add("hidden");
      btnSync.classList.remove("hidden");
      btnLogout.classList.remove("hidden");
      btnUpload.classList.remove("hidden");
      mobileBtn.classList.remove("hidden");
      mobileBtn.classList.add("is-online");
      mobileBtnText.textContent = "Cloud";
      note.textContent = "Data tersinkron otomatis ke Neon PostgreSQL.";
    } else {
      card.classList.remove("is-online");
      label.textContent = "Mode Lokal (Belum Login)";
      userEl.classList.add("hidden");
      btnAuth.classList.remove("hidden");
      btnSync.classList.add("hidden");
      btnLogout.classList.add("hidden");
      btnUpload.classList.add("hidden");
      mobileBtn.classList.remove("hidden");
      mobileBtn.classList.remove("is-online");
      mobileBtnText.textContent = "Login Cloud";
      note.textContent = "Login Cloud untuk menyinkronkan data antar perangkat.";
    }
  }

  async function pullFromCloud(showSuccess = false) {
    if (!cloudActive()) return;
    try {
      const remote = await window.WarungBackend.fetchAll();
      if (remote) {
        state = remote;
        saveState();
        renderAll();
        if (showSuccess) showToast("Data Cloud berhasil disinkronkan");
      }
    } catch (err) {
      console.error("Fetch cloud error:", err);
      showToast(`Gagal memuat data Cloud: ${err.message || "cek koneksi"}`, "error");
    }
  }

  // ---------- Modals ----------
  function openModal(id) {
    $(id).classList.remove("hidden");
  }

  function closeModal(id) {
    $(id).classList.add("hidden");
  }

  function askConfirm(title, message, onOk, okLabel = "Ya, Lanjutkan") {
    $("confirm-title").textContent = title;
    $("confirm-message").textContent = message;
    $("confirm-ok-btn").textContent = okLabel;
    confirmCallback = onOk;
    openModal("modal-confirm");
  }

  // ---------- Populate Selects ----------
  function populateStaticSelects() {
    const filterCat = $("stok-filter-kategori");
    filterCat.innerHTML = `<option value="ALL">Semua Kategori</option>` +
      ITEM_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");

    $("barang-kategori").innerHTML = ITEM_CATEGORIES
      .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
      .join("");
  }

  function populateItemDropdown(selectId, includeEmpty = false) {
    const sel = $(selectId);
    const sorted = [...state.items].sort((a, b) => a.nama.localeCompare(b.nama));
    let html = includeEmpty ? `<option value="">-- Tanpa ubah stok barang --</option>` : "";
    html += sorted.map((it) =>
      `<option value="${escapeHtml(it.id)}">${escapeHtml(it.nama)} (stok: ${formatQty(it.stok)} ${escapeHtml(it.satuan)})</option>`
    ).join("");
    sel.innerHTML = html;
  }

  function populateCashCategories(type, selected = null) {
    const sel = $("kas-kategori");
    const list = CASH_CATEGORIES[type] || [];
    sel.innerHTML = list.map((c) =>
      `<option value="${escapeHtml(c)}" ${c === selected ? "selected" : ""}>${escapeHtml(c)}</option>`
    ).join("");
  }

  function populateMonthFilter() {
    const sel = $("kas-filter-month");
    const current = sel.value || "ALL";
    const months = new Set();
    state.cash.forEach((c) => {
      if (c.tanggal && c.tanggal.length >= 7) months.add(c.tanggal.slice(0, 7));
    });
    const sorted = [...months].sort().reverse();
    sel.innerHTML = `<option value="ALL">Semua Bulan</option>` +
      sorted.map((ym) => `<option value="${ym}">${formatMonthLabel(ym)}</option>`).join("");
    if (sorted.includes(current)) sel.value = current;
  }

  // ---------- View Navigation ----------
  const VIEW_META = {
    dashboard: { title: "Ringkasan Warung", subtitle: "Pantau saldo kas, arus uang, dan stok sembako" },
    stok: { title: "Stok Barang", subtitle: "Kelola persediaan, harga beli, harga jual, dan kulakan" },
    kas: { title: "Uang Masuk & Keluar", subtitle: "Buku kas harian penjualan dan pengeluaran warung" },
    laporan: { title: "Laporan & Data", subtitle: "Analisis kategori, mutasi stok, ekspor CSV, dan backup" },
  };

  function switchView(view) {
    if (!VIEW_META[view]) return;
    currentView = view;

    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    $(`view-${view}`).classList.add("active");

    document.querySelectorAll(".nav-item, .bnav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === view);
    });

    $("page-title").textContent = VIEW_META[view].title;
    $("page-subtitle").textContent = VIEW_META[view].subtitle;

    renderAll();
  }

  // ---------- Rendering ----------
  function renderAll() {
    $("sidebar-store-name").textContent = state.storeName;
    updateLowStockBadge();
    if (currentView === "dashboard") renderDashboard();
    if (currentView === "stok") renderStok();
    if (currentView === "kas") renderKas();
    if (currentView === "laporan") renderLaporan();
  }

  function updateLowStockBadge() {
    const lowCount = state.items.filter((i) => getStockStatus(i) !== "aman").length;
    const badge = $("nav-low-stock-badge");
    badge.textContent = lowCount;
    badge.classList.toggle("hidden", lowCount === 0);
  }

  function renderDashboard() {
    const today = todayISO();
    const thisMonth = today.slice(0, 7);

    let totalMasuk = 0, totalKeluar = 0;
    let masukBulan = 0, keluarBulan = 0;
    let masukHari = 0, keluarHari = 0;

    state.cash.forEach((tx) => {
      const amt = Number(tx.nominal) || 0;
      if (tx.type === "masuk") {
        totalMasuk += amt;
        if (tx.tanggal.startsWith(thisMonth)) masukBulan += amt;
        if (tx.tanggal === today) masukHari += amt;
      } else {
        totalKeluar += amt;
        if (tx.tanggal.startsWith(thisMonth)) keluarBulan += amt;
        if (tx.tanggal === today) keluarHari += amt;
      }
    });

    const saldo = totalMasuk - totalKeluar;
    const nilaiStok = state.items.reduce((sum, it) => sum + (it.stok * it.hargaBeli), 0);
    const lowItems = state.items
      .filter((it) => getStockStatus(it) !== "aman")
      .sort((a, b) => a.stok - b.stok);

    $("kpi-saldo").textContent = formatRp(saldo);
    $("kpi-saldo-meta").textContent = `Total masuk ${formatRpShort(totalMasuk)} • keluar ${formatRpShort(totalKeluar)}`;
    $("kpi-masuk-bulan").textContent = formatRp(masukBulan);
    $("kpi-masuk-hari").textContent = `Hari ini: ${formatRp(masukHari)}`;
    $("kpi-keluar-bulan").textContent = formatRp(keluarBulan);
    $("kpi-keluar-hari").textContent = `Hari ini: ${formatRp(keluarHari)}`;
    $("kpi-nilai-stok").textContent = formatRp(nilaiStok);
    $("kpi-stok-meta").textContent = `${state.items.length} jenis barang • ${lowItems.length} perlu restok`;

    renderCashChart();
    renderLowStockAlerts(lowItems);
    renderRecentCash();
  }

  function renderCashChart() {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const iso = daysAgoISO(i);
      const masuk = state.cash
        .filter((c) => c.tanggal === iso && c.type === "masuk")
        .reduce((s, c) => s + Number(c.nominal || 0), 0);
      const keluar = state.cash
        .filter((c) => c.tanggal === iso && c.type === "keluar")
        .reduce((s, c) => s + Number(c.nominal || 0), 0);
      days.push({ iso, label: formatShortDay(iso), masuk, keluar });
    }

    const maxVal = Math.max(100000, ...days.map((d) => Math.max(d.masuk, d.keluar)));
    const W = 560;
    const H = 210;
    const padL = 46;
    const padR = 12;
    const padT = 16;
    const padB = 34;
    const chartW = W - padL - padR;
    const chartH = H - padT - padB;
    const step = chartW / days.length;
    const barW = Math.min(20, step * 0.3);

    let grid = "";
    for (let i = 0; i <= 3; i++) {
      const y = padT + (chartH / 3) * i;
      const val = maxVal * (1 - i / 3);
      grid += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#e7ece8" stroke-dasharray="3 3" />`;
      grid += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="#7c8d82" font-size="10.5">${formatRpShort(val)}</text>`;
    }

    let bars = "";
    days.forEach((d, idx) => {
      const cx = padL + step * idx + step / 2;
      const hIn = (d.masuk / maxVal) * chartH;
      const hOut = (d.keluar / maxVal) * chartH;
      const yIn = padT + chartH - hIn;
      const yOut = padT + chartH - hOut;

      bars += `<g>
        <rect x="${cx - barW - 2}" y="${yIn}" width="${barW}" height="${Math.max(hIn, 2)}" rx="4" fill="#059669">
          <title>${d.label} — Masuk: ${formatRp(d.masuk)}</title>
        </rect>
        <rect x="${cx + 2}" y="${yOut}" width="${barW}" height="${Math.max(hOut, 2)}" rx="4" fill="#dc2626" opacity="0.88">
          <title>${d.label} — Keluar: ${formatRp(d.keluar)}</title>
        </rect>
        <text x="${cx}" y="${H - 12}" text-anchor="middle" fill="#5b6b61" font-size="11">${d.label}</text>
      </g>`;
    });

    $("cash-chart").innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="215" role="img" aria-label="Grafik Arus Kas 7 Hari Terakhir">
        ${grid}
        ${bars}
      </svg>
    `;
  }

  function renderLowStockAlerts(lowItems) {
    const wrap = $("low-stock-list");
    if (lowItems.length === 0) {
      wrap.innerHTML = `<div class="empty-state" style="padding:20px 8px;">Semua stok barang dalam kondisi aman!</div>`;
      return;
    }

    wrap.innerHTML = lowItems.slice(0, 5).map((item) => {
      const isHabis = item.stok <= 0;
      return `
        <div class="alert-item ${isHabis ? "is-empty" : "is-low"}">
          <div>
            <div class="alert-name">${escapeHtml(item.nama)}</div>
            <div class="alert-sub">Sisa <strong>${formatQty(item.stok)} ${escapeHtml(item.satuan)}</strong> (batas ${formatQty(item.minStok)})</div>
          </div>
          <button class="icon-btn restock" data-restock-id="${escapeHtml(item.id)}">Restok</button>
        </div>
      `;
    }).join("");
  }

  function renderRecentCash() {
    const tbody = $("recent-cash-body");
    const sorted = [...state.cash].sort((a, b) => b.tanggal.localeCompare(a.tanggal)).slice(0, 6);
    if (sorted.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted" style="padding:18px;">Belum ada transaksi kas.</td></tr>`;
      return;
    }
    tbody.innerHTML = sorted.map((tx) => `
      <tr>
        <td>${formatDateID(tx.tanggal)}</td>
        <td><span class="item-title">${escapeHtml(tx.keterangan)}</span></td>
        <td><span class="badge badge-cat">${escapeHtml(tx.kategori)}</span></td>
        <td class="text-muted">${escapeHtml(tx.metode || "Tunai")}</td>
        <td class="text-right font-bold ${tx.type === "masuk" ? "text-emerald" : "text-rose"}">
          <strong>${tx.type === "masuk" ? "+" : "-"} ${formatRp(tx.nominal)}</strong>
        </td>
      </tr>
    `).join("");
  }

  function renderStok() {
    const q = ($("stok-search").value || "").trim().toLowerCase();
    const cat = $("stok-filter-kategori").value;
    const statusFilter = $("stok-filter-status").value;

    // Summary based on ALL items
    const totalUnit = state.items.reduce((s, i) => s + Number(i.stok || 0), 0);
    const totalModal = state.items.reduce((s, i) => s + i.stok * i.hargaBeli, 0);
    const totalJual = state.items.reduce((s, i) => s + i.stok * i.hargaJual, 0);

    $("stok-sum-jenis").textContent = `${state.items.length} item`;
    $("stok-sum-unit").textContent = formatQty(totalUnit);
    $("stok-sum-modal").textContent = formatRp(totalModal);
    $("stok-sum-jual").textContent = formatRp(totalJual);

    const filtered = state.items
      .filter((it) => {
        if (cat !== "ALL" && it.kategori !== cat) return false;
        if (statusFilter !== "ALL" && getStockStatus(it) !== statusFilter) return false;
        if (q) {
          const hay = `${it.nama} ${it.kode || ""} ${it.kategori}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.nama.localeCompare(b.nama));

    $("stok-empty").classList.toggle("hidden", filtered.length > 0);

    $("stok-table-body").innerHTML = filtered.map((it) => {
      const st = getStockStatus(it);
      const margin = it.hargaJual - it.hargaBeli;
      return `
        <tr>
          <td>
            <div class="item-title">${escapeHtml(it.nama)}</div>
            <div class="item-sub">${escapeHtml(it.kode || "-")} • Satuan: ${escapeHtml(it.satuan)}</div>
          </td>
          <td><span class="badge badge-cat">${escapeHtml(it.kategori)}</span></td>
          <td class="text-right">${formatRp(it.hargaBeli)}</td>
          <td class="text-right"><strong>${formatRp(it.hargaJual)}</strong></td>
          <td class="text-right ${margin >= 0 ? "text-emerald" : "text-rose"}">${formatRp(margin)}</td>
          <td class="text-center">
            <div class="qty-control">
              <button class="qty-btn" title="Kurangi 1" data-qty-delta="-1" data-item-id="${escapeHtml(it.id)}">−</button>
              <span class="qty-val">${formatQty(it.stok)}</span>
              <button class="qty-btn" title="Tambah 1" data-qty-delta="1" data-item-id="${escapeHtml(it.id)}">+</button>
            </div>
          </td>
          <td><span class="badge badge-${st}">${statusLabel(st)}</span></td>
          <td class="text-right">
            <div class="row-actions">
              <button class="icon-btn sell" data-jual-id="${escapeHtml(it.id)}">Jual</button>
              <button class="icon-btn restock" data-restock-id="${escapeHtml(it.id)}">Restok</button>
              <button class="icon-btn" data-edit-item="${escapeHtml(it.id)}">Edit</button>
              <button class="icon-btn danger" data-del-item="${escapeHtml(it.id)}">Hapus</button>
            </div>
          </td>
        </tr>
      `;
    }).join("");

    $("stok-mobile-list").innerHTML = filtered.map((it) => {
      const st = getStockStatus(it);
      return `
        <div class="m-card">
          <div class="m-card-top">
            <div>
              <div class="item-title">${escapeHtml(it.nama)}</div>
              <div class="item-sub">${escapeHtml(it.kategori)} • ${formatQty(it.stok)} ${escapeHtml(it.satuan)}</div>
            </div>
            <span class="badge badge-${st}">${statusLabel(st)}</span>
          </div>
          <div class="m-card-meta">
            <div>Beli: <strong>${formatRp(it.hargaBeli)}</strong></div>
            <div>Jual: <strong class="text-emerald">${formatRp(it.hargaJual)}</strong></div>
          </div>
          <div class="m-card-actions">
            <button class="icon-btn sell" data-jual-id="${escapeHtml(it.id)}">Jual</button>
            <button class="icon-btn restock" data-restock-id="${escapeHtml(it.id)}">Restok</button>
            <button class="icon-btn" data-edit-item="${escapeHtml(it.id)}">Edit</button>
            <button class="icon-btn danger" data-del-item="${escapeHtml(it.id)}">Hapus</button>
          </div>
        </div>
      `;
    }).join("");
  }

  function renderKas() {
    populateMonthFilter();
    const q = ($("kas-search").value || "").trim().toLowerCase();
    const typeF = $("kas-filter-type").value;
    const monthF = $("kas-filter-month").value;

    const filtered = state.cash
      .filter((tx) => {
        if (typeF !== "ALL" && tx.type !== typeF) return false;
        if (monthF !== "ALL" && !tx.tanggal.startsWith(monthF)) return false;
        if (q) {
          const hay = `${tx.keterangan} ${tx.kategori} ${tx.metode || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

    const sumMasuk = filtered.filter((c) => c.type === "masuk").reduce((s, c) => s + Number(c.nominal || 0), 0);
    const sumKeluar = filtered.filter((c) => c.type === "keluar").reduce((s, c) => s + Number(c.nominal || 0), 0);
    const selisih = sumMasuk - sumKeluar;

    $("kas-sum-masuk").textContent = formatRp(sumMasuk);
    $("kas-sum-keluar").textContent = formatRp(sumKeluar);
    const selEl = $("kas-sum-selisih");
    selEl.textContent = formatRp(selisih);
    selEl.className = selisih >= 0 ? "text-emerald" : "text-rose";
    $("kas-sum-count").textContent = `${filtered.length} transaksi`;

    $("kas-empty").classList.toggle("hidden", filtered.length > 0);

    $("kas-table-body").innerHTML = filtered.map((tx) => `
      <tr>
        <td>${formatDateID(tx.tanggal)}</td>
        <td>
          <span class="badge ${tx.type === "masuk" ? "badge-masuk" : "badge-keluar"}">
            ${tx.type === "masuk" ? "Uang Masuk" : "Pengeluaran"}
          </span>
        </td>
        <td><div class="item-title">${escapeHtml(tx.keterangan)}</div></td>
        <td><span class="badge badge-cat">${escapeHtml(tx.kategori)}</span></td>
        <td class="text-muted">${escapeHtml(tx.metode || "Tunai")}</td>
        <td class="text-right ${tx.type === "masuk" ? "text-emerald" : "text-rose"}">
          <strong>${tx.type === "masuk" ? "+" : "-"} ${formatRp(tx.nominal)}</strong>
        </td>
        <td class="text-right">
          <div class="row-actions">
            <button class="icon-btn" data-edit-kas="${escapeHtml(tx.id)}">Edit</button>
            <button class="icon-btn danger" data-del-kas="${escapeHtml(tx.id)}">Hapus</button>
          </div>
        </td>
      </tr>
    `).join("");

    $("kas-mobile-list").innerHTML = filtered.map((tx) => `
      <div class="m-card">
        <div class="m-card-top">
          <div>
            <div class="item-title">${escapeHtml(tx.keterangan)}</div>
            <div class="item-sub">${formatDateID(tx.tanggal)} • ${escapeHtml(tx.kategori)}</div>
          </div>
          <strong class="${tx.type === "masuk" ? "text-emerald" : "text-rose"}">
            ${tx.type === "masuk" ? "+" : "-"} ${formatRp(tx.nominal)}
          </strong>
        </div>
        <div class="m-card-actions">
          <span class="badge badge-cat">${escapeHtml(tx.metode || "Tunai")}</span>
          <button class="icon-btn" data-edit-kas="${escapeHtml(tx.id)}">Edit</button>
          <button class="icon-btn danger" data-del-kas="${escapeHtml(tx.id)}">Hapus</button>
        </div>
      </div>
    `).join("");
  }

  function renderLaporan() {
    renderCategoryBars("masuk", "report-masuk-cat");
    renderCategoryBars("keluar", "report-keluar-cat");

    const mutBody = $("mutasi-table-body");
    const list = state.mutations.slice(0, 40);
    $("mutasi-empty").classList.toggle("hidden", list.length > 0);

    mutBody.innerHTML = list.map((m) => `
      <tr>
        <td>${formatDateID(m.tanggal)}</td>
        <td><strong>${escapeHtml(m.itemName)}</strong></td>
        <td>
          <span class="badge ${m.type === "masuk" ? "badge-masuk" : "badge-keluar"}">
            ${m.type === "masuk" ? "Stok Masuk" : "Stok Keluar"}
          </span>
        </td>
        <td class="text-right ${m.type === "masuk" ? "text-emerald" : "text-rose"}">
          <strong>${m.type === "masuk" ? "+" : "-"}${formatQty(m.qty)} ${escapeHtml(m.satuan)}</strong>
        </td>
        <td class="text-right">${formatQty(m.after)} ${escapeHtml(m.satuan)}</td>
        <td class="text-muted">${escapeHtml(m.note || "-")}</td>
      </tr>
    `).join("");
  }

  function renderCategoryBars(type, containerId) {
    const map = {};
    let total = 0;
    state.cash
      .filter((c) => c.type === type)
      .forEach((c) => {
        const amt = Number(c.nominal || 0);
        map[c.kategori] = (map[c.kategori] || 0) + amt;
        total += amt;
      });

    const entries = Object.entries(map).sort((a, b) => b[1] - a[1]);
    const el = $(containerId);
    if (entries.length === 0) {
      el.innerHTML = `<div class="text-muted" style="font-size:12.5px;">Belum ada data.</div>`;
      return;
    }

    el.innerHTML = entries.map(([cat, val]) => {
      const pct = total > 0 ? Math.round((val / total) * 100) : 0;
      return `
        <div class="cat-bar-row">
          <div class="cat-bar-head">
            <span>${escapeHtml(cat)}</span>
            <strong>${formatRp(val)} (${pct}%)</strong>
          </div>
          <div class="cat-bar-track">
            <div class="cat-bar-fill ${type}" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    }).join("");
  }

  // ---------- Modal Openers ----------
  function openBarangModal(itemId = null) {
    const form = $("form-barang");
    form.reset();
    if (itemId) {
      const it = state.items.find((x) => x.id === itemId);
      if (!it) return;
      $("modal-barang-title").textContent = "Edit Data Barang";
      $("barang-id").value = it.id;
      $("barang-nama").value = it.nama;
      $("barang-kode").value = it.kode || "";
      $("barang-kategori").value = it.kategori;
      $("barang-satuan").value = it.satuan;
      $("barang-harga-beli").value = it.hargaBeli;
      $("barang-harga-jual").value = it.hargaJual;
      $("barang-stok").value = it.stok;
      $("barang-min-stok").value = it.minStok;
    } else {
      $("modal-barang-title").textContent = "Tambah Barang Baru";
      $("barang-id").value = "";
      $("barang-min-stok").value = 5;
    }
    openModal("modal-barang");
  }

  function openRestokModal(itemId = null) {
    if (state.items.length === 0) {
      showToast("Tambahkan barang terlebih dahulu", "info");
      return;
    }
    populateItemDropdown("restok-barang-id");
    if (itemId && state.items.some((x) => x.id === itemId)) {
      $("restok-barang-id").value = itemId;
    }
    const it = state.items.find((x) => x.id === $("restok-barang-id").value);
    $("restok-harga").value = it ? it.hargaBeli : 0;
    $("restok-tanggal").value = todayISO();
    $("restok-qty").value = 5;
    $("restok-catatan").value = "";
    $("restok-record-cash").checked = true;
    syncRestokPreview();
    openModal("modal-restok");
  }

  function syncRestokPreview() {
    const qty = Number($("restok-qty").value) || 0;
    const harga = Number($("restok-harga").value) || 0;
    $("restok-total-preview").textContent = formatRp(qty * harga);
  }

  function openJualModal(itemId = null) {
    if (state.items.length === 0) {
      showToast("Tambahkan barang terlebih dahulu", "info");
      return;
    }
    populateItemDropdown("jual-barang-id");
    if (itemId && state.items.some((x) => x.id === itemId)) {
      $("jual-barang-id").value = itemId;
    }
    const it = state.items.find((x) => x.id === $("jual-barang-id").value);
    $("jual-harga").value = it ? it.hargaJual : 0;
    $("jual-tanggal").value = todayISO();
    $("jual-qty").value = 1;
    $("jual-catatan").value = "";
    $("jual-record-cash").checked = true;
    syncJualPreview();
    openModal("modal-jual");
  }

  function syncJualPreview() {
    const qty = Number($("jual-qty").value) || 0;
    const harga = Number($("jual-harga").value) || 0;
    $("jual-total-preview").textContent = formatRp(qty * harga);
  }

  function setKasTypeUI(type) {
    $("kas-type").value = type;
    document.querySelectorAll("#kas-type-toggle .seg-btn").forEach((btn) => {
      btn.classList.remove("active-masuk", "active-keluar");
      if (btn.dataset.type === type) {
        btn.classList.add(type === "masuk" ? "active-masuk" : "active-keluar");
      }
    });
    populateCashCategories(type);
    const submitBtn = $("kas-submit-btn");
    submitBtn.className = `btn ${type === "masuk" ? "btn-emerald" : "btn-rose"}`;
    submitBtn.textContent = type === "masuk" ? "Simpan Uang Masuk" : "Simpan Pengeluaran";
    updateKasItemLinkHelper();
  }

  function openKasModal(type = "masuk", kasId = null) {
    $("form-kas").reset();
    populateItemDropdown("kas-item-id", true);

    if (kasId) {
      const tx = state.cash.find((c) => c.id === kasId);
      if (!tx) return;
      $("modal-kas-title").textContent = "Edit Transaksi Kas";
      $("kas-id").value = tx.id;
      setKasTypeUI(tx.type);
      populateCashCategories(tx.type, tx.kategori);
      $("kas-tanggal").value = tx.tanggal;
      $("kas-nominal").value = tx.nominal;
      $("kas-metode").value = tx.metode || "Tunai";
      $("kas-keterangan").value = tx.keterangan;
      $("kas-item-link-wrap").classList.add("hidden");
      $("kas-item-qty-row").classList.add("hidden");
    } else {
      $("modal-kas-title").textContent = type === "masuk" ? "Catat Uang Masuk" : "Catat Pengeluaran";
      $("kas-id").value = "";
      $("kas-tanggal").value = todayISO();
      $("kas-metode").value = "Tunai";
      $("kas-item-link-wrap").classList.remove("hidden");
      $("kas-item-id").value = "";
      $("kas-item-qty-row").classList.add("hidden");
      setKasTypeUI(type);
    }
    openModal("modal-kas");
  }

  function updateKasItemLinkHelper() {
    const itemId = $("kas-item-id").value;
    const type = $("kas-type").value;
    const row = $("kas-item-qty-row");
    if (!itemId) {
      row.classList.add("hidden");
      return;
    }
    row.classList.remove("hidden");
    const it = state.items.find((x) => x.id === itemId);
    const qty = Number($("kas-item-qty").value) || 0;
    if (!it) return;

    const unitPrice = type === "masuk" ? it.hargaJual : it.hargaBeli;
    $("kas-item-helper").textContent =
      type === "masuk"
        ? `Stok berkurang ${formatQty(qty)} ${it.satuan}`
        : `Stok bertambah ${formatQty(qty)} ${it.satuan}`;
    $("kas-nominal").value = Math.round(qty * unitPrice);
    if (!$("kas-keterangan").value.trim()) {
      $("kas-keterangan").value =
        type === "masuk"
          ? `Jual ${it.nama} (${formatQty(qty)} ${it.satuan})`
          : `Kulakan ${it.nama} (${formatQty(qty)} ${it.satuan})`;
    }
  }

  // ---------- Form Handlers ----------
  function handleSaveBarang(e) {
    e.preventDefault();
    const id = $("barang-id").value;
    const payload = {
      kode: $("barang-kode").value.trim().toUpperCase(),
      nama: $("barang-nama").value.trim(),
      kategori: $("barang-kategori").value,
      satuan: $("barang-satuan").value,
      hargaBeli: Number($("barang-harga-beli").value) || 0,
      hargaJual: Number($("barang-harga-jual").value) || 0,
      stok: Number($("barang-stok").value) || 0,
      minStok: Number($("barang-min-stok").value) || 0,
    };

    if (!payload.nama) return;

    if (id) {
      const idx = state.items.findIndex((x) => x.id === id);
      if (idx !== -1) {
        const oldStok = state.items[idx].stok;
        state.items[idx] = { ...state.items[idx], ...payload };
        const updatedItem = state.items[idx];
        const mut = payload.stok !== oldStok
          ? addMutation({
              tanggal: todayISO(),
              item: updatedItem,
              type: payload.stok > oldStok ? "masuk" : "keluar",
              qty: Math.abs(payload.stok - oldStok),
              note: "Penyesuaian edit barang",
              skipCloud: true,
            })
          : null;
        cloudRun(async () => {
          await window.WarungBackend.upsertItem(updatedItem);
          if (mut) await window.WarungBackend.insertMutation(mut);
        });
      }
      showToast("Data barang berhasil diperbarui");
    } else {
      const newItem = { id: uid("brg"), ...payload };
      state.items.push(newItem);
      const mut = newItem.stok > 0
        ? addMutation({
            tanggal: todayISO(),
            item: newItem,
            type: "masuk",
            qty: newItem.stok,
            note: "Stok awal barang baru",
            skipCloud: true,
          })
        : null;
      cloudRun(async () => {
        await window.WarungBackend.upsertItem(newItem);
        if (mut) await window.WarungBackend.insertMutation(mut);
      });
      showToast("Barang baru berhasil ditambahkan");
    }

    saveState();
    closeModal("modal-barang");
    renderAll();
  }

  function handleSaveRestok(e) {
    e.preventDefault();
    const item = state.items.find((x) => x.id === $("restok-barang-id").value);
    if (!item) return;

    const qty = Number($("restok-qty").value) || 0;
    const harga = Number($("restok-harga").value) || 0;
    const tanggal = $("restok-tanggal").value || todayISO();
    const metode = $("restok-metode").value;
    const catatan = $("restok-catatan").value.trim();
    const recordCash = $("restok-record-cash").checked;

    if (qty <= 0) {
      showToast("Jumlah restok harus lebih dari 0", "error");
      return;
    }

    item.stok = Number((item.stok + qty).toFixed(2));
    if (harga > 0) item.hargaBeli = harga;

    const mut = addMutation({
      tanggal,
      item,
      type: "masuk",
      qty,
      note: catatan || "Kulakan / Restok",
      skipCloud: true,
    });

    const totalBiaya = Math.round(qty * harga);
    let cashTx = null;
    if (recordCash && totalBiaya > 0) {
      cashTx = {
        id: uid("kas"),
        tanggal,
        type: "keluar",
        kategori: "Kulakan / Belanja Stok",
        nominal: totalBiaya,
        metode,
        keterangan: `Restok ${item.nama} (${formatQty(qty)} ${item.satuan})${catatan ? " - " + catatan : ""}`,
        itemId: item.id,
      };
      state.cash.unshift(cashTx);
    }

    cloudRun(async () => {
      await window.WarungBackend.upsertItem(item);
      await window.WarungBackend.insertMutation(mut);
      if (cashTx) await window.WarungBackend.upsertCash(cashTx);
    });

    saveState();
    closeModal("modal-restok");
    showToast(`Restok ${item.nama} +${formatQty(qty)} ${item.satuan} berhasil`);
    renderAll();
  }

  function handleSaveJual(e) {
    e.preventDefault();
    const item = state.items.find((x) => x.id === $("jual-barang-id").value);
    if (!item) return;

    const qty = Number($("jual-qty").value) || 0;
    const harga = Number($("jual-harga").value) || 0;
    const tanggal = $("jual-tanggal").value || todayISO();
    const metode = $("jual-metode").value;
    const catatan = $("jual-catatan").value.trim();
    const recordCash = $("jual-record-cash").checked;

    if (qty <= 0) {
      showToast("Jumlah terjual harus lebih dari 0", "error");
      return;
    }
    if (qty > item.stok) {
      showToast(`Stok tidak cukup! Sisa hanya ${formatQty(item.stok)} ${item.satuan}`, "error");
      return;
    }

    item.stok = Number((item.stok - qty).toFixed(2));
    const mut = addMutation({
      tanggal,
      item,
      type: "keluar",
      qty,
      note: catatan || "Penjualan barang",
      skipCloud: true,
    });

    const totalMasuk = Math.round(qty * harga);
    let cashTx = null;
    if (recordCash && totalMasuk > 0) {
      cashTx = {
        id: uid("kas"),
        tanggal,
        type: "masuk",
        kategori: "Penjualan Warung",
        nominal: totalMasuk,
        metode,
        keterangan: `Jual ${item.nama} (${formatQty(qty)} ${item.satuan})${catatan ? " - " + catatan : ""}`,
        itemId: item.id,
      };
      state.cash.unshift(cashTx);
    }

    cloudRun(async () => {
      await window.WarungBackend.upsertItem(item);
      await window.WarungBackend.insertMutation(mut);
      if (cashTx) await window.WarungBackend.upsertCash(cashTx);
    });

    saveState();
    closeModal("modal-jual");
    showToast(`Penjualan ${item.nama} tercatat (${formatRp(totalMasuk)})`);
    renderAll();
  }

  function handleSaveKas(e) {
    e.preventDefault();
    const id = $("kas-id").value;
    const type = $("kas-type").value;
    const tanggal = $("kas-tanggal").value || todayISO();
    const kategori = $("kas-kategori").value;
    const nominal = Math.round(Number($("kas-nominal").value) || 0);
    const metode = $("kas-metode").value;
    const keterangan = $("kas-keterangan").value.trim();

    if (nominal <= 0 || !keterangan) {
      showToast("Lengkapi nominal dan keterangan", "error");
      return;
    }

    if (id) {
      const idx = state.cash.findIndex((c) => c.id === id);
      if (idx !== -1) {
        state.cash[idx] = { ...state.cash[idx], type, tanggal, kategori, nominal, metode, keterangan };
        const updatedTx = state.cash[idx];
        cloudRun(() => window.WarungBackend.upsertCash(updatedTx));
      }
      showToast("Transaksi kas diperbarui");
    } else {
      const linkedItemId = $("kas-item-id").value;
      let linkedItem = null;
      let linkedMut = null;
      if (linkedItemId) {
        const it = state.items.find((x) => x.id === linkedItemId);
        const qty = Number($("kas-item-qty").value) || 0;
        if (it && qty > 0) {
          if (type === "masuk") {
            if (qty > it.stok) {
              showToast(`Stok ${it.nama} tidak cukup (sisa ${formatQty(it.stok)} ${it.satuan})`, "error");
              return;
            }
            it.stok = Number((it.stok - qty).toFixed(2));
            linkedMut = addMutation({ tanggal, item: it, type: "keluar", qty, note: keterangan, skipCloud: true });
          } else {
            it.stok = Number((it.stok + qty).toFixed(2));
            linkedMut = addMutation({ tanggal, item: it, type: "masuk", qty, note: keterangan, skipCloud: true });
          }
          linkedItem = it;
        }
      }
      const newTx = { id: uid("kas"), tanggal, type, kategori, nominal, metode, keterangan, itemId: linkedItem ? linkedItem.id : null };
      state.cash.unshift(newTx);
      cloudRun(async () => {
        if (linkedItem) await window.WarungBackend.upsertItem(linkedItem);
        if (linkedMut) await window.WarungBackend.insertMutation(linkedMut);
        await window.WarungBackend.upsertCash(newTx);
      });
      showToast(type === "masuk" ? "Uang masuk berhasil dicatat" : "Pengeluaran berhasil dicatat");
    }

    saveState();
    closeModal("modal-kas");
    renderAll();
  }

  // ---------- Export & Backup ----------
  function downloadBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function csvCell(val) {
    const s = String(val ?? "").replace(/"/g, '""');
    return `"${s}"`;
  }

  function exportStokCSV() {
    const header = ["Kode", "Nama Barang", "Kategori", "Satuan", "Harga Beli", "Harga Jual", "Stok", "Batas Min", "Status", "Nilai Modal"];
    const rows = state.items.map((it) => [
      it.kode || "",
      it.nama,
      it.kategori,
      it.satuan,
      it.hargaBeli,
      it.hargaJual,
      it.stok,
      it.minStok,
      statusLabel(getStockStatus(it)),
      Math.round(it.stok * it.hargaBeli),
    ]);
    const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
    downloadBlob(csv, `stok-barang-${todayISO()}.csv`, "text/csv;charset=utf-8;");
    showToast("File CSV Stok Barang berhasil diunduh");
  }

  function exportKasCSV() {
    const header = ["Tanggal", "Tipe", "Kategori", "Metode", "Keterangan", "Nominal"];
    const rows = [...state.cash]
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
      .map((tx) => [
        tx.tanggal,
        tx.type === "masuk" ? "Uang Masuk" : "Pengeluaran",
        tx.kategori,
        tx.metode || "Tunai",
        tx.keterangan,
        tx.type === "masuk" ? tx.nominal : -tx.nominal,
      ]);
    const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
    downloadBlob(csv, `buku-kas-${todayISO()}.csv`, "text/csv;charset=utf-8;");
    showToast("File CSV Buku Kas berhasil diunduh");
  }

  function backupJSON() {
    downloadBlob(
      JSON.stringify(state, null, 2),
      `backup-warungku-${todayISO()}.json`,
      "application/json"
    );
    showToast("Backup lengkap JSON tersimpan");
  }

  function handleRestoreJSON(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.cash)) {
          throw new Error("Format tidak valid");
        }
        askConfirm(
          "Pulihkan Data Backup?",
          `Data saat ini akan diganti dengan ${parsed.items.length} barang dan ${parsed.cash.length} transaksi kas dari file backup.`,
          () => {
            state = {
              storeName: parsed.storeName || "Warung Saya",
              items: parsed.items,
              cash: parsed.cash,
              mutations: Array.isArray(parsed.mutations) ? parsed.mutations : [],
            };
            saveState();
            cloudRun(() => window.WarungBackend.replaceAllData(state));
            renderAll();
            showToast("Data berhasil dipulihkan dari backup");
          },
          "Ya, Pulihkan"
        );
      } catch (err) {
        showToast("File backup JSON tidak valid", "error");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  // ---------- Event Bindings ----------
  function bindEvents() {
    // Nav items
    document.querySelectorAll(".nav-item, .bnav-item").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    document.querySelectorAll("[data-goto]").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.goto));
    });

    // Topbar buttons
    $("quick-add-masuk").addEventListener("click", () => openKasModal("masuk"));
    $("quick-add-keluar").addEventListener("click", () => openKasModal("keluar"));

    // Dashboard quick pills
    document.querySelectorAll(".quick-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        const act = pill.dataset.action;
        if (act === "tambah-barang") openBarangModal();
        if (act === "restok-cepat") openRestokModal();
        if (act === "jual-cepat") openJualModal();
        if (act === "buka-laporan") exportKasCSV();
      });
    });

    // Stok toolbar
    $("btn-add-barang").addEventListener("click", () => openBarangModal());
    $("stok-search").addEventListener("input", renderStok);
    $("stok-filter-kategori").addEventListener("change", renderStok);
    $("stok-filter-status").addEventListener("change", renderStok);

    // Kas toolbar
    $("btn-kas-masuk").addEventListener("click", () => openKasModal("masuk"));
    $("btn-kas-keluar").addEventListener("click", () => openKasModal("keluar"));
    $("kas-search").addEventListener("input", renderKas);
    $("kas-filter-type").addEventListener("change", renderKas);
    $("kas-filter-month").addEventListener("change", renderKas);

    // Laporan actions
    $("btn-print-laporan").addEventListener("click", () => window.print());
    $("btn-export-stok-csv").addEventListener("click", exportStokCSV);
    $("btn-export-kas-csv").addEventListener("click", exportKasCSV);
    $("btn-backup-json").addEventListener("click", backupJSON);
    $("input-restore-json").addEventListener("change", handleRestoreJSON);

    $("btn-load-sample").addEventListener("click", () => {
      askConfirm(
        "Muat Data Contoh?",
        "Semua data saat ini akan diganti dengan data contoh warung sembako.",
        () => {
          state = buildSampleData();
          saveState();
          cloudRun(() => window.WarungBackend.replaceAllData(state));
          renderAll();
          showToast("Data contoh berhasil dimuat ulang");
        },
        "Muat Data Contoh"
      );
    });

    $("btn-clear-all").addEventListener("click", () => {
      askConfirm(
        "Kosongkan Semua Data?",
        "Semua stok barang, transaksi uang masuk/keluar, dan riwayat mutasi akan dihapus permanen. Pastikan Anda sudah menyimpan backup JSON jika perlu.",
        () => {
          state = { storeName: state.storeName, items: [], cash: [], mutations: [] };
          saveState();
          cloudRun(() => window.WarungBackend.clearAllData(state.storeName));
          renderAll();
          showToast("Semua data telah dikosongkan", "info");
        },
        "Hapus Semua"
      );
    });

    // Store name
    $("btn-edit-store-name").addEventListener("click", () => {
      $("store-name-input").value = state.storeName;
      openModal("modal-store");
    });

    $("form-store").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = $("store-name-input").value.trim();
      if (!name) return;
      state.storeName = name;
      saveState();
      cloudRun(() => window.WarungBackend.saveStoreName(name));
      closeModal("modal-store");
      renderAll();
      showToast("Nama warung disimpan");
    });

    // Forms
    $("form-barang").addEventListener("submit", handleSaveBarang);
    $("form-restok").addEventListener("submit", handleSaveRestok);
    $("form-jual").addEventListener("submit", handleSaveJual);
    $("form-kas").addEventListener("submit", handleSaveKas);

    // Live previews
    $("restok-barang-id").addEventListener("change", () => {
      const it = state.items.find((x) => x.id === $("restok-barang-id").value);
      if (it) $("restok-harga").value = it.hargaBeli;
      syncRestokPreview();
    });
    $("restok-qty").addEventListener("input", syncRestokPreview);
    $("restok-harga").addEventListener("input", syncRestokPreview);

    $("jual-barang-id").addEventListener("change", () => {
      const it = state.items.find((x) => x.id === $("jual-barang-id").value);
      if (it) $("jual-harga").value = it.hargaJual;
      syncJualPreview();
    });
    $("jual-qty").addEventListener("input", syncJualPreview);
    $("jual-harga").addEventListener("input", syncJualPreview);

    // Kas modal segmented toggle & item link
    document.querySelectorAll("#kas-type-toggle .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => setKasTypeUI(btn.dataset.type));
    });
    $("kas-item-id").addEventListener("change", updateKasItemLinkHelper);
    $("kas-item-qty").addEventListener("input", updateKasItemLinkHelper);

    // Close modals
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.close));
    });
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.classList.add("hidden");
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop:not(.hidden)").forEach((m) => m.classList.add("hidden"));
      }
    });

    // Confirm OK
    $("confirm-ok-btn").addEventListener("click", () => {
      closeModal("modal-confirm");
      if (typeof confirmCallback === "function") {
        const cb = confirmCallback;
        confirmCallback = null;
        cb();
      }
    });

    // Event delegation for dynamic rows
    document.body.addEventListener("click", (e) => {
      const restockBtn = e.target.closest("[data-restock-id]");
      if (restockBtn) return openRestokModal(restockBtn.dataset.restockId);

      const jualBtn = e.target.closest("[data-jual-id]");
      if (jualBtn) return openJualModal(jualBtn.dataset.jualId);

      const editItemBtn = e.target.closest("[data-edit-item]");
      if (editItemBtn) return openBarangModal(editItemBtn.dataset.editItem);

      const delItemBtn = e.target.closest("[data-del-item]");
      if (delItemBtn) {
        const it = state.items.find((x) => x.id === delItemBtn.dataset.delItem);
        if (!it) return;
        return askConfirm(
          "Hapus Barang?",
          `Barang "${it.nama}" akan dihapus dari daftar stok.`,
          () => {
            state.items = state.items.filter((x) => x.id !== it.id);
            saveState();
            cloudRun(() => window.WarungBackend.deleteItem(it.id));
            renderAll();
            showToast(`"${it.nama}" dihapus`, "info");
          },
          "Hapus"
        );
      }

      const qtyBtn = e.target.closest("[data-qty-delta]");
      if (qtyBtn) {
        const delta = Number(qtyBtn.dataset.qtyDelta);
        const it = state.items.find((x) => x.id === qtyBtn.dataset.itemId);
        if (!it) return;
        const next = Number((it.stok + delta).toFixed(2));
        if (next < 0) {
          showToast("Stok tidak boleh kurang dari 0", "error");
          return;
        }
        it.stok = next;
        const mut = addMutation({
          tanggal: todayISO(),
          item: it,
          type: delta > 0 ? "masuk" : "keluar",
          qty: Math.abs(delta),
          note: "Penyesuaian cepat (+/-)",
          skipCloud: true,
        });
        cloudRun(async () => {
          await window.WarungBackend.upsertItem(it);
          await window.WarungBackend.insertMutation(mut);
        });
        saveState();
        renderAll();
        return;
      }

      const editKasBtn = e.target.closest("[data-edit-kas]");
      if (editKasBtn) return openKasModal("masuk", editKasBtn.dataset.editKas);

      const delKasBtn = e.target.closest("[data-del-kas]");
      if (delKasBtn) {
        const tx = state.cash.find((c) => c.id === delKasBtn.dataset.delKas);
        if (!tx) return;
        return askConfirm(
          "Hapus Transaksi Kas?",
          `Catatan "${tx.keterangan}" (${formatRp(tx.nominal)}) akan dihapus dari Buku Kas.`,
          () => {
            state.cash = state.cash.filter((c) => c.id !== tx.id);
            saveState();
            cloudRun(() => window.WarungBackend.deleteCash(tx.id));
            renderAll();
            showToast("Transaksi kas dihapus", "info");
          },
          "Hapus"
        );
      }
    });
  }

  function setAuthModeUI(mode) {
    authMode = mode;
    $("auth-modal-title").textContent = mode === "login" ? "Masuk Akun Cloud" : "Daftar Akun Cloud Baru";
    $("auth-submit-btn").textContent = mode === "login" ? "Masuk" : "Daftar";
    $("auth-error").classList.add("hidden");
    document.querySelectorAll("#auth-mode-toggle .seg-btn").forEach((btn) => {
      btn.classList.remove("active-masuk");
      if (btn.dataset.authMode === mode) btn.classList.add("active-masuk");
    });
  }

  function bindCloudEvents() {
    $("btn-cloud-auth").addEventListener("click", () => {
      $("form-auth").reset();
      setAuthModeUI("login");
      openModal("modal-auth");
    });

    $("mobile-cloud-btn").addEventListener("click", () => {
      const wb = window.WarungBackend;
      if (!wb || !wb.isConfigured) return;
      const user = wb.getUser();
      if (!user) {
        $("form-auth").reset();
        setAuthModeUI("login");
        openModal("modal-auth");
      } else {
        askConfirm(
          "Akun Cloud Terhubung",
          `Masuk sebagai ${user.email}. Ingin keluar dari akun Cloud atau sinkronkan ulang data?`,
          async () => {
            await wb.signOut();
            updateCloudUI();
            showToast("Berhasil keluar dari Cloud", "info");
          },
          "Keluar Akun"
        );
      }
    });

    document.querySelectorAll("#auth-mode-toggle .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => setAuthModeUI(btn.dataset.authMode));
    });

    $("form-auth").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = $("auth-email").value.trim();
      const password = $("auth-password").value;
      const errBox = $("auth-error");
      const btn = $("auth-submit-btn");
      errBox.classList.add("hidden");
      btn.disabled = true;

      try {
        if (authMode === "login") {
          await window.WarungBackend.signIn(email, password);
          closeModal("modal-auth");
          updateCloudUI();
          await pullFromCloud(true);
        } else {
          const res = await window.WarungBackend.signUp(email, password);
          if (res.session) {
            closeModal("modal-auth");
            updateCloudUI();
            await pullFromCloud(false);
            showToast("Akun Cloud dibuat & langsung terhubung!");
          } else {
            showToast("Pendaftaran berhasil! Cek email Anda untuk verifikasi.", "info");
            setAuthModeUI("login");
          }
        }
      } catch (err) {
        errBox.textContent = err.message || "Gagal memproses akun. Periksa email & password.";
        errBox.classList.remove("hidden");
      } finally {
        btn.disabled = false;
      }
    });

    $("btn-cloud-sync").addEventListener("click", () => pullFromCloud(true));

    $("btn-cloud-logout").addEventListener("click", () => {
      askConfirm(
        "Keluar dari Akun Cloud?",
        "Data di Cloud tetap aman. Di perangkat ini Anda bisa login kembali kapan saja.",
        async () => {
          await window.WarungBackend.signOut();
          updateCloudUI();
          showToast("Berhasil keluar dari Cloud", "info");
        },
        "Keluar"
      );
    });

    $("btn-upload-local-cloud").addEventListener("click", () => {
      askConfirm(
        "Kirim Data Lokal ke Cloud?",
        `Data di Cloud untuk akun ini akan diganti dengan data yang tampil sekarang (${state.items.length} barang, ${state.cash.length} transaksi kas).`,
        async () => {
          try {
            await window.WarungBackend.replaceAllData(state);
            showToast("Data berhasil diunggah ke Neon DB!");
          } catch (err) {
            showToast(`Gagal mengunggah: ${err.message || "cek koneksi"}`, "error");
          }
        },
        "Ya, Unggah"
      );
    });
  }

  async function initCloud() {
    updateCloudUI();
    if (isDemoMode || !window.WarungBackend) return;
    try {
      const user = await window.WarungBackend.initSession(() => {
        updateCloudUI();
      });
      updateCloudUI();
      if (user) {
        await pullFromCloud(false);
      }
    } catch (err) {
      console.warn("Gagal inisialisasi Neon DB backend:", err);
    }
  }

  // ---------- Init ----------
  populateStaticSelects();
  loadState();
  bindEvents();
  bindCloudEvents();
  renderAll();
  initCloud();
})();
