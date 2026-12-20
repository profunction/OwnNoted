"""Smoke test the packaged app while it is listening on test-only CDP."""
import os
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as p:
    browser = p.chromium.connect_over_cdp(os.environ.get("CDP_URL", "http://127.0.0.1:9322"))
    context = browser.contexts[0]
    page = next(page for page in context.pages if page.url.startswith("ownnoted://local/"))
    page.locator(".fc").wait_for()
    page.click('nav [data-view="1"]')
    expect(page.locator("#notebook > div").get_by_text("录音转文字")).to_be_visible()
    page.fill("#notebookBody", "Desktop smoke test\nLocal notes")
    expect(page.locator("#notebookStatus")).to_have_text("已保存")
    assert page.evaluate("""async () => {
        const response = await fetch('/api/backup');
        const backup = await response.json();
        return backup.state.items.some(item => item.title === 'Desktop smoke test');
    }""")
    page.click("#notebookActions summary")
    page.click("#notebookStickyToggle")
    page.fill("#notebookStickyName", "Pinned")
    expect(page.locator("#notebookStatus")).to_have_text("已保存")
    page.click("#notebookActions summary")
    with context.expect_page() as popup:
        page.click("#floatSticky")
    sticky = popup.value
    expect(sticky.locator("#floatingNote input")).to_have_value("Pinned")
    sticky.locator("#floatingNote textarea").fill("Desktop sticky edits")
    expect(page.locator("#notebookStickyText")).to_have_value("Desktop sticky edits", timeout=10000)
    page.click('nav [data-view="8"]')
    expect(page.locator("#content")).to_contain_text("今日复习")
    print("Packaged desktop, notebook voice controls, native snapshots, floating sticky and learning passed")
