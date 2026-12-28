"""Pack living books whose authors allow commercial use (MIT or CC BY).

Usage: python offline/books/build_new_books.py SOURCE_DIR
SOURCE_DIR holds shallow clones of the repositories below. Run it again to bring
in the newest text; the year shown is the year of the last change.
"""
import html
import json
from pathlib import Path
import re
import subprocess
import sys
import zlib

PUBLIC = Path(__file__).resolve().parents[2] / "public"
source = Path(sys.argv[1])
CODE = re.compile(r"^(python|py|bash|sh|shell|json|javascript|js|typescript|ts|csharp|java|yaml|powershell|sql|cmd|mermaid|console|html|xml|toml|dockerfile|env|rust|go)", re.I)
STOP = re.compile(r"^(.*(smoke test|冒烟测试)|knowledge check|assignment|challenge|additional resources|previous lesson|next lesson|got more questions|learn more|great work|join|知识检查|作业|挑战|附加资源|其他资源|额外资源|更多资源|上一课|下一课|上节课|下节课|前一课|还有更多问题|有更多|对.*有更多问题|干得好|做得好|出色|精彩|太棒了|继续学习)", re.I)


def plain(text):
    text = re.sub(r"!\[[^\]]*\](\([^)]*\)|\[[^\]]*\])", "", text)
    text = re.sub(r"\[([^\]]*)\](\([^)]*\)|\[[^\]]*\])", r"\1", text)
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"(\*\*|__|`|~~)", "", text)
    text = re.sub(r"(?<!\w)[*_](\S[^*_\n]*?)[*_](?!\w)", r"\1", text)
    text = re.sub(r"[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u200D]", "", text)
    return re.sub(r"[ \t]+", " ", html.unescape(text)).strip()


def parts(markdown):
    """Headings, paragraphs, lists and short prompts of one chapter; programs are left out."""
    markdown = re.sub(r"\A---\n.*?\n---\n", "", markdown, flags=re.S)
    markdown = re.sub(r"<!--.*?-->|<(style|script|details|aside)[^>]*>.*?</\1>", "", markdown, flags=re.S)
    markdown = re.sub(r"^(import|export) .*$", "", markdown, flags=re.M)
    out, block, kind, skipping = [], [], None, 0

    def close():
        nonlocal block, kind
        lines = [line for line in (plain(line) for line in block) if line]
        if lines: out.append("\n".join(lines))
        block, kind = [], None

    fence = None
    for line in markdown.split("\n"):
        mark = re.match(r"\s*(```+|~~~+)\s*(.*)", line)
        if fence is not None:
            if mark:
                if not CODE.match(fence) and not re.search(r"^\s*(#|import |from \w+ import|def |\w+ = |[{}<$])", "\n".join(block), re.M) and 0 < len(block) <= 30 and not skipping: close()
                block, fence = [], None
            else: block.append(line)
            continue
        if mark: close(); fence = mark[2]; continue
        head = re.match(r"\s*(#{1,6})\s+(.*)", line)
        if head:
            close()
            name, level = plain(head[2]), len(head[1])
            if skipping and level > skipping: continue
            skipping = level if STOP.match(name) else 0
            if name and not skipping: out.append(("# " if level == 1 else "## ") + name)
            continue
        if skipping: continue
        text = line.strip()
        if not text or re.fullmatch(r"[|:\- ]+|[*_=-]{3,}", text): 
            if not text: close()
            continue
        if text.startswith("|"):
            if kind != "table": close(); kind = "table"
            block.append(" · ".join(cell.strip() for cell in text.strip("|").split("|") if cell.strip()))
        elif re.match(r"([-*+]|\d+[.)])\s", text):
            if kind != "list": close(); kind = "list"
            block.append(re.sub(r"^[-*+]\s+", "• ", text))
        else:
            text = re.sub(r"^>\s*", "", text)
            text = re.sub(r"^\[!\w+\]\s*", "", text)
            if kind == "list" and line.startswith((" ", "\t")): block[-1] += " " + text
            elif kind == "text": block[-1] += " " + text
            else: close(); kind = "text"; block.append(text)
    close()
    # A heading with nothing under it says nothing.
    return [part for at, part in enumerate(out) if not part.startswith("## ") or at + 1 < len(out) and not out[at + 1].startswith("#")]


def pages(chapters):
    done = []
    for chapter in chapters:
        page, size = [], 0
        for part in chapter:
            if size and size + len(part) > 2600: done.append("\n\n".join(page)); page, size = [], 0
            page.append(part); size += len(part)
        if page: done.append("\n\n".join(page))
    return done


def lessons(repo, language):
    root = source / repo
    base = root / "translations/zh-CN" if language == "zh" else root
    for folder in sorted(base.glob("[0-9][0-9]-*")):
        if folder.name.startswith("00") or not (folder / "README.md").exists(): continue
        chapter = [p for p in parts((folder / "README.md").read_text()) if not re.search(r"Co-op Translator|(click|view) .*(image|video)|点击.*(图片|视频|图像)", p, re.I)]
        title = next((p for p in chapter if p.startswith("# ")), "# " + folder.name[3:].replace("-", " ").capitalize())
        yield [title] + [p if not p.startswith("# ") else "#" + p for p in chapter if p != title]


def prompt_guide(language):
    root = source / "Prompt-Engineering-Guide/pages"
    ending = "zh" if language == "zh" else "en"
    for folder in ("introduction", "techniques", "applications", "risks"):
        order = [name for name in json.loads((root / folder / f"_meta.{ending}.json").read_text())]
        for file in [root / folder / f"{name}.{ending}.mdx" for name in order]:
            if not file.exists(): continue
            chapter = parts(file.read_text())
            if sum(map(len, chapter)) > 300 and chapter[0].startswith("# "): yield chapter


def open_guides(language):
    folder = source / "opensource.guide/_articles"
    for name in ("how-to-contribute", "starting-a-project", "finding-users", "building-community", "best-practices", "leadership-and-governance",
                 "getting-paid", "code-of-conduct", "metrics", "legal", "maintaining-balance-for-open-source-maintainers", "security-best-practices-for-your-project"):
        text = ((folder / "zh-hans" if language == "zh" else folder) / f"{name}.md").read_text()
        yield ["# " + re.search(r"^title:\s*[\"']?(.*?)[\"']?\s*$", text, re.M)[1]] + parts(text)


MIT = "MIT"
machine = "\n\n中文由 Co-op Translator 机器翻译，可能有错；以英文版为准。"
books = [
    ("agents", "ai-agents-for-beginners", "AI Agents for Beginners", "AI 智能体入门", "Microsoft", lessons, MIT, "LICENSE", True),
    ("genai", "generative-ai-for-beginners", "Generative AI for Beginners", "生成式 AI 入门", "Microsoft", lessons, MIT, "LICENSE", True),
    ("prompts", "Prompt-Engineering-Guide", "Prompt Engineering Guide", "提示词指南：怎样问 AI", "DAIR.AI", prompt_guide, MIT, "LICENSE.md", False),
    ("open", "opensource.guide", "Open Source Guides", "开源指南", "GitHub", open_guides, None, None, False),
]
owners = {"ai-agents-for-beginners": "microsoft", "generative-ai-for-beginners": "microsoft", "Prompt-Engineering-Guide": "dair-ai", "opensource.guide": "github"}
listed = []
for key, repo, title, zh, author, chapters, terms, notice, translated in books:
    year = subprocess.run(["git", "-C", source / repo, "log", "-1", "--format=%cd", "--date=format:%Y"], capture_output=True, text=True, check=True).stdout.strip()
    address = f"https://github.com/{owners[repo]}/{repo}"
    for language in ("zh", "en"):
        made = list(chapters(repo, language)) if chapters is lessons else list(chapters(language))
        if terms: end = "\n\n".join(" ".join(part.split()) for part in (source / repo / notice).read_text().split("\n\n") if part.strip())
        else: end = "Content by GitHub and the contributors to Open Source Guides, used under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changed: laid out as a book, without pictures."
        made.append([("# 版权和来源" if language == "zh" else "# Copyright and source"), address, end + (machine if translated and language == "zh" else "")])
        text = pages(made)
        packer = zlib.compressobj(9, zlib.DEFLATED, -15)
        book = f"new-{key}-{language}"
        (PUBLIC / "extras" / f"book-{book}.packed").write_bytes(packer.compress(json.dumps(text, ensure_ascii=False).encode()) + packer.flush())
        listed.append({"id": book, "title": zh if language == "zh" else title, "zh": zh, "author": author, "lang": language, "year": year, "category": "new", "size": len(text), "source": address, "sourceName": f"{author} · GitHub"})
        print(book, len(made), "chapters", len(text), "pages")
(PUBLIC / "new-books.js").write_text("// Books that are still being written, under MIT or CC BY 4.0.\n// Generated by offline/books/build_new_books.py.\nbookshelfBooks.unshift(\n" + ",\n".join(json.dumps(book, ensure_ascii=False) for book in listed) + "\n);\n")
