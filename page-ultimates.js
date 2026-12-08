const ULTIMATES = window.ULTIMATES || [];
const IS_APP = location.hostname === "appassets.androidplatform.net";
const app = document.getElementById("app");

function esc(text) {
  return String(text == null ? "" : text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const byCharacter = new Map();
for (const item of ULTIMATES) {
  if (!byCharacter.has(item.id)) byCharacter.set(item.id, []);
  byCharacter.get(item.id).push(item);
}

function variantLabel(item) {
  const list = byCharacter.get(item.id) || [];
  if (list.length < 2) return "";
  return "版本 " + (list.findIndex((x) => x.video === item.video) + 1);
}

function render() {
  const cards = ULTIMATES.map((item, index) => `
    <button type="button" class="ult-card" data-index="${index}" aria-label="播放 ${esc(item.name)} 的终结技动画">
      <span class="ult-poster">
        ${item.poster ? `<img src="${esc(item.poster)}" alt="" loading="lazy" decoding="async">` : ""}
        ${variantLabel(item) ? `<span class="ult-variant">${esc(variantLabel(item))}</span>` : ""}
        <span class="ult-play">▶</span>
      </span>
      <span class="ult-copy">
        <b>${esc(item.name)}</b>
        <span>${esc(item.skill)}</span>
      </span>
    </button>`).join("");

  app.innerHTML = `
    <div class="ult-head">
      <div>
        <h1 class="page-title">终结技动画</h1>
        <p class="lead">游戏内全屏 CGI 终结技。点击卡片播放；视频为原片压制，非官方 2D 原画。</p>
      </div>
      <span class="ult-count">收录 ${ULTIMATES.length} 段</span>
    </div>
    <section class="ult-grid">${cards}</section>
    <p class="ult-note">部分角色的终结技是实时战斗特效，没有全屏 CGI 影片，因此不在本页；可前往角色详情查看技能与立绘。</p>
    <p class="ult-note">视频源：游戏内 <code>Res_FullScreenUSM</code> · 720×1280 · H.264 · 首次播放需要网络</p>
    <div class="ult-modal" id="ultModal" hidden>
      <div class="ult-dialog" role="dialog" aria-modal="true" aria-label="终结技播放器">
        <button type="button" class="ult-close" id="ultClose" aria-label="关闭">×</button>
        <video id="ultVideo" controls playsinline preload="metadata"></video>
        <div class="ult-modal-copy"><b id="ultName"></b><span id="ultSkill"></span></div>
      </div>
    </div>`;

  const modal = document.getElementById("ultModal");
  const video = document.getElementById("ultVideo");
  const name = document.getElementById("ultName");
  const skill = document.getElementById("ultSkill");

  function close() {
    modal.hidden = true;
    try { video.pause(); } catch (e) {}
    video.removeAttribute("src");
    video.load();
    document.body.style.overflow = "";
  }
  function open(item) {
    name.textContent = item.name;
    skill.textContent = item.skill + (variantLabel(item) ? " · " + variantLabel(item) : "");
    video.onerror = null;
    video.dataset.fallback = "";
    if (IS_APP && item.local) {
      video.onerror = () => {
        if (video.dataset.fallback || !item.video) return;
        video.dataset.fallback = "1";
        video.src = item.video;
        video.play().catch(() => {});
      };
      video.src = item.local;
    } else {
      video.src = item.video;
    }
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    video.play().catch(() => {});
  }

  app.querySelectorAll(".ult-card").forEach((card) => {
    card.addEventListener("click", () => open(ULTIMATES[Number(card.dataset.index)]));
  });
  document.getElementById("ultClose").addEventListener("click", close);
  modal.addEventListener("click", (event) => { if (event.target === modal) close(); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !modal.hidden) close(); });
}

document.title = "终结技动画 · 幻想之都的黑猫 Wiki";
render();
