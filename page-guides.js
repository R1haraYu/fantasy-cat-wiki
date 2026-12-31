/* Guide detail — renders one TapTap article on its own page. */
(() => {
  "use strict";

  const guides = Array.isArray(window.GUIDES) ? window.GUIDES : [];
  const app = document.getElementById("app");
  if (!app) return;

  const esc = (value) => String(value == null ? "" : value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

  const guideId = String(app.dataset.guideId || "").trim();
  const currentIndex = guides.findIndex((guide) => guide.id === guideId);
  const backLink = '<nav class="guide-crumb" aria-label="攻略路径"><a href="guides.html"><span aria-hidden="true">←</span> 返回攻略列表</a></nav>';

  if (currentIndex < 0) {
    app.innerHTML = `<div class="guide-shell">
  ${backLink}
  <p class="guide-empty">没有找到这篇攻略，可能地址有误。</p>
</div>`;
    return;
  }

  const guide = guides[currentIndex];
  const prev = guides[currentIndex - 1];
  const next = guides[currentIndex + 1];

  const renderSource = () => {
    const url = String(guide.sourceUrl || "").trim();
    const safeUrl = /^https?:\/\//i.test(url) ? url : "";
    const credit = String(guide.credit || "Asakii");
    return `<footer class="ga-source" aria-label="原帖信息">
  ${safeUrl ? `<p><strong>原帖地址：</strong><a class="ga-source-link" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">${esc(safeUrl)}</a></p>` : ""}
  <p><strong>特别鸣谢：</strong><span class="ga-source-credit">${esc(credit)}</span></p>
</footer>`;
  };

  const renderPager = () => {
    if (!prev && !next) return "";
    const prevHtml = prev ? `<a class="ga-pager-link prev" href="${esc(prev.href || `${prev.id}.html`)}">
      <span class="ga-pager-label">← 上一篇</span>
      <span class="ga-pager-title">${esc(prev.title)}</span>
    </a>` : "";
    const nextHtml = next ? `<a class="ga-pager-link next" href="${esc(next.href || `${next.id}.html`)}">
      <span class="ga-pager-label">下一篇 →</span>
      <span class="ga-pager-title">${esc(next.title)}</span>
    </a>` : "";
    return `<nav class="ga-pager" aria-label="相邻攻略">${prevHtml}${nextHtml}</nav>`;
  };

  const size = Array.isArray(guide.coverSize) ? guide.coverSize : [0, 0];
  const sizeAttrs = size[0] && size[1] ? ` width="${size[0]}" height="${size[1]}"` : "";

  document.title = `${guide.title} · 攻略 · 幻想之都的黑猫`;

  app.innerHTML = `<div class="guide-shell guide-detail-shell">
  ${backLink}
  <article class="guide-article" aria-label="攻略文章">
    <header class="ga-head">
      <figure class="ga-cover">
        <img src="${esc(guide.cover)}" alt="${esc(guide.title)} 封面"${sizeAttrs} loading="eager" decoding="async">
      </figure>
      <h1 class="ga-title">${esc(guide.title)}</h1>
    </header>
    <div class="g-body">${guide.bodyHtml || ""}</div>
    ${renderPager()}
    ${renderSource()}
  </article>
</div>`;
})();
