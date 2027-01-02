// The person's own e-books (EPUB or text). They stay on this device and are not part of the backup.
const myBookStore = new Promise((resolve, reject) => {
  const request = indexedDB.open("OwnNoted-MyBooks", 1);
  request.onupgradeneeded = () => { request.result.createObjectStore("about", { keyPath: "id" }); request.result.createObjectStore("pages"); };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
myBookStore.catch(() => {});
async function inMyBooks(mode, action) {
  const transaction = (await myBookStore).transaction(["about", "pages"], mode);
  return new Promise((resolve, reject) => {
    const request = action(transaction.objectStore("about"), transaction.objectStore("pages"));
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onabort = transaction.onerror = () => reject(transaction.error);
  });
}
let myBooks = [];
const readMyBooks = () => inMyBooks("readonly", about => about.getAll()).then(rows => {
  myBooks = rows.map(row => ({ ...row, mine: true, category: "mine", pages: () => inMyBooks("readonly", (_, pages) => pages.get(row.id)) }));
}).catch(error => console.error(error));
readMyBooks();

function bookPagesFrom(paragraphs, limit = 1800) {
  const pages = [];
  let page = [], length = 0;
  for (const paragraph of paragraphs.flatMap(text => text.match(/[\s\S]{1,1500}/g) || [])) {
    if (length && length + paragraph.length > limit) { pages.push(page.join("\n\n")); page = []; length = 0; }
    page.push(paragraph);
    length += paragraph.length;
  }
  if (page.length) pages.push(page.join("\n\n"));
  return pages;
}
async function readEpub(file) {
  await loadExtra("jszip.js");
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const text = path => { const entry = zip.file(path); if (!entry) throw Error("Missing " + path); return entry.async("string"); };
  const xml = source => new DOMParser().parseFromString(source, "application/xml"), all = (doc, name) => [...doc.getElementsByTagNameNS("*", name)];
  if (zip.file("META-INF/encryption.xml") && /EncryptedData[\s\S]*\.x?html/i.test(await text("META-INF/encryption.xml"))) throw Error("locked");
  const main = all(xml(await text("META-INF/container.xml")), "rootfile")[0].getAttribute("full-path"), folder = main.replace(/[^/]*$/, "");
  const info = xml(await text(main)), files = new Map(all(info, "item").map(entry => [entry.getAttribute("id"), entry.getAttribute("href")]));
  const pages = [];
  for (const entry of all(info, "itemref").slice(0, 2000)) {
    const href = files.get(entry.getAttribute("idref"));
    if (!href) continue;
    const path = decodeURIComponent(new URL(href, "https://book/" + folder).pathname.slice(1));
    const chapter = new DOMParser().parseFromString(await text(path), "text/html");
    chapter.querySelectorAll("script,style,rt,rp").forEach(node => node.remove());
    const parts = [...chapter.body.querySelectorAll("h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,td,div")]
      .filter(node => !node.querySelector("h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,td,div")).map(node => node.textContent.replace(/\s+/g, " ").trim()).filter(Boolean);
    pages.push(...bookPagesFrom(parts.length ? parts : [chapter.body.textContent.replace(/\s+/g, " ").trim()].filter(Boolean)));
  }
  // The cover inside the file, made small.
  let picture;
  try {
    const items = all(info, "item"), named = all(info, "meta").find(entry => entry.getAttribute("name") === "cover")?.getAttribute("content");
    const cover = items.find(entry => /\bcover-image\b/.test(entry.getAttribute("properties"))) || items.find(entry => named && entry.getAttribute("id") === named);
    if (/^image\/(?:jpeg|png|webp|gif)$/.test(cover?.getAttribute("media-type"))) {
      const data = await zip.file(decodeURIComponent(new URL(cover.getAttribute("href"), "https://book/" + folder).pathname.slice(1))).async("arraybuffer");
      const image = await createImageBitmap(new Blob([data], { type: cover.getAttribute("media-type") })), canvas = element("canvas"), scale = Math.min(1, 260 / image.width, 380 / image.height);
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      picture = canvas.toDataURL("image/jpeg", .8);
    }
  } catch (error) { console.error("This book has no readable cover", error); }
  return { picture, title: all(info, "title")[0]?.textContent.trim(), author: all(info, "creator")[0]?.textContent.trim(), pages };
}
async function textOf(file) {
  const bytes = await file.arrayBuffer();
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { return new TextDecoder("gb18030").decode(bytes); }
}
function addMyBook(status) {
  chooseFile(".epub,.txt,application/epub+zip,text/plain", async file => {
    status.textContent = tr("正在读取文件…");
    try {
      if (file.size > 80e6) throw Error("Too large");
      const book = /\.epub$/i.test(file.name) ? await readEpub(file)
        : { pages: bookPagesFrom((await textOf(file)).split(/\r?\n+/).map(line => line.trim()).filter(Boolean)) };
      if (!book.pages.length) throw Error("Empty");
      const title = (book.title || file.name.replace(/\.[^.]+$/, "")).slice(0, 200), sample = book.pages.slice(0, 20).join("");
      const lang = (sample.match(/\p{Script=Han}/gu) || []).length > sample.length * .2 ? "zh" : "en", id = "mine-" + crypto.randomUUID();
      await inMyBooks("readwrite", (about, pages) => { about.put({ id, title, zh: title, author: book.author || "", lang, year: "", picture: book.picture }); pages.put(book.pages, id); });
      await readMyBooks();
      renderBookshelf();
    } catch (error) {
      console.error(error);
      status.textContent = tr(error.message === "locked" ? "这本书有版权保护（DRM），无法打开。" : "无法读取这本书。请选 EPUB 或文字文件。");
    }
  });
}
async function removeMyBook(book) {
  if (!confirm(`${tr("删除这本书？")}\n${book.title}`)) return;
  await inMyBooks("readwrite", (about, pages) => { about.delete(book.id); pages.delete(book.id); });
  try { localStorage.removeItem(`OwnNoted.reading.${book.id}`); } catch {}
  await readMyBooks();
  renderBookshelf();
}

// Pinyin and stroke order for Chinese words in the reader.
const chineseLetters = text => text.match(/\p{Script=Han}/gu) || [];
async function pinyinOf(text) {
  await loadExtra("pinyin.js");
  return PinyinPro.pinyin(text, { nonZh: "removed" });
}
let strokeData;
async function openStrokes(text) {
  const letters = [...new Set(chineseLetters(toSimplified(text)))].slice(0, 12), place = element("div", "", "stroke-letters"), status = element("p", tr("正在准备笔顺…"), "workspace-status");
  dialogContent("笔顺和练字", status, place);
  try {
    await loadExtra("hanzi-writer.js");
    strokeData ||= extraBytes("strokes.packed").then(async bytes => JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text()));
    strokeData.catch(() => { strokeData = undefined; });
    const data = await strokeData;
    status.textContent = tr("按「看笔顺」看怎么写，按「练习」用手指写。");
    for (const letter of letters) {
      const card = element("section", "", "stroke-letter"), board = element("div", "", "stroke-board");
      card.append(element("strong", `${letter} ${await pinyinOf(letter)}`), board);
      place.append(card);
      if (!Object.hasOwn(data, letter)) { board.textContent = tr("还没有这个字的笔顺。"); continue; }
      const result = element("small", "");
      result.setAttribute("role", "status");
      const writer = HanziWriter.create(board, letter, { width: 150, height: 150, padding: 8, showOutline: true, strokeColor: "#257de0", drawingColor: "#d9480f", charDataLoader: () => data[letter] });
      const actions = element("div", "", "feature-links");
      actions.append(button("看笔顺", () => { writer.cancelQuiz(); result.textContent = ""; writer.animateCharacter(); }),
        button("练习", () => { result.textContent = tr("从第一笔开始写"); writer.quiz({ onComplete: ({ totalMistakes }) => { result.textContent = totalMistakes ? `${tr("写错次数：")}${totalMistakes}` : tr("全对，很好！"); } }); }));
      card.append(actions, result);
    }
  } catch (error) { console.error(error); status.textContent = error.message; }
}
