/* Wiki Site — shared shell behaviour */
(() => {
  "use strict";
  document.body.classList.add("v2");

  const WIKI_VERSION = "1.10.0";
  const IN_APP = location.hostname === "appassets.androidplatform.net";
  const APP_DOWNLOAD = "https://github.com/R1haraYu/fantasy-cat-wiki/releases/latest/download/app-release.apk";
  const path = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  const aliases = { "": "index.html", "/": "index.html" };
  const here = aliases[path] || path;
  document.querySelectorAll(".codex-nav a, .pv-nav a").forEach((a) => {
    const href = (a.getAttribute("href") || "").split("?")[0].toLowerCase();
    if (href === here) {
      a.classList.add("on");
      a.setAttribute("aria-current", "page");
    }
  });

  // Add the gacha simulator to the desktop shell without editing every page.
  const siteNav = document.querySelector(".codex-nav, .pv-nav");
  if (siteNav && !siteNav.querySelector('a[href="gacha/index.html"]')) {
    const gachaLink = document.createElement("a");
    gachaLink.href = "gacha/index.html";
    gachaLink.textContent = "抽卡";
    gachaLink.className = "nav-gacha";
    siteNav.appendChild(gachaLink);
  }

  function makeAppDownload(className, label) {
    const link = document.createElement("a");
    link.className = className;
    link.href = APP_DOWNLOAD;
    link.textContent = label;
    link.title = "下载离线 Wiki App";
    return link;
  }
  function makeUpdateButton(className) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = "检查更新";
    button.addEventListener("click", () => {
      if (window.WikiApp && typeof window.WikiApp.checkForUpdates === "function") {
        window.WikiApp.checkForUpdates();
      }
    });
    return button;
  }
  // Explicit header action slot: markup ships the download link + version, so
  // there is no late layout shift and no wrapping injection. In the App shell
  // the same slot is upgraded to the "检查更新" button.
  const headerHost = document.querySelector(".pv-header-inner, .topbar");
  if (headerHost) {
    let slot = headerHost.querySelector(".header-actions");
    if (!slot) {
      slot = document.createElement("div");
      slot.className = "header-actions";
      headerHost.appendChild(slot);
    }
    const download = slot.querySelector(".app-download");
    if (IN_APP) {
      if (download && download.tagName === "A") download.replaceWith(makeUpdateButton("app-download app-update-header"));
      else if (!slot.querySelector(".app-update-header")) slot.appendChild(makeUpdateButton("app-download app-update-header"));
    } else if (!download) {
      slot.appendChild(makeAppDownload("app-download", "下载 App"));
    }
  }
  const sideActions = document.querySelector(".side-actions");
  if (IN_APP && sideActions && !sideActions.querySelector(".app-update-side")) {
    sideActions.appendChild(makeUpdateButton("app-download side-app app-update-side"));
  }
  if (!IN_APP && sideActions && !sideActions.querySelector(".app-download")) {
    sideActions.appendChild(makeAppDownload("app-download side-app", "下载 App"));
  }
  const hero = document.querySelector(".pv-hero-copy");
  if (!IN_APP && hero && !hero.querySelector(".app-download-hero")) {
    const link = makeAppDownload("app-download app-download-hero", "下载离线 App");
    const search = hero.querySelector(".pv-hero-search");
    if (search) search.after(link);
    else hero.appendChild(link);
  }

  // Character detail keeps its own compact side bar; other shells render the
  // version badge statically in .header-actions.
  const sideBrand = document.querySelector(".side .brand");
  if (sideBrand && !sideBrand.querySelector(".v2-version")) {
    const badge = document.createElement("span");
    badge.className = "v2-version";
    badge.textContent = WIKI_VERSION;
    badge.title = "Wiki Site " + WIKI_VERSION;
    sideBrand.appendChild(badge);
  }

  document.title = document.title.replace(/\s*·\s*2\.0$/, "") + " · " + WIKI_VERSION;

  // Mark below-fold images as lazy and hint async decoding. This runs for
  // both static markup and cards rendered later by page scripts.
  function markLazyImages() {
    document.querySelectorAll("img:not([decoding])").forEach((img) => {
      img.decoding = "async";
      if (!img.loading && img.getBoundingClientRect().top > window.innerHeight) {
        img.loading = "lazy";
      }
    });
  }
  markLazyImages();
  new MutationObserver(markLazyImages).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("load", markLazyImages, { once: true });

  // Mobile bottom navigation. The desktop top navigation is hidden below the
  // tablet breakpoint (1200px); the last tab opens a sheet with the remaining
  // pages, so no page is lost in a horizontally-clipped nav.
  if (!here.startsWith("character_detail")) {
    document.body.classList.add("has-mobile-nav");
    const main = [
      { href: "index.html", label: "首页", icon: "⌂" },
      { href: "characters.html", label: "角色", icon: "◈" },
      { href: "equipment.html", label: "装备", icon: "⚔" },
      { href: "ranking.html", label: "排行", icon: "▥" },
      { href: "gacha/index.html", label: "抽卡", icon: "✦" },
    ];
    const more = [
      { href: "events.html", label: "活动" },
      { href: "items.html", label: "道具" },
      { href: "ultimates.html", label: "终结技" },
      { href: "monsters.html", label: "怪物" },
      { href: "stages.html", label: "关卡" },
      { href: "map.html", label: "地图" },
      { href: "story.html", label: "剧情" },
      { href: "quests.html", label: "任务" },
      { href: "systems.html", label: "系统" },
      { href: "search.html", label: "搜索" },
    ];
    const current = (href) => here === href;
    const moreActive = more.some((x) => current(x.href));
    const nav = document.createElement("nav");
    nav.className = "mobile-nav";
    nav.setAttribute("aria-label", "页面导航");
    nav.innerHTML = main.map((x) =>
      `<a class="mn-item${current(x.href) ? " on" : ""}" href="${x.href}"${current(x.href) ? ' aria-current="page"' : ""}><i aria-hidden="true">${x.icon}</i><span>${x.label}</span></a>`
    ).join("") + `<button class="mn-item mn-more${moreActive ? " on" : ""}" type="button" aria-expanded="false" aria-controls="mobile-more-sheet"><i aria-hidden="true">⋯</i><span>更多</span></button>`;
    const sheet = document.createElement("div");
    sheet.className = "mobile-sheet";
    sheet.id = "mobile-more-sheet";
    sheet.hidden = true;
    sheet.innerHTML = `<div class="mobile-sheet-card" role="dialog" aria-modal="true" aria-label="全部页面">
      <div class="mobile-sheet-head"><b>全部页面</b><button type="button" class="mobile-sheet-close" aria-label="关闭">×</button></div>
      ${IN_APP ? `<button type="button" class="app-download sheet-app js-check-update">检查更新</button>` : `<a class="app-download sheet-app" href="${APP_DOWNLOAD}">下载离线 App</a>`}
      <div class="mobile-sheet-grid">${more.map((x) =>
        `<a href="${x.href}"${current(x.href) ? ' class="on" aria-current="page"' : ""}>${x.label}</a>`
      ).join("")}</div>
      <p class="mobile-sheet-tip">这里可以打开道具、怪物、关卡、地图、剧情、任务、系统和搜索</p>
    </div>`;
    document.body.appendChild(nav);
    document.body.appendChild(sheet);
    sheet.querySelectorAll(".js-check-update").forEach((button) => {
      button.addEventListener("click", () => {
        if (window.WikiApp && typeof window.WikiApp.checkForUpdates === "function") {
          window.WikiApp.checkForUpdates();
        }
      });
    });
    const moreBtn = nav.querySelector(".mn-more");
    const sheetCard = sheet.querySelector(".mobile-sheet-card");
    const backdrop = () => {
      [...document.body.children].forEach((el) => {
        if (el === nav || el === sheet) return;
        if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return;
        el.inert = true;
      });
    };
    const releaseBackdrop = () => {
      [...document.body.children].forEach((el) => {
        if (el === nav || el === sheet) return;
        if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return;
        el.inert = false;
      });
    };
    const focusables = () => [...sheetCard.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => el.getClientRects().length);
    const closeSheet = (restoreFocus = true) => {
      if (sheet.hidden) return;
      sheet.hidden = true;
      moreBtn.setAttribute("aria-expanded", "false");
      document.body.classList.remove("sheet-open");
      releaseBackdrop();
      if (restoreFocus) moreBtn.focus();
    };
    const openSheet = () => {
      sheet.hidden = false;
      moreBtn.setAttribute("aria-expanded", "true");
      document.body.classList.add("sheet-open");
      backdrop();
      const close = sheet.querySelector(".mobile-sheet-close");
      if (close) close.focus();
    };
    moreBtn.addEventListener("click", () => {
      if (sheet.hidden) openSheet();
      else closeSheet(true);
    });
    sheet.addEventListener("click", (e) => {
      if (e.target === sheet || e.target.closest(".mobile-sheet-close")) closeSheet(true);
    });
    sheetCard.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const list = focusables();
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || !sheetCard.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !sheet.hidden) {
        e.preventDefault();
        closeSheet(true);
      }
    });
  }

})();
