"""Verify what Jarvis understands, does and says."""
import json
import os
import re
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

# Thursday 24 December 2026, 10:15.
NOW = "new Date(2026, 11, 24, 10, 15)"
CASES = [
    ("明天下午三点跟客户开会", dict(type="event", date="2026-12-25", minute=900, title="跟客户开会")),
    ("贾维斯，提醒我后天早上九点半交报告。", dict(type="event", date="2026-12-26", minute=570, title="交报告")),
    ("下周一14:30面试两个小时", dict(type="event", date="2026-12-28", minute=870, duration=120, title="面试")),
    ("周五晚上八点看电影", dict(type="event", date="2026-12-25", minute=1200, title="看电影")),
    ("周二十点开会", dict(type="event", date="2026-12-29", minute=600, title="开会")),
    ("九点吃早餐", dict(type="event", date="2026-12-25", minute=540, title="吃早餐")),
    ("今晚十一点二十分睡觉", dict(type="event", date="2026-12-24", minute=1400, title="睡觉")),
    ("三十分钟后提醒我关火", dict(type="event", date="2026-12-24", minute=645, title="关火")),
    ("1月5号中午12点吃饭", dict(type="event", date="2027-01-05", minute=720, title="吃饭")),
    ("提醒我交电费", dict(type="todo", title="交电费")),
    ("提醒我明天交电费", dict(type="goal", date="2026-12-25", title="交电费")),
    ("記一下買牛奶", dict(type="note", title="买牛奶")),
    ("今天有什么安排", dict(type="agenda", date="2026-12-24")),
    ("明天有什么会议", dict(type="agenda", date="2026-12-25")),
    ("有什么待办", dict(type="todos")),
    ("在网站项目记录客户同意报价", dict(type="project", project="网站", title="客户同意报价")),
    ("开始会议", dict(type="meeting")), ("开始开会", dict(type="meeting")), ("开始专注", dict(type="focus")),
    ("打开书架", dict(type="open", view=11)), ("搜索报价", dict(type="search", query="报价")),
    ("现在几点", dict(type="clock")), ("撤销", dict(type="undo")), ("谢谢", dict(type="stop")), ("Jarvis", dict(type="hello")),
    ("为什么天空是蓝色的", dict(type="unknown")),
    ("Hey Jarvis, meet the client tomorrow at 3 pm", dict(type="event", date="2026-12-25", minute=900, title="meet the client")),
    ("Remind me to call mum in 20 minutes", dict(type="event", date="2026-12-24", minute=635, title="call mum")),
    ("Remind me to pay the bill", dict(type="todo", title="pay the bill")),
    ("Dentist next Monday at 9:30 am for an hour", dict(type="event", date="2026-12-28", minute=570, duration=60, title="Dentist")),
    ("take a note buy milk", dict(type="note", title="buy milk")), ("what's on today", dict(type="agenda", date="2026-12-24")),
    ("open books", dict(type="open", view=11)),
]
BRIDGE = """
window.calls = []; window.sentences = [];
window.OwnNotedAndroid = new Proxy({
  voices: () => JSON.stringify([{ name: 'zh', voiceURI: 'zh', lang: 'zh-CN', localService: true }]),
  speak(id, text) { calls.push(['speak', text]); setTimeout(() => ownNotedReply(id, true, '')); },
  listen(id) { const text = sentences.shift(); setTimeout(() => { if (text) { ownNotedHeard(text.slice(0, 2)); ownNotedReply(id, true, text); } else ownNotedReply(id, false, 'silence'); }); },
  setReminders(list) { calls.push(['reminders', JSON.parse(list)]); },
}, { get: (target, name) => target[name] || (() => {}) });
"""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    context = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True)
    context.add_init_script(BRIDGE)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    wrong = []
    for text, wanted in CASES:
        got = page.evaluate(f"text => understandJarvis(text, {NOW})", text)
        if any(got.get(key) != value for key, value in wanted.items()):
            wrong.append((text, wanted, got))
    assert not wrong, "\n".join(map(str, wrong))
    # A larger set of natural Malaysian-style speech. A few sentences may be missed, but almost never misread.
    sentences = json.loads(Path("offline/jarvis_sentences.json").read_text())
    results = page.evaluate(f"list => list.map(text => understandJarvis(text, {NOW}))", [text for text, _ in sentences])
    plain = lambda value: re.sub(r"\s+", "", str(value or "")).lower()
    missed, misread = [], []
    for (text, wanted), got in zip(sentences, results):
        if got["type"] not in wanted["type"]:
            (missed if got["type"] in ("unknown", "whichTime") else misread).append((text, got))
        elif got["type"] != "unknown":
            for key, value in wanted.items():
                options = value if isinstance(value, list) else [value]
                if key != "type" and plain(got.get(key)) not in map(plain, options):
                    (missed if key in ("title", "query", "project") else misread).append((text, got))
                    break
    print(f"{len(sentences) - len(missed) - len(misread)} of {len(sentences)} sentences understood")
    assert len(missed) <= 8 and len(misread) <= 1, (missed, misread)

    page.evaluate("change(data => { data.agents = [{ id: 'a', name: '工作', projects: [{ id: 'p', name: '网站' }] }]; })")
    page.evaluate("sentences.push('后天下午三点跟客户开会', '后天下午三点看牙医', '在网站项目记录客户同意报价', '后天有什么安排')")
    page.locator("#jarvisButton").tap()
    expect(page.locator("#jarvisStatus")).to_contain_text("还在听")
    expect(page.locator("#jarvisMic")).to_have_attribute("aria-checked", "true")
    page.locator("#jarvisMic").tap()
    replies = page.locator(".jarvis-reply")
    expect(replies).to_have_count(4)
    assert "下午3点" in replies.nth(0).inner_text() and "已经有「跟客户开会」" in replies.nth(1).inner_text()
    assert "已记到「网站」" in replies.nth(2).inner_text() and "1个安排" in replies.nth(3).inner_text()
    event = page.evaluate("state.items.find(item => item.title === '跟客户开会')")
    assert event["kind"] == 2 and event["time"] == "15:00"
    assert page.evaluate("calls.filter(call => call[0] === 'reminders').at(-1)[1].map(entry => entry.title)").count("跟客户开会") == 1
    if os.getenv("READER_SHOTS"):
        page.screenshot(path=os.environ["READER_SHOTS"] + "/jarvis.png")

    def type_text(text):
        count = replies.count()
        page.fill("#jarvisText", text)
        page.locator("#jarvisForm button").tap()
        expect(replies).to_have_count(count + 1)
        return replies.last.inner_text()

    assert "待办" in type_text("提醒我交电费")
    assert "已撤销" in type_text("撤销")
    assert not page.evaluate("state.items.some(item => item.title === '交电费')")
    # Undo never removes work added later, and never guesses.
    type_text("记一下客户报价")
    page.evaluate("change(data => { data.items.find(item => item.title === '客户报价').body = '很长的内容'; })")
    assert "没有删除" in type_text("撤销")
    assert page.evaluate("state.items.some(item => item.body === '很长的内容')")
    type_text("不对称加密是什么")
    assert page.evaluate("state.items.some(item => item.body === '很长的内容')")
    count = page.evaluate("state.items.length")
    assert "没有动任何内容" in type_text("取消")
    assert page.evaluate("state.items.length") == count
    assert "目标" in type_text("提醒我明天交电费")
    assert page.evaluate("Object.values(state.goals).flat().some(goal => goal.title === '交电费')")
    assert "ChatGPT" in type_text("为什么天空是蓝色的")
    page.locator("#jarvisLog").get_by_role("button", name="存成笔记").tap()
    page.wait_for_function("() => state.items.some(item => item.title === '为什么天空是蓝色的')")
    page.fill("#jarvisText", "开始会议")
    page.locator("#jarvisForm button").tap()
    page.wait_for_function("() => !jarvisDialog.open && view === 1 && state.items[0].templateId === 'meeting'")
    # Back asks before it drops typed text.
    page.evaluate("openQuickCapture()")
    field = page.locator("dialog[open] textarea, dialog[open] input:not([type])").first
    page.wait_for_timeout(50)
    field.fill("还没保存")
    page.once("dialog", lambda dialog: dialog.dismiss())
    page.evaluate("phoneBack()")
    expect(field).to_be_visible()
    page.once("dialog", lambda dialog: dialog.accept())
    page.evaluate("phoneBack()")
    expect(field).to_be_hidden()
    assert not errors, errors
    print("Jarvis understanding, actions, replies and reminders OK")
