const MONSTERS = window.MONSTERS || [];
const META = window.SITE_META || {};
const app = document.getElementById("app");
const count = document.getElementById("count");

const PAGE_SIZE = 40;
const state = { q: "", type: "", element: "", appear: "", limit: PAGE_SIZE };
state.q = new URLSearchParams(location.search).get("q") || "";

function esc(text) {
  return String(text == null ? "" : text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function fmt(value) {
  if (value === null || value === undefined || value === "") return "";
  const n = Number(value);
  if (!Number.isFinite(n)) return esc(value);
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 1000) / 1000);
}

function badge(text, cls) {
  return `<span class="badge ${cls || "soft"}">${esc(text)}</span>`;
}

function monsterCard(m) {
  const tags = [badge(m.element, m.element === "愚者" ? "S" : "")];
  if (m.isBoss) tags.push(badge("首领", "hidden-tag"));
  tags.push(badge(`${m.appearances.length} 处出现`));
  const levels = m.appearances.map((a) => Number(a.lv)).filter((n) => Number.isFinite(n));
  const levelLabel = levels.length
    ? (Math.min(...levels) === Math.max(...levels) ? `等级 ${Math.min(...levels)}` : `Lv.${Math.min(...levels)}~${Math.max(...levels)}`)
    : `初始等级 ${esc(m.initialLevel)}`;
  return `<a class="index-card monster-card" href="#/${m.id}">
    <span class="index-art"><img src="${esc(m.icon)}" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span>
    <span class="index-name">${esc(m.name)}</span>
    <span class="index-sub">${esc(m.element)} · ${m.isBoss ? "首领" : levelLabel}</span>
  </a>`;
}

const APPEAR_KINDS = ["主线", "困难", "支线", "活动", "冒险者委托"];

function filteredRows() {
  const q = state.q.trim();
  return MONSTERS.filter((m) => {
    if (state.type === "boss" && !m.isBoss) return false;
    if (state.type === "normal" && m.isBoss) return false;
    if (state.element && m.element !== state.element) return false;
    if (state.appear && !m.appearances.some((a) => a.kind === state.appear)) return false;
    if (!q) return true;
    return `${m.name} ${m.element}`.includes(q);
  });
}

// Renders only the grid + "load more" footer so typing in the search box does
// not rebuild (and blur) the toolbar. Initial page weight = PAGE_SIZE cards.
function updateGrid() {
  const rows = filteredRows();
  const visible = rows.slice(0, state.limit);
  const grid = document.getElementById("monster-grid");
  const more = document.getElementById("monster-more");
  if (!grid || !more) return;
  count.textContent = `${rows.length} 种怪物`;
  grid.innerHTML = visible.length
    ? visible.map(monsterCard).join("")
    : `<p class="empty">没有符合条件的怪物，试试清空筛选。</p>`;
  const remaining = rows.length - visible.length;
  more.innerHTML = remaining > 0
    ? `<p class="load-more-note" id="loadMoreNote">已显示 ${visible.length} / ${rows.length} 种</p><button type="button" class="load-more" id="loadMore">加载更多（还有 ${remaining} 种）</button>`
    : (rows.length ? `<p class="load-more-note" id="loadMoreNote">已显示全部 ${rows.length} 种怪物</p>` : "");
  const btn = document.getElementById("loadMore");
  if (btn) {
    btn.addEventListener("click", () => {
      state.limit += PAGE_SIZE;
      updateGrid();
      const next = document.getElementById("loadMore");
      if (next) next.focus();
      else if (document.getElementById("loadMoreNote")) document.getElementById("loadMoreNote").setAttribute("tabindex", "-1");
    });
  }
}

function renderList() {
  const options = (values, current, label = "全部") =>
    `<option value="">${label}</option>` + values.map((v) => `<option value="${esc(v)}" ${v === current ? "selected" : ""}>${esc(v)}</option>`).join("");
  const elements = [...new Set(MONSTERS.map((m) => m.element))];
  app.innerHTML = `
    <h1 class="page-title">怪物</h1>
    <p class="lead">收录 ${MONSTERS.length} 种在游戏表中实际出现过的怪物，展示属性、技能与出现地点。怪物立绘由游戏内 Spine 模型渲染，非官方 2D 原画。</p>
    <div class="toolbar">
      <label>搜索<input id="f-q" value="${esc(state.q)}" placeholder="名称 / 代号" autocomplete="off"></label>
      <label>类型<select id="f-type">
        <option value="" ${state.type === "" ? "selected" : ""}>全部</option>
        <option value="boss" ${state.type === "boss" ? "selected" : ""}>首领</option>
        <option value="normal" ${state.type === "normal" ? "selected" : ""}>普通</option>
      </select></label>
      <label>属性<select id="f-el">${options(elements, state.element)}</select></label>
      <label>出现于<select id="f-appear">${options(APPEAR_KINDS, state.appear)}</select></label>
    </div>
    <section class="index-grid" id="monster-grid" aria-live="polite"></section>
    <div class="load-more-wrap" id="monster-more"></div>`;
  document.getElementById("f-q").addEventListener("input", (e) => { state.q = e.target.value; state.limit = PAGE_SIZE; updateGrid(); });
  document.getElementById("f-type").addEventListener("change", (e) => { state.type = e.target.value; state.limit = PAGE_SIZE; updateGrid(); });
  document.getElementById("f-el").addEventListener("change", (e) => { state.element = e.target.value; state.limit = PAGE_SIZE; updateGrid(); });
  document.getElementById("f-appear").addEventListener("change", (e) => { state.appear = e.target.value; state.limit = PAGE_SIZE; updateGrid(); });
  updateGrid();
}

function appearanceList(m) {
  const groups = {};
  for (const a of m.appearances) {
    const key = a.kind + (a.difficulty ? ` · ${a.difficulty}` : "");
    (groups[key] = groups[key] || []).push(a);
  }
  return Object.entries(groups).map(([kind, list]) => `
    <div class="appear-group">
      <h4>${esc(kind)}</h4>
      <div class="appear-lines">
        ${list.map((a) => `<span class="appear-line"><b>${esc(a.code)}</b> ${esc(a.stage)}${a.lv != null ? ` <em>${esc(a.lv)} 级</em>` : ""}${a.floors ? ` <em>${a.floors[0]}-${a.floors[1]} 层</em>` : ""}</span>`).join("")}
      </div>
    </div>`).join("");
}

function renderDetail(id) {
  const m = MONSTERS.find((x) => String(x.id) === String(id));
  count.textContent = "";
  if (!m) {
    app.innerHTML = `<a class="back" href="monsters.html">返回怪物图鉴</a>`;
    return;
  }
  document.title = `${m.name} · 怪物图鉴`;
  const rows = [
    ["初始等级", m.initialLevel],
    ["生命", m.stats.hp],
    ["攻击力", m.stats.atk],
    ["防御力", m.stats.def],
    ["精神力", m.stats.mind],
    ["速度", m.stats.spd],
    ["暴击率", `${fmt(m.stats.crit * 100)}%`],
    ["暴击伤害", `${fmt(m.stats.critDmg * 100)}%`],
    ["攻击距离", m.combatDistanceName],
  ];
  const growth = [
    ["生命成长", `+${fmt(m.stats.hpGrow)} / 级`],
    ["攻击成长", `+${fmt(m.stats.atkGrow)} / 级`],
    ["防御成长", `+${fmt(m.stats.defGrow)} / 级`],
    ["精神成长", `+${fmt(m.stats.mindGrow)} / 级`],
  ];
  const skills = m.skills.length
    ? m.skills.map((s) => `<article class="skill"><div class="slot">${esc(s.slot)}</div><h3>${esc(s.name)}</h3><p>${esc(s.desc)}</p></article>`).join("")
    : `<p class="empty"></p>`;
  app.innerHTML = `
    <p class="preview-tag"><a href="monsters.html">← 返回怪物图鉴</a></p>
    <div class="monster-head">
      <div class="monster-art-box">${m.portrait || m.icon ? `<img src="${esc(m.portrait || m.icon)}" alt="" onerror="this.remove()">` : ""}</div>
      <div>
        <h1 class="page-title" style="margin-top:0">${esc(m.name)}</h1>
                <p class="card-tags">
          ${badge(m.element)}
          ${m.isBoss ? badge("首领", "hidden-tag") : badge("普通")}
          ${m.appearances.length ? badge(`${m.appearances.length} 处出现`) : ""}
        </p>
      </div>
    </div>
    <h2 class="section-title">属性</h2>
    <div class="table-wrap"><table class="data-table"><tbody>
      ${rows.filter(([, v]) => v !== "" && v != null).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td class="num">${esc(fmt(v))}</td></tr>`).join("")}
    </tbody></table></div>
    <h2 class="section-title">成长</h2>
    <div class="table-wrap"><table class="data-table"><tbody>
      ${growth.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td class="num">${esc(v)}</td></tr>`).join("")}
    </tbody></table></div>
    <h2 class="section-title">技能</h2>
    <section class="panel">${skills}</section>
    <h2 class="section-title">出现地点</h2>
    ${m.appearances.length ? `<section class="panel">${appearanceList(m)}</section>` : `<p class="empty">该怪物暂未在当前版本关卡中出现。</p>`}`;
}

function route() {
  const raw = location.hash.replace(/^#\/?/, "");
  const id = raw ? Number(raw) : 0;
  if (id) renderDetail(id);
  else {
    document.title = "怪物 · 幻想之都的黑猫";
    renderList();
  }
}

window.addEventListener("hashchange", route);
route();
