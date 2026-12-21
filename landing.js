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

// Keep the tour and its open viewer in sync with manual, system and cross-tab theme changes.
(() => {
  const buttons = document.querySelectorAll(".tour button[aria-controls]");
  const viewer = document.getElementById("imageViewer");
  function syncScreens() {
    const mode = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    for (const image of document.querySelectorAll("img[data-screen]")) {
      const url = "site/"+image.dataset.screen+"-"+mode+".jpg?v=342";
      if (image.getAttribute("src") !== url) image.src = url;
    }
  }
  window.addEventListener("aurora:themechange", syncScreens);
  syncScreens();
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
      full.dataset.screen = screenshot.dataset.screen;
      full.src = screenshot.src;
      full.alt = screenshot.alt;
      viewer.showModal();
    });
  }
  viewer.addEventListener("click", () => viewer.close());
})();
