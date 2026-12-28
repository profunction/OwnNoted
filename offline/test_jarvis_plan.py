"""Verify that the assistant finds free time, shows the plan first, and saves only after a yes."""
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

NOW = "new Date(2026, 11, 24, 10, 15)"
TODAY, TOMORROW = "2026-12-24", "2026-12-25"
CASES = [
    ("帮我安排今天的时间", "plan", TODAY, None), ("帮我安排时间", "plan", "", None), ("帮我排一下明天", "plan", TOMORROW, None),
    ("明天帮我安排一下", "plan", TOMORROW, None), ("帮我把待办排进今天", "plan", TODAY, None), ("可以帮我安排好时间吗", "plan", "", None),
    ("明天下午帮我安排时间", "plan", TOMORROW, None), ("plan my day", "plan", "", None), ("plan tomorrow for me", "plan", TOMORROW, None),
    ("帮我找时间写报告", "plan", "", [("写报告", 0)]), ("明天找两个小时温习", "plan", TOMORROW, [("温习", 120)]),
    ("明天下午找时间写报告", "plan", TOMORROW, [("写报告", 0)]),
    ("今天要写报告两个小时、买菜和运动，帮我安排时间", "plan", TODAY, [("写报告", 120), ("买菜", 0), ("运动", 0)]),
    ("find time to write the report for an hour tomorrow", "plan", TOMORROW, [("write the report", 60)]),
    ("明天什么时候有空", "free", TOMORROW, None), ("when am i free tomorrow", "free", TOMORROW, None),
    ("怎样安排时间比较好", "unknown", None, None), ("今天有什么安排", "agenda", TODAY, None), ("明天的安排", "agenda", TOMORROW, None),
    ("帮我安排明天下午三点开会", "event", TOMORROW, None), ("取消明天的安排", "delete", TOMORROW, None), ("提醒我安排时间", "todo", None, None),
]

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}).new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    wrong = []
    for text, kind, date, tasks in CASES:
        got = page.evaluate(f"text => understandJarvis(text, {NOW})", text)
        found = got.get("tasks") and [(task["title"], task["duration"]) for task in got["tasks"]]
        if got["type"] != kind or (date is not None and got.get("date") != date) or found != tasks:
            wrong.append((text, got))
    assert not wrong, "\n".join(map(str, wrong))

    page.evaluate("""change(data => { const at = new Date(); at.setDate(at.getDate() + 1); window.meetingDay = iso(at);
      const base = { body: '', created: 1, folder: '', date: '', time: '', done: '', photos: [], project: '' };
      data.items = [{ ...base, id: 'a', kind: 1, title: '写报告', body: '第一章' }, { ...base, id: 'b', kind: 1, title: '交电费' },
        { ...base, id: 'm', kind: 2, title: '开会', date: meetingDay, time: '09:30', duration: 60 }]; })""")
    page.evaluate("openJarvis()")
    replies = page.locator(".jarvis-reply")

    def say(text):
        count = replies.count()
        page.locator("#jarvisText").fill(text)
        page.locator("#jarvisForm button").click()
        expect(replies).to_have_count(count + 1)
        return replies.last.inner_text()

    plans = lambda: page.evaluate("state.items.filter(item => item.kind === 2).map(item => [item.title, item.time, item.duration]).sort((a, b) => a[1] < b[1] ? -1 : 1)")
    before = page.evaluate("JSON.stringify(state.items)")
    answer = say("帮我安排明天")
    assert "交电费" in answer and "写报告" in answer and "确认" in answer, answer
    assert page.evaluate("JSON.stringify(state.items)") == before, "Saved without asking"
    if os.getenv("READER_SHOTS"): page.screenshot(path=os.environ["READER_SHOTS"] + "/plan.png")
    say("不要")
    expect(page.locator("#jarvisPlan")).to_have_count(0)
    assert page.evaluate("JSON.stringify(state.items)") == before

    say("帮我安排明天")
    assert "共3件" in say("确认")
    # The meeting is untouched, nothing overlaps, and the task keeps its text.
    reading = page.evaluate("readingFor(addDays(iso(), 2)) && state.items.find(item => item.title.startsWith('读书')).title")
    assert reading.startswith("读书：《") and page.evaluate("state.items.find(item => item.title.startsWith('读书')).body")
    # One reading a day is enough.
    assert page.evaluate("readingFor(meetingDay)") is None
    assert plans() == [["交电费", "09:00", 15], ["开会", "09:30", 60], ["写报告", "10:30", 60], [reading, "19:30", 25]], plans()
    assert page.evaluate("state.items.find(item => item.id === 'a').body") == "第一章"
    assert "已撤销" in say("撤销")
    assert page.evaluate("JSON.stringify(state.items)") == before

    # The book being read comes first, and one named task is planned alone.
    page.evaluate("localStorage.setItem('OwnNoted.readingLast', JSON.stringify(['445']))")
    assert "读书：《乌合之众》" in say("帮我安排明天")
    assert "25 分钟" in page.locator("#jarvisPlan").inner_text()
    assert "乌合之众" in page.evaluate("advicePayload(meetingDay).prompt")
    say("不要")
    # A time changed by hand is checked before saving.
    say("明天找两个小时温习")
    field = page.locator("#jarvisPlan input")
    field.fill("09:00")
    field.dispatch_event("change")
    assert "撞时间" in say("确认")
    field.fill("20:00")
    field.dispatch_event("change")
    page.get_by_role("button", name="确认安排").click()
    page.wait_for_function("() => state.items.some(item => item.title === '温习' && item.time === '20:00' && item.duration === 120)")
    assert "9点到" in say("明天什么时候有空")
    assert "没有足够的空档" in say("明天找十个小时写报告")
    assert not errors, errors
    browser.close()
print("Finding free time, confirming and undoing plans OK")
