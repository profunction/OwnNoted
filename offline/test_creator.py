"""Verify the short-video pages: plans, products with earnings per sale, rankings, publishing and removal."""
import os
from pathlib import Path
import in_chinese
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
    creator = page.locator("#creatorPage")
    tab = lambda name: creator.locator(".money-bar").get_by_role("button", name=name, exact=True).tap()
    form = page.locator("#libraryDialog .money-form")
    save = lambda: form.get_by_role("button", name="保存", exact=True).tap()
    shot = lambda name: shots and page.screenshot(path=f"{shots}/{name}.png")

    page.locator("#phoneMenuButton").tap()
    page.locator("#phoneMenu").get_by_role("button", name="短视频").tap()
    expect(creator).to_be_visible()
    expect(creator).to_contain_text("加上你的 TikTok 账号")
    creator.get_by_role("button", name="账号", exact=True).tap()
    creator.get_by_role("button", name="加账号").tap()
    form.get_by_label("名称").fill("@my.shop")
    save()
    tab("选品")
    for name, price, rate in (("唇釉", "20", "10"), ("防晒", "50", "12")):
        creator.get_by_role("button", name="加商品").tap()
        form.get_by_label("名称").fill(name)
        form.get_by_label("售价").fill(price)
        form.get_by_label("佣金 %").fill(rate)
        save()
        expect(creator.locator(".money-row", has_text=name)).to_be_visible()
    # The one that earns more per sale is first.
    expect(creator.locator(".money-row").first).to_contain_text("防晒")
    expect(creator.locator(".money-row").first).to_contain_text("6")
    shot("c2")

    tab("视频")
    creator.get_by_role("button", name="加视频").tap()
    form.get_by_label("标题").fill("窗边试唇釉")
    form.get_by_label("文案").fill("好显白 #唇釉")
    form.get_by_label("商品").select_option(label="唇釉")
    expect(form.get_by_label("播放")).to_be_hidden()
    shot("c1")
    # Publishing in the Android app: the words are copied first, then the phone's share screen opens.
    page.evaluate("""() => { window.sharedWords = []; copyAIPrompt = async text => { sharedWords.push('copied ' + text); };
        window.ownNotedShareVideo = async text => { sharedWords.push('shared ' + text); return true; }; }""")
    form.get_by_role("button", name="去 TikTok 发布").tap()
    expect(page.locator("#libraryStatus")).to_contain_text("文案已复制")
    assert page.evaluate("sharedWords") == ["copied 好显白 #唇釉", "shared 好显白 #唇釉"]
    page.evaluate("ownNotedShareVideo = async () => false")
    form.get_by_role("button", name="去 TikTok 发布").tap()
    expect(page.locator("#libraryStatus")).to_contain_text("没有选视频")
    assert page.evaluate("state.videos.length") == 1, "saved twice"
    # Elsewhere the site's upload page opens.
    page.evaluate("() => { delete window.ownNotedShareVideo; copyAIPrompt = async (text, place) => { sharedWords = [text, place]; }; }")
    form.get_by_role("button", name="去 TikTok 发布").tap()
    expect(page.locator("#libraryStatus")).to_contain_text("文案已复制")
    assert page.evaluate("sharedWords") == ["好显白 #唇釉", "tiktok"]
    assert page.evaluate("adviceSites.tiktok") == "https://www.tiktok.com/tiktokstudio/upload"

    form.get_by_label("进度").select_option(label="已发")
    for label, value in (("播放", "13548"), ("点赞", "522"), ("订单", "9"), ("佣金", "18.5")):
        form.get_by_label(label, exact=True).fill(value)
    save()
    expect(page.locator("#libraryDialog")).to_be_hidden()
    assert page.evaluate("state.videos[0].date === iso() && state.videos[0].commission === 18.5")
    page.evaluate("change(data => { data.videos.push({ id: 'v2', name: '旧的', caption: '', state: 'posted', date: '2026-01-05', product: 'gone', account: '', views: 99999, likes: 1, orders: 0, commission: 0, created: 1 }); })")
    tab("数据")
    expect(creator.locator(".money-sums")).to_contain_text("113,547")
    cards = creator.locator(".money-card")
    expect(cards.first.locator(".money-share").first).to_contain_text("窗边试唇釉")
    creator.get_by_label("排序").select_option("views")
    expect(cards.first.locator(".money-share").first).to_contain_text("旧的")
    creator.get_by_label("月份").select_option("2026-01")
    expect(cards.first.locator(".money-share")).to_have_count(1)
    creator.get_by_label("月份").select_option("")
    shot("c3")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "wider than the screen"

    # The overview counts this month only, and every number leads somewhere.
    page.evaluate("change(data => { const past = new Date(); past.setDate(past.getDate() - 3); data.videos.push({ id: 'v3', name: '迟了', caption: '', state: 'filming', date: iso(past), product: '', account: '', created: 1 }); data.market = [{ id: 'm1', kind: 'product', region: 'MY', name: '热卖', price: 20, rate: 8, sold: 900, date: iso(), created: 1, log: [['2026-01-01', 500], ['2026-01-08', 700], ['2026-01-15', 900]] }]; })")
    page.evaluate("phoneBack()")
    expect(creator.locator(".money-bar [aria-current]")).to_have_text("总览")
    expect(creator.locator(".shorts-figure")).to_contain_text("18.50")
    expect(creator.locator(".shorts-facts")).to_contain_text("13,548")
    expect(creator.locator(".shorts-next").first).to_contain_text("迟了")
    expect(creator.locator(".spark svg")).to_have_count(1)
    if shots: page.screenshot(path=f"{shots}/c0.png", full_page=True)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "wider than the screen"
    creator.locator(".shorts-flow button", has_text="已发").tap()
    expect(creator.locator(".shorts-video")).to_have_count(2)
    shot("c4")
    creator.get_by_role("button", name="旧的").tap()
    form.get_by_role("button", name="删除").tap()
    expect(creator.get_by_role("button", name="旧的")).to_have_count(0)
    page.get_by_role("button", name="撤销").tap()
    expect(creator.get_by_role("button", name="旧的")).to_be_visible()
    page.evaluate("phoneBack()")
    expect(creator.locator(".money-bar [aria-current]")).to_have_text("总览")
    page.evaluate("phoneBack()")
    expect(creator).to_be_hidden()
    page.evaluate("() => { languageChoice.value = 'en'; languageChoice.onchange(); openCreator('products'); }")
    expect(creator).to_contain_text("per sale")
    assert not page.evaluate("/[\\u4e00-\\u9fff]/.test(document.querySelector('#creatorPage .money-bar').textContent)")
    assert not errors, errors
    browser.close()
print("Short videos OK")
