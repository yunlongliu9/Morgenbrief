import type { Annotation, EditionResponse, Level, Sentence, TranslationLanguage } from "../shared/edition.js";

function required<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing reader element: ${id}`);
  return node as T;
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, value = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = value;
  node.className = className;
  return node;
}

function annotate(target: HTMLElement, german: string, { highlight, kind, note }: Annotation) {
  const start = highlight ? german.indexOf(highlight) : -1;
  if (start < 0) {
    target.textContent = german;
    return;
  }
  const marked = element("span", highlight, kind === "clause" ? "clause" : "marked");
  if (note) marked.title = note;
  target.replaceChildren(german.slice(0, start), marked, german.slice(start + highlight.length));
}

const dateFormat = new Intl.DateTimeFormat("zh-CN", { dateStyle: "full", timeZone: "Europe/Berlin" });
const languages = {
  EN: { lang: "en", label: "英语" },
  CN: { lang: "zh-CN", label: "中文" }
} satisfies Record<TranslationLanguage, { lang: string; label: string }>;

type SentenceView = { sentence: Sentence; german: HTMLElement; note: HTMLElement };

export class ReaderView {
  private readonly levels = [...document.querySelectorAll<HTMLButtonElement>("[data-level]")];
  private readonly body = required("body");
  private readonly next = required<HTMLButtonElement>("next");
  private readonly nextEnd = required<HTMLButtonElement>("nextEnd");
  private readonly previous = required<HTMLButtonElement>("previous");
  private readonly status = required("editionStatus");
  private readonly feedback = required("readerFeedback");
  private readonly feedbackText = required("readerFeedbackText");
  private readonly retry = required<HTMLButtonElement>("readerRetry");
  private readonly title = required("title");
  private readonly progress = required<HTMLProgressElement>("progress");
  private readonly translations = new Set<string>();
  private sentences: SentenceView[] = [];
  private data?: EditionResponse;

  bind(actions: {
    levelChanged: (level: Level) => void;
    next: () => void;
    previous: () => void;
    retry: () => void;
  }) {
    for (const button of this.levels) {
      button.addEventListener("click", () => {
        const level = button.dataset.level;
        if (level === "B2" || level === "C1") actions.levelChanged(level);
      });
    }
    this.next.addEventListener("click", actions.next);
    this.nextEnd.addEventListener("click", actions.next);
    this.previous.addEventListener("click", actions.previous);
    this.retry.addEventListener("click", actions.retry);
    window.addEventListener("scroll", () => this.updateProgress(), { passive: true });
    window.addEventListener("resize", () => this.updateProgress());
  }

  setLoading(loading: boolean) {
    this.body.setAttribute("aria-busy", String(loading));
    this.updateNavigation(loading);
    if (loading) {
      this.feedback.hidden = false;
      this.feedbackText.textContent = "正在读取简报…";
      this.retry.hidden = true;
    } else {
      this.feedback.hidden = true;
    }
  }

  showError() {
    this.feedback.hidden = false;
    this.feedbackText.textContent = "简报加载失败，请重试。";
    this.retry.hidden = false;
  }

  renderEdition(data: EditionResponse, level: Level) {
    this.data = data;
    this.sentences = [];
    const { edition } = data;
    this.title.textContent = edition.title;
    required("subtitle").textContent = edition.subtitle;
    required("issue").textContent = "TAGESBRIEFING / 每日新闻";
    const date = dateFormat.format(new Date(edition.date + "T12:00:00Z"));
    const count = edition.sections.reduce((total, section) => total + section.sentences.length, 0);
    required("metadata").replaceChildren(
      element("span", date), element("span", "·"), element("span", "约 5 分钟"), element("b", `约 ${count} 条新闻`)
    );

    const contents = required("contents");
    this.body.replaceChildren();
    contents.replaceChildren();
    edition.sections.forEach((section, sectionIndex) => {
      const chapter = element("section", "", "chapter");
      chapter.id = "chapter-" + sectionIndex;
      const title = element("h3");
      const germanTitle = element("strong", section.title);
      germanTitle.lang = "de";
      title.append(germanTitle, element("span", section.titleZh));
      chapter.append(title);

      const link = element("a", section.titleZh);
      link.href = "#" + chapter.id;
      contents.append(link);
      section.sentences.forEach((sentence, sentenceIndex) => {
        const id = `edition-${edition.id}-${sectionIndex}-${sentenceIndex}`;
        chapter.append(this.renderSentence(sentence, id, sentenceIndex));
      });
      this.body.append(chapter);
    });
    required("sources").replaceChildren(...edition.sources.map(({ name, url }) => {
      const item = element("li");
      const link = element("a", name);
      link.href = url;
      item.append(link);
      return item;
    }));
    this.renderLevel(level);
  }

  renderLevel(level: Level) {
    this.levels.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.level === level)));
    required("levelHelp").textContent = level === "B2"
      ? "标出核心词汇，部分句子附有中文理解提示。"
      : "标出固定搭配和从句，部分句子附有进阶句法解析。";
    for (const { sentence, german, note } of this.sentences) {
      const annotation = sentence.annotations[level];
      annotate(german, sentence.german, annotation);
      note.textContent = annotation.note;
      note.hidden = !annotation.note;
    }
    if (!this.data) return;
    required("studyLevel").textContent = level;
    required("studyGrid").replaceChildren(...this.data.edition.study.map(({ title, entries }) => {
      const panel = element("section", "", "panel");
      const list = element("dl");
      for (const { term, explanation } of entries[level]) {
        const name = element("dt", term);
        name.lang = "de";
        list.append(name, element("dd", explanation));
      }
      panel.append(element("h3", title), list);
      return panel;
    }));
    this.updateProgress();
  }

  focusEdition() {
    window.scrollTo({ top: 0, behavior: "instant" });
    history.replaceState(null, "", location.pathname + location.search);
    this.title.tabIndex = -1;
    this.title.focus({ preventScroll: true });
  }

  private renderSentence(sentence: Sentence, id: string, index: number) {
    const block = element("div");
    const line = element("p", "", "sentence");
    const german = element("span");
    german.lang = "de";
    const toggles = element("span", "", "toggles");
    const note = element("p", "", "sentence-note");
    line.append(german, toggles);
    block.append(line);

    for (const code of ["EN", "CN"] as const) {
      const { lang, label } = languages[code];
      const button = element("button", code, "toggle");
      const translation = element("p", "", "translation");
      translation.id = id + "-" + code;
      translation.lang = lang;
      translation.hidden = !this.translations.has(translation.id);
      translation.append(element("b", code), sentence.translations[code]);
      button.setAttribute("aria-label", `${label}翻译，第 ${index + 1} 句`);
      button.setAttribute("aria-controls", translation.id);
      button.setAttribute("aria-expanded", String(!translation.hidden));
      button.addEventListener("click", () => {
        translation.hidden = !translation.hidden;
        if (translation.hidden) this.translations.delete(translation.id);
        else this.translations.add(translation.id);
        button.setAttribute("aria-expanded", String(!translation.hidden));
        this.updateProgress();
      });
      toggles.append(button);
      block.append(translation);
    }

    block.append(note);
    this.sentences.push({ sentence, german, note });
    return block;
  }

  private updateNavigation(loading: boolean) {
    const navigation = this.data?.navigation;
    this.next.disabled = loading || !navigation?.nextId;
    this.nextEnd.disabled = this.next.disabled;
    this.nextEnd.hidden = !navigation?.nextId;
    this.previous.disabled = loading;
    this.previous.hidden = !navigation?.previousId;
    this.status.textContent = navigation
      ? `第 ${navigation.position} 篇，共 ${navigation.total} 篇。${navigation.nextId ? "" : "本日简报已读至最后一篇。"}`
      : "";
  }

  private updateProgress() {
    const { top, height } = this.body.getBoundingClientRect();
    const percent = Math.round(Math.min(1, Math.max(0, -top / Math.max(1, height - innerHeight))) * 100);
    this.progress.value = percent;
    required("percent").textContent = percent + "%";
  }
}
