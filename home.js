(() => {
  "use strict";
  const SITE = "";
  // Keep old bookmarks working after the character codex moved to its own page.
  if (location.hash.startsWith("#/")) {
    const id = location.hash.slice(2).split("?")[0];
    location.replace(id && /^\d+$/.test(id) ? `character_detail.html?id=${id}` : "characters.html");
    return;
  }
  if (location.hash === "#codex") {
    location.replace("characters.html");
    return;
  }
  const guideCount = document.getElementById("guideCount");
  if (guideCount && Array.isArray(window.GUIDES_INDEX)) {
    guideCount.textContent = String(window.GUIDES_INDEX.length);
  }

  const roster = window.CODEX || [];
  const assets = window.CHARACTER_ASSETS || {};
  const featuredIds = [10025, 10001, 10002, 10020, 10034, 10035];
  const esc = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));

  const assetOf = (id) => assets[String(id)] || {};
  const iconOf = (id) => {
    const asset = assetOf(id);
    const skin = (asset.skins || [])[0] || {};
    return asset.icon || skin.avatar || `img/icon/${id}.webp`;
  };

  const grid = document.getElementById("featuredCharacters");
  if (!grid) return;
  grid.innerHTML = featuredIds.map((id) => {
    const c = roster.find((row) => row.id === id);
    if (!c) return "";
    return `<a class="pv-char-card" href="${SITE}character_detail.html?id=${c.id}">
      <span class="pv-char-art"><img src="${SITE}${esc(iconOf(c.id))}" alt="${esc(c.name)}" loading="lazy" onerror="this.remove()"></span>
      <span class="pv-char-info">
        <span class="pv-rarity">${esc(c.rarity)}</span>
        <span class="pv-char-name">${esc(c.name)}</span>
        <span class="pv-char-meta">${esc(c.element)} · ${esc(c.job)}</span>
      </span>
    </a>`;
  }).join("");
})();
