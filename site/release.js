// A Windows-only release deliberately keeps the last universal release as GitHub Latest.
document.addEventListener("DOMContentLoaded", async () => {
  const version = document.querySelector("[data-release]");
  const root = "https://github.com/kurucaberk/aurora/releases";
  const win = "Aurora.exe", mac = "Aurora-universal.dmg";
  const oldUrl = name => root + "/latest/download/" + name;
  const target = window.auroraDownload === oldUrl(win) ? win : mac;
  if (!version && target !== win) return;
  const minimum = "v3.0.2";
  const lastUnsigned = "v3.0.3";
  const versionKey = "auroraLastRelease:" + target;
  if (version) {
    try {
      const cached = localStorage.getItem(versionKey);
      if (/^v\d+\.\d+\.\d+$/.test(cached)) version.textContent = cached;
    } catch { /* Storage is optional. */ }
  }
  const compare = (a, b) => a.localeCompare(b, "en", { numeric: true });
  try {
    const response = await fetch("https://api.github.com/repos/kurucaberk/aurora/releases?per_page=10", {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!response.ok) return;
    const releases = (await response.json()).filter(r =>
      r.draft === false && r.prerelease === false && /^v\d+\.\d+\.\d+$/.test(r.tag_name)
      && compare(r.tag_name, minimum) >= 0 && Array.isArray(r.assets)
      && r.assets.some(a => a.name === "SHA256SUMS.txt")
    ).sort((a, b) => compare(b.tag_name, a.tag_name));
    const tags = {};
    for (const file of [win, mac]) {
      const tag = releases.find(r => r.assets.some(a => a.name === file))?.tag_name;
      if (!tag) continue;
      tags[file] = tag;
      const url = root + "/download/" + tag + "/" + file;
      if (window.auroraDownload === oldUrl(file)) window.auroraDownload = url;
      for (const link of document.links) if (link.href === oldUrl(file)) link.href = url;
    }
    if (!version || !tags[target]) return;
    version.textContent = tags[target];
    try { localStorage.setItem(versionKey, tags[target]); } catch { /* Private browsing. */ }
    const checksum = document.querySelector('a[href$="/SHA256SUMS.txt"]');
    if (checksum) checksum.href = root + "/download/" + tags[target] + "/SHA256SUMS.txt";
    const notice = document.getElementById("unsignedNotice");
    if (tags[win] && tags[mac] && tags[win] !== tags[mac]) {
      document.getElementById("winAssetMeta").textContent = tags[win] + " · 64 bit (x64) · EXE";
      document.getElementById("macAssetMeta").textContent = tags[mac] + " · Intel ve Apple Silicon · DMG";
      if (checksum) {
        checksum.href = root;
        checksum.textContent = "Sürümlere göre SHA-256";
      }
    }
    if (notice && tags[win] && tags[mac]) {
      const legacy = [win, mac].filter(file => compare(tags[file], lastUnsigned) <= 0);
      if (!legacy.length) notice.hidden = true;
      if (legacy.length === 1) notice.textContent = (legacy[0] === mac ? "macOS" : "Windows")
        + " " + tags[legacy[0]] + " paketi imzasızdır. Kurulumda güvenlik uyarısı görebilirsin.";
    }
  } catch { /* Offline and rate-limited clients retain the common release links. */ }
});
