/**
 * Aurora Web Demo UI Enhancer
 * Mounts the slim top demo bar and replaces the live API key form with a clean demo notice.
 */
(() => {
  const releaseURL = () => window.auroraDownload || "https://github.com/kurucaberk/aurora/releases/latest";

  function resolveLandingHref() {
    const p = window.location.pathname || "";
    if (p.endsWith("/demo.html")) return "index.html";
    return "../";
  }

  function mountDemoBar() {
    if (document.getElementById("auroraDemoBar")) return;
    const bar = document.createElement("div");
    bar.id = "auroraDemoBar";
    bar.className = "aurora-demo-bar";
    bar.setAttribute("role", "banner");
    bar.innerHTML = `
      <div class="demo-bar-left">
        <img class="demo-mobile-icon" src="../aurora-logo.png" alt="Aurora" width="24" height="24" />
        <span class="demo-bar-pill">Demo<span data-demo-version title="Son masaüstü sürümü"></span></span>
        <span class="demo-bar-note">Veriler bu tarayıcıda kalır • Örnek AI yanıtları • Kişisel veri girmeyin</span>
      </div>
      <div class="demo-bar-right">
        <button type="button" class="demo-bar-btn" id="demoResetBtn" title="Örnek verileri başlangıç hâline döndür"><span>Verileri </span>Sıfırla</button>
        <a class="demo-bar-btn" href="${resolveLandingHref()}">Tanıtım</a>
        <a class="demo-bar-btn is-primary" href="${releaseURL()}" target="_blank" rel="noopener noreferrer"><span>Masaüstünü </span>İndir</a>
      </div>
    `;
    document.body.prepend(bar);

    document.getElementById("demoResetBtn")?.addEventListener("click", () => {
      if (window.AuroraDemo && typeof window.AuroraDemo.reset === "function") {
        try { localStorage.removeItem("aurora.portrait.v1"); } catch {}
        window.AuroraDemo.reset();
      }
    });
  }

  function replaceApiKeyCardForDemo() {
    const card = document.getElementById("aiSettingsCard");
    if (!card || card.dataset.demoAdapted === "1") return;
    card.dataset.demoAdapted = "1";

    card.innerHTML = `
      <div class="settings-row-header">
        <div class="card-title-group">
          <span class="card-dot dot-accent"></span>
          <span class="settings-label">AI Katmanı (Demo Modu)</span>
        </div>
        <span class="settings-hint">Web demoda tüm yapay zekâ özellikleri API anahtarı gerektirmeden örnek yanıtlarla çalışır.</span>
      </div>
      <div class="demo-ai-notice">
        <div>
          <strong>Canlı Yapay Zekâ &amp; Yerel Kasa Masaüstünde:</strong>
          Web demo tamamen tarayıcında çalışır ve harici API anahtarı almaz. Kendi ücretsiz NVIDIA NIM
          anahtarınla canlı sohbet, çoklu görsel analizi ve Obsidian uyumlu <code>AuroraKasa</code> için
          masaüstü uygulamasını indirebilirsin.
        </div>
        <div class="demo-ai-notice-actions">
          <a class="btn-primary" href="${releaseURL()}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;padding:7px 14px;font-size:12.5px;">Masaüstü Uygulamasını İndir</a>
          <button type="button" class="btn-soft" id="demoOpenAiHubBtn" style="padding:7px 14px;font-size:12.5px;">Örnek AI Sohbetini Aç</button>
        </div>
      </div>
    `;

    document.getElementById("demoOpenAiHubBtn")?.addEventListener("click", () => {
      if (typeof Router !== "undefined") Router.navigate("aurora-ai");
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    mountDemoBar();
    replaceApiKeyCardForDemo();
    if (location.hash === "#calendar" && new URLSearchParams(location.search).get("mode") === "week") {
      document.querySelector('[data-cal-mode="week"]')?.click();
    }
  });
})();
