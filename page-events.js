const DATA = window.EVENTS || { events: [] };
const EVENTS = DATA.events || [];
const app = document.getElementById("app");

function esc(text) {
  return String(text == null ? "" : text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function safeDecode(value) {
  try { return decodeURIComponent(value); } catch (e) { return value; }
}

function heroStyle(url) {
  return url ? ` style="background-image:url('${esc(url)}')"` : "";
}

function giftArt(url, alt) {
  if (!url) return "";
  return `<img class="ev-hero-art" src="${esc(url)}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
}

function tags(event) {
  const list = [];
  if (event.location) list.push(`<span class="ev-tag">📍 ${esc(event.location)}</span>`);
  if (event.period) list.push(`<span class="ev-tag">🕒 ${esc(event.period)}</span>`);
  if (event.recommendLv) list.push(`<span class="ev-tag">推荐等级 Lv.${esc(event.recommendLv)}</span>`);
  return list.length ? `<div class="ev-tags">${list.join("")}</div>` : "";
}

function exchangeCard(exchange) {
  if (!exchange) return "";
  const icon = exchange.icon ? `<img src="${esc(exchange.icon)}" alt="" loading="lazy" decoding="async">` : "";
  return `<div class="ev-card">
    <b>活动代币</b>
    <div class="ev-exchange">${icon}<div><div class="ev-ex-name">${esc(exchange.name)}</div><small>${esc(exchange.note || "")}</small></div></div>
  </div>`;
}

function milestones(event) {
  const rows = event.milestones || [];
  if (!rows.length) return "";
  return `<section class="ev-section" aria-labelledby="ms-${esc(event.id)}">
    <div class="ev-section-head"><h3 id="ms-${esc(event.id)}">累计开箱奖励</h3><span>累计开启 ${rows[rows.length - 1].count} 次可领取全部</span></div>
    <div class="ev-milestones">${rows.map((m) => `
      <div class="ev-milestone">
        <b>${esc(m.count)} 次</b>
        ${m.icon ? `<img src="${esc(m.icon)}" alt="" loading="lazy" decoding="async">` : ""}
        <span>${esc(m.name)}</span>
        <em>×${esc(m.amount)}</em>
      </div>`).join("")}</div>
  </section>`;
}

function rewards(event) {
  const rows = event.rewards || [];
  if (!rows.length) return "";
  return `<section class="ev-section" aria-labelledby="rw-${esc(event.id)}">
    <div class="ev-section-head"><h3 id="rw-${esc(event.id)}">礼盒奖励池</h3><span>共 ${esc(event.sequenceTotal || "")} 次开箱 · ${rows.length} 种奖励</span></div>
    <div class="ev-rewards">${rows.map((r) => `
      <div class="ev-reward">
        ${r.icon ? `<img src="${esc(r.icon)}" alt="" loading="lazy" decoding="async">` : ""}
        <span><b>${esc(r.name)}</b><em>×${esc(r.amount)} · 出现 ${esc(r.times)} 次</em></span>
      </div>`).join("")}</div>
  </section>`;
}

function tutorials(event) {
  const rows = event.tutorials || [];
  if (!rows.length) return "";
  return `<section class="ev-section" aria-labelledby="tu-${esc(event.id)}">
    <div class="ev-section-head"><h3 id="tu-${esc(event.id)}">活动说明图</h3><span>游戏内活动面板</span></div>
    <div class="ev-tutorials">${rows.map((t) => `<figure><img src="${esc(t.src)}" alt="${esc(t.alt || "")}" loading="lazy" decoding="async"><figcaption>${esc(t.alt || "")}</figcaption></figure>`).join("")}</div>
  </section>`;
}

function notes(event) {
  const rows = event.notes || [];
  if (!rows.length) return "";
  return `<section class="ev-section"><div class="ev-section-head"><h3>说明</h3></div>
    <ul class="ev-notes">${rows.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>
  </section>`;
}

function renderEvent(event) {
  const titleId = `ev-title-${event.id}`;
  return `<article class="ev-event" id="${esc(event.id)}" aria-labelledby="${esc(titleId)}">
    <div class="ev-hero"${heroStyle(event.hero)}>
      <div class="ev-hero-copy">
        <p class="ev-kicker">${esc(event.subtitle || "EVENT")}</p>
        <h2 id="${esc(titleId)}">${esc(event.name)}</h2>
        <p>${esc(event.desc)}</p>
        ${tags(event)}
      </div>
      ${giftArt(event.gift, event.name)}
    </div>
    <div class="ev-body">
      <div>
        <h3>活动玩法</h3>
        <ul class="ev-mechanics">${(event.mechanics || []).map((m) => `<li>${esc(m)}</li>`).join("")}</ul>
      </div>
      <div class="ev-side">
        ${exchangeCard(event.exchange)}
        <div class="ev-card"><b>活动入口</b><small>${esc(event.entry || event.location || "游戏内活动面板")}。活动时间与开放条件以游戏内公告为准。</small></div>
      </div>
    </div>
    ${tutorials(event)}
    ${milestones(event)}
    ${rewards(event)}
    ${notes(event)}
  </article>`;
}

function render() {
  document.title = "活动 · 幻想之都的黑猫 Wiki";
  const christmas = EVENTS.find((e) => e.id === "EV_CHRISTMAS_2026");
  const order = christmas ? [christmas, ...EVENTS.filter((e) => e !== christmas)] : EVENTS;
  app.innerHTML = `
    <div class="ev-head">
      <div>
        <h1 class="page-title">活动</h1>
        <p class="lead">当前游戏内活动、奖励与代币说明。活动时间、开放条件与奖励以游戏内公告为准。</p>
      </div>
      <span class="ev-count">更新 ${esc(DATA.updated || "")} · 收录 ${order.length} 个</span>
    </div>
    ${order.map(renderEvent).join("")}
    <p class="ev-foot">数据来源：<code>EVENTACTIVITYINFOTABLE</code>、<code>CHRISTMASEVENTDEFINESTABLE</code>、<code>CHRISTMASEVENTMILESTONEREWARDTABLE</code>、<code>CHRISTMASEVENTREWARDTABLE</code>、<code>CHRISTMASEVENTREWARDSEQUENCETABLE</code>（2026-12-21 热更）。累计奖励与奖励池为规则表静态内容；实际抽取/开启概率与活动时间以游戏内为准。<a href="items.html?q=圣诞雪晶">查看活动道具 →</a></p>`;

  const hash = safeDecode(location.hash.replace(/^#/, ""));
  if (hash) {
    const target = document.getElementById(hash);
    if (target) target.scrollIntoView({ block: "start", behavior: "smooth" });
  }
}

window.addEventListener("hashchange", () => {
  const target = document.getElementById(safeDecode(location.hash.replace(/^#/, "")));
  if (target) target.scrollIntoView({ block: "start", behavior: "smooth" });
});

render();
