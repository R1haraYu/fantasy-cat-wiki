/* Guides index — a scalable card list driven by data/guides-index.js. */
(() => {
  "use strict";

  const guides = Array.isArray(window.GUIDES_INDEX) ? window.GUIDES_INDEX : [];
  const app = document.getElementById("app");
  if (!app) return;

  const PAGE_SIZE = 6;
  const esc = (value) => String(value == null ? "" : value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

  const cardHtml = (guide) => {
    const href = guide.href || `${guide.id}.html`;
    const tags = Array.isArray(guide.tags) ? guide.tags : [];
    return `<article class="guide-card">
  <a class="guide-card-link" href="${esc(href)}">
    <span class="guide-card-cover"><img src="${esc(guide.cover)}" alt="${esc(guide.title)} 封面" loading="lazy" decoding="async"></span>
    <span class="guide-card-body">
      <h2 class="guide-card-title">${esc(guide.title)}</h2>
      <span class="guide-card-summary">${esc(guide.summary || "")}</span>
      ${tags.length ? `<span class="guide-card-tags">${tags.map((tag) => `<span class="guide-tag">${esc(tag)}</span>`).join("")}</span>` : ""}
      <span class="guide-card-more"><span>阅读全文</span><i aria-hidden="true">→</i></span>
    </span>
  </a>
</article>`;
  };

  app.innerHTML = `<div class="guide-shell guide-index-shell">
  <header class="guide-page-head">
    <div>
      <p class="guide-kicker">TAPTAP COMMUNITY · 社区攻略</p>
      <div class="guide-page-title" role="heading" aria-level="1">攻略</div>
    </div>
  </header>
  <section class="guide-index" id="guideIndex" aria-label="攻略列表"></section>
  <div class="guide-index-foot" id="guideIndexFoot"></div>
</div>`;

  const list = document.getElementById("guideIndex");
  const foot = document.getElementById("guideIndexFoot");
  if (!guides.length) {
    list.innerHTML = '<p class="guide-empty">目前还没有攻略。</p>';
    return;
  }

  let shown = 0;
  const renderNextPage = () => {
    const next = guides.slice(shown, shown + PAGE_SIZE);
    list.insertAdjacentHTML("beforeend", next.map(cardHtml).join(""));
    shown += next.length;
    if (foot) {
      foot.innerHTML = shown < guides.length
        ? '<button class="guide-more" type="button">加载更多攻略</button>'
        : "";
      const button = foot.querySelector(".guide-more");
      if (button) button.addEventListener("click", renderNextPage);
    }
  };
  renderNextPage();
})();
