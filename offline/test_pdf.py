"""A note becomes a PDF with real text, its tables and its pictures, and nothing of the app around it."""
import base64
import io
import os
import re
import subprocess
from pathlib import Path
import in_chinese
from playwright.sync_api import sync_playwright, expect

SHOTS = os.environ.get("READER_SHOTS")
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME"))
    page = browser.new_context(viewport={"width": 412, "height": 840}).new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((Path(__file__).parents[1] / "dist" / "OwnNoted.html").as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("saveIdeaNote('我要卖年饼')")
    expect(page.locator("#notebookBlocks .bn-editor h1").first).to_have_text("年饼 · 脑力激荡")
    # The browser prints while its print window is open, so the page is made to a PDF at that moment.
    page.evaluate("window.print = () => { window.sheetCopy = document.querySelector('#printPage').cloneNode(true); window.named = document.title; }; 1")
    page.locator("#notebookActions summary").click()
    page.locator("#notePdf").click()
    page.wait_for_function("() => window.sheetCopy")
    assert page.evaluate("named") == "年饼 · 脑力激荡"
    expect(page.locator("#printPage")).to_have_count(0)
    assert page.evaluate("[document.body.classList.contains('printing'), document.title === named]") == [False, False]
    assert page.evaluate("sheetCopy.querySelectorAll('table').length") == 2
    sizes = page.evaluate("Promise.all([...sheetCopy.querySelectorAll('img')].map(async image => { await image.decode(); return [image.naturalWidth, image.naturalHeight]; }))")
    assert all(high <= wide * 1.37 for wide, high in sizes), sizes
    assert page.evaluate("sheetCopy.querySelectorAll('img').length") >= 2
    page.evaluate("document.body.append(sheetCopy); document.body.classList.add('printing')")
    pdf = page.pdf(prefer_css_page_size=True, print_background=True)
    assert pdf.startswith(b"%PDF") and 20_000 < len(pdf) < 6_000_000, len(pdf)
    pages = len(re.findall(rb"/Type\s*/Page[^s]", pdf))
    assert 3 <= pages <= 9, pages
    # What is on the paper is the note, not the buttons.
    page.emulate_media(media="print")
    assert page.locator("nav").first.is_hidden() and page.locator("#printPage h1").is_visible()
    if SHOTS: Path(SHOTS, "note.pdf").write_bytes(pdf)
    page.emulate_media(media="screen")
    page.evaluate("document.body.classList.remove('printing'); sheetCopy.remove()")
    # Markup in a note stays text, and a plain note works too.
    page.evaluate("change(data => { data.items.unshift({ id: 'plain', kind: 0, title: 'a/b: <i>c</i>', body: '一行\\n<img src=x onerror=bad()>', created: Date.now() }); }).then(() => goToNote('plain'))")
    page.wait_for_function("() => notebookSelection === 'plain'")
    page.evaluate("window.sheetCopy = null; document.querySelector('#notePdf').click()")
    page.wait_for_function("() => window.sheetCopy")
    plain = page.evaluate("[named, sheetCopy.querySelectorAll('img, i').length, sheetCopy.querySelector('h1').textContent]")
    assert plain == ["a b i c i", 0, "a/b: <i>c</i>"], plain
    # On Android the phone's own print screen gets the page, which stays ready until then.
    page.evaluate("window.ownNotedPrint = async name => { window.sent = [name, document.body.classList.contains('printing')]; }; document.querySelector('#notePdf').click()")
    page.wait_for_function("() => window.sent")
    assert page.evaluate("sent")[1] is True
    expect(page.locator("#printPage")).to_have_count(1)
    expect(page.locator("#notebookStatus")).to_contain_text("保存为 PDF")
    assert page.locator("nav").first.is_visible()
    assert errors == [], errors
    browser.close()
print("PDF export OK")
