"""Verify that one press in a project records, transcribes and summarizes a meeting."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from threading import Thread
import in_chinese
from playwright.sync_api import expect, sync_playwright

SOURCE = open("dist/OwnNoted.html", encoding="utf-8").read()
# The desktop app is the same page served from ownnoted:// with local services.
DESKTOP = SOURCE.replace('const desktopAI = location.protocol === "ownnoted:"', "const desktopAI = true")
assert DESKTOP != SOURCE
REPLY = {"allowed": True, "text": "周五前由小林发报价。", "answer": "摘要：周五前发报价。"}


class Handler(BaseHTTPRequestHandler):
    def reply(self, content, kind):
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self):
        if self.path.startswith("/api/"):
            self.reply(json.dumps(REPLY).encode(), "application/json")
        elif self.path.endswith("worklet.js"):
            self.reply(open("public/meeting-capture-worklet.js", "rb").read(), "text/javascript")
        else:
            self.reply((DESKTOP if self.path == "/desktop" else SOURCE).encode(), "text/html; charset=utf-8")

    def do_POST(self):
        self.rfile.read(int(self.headers["Content-Length"]))
        self.reply(json.dumps(REPLY).encode(), "application/json")

    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
Thread(target=server.serve_forever, daemon=True).start()

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.getenv("CHROME", "/usr/bin/chromium"),
        args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
    )
    for desktop in (False, True):
        page = browser.new_context(bypass_csp=desktop, viewport={"width": 1000, "height": 850}).new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(f"http://127.0.0.1:{server.server_port}/{'desktop' if desktop else ''}")
        page.wait_for_function("() => typeof state === 'object'")
        page.evaluate("""() => change(data => { data.agents = [{ id: 'a', name: '工作', projects: [{ id: 'p', name: '网站' }] }]; })""")
        page.evaluate("() => { selectProject('p'); show(6); }")
        page.click("#projectMeeting")
        page.wait_for_function("() => state.items.some(item => item.templateId === 'meeting' && item.project === 'p')")
        if not desktop:
            expect(page.locator("#meetingCaptureBar")).to_be_hidden()
            assert not errors, errors
            continue
        bar = page.locator("#meetingCaptureBar")
        expect(bar).to_contain_text("会议录音中")
        expect(page.locator("#projectMeeting")).to_be_disabled()
        page.wait_for_timeout(1500)
        if os.getenv("READER_SHOTS"):
            page.screenshot(path=os.environ["READER_SHOTS"] + "/meeting.png")
        bar.get_by_role("button", name="结束录音并生成摘要").click()
        expect(bar).to_contain_text("逐字稿与会议摘要已保存")
        assert page.evaluate("state.items.filter(item => item.project === 'p').length") == 3
        assert "小林" in page.evaluate("state.items.find(item => item.recordingOf).body")
        page.evaluate("() => render()")
        expect(page.locator("#content")).to_contain_text("周五前发报价")
        expect(page.locator("#projectMeeting")).to_be_enabled()
        page.locator("#content .edit").filter(has_text="会议摘要").click()
        assert page.evaluate("view === 1 && state.items.find(item => item.id === notebookSelection).summaryOfTranscript")
        assert not errors, errors
    print("Project meeting recording, transcript and summary OK")
