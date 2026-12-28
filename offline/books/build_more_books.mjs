// Fetch each book of more-books.json, read it exactly as the app does, and write the list of those that read well.
// Usage: node offline/books/build_more_books.mjs CACHE_DIR
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import vm from "node:vm";

const run = promisify(execFile), cache = process.argv[2], here = new URL(".", import.meta.url).pathname, app = here + "../../public/";
mkdirSync(cache, { recursive: true });
const space = vm.createContext({ TextDecoder, bookSubjects: {} });
vm.runInContext(readFileSync(app + "more-books.js", "utf8").split("\n// ---")[0], space);
const wanted = JSON.parse(readFileSync(here + "more-books.json", "utf8")), good = [], poor = [];

async function read(book) {
  for (const end of ["-0", "-8", ""]) {
    const file = `${cache}/${book.id}${end}.txt`, missing = file + ".none";
    if (existsSync(missing)) continue;
    if (!existsSync(file)) {
      const address = `https://raw.githubusercontent.com/GITenberg/${encodeURIComponent(book.repo)}/master/${book.id}${end}.txt`;
      const { stdout } = await run("curl", ["-s", "--retry", "3", "--max-time", "60", "-w", "%{http_code}", "-o", file + ".part", address]);
      if (stdout === "404") { writeFileSync(missing, ""); continue; }
      if (stdout !== "200") throw Error("HTTP " + stdout);
      await run("mv", [file + ".part", file]);
    }
    const bytes = readFileSync(file), pages = space.gutenbergPages(bytes, book.lang), text = pages.join("");
    const odd = (text.match(/□/g) || []).length / text.length, han = (text.match(/\p{Script=Han}/gu) || []).length / text.length;
    if (text.length < (book.lang === "zh" ? 300 : 6000)) throw Error("Too short: " + text.length);
    if (odd > .006) throw Error("Unreadable signs: " + odd.toFixed(4));
    if (book.lang === "zh" ? han < .55 : han > .05) throw Error("Wrong language: " + han.toFixed(2));
    if (/Project Gutenberg(?:-tm)? (?:License|EBook)/i.test(pages[0].slice(0, 1500))) throw Error("Notice left in");
    return { ...book, end, size: Math.max(1, Math.round(bytes.length / 1024)) };
  }
  throw Error("No text");
}
const queue = wanted.map((book, at) => [book, at]), found = [];
await Promise.all(Array.from({ length: 16 }, async () => {
  for (let next; (next = queue.shift());) {
    try { found[next[1]] = await read(next[0]); } catch (error) { poor.push(`${next[0].id} ${next[0].title}: ${error.message}`); }
  }
}));
good.push(...found.filter(Boolean).slice(0, 830));
writeFileSync(app + "more-books-list.js", "// Written by offline/books/build_more_books.mjs: number, title, Chinese title, author, language, subject, repository, file ending, KB.\nconst moreBookList = [\n"
  + good.map(book => JSON.stringify([book.id, book.title, book.zh, book.author, book.lang, book.category, book.repo.replace(/_\d+$/, ""), book.end, book.size])).join(",\n") + "\n];\n");
console.log(found.filter(Boolean).length, "read well,", good.length, "listed\n" + poor.join("\n"));
