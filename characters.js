(() => {
  "use strict";
  const SITE = "";
  const roster = (window.CODEX || []).filter((c) => !c.hidden);
  const assets = window.CHARACTER_ASSETS || {};
  const grid = document.getElementById("characterGrid");
  const count = document.getElementById("visibleCount");
  const qInput = document.getElementById("pv-q");
  const raritySelect = document.getElementById("pv-rarity");
  const elementSelect = document.getElementById("pv-element");
  const jobSelect = document.getElementById("pv-job");
  const resetButton = document.getElementById("pv-reset");
  if (!grid) return;

  const RARITY_ORDER = ["N", "R", "SR", "SSR"];
  const rarities = RARITY_ORDER.filter((rarity) => roster.some((c) => c.rarity === rarity));
  const elements = [...new Set(roster.map((c) => c.element))].filter(Boolean);
  const jobs = [...new Set(roster.map((c) => c.job))].filter(Boolean);

  const esc = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));

  function fillSelect(select, values) {
    select.innerHTML = '<option value="">全部</option>' + values.map((value) =>
      `<option value="${esc(value)}">${esc(value)}</option>`).join("");
  }
  fillSelect(raritySelect, rarities);
  fillSelect(elementSelect, elements);
  fillSelect(jobSelect, jobs);

  function iconOf(id) {
    const asset = assets[String(id)] || {};
    const skin = (asset.skins || [])[0] || {};
    return asset.icon || skin.avatar || `img/icon/${id}.webp`;
  }

  function render() {
    const q = qInput.value.trim();
    const rarity = raritySelect.value;
    const element = elementSelect.value;
    const job = jobSelect.value;
    const rows = roster.filter((c) => {
      if (rarity && c.rarity !== rarity) return false;
      if (element && c.element !== element) return false;
      if (job && c.job !== job) return false;
      if (q && !`${c.name} ${c.rarity} ${c.element} ${c.job} ${c.race}`.includes(q)) return false;
      return true;
    });
    count.textContent = String(rows.length);
    grid.innerHTML = rows.length ? rows.map((c) => `
      <a class="pv-index-card" href="${SITE}character_detail.html?id=${c.id}">
        <span class="pv-index-rarity">${esc(c.rarity)}</span>
        <span class="pv-index-art"><img src="${SITE}${esc(iconOf(c.id))}" alt="${esc(c.name)}" loading="lazy" onerror="this.remove()"></span>
        <span class="pv-index-body">
          <span class="pv-index-name">${esc(c.name)}</span>
          <span class="pv-index-sub">${esc(c.element)} · ${esc(c.job)}</span>
        </span>
      </a>`).join("") : '<p class="pv-empty">没有符合筛选条件的角色。</p>';
  }

  [qInput, raritySelect, elementSelect, jobSelect].forEach((el) => {
    el.addEventListener("input", render);
    el.addEventListener("change", render);
  });
  resetButton.addEventListener("click", () => {
    qInput.value = "";
    raritySelect.value = "";
    elementSelect.value = "";
    jobSelect.value = "";
    render();
  });
  render();
})();
