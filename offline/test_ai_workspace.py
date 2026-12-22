"""Check desktop routing to an Ollama-compatible fixture and workspace AI actions."""
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import re
from threading import Thread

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
            assert self.path == "/api/chat"
            request = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            requests.append(request)
            question = request["messages"][-1]["content"]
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


def check_ai_workspace(page):
    with ollama_fixture() as requests:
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
        pane.get_by_role("button", name="出一道题").click()
        pane.get_by_role("button", name="网页 AI", exact=True).click()
        modal = page.locator("#libraryDialog")
        preview = modal.get_by_label("AI 提示词").input_value()
        assert "周五提交方案" in preview and "无关笔记专用文字" not in preview
        assert not requests
        modal.get_by_role("button", name="关闭").click()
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
        page.locator("#adviceLocal summary").click()
        page.locator("#adviceRunLocal").click()
        expect(page.locator("#adviceAnswer")).to_contain_text("十分钟缓冲")
        assert "无关笔记专用文字" not in requests[-1]["messages"][-1]["content"]
        page.locator("#adviceSave").click()
        expect(page.locator("#notebookBody")).to_have_value(re.compile(r"\n先做优先项，再留十分钟缓冲。$"))

        page.locator('nav [data-view="8"]').click()
        page.locator(".daily-study-card").first.click()
        modal.get_by_role("button", name="动手练习", exact=True).click()
        modal.get_by_role("button", name="请 AI 辅导这节课").click()
        assert "一道题" in pane.locator("#workspacePrompt").input_value()
        expect(pane.get_by_label("关联笔记")).to_have_value("")
