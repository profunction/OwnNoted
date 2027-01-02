"""An answer is heard while it is still being written, in the natural voice, with times and prices as people say them."""
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

BRIDGE = """
window.log = []; window.made = []; window.stopped = 0;
window.OwnNotedAndroid = new Proxy({
  voices: () => JSON.stringify([{ name: 'zh', voiceURI: 'zh', lang: 'zh-CN', localService: true }]),
  speak(id, text) { log.push('system ' + text); setTimeout(() => ownNotedReply(id, true, ''), 260); },
  soundOff: () => false, earStatus: () => '{"state":"none","total":1}', modelStatus: () => '{"state":"ready","name":"Gemma"}',
  naturalVoice: () => !window.noNatural, warmVoice() { window.warm = true; }, warmModel() { window.warmAI = true; },
  makeVoice(id, text, speed) { window.speed = speed; setTimeout(() => window.failing ? ownNotedReply(id, false, 'no') : (made.push(text), ownNotedReply(id, true, text)), 40); },
  playVoice(id, sound) { log.push(sound); setTimeout(() => ownNotedReply(id, true, ''), 250); },
  stopVoice() { stopped++; }, stopModel() { window.modelStops = (window.modelStops || 0) + 1; },
  askModel(id, system, turns, question) { window.system = system; window.job = id; },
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

    for text, spoken in [("下午3:30开会", "下午三点半开会"), ("14:05 到", "十四点零五分到"), ("2:00", "两点"), ("RM 4,800，分两期", "四千八百令吉，分两期"), ("$12.50", "十二点五零元"),
                         ("2026-12-31 截止", "十二月三十一日截止"), ("2027年2月6日", "二零二七年二月六日"), ("涨了 15%", "涨了百分之十五"), ("烤15–20分钟", "烤十五到二十分钟"), ("170°C", "一百七十度"),
                         ("找到2条", "找到两条"), ("10005个", "一万零五个"), ("120000", "十二万"), ("电话 0123456789", "电话零一二三四五六七八九"), ("**好**的 👍", "好的"), ("110", "一百一十")]:
        got = page.evaluate("text => spokenChinese(text)", text)
        assert got == spoken, (text, got, spoken)
    pieces = lambda text, done: page.evaluate("([text, done]) => readyToSay(text, 0, done).chunks", [text, done])
    assert pieces("天空是蓝色的，因", False) == [], pieces("天空是蓝色的，因", False)
    assert pieces("因为阳光照进空气里，蓝光更容易散开", False) == ["因为阳光照进空气里，"]
    assert pieces("好的。明天三点", False) == ["好的。"]
    assert pieces("It costs 3.5 dollars", False) == [] and pieces("好的", True) == ["好的"]

    page.locator("#jarvisButton").tap()
    assert page.evaluate("[window.warm, window.warmAI]") == [True, True], "The voice and the AI are made ready when the assistant opens"
    page.evaluate("voiceOn && document.querySelector('#jarvisMic').click()")
    replies, status = page.locator(".jarvis-reply"), page.locator("#jarvisStatus")

    def ask(text):
        page.evaluate("log.length = made.length = 0; window.job = null")
        page.locator("#jarvisText").fill(text)
        page.locator("#jarvisForm button").tap()
        page.wait_for_function("() => window.job")

    # The first sentence is heard long before the model has finished.
    ask("为什么天空是蓝色的")
    page.evaluate("ownNotedAnswer('因为阳光照进空气里，蓝')")
    page.wait_for_function("() => log.length === 1")
    assert page.evaluate("log") == ["因为阳光照进空气里，"]
    expect(status).to_contain_text("正在回答")
    page.evaluate("ownNotedAnswer('因为阳光照进空气里，蓝光更容易散开。早上 7:30 看得')")
    page.evaluate("ownNotedReply(job, true, '因为阳光照进空气里，蓝光更容易散开。早上 7:30 看得最清楚。')")
    page.wait_for_function("() => jarvisOrb.dataset.state === 'idle'")
    assert page.evaluate("log") == ["因为阳光照进空气里，", "蓝光更容易散开。", "早上七点半看得最清楚。"], page.evaluate("log")
    assert page.evaluate("speed") == 1.15
    expect(replies.last).to_have_text("因为阳光照进空气里，蓝光更容易散开。早上 7:30 看得最清楚。")
    assert len(page.evaluate("system")) < 700, len(page.evaluate("system"))

    # Stopping half way stops the voice and the model, and nothing more is read.
    ask("怎样学好英文")
    page.evaluate("ownNotedAnswer('每天听十分钟。然后')")
    page.wait_for_function("() => log.length === 1")
    before = page.evaluate("[stopped, window.modelStops || 0]")
    page.locator("#jarvisHush").tap()
    page.evaluate("ownNotedAnswer('每天听十分钟。然后跟着说一次。'); ownNotedReply(job, true, '每天听十分钟。然后跟着说一次。')")
    page.wait_for_timeout(500)
    after = page.evaluate("[stopped, window.modelStops || 0]")
    assert after[0] > before[0] and after[1] > before[1] and page.evaluate("log.length") == 1, (before, after, page.evaluate("log"))

    # A voice that fails, and English words, which it would pass over, are left to the phone's own voice.
    page.evaluate("window.failing = true")
    ask("解释一下什么是复利")
    page.evaluate("ownNotedReply(job, true, '利息也会生利息。')")
    page.wait_for_function("() => jarvisOrb.dataset.state === 'idle' && log.length")
    assert page.evaluate("log") == ["system 利息也会生利息。"], page.evaluate("log")
    page.evaluate("window.failing = false")
    ask("晚上吃什么好")
    page.evaluate("ownNotedReply(job, true, '去吃面吧。用 WhatsApp 先订位。')")
    page.wait_for_function("() => jarvisOrb.dataset.state === 'idle' && log.length === 2")
    assert page.evaluate("log") == ["去吃面吧。", "system 用 WhatsApp 先订位。"], page.evaluate("log")

    # The speed can be chosen, is heard at once and is kept.
    page.select_option("#jarvisSpeed", "1.3")
    page.wait_for_function("() => window.speed === 1.3")
    assert page.evaluate("localStorage['OwnNoted.answerSpeed']") == "1.3"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth && jarvisDialog.scrollWidth <= jarvisDialog.clientWidth + 1")
    if os.getenv("READER_SHOTS"): page.screenshot(path=os.environ["READER_SHOTS"] + "/voice-out.png")
    assert not errors, errors
    browser.close()
print("Spoken answers OK")
