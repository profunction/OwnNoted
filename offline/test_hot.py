"""Verify the ranking that fills itself, the teardown by an AI that watches the video, and the numbers of an own channel, against stand-ins for Google."""
import json
import os
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
import in_chinese
from playwright.sync_api import expect, sync_playwright

shots = os.getenv("READER_SHOTS")
TUBE, AI = "tube-key", "ai-key"
seen, fault = [], {}
ago = lambda days: (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
# id: title, days ago, views, followers of the channel, length
videos = {"aaaaaaaaaaa": ("大号视频", 6, 900000, 3000000, "PT45S"), "bbbbbbbbbbb": ("小号爆了", 2, 400000, 1000, "PT1M5S"), "ccccccccccc": ("太长的", 1, 5000000, 10, "PT3M50S"), "ddddddddddd": ("<b>坏标题</b>", 5, 100, 0, "PT30S")}
made = {"title": "AI 起的名", "pain": "嘴唇干，涂了显老", "hook": "一秒对比前后", "build": "0-3 秒对比，3-20 秒试色", "sell": "不沾杯", "ask": "点小黄车", "learn": "先给结果再讲原因", "said": "你是不是也这样", "shots": [{"at": "0:00", "show": "素颜", "say": "干到起皮？"}, {"at": "0:03", "show": "涂上"}]}


def google(route):
    request, where = route.request, urlsplit(route.request.url)
    values, key = {name: value[0] for name, value in parse_qs(where.query).items()}, request.headers.get("x-goog-api-key")
    body = request.post_data_json if request.method == "POST" else None
    seen.append((where.path, values, key, body))
    assert key not in request.url
    def answer(value, status=200): route.fulfill(status=status, content_type="application/json", headers={"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}, body=json.dumps(value))
    if request.method == "OPTIONS": return answer({})
    if key not in (TUBE, AI): return answer({"error": {"code": 400, "message": "API key not valid. Please pass a valid API key.", "details": [{"reason": "API_KEY_INVALID"}]}}, 400)
    if "generativelanguage" in where.netloc:
        if "generateContent" not in where.path: return answer({"models": [{"name": f"models/{name}"} for name in ("gemini-3.5-flash", "gemini-10.1-flash", "gemini-10.1-flash-lite")]})
        if fault.get("ai"): return answer(*fault["ai"])
        if "flash-latest" in where.path: return answer({"error": {"code": 404, "message": "not found"}}, 404)
        return answer({"candidates": [{"content": {"parts": [{"text": "thinking", "thought": True}, {"text": json.dumps(made)}]}}]})
    what = where.path.rsplit("/", 1)[-1]
    if fault.get("tube"): return answer(*fault["tube"])
    if what == "search": return answer({"items": [{"id": {"videoId": name}} for name in videos]})
    if what == "videos": return answer({"items": [{"id": name, "snippet": {"title": videos[name][0], "description": "介绍", "channelId": "ch" + name, "channelTitle": "频道", "publishedAt": ago(videos[name][1])}, "statistics": {"viewCount": str(videos[name][2]), "likeCount": "9", "commentCount": "3"}, "contentDetails": {"duration": videos[name][4]}} for name in values.get("id", "").split(",") if name in videos]})
    if what == "channels" and "forHandle" in values: return answer({"items": [{"id": "own", "statistics": {"subscriberCount": "1234", "viewCount": "56789"}, "contentDetails": {"relatedPlaylists": {"uploads": "UU"}}}]} if values["forHandle"] == "@my.shop" else {})
    if what == "channels": return answer({"items": [{"id": name, "statistics": {"subscriberCount": str(videos[name[2:]][3])}} for name in values["id"].split(",")]})
    if what == "playlistItems": return answer({"items": [{"contentDetails": {"videoId": "bbbbbbbbbbb"}}]})
    if what == "commentThreads": return answer({"items": [{"snippet": {"topLevelComment": {"snippet": {"textDisplay": "涂了还是很干"}}}}]})
    raise AssertionError(where)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True, locale="zh-CN", timezone_id="Asia/Kuala_Lumpur").new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route(re.compile(r"^https://(www|generativelanguage)\.googleapis\.com/"), google)
    page.route("https://i.ytimg.com/**", lambda route: route.fulfill(content_type="image/svg+xml", body='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="#a82a58"/></svg>'))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()); openCreator('home')")
    creator, dialog, form = page.locator("#creatorPage"), page.locator("#libraryDialog"), page.locator("#libraryDialog .money-form")
    press = lambda where, name: where.get_by_role("button", name=name, exact=True).tap()
    shot = lambda name: shots and page.screenshot(path=f"{shots}/{name}.png", full_page=True)

    assert page.evaluate("['https://youtu.be/aaaaaaaaaaa?t=1', 'https://www.youtube.com/watch?app=x&v=aaaaaaaaaaa', 'https://m.youtube.com/shorts/aaaaaaaaaaa', 'https://evil.com/youtu.be/aaaaaaaaaaa', 'https://www.tiktok.com/@a/video/1', ''].map(youtubeId)") == ["aaaaaaaaaaa"] * 3 + [""] * 3
    # Nothing is asked before there is a key, and a wrong key is told.
    press(creator, "开始设置")
    form.get_by_label("AI 钥匙").fill("wrong")
    form.get_by_label("YouTube 钥匙").fill(TUBE)
    assert not seen
    shot("hot-keys")
    press(form, "保存并试一试")
    expect(form.get_by_role("status")).to_contain_text("✗ AI 钥匙：钥匙不对")
    expect(form.get_by_role("status")).to_contain_text("✓ YouTube 钥匙：可以用")
    form.get_by_label("AI 钥匙").fill(f" {AI} ")
    press(form, "保存并试一试")
    expect(form.get_by_role("status")).to_contain_text("✓ AI 钥匙：可以用")
    assert "-key" not in page.evaluate("JSON.stringify(state)")
    page.evaluate("libraryDialog.close()")

    # The ranking comes by itself, without the long video, in three orders, and only once a day.
    press(creator, "看今天的爆款")
    rows = creator.locator(".hot-row")
    expect(rows).to_have_count(3)
    asked = next(values for path, values, *_ in seen if path.endswith("/search"))
    assert (asked["order"], asked["videoDuration"], asked["regionCode"], asked["type"]) == ("viewCount", "short", "MY", "video") and asked["publishedAfter"][:10] == ago(7)[:10], asked
    expect(rows.first).to_contain_text("小号爆了")
    creator.get_by_label("排序").select_option("views")
    expect(rows.first).to_contain_text("大号视频")
    creator.get_by_label("排序").select_option("small")
    expect(rows.first).to_contain_text("400×")
    expect(rows.last).to_contain_text("<b>坏标题</b>")
    count = len(seen)
    page.evaluate("openCreator('home')")
    page.evaluate("openHotBoard()")
    expect(rows).to_have_count(3)
    page.wait_for_timeout(300)
    assert len(seen) == count
    creator.get_by_label("加一个主题").fill("唇釉")
    press(creator, "加")
    expect(rows).to_have_count(3)
    assert [values["q"] for path, values, *_ in seen if path.endswith("/search")][-1] == "唇釉"
    shot("hot-board")

    # One press: the AI gets the video, not only its words, and everything is filled in. The old model name is replaced.
    rows.first.tap()
    press(form, "自动拆解")
    expect(form.get_by_label("痛点")).to_have_value(made["pain"])
    expect(form.get_by_label("开头")).to_have_value(made["hook"])
    source = form.get_by_label("视频内容").input_value()
    assert all(words in source for words in ("0:00 素颜 | 干到起皮？", "0:03 涂上", "你是不是也这样", "涂了还是很干")), source
    path, _, key, body = seen[-1]
    parts = body["contents"][0]["parts"]
    assert "gemini-10.1-flash:" in path and key == AI and parts[0] == {"fileData": {"fileUri": "https://www.youtube.com/watch?v=bbbbbbbbbbb"}} and "涂了还是很干" in parts[1]["text"], (path, parts)
    shot("hot-teardown")
    page.evaluate("libraryDialog.close()")
    expect(rows.first).to_contain_text("已拆解")
    # The rest in one go. A video that is already done is not made twice.
    press(creator, "把前 2 条全部自动拆解")
    page.wait_for_function("() => state.teardowns.length === 3 && !hotStep")
    page.evaluate("takeApart(hotKept('lists')[hotPlace()].rows.find(row => row.id === 'bbbbbbbbbbb'))")
    assert page.evaluate("state.teardowns.length") == 3

    # A pasted link and a file from the phone.
    page.evaluate("openCreator('teardowns')")
    shot("hot-auto")
    with page.expect_file_chooser() as chooser: press(creator, "选视频文件")
    chooser.value.set_files({"name": "tiktok.mp4", "mimeType": "video/mp4", "buffer": b"video bytes"})
    expect(form.get_by_label("标题", exact=True)).to_have_value("AI 起的名")
    assert seen[-1][3]["contents"][0]["parts"][0] == {"inlineData": {"mimeType": "video/mp4", "data": "dmlkZW8gYnl0ZXM="}}
    page.evaluate("libraryDialog.close()")
    # When it goes wrong, it says why, and keeps nothing.
    for value, words in ((({"error": {"code": 429, "message": "quota"}}, 429), "免费次数用完了"), (({"candidates": [{"finishReason": "SAFETY"}]}, 200), "看不到这条视频"), (({"candidates": [{"content": {"parts": [{"text": "not json"}]}}]}, 200), "没有拆成功")):
        fault["ai"] = value
        creator.get_by_label("YouTube 链接").fill("https://youtu.be/aaaaaaaaaaa")
        press(creator, "自动拆解")
        expect(dialog.get_by_role("status").first).to_contain_text(words)
        page.evaluate("libraryDialog.close()")
    fault.clear()
    assert page.evaluate("state.teardowns.length") == 4
    fault["tube"] = ({"error": {"code": 403, "message": "x", "errors": [{"reason": "accessNotConfigured"}]}}, 403)
    page.evaluate("openHotBoard()")
    press(creator, "重新找")
    expect(creator.locator(".hot-fault")).to_contain_text("还没开通")
    expect(rows).to_have_count(3)
    fault.clear()

    # Own accounts in one place. The channel's numbers come by themselves, also for a video with the same title.
    page.evaluate("""changeSoon(data => { data.videoAccounts = [{ id: 'y', place: 'youtube', name: '@my.shop', created: 1 }, { id: 't', name: 'my.tok', created: 2 }];
      data.videos = [{ id: 'v', name: '小号爆了!', state: 'posted', date: iso(), byHand: { youtube: true, tiktok: true }, viewsAt: { tiktok: 50 }, views: 50, account: 't', created: 1 }]; }).then(() => openCreator('social'))""")
    expect(creator).to_contain_text("粉丝 1,234 · 播放 56,789")
    page.wait_for_function("() => state.videos[0].views === 400050 && state.videos[0].viewsAt.youtube === 400000")
    assert creator.get_by_role("link", name="打开").evaluate_all("links => links.map(link => link.href)") == ["https://www.youtube.com/@my.shop", "https://www.tiktok.com/@my.tok"]
    shot("hot-accounts")
    for language in ("ms", "en"):
        for tab in ("market", "teardowns", "social"):
            page.evaluate("([language, tab]) => { const picker = document.querySelector('#appLanguage'); picker.value = language; picker.dispatchEvent(new Event('change', { bubbles: true })); openCreator(tab); }", [language, tab])
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (language, tab)
        shot(f"hot-{language}")
    assert not errors, errors
    browser.close()
# Both the page and the desktop app may reach exactly these two services.
for file in ("dist/OwnNoted.html", "dist/android/index.html", "desktop/main.cjs"):
    assert "https://www.googleapis.com/youtube/v3/ https://generativelanguage.googleapis.com/v1beta/" in Path(file).read_text(), file
print("Hot list and teardown OK")
