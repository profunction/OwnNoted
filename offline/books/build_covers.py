"""Build public/extras/book-covers.json from the pictures listed in covers.json.

Every picture was printed in the public-domain edition that its address names
(Project Gutenberg, mirrored by GITenberg). "whole" is a real cover or title page;
the others are plates from inside the book and are framed by the app.
"""
import base64
import concurrent.futures
import io
import json
import sys
import urllib.request
from pathlib import Path

from PIL import Image

here = Path(__file__).parent


def read(entry):
    book, (url, whole) = entry
    with urllib.request.urlopen(url, timeout=30) as answer: picture = Image.open(io.BytesIO(answer.read())).convert("RGB")
    picture.thumbnail((250, 360) if whole else (190, 210))
    out = io.BytesIO()
    picture.save(out, "WEBP", quality=70, method=6)
    return book, [int(whole), base64.b64encode(out.getvalue()).decode()]


with concurrent.futures.ThreadPoolExecutor(12) as pool:
    covers = dict(pool.map(read, json.loads((here / "covers.json").read_text()).items()))
# The other books have a picture rendered by tools/book_covers.py.
for art in sorted((here / "art").glob("*.webp")):
    covers.setdefault(art.stem, [2, base64.b64encode(art.read_bytes()).decode()])
target = here.parents[1] / "public/extras/book-covers.json"
target.write_text(json.dumps(covers, separators=(",", ":")))
print(len(covers), "covers", target.stat().st_size // 1024, "KB", file=sys.stderr)
