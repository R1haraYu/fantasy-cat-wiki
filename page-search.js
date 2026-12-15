const INDEX = (window.SEARCH_INDEX || []).concat(window.MAP_SEARCH_INDEX || []);
const qInput = document.getElementById("q");
const resultsEl = document.getElementById("results");
const hintEl = document.getElementById("hint");
const countEl = document.getElementById("count");
const typeFilterEl = document.getElementById("type-filter");
let activeType = "";
const initialParams = new URLSearchParams(location.search);
activeType = initialParams.get("type") || "";

const TYPE_ORDER = ["角色", "技能", "装备", "装备词条", "道具", "怪物", "关卡", "地图", "剧情", "资料库", "任务", "系统", "排行", "玩法", "工具"];
// Hot chips are validated against the live index so a dead term can never ship again.
const HOT_TERMS = ["艾琳娜", "精神鼓舞", "升星", "回声之森", "战令", "主线", "宝箱"].filter((w) => {
  const word = w.toLowerCase();
  return INDEX.some((e) => `${e.n} ${e.x || ""}`.toLowerCase().includes(word));
});

function esc(text) {
  return String(text == null ? "" : text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Search index URLs are build-time relative links; still reject dangerous schemes.
function safeUrl(url) {
  const value = String(url == null ? "" : url).trim();
  if (!value) return "search.html";
  if (/^(?:javascript|data|vbscript|file):/i.test(value)) return "search.html";
  return value;
}

// Relevance: exact name > name prefix > name substring > body/description match.
function matchScore(entry, word) {
  const name = String(entry.n || "").toLowerCase();
  if (name === word) return 0;
  if (name.startsWith(word)) return 1;
  if (name.includes(word)) return 2;
  return 3;
}

function syncUrl(word, type) {
  if (!history.replaceState) return;
  const url = new URL(location.href);
  if (word) url.searchParams.set("q", word); else url.searchParams.delete("q");
  if (type) url.searchParams.set("type", type); else url.searchParams.delete("type");
  history.replaceState(null, "", url.pathname + url.search + url.hash);
}

function render(q) {
  const word = q.trim().toLowerCase();
  if (!word) {
    activeType = "";
    typeFilterEl.innerHTML = "";
    hintEl.textContent = "输入关键词开始搜索；也可以直接浏览顶部各图鉴页面。";
    countEl.textContent = "";
    resultsEl.innerHTML = `
      <div class="search-tips">
        <p class="section-sub">热门入口</p>
        <p>${HOT_TERMS.map((w) => `<a class="chip" href="search.html?q=${encodeURIComponent(w)}">${esc(w)}</a>`).join(" ")}</p>
      </div>`;
    syncUrl("", "");
    return;
  }
  // Stable relevance sort: score first, original index as tie-breaker.
  const ranked = INDEX.map((e, i) => ({ e, i, s: matchScore(e, word) }))
    .filter((x) => x.s < 3 || `${x.e.x || ""}`.toLowerCase().includes(word))
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .map((x) => x.e);
  const rows = ranked;
  const groups = {};
  rows.forEach((e) => (groups[e.t] = groups[e.t] || []).push(e));
  const bestRank = new Map();
  rows.forEach((e, i) => { if (!bestRank.has(e.t)) bestRank.set(e.t, i); });
  const types = Object.keys(groups).sort((a, b) =>
    (bestRank.get(a) ?? 1e9) - (bestRank.get(b) ?? 1e9) || TYPE_ORDER.indexOf(a) - TYPE_ORDER.indexOf(b)
  );
  if (activeType && !groups[activeType]) activeType = "";
  typeFilterEl.innerHTML = `<button class="chip search-type-chip ${activeType ? "" : "on"}" type="button" data-type="" aria-pressed="${activeType ? "false" : "true"}">全部 <em>${rows.length}</em></button>` +
    types.map((t) => `<button class="chip search-type-chip ${activeType === t ? "on" : ""}" type="button" data-type="${esc(t)}" aria-pressed="${activeType === t ? "true" : "false"}">${esc(t)} <em>${groups[t].length}</em></button>`).join("");
  typeFilterEl.querySelectorAll("[data-type]").forEach((b) => b.addEventListener("click", () => {
    activeType = b.dataset.type || "";
    render(qInput.value);
  }));
  const shown = activeType ? (groups[activeType] || []) : rows;
  hintEl.textContent = `找到 ${shown.length} 条与「${q.trim()}」相关的内容${activeType ? `（${activeType}）` : ""}`;
  countEl.textContent = `${shown.length} 条结果`;
  syncUrl(q.trim(), activeType);
  if (!shown.length) {
    resultsEl.innerHTML = `<p class="empty">没有找到相关内容。可以试试更短的关键词，或者浏览上方图鉴页面。</p>`;
    return;
  }
  const shownGroups = {};
  shown.forEach((e) => (shownGroups[e.t] = shownGroups[e.t] || []).push(e));
  const shownTypes = Object.keys(shownGroups).sort((a, b) =>
    (bestRank.get(a) ?? 1e9) - (bestRank.get(b) ?? 1e9) || TYPE_ORDER.indexOf(a) - TYPE_ORDER.indexOf(b)
  );
  resultsEl.innerHTML = shownTypes.map((t) => `
    <h2 class="section-title">${esc(t)} <span class="badge soft">${shownGroups[t].length}</span></h2>
    <div class="grid-cards">
      ${shownGroups[t].map((e) => `<a class="card search-item" href="${esc(safeUrl(e.u))}">
        <div class="card-body">
          <h3 class="card-title">${esc(e.n)}</h3>
          ${e.x ? `<p class="card-text">${esc(e.x)}</p>` : ""}
        </div>
      </a>`).join("")}
    </div>`).join("");
}

const initial = initialParams.get("q") || "";
qInput.value = initial;
qInput.addEventListener("input", () => {
  activeType = "";
  render(qInput.value);
});
render(initial);
