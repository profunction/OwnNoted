"""Verify the phone AI: download, questions, notes as background, stopping and failures."""
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

BRIDGE = """
window.asked = []; window.stops = 0; window.model = { state: 'none', name: 'Gemma', total: 2481831936, done: 0 }; window.replies = [];
window.ear = { state: 'none', name: 'SenseVoice', total: 239233841, done: 0 };
window.OwnNotedAndroid = new Proxy({
  voices: () => window.noVoices ? '[]' : JSON.stringify([{ name: 'zh', voiceURI: 'zh', lang: 'zh-CN', localService: true }]),
  speak(id, text, voice, language) { window.spoken = [voice, language]; (window.said ||= []).push([text, voice]); setTimeout(() => ownNotedReply(id, !window.mute && !(window.broken && voice), ''), text.length > 12 && !window.hollow ? 260 : 0); },
  voiceSettings() { window.voicePage = true; },
  soundOff: () => Boolean(window.zero),
  listen(id) { window.listens = (window.listens || 0) + 1; ownNotedHeard('\\u0001'); if (!window.hold) setTimeout(() => ownNotedReply(id, false, window.heard || 'silence'), 30); },
  earStatus: () => JSON.stringify(ear),
  downloadEar(mobile) { ear.state = 'downloading'; ear.done = 1e8; return ''; },
  deleteEar() { ear.state = 'none'; },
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

    ear = page.locator("#jarvisEar")
    expect(ear).to_contain_text("239 MB")
    ear.get_by_role("button", name="用手机流量下载").tap()
    expect(ear).to_contain_text("100 MB / 239 MB")
    page.evaluate("ear.state = 'ready'")
    expect(ear).to_be_hidden()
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
    # A finished download cannot be thrown away by accident.
    expect(box.get_by_role("button")).to_have_count(0)

    # The button that opened the assistant also turned the voice on, and nothing since has turned it off.
    expect(page.locator("#jarvisMic")).to_have_attribute("aria-checked", "true")
    page.locator("#jarvisMic").tap()
    # Speech: another service takes over, and a fault is not called a missing connection.
    page.evaluate("window.listens = 0")
    middle = page.evaluate("(() => { const r = jarvisOrb.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")
    page.touchscreen.tap(*middle)
    page.wait_for_timeout(150)
    assert page.evaluate("listens") == 0, "Pressing the sky did something"
    for reply, words in (("network:2", "代码 2"), ("service:4", "代码 4"), ("silence", "还在听")):
        page.evaluate("reply => { window.heard = reply; }", reply)
        page.locator("#jarvisMic").tap()
        expect(status).to_contain_text(words)
        # Only the person turns the switch off.
        count = page.evaluate("listens")
        page.wait_for_function("count => listens > count", arg=count)
        expect(page.locator("#jarvisMic")).to_have_attribute("aria-checked", "true")
        page.locator("#jarvisMic").tap()
        expect(page.locator("#jarvisMic")).to_have_attribute("aria-checked", "false")
    page.evaluate("window.heard = 'language:12'")
    page.locator("#jarvisMic").tap()
    expect(status).to_contain_text("不支持这个语言")
    expect(page.locator("#jarvisMic")).to_have_attribute("aria-checked", "false")
    # A switch: on while listening, and off at once when pressed again.
    page.evaluate("window.hold = true")
    page.locator("#jarvisMic").tap()
    expect(page.locator("#jarvisMic")).to_have_attribute("aria-checked", "true")
    expect(status).to_contain_text("请再说一次")
    if os.getenv("READER_SHOTS"): page.screenshot(path=os.environ["READER_SHOTS"] + "/ai-voice.png")
    count = page.evaluate("listens")
    page.locator("#jarvisMic").tap()
    expect(page.locator("#jarvisMic")).to_have_attribute("aria-checked", "false")
    page.wait_for_timeout(2500)
    assert page.evaluate("listens") == count, "It went on listening"
    # It stays on through a typed question, a change of language, and leaving and returning.
    page.locator("#jarvisMic").tap()
    count = page.evaluate("listens")
    say("今天有什么安排")
    page.wait_for_function("count => listens > count && jarvisOrb.dataset.state === 'listening'", arg=count)
    page.evaluate("jarvisPaused()")
    count = page.evaluate("listens")
    page.wait_for_timeout(800)
    assert page.evaluate("listens") == count, "It listened while the app was away"
    page.evaluate("jarvisResumed()")
    page.wait_for_function("count => listens > count", arg=count)
    page.select_option("#jarvisLanguage", "en")
    page.wait_for_function("count => listens > count + 1", arg=count)
    page.select_option("#jarvisLanguage", "zh")
    expect(page.locator("#jarvisMic")).to_have_attribute("aria-checked", "true")
    page.locator("#jarvisMic").tap()
    page.evaluate("window.hold = false")
    page.context.set_offline(True)
    page.evaluate("window.heard = 'network:2'")
    page.locator("#jarvisMic").tap()
    expect(status).to_contain_text("没有网络")
    page.locator("#jarvisMic").tap()
    page.context.set_offline(False)
    if os.getenv("READER_SHOTS"): page.screenshot(path=os.environ["READER_SHOTS"] + "/ai-ready.png")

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
    # A phone that lists no voices is still asked to speak, and silence is explained.
    page.evaluate("window.noVoices = true; replies.push('好。')")
    say("怎样学好英文")
    expect(status).to_contain_text("打开语音就能说话")
    assert page.evaluate("spoken") == ["", "zh-CN"]
    expect(page.locator(".jarvis-hint")).to_have_count(0)
    page.evaluate("window.mute = true; replies.push('好。')")
    say("怎样学好英文")
    expect(page.locator(".jarvis-hint")).to_contain_text("没有读出声音")
    page.locator(".jarvis-hint").get_by_role("button", name="打开手机语音设置").tap()
    assert page.evaluate("voicePage")
    # The sound switch: off keeps answers silent and is remembered, on says a sentence at once.
    sound = page.locator("#jarvisSound")
    page.evaluate("window.mute = window.noVoices = false")
    expect(sound).to_have_attribute("aria-checked", "true")
    sound.tap()
    expect(sound).to_have_attribute("aria-checked", "false")
    page.evaluate("window.said = []; replies.push('**好**。')")
    say("怎样学好英文")
    expect(status).to_contain_text("打开语音就能说话")
    assert page.evaluate("said") == [] and page.evaluate("localStorage['OwnNoted.answerSound']") == "0"
    sound.tap()
    page.wait_for_function("() => said.length === 1 && said[0][0].includes('读给你听')")
    expect(status).to_contain_text("打开语音就能说话")
    if os.getenv("READER_SHOTS"): page.screenshot(path=os.environ["READER_SHOTS"] + "/ai-sound.png")
    # A listed voice that does not work, and one that claims to have read a long answer in no time, give way to the phone's own choice.
    page.evaluate("window.broken = true; window.said = []; replies.push('**好**。')")
    say("怎样学好英文")
    page.wait_for_function("() => said.length === 2")
    assert page.evaluate("said.map(entry => entry[1])") == ["zh", ""] and "*" not in page.evaluate("said[0][0]")
    expect(status).to_contain_text("打开语音就能说话")
    page.evaluate("window.broken = false; window.hollow = true; window.said = []; silenceExplained = false; replies.push('这是一个很长很长很长很长的回答。')")
    say("怎样学好英文")
    expect(page.locator(".jarvis-hint").last).to_contain_text("没有读出声音")
    page.wait_for_function("() => said.length === 2")
    page.evaluate("window.hollow = false; window.mute = true; window.noVoices = true")
    page.evaluate("jarvisDialog.close(); openJarvis(); window.zero = true; replies.push('好。')")
    say("怎样学好英文")
    expect(page.locator(".jarvis-hint").last).to_contain_text("媒体音量是 0")
    page.evaluate("window.zero = window.mute = window.noVoices = false")
    say("解释一下什么是复利")
    expect(status).to_contain_text("1 秒")
    page.locator("#jarvisClose").tap()
    page.wait_for_timeout(200)
    assert not errors, errors
    browser.close()
print("Phone AI OK")
