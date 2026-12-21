(function () {
  // Theme toggle
  const themeBtn = document.getElementById("themeToggle");
  themeBtn?.addEventListener("click", () => {
    const isDark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("filex-theme", isDark ? "dark" : "light");
  });

  // Auth modal controls
  const backdrop = document.getElementById("authModalBackdrop");
  const closeBtn = document.getElementById("closeAuthModal");
  const authForm = document.getElementById("authForm");
  const modalTitle = document.getElementById("authModalTitle");
  const modalSubtitle = document.getElementById("authModalSubtitle");
  const submitBtn = document.getElementById("authSubmitBtn");
  const usernameInput = document.getElementById("authUsername");
  const passwordInput = document.getElementById("authPassword");
  const usernameHint = document.getElementById("usernameHint");
  const passwordHint = document.getElementById("passwordHint");
  const tabButtons = document.querySelectorAll("[data-auth-tab]");

  function setAuthMode(mode) {
    const isSignup = mode === "signup";
    if (authForm) authForm.action = isSignup ? "/signup" : "/signin";
    if (modalTitle) {
      modalTitle.textContent = isSignup
        ? "Create your FILEX account"
        : "Sign in to FILEX";
    }
    if (modalSubtitle) {
      modalSubtitle.textContent = isSignup
        ? "Set up a workspace identity to manage private and shared folders."
        : "Access your private folders and shared workspace items.";
    }
    if (submitBtn)
      submitBtn.textContent = isSignup ? "Create account" : "Sign in";
    if (passwordInput) {
      passwordInput.autocomplete = isSignup
        ? "new-password"
        : "current-password";
    }
    if (usernameHint) usernameHint.hidden = !isSignup;
    if (passwordHint) passwordHint.hidden = !isSignup;

    tabButtons.forEach((btn) => {
      const active = btn.dataset.authTab === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  function openAuthModal(mode) {
    if (!backdrop) return;
    setAuthMode(mode);
    backdrop.hidden = false;
    usernameInput?.focus();
  }

  function closeAuthModal() {
    if (!backdrop) return;
    backdrop.hidden = true;
  }

  document.querySelectorAll("[data-open-auth]").forEach((btn) => {
    btn.addEventListener("click", () =>
      openAuthModal(btn.dataset.openAuth || "signin"),
    );
  });

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () =>
      setAuthMode(btn.dataset.authTab || "signin"),
    );
  });

  closeBtn?.addEventListener("click", closeAuthModal);
  backdrop?.addEventListener("click", (e) => {
    if (e.target === backdrop) closeAuthModal();
  });

  // Folder filtering & layout switching
  const searchInput = document.getElementById("folderSearch");
  const folderGrid = document.getElementById("folderGrid");
  const emptyFilterState = document.getElementById("emptyFilterState");
  const visibleCountEl = document.getElementById("visibleCount");
  const resetFilterBtn = document.getElementById("resetFilterBtn");
  const filterPills = document.querySelectorAll("[data-filter]");
  const layoutPills = document.querySelectorAll("[data-layout]");
  let activeFilter = "all";

  function applyFilters() {
    if (!folderGrid) return;
    const query = (searchInput?.value || "").trim().toLowerCase();
    const cards = folderGrid.querySelectorAll(".folder-card");
    let shown = 0;

    cards.forEach((card) => {
      const name = card.dataset.folderName || "";
      const type = card.dataset.folderType || "";
      const matchesQuery = !query || name.includes(query);
      const matchesType = activeFilter === "all" || type === activeFilter;
      const visible = matchesQuery && matchesType;
      card.hidden = !visible;
      if (visible) shown += 1;
    });

    if (visibleCountEl) visibleCountEl.textContent = String(shown);
    if (emptyFilterState) emptyFilterState.hidden = shown > 0;
  }

  searchInput?.addEventListener("input", applyFilters);

  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      activeFilter = pill.dataset.filter || "all";
      filterPills.forEach((p) => p.classList.toggle("is-active", p === pill));
      applyFilters();
    });
  });

  layoutPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const layout = pill.dataset.layout || "grid";
      if (folderGrid) folderGrid.dataset.view = layout;
      layoutPills.forEach((p) => p.classList.toggle("is-active", p === pill));
    });
  });

  resetFilterBtn?.addEventListener("click", () => {
    if (searchInput) searchInput.value = "";
    activeFilter = "all";
    filterPills.forEach((p) =>
      p.classList.toggle("is-active", p.dataset.filter === "all"),
    );
    applyFilters();
  });

  // Keyboard shortcuts: "/" focuses search, "Escape" closes modal or clears search
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (backdrop && !backdrop.hidden) {
        closeAuthModal();
      } else if (document.activeElement === searchInput && searchInput.value) {
        searchInput.value = "";
        applyFilters();
      }
      return;
    }
    if (
      e.key === "/" &&
      document.activeElement?.tagName !== "INPUT" &&
      document.activeElement?.tagName !== "TEXTAREA" &&
      (!backdrop || backdrop.hidden)
    ) {
      e.preventDefault();
      searchInput?.focus();
    }
  });
})();

(function () {
  // Create folder modal controls (only present when signed in)
  const folderBackdrop = document.getElementById("createFolderBackdrop");
  const closeFolderBtn = document.getElementById("closeCreateFolderModal");
  const cancelFolderBtn = document.getElementById("cancelCreateFolderBtn");
  const folderNameInput = document.getElementById("folderNameInput");

  function openCreateFolderModal() {
    if (!folderBackdrop) return;
    folderBackdrop.hidden = false;
    folderNameInput?.focus();
  }

  function closeCreateFolderModal() {
    if (!folderBackdrop) return;
    folderBackdrop.hidden = true;
  }

  document.querySelectorAll("[data-open-create-folder]").forEach((btn) => {
    btn.addEventListener("click", openCreateFolderModal);
  });

  closeFolderBtn?.addEventListener("click", closeCreateFolderModal);
  cancelFolderBtn?.addEventListener("click", closeCreateFolderModal);
  folderBackdrop?.addEventListener("click", (e) => {
    if (e.target === folderBackdrop) closeCreateFolderModal();
  });

  // File list filtering (on folder.ejs)
  const fileSearchInput = document.getElementById("fileSearch");
  const fileTable = document.getElementById("fileTable");
  const emptyFileFilterState = document.getElementById("emptyFileFilterState");
  const visibleFileCountEl = document.getElementById("visibleFileCount");
  const resetFileFilterBtn = document.getElementById("resetFileFilterBtn");
  const extPills = document.querySelectorAll("[data-ext-filter]");
  let activeExt = "all";

  function applyFileFilters() {
    if (!fileTable) return;
    const query = (fileSearchInput?.value || "").trim().toLowerCase();
    const rows = fileTable.querySelectorAll(".file-row");
    let shown = 0;

    rows.forEach((row) => {
      const name = row.dataset.fileName || "";
      const ext = row.dataset.fileExt || "";
      const matchesQuery =
        !query || name.includes(query) || ext.includes(query);
      const matchesExt = activeExt === "all" || ext === activeExt;
      const visible = matchesQuery && matchesExt;
      row.hidden = !visible;
      if (visible) shown += 1;
    });

    if (visibleFileCountEl) visibleFileCountEl.textContent = String(shown);
    if (emptyFileFilterState) emptyFileFilterState.hidden = shown > 0;
  }

  fileSearchInput?.addEventListener("input", applyFileFilters);

  extPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      activeExt = pill.dataset.extFilter || "all";
      extPills.forEach((p) => p.classList.toggle("is-active", p === pill));
      applyFileFilters();
    });
  });

  resetFileFilterBtn?.addEventListener("click", () => {
    if (fileSearchInput) fileSearchInput.value = "";
    activeExt = "all";
    extPills.forEach((p) =>
      p.classList.toggle("is-active", p.dataset.extFilter === "all"),
    );
    applyFileFilters();
  });

  // Upload modal controls (only present when signed in)
  const uploadBackdrop = document.getElementById("uploadModalBackdrop");
  const closeUploadBtn = document.getElementById("closeUploadModal");
  const cancelUploadBtn = document.getElementById("cancelUploadModalBtn");

  function openUploadModal() {
    if (!uploadBackdrop) return;
    uploadBackdrop.hidden = false;
  }

  function closeUploadModal() {
    if (!uploadBackdrop) return;
    uploadBackdrop.hidden = true;
  }

  document.querySelectorAll("[data-open-upload]").forEach((btn) => {
    btn.addEventListener("click", openUploadModal);
  });

  closeUploadBtn?.addEventListener("click", closeUploadModal);
  cancelUploadBtn?.addEventListener("click", closeUploadModal);
  uploadBackdrop?.addEventListener("click", (e) => {
    if (e.target === uploadBackdrop) closeUploadModal();
  });

  // Upload dropzone preview & metadata extraction (supports upload-modal.ejs & upload.ejs)
  function formatBytes(num) {
    if (!Number.isFinite(num) || num <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const i = Math.min(
      Math.floor(Math.log(num) / Math.log(1024)),
      units.length - 1,
    );
    const val = num / Math.pow(1024, i);
    return `${val >= 10 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`;
  }

  document.querySelectorAll("[data-dropzone]").forEach((dropzone) => {
    const form = dropzone.closest("form");
    const fileInput = dropzone.querySelector("[data-upload-input]");
    const dropzoneEmpty = dropzone.querySelector("[data-dropzone-empty]");
    const dropzoneSelected = dropzone.querySelector("[data-dropzone-selected]");
    const selectedFileName = dropzone.querySelector("[data-selected-name]");
    const selectedFileMeta = dropzone.querySelector("[data-selected-meta]");
    const selectedFileExt = dropzone.querySelector("[data-selected-ext]");
    const uploadNameInput = form?.querySelector("[data-upload-name]");
    const uploadExtInput = form?.querySelector("[data-upload-ext]");

    function handleSelectedFile(file) {
      if (!file) return;
      const parts = file.name.split(".");
      const ext = parts.length > 1 ? parts.pop().toLowerCase() : "bin";
      const baseName = parts.length > 0 ? parts.join(".") : file.name;

      if (dropzoneEmpty) dropzoneEmpty.hidden = true;
      if (dropzoneSelected) dropzoneSelected.hidden = false;
      if (selectedFileName) selectedFileName.textContent = file.name;
      if (selectedFileMeta)
        selectedFileMeta.textContent = formatBytes(file.size);
      if (selectedFileExt) selectedFileExt.textContent = `.${ext}`;
      if (uploadNameInput && !uploadNameInput.value)
        uploadNameInput.value = baseName;
      if (uploadExtInput) uploadExtInput.value = ext;
    }

    fileInput?.addEventListener("change", () => {
      if (fileInput.files && fileInput.files[0]) {
        if (uploadNameInput) uploadNameInput.value = "";
        handleSelectedFile(fileInput.files[0]);
      }
    });

    ["dragenter", "dragover"].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.add("is-dragover");
      });
    });
    ["dragleave", "drop"].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.remove("is-dragover");
      });
    });
    dropzone.addEventListener("drop", (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file && fileInput) {
        const dt = new DataTransfer();
        dt.items.add(file);
        fileInput.files = dt.files;
        if (uploadNameInput) uploadNameInput.value = "";
        handleSelectedFile(file);
      }
    });
  });

  // Global keyboard shortcuts for modals & file search
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (folderBackdrop && !folderBackdrop.hidden) {
        closeCreateFolderModal();
        return;
      }
      if (uploadBackdrop && !uploadBackdrop.hidden) {
        closeUploadModal();
        return;
      }
    }
    if (
      e.key === "/" &&
      fileSearchInput &&
      document.activeElement?.tagName !== "INPUT" &&
      document.activeElement?.tagName !== "TEXTAREA" &&
      (!folderBackdrop || folderBackdrop.hidden) &&
      (!uploadBackdrop || uploadBackdrop.hidden)
    ) {
      e.preventDefault();
      fileSearchInput.focus();
    }
  });
})();

(function () {
  const backdrop = document.getElementById("deleteConfirmBackdrop");
  const form = document.getElementById("deleteConfirmForm");
  const name = document.getElementById("deleteConfirmName");
  const confirmButton = form?.querySelector('button[type="submit"]');
  const cancelButton = document.getElementById("cancelDeleteConfirm");
  const closeButton = document.getElementById("closeDeleteConfirm");
  let previousTrigger;

  if (!backdrop || !form || !name) return;

  function closeModal() {
    backdrop.hidden = true;
    previousTrigger?.focus();
  }

  document.querySelectorAll("[data-delete-action]").forEach((button) => {
    button.addEventListener("click", () => {
      previousTrigger = button;
      form.action = button.dataset.deleteAction;
      name.textContent = button.dataset.deleteName || "this item";
      backdrop.hidden = false;
      confirmButton?.focus();
    });
  });

  cancelButton?.addEventListener("click", closeModal);
  closeButton?.addEventListener("click", closeModal);

  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) closeModal();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !backdrop.hidden) closeModal();
  });
})();

(function () {
  const backdrop = document.getElementById("folderSharingBackdrop");
  const openButton = document.querySelector("[data-open-folder-sharing]");
  const closeButton = document.getElementById("closeFolderSharing");
  const cancelButton = document.getElementById("cancelFolderSharing");
  const shareUrlInput = document.getElementById("folderShareUrl");
  const copyButton = document.getElementById("copyFolderShareUrl");
  const copyStatus = document.getElementById("folderShareCopyStatus");

  if (!backdrop) return;

  function openModal() {
    backdrop.hidden = false;
    document.getElementById("shareUsername")?.focus();
  }

  function closeModal() {
    backdrop.hidden = true;
    openButton?.focus();
  }

  openButton?.addEventListener("click", openModal);
  closeButton?.addEventListener("click", closeModal);
  cancelButton?.addEventListener("click", closeModal);
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) closeModal();
  });

  if (shareUrlInput?.value) {
    shareUrlInput.value = new URL(shareUrlInput.value, window.location.origin).href;
  }

  copyButton?.addEventListener("click", async () => {
    if (!shareUrlInput || !copyStatus) return;
    try {
      await navigator.clipboard.writeText(shareUrlInput.value);
      copyStatus.textContent = "Link copied.";
    } catch (error) {
      copyStatus.textContent = "Copy failed. Select and copy the link above.";
      shareUrlInput.focus();
      shareUrlInput.select();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !backdrop.hidden) closeModal();
  });

  if (backdrop.dataset.initialOpen === "true") openModal();
})();
