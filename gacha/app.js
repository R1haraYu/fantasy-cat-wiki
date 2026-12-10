(() => {
  "use strict";
  if (location.hostname === "appassets.androidplatform.net") {
    document.querySelectorAll(".app-download").forEach((link) => link.remove());
    const header = document.querySelector(".gacha-header");
    if (header && !header.querySelector(".header-update")) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "header-update";
      button.textContent = "检查更新";
      button.addEventListener("click", () => {
        if (window.WikiApp && typeof window.WikiApp.checkForUpdates === "function") {
          window.WikiApp.checkForUpdates();
        }
      });
      header.appendChild(button);
    }
  }

  const D = window.GACHA_DATA;
  const CINEMATICS = window.CINEMATICS || {};
  const CHARACTER_VOICES = window.CHARACTER_VOICES || {};
  if (!D) {
    document.body.innerHTML = "<p style='padding:40px;color:#eee'>data.js 加载失败</p>";
    return;
  }

  const SITE = D.sitePrefix || "../";
  const SAVE_KEY = "fantasy-cat-wiki-gacha-v2";
  const LEGACY_SAVE_KEY = "fantasy-cat-wiki-gacha-v1";
  const TIERS = ["N", "R", "SR", "SSR", "UR"];
  const TIER_RANK = { N: 0, R: 1, SR: 2, SSR: 3, UR: 4 };
  const TIER_COLOR = { N: "#9e9a8f", R: "#6f9cc2", SR: "#a47eb6", SSR: "#d3a24c", UR: "#cf724d" };
  const GRADE_FILE = { N: "T_Avatar_Rarity_1.webp", R: "T_Avatar_Rarity_2.webp", SR: "T_Avatar_Rarity_3.webp", SSR: "T_Avatar_Rarity_4.webp" };
  const POOL_ART = {
    main: "assets_bg/academy.webp",
  };
  const ICON_WISH = "../img/item/T_Icon_Item_3001.webp";
  const ICON_MORNING = "../img/item/T_Icon_Item_4002.webp";
  function coinCost(n, kind = "wish") {
    const icon = kind === "morning" ? ICON_MORNING : ICON_WISH;
    return `<span class="coin-cost"><img src="${icon}" alt="">${n}</span>`;
  }
  function priceLine(n, kind = "morning") {
    const icon = kind === "morning" ? ICON_MORNING : ICON_WISH;
    return `<span class="shop-price"><img src="${icon}" alt="">${n}</span>`;
  }
  const WISH_REWARD = { N: 1, R: 5, SR: 10, SSR: 60, UR: 100 };
  const DUP_MORNING = { N: 1, R: 5, SR: 10, SSR: 60, UR: 100 };
  const CARD_PRICE = { N: 20, R: 50, SR: 150, SSR: 400, UR: 1200 };
  const SP_PRICE_MULT = 2;
  const SHOP_TEN_COST = 120;
  const STAT_DEFS = [
    ["hp", "生命"],
    ["atk", "攻击"],
    ["def", "防御"],
    ["mind", "精神"],
    ["spd", "速度"],
    ["crit", "暴击"],
  ];
  const CHAR_BY_ID = new Map(D.chars.map((c) => [c.id, c]));
  const CHAR_BY_KEY = new Map(D.chars.map((c) => [c.key, c]));
  const SP_BY_CHAR = new Map();
  const GROUP_BY_KEY = new Map(D.groups.map((g) => [g.key, g]));
  const BY_KEY = new Map(D.collection.map((e) => [e.key, e]));
  const FORM_BY_KEY = new Map();

  D.sps.forEach((s) => {
    if (!SP_BY_CHAR.has(s.charKey)) SP_BY_CHAR.set(s.charKey, []);
    SP_BY_CHAR.get(s.charKey).push(s);
  });
  D.groups.forEach((g) => g.forms.forEach((f) => FORM_BY_KEY.set(f.key, f)));

  const POOLS = {};
  POOLS.main = {
    ...D.pools.main,
    id: "main",
    isMain: true,
    label: "常规祈愿",
    short: "常规",
  };


  function currentPool() {
    return POOLS.main;
  }

  const MAX_STATS = {};
  STAT_DEFS.forEach(([key]) => {
    let max = 0;
    D.collection.forEach((e) => {
      const v = Number(e.stats && e.stats[key]);
      if (isFinite(v) && v > max) max = v;
    });
    MAX_STATS[key] = Math.max(max, 0.0001);
  });

  const UI = {
    tab: "draw",
    collType: "all",
    collTier: "all",
    collOwned: false,
  };


  function freshState() {
    return {
      version: 1,
      wish: 100,
      morning: 0,
      owned: {},
      dup: {},
      pity: { main: 0, forest: 0, elpis: 0, harbor: 0 },
      tickets: { forest: 0, elpis: 0, harbor: 0 },
      lastDaily: "",
      totalDraws: 0,
      createdAt: Date.now(),
    };
  }

  function normalizeState(input) {
    const s = freshState();
    if (!input || typeof input !== "object") return s;
    if (typeof input.wish === "number" && isFinite(input.wish)) s.wish = Math.max(0, Math.floor(input.wish));
    if (typeof input.morning === "number" && isFinite(input.morning)) s.morning = Math.max(0, Math.floor(input.morning));
    if (input.owned && typeof input.owned === "object") {
      Object.keys(input.owned).forEach((k) => {
        if (BY_KEY.has(k)) s.owned[k] = 1;
      });
    }
    if (input.dup && typeof input.dup === "object") {
      Object.keys(input.dup).forEach((k) => {
        if (BY_KEY.has(k)) s.dup[k] = Math.max(0, Math.floor(Number(input.dup[k]) || 0));
      });
    }
    if (input.pity && typeof input.pity === "object") {
      Object.keys(s.pity).forEach((k) => {
        s.pity[k] = Math.max(0, Math.floor(Number(input.pity[k]) || 0));
      });
    }
    if (input.tickets && typeof input.tickets === "object") {
      Object.keys(s.tickets).forEach((k) => {
        s.tickets[k] = Math.max(0, Math.floor(Number(input.tickets[k]) || 0));
      });
    }
    s.lastDaily = typeof input.lastDaily === "string" ? input.lastDaily : "";
    s.totalDraws = Math.max(0, Math.floor(Number(input.totalDraws) || 0));
    s.createdAt = Number(input.createdAt) || s.createdAt;
    return s;
  }

  let state = freshState();
  let saveKeyPromise = null;

  function bytesToB64(bytes) {
    let text = "";
    for (let i = 0; i < bytes.length; i++) text += String.fromCharCode(bytes[i]);
    return btoa(text);
  }

  function b64ToBytes(text) {
    const raw = atob(text);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }

  function saveCrypto() {
    if (!saveKeyPromise) {
      const subtle = window.crypto && window.crypto.subtle;
      if (!subtle) saveKeyPromise = Promise.reject(new Error("no crypto"));
      else {
        saveKeyPromise = subtle.importKey(
          "raw",
          new TextEncoder().encode("fantasy-cat-wiki-gacha-key-v1"),
          "PBKDF2",
          false,
          ["deriveKey"]
        ).then((material) => subtle.deriveKey(
          {
            name: "PBKDF2",
            salt: new TextEncoder().encode("fantasy-cat-wiki-gacha-salt"),
            iterations: 20000,
            hash: "SHA-256",
          },
          material,
          { name: "AES-GCM", length: 256 },
          false,
          ["encrypt", "decrypt"]
        ));
      }
    }
    return saveKeyPromise;
  }

  async function encryptState(value) {
    const key = await saveCrypto();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = new Uint8Array(await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      new TextEncoder().encode(JSON.stringify(value))
    ));
    return "v2." + bytesToB64(iv) + "." + bytesToB64(cipher);
  }

  async function decryptState(packed) {
    const parts = String(packed).split(".");
    if (parts.length !== 3 || parts[0] !== "v2") throw new Error("format");
    const key = await saveCrypto();
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64ToBytes(parts[1]) },
      key,
      b64ToBytes(parts[2])
    );
    return JSON.parse(new TextDecoder().decode(plain));
  }

  function save() {
    const snapshot = state;
    encryptState(snapshot).then((packed) => {
      if (snapshot !== state) return;
      localStorage.setItem(SAVE_KEY, packed);
      localStorage.removeItem(LEGACY_SAVE_KEY);
    }).catch(() => {});
  }

  async function loadStoredState() {
    const packed = localStorage.getItem(SAVE_KEY);
    if (packed) {
      try { return normalizeState(await decryptState(packed)); } catch (e) { /* replace corrupt blob below */ }
    }
    const legacy = localStorage.getItem(LEGACY_SAVE_KEY);
    if (legacy) {
      try { return normalizeState(JSON.parse(legacy)); } catch (e) { /* ignore */ }
    }
    return freshState();
  }

  function $(sel, root = document) {
    return root.querySelector(sel);
  }
  function $$(sel, root = document) {
    return [...root.querySelectorAll(sel)];
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function enc(s) {
    return esc(s);
  }
  function isSP(e) {
    return e && e.kind === "sp";
  }
  function isForm(e) {
    return e && e.kind === "monster";
  }
  function entryTier(e) {
    return e.tier || "N";
  }
  function rewardWish(e) {
    return (WISH_REWARD[entryTier(e)] || 0) * (isSP(e) ? 2 : 1);
  }
  function dupMorning(e) {
    return (DUP_MORNING[entryTier(e)] || 0) * (isSP(e) ? 2 : 1);
  }
  function artPath(e) {
    if (!e) return "";
    let p = e.art || e.icon || "";
    if (!p && e.kind === "sp") {
      const c = CHAR_BY_ID.get(e.id);
      p = c ? c.art : "";
    }
    if (!p) return "";
    if (/^https?:\/\//.test(p)) return p;
    return SITE + p.replace(/^\.?\//, "");
  }
  function imgTag(e, cls = "", alt = "") {
    const src = artPath(e);
    if (!src) return `<div class="no-art ${cls}">?</div>`;
    return `<img class="${cls}" loading="lazy" src="${enc(src)}" alt="${enc(alt || e.name || "")}" onerror="this.style.opacity=0">`;
  }
  function displayName(e) {
    if (!e) return "";
    if (e.kind === "sp") {
      return e.skinName && e.skinName !== e.name ? `${e.name} · ${e.skinName}` : `${e.name} · SP`;
    }
    if (e.kind === "monster") {
      return e.name;
    }
    return e.name;
  }
  function typeLabel(e) {
    if (!e) return "";
    if (e.kind === "character") return "角色";
    if (e.kind === "sp") return "SP 皮肤";
    if (e.kind === "monster") return e.isBoss ? "首领怪物" : "怪物";
    return "";
  }
  function tierClass(tier) {
    return `tier-${tier || "N"}`;
  }
  function tierTag(tier) {
    if (tier === "UR") return `<span class="grade-text">UR</span>`;
    const file = GRADE_FILE[tier];
    if (!file) return `<span class="tier-tag">${esc(tier)}</span>`;
    return `<img class="grade-img" src="${SITE}img/rarity/${file}" alt="${esc(tier)}">`;
  }
  function pct(v, digits = 1) {
    return Number(v).toFixed(digits).replace(/\.0$/, "") + "%";
  }

  function gameDayDate(d = new Date()) {
    const x = new Date(d.getTime());
    if (x.getHours() < 5) x.setDate(x.getDate() - 1);
    x.setHours(0, 0, 0, 0);
    return x;
  }
  function dayKey(d = new Date()) {
    const x = gameDayDate(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  }
  const UP_EPOCH = new Date(2026, 11, 8, 5, 0, 0);
  const UP_EPOCH_DAY = gameDayDate(UP_EPOCH).getTime();
  function dayIndex(d = new Date()) {
    return Math.floor((gameDayDate(d).getTime() - UP_EPOCH_DAY) / 86400000);
  }
  function getUp() {
    const ids = D.upSSRIds;
    if (!ids || !ids.length) return null;
    const idx = ((dayIndex() % ids.length) + ids.length) % ids.length;
    const char = CHAR_BY_ID.get(ids[idx]) || null;
    return char ? { char, index: idx, total: ids.length, key: char.key } : null;
  }
  function canDaily() {
    return state.lastDaily !== dayKey();
  }

  function toast(message) {
    const wrap = $("#toast-wrap");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity .25s";
      setTimeout(() => el.remove(), 260);
    }, 2400);
  }

  function updateCurrencies() {
    const w = $("#cur-wish");
    const m = $("#cur-morning");
    [w, m].forEach((el) => {
      if (!el) return;
      const next = el === w ? state.wish.toLocaleString("zh-CN") : state.morning.toLocaleString("zh-CN");
      if (el.textContent !== next) {
        el.textContent = next;
        el.classList.remove("tick");
        void el.offsetWidth;
        el.classList.add("tick");
      }
    });
  }

  function grantEntry(e) {
    const before = !!state.owned[e.key];
    if (!before) {
      state.owned[e.key] = 1;
      return { isNew: true, wishGain: 0, morningGain: 0 };
    }
    state.dup[e.key] = (state.dup[e.key] || 0) + 1;
    const gain = dupMorning(e);
    state.morning += gain;
    return { isNew: false, wishGain: 0, morningGain: gain };
  }

  function effectiveRates(pool) {
    const present = TIERS.filter((t) => (pool.tiers[t] || []).length > 0);
    const total = present.reduce((s, t) => s + (Number(pool.rates[t]) || 0), 0);
    const result = {};
    present.forEach((t) => {
      result[t] = total > 0 ? ((Number(pool.rates[t]) || 0) / total) * 100 : 100 / present.length;
    });
    return result;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function weightedTier(pool) {
    const present = TIERS.filter((t) => (pool.tiers[t] || []).length > 0);
    const weights = present.map((t) => Number(pool.rates[t]) || 0);
    const total = weights.reduce((a, b) => a + b, 0);
    if (!total) return pick(present);
    let r = Math.random() * total;
    for (let i = 0; i < present.length; i++) {
      r -= weights[i];
      if (r <= 0) return present[i];
    }
    return present[present.length - 1];
  }

  function guaranteedTier(pool, minTier) {
    const start = TIERS.indexOf(minTier);
    for (let i = Math.max(0, start); i < TIERS.length; i++) {
      if ((pool.tiers[TIERS[i]] || []).length) return TIERS[i];
    }
    return TIERS[0];
  }

  function chooseCardKey(pool, tier) {
    const up = pool.isMain ? getUp() : null;
    if (pool.isMain && tier === "SSR" && up) {
      if (Math.random() < 0.5) return { key: up.key, up: true };
      const others = (pool.tiers.SSR || []).filter((k) => k !== up.key);
      if (others.length) return { key: pick(others), up: false };
    }
    const list = pool.tiers[tier] || [];
    return { key: pick(list), up: false };
  }

  function maybeSP(charEntry) {
    const sps = SP_BY_CHAR.get(charEntry.key) || [];
    if (!sps.length) return charEntry;
    if (Math.random() >= 0.1) return charEntry;
    const unowned = sps.filter((s) => !state.owned[s.key]);
    return pick(unowned.length ? unowned : sps);
  }

  function chooseForm(group, pool) {
    let forms = group.forms || [];
    if (pool && !pool.isMain) {
      const filtered = forms.filter((f) => (f.regions || []).includes(pool.id));
      if (filtered.length) forms = filtered;
    }
    return pick(forms.length ? forms : group.forms);
  }

  function rollCard(pool, forcedTier) {
    let tier = forcedTier || weightedTier(pool);
    if (!(pool.tiers[tier] || []).length) tier = guaranteedTier(pool, tier);
    const chosen = chooseCardKey(pool, tier);
    let entry;
    if (chosen.key && chosen.key.startsWith("c:")) {
      entry = maybeSP(CHAR_BY_KEY.get(chosen.key));
    } else {
      const group = GROUP_BY_KEY.get(chosen.key);
      entry = chooseForm(group, pool);
    }
    return {
      entry,
      tier: entryTier(entry),
      up: !!chosen.up,
      poolId: pool.id,
    };
  }

  function drawCost(pool, count) {
    if (pool.isMain) return count === 10 ? 10 : 1;
    return count === 10 ? 225 : 25;
  }

  function canDraw(pool, count) {
    if (!pool) return false;
    const cost = drawCost(pool, count);
    return pool.isMain ? state.wish >= cost : state.morning >= cost;
  }

  function payDraw(pool, count) {
    if (!pool) return false;
    const cost = drawCost(pool, count);
    if (pool.isMain) {
      if (state.wish < cost) return false;
      state.wish -= cost;
      return true;
    }
    if (state.morning < cost) return false;
    state.morning -= cost;
    return true;
  }

  function drawPool(poolId, count, skipCost = false) {
    const pool = POOLS[poolId];
    if (!pool) return null;
    if (!skipCost) {
      if (!canDraw(pool, count)) {
        toast(pool.isMain ? "许愿结晶不足" : "晨之水晶不足");
        return null;
      }
      if (!payDraw(pool, count)) return null;
    }

    let pity = Number(state.pity[poolId]) || 0;
    const results = [];

    for (let i = 0; i < count; i++) {
      let result;
      if (pity >= 79) {
        const forced = guaranteedTier(pool, "SR");
        result = rollCard(pool, forced);
        pity = 0;
      } else {
        result = rollCard(pool);
        if (TIER_RANK[result.tier] >= TIER_RANK.SR) pity = 0;
        else pity += 1;
      }
      results.push(result);
    }

    if (count === 10 && !results.some((r) => TIER_RANK[r.tier] >= TIER_RANK.R)) {
      const forced = guaranteedTier(pool, "R");
      const replacement = rollCard(pool, forced);
      results[results.length - 1] = replacement;
      if (TIER_RANK[replacement.tier] >= TIER_RANK.SR) pity = 0;
    }

    state.pity[poolId] = pity;
    state.totalDraws += count;

    results.forEach((r) => {
      const g = grantEntry(r.entry);
      r.isNew = g.isNew;
      r.wishGain = g.wishGain;
      r.morningGain = g.morningGain;
      r.up = !!r.up;
    });

    save();
    return results;
  }

  function upBannerHTML() {
    const up = getUp();
    if (!up) return "";
    const c = up.char;
    return `
      <div class="up-banner">
        <img class="up-icon" src="${enc(artPath(c))}" alt="" onerror="this.style.opacity=0">
        <div class="up-meta"><span>TODAY'S SSR UP</span><b>${esc(c.name)}</b></div>
        <div class="up-rate">SSR 时 50% 为 UP<br>每日 5:00 轮换</div>
      </div>`;
  }

  function rateRows(pool) {
    const rates = effectiveRates(pool);
    return TIERS.filter((t) => rates[t] != null)
      .map(
        (t) => `
        <div class="rate-row">
          <span class="${tierClass(t)}" style="color:${TIER_COLOR[t]}">${t}</span>
          <span class="rate-bar" style="--tier-color:${TIER_COLOR[t]}"><i style="width:${rates[t]}%"></i></span>
          <b>${pct(rates[t])}</b>
        </div>`
      )
      .join("");
  }

  function pityHTML(pool) {
    const p = Number(state.pity[pool.id]) || 0;
    const pctv = Math.min(100, (p / 80) * 100);
    const hasSR = (pool.tiers.SR || []).length > 0;
    return `
      <div class="pity-box">
        <div class="pity-top"><span>80 抽高级保底</span><b>${p} / 80</b></div>
        <div class="pity-track"><i style="width:${pctv}%"></i></div>
        <p class="pity-hint">${hasSR ? "80 抽未出 SR 时保底" : "80 抽按池内高档位保底"} · 无 SSR/UR 保底</p>
      </div>`;
  }

  function openRatesModal() {
    const pool = currentPool();
    const up = getUp();
    openModal(`
      <button class="modal-close" data-action="close-modal" aria-label="关闭">×</button>
      <h2>概率详情</h2>
      <p class="section-sub">${esc(pool.label)} · 以下为模拟设定，请以游戏内为准。</p>
      ${rateRows(pool)}
      ${up ? `<p class="pity-hint">今日 UP：${esc(up.char.name)}。出 SSR 时有 50% 是这位，每日 5:00 轮换。</p>` : ""}
      <p class="pity-hint">十连至少有一张 R 或更高。没有 SSR、UR 保底。</p>
      ${pityHTML(pool)}`);
  }

  function packCoverHTML(pool, count) {
    const title = pool ? pool.label : "常规祈愿";
    return `
      <div class="wish-cover">
        <div class="wish-cover-frame">
          <img class="wish-cover-art" src="${POOL_ART[pool.id] || POOL_ART.main}" alt="" draggable="false">
          <div class="wish-cover-copy"><small>幻想之都的黑猫</small><b>${esc(title)}</b></div>
          <span class="wish-seal" aria-hidden="true">印</span>
          ${count ? `<span class="wish-cover-count">×${count}</span>` : ""}
        </div>
      </div>`;
  }

  function renderDraw() {
    const root = $("#view-draw");
    if (!root) return;
    const pool = currentPool();
    const up = getUp();
    const daily = canDaily();
    const singleOk = state.wish >= 1;
    const tenOk = state.wish >= 10;
    const pity = Number(state.pity.main) || 0;
    root.innerHTML = `
      <section class="sky">
        <div class="sky-title">
          <h1>许愿</h1>
          <p>选择一颗结晶交给艾琳娜</p>
          ${up ? `<p class="sky-up">今日 ${esc(up.char.name)} · SSR 50%</p>` : ""}
        </div>
        <button class="orb" id="wish-orb" data-action="draw" data-pool="main" data-count="10" ${tenOk ? "" : "disabled"}>
          <img src="ui/stone-5.png" alt="">
          <span class="orb-count">×10</span>
        </button>
        <p class="sky-hint">轻触结晶。保底 ${pity}/80</p>
        <div class="docks">
          <button type="button" data-action="set-count" data-count="1" ${singleOk ? "" : "disabled"}>1</button>
          <button type="button" class="on" data-action="set-count" data-count="10" ${tenOk ? "" : "disabled"}>10</button>
        </div>
        <div class="sky-actions">
          <button type="button" data-action="open-rates">概率详情</button>
          <button type="button" data-action="claim-daily" ${daily ? "" : "disabled"}>${daily ? "领取每日 30 结晶" : "今日已领取"}</button>
        </div>
      </section>`;
  }

  function collectionFiltered() {
    let arr = D.collection.slice();
    if (UI.collType === "character") arr = arr.filter((e) => e.kind === "character");
    else if (UI.collType === "sp") arr = arr.filter((e) => e.kind === "sp");
    else if (UI.collType === "monster") arr = arr.filter((e) => e.kind === "monster");
    if (UI.collTier !== "all") arr = arr.filter((e) => e.tier === UI.collTier);
    if (UI.collOwned) arr = arr.filter((e) => !!state.owned[e.key]);
    const typeOrder = { character: 0, sp: 1, monster: 2 };
    arr.sort((a, b) => {
      if (UI.collType === "all" && typeOrder[a.kind] !== typeOrder[b.kind]) return typeOrder[a.kind] - typeOrder[b.kind];
      if (TIER_RANK[b.tier] !== TIER_RANK[a.tier]) return TIER_RANK[b.tier] - TIER_RANK[a.tier];
      if (a.name !== b.name) return a.name.localeCompare(b.name, "zh-CN");
      return String(a.key).localeCompare(String(b.key), "zh-CN");
    });
    return arr;
  }

  function collectionStats() {
    const baseChars = D.chars.filter((e) => state.owned[e.key]).length;
    const baseForms = D.collection.filter((e) => e.kind === "monster" && state.owned[e.key]).length;
    const sps = D.sps.filter((e) => state.owned[e.key]).length;
    return {
      baseChars,
      baseForms,
      sps,
      baseTotal: D.chars.length + D.collection.filter((e) => e.kind === "monster").length,
      total: D.collection.length,
    };
  }

  function collectionTile(e) {
    const owned = !!state.owned[e.key];
    const name = displayName(e);
    let meta = `${typeLabel(e)} · ${e.element || ""}`;
    if (e.kind === "sp") meta = `SP · ${e.skinName || ""} · ${e.element || ""}`;
    if (e.kind === "monster") {
      const group = GROUP_BY_KEY.get(e.groupKey);
      meta = `形态 ${group ? group.forms.indexOf(e) + 1 : "?"}${group && group.forms.length > 1 ? `/${group.forms.length}` : ""} · ${e.element || ""}`;
    }
    return `
      <button type="button" class="card-tile ${tierClass(e.tier)} ${owned ? "" : "unowned"}" data-action="detail" data-key="${enc(e.key)}" title="${enc(name)}">
        ${imgTag(e, "", name)}
        ${tierTag(e.tier)}
        ${e.kind === "sp" ? '<span class="sp-tag">SP</span>' : ""}
        <div class="tile-info">
          <div class="tile-name">${esc(name)}</div>
          <div class="tile-meta">${esc(meta)}</div>
        </div>
      </button>`;
  }

  function renderCollection() {
    const root = $("#view-collection");
    if (!root) return;
    const st = collectionStats();
    const arr = collectionFiltered();
    const typeChips = [
      ["all", "全部"],
      ["character", "角色"],
      ["sp", "SP 皮肤"],
      ["monster", "怪物形态"],
    ];
    const tierOptions = ["all", ...TIERS];
    root.innerHTML = `
      <div class="panel" style="padding:22px">
        <div class="panel-heading">
          <div><p class="eyebrow">ARCHIVE</p><h2 class="section-title" style="font-size:clamp(26px,3vw,38px)">档案图鉴</h2></div>
          <div style="text-align:right"><div class="badge gold">${st.total} 个图鉴条目</div><div class="badge" style="margin-top:6px">已解锁 ${Object.keys(state.owned).length} / ${st.total}</div></div>
        </div>
        <p class="section-sub">角色 ${st.baseChars}/${D.chars.length} · 怪物 ${st.baseForms}/${D.collection.filter((e) => e.kind === "monster").length} · SP ${st.sps}/${D.sps.length}</p>
        <div class="collection-toolbar">
          ${typeChips.map(([v, l]) => `<button class="chip ${UI.collType === v ? "active" : ""}" data-action="filter-type" data-value="${v}">${l}</button>`).join("")}
          <span class="filter-spacer"></span>
          <select data-filter-tier aria-label="按稀有度筛选">
            ${tierOptions.map((t) => `<option value="${t}" ${UI.collTier === t ? "selected" : ""}>${t === "all" ? "全部稀有度" : t}</option>`).join("")}
          </select>
          <button class="chip ${UI.collOwned ? "active" : ""}" data-action="toggle-owned">只看已解锁</button>
          <span class="badge">显示 ${arr.length}</span>
        </div>
        <div class="collection-grid">${arr.length ? arr.map(collectionTile).join("") : '<div class="collection-empty">当前筛选没有结果</div>'}</div>
      </div>`;
  }

  function renderShop() {
    const root = $("#view-shop");
    if (!root) return;
    const daily = canDaily();
    const reps = {
      n: SITE + "img/monster_render/1.webp",
      r: SITE + "img/bust/10003.webp",
      sr: SITE + "img/bust/10006.webp",
      ssr: SITE + "img/bust/10002.webp",
      ur: SITE + "img/bust/10001.webp",
      sp: SITE + "img/avatar_skin/T_Icon_Avatar_10001_30.webp",
    };
    const picks = [
      ["n", "N", CARD_PRICE.N],
      ["r", "R", CARD_PRICE.R],
      ["sr", "SR", CARD_PRICE.SR],
      ["ssr", "SSR", CARD_PRICE.SSR],
      ["ur", "UR", CARD_PRICE.UR],
      ["sp", "SP", 0],
    ];
    const product = ([kind, label, price]) => `
      <article class="market-product tier-${label === "SP" ? "UR" : label}">
        <div class="mp-art"><img src="${reps[kind]}" alt="" loading="lazy" onerror="this.style.opacity=0"></div>
        <div class="mp-copy">
          <div class="mp-tier">${label === "SP" ? "SP · 皮肤" : label + " 档案"}</div>
          <h4>自选 ${label}</h4>
          <p>${kind === "sp" ? "按 SP 档位" : "直接补全图鉴"}</p>
          <button class="btn btn-sm" data-action="picker" data-kind="${kind}">${kind === "sp" ? "选择 SP" : coinCost(price, "morning")}</button>
        </div>
      </article>`;
    root.innerHTML = `
      <section class="market-page">
        <div class="market-head">
          <div>
            <p class="eyebrow">MORNING MARKET</p>
            <h2>晨光商店</h2>
            <p class="market-sub">重复卡换晨之水晶 · 补全图鉴 · 直接十连</p>
          </div>
          <div class="market-head-stats">
            <span><img src="${SITE}img/item/T_Icon_Item_3001.webp" alt="">${state.wish}</span>
            <span><img src="${SITE}img/item/T_Icon_Item_4002.webp" alt="">${state.morning}</span>
          </div>
        </div>
        <div class="market-banner-grid">
          <article class="market-banner market-daily">
            <div class="mb-art" style="background-image:url('assets_bg/tavern.webp')">
              <img src="${SITE}img/item/T_Icon_Item_3001.webp" alt="">
            </div>
            <div class="mb-copy">
              <span class="mb-kicker">DAILY SUPPLY</span>
              <h3>每日补给</h3>
              <p>登录即领 30 许愿结晶</p>
              <button class="btn ${daily ? "btn-primary" : ""} btn-sm" data-action="claim-daily" ${daily ? "" : "disabled"}>${daily ? "领取 30 结晶" : "今日已领取"}</button>
            </div>
          </article>
          <article class="market-banner market-ten">
            <div class="mb-art" style="background-image:url('assets_bg/academy.webp')">
              <img src="${SITE}img/item/T_Icon_Item_Gacha02.webp" alt="">
            </div>
            <div class="mb-copy">
              <span class="mb-kicker">MORNING TEN</span>
              <h3>晨光十连</h3>
              <p>一次常规十连 · 120 晨之水晶</p>
              <button class="btn btn-primary btn-sm" data-action="shop-ten" ${state.morning < SHOP_TEN_COST ? "disabled" : ""}>立即十连 ${coinCost(SHOP_TEN_COST, "morning")}</button>
            </div>
          </article>
        </div>
        <section class="market-block">
          <div class="market-block-head"><h3>许愿结晶兑换</h3><span>15 : 1 · 不限购</span></div>
          <div class="market-exchange-grid">
            <article class="market-exchange">
              <img src="${SITE}img/item/T_Icon_Item_4002.webp" alt="">
              <div><b>晨之水晶 ×15</b><span>兑换 1 许愿结晶</span></div>
              <button class="btn btn-sm" data-action="exchange">兑换 ${coinCost(1)}</button>
            </article>
            <article class="market-exchange">
              <img src="${SITE}img/item/T_Icon_Item_4002.webp" alt="">
              <div><b>晨之水晶 ×150</b><span>兑换 10 许愿结晶</span></div>
              <button class="btn btn-sm" data-action="exchange-ten">兑换 ${coinCost(10)}</button>
            </article>
          </div>
        </section>
        <section class="market-block">
          <div class="market-block-head"><h3>自选档案</h3><span>直接点亮图鉴 · SP 为同档 ×2</span></div>
          <div class="market-products">${picks.map(product).join("")}</div>
        </section>
      </section>`;
  }

    function renderSave() {
    const root = $("#view-save");
    if (!root) return;
    const st = collectionStats();
    root.innerHTML = `
      <div class="panel" style="padding:22px">
        <div class="panel-heading"><div><p class="eyebrow">LOCAL ARCHIVE</p><h2 class="section-title" style="font-size:clamp(26px,3vw,38px)">存档</h2></div><div class="badge">已加密</div></div>
        <p class="section-sub">本地存档已加密。导出时才会生成可读 JSON。</p>
        <div class="save-grid">
          <section class="save-card panel">
            <h3 style="margin:0;font-family:Georgia,serif;font-weight:500">当前记录</h3>
            <div class="save-stats">
              <div class="save-stat"><span>许愿结晶</span><b>${state.wish}</b></div>
              <div class="save-stat"><span>晨之水晶</span><b>${state.morning}</b></div>
              <div class="save-stat"><span>累计抽卡</span><b>${state.totalDraws}</b></div>
              <div class="save-stat"><span>已解锁</span><b>${Object.keys(state.owned).length}</b></div>
            </div>
            <div class="shop-line"><span>基础角色</span><span>${st.baseChars}/${D.chars.length}</span></div>
            <div class="shop-line"><span>怪物形态</span><span>${st.baseForms}/${D.collection.filter((e) => e.kind === "monster").length}</span></div>
            <div class="shop-line"><span>SP 皮肤</span><span>${st.sps}/${D.sps.length}</span></div>
            <div class="shop-line"><span>主池 80 计数</span><span>${state.pity.main}/80</span></div>
            <div class="save-actions"><button class="btn btn-sm" data-action="export">刷新导出文本</button><button class="btn btn-sm" data-action="download">下载 JSON</button></div>
          </section>
          <section class="save-card panel">
            <h3 style="margin:0 0 10px;font-family:Georgia,serif;font-weight:500">导入 / 导出</h3>
            <textarea id="save-box" spellcheck="false" placeholder="粘贴存档 JSON 后导入"></textarea>
            <div class="save-actions">
              <button class="btn btn-primary btn-sm" data-action="import">导入这份数据</button>
              <button class="btn btn-danger btn-sm" data-action="clear">清空存档</button>
            </div>
    
          </section>
        </div>
      </div>`;
  }

  function renderAll() {
    updateCurrencies();
    if (UI.tab === "draw") renderDraw();
    else if (UI.tab === "collection") renderCollection();
    else if (UI.tab === "shop") renderShop();
    else if (UI.tab === "save") renderSave();
  }

  function setTab(tab) {
    UI.tab = tab;
    $$("[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    document.body.dataset.screen = tab;
    $$(".view").forEach((v) => v.classList.remove("active"));
    const el = document.getElementById("view-" + tab);
    if (el) el.classList.add("active");
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function modalClose() {
    const root = $("#modal-root");
    if (!root) return;
    root.classList.remove("open");
    root.innerHTML = "";
    document.body.style.overflow = "";
  }

  function openModal(html) {
    const root = $("#modal-root");
    if (!root) return;
    root.innerHTML = `<div class="modal-card">${html}</div>`;
    root.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function resultCardHTML(r) {
    const e = r.entry;
    const badge = r.isNew
      ? `<span class="rc-new">NEW</span>`
      : `<span class="rc-dup">重复</span>`;
    return `
      <div class="result-card ${tierClass(e.tier)}">
        ${imgTag(e, "", displayName(e))}
        ${badge}
        <div class="rc-info">
          <div class="rc-name">${esc(displayName(e))}</div>
          <div class="rc-meta"><span>${esc(e.kind === "sp" ? "SP" : typeLabel(e))}${r.up ? " · UP" : ""}</span><span style="color:${TIER_COLOR[e.tier]}">${esc(e.tier)}</span></div>
        </div>
      </div>`;
  }

  function showDrawPack(pool, count, onOpen) {
    const overlay = document.createElement("div");
    overlay.className = "draw-overlay";
    overlay.innerHTML = `
      <div class="seal-pack" id="sealPack">
        ${packCoverHTML(pool, count)}
        <button type="button" class="seal-tab" id="sealTab" aria-label="向右拖动蜡封印">印</button>
      </div>
      <p class="seal-hint">点击开包，或向右拖动封口 · ${count} 张</p>`;
    document.body.appendChild(overlay);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const pack = overlay.querySelector("#sealPack");
    const tab = overlay.querySelector("#sealTab");
    let opened = false;
    let dragging = false;
    let startX = 0;
    let moved = 0;
    function open() {
      if (opened) return;
      opened = true;
      pack.classList.add("torn");
      setTimeout(() => {
        overlay.remove();
        document.body.style.overflow = previousOverflow;
        onOpen();
      }, 420);
    }
    tab.addEventListener("pointerdown", (event) => {
      dragging = true;
      startX = event.clientX;
      moved = 0;
      tab.setPointerCapture(event.pointerId);
    });
    tab.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      moved = Math.max(0, event.clientX - startX);
      tab.style.transform = `translateX(${Math.min(moved, 160)}px)`;
      if (moved > 96) open();
    });
    tab.addEventListener("pointerup", () => {
      dragging = false;
      if (!opened && moved < 96) tab.style.transform = "";
    });
    tab.addEventListener("pointercancel", () => {
      dragging = false;
      if (!opened) tab.style.transform = "";
    });
    pack.addEventListener("click", () => {
      if (moved > 8) return;
      open();
    });
    overlay.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open();
      }
    });
  }

  function clipFor(entry) {
    if (!entry) return null;
    return CINEMATICS[entry.key] || CINEMATICS["c:" + entry.id] || null;
  }

  function collectCinematics(results) {
    return results
      .filter((r) => r.isNew && r.entry && r.entry.kind === "sp" && clipFor(r.entry))
      .map((r) => clipFor(r.entry));
  }

  function cinDisplay(item) {
    const e = item && item.key ? BY_KEY.get(item.key) : null;
    if (e) return displayName(e);
    return (item && item.name) || "";
  }

  function playCinematics(list, onDone) {
    if (!list.length) {
      onDone();
      return;
    }
    const overlay = document.createElement("div");
    overlay.className = "cinematic";
    overlay.innerHTML = `<button type="button" class="cinematic-skip">跳过</button><div class="cin-stage"></div>`;
    document.body.appendChild(overlay);
    const stage = overlay.querySelector(".cin-stage");
    const skipBtn = overlay.querySelector(".cinematic-skip");
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    let index = 0;
    let finished = false;
    let audio = null;
    let video = null;
    let timer = null;

    function clearTimer() {
      if (timer) clearTimeout(timer);
      timer = null;
    }

    function stopMedia() {
      if (audio) {
        audio.pause();
        audio.onended = null;
        audio = null;
      }
      if (video) {
        video.pause();
        video.onended = null;
        video.onerror = null;
        video.removeAttribute("src");
        video.load();
        video = null;
      }
    }

    function finish() {
      if (finished) return;
      finished = true;
      clearTimer();
      stopMedia();
      document.removeEventListener("keydown", onKey);
      overlay.remove();
      document.body.style.overflow = previousOverflow;
      onDone();
    }

    function onKey(event) {
      if (event.key === "Escape") finish();
    }

    function videoCandidates(item) {
      const primary = (item && item.video) || "";
      const name = primary.split("/").pop() || "";
      const list = [];
      const push = (value) => {
        if (value && !list.includes(value)) list.push(value);
      };
      if (name) {
        // 旧安装包片子在 gacha/media/ultimate，优先这一条，避免先 404 再跳过。
        push("media/ultimate/" + name);
        // 新安装包片子在站点根 media/ultimate。
        push("../media/ultimate/" + name);
      }
      push(primary);
      return list;
    }

    function showVoice(item, next) {
      if (finished) return;
      const shown = cinDisplay(item);
      let line = item.text || `「${shown}」加入了旅程。`;
      if (item.key && item.key.startsWith("s:") && line.startsWith(`「${item.name}」`)) {
        line = line.replace(`「${item.name}」`, `「${shown}」`);
      }
      stage.innerHTML = `
        <div class="cin-voice">
          <div class="cin-tag">GET · ${esc(item.tier || "")}</div>
          <h2 class="cin-name">${esc(shown)}</h2>
          <p class="cin-line">${esc(line)}</p>
        </div>`;
      let advanced = false;
      const go = () => {
        if (advanced || finished) return;
        advanced = true;
        clearTimer();
        if (audio) {
          audio.pause();
          audio.onended = null;
          audio = null;
        }
        next();
      };
      // 台词阶段预加载视频，减少切到成片时卡顿。
      const preload = document.createElement("video");
      preload.preload = "auto";
      preload.muted = true;
      preload.setAttribute("playsinline", "");
      const candidates = videoCandidates(item);
      if (candidates[0]) preload.src = candidates[0];
      if (item.voice) {
        audio = new Audio(item.voice);
        audio.volume = 0.95;
        audio.onended = () => {
          clearTimer();
          timer = setTimeout(go, 380);
        };
        audio.play().catch(() => {});
        const schedule = (duration) => {
          clearTimer();
          const ms = Math.min(7000, Math.max(2600, (isFinite(duration) && duration > 0 ? duration : 4) * 1000 + 350));
          timer = setTimeout(go, ms);
        };
        audio.onloadedmetadata = () => schedule(audio.duration);
        schedule(4.2);
      } else {
        clearTimer();
        timer = setTimeout(go, 2100);
      }
    }

    function showVideo(item, next) {
      if (finished) return;
      stage.innerHTML = `
        <video class="cin-video" playsinline preload="auto" poster="${enc(item.poster || "")}"></video>
        <div class="cin-video-meta"><b>${esc(cinDisplay(item))}</b><span>${esc(item.skill || "终结技")}</span></div>
        <div class="cin-video-load">LOADING · 终结技</div>`;
      video = stage.querySelector("video");
      const load = stage.querySelector(".cin-video-load");
      const candidates = videoCandidates(item);
      let candidateIndex = 0;
      let advanced = false;
      let started = false;
      let lastProgressAt = 0;
      let lastProgressTime = 0;
      let progressTimer = null;
      const stopProgressWatch = () => {
        if (progressTimer) clearInterval(progressTimer);
        progressTimer = null;
      };
      const go = () => {
        if (advanced || finished) return;
        advanced = true;
        clearTimer();
        stopProgressWatch();
        if (video) {
          video.pause();
          video.onended = null;
          video.onerror = null;
          video.removeAttribute("src");
          video.load();
          video = null;
        }
        next();
      };
      const tryPlay = () => {
        if (!video || advanced || finished) return;
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            if (!video || advanced || finished) return;
            video.muted = true;
            video.play().catch(() => {});
          });
        }
      };
      const armLoadWatchdog = () => {
        clearTimer();
        // 只看守“一直进不了 playing”；已经开播后交给 ended，不再按时长强行掐断。
        timer = setTimeout(() => {
          if (advanced || finished || started) return;
          tryNextSource();
        }, 8000);
      };
      const tryNextSource = () => {
        if (!video || advanced || finished) return;
        if (candidateIndex >= candidates.length) {
          clearTimer();
          timer = setTimeout(go, 400);
          return;
        }
        const src = candidates[candidateIndex++];
        video.src = src;
        armLoadWatchdog();
        tryPlay();
      };
      const armProgressWatch = () => {
        stopProgressWatch();
        lastProgressAt = Date.now();
        lastProgressTime = video ? video.currentTime : 0;
        progressTimer = setInterval(() => {
          if (advanced || finished || !video) {
            stopProgressWatch();
            return;
          }
          if (!started || video.ended) return;
          const now = Date.now();
          const ct = video.currentTime || 0;
          if (ct > lastProgressTime + 0.05) {
            lastProgressTime = ct;
            lastProgressAt = now;
            return;
          }
          tryPlay();
          // 开播后进度卡住超过 8 秒再结束，避免一直停在半截。
          if (now - lastProgressAt > 8000) go();
        }, 500);
      };
      video.addEventListener("playing", () => {
        started = true;
        clearTimer();
        if (load) load.remove();
        armProgressWatch();
      });
      video.addEventListener("pause", () => {
        if (!video || advanced || finished || video.ended) return;
        tryPlay();
      });
      video.addEventListener("waiting", () => {
        if (!video || advanced || finished) return;
        tryPlay();
      });
      video.addEventListener("stalled", () => {
        if (!video || advanced || finished) return;
        tryPlay();
      });
      video.addEventListener("ended", go);
      video.addEventListener("error", () => {
        if (advanced || finished) return;
        // 播到中途的瞬时错误不立刻结束；换源或等 ended。
        if (started) return;
        tryNextSource();
      });
      video.volume = 0.95;
      tryNextSource();
    }

    function nextItem() {
      if (finished) return;
      if (index >= list.length) {
        finish();
        return;
      }
      const item = list[index++];
      showVoice(item, () => showVideo(item, nextItem));
    }

    skipBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      finish();
    });
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    nextItem();
  }

  function startDrawSequence(results, pool) {
    const burst = document.createElement("div");
    burst.className = "burst";
    const best = results.reduce((m, r) => Math.max(m, TIER_RANK[r.tier] || 0), 0);
    const stone = ["stone-1", "stone-2", "stone-3", "stone-4", "stone-5"][best] || "stone-5";
    burst.innerHTML = `<img src="ui/${stone}.png" alt="">`;
    document.body.appendChild(burst);
    setTimeout(() => {
      burst.remove();
      const clips = collectCinematics(results);
      if (clips.length) playCinematics(clips, () => showResults(results, pool));
      else showResults(results, pool);
    }, 620);
  }

  function pullCardHTML(r, index) {
    const e = r.entry;
    const mark = r.isNew ? `<span class="rc-new">新</span>` : `<span class="rc-dup">重复</span>`;
    return `
      <button type="button" class="pull-card tier-${esc(e.tier)}" data-index="${index}" style="animation-delay:${index * 55}ms" aria-label="翻开 ${esc(displayName(e))}">
        <span class="pull-card-inner">
          <span class="pull-back"></span>
          <span class="pull-face" style="background-image:url('ui/card-${esc(e.tier === "UR" ? "SSR" : e.tier)}.png')">
            ${mark}
            ${imgTag(e, "card-art", displayName(e))}
            <span class="pull-meta"><b>${esc(displayName(e))}</b><em>${esc(e.tier)}</em></span>
          </span>
        </span>
      </button>`;
  }

  function showResults(results, pool) {
    const overlay = document.createElement("div");
    overlay.className = "pull-stage";
    const newCount = results.filter((r) => r.isNew).length;
    const morningGain = results.reduce((s, r) => s + (r.morningGain || 0), 0);
    overlay.innerHTML = `
      <div class="pull-bar">
        <span>${esc(pool.label)} · ${results.length} 张</span>
        <span class="pull-tools">
          <button type="button" data-pull="one">逐张</button>
          <button type="button" data-pull="all">全开</button>
          <button type="button" data-pull="back">返回</button>
        </span>
      </div>
      <div class="pull-grid${results.length === 1 ? " one" : ""}">${results.map(pullCardHTML).join("")}</div>
      <div class="pull-foot" hidden>
        <span>新 ${newCount} · 重复 ${results.length - newCount}${morningGain ? ` · 晨之水晶 +${morningGain}` : ""}</span>
        <span>
          <button type="button" class="btn-primary" data-pull="again">再来 ${results.length} 次</button>
          <button type="button" data-pull="back">返回</button>
        </span>
      </div>`;
    document.body.appendChild(overlay);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const cards = [...overlay.querySelectorAll(".pull-card")];
    const foot = overlay.querySelector(".pull-foot");
    function revealCount() {
      return cards.filter((card) => card.classList.contains("open")).length;
    }
    function finishIfDone() {
      if (revealCount() === cards.length) foot.hidden = false;
    }
    function openCard(card) {
      if (!card || card.classList.contains("open")) return;
      card.classList.add("open");
      finishIfDone();
    }
    function openNext() {
      const card = cards.find((item) => !item.classList.contains("open"));
      openCard(card);
    }
    function openAll() {
      cards.forEach((card, index) => setTimeout(() => openCard(card), index * 70));
    }
    function close() {
      overlay.remove();
      document.body.style.overflow = previousOverflow;
    }
    overlay.addEventListener("click", (event) => {
      const pull = event.target.closest("[data-pull]");
      if (pull) {
        event.stopPropagation();
        const kind = pull.dataset.pull;
        if (kind === "one") openNext();
        else if (kind === "all") openAll();
        else if (kind === "again") {
          close();
          doDraw(pool.id, results.length);
        } else if (kind === "back") close();
        return;
      }
      const card = event.target.closest(".pull-card");
      if (card) openCard(card);
    });
  }

  function statLabel(key) {
    return (STAT_DEFS.find((x) => x[0] === key) || [key, key])[1];
  }

  function formatSkill(skill) {
    let text = skill.desc || "";
    for (let i = 0; i < 3; i++) {
      const levels = Array.isArray(skill.levels) ? skill.levels[i] : null;
      let value = "";
      if (Array.isArray(levels) && levels.length) value = levels[levels.length - 1];
      text = text.replace(new RegExp("\\{\\$T" + (i + 1) + "\\}", "g"), value || "?");
    }
    return text;
  }

  function drawRadar(canvas, entry) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(rect.width, 140);
    const h = Math.max(rect.height, 140);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const R = Math.min(w, h) * 0.31;
    const n = STAT_DEFS.length;
    const stats = entry.stats || {};
    const values = STAT_DEFS.map(([k]) => {
      const v = Number(stats[k]) || 0;
      return Math.max(0, Math.min(1, v / (MAX_STATS[k] || 1)));
    });
    const p = (i, r) => {
      const a = (Math.PI * 2 * i) / n - Math.PI / 2;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    };
    for (let ring = 1; ring <= 4; ring++) {
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const [x, y] = p(i, (R * ring) / 4);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = ring === 4 ? "rgba(216,181,106,.35)" : "rgba(195,169,109,.11)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    for (let i = 0; i < n; i++) {
      const [x, y] = p(i, R);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.strokeStyle = "rgba(195,169,109,.12)";
      ctx.stroke();
      const [lx, ly] = p(i, R + 14);
      ctx.fillStyle = "#aeb9ae";
      ctx.font = "9px Microsoft YaHei, sans-serif";
      ctx.textAlign = lx < cx - 2 ? "right" : lx > cx + 2 ? "left" : "center";
      ctx.textBaseline = ly < cy ? "bottom" : "top";
      ctx.fillText(statLabel(STAT_DEFS[i][0]), lx, ly);
    }
    ctx.beginPath();
    values.forEach((v, i) => {
      const [x, y] = p(i, Math.max(R * 0.05, R * v));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    const color = TIER_COLOR[entry.tier] || "#93c6a0";
    ctx.fillStyle = color + "44";
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    values.forEach((v, i) => {
      const [x, y] = p(i, Math.max(R * 0.05, R * v));
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    });
  }

  function detailHTML(entry) {
    const group = entry.kind === "monster" ? GROUP_BY_KEY.get(entry.groupKey) : null;
    const forms = group ? group.forms : [];
    const stats = entry.stats || {};
    const skills = Array.isArray(entry.skills) ? entry.skills : [];
    const owned = !!state.owned[entry.key];
    const name = displayName(entry);
    let sub = `${typeLabel(entry)} · ${entry.element || ""}`;
    if (entry.kind === "character") sub += ` · ${entry.job || ""}`;
    if (entry.kind === "sp") sub += ` · ${entry.skinName || ""}`;
    const wiki =
      entry.kind === "monster"
        ? "../monsters.html"
        : `../character_detail.html?id=${entry.id}`;
    return `
      <button class="modal-close" data-action="close-modal" aria-label="关闭">×</button>
      <div class="card-detail">
        <div class="detail-art ${tierClass(entry.tier)}">
          ${imgTag(entry, "", name)}
          <div class="detail-art-meta">
            <h2>${esc(name)}</h2>
            <p>${esc(sub)}</p>
          </div>
        </div>
        <div class="detail-body">
          <div class="detail-rarity">
            ${tierTag(entry.tier)}
            <span class="badge">${esc(typeLabel(entry))}</span>
            ${entry.kind === "sp" ? '<span class="badge gold">SP 皮肤</span>' : ""}
            ${owned ? '<span class="badge gold">已解锁</span>' : '<span class="badge">未解锁</span>'}
          </div>
          ${entry.kind === "monster" && forms.length > 1 ? `<div class="region-selector">${forms.map((f, i) => `<button class="region-form-btn ${f.key === entry.key ? "active" : ""}" data-action="detail" data-key="${enc(f.key)}">形态 ${i + 1}</button>`).join("")}</div>` : ""}
          <div class="detail-top">
            <div class="detail-stats">
              ${STAT_DEFS.map(([k, l]) => `<div class="stat-line"><span>${l}</span><b>${k === "crit" ? (Number(stats[k] || 0) * 100).toFixed(1) + "%" : Math.round(Number(stats[k] || 0))}</b></div>`).join("")}
              ${entry.birthday ? `<div class="stat-line"><span>生日</span><b>${esc(entry.birthday)}</b></div>` : ""}
            </div>
            <div class="detail-radar"><canvas id="detail-radar"></canvas></div>
          </div>
          ${entry.bio ? `<p class="detail-desc">${esc(entry.bio)}</p>` : ""}
          ${skills.length ? `<div class="detail-section"><h4>技能</h4>${skills.map((s) => `<div class="skill"><div class="skill-name"><span>${esc(s.slot || "")}</span>${esc(s.name || "")}</div><p>${esc(formatSkill(s))}</p></div>`).join("")}</div>` : ""}
          ${entry.kind === "monster" && entry.appearances && entry.appearances.length ? `<div class="detail-section"><h4>出现记录</h4><p class="detail-desc">${entry.appearances.slice(0, 6).map((a) => `${esc(a.kind || "")} ${esc(a.code || "")} ${esc(a.stage || "")}`).join("<br>")}</p></div>` : ""}
          <div class="owned-note">重复转化：+${dupMorning(entry)} 晨之水晶${entry.kind === "sp" ? "（SP 双倍）" : ""}</div>
          <div class="detail-actions">
            ${CHARACTER_VOICES[entry.id] && CHARACTER_VOICES[entry.id].voice ? `<button class="btn btn-sm" data-action="play-voice" data-id="${entry.id}">获得语音</button>` : ""}
            <a class="btn btn-sm" href="${enc(wiki)}" target="_blank" rel="noopener">打开 Wiki 详情</a>
            <button class="btn btn-sm btn-ghost" data-action="close-modal">关闭</button>
          </div>
        </div>
      </div>`;
  }

  function openDetail(key) {
    const entry = BY_KEY.get(key);
    if (!entry) return;
    openModal(detailHTML(entry));
    const canvas = document.getElementById("detail-radar");
    if (canvas) requestAnimationFrame(() => drawRadar(canvas, entry));
  }

  function pickerEntries(kind) {
    let arr;
    if (kind === "sp") arr = D.sps.slice();
    else arr = D.collection.filter((e) => e.kind !== "sp" && e.tier === kind.toUpperCase());
    return arr
      .filter((e) => !state.owned[e.key])
      .sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === "character" ? -1 : 1;
        if (a.tier !== b.tier) return TIER_RANK[b.tier] - TIER_RANK[a.tier];
        return String(a.name).localeCompare(String(b.name), "zh-CN");
      });
  }

  function pickerPrice(kind, entry) {
    const base = CARD_PRICE[entry.tier] || 0;
    return kind === "sp" ? base * SP_PRICE_MULT : base;
  }

  function openPicker(kind) {
    const config = {
      n: "自选 N 档案",
      r: "自选 R 档案",
      sr: "自选 SR 档案",
      ssr: "自选 SSR 档案",
      ur: "自选 UR 档案",
      sp: "自选 SP 皮肤",
    }[kind];
    if (!config) return;
    const items = pickerEntries(kind);
    const body = items.length
      ? items
          .map(
            (e) => `
          <button class="picker-item" data-action="buy-pick" data-key="${enc(e.key)}" data-kind="${esc(kind)}">
            ${imgTag(e, "", displayName(e))}
            <div><b>${esc(displayName(e))}</b><span>${esc(typeLabel(e))} · ${esc(e.element || "")} · ${esc(e.tier)}</span></div>
            <span class="pk-price">${priceLine(pickerPrice(kind, e), "morning")}</span>
          </button>`
          )
          .join("")
      : '<div class="picker-empty">该分类已全部解锁</div>';
    openModal(`
      <button class="modal-close" data-action="close-modal" aria-label="关闭">×</button>
      <div class="picker-head"><h3>${esc(config)}</h3><span class="badge gold">${kind === "sp" ? "SP 价格 ×2" : "晨之水晶自选"}</span></div>
      <div class="picker-list">${body}</div>`);
  }

    function buyPick(key, kind) {
    const entry = BY_KEY.get(key);
    if (!entry) return;
    if (state.owned[key]) {
      toast("这张卡已经解锁了");
      return;
    }
    const price = pickerPrice(kind, entry);
    if (state.morning < price) {
      toast("晨之水晶不足");
      return;
    }
    state.morning -= price;
    grantEntry(entry);
    save();
    modalClose();
    renderAll();
    toast(`已解锁 ${displayName(entry)}`);
  }

    function buyShopTen() {
    if (state.morning < SHOP_TEN_COST) {
      toast("晨之水晶不足");
      return;
    }
    state.morning -= SHOP_TEN_COST;
    const results = drawPool("main", 10, true);
    if (!results) {
      state.morning += SHOP_TEN_COST;
      return;
    }
    renderAll();
    startDrawSequence(results, POOLS.main);
  }

  function claimDaily() {
    if (!canDaily()) {
      toast("今日补给已经领取");
      return;
    }
    state.lastDaily = dayKey();
    state.wish += 30;
    save();
    renderAll();
    toast("每日补给：+30 许愿结晶");
  }

  function exchangeWish(n) {
    const cost = 15 * n;
    if (state.morning < cost) {
      toast("晨之水晶不足");
      return;
    }
    state.morning -= cost;
    state.wish += n;
    save();
    renderAll();
    toast(`兑换 ${n} 许愿结晶`);
  }

  function doDraw(poolId, count) {
    const pool = POOLS[poolId];
    if (!pool) return;
    if (!canDraw(pool, count)) {
      toast(pool.isMain ? "许愿结晶不足" : "地区许愿券不足，请先去商店购买");
      return;
    }
    const results = drawPool(poolId, count);
    if (!results) return;
    renderAll();
    startDrawSequence(results, pool);
  }

  function exportText() {
    const box = $("#save-box");
    if (box) box.value = JSON.stringify(state, null, 2);
    const text = JSON.stringify(state, null, 2);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast("存档已复制到剪贴板")).catch(() => {});
    } else {
      toast("已刷新导出文本");
    }
  }

  function downloadSave() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    a.href = URL.createObjectURL(blob);
    a.download = `fantasy-cat-gacha-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast("存档已下载");
  }

  function importSave() {
    const box = $("#save-box");
    if (!box) return;
    try {
      const next = normalizeState(JSON.parse(box.value));
      state = next;
      save();
      renderAll();
      toast("存档已导入");
    } catch (e) {
      toast("导入失败：JSON 格式不正确");
    }
  }

  function clearSave() {
    openModal(`
      <button type="button" class="modal-close" data-action="close-modal" aria-label="关闭">×</button>
      <h3>清空存档</h3>
      <p>许愿结晶、晨之水晶和图鉴记录都会重置。</p>
      <div class="save-actions">
        <button type="button" class="btn btn-danger btn-sm" data-action="confirm-clear">确认清空</button>
        <button type="button" class="btn btn-sm" data-action="close-modal">取消</button>
      </div>`);
  }

  function confirmClear() {
    modalClose();
    state = freshState();
    save();
    renderAll();
    toast("存档已清空");
  }

  function handleAction(el) {
    const action = el.dataset.action;
    if (!action) return;
    if (action === "close-modal") {
      modalClose();
      return;
    }
    if (action === "detail") {
      openDetail(el.dataset.key);
      return;
    }
    if (action === "set-count") {
      const n = String(el.dataset.count || "1");
      const orb = document.getElementById("wish-orb");
      if (orb) {
        orb.dataset.count = n;
        orb.disabled = state.wish < (n === "10" ? 10 : 1);
        const badge = orb.querySelector(".orb-count");
        if (badge) badge.textContent = "×" + n;
      }
      document.querySelectorAll("[data-action='set-count']").forEach((node) => {
        node.classList.toggle("on", node.dataset.count === n);
      });
      return;
    }
    if (action === "draw") {
      doDraw(el.dataset.pool || "main", Number(el.dataset.count) || 1);
      return;
    }
    if (action === "open-rates") {
      openRatesModal();
      return;
    }
    if (action === "play-voice") {
      const voice = CHARACTER_VOICES[Number(el.dataset.id)];
      if (voice && voice.voice) {
        const audio = new Audio(voice.voice);
        audio.volume = 0.95;
        audio.play().catch(() => toast("语音播放失败"));
      }
      return;
    }
    if (action === "claim-daily") {
      claimDaily();
      return;
    }
    if (action === "shop-ten") {
      buyShopTen();
      return;
    }
    if (action === "exchange") {
      exchangeWish(1);
      return;
    }
    if (action === "exchange-ten") {
      exchangeWish(10);
      return;
    }
    if (action === "picker") {
      openPicker(el.dataset.kind);
      return;
    }
    if (action === "buy-pick") {
      buyPick(el.dataset.key, el.dataset.kind);
      return;
    }
    if (action === "go-collection") {
      modalClose();
      setTab("collection");
      return;
    }
    if (action === "filter-type") {
      UI.collType = el.dataset.value || "all";
      renderCollection();
      return;
    }
    if (action === "toggle-owned") {
      UI.collOwned = !UI.collOwned;
      renderCollection();
      return;
    }
    if (action === "export") {
      exportText();
      return;
    }
    if (action === "download") {
      downloadSave();
      return;
    }
    if (action === "import") {
      importSave();
      return;
    }
    if (action === "clear") {
      clearSave();
      return;
    }
    if (action === "confirm-clear") {
      confirmClear();
      return;
    }
  }

  document.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-tab]");
    if (tab) {
      setTab(tab.dataset.tab);
      return;
    }
    const actionEl = event.target.closest("[data-action]");
    if (actionEl) {
      if (actionEl.tagName === "BUTTON" && actionEl.disabled) return;
      event.preventDefault();
      handleAction(actionEl);
      return;
    }
    const root = $("#modal-root");
    if (root && event.target === root) modalClose();
  });

  document.addEventListener("change", (event) => {
    const select = event.target.closest("[data-filter-tier]");
    if (select) {
      UI.collTier = select.value;
      renderCollection();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") modalClose();
  });

  // Expose a tiny debug surface for the simulator.
  window.__gacha = {
    state: () => state,
    draw: (poolId, count = 1) => {
      const results = drawPool(poolId, count);
      if (results) {
        renderAll();
        startDrawSequence(results, POOLS[poolId]);
      }
      return results;
    },
    clear: () => {
      state = freshState();
      save();
      renderAll();
    },
    up: getUp,
    cinematics: CINEMATICS,
    playCinematic: (key) => {
      const item = CINEMATICS[key];
      if (item) playCinematics([item], () => {});
      return item;
    },
    pools: POOLS,
    data: D,
  };

  document.body.dataset.screen = UI.tab;
  loadStoredState().then((loaded) => {
    state = loaded;
    save();
    renderAll();
  });
})();
