"""Check desktop routing to an Ollama-compatible fixture and workspace AI actions."""
import base64
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
from threading import Thread

import in_chinese
from playwright.sync_api import expect


@contextmanager
def ollama_fixture():
    requests = []

    class Handler(BaseHTTPRequestHandler):
        def reply(self, data):
            payload = json.dumps(data).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def do_GET(self):
            assert self.path == "/api/tags"
            self.reply({"models": [{"name": "qwen2.5:3b"}]})

        def do_POST(self):
            request = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            requests.append(request)
            if self.path == "/api/pull":
                self.reply({"status": "success"})
                return
            assert self.path == "/api/chat"
            question = request["messages"][-1]["content"]
            if request.get("format") == "json":
                action = "open_note" if "打开 AI 测试会议" in question else "create_note"
                answer = json.dumps({"action": action, "id": "ai-test-note", "title": "AI 整理结果", "body": "周五提交。"})
            else:
                answer = (
                    '{"question":"会议约定了什么？","answer":"周五提交方案。"}'
                    if "返回 JSON" in question else "先做优先项，再留十分钟缓冲。"
                )
            self.reply({"message": {"content": answer}})

        def log_message(self, *_):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 11434), Handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield requests
        finally:
            server.shutdown()
            thread.join()


def prepare_meeting_audio(page, voice_sample):
    page.evaluate("""encoded => {
      const fetchNative = window.fetch.bind(window);
      window.fetch = (url, options) => url === "/api/microphone"
        ? Promise.resolve(Response.json({allowed: true})) : fetchNative(url, options);
      navigator.mediaDevices.getUserMedia = async () => {
        const context = new AudioContext();
        const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
        const buffer = await context.decodeAudioData(bytes.buffer);
        const output = context.createMediaStreamDestination();
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(output);
        window.playTestMeeting = async () => {
          await context.resume();
          await new Promise(resolve => { source.onended = resolve; source.start(); });
        };
        window.closeTestMeetingAudio = () => context.close();
        return output.stream;
      };
    }""", base64.b64encode(Path(voice_sample).read_bytes()).decode())


def check_ai_workspace(page, voice_sample):
    with ollama_fixture() as requests:
        page.set_viewport_size({"width": 1280, "height": 900})  # In a small window the other pages are behind ☰.
        page.evaluate("""async () => {
          await change(data => data.items.unshift(
            {id: "ai-test-note", title: "AI 测试会议", body: "周五提交方案。", templateId: "meeting", kind: 0, created: Date.now()},
            {id: "ai-other-note", title: "另一篇笔记", body: "无关笔记专用文字", kind: 0, created: Date.now()}
          ));
          goToNote("ai-test-note");
        }""")
        page.locator('#featureLinks [data-view="4"]').click()
        pane = page.locator(".workspace-home-main")
        expect(pane.get_by_label("关联笔记")).to_have_value("ai-test-note")
        expect(pane.get_by_role("button", name="整理会议纪要")).to_be_visible()
        pane.get_by_role("button", name="检查本机 AI").click()
        expect(pane.get_by_text("本机模型已就绪 · qwen2.5:3b")).to_be_visible()
        pull = pane.get_by_role("button", name="下载本机模型", exact=True)
        if pull.count():
            pull.click()
            expect(pane.get_by_text("本机模型已就绪 · qwen2.5:3b")).to_be_visible()
            assert requests.pop() == {"model": "qwen2.5:3b", "stream": False}
        pane.get_by_role("button", name="出一道题").click()
        modal = page.locator("#libraryDialog")
        expect(pane.get_by_role("button", name="网页 AI", exact=True)).to_have_count(0)
        assert not requests
        pane.get_by_role("button", name="发送", exact=True).click()
        expect(pane.get_by_role("button", name="制作复习卡")).to_be_visible()
        assert requests[-1]["model"] == "qwen2.5:3b"
        question = requests[-1]["messages"][-1]["content"]
        assert "周五提交方案" in question and "无关笔记专用文字" not in question
        pane.get_by_role("button", name="制作复习卡").click()
        expect(modal).to_contain_text("制作复习卡")
        modal.get_by_role("button", name="关闭").click()
        pane.get_by_role("button", name="把回答存为笔记").click()
        expect(page.locator("#notebookBody")).to_have_value(
            re.compile(r'\n\{"question":"会议约定了什么？","answer":"周五提交方案。"\}$')
        )

        page.locator('nav [data-view="7"]').click()
        page.locator('#featureLinks [data-view="9"]').click()
        page.locator("#adviceRunLocal").click()
        expect(page.locator("#adviceAnswer")).to_contain_text("十分钟缓冲")
        assert "无关笔记专用文字" not in requests[-1]["messages"][-1]["content"]
        page.locator("#adviceSave").click()
        expect(page.locator("#notebookBody")).to_have_value(re.compile(r"\n先做优先项，再留十分钟缓冲。$"))

        page.locator('nav [data-view="11"]').click()
        page.locator('#openLearningArchive').click()
        page.locator(".daily-study-card").first.click()
        modal.get_by_role("button", name="动手练习", exact=True).click()
        modal.get_by_role("button", name="请 AI 辅导这节课").click()
        assert "一道题" in pane.locator("#workspacePrompt").input_value()
        expect(pane.get_by_label("关联笔记")).to_have_value("")
        pane.get_by_role("button", name="整理资料").click()
        source = "项目蓝鲸将于周二确认预算，陈美负责整理三份报价。\n" + "补充细节。" * 60
        modal.get_by_label("打开文本文件").set_input_files({
            "name": "meeting-material.txt", "mimeType": "text/plain", "buffer": source.encode(),
        })
        expect(modal.get_by_label("原始资料")).to_have_value(source)
        modal.get_by_label("整理方式").select_option("待办清单")
        modal.get_by_role("button", name="生成对话草稿").click()
        assert pane.locator("#workspacePrompt").input_value().endswith(source)

        page.evaluate('goToNote("ai-test-note")')
        prepare_meeting_audio(page, voice_sample)
        page.get_by_role("button", name="开始会议录音").click()
        bar = page.locator("#meetingCaptureBar")
        expect(bar).to_contain_text("会议录音中")
        page.evaluate("window.playTestMeeting()")
        bar.get_by_role("button", name="结束录音并生成摘要").click()
        expect(bar).to_contain_text("逐字稿与会议摘要已保存", timeout=120000)
        assert "yellow lamps" in requests[-1]["messages"][-1]["content"].lower()
        page.get_by_role("button", name="打开逐字稿").click()
        expect(page.locator("#notebookBody")).to_have_value(re.compile("yellow lamps", re.I))
        page.evaluate("window.closeTestMeetingAudio()")
        page.locator('nav [data-view="10"]').click()
        page.locator(".workspace-sidebar").get_by_role("button", name="对话", exact=True).click()
        pane.locator("#workspacePrompt").fill("把讨论整理成一篇笔记")
        pane.get_by_role("button", name="让 AI 执行").click()
        expect(modal.get_by_label("标题")).to_have_value("AI 整理结果")
        assert not page.evaluate('state.items.some(note => note.title === "AI 整理结果")')
        modal.get_by_role("button", name="确认执行").click()
        expect(page.locator("#notebookBody")).to_have_value("AI 整理结果\n周五提交。")
        page.locator('nav [data-view="10"]').click()
        page.locator(".workspace-sidebar").get_by_role("button", name="对话", exact=True).click()
        pane.locator("#workspacePrompt").fill("打开 AI 测试会议")
        pane.get_by_role("button", name="让 AI 执行").click()
        expect(modal).to_contain_text("AI 测试会议")
        modal.get_by_role("button", name="确认执行").click()
        expect(page.locator("#notebookBody")).to_have_value(re.compile("AI 测试会议"))
