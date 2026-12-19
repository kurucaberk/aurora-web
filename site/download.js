// iPadOS may report MacIntel. Never serve a desktop installer to a touch-only iPad.
(() => {
  const platform = navigator.userAgentData?.platform || navigator.platform || "";
  const ua = navigator.userAgent;
  const mobile = /Android|iPhone|iPad|iPod|Windows Phone/i.test(ua)
    || (/Mac/i.test(platform) && navigator.maxTouchPoints > 1);
  const mac = /Macintosh|Mac OS X/i.test(ua) || /Mac/i.test(platform);
  const win = /Windows NT/i.test(ua) || /^Win/i.test(platform);
  const root = "https://github.com/kurucaberk/aurora/releases/latest";
  const asset = mobile ? "" : mac ? "Aurora-universal.dmg" : win ? "Aurora.exe" : "";
  window.auroraDownload = asset ? root + "/download/" + asset : root;
  if (!asset) return;
  document.querySelectorAll('a[href="#indir"], #heroWinDownload').forEach(link => {
    link.href = window.auroraDownload;
    if (link.id === "heroWinDownload") {
      const os = mac ? "macOS" : "Windows";
      const prefix = document.createElement("span");
      prefix.className = "download-platform";
      prefix.textContent = os + " için ";
      link.querySelector("span").replaceChildren(prefix,"İndir");
      link.setAttribute("aria-label",os+" için İndir");
    }
    else if (link.classList.contains("btn")) link.textContent = (mac ? "macOS" : "Windows") + " için indir";
  });
  const preferred = document.querySelector(mac ? "#macDownloadCard" : "#winDownloadCard");
  if (preferred) {
    preferred.parentElement.prepend(preferred);
    preferred.querySelector("strong").append(" · Bu cihaz");
  }
})();
