const STORY = window.STORY || { dramas: [], databank: [] };
const app = document.getElementById("app");
const count = document.getElementById("count");

let dbCatalog = "";
let dbQuery = "";
dbQuery = new URLSearchParams(location.search).get("q") || "";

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

function dramaLines(d) {
  const pack = (window.DRAMA_LINES || {})[d.label];
  if (!pack || !pack.length) return "";
  const whoName = {"0":"旁白","choice":"选项","apad":"阿帕","ashstar":"燃星学者","ashstar_unk":"？？？","audience1":"气愤的观众","audience2":"观众A","audience3":"观众B","audience4":"观众C","audience5":"观众D","audience6":"不服气的观众","audience7":"看热闹的观众","aurora":"欧罗拉","aurora_unk":"？？？","austin":"奥斯汀","baker":"巴克尔","bird":"小鸟","black":"黑影","black02":"黑衣人","black03":"慌张的手下","bodyguard":"保镖","boy1":"小男孩","boy2":"“小烛台”","boy3":"“小斑鸠”","bulter":"管家","children":"孩子们","chloe_unk":"少女","cinderella1":"辛德瑞拉","cinderella1_girl":"少女","clay":"克莱","clay_unk":"富家青年","dawnstar_unk":"？？？","dead_001":"镇民","deeck":"富家青年","drublack":"？？？","drusilla":"杜苏菈","drusilla_unk":"少女","elle":"艾尔","elle_unk":"？？？","freya_unk":"？？？","girl":"女孩","girl1":"小女孩","girl2":"“小白鸽”","goat_unk":"？？？","grail_unk":"冷漠的男人","grandpa":"乔治","granite":"格兰尼特","granite_unk":"？？？","greven":"葛雷文","greven_unk":"学者模样的男人","guard01":"警卫A","guard02":"警卫B","hans":"汉斯","hans_unk":"镇民","hero":"希罗","hero_unk":"？？？","hero_unk1":"黑发女性","heroine1":"艾琳娜","heroine1_unk":"？？？","heroine?":"艾琳娜？","ifei":"艾菲","ikot_unk01":"年长的男人","lily":"莉莉","lily_unk":"少女","littlecin":"辛德瑞拉","littlecin_unk":"姐姐","littledru":"杜苏菈","littlefairy1":"克萝依","makeup":"女仆","man":"男人","melon":"梅洛茵","melon_unk":"？？？","member_001":"维登族男性","member_002":"护林队队员","member_003":"护林队侦查员","merchant_001":"镇民B","merchant_002":"店老板","messenger":"信使","mob":"男性","mob1":"男性A","mob10":"兴奋的青年","mob2":"男性B","mob3":"男性C","mob5":"混混A","mob6":"混混B","mob7":"年轻人","mob8":"热情的青年","mob9":"好奇的男人","ms":"妇人","nyar_memory":"少年","old":"老人","passenger1":"路人A","passenger2":"路人B","passenger3":"路人C","passenger4":"路人D","passenger5":"路人B","passenger6":"路人C","poet_unk":"？？？","ravens_unk":"？？？","seller":"可疑的生意人","seller2":"票贩","seller3":"可疑的男人","soldier_01":"神秘士兵","soldier_02":"神秘弓箭手","soldier_unk":"？？？","spy":"？？？","student1":"男学生","student2":"女学生","student3":"学生","unknown":"？？？","villagerM_001":"镇民A","villager_001":"镇民C","villager_006":"镇民A","voice":"尖锐的声音","waitress":"接待员","wolfgirl1":"琳赛","wolfgirl_memory":"琳赛","wolfgirl_unk":"？？？","woman01":"惊讶的妇人","young1":"年轻人A","young2":"年轻人B","youngdrusilla_unk":"少女"};
  return `<div class="stage-script">${pack.map((line) => {
    const who = whoName[String(line.who)] || line.who;
    return `<p><b>${esc(who)}</b> ${esc(line.text).replaceAll("\n", "<br>")}</p>`;
  }).join("")}</div>`;
}

function dramaEntry(d) {
  return `<details class="stage">
    <summary>
      <span class="stage-code">${esc(d.code || "剧情")}</span>
      <span class="stage-name">${esc(d.stage || "剧情回顾")}${esc(d.suffix)}</span>
      <span class="chips-inline">${d.type ? badge(d.type) : ""}${d.difficulty ? badge(d.difficulty) : ""}</span>
    </summary>
    <div class="stage-body"><p class="stage-desc">${esc(d.summary)}</p>${dramaLines(d)}</div>
  </details>`;
}

function dramaSection() {
  const types = [...new Set(STORY.dramas.map((d) => d.type))];
  return types.map((type) => {
    const list = STORY.dramas.filter((d) => d.type === type);
    const chapters = [...new Set(list.map((d) => d.chapter))].filter((c) => c);
    let html = `<h2 class="section-title">${esc(type === "其他" ? "其他剧情" : type + "剧情")}</h2>`;
    if (chapters.length) {
      chapters.forEach((ch) => {
        const group = list.filter((d) => d.chapter === ch);
        html += `<h3 class="story-chapter">第 ${ch} 章</h3><div class="stage-list">${group.map(dramaEntry).join("")}</div>`;
      });
      const rest = list.filter((d) => !d.chapter);
      if (rest.length) html += `<div class="stage-list">${rest.map(dramaEntry).join("")}</div>`;
    } else {
      html += `<div class="stage-list">${list.map(dramaEntry).join("")}</div>`;
    }
    return html;
  }).join("");
}

function dbEntry(e) {
  return `<details class="stage db-entry">
    <summary><span class="stage-name">${esc(e.title)}</span><span class="chips-inline">${e.areaName ? badge(e.areaName) : ""}${e.unlock ? badge(e.unlock) : ""}</span></summary>
    <div class="stage-body">
      <p class="stage-desc">${esc(e.desc)}</p>
      ${e.chapterName && !/^[A-Z0-9_]+$/.test(e.chapterName) ? `<p class="card-meta">${esc(e.chapterName)}</p>` : ""}
    </div>
  </details>`;
}

function databankSection() {
  const catalogs = [...new Set(STORY.databank.map((e) => e.catalogName))];
  const list = STORY.databank.filter((e) => e.desc && e.desc.trim()).filter((e) => {
    if (dbCatalog && e.catalogName !== dbCatalog) return false;
    if (!dbQuery.trim()) return true;
    return `${e.title}${e.desc}${e.areaName}`.includes(dbQuery.trim());
  });
  const groups = [...new Set(list.map((e) => e.catalogName))];
  return `<div class="toolbar" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)">
      <label>搜索资料<input id="db-q" value="${esc(dbQuery)}" placeholder="标题 / 内容" autocomplete="off"></label>
      <label>分类<select id="db-cat"><option value="">全部</option>${catalogs.map((c) => `<option value="${esc(c)}" ${c === dbCatalog ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
    </div>
    <div id="db-list">${groups.length ? groups.map((g) => {
      const entries = list.filter((e) => e.catalogName === g);
      const areas = [...new Set(entries.map((e) => e.areaName))];
      return `<h2 class="section-title">${esc(g)}</h2>` + areas.map((a) => `<h3 class="story-chapter">${esc(a || "其他")}</h3><div class="stage-list">${entries.filter((e) => e.areaName === a).map(dbEntry).join("")}</div>`).join("");
    }).join("") : `<p class="empty"></p>`}</div>`;
}

function render() {
  count.textContent = `${STORY.dramas.length} 段剧情 · ${STORY.databank.length} 条资料`;
  app.innerHTML = `
    <h1 class="page-title">剧情</h1>
    <p class="lead">主线、困难、支线、活动剧情的回顾，以及游戏内资料库（地理建筑 / 人物组织 / 冒险回顾 / 历史人文）。</p>
    ${dramaSection()}
    <h2 class="section-title">资料库</h2>
    ${databankSection()}`;
  const q = document.getElementById("db-q");
  const cat = document.getElementById("db-cat");
  const refresh = () => {
    dbQuery = q.value;
    dbCatalog = cat.value;
    const wrap = document.createElement("div");
    wrap.innerHTML = databankSection();
    const old = document.getElementById("db-list");
    old.replaceWith(wrap.querySelector("#db-list"));
    document.getElementById("db-q").addEventListener("input", onInput);
    document.getElementById("db-cat").addEventListener("change", onCat);
  };
  const onInput = (e) => { dbQuery = e.target.value; refresh(); };
  const onCat = (e) => { dbCatalog = e.target.value; refresh(); };
  q.addEventListener("input", onInput);
  cat.addEventListener("change", onCat);
}

render();
