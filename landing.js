/**
 * Aurora Landing Page Controller
 * Handles light/dark theme toggle and graceful GitHub Releases metadata lookup.
 */
(() => {
  const THEME_KEY = "auroraSiteTheme";
  const REPO = "kurucaberk/aurora";

  function applyTheme(theme) {
    const isDark = theme === "dark";
    if (isDark) document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");
    try {
      localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
    } catch (_) {}
  }

  function initThemeToggle() {
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", event => {
      try { if (localStorage.getItem(THEME_KEY)) return; } catch (_) {}
      if (event.matches) document.documentElement.dataset.theme = "dark";
      else document.documentElement.removeAttribute("data-theme");
    });
    const btn = document.getElementById("siteThemeToggle");
    btn?.addEventListener("click", () => {
      const currentlyDark = document.documentElement.getAttribute("data-theme") === "dark";
      applyTheme(currentlyDark ? "light" : "dark");
    });
  }

  async function hydrateLatestRelease() {
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
        headers: { Accept: "application/vnd.github+json" },
      });
      if (!res.ok) return;
      const data = await res.json();
      const tag = String(data.tag_name || "").trim();


      const badge = document.getElementById("releaseBadgeText");
      if (badge && tag) {
        badge.textContent = `Aurora ${tag} · Açık kaynak`;
      }

    } catch (_) {
      // Offline or rate-limited — direct GitHub download links remain active
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    initThemeToggle();
    hydrateLatestRelease();
  });
})();

// The screenshots stay in dark mode independently of the visitor's theme.
(() => {
  const buttons = document.querySelectorAll(".tour-picker button");
  const viewer = document.getElementById("imageViewer");
  for (const button of buttons) {
    const panel = document.getElementById(button.getAttribute("aria-controls"));
    button.addEventListener("click", () => {
      for (const other of buttons) {
        other.setAttribute("aria-pressed", String(other === button));
        document.getElementById(other.getAttribute("aria-controls")).hidden = other !== button;
      }
    });
    panel.querySelector(".tour-image").addEventListener("click", () => {
      const screenshot = panel.querySelector("img");
      const full = viewer.querySelector("img");
      full.src = screenshot.src;
      full.alt = screenshot.alt;
      viewer.showModal();
    });
  }
  viewer.addEventListener("click", () => viewer.close());
})();
