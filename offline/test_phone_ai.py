"""Verify the phone AI: download, questions, notes as background, stopping and failures."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

BRIDGE = """
window.asked = []; window.stops = 0; window.model = { state: 'none', name: 'Gemma', total: 2481831936, done: 0 }; window.replies = [];
window.OwnNotedAndroid = new Proxy({
  voices: () => JSON.stringify([{ name: 'zh', voiceURI: 'zh', lang: 'zh-CN', localService: true }]),
  speak(id) { setTimeout(() => ownNotedReply(id, true, '')); },
  listen(id) { setTimeout(() => ownNotedReply(id, false, 'silence')); },
  modelStatus: () => JSON.stringify(model),
  downloadModel(mobile) { model.mobile = mobile; model.state = mobile ? 'downloading' : 'waiting'; model.done = mobile ? 1e9 : 0; return window.full ? (model.state = 'none', 'space') : ''; },
  deleteModel() { model.state = 'none'; },
  stopModel() { stops++; if (window.open_) ownNotedReply(open_, false, 'stopped'); window.open_ = null; },
  askModel(id, system, turns, question) {
    asked.push({ system, turns: JSON.parse(turns), question });
    const reply = replies.shift();
    if (reply === undefined) { window.open_ = id; return; }
    if (reply.error) return setTimeout(() => ownNotedReply(id, false, reply.error));
    setTimeout(() => { ownNotedAnswer(reply.slice(0, 3)); setTimeout(() => ownNotedReply(id, true, reply), 20); });
  },
}, { get: (target, name) => target[name] || (() => {}) });
"""
# Questions must reach the AI and never turn into entries.
QUESTIONS = ["今天下午见陈先生，我该怎么跟他谈？", "为什么天空是蓝色的", "我明天几点要交什么", "帮我想三个奶茶店的促销点子", "我觉得很累，不想工作",
             "what should I do before my meeting this afternoon?", "现在马来西亚首相是谁", "怎样学好英文", "帮我写一封请假信给老板", "明天的会议要准备什么",
             "How do I ask my boss for a raise?", "这个星期我应该先做什么", "解释一下什么是复利", "晚上吃什么好"]

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True)
    page.add_init_script(BRIDGE)
    page = page.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    types = page.evaluate("list => list.map(text => [text, understandJarvis(text)])", QUESTIONS)
    wrong = [entry for entry in types if entry[1]["type"] != "unknown" or entry[1].get("change")]
    assert not wrong, wrong
    page.evaluate("""change(data => {
      const day = iso(), base = { body: '', created: 1, folder: '', date: '', time: '', done: '', photos: [], project: '' };
      data.items.unshift({ ...base, id: 'n1', kind: 0, title: '陈先生报价', body: 'RM 4,800，他希望分两期付款' }, { ...base, id: 'n2', kind: 0, title: '旅行', body: '带雨伞' },
        { ...base, id: 'e1', kind: 2, title: '跟陈先生谈报价', date: day, time: '23:50', duration: 5 }, { ...base, id: 't1', kind: 1, title: '交电费' }); })""")
    page.locator("#jarvisButton").tap()
    box, status, replies = page.locator("#jarvisModel"), page.locator("#jarvisStatus"), page.locator(".jarvis-reply")
    expect(box).to_contain_text("2.5 GB")
    if os.getenv("READER_SHOTS"): page.screenshot(path=os.environ["READER_SHOTS"] + "/ai-download.png")

    def say(text):
        page.locator("#jarvisText").fill(text)
        page.locator("#jarvisForm button").tap()

    say("为什么天空是蓝色的")
    expect(replies.last).to_contain_text("下载离线 AI")
    page.evaluate("window.full = true")
    box.get_by_role("button", name="用 Wi-Fi 下载").tap()
    expect(box).to_contain_text("空间不够")
    page.evaluate("window.full = false")
    box.get_by_role("button", name="用 Wi-Fi 下载").tap()
    expect(box).to_contain_text("等待 Wi-Fi")
    assert page.evaluate("model.mobile") is False
    box.get_by_role("button", name="改用手机流量").tap()
    expect(box).to_contain_text("1.0 GB / 2.5 GB")
    page.evaluate("model.state = 'ready'")
    expect(box).to_have_attribute("data-state", "ready")

    page.evaluate("replies.push('**先**听他说，再提分两期付款。', '可以。')")
    say("今天下午见陈先生，我该怎么跟他谈？")
    expect(replies.last).to_have_text("先听他说，再提分两期付款。")
    first = page.evaluate("asked[0]")
    assert "分两期付款" in first["system"] and "23:50 跟陈先生谈报价" in first["system"] and "交电费" in first["system"]
    assert "带雨伞" not in first["system"] and first["turns"] == []
    if os.getenv("READER_SHOTS"): page.screenshot(path=os.environ["READER_SHOTS"] + "/ai-answer.png")
    page.get_by_role("button", name="存成笔记").last.tap()
    page.wait_for_function("() => state.items.some(item => item.kind === 0 && item.body === '先听他说，再提分两期付款。')")
    say("这样可以吗")
    expect(replies.last).to_have_text("可以。")
    assert len(page.evaluate("asked[1].turns")) == 2

    # A new question replaces one that is still being answered.
    say("解释一下什么是复利")
    expect(status).to_contain_text("正在想")
    page.evaluate("replies.push('好的。')")
    say("为什么天空是蓝色的")
    expect(replies.last).to_have_text("好的。")
    assert page.evaluate("stops") >= 1
    count = page.evaluate("state.items.length")
    page.evaluate("replies.push({ error: 'memory' })")
    say("怎样学好英文")
    expect(replies.last).to_contain_text("内存不够")
    # Commands still work without the AI.
    say("提醒我买牛奶")
    page.wait_for_function("count => state.items.length === count + 1", arg=count)
    say("解释一下什么是复利")
    page.locator("#jarvisClose").tap()
    page.wait_for_timeout(200)
    assert not errors, errors
    browser.close()
print("Phone AI OK")
