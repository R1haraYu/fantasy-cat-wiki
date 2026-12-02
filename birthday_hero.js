/* Homepage birthday/community carousel hero.
 *
 * Keeps the current birthday-window / giant-QQ-code design, but turns the two
 * states into a carousel:
 *   - today's birthday character slide(s), or the next upcoming birthday
 *   - the official QQ community QR slide
 * Clicking a birthday slide opens that character's detail page.
 */
(() => {
  "use strict";
  const SITE = "";
  const hero = document.getElementById("birthdayHero");
  const media = document.getElementById("heroMedia");
  const caption = document.getElementById("heroCaption");
  const chip = document.getElementById("heroChip");
  const dots = document.getElementById("heroDots");
  const WIKI_VERSION = "0.8.25";
  if (!hero || !media || !caption) return;

  const roster = (window.CODEX || []).filter((c) => !c.hidden);
  const assets = window.CHARACTER_ASSETS || {};
  const params = new URLSearchParams(location.search);
  const forced = params.get("date");
  const now = new Date();
  const today = forced || `${now.getMonth() + 1}月${now.getDate()}日`;
  const todayBirthdays = roster.filter((c) => String(c.birthday || "").trim() === today);

  const monthDay = (text) => {
    const match = /(\d{1,2})月(\d{1,2})日/.exec(String(text || ""));
    return match ? Number(match[1]) * 100 + Number(match[2]) : null;
  };
  const todayValue = monthDay(today) || Number(now.getMonth() + 1) * 100 + Number(now.getDate());
  const nextBirthday = roster
    .filter((c) => monthDay(c.birthday) != null)
    .sort((a, b) => {
      const da = (monthDay(a.birthday) - todayValue + 10000) % 10000;
      const db = (monthDay(b.birthday) - todayValue + 10000) % 10000;
      return da - db;
    })[0];

  const birthdayPeople = todayBirthdays.length ? todayBirthdays : (nextBirthday ? [nextBirthday] : []);
  const isNextBirthday = todayBirthdays.length === 0 && !!nextBirthday;

  function imageCandidates(c) {
    const asset = assets[String(c.id)] || {};
    const skin = (asset.skins || [])[0] || {};
    return [
      `img/bust/${c.id}.webp`,
      skin.bust,
      asset.icon,
      skin.avatar,
      `img/icon/${c.id}.webp`,
    ].filter(Boolean);
  }

  function setImage(candidates, alt) {
    media.innerHTML = "";
    if (!candidates.length) return;
    const img = new Image();
    img.alt = alt || "";
    img.loading = "eager";
    let index = 0;
    img.onerror = () => {
      index += 1;
      if (index < candidates.length) img.src = `${SITE}${candidates[index]}`;
    };
    img.src = `${SITE}${candidates[0]}`;
    img.classList.add("pv-hero-slide-in");
    media.appendChild(img);
  }

  function setCommunityImage() {
    media.innerHTML = "";
    const img = new Image();
    img.alt = "幻想之都的黑猫官方QQ群";
    img.loading = "eager";
    img.src = `${SITE}img/brand/qq_group.webp`;
    img.classList.add("pv-hero-slide-in");
    media.appendChild(img);
  }

  const slides = [];
  birthdayPeople.forEach((c) => slides.push({ type: "birthday", character: c }));
  slides.push({ type: "community" });

  let index = 0;
  let timer = null;

  function renderDots() {
    if (!dots) return;
    dots.innerHTML = slides.map((slide, i) =>
      `<button type="button" class="${i === index ? "on" : ""}" data-slide="${i}" aria-label="切换到第 ${i + 1} 张"></button>`
    ).join("");
  }

  function renderSlide(i) {
    index = (i + slides.length) % slides.length;
    const slide = slides[index];
    if (dots) {
      dots.querySelectorAll("button").forEach((dot) => dot.classList.toggle("on", Number(dot.dataset.slide) === index));
    }
    hero.classList.remove("is-birthday", "is-community", "pv-is-linked");
    hero.removeAttribute("data-character-id");
    hero.removeAttribute("role");
    hero.removeAttribute("tabindex");
    hero.style.cursor = "";

    if (slide.type === "community") {
      hero.classList.add("is-community");
      setCommunityImage();
      caption.innerHTML = `<small>OFFICIAL COMMUNITY</small><b>BUG反馈、建议、吹水 都可以来啊</b><span>官方QQ群 · 444215288</span>`;
      chip.textContent = `VERSION / ${WIKI_VERSION}`;
      return;
    }

    const c = slide.character;
    hero.classList.add("is-birthday", "pv-is-linked");
    hero.dataset.characterId = String(c.id);
    hero.setAttribute("role", "link");
    hero.setAttribute("tabindex", "0");
    hero.style.cursor = "pointer";
    setImage(imageCandidates(c), c.name);
    const dateText = String(c.birthday || "");
    caption.innerHTML = isNextBirthday
      ? `<small>NEXT BIRTHDAY</small><b>下一个生日是${c.name}。</b><span>${dateText} · 点击查看角色档案 →</span>`
      : `<small>TODAY'S BIRTHDAY</small><b>今日是${c.name}的生日。</b><span>生日快乐 · 点击查看角色档案 →</span>`;
    chip.textContent = isNextBirthday
      ? `NEXT / ${dateText}`
      : `BIRTHDAY ${todayBirthdays.length > 1 ? `${index + 1}/${todayBirthdays.length}` : ""}`.trim();
  }

  function play() {
    window.clearInterval(timer);
    if (slides.length > 1) timer = window.setInterval(() => renderSlide(index + 1), 5200);
  }

  hero.addEventListener("click", () => {
    const id = hero.getAttribute("data-character-id");
    if (id) location.href = `${SITE}character_detail.html?id=${id}`;
  });
  hero.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const id = hero.getAttribute("data-character-id");
    if (!id) return;
    event.preventDefault();
    location.href = `${SITE}character_detail.html?id=${id}`;
  });
  if (dots) {
    dots.addEventListener("click", (event) => {
      const dot = event.target.closest("[data-slide]");
      if (!dot) return;
      event.stopPropagation();
      renderSlide(Number(dot.dataset.slide));
      play();
    });
  }
  hero.addEventListener("mouseenter", () => window.clearInterval(timer));
  hero.addEventListener("mouseleave", play);

  renderDots();
  renderSlide(0);
  play();
})();

