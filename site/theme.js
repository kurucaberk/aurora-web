// Shared by the landing page and the demo, before either page paints.
(() => {
  const key = "auroraSiteTheme";
  const system = matchMedia("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  const valid = value => ["system", "light", "dark"].includes(value);
  let choice = "system";

  function read() {
    try {
      const saved = localStorage.getItem(key);
      if (valid(saved)) return saved;
      const cached = localStorage.getItem("auroraThemeCache");
      if (valid(cached)) return cached;
      const legacy = JSON.parse(localStorage.getItem("auroraDemoState_v3"))?.userSettings?.theme;
      if (valid(legacy)) return legacy;
    } catch {}
    return "system";
  }

  function apply(next) {
    choice = next;
    const dark = choice === "dark" || (choice === "system" && system.matches);
    root.dataset.themeChoice = choice;
    root.style.colorScheme = dark ? "dark" : "light";
    if (dark && root.dataset.theme !== "dark") root.dataset.theme = "dark";
    if (!dark) root.removeAttribute("data-theme");
    window.dispatchEvent(new Event("aurora:themechange"));
  }

  window.AuroraWebTheme = {
    get choice() { return choice; },
    refreshSystem() {
      if (choice === "system" && system.matches !== (root.style.colorScheme === "dark")) apply(choice);
    },
    set(next) {
      if (!valid(next)) return;
      try { localStorage.setItem(key, next); } catch {}
      apply(next);
    }
  };

  apply(read());
  system.addEventListener("change", window.AuroraWebTheme.refreshSystem);
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) apply(read());
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) apply(read());
  });
})();
