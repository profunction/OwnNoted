const bookshelfReader = $("bookshelfReader");
const bookVoice = window.speechSynthesis;
const neuralVoice = "ownnoted-neural";
const readerPreferences = { view: "original", script: "simplified", rate: "1", zh: "", en: "", size: 18, paper: "paper" };
try { Object.assign(readerPreferences, JSON.parse(localStorage.getItem("OwnNoted.reader"))); } catch {}
let currentBook, bookPages = [], bookPage = 0, bookWidth = 0, bookParagraphs = [];
let openingRun = 0, translationRun = 0, readingRun = 0, stopNeural = () => {};
let chosenWord, chosenPassage = "";

function saveReaderPreference(key, value) {
  readerPreferences[key] = value;
  try { localStorage.setItem("OwnNoted.reader", JSON.stringify(readerPreferences)); } catch {}
}
// Books and the dictionary are read only when they are opened.
async function unpackText(name) {
  const stream = new Blob([await extraBytes(`${name}.packed`)]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Response(stream).text();
}
const splitParagraphs = page => page.split(/\n\s*\n/);
const toSimplified = OpenCC.Converter({ from: "t", to: "cn" });
const showChinese = text => readerPreferences.script === "simplified" ? toSimplified(text) : text;
// Sentence by sentence. "Mr." and single letters do not end one.
function bookSentences(text, language) {
  const plain = language === "en" ? text.replace(/\s*\n\s*/g, " ").trim() : text.replace(/\s*\n\s*/g, "").trim(), parts = [];
  for (const { segment } of new Intl.Segmenter(language, { granularity: "sentence" }).segment(plain)) {
    const last = parts.at(-1);
    if (last !== undefined && (/(?:^|[\s(“"‘'])(?:Mr|Mrs|Ms|Dr|St|Prof|Rev|Hon|Capt|Col|Gen|No|vol|pp?|[A-Z])\.\s*$/.test(last) || !/[\p{L}\p{N}]/u.test(segment))) parts[parts.length - 1] += segment;
    else parts.push(segment);
  }
  return parts.map(part => part.trim()).filter(Boolean);
}
const otherLanguage = language => language === "zh" ? "en" : "zh";

async function openShelfBook(book) {
  const run = ++openingRun;
  let pages;
  try { pages = book.pages ? await book.pages() : JSON.parse(await unpackText(`book-${book.id}`)); }
  catch (error) { console.error(error); $("sync").textContent = tr("无法打开这本书，请更新浏览器后再试。"); return false; }
  if (run !== openingRun) return;
  currentBook = book;
  bookPages = pages;
  bookWidth = lineWidths(pages);
  try { bookPage = Math.max(0, Math.min(pages.length - 1, Number(localStorage.getItem(`OwnNoted.reading.${book.id}`)) || 0)); }
  catch { bookPage = 0; }
  $("bookView").value = readerPreferences.view;
  $("bookScript").value = readerPreferences.script;
  $("bookRate").value = readerPreferences.rate;
  dressBook();
  if (!bookshelfReader.open) bookshelfReader.showModal();
  showBookPage();
}

// The books that were opened last, newest first.
function recentBooks() {
  let ids = [];
  try { ids = JSON.parse(localStorage.getItem("OwnNoted.readingLast")) || []; } catch {}
  return everyBook().filter(book => ids.includes(book.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}
const bookPlace = book => { try { return Number(localStorage.getItem(`OwnNoted.reading.${book.id}`)) || 0; } catch { return 0; } };
function rememberBook() {
  try {
    localStorage.setItem(`OwnNoted.reading.${currentBook.id}`, String(bookPage));
    const ids = JSON.parse(localStorage.getItem("OwnNoted.readingLast")) || [];
    localStorage.setItem("OwnNoted.readingLast", JSON.stringify([currentBook.id, ...ids.filter(id => id !== currentBook.id)].slice(0, 12)));
  } catch {}
}
function dressBook() {
  bookshelfReader.dataset.paper = $("bookPaper").value = readerPreferences.paper;
  $("bookText").style.fontSize = `${readerPreferences.size}px`;
  $("bookSmaller").disabled = readerPreferences.size <= 14;
  $("bookLarger").disabled = readerPreferences.size >= 30;
}
$("bookSmaller").onclick = () => { saveReaderPreference("size", Math.max(14, readerPreferences.size - 2)); dressBook(); };
$("bookLarger").onclick = () => { saveReaderPreference("size", Math.min(30, readerPreferences.size + 2)); dressBook(); };
$("bookPaper").onchange = () => { saveReaderPreference("paper", $("bookPaper").value); dressBook(); };
$("bookContents").onclick = () => {
  const chapters = bookChapters(bookPages, currentBook.lang), list = element("div", "", "book-contents");
  const here = chapters.findLastIndex(entry => entry.page <= bookPage);
  const go = (page, place) => { libraryDialog.close(); bookPage = page; showBookPage(); bookParagraphs[place]?.block.scrollIntoView({ block: "start" }); };
  list.append(...chapters.slice(0, 400).map((entry, at) => {
    const line = button("", () => go(entry.page, entry.place));
    line.append(element("span", currentBook.lang === "zh" ? showChinese(entry.name) : entry.name), element("small", String(entry.page + 1)));
    if (at === here) line.setAttribute("aria-current", "true");
    return line;
  }));
  const jump = element("label", tr("跳到第几页")), number = element("input");
  Object.assign(number, { type: "number", min: 1, max: bookPages.length, value: bookPage + 1 });
  number.onchange = () => { if (number.value) go(Math.max(1, Math.min(bookPages.length, Math.round(Number(number.value)))) - 1, 0); };
  jump.append(number);
  dialogContent("目录", jump, chapters.length ? list : element("p", tr("这本书没有章节名，可以直接跳页。")));
  list.querySelector("[aria-current]")?.scrollIntoView({ block: "center" });
};

function showBookPage() {
  stopShelfReading();
  closeWordPanel();
  $("bookshelfReaderTitle").textContent = bookTitle(currentBook);
  $("bookAuthor").textContent = currentBook.author;
  $("bookOriginal").hidden = Boolean(currentBook.mine);
  $("bookOriginal").textContent = currentBook.source ? currentBook.sourceName || "chinese-poetry" : "Project Gutenberg";
  $("bookOriginal").href = currentBook.source || gutenbergUrl(currentBook.id);
  bookParagraphs = splitParagraphs(bookPages[bookPage]).map(text => ({ source: flowingText(text, currentBook.lang, bookWidth), heading: isHeading(text.trim(), currentBook.lang), translation: "", pairs: null }));
  const content = $("bookText");
  content.replaceChildren(...bookParagraphs.map(entry => {
    const block = element("div", "", entry.heading ? "book-paragraph is-heading" : "book-paragraph");
    // Who typed the text in is told at Project Gutenberg, which every book links to.
    block.hidden = !entry.source || bookPage === 0 && /^(?:Produced|Transcribed|Scanned|This etext was produced|E-?text prepared|This e-?text was) by\b/i.test(entry.source);
    entry.original = element("p", "", "book-source");
    entry.original.lang = currentBook.lang;
    entry.translated = element("p", "", "book-translation");
    entry.translated.lang = otherLanguage(currentBook.lang);
    entry.lines = element("div");
    block.append(entry.original, entry.translated, entry.lines);
    entry.block = block;
    return block;
  }));
  content.scrollTop = 0;
  $("bookPageNumber").textContent = `${bookPage + 1} / ${bookPages.length} · ${Math.round((bookPage + 1) / bookPages.length * 100)}%`;
  $("previousBookPage").disabled = bookPage === 0;
  $("nextBookPage").disabled = bookPage === bookPages.length - 1;
  rememberBook();
  drawBookText();
  listBookVoices();
  translateBookPage();
}
function drawBookText() {
  const { view } = readerPreferences, zh = currentBook.lang === "zh";
  for (const entry of bookParagraphs) {
    const lines = view === "lines" && entry.pairs;
    entry.lines.hidden = !lines;
    if (lines) {
      while (entry.lines.children.length < lines.length) {
        const pair = element("div", "", "book-pair"), source = element("p", "", "book-source"), translated = element("p", "", "book-translation");
        source.lang = currentBook.lang;
        translated.lang = otherLanguage(currentBook.lang);
        pair.append(source, translated);
        entry.lines.append(pair);
      }
      lines.forEach((pair, index) => {
        const [source, translated] = entry.lines.children[index].children, text = zh ? showChinese(pair.source) : pair.source;
        // Text that stays the same keeps a selection that was made in it.
        if (source.textContent !== text) source.textContent = text;
        if (translated.textContent !== pair.translation) translated.textContent = pair.translation;
        pair.block = entry.lines.children[index];
      });
      entry.original.hidden = entry.translated.hidden = true;
      continue;
    }
    entry.original.textContent = zh ? showChinese(entry.source) : entry.source;
    entry.translated.textContent = entry.translation;
    entry.translated.hidden = view === "original" || view === "lines" || !entry.translation;
    // Keep the original in place until its translation arrives.
    entry.original.hidden = view === "translation" && Boolean(entry.translation);
  }
  $("bookScript").hidden = currentBook.lang !== "zh";
}
$("previousBookPage").onclick = () => { bookPage--; showBookPage(); };
$("nextBookPage").onclick = () => { bookPage++; showBookPage(); };
$("closeBookReader").onclick = () => bookshelfReader.close();
bookshelfReader.onclose = () => { if (view === 11 && bookshelfPage === "books" && !bookQuery && !bookSubject) renderBookshelf(); openingRun++; translationRun++; stopShelfReading(); closeWordPanel(); };
$("bookView").onchange = () => {
  saveReaderPreference("view", $("bookView").value);
  stopShelfReading();
  drawBookText();
  listBookVoices();
  translateBookPage();
};
$("bookScript").onchange = () => {
  saveReaderPreference("script", $("bookScript").value);
  stopShelfReading();
  drawBookText();
};

// Translation: a printed edition if the book has one, otherwise a model on this computer.
const parallelBooks = new Map();
async function printedTranslation(id) {
  if (!bookshelfParallel.includes(id)) return null;
  if (!parallelBooks.has(id)) parallelBooks.set(id, JSON.parse(await unpackText(`english-${id}`)));
  return parallelBooks.get(id);
}
const translationStore = new Promise(resolve => {
  try {
    const request = indexedDB.open("OwnNoted-Reader", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("translations");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  } catch { resolve(null); }
});
async function savedTranslation(key, value) {
  const store = await translationStore;
  if (!store) return "";
  return new Promise(resolve => {
    const entries = store.transaction("translations", value ? "readwrite" : "readonly").objectStore("translations");
    const request = value ? entries.put(value, key) : entries.get(key);
    request.onsuccess = () => resolve(value || request.result || "");
    request.onerror = () => resolve(value || "");
  });
}
const browserTranslators = new Map();
function browserTranslator(from, to, onProgress) {
  const pair = { sourceLanguage: from === "zh" ? "zh-Hant" : from, targetLanguage: to };
  if (!browserTranslators.has(from)) {
    const pending = Translator.create({ ...pair, monitor: watch => watch.addEventListener("downloadprogress", event =>
      onProgress(Math.round(event.loaded * 100))) });
    browserTranslators.set(from, pending);
    pending.catch(() => browserTranslators.delete(from));
  }
  return browserTranslators.get(from);
}
async function localModelTranslation(text, to) {
  const answer = await askLocalAI(text, "", to === "zh" ? "translate-zh" : "translate-en");
  return answer.trim();
}
function textChunks(text, language, limit) {
  const sentences = new Intl.Segmenter(language, { granularity: "sentence" }).segment(text);
  const chunks = [];
  for (const { segment } of sentences) {
    if (chunks.length && chunks.at(-1).length + segment.length <= limit) chunks[chunks.length - 1] += segment;
    else chunks.push(segment);
  }
  return chunks;
}
async function translateBookPage() {
  const run = ++translationRun;
  const status = $("bookTranslationStatus");
  status.textContent = "";
  if (readerPreferences.view === "original") return;
  const book = currentBook, page = bookPage, entries = bookParagraphs;
  const from = book.lang, to = otherLanguage(from);
  const active = () => run === translationRun && bookshelfReader.open;
  const printed = await printedTranslation(book.id);
  if (!active()) return;
  if (printed) {
    entries.forEach((entry, index) => {
      entry.translation = printed[page][index];
      // The printed edition is paired by sentence only where both have the same number.
      const own = bookSentences(entry.source, from), other = bookSentences(entry.translation, to), even = own.length === other.length;
      entry.pairs = even ? own.map((source, place) => ({ source, translation: other[place] })) : [{ source: entry.source, translation: entry.translation }];
    });
    drawBookText();
    status.textContent = tr("英译：James Legge（公版）");
    return;
  }
  const engine = desktopAI ? "local" : "Translator" in self ? "browser" : "";
  if (!engine) {
    status.textContent = tr("此浏览器没有本机翻译。请用电脑版 Chrome 138 或以上版本，或用桌面版配合本机模型。");
    return;
  }
  try {
    let translate;
    const lines = readerPreferences.view === "lines";
    if (lines) { for (const entry of entries) entry.pairs ||= bookSentences(entry.source, from).map(source => ({ source, translation: "" })); drawBookText(); }
    for (const [index, entry] of entries.entries()) {
      if (!/\p{L}/u.test(entry.source)) continue;
      const key = `${engine}:${book.id}:${page}:${index}${lines ? ":lines" : ""}`;
      let result = await savedTranslation(key);
      if (!active()) return;
      // Sentences that were cut in another way are translated again.
      if (lines && result.length !== entry.pairs.length) result = "";
      if (!result) {
        if (!translate) {
          status.textContent = tr("正在准备翻译…");
          if (engine === "browser") {
            const translator = await browserTranslator(from, to, percent => {
              if (active()) status.textContent = `${tr("正在下载翻译模型…")} ${percent}%`;
            });
            translate = text => translator.translate(text);
          } else translate = text => localModelTranslation(text, to);
        }
        if (lines) {
          for (const pair of entry.pairs) {
            if (/\p{L}/u.test(pair.source) && !pair.translation) pair.translation = await translate(pair.source);
            if (!active()) return;
            drawBookText();
          }
          await savedTranslation(key, entry.pairs.map(pair => pair.translation));
          status.textContent = `${tr("翻译中")} ${index + 1} / ${entries.length}`;
          continue;
        }
        const plain = from === "en" ? entry.source.replace(/\s*\n\s*/g, " ").trim() : entry.source;
        const parts = [];
        for (const chunk of textChunks(plain, from, 1200)) {
          parts.push(await translate(chunk));
          if (!active()) return;
        }
        result = parts.join(to === "en" ? " " : "");
        await savedTranslation(key, result);
        if (!active()) return;
      }
      if (lines) entry.pairs.forEach((pair, place) => { pair.translation = result[place] || ""; });
      else entry.translation = result;
      drawBookText();
      status.textContent = `${tr("翻译中")} ${index + 1} / ${entries.length}`;
    }
    status.textContent = tr("机器翻译，可能有误，请对照原文。");
  } catch (error) {
    if (active()) status.textContent = `${tr("翻译未完成。")} ${engine === "local" ? error.message : tr("请检查网络和可用空间后重新选择「双语对照」。")}`;
  }
}

// Word meanings, review cards and passages.
let dictionaryEntries;
async function lookUpWord(word) {
  dictionaryEntries ||= unpackText("dictionary").then(text => new Map(text.split("\n").map(line => {
    const [name, phonetic, meaning] = line.split("\t");
    return [name, { phonetic, meaning }];
  })));
  const entries = await dictionaryEntries;
  const name = word.toLowerCase().replaceAll("’", "'");
  const found = entries.get(name) || entries.get(name.replace(/'s?$/, "")) ||
    [name.replace(/ies$/, "y"), name.replace(/(?:e?s|ed|ing|ly)$/, ""), name.replace(/s$/, ""), name.replace(/(?:ed|ing)$/, "e")].map(form => form !== name && entries.get(form)).find(Boolean);
  // "went" is only explained as a form of "go", so the meaning of that word is given as well.
  const base = found && /^\W*(?:[a-z]+\.\s*)?([a-z]+)\s*的(?:过去|复数|名词复数|第三人称|现在分词|比较级|最高级)/.exec(found.meaning)?.[1];
  return base && entries.has(base) ? { ...found, meaning: `${found.meaning}；${entries.get(base).meaning}` } : found;
}
function closeWordPanel() {
  wordRun++;
  clearTimeout(selectionTimer);
  chosenWord = undefined;
  chosenPassage = selectedBefore = "";
  $("wordPanel").hidden = true;
}
function wordAt(event) {
  const spot = document.caretPositionFromPoint?.(event.clientX, event.clientY);
  const range = spot ? null : document.caretRangeFromPoint?.(event.clientX, event.clientY);
  const node = spot?.offsetNode || range?.startContainer, offset = spot?.offset ?? range?.startOffset;
  if (node?.nodeType !== Node.TEXT_NODE || node.parentElement.lang !== "en") return null;
  for (const match of node.data.matchAll(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)) {
    if (offset < match.index || offset > match.index + match[0].length) continue;
    const box = document.createRange();
    box.setStart(node, match.index);
    box.setEnd(node, match.index + match[0].length);
    const hit = [...box.getClientRects()].some(rect => event.clientX >= rect.left - 2 && event.clientX <= rect.right + 2 &&
      event.clientY >= rect.top - 2 && event.clientY <= rect.bottom + 2);
    if (!hit) return null;
    const sentence = [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(node.data)]
      .find(part => match.index < part.index + part.segment.length).segment.replace(/\s+/g, " ").trim();
    return { word: match[0], sentence };
  }
  return null;
}
$("bookText").onclick = async event => {
  if (!getSelection().isCollapsed) return;
  const picked = wordAt(event);
  if (!picked) {
    const letter = chineseLetterAt(event);
    if (letter) showChineseWord(letter);
    else closeWordPanel();
    return;
  }
  showEnglishWord(picked);
};
let wordRun = 0;
// Sentences go to the translator of this phone or computer. Each is translated once.
const wordTranslations = new Map();
async function translateChosen(text, onProgress) {
  const from = /\p{Script=Han}/u.test(text) ? "zh" : "en", to = otherLanguage(from);
  if (wordTranslations.has(text)) return wordTranslations.get(text);
  let translate;
  if (desktopAI) translate = part => localModelTranslation(part, to);
  else if ("Translator" in self) {
    const translator = await browserTranslator(from, to, onProgress);
    translate = part => translator.translate(part);
  } else throw Error("No translator here");
  const parts = [];
  for (const chunk of textChunks(from === "en" ? text.replace(/\s+/g, " ") : text, from, 1200)) parts.push(await translate(chunk));
  const result = parts.join(to === "en" ? " " : "").trim();
  if (result) wordTranslations.set(text, result);
  return result;
}
// Where whole sentences cannot be translated, each word still can.
async function wordByWord(text) {
  const found = new Map();
  if (/\p{Script=Han}/u.test(text)) {
    const words = await chineseWords(), plain = toSimplified(text);
    for (const { segment } of new Intl.Segmenter("zh", { granularity: "word" }).segment(plain)) for (const part of words.has(segment) ? [segment] : segment) {
      if (words.has(part)) found.set(part, words.get(part).split(/[,;] /)[0]);
    }
  } else for (const [word] of text.matchAll(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)) {
    const entry = await lookUpWord(word);
    if (entry && word.length > 2 && !/^(?:the|and|for|that|this|with|from|are|was|were|has|had|have|not|but|its|his|her|which|who)$/i.test(word)) found.set(word, entry.meaning.replace(/^(?:[a-z]+\.\s*)/, "").split(/[,，;；]/)[0]);
  }
  return [...found].slice(0, 24).map(([word, meaning]) => `${word} ${meaning}`).join(" · ");
}
async function fillTranslation(text, run) {
  const place = $("wordTranslation"), status = $("wordStatus"), here = () => run === wordRun && bookshelfReader.open;
  status.textContent = tr("翻译中…");
  try {
    const result = await translateChosen(text, percent => { if (here()) status.textContent = `${tr("正在下载翻译模型…")} ${percent}%`; });
    if (!result) throw Error("Nothing was translated");
    if (!here()) return;
    place.textContent = result;
    status.textContent = "";
  } catch (error) {
    console.warn("The sentence was not translated", error);
    const words = await wordByWord(text).catch(() => "");
    if (!here()) return;
    place.textContent = words;
    status.textContent = tr(words ? "整句翻译暂时用不了，先看每个词的意思。" : "翻译暂时用不了，请检查网络后再选一次。");
  }
}
function clearWordPanel(name) {
  $("wordName").textContent = name;
  $("wordPhonetic").textContent = $("wordMeaning").textContent = $("wordTranslation").textContent = $("wordStatus").textContent = "";
  $("wordPanel").hidden = false;
  return ++wordRun;
}
async function showEnglishWord(picked) {
  const run = clearWordPanel(picked.word);
  chosenPassage = "";
  chosenWord = { ...picked, meaning: "" };
  $("speakWord").hidden = false;
  $("saveWord").hidden = $("wordStrokes").hidden = $("savePassage").hidden = true;
  const entry = await lookUpWord(picked.word).catch(() => null);
  if (run !== wordRun || !bookshelfReader.open) return;
  $("wordPhonetic").textContent = entry?.phonetic ? `/${entry.phonetic}/` : "";
  if (entry) {
    chosenWord.meaning = $("wordMeaning").textContent = entry.meaning;
    $("saveWord").hidden = false;
  } else fillTranslation(picked.word, run);
}
let selectionTimer, selectedBefore = "";
document.addEventListener("selectionchange", () => {
  if (!bookshelfReader.open) return;
  const selection = getSelection(), text = selection.toString().trim();
  if (!text) { selectedBefore = ""; return; }
  if (text === selectedBefore || !$("bookText").contains(selection.anchorNode) || !$("bookText").contains(selection.focusNode)) return;
  selectedBefore = text;
  clearTimeout(selectionTimer);
  const letters = chineseLetters(text);
  if (/^[A-Za-z]+(?:['’-][A-Za-z]+)*$/.test(text)) { showEnglishWord({ word: text, sentence: "" }); return; }
  const run = clearWordPanel(tr("已选文字"));
  chosenWord = undefined;
  chosenPassage = text;
  $("wordMeaning").textContent = text.length > 120 ? text.slice(0, 120) + "…" : text;
  $("speakWord").hidden = $("saveWord").hidden = true;
  $("savePassage").hidden = false;
  $("wordStrokes").hidden = !letters.length;
  if (letters.length && text.length <= 60) pinyinOf(text).then(sound => { if (run === wordRun) $("wordPhonetic").textContent = sound; }, () => {});
  if (!/\p{L}/u.test(text)) return;
  // The finger may still be moving to the next word.
  selectionTimer = setTimeout(async () => {
    const known = letters.length && text.length <= 8 && (await chineseWords().catch(() => new Map())).get(toSimplified(text));
    if (run !== wordRun) return;
    if (known) $("wordTranslation").textContent = known; else fillTranslation(text, run);
  }, 350);
});
function chineseLetterAt(event) {
  const spot = document.caretPositionFromPoint?.(event.clientX, event.clientY);
  const range = spot ? null : document.caretRangeFromPoint?.(event.clientX, event.clientY);
  const node = spot?.offsetNode || range?.startContainer, offset = spot?.offset ?? range?.startOffset;
  if (node?.nodeType !== Node.TEXT_NODE) return "";
  for (const start of [offset, offset - 1]) {
    if (!/\p{Script=Han}/u.test(node.data[start] || "")) continue;
    const box = document.createRange();
    box.setStart(node, start);
    box.setEnd(node, start + 1);
    const rect = box.getBoundingClientRect();
    if (event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom) return { text: node.data, at: start };
  }
  return null;
}
let chineseEntries;
const chineseWords = () => chineseEntries ||= unpackText("chinese-words").then(text => new Map(text.split("\n").map(line => line.split("\t"))));
// The word around the tapped character: as the language is usually cut, or the longest one that the dictionary has.
async function chineseWordAt({ text, at }) {
  const words = await chineseWords(), known = word => words.has(toSimplified(word));
  const part = [...new Intl.Segmenter("zh", { granularity: "word" }).segment(text)].find(piece => at < piece.index + piece.segment.length).segment;
  if (part.length > 1 && known(part)) return part;
  for (let length = 4; length > 1; length--) for (let start = Math.max(0, at - length + 1); start <= at; start++) {
    const word = text.slice(start, start + length);
    if (word.length === length && known(word)) return word;
  }
  return text[at];
}
async function showChineseWord(place) {
  const letter = place.text[place.at], run = clearWordPanel(letter);
  chosenPassage = "";
  chosenWord = { word: letter, sentence: "", meaning: "", chinese: true };
  $("speakWord").hidden = $("wordStrokes").hidden = false;
  $("saveWord").hidden = $("savePassage").hidden = true;
  const word = await chineseWordAt(place).catch(() => letter), words = await chineseWords().catch(() => new Map());
  if (run !== wordRun) return;
  const meaning = part => words.get(toSimplified(part));
  chosenWord.word = $("wordName").textContent = word;
  pinyinOf(word).then(sound => { if (run === wordRun) $("wordPhonetic").textContent = sound; }, () => {});
  if (!meaning(word)) { fillTranslation(word, run); return; }
  chosenWord.meaning = $("wordTranslation").textContent = meaning(word);
  // Each character has a meaning of its own.
  if (word.length > 1) $("wordMeaning").textContent = [...word].filter(meaning).map(part => `${part} ${meaning(part).split(", ").slice(0, 2).join(", ")}`).join(" · ");
}
$("wordStrokes").onclick = () => openStrokes(chosenWord?.word || chosenPassage);
$("closeWord").onclick = closeWordPanel;
$("speakWord").onclick = () => {
  if (!chosenWord) return;
  stopShelfReading();
  speakPassages([{ text: chosenWord.word }], chosenWord.chinese ? "zh" : "en");
};
$("saveWord").onclick = async () => {
  const picked = chosenWord;
  if (!picked) return;
  const lessonId = "word-" + picked.word.toLowerCase();
  if ((state.cards || []).some(card => card.lessonId === lessonId)) {
    $("wordStatus").textContent = tr("这个词已在复习卡里");
    return;
  }
  $("saveWord").disabled = true;
  const saved = await change(data => (data.cards ||= []).push({
    id: crypto.randomUUID(), noteId: "", lessonId,
    question: `${picked.word}\n\n${picked.sentence}`, answer: picked.meaning, schedule: FSRS.createEmptyCard(),
  }));
  $("saveWord").disabled = false;
  $("wordStatus").textContent = tr(saved ? "已加入复习卡" : "保存失败，请重试");
};
$("savePassage").onmousedown = event => event.preventDefault();
$("savePassage").onclick = async () => {
  const passage = chosenPassage, title = bookTitle(currentBook);
  if (!passage) return;
  $("savePassage").disabled = true;
  const place = copyForLanguage(`第 ${bookPage + 1} 页`, `page ${bookPage + 1}`, `halaman ${bookPage + 1}`);
  const saved = await change(data => data.items.unshift({
    id: crypto.randomUUID(), title: `${tr("摘录")} · ${title}`, kind: 0, created: Date.now(), folder: "",
    body: `${passage}\n\n${title} · ${currentBook.author} · ${place}`,
  }));
  $("savePassage").disabled = false;
  $("wordStatus").textContent = tr(saved ? "已存为笔记" : "保存失败，请重试");
};

// Reading aloud.
const spokenLanguage = () => readerPreferences.view === "translation" ? otherLanguage(currentBook.lang) : currentBook.lang;
function listBookVoices() {
  if (!currentBook) return;
  const language = spokenLanguage(), select = $("bookVoice");
  const options = desktopAI ? [new Option(tr("OwnNoted 自然语音（离线）"), neuralVoice)] : [];
  for (const voice of rankedVoices(language)) {
    options.push(new Option(`${voice.name || voice.lang}${voice.localService ? "" : ` · ${tr("需联网")}`}`, voice.voiceURI || voice.name || voice.lang));
  }
  select.replaceChildren(...options);
  const chosen = options.find(option => option.value === readerPreferences[language]);
  if (chosen) select.value = chosen.value;
  select.disabled = !options.length;
}
bookVoice?.addEventListener?.("voiceschanged", listBookVoices);
$("bookVoice").onchange = () => { saveReaderPreference(spokenLanguage(), $("bookVoice").value); stopShelfReading(); };
$("bookRate").onchange = () => { saveReaderPreference("rate", $("bookRate").value); stopShelfReading(); };

function stopShelfReading() {
  readingRun++;
  bookVoice?.cancel();
  stopNeural();
  for (const block of $("bookText").querySelectorAll(".is-read")) block.classList.remove("is-read");
  $("readBookPage").disabled = false;
  $("pauseBookVoice").disabled = $("stopBookVoice").disabled = true;
  $("pauseBookVoice").textContent = tr("暂停");
  $("bookVoiceStatus").textContent = "";
}
$("stopBookVoice").onclick = stopShelfReading;
let neuralAudio;
$("pauseBookVoice").onclick = async () => {
  let paused;
  if (neuralAudio) {
    paused = neuralAudio.state !== "suspended";
    await (paused ? neuralAudio.suspend() : neuralAudio.resume());
  } else {
    if (bookVoice.paused) bookVoice.resume();
    else bookVoice.pause();
    paused = bookVoice.paused;
  }
  $("pauseBookVoice").textContent = tr(paused ? "继续" : "暂停");
};
$("readBookPage").onclick = () => {
  stopShelfReading();
  const translated = readerPreferences.view === "translation", lines = readerPreferences.view === "lines";
  // One sentence in each language, in turn.
  const passages = bookParagraphs.flatMap(entry => lines && entry.pairs ? entry.pairs.flatMap(pair => [
    { text: pair.source, block: pair.block, language: currentBook.lang },
    { text: pair.translation, block: pair.block, language: otherLanguage(currentBook.lang) },
  ]) : [{ text: translated ? entry.translation : entry.source, block: entry.block }]).filter(passage => /[\p{L}\p{N}]/u.test(passage.text));
  if (!passages.length) {
    $("bookVoiceStatus").textContent = tr("请等这一页翻译完再朗读。");
    return;
  }
  speakPassages(passages, spokenLanguage());
};

function speakPassages(passages, main) {
  const language = main;
  const wanted = readerPreferences[language];
  const neural = desktopAI && (!wanted || wanted === neuralVoice);
  const voices = rankedVoices(language);
  const voice = voices.find(item => wanted && (item.voiceURI || item.name || item.lang) === wanted) || voices.find(item => item.localService);
  if (!neural && !voice) {
    $("bookVoiceStatus").textContent = tr(voices.length ? "请先在声音列表里选一个声音。联网声音会把朗读文字发送给浏览器厂商。"
      : "找不到此语言的本机声音，请在系统的朗读设置下载声音后再试。");
    return;
  }
  const run = readingRun, voiceOf = { [language]: voice };
  for (const { language: other = language } of passages) if (!(other in voiceOf)) {
    const own = rankedVoices(other), picked = readerPreferences[other];
    voiceOf[other] = own.find(item => picked && (item.voiceURI || item.name || item.lang) === picked) || own.find(item => item.localService);
  }
  // A language without a voice on this device is passed over.
  const chunks = passages.filter(passage => neural || voiceOf[passage.language || language]).flatMap(({ text, block, language = main }) => {
    const spoken = (language === "zh" ? toSimplified(text) : text.replace(/_/g, "")).replace(/\s*\n\s*/g, language === "zh" ? "" : " ");
    const sentences = new Intl.Segmenter(language, { granularity: "sentence" }).segment(spoken);
    return [...sentences].flatMap(({ segment }) => segment.trim().match(/.{1,210}(?:\s+|$)|.{1,210}/gu) || [])
      .filter(part => /[\p{L}\p{N}]/u.test(part)).map(part => ({ text: part, block, language }));
  });
  const active = () => run === readingRun && bookshelfReader.open;
  const mark = block => {
    if (!block || block.classList.contains("is-read")) return;
    for (const old of $("bookText").querySelectorAll(".is-read")) old.classList.remove("is-read");
    block.classList.add("is-read");
    block.scrollIntoView({ block: "nearest" });
  };
  const fail = () => {
    if (!active()) return;
    stopShelfReading();
    $("bookVoiceStatus").textContent = tr("无法朗读，请检查系统声音设置。");
  };
  $("readBookPage").disabled = true;
  $("pauseBookVoice").disabled = $("stopBookVoice").disabled = false;
  if (neural) {
    playNeural(chunks, language, active, mark).then(() => { if (active()) stopShelfReading(); }, fail);
    return;
  }
  const read = index => {
    if (!active()) return;
    if (!chunks[index]) { stopShelfReading(); return; }
    const speech = new SpeechSynthesisUtterance(chunks[index].text);
    const own = voiceOf[chunks[index].language];
    speech.voice = own;
    speech.lang = own.lang;
    speech.rate = Number(readerPreferences.rate);
    speech.onend = () => read(index + 1);
    speech.onerror = fail;
    mark(chunks[index].block);
    bookVoice.speak(speech);
  };
  read(0);
}
async function playNeural(chunks, language, active, mark) {
  const audio = new AudioContext();
  neuralAudio = audio;
  stopNeural = () => { stopNeural = () => {}; neuralAudio = undefined; audio.close(); };
  $("bookVoiceStatus").textContent = tr("正在准备声音…");
  const load = async chunk => {
    const response = await fetch("/api/speak", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: chunk.text, language: chunk.language, rate: Number(readerPreferences.rate) }),
    });
    if (!response.ok) throw Error("Speech synthesis failed");
    const samples = new Float32Array(await response.arrayBuffer());
    return { samples, rate: Number(response.headers.get("X-Sample-Rate")) };
  };
  let next = load(chunks[0]);
  for (const [index, chunk] of chunks.entries()) {
    const { samples, rate } = await next;
    if (!active()) return;
    // Prepare the following sentence while this one plays.
    if (chunks[index + 1]) { next = load(chunks[index + 1]); next.catch(() => {}); }
    $("bookVoiceStatus").textContent = "";
    mark(chunk.block);
    if (!samples.length) continue;
    const buffer = audio.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(samples, 0);
    const player = audio.createBufferSource();
    player.buffer = buffer;
    player.connect(audio.destination);
    await new Promise(resolve => { player.onended = resolve; player.start(); });
    if (!active()) return;
  }
}
