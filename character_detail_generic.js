(() => {
  const CODEX = window.CODEX || [];
  const EXTRA = window.CHAR_EXTRA || {};
  const ASSETS = window.CHARACTER_ASSETS || {};
  const GROWTH = window.CHARACTER_GROWTH || {};
  // Voice data (data/characters_voice.js) is lazy-loaded when the 语音 tab opens.
  const VOICE_SRC = 'data/characters_voice.js?v=21&r=1.12.2';
  let voiceRequest = null;
  const query = new URLSearchParams(location.search);
  const id = Number(query.get('id') || 10001);
  const c = CODEX.find((item) => item.id === id) || CODEX[0];
  if (!c) { document.body.innerHTML = ''; return; }
  if (c.hidden && query.get('includeHidden') !== '1') {
    document.title = '未实装角色 · 幻想之都的黑猫';
    document.body.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f7efe2;color:#2f4c3d;font:16px/1.8 Microsoft YaHei,serif;text-align:center"><div><h1 style="font-size:28px;margin:0 0 10px">尚未实装</h1><p style="margin:0 0 18px;color:#8a7960">该角色目前未实装，图鉴暂不展示。</p><a href="index.html" style="color:#8f6b70">← 返回角色图鉴</a></div></div>';
    return;
  }
  const x = EXTRA[String(c.id)] || {};
  const asset = ASSETS[String(c.id)] || { skins: [] };
  const skins = asset.skins.length ? asset.skins : [{ index: 0, name: c.name, desc: '', avatar: '', bust: '', art: '' }];
  const battle = x.battle || {};
  const isOmega = Number(c.id) === 10035;
  let mode = 'full';
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fallbackIcon = 'img/icon/' + c.id + '.webp';
  const setImg = (el, path) => {
    if (!el) return;
    el.onerror = () => {
      el.onerror = null;
      if (el.src.indexOf('/img/icon/') < 0) el.src = fallbackIcon;
      else { el.removeAttribute('src'); el.style.visibility = 'hidden'; }
    };
    el.style.visibility = '';
    el.src = path || fallbackIcon;
  };
  const elementIcon = (name) => ({ '王剑': 'Spade', '圣杯': 'Heart', '权杖': 'Club', '星穹': 'Diamond', '高塔': 'Joker', '愚者': 'Clown' }[name] || 'None');
  const jobIcon = (name) => ({ '勇者': 'Warrior', '战士': 'Fighter', '干扰': 'Saboteur', '游侠': 'Ranger', '疗愈': 'Healer', '界外': 'Outsider' }[name] || 'None');
  const rank = Math.max(1, Math.min(4, Number(c.rarityRank) || 1));
  const rarityIcon = 'img/rarity/T_Avatar_Rarity_' + rank + '.webp';
  document.title = c.name + ' · 角色图鉴 · 幻想之都的黑猫';

  // Header
  setImg($('#heroPortrait'), skins[0].avatar || asset.icon, c.name);
  $('#heroId').textContent = 'ID · ' + c.id;
  $('#heroName').textContent = c.name;
  const tags = [
    '<span class="tag rare">' + esc(c.rarity) + '</span>',
    '<span class="tag" title="属性：' + esc(c.element) + '"><img src="img/element/T_Icon_Elemental_' + elementIcon(c.element) + '_' + rank + '.webp" alt="">' + esc(c.element) + '</span>',
    '<span class="tag" title="职业：' + esc(c.job) + '"><img src="img/job/T_Icon_Job_' + jobIcon(c.job) + '_' + rank + '.webp" alt="">' + esc(c.job) + '</span>'
  ];
  if (c.race) tags.push('<span class="tag">' + esc(c.race) + '</span>');
  if (c.hidden) tags.push('<span class="status-badge off">未实装</span>');
  $('#heroTags').innerHTML = tags.join('');
  const badge = $('#rarityBadge'); badge.onerror = () => { badge.style.display = 'none'; }; badge.src = rarityIcon; badge.alt = c.rarity;
  $('#heroFacts').innerHTML = [
    c.height ? '<span><em>身高</em><b>' + esc(c.height) + '</b></span>' : '',
    c.birthday ? '<span><em>生日</em><b>' + esc(c.birthday) + '</b></span>' : '',
    c.constellation ? '<span><em>星座</em><b>' + esc(c.constellation) + '</b></span>' : ''
  ].join('');
  $('#roleline').innerHTML = [
    ['属性', c.element], ['职业', c.job], ['种族', c.race], ['武器', battle.weaponName], ['距离', battle.combatDistanceName]
  ].filter(([, v]) => v).map(([k, v]) => '<span>' + esc(k) + '<b>' + esc(v) + '</b></span>').join('');
  $('#sideName').textContent = c.name + ' · ' + c.id;
  const city = x.city || '', home = x.homeCity || '';
  $('#sideMeta').textContent = city && home && city !== home ? '城市：' + city + ' / ' + home : (city || home) ? '城市：' + (city || home) : '城市：—';
  $('#stageId').textContent = 'ID · ' + c.id;
  $('#stageName').textContent = c.name;
  $('#stageMeta').textContent = [c.rarity, c.element, c.job].filter(Boolean).join(' · ');
  $('#sealRarity').textContent = c.rarity;
  $('#sealElement').textContent = c.element || '';

  // Stats
  const growth = GROWTH[String(c.id)] || null;
  const starScale = growth && Array.isArray(growth.StarLevel_f) ? growth.StarLevel_f : [1.25, 1.4, 1.6, 1.85, 2.15, 2.5];
  const rawStats = growth ? {
    hp: growth.Hp, hpGrow: growth.Hp_f, atk: growth.Atk, atkGrow: growth.Atk_f,
    def: growth.Def, defGrow: growth.Def_f, mind: growth.Mind, mindGrow: growth.Mind_f,
    crit: growth.CrtChance, critGrow: growth.CrtChance_f,
    critDmg: growth.CrtRatio, critDmgGrow: growth.CrtRatio_f,
    spd: growth.Spd, spdGrow: growth.Spd_f, acc: growth.Accuracy
  } : c.stats;
  function roundEven(n) {
    const scaled = Math.round(n * 1000), whole = Math.trunc(scaled / 1000), frac = ((scaled % 1000) + 1000) % 1000;
    if (frac > 500 || (frac === 500 && Math.abs(whole % 2) === 1)) return whole + 1;
    return whole;
  }
  function grownInt(base, grow, steps) { return (base || 0) + roundEven((grow || 0) * steps); }
  function atLevel(stats, level, star) {
    const steps = Math.max(0, level - 1), ss = Number(starScale[star] || 1);
    return {
      hp: roundEven(grownInt(stats.hp, stats.hpGrow, steps) * ss),
      atk: roundEven(grownInt(stats.atk, stats.atkGrow, steps) * ss),
      def: roundEven(grownInt(stats.def, stats.defGrow, steps) * ss),
      mind: roundEven(grownInt(stats.mind, stats.mindGrow, steps) * ss),
      crit: Math.round(((stats.crit || 0) + (stats.critGrow || 0) * steps) * 1000) / 10,
      critDmg: Math.round(((stats.critDmg || 1.5) + (stats.critDmgGrow || 0) * steps) * 1000) / 10,
      spd: grownInt(stats.spd, stats.spdGrow, steps),
      acc: stats.acc
    };
  }
  const baseRows = [
    ['hp', '生命'], ['atk', '攻击'], ['def', '防御'], ['mind', '精神'],
    ['crit', '暴击'], ['critDmg', '暴伤'], ['spd', '速度'], ['acc', '精准']
  ];
  const fmt = (key, v) => (key === 'crit' || key === 'critDmg') ? (Math.round(v * 10) / 10) + '%' : String(v);
  // 0★ Lv.1 values (in-game screenshot verification 2026-12-25: no rarity add-on).
  const initial = atLevel(rawStats, 1, 0);
  $('#baseStats').innerHTML = baseRows.map(([key, label]) => {
    const value = initial[key] == null ? '—' : fmt(key, initial[key]);
    return '<div class="stat"><em>' + label + '</em><b>' + value + '</b></div>';
  }).join('');
  $('#currentStats').innerHTML = [['hp', '生命'], ['atk', '攻击'], ['def', '防御'], ['mind', '精神'], ['crit', '暴击'], ['spd', '速度']]
    .map(([key, label]) => '<div class="stat"><em>' + label + '</em><b data-stat="' + key + '">—</b></div>').join('');
  let level = 80, star = 0;
  function paintStats() {
    $('#panel-tag').textContent = 'Lv.' + level + ' · ' + star + '★';
    const v = atLevel(rawStats, level, star);
    document.querySelectorAll('[data-stat]').forEach((el) => { el.textContent = fmt(el.dataset.stat, v[el.dataset.stat]); });
  }
  $('#lv').addEventListener('input', (e) => { level = Math.min(80, Math.max(1, Number(e.target.value) || 1)); $('#lv-range').value = level; paintStats(); });
  $('#lv-range').addEventListener('input', (e) => { level = Number(e.target.value); $('#lv').value = level; paintStats(); });
  $('#starBtns').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-star]'); if (!b) return;
    star = Number(b.dataset.star);
    $('#starBtns').querySelectorAll('button').forEach((x) => {
      const on = x === b;
      x.classList.toggle('on', on);
      x.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    paintStats();
  });
  paintStats();

  // Skills
  const skillsState = (c.skills || []).map(() => 4);
  function descAt(skill, idx) {
    let html = esc(skill.desc || '');
    (skill.levels || []).forEach((group, i) => {
      const value = Array.isArray(group) ? (group[idx] != null ? group[idx] : group[group.length - 1]) : group;
      if (value != null) html = html.replaceAll('{$T' + (i + 1) + '}', '<b>' + esc(value) + '</b>');
    });
    return html.replace(/\{\$T\d+\}/g, '');
  }
  function renderSkills() {
    const host = $('#skills');
    if (!c.skills || !c.skills.length) { host.innerHTML = ''; return; }
    host.innerHTML = c.skills.map((sk, i) => {
      const icon = (x.skillIcons || {})[sk.slot] || '';
      const hasLevels = (sk.levels || []).length > 0;
      const iconHtml = icon ? '<img src="' + esc(icon) + '" alt="" onerror="this.remove()">' : '<span class="skill-icon-fallback"></span>';
      return '<div class="skill' + (hasLevels ? '' : ' empty-levels') + '" data-skill-index="' + i + '">' + iconHtml + '<div><h4>' + esc(sk.name) + ' <span>' + esc(sk.slot) + '</span></h4><p class="skill-desc">' + descAt(sk, hasLevels ? skillsState[i] : 0) + '</p></div>' + (hasLevels ? '<div class="skill-ctl"><button data-skill="' + i + '" data-dir="-1">−</button><span class="lv">Lv.' + (skillsState[i] + 1) + '</span><button data-skill="' + i + '" data-dir="1">+</button></div>' : '') + '</div>';
    }).join('');
    host.querySelectorAll('.skill-ctl button').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.skill), dir = Number(b.dataset.dir);
      skillsState[i] = Math.max(0, Math.min(4, skillsState[i] + dir));
      const card = host.querySelector('[data-skill-index="' + i + '"]');
      card.querySelector('.skill-desc').innerHTML = descAt(c.skills[i], skillsState[i]);
      card.querySelector('.lv').textContent = 'Lv.' + (skillsState[i] + 1);
    }));
  }
  renderSkills();

  // Weapon / range / profile
  $('#weaponName').textContent = battle.weaponName || '—';
  $('#weaponDesc').textContent = battle.weaponDesc || '—';
  $('#combatRange').textContent = battle.combatDistanceName || '—';
  $('#atp').textContent = battle.atpPriority != null ? battle.atpPriority : '—';
  $('#profileText').innerHTML = (c.bio || '').split(/\n/).map((p) => p ? '<p>' + esc(p) + '</p>' : '').join('');

  // Skins
  let skinIndex = 0;
  const dots = $('#skinDots');
  dots.innerHTML = skins.map((s, i) => '<button data-skin="' + i + '" class="' + (i === 0 ? 'on' : '') + '"></button>').join('');
  $('#stageSkinSwitch').innerHTML = skins.map((s, i) => '<button data-stage-skin="' + i + '" class="' + (i === 0 ? 'on' : '') + '">皮肤 ' + (i + 1) + '</button>').join('');
  function skinTag(s, i) {
    const src = (x.skins || [])[i] || {};
    if (src.unlockMethod === 0) return '初始';
    if (src.unlockMethod === 1) return '突破 ' + (src.unlockParam || '');
    return '皮肤 ' + (i + 1);
  }
  function selectSkin(i) {
    skinIndex = (i + skins.length) % skins.length;
    const s = skins[skinIndex];
    renderSkinPreview(s);
    $('#skinName').textContent = s.name || c.name;
    $('#skinTag').textContent = skinTag(s, skinIndex);
    $('#skinDesc').textContent = s.desc || '';
    dots.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.skin) === skinIndex));
    document.querySelectorAll('#stageSkinSwitch button').forEach((b) => b.classList.toggle('on', Number(b.dataset.stageSkin) === skinIndex));
    if (typeof renderStage === 'function') renderStage();
  }
  $('#skinPrev').addEventListener('click', () => selectSkin(skinIndex - 1));
  $('#skinNext').addEventListener('click', () => selectSkin(skinIndex + 1));
  dots.addEventListener('click', (e) => { const b = e.target.closest('button[data-skin]'); if (b) selectSkin(Number(b.dataset.skin)); });
  $('#stageSkinSwitch').addEventListener('click', (e) => { const b = e.target.closest('button[data-stage-skin]'); if (b) selectSkin(Number(b.dataset.stageSkin)); });
  // Initial stage is rendered after stage setup.

  // Voice (lazy): the 199KB voice table is only fetched when 语音 is opened.
  const voiceHost = $('#voiceList');
  function renderVoice() {
    if (!voiceHost) return;
    const voice = window.CHARACTER_VOICE || {};
    const raw = voice[String(c.id)] || [];
    const seen = new Set();
    const rows = raw.filter((r) => { const key = r.scene + '|' + r.text + '|' + (r.voice || ''); if (seen.has(key)) return false; seen.add(key); return true; });
    const groups = new Map();
    rows.forEach((r) => { if (!groups.has(r.scene)) groups.set(r.scene, []); groups.get(r.scene).push(r); });
    voiceHost.innerHTML = groups.size ? [...groups.entries()].map(([scene, list]) =>
      '<div class="voice-group"><h4>' + esc(scene) + '</h4>' + list.map((r) => '<div class="voice-line"><span class="txt">' + esc(r.text) + '</span>' + (r.audio ? '<button type="button" class="voice-play" data-audio="' + esc(r.audio) + '" title="播放" aria-label="播放">▶</button>' : '') + '</div>').join('') + '</div>'
    ).join('') : '<p class="empty">该角色暂无语音资料。</p>';
  }
  function ensureVoice() {
    if (!voiceHost) return;
    if (window.CHARACTER_VOICE) { renderVoice(); return; }
    if (!voiceRequest) {
      voiceHost.innerHTML = '<p class="empty">语音资料加载中…</p>';
      voiceRequest = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = VOICE_SRC;
        s.async = true;
        s.onload = () => { voiceRequest = null; resolve(); };
        s.onerror = () => { voiceRequest = null; reject(new Error('voice load failed')); };
        document.head.appendChild(s);
      });
    }
    voiceRequest.then(renderVoice).catch(() => {
      if (voiceHost) voiceHost.innerHTML = '<p class="empty">语音资料加载失败，请检查网络后重试。</p>';
    });
  }

  // Tabs: ARIA tablist/tab/tabpanel + roving tabindex + arrow keys.
  const navButtons = [...document.querySelectorAll('.nav button[data-tab]')];
  const panelEls = [...document.querySelectorAll('.panel')];
  const tabNames = navButtons.map((b) => b.dataset.tab);
  function activateTab(name, opts) {
    if (!tabNames.includes(name)) return;
    const focus = !!(opts && opts.focus);
    const syncUrl = !!(opts && opts.url);
    navButtons.forEach((b) => {
      const on = b.dataset.tab === name;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    panelEls.forEach((p) => { p.hidden = p.id !== 'panel-' + name; });
    if (name === 'voice') ensureVoice();
    if (syncUrl && history.replaceState) {
      const url = new URL(location.href);
      if (name === 'info') url.searchParams.delete('tab'); else url.searchParams.set('tab', name);
      history.replaceState(null, '', url);
    }
  }
  navButtons.forEach((b, i) => {
    b.addEventListener('click', () => activateTab(b.dataset.tab, { url: true }));
    b.addEventListener('keydown', (e) => {
      let next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % navButtons.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + navButtons.length) % navButtons.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = navButtons.length - 1;
      if (next == null) return;
      e.preventDefault();
      activateTab(navButtons[next].dataset.tab, { focus: true, url: true });
    });
  });
  const requestedTab = query.get('tab');
  activateTab(tabNames.includes(requestedTab) ? requestedTab : 'info');

  function fitShowroom() {
    const stage = document.querySelector('.stage');
    const room = document.getElementById('showroom');
    if (!stage || !room) return;
    const s = Math.max(stage.clientWidth / 1080, stage.clientHeight / 2340);
    const x = (stage.clientWidth - 1080 * s) / 2;
    const y = (stage.clientHeight - 2340 * s) / 2;
    room.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
  }
  fitShowroom();
  window.addEventListener('resize', fitShowroom);
  window.addEventListener('resize', () => {
    // Switch manual desktop/phone values at the same breakpoint as the
    // stylesheet.  The Q-version still uses its compact fit.
    if (fullPlayer) applyManualShowroomVars();
    if (currentMode === 'mini' && miniPlayer) scheduleStageNormalize(80);
  });
  requestAnimationFrame(fitShowroom);
  setTimeout(fitShowroom, 250);

  // Stage: every character/skin can use an extracted Spine full/mini model when available.
  let fullPlayer = null, fullBgPlayer = null, miniPlayer = null;
  let fullBgPlayers = [];
  let fullBase = '';
  let fullBgBase = '';
  let fullBgBases = [];
  let miniBase = '';
  let currentMode = 'full';
  const actionSelect = $('#actionSelect');
  const ACTION_LABELS = { idle:'待机', idle_01:'待机 2', idle_02:'待机 3', idle_03:'待机 4', move:'移动', move_02:'移动 2', run:'跑步', run_02:'跑步 2', attack:'普通攻击', hit:'受击', die:'倒下', die_02:'倒下 2', skill_01:'技能 1', skill_02:'技能 2', s_skill:'终结技', action_01:'动作 1', action_02:'动作 2', action_03:'动作 3' };
  const ONE_SHOT = new Set(['attack','hit','die','die_02','skill_01','skill_02','s_skill','action_01','action_02','action_03']);
  function disposePlayer(player) { try { if (player && typeof player.dispose === 'function') player.dispose(); } catch (e) {} }
  function canSpine() { return !!(window.spine && typeof window.spine.SpinePlayer === 'function'); }
  const SPINE_ROOT = 'assets/spine/models/';
  function spinePath(base) { return base && base.indexOf('assets/') === 0 ? base : SPINE_ROOT + base + '/' + base; }
  // The in-game SkeletonGraphic is always 640x1024 at spineRoot scale 1.2.
  // Its native camera spans this fixed skeleton-coordinate rectangle; it is
  // never fitted to the visible bounds of an individual model.  A 900x1950
  // native view at 1.2 maps exactly onto the 1080x2340 showroom canvas, so the
  // full stage can draw companions that extend outside the 640x1024 rect
  // without clipping them at the RectTransform edge.
  const FULL_STAGE_VIEW = {
    x: -450, y: -475, width: 900, height: 1950,
    padLeft: 0, padRight: 0, padTop: 0, padBottom: 0,
    transitionTime: 0, animations: {}
  };
  function fullStageViewport() { return Object.assign({}, FULL_STAGE_VIEW, { animations: {} }); }
  function manualFullLayout() {
    const row = (window.STAGE_MANUAL || {})[String(c.id)] || {};
    const phone = window.matchMedia('(max-width:900px)').matches;
    return (phone && row.fullMobile) || row.full || { scale: 1, x: 0, y: 0 };
  }
  function applyManualShowroomVars() {
    const room = document.getElementById('showroom');
    if (!room) return null;
    const cfg = manualFullLayout();
    const scale = Number(cfg.scale) > 0 ? Number(cfg.scale) : 1;
    room.style.setProperty('--stage-scale', String(scale));
    room.style.setProperty('--stage-x', Number(cfg.x || 0) + 'px');
    room.style.setProperty('--stage-y', Number(cfg.y || 0) + 'px');
    room.dataset.stageLayout = 'manual';
    window.__stageManual = {
      id: String(c.id), name: c.name, mode: 'full',
      source: 'data/stage_manual.js',
      breakpoint: window.matchMedia('(max-width:900px)').matches ? 'mobile' : 'desktop',
      scale, x: Number(cfg.x || 0), y: Number(cfg.y || 0),
      view: { x: FULL_STAGE_VIEW.x, y: FULL_STAGE_VIEW.y, width: FULL_STAGE_VIEW.width, height: FULL_STAGE_VIEW.height },
      gameFrame: { width: 640, height: 1024, scale: 1.2 }
    };
    return cfg;
  }
  function useFixedFullViewport(player) {
    if (!player || !player.config) return false;
    // All layers share the same skeleton origin in game.  Assigning the exact
    // same fixed camera to main + companion players preserves their alignment.
    player.config.viewport = Object.assign({}, player.config.viewport || {}, fullStageViewport());
    const name = firstAnimation(player);
    if (!name) return false;
    const anim = player.skeleton && player.skeleton.data && player.skeleton.data.findAnimation(name);
    if (anim && typeof player.setViewport === 'function') player.setViewport(anim);
    return true;
  }
  // Some showroom portraits composite separate companion skeletons
  // (*_BG / *_book / *_frame). Resolve all matches from the extracted list.
  function spineCompanionsFor(base) {
    if (!base) return [];
    const known = window.SPINE_BG_MODELS;
    const has = Array.isArray(known)
      ? (name) => known.indexOf(name) >= 0
      : () => false;
    const cands = [base + '_BG', base + '_bg', base + '_book', base + '_frame'];
    if (/_character$/i.test(base)) {
      const stem = base.replace(/_character$/i, '');
      cands.push(stem + '_bg', stem + '_BG', stem + '_book', stem + '_frame');
    }
    const out = [];
    const seen = new Set();
    for (const name of cands) {
      if (!has(name) || seen.has(name)) continue;
      seen.add(name);
      out.push(name);
    }
    return out;
  }
  function spineBgFor(base) {
    return spineCompanionsFor(base)[0] || '';
  }
  function applyModelSkin(player) {
    if (!player || !player.skeleton || !player.skeleton.data || player.__skinApplied) return;
    try {
      const data = player.skeleton.data;
      const skins = data.skins || [];
      if (!skins.length) { player.__skinApplied = true; return; }
      // default / hexie / normal are partial overlays on the same skeleton.
      // Picking only one (e.g. "normal") leaves setup slots that live solely in
      // another overlay empty. Merge every skin so no layer is dropped.
      const combined = new spine.Skin('wiki-combined');
      const order = ['default', 'hexie', 'normal'];
      const seen = new Set();
      for (const name of order) {
        const skin = data.findSkin(name);
        if (!skin) continue;
        combined.addSkin(skin);
        seen.add(name);
      }
      for (const skin of skins) {
        if (seen.has(skin.name)) continue;
        combined.addSkin(skin);
        seen.add(skin.name);
      }
      player.skeleton.setSkin(combined);
      player.skeleton.setSlotsToSetupPose();
      player.__skinApplied = true;
    } catch (e) {}
  }
  function restoreSkinAttachments(skeleton, wide = false) {
    try {
      const skin = skeleton && skeleton.skin;
      const attachments = skin && skin.attachments;
      if (!attachments) return;
      for (const key of Object.keys(attachments)) {
        const index = Number(key);
        const slot = skeleton.slots[index];
        if (!slot) continue;
        const names = attachments[key] || {};
        // Normal mode only restores the attachment that the slot is configured
        // to use. "wide" is a fallback for a few mini skeletons whose setup
        // slots are empty; it is only used after normal bounds calculation has
        // failed, so unrelated UI/effect sprites do not pollute every model.
        let name = slot.data && slot.data.attachmentName;
        if (wide && (!name || !names[name])) name = Object.keys(names)[0];
        if (!name || !names[name]) continue;
        const attachment = skin.getAttachment(index, name);
        if (attachment) slot.setAttachment(attachment);
      }
    } catch (e) {}
  }
  // A few mini skeletons only have valid bounds with the "wide" attachment
  // restore. Their bounds include effect slots, so the normal stage scale makes
  // the character overflow the phone stage. Let the shared pixel fit normalize
  // them together with every other model instead of applying a second scale.
  function refitWideMini(player) {
    if (player === miniPlayer) scheduleStageNormalize(0);
  }
  function validViewport(v) {
    return !!(v && Number.isFinite(v.x) && Number.isFinite(v.y) &&
      Number.isFinite(v.width) && Number.isFinite(v.height) && v.width > 0 && v.height > 0);
  }
  // SpinePlayer resets to setup pose before calculating animation bounds.
  // Some mini skeletons store all attachments in the skin and have no setup
  // attachments (e.g. SK_MiniAvatar_Chloe_01); without restoring the skin the
  // bounds become invalid and the player shows "Animation bounds are invalid".
  (function patchSpineViewport() {
    try {
      const proto = window.spine && window.spine.SpinePlayer && window.spine.SpinePlayer.prototype;
      const original = proto && proto.calculateAnimationViewport;
      if (!original || proto.__skinViewportPatched) return;
      proto.calculateAnimationViewport = function (animation, viewport) {
        const skeleton = this.skeleton;
        if (!skeleton) return original.call(this, animation, viewport);
        const originalShowError = this.showError;
        const attempt = (wide) => {
          const originalSetup = skeleton.setToSetupPose;
          skeleton.setToSetupPose = function () {
            originalSetup.call(this);
            restoreSkinAttachments(this, wide);
          };
          this.showError = function () {};
          try { return original.call(this, animation, viewport); }
          finally {
            skeleton.setToSetupPose = originalSetup;
            this.showError = originalShowError;
          }
        };
        let result = attempt(false);
        let usedWide = false;
        if (!validViewport(viewport)) {
          usedWide = true;
          result = attempt(true);
        }
        if (validViewport(viewport)) {
          this.error = false;
          if (usedWide) refitWideMini(this);
        } else if (typeof originalShowError === "function") {
          this.error = false;
          originalShowError.call(this, "Animation bounds are invalid: " + (animation && animation.name || ""));
        }
        return result;
      };
      proto.__skinViewportPatched = true;
    } catch (e) {}
  })();
  function playLoop(player) {
    if (!player || !player.skeleton || !player.skeleton.data) return false;
    applyModelSkin(player);
    const name = firstAnimation(player);
    if (!name) return false;
    try {
      player.setAnimation(name, true);
      if (typeof player.play === 'function') player.play();
      const track = player.animationState && player.animationState.getCurrent(0);
      if (track) track.loop = true;
      if (player === fullPlayer || fullBgPlayers.indexOf(player) >= 0) {
        useFixedFullViewport(player);
        scheduleCompanionViewportSync();
      } else if (player === miniPlayer) {
        scheduleStageNormalize(80);
      }
      return true;
    } catch (e) { return false; }
  }
  function waitAndLoop(player) {
    let tries = 0;
    const timer = setInterval(() => {
      if (playLoop(player)) { if (player === miniPlayer) setTimeout(buildActions, 100); clearInterval(timer); }
      else if (++tries > 60) clearInterval(timer);
    }, 250);
  }
  function firstAnimation(player) {
    try {
      const names = player.skeleton.data.animations.map((a) => a.name);
      return ['idle','Idle','idle_01','idle_02','idle_03','action_01','move','run'].find((n) => names.includes(n)) || names[0];
    } catch (e) { return null; }
  }
  // Main + *_BG companions share one world space in-game. Give every layer the
  // same fixed game camera rather than letting SpinePlayer auto-fit each one.
  function maybeSyncCompanionViewport(force) {
    if (!fullPlayer || !fullPlayer.config || !fullPlayer.skeleton) return false;
    const group = [fullPlayer, ...fullBgPlayers.filter((p) => p && p.skeleton)];
    const key = fullBase + '|' + fullBgBases.join('+');
    if (!force && fullPlayer.__viewportSynced === key) return true;
    // Fixed game-space camera for the main skeleton and every companion layer.
    // Do not union animation bounds here: that was the old automatic fit and
    // made the character scale/position drift away from the in-game prefab.
    group.forEach(useFixedFullViewport);
    fullPlayer.__viewportSynced = key;
    return true;
  }
  function scheduleCompanionViewportSync() {
    let tries = 0;
    const tick = () => {
      if (maybeSyncCompanionViewport(tries > 0)) return;
      if (++tries > 20) return;
      setTimeout(tick, 200);
    };
    setTimeout(tick, 50);
  }
  // Compact Q-version fit only. Full-body portraits above use the fixed game
  // camera plus the hand-authored table in data/stage_manual.js; this fallback
  // is retained for the separate Q showroom whose wrappers have different
  // native sizes. It is never invoked for a full-body character.
  const STAGE_FIT = {
    mini: { height: 0.46, width: 0.86, bottom: 0.80 },
  };
  const stageMeasureCanvas = document.createElement('canvas');
  let stageMeasureCtx = null;
  let stageFitTimer = 0;
  let stageFitToken = 0;
  let stageFitAttempts = 0;

  function measureStagePlayer(player) {
    try {
      const canvas = player && player.canvas;
      if (!canvas || !canvas.isConnected || !player.skeleton || !canvas.width || !canvas.height) return null;
      if (typeof player.drawFrame !== 'function') return null;
      // WebGL canvases are cleared after compositing. Draw and read in the same
      // task so we measure the actual visible pixels, not a blank framebuffer.
      player.drawFrame(false);
      const w = canvas.width, h = canvas.height;
      stageMeasureCanvas.width = w;
      stageMeasureCanvas.height = h;
      if (!stageMeasureCtx) stageMeasureCtx = stageMeasureCanvas.getContext('2d', { willReadFrequently: true });
      if (!stageMeasureCtx) return null;
      stageMeasureCtx.clearRect(0, 0, w, h);
      stageMeasureCtx.drawImage(canvas, 0, 0);
      const pixels = stageMeasureCtx.getImageData(0, 0, w, h).data;
      let minX = w, minY = h, maxX = -1, maxY = -1;
      const step = 2;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          if (pixels[(y * w + x) * 4 + 3] > 12) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < 0) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height || !canvas.clientWidth) return null;
      const sx = rect.width / w, sy = rect.height / h;
      return {
        left: rect.left + minX * sx,
        top: rect.top + minY * sy,
        right: rect.left + (maxX + 1 + step - 1) * sx,
        bottom: rect.top + (maxY + 1 + step - 1) * sy,
        baseLeft: rect.left,
        baseTop: rect.top,
        parentScale: rect.width / canvas.clientWidth,
      };
    } catch (e) { return null; }
  }

  function sampleStageGroup(layers) {
    const states = layers.map((player) => {
      const entry = player.animationState && player.animationState.getCurrent(0);
      return {
        player, entry, paused: player.paused,
        trackTime: entry ? entry.trackTime : 0,
        animationLast: entry ? entry.animationLast : -1,
        trackLast: entry ? entry.trackLast : -1,
        nextTrackLast: entry ? entry.nextTrackLast : -1,
      };
    });
    const frames = [];
    try {
      for (const s of states) if (s.entry) s.player.pause();
      // Sample a whole idle loop before choosing the shared box. Idle poses in
      // several skeletons swing hair/cape far to one side; fitting a single
      // frame would otherwise make the character visibly drift.
      const phaseCount = 12;
      for (let j = 0; j < phaseCount; j++) {
        for (const s of states) {
          if (!s.entry) continue;
          const duration = s.entry.animation && s.entry.animation.duration;
          s.entry.trackTime = duration ? duration * j / phaseCount : 0;
          s.entry.animationLast = -1;
          s.entry.trackLast = -1;
          s.entry.nextTrackLast = -1;
          s.player.animationState.update(0);
          s.player.animationState.apply(s.player.skeleton);
          s.player.skeleton.updateWorldTransform();
        }
        const boxes = layers.map(measureStagePlayer);
        if (boxes.some((b) => !b)) continue;
        const union = boxes.reduce((b, x) => ({
          left: Math.min(b.left, x.left), top: Math.min(b.top, x.top),
          right: Math.max(b.right, x.right), bottom: Math.max(b.bottom, x.bottom),
        }), { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
        frames.push({
          ...union,
          main: boxes[0],
          baseLeft: boxes[0].baseLeft, baseTop: boxes[0].baseTop,
          parentScale: boxes[0].parentScale,
        });
      }
    } finally {
      for (const s of states) {
        if (s.entry) {
          s.entry.trackTime = s.trackTime;
          s.entry.animationLast = s.animationLast;
          s.entry.trackLast = s.trackLast;
          s.entry.nextTrackLast = s.nextTrackLast;
          s.player.animationState.update(0);
          s.player.animationState.apply(s.player.skeleton);
          s.player.skeleton.updateWorldTransform();
        }
        s.player.paused = s.paused;
        if (s.entry && !s.paused) s.player.play();
      }
    }
    return frames;
  }

  function fitStageGroup(players, base, kind) {
    try {
      const layers = (players || []).filter(Boolean);
      if (!layers.length) return false;
      if (layers.some((p) => !p.canvas || !p.skeleton || !p.__skinApplied || !p.canvas.isConnected)) return false;
      const stage = document.querySelector('.stage');
      if (!stage) return false;
      const stageRect = stage.getBoundingClientRect();
      if (stageRect.width < 2 || stageRect.height < 2) return false;
      // Measure from an untransformed canvas so repeated fits/resizes do not
      // compound the previous transform.
      for (const p of layers) {
        p.canvas.style.transformOrigin = '0 0';
        p.canvas.style.transform = 'none';
      }
      const frames = sampleStageGroup(layers);
      if (!frames.length) return false;
      const meanOf = (list) => list.reduce((acc, f) => ({
        left: acc.left + f.left / list.length,
        top: acc.top + f.top / list.length,
        right: acc.right + f.right / list.length,
        bottom: acc.bottom + f.bottom / list.length,
      }), { left: 0, top: 0, right: 0, bottom: 0 });
      const mean = meanOf(frames);
      const mainFrames = frames.map((f) => f.main);
      const mainMean = meanOf(mainFrames);
      const unionWidth = mean.right - mean.left, unionHeight = mean.bottom - mean.top;
      const mainWidth = mainMean.right - mainMean.left, mainHeight = mainMean.bottom - mainMean.top;
      const mainWidthMax = Math.max(...mainFrames.map((f) => f.right - f.left));
      const mainHeightMax = Math.max(...mainFrames.map((f) => f.bottom - f.top));
      // A few showcase models add a huge ambient background/effect layer
      // around a small character. Fitting that union would make the main
      // character tiny, so switch to a character-focused box only when the
      // background dominates both dimensions (e.g. FoxGirl's snow scene).
      // Every layer still receives the same transform and keeps its world
      // alignment; only the secondary art may leave the frame.
      const mainFocused = mainWidth / unionWidth < 0.45 && mainHeight / unionHeight < 0.6;
      const fitFrames = mainFocused ? mainFrames : frames;
      const fitMean = mainFocused ? mainMean : mean;
      const fitWidth = fitMean.right - fitMean.left, fitHeight = fitMean.bottom - fitMean.top;
      // Fit against the largest silhouette in the loop so no pose is clipped;
      // bow toward the average center and bottom so the character does not
      // visibly bias to one side as hair/cape swings.
      const widthMax = Math.max(...fitFrames.map((f) => f.right - f.left));
      const heightMax = Math.max(...fitFrames.map((f) => f.bottom - f.top));
      const meanCenterX = (fitMean.left + fitMean.right) / 2;
      const cfg = STAGE_FIT[kind];
      if (!cfg || !(unionWidth > 0) || !(unionHeight > 0) || !(fitWidth > 0) || !(fitHeight > 0)) return false;
      const scale = Math.min((stageRect.height * cfg.height) / heightMax, (stageRect.width * cfg.width) / widthMax);
      if (!Number.isFinite(scale) || scale <= 0) return false;
      const primary = frames[0];
      const desiredCenter = stageRect.left + stageRect.width / 2;
      const desiredBottom = stageRect.top + stageRect.height * cfg.bottom;
      const translateX = (desiredCenter - primary.baseLeft - scale * (meanCenterX - primary.baseLeft)) / primary.parentScale;
      const translateY = (desiredBottom - primary.baseTop - scale * (fitMean.bottom - primary.baseTop)) / primary.parentScale;
      if (!Number.isFinite(translateX) || !Number.isFinite(translateY)) return false;
      const transform = 'translate(' + translateX.toFixed(3) + 'px,' + translateY.toFixed(3) + 'px) scale(' + scale.toFixed(5) + ')';
      for (const p of layers) {
        p.canvas.style.transformOrigin = '0 0';
        p.canvas.style.transform = transform;
        p.canvas.dataset.stageFit = kind;
      }
      window.__stageFit = window.__stageFit || {};
      window.__stageFit[kind] = {
        base, scale: Number(scale.toFixed(5)), transform,
        focus: mainFocused ? 'main' : 'composition',
        source: {
          width: Number(fitWidth.toFixed(1)), height: Number(fitHeight.toFixed(1)),
          widthMin: Number(Math.min(...fitFrames.map((f) => f.right - f.left)).toFixed(1)),
          widthMax: Number(widthMax.toFixed(1)),
          heightMin: Number(Math.min(...fitFrames.map((f) => f.bottom - f.top)).toFixed(1)),
          heightMax: Number(heightMax.toFixed(1)),
          frames: frames.length,
        },
        composition: {
          width: Number(unionWidth.toFixed(1)), height: Number(unionHeight.toFixed(1)),
        },
        main: {
          width: Number(mainWidth.toFixed(1)), height: Number(mainHeight.toFixed(1)),
          widthMax: Number(mainWidthMax.toFixed(1)), heightMax: Number(mainHeightMax.toFixed(1)),
          widthShare: Number((mainWidth / unionWidth).toFixed(3)),
          heightShare: Number((mainHeight / unionHeight).toFixed(3)),
        },
        target: { height: Number((stageRect.height * cfg.height).toFixed(1)), maxWidth: Number((stageRect.width * cfg.width).toFixed(1)), bottom: Number((stageRect.height * cfg.bottom).toFixed(1)) },
        layers: layers.length,
      };
      return true;
    } catch (e) { return false; }
  }

  function stageGroupReady(players, kind) {
    if (!players.length || players.some((p) => !p || !p.canvas || !p.skeleton || !p.__skinApplied || !p.canvas.isConnected)) return false;
    // Main + companion skeletons share one viewport. Wait for that sync before
    // measuring; otherwise the union would use mismatched world spaces.
    if (kind === 'full' && fullBgPlayers.length && !fullPlayer.__viewportSynced) return false;
    // Animation changes pass through a short zoom/pan transition. Measuring
    // during that transition captures a temporary frame and leaves the final
    // pose off-center (e.g. IcePrince / Aurora on phones).
    const now = performance.now();
    for (const p of players) {
      const transition = Number(p.config && p.config.viewport && p.config.viewport.transitionTime) || 0;
      if (transition && p.currentViewport && now - (p.viewportTransitionStart || 0) < transition * 1000) return false;
    }
    return true;
  }

  function normalizeStageNow(token) {
    if (token !== stageFitToken) return;
    let active = false, ready = false;
    if (currentMode === 'mini' && miniPlayer) {
      active = true;
      const group = [miniPlayer];
      ready = stageGroupReady(group, 'mini');
      if (ready) ready = fitStageGroup(group, miniBase, 'mini');
    }
    if (!active || !ready) {
      if (stageFitAttempts++ < 30) stageFitTimer = setTimeout(() => normalizeStageNow(token), 200);
      else stageFitAttempts = 0;
    } else {
      stageFitAttempts = 0;
    }
  }

  function scheduleStageNormalize(delay) {
    clearTimeout(stageFitTimer);
    stageFitAttempts = 0;
    const token = ++stageFitToken;
    stageFitTimer = setTimeout(() => normalizeStageNow(token), typeof delay === 'number' ? delay : 80);
  }

  function applyStageLayout(player, base, kind) {
    if (!player || !player.canvas) return;
    player.__stageBase = base;
    if (kind === 'mini') {
      scheduleStageNormalize(80);
      return;
    }
    // Full-body portraits use the explicit, per-character manual layout.  The
    // same native viewport and CSS variables are applied to every skeleton in
    // the composition (main + _BG/_book/_frame companions).
    applyManualShowroomVars();
    useFixedFullViewport(player);
  }
  function clearFullBg() {
    for (const p of fullBgPlayers) disposePlayer(p);
    fullBgPlayers = [];
    fullBgPlayer = null;
    fullBgBase = '';
    fullBgBases = [];
    const bg = $('#spine-full-bg');
    if (bg) { bg.innerHTML = ''; bg.hidden = true; }
    if (window.__charPlayers) {
      delete window.__charPlayers.fullBg;
      delete window.__charPlayers.fullBgs;
    }
    if (fullPlayer) fullPlayer.__viewportSynced = '';
  }
  function createFullBg(base) {
    const box = $('#spine-full-bg');
    if (!box) return false;
    const comps = spineCompanionsFor(base);
    if (!comps.length || !canSpine()) { clearFullBg(); return false; }
    if (fullBgBases.join('|') === comps.join('|') && fullBgPlayers.length === comps.length) {
      box.hidden = false;
      return true;
    }
    for (const p of fullBgPlayers) disposePlayer(p);
    fullBgPlayers = [];
    fullBgPlayer = null;
    fullBgBase = '';
    fullBgBases = [];
    box.innerHTML = '';
    try {
      comps.forEach((comp, idx) => {
        const id = 'spine-full-bg-' + idx;
        const host = document.createElement('div');
        host.id = id;
        host.className = 'spine-companion-layer';
        host.style.cssText = 'position:absolute;inset:0;';
        box.appendChild(host);
        const player = new window.spine.SpinePlayer(id, {
          skelUrl: spinePath(comp) + '.skel', atlasUrl: spinePath(comp) + '.atlas',
          showControls: false, premultipliedAlpha: false, backgroundColor: '#00000000',
          alpha: true, width: 1080, height: 2340,
          viewport: fullStageViewport()
        });
        applyStageLayout(player, base, 'full');
        fullBgPlayers.push(player);
        waitAndLoop(player);
      });
      fullBgBases = comps.slice();
      fullBgBase = comps[0];
      fullBgPlayer = fullBgPlayers[0] || null;
      box.hidden = false;
      window.__charPlayers = window.__charPlayers || {};
      window.__charPlayers.fullBg = fullBgPlayer;
      window.__charPlayers.fullBgs = fullBgPlayers.slice();
      return true;
    } catch (e) {
      console.warn('Spine full companions failed', comps, e);
      clearFullBg();
      return false;
    }
  }
  function createFull(base) {
    const box = $('#spine-full'); if (!box) return false;
    disposePlayer(fullPlayer); fullPlayer = null; box.innerHTML = '';
    if (!base || !canSpine()) { clearFullBg(); return false; }
    try {
      fullPlayer = new window.spine.SpinePlayer('spine-full', {
        skelUrl: spinePath(base) + '.skel', atlasUrl: spinePath(base) + '.atlas',
        showControls: false, premultipliedAlpha: false, backgroundColor: '#00000000',
        alpha: true, width: 1080, height: 2340,
        viewport: fullStageViewport()
      });
      fullBase = base;
      applyStageLayout(fullPlayer, base, 'full');
      window.__charPlayers = window.__charPlayers || {}; window.__charPlayers.full = fullPlayer;
      waitAndLoop(fullPlayer);
      createFullBg(base);
      return true;
    } catch (e) { console.warn('Spine full failed', base, e); fullPlayer = null; clearFullBg(); return false; }
  }
  function createMini(base) {
    const box = $('#spine-mini'); if (!box) return false;
    disposePlayer(miniPlayer); miniPlayer = null; box.innerHTML = '';
    if (!base || !canSpine()) return false;
    try {
      miniPlayer = new window.spine.SpinePlayer('spine-mini', {
        skelUrl: spinePath(base) + '.skel', atlasUrl: spinePath(base) + '.atlas',
        showControls: false, premultipliedAlpha: false, backgroundColor: '#00000000',
        alpha: true, width: 420, height: 560
      });
      miniPlayer.__stageBase = base;
      miniBase = base;
      applyStageLayout(miniPlayer, base, 'mini');
      window.__charPlayers = window.__charPlayers || {}; window.__charPlayers.mini = miniPlayer;
      waitAndLoop(miniPlayer);
      setTimeout(buildActions, 900);
      return true;
    } catch (e) { console.warn('Spine mini failed', base, e); miniPlayer = null; return false; }
  }
  function buildActions() {
    if (!miniPlayer || !miniPlayer.skeleton || !miniPlayer.skeleton.data) return;
    const names = miniPlayer.skeleton.data.animations.map((a) => a.name);
    const order = ['idle','idle_01','idle_02','idle_03','move','move_02','run','run_02','attack','hit','die','die_02','skill_01','skill_02','s_skill','action_01','action_02','action_03'];
    const sorted = [...order.filter((n) => names.includes(n)), ...names.filter((n) => !order.includes(n))];
    actionSelect.innerHTML = sorted.map((n) => '<option value="' + esc(n) + '">' + esc(ACTION_LABELS[n] || n) + '</option>').join('');
  }
  actionSelect.addEventListener('change', () => { if (!miniPlayer) return; miniPlayer.setAnimation(actionSelect.value, true); if (typeof miniPlayer.play === 'function') miniPlayer.play(); const track = miniPlayer.animationState && miniPlayer.animationState.getCurrent(0); if (track) track.loop = true; });
  $('#modeSwitch').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mode]'); if (!b) return;
    currentMode = b.dataset.mode; renderStage();
  });
  function renderStage() {
    const skin = skins[skinIndex] || {};
    const full = skin.spine || '';
    const mini = skin.mini || '';
    const hasFull = !!full && canSpine();
    const hasMini = !!mini && canSpine();
    if (currentMode === 'mini' && !hasMini) currentMode = 'full';
    if (!hasFull && hasMini) currentMode = 'mini';
    $('#modeSwitch').hidden = !hasMini;
    document.querySelectorAll('#modeSwitch button').forEach((b) => b.classList.toggle('on', b.dataset.mode === currentMode));
    document.querySelectorAll('#stageSkinSwitch button').forEach((b) => b.classList.toggle('on', Number(b.dataset.stageSkin) === skinIndex));
    const note = $('#staticNote');
    if (currentMode === 'mini' && hasMini) {
      if (miniBase !== mini || !miniPlayer) createMini(mini);
      $('#spine-mini').hidden = false;
      $('#spine-full').hidden = true; $('#spine-full-l2').hidden = true;
      clearFullBg();
      $('#charStatic').hidden = true; note.hidden = true;
      $('#actions').hidden = false;
      $('#stageLive').textContent = 'SPINE / Q版';
      setTimeout(buildActions, 900);
      return;
    }
    $('#actions').hidden = true;
    $('#spine-mini').hidden = true;
    if (hasFull) {
      if (fullBase !== full || !fullPlayer) createFull(full);
      else createFullBg(full);
      if (fullPlayer) {
        $('#spine-full').hidden = false; $('#spine-full-l2').hidden = true;
        if ($('#spine-full-bg')) $('#spine-full-bg').hidden = !fullBgPlayer;
        $('#charStatic').hidden = true; note.hidden = true;
        $('#stageLive').textContent = 'SPINE / LIVE 2D';
        return;
      }
    }
    $('#spine-full').hidden = true; $('#spine-full-l2').hidden = true;
    clearFullBg();
    $('#charStatic').hidden = true; note.hidden = false;
    const art = skin.art || skin.avatar || skin.bust;
    if (art) { note.hidden = true; $('#charStatic').hidden = false; setImg($('#charStatic'), art); $('#stageLive').textContent = 'STATIC'; }
    else { note.hidden = true; $('#stageLive').textContent = 'STATIC'; }
  }
  function cropSpineCanvas(canvas) {
    try {
      const w = canvas.width, h = canvas.height;
      const src = document.createElement('canvas');
      src.width = w; src.height = h;
      const sctx = src.getContext('2d');
      sctx.drawImage(canvas, 0, 0);
      const data = sctx.getImageData(0, 0, w, h).data;
      let minX = w, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          if (data[(y * w + x) * 4 + 3] > 8) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < 0) return src.toDataURL('image/png');
      const pad = 18;
      minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
      maxX = Math.min(w - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
      const cw = maxX - minX + 1, ch = maxY - minY + 1;
      const out = document.createElement('canvas');
      out.width = cw; out.height = ch;
      out.getContext('2d').drawImage(src, minX, minY, cw, ch, 0, 0, cw, ch);
      return out.toDataURL('image/png');
    } catch (e) { return canvas.toDataURL('image/png'); }
  }

  // Skin preview: a still frame captured from the full Spine/Live2D model,
  // not the character bust/avatar image.
  let skinPreviewPlayer = null;
  let skinPreviewBase = '';
  let skinPreviewToken = 0;
  const skinPreviewCache = new Map();
  const blankPreview = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="940"><rect width="100%" height="100%" fill="transparent"/></svg>');
  function disposeSkinPreview() {
    disposePlayer(skinPreviewPlayer);
    skinPreviewPlayer = null; skinPreviewBase = '';
    const box = $('#skinPreviewRender'); if (box) box.innerHTML = '';
  }
  function renderSkinPreview(skin) {
    const art = $('#skinArt'); if (!art) return;
    const token = ++skinPreviewToken;
    const base = skin.spine || '';
    if (!base || !canSpine()) {
      // No Spine for this skin: use the image fallback only when nothing else exists.
      setImg(art, skin.art || skin.avatar || skin.bust, c.name);
      return;
    }
    if (skinPreviewCache.has(base)) {
      art.onerror = null; art.src = skinPreviewCache.get(base); return;
    }
    // Do not paint the bust while the still is being captured.
    art.onerror = null; art.src = blankPreview;
    disposeSkinPreview();
    skinPreviewBase = base;
    try {
      skinPreviewPlayer = new window.spine.SpinePlayer('skinPreviewRender', {
        skelUrl: spinePath(base) + '.skel', atlasUrl: spinePath(base) + '.atlas',
        showControls: false, showLoading: false, premultipliedAlpha: false,
        backgroundColor: '#00000000', alpha: true, width: 640, height: 940
      });
    } catch (e) { console.warn('Skin preview player failed', base, e); setImg(art, skin.art || skin.avatar || skin.bust, c.name); return; }
    let tries = 0;
    const timer = setInterval(() => {
      if (token !== skinPreviewToken) { clearInterval(timer); return; }
      const player = skinPreviewPlayer;
      if (!player || !player.skeleton || !player.skeleton.data) { if (++tries > 50) clearInterval(timer); return; }
      applyModelSkin(player);
      const name = firstAnimation(player);
      if (name) player.setAnimation(name, true);
      if (typeof player.play === 'function') player.play();
      clearInterval(timer);
      setTimeout(() => {
        if (token !== skinPreviewToken) return;
        try {
          const canvas = document.querySelector('#skinPreviewRender canvas');
          if (canvas) {
            const url = cropSpineCanvas(canvas);
            skinPreviewCache.set(base, url);
            art.onerror = null; art.src = url;
          }
        } catch (e) { console.warn('Skin preview capture failed', base, e); setImg(art, skin.art || skin.avatar || skin.bust, c.name); }
        try { if (player && typeof player.pause === 'function') player.pause(); } catch (e) {}
      }, 420);
    }, 120);
  }

  selectSkin(0);

  // Character switcher
  (function initSwitch() {
    const modal = document.getElementById('switchModal');
    const list = document.getElementById('switchList');
    const search = document.getElementById('switchSearch');
    const trigger = document.getElementById('switchCharacter');
    if (!modal || !list) return;
    const visible = CODEX.filter((c) => !c.hidden);
    function setBackgroundInert(on) {
      [...document.body.children].forEach((el) => {
        if (el === modal) return;
        if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'LINK') return;
        el.inert = on;
      });
    }
    function focusables() {
      return [...modal.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')]
        .filter((el) => el.getClientRects().length);
    }
    function draw(q) {
      const word = String(q || '').trim().toLowerCase();
      const rows = visible.filter((c) => !word || `${c.name} ${c.element} ${c.job}`.toLowerCase().includes(word));
      list.innerHTML = rows.map((c) => {
        const a = (ASSETS[String(c.id)] || {}).icon || '';
        return '<button type="button" class="switch-card" data-id="' + c.id + '">' + (a ? '<img src="' + esc(a) + '" alt="" loading="lazy" decoding="async">' : '<span style="height:76px;display:block"></span>') + '<span>' + esc(c.name) + '</span></button>';
      }).join('');
      list.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => { location.href = 'character_detail.html?id=' + b.dataset.id; }));
    }
    function close(restoreFocus = true) {
      if (modal.hidden) return;
      modal.hidden = true;
      document.body.style.overflow = '';
      setBackgroundInert(false);
      if (restoreFocus && trigger) trigger.focus();
    }
    function open() {
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
      setBackgroundInert(true);
      draw(search.value);
      setTimeout(() => search.focus(), 30);
    }
    if (trigger) trigger.addEventListener('click', open);
    document.getElementById('switchClose').addEventListener('click', () => close(true));
    modal.addEventListener('click', (e) => { if (e.target === modal) close(true); });
    search.addEventListener('input', () => draw(search.value));
    document.addEventListener('keydown', (e) => {
      if (modal.hidden) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        close(true);
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  })();

  // Playable voice
  (function initVoicePlay() {
    const host = document.getElementById('voiceList');
    if (!host) return;
    host.addEventListener('click', (e) => {
      const b = e.target.closest('[data-audio]');
      if (!b) return;
      try { const audio = new Audio(b.dataset.audio); audio.play(); } catch (err) {}
    });
  })();
})();
