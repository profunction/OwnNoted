"""Verify that thousands of entries stay quick, and that all of them can still be reached."""
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("""change(data => { data.items = Array.from({ length: 2000 }, (_, i) => ({ id: 'n' + i, kind: i % 2, title: 'Entry ' + i,
      body: 'text', created: Date.now() - i * 60000, folder: '', date: '', time: '', done: '', photos: [], project: '' })); })""")
    page.evaluate("show(1)")
    notes = page.locator("#notebookList button")
    expect(notes).to_have_count(101)
    notes.last.click()
    expect(notes).to_have_count(201)
    page.evaluate("openBookNote('n1500')")
    expect(page.locator("#notebookList [aria-current]")).to_contain_text("Entry 1500")
    page.locator("#query").fill("Entry 1999")
    expect(notes).to_have_count(1)
    page.locator("#query").fill("")
    page.evaluate("show(2)")
    cards = page.locator("#content [data-id]")
    expect(cards).to_have_count(100)
    page.locator("#content .show-more").click()
    expect(cards).to_have_count(200)
    page.locator("#content [data-id]").nth(150).locator(".check").click()
    page.wait_for_function("() => state.items.filter(item => item.kind === 3).length === 1")
    assert page.evaluate("state.items.find(item => item.kind === 3).title") == "Entry 301"
    page.evaluate("show(5)")
    expect(page.locator(".sticky")).to_have_count(100)
    page.locator("#content .show-more").click()
    expect(page.locator(".sticky")).to_have_count(200)
    # A phone gets shorter parts, and still reaches everything.
    page.set_viewport_size({"width": 412, "height": 839})
    page.reload()
    page.wait_for_function("() => typeof state === 'object' && state && state.items.length === 2000")
    page.evaluate("show(2)")
    expect(cards).to_have_count(31)  # and the finished one
    page.locator("#content .show-more").click()
    expect(cards).to_have_count(61)
    assert not errors, errors
    browser.close()
print("Long lists OK")
