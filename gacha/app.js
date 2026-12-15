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
  const BACKUP_KEY = "fantasy-cat-wiki-gacha-v2-backup";
  const RECOVERY_KEY = "fantasy-cat-wiki-gacha-v2-recovery";
  // Economy / rules constants: keep UI, rates modal and RULES.md in sync with these values.
  const INITIAL_WISH = 100;
  const DAILY_WISH = 30;
  const SINGLE_COST = 1;
  const TEN_COST = 10;
  const PITY_LIMIT = 80;
  const UP_CONDITIONAL = 0.5;
  const MAX_CURRENCY = 9999999;
  const MAX_DUP = 9999;
  const MAX_TOTAL_DRAWS = 9999999;
  const MAX_PITY = PITY_LIMIT - 1;
  const RULES_REVISION = "2026-12-15";
  const TIERS = ["N", "R", "SR", "SSR", "UR"];
  const TIER_RANK = { N: 0, R: 1, SR: 2, SSR: 3, UR: 4 };
  const TIER_COLOR = { N: "#9e9a8f", R: "#6f9cc2", SR: "#a47eb6", SSR: "#d3a24c", UR: "#cf724d" };
  const GRADE_FILE = { N: "T_Avatar_Rarity_1.webp", R: "T_Avatar_Rarity_2.webp", SR: "T_Avatar_Rarity_3.webp", SSR: "T_Avatar_Rarity_4.webp" };
  // Fixed card-back mapping: never interpolate data into a CSS url() (SEC-05).
  const CARD_BG = {
    N: "ui/card-N.png",
    R: "ui/card-R.png",
    SR: "ui/card-SR.png",
    SSR: "ui/card-SSR.png",
    UR: "ui/card-SSR.png",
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
      wish: INITIAL_WISH,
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

  const KNOWN_STATE_KEYS = ["version", "wish", "morning", "owned", "dup", "pity", "tickets", "lastDaily", "totalDraws", "createdAt"];
  const PITY_LABELS = { main: "主池", forest: "回声之森", elpis: "埃尔皮斯城邦", harbor: "海利欧斯港" };
  const TICKET_LABELS = { forest: "回声之森许愿券", elpis: "埃尔皮斯城邦许愿券", harbor: "海利欧斯港许愿券" };

  function isPlainObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }

  function summarizeState(s) {
    return {
      wish: s.wish,
      morning: s.morning,
      owned: Object.keys(s.owned).length,
      totalDraws: s.totalDraws,
      pityMain: Number(s.pity.main) || 0,
      lastDaily: s.lastDaily || "",
    };
  }

  // Normalize + validate untrusted import JSON and stored saves. Out-of-range values are
  // clamped and reported, unknown keys are ignored; no key can reach the prototype.
  function normalizeStateDetailed(input) {
    const s = freshState();
    const warnings = [];
    let recognized = false;
    if (!isPlainObject(input)) {
      return { state: s, warnings: ["存档内容不是 JSON 对象"], recognized: false };
    }
    const has = (key) => Object.prototype.hasOwnProperty.call(input, key);
    const clampInt = (value, min, max, label) => {
      const n = typeof value === "number" ? value : Number(value);
      if (value === "" || value === null || !isFinite(n)) {
        warnings.push(`${label} 不是有效数字，已重置为 ${min}`);
        return min;
      }
      let v = Math.floor(n);
      if (v < min) {
        warnings.push(`${label} ${String(value)} 小于下限，已修正为 ${min}`);
        v = min;
      }
      if (v > max) {
        warnings.push(`${label} ${String(value)} 超出上限，已限制为 ${max}`);
        v = max;
      }
      return v;
    };

    if (has("wish")) {
      recognized = true;
      s.wish = clampInt(input.wish, 0, MAX_CURRENCY, "许愿结晶");
    }
    if (has("morning")) {
      recognized = true;
      s.morning = clampInt(input.morning, 0, MAX_CURRENCY, "晨之水晶");
    }
    if (has("owned")) {
      recognized = true;
      if (isPlainObject(input.owned)) {
        let ignored = 0;
        Object.keys(input.owned).forEach((k) => {
          if (BY_KEY.has(k)) {
            if (input.owned[k]) s.owned[k] = 1;
          } else {
            ignored += 1;
          }
        });
        if (ignored) warnings.push(`已忽略 ${ignored} 个未知图鉴条目`);
      } else {
        warnings.push("owned 字段格式不正确，已忽略");
      }
    }
    if (has("dup")) {
      recognized = true;
      if (isPlainObject(input.dup)) {
        let ignored = 0;
        let fixed = 0;
        Object.keys(input.dup).forEach((k) => {
          if (!BY_KEY.has(k)) {
            ignored += 1;
            return;
          }
          const raw = input.dup[k];
          const n = typeof raw === "number" ? raw : Number(raw);
          const next = isFinite(n) ? Math.min(MAX_DUP, Math.max(0, Math.floor(n))) : 0;
          if (next !== (isFinite(n) ? Math.floor(n) : NaN)) fixed += 1;
          if (next > 0) s.dup[k] = next;
        });
        if (ignored) warnings.push(`dup 中已忽略 ${ignored} 个未知图鉴条目`);
        if (fixed) warnings.push(`dup 中有 ${fixed} 个重复次数越界或无效，已修正`);
      } else {
        warnings.push("dup 字段格式不正确，已忽略");
      }
    }
    if (has("pity")) {
      recognized = true;
      if (isPlainObject(input.pity)) {
        Object.keys(s.pity).forEach((k) => {
          if (Object.prototype.hasOwnProperty.call(input.pity, k)) {
            s.pity[k] = clampInt(input.pity[k], 0, MAX_PITY, `${PITY_LABELS[k] || k} SR 保底进度`);
          }
        });
      } else {
        warnings.push("pity 字段格式不正确，已忽略");
      }
    }
    if (has("tickets")) {
      recognized = true;
      if (isPlainObject(input.tickets)) {
        Object.keys(s.tickets).forEach((k) => {
          if (Object.prototype.hasOwnProperty.call(input.tickets, k)) {
            s.tickets[k] = clampInt(input.tickets[k], 0, MAX_DUP, TICKET_LABELS[k] || `${k} 许愿券`);
          }
        });
      } else {
        warnings.push("tickets 字段格式不正确，已忽略");
      }
    }
    if (has("lastDaily")) {
      recognized = true;
      if (typeof input.lastDaily === "string" && (input.lastDaily === "" || /^\d{4}-\d{2}-\d{2}$/.test(input.lastDaily))) {
        s.lastDaily = input.lastDaily;
      } else {
        warnings.push("每日领取日期格式无效，已重置");
      }
    }
    if (has("totalDraws")) {
      recognized = true;
      s.totalDraws = clampInt(input.totalDraws, 0, MAX_TOTAL_DRAWS, "累计抽卡次数");
    }
    if (has("createdAt")) {
      const created = Number(input.createdAt);
      if (isFinite(created) && created > 0) s.createdAt = Math.min(Math.floor(created), Date.now() + 86400000);
      else warnings.push("创建时间无效，已重置");
    }
    if (has("version") && Number(input.version) !== 1) {
      warnings.push(`存档版本 ${String(input.version)} 与当前版本 1 不同，已按当前版本读取`);
    }
    const unknown = Object.keys(input).filter((k) => !KNOWN_STATE_KEYS.includes(k));
    if (unknown.length) {
      const shown = unknown.slice(0, 6).join("、");
      warnings.push(`已忽略未知字段：${shown}${unknown.length > 6 ? ` 等 ${unknown.length} 个` : ""}`);
    }
    return { state: s, warnings, recognized };
  }

  function normalizeState(input) {
    return normalizeStateDetailed(input).state;
  }

  let state = freshState();
  let saveKeyPromise = null;
  let saveToken = 0;
  let saveState = { status: "idle", at: 0, error: "" };
  let importError = "";
  let pendingImport = null;

  function readStorage(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function writeStorage(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
  }
  function formatClock(ts) {
    const d = new Date(ts || Date.now());
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
  }
  function formatDateTime(ts) {
    const d = new Date(ts || 0);
    if (!ts) return "未知时间";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
  function saveStatusText() {
    if (saveState.status === "saved") return `已自动保存 · ${formatClock(saveState.at)}`;
    if (saveState.status === "saving") return "正在自动保存…";
    if (saveState.status === "error") return `自动保存失败：${saveState.error}`;
    return "尚未保存";
  }
  function updateSaveStatus() {
    const indicator = $("#save-indicator");
    if (indicator) {
      indicator.textContent = saveState.status === "saved"
        ? `自动保存 ${formatClock(saveState.at)}`
        : saveState.status === "saving"
          ? "正在保存…"
          : saveState.status === "error"
            ? "自动保存失败"
            : "本地自动保存";
    }
    const statusEl = $("#save-status");
    if (statusEl) {
      statusEl.textContent = saveStatusText();
      statusEl.classList.toggle("error", saveState.status === "error");
    }
    const warning = $("#storage-warning");
    if (warning) {
      if (saveState.status === "error") {
        warning.hidden = false;
        const text = $("#storage-warning-text");
        if (text) text.textContent = `自动保存失败：${saveState.error}。本次进度可能无法在刷新后保留，请先下载 JSON 备份。`;
      } else {
        warning.hidden = true;
      }
    }
  }
  function setImportError(message) {
    importError = message || "";
    const el = $("#import-error");
    if (el) {
      el.textContent = importError;
      el.hidden = !importError;
    }
    if (importError) toast(importError);
  }
  function readBackup() {
    const raw = readStorage(BACKUP_KEY);
    if (!raw) return null;
    try {
      const data = JSON.parse(raw);
      if (!isPlainObject(data) || !isPlainObject(data.state)) return null;
      const stateNorm = normalizeState(data.state);
      return { savedAt: Number(data.savedAt) || 0, state: stateNorm, summary: summarizeState(stateNorm) };
    } catch (e) {
      return null;
    }
  }
  function writeBackup(prevState) {
    return writeStorage(BACKUP_KEY, JSON.stringify({ savedAt: Date.now(), state: prevState }));
  }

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
    const token = ++saveToken;
    const snapshot = state;
    saveState = { status: "saving", at: saveState.at, error: "" };
    updateSaveStatus();
    encryptState(snapshot).then((packed) => {
      if (snapshot !== state) return;
      if (!writeStorage(SAVE_KEY, packed)) throw new Error("storage");
      try { localStorage.removeItem(LEGACY_SAVE_KEY); } catch (e) { /* legacy key is best-effort */ }
      if (token !== saveToken) return;
      saveState = { status: "saved", at: Date.now(), error: "" };
      updateSaveStatus();
    }).catch((err) => {
      if (token !== saveToken) return;
      const subtle = window.crypto && window.crypto.subtle;
      const reason = !subtle
        ? "浏览器不支持所需的编码接口"
        : err && err.message === "storage"
          ? "浏览器本地存储写入失败（空间不足或被禁用）"
          : "存档编码或写入失败";
      saveState = { status: "error", at: saveState.at, error: reason };
      updateSaveStatus();
      toast("自动保存失败：" + reason);
    });
  }

  async function loadStoredState() {
    let notice = "";
    let packed = null;
    try { packed = localStorage.getItem(SAVE_KEY); } catch (e) { notice = "浏览器本地存储不可读取"; }
    if (packed) {
      try {
        return { state: normalizeState(await decryptState(packed)), notice };
      } catch (e) {
        // Never silently discard unreadable data: keep a raw recovery copy before falling back.
        notice = writeStorage(RECOVERY_KEY, packed)
          ? "旧存档无法读取，原始数据已保留为恢复副本"
          : "旧存档无法读取";
      }
    }
    let legacy = null;
    try { legacy = localStorage.getItem(LEGACY_SAVE_KEY); } catch (e) { /* ignore */ }
    if (legacy) {
      try { return { state: normalizeState(JSON.parse(legacy)), notice }; } catch (e) { /* ignore */ }
    }
    return { state: freshState(), notice };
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
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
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
    // Only relative site assets are allowed; external/protocol-relative art is rejected.
    if (/^[a-z][a-z0-9+.-]*:/i.test(p) || p.startsWith("//")) return "";
    return SITE + p.replace(/^\.?\//, "");
  }
  function imgTag(e, cls = "", alt = null) {
    const src = artPath(e);
    if (!src) return `<div class="no-art ${cls}">?</div>`;
    const altText = alt === null ? (e.name || "") : alt;
    return `<img class="${cls}" loading="lazy" src="${enc(src)}" alt="${enc(altText)}" onerror="this.style.opacity=0">`;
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
    return `tier-${TIERS.includes(tier) ? tier : "N"}`;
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
    if (pool.isMain) return count === 10 ? TEN_COST : SINGLE_COST;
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
      if (pity >= PITY_LIMIT - 1) {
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
    const p = Math.min(MAX_PITY, Math.max(0, Number(state.pity[pool.id]) || 0));
    const pctv = Math.min(100, (p / PITY_LIMIT) * 100);
    const hasSR = (pool.tiers.SR || []).length > 0;
    return `
      <div class="pity-box">
        <div class="pity-top"><span>${PITY_LIMIT} 抽 SR 保底进度</span><b>${p} / ${PITY_LIMIT}</b></div>
        <div class="pity-track" role="progressbar" aria-label="${PITY_LIMIT} 抽 SR 保底进度" aria-valuemin="0" aria-valuemax="${PITY_LIMIT}" aria-valuenow="${p}"><i style="width:${pctv}%"></i></div>
        <p class="pity-hint">${hasSR ? `连续 ${PITY_LIMIT - 1} 抽未出 SR 或更高时，下一抽必出 SR 或更高` : "按池内高档位保底"} · 无 SSR/UR 保底</p>
      </div>`;
  }

  function openRatesModal() {
    const pool = currentPool();
    const up = getUp();
    const rates = effectiveRates(pool);
    const ssrRate = Number(rates.SSR) || 0;
    const upUncond = ssrRate * UP_CONDITIONAL;
    const srPlus = (Number(rates.SR) || 0) + ssrRate + (Number(rates.UR) || 0);
    const rateLine = TIERS.filter((t) => rates[t] != null).map((t) => `${t} ${pct(rates[t])}`).join(" / ");
    openModal(`
      <button type="button" class="modal-close" data-action="close-modal" aria-label="关闭概率详情">×</button>
      <h2 id="modal-title">概率详情</h2>
      <p class="section-sub">${esc(pool.label)} · 以下为模拟设定，请以游戏内为准。</p>
      ${rateRows(pool)}
      ${up ? `<p class="pity-hint">今日 UP：${esc(up.char.name)}（每日 5:00 轮换）。抽中 SSR 时 ${Math.round(UP_CONDITIONAL * 100)}% 为 UP（综合 ${pct(upUncond)}），其余 ${Math.round((1 - UP_CONDITIONAL) * 100)}% 在非 UP SSR 中分配（综合 ${pct(ssrRate - upUncond)}）；UR 不参与 UP。</p>` : ""}
      <div class="rules-box">
        <h3>规则与当前实现</h3>
        <ul>
          <li>初始 ${INITIAL_WISH} 许愿结晶；每日补给 +${DAILY_WISH}；单抽 ${SINGLE_COST}、十连 ${TEN_COST} 许愿结晶。</li>
          <li>每抽概率：${rateLine}，档内等权。</li>
          <li>十连至少 1 张 R 或更高。</li>
          <li>${PITY_LIMIT} 抽 SR 保底（无 SSR/UR 保底）：连续 ${PITY_LIMIT - 1} 抽未出 SR 或更高时，下一抽必出 SR 或更高；每抽自然出 SR 或更高的合计概率为 ${pct(srPlus)}，因此该保底极少触发。</li>
          <li>保底只保证 SR 或更高，不提高 SSR/UR 概率，也不保证 SSR/UR。</li>
          <li>规则版本：${RULES_REVISION}，与当前实现常量一致。</li>
        </ul>
      </div>
      ${pityHTML(pool)}`);
  }

  function renderDraw() {
    const root = $("#view-draw");
    if (!root) return;
    const pool = currentPool();
    const up = getUp();
    const daily = canDaily();
    const singleOk = state.wish >= SINGLE_COST;
    const tenOk = state.wish >= TEN_COST;
    const pity = Math.min(MAX_PITY, Math.max(0, Number(state.pity.main) || 0));
    const upUncond = (Number(effectiveRates(pool).SSR) || 0) * UP_CONDITIONAL;
    root.innerHTML = `
      <section class="sky">
        <div class="sky-title">
          <h1>许愿</h1>
          <p>选择一颗结晶交给艾琳娜</p>
          ${up ? `<p class="sky-up">今日 UP：${esc(up.char.name)} · SSR 时 ${Math.round(UP_CONDITIONAL * 100)}%（综合 ${pct(upUncond)}）</p>` : ""}
        </div>
        <button class="orb" id="wish-orb" type="button" data-action="draw" data-pool="main" data-count="10" aria-label="十连许愿，消耗 ${TEN_COST} 许愿结晶" ${tenOk ? "" : "disabled"}>
          <img src="ui/stone-5.png" alt="">
          <span class="orb-count" aria-hidden="true">×10</span>
        </button>
        <p class="sky-hint">单抽 ${SINGLE_COST} / 十连 ${TEN_COST} 许愿结晶 · 十连至少 1 张 R</p>
        <p class="sky-pity">${PITY_LIMIT} 抽 SR 保底（无 SSR/UR 保底） · 当前 SR 保底进度 ${pity}/${PITY_LIMIT}</p>
        <div class="docks" role="group" aria-label="选择抽卡次数">
          <button type="button" data-action="set-count" data-count="1" aria-label="单抽 1 次" aria-pressed="false" ${singleOk ? "" : "disabled"}>1</button>
          <button type="button" class="on" data-action="set-count" data-count="10" aria-label="十连 10 次" aria-pressed="true" ${tenOk ? "" : "disabled"}>10</button>
        </div>
        <div class="sky-actions">
          <button type="button" data-action="open-rates">概率详情</button>
          <button type="button" data-action="claim-daily" ${daily ? "" : "disabled"}>${daily ? `领取每日 ${DAILY_WISH} 结晶` : "今日已领取"}</button>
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
      <button type="button" class="card-tile ${tierClass(e.tier)} ${owned ? "" : "unowned"}" data-action="detail" data-key="${enc(e.key)}" title="${enc(name)}" aria-label="${enc(name)}，${enc(typeLabel(e))}，${enc(e.tier || "")}，${owned ? "已解锁" : "未解锁"}">
        ${imgTag(e, "", "")}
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
        <div class="collection-toolbar" role="group" aria-label="图鉴筛选">
          ${typeChips.map(([v, l]) => `<button type="button" class="chip ${UI.collType === v ? "active" : ""}" data-action="filter-type" data-value="${v}" aria-pressed="${UI.collType === v}">${l}</button>`).join("")}
          <span class="filter-spacer"></span>
          <select data-filter-tier aria-label="按稀有度筛选">
            ${tierOptions.map((t) => `<option value="${t}" ${UI.collTier === t ? "selected" : ""}>${t === "all" ? "全部稀有度" : t}</option>`).join("")}
          </select>
          <button type="button" class="chip ${UI.collOwned ? "active" : ""}" data-action="toggle-owned" aria-pressed="${UI.collOwned}">只看已解锁</button>
          <span class="badge" role="status" aria-live="polite">显示 ${arr.length}</span>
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
    const product = ([kind, label, price]) => {
      const actionLabel = kind === "sp"
        ? "选择自选 SP 皮肤（晨之水晶价格按档位 ×2）"
        : `用 ${price} 晨之水晶兑换 ${label} 档案`;
      return `
      <article class="market-product tier-${label === "SP" ? "UR" : label}">
        <div class="mp-art"><img src="${reps[kind]}" alt="" loading="lazy" onerror="this.style.opacity=0"></div>
        <div class="mp-copy">
          <div class="mp-tier">${label === "SP" ? "SP · 皮肤" : label + " 档案"}</div>
          <h4>自选 ${label}</h4>
          <p>${kind === "sp" ? "按 SP 档位" : "直接补全图鉴"}</p>
          <button type="button" class="btn btn-sm" data-action="picker" data-kind="${kind}" aria-label="${enc(actionLabel)}">${kind === "sp" ? "选择 SP" : coinCost(price, "morning")}</button>
        </div>
      </article>`;
    };
    root.innerHTML = `
      <section class="market-page">
        <div class="market-head">
          <div>
            <p class="eyebrow">MORNING MARKET</p>
            <h2>晨光商店</h2>
            <p class="market-sub">重复卡换晨之水晶 · 补全图鉴 · 直接十连</p>
          </div>
          <div class="market-head-stats">
            <span title="许愿结晶"><img src="${SITE}img/item/T_Icon_Item_3001.webp" alt=""><span class="sr-only">许愿结晶</span>${state.wish}</span>
            <span title="晨之水晶"><img src="${SITE}img/item/T_Icon_Item_4002.webp" alt=""><span class="sr-only">晨之水晶</span>${state.morning}</span>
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
              <p>登录即领 ${DAILY_WISH} 许愿结晶</p>
              <button type="button" class="btn ${daily ? "btn-primary" : ""} btn-sm" data-action="claim-daily" aria-label="领取每日 ${DAILY_WISH} 许愿结晶" ${daily ? "" : "disabled"}>${daily ? `领取 ${DAILY_WISH} 结晶` : "今日已领取"}</button>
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
              <button type="button" class="btn btn-primary btn-sm" data-action="shop-ten" aria-label="用 ${SHOP_TEN_COST} 晨之水晶立即十连" ${state.morning < SHOP_TEN_COST ? "disabled" : ""}>立即十连 ${coinCost(SHOP_TEN_COST, "morning")}</button>
            </div>
          </article>
        </div>
        <section class="market-block">
          <div class="market-block-head"><h3>许愿结晶兑换</h3><span>15 : 1 · 不限购</span></div>
          <div class="market-exchange-grid">
            <article class="market-exchange">
              <img src="${SITE}img/item/T_Icon_Item_4002.webp" alt="">
              <div><b>晨之水晶 ×15</b><span>兑换 1 许愿结晶</span></div>
              <button type="button" class="btn btn-sm" data-action="exchange" aria-label="用 15 晨之水晶兑换 1 许愿结晶">兑换 ${coinCost(1)}</button>
            </article>
            <article class="market-exchange">
              <img src="${SITE}img/item/T_Icon_Item_4002.webp" alt="">
              <div><b>晨之水晶 ×150</b><span>兑换 10 许愿结晶</span></div>
              <button type="button" class="btn btn-sm" data-action="exchange-ten" aria-label="用 150 晨之水晶兑换 10 许愿结晶">兑换 ${coinCost(10)}</button>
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
    const backup = readBackup();
    const recovery = readStorage(RECOVERY_KEY);
    const pity = Math.min(MAX_PITY, Math.max(0, Number(state.pity.main) || 0));
    const backupHTML = backup
      ? `<div class="backup-box">
          <div><b>覆盖前备份</b><span>${esc(formatDateTime(backup.savedAt))} · 许愿结晶 ${backup.summary.wish} · 已解锁 ${backup.summary.owned}</span></div>
          <div class="save-actions">
            <button type="button" class="btn btn-sm" data-action="download-backup">下载备份</button>
            <button type="button" class="btn btn-sm" data-action="restore-backup">恢复备份</button>
          </div>
        </div>`
      : '<p class="field-hint">暂无覆盖前备份。首次确认导入时会自动创建。</p>';
    root.innerHTML = `
      <div class="panel" style="padding:22px">
        <div class="panel-heading"><div><p class="eyebrow">LOCAL ARCHIVE</p><h2 class="section-title" style="font-size:clamp(26px,3vw,38px)">存档</h2></div><div class="badge">本地编码存储</div></div>
        <p class="section-sub">存档保存在当前浏览器中，使用内置密钥做编码混淆——它不是安全加密，能访问此浏览器的人仍可还原内容，请勿存放敏感信息。导出时才生成可读 JSON。</p>
        <p class="save-status${saveState.status === "error" ? " error" : ""}" id="save-status" role="status" aria-live="polite">${esc(saveStatusText())}</p>
        ${recovery ? '<p class="field-hint">检测到一份无法读取的旧存档原始副本（已保留，不会被自动覆盖）；如需排查请勿清除浏览器站点数据。</p>' : ""}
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
            <div class="shop-line"><span>主池 ${PITY_LIMIT} 抽 SR 保底进度（无 SSR/UR 保底）</span><span>${pity}/${PITY_LIMIT}</span></div>
            <div class="save-actions"><button type="button" class="btn btn-sm" data-action="export">复制 JSON</button><button type="button" class="btn btn-sm" data-action="download">下载 JSON</button></div>
          </section>
          <section class="save-card panel">
            <h3 style="margin:0 0 6px;font-family:Georgia,serif;font-weight:500">导入 / 导出</h3>
            <label class="field-label" for="save-box">当前存档 JSON（明文；可编辑后预览导入）</label>
            <textarea id="save-box" spellcheck="false" aria-describedby="save-box-hint">${esc(JSON.stringify(state, null, 2))}</textarea>
            <p class="field-hint" id="save-box-hint">导入会先显示预览并核对越界/未知字段；确认后才会覆盖，且会先自动备份当前存档。</p>
            <p class="field-error" id="import-error" role="alert" ${importError ? "" : "hidden"}>${esc(importError)}</p>
            <div class="save-actions">
              <button type="button" class="btn btn-primary btn-sm" data-action="import">预览并导入</button>
              <button type="button" class="btn btn-danger btn-sm" data-action="clear">清空存档</button>
            </div>
            ${backupHTML}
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
    updateSaveStatus();
  }

  function setTab(tab) {
    UI.tab = tab;
    if (tab !== "save") importError = "";
    $$("[data-tab]").forEach((b) => {
      const on = b.dataset.tab === tab;
      b.classList.toggle("active", on);
      if (on) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    document.body.dataset.screen = tab;
    $$(".view").forEach((v) => v.classList.remove("active"));
    const el = document.getElementById("view-" + tab);
    if (el) el.classList.add("active");
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ---- Overlay / focus management -------------------------------------------------
  const overlayStack = [];
  let scrollLockOverflow = "";
  let lastDrawReturn = "#wish-orb";

  function focusElement(el) {
    if (!el || typeof el.focus !== "function") return false;
    try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) { return false; } }
    return document.activeElement === el;
  }

  function focusablesIn(container) {
    return $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', container)
      .filter((el) => el.tabIndex !== -1 && el.getClientRects().length > 0 && !el.closest("[hidden]") && !el.closest("[inert]"));
  }

  function syncOverlayState() {
    const active = overlayStack.length > 0;
    [".gacha-header", "main", ".game-nav", "#storage-warning"].forEach((sel) => {
      const el = $(sel);
      if (!el) return;
      if (active) {
        el.setAttribute("inert", "");
        el.setAttribute("aria-hidden", "true");
      } else {
        el.removeAttribute("inert");
        el.removeAttribute("aria-hidden");
      }
    });
    document.body.classList.toggle("has-overlay", active);
    document.body.classList.toggle("result-open", overlayStack.some((entry) => entry.kind === "results"));
    overlayStack.forEach((entry, index) => {
      if (index === overlayStack.length - 1) {
        entry.el.removeAttribute("inert");
        entry.el.removeAttribute("aria-hidden");
      } else {
        entry.el.setAttribute("inert", "");
        entry.el.setAttribute("aria-hidden", "true");
      }
    });
  }

  function restoreFocus(entry) {
    const candidates = [];
    if (entry.prevFocus && entry.prevFocus !== document.body && entry.prevFocus.isConnected) candidates.push(entry.prevFocus);
    if (entry.returnSelector) {
      const alt = $(entry.returnSelector);
      if (alt) candidates.push(alt);
    }
    for (const el of candidates) {
      if (!el || !el.isConnected || el.disabled || el.closest("[inert]") || el.getClientRects().length === 0) continue;
      if (focusElement(el)) return;
    }
    const fallback = $(".game-nav-item.active") || $(".game-nav-item") || $("#wish-orb");
    if (fallback && focusElement(fallback)) return;
    const mainEl = $("main");
    if (mainEl) {
      if (!mainEl.hasAttribute("tabindex")) mainEl.setAttribute("tabindex", "-1");
      focusElement(mainEl);
    }
  }

  function pushOverlay(kind, el, opts = {}) {
    const entry = {
      kind,
      el,
      prevFocus: document.activeElement,
      returnSelector: opts.returnSelector || "",
      initialFocus: opts.initialFocus || "",
      onClose: opts.onClose || null,
    };
    overlayStack.push(entry);
    if (overlayStack.length === 1) {
      scrollLockOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    // Move focus before marking the background inert/aria-hidden.
    let target = entry.initialFocus ? $(entry.initialFocus, el) : null;
    if (!target && el.querySelector) target = el.querySelector(".modal-card, .pull-card, button, a[href]");
    if (!focusElement(target || el)) focusElement(el);
    syncOverlayState();
    return entry;
  }

  function popOverlay(el) {
    const index = overlayStack.findIndex((entry) => entry.el === el);
    if (index < 0) return null;
    const entry = overlayStack.splice(index, 1)[0];
    if (!overlayStack.length) document.body.style.overflow = scrollLockOverflow;
    syncOverlayState();
    if (index === overlayStack.length) restoreFocus(entry);
    return entry;
  }

  function trapTab(event, entry) {
    const container = entry.el;
    const list = focusablesIn(container);
    if (!list.length) {
      event.preventDefault();
      focusElement(container);
      return;
    }
    const first = list[0];
    const last = list[list.length - 1];
    const active = document.activeElement;
    if (!container.contains(active)) {
      event.preventDefault();
      focusElement(event.shiftKey ? last : first);
      return;
    }
    if (event.shiftKey) {
      if (active === first || active === container) {
        event.preventDefault();
        focusElement(last);
      }
    } else if (active === last) {
      event.preventDefault();
      focusElement(first);
    }
  }

  function modalClose() {
    const root = $("#modal-root");
    if (!root) return;
    pendingImport = null;
    if (overlayStack.some((entry) => entry.el === root)) popOverlay(root);
    root.classList.remove("open");
    root.innerHTML = "";
  }

  function openModal(html, opts = {}) {
    const root = $("#modal-root");
    if (!root) return;
    const existing = overlayStack.find((entry) => entry.el === root);
    root.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">${html}</div>`;
    root.classList.add("open");
    const initial = opts.initialFocus || ".modal-close";
    if (existing) {
      if (opts.returnSelector) existing.returnSelector = opts.returnSelector;
      focusElement($(initial, root) || root.querySelector(".modal-card"));
      return;
    }
    pushOverlay("modal", root, { initialFocus: initial, returnSelector: opts.returnSelector || "" });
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
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "获得演出");
    overlay.setAttribute("tabindex", "-1");
    overlay.innerHTML = `<button type="button" class="cinematic-skip">跳过</button><div class="cin-stage"></div>`;
    document.body.appendChild(overlay);
    const stage = overlay.querySelector(".cin-stage");
    const skipBtn = overlay.querySelector(".cinematic-skip");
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
      popOverlay(overlay);
      overlay.remove();
      onDone();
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
        audio.onloadedmetadata = () => {
          if (finished || !audio) return;
          schedule(audio.duration);
        };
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
    pushOverlay("cinematic", overlay, { initialFocus: ".cinematic-skip", returnSelector: lastDrawReturn, onClose: finish });
    nextItem();
  }

  function startDrawSequence(results, pool) {
    const burst = document.createElement("div");
    burst.className = "burst";
    burst.setAttribute("aria-hidden", "true");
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
    const bg = CARD_BG[e.tier] || CARD_BG.N;
    return `
      <button type="button" class="pull-card ${tierClass(e.tier)}" data-index="${index}" style="animation-delay:${index * 55}ms" aria-label="第 ${index + 1} 张，背面，点击翻开">
        <span class="pull-card-inner">
          <span class="pull-back"></span>
          <span class="pull-face" style="background-image:url('${bg}')">
            ${mark}
            ${imgTag(e, "card-art", "")}
            <span class="pull-meta"><b>${esc(displayName(e))}</b><em>${esc(e.tier)}</em></span>
          </span>
        </span>
      </button>`;
  }

  function showResults(results, pool) {
    const overlay = document.createElement("div");
    overlay.className = "pull-stage";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "pull-title");
    overlay.setAttribute("tabindex", "-1");
    const newCount = results.filter((r) => r.isNew).length;
    const morningGain = results.reduce((s, r) => s + (r.morningGain || 0), 0);
    const summary = `新 ${newCount} · 重复 ${results.length - newCount}${morningGain ? ` · 晨之水晶 +${morningGain}` : ""}`;
    overlay.innerHTML = `
      <div class="pull-bar">
        <h2 class="pull-title" id="pull-title">${esc(pool.label)} · ${results.length} 张</h2>
        <span class="pull-tools">
          <button type="button" data-pull="one" aria-label="逐张翻开">逐张</button>
          <button type="button" data-pull="all" aria-label="全部翻开">全开</button>
          <button type="button" data-pull="back" aria-label="返回许愿界面">返回</button>
        </span>
      </div>
      <p class="sr-only" id="pull-live" role="status" aria-live="polite" aria-atomic="true"></p>
      <div class="pull-grid${results.length === 1 ? " one" : ""}" role="group" aria-label="抽卡结果卡片">${results.map(pullCardHTML).join("")}</div>
      <div class="pull-foot" hidden>
        <span>${summary}</span>
        <span>
          <button type="button" class="btn-primary" data-pull="again">再来 ${results.length} 次</button>
          <button type="button" data-pull="back" aria-label="返回许愿界面">返回</button>
        </span>
      </div>`;
    document.body.appendChild(overlay);
    const cards = [...overlay.querySelectorAll(".pull-card")];
    const foot = overlay.querySelector(".pull-foot");
    const live = overlay.querySelector("#pull-live");
    const total = cards.length;
    function revealCount() {
      return cards.filter((card) => card.classList.contains("open")).length;
    }
    function announce(text) {
      if (live) live.textContent = text;
    }
    function finishIfDone() {
      if (revealCount() === cards.length) {
        foot.hidden = false;
        announce(`全部翻开：${summary}`);
      }
    }
    function openCard(card) {
      if (!card || card.classList.contains("open")) return;
      const r = results[Number(card.dataset.index)];
      card.classList.add("open");
      if (r && r.entry) {
        card.setAttribute("aria-label", `第 ${Number(card.dataset.index) + 1} 张，${displayName(r.entry)}，${r.entry.tier}${r.up ? "，UP" : ""}，${r.isNew ? "新获得" : "重复"}`);
      }
      const done = revealCount();
      if (done === total) finishIfDone();
      else announce(`已翻开 ${done} / ${total} 张`);
    }
    function openNext() {
      const card = cards.find((item) => !item.classList.contains("open"));
      openCard(card);
    }
    function openAll() {
      cards.forEach((card, index) => setTimeout(() => openCard(card), index * 70));
    }
    function close() {
      popOverlay(overlay);
      overlay.remove();
    }
    pushOverlay("results", overlay, { initialFocus: '.pull-bar [data-pull="one"]', returnSelector: lastDrawReturn, onClose: close });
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
      <button type="button" class="modal-close" data-action="close-modal" aria-label="关闭档案详情">×</button>
      <div class="card-detail">
        <div class="detail-art ${tierClass(entry.tier)}">
          ${imgTag(entry, "", name)}
          <div class="detail-art-meta">
            <h2 id="modal-title">${esc(name)}</h2>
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
          ${entry.kind === "monster" && forms.length > 1 ? `<div class="region-selector" role="group" aria-label="切换怪物形态">${forms.map((f, i) => `<button type="button" class="region-form-btn ${f.key === entry.key ? "active" : ""}" data-action="detail" data-key="${enc(f.key)}" aria-pressed="${f.key === entry.key}">形态 ${i + 1}</button>`).join("")}</div>` : ""}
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
            ${CHARACTER_VOICES[entry.id] && CHARACTER_VOICES[entry.id].voice ? `<button type="button" class="btn btn-sm" data-action="play-voice" data-id="${entry.id}">获得语音</button>` : ""}
            <a class="btn btn-sm" href="${enc(wiki)}" target="_blank" rel="noopener">打开 Wiki 详情</a>
            <button type="button" class="btn btn-sm btn-ghost" data-action="close-modal">关闭</button>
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
    const entryLabel = kind === "sp" ? "SP 皮肤" : `${kind.toUpperCase()} 档案`;
    const body = items.length
      ? items
          .map(
            (e) => {
              const price = pickerPrice(kind, e);
              return `
          <button type="button" class="picker-item" data-action="buy-pick" data-key="${enc(e.key)}" data-kind="${esc(kind)}" aria-label="用 ${price} 晨之水晶兑换 ${esc(entryLabel)}：${esc(displayName(e))}">
            ${imgTag(e, "", "")}
            <div><b>${esc(displayName(e))}</b><span>${esc(typeLabel(e))} · ${esc(e.element || "")} · ${esc(e.tier)}</span></div>
            <span class="pk-price">${priceLine(price, "morning")}</span>
          </button>`;
            }
          )
          .join("")
      : '<div class="picker-empty">该分类已全部解锁</div>';
    openModal(`
      <button type="button" class="modal-close" data-action="close-modal" aria-label="关闭自选档案">×</button>
      <div class="picker-head"><h3 id="modal-title">${esc(config)}</h3><span class="badge gold">${kind === "sp" ? "SP 价格 ×2" : "晨之水晶自选"}</span></div>
      <div class="picker-list">${body}</div>`, { returnSelector: `[data-action="picker"][data-kind="${kind}"]` });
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
    const back = document.querySelector(`[data-action="picker"][data-kind="${kind}"]`);
    if (back) focusElement(back);
    else {
      const nav = $(".game-nav-item.active");
      if (nav) focusElement(nav);
    }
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
    lastDrawReturn = '[data-action="shop-ten"]';
    renderAll();
    startDrawSequence(results, POOLS.main);
  }

  function claimDaily() {
    if (!canDaily()) {
      toast("今日补给已经领取");
      return;
    }
    state.lastDaily = dayKey();
    state.wish += DAILY_WISH;
    save();
    renderAll();
    toast(`每日补给：+${DAILY_WISH} 许愿结晶`);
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
    lastDrawReturn = UI.tab === "draw" ? "#wish-orb" : UI.tab === "shop" ? '[data-action="shop-ten"]' : ".game-nav-item.active";
    renderAll();
    startDrawSequence(results, pool);
  }

  function stampForFile(ts = Date.now()) {
    const d = new Date(ts);
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}${String(d.getSeconds()).padStart(2, "0")}`;
  }
  function downloadJSON(data, prefix) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${prefix}-${stampForFile()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function exportText() {
    const text = JSON.stringify(state, null, 2);
    const box = $("#save-box");
    if (box) box.value = text;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast("当前存档 JSON 已复制到剪贴板")).catch(() => {
        if (box) { box.focus(); box.select(); }
        toast("复制失败，已选中文本，请手动复制");
      });
    } else {
      if (box) { box.focus(); box.select(); }
      toast("已生成导出文本，请手动复制");
    }
  }

  function downloadSave() {
    downloadJSON(state, "fantasy-cat-gacha");
    toast("当前存档已下载");
  }

  function downloadCurrentBackup() {
    downloadJSON(state, "fantasy-cat-gacha-backup");
    toast("当前存档备份已下载");
  }

  function downloadBackup() {
    const backup = readBackup();
    if (!backup) {
      toast("没有可下载的备份");
      return;
    }
    downloadJSON(backup.state, "fantasy-cat-gacha-backup-stored");
    toast("备份已下载");
  }

  function compareRow(label, current, next) {
    return `<tr><td>${esc(label)}</td><td>${esc(String(current))}</td><td>${esc(String(next))}</td></tr>`;
  }

  function compareTable(current, next) {
    const daily = (value) => value || "未领取";
    return `<table class="import-compare">
      <thead><tr><th scope="col">项目</th><th scope="col">当前</th><th scope="col">导入后</th></tr></thead>
      <tbody>
        ${compareRow("许愿结晶", current.wish, next.wish)}
        ${compareRow("晨之水晶", current.morning, next.morning)}
        ${compareRow("已解锁图鉴", current.owned, next.owned)}
        ${compareRow("累计抽卡", current.totalDraws, next.totalDraws)}
        ${compareRow("主池 SR 保底进度", `${current.pityMain}/${PITY_LIMIT}`, `${next.pityMain}/${PITY_LIMIT}`)}
        ${compareRow("上次领取每日", daily(current.lastDaily), daily(next.lastDaily))}
      </tbody>
    </table>`;
  }

  function importPreviewHTML(pending) {
    const current = summarizeState(state);
    const warnings = pending.warnings.length
      ? `<div class="import-warnings"><b>校验提示（${pending.warnings.length}）</b><ul>${pending.warnings.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></div>`
      : '<p class="field-hint import-ok">校验通过：未发现越界或未知字段。</p>';
    return `
      <button type="button" class="modal-close" data-action="close-modal" aria-label="关闭导入预览">×</button>
      <h3 id="modal-title">导入预览</h3>
      <p class="section-sub">确认后将先自动备份当前存档，再覆盖当前记录；导入后仍可在存档页恢复备份。</p>
      ${compareTable(current, pending.summary)}
      ${warnings}
      <p class="field-hint">仅接受已知字段；许愿结晶/晨之水晶上限 ${MAX_CURRENCY}，SR 保底进度范围 0–${MAX_PITY}；未知图鉴键与字段会被忽略。</p>
      <div class="save-actions modal-actions">
        <button type="button" class="btn btn-danger btn-sm" data-action="confirm-import">确认覆盖导入</button>
        <button type="button" class="btn btn-sm" data-action="download-current">下载当前存档备份</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="close-modal">取消</button>
      </div>`;
  }

  function importSave() {
    const box = $("#save-box");
    if (!box) return;
    const raw = box.value.trim();
    if (!raw) {
      setImportError("导入失败：请先粘贴存档 JSON，或点击“复制 JSON”生成当前存档。");
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      setImportError("导入失败：JSON 格式不正确，请检查是否完整复制。");
      return;
    }
    if (!isPlainObject(parsed)) {
      setImportError("导入失败：内容不是存档对象（应为 JSON 对象）。");
      return;
    }
    const result = normalizeStateDetailed(parsed);
    if (!result.recognized) {
      setImportError("导入失败：未找到可识别的存档字段（如 wish、morning、owned）。");
      return;
    }
    setImportError("");
    pendingImport = { state: result.state, warnings: result.warnings, summary: summarizeState(result.state) };
    openModal(importPreviewHTML(pendingImport), { initialFocus: '.modal-actions [data-action="close-modal"]', returnSelector: '[data-action="import"]' });
  }

  function confirmImport() {
    const pending = pendingImport;
    if (!pending) {
      modalClose();
      return;
    }
    if (!writeBackup(state)) {
      toast("导入失败：无法写入导入前备份，已取消覆盖");
      return;
    }
    state = pending.state;
    importError = "";
    save();
    renderAll();
    modalClose();
    toast("存档已导入，原存档已自动备份");
  }

  function restoreBackup() {
    const backup = readBackup();
    if (!backup) {
      toast("没有可恢复的备份");
      return;
    }
    openModal(`
      <button type="button" class="modal-close" data-action="close-modal" aria-label="关闭恢复备份">×</button>
      <h3 id="modal-title">恢复备份</h3>
      <p class="section-sub">将用 ${esc(formatDateTime(backup.savedAt))} 的备份替换当前存档；当前存档会另存为新的备份。</p>
      ${compareTable(summarizeState(state), backup.summary)}
      <div class="save-actions modal-actions">
        <button type="button" class="btn btn-danger btn-sm" data-action="confirm-restore-backup">确认恢复</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="close-modal">取消</button>
      </div>`, { initialFocus: '.modal-actions [data-action="close-modal"]', returnSelector: '[data-action="restore-backup"]' });
  }

  function confirmRestoreBackup() {
    const backup = readBackup();
    if (!backup) {
      modalClose();
      toast("没有可恢复的备份");
      return;
    }
    const ok = writeBackup(state);
    state = backup.state;
    importError = "";
    save();
    renderAll();
    modalClose();
    toast(ok ? "已恢复备份（当前存档已另存为新的备份）" : "已恢复备份（当前存档未能另存）");
  }

  function clearSave() {
    openModal(`
      <button type="button" class="modal-close" data-action="close-modal" aria-label="关闭清空确认">×</button>
      <h3 id="modal-title">清空存档</h3>
      <p>许愿结晶、晨之水晶和图鉴记录都会重置，且无法撤销。覆盖前备份不会被清除；如需保留当前记录请先下载 JSON。</p>
      <div class="save-actions modal-actions">
        <button type="button" class="btn btn-danger btn-sm" data-action="confirm-clear">确认清空</button>
        <button type="button" class="btn btn-sm" data-action="close-modal">取消</button>
      </div>`, { initialFocus: '.modal-actions [data-action="close-modal"]' });
  }

  function confirmClear() {
    state = freshState();
    importError = "";
    save();
    renderAll();
    modalClose();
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
      const cost = n === "10" ? TEN_COST : SINGLE_COST;
      const orb = document.getElementById("wish-orb");
      if (orb) {
        orb.dataset.count = n;
        orb.disabled = state.wish < cost;
        const badge = orb.querySelector(".orb-count");
        if (badge) badge.textContent = "×" + n;
        orb.setAttribute("aria-label", `${n === "10" ? "十连" : "单抽"}许愿，消耗 ${cost} 许愿结晶`);
      }
      document.querySelectorAll("[data-action='set-count']").forEach((node) => {
        const on = node.dataset.count === n;
        node.classList.toggle("on", on);
        node.setAttribute("aria-pressed", on ? "true" : "false");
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
    if (action === "download-current") {
      downloadCurrentBackup();
      return;
    }
    if (action === "download-backup") {
      downloadBackup();
      return;
    }
    if (action === "restore-backup") {
      restoreBackup();
      return;
    }
    if (action === "confirm-import") {
      confirmImport();
      return;
    }
    if (action === "confirm-restore-backup") {
      confirmRestoreBackup();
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
    const top = overlayStack[overlayStack.length - 1];
    if (!top) return;
    if (event.key === "Escape") {
      event.preventDefault();
      if (top.kind === "modal") modalClose();
      else if (typeof top.onClose === "function") top.onClose();
      return;
    }
    if (event.key === "Tab") trapTab(event, top);
  });

  document.body.dataset.screen = UI.tab;
  loadStoredState().then(({ state: loaded, notice }) => {
    state = loaded;
    save();
    renderAll();
    updateSaveStatus();
    if (notice) toast(notice);
  });
})();
