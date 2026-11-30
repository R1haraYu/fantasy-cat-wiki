const INDEX = (window.SEARCH_INDEX || []).concat(window.MAP_SEARCH_INDEX || []);
const qInput = document.getElementById("q");
const resultsEl = document.getElementById("results");
const hintEl = document.getElementById("hint");
const countEl = document.getElementById("count");
const typeFilterEl = document.getElementById("type-filter");
let activeType = "";

const TYPE_ORDER = ["角色", "技能", "装备", "装备词条", "道具", "怪物", "关卡", "地图", "剧情", "资料库", "任务", "系统", "卡池", "排行"];

function esc(text) {
  return String(text == null ? "" : text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function render(q) {
  const word = q.trim().toLowerCase();
  const rows = word
    ? INDEX.filter((e) => `${e.n} ${e.x || ""}`.toLowerCase().includes(word))
    : [];
  if (!word) {
    activeType = "";
    typeFilterEl.innerHTML = "";
    hintEl.textContent = "输入关键词开始搜索；也可以直接浏览顶部各图鉴页面。";
    countEl.textContent = "";
    resultsEl.innerHTML = `
      <div class="search-tips">
        <p class="section-sub">热门入口</p>
        <p>${["艾琳娜", "精神鼓舞", "星辉祈望", "升星", "回声之森", "战令", "主线"].map((w) => `<a class="chip" href="search.html?q=${encodeURIComponent(w)}">${esc(w)}</a>`).join(" ")}</p>
      </div>`;
    return;
  }
  const groups = {};
  rows.forEach((e) => (groups[e.t] = groups[e.t] || []).push(e));
  const types = Object.keys(groups).sort((a, b) => TYPE_ORDER.indexOf(a) - TYPE_ORDER.indexOf(b));
  if (activeType && !groups[activeType]) activeType = "";
  typeFilterEl.innerHTML = `<button class="chip search-type-chip ${activeType ? "" : "on"}" type="button" data-type="">全部 <em>${rows.length}</em></button>` +
    types.map((t) => `<button class="chip search-type-chip ${activeType === t ? "on" : ""}" type="button" data-type="${esc(t)}">${esc(t)} <em>${groups[t].length}</em></button>`).join("");
  typeFilterEl.querySelectorAll("[data-type]").forEach((b) => b.addEventListener("click", () => {
    activeType = b.dataset.type || "";
    render(qInput.value);
  }));
  const shown = activeType ? (groups[activeType] || []) : rows;
  hintEl.textContent = `找到 ${shown.length} 条与「${q}」相关的内容${activeType ? `（${activeType}）` : ""}`;
  countEl.textContent = `${shown.length} 条结果`;
  if (!shown.length) {
    resultsEl.innerHTML = `<p class="empty">没有找到相关内容。可以试试更短的关键词，或者浏览上方图鉴页面。</p>`;
    return;
  }
  const shownGroups = {};
  shown.forEach((e) => (shownGroups[e.t] = shownGroups[e.t] || []).push(e));
  const shownTypes = Object.keys(shownGroups).sort((a, b) => TYPE_ORDER.indexOf(a) - TYPE_ORDER.indexOf(b));
  resultsEl.innerHTML = shownTypes.map((t) => `
    <h2 class="section-title">${esc(t)} <span class="badge soft">${shownGroups[t].length}</span></h2>
    <div class="grid-cards">
      ${shownGroups[t].map((e) => `<a class="card search-item" href="${esc(e.u)}">
        <div class="card-body">
          <h3 class="card-title">${esc(e.n)}</h3>
          ${e.x ? `<p class="card-text">${esc(e.x)}</p>` : ""}
        </div>
      </a>`).join("")}
    </div>`).join("");
}

const initial = new URLSearchParams(location.search).get("q") || "";
qInput.value = initial;
qInput.addEventListener("input", () => { activeType = ""; render(qInput.value); });
render(initial);
