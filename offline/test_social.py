"""Verify posting to social media by hand, without any service, key or payment."""
import os
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

shots, root = os.getenv("READER_SHOTS"), Path(__file__).resolve().parent.parent
# The posting service was taken out on request and must not come back.
for file in [*(root / "public").glob("*.js"), *(root / "desktop").glob("*.cjs"), *(root / "android/app/src/main/java").rglob("*.java"), root / "PRIVACY.md", root / "README.md", root / "dist/OwnNoted.html"]:
    assert "postiz" not in file.read_text(errors="ignore").lower(), file
# The desktop app opens every place that the page links to.
allowed = re.search(r"/(\^https:\\/\\/\(\?:www\\\.tiktok\\\.com\|.*?\$)/\.test\(url\)", (root / "desktop/main.cjs").read_text())[1]

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True, locale="zh-CN", timezone_id="Asia/Kuala_Lumpur").new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # Always noon, so that the hour of the run changes nothing.
    page.clock.install(time=datetime.now(timezone(timedelta(hours=8))).replace(hour=12, minute=0))
    page.goto((root / "dist/OwnNoted.html").as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()); openCreator('social')")
    creator, form = page.locator("#creatorPage"), page.locator("#libraryDialog .money-form")
    press = lambda where, name: where.get_by_role("button", name=name, exact=True).tap()
    shot = lambda name: shots and page.screenshot(path=f"{shots}/{name}.png", full_page=True)

    assert page.evaluate("allowed => [...Object.values(freePlaces).map(([, site]) => site), ...Object.values(messagePlaces)].every(site => new RegExp(allowed).test(site))", allowed)
    # Free and without any service: the caption, a reminder, and a tick for each place.
    page.evaluate("changeSoon(data => (data.videos ||= []).unshift({ id: 'free', name: '免费那条', caption: '好显白', state: 'idea', created: 1 })).then(renderCreator)")
    creator.locator(".shorts-next", has_text="免费那条").tap()
    expect(form.get_by_role("link", name="去发")).to_have_count(4)
    assert form.get_by_role("link").evaluate_all("links => links.every(link => link.href.startsWith('https://') && link.rel.includes('noopener'))")
    for clock in ("20:00", "21:30"):
        form.get_by_label("哪天几点").fill((datetime.now() + timedelta(days=3)).strftime("%Y-%m-%dT") + clock)
        press(form, "到时间提醒我")
        page.wait_for_function("clock => state.items.filter(item => item.kind === 2 && item.title === '发视频：免费那条' && item.time === clock).length === 1", arg=clock)
    assert page.evaluate("state.items.filter(item => item.id === 'post-free').length") == 1
    form.get_by_label("Instagram 已发").check()
    page.wait_for_function("() => state.videos[0].state === 'posted' && state.videos[0].byHand.instagram")
    shot("social-free")
    # It stays in the list for the other places.
    page.evaluate("libraryDialog.close()")
    expect(creator.locator(".shorts-next", has_text="免费那条")).to_contain_text("已发: Instagram")
    creator.locator(".shorts-next", has_text="免费那条").tap()
    form.get_by_label("Instagram 已发").uncheck()
    page.wait_for_function("() => state.videos[0].state === 'ready'")
    # On the phone the video goes through the phone's own share window.
    page.evaluate("window.shared = []; window.ownNotedShareVideo = async words => { shared.push(words); return true; }; openFreePost(state.videos[0])")
    form.get_by_role("button", name="去发").first.tap()
    page.wait_for_function("() => shared[0] === '好显白'")
    page.evaluate("libraryDialog.close(); delete window.ownNotedShareVideo; changeSoon(data => { data.videos = []; })")

    # Fixed times: ready videos take the next free ones, in order, and each gets one reminder.
    page.evaluate("""changeSoon(data => { data.postTimes = [{ id: '00:01' }]; data.items = []; data.videos = ['a', 'b', 'c'].map((id, index) => ({ id, name: '视频' + id, caption: '文案' + id, state: id === 'c' ? 'idea' : 'ready', created: index })); }).then(renderCreator)""")
    creator.get_by_label("加一个时间").fill("00:03")
    press(creator, "加")
    creator.get_by_role("button", name="删除 00:01", exact=True).tap()
    expect(creator.get_by_role("button", name="删除 00:01", exact=True)).to_have_count(0)
    press(creator, "把可以发的 2 条排进去")
    page.wait_for_function("() => state.items.length === 2")
    dates = page.evaluate("[1, 2].map(ahead => addDays(iso(), ahead))")
    planned = page.evaluate("state.videos.map(video => [video.date || '', video.time || ''])")
    assert planned == [[dates[0], "00:03"], [dates[1], "00:03"], ["", ""]], planned
    assert page.evaluate("state.items.every(item => item.id.startsWith('post-') && item.kind === 2 && item.time === '00:03')")
    expect(creator.get_by_role("button", name=re.compile("把可以发的"))).to_have_count(0)
    page.evaluate("openCreator('social')")
    shot("social-plan")
    # Saved text goes into the caption, and one place can have its own words.
    press(creator, "加常用文字")
    form.get_by_label("名称").fill("唇釉标签")
    form.get_by_label("文字").fill("#唇釉 #显白")
    press(form, "保存")
    expect(creator).to_contain_text("#唇釉 #显白")
    page.evaluate("window.shared = []; window.ownNotedShareVideo = async words => { shared.push(words); return true; }; openFreePost(state.videos[0])")
    form.get_by_label("加上常用文字").select_option(label="唇釉标签")
    expect(form.get_by_label("文案", exact=True)).to_have_value("文案a\n#唇釉 #显白")
    form.get_by_text("这个平台用别的文案").nth(1).tap()
    form.get_by_label("Instagram 文案").fill("给 IG 的")
    form.get_by_role("button", name="去发").nth(1).tap()
    form.get_by_role("button", name="去发").first.tap()
    page.wait_for_function("() => shared.length === 2")
    assert page.evaluate("shared") == ["给 IG 的", "文案a\n#唇釉 #显白"], page.evaluate("shared")
    # Once posted, the reminder that was still to come goes away, and views by platform add up.
    form.get_by_label("TikTok 已发").check()
    page.wait_for_function("() => state.items.length === 1 && state.videos[0].state === 'posted' && /^\\d\\d:\\d\\d$/.test(state.videos[0].time)")
    form.get_by_label("Instagram 已发").check()
    for place, views in (("TikTok", "1200"), ("Instagram", "300")):
        form.get_by_label(f"{place} 播放").fill(views)
        form.get_by_label(f"{place} 播放").press("Tab")
        page.wait_for_function("([place, views]) => state.videos[0].viewsAt?.[place.toLowerCase()] === Number(views)", arg=[place, views])
    assert page.evaluate("[state.videos[0].views, state.videos[0].captions.instagram]") == [1500, "给 IG 的"]
    shot("social-form")
    page.evaluate("libraryDialog.close()")
    # A time of day is compared only from three videos on.
    page.evaluate("""changeSoon(data => { data.videos = [['20:10', 900], ['21:00', 600], ['19:00', 300], ['12:00', 5000], ['01:30', 10], ['00:30', 20], ['23:10', 30]].map(([time, views], index) => ({ id: 'r' + index, name: '发过' + index, state: 'posted', date: iso(), time, views, viewsAt: { tiktok: views }, created: index })); }).then(renderCreator)""")
    page.wait_for_function("() => state.videos.length === 7")
    assert page.evaluate("postResults().times") == [["晚上", 600, 3], ["深夜", 20, 3]], page.evaluate("postResults()")
    page.evaluate("openCreator('social')")
    assert page.locator(".post-share").evaluate_all("bars => bars.every(bar => bar.getBoundingClientRect().height < 10)")
    shot("social-best")
    page.evaluate("delete window.ownNotedShareVideo")

    for language in ("ms", "en"):
        page.evaluate("language => { const picker = document.querySelector('#appLanguage'); picker.value = language; picker.dispatchEvent(new Event('change', { bubbles: true })); openCreator('social'); }", language)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        shot(f"social-{language}")
    page.evaluate("openCreator('home')")
    assert page.locator(".shorts-home").count() == 1
    assert not errors, errors
    browser.close()
print("Social media OK")
