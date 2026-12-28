(() => {
  const STORAGE_KEY = "kho_bai_hat_karaoke_v1";
  const MIN_FULL_LYRICS_WORDS = 8;

  let songs = [];
  let selectedArtist = "";
  let activeViewId = null;
  let pendingImport = null;

  const $ = (id) => document.getElementById(id);

  const els = {
    statTotal: $("statTotal"),
    statArtists: $("statArtists"),
    statTopArtistHint: $("statTopArtistHint"),
    statWithLyrics: $("statWithLyrics"),
    statMissingLyrics: $("statMissingLyrics"),
    lyricsProgress: $("lyricsProgress"),
    statLyricsPercent: $("statLyricsPercent"),
    topArtists: $("topArtists"),
    btnClearArtist: $("btnClearArtist"),
    searchInput: $("searchInput"),
    filterLyrics: $("filterLyrics"),
    sortBy: $("sortBy"),
    btnAdd: $("btnAdd"),
    fileImport: $("fileImport"),
    btnExportJson: $("btnExportJson"),
    btnExportCsv: $("btnExportCsv"),
    btnResetDemo: $("btnResetDemo"),
    resultCount: $("resultCount"),
    saveStatus: $("saveStatus"),
    tableBody: $("songTableBody"),
    emptyState: $("emptyState"),
    editModal: $("editModal"),
    editModalTitle: $("editModalTitle"),
    songForm: $("songForm"),
    fieldId: $("fieldId"),
    fieldStt: $("fieldStt"),
    fieldTitle: $("fieldTitle"),
    fieldArtist: $("fieldArtist"),
    fieldLyrics: $("fieldLyrics"),
    artistSuggestions: $("artistSuggestions"),
    lyricsCounter: $("lyricsCounter"),
    dupWarning: $("dupWarning"),
    viewModal: $("viewModal"),
    viewStt: $("viewStt"),
    viewModalTitle: $("viewModalTitle"),
    viewArtist: $("viewArtist"),
    viewLyrics: $("viewLyrics"),
    viewMeta: $("viewMeta"),
    btnCopyLyrics: $("btnCopyLyrics"),
    btnEditFromView: $("btnEditFromView"),
    importModal: $("importModal"),
    importSummary: $("importSummary"),
    btnConfirmImport: $("btnConfirmImport"),
    toast: $("toast")
  };

  function generateId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "song_" + Date.now() + "_" + Math.random().toString(36).slice(2, 9);
  }

  function normalizeText(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function makeDupKey(title, artist) {
    return `${normalizeText(title)}__${normalizeText(artist)}`;
  }

  function countLyricsStats(lyrics) {
    const clean = String(lyrics || "").trim();
    if (!clean) return { lines: 0, words: 0, chars: 0 };
    const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
    const words = clean.split(/\s+/).filter(Boolean).length;
    return { lines, words, chars: clean.length };
  }

  function hasFullLyrics(song) {
    const { words } = countLyricsStats(song.loi_bai_hat);
    return words >= MIN_FULL_LYRICS_WORDS;
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function formatDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      els.toast.hidden = true;
    }, 2800);
  }

  function normalizeSongRecord(raw, fallbackStt) {
    const sttNum = Number(
      raw.stt ?? raw.STT ?? raw["Số thứ tự"] ?? raw["so_thu_tu"] ?? raw.index ?? fallbackStt
    );
    return {
      id: raw.id || generateId(),
      stt: Number.isFinite(sttNum) && sttNum > 0 ? Math.floor(sttNum) : fallbackStt,
      ten_bai_hat: String(
        raw.ten_bai_hat ?? raw.title ?? raw["Tên bài hát"] ?? raw.name ?? ""
      ).trim(),
      ca_si: String(
        raw.ca_si ?? raw.artist ?? raw["Ca sĩ được ưa chuộng nhất"] ?? raw["Ca sĩ"] ?? raw.singer ?? ""
      ).trim(),
      loi_bai_hat: String(
        raw.loi_bai_hat ?? raw.lyrics ?? raw["Lời bài hát đầy đủ"] ?? raw["Lời bài hát"] ?? ""
      ).replace(/\r\n/g, "\n"),
      updated_at: raw.updated_at || raw.updatedAt || new Date().toISOString()
    };
  }

  function loadSongs() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((item, i) => normalizeSongRecord(item, i + 1));
        }
      }
    } catch (err) {
      console.warn("Không đọc được localStorage:", err);
    }
    const seed = Array.isArray(window.INITIAL_KARAOKE_SONGS) ? window.INITIAL_KARAOKE_SONGS : [];
    return seed.map((item, i) => normalizeSongRecord(item, i + 1));
  }

  function saveSongs(statusText = "Đã tự động lưu cục bộ") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(songs));
      els.saveStatus.textContent = `${statusText} • ${new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      })}`;
    } catch (err) {
      els.saveStatus.textContent = "Lỗi lưu localStorage (dung lượng đầy?)";
      showToast("Không thể lưu cục bộ: dữ liệu quá lớn.");
    }
  }

  function getNextStt() {
    const maxStt = songs.reduce((max, s) => (s.stt > max ? s.stt : max), 0);
    return maxStt + 1;
  }

  function updateArtistDatalist() {
    const unique = [...new Set(songs.map((s) => s.ca_si).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "vi")
    );
    els.artistSuggestions.innerHTML = unique
      .map((name) => `<option value="${escapeHtml(name)}"></option>`)
      .join("");
  }

  function renderStats() {
    const total = songs.length;
    const withLyrics = songs.filter(hasFullLyrics).length;
    const missing = total - withLyrics;
    const pct = total ? Math.round((withLyrics / total) * 100) : 0;

    const artistCounts = new Map();
    for (const s of songs) {
      const name = s.ca_si || "Chưa rõ ca sĩ";
      artistCounts.set(name, (artistCounts.get(name) || 0) + 1);
    }
    const sortedArtists = [...artistCounts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "vi")
    );

    els.statTotal.textContent = total.toLocaleString("vi-VN");
    els.statArtists.textContent = artistCounts.size.toLocaleString("vi-VN");
    els.statTopArtistHint.textContent = sortedArtists.length
      ? `Nhiều nhất: ${sortedArtists[0][0]} (${sortedArtists[0][1]} bài)`
      : "Chưa có dữ liệu";
    els.statWithLyrics.textContent = withLyrics.toLocaleString("vi-VN");
    els.statMissingLyrics.textContent = missing.toLocaleString("vi-VN");
    els.lyricsProgress.style.width = `${pct}%`;
    els.statLyricsPercent.textContent = `${pct}% hoàn thiện lời`;

    if (sortedArtists.length === 0) {
      els.topArtists.innerHTML = `<span class="stat-hint">Chưa có ca sĩ nào trong kho.</span>`;
    } else {
      els.topArtists.innerHTML = sortedArtists
        .slice(0, 12)
        .map(([name, count]) => {
          const isActive = selectedArtist === name;
          return `
            <button type="button" class="chip ${isActive ? "active" : ""}" data-artist="${escapeHtml(name)}">
              <span>${escapeHtml(name)}</span>
              <span class="chip-count">${count}</span>
            </button>
          `;
        })
        .join("");
    }
    els.btnClearArtist.hidden = !selectedArtist;
    updateArtistDatalist();
  }

  function getFilteredSongs() {
    const q = normalizeText(els.searchInput.value);
    const lyricsMode = els.filterLyrics.value;
    const sortMode = els.sortBy.value;

    const filtered = songs.filter((song) => {
      if (selectedArtist && (song.ca_si || "Chưa rõ ca sĩ") !== selectedArtist) return false;
      const full = hasFullLyrics(song);
      if (lyricsMode === "has" && !full) return false;
      if (lyricsMode === "missing" && full) return false;
      if (!q) return true;
      const haystack = normalizeText(`${song.stt} ${song.ten_bai_hat} ${song.ca_si} ${song.loi_bai_hat}`);
      return haystack.includes(q);
    });

    filtered.sort((a, b) => {
      switch (sortMode) {
        case "stt_desc":
          return b.stt - a.stt;
        case "title_asc":
          return a.ten_bai_hat.localeCompare(b.ten_bai_hat, "vi");
        case "artist_asc":
          return a.ca_si.localeCompare(b.ca_si, "vi") || a.ten_bai_hat.localeCompare(b.ten_bai_hat, "vi");
        case "updated_desc":
          return new Date(b.updated_at || 0) - new Date(a.updated_at || 0);
        case "stt_asc":
        default:
          return a.stt - b.stt;
      }
    });

    return filtered;
  }

  function renderTable() {
    const list = getFilteredSongs();
    els.resultCount.textContent = `Hiển thị ${list.length.toLocaleString("vi-VN")} / ${songs.length.toLocaleString("vi-VN")} bài hát${
      selectedArtist ? ` • Lọc ca sĩ: ${selectedArtist}` : ""
    }`;

    if (list.length === 0) {
      els.tableBody.innerHTML = "";
      els.emptyState.hidden = false;
      return;
    }

    els.emptyState.hidden = true;
    els.tableBody.innerHTML = list
      .map((song) => {
        const { lines, words } = countLyricsStats(song.loi_bai_hat);
        const full = hasFullLyrics(song);
        const preview = song.loi_bai_hat.trim()
          ? escapeHtml(song.loi_bai_hat.trim())
          : `<em style="color: var(--text-muted)">Chưa nhập lời bài hát</em>`;

        return `
          <tr data-id="${escapeHtml(song.id)}">
            <td class="col-stt"><span class="stt-pill">${song.stt}</span></td>
            <td class="col-title">
              <span class="song-title">${escapeHtml(song.ten_bai_hat)}</span>
              <span class="song-date">Cập nhật: ${escapeHtml(formatDate(song.updated_at))}</span>
            </td>
            <td class="col-artist">${escapeHtml(song.ca_si)}</td>
            <td class="col-lyrics">
              <div class="lyrics-preview">${preview}</div>
              <div class="lyrics-badges">
                <span class="badge ${full ? "badge-ok" : "badge-warn"}">
                  ${full ? "Đủ lời" : words === 0 ? "Chưa có lời" : "Lời ngắn"}
                </span>
                <span class="counter">${lines} dòng · ${words} từ</span>
              </div>
            </td>
            <td class="col-actions">
              <div class="action-group">
                <button type="button" class="btn btn-secondary btn-sm" data-action="view" data-id="${escapeHtml(song.id)}">Xem</button>
                <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${escapeHtml(song.id)}">Sửa</button>
                <button type="button" class="btn btn-danger btn-sm" data-action="delete" data-id="${escapeHtml(song.id)}">Xoá</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function render() {
    renderStats();
    renderTable();
  }

  function openModal(id) {
    $(id).hidden = false;
  }

  function closeModal(id) {
    $(id).hidden = true;
  }

  function updateLyricsCounter() {
    const { lines, words } = countLyricsStats(els.fieldLyrics.value);
    els.lyricsCounter.textContent = `${lines} dòng · ${words} từ`;
  }

  function checkDuplicateWarning() {
    const currentId = els.fieldId.value;
    const title = els.fieldTitle.value.trim();
    const artist = els.fieldArtist.value.trim();
    if (!title || !artist) {
      els.dupWarning.hidden = true;
      return;
    }
    const key = makeDupKey(title, artist);
    const dup = songs.find((s) => s.id !== currentId && makeDupKey(s.ten_bai_hat, s.ca_si) === key);
    if (dup) {
      els.dupWarning.textContent = `Cảnh báo trùng lặp: đã có bài "${dup.ten_bai_hat}" - ${dup.ca_si} (STT #${dup.stt}).`;
      els.dupWarning.hidden = false;
    } else {
      els.dupWarning.hidden = true;
    }
  }

  function openAddModal() {
    els.editModalTitle.textContent = "Thêm bài hát mới";
    els.fieldId.value = "";
    els.fieldStt.value = getNextStt();
    els.fieldTitle.value = "";
    els.fieldArtist.value = selectedArtist || "";
    els.fieldLyrics.value = "";
    els.dupWarning.hidden = true;
    updateLyricsCounter();
    openModal("editModal");
    els.fieldTitle.focus();
  }

  function openEditModal(id) {
    const song = songs.find((s) => s.id === id);
    if (!song) return;
    els.editModalTitle.textContent = `Sửa bài hát (STT #${song.stt})`;
    els.fieldId.value = song.id;
    els.fieldStt.value = song.stt;
    els.fieldTitle.value = song.ten_bai_hat;
    els.fieldArtist.value = song.ca_si;
    els.fieldLyrics.value = song.loi_bai_hat;
    els.dupWarning.hidden = true;
    updateLyricsCounter();
    checkDuplicateWarning();
    openModal("editModal");
    els.fieldTitle.focus();
  }

  function openViewModal(id) {
    const song = songs.find((s) => s.id === id);
    if (!song) return;
    activeViewId = id;
    const { lines, words, chars } = countLyricsStats(song.loi_bai_hat);
    els.viewStt.textContent = `STT #${song.stt}`;
    els.viewModalTitle.textContent = song.ten_bai_hat;
    els.viewArtist.textContent = `Ca sĩ được ưa chuộng nhất: ${song.ca_si}`;
    els.viewLyrics.textContent = song.loi_bai_hat.trim() || "(Chưa có lời bài hát)";
    els.viewMeta.textContent = `${lines} dòng · ${words} từ · ${chars} ký tự`;
    openModal("viewModal");
  }

  function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function getExportPayload() {
    const ordered = [...songs].sort((a, b) => a.stt - b.stt);
    return ordered.map((s) => ({
      stt: s.stt,
      ten_bai_hat: s.ten_bai_hat,
      ca_si: s.ca_si,
      loi_bai_hat: s.loi_bai_hat,
      updated_at: s.updated_at
    }));
  }

  function exportJson() {
    const data = getExportPayload();
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(
      JSON.stringify(data, null, 2),
      `kho-bai-hat-karaoke-${stamp}.json`,
      "application/json;charset=utf-8"
    );
    showToast(`Đã xuất ${data.length} bài hát ra tệp JSON.`);
  }

  function csvEscape(value) {
    const str = String(value ?? "").replace(/\r?\n/g, "\r\n");
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportCsv() {
    const data = getExportPayload();
    const header = [
      "STT",
      "Tên bài hát",
      "Ca sĩ được ưa chuộng nhất",
      "Lời bài hát đầy đủ",
      "Cập nhật"
    ];
    const rows = data.map((s) =>
      [s.stt, s.ten_bai_hat, s.ca_si, s.loi_bai_hat, s.updated_at].map(csvEscape).join(",")
    );
    // Thêm UTF-8 BOM để Microsoft Excel đọc đúng tiếng Việt có dấu
    const csv = "\uFEFF" + [header.map(csvEscape).join(","), ...rows].join("\r\n");
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(csv, `kho-bai-hat-karaoke-${stamp}.csv`, "text/csv;charset=utf-8");
    showToast(`Đã xuất ${data.length} bài hát ra tệp CSV.`);
  }

  function parseCsv(text) {
    const clean = text.replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"' && clean[i + 1] === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(field);
          field = "";
        } else if (ch === "\n") {
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
        } else if (ch !== "\r") {
          field += ch;
        }
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    if (rows.length < 2) return [];

    const headers = rows[0].map((h) => h.trim());
    return rows
      .slice(1)
      .filter((r) => r.some((cell) => String(cell).trim().length > 0))
      .map((r, idx) => {
        const obj = {};
        headers.forEach((h, i) => {
          obj[h] = r[i] ?? "";
        });
        return normalizeSongRecord(obj, idx + 1);
      });
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || "");
        let imported = [];
        if (file.name.toLowerCase().endsWith(".csv") || file.type === "text/csv") {
          imported = parseCsv(text);
        } else {
          const parsed = JSON.parse(text);
          const list = Array.isArray(parsed) ? parsed : parsed.songs;
          if (!Array.isArray(list)) {
            throw new Error("Tệp JSON phải là mảng bài hát hoặc đối tượng có khóa 'songs'.");
          }
          imported = list.map((item, i) => normalizeSongRecord(item, i + 1));
        }

        imported = imported.filter((s) => s.ten_bai_hat && s.ca_si);
        if (imported.length === 0) {
          showToast("Không tìm thấy bài hát hợp lệ (cần có Tên bài hát & Ca sĩ).");
          return;
        }

        const existingKeys = new Set(songs.map((s) => makeDupKey(s.ten_bai_hat, s.ca_si)));
        const duplicateCount = imported.filter((s) =>
          existingKeys.has(makeDupKey(s.ten_bai_hat, s.ca_si))
        ).length;

        pendingImport = imported;
        els.importSummary.textContent = `Đọc được ${imported.length} bài hát hợp lệ từ "${file.name}" (${
          imported.length - duplicateCount
        } bài mới, ${duplicateCount} bài trùng tên + ca sĩ).`;
        openModal("importModal");
      } catch (err) {
        showToast("Lỗi đọc tệp nhập: " + err.message);
      } finally {
        els.fileImport.value = "";
      }
    };
    reader.readAsText(file, "utf-8");
  }

  function applyImport() {
    if (!pendingImport) return;
    const mode = document.querySelector('input[name="importMode"]:checked')?.value || "merge";

    if (mode === "replace") {
      songs = pendingImport.map((s, idx) => ({
        ...s,
        id: s.id || generateId(),
        stt: s.stt || idx + 1
      }));
      selectedArtist = "";
    } else {
      const byKey = new Map(songs.map((s) => [makeDupKey(s.ten_bai_hat, s.ca_si), s]));
      let nextStt = getNextStt();
      for (const item of pendingImport) {
        const key = makeDupKey(item.ten_bai_hat, item.ca_si);
        if (byKey.has(key)) {
          const existing = byKey.get(key);
          if (item.loi_bai_hat.trim()) {
            existing.loi_bai_hat = item.loi_bai_hat;
          }
          existing.updated_at = new Date().toISOString();
        } else {
          const sttExists = songs.some((s) => s.stt === item.stt);
          const created = {
            ...item,
            id: generateId(),
            stt: sttExists ? nextStt++ : item.stt,
            updated_at: item.updated_at || new Date().toISOString()
          };
          songs.push(created);
          byKey.set(key, created);
          if (created.stt >= nextStt) nextStt = created.stt + 1;
        }
      }
    }

    pendingImport = null;
    closeModal("importModal");
    saveSongs("Đã nhập & lưu dữ liệu");
    render();
    showToast("Cập nhật kho bài hát thành công!");
  }

  // Event bindings
  els.btnAdd.addEventListener("click", openAddModal);
  els.btnExportJson.addEventListener("click", exportJson);
  els.btnExportCsv.addEventListener("click", exportCsv);
  els.fileImport.addEventListener("change", (e) => handleImportFile(e.target.files?.[0]));
  els.btnConfirmImport.addEventListener("click", applyImport);

  els.btnResetDemo.addEventListener("click", () => {
    if (!confirm("Khôi phục lại 3 bài hát mẫu? Danh sách hiện tại trên trình duyệt sẽ bị thay thế.")) {
      return;
    }
    localStorage.removeItem(STORAGE_KEY);
    selectedArtist = "";
    songs = loadSongs();
    saveSongs("Đã khôi phục mẫu");
    render();
    showToast("Đã khôi phục dữ liệu mẫu.");
  });

  els.searchInput.addEventListener("input", renderTable);
  els.filterLyrics.addEventListener("change", renderTable);
  els.sortBy.addEventListener("change", renderTable);

  els.statMissingLyrics.closest(".stat-card").classList.add("clickable");
  els.statMissingLyrics.closest(".stat-card").addEventListener("click", () => {
    els.filterLyrics.value = els.filterLyrics.value === "missing" ? "all" : "missing";
    renderTable();
  });

  els.topArtists.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-artist]");
    if (!chip) return;
    const artist = chip.dataset.artist;
    selectedArtist = selectedArtist === artist ? "" : artist;
    render();
  });

  els.btnClearArtist.addEventListener("click", () => {
    selectedArtist = "";
    render();
  });

  els.tableBody.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === "view") openViewModal(id);
    if (action === "edit") openEditModal(id);
    if (action === "delete") {
      const target = songs.find((s) => s.id === id);
      if (!target) return;
      if (!confirm(`Xoá bài "${target.ten_bai_hat}" - ${target.ca_si} (STT #${target.stt})?`)) return;
      songs = songs.filter((s) => s.id !== id);
      saveSongs("Đã xoá bài hát");
      render();
      showToast(`Đã xoá "${target.ten_bai_hat}".`);
    }
  });

  els.fieldLyrics.addEventListener("input", updateLyricsCounter);
  els.fieldTitle.addEventListener("input", checkDuplicateWarning);
  els.fieldArtist.addEventListener("input", checkDuplicateWarning);

  els.songForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = els.fieldId.value;
    const stt = Math.max(1, Math.floor(Number(els.fieldStt.value) || getNextStt()));
    const title = els.fieldTitle.value.trim();
    const artist = els.fieldArtist.value.trim();
    const lyrics = els.fieldLyrics.value.replace(/\r\n/g, "\n").trim();

    if (!title || !artist) {
      showToast("Vui lòng nhập đầy đủ Tên bài hát và Ca sĩ.");
      return;
    }

    if (id) {
      const target = songs.find((s) => s.id === id);
      if (target) {
        target.stt = stt;
        target.ten_bai_hat = title;
        target.ca_si = artist;
        target.loi_bai_hat = lyrics;
        target.updated_at = new Date().toISOString();
      }
      showToast(`Đã cập nhật "${title}".`);
    } else {
      songs.push({
        id: generateId(),
        stt,
        ten_bai_hat: title,
        ca_si: artist,
        loi_bai_hat: lyrics,
        updated_at: new Date().toISOString()
      });
      showToast(`Đã thêm "${title}" (STT #${stt}).`);
    }

    closeModal("editModal");
    saveSongs("Đã lưu thay đổi");
    render();
  });

  els.btnCopyLyrics.addEventListener("click", async () => {
    const song = songs.find((s) => s.id === activeViewId);
    if (!song) return;
    try {
      await navigator.clipboard.writeText(song.loi_bai_hat);
      showToast("Đã sao chép lời bài hát.");
    } catch {
      showToast("Không thể sao chép tự động, bạn hãy bôi đen và nhấn Ctrl+C.");
    }
  });

  els.btnEditFromView.addEventListener("click", () => {
    const id = activeViewId;
    closeModal("viewModal");
    if (id) openEditModal(id);
  });

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.close));
  });

  document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.hidden = true;
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      ["editModal", "viewModal", "importModal"].forEach((id) => {
        if (!$(id).hidden) closeModal(id);
      });
    }
    if (
      e.key === "/" &&
      document.activeElement?.tagName !== "INPUT" &&
      document.activeElement?.tagName !== "TEXTAREA" &&
      els.editModal.hidden &&
      els.viewModal.hidden &&
      els.importModal.hidden
    ) {
      e.preventDefault();
      els.searchInput.focus();
    }
  });

  songs = loadSongs();
  render();
})();
