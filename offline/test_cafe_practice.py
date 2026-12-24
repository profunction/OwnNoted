"""Exercise the three-round café and its review handoff."""
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def check_cafe_practice(page, capture=None, require_3d=True):
    page.set_viewport_size({"width": 1380, "height": 940})
    page.click('nav [data-view="11"]')
    page.click('#openLearningArchive')
    page.get_by_role("button", name="3D 英文咖啡馆", exact=True).click()
    dialog = page.locator("#libraryDialog")
    expect(dialog).to_be_visible()
    stage = dialog.locator(".cafe-stage")
    expected_renderer = re.compile(r"^(2d|3d)$") if require_3d is None else "3d" if require_3d else "2d"
    expect(stage).to_have_attribute("data-renderer", expected_renderer)
    if stage.get_attribute("data-renderer") == "3d":
        expect(stage.locator("canvas")).to_be_visible()
        dialog.get_by_role("button", name="向左转").click()
        dialog.get_by_role("button", name="向右转").click()
    else:
        expect(stage.get_by_role("img")).to_be_visible()
    dialog.get_by_role("button", name="开始点单").click()
    expect(dialog.locator(".cafe-barista")).to_have_text("Hi! What can I get you?")
    dialog.get_by_role("button", name="Could I have the bill, please?", exact=True).click()
    expect(dialog.locator(".cafe-feedback")).to_contain_text("点你要的饮品")
    expect(dialog.get_by_role("button", name="下一轮")).to_be_hidden()

    dialog.get_by_role("button", name="Could I have a latte, please?", exact=True).click()
    dialog.get_by_role("button", name="下一轮").click()
    expect(dialog.locator(".cafe-barista")).to_have_text("For here or to go?")
    if capture:
        page.mouse.move(5, 5)
        page.screenshot(path=capture)
    dialog.get_by_role("button", name="To go, please.", exact=True).click()
    expect(dialog.locator(".cafe-feedback")).to_have_text("To go. That'll be four fifty.")
    dialog.get_by_role("button", name="下一轮").click()
    dialog.get_by_role("button", name="Can I pay by card?", exact=True).click()
    dialog.get_by_role("button", name="完成练习").click()
    expect(dialog.get_by_role("heading", name="点单完成")).to_be_visible()
    dialog.get_by_role("button", name="把三句加入复习卡").click()
    expect(dialog.locator(".cafe-feedback")).to_have_text("三句点单英语已加入复习卡")
    assert page.evaluate("state.cards.filter(card => card.lessonId?.startsWith('cafe-')).length") == 3
    page.keyboard.press("Escape")
    expect(dialog).to_be_hidden()
    expect(page.locator(".library-list")).to_contain_text("怎样礼貌地用英文点一杯拿铁？")

    page.reload()
    page.locator(".fc").wait_for()
    page.click('nav [data-view="11"]')
    page.click('#openLearningArchive')
    assert page.evaluate("state.cards.filter(card => card.lessonId?.startsWith('cafe-')).length") == 3
    page.set_viewport_size({"width": 375, "height": 760})
    page.get_by_role("button", name="3D 英文咖啡馆", exact=True).click()
    assert page.evaluate("document.documentElement.scrollWidth <= 375")
    expect(dialog.get_by_role("button", name="开始点单")).to_be_visible()
    page.keyboard.press("Escape")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        chrome = os.getenv("CHROME", "/usr/bin/chromium")
        url = os.getenv("TEST_URL", Path("dist/OwnNoted.html").resolve().as_uri())
        browser = playwright.chromium.launch(executable_path=chrome, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        ])
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        page.locator(".fc").wait_for()
        check_cafe_practice(page, os.getenv("CAFE_PREVIEW"))
        assert not errors, errors
        browser.close()
        fallback = playwright.chromium.launch(executable_path=chrome, args=["--disable-webgl"])
        page = fallback.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        page.locator(".fc").wait_for()
        check_cafe_practice(page, require_3d=False)
        assert not errors, errors
        print("Verified the 3D café, image fallback, three rounds, mobile layout and persisted review cards.")
