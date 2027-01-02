"""A meeting on the phone: written down sentence by sentence, paused outside the app, and summed up by the offline AI."""
import os
from pathlib import Path

import in_chinese
from playwright.sync_api import expect, sync_playwright

BRIDGE = """
window.asked = []; window.ear = 'none'; window.mind = 'ready'; window.meeting = null; window.records = 0; window.listens = 0;
window.OwnNotedAndroid = new Proxy({
  voices() { return '[]'; }, soundOff() { return true; },
  earStatus() { return JSON.stringify({ state: ear, name: 'SenseVoice', total: 239e6, done: 0 }); },
  modelStatus() { return JSON.stringify({ state: mind, name: 'Gemma', total: 2.4e9, done: 0 }); },
  recordMeeting(id) { records++; meeting = id; },
  finishMeeting() { const id = meeting; meeting = null; if (id) { ownNotedSentence('最后一句'); setTimeout(() => ownNotedReply(id, true, ''), 50); } },
  listen(id) { listens++; },
  askModel(id, system, turns, question) { asked.push([system, question]); setTimeout(() => ownNotedReply(id, true, '**摘要**：星期五交预算。'), 30); },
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

    # Without the speech model the note opens and says what is missing.
    page.evaluate("startMeetingRecord('').then(id => goToNote(id))")
    expect(page.get_by_role("button", name="下载离线语音，就能录音转文字")).to_be_visible()
    assert page.evaluate("records") == 0

    page.evaluate("ear = 'ready'; refreshMeetingUI()")
    page.get_by_role("button", name="开始会议录音").click()
    page.wait_for_function("() => meeting")
    page.evaluate("ownNotedSentence('预算要在星期五之前交。'); ownNotedSentence('We need two more people.')")
    expect(page.locator("#meetingCaptureBar")).to_contain_text("two more people")
    if os.getenv("READER_SHOTS"): page.screenshot(path=os.environ["READER_SHOTS"] + "/phone-meeting.png")

    # The assistant does not take the microphone away.
    page.evaluate("openJarvis(true)")
    page.wait_for_timeout(500)
    assert page.evaluate("[listens, voiceOn, Boolean(meeting)]") == [0, False, True]
    page.evaluate("jarvisDialog.close()")

    # Leaving the app saves what was heard, and coming back goes on.
    page.evaluate("Object.defineProperty(document, 'hidden', { value: true, configurable: true }); OwnNotedAndroid.finishMeeting()")
    page.wait_for_function("() => state.items.some(item => item.recordingOf && item.body.includes('最后一句'))")
    expect(page.locator("#meetingCaptureBar")).to_contain_text("录音暂停")
    page.wait_for_timeout(1200)
    assert page.evaluate("records") == 1
    page.evaluate("Object.defineProperty(document, 'hidden', { value: false, configurable: true })")
    page.wait_for_function("() => records === 2 && meeting")
    page.evaluate("ownNotedSentence('回来以后说的话。')")
    page.get_by_role("button", name="结束录音并生成摘要").click()
    expect(page.locator("#meetingCaptureBar")).to_contain_text("逐字稿与会议摘要已保存")
    text = page.evaluate("state.items.find(item => item.recordingOf).body")
    assert text.split("\n") == ["预算要在星期五之前交。", "We need two more people.", "最后一句", "回来以后说的话。", "最后一句"], text
    assert page.evaluate("state.items.find(item => item.summaryOfTranscript).body") == "摘要：星期五交预算。"
    system, question = page.evaluate("asked[0]")
    assert "已决定事项" in system and "预算要在星期五之前交" in question and "预算要在" not in system

    # A refused microphone is said plainly. Without the AI the transcript is still kept.
    page.locator("#meetingCaptureBar").get_by_role("button", name="关闭").click()
    page.evaluate("mind = 'none'; startMeetingRecord('')")
    page.wait_for_function("() => meeting")
    page.evaluate("ownNotedSentence('第二个会议。')")
    page.get_by_role("button", name="结束录音并生成摘要").click()
    expect(page.locator("#meetingCaptureBar")).to_contain_text("下载离线 AI 后可以生成摘要")
    assert page.evaluate("state.items.filter(item => item.recordingOf).length") == 2
    page.locator("#meetingCaptureBar").get_by_role("button", name="关闭").click()
    page.evaluate("startMeetingRecord('')")
    page.wait_for_function("() => meeting")
    page.evaluate("ownNotedReply(meeting, false, 'permission'); meeting = null")
    expect(page.locator("#meetingCaptureBar")).to_contain_text("请检查麦克风权限")
    assert not errors, errors
    browser.close()
print("Phone meeting OK")
