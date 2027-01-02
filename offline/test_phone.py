"""Verify the phone page bar, menu, Back handling and the Android bridge."""
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

BRIDGE = """
window.calls = [];
const later = (id, ok, value) => setTimeout(() => ownNotedReply(id, ok, value));
window.OwnNotedAndroid = { backupFolder: () => '', setWidget() {}, lockOn: () => false,
  voices: () => JSON.stringify([{ name: 'English', voiceURI: 'en-local', lang: 'en-US', localService: true, default: true }]),
  speak(id, text, voice, lang, rate) { calls.push(['speak', text, voice, rate]); if (calls.filter(call => call[0] === 'speak').length < 3) later(id, true, ''); },
  stopSpeaking() { calls.push(['stop']); },
  prepareTranslation(id, from, to) { calls.push(['prepare', from, to]); later(id, true, ''); },
  translate(id, from, to, text) { later(id, true, '译：' + text.slice(0, 12)); },
  saveFile(name, content) { calls.push(['save', name, atob(content)]); },
};
"""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    context = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True)
    context.add_init_script(BRIDGE)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")

    # The app opens on the month. The home page has four features and the way to all of them.
    assert page.evaluate("[view, layout, phoneBack()]") == [0, "month", False]
    page.evaluate("layout = 'day'; render()")
    assert page.evaluate("[phoneBack(), view, layout, phoneBack()]") == [True, 0, "month", False]
    page.locator('nav [data-view="10"]').tap()
    features = page.locator(".home-features")
    expect(features.locator(".phone-menu-grid button")).to_have_count(4)
    assert page.evaluate("view") == 10
    page.wait_for_timeout(300)
    if os.getenv("READER_SHOTS"): page.screenshot(path=os.environ["READER_SHOTS"] + "/home-phone.png")
    for name, seen in (("白板", 5), ("地图", 14), ("记账", 12), ("书架", 11)):
        features.get_by_role("button", name="全部功能").tap()
        if name != "白板": page.locator("#phoneMenu summary").tap()
        page.locator("#phoneMenu").get_by_role("button", name=name, exact=True).tap()
        assert page.evaluate("view") == seen, name
        assert page.evaluate("[phoneBack(), view]") == [True, 0]
        page.locator('nav [data-view="10"]').tap()
    page.set_viewport_size({"width": 840, "height": 412})
    expect(features).to_have_count(0)
    page.set_viewport_size({"width": 412, "height": 840})
    expect(features).to_be_visible()

    for view in (0, 1, 7, 10):
        page.locator(f'nav [data-view="{view}"]').tap()
        assert page.evaluate("view") == view
        box = page.locator(f'nav [data-view="{view}"]').bounding_box()
        assert box["y"] > 770 and box["height"] >= 48 and box["width"] >= 48, box
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), view
    page.locator('nav [data-view="1"]').tap()
    add = page.locator("#add").bounding_box()
    assert add["y"] + add["height"] < page.locator("header nav").bounding_box()["y"]
    page.locator("#phoneMenuButton").tap()
    menu = page.locator("#phoneMenu")
    # Close, eight for the day and the notes, and five for data and settings. The rest is folded.
    expect(menu.get_by_role("button")).to_have_count(14)
    menu.locator("summary").tap()
    expect(menu.get_by_role("button")).to_have_count(22)
    menu.get_by_role("button", name="项目", exact=True).tap()
    assert page.evaluate("view === 6 && !phoneMenu.open")
    # The page of a feature has its own name and one way back, and nothing of the other features.
    expect(page.locator(".feature-top b")).to_have_text("项目")
    expect(page.locator("#phoneMenuButton")).to_be_hidden()
    page.evaluate("phoneMenu.open || openPhoneMenu()")
    assert page.evaluate("[phoneBack(), phoneMenu.open, phoneBack(), view, phoneBack()]") == [True, False, True, 0, False]

    page.evaluate("openShelfBook(bookshelfBooks.find(book => book.lang === 'en'))")
    page.select_option("#bookView", "both")
    expect(page.locator(".book-translation").first).to_contain_text("译：")
    page.select_option("#bookView", "original")
    page.locator("#readBookPage").tap()
    page.wait_for_function("() => calls.filter(call => call[0] === 'speak').length === 3")
    page.locator("#pauseBookVoice").tap()
    expect(page.locator("#pauseBookVoice")).to_have_text("继续")
    page.locator("#pauseBookVoice").tap()
    spoken = page.evaluate("calls.filter(call => call[0] === 'speak')")
    assert len(spoken) == 4 and spoken[2] == spoken[3] and spoken[0][2] == "en-local", spoken
    page.locator("#stopBookVoice").tap()
    page.locator("#closeBookReader").tap()
    page.evaluate("exportSnapshot({ state: { items: [] } })")
    page.wait_for_function("() => calls.some(call => call[0] === 'save')")
    name, content = page.evaluate("calls.find(call => call[0] === 'save').slice(1)")
    assert name.endswith(".json") and content == '{"state":{"items":[]}}'
    assert not errors, errors
    print("Phone page bar, menu, Back and Android bridge OK")
