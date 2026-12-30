"""Verify posting to social media: the real code of the phone and the desktop app talks to a stand-in for Postiz."""
import json
import os
import re
import subprocess
import tempfile
import threading
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

shots, root = os.getenv("READER_SHOTS"), Path(__file__).resolve().parent.parent
KEY, seen, posts, fault = "test-key", [], [], {}
channels = [{"id": "c1", "name": "my.shop", "identifier": "tiktok", "disabled": False}, {"id": "c2", "name": "My Shop", "identifier": "youtube", "disabled": False},
            {"id": "c3", "name": "old.shop", "identifier": "instagram", "disabled": True}, {"id": "c4", "name": "board", "identifier": "pinterest", "disabled": False}]


class Postiz(BaseHTTPRequestHandler):
    def log_message(self, *args): pass

    def answer(self, body, status=200):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do(self):
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        path = self.path.removeprefix("/public/v1")
        seen.append((self.command, path, self.headers.get("Content-Type"), body))
        if path == self.path: return self.answer({}, 404)
        if self.headers.get("Authorization") != KEY: return self.answer({"msg": "Invalid API key"}, 401)
        if path == "/integrations": return self.answer(channels)
        if path == "/upload": return self.answer({"id": "m1", "path": "https://uploads.postiz.com/m1.mp4"}, 201)
        if path.startswith("/posts?"): return self.answer({"posts": posts})
        if path.startswith("/analytics/post/"): return self.answer([{"label": "Views", "data": [{"total": "1200", "date": "2026-01-01"}]}, {"label": "Likes", "data": [{"total": "90", "date": "2026-01-01"}]}])
        if self.command == "DELETE":
            posts[:] = [post for post in posts if post["id"] != path.split("/")[-1]]
            return self.answer({"id": "gone"})
        if path == "/posts":
            if fault.pop("post", None):
                # The post is taken, and then the line breaks.
                self.close_connection = True
                return self.connection.close()
            made = json.loads(body)
            answer = []
            for post in made["posts"]:
                channel = next(channel for channel in channels if channel["id"] == post["integration"]["id"])
                posts.append({"id": f"p{len(seen)}{channel['id']}", "content": post["value"][0]["content"], "publishDate": made["date"], "state": "QUEUE",
                              "integration": {"id": channel["id"], "providerIdentifier": channel["identifier"], "name": channel["name"]}})
                answer.append({"postId": posts[-1]["id"], "integration": channel["id"]})
            return self.answer(answer, 201)
        self.answer({}, 404)
    do_GET = do_POST = do_DELETE = do


server = ThreadingHTTPServer(("127.0.0.1", 0), Postiz)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
address = base + "/public/v1"
box = tempfile.TemporaryDirectory()
video = Path(box.name, "my video.mp4")
video.write_bytes(os.urandom(300_000))

# The desktop part, started anew for every question, so that what it keeps is read back from the disk.
DESK = """const social=require(process.argv[1])({file:process.argv[2],seal:text=>Buffer.from(text).reverse(),unseal:sealed=>Buffer.from(sealed).reverse().toString()});
const [what,...values]=process.argv.slice(3);
Promise.resolve().then(()=>social[what](...values)).then(answer=>console.log(JSON.stringify(answer??null)),error=>{console.log("refused: "+error.message);});"""
kept = Path(box.name, "social.key")


def desk(*values):
    out = subprocess.run(["node", "-e", DESK, str(root / "desktop/social.cjs"), str(kept), *values], capture_output=True, text=True, timeout=30)
    assert not out.returncode, out.stderr
    return out.stdout.strip() if out.stdout.startswith("refused") else json.loads(out.stdout)


# The phone part, compiled on its own.
Path(box.name, "Try.java").write_text("""package com.profunction.ownnoted;
import java.io.*;
public class Try { public static void main(String[] a) throws Exception {
  try {
    if (a[0].equals("upload")) { File f = new File(a[3]); try (InputStream in = new FileInputStream(f)) {
      System.out.print(Postiz.upload(a[1], a[2], f.getName(), "video/mp4", in, a[4].equals("known") ? f.length() : 0, part -> { })); } }
    else System.out.print(Postiz.call(a[1], a[2], a[3], a[4], a.length > 5 ? a[5] : ""));
  } catch (IOException fault) { System.out.print("refused: " + fault.getMessage()); } } }""")
subprocess.run(["javac", "-d", box.name, str(root / "android/app/src/main/java/com/profunction/ownnoted/Postiz.java"), str(Path(box.name, "Try.java"))], check=True, timeout=90)


def phone(*values):
    return subprocess.run(["java", "-cp", box.name, "com.profunction.ownnoted.Try", *values], capture_output=True, text=True, check=True, timeout=30).stdout


def uploaded():
    how, path, kind, body = seen[-1]
    assert (how, path) == ("POST", "/upload") and kind.startswith("multipart/form-data"), (how, path, kind)
    edge = re.search("boundary=(.+)", kind)[1].encode()
    head, data = body.split(b"--" + edge)[1].split(b"\r\n\r\n", 1)
    assert data[:-2] == video.read_bytes() and b'name="file"' in head and b".mp4" in head and b"video/mp4" in head, head


assert desk("connect", address, "wrong")["status"] == 401 and not kept.exists()
assert desk("connect", address, f" {KEY} ")["status"] == 200 and KEY.encode() not in kept.read_bytes()
assert desk("address") == address and "tiktok" in desk("call", "GET", "/integrations")["body"]
assert phone("call", address, "wrong", "GET", "/integrations").startswith("401\n")
assert phone("call", address, KEY, "GET", "/integrations").startswith("200\n[")
assert phone("call", address, KEY, "DELETE", "/posts/none").startswith("200\n")
assert desk("upload", str(video))["status"] == 201
uploaded()
assert phone("upload", address, KEY, str(video), "known").startswith("201\n")
uploaded()
# Nothing else can be asked, and the key goes to no other kind of address.
count = len(seen)
for method, path in (("GET", "/user"), ("DELETE", "/integrations/c1"), ("PUT", "/posts"), ("GET", "/posts/../../admin"), ("GET", "/integrations\n"), ("POST", "/posts/x")):
    assert desk("call", method, path, "{}") == "refused: Not allowed" and phone("call", address, KEY, method, path) == "refused: Not allowed", (method, path)
for bad in ("http://example.com/public/v1", "https://a@example.com/public/v1", "https://example.com/other", "file:///public/v1", ""):
    assert desk("connect", bad, KEY).startswith("refused") and phone("call", bad, KEY, "GET", "/integrations").startswith("refused"), bad
assert len(seen) == count
desk("forget")
assert not kept.exists() and desk("address") == ""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    context = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True, locale="zh-CN", timezone_id="Asia/Kuala_Lumpur")
    page = context.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())

    # One list, because older versions of Playwright hand over only the first value.
    def bridge(call):
        what, *values = call
        answer = desk(what, *([str(video)] if what == "upload" else values))
        if isinstance(answer, str) and answer.startswith("refused"): raise RuntimeError(answer)
        return answer
    page.expose_function("desk", bridge)

    def open_page(bridged=True):
        page.goto((root / "dist/OwnNoted.html").as_uri())
        page.wait_for_function("() => typeof state === 'object' && state")
        page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close())")
        if bridged:
            page.evaluate("window.ownNotedSocial = { address: () => desk(['address']), connect: (address, key) => desk(['connect', address, key]), forget: () => desk(['forget']), call: (method, path, body) => desk(['call', method, path, body || '']), upload: () => desk(['upload']) }")
        page.evaluate("openCreator('social')")
    creator, form = page.locator("#creatorPage"), page.locator("#libraryDialog .money-form")
    press = lambda where, name: where.get_by_role("button", name=name, exact=True).tap()
    shot = lambda name: shots and page.screenshot(path=f"{shots}/{name}.png", full_page=True)

    open_page(False)
    expect(creator).to_contain_text("要用手机应用或电脑版")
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
    form.get_by_label("Instagram 已发").uncheck()
    page.wait_for_function("() => state.videos[0].state === 'ready'")
    # On the phone the video goes through the phone's own share window.
    page.evaluate("window.shared = []; window.ownNotedShareVideo = async words => { shared.push(words); return true; }; openSocialPost(state.videos[0])")
    form.get_by_role("button", name="去发").first.tap()
    page.wait_for_function("() => shared[0] === '好显白'")
    page.evaluate("libraryDialog.close(); delete window.ownNotedShareVideo; changeSoon(data => { data.videos = []; })")

    open_page()
    shot("social-start")
    creator.get_by_label("Postiz 密钥").fill("wrong")
    creator.get_by_text("我用自己的服务器").tap()
    creator.get_by_label("Postiz 地址").fill(base)
    shot("social-connect")
    press(creator, "连接")
    expect(creator.get_by_role("status")).to_contain_text("密钥不对")
    creator.get_by_label("Postiz 密钥").fill(KEY)
    press(creator, "连接")
    expect(creator).to_contain_text("my.shop")
    expect(creator).to_contain_text("要到 Postiz 重新登录")
    expect(creator).to_contain_text("请在 Postiz 里发")
    assert KEY not in page.evaluate("JSON.stringify(state) + JSON.stringify(localStorage)")

    # What a platform would refuse is found before anything is sent.
    press(creator, "发一条")
    expect(form.get_by_label("Instagram · old.shop")).to_be_disabled()
    expect(form.get_by_text("board")).to_have_count(0)
    send, note = form.locator(".primary"), form.get_by_role("status")
    count = len(seen)
    send.tap()
    expect(note).to_contain_text("请选要发到哪个账号")
    form.get_by_label("TikTok · my.shop").check()
    form.get_by_label("YouTube · My Shop").check()
    form.get_by_label("文案").fill("窗边试唇釉 #唇釉")
    send.tap()
    for words in ("要先选视频", "请写标题", "请选怎样发"): expect(note).to_contain_text(words)
    assert len(seen) == count
    form.locator(".social-pick").tap()
    expect(form.locator(".social-pick")).to_contain_text("视频已送上")
    form.get_by_label("标题", exact=True).fill("唇釉试色")
    form.get_by_label("TikTok 怎样发").select_option("SELF_ONLY")
    form.get_by_label("推广", exact=True).select_option("paid")
    form.get_by_label("哪天几点").fill("2020-01-01T20:00")
    send.tap()
    expect(note).to_contain_text("有佣金的推广不能只给自己看")
    expect(note).to_contain_text("时间已经过了")
    form.get_by_label("TikTok 怎样发").select_option("PUBLIC_TO_EVERYONE")
    day = (datetime.now(timezone(timedelta(hours=8))) + timedelta(days=2)).strftime("%Y-%m-%d")
    form.get_by_label("哪天几点").fill(f"{day}T20:00")
    expect(send).to_have_text("排到 2 个账号")
    shot("social-post")
    send.tap()
    expect(creator.locator(".social-post", has_text="窗边试唇釉")).to_have_count(2)
    made = [json.loads(body) for how, path, _, body in seen if (how, path) == ("POST", "/posts")]
    assert len(made) == 1 and made[0]["type"] == "schedule" and made[0]["date"] == f"{day}T12:00:00.000Z", made
    tiktok, youtube = made[0]["posts"]
    assert tiktok["value"][0]["image"] == [{"id": "m1", "path": "https://uploads.postiz.com/m1.mp4"}], tiktok
    assert tiktok["settings"]["privacy_level"] == "PUBLIC_TO_EVERYONE" and tiktok["settings"]["brand_content_toggle"] is True and tiktok["settings"]["content_posting_method"] == "DIRECT_POST", tiktok
    assert youtube["settings"] == {"__type": "youtube", "title": "唇釉试色", "type": "public", "tags": []}, youtube
    shot("social")

    # The same video cannot go to the same account twice.
    page.evaluate("openSocialPost(state.videos[0])")
    expect(form.get_by_label("TikTok · my.shop")).to_be_disabled()
    page.evaluate("libraryDialog.close()")

    # It counts as posted once every platform has it, and then its numbers come in.
    assert page.evaluate("state.videos[0].state") == "ready"
    posts[0].update(state="PUBLISHED", releaseURL="https://www.tiktok.com/@my.shop/video/1")
    press(creator, "刷新")
    expect(creator).to_contain_text("已发")
    assert page.evaluate("state.videos[0].state") == "ready"
    posts[1].update(state="PUBLISHED", releaseURL="https://youtu.be/1")
    press(creator, "刷新")
    page.wait_for_function("() => state.videos[0].state === 'posted'")
    press(creator, "更新播放和点赞")
    page.wait_for_function("() => state.videos[0].views === 2400 && state.videos[0].likes === 180")

    # A broken line: it may have gone out, so a second press is not possible. Nothing is sent again on its own.
    press(creator, "发一条")
    form.get_by_label("YouTube · My Shop").check()
    form.locator(".social-pick").tap()
    expect(form.locator(".social-pick")).to_contain_text("视频已送上")
    form.get_by_label("标题", exact=True).fill("第二条")
    fault["post"], count = True, sum(path == "/posts" for _, path, _, _ in seen)
    send.tap()
    expect(note).to_contain_text("可能已经送出了")
    expect(send).to_be_disabled()
    assert sum(path == "/posts" for _, path, _, _ in seen) == count + 1
    page.evaluate("libraryDialog.close()")

    # To the TikTok inbox: posted only by the person, so it stays "ready". Then a waiting post is cancelled.
    page.evaluate("changeSoon(data => data.videos.unshift({ id: 'v2', name: '第三条', caption: '收件箱', state: 'ready', created: 1, media: { id: 'm1', path: 'https://uploads.postiz.com/m1.mp4' } })).then(() => openSocialPost(state.videos[0]))")
    form.get_by_label("TikTok · my.shop").check()
    form.get_by_label("TikTok 怎样发").select_option("UPLOAD")
    expect(form.get_by_label("推广", exact=True)).to_be_hidden()
    send.tap()
    row = creator.locator(".social-post", has_text="收件箱")
    expect(row).to_have_count(1)
    posts[-1]["state"] = "PUBLISHED"
    press(creator, "刷新")
    expect(row).to_contain_text("等你发")
    assert page.evaluate("state.videos.find(video => video.id === 'v2').state") == "ready"
    posts[-1]["state"] = "QUEUE"
    press(creator, "刷新")
    press(row, "取消")
    expect(row).to_have_count(0)
    page.wait_for_function("() => !state.videos.find(video => video.id === 'v2').sent.length")

    for language in ("ms", "en"):
        page.evaluate("language => { const picker = document.querySelector('#appLanguage'); picker.value = language; picker.dispatchEvent(new Event('change', { bubbles: true })); openCreator('social'); }", language)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        shot(f"social-{language}")
    page.evaluate("openCreator('home')")
    assert page.locator(".shorts-home").count() == 1
    open_page()
    creator.locator(".social-post").first.wait_for()
    page.evaluate("ownNotedSocial.forget()")
    assert not kept.exists() and not errors, errors
    browser.close()
server.shutdown()
print("Social media OK")
