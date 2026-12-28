import base64
import os
from pathlib import Path

import in_chinese
from playwright.sync_api import expect, sync_playwright


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROME", "/usr/bin/chromium")
    )
    page = browser.new_page()
    page.set_default_navigation_timeout(30000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(os.environ.get("TEST_URL", Path("dist/OwnNoted.html").resolve().as_uri()))
    page.click('nav [data-view="1"]')
    page.fill("#notebookBody", "有照片的笔记")
    expect(page.locator("#notebookStatus")).to_have_text("已保存")
    picture = base64.b64encode(page.screenshot()).decode()

    def paste_image(editor):
        editor.evaluate("""(target, png) => {
          const data = new DataTransfer();
          const bytes = Uint8Array.from(atob(png), char => char.charCodeAt(0));
          data.items.add(new File([bytes], 'picture.png', { type: 'image/png' }));
          target.dispatchEvent(new ClipboardEvent('paste', {
            bubbles: true, cancelable: true, clipboardData: data,
          }));
        }""", picture)
        expect(page.locator("#notebookStatus")).to_have_text("已保存", timeout=10000)

    plain = page.locator("#notebookBody")
    paste_image(plain)
    paste_image(plain)
    photos = page.locator("#notebookPictures figure")
    expect(photos).to_have_count(2)
    remaining = page.evaluate("state.items[0].photos[1]")
    photos.first.get_by_role("button", name="删除图片").click()
    expect(photos).to_have_count(1)
    expect(page.locator("#notebookStatus")).to_have_text("已保存")
    assert page.evaluate("state.items[0].photos") == [remaining]

    page.click("#notebookActions summary")
    page.click("#notebookBlocksToggle")
    rich = page.locator("#notebookBlocks [contenteditable=true]").first
    expect(rich).to_be_visible()
    expect(page.locator("#notebookStatus")).to_have_text("已保存")
    rich.press("End")
    rich.press("Enter")
    paste_image(rich)
    blocks = page.locator(".ownnoted-image-block")
    expect(blocks).to_have_count(1)
    blocks.first.get_by_role("button", name="删除图片").click()
    expect(blocks).to_have_count(0)
    expect(page.locator("#notebookStatus")).to_have_text("已保存")
    expect(rich).to_contain_text("有照片的笔记")

    page.reload()
    page.click('nav [data-view="1"]')
    expect(rich).to_be_visible()
    expect(blocks).to_have_count(0)
    expect(photos).to_have_count(1)
    expect(rich).to_contain_text("有照片的笔记")
    assert not errors, errors
    print("Verified persistent removal of a standard attachment and an inline image")
