"""Pack the bookshelf from Project Gutenberg texts, Legge's translations and ECDICT.

Usage: python offline/books/build_books.py SOURCE_DIR
SOURCE_DIR caches the downloads. The six original books keep their page breaks,
because reading positions are saved by page number.
"""
import csv
import difflib
import json
from pathlib import Path
import re
import subprocess
import sys
import urllib.request
import zlib

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[1] / "public"
SHELF = PUBLIC / "bookshelf-books.js"
EXTRAS = PUBLIC / "extras"
GITHUB = "https://raw.githubusercontent.com/"
FIELDS = ("id", "title", "zh", "author", "lang", "year", "category")
PAGE = 4000
LEGGE_ANALECTS = ("4094", "The-Chinese-Classics---Volume-1--Confucian-Analects_4094")
LEGGE_TAO = ("216", "The-Tao-Teh-King-or-the-Tao-and-its-Characteristics_216")
# Chapter marks missing from the Chinese text of #4094: (book, text that starts a chapter).
MISSING_CHAPTERS = [(3, "王孫賈問曰"), (5, "顏淵季路侍"), (8, "子曰如有周公"),
                    (12, "季康子患盜"), (13, "子曰善人為邦")]


def fetch(url, file):
    if not file.exists():
        with urllib.request.urlopen(url) as response:
            file.write_bytes(response.read())
    return file


def gutenberg(source, number, repository=None):
    file = source / f"{number}.txt"
    if not file.exists():
        if not repository:
            listing = fetch(GITHUB + "gitenberg-dev/gitberg/master/gitenberg/data/GITenberg_repo_list.tsv",
                            source / "repositories.tsv").read_text()
            repository = re.search(rf"^{number}\t(.+?)\s*$", listing, re.M)[1]
        for name in (f"{number}-0.txt", f"{number}-8.txt", f"{number}.txt"):
            try:
                fetch(f"{GITHUB}GITenberg/{repository}/master/{name}", file)
                break
            except urllib.error.HTTPError as error:
                if error.code != 404:
                    raise
    raw = file.read_bytes()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("cp1252", errors="replace")
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    # Characters the transcriber could not type show as an empty square.
    text = re.sub("\ufffd+|[\ue000-\uf8ff]", "□", text)
    if "This is a COPYRIGHTED Project Gutenberg" in text:
        raise ValueError(f"{number} is under copyright")
    start = re.search(r"\*\*\* ?START OF.*?\*\*\*", text, re.S)
    text = text[start.end() if start else 0:]
    old = None if start else re.search(r"\*END ?\*?\s*THE SMALL PRINT![^\n]*", text)
    text = text[old.end() if old else 0:]
    end = re.search(r"\*\*\* ?END OF|^End of ([Tt]he |this )?Project Gutenberg", text, re.M)
    return text[:end.start() if end else len(text)].strip()


def paragraphs(text, language):
    text = re.sub(r"\n[ \t]+\n", "\n\n", text)
    if language == "en":
        return [part.rstrip() for part in re.split(r"\n{2,}", text) if part.strip()]
    spaced = r"(?<=[\u3000-\u9fff\uff00-\uffef]) (?=[\u3000-\u9fff\uff00-\uffef])"
    if len(re.findall(spaced, text)) > len(text) / 5:
        text = re.sub(spaced, "", text)
    result = []
    for part in re.split(r"\n\s*\n", text):
        # A new indented line starts a paragraph; other line breaks are typesetting.
        for block in re.split(r"\n(?=[ \u3000]{2,})", part):
            joined = "".join(line.strip(" \u3000") for line in block.split("\n"))
            if joined and not re.fullmatch(r"-+|Produced by .*", joined):
                result.append(re.sub(r"-{5,}", "", joined))
    return result


def paginate(parts):
    pages, page = [], ""
    for part in parts:
        while len(part) > PAGE:
            cut = max(part.rfind(mark, 0, PAGE) for mark in (". ", ".\n", "。", "．", "」"))
            cut = cut + 1 if cut > PAGE // 2 else PAGE
            if page:
                pages.append(page)
                page = ""
            pages.append(part[:cut])
            part = part[cut:].lstrip()
        if page and len(page) + len(part) > PAGE:
            pages.append(page)
            page = ""
        page += ("\n\n" if page else "") + part
    return pages + [page] if page else pages


def pack(value):
    data = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    squeezer = zlib.compressobj(9, zlib.DEFLATED, -15)
    return squeezer.compress(data.encode()) + squeezer.flush()


def unpack(value):
    return json.loads(zlib.decompress(value, -15))


def existing():
    script = 'console.log(JSON.stringify(new Function(require("fs").readFileSync(process.argv[1],"utf8")+";return bookshelfBooks")()))'
    books = json.loads(subprocess.run(["node", "-e", script, str(SHELF)], check=True,
                                      capture_output=True, text=True).stdout)
    for book in books:
        packed = EXTRAS / f"book-{book['id']}.packed"
        if packed.exists():
            book["pages"] = unpack(packed.read_bytes())
    return books


han = lambda text: re.sub(r"[^\u3400-\u9fff]", "", text)
flat = lambda text: re.sub(r"\s+", " ", text).strip()


def analects(book, text):
    """Pair each paragraph with Legge's chapter by comparing the Chinese."""
    text = text[text.index("學而第一"):]
    chapters = []
    for number, part in enumerate(re.split(r"^BOOK [IVX]+\..*$", text, flags=re.M)[1:], 1):
        is_han = lambda line: re.search(r"[\u3400-\u9fff【】]", line)
        lines = part.split("\n")
        chinese = "".join(line.strip() for line in lines if is_han(line))
        english = "\n".join(line for line in lines if not is_han(line))
        zh = [han(re.sub(r"【[^】]*】", "", entry)) for entry in re.split(r"【[^】節]*章】", chinese)[1:]]
        en = [flat(entry) for entry in re.split(r"CHAP(?:TER)?\.? +[IVXLC]+\.", english)[1:]]
        for where, start in MISSING_CHAPTERS:
            if where == number:
                index = next(i for i, entry in enumerate(zh) if entry.replace("李康子", "季康子").find(start) > 0)
                at = zh[index].replace("李康子", "季康子").index(start)
                zh[index:index + 1] = [zh[index][:at], zh[index][at:]]
        if len(zh) != len(en):
            raise ValueError(f"Analects {number}: {len(zh)} Chinese and {len(en)} English chapters")
        chapters.append(list(zip(zh, en)))
    result, current, missed = [], None, []
    for page in book["pages"]:
        row = []
        for part in re.split(r"\n\s*\n", page):
            heading = re.fullmatch(r"\S{2,4}第([一二十三四五六七八九]+)", part.strip())
            if heading:
                current = 0 if current is None else current + 1
                row.append(f"Book {current + 1}")
                continue
            found = []
            for piece in re.split(r"(?:^|(?<=\s))\d+\.\s*", part) if current is not None else []:
                if not han(piece):
                    continue
                def score(entry):
                    match = difflib.SequenceMatcher(None, han(piece), entry[0], autojunk=False)
                    return sum(block.size for block in match.get_matching_blocks()) / len(han(piece)), match.ratio()
                best = max(chapters[current], key=score)
                if score(best)[0] < 0.6:
                    missed.append((current + 1, piece[:30], round(score(best)[0], 2)))
                elif best[1] not in found:
                    found.append(best[1])
            row.append("\n".join(found))
        result.append(row)
    print("Analects paragraphs without a confident match:", missed)
    return result


def tao(book, text):
    text = text[text.index("Ch. 1."):].replace("Ch. 1.", "1.", 1)
    text = re.sub(r"\n+PART II\.\n+", "\n\n\n", text)
    # Two blank lines come before each chapter; numbered verses have only one.
    starts = [re.search(rf"(?:^|\n{{3,}}){number}\.\s", text) for number in range(1, 82)]
    if None in starts or [start.start() for start in starts] != sorted(start.start() for start in starts):
        raise ValueError(f"Tao Te Ching chapter {starts.index(None) + 1 if None in starts else 'order'}")
    ends = [start.start() for start in starts[1:]] + [len(text)]
    english = [flat(text[start.end():end]) for start, end in zip(starts, ends)]
    result, current, waiting = [], -1, False
    for page in book["pages"]:
        row = []
        for part in page.split("\n\n"):
            if re.fullmatch(r"第[一二三四五六七八九十]+章", part):
                current += 1
                row.append(f"Chapter {current + 1}")
                waiting = True
            elif waiting:
                row.append(english[current])
                waiting = False
            else:
                row.append("")
        result.append(row)
    if current != 80:
        raise ValueError(f"Found {current + 1} Tao Te Ching chapters")
    return result


def dictionary(books, source):
    file = fetch(GITHUB + "skywind3000/ECDICT/master/ecdict.csv", source / "ecdict.csv")
    words = set()
    for book in books:
        if book["lang"] == "en":
            for page in book["pages"]:
                words.update(re.findall(r"[a-z]+(?:['-][a-z]+)*", page.lower().replace("’", "'")))
    entries = {}
    with file.open(newline="", encoding="utf-8") as stream:
        for row in csv.DictReader(stream):
            word = row["word"].lower()
            if word in words and row["translation"] and (word not in entries or row["word"] == word):
                lines = [line.strip() for line in re.split(r"\\n|\n", row["translation"])
                         if line.strip() and not line.startswith("[网络]")]
                if lines:
                    entries[word] = f"{word}\t{row['phonetic']}\t{'；'.join(lines[:3])[:110]}"
    print(f"Dictionary: {len(entries)} of {len(words)} words")
    return "\n".join(entries[word] for word in sorted(entries))


def main():
    source = Path(sys.argv[1])
    source.mkdir(parents=True, exist_ok=True)
    listed = json.loads((HERE / "catalog.json").read_text())
    # Later books carry a mark: the credits in front are left out. The others keep them, because pages are saved by number.
    trimmed = {row[0] for row in listed if row[len(FIELDS):] == [True]}
    catalog = [dict(zip(FIELDS, row)) for row in listed]
    added = {book["id"] for book in catalog}
    books = [book for book in existing() if book["id"] not in added]
    for book in catalog:
        parts = paragraphs(gutenberg(source, book["id"]), book["lang"])
        while book["id"] in trimmed and re.match(r"\s*(?:-+$|Produced|Transcribed|E-text|This file was|This etext was|Scanned|<o:>|Emily Ratliff) ?", parts[0]):
            parts.pop(0)
        books.append({**book, "pages": paginate(parts)})
    by_id = {book["id"]: book for book in books}
    parallel = {"23839": analects(by_id["23839"], gutenberg(source, *LEGGE_ANALECTS)),
                "7337": tao(by_id["7337"], gutenberg(source, *LEGGE_TAO))}
    for number, pages in parallel.items():
        for page, row in zip(by_id[number]["pages"], pages, strict=True):
            assert len(re.split(r"\n\s*\n", page)) == len(row)
    rows = [json.dumps({**{key: book[key] for key in FIELDS}, "size": len(book["pages"])}, ensure_ascii=False) for book in books]
    # The texts are read only when a book is opened.
    for book in books:
        (EXTRAS / f"book-{book['id']}.packed").write_bytes(pack(book["pages"]))
    for number, pages in parallel.items():
        (EXTRAS / f"english-{number}.packed").write_bytes(pack(pages))
    (EXTRAS / "dictionary.packed").write_bytes(pack(dictionary(books, source)))
    SHELF.write_text("// Public-domain editions from Project Gutenberg, via the GITenberg mirrors.\n"
                     "// Generated by offline/books/build_books.py.\n"
                     "const bookshelfBooks = [\n" + ",\n".join(rows) + "\n];\n")
    (PUBLIC / "bookshelf-language.js").write_text(
        "// Books with a printed English edition: James Legge (public domain).\n"
        "// Generated by offline/books/build_books.py. The word entries in extras/dictionary.packed are from ECDICT (MIT).\n"
        f"const bookshelfParallel = {json.dumps(list(parallel))};\n")
    for book in books:
        print(book["id"], book["zh"], len(book["pages"]), "pages")
    print(SHELF.stat().st_size, (PUBLIC / "bookshelf-language.js").stat().st_size)


if __name__ == "__main__":
    main()
