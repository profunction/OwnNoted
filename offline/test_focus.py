"""The app is for the day and for notes: short videos and social accounts are gone, what was written there is kept, and the rest waits behind one line."""
import os
import re
import subprocess
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

shots = os.getenv("READER_SHOTS")
kept = {"videoAccounts": [{"id": "a", "name": "@me", "created": 1}], "videos": [{"id": "v", "name": "开箱", "state": "idea", "created": 1}], "products": [{"id": "p", "name": "唇釉", "price": 20, "created": 1}],
    "teardowns": [{"id": "t", "name": "好视频", "pain": "干", "created": 1}], "postWords": [{"id": "w", "name": "常用", "text": "谢谢"}]}
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    context = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True, locale="zh-CN")
    page = context.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    def start():
        page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
        page.wait_for_function("() => typeof state === 'object' && state")
        page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close())")
    start()
    # A person who used the short-video pages before, with their tile on the home page.
    page.evaluate("async kept => { await change(data => Object.assign(data, kept)); writeWorkspacePreference('OwnNoted.homeTiles', JSON.stringify(['短视频', '社交平台', '地图'])); }", kept)
    start()
    assert page.evaluate("keys => Object.fromEntries(keys.map(key => [key, state[key]]))", list(kept)) == kept
    page.evaluate("change(data => { data.items.push({ id: 'n', kind: 0, title: '新笔记', body: '', created: Date.now(), folder: '' }); })")
    assert page.evaluate("keys => Object.fromEntries(keys.map(key => [key, state[key]]))", list(kept)) == kept
    page.locator('nav [data-view="10"]').tap()
    expect(page.locator(".home-features .phone-menu-grid button")).to_have_text(["地图", "快速记录", "任务看板"])
    if shots: page.wait_for_timeout(300); page.screenshot(path=f"{shots}/focus-home.png")

    # Notes are on the home page: the newest opens with one tap, and a new one is one tap away.
    notes = page.locator(".notes-list")
    notes.get_by_role("button", name="新笔记").tap()
    assert page.evaluate("[view, notebookSelection]") == [1, "n"]
    page.locator('nav [data-view="10"]').tap()
    notes.get_by_role("button", name="＋ 写笔记").tap()
    assert page.evaluate("view === 1 && notebookSelection !== 'n' && document.activeElement?.closest('#notebookPage') != null")
    page.locator('nav [data-view="10"]').tap()

    # The day and the notes are open, the rest is folded.
    page.locator("#phoneMenuButton").tap()
    menu = page.locator("#phoneMenu")
    assert menu.locator("h3").all_inner_texts() == ["每天的安排", "笔记", "更多", "资料和设置"]
    expect(menu.get_by_role("button", name="项目", exact=True)).to_be_hidden()
    if shots: page.screenshot(path=f"{shots}/focus-menu.png")
    menu.locator("summary").tap()
    expect(menu.get_by_role("button", name="项目", exact=True)).to_be_visible()
    for name in ("短视频", "社交平台"): expect(page.get_by_role("button", name=name, exact=True)).to_have_count(0)
    if shots: page.screenshot(path=f"{shots}/focus-more.png")
    for language in ("ms", "en"):
        page.evaluate("language => { phoneMenu.close(); const picker = document.querySelector('#appLanguage'); picker.value = language; picker.dispatchEvent(new Event('change', { bubbles: true })); openPhoneMenu(); }", language)
        assert page.evaluate("phoneMenu.scrollWidth <= phoneMenu.clientWidth && document.documentElement.scrollWidth <= innerWidth"), language
        if shots: page.screenshot(path=f"{shots}/focus-{language}.png")
    assert not errors, errors
    browser.close()
# Nothing of it can come back unnoticed, and the app may no longer reach those services.
for file in ("dist/OwnNoted.html", "dist/android/index.html", "desktop/main.cjs"):
    rules = " ".join(re.findall(r"connect-src[^;]*", Path(file).read_text()))
    assert rules and not re.search(r"tiktok|instagram|generativelanguage|youtube|ytimg", rules), file
for file in [*Path("public").glob("*.js"), Path("public/index.html"), Path("desktop/main.cjs")]:
    assert not re.search(r"renderCreator|openCreator|creatorPage|postiz|open\.tiktokapis|graph\.instagram", file.read_text(), re.I), file
# The desktop app also loads some of the page's files itself, outside a browser.
loaded = re.findall(r'require\("\./(public/[\w./-]+)"\)', Path("desktop/main.cjs").read_text())
assert loaded
for file in loaded: subprocess.run(["node", "-e", f"require('./{file}')"], check=True)
print("Focus on the day and notes OK")
