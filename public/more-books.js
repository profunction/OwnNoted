// 830 further books. Only the list is in the app; a book is fetched from GITenberg when it is opened, and stays on the device.
const moreSubjects = {
  mystery: ["侦探与悬疑", "Crime and mystery", "Jenayah dan misteri"], children: ["儿童与青少年", "Children and young readers", "Kanak-kanak dan remaja"],
  plays: ["戏剧", "Plays", "Drama"], essays: ["散文随笔", "Essays", "Esei"], history: ["历史", "History", "Sejarah"], travel: ["旅行与探险", "Travel and discovery", "Kembara dan penerokaan"],
  science: ["科学与数学", "Science and mathematics", "Sains dan matematik"], mind: ["思想与社会", "Mind and society", "Minda dan masyarakat"],
  making: ["发明与实用技能", "Invention and practical skills", "Ciptaan dan kemahiran"], home: ["生活与饮食", "Home and food", "Rumah dan makanan"], music: ["音乐与美术", "Music and art", "Muzik dan seni"],
};
Object.assign(bookSubjects, moreSubjects);
// The text as Project Gutenberg typed it, without its notices, in pages. offline/books/build_more_books.mjs checks every book with this.
function gutenbergPages(bytes, lang) {
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { text = new TextDecoder(lang === "zh" ? "big5" : "windows-1252").decode(bytes); }
  text = text.replace(/\r\n?/g, "\n").replace(/\ufffd+|[\ue000-\uf8ff]/g, "□");
  if (text.includes("This is a COPYRIGHTED Project Gutenberg")) throw Error("Copyrighted");
  const start = /\*\*\* ?START OF[\s\S]*?\*\*\*/.exec(text);
  if (start) text = text.slice(start.index + start[0].length);
  else { const old = /\*END ?\*?\s*THE SMALL PRINT![^\n]*/.exec(text); if (old) text = text.slice(old.index + old[0].length); }
  const end = /\*\*\* ?END OF|^End of (?:[Tt]he |this )?Project Gutenberg/m.exec(text);
  text = (end ? text.slice(0, end.index) : text).trim().replace(/\n[ \t]+\n/g, "\n\n");
  let parts;
  if (lang === "en") parts = text.split(/\n{2,}/).map(part => part.trimEnd()).filter(part => part.trim());
  else {
    const spaced = /(?<=[\u3000-\u9fff\uff00-\uffef]) (?=[\u3000-\u9fff\uff00-\uffef])/g;
    if ((text.match(spaced) || []).length > text.length / 5) text = text.replace(spaced, "");
    parts = text.split(/\n\s*\n/).flatMap(part => part.split(/\n(?=[ \u3000]{2,})/))
      .map(block => block.split("\n").map(line => line.replace(/^[ \u3000]+|[ \u3000]+$/g, "")).join("")).filter(block => block && !/^(?:-+|Produced by .*)$/.test(block));
  }
  const size = 4000, pages = [];
  let page = "";
  const turn = () => { if (page) pages.push(page); page = ""; };
  for (let part of parts) {
    while (part.length > size) {
      const found = Math.max(...[". ", ".\n", "。", "．", "」"].map(mark => part.lastIndexOf(mark, size - 1))), cut = found + 1 > size / 2 ? found + 1 : size;
      turn();
      pages.push(part.slice(0, cut));
      part = part.slice(cut).trimStart();
    }
    if (page && page.length + part.length > size) turn();
    page += (page ? "\n\n" : "") + part;
  }
  turn();
  return pages;
}

// ---
let savedMore = new Set();
const moreKey = book => "more-" + book.id;
const moreBooks = moreBookList.map(([id, title, zh, author, lang, category, repo, end, kb]) => ({
  id, title, zh, author, lang, category, kb, year: "", more: true,
  address: `https://raw.githubusercontent.com/GITenberg/${encodeURIComponent(repo)}_${id}/master/${id}${end}.txt`,
  pages() { return morePages(this); },
}));
const everyBook = () => [...myBooks, ...bookshelfBooks, ...moreBooks];
const savedMoreReady = inMyBooks("readonly", (_, pages) => pages.getAllKeys())
  .then(keys => { savedMore = new Set(keys.filter(key => String(key).startsWith("more-"))); }).catch(error => console.error(error));
async function morePages(book) {
  const kept = await inMyBooks("readonly", (_, pages) => pages.get(moreKey(book))).catch(() => null);
  if (kept) return kept;
  const answer = await fetch(book.address, { signal: AbortSignal.timeout(90000), credentials: "omit", referrerPolicy: "no-referrer" });
  if (!answer.ok) throw Error("HTTP " + answer.status);
  const pages = gutenbergPages(await answer.arrayBuffer(), book.lang);
  if (!pages.length) throw Error("Empty");
  // Reading goes on when the device is full; the book is then fetched again next time.
  await inMyBooks("readwrite", (_, all) => all.put(pages, moreKey(book))).then(() => savedMore.add(moreKey(book))).catch(error => console.error(error));
  return pages;
}
const moreNote = book => savedMore.has(moreKey(book)) ? tr("已下载，离线可看") : `${tr("按一下下载")} · ${book.kb < 1000 ? book.kb + " KB" : (book.kb / 1024).toFixed(1) + " MB"}`;
function moreOnShelf(book) {
  const place = element("div", "", "book-place"), cover = bookCover(book), note = element("small", moreNote(book)), remove = button("删除", async () => {
    await inMyBooks("readwrite", (_, pages) => pages.delete(moreKey(book)));
    savedMore.delete(moreKey(book));
    refresh();
    cover.focus();
  }, "book-remove");
  remove.setAttribute("aria-label", `${tr("删除下载")} · ${bookTitle(book)}`);
  const refresh = () => { note.textContent = moreNote(book); remove.hidden = !savedMore.has(moreKey(book)); };
  note.setAttribute("role", "status");
  cover.onclick = async () => {
    if (!savedMore.has(moreKey(book))) note.textContent = tr("正在下载…");
    cover.disabled = true;
    const opened = await openShelfBook(book);
    cover.disabled = false;
    refresh();
    if (opened === false) note.textContent = tr("下载不成功。请检查网络，再按一次。");
  };
  refresh();
  place.append(cover, note, remove);
  return place;
}
// On the first look at the shelf: where the other books are.
function moreShelf(openSubject) {
  const part = element("section", "", "book-shelf more-books"), chips = element("div", "", "more-subjects"), count = {};
  for (const book of moreBooks) count[book.category] = (count[book.category] || 0) + 1;
  const chip = (key, name, number) => { const one = button("", () => openSubject(key)); one.append(element("span", name), element("small", String(number))); return one; };
  chips.append(chip("more", tr("全部"), moreBooks.length));
  if (savedMore.size) chips.append(chip("saved", tr("已下载"), savedMore.size));
  chips.append(...Object.keys(count).sort((a, b) => count[b] - count[a]).map(key => chip("more:" + key, libraryText(bookSubjects[key]), count[key])));
  part.append(element("h2", `${tr("更多的书")} · ${moreBooks.length}`), element("p", tr("按一下才下载，下载后没有网络也能看。上面推荐的书已经在应用里。")), chips);
  return part;
}
