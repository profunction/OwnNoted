"""Verify posting to social media by hand, without any service, key or payment."""
import os
import re
from datetime import datetime, timedelta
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
    page.goto((root / "dist/OwnNoted.html").as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()); openCreator('social')")
    creator, form = page.locator("#creatorPage"), page.locator("#libraryDialog .money-form")
    press = lambda where, name: where.get_by_role("button", name=name, exact=True).tap()
    shot = lambda name: shots and page.screenshot(path=f"{shots}/{name}.png", full_page=True)

    assert page.evaluate("allowed => Object.values(freePlaces).every(([, site]) => new RegExp(allowed).test(site))", allowed)
    # Free and without any service: the caption, a reminder, and a tick for each place.
    page.evaluate("changeSoon(data => (data.videos ||= []).unshift({ id: 'free', name: '免费那条', caption: '好显白', state: 'idea', created: 1 })).then(renderCreator)")
    creator.get_by_role("button", name=re.compile("免费那条")).tap()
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
    expect(creator.get_by_role("button", name=re.compile("免费那条"))).to_contain_text("已发: Instagram")
    creator.get_by_role("button", name=re.compile("免费那条")).tap()
    form.get_by_label("Instagram 已发").uncheck()
    page.wait_for_function("() => state.videos[0].state === 'ready'")
    # On the phone the video goes through the phone's own share window.
    page.evaluate("window.shared = []; window.ownNotedShareVideo = async words => { shared.push(words); return true; }; openFreePost(state.videos[0])")
    form.get_by_role("button", name="去发").first.tap()
    page.wait_for_function("() => shared[0] === '好显白'")
    page.evaluate("libraryDialog.close(); delete window.ownNotedShareVideo; changeSoon(data => { data.videos = []; })")

    for language in ("ms", "en"):
        page.evaluate("language => { const picker = document.querySelector('#appLanguage'); picker.value = language; picker.dispatchEvent(new Event('change', { bubbles: true })); openCreator('social'); }", language)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        shot(f"social-{language}")
    page.evaluate("openCreator('home')")
    assert page.locator(".shorts-home").count() == 1
    assert not errors, errors
    browser.close()
print("Social media OK")
