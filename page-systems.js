const SYSTEMS = window.SYSTEMS || {};
const app = document.getElementById("app");
const count = document.getElementById("count");

const TABS = ["战令", "商店", "贸易补给", "养成", "竞技场", "家园", "雇员", "成就", "收藏"];

function esc(text) {
  return String(text == null ? "" : text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
function badge(text, cls) {
  return `<span class="badge ${cls || "soft"}">${esc(text)}</span>`;
}
function fmt(n) {
  if (n == null || n === "") return "";
  const num = Number(n);
  if (!Number.isFinite(num)) return String(n);
  if (Number.isInteger(num)) return String(num);
  return String(Math.round(num * 1000) / 1000);
}
function itemChip(r) {
  if (!r) return "—";
  return `<span class="reward-chip">${r.icon ? `<img src="${esc(r.icon)}" alt="" loading="lazy" onerror="this.remove()">` : ""}<span>${esc(r.name || "")}</span>${r.amount ? `<em>×${esc(r.amount)}</em>` : ""}</span>`;
}
function rewardTile(r) {
  if (!r) return "";
  return `<div class="sys-reward-tile">
    ${r.icon ? `<img src="${esc(r.icon)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="sys-reward-fallback">${esc((r.name || "?").slice(0, 1))}</span>`}
    <b>${esc(r.name || "")}</b>
    <em>×${esc(fmt(r.amount) || 1)}</em>
  </div>`;
}
function chips(list) {
  if (!list || !list.length) return "—";
  return `<div class="rewards">${list.map(itemChip).join("")}</div>`;
}
function kv(rows) {
  return `<ul class="kv-list">${rows.map(([k, v]) => `<li><b>${esc(k)}</b><span>${esc(v)}</span></li>`).join("")}</ul>`;
}
function panel(title, inner, note) {
  return `<section class="panel"><h2>${esc(title)}</h2>${note ? `` : ""}${inner}</section>`;
}
function table(headers, rows) {
  return `<div class="table-wrap"><table class="data-table"><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function renderBattlePass() {
  const b = SYSTEMS.battlepass || {};
  const d = b.defines || {};
  const seasonsList = (b.seasons || []).filter((s) => !String(s.id).startsWith("T"));
  const seasonName = Object.fromEntries(seasonsList.map((s) => [s.id, s.title]));
  const regionName = { tw: "繁中", cn: "简中", "": "通用" };
  const seasons = seasonsList.map((s) => `<tr><td>${esc(s.title)}</td><td>${esc(regionName[s.region] || "通用")}</td><td>${esc(s.start)}</td><td>${esc(s.end)}</td></tr>`).join("");
  const rewards = (b.rewards || []).filter((r) => !String(r.season).startsWith("T")).map((r) => `<tr><td>${esc(seasonName[r.season] || r.season)}</td><td class="num">${esc(fmt(r.tier))}</td><td>${r.free ? itemChip(r.free) : "无"}</td><td>${r.paid ? itemChip(r.paid) : "无"}</td></tr>`).join("");
  const missions = (b.missions || []).filter((m) => !String(m.season).startsWith("T")).map((m) => `<tr><td>${esc(seasonName[m.season] || m.season)}</td><td class="num">第 ${esc(fmt(m.week))} 周</td><td class="num">${esc(fmt(m.exp))}</td><td>${esc(m.desc)}</td></tr>`).join("");
  return panel("战令规则", kv([
    ["每级经验", d.expPerTier], ["等级上限", d.maxTier], ["进阶价格", d.price ? `${d.price.name} × ${d.price.amount}` : ""],
    ["单级购买", d.pricePerTier ? `${d.pricePerTier.name} × ${d.pricePerTier.amount}` : ""], ["单次最多购买", d.maxTierPerPurchase],
  ]))
    + panel("赛季", table(["赛季", "地区", "开始", "结束"], seasons), "同一赛季在繁中/简中服务器的开放时间不同，奖励与任务内容一致。")
    + panel("战令奖励", table(["赛季", "等级", "免费", "进阶"], rewards), "“无”表示该等级未配置该项奖励；奖励内容以游戏内为准。")
    + panel("战令任务", table(["赛季", "周", "经验", "任务"], missions));
}

function renderShop() {
  const rows = (SYSTEMS.shop?.normal || []).map((r) => `<tr><td>${itemChip(r.product)}</td><td class="num">×${esc(fmt(r.amount))}</td><td>${itemChip(r.currency)} × ${esc(fmt(r.price))}</td><td class="num">${esc(fmt(r.limit))}</td></tr>`).join("");
  const paid = (SYSTEMS.paidShop || []).map((r) => `<tr><td>${esc(r["分类"])}</td><td>${esc(r["名称"])}</td><td>${itemChip(r["价格"])}</td><td>${chips(r["购买可获得"])}</td><td>${chips(r["首次购买赠送"])}</td><td class="num">${esc(fmt(r["限购"]))}</td><td>${esc(r["刷新"] || "")}</td><td>${esc(r["开始时间"] ? `${r["开始时间"]} ~ ${r["结束时间"]}` : "")}</td></tr>`).join("");
  const tw = SYSTEMS.tradewar || {};
  const warRows = (tw.shop || []).map((r) => `<tr><td>${itemChip(r.product)}</td><td>${itemChip(r.currency)}</td><td class="num">${esc(fmt(r["限购"]))}</td><td>${esc(r["刷新"])}</td></tr>`).join("");
  const tiers = (tw.tiers || []).map((t) => `<tr><td class="num">${esc(fmt(t["积分"]))}</td><td>${itemChip(t.reward)}</td></tr>`).join("");
  const scales = (tw["奖励系数"] || []).map(fmt).join("、");
  return panel("日常商店", table(["商品", "数量", "价格", "限购"], rows))
    + panel("付费商店", table(["分类", "名称", "价格", "购买可获得", "首次购买赠送", "限购", "刷新", "有效期"], paid))
    + panel("贸易战争", kv([
      ["红方", tw["红方"] || "京玺"],
      ["蓝方", tw["蓝方"] || "淘晶"],
      ["行动间隔", tw["行动间隔"] ? `每 ${tw["行动间隔"]} 次行动` : ""],
      ["伤害倍率", tw["伤害倍率"]],
      ["战斗时长", tw["战斗时长"] ? `${fmt(tw["战斗时长"])} 秒` : ""],
      ["系数", tw["系数"]],
    ]))
    + panel("贸易战争商店", table(["商品", "价格", "限购", "刷新"], warRows))
    + panel("贸易战争战斗奖励", `<p class="card-meta">基础奖励 ${itemChip(tw["基础奖励"])}。系数 ${esc(scales)}。</p>${table(["积分", "奖励"], tiers)}`);
}

function renderTradeSupply() {
  const s = SYSTEMS.subscription || {};
  const purchase = (s.purchase || []).map(rewardTile).join("");
  const daily = (s.daily || []).map(rewardTile).join("");
  const extra = s.extra ? rewardTile(s.extra) : "";
  return `
  <section class="sys-feature">
    <div class="sys-feature-hero">
      <div class="sys-feature-art">${s.icon ? `<img src="${esc(s.icon)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</div>
      <div class="sys-feature-copy">
        <p class="sys-feature-kicker">MONTHLY SUPPLY</p>
        <h2>${esc(s.name || "贸易补给许可")}</h2>
        <div class="sys-feature-tags">
          <span>周期 ${esc(fmt(s.cycleDays) || 30)} 天</span>
          <span>最长 ${esc(fmt(s.maxDays) || 180)} 天</span>
          <span>第 ${esc(fmt(s.extraDay) || 15)} 日额外</span>
        </div>
      </div>
    </div>
    <div class="sys-feature-grid">
      <article class="sys-feature-block">
        <h3>购买即得</h3>
        <div class="sys-reward-row">${purchase || "—"}</div>
      </article>
      <article class="sys-feature-block">
        <h3>每日补给</h3>
        <div class="sys-reward-row">${daily || "—"}</div>
      </article>
      <article class="sys-feature-block sys-feature-block-wide">
        <h3>第 ${esc(fmt(s.extraDay) || 15)} 日额外</h3>
        <div class="sys-reward-row">${extra || "—"}</div>
      </article>
    </div>
  </section>`;
}

function renderGrowth() {
  return panel("角色养成", `
    <ul class="kv-list">
      <li><b>星级上限</b><span>每个角色最高 5 星；星级提升会提高基础生命、攻击、防御与精神。</span></li>
      <li><b>升星材料</b><span>角色使用自己的专属梦境水晶，不是通用碎片；具体每星级消耗数量以游戏内界面为准。</span></li>
      <li><b>稀有度</b><span>角色初始稀有度分为 N / R / SR / SSR；目前规则表只为艾琳娜、奈亚配置了稀有度突破材料，其余角色暂未配置。</span></li>
      <li><b>查看角色</b><span>进入角色详情可以查看当前面板、技能、皮肤与 Q版；排行榜使用 80 级 0 星模型。</span></li>
    </ul>`, "这里只记录可以从规则表确认的养成规则；未公开的消耗数字不做推测。");
}

function renderArena() {
  const a = SYSTEMS.arena || {};
  const ranks = (a.ranks || []).map((r) => {
    const low = Math.min(Number(r.low) || 0, Number(r.high) || 0);
    const high = Math.max(Number(r.low) || 0, Number(r.high) || 0);
    return `<tr><td>${esc(r.name)}</td><td class="num">${esc(fmt(r.lv))}</td><td class="num">${esc(fmt(low))} ~ ${esc(fmt(high))} 名</td><td>${chips(r.rewards)}</td><td class="num">${esc(fmt(r.coinDaily))}</td><td class="num">${esc(fmt(r.coinWin))}</td></tr>`;
  }).join("");
  const exchange = (a.exchange || []).map((r) => `<tr><td>${chips([r])}</td><td class="num">${esc(fmt(r.coin))} ${esc(a.coin?.name || "竞技币")}</td><td class="num">${esc(fmt(r.limit))}</td><td>${esc(r.periodName || r.period || "")}</td></tr>`).join("");
  return panel("段位", table(["段位", "等级", "排名范围", "赛季奖励", "每日竞技币", "胜利竞技币"], ranks), "段位按竞技场排名划分，排名越靠前段位越高；赛季奖励按赛季结算时的最终段位发放；每日竞技币为每日结算获得、胜利竞技币为每场胜利获得，均用于竞技场兑换。")
    + panel("竞技场兑换", table(["奖励", "消耗", "限购", "刷新周期"], exchange));
}

function renderHome() {
  const slots = (SYSTEMS.home?.slots || []).filter((s) => s.isProduce);
  const rows = slots.map((s) => {
    const up = s.upgrades || {};
    const lvText = [1, 2, 3, 4].map((lv) => (up[lv] && up[lv].length ? `${lv} 级：${up[lv].map((x) => `${x.name}×${x.amount}`).join("、")}` : "")).filter(Boolean).join("<br>");
    return `<tr><td>${esc(s.furnitureTypeName || "")}</td><td class="num">${esc(fmt(s.produceValue))}</td><td class="num">${esc(fmt(s.maxLevel))}</td><td>${esc((s.produceStoreVals || []).join(" / "))}</td><td>${lvText}</td></tr>`;
  }).join("");
  return panel("家园生产位升级", table(["类型", "产出（/小时）", "等级上限", "仓储上限（等级 1~5）", "升级材料"], rows), "餐饮/休闲/工坊为普通位，无生产与升级数据，未列入表格；产出为每小时基础产出。");
}

function renderLabor() {
  const l = SYSTEMS.labor || {};
  const RARITY_LABEL = { 1: "稀有度 1", 2: "稀有度 2", 3: "稀有度 3", 4: "稀有度 4", 5: "稀有度 5" };
  const chars = (l.characters || []).map((c) => {
    const busts = (c.largeBusts || c.busts || []).filter(Boolean);
    const bustGroups = [];
    busts.forEach((src, i) => {
      const last = bustGroups[bustGroups.length - 1];
      if (last && last.src === src) last.end = i + 1;
      else bustGroups.push({ src, start: i + 1, end: i + 1 });
    });
    const bustRow = bustGroups.length
      ? `<h4 class="mini-title">立绘变化</h4><div class="labor-busts">${bustGroups.map((g) => `<figure class="labor-bust"><img src="${esc(g.src)}" alt="" loading="lazy" onerror="this.parentElement.remove()"><figcaption>${g.start === g.end ? `稀有度 ${g.start}` : `稀有度 ${g.start}–${g.end}`}</figcaption></figure>`).join("")}</div>`
      : "";
    const upRows = (c.upgrades || []).map((u) => {
      const mats = (u.items || []).map((x) => `${esc(x.name)}×${esc(fmt(x.amount))}`).join("、") || "—";
      const qs = (c.quests?.[u.rarity] || []).map((q) => esc((q.title || "").replace("小副", "小幅").replace(/。$/, ""))).join("；") || "无额外任务";
      return `<tr><td>突破第 ${esc(fmt(u.rarity))} 阶段</td><td>${mats}</td><td>${qs}${qs === "无额外任务" ? "" : "。"}</td></tr>`;
    }).join("");
    const abRows = Object.entries(c.abilities || {}).map(([lv, arr]) => `<tr><td>稀有度 ${esc(lv)}</td><td>${arr.map((x) => esc((x.title || "").replace("小副", "小幅"))).join("、")}</td></tr>`).join("");
    return `<article class="card card-block">
      <div class="labor-head">
        <div class="card-art">${c.icon ? `<img src="${esc(c.icon)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</div>
        <div class="card-body">
          <h3 class="card-title">${esc(c.name)}</h3>
          <p class="card-meta">${esc(c.race || "")} · ${esc(c.city || "")}${c.age ? " · " + esc(c.age) + " 岁" : ""}</p>
          <p class="card-text">${esc(c.desc)}</p>
          ${c.keyItem ? `<p class="card-meta">解锁道具：${itemChip(c.keyItem)}</p>` : ""}
        </div>
      </div>
      <details class="fold" style="margin:10px 0 0">
        <summary>立绘、突破材料与任务、雇员能力</summary>
        <div class="fold-body">
          ${bustRow}
          <h4 class="mini-title">突破所需材料与任务</h4>
          <div class="table-wrap"><table class="data-table"><thead><tr><th>突破阶段</th><th>所需材料</th><th>突破任务</th></tr></thead><tbody>${upRows}</tbody></table></div>
          <h4 class="mini-title">雇员能力（按稀有度）</h4>
          <div class="table-wrap"><table class="data-table"><thead><tr><th>阶段</th><th>能力</th></tr></thead><tbody>${abRows}</tbody></table></div>
        </div>
      </details>
    </article>`;
  }).join("");
  const points = (l.points || []).map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.city)}</td><td class="num">${esc(fmt(p.duration))} 分钟</td><td>${esc(fmt(p.chapter))}-${esc(fmt(p.level))}</td><td>${chips(p.rewards)}</td></tr>`).join("");
  const bonus = (l.bonus || []).map((b) => `<tr><td class="num">${esc(fmt(b.index))}</td><td>${chips(b.rewards)}</td></tr>`).join("");
  return panel("雇员", `<div class="labor-list">${chars}</div>`)
    + panel("远征地", table(["地点", "城市", "时长", "解锁关卡", "奖励"], points))
    + panel("额外奖励池", table(["编号", "奖励"], bonus));
}

function renderAchievements() {
  const rows = (SYSTEMS.achievements || []).map((a) => `<tr><td class="num">${esc(fmt(a.index))}</td><td>${esc(a.desc)}</td><td>${chips(a.rewards)}</td></tr>`).join("");
  return panel("成就", `<div class="table-wrap"><table class="data-table"><thead><tr><th>编号</th><th>成就</th><th>奖励</th></tr></thead><tbody>${rows}</tbody></table></div>`, "成就分类与达成进度以游戏内成就界面为准。");
}

function renderCollection() {
  const c = SYSTEMS.collection || {};
  const bp = (c.bp || []).map((b) => `<article class="card"><div class="card-art">${b.icon ? `<img src="${esc(b.icon)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</div><div class="card-body"><h3 class="card-title">${esc(b.name)}</h3><p class="card-text">${esc(b.desc)}</p>${(b.recipe || []).length ? `<p class="card-meta">配方：${b.recipe.map((r) => `${esc(r.name)} ×${esc(fmt(r.min))}-${esc(fmt(r.max))}${r.bonus ? "（成功率加成 +" + Math.round(r.bonus * 100) + "%）" : ""}`).join("、")}</p>` : ""}</div></article>`).join("");
  const loginRow = (d) => `<tr><td class="num">第 ${esc(fmt(d.day))} 日</td><td>${chips(d.normal)}</td><td>${chips(d.special)}</td></tr>`;
  const daily = (c.daily || []).map(loginRow).join("");
  const dailyGeneral = (c.dailyGeneral || []).map(loginRow).join("");
  const newbie = (c.newbie || []).map((d) => `<tr><td class="num">第 ${esc(fmt(d.day))} 天</td><td>${chips(d.rewards)}</td></tr>`).join("");
  const topup = (c.firstTopup || []).map((d) => `<tr><td class="num">第 ${esc(fmt(d.day))} 天</td><td>${chips(d.rewards)}</td></tr>`).join("");
  return panel("收藏", `<div class="grid-cards grid-wide">${bp}</div>`, "配方材料的品质/数量会影响成功率，表中为成功率加成；基础成功率以游戏内为准。")
    + panel("每日登录 · 首轮", table(["日", "登录奖励", "特别奖励"], daily))
    + panel("每日登录 · 后续周期", table(["日", "登录奖励", "特别奖励"], dailyGeneral))
    + panel("新手登录", table(["天数", "奖励"], newbie))
    + panel("首充奖励", table(["档位", "奖励"], topup));
}

const RENDER = {
  "战令": renderBattlePass, "商店": renderShop, "贸易补给": renderTradeSupply, "养成": renderGrowth,
  "竞技场": renderArena, "家园": renderHome, "雇员": renderLabor,
  "成就": renderAchievements, "收藏": renderCollection,
};

function currentTab() {
  let key = (location.hash || "").replace(/^#\/?/, "");
  try { key = decodeURIComponent(key); } catch (e) { key = ""; }
  if (key === "卡池") return "贸易补给";
  // Hash is user-controlled: only accept known tabs (no __proto__/constructor).
  return TABS.includes(key) && Object.prototype.hasOwnProperty.call(RENDER, key) ? key : "战令";
}

let restoreTabFocus = false;

function render() {
  const tab = currentTab();
  count.textContent = "玩法系统";
  const tabIndex = Math.max(0, TABS.indexOf(tab));
  app.innerHTML = `
    <h1 class="page-title">玩法系统</h1>
    <div class="sys-tabs" role="tablist" aria-label="玩法系统分类">${TABS.map((name, i) => `<a class="tab sys-tab ${name === tab ? "on" : ""}" id="sys-tab-${i}" data-tab="${esc(name)}" href="#${encodeURIComponent(name)}" role="tab" aria-controls="sys-body" aria-selected="${name === tab ? "true" : "false"}" tabindex="${name === tab ? "0" : "-1"}">${esc(name)}</a>`).join("")}</div>
    <div id="sys-body" role="tabpanel" aria-labelledby="sys-tab-${tabIndex}" tabindex="0">${RENDER[tab]()}</div>`;
  const tabsEl = app.querySelector(".sys-tabs");
  if (tabsEl) {
    tabsEl.addEventListener("click", (e) => {
      if (e.target.closest(".sys-tab")) restoreTabFocus = true;
    });
    tabsEl.addEventListener("keydown", (e) => {
      const idx = TABS.indexOf(tab);
      let next = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (idx + 1) % TABS.length;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (idx - 1 + TABS.length) % TABS.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = TABS.length - 1;
      if (next == null) return;
      e.preventDefault();
      restoreTabFocus = true;
      location.hash = "#" + encodeURIComponent(TABS[next]);
    });
  }
  if (restoreTabFocus) {
    restoreTabFocus = false;
    const active = app.querySelector(".sys-tab.on");
    if (active) active.focus();
  }
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", render);
render();
