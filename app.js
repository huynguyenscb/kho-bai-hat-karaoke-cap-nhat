(() => {
  const STORAGE_KEY = "kho_bai_hat_karaoke_v2";
  const META_KEY = "kho_bai_hat_karaoke_meta_v1";
  const PAGE_SIZE = 100;
  const LOCAL_APP_VERSION = "1.1.0";
  const DEFAULT_CATALOG_VERSION = "2026.12.29-1";
  const GITHUB_REPO = "https://github.com/huynguyenscb/kho-bai-hat-karaoke-cap-nhat";
  const GITHUB_RAW_BASE = "https://raw.githubusercontent.com/huynguyenscb/kho-bai-hat-karaoke-cap-nhat/main";

  let songs = [];
  let activeCat = "all"; // 'all' | 'vn' | 'foreign_vn' | 'about'
  let selectedArtist = "";
  let quickCueMode = false;
  let currentPage = 1;
  let activeViewId = null;
  let pendingImport = null;

  const $ = (id) => document.getElementById(id);

  const els = {
    tabCountAll: $("tabCountAll"),
    tabCountVn: $("tabCountVn"),
    tabCountFn: $("tabCountFn"),
    statTotal: $("statTotal"),
    statSplitHint: $("statSplitHint"),
    statArtists: $("statArtists"),
    statTopArtistHint: $("statTopArtistHint"),
    statWithLyrics: $("statWithLyrics"),
    statMissingLyrics: $("statMissingLyrics"),
    lyricsProgress: $("lyricsProgress"),
    statLyricsPercent: $("statLyricsPercent"),
    cardMissing: $("cardMissing"),
    topArtists: $("topArtists"),
    btnClearArtist: $("btnClearArtist"),
    searchInput: $("searchInput"),
    filterGenre: $("filterGenre"),
    filterLyrics: $("filterLyrics"),
    sortBy: $("sortBy"),
    btnAdd: $("btnAdd"),
    fileImport: $("fileImport"),
    btnExportVn: $("btnExportVn"),
    btnExportFn: $("btnExportFn"),
    btnExportCsv: $("btnExportCsv"),
    btnExportVkara: $("btnExportVkara"),
    btnQuickCueMode: $("btnQuickCueMode"),
    btnResetDemo: $("btnResetDemo"),
    resultCount: $("resultCount"),
    saveStatus: $("saveStatus"),
    tableBody: $("songTableBody"),
    emptyState: $("emptyState"),
    pagination: $("pagination"),
    btnPrevPage: $("btnPrevPage"),
    btnNextPage: $("btnNextPage"),
    pageInfo: $("pageInfo"),
    editModal: $("editModal"),
    editModalTitle: $("editModalTitle"),
    songForm: $("songForm"),
    fieldId: $("fieldId"),
    fieldStt: $("fieldStt"),
    fieldCategory: $("fieldCategory"),
    fieldTitle: $("fieldTitle"),
    fieldArtist: $("fieldArtist"),
    fieldGenre: $("fieldGenre"),
    fieldOriginalTitle: $("fieldOriginalTitle"),
    groupOriginalTitle: $("groupOriginalTitle"),
    fieldLyrics: $("fieldLyrics"),
    artistSuggestions: $("artistSuggestions"),
    genreSuggestions: $("genreSuggestions"),
    lyricsCounter: $("lyricsCounter"),
    dupWarning: $("dupWarning"),
    viewModal: $("viewModal"),
    viewStt: $("viewStt"),
    viewCatBadge: $("viewCatBadge"),
    viewModalTitle: $("viewModalTitle"),
    viewArtist: $("viewArtist"),
    viewOrigin: $("viewOrigin"),
    viewLyrics: $("viewLyrics"),
    viewMeta: $("viewMeta"),
    btnCopyLyrics: $("btnCopyLyrics"),
    btnEditFromView: $("btnEditFromView"),
    importModal: $("importModal"),
    importSummary: $("importSummary"),
    btnConfirmImport: $("btnConfirmImport"),
    catalogWorkspace: $("catalogWorkspace"),
    aboutPanel: $("aboutPanel"),
    localAppVersion: $("localAppVersion"),
    localCatalogVersion: $("localCatalogVersion"),
    netStatusBadge: $("netStatusBadge"),
    chkKeepLocalLyrics: $("chkKeepLocalLyrics"),
    btnCheckUpdate: $("btnCheckUpdate"),
    btnOpenRelease: $("btnOpenRelease"),
    updateStatusBox: $("updateStatusBox"),
    remoteInfoGrid: $("remoteInfoGrid"),
    remoteAppVer: $("remoteAppVer"),
    remoteCatVer: $("remoteCatVer"),
    lastSyncTime: $("lastSyncTime"),
    remoteNotes: $("remoteNotes"),
    toast: $("toast")
  };

  function generateUid(prefix = "song") {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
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

  function normalizeCategory(rawCat, fileHint = "") {
    const c = normalizeText(rawCat);
    if (c === "foreign_vn" || c === "foreign" || c.includes("ngoai")) return "foreign_vn";
    if (c === "vn" || c.includes("viet")) return "vn";
    const f = normalizeText(fileHint);
    if (f.includes("ngoai") || f.includes("foreign")) return "foreign_vn";
    return "vn";
  }

  function catLabel(cat) {
    return cat === "foreign_vn" ? "Nhạc ngoại lời Việt" : "Nhạc Việt";
  }

  function makeDupKey(title, cat) {
    return `${cat}__${normalizeText(title)}`;
  }

  function countLyricsStats(lyrics) {
    const clean = String(lyrics || "").trim();
    if (!clean) return { lines: 0, words: 0, chars: 0 };
    const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
    const words = clean.split(/\s+/).filter(Boolean).length;
    return { lines, words, chars: clean.length };
  }

  function hasAnyLyrics(song) {
    return countLyricsStats(song.loi_bai_hat).words > 0;
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      els.toast.hidden = true;
    }, 3000);
  }

  function normalizeSongRecord(raw, fallbackStt, fileHint = "") {
    const cat = normalizeCategory(raw.phan_loai ?? raw.category ?? raw["Phân loại"], fileHint);
    const sttNum = Number(
      raw.stt ?? raw.STT ?? raw["Số thứ tự"] ?? raw["so_thu_tu"] ?? raw.index ?? fallbackStt
    );
    const artistVal = Array.isArray(raw.artists)
      ? raw.artists.join(" & ")
      : String(
          raw.ca_si ?? raw.artist ?? raw["Ca sĩ được ưa chuộng nhất"] ?? raw["Ca sĩ"] ?? raw.singer ?? ""
        ).trim();
    const lyricsVal = Array.isArray(raw.lyricCues)
      ? raw.lyricCues.join("\n")
      : String(
          raw.loi_bai_hat ?? raw.lyrics ?? raw["Lời bài hát đầy đủ"] ?? raw["Lời bài hát"] ?? ""
        ).replace(/\r\n/g, "\n");
    const stt = Number.isFinite(sttNum) && sttNum > 0 ? Math.floor(sttNum) : fallbackStt;
    const prefix = cat === "foreign_vn" ? "fn" : "vn";
    return {
      id: raw.id || `${prefix}-${String(stt).padStart(4, "0")}`,
      stt,
      ten_bai_hat: String(raw.ten_bai_hat ?? raw.title ?? raw["Tên bài hát"] ?? raw.name ?? "").trim(),
      ca_si: artistVal,
      phan_loai: cat,
      the_loai: String(raw.the_loai ?? raw.genre ?? raw["Thể loại"] ?? "").trim(),
      ten_goc: String(
        raw.ten_goc ?? raw.originalTitle ?? raw["Nguồn gốc / Tên gốc"] ?? raw["Tên gốc"] ?? ""
      ).trim(),
      loi_bai_hat: lyricsVal,
      updated_at: raw.updated_at || raw.updatedAt || new Date().toISOString()
    };
  }

  function loadDefaultSeed() {
    const vn = Array.isArray(window.NHAC_VIET_SONGS) ? window.NHAC_VIET_SONGS : [];
    const fn = Array.isArray(window.NHAC_NGOAI_SONGS) ? window.NHAC_NGOAI_SONGS : [];
    return [
      ...vn.map((s, i) => normalizeSongRecord({ ...s, phan_loai: "vn" }, i + 1)),
      ...fn.map((s, i) => normalizeSongRecord({ ...s, phan_loai: "foreign_vn" }, i + 1))
    ];
  }

  function loadSongs() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item, i) => normalizeSongRecord(item, i + 1));
        }
      }
    } catch (err) {
      console.warn("Không đọc được localStorage:", err);
    }
    return loadDefaultSeed();
  }

  function saveSongs(statusText = "Đã tự động lưu cục bộ") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(songs));
      els.saveStatus.textContent = `${statusText} • ${new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      })}`;
    } catch {
      els.saveStatus.textContent = "Cảnh báo: bộ nhớ trình duyệt đầy, hãy Xuất JSON!";
      showToast("Không lưu được localStorage — hãy bấm Xuất JSON để sao lưu.");
    }
  }

  function getNextSttForCat(cat) {
    return songs
      .filter((s) => s.phan_loai === cat)
      .reduce((max, s) => (s.stt > max ? s.stt : max), 0) + 1;
  }

  function getScopedByTab() {
    if (activeCat === "all") return songs;
    return songs.filter((s) => s.phan_loai === activeCat);
  }

  function updateDatalistsAndGenres() {
    const scoped = getScopedByTab();
    const artists = [...new Set(songs.map((s) => s.ca_si).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "vi")
    );
    els.artistSuggestions.innerHTML = artists
      .map((a) => `<option value="${escapeHtml(a)}"></option>`)
      .join("");

    const allGenres = [...new Set(songs.map((s) => s.the_loai).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "vi")
    );
    els.genreSuggestions.innerHTML = allGenres
      .map((g) => `<option value="${escapeHtml(g)}"></option>`)
      .join("");

    const currentGenre = els.filterGenre.value;
    const tabGenres = [...new Set(scoped.map((s) => s.the_loai).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "vi")
    );
    els.filterGenre.innerHTML =
      `<option value="all">Tất cả thể loại (${tabGenres.length})</option>` +
      tabGenres.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join("");
    if (currentGenre && tabGenres.includes(currentGenre)) {
      els.filterGenre.value = currentGenre;
    } else {
      els.filterGenre.value = "all";
    }
  }

  function renderStats() {
    const vnCount = songs.filter((s) => s.phan_loai === "vn").length;
    const fnCount = songs.filter((s) => s.phan_loai === "foreign_vn").length;
    els.tabCountAll.textContent = songs.length.toLocaleString("vi-VN");
    els.tabCountVn.textContent = vnCount.toLocaleString("vi-VN");
    els.tabCountFn.textContent = fnCount.toLocaleString("vi-VN");

    const scoped = getScopedByTab();
    const total = scoped.length;
    const withLyrics = scoped.filter(hasAnyLyrics).length;
    const missing = total - withLyrics;
    const pct = total ? Math.round((withLyrics / total) * 100) : 0;

    const artistCounts = new Map();
    for (const s of scoped) {
      const name = s.ca_si || "Chưa rõ ca sĩ";
      artistCounts.set(name, (artistCounts.get(name) || 0) + 1);
    }
    const sortedArtists = [...artistCounts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "vi")
    );

    els.statTotal.textContent = total.toLocaleString("vi-VN");
    els.statSplitHint.textContent =
      activeCat === "all"
        ? `${vnCount.toLocaleString("vi-VN")} Nhạc Việt · ${fnCount.toLocaleString("vi-VN")} Nhạc ngoại lời Việt`
        : catLabel(activeCat);
    els.statArtists.textContent = artistCounts.size.toLocaleString("vi-VN");
    els.statTopArtistHint.textContent = sortedArtists.length
      ? `Nhiều nhất: ${sortedArtists[0][0]} (${sortedArtists[0][1]} bài)`
      : "Chưa có dữ liệu";
    els.statWithLyrics.textContent = withLyrics.toLocaleString("vi-VN");
    els.statMissingLyrics.textContent = missing.toLocaleString("vi-VN");
    els.lyricsProgress.style.width = `${pct}%`;
    els.statLyricsPercent.textContent = `${pct}% đã có lời / gợi ý`;

    els.topArtists.innerHTML = sortedArtists.length
      ? sortedArtists
          .slice(0, 14)
          .map(([name, count]) => {
            const isActive = selectedArtist === name;
            return `
              <button type="button" class="chip ${isActive ? "active" : ""}" data-artist="${escapeHtml(name)}">
                <span>${escapeHtml(name)}</span>
                <span class="chip-count">${count}</span>
              </button>
            `;
          })
          .join("")
      : `<span class="stat-hint">Chưa có ca sĩ nào.</span>`;

    els.btnClearArtist.hidden = !selectedArtist;
    updateDatalistsAndGenres();
  }

  function getFilteredSongs() {
    const q = normalizeText(els.searchInput.value);
    const genre = els.filterGenre.value;
    const lyricsMode = els.filterLyrics.value;
    const sortMode = els.sortBy.value;

    const list = getScopedByTab().filter((song) => {
      if (selectedArtist && (song.ca_si || "Chưa rõ ca sĩ") !== selectedArtist) return false;
      if (genre !== "all" && song.the_loai !== genre) return false;
      const has = hasAnyLyrics(song);
      if (lyricsMode === "has" && !has) return false;
      if (lyricsMode === "missing" && has) return false;
      if (!q) return true;
      const hay = normalizeText(
        `${song.stt} ${song.id} ${song.ten_bai_hat} ${song.ten_goc} ${song.ca_si} ${song.the_loai} ${song.loi_bai_hat}`
      );
      return hay.includes(q);
    });

    list.sort((a, b) => {
      switch (sortMode) {
        case "stt_desc":
          return b.stt - a.stt || a.phan_loai.localeCompare(b.phan_loai);
        case "title_asc":
          return a.ten_bai_hat.localeCompare(b.ten_bai_hat, "vi");
        case "artist_asc":
          return a.ca_si.localeCompare(b.ca_si, "vi") || a.ten_bai_hat.localeCompare(b.ten_bai_hat, "vi");
        case "updated_desc":
          return new Date(b.updated_at || 0) - new Date(a.updated_at || 0);
        case "stt_asc":
        default:
          if (activeCat === "all" && a.phan_loai !== b.phan_loai) {
            return a.phan_loai === "vn" ? -1 : 1;
          }
          return a.stt - b.stt;
      }
    });

    return list;
  }

  function renderTable() {
    const filtered = getFilteredSongs();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const start = (currentPage - 1) * PAGE_SIZE;
    const pageRows = filtered.slice(start, start + PAGE_SIZE);

    els.resultCount.textContent = `Hiển thị ${pageRows.length ? start + 1 : 0}–${
      start + pageRows.length
    } / ${filtered.length.toLocaleString("vi-VN")} bài phù hợp${
      selectedArtist ? ` • Ca sĩ: ${selectedArtist}` : ""
    }`;

    if (filtered.length === 0) {
      els.tableBody.innerHTML = "";
      els.emptyState.hidden = false;
      els.pagination.hidden = true;
      return;
    }

    els.emptyState.hidden = true;
    els.pagination.hidden = totalPages <= 1;
    els.pageInfo.textContent = `Trang ${currentPage} / ${totalPages} (${filtered.length.toLocaleString("vi-VN")} bài)`;
    els.btnPrevPage.disabled = currentPage <= 1;
    els.btnNextPage.disabled = currentPage >= totalPages;

    els.tableBody.innerHTML = pageRows
      .map((song) => {
        const { lines, words } = countLyricsStats(song.loi_bai_hat);
        const has = words > 0;
        const preview = has
          ? escapeHtml(song.loi_bai_hat.trim())
          : `<em style="color: var(--text-muted)">Chưa nhập lời / câu gợi ý tìm kiếm</em>`;
        const isFn = song.phan_loai === "foreign_vn";

        return `
          <tr data-id="${escapeHtml(song.id)}">
            <td class="col-stt">
              <span class="stt-pill">${song.stt}</span>
              <span class="song-id">${escapeHtml(song.id)}</span>
            </td>
            <td class="col-title">
              <span class="song-title">${escapeHtml(song.ten_bai_hat)}</span>
              ${
                song.ten_goc
                  ? `<span class="song-origin">${escapeHtml(song.ten_goc)}</span>`
                  : ""
              }
              <div class="song-meta-row">
                <span class="badge ${isFn ? "badge-fn" : "badge-vn"}">${
                  isFn ? "Nhạc ngoại" : "Nhạc Việt"
                }</span>
                ${
                  song.the_loai
                    ? `<span class="badge badge-genre">${escapeHtml(song.the_loai)}</span>`
                    : ""
                }
              </div>
            </td>
            <td class="col-artist">${escapeHtml(song.ca_si)}</td>
            <td class="col-lyrics">
              ${
                quickCueMode
                  ? `
                    <div class="quick-cue-wrap">
                      <input
                        type="text"
                        class="quick-cue-input"
                        data-quick-cue="${escapeHtml(song.id)}"
                        value="${escapeHtml(song.loi_bai_hat.replace(/\r?\n/g, " | "))}"
                        placeholder="Gõ 1-2 câu gợi ý (ngăn cách bằng |) rồi nhấn Enter..."
                        autocomplete="off"
                      />
                    </div>
                    <div class="quick-cue-hint">Nhấn <strong>Enter</strong> để lưu &amp; nhảy sang bài tiếp theo</div>
                  `
                  : `
                    <div class="lyrics-preview">${preview}</div>
                    <div class="lyrics-badges">
                      <span class="badge ${has ? "badge-ok" : "badge-warn"}">
                        ${has ? "Đã có lời" : "Chưa có lời"}
                      </span>
                      ${has ? `<span class="counter">${lines} dòng · ${words} từ</span>` : ""}
                    </div>
                  `
              }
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

  function openModal(id) { $(id).hidden = false; }
  function closeModal(id) { $(id).hidden = true; }

  function updateLyricsCounter() {
    const { lines, words } = countLyricsStats(els.fieldLyrics.value);
    els.lyricsCounter.textContent = `${lines} dòng · ${words} từ`;
  }

  function toggleOriginalField() {
    els.groupOriginalTitle.hidden = els.fieldCategory.value !== "foreign_vn";
  }

  function checkDuplicateWarning() {
    const currentId = els.fieldId.value;
    const title = els.fieldTitle.value.trim();
    const cat = els.fieldCategory.value;
    if (!title) {
      els.dupWarning.hidden = true;
      return;
    }
    const key = makeDupKey(title, cat);
    const dup = songs.find((s) => s.id !== currentId && makeDupKey(s.ten_bai_hat, s.phan_loai) === key);
    if (dup) {
      els.dupWarning.textContent = `Cảnh báo trùng lặp: đã có "${dup.ten_bai_hat}" - ${dup.ca_si} (${catLabel(dup.phan_loai)}, STT #${dup.stt}).`;
      els.dupWarning.hidden = false;
    } else {
      els.dupWarning.hidden = true;
    }
  }

  function openAddModal() {
    const defaultCat = activeCat === "foreign_vn" ? "foreign_vn" : "vn";
    els.editModalTitle.textContent = "Thêm bài hát mới";
    els.fieldId.value = "";
    els.fieldCategory.value = defaultCat;
    els.fieldStt.value = getNextSttForCat(defaultCat);
    els.fieldTitle.value = "";
    els.fieldArtist.value = selectedArtist || "";
    els.fieldGenre.value = els.filterGenre.value !== "all" ? els.filterGenre.value : "";
    els.fieldOriginalTitle.value = "";
    els.fieldLyrics.value = "";
    els.dupWarning.hidden = true;
    toggleOriginalField();
    updateLyricsCounter();
    openModal("editModal");
    els.fieldTitle.focus();
  }

  function openEditModal(id) {
    const song = songs.find((s) => s.id === id);
    if (!song) return;
    els.editModalTitle.textContent = `Sửa bài hát (${song.id})`;
    els.fieldId.value = song.id;
    els.fieldCategory.value = song.phan_loai;
    els.fieldStt.value = song.stt;
    els.fieldTitle.value = song.ten_bai_hat;
    els.fieldArtist.value = song.ca_si;
    els.fieldGenre.value = song.the_loai || "";
    els.fieldOriginalTitle.value = song.ten_goc || "";
    els.fieldLyrics.value = song.loi_bai_hat || "";
    toggleOriginalField();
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
    const isFn = song.phan_loai === "foreign_vn";
    els.viewStt.textContent = `STT #${song.stt} • ${song.id}`;
    els.viewCatBadge.textContent = catLabel(song.phan_loai);
    els.viewCatBadge.className = `badge ${isFn ? "badge-fn" : "badge-vn"}`;
    els.viewModalTitle.textContent = song.ten_bai_hat;
    els.viewArtist.textContent = `Ca sĩ được ưa chuộng nhất: ${song.ca_si}${song.the_loai ? ` • ${song.the_loai}` : ""}`;
    if (song.ten_goc) {
      els.viewOrigin.textContent = `Nguồn gốc / Tên gốc: ${song.ten_goc}`;
      els.viewOrigin.hidden = false;
    } else {
      els.viewOrigin.hidden = true;
    }
    els.viewLyrics.textContent = song.loi_bai_hat.trim() || "(Chưa có lời bài hát / câu gợi ý — bấm \"Sửa bài này\" để thêm)";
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

  function exportCategoryJson(cat, filename) {
    const list = songs
      .filter((s) => s.phan_loai === cat)
      .sort((a, b) => a.stt - b.stt)
      .map((s) => ({
        stt: s.stt,
        id: s.id,
        ten_bai_hat: s.ten_bai_hat,
        ca_si: s.ca_si,
        phan_loai: s.phan_loai,
        the_loai: s.the_loai,
        ten_goc: s.ten_goc,
        loi_bai_hat: s.loi_bai_hat,
        updated_at: s.updated_at
      }));
    downloadBlob(JSON.stringify(list, null, 2), filename, "application/json;charset=utf-8");
    showToast(`Đã xuất ${list.length} bài ${catLabel(cat)} ra ${filename}.`);
  }

  function exportVkaraJson() {
    const list = getFilteredSongs().map((s) => {
      const artists = s.ca_si
        .split(/\s*(?:&|,|\/|\bft\.?|\bfeat\.?)\s*/i)
        .map((x) => x.trim())
        .filter(Boolean);
      const cues = s.loi_bai_hat
        .split(/\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 6);
      const rec = {
        id: s.id,
        title: s.ten_bai_hat,
        artists: artists.length ? artists : [s.ca_si],
        category: s.phan_loai,
        lyricCues: cues,
        updatedAt: s.updated_at || new Date().toISOString()
      };
      if (s.ten_goc) rec.originalTitle = s.ten_goc;
      return rec;
    });
    const suffix = activeCat === "all" ? "all" : activeCat;
    const filename = `vkara-songs-${suffix}.json`;
    downloadBlob(JSON.stringify(list, null, 2), filename, "application/json;charset=utf-8");
    showToast(`Đã xuất ${list.length} bài đúng schema vkara (${filename}).`);
  }

  function csvEscape(value) {
    const str = String(value ?? "").replace(/\r?\n/g, "\r\n");
    return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  }

  function exportCsv() {
    const list = getFilteredSongs();
    const header = [
      "STT",
      "ID",
      "Tên bài hát",
      "Ca sĩ được ưa chuộng nhất",
      "Phân loại",
      "Thể loại",
      "Nguồn gốc / Tên gốc",
      "Lời bài hát đầy đủ",
      "Cập nhật"
    ];
    const rows = list.map((s) =>
      [
        s.stt,
        s.id,
        s.ten_bai_hat,
        s.ca_si,
        catLabel(s.phan_loai),
        s.the_loai,
        s.ten_goc,
        s.loi_bai_hat,
        s.updated_at
      ]
        .map(csvEscape)
        .join(",")
    );
    const name =
      activeCat === "vn"
        ? "nhac-viet.csv"
        : activeCat === "foreign_vn"
        ? "nhac-ngoai-loi-viet.csv"
        : "kho-bai-hat-karaoke-all.csv";
    downloadBlob("\uFEFF" + [header.map(csvEscape).join(","), ...rows].join("\r\n"), name, "text/csv;charset=utf-8");
    showToast(`Đã xuất ${list.length} bài ra ${name}.`);
  }

  function parseCsv(text, filename) {
    const clean = text.replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"' && clean[i + 1] === '"') { field += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else field += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ",") { row.push(field); field = ""; }
        else if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
        else if (ch !== "\r") field += ch;
      }
    }
    if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
    if (rows.length < 2) return [];
    const headers = rows[0].map((h) => h.trim());
    return rows
      .slice(1)
      .filter((r) => r.some((cell) => String(cell).trim().length > 0))
      .map((r, idx) => {
        const obj = {};
        headers.forEach((h, i) => { obj[h] = r[i] ?? ""; });
        return normalizeSongRecord(obj, idx + 1, filename);
      });
  }

  function parseCuePairs(text) {
    const clean = text.replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"' && clean[i + 1] === '"') { field += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else field += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ",") { row.push(field); field = ""; }
        else if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
        else if (ch !== "\r") field += ch;
      }
    }
    if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
    if (rows.length < 2) return null;

    const headers = rows[0].map((h) => normalizeText(h));
    if (headers.length !== 2) return null;
    const isCueOnly =
      (headers[0].includes("ten") || headers[0] === "title" || headers[0] === "id") &&
      (headers[1].includes("loi") || headers[1].includes("cue") || headers[1].includes("goi y"));
    if (!isCueOnly) return null;

    return rows
      .slice(1)
      .filter((r) => String(r[0] || "").trim() && String(r[1] || "").trim())
      .map((r) => ({
        key: String(r[0]).trim(),
        cues: String(r[1])
          .split(/\s*\|\s*|\r?\n/)
          .map((c) => c.trim())
          .filter(Boolean)
      }));
  }

  function applyCuePairsImport(pairs, filename) {
    const byId = new Map(songs.map((s) => [s.id.toLowerCase(), s]));
    const byTitle = new Map(songs.map((s) => [normalizeText(s.ten_bai_hat), s]));
    let matched = 0;
    let updated = 0;

    for (const pair of pairs) {
      const target = byId.get(pair.key.toLowerCase()) || byTitle.get(normalizeText(pair.key));
      if (!target) continue;
      matched++;
      const existingLines = target.loi_bai_hat
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const normSet = new Set(existingLines.map(normalizeText));
      let changed = false;
      for (const cue of pair.cues) {
        if (!normSet.has(normalizeText(cue))) {
          existingLines.push(cue);
          normSet.add(normalizeText(cue));
          changed = true;
        }
      }
      if (changed) {
        target.loi_bai_hat = existingLines.join("\n");
        target.updated_at = new Date().toISOString();
        updated++;
      }
    }

    saveSongs("Đã nhập câu gợi ý");
    render();
    showToast(`Đã ghép "${filename}": khớp ${matched}/${pairs.length} dòng, cập nhật ${updated} bài.`);
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || "");
        let imported = [];
        if (file.name.toLowerCase().endsWith(".csv") || file.type === "text/csv") {
          const cuePairs = parseCuePairs(text);
          if (cuePairs) {
            applyCuePairsImport(cuePairs, file.name);
            return;
          }
          imported = parseCsv(text, file.name);
        } else {
          const parsed = JSON.parse(text);
          const list = Array.isArray(parsed) ? parsed : parsed.songs;
          if (!Array.isArray(list)) {
            throw new Error("Tệp JSON phải là mảng bài hát hoặc có khóa 'songs'.");
          }
          imported = list.map((item, i) => normalizeSongRecord(item, i + 1, file.name));
        }
        imported = imported.filter((s) => s.ten_bai_hat && s.ca_si);
        if (imported.length === 0) {
          showToast("Không tìm thấy bài hát hợp lệ (cần Tên bài hát & Ca sĩ).");
          return;
        }
        const existingKeys = new Set(songs.map((s) => makeDupKey(s.ten_bai_hat, s.phan_loai)));
        const dupCount = imported.filter((s) => existingKeys.has(makeDupKey(s.ten_bai_hat, s.phan_loai))).length;
        pendingImport = imported;
        els.importSummary.textContent = `Đọc được ${imported.length} bài hát từ "${file.name}" (${imported.length - dupCount} bài mới, ${dupCount} bài trùng tên trong cùng phân loại).`;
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
      songs = pendingImport.map((s) => ({ ...s, updated_at: s.updated_at || new Date().toISOString() }));
    } else if (mode === "replace_cat") {
      const catsInFile = new Set(pendingImport.map((s) => s.phan_loai));
      songs = [
        ...songs.filter((s) => !catsInFile.has(s.phan_loai)),
        ...pendingImport
      ];
    } else {
      const byKey = new Map(songs.map((s) => [makeDupKey(s.ten_bai_hat, s.phan_loai), s]));
      for (const item of pendingImport) {
        const key = makeDupKey(item.ten_bai_hat, item.phan_loai);
        if (byKey.has(key)) {
          const cur = byKey.get(key);
          if (item.ca_si) cur.ca_si = item.ca_si;
          if (item.the_loai) cur.the_loai = item.the_loai;
          if (item.ten_goc) cur.ten_goc = item.ten_goc;
          if (item.loi_bai_hat.trim()) cur.loi_bai_hat = item.loi_bai_hat;
          cur.updated_at = new Date().toISOString();
        } else {
          const nextStt = getNextSttForCat(item.phan_loai);
          const prefix = item.phan_loai === "foreign_vn" ? "fn" : "vn";
          const created = {
            ...item,
            stt: nextStt,
            id: `${prefix}-${String(nextStt).padStart(4, "0")}`,
            updated_at: item.updated_at || new Date().toISOString()
          };
          songs.push(created);
          byKey.set(key, created);
        }
      }
    }

    pendingImport = null;
    currentPage = 1;
    closeModal("importModal");
    saveSongs("Đã nhập & cập nhật kho");
    render();
    showToast("Đã cập nhật kho bài hát thành công!");
  }

  // --- Author & GitHub live update ---
  function loadMeta() {
    try {
      const m = JSON.parse(localStorage.getItem(META_KEY) || "{}");
      return {
        catalogVersion: m.catalogVersion || DEFAULT_CATALOG_VERSION,
        lastSyncAt: m.lastSyncAt || ""
      };
    } catch {
      return { catalogVersion: DEFAULT_CATALOG_VERSION, lastSyncAt: "" };
    }
  }

  function saveMeta(meta) {
    try {
      localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch { /* ignore */ }
    refreshAboutMeta();
  }

  function refreshAboutMeta() {
    const meta = loadMeta();
    if (els.localAppVersion) els.localAppVersion.textContent = `v${LOCAL_APP_VERSION}`;
    if (els.localCatalogVersion) els.localCatalogVersion.textContent = meta.catalogVersion;
    if (els.lastSyncTime) {
      els.lastSyncTime.textContent = meta.lastSyncAt
        ? new Date(meta.lastSyncAt).toLocaleString("vi-VN")
        : "Chưa đồng bộ";
    }
    const online = navigator.onLine;
    if (els.netStatusBadge) {
      els.netStatusBadge.textContent = online ? "Đã kết nối Internet" : "Chưa có Internet";
      els.netStatusBadge.className = `badge ${online ? "badge-ok" : "badge-warn"}`;
    }
  }

  function compareVersions(a, b) {
    const pa = String(a || "0").replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
    const pb = String(b || "0").replace(/^v/i, "").split(".").map((x) => parseInt(x, 10) || 0);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d !== 0) return d;
    }
    return 0;
  }

  function setUpdateStatus(html, tone = "") {
    els.updateStatusBox.innerHTML = html;
    els.updateStatusBox.className = `update-status-box${tone ? " " + tone : ""}`;
  }

  async function checkAndUpdateFromGitHub() {
    refreshAboutMeta();
    if (!navigator.onLine) {
      setUpdateStatus(
        "Thiết bị hiện <strong>chưa có kết nối Internet</strong>. Vui lòng bật Wi-Fi / mạng rồi bấm lại nút cập nhật.",
        "warn"
      );
      showToast("Cần kết nối Internet để cập nhật ứng dụng.");
      return;
    }

    const origLabel = els.btnCheckUpdate.textContent;
    els.btnCheckUpdate.disabled = true;
    els.btnCheckUpdate.textContent = "Đang kiểm tra cập nhật...";
    els.btnOpenRelease.hidden = true;
    setUpdateStatus("Đang kiểm tra phiên bản mới và đồng bộ dữ liệu...");

    try {
      const ts = Date.now();
      const verResp = await fetch(`${GITHUB_RAW_BASE}/version.json?t=${ts}`, { cache: "no-store" });
      if (!verResp.ok) {
        throw new Error(`Không đọc được version.json (HTTP ${verResp.status})`);
      }
      const remote = await verResp.json();
      const remoteVer = String(remote.version || LOCAL_APP_VERSION);
      const remoteCat = String(remote.catalog_version || "");
      const hasNewerApp = compareVersions(remoteVer, LOCAL_APP_VERSION) > 0;

      els.remoteInfoGrid.hidden = false;
      els.remoteAppVer.textContent = `v${remoteVer}`;
      els.remoteCatVer.textContent = remoteCat || "—";
      if (remote.release_notes) {
        els.remoteNotes.textContent = `Ghi chú bản mới: ${remote.release_notes}`;
        els.remoteNotes.hidden = false;
      }

      const vnUrl = (remote.data_urls && remote.data_urls.nhac_viet) || `${GITHUB_RAW_BASE}/data/nhac-viet.json`;
      const fnUrl = (remote.data_urls && remote.data_urls.nhac_ngoai) || `${GITHUB_RAW_BASE}/data/nhac-ngoai-loi-viet.json`;

      setUpdateStatus("Đang tải danh mục Nhạc Việt & Nhạc ngoại lời Việt mới nhất...");
      const [vnResp, fnResp] = await Promise.all([
        fetch(`${vnUrl}?t=${ts}`, { cache: "no-store" }),
        fetch(`${fnUrl}?t=${ts}`, { cache: "no-store" })
      ]);
      if (!vnResp.ok || !fnResp.ok) {
        throw new Error(`Tải danh mục thất bại (HTTP ${vnResp.status} / ${fnResp.status})`);
      }

      const vnData = await vnResp.json();
      const fnData = await fnResp.json();
      if (!Array.isArray(vnData) || !Array.isArray(fnData)) {
        throw new Error("Dữ liệu trả về không đúng định dạng mảng JSON.");
      }

      const keepLyrics = Boolean(els.chkKeepLocalLyrics.checked);
      const localByKey = new Map(songs.map((s) => [makeDupKey(s.ten_bai_hat, s.phan_loai), s]));
      const merged = [
        ...vnData.map((s, i) => normalizeSongRecord({ ...s, phan_loai: "vn" }, i + 1)),
        ...fnData.map((s, i) => normalizeSongRecord({ ...s, phan_loai: "foreign_vn" }, i + 1))
      ];

      let added = 0;
      let preservedLyrics = 0;
      const seenKeys = new Set();
      for (const item of merged) {
        const key = makeDupKey(item.ten_bai_hat, item.phan_loai);
        seenKeys.add(key);
        const existing = localByKey.get(key);
        if (!existing) {
          added++;
        } else if (keepLyrics && existing.loi_bai_hat.trim() && !item.loi_bai_hat.trim()) {
          item.loi_bai_hat = existing.loi_bai_hat;
          preservedLyrics++;
        }
      }

      // Keep user-created local songs that are not on GitHub yet
      let keptLocalOnly = 0;
      for (const localSong of songs) {
        const key = makeDupKey(localSong.ten_bai_hat, localSong.phan_loai);
        if (!seenKeys.has(key)) {
          merged.push(localSong);
          keptLocalOnly++;
        }
      }

      songs = merged;
      saveSongs("Đã đồng bộ trực tuyến");
      saveMeta({
        catalogVersion: remoteCat || DEFAULT_CATALOG_VERSION,
        lastSyncAt: new Date().toISOString()
      });
      renderStats();

      if (hasNewerApp) {
        els.btnOpenRelease.href = remote.releases_url || remote.github_repo || GITHUB_REPO;
        els.btnOpenRelease.hidden = false;
        setUpdateStatus(
          `Đã có phiên bản ứng dụng mới <strong>v${escapeHtml(remoteVer)}</strong> (máy đang dùng v${escapeHtml(LOCAL_APP_VERSION)}). Dữ liệu đã được cập nhật (${songs.length} bài; +${added} bài mới, giữ ${preservedLyrics} lời cục bộ, ${keptLocalOnly} bài riêng). Bấm nút <strong>Tải phiên bản mới</strong> để nâng cấp giao diện.`,
          "warn"
        );
      } else {
        setUpdateStatus(
          `Cập nhật thành công! Bạn đang dùng phiên bản ứng dụng mới nhất <strong>v${escapeHtml(LOCAL_APP_VERSION)}</strong> và kho dữ liệu mới nhất <strong>${escapeHtml(remoteCat || DEFAULT_CATALOG_VERSION)}</strong> (${songs.length} bài; +${added} bài mới, giữ ${preservedLyrics} lời cục bộ, ${keptLocalOnly} bài riêng).`,
          "ok"
        );
      }
      showToast(`Đã đồng bộ ${songs.length} bài hát.`);
    } catch (err) {
      setUpdateStatus(
        `Không thể cập nhật: <strong>${escapeHtml(err.message)}</strong>. Vui lòng kiểm tra kết nối Internet hoặc thử lại sau.`,
        "err"
      );
      showToast("Không thể kết nối máy chủ cập nhật.");
    } finally {
      els.btnCheckUpdate.disabled = false;
      els.btnCheckUpdate.textContent = origLabel;
    }
  }

  // Events
  document.querySelectorAll(".tab[data-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab[data-cat]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeCat = btn.dataset.cat;
      selectedArtist = "";
      currentPage = 1;
      const isAbout = activeCat === "about";
      els.catalogWorkspace.hidden = isAbout;
      els.aboutPanel.hidden = !isAbout;
      if (isAbout) {
        refreshAboutMeta();
      } else {
        render();
      }
    });
  });

  els.btnCheckUpdate.addEventListener("click", checkAndUpdateFromGitHub);
  window.addEventListener("online", refreshAboutMeta);
  window.addEventListener("offline", refreshAboutMeta);

  els.btnAdd.addEventListener("click", openAddModal);
  els.btnExportVn.addEventListener("click", () => exportCategoryJson("vn", "nhac-viet.json"));
  els.btnExportFn.addEventListener("click", () => exportCategoryJson("foreign_vn", "nhac-ngoai-loi-viet.json"));
  els.btnExportCsv.addEventListener("click", exportCsv);
  els.btnExportVkara.addEventListener("click", exportVkaraJson);
  els.btnQuickCueMode.addEventListener("click", () => {
    quickCueMode = !quickCueMode;
    els.btnQuickCueMode.classList.toggle("active-toggle", quickCueMode);
    els.btnQuickCueMode.textContent = quickCueMode ? "✓ Đang nhập nhanh" : "✎ Nhập nhanh lời";
    renderTable();
    if (quickCueMode) {
      const firstInput = els.tableBody.querySelector(".quick-cue-input");
      if (firstInput) firstInput.focus();
    }
  });
  els.tableBody.addEventListener("keydown", (e) => {
    const input = e.target.closest(".quick-cue-input");
    if (!input) return;
    const id = input.dataset.quickCue;
    if (e.key === "Escape") {
      const s = songs.find((x) => x.id === id);
      if (s) input.value = s.loi_bai_hat.replace(/\r?\n/g, " | ");
      input.blur();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const s = songs.find((x) => x.id === id);
      if (s) {
        const lines = input.value
          .split(/\s*\|\s*|\r?\n/)
          .map((x) => x.trim())
          .filter(Boolean);
        s.loi_bai_hat = lines.join("\n");
        s.updated_at = new Date().toISOString();
        saveSongs("Đã lưu nhanh câu gợi ý");
        renderStats();
      }
      const allInputs = [...els.tableBody.querySelectorAll(".quick-cue-input")];
      const idx = allInputs.indexOf(input);
      if (idx >= 0 && idx + 1 < allInputs.length) {
        allInputs[idx + 1].focus();
        allInputs[idx + 1].select();
      } else {
        showToast("Đã lưu câu gợi ý cho bài cuối trang!");
      }
    }
  });
  els.tableBody.addEventListener("change", (e) => {
    const input = e.target.closest(".quick-cue-input");
    if (!input) return;
    const s = songs.find((x) => x.id === input.dataset.quickCue);
    if (!s) return;
    const lines = input.value
      .split(/\s*\|\s*|\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean);
    const nextVal = lines.join("\n");
    if (s.loi_bai_hat !== nextVal) {
      s.loi_bai_hat = nextVal;
      s.updated_at = new Date().toISOString();
      saveSongs("Đã lưu nhanh câu gợi ý");
      renderStats();
    }
  });
  els.fileImport.addEventListener("change", (e) => handleImportFile(e.target.files?.[0]));
  els.btnConfirmImport.addEventListener("click", applyImport);

  els.btnResetDemo.addEventListener("click", () => {
    if (!confirm("Khôi phục lại danh mục gốc từ data/nhac-viet.json & data/nhac-ngoai-loi-viet.json? Các chỉnh sửa chỉ lưu trên trình duyệt sẽ bị ghi đè.")) {
      return;
    }
    localStorage.removeItem(STORAGE_KEY);
    selectedArtist = "";
    currentPage = 1;
    songs = loadDefaultSeed();
    saveSongs("Đã khôi phục danh mục gốc");
    render();
    showToast(`Đã khôi phục ${songs.length} bài hát gốc.`);
  });

  els.searchInput.addEventListener("input", () => { currentPage = 1; renderTable(); });
  els.filterGenre.addEventListener("change", () => { currentPage = 1; renderTable(); });
  els.filterLyrics.addEventListener("change", () => { currentPage = 1; renderTable(); });
  els.sortBy.addEventListener("change", () => { currentPage = 1; renderTable(); });

  els.btnPrevPage.addEventListener("click", () => { currentPage--; renderTable(); });
  els.btnNextPage.addEventListener("click", () => { currentPage++; renderTable(); });

  els.cardMissing.addEventListener("click", () => {
    els.filterLyrics.value = els.filterLyrics.value === "missing" ? "all" : "missing";
    currentPage = 1;
    renderTable();
  });

  els.topArtists.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-artist]");
    if (!chip) return;
    selectedArtist = selectedArtist === chip.dataset.artist ? "" : chip.dataset.artist;
    currentPage = 1;
    render();
  });

  els.btnClearArtist.addEventListener("click", () => {
    selectedArtist = "";
    currentPage = 1;
    render();
  });

  els.tableBody.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === "view") openViewModal(id);
    if (action === "edit") openEditModal(id);
    if (action === "delete") {
      const t = songs.find((s) => s.id === id);
      if (!t) return;
      if (!confirm(`Xoá bài "${t.ten_bai_hat}" - ${t.ca_si} (${t.id})?`)) return;
      songs = songs.filter((s) => s.id !== id);
      saveSongs("Đã xoá bài hát");
      render();
      showToast(`Đã xoá "${t.ten_bai_hat}".`);
    }
  });

  els.fieldCategory.addEventListener("change", () => {
    toggleOriginalField();
    if (!els.fieldId.value) {
      els.fieldStt.value = getNextSttForCat(els.fieldCategory.value);
    }
    checkDuplicateWarning();
  });
  els.fieldLyrics.addEventListener("input", updateLyricsCounter);
  els.fieldTitle.addEventListener("input", checkDuplicateWarning);

  els.songForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = els.fieldId.value;
    const cat = els.fieldCategory.value === "foreign_vn" ? "foreign_vn" : "vn";
    const stt = Math.max(1, Math.floor(Number(els.fieldStt.value) || getNextSttForCat(cat)));
    const title = els.fieldTitle.value.trim();
    const artist = els.fieldArtist.value.trim();
    const genre = els.fieldGenre.value.trim();
    const origin = cat === "foreign_vn" ? els.fieldOriginalTitle.value.trim() : "";
    const lyrics = els.fieldLyrics.value.replace(/\r\n/g, "\n").trim();

    if (!title || !artist) {
      showToast("Vui lòng nhập đầy đủ Tên bài hát và Ca sĩ.");
      return;
    }

    if (id) {
      const target = songs.find((s) => s.id === id);
      if (target) {
        target.stt = stt;
        target.phan_loai = cat;
        target.ten_bai_hat = title;
        target.ca_si = artist;
        target.the_loai = genre;
        target.ten_goc = origin;
        target.loi_bai_hat = lyrics;
        target.updated_at = new Date().toISOString();
      }
      showToast(`Đã cập nhật "${title}".`);
    } else {
      const prefix = cat === "foreign_vn" ? "fn" : "vn";
      const newId = songs.some((s) => s.id === `${prefix}-${String(stt).padStart(4, "0")}`)
        ? generateUid(prefix)
        : `${prefix}-${String(stt).padStart(4, "0")}`;
      songs.push({
        id: newId,
        stt,
        ten_bai_hat: title,
        ca_si: artist,
        phan_loai: cat,
        the_loai: genre,
        ten_goc: origin,
        loi_bai_hat: lyrics,
        updated_at: new Date().toISOString()
      });
      showToast(`Đã thêm "${title}" (${catLabel(cat)} #${stt}).`);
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
      showToast("Không sao chép tự động được, hãy bôi đen và nhấn Ctrl+C.");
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
  refreshAboutMeta();
  render();
})();
