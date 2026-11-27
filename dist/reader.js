const byId = id => document.getElementById(id);
const levels = [...document.querySelectorAll("[data-level]")];
let level = "B2";
try {
  if (localStorage.getItem("morgenbrief-level") === "C1") level = "C1";
} catch {}
let editionIndex = 0;
const openTranslations = new Map();

function element(tag, value = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = value;
  node.className = className;
  return node;
}

function annotate(target, sentence, highlight, title, className) {
  target.replaceChildren();
  const start = highlight ? sentence.indexOf(highlight) : -1;
  if (start < 0) {
    target.textContent = sentence;
    return;
  }
  const marked = element("span", highlight, className);
  if (title) marked.title = title;
  target.append(sentence.slice(0, start), marked, sentence.slice(start + highlight.length));
}

function renderLevel() {
  levels.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.level === level)));
  byId("levelHelp").textContent = level === "B2"
    ? "标出核心词汇，部分句子附有中文理解提示。"
    : "标出固定搭配和从句，部分句子附有进阶句法解析。";
  for (const block of byId("body").querySelectorAll("[data-sentence]")) {
    const [german, , , marks, b2Note, c1Note] = block.sentence;
    const [vocab, phrase, clause] = marks.split("|");
    const note = level === "B2" ? b2Note : c1Note;
    annotate(block.querySelector("[lang=de]"), german, level === "B2" ? vocab : clause || phrase, note, level === "C1" && clause ? "clause" : "marked");
    const detail = block.querySelector(".sentence-note");
    detail.textContent = note || "";
    detail.hidden = !note;
  }
  byId("studyLevel").textContent = level;
  byId("studyGrid").replaceChildren(...editions[editionIndex].study.map(([name, b2, c1]) => {
    const panel = element("section", "", "panel");
    const list = element("dl");
    for (const [word, explanation] of level === "B2" ? b2 : c1) {
      const title = element("dt", word);
      title.lang = "de";
      list.append(title, element("dd", explanation));
    }
    panel.append(element("h3", name), list);
    return panel;
  }));
  updateProgress();
}

function renderEdition() {
  const edition = editions[editionIndex];
  const date = new Date(edition.date + "T12:00:00Z");
  const localDate = new Intl.DateTimeFormat("zh-CN", {dateStyle:"full", timeZone:"Europe/Berlin"}).format(date);
  const count = edition.sections.reduce((total, section) => total + section[2].length, 0);
  byId("issue").textContent = "TAGESBRIEFING / 每日新闻";
  byId("title").textContent = edition.title;
  byId("subtitle").textContent = edition.subtitle;
  byId("metadata").replaceChildren(element("span", localDate), element("span", "·"), element("span", "约 5 分钟"), element("b", `约 ${count} 条新闻`));
  const body = byId("body");
  const contents = byId("contents");
  body.replaceChildren();
  contents.replaceChildren();

  edition.sections.forEach(([germanTitle, chineseTitle, sentences], sectionIndex) => {
    const chapter = element("section", "", "chapter");
    chapter.id = "chapter-" + sectionIndex;
    const title = element("h3");
    const germanHeading = element("strong", germanTitle);
    germanHeading.lang = "de";
    title.append(germanHeading, element("span", chineseTitle));
    chapter.append(title);
    const link = element("a", chineseTitle);
    link.href = "#" + chapter.id;
    contents.append(link);

    sentences.forEach((sentence, sentenceIndex) => {
      const id = `edition-${editionIndex}-${sectionIndex}-${sentenceIndex}`;
      const block = element("div");
      block.dataset.sentence = id;
      block.sentence = sentence;
      const line = element("p", "", "sentence");
      const german = element("span");
      german.lang = "de";
      const buttons = element("span", "", "toggles");
      line.append(german, buttons);
      block.append(line);
      const note = element("p", "", "sentence-note");

      for (const [code, lang, label, translation] of [
        ["EN", "en", "英语", sentence[1]], ["CN", "zh-CN", "中文", sentence[2]]
      ]) {
        const button = element("button", code, "toggle");
        const translated = element("p", "", "translation");
        translated.id = id + "-" + code;
        translated.lang = lang;
        translated.hidden = !openTranslations.get(translated.id);
        translated.append(element("b", code), translation);
        button.setAttribute("aria-label", `${label}翻译，第 ${sentenceIndex + 1} 句`);
        button.setAttribute("aria-controls", translated.id);
        button.setAttribute("aria-expanded", String(!translated.hidden));
        button.addEventListener("click", () => {
          translated.hidden = !translated.hidden;
          openTranslations.set(translated.id, !translated.hidden);
          button.setAttribute("aria-expanded", String(!translated.hidden));
          updateProgress();
        });
        buttons.append(button);
        block.append(translated);
      }
      block.append(note);
      chapter.append(block);
    });
    body.append(chapter);
  });
  byId("sources").replaceChildren(...edition.sources.map(([name, href]) => {
    const item = element("li");
    const link = element("a", name);
    link.href = href;
    item.append(link);
    return item;
  }));
  const isLast = editionIndex === editions.length - 1;
  byId("next").disabled = isLast;
  byId("nextEnd").hidden = isLast;
  byId("previous").hidden = editionIndex === 0;
  byId("editionStatus").textContent = isLast
    ? `第 ${editionIndex + 1} 篇，共 ${editions.length} 篇。本日简报已读至最后一篇。`
    : `第 ${editionIndex + 1} 篇，共 ${editions.length} 篇。`;
  renderLevel();
}

function updateProgress() {
  const article = byId("body").getBoundingClientRect();
  const percent = Math.round(Math.min(1, Math.max(0, -article.top / Math.max(1, article.height - innerHeight))) * 100);
  byId("progress").value = percent;
  byId("percent").textContent = percent + "%";
}

function changeEdition(index) {
  if (index < 0 || index >= editions.length) return;
  editionIndex = index;
  renderEdition();
  scrollTo({top:0, behavior:"instant"});
  history.replaceState(null, "", location.pathname + location.search);
  const title = byId("title");
  title.tabIndex = -1;
  title.focus({preventScroll:true});
}

levels.forEach(button => button.addEventListener("click", () => {
  level = button.dataset.level;
  try { localStorage.setItem("morgenbrief-level", level); } catch {}
  renderLevel();
}));
for (const id of ["next", "nextEnd"]) {
  byId(id).addEventListener("click", () => changeEdition(editionIndex + 1));
}
byId("previous").addEventListener("click", () => changeEdition(0));
addEventListener("scroll", updateProgress, {passive:true});
addEventListener("resize", updateProgress);
renderEdition();
