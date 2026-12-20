/**
 * Aurora Landing Page Controller
 * Handles light/dark theme toggle.
 */
(() => {
  const btn = document.getElementById("siteThemeToggle");
  const dark = () => document.documentElement.dataset.theme === "dark";
  function updateLabel() {
    if (!btn) return;
    btn.title = dark() ? "Açık temaya geç" : "Koyu temaya geç";
    btn.setAttribute("aria-label", btn.title);
  }
  updateLabel();
  window.addEventListener("aurora:themechange", updateLabel);
  btn?.addEventListener("click", () => window.AuroraWebTheme.set(dark() ? "light" : "dark"));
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
