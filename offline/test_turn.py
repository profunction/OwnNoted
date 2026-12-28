"""The phone can be held sideways: one button turns it and the menu stays in reach to turn it back."""
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

BRIDGE = """
window.lying = false;
window.OwnNotedAndroid = new Proxy({ voices: () => '[]', sideways: () => lying, turn(on) { lying = on; } }, { get: (target, name) => target[name] || (() => {}) });
"""
SHOTS = os.getenv("READER_SHOTS")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_page(viewport={"width": 412, "height": 840}, has_touch=True, is_mobile=True)
    page.add_init_script(BRIDGE)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && Boolean(state)")
    page.locator("#phoneMenuButton").tap()
    page.locator("#phoneMenu").get_by_role("button", name="手机横放", exact=True).tap()
    assert page.evaluate("lying") is True
    expect(page.locator(".phone-turn")).to_have_text("手机直放")
    page.evaluate("phoneMenu.close()")
    page.set_viewport_size({"width": 860, "height": 390})
    for at in (0, 1, 7, 10, 12):
        page.evaluate("at => show(at)", at)
        assert page.locator("header").bounding_box()["height"] <= 64, page.locator("header").bounding_box()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), at
        if SHOTS:
            page.wait_for_timeout(300)
            page.screenshot(path=f"{SHOTS}/turn{at}.png")
    page.locator("#phoneMenuButton").tap()
    if SHOTS: page.screenshot(path=f"{SHOTS}/turnmenu.png")
    page.locator("#phoneMenu").get_by_role("button", name="手机直放", exact=True).tap()
    assert page.evaluate("lying") is False
    assert errors == [], errors
    browser.close()
print("Turning the phone OK")
