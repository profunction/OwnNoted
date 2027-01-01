"""Verify that own Instagram and TikTok accounts can be connected and read, and that a screenshot works for any account, against stand-ins for the three services."""
import hashlib
import json
import os
import re
import subprocess
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
import in_chinese
from playwright.sync_api import expect, sync_playwright

shots = os.getenv("READER_SHOTS")
seen, fault, now = [], {}, {"access": "act-1", "refresh": "rft-1", "insta": "ig-1"}
cross = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*, Authorization", "Access-Control-Allow-Methods": "*"}


def service(route):
    request, where = route.request, urlsplit(route.request.url)
    def answer(value, status=200): route.fulfill(status=status, content_type="application/json", headers=cross, body=json.dumps(value))
    if request.method == "OPTIONS": return answer({})
    values, bearer = {name: value[0] for name, value in parse_qs(where.query).items()}, request.headers.get("authorization", "").removeprefix("Bearer ")
    seen.append((where.path, values, request.post_data))
    if fault.get(where.netloc): return answer(*fault[where.netloc])
    if "generativelanguage" in where.netloc:
        return answer({"candidates": [{"content": {"parts": [{"text": json.dumps(fault.get("picture", {"followers": 1200, "videos": [{"title": "新品开箱", "views": 15000}, {"title": "", "views": 9}]}))}]}}]})
    if "instagram" in where.netloc:
        if where.path == "/refresh_access_token":
            assert values == {"grant_type": "ig_refresh_token", "access_token": now["insta"]}, values
            now["insta"] = "ig-2"
            return answer({"access_token": "ig-2", "token_type": "bearer", "expires_in": 5184000})
        if bearer != now["insta"]: return answer({"error": {"message": "Invalid", "type": "OAuthException", "code": 190}}, 400)
        if where.path == "/v27.0/me": return answer({"data": [{"user_id": "17", "username": "real.shop", "followers_count": 3210}]})
        if where.path == "/v27.0/17/media": return answer({"data": [
            {"id": "m1", "caption": "唇釉试色 #lip", "media_type": "VIDEO", "permalink": "https://www.instagram.com/reel/m1/", "timestamp": "2026-12-20T01:00:00+0000", "like_count": 5, "comments_count": 2},
            {"id": "m2", "caption": "一张照片", "media_type": "IMAGE", "permalink": "https://www.instagram.com/p/m2/", "timestamp": "2026-12-19T01:00:00+0000"},
            {"id": "m3", "media_type": "VIDEO", "permalink": "javascript:alert(1)", "timestamp": "2026-12-18T01:00:00+0000"}]})
        if where.path == "/v27.0/m1/insights": return answer({"data": [{"name": "views", "values": [{"value": 7000}]}]})
        if where.path == "/v27.0/m3/insights": return answer({"error": {"message": "too old", "code": 100}}, 400)
    if where.path == "/v2/oauth/token/":
        form = {name: value[0] for name, value in parse_qs(request.post_data).items()}
        if form["client_secret"] != "sec": return answer({"error": "invalid_client", "error_description": "x"})
        if form["grant_type"] == "authorization_code":
            assert form["code"] == "co*de!1" and form["redirect_uri"] == "http://localhost:3455/callback/", form
            now["verifier"] = form["code_verifier"]
        elif form["refresh_token"] != now["refresh"]: return answer({"error": "invalid_grant"}, 400)
        else: now.update(access="act-2", refresh="rft-2")
        return answer({"access_token": now["access"], "expires_in": 7200, "refresh_token": now["refresh"], "open_id": "o"})
    if bearer != now["access"]: return answer({"error": {"code": "access_token_invalid", "message": "x"}, "data": {}}, 401)
    if where.path == "/v2/user/info/": return answer({"data": {"user": {"open_id": "o", "follower_count": 88000}}, "error": {"code": "ok"}})
    if where.path == "/v2/video/list/":
        body = request.post_data_json
        rows = [{"id": "t1", "title": "唇釉试色，真的不沾杯 #lip", "create_time": 1798000000, "share_url": "https://www.tiktok.com/@a/video/1", "view_count": 120000, "like_count": 9, "comment_count": 1, "duration": 30}] if not body.get("cursor") else [{"id": "t2", "title": "第二页", "create_time": 1797000000, "view_count": 5}]
        return answer({"data": {"videos": rows, "has_more": not body.get("cursor"), "cursor": 1797500000000}, "error": {"code": "ok"}})
    raise AssertionError(where)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    context = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True, locale="zh-CN", timezone_id="Asia/Kuala_Lumpur")
    page = context.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    context.route(re.compile(r"^https://(graph\.instagram\.com|open\.tiktokapis\.com|generativelanguage\.googleapis\.com)/"), service)
    context.route("https://www.tiktok.com/**", lambda route: route.fulfill(content_type="text/html", body="tiktok"))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("""document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()); hotKept('ai', 'ai-key');
      changeSoon(data => { data.videoAccounts = [{ id: 'i', place: 'instagram', name: '@old.name', created: 1 }, { id: 't', name: '@my.tok', created: 2 }, { id: 'f', place: 'facebook', name: 'mypage', created: 3 }];
        data.videos = [{ id: 'v', name: '唇釉试色', state: 'posted', date: iso(), byHand: { instagram: true, tiktok: true }, created: 1 }, { id: 'w', name: '新品开箱', state: 'posted', date: iso(), byHand: { facebook: true }, viewsAt: { facebook: 20000 }, views: 20000, created: 2 }]; }).then(() => openCreator('social'))""")
    card, form, status = page.locator("#creatorPage .shorts-card").first, page.locator("#libraryDialog .money-form"), page.locator("#libraryDialog [role=status]").first
    press = lambda where, name, which=0: where.get_by_role("button", name=name, exact=True).nth(which).tap()
    shot = lambda name: shots and page.screenshot(path=f"{shots}/{name}.png", full_page=True)
    expect(card).to_contain_text("@old.name")
    assert not seen

    # Instagram: a wrong token is told and not kept. The right one brings the numbers, and the name of the account it belongs to.
    press(card, "连接")
    form.get_by_label("密钥").fill("wrong")
    shot("own-instagram")
    press(form, "连接")
    expect(status).to_contain_text("重新连接")
    assert page.evaluate("hotKept('links')") is None
    form.get_by_label("密钥").fill(" ig-1 ")
    press(form, "连接")
    expect(card).to_contain_text("粉丝 3,210 · 最近视频播放 7,000")
    expect(card).to_contain_text("@real.shop")
    # A number that is not known is not shown as nothing watched.
    expect(card.locator(".money-row", has_text="短视频")).to_contain_text("—")
    page.wait_for_function("() => state.videos.find(video => video.id === 'v').viewsAt?.instagram === 7000")

    # TikTok: the login address carries the right check, the app may be closed in between, and a foreign answer is refused.
    press(card, "连接")
    login = form.get_by_role("link", name="登录 TikTok")
    login.tap()
    expect(status).to_contain_text("请先填")
    form.get_by_label("Client key").fill("key1")
    form.get_by_label("Client secret").fill("bad")
    address = login.get_attribute("href")
    with context.expect_page() as opened: login.tap()
    asked = {name: value[0] for name, value in parse_qs(urlsplit(address).query).items()}
    opened.value.close()
    assert (asked["client_key"], asked["scope"], asked["redirect_uri"], asked["code_challenge_method"]) == ("key1", "user.info.basic,user.info.stats,video.list", "http://localhost:3455/callback/", "S256"), asked
    shot("own-tiktok")
    page.reload()
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()); openCreator('social')")
    press(card, "连接")
    expect(form.get_by_label("Client key")).to_have_value("key1")
    back = form.get_by_label("最后那一页的网址")
    for wrong in ("", "hello", "http://localhost:3455/callback/?code=x&state=other"):
        back.fill(wrong)
        press(form, "连接")
        expect(status).to_contain_text("这个网址不对")
    back.fill(f"http://localhost:3455/callback/?code=co%2Ade%211&scopes=video.list&state={asked['state']}")
    press(form, "连接")
    expect(status).to_contain_text("Client secret 不对")
    form.get_by_label("Client secret").fill("sec")
    press(form, "连接")
    expect(card).to_contain_text("粉丝 88,000 · 最近视频播放 120,005")
    assert hashlib.sha256(now["verifier"].encode()).hexdigest() == asked["code_challenge"] and 43 <= len(now["verifier"]) <= 128
    # The title in TikTok is longer than the name here, and both places are added up.
    page.wait_for_function("() => state.videos.find(video => video.id === 'v').views === 127000")

    # A screenshot for Facebook: the person can correct it, and a number never gets smaller.
    with page.expect_file_chooser() as chooser: press(card, "从截图读数字")
    chooser.value.set_files({"name": "a.png", "mimeType": "image/png", "buffer": b"picture"})
    expect(form.get_by_label("新品开箱")).to_have_value("15000")
    assert "cGljdHVyZQ==" in seen[-1][2] and "Facebook" in seen[-1][2]
    form.get_by_label("粉丝").fill("1300")
    shot("own-picture")
    press(form, "保存")
    expect(card).to_contain_text("粉丝 1,300 · 最近视频播放 15,000 · 截图")
    assert page.evaluate("state.videos.find(video => video.id === 'w').views") == 20000
    fault["picture"] = {"videos": []}
    with page.expect_file_chooser() as chooser: press(card, "从截图读数字")
    chooser.value.set_files({"name": "a.png", "mimeType": "image/png", "buffer": b"picture"})
    expect(status).to_contain_text("看不清")
    page.evaluate("libraryDialog.close()")
    shot("own-accounts")

    # A day later the short TikTok token is over and Instagram's is a week old: both renew, and the new ones are kept.
    count = len(seen)
    page.evaluate("renderCreator()")
    page.wait_for_timeout(300)
    assert len(seen) == count
    page.evaluate("""() => { const links = hotKept('links'), own = hotKept('own'); links.i.renewed -= 8 * 864e5; links.t.until = 0; hotKept('links', links); for (const facts of Object.values(own)) facts.at -= 2 * 864e5; hotKept('own', own); renderCreator(); }""")
    page.wait_for_function("() => hotKept('links').i.token === 'ig-2' && hotKept('links').t.refresh === 'rft-2' && hotKept('links').t.access === 'act-2' && !ownReading")
    # A connection that ended is told once, at its own account, the old numbers stay, and it is not asked again and again.
    now["insta"] = "ended"
    press(card, "更新数字")
    expect(card.locator(".hot-fault")).to_have_text("连接过期了，请重新连接。")
    expect(card).to_contain_text("粉丝 3,210")
    expect(card).to_contain_text("粉丝 88,000")
    count = len(seen)
    page.evaluate("renderCreator()")
    page.wait_for_timeout(300)
    assert len(seen) == count
    # A link that is not Instagram's own is never offered.
    page.evaluate("openOwnVideo({ id: 'm3', name: 'x', link: 'javascript:alert(1)', views: 1, at: '2026-12-18T01:00:00+0000' }, 'instagram')")
    expect(form.get_by_role("link")).to_have_count(0)
    page.evaluate("libraryDialog.close()")

    # Nothing secret is in the notes, and what belongs to a removed account goes with it.
    everything = page.evaluate("JSON.stringify(state)")
    assert not [word for word in ("ig-2", "act-2", "rft-2", '"sec"', "key1") if word in everything]
    for language in ("ms", "en"):
        page.evaluate("language => { const picker = document.querySelector('#appLanguage'); picker.value = language; picker.dispatchEvent(new Event('change', { bubbles: true })); openCreator('social'); openOwnConnect(state.videoAccounts[1]); }", language)
        expect(form.get_by_label("Client key")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth && libraryDialog.scrollWidth <= libraryDialog.clientWidth"), language
        shot(f"own-{language}")
        page.evaluate("libraryDialog.close()")
    page.evaluate("changeSoon(data => { data.videoAccounts = data.videoAccounts.filter(account => account.id === 'f'); }).then(() => renderCreator())")
    page.wait_for_function("() => Object.keys(hotKept('links')).length === 0 && Object.keys(hotKept('own')).join() === 'f'")
    assert not errors, errors
    browser.close()
# The app and the desktop app may reach these places, and the desktop app opens the login page.
for file in ("dist/OwnNoted.html", "dist/android/index.html", "desktop/main.cjs"):
    assert "https://graph.instagram.com https://open.tiktokapis.com/v2/" in Path(file).read_text(), file
rule = re.search(r"/\^https:\\/\\/\(\?:www\\\.tiktok\\\.com\|www.*?\$/(?=\.test)", Path("desktop/main.cjs").read_text())[0]
check = f"const rule = {rule}; for (const url of JSON.parse(process.argv[1])) if (!rule.test(url)) throw Error(url); if (rule.test('https://www.tiktok.com.evil.com/')) throw Error('evil');"
subprocess.run(["node", "-e", check, json.dumps([address, "https://developers.tiktok.com/apps/", "https://developers.facebook.com/apps/", "https://www.instagram.com/reel/m1/"])], check=True)
print("Own accounts OK")
