"""Verify the pictured lessons, chart, manual classes, and review handoff."""
import base64
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

HERE = Path(__file__).resolve().parent
PREVIEWS = Path(os.environ["LEARNING_PREVIEWS"]) if os.getenv("LEARNING_PREVIEWS") else None
PIXEL = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMC/axIph0AAAAASUVORK5CYII="
)
LEARNING_PROJECTS = [
    "Tatoeba/tatoeba2",
    "tradingview/lightweight-charts",
    "huggingface/tokenizers",
    "FreshRSS/FreshRSS",
    "actualbudget/actual",
    "espocrm/espocrm",
    "mltframework/shotcut",
    "freeCodeCamp/freeCodeCamp",
    "super-productivity/super-productivity",
    "audacity/audacity",
    "HabitRPG/habitica",
    "laurent22/joplin",
]


def open_learning_shelf(page):
    shelf = page.locator(".lesson-shelf")
    if shelf.get_attribute("open") is None:
        shelf.locator("summary").click()
    expect(shelf).to_have_attribute("open", "")


def check_learning_shelf(page):
    page.set_viewport_size({"width": 1380, "height": 1080})
    page.click('nav [data-view="11"]')
    page.click('#openLearningArchive')
    open_learning_shelf(page)
    tiles = page.locator(".lesson-tile")
    modal = page.locator("#libraryDialog")
    expect(tiles).to_have_count(12)
    page.wait_for_function("""() => [...document.querySelectorAll('.lesson-tile img')]
       .every(image => image.complete && image.naturalWidth > 0)""")
    expect(tiles.first).to_contain_text("用英文点一杯咖啡")
    if PREVIEWS:
        page.evaluate("window.scrollTo(0, 0)")
        page.mouse.move(0, 0)
        page.screenshot(path=PREVIEWS / "OwnNoted-Learning-Bookshelf.png", full_page=True)

    expect(tiles.locator(".lesson-project-name")).to_have_count(len(LEARNING_PROJECTS))
    for index, repository in enumerate(LEARNING_PROJECTS):
        tiles.nth(index).click()
        expect(modal.locator(".lesson-project-card p")).to_be_visible()
        link = modal.get_by_role("link", name="查看源码")
        expect(link).to_have_attribute("href", f"https://github.com/{repository}")
        page.keyboard.press("Escape")

    tiles.filter(has_text="看懂一根 K 线").click()
    expect(modal.get_by_text("示例数据", exact=True)).to_be_visible()
    expect(modal.locator(".lesson-chart canvas").first).to_be_visible()
    trading_ai = modal.get_by_role("link", name="TradingAI Windows 测试包")
    expect(trading_ai).to_be_visible()
    expect(trading_ai).to_have_attribute("href", "https://github.com/profunction/TradingAI/actions/runs/50958248103/artifacts/17504143876")
    expect(trading_ai).to_have_attribute("target", "_blank")
    modal.get_by_role("button", name="开盘价", exact=True).click()
    expect(modal.locator(".lesson-feedback")).to_contain_text("看一下解答")
    modal.get_by_role("button", name="最高价", exact=True).click()
    expect(modal.locator(".lesson-feedback")).to_contain_text("答对了")
    if PREVIEWS:
        page.mouse.move(0, 0)
        page.screenshot(path=PREVIEWS / "OwnNoted-Learning-Candlesticks.png")
    modal.get_by_role("button", name="加入复习卡").click()
    expect(modal.get_by_placeholder("问题", exact=True)).to_have_value("K 线上影线的最顶端表示什么？")
    modal.get_by_role("button", name="保存复习卡").click()
    expect(modal).to_be_hidden()
    expect(tiles.filter(has_text="看懂一根 K 线")).to_contain_text("已加入复习")

    page.get_by_role("button", name="新增图文课").click()
    modal.get_by_label("学习主题").fill("摄影")
    modal.get_by_label("课程名称").fill("练习逆光人像")
    modal.get_by_label("课程内容").fill("把光源放到人物后方。")
    project_url = modal.get_by_label("GitHub 项目链接（选填）")
    project_url.fill("https://github.com.example.org/darktable-org/darktable")
    modal.get_by_role("button", name="保存图文课").click()
    expect(modal.get_by_text("请填写 GitHub 项目主页链接")).to_be_visible()
    project_url.fill("https://github.com/darktable-org/darktable/")
    modal.get_by_label("复习问题（选填）").fill("光源放在哪里？")
    modal.get_by_label("答案（选填）").fill("人物后方。")
    modal.locator("input[type=file]").set_input_files({
        "name": "cover.png", "mimeType": "image/png", "buffer": PIXEL,
    })
    expect(modal.get_by_alt_text("封面预览")).to_be_visible()
    modal.get_by_role("button", name="保存图文课").click()
    expect(modal.get_by_role("heading", name="练习逆光人像")).to_be_visible()
    expect(modal.locator(".lesson-upload")).to_be_visible()
    modal.get_by_role("button", name="显示答案").click()
    expect(modal.locator(".lesson-feedback")).to_have_text("人物后方。")
    page.keyboard.press("Escape")
    page.get_by_label("筛选学习主题").select_option(label="摄影")
    expect(tiles).to_have_count(1)
    expect(tiles.first).to_contain_text("练习逆光人像")
    page.reload()
    page.locator(".fc").wait_for()
    page.click('nav [data-view="11"]')
    page.click('#openLearningArchive')
    open_learning_shelf(page)
    page.get_by_label("筛选学习主题").select_option(label="摄影")
    expect(tiles.first).to_contain_text("练习逆光人像")
    tiles.first.click()
    expect(modal.get_by_role("link", name="打开 GitHub 项目")).to_have_attribute(
        "href", "https://github.com/darktable-org/darktable"
    )
    modal.get_by_role("button", name="编辑图文课").click()
    modal.get_by_label("课程名称").fill("试拍逆光人像")
    modal.get_by_role("button", name="保存图文课").click()
    expect(modal.get_by_role("heading", name="试拍逆光人像")).to_be_visible()
    page.keyboard.press("Escape")
    page.get_by_label("筛选学习主题").select_option("")
    expect(tiles).to_have_count(13)
    page.set_viewport_size({"width": 375, "height": 760})
    for language in ("zh-CN", "en", "ms"):
        page.select_option("#appLanguage", language, force=True)
        assert page.evaluate("document.documentElement.scrollWidth <= 375")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(os.getenv("TEST_URL", (HERE.parent / "dist/OwnNoted.html").as_uri()))
        page.locator(".fc").wait_for()
        check_learning_shelf(page)
        assert not errors, errors
        print("Verified 12 illustrated lessons, interactive sample OHLC chart, quiz, FSRS card, custom subject, image and reload.")
