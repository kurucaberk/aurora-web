// Keep the last published version visible when GitHub is offline or rate limited.
document.addEventListener("DOMContentLoaded", async () => {
  const version = document.querySelector("[data-release]");
  if (!version) return;
  const fallback = "v3.0.2";
  version.textContent = fallback;
  try {
    const response = await fetch("https://api.github.com/repos/kurucaberk/aurora/releases/latest", {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!response.ok) return;
    const { tag_name: tag } = await response.json();
    if (/^v\d+\.\d+\.\d+$/.test(tag) && tag.localeCompare(fallback, "en", {numeric:true}) > 0) {
      version.textContent = tag;
      document.getElementById("unsignedNotice")?.setAttribute("hidden","");
    }
  } catch { /* Retain the bundled version. */ }
});
