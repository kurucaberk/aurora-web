/**
 * Aurora Landing Page Controller
 * Handles light/dark theme toggle.
 */
(() => {
  const THEME_KEY = "auroraSiteTheme";


  const root = document.documentElement;
  const btn = document.getElementById("siteThemeToggle");
  const system = matchMedia("(prefers-color-scheme: dark)");
  let manual = false;
  try { manual = ["light","dark"].includes(localStorage.getItem(THEME_KEY)); } catch (_) {}
  function applyTheme(dark) {
    if (dark) root.dataset.theme = "dark";
    else root.removeAttribute("data-theme");
    if (btn) btn.title = dark ? "Açık temaya geç" : "Koyu temaya geç";
    btn?.setAttribute("aria-label",btn.title);
  }
  applyTheme(manual ? root.dataset.theme === "dark" : system.matches);
  system.addEventListener("change", event => {
    if (!manual) applyTheme(event.matches);
  });
  btn?.addEventListener("click", () => {
    manual = true;
    const dark = root.dataset.theme !== "dark";
    applyTheme(dark);
    try { localStorage.setItem(THEME_KEY, dark ? "dark" : "light"); } catch (_) {}
  });
})();

// The screenshots stay in dark mode independently of the visitor's theme.
(() => {
  const buttons = document.querySelectorAll(".tour button[aria-controls]");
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
