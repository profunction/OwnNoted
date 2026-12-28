"""Build public/extras/book-covers.json and more-covers-<subject>.json from the pictures listed in covers.json.

Nothing here was drawn for the app. Most pictures were printed in public-domain books (Project Gutenberg, mirrored
by GITenberg): a real cover (true), or a plate that the app frames (false). A 2 is a picture that fills the cover: the
public-domain painting that Standard Ebooks (CC0) puts on that book or on another of its time, or an old painting,
watercolour, porcelain or photograph from a book on the same subject. Those are of the period, not from the book itself.
Usage: python offline/books/build_covers.py
"""
import base64
import concurrent.futures
import io
import json
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

here = Path(__file__).parent


def read(entry):
    book, (url, kind) = entry
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.parse.quote(url, safe=":/%"), timeout=40) as answer: picture = Image.open(io.BytesIO(answer.read()))
            break
        except OSError:
            if attempt == 3: raise
            time.sleep(3)
    if picture.mode in ("RGBA", "LA", "P"):
        clear = picture.convert("RGBA")
        picture = Image.new("RGBA", clear.size, "white")
        picture.alpha_composite(clear)
    picture = picture.convert("RGB")
    if kind == 2:
        width, height = picture.size
        wide, high = min(width, height * 2 / 3), min(height, width * 3 / 2)
        left, top = (width - wide) / 2, (height - high) / 2
        picture = picture.crop((round(left), round(top), round(left + wide), round(top + high))).resize((230, 345), Image.LANCZOS)
    else: picture.thumbnail((250, 360) if kind else (190, 210))
    out = io.BytesIO()
    picture.save(out, "WEBP", quality=62, method=6)
    return book, [int(kind), base64.b64encode(out.getvalue()).decode()]


Image.MAX_IMAGE_PIXELS = None
extras = here.parents[1] / "public/extras"
listed = subprocess.run(["node", "-e", 'console.log(JSON.stringify(new Function(require("fs").readFileSync(process.argv[1],"utf8")+";return moreBookList")()))',
                         str(extras.parent / "more-books-list.js")], check=True, capture_output=True, text=True).stdout
subject = {book[0]: "more-covers-" + book[5] for book in json.loads(listed)}
with concurrent.futures.ThreadPoolExecutor(14) as pool:
    covers = dict(pool.map(read, json.loads((here / "covers.json").read_text()).items()))
files = {}
for book, picture in covers.items(): files.setdefault(subject.get(book, "book-covers"), {})[book] = picture
for old in extras.glob("more-covers-*.json"): old.unlink()
for name, pictures in sorted(files.items()): (extras / f"{name}.json").write_text(json.dumps(pictures, separators=(",", ":")))
print(len(covers), "covers", sum((extras / f"{name}.json").stat().st_size for name in files) // 1024, "KB", file=sys.stderr)
