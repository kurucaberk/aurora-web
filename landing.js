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
        badge.textContent = `Son Sürüm ${tag} • Açık Kaynak • Çevrimdışı Öncelikli`;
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
