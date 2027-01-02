import base64
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME","/usr/bin/chromium"))
    page = b.new_page(timezone_id="Asia/Singapore")
    page.on("pageerror", lambda e: print("error", e))
    page.set_default_timeout(15000)
    if "TEST_URL" not in os.environ: page.context.set_offline(True)
    page.on("console", lambda m: print(m.text[:180]) if m.type=="error" else None)
    page.goto(os.environ.get("TEST_URL",Path("dist/OwnNoted.html").resolve().as_uri()))
    click = page.click
    def wait(expr, page=page):
        for _ in range(300):
            if page.evaluate(expr):return
            page.wait_for_timeout(50)
        raise AssertionError(expr)
    wait("!!state")

    def create(selector, name):
        page.once("dialog", lambda d: d.accept(name))
        click(selector + " button:last-child")
        page.locator(selector + " .active", has_text=name).wait_for()

    click('[data-view="1"]')
    click('[data-view="6"]')
    create("#agents", "客户")
    create("#projects", "项目A")
    page.fill("#entry", "/todo 跟进\n图片资料")
    png = page.screenshot()
    page.set_input_files(
        "#files", dict(name="shot.png", mimeType="image/png", buffer=png)
    )
    page.wait_for_selector("#entryPics img")
    click("#send")
    wait('document.querySelector(".gallery img")?.naturalWidth>0')
    click(".gallery img")
    page.wait_for_selector(".medium-zoom-image--opened")
    page.keyboard.press("Escape")
    page.fill("#entry", "草稿A")
    create("#projects", "项目B")
    assert "跟进" not in page.inner_text("#content")
    assert not page.input_value("#entry")
    click("#projects button:first-child")
    assert page.input_value("#entry") == "草稿A"
    create("#agents", "写作")
    create("#projects", "项目A")
    assert "跟进" not in page.inner_text("#content")
    page.reload()
    wait("!!state")
    click('[data-view="1"]')
    click('[data-view="6"]')
    wait('document.querySelector(".gallery img")?.naturalWidth>0')
    page.set_viewport_size(dict(width=375, height=820))
    assert page.evaluate("document.documentElement.scrollWidth<=375")
    click('.feature-home')
    # On a phone the other pages are behind "all features".
    page.get_by_role("button", name="全部功能", exact=True).last.click()
    page.locator("#phoneMenu").get_by_role("button", name="任务看板").click()
    click(".edit")
    assert page.input_value("#title") == "跟进"
    click("#editPics button")
    click("#form .primary")
    wait("state.items[0].photos.length===0")
    click('.feature-home')
    click('[data-view="1"]')
    click("#add")
    page.locator("#notebookBody").evaluate("""(node, encoded) => {
      const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
      const data = new DataTransfer();
      data.items.add(new File([bytes], "shot.png", {type:"image/png"}));
      node.dispatchEvent(new ClipboardEvent("paste", {bubbles:true, cancelable:true, clipboardData:data}));
    }""", base64.b64encode(png).decode())
    wait('document.querySelector(".gallery img")?.naturalWidth>0')
    assert page.evaluate('state.items[0].title==="图片笔记"')
    print("agents + photos passed")
    click("#phoneMenuButton")
    click('#phoneMenu button:has-text("备份与恢复")')
    with page.expect_download() as download:
        click("#backup")
    archive=download.value.path()
    second=b.new_page()
    second_wait=lambda expr: wait(expr,second)
    second.goto(page.url)
    second_wait('state?.items.length===0')
    second.once('dialog',lambda d:d.accept())
    with second.expect_navigation():
        second.set_input_files("#archive",archive)
    second_wait('state?.items.length===2')
    second.click('[data-view="1"]')
    second_wait('document.querySelector(".gallery img")?.naturalWidth>0')
    print("restore passed")
    b.close()
