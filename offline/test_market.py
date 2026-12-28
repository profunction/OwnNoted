"""Verify the market ranking: reading copied lists and files, ordering, growth, choosing a product and undo."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

shots = os.getenv("READER_SHOTS")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True, locale="zh-CN", timezone_id="Asia/Kuala_Lumpur").new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close())")
    read = lambda text: [[entry[key] for key in ("name", "price", "sold", "rate")] for entry in page.evaluate("text => readMarketText(text)", text)]
    rows = [["WOW Spaghetti 88gr carbonara", 1.25, 113940, 0], ["BIYA 1.7mm gel eyeliner", 6.9, 41090, 0]]
    # One line per row, one line per cell, and running text.
    assert read("Rank\tProduct\tPrice\t7-day orders\tSales\n1\tWOW Spaghetti 88gr carbonara\tRM1.25\t113.94K\tRM142,425\n2\tBIYA 1.7mm gel eyeliner\tRM 6.90\t41.09K\tRM283,521") == rows
    assert read("1\nWOW Spaghetti 88gr carbonara\nFood\nRM1.25\n113.94K\nRM142,425\n2\nBeauty\nBIYA 1.7mm gel eyeliner\nRM 6.90\n41.09K\n+12%") == rows
    assert read("1. WOW Spaghetti 88gr carbonara RM1.25 113.94K sold\n2. BIYA 1.7mm gel eyeliner RM6.90 41,090 orders") == rows
    assert read("唇釉 三支装 RM12.90 已售 1.2万 佣金 15%") == [["唇釉 三支装", 12.9, 12000, 15]]
    assert read("hello\nworld 12") == []
    table = page.evaluate("rows => readMarketRows(rows)", [["Product ID", "Product name", "Price", "Commission rate", "Units sold"], ["99", "Lip gloss", "RM 20.00", "0.1", "1,500"], ["98", "Sun screen", "50", "12%", "2.5K"]])
    assert [[entry[key] for key in ("name", "price", "sold", "rate")] for entry in table] == [["Lip gloss", 20, 1500, 10], ["Sun screen", 50, 2500, 12]], table

    page.evaluate("openCreator('market')")
    creator, dialog = page.locator("#creatorPage"), page.locator("#libraryDialog")
    expect(creator.get_by_role("link", name="马来西亚热卖榜")).to_have_attribute("href", "https://findniche.com/tiktok/trending-products-my")
    if shots: page.screenshot(path=f"{shots}/k0.png")
    def paste(text):
        creator.get_by_role("button", name="放进新的榜单").tap()
        dialog.get_by_label("榜单的文字").fill(text)
        dialog.get_by_role("button", name="读取文字").tap()
    paste("nothing here")
    expect(page.locator("#libraryStatus")).to_contain_text("没有找到商品")
    dialog.get_by_label("榜单的文字").fill("Commission\nWOW Spaghetti RM1.25 113.94K sold\nLip gloss RM20 1,500 sold 10%\nSun screen RM50 2.5K sold 12%\nUnwanted RM5 10 sold")
    dialog.get_by_role("button", name="读取文字").tap()
    dialog.locator(".statement-row", has_text="Unwanted").locator("input").uncheck()
    if shots: page.screenshot(path=f"{shots}/k1.png")
    dialog.get_by_role("button", name="放进榜单 (3)").tap()
    line = creator.locator(".money-row")
    expect(line).to_have_count(3)
    expect(line.first).to_contain_text("WOW Spaghetti")
    creator.get_by_label("排序").select_option("earns")
    expect(line.first).to_contain_text("Sun screen")
    expect(line.first).to_contain_text("RM6")
    creator.get_by_label("排序").select_option("value")
    expect(line.first).to_contain_text("RM142,425")

    # A newer list is compared with the one before it, and a product that dropped out keeps its old day.
    page.evaluate("change(data => { for (const entry of data.market) entry.date = '2026-01-05'; }).then(renderCreator)")
    expect(creator).to_contain_text("要最新的")
    paste("Lip Gloss RM19 3,000 sold\nSun screen RM50 2,000 sold")
    dialog.get_by_role("button", name="放进榜单 (2)").tap()
    expect(line).to_have_count(3)
    creator.get_by_label("排序").select_option("growth")
    expect(line.first).to_contain_text("▲ 100%")
    creator.get_by_label("排序").select_option("sold")
    expect(line.nth(2)).to_contain_text("▼ 20%")
    assert page.evaluate("state.market.find(entry => entry.name === 'Lip gloss').rate") == 10, "the commission was lost"
    if shots: page.screenshot(path=f"{shots}/k2.png")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "wider than the screen"
    page.get_by_role("button", name="撤销").tap()
    page.wait_for_function("() => state.market.every(entry => entry.date === '2026-01-05')")

    creator.get_by_label("搜索").fill("lip")
    expect(line).to_have_count(1)
    line.first.tap()
    dialog.get_by_role("button", name="加入选品").tap()
    expect(creator.locator(".money-bar [aria-current]")).to_have_text("选品")
    expect(creator.locator(".money-row")).to_contain_text("Lip gloss")
    assert page.evaluate("[state.products[0].price, state.products[0].rate, state.products[0].sold]") == [20, 10, 1500]

    # Singapore has its own list, in its own money.
    page.evaluate("openCreator('market')")
    creator.get_by_role("button", name="新加坡").tap()
    expect(line).to_have_count(0)
    paste("Bedsheet set S$86.70 797 orders")
    dialog.get_by_role("button", name="放进榜单 (1)").tap()
    expect(creator.get_by_label("搜索")).to_have_value("lip")
    creator.get_by_label("搜索").fill("")
    expect(line.first).to_contain_text("S$86.70")
    line.first.tap()
    dialog.get_by_role("button", name="加入选品").tap()
    page.wait_for_function("() => state.products.length === 2")
    assert 200 < page.evaluate("state.products[0].price") < 400, "not changed into ringgit"
    page.evaluate("openCreator('market')")
    line.first.tap()
    dialog.get_by_role("button", name="删除").tap()
    expect(line).to_have_count(0)
    page.evaluate("() => { languageChoice.value = 'en'; languageChoice.onchange(); openCreator('market'); }")
    assert not page.evaluate("/[\\u4e00-\\u9fff]/.test(document.querySelector('#creatorPage').textContent)"), page.evaluate("document.querySelector('#creatorPage').textContent")
    assert not errors, errors
    browser.close()
print("Market ranking OK")
