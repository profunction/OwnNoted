"""Talking over an answer stops it and is acted on. The phone's own voice does not."""
import os
from pathlib import Path

import in_chinese
from playwright.sync_api import expect, sync_playwright

ANSWER = "你想想具体是想做什么呢？是想找点别的活动，还是想整理一下日程安排？告诉我你的想法，我帮你一起想想办法。"
BRIDGE = """
window.over = null; window.stops = 0; window.spoken = [];
window.OwnNotedAndroid = new Proxy({
  voices() { return '[]'; }, soundOff() { return false; },
  earStatus() { return JSON.stringify({ state: 'ready', name: 'SenseVoice', total: 239e6, done: 0 }); },
  modelStatus() { return JSON.stringify({ state: 'none', name: 'Gemma', total: 2.4e9, done: 0 }); },
  speak(id, text) { spoken.push(text); }, stopSpeaking() { stops++; },
  listen(id) { window.plain = id; }, listenOver(id) { over = id; }, stopListening() { over = null; },
}, { get: (target, name) => target[name] || (() => {}) });
"""
# What the microphone hears, and what the person said.
HEARD = [
    ("你想想具体是想做什么呢", ""), ("是想着点别的活动还是想", ""), ("告诉我你的想法我帮你一起想想班法", ""), ("嗯。", ""),
    ("明天下午三点跟客户开会", "明天下午三点跟客户开会"), ("你想想具体是想做什么明天早上八点去拿车", "明天早上八点去拿车"),
    ("停一下", "停一下"), ("是想找点别的活动停", "停"), ("今天有什么安排", "今天有什么安排"), ("what's on today please", "what's on today please"), ("买牛奶", "买牛奶"),
]

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    context = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True)
    context.add_init_script(BRIDGE)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("loadExtra('pinyin.js')")
    wrong = [(heard, got) for heard, said in HEARD if (got := page.evaluate("([a, b]) => saidOver(a, b)", [heard, ANSWER])) != said]
    assert not wrong, wrong

    answer = "text => { openJarvis(); voiceSwitch(true); over = null; stops = 0; answerJarvis(text); }"
    page.evaluate(answer, ANSWER)
    page.wait_for_function("() => over")
    expect(page.locator("#jarvisStatus")).to_contain_text("你可以直接插话")
    if os.getenv("READER_SHOTS"): page.screenshot(path=os.environ["READER_SHOTS"] + "/barge.png")
    # Its own voice changes nothing, and it keeps listening.
    page.evaluate("ownNotedHeard('你想想具体是想做什么'); window.first = over; over = null; ownNotedReply(first, true, '你想想具体是想做什么呢')")
    page.wait_for_function("() => over && over !== first")
    assert page.evaluate("[stops, jarvisOrb.dataset.state]") == [0, "speaking"]
    # The first words stop the voice. The whole sentence is acted on.
    page.evaluate("ownNotedHeard('明天下午三点跟')")
    assert page.evaluate("[stops, jarvisOrb.dataset.state]") == [1, "listening"]
    page.evaluate("ownNotedReply(over, true, '明天下午三点跟客户开会。')")
    page.wait_for_function("() => state.items.some(item => item.kind === 2 && item.time === '15:00' && item.title === '跟客户开会')")
    page.wait_for_function("() => spoken.length === 2")

    # "Stop" only ends the reading. The assistant stays open and listens on.
    page.evaluate("interruptJarvis()")
    page.evaluate(answer, ANSWER)
    page.wait_for_function("() => over")
    page.evaluate("plain = null; ownNotedReply(over, true, '停一下。')")
    page.wait_for_function("() => plain && jarvisOrb.dataset.state === 'listening'")
    assert page.evaluate("[stops > 0, jarvisDialog.open, voiceOn]") == [True, True, True]

    # The button does the same without words, also while voice is off.
    page.evaluate("text => { voiceSwitch(false); interruptJarvis(); over = null; stops = 0; answerJarvis(text); }", ANSWER)
    page.get_by_role("button", name="停止朗读").click()
    assert page.evaluate("[stops > 0, over, jarvisOrb.dataset.state, voiceOn]") == [True, None, "idle", False]
    assert not errors, errors
    browser.close()
print("Talking over an answer OK")
