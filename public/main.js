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
    if (submitBtn) submitBtn.textContent = isSignup ? "Create account" : "Sign in";
    if (passwordInput) {
      passwordInput.autocomplete = isSignup ? "new-password" : "current-password";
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
      openAuthModal(btn.dataset.openAuth || "signin")
    );
  });

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () =>
      setAuthMode(btn.dataset.authTab || "signin")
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
      p.classList.toggle("is-active", p.dataset.filter === "all")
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
