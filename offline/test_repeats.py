"""Verify repeated appointments: dates, single and later changes, removal, voice, and the Chinese calendar."""
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True).new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    dates = lambda *values: page.evaluate("values => repeatDates(...values)", list(values))
    assert dates("monthly", "2026-01-31", "2026-01-31", "2026-05-01") == ["2026-02-28", "2026-03-31", "2026-04-30"]
    assert dates("weekdays", "2026-12-24", "2026-12-24", "2026-12-29") == ["2026-12-25", "2026-12-28", "2026-12-29"]
    assert dates("biweekly", "2026-12-25", "2026-12-25", "2027-01-25") == ["2027-01-08", "2027-01-22"]
    assert dates("yearly", "2024-02-29", "2024-02-29", "2026-12-31") == ["2025-02-28", "2026-02-28"]
    # Mid-autumn 2026 is 25 September, 2027 is 15 September, 2028 is 3 October.
    assert dates("lunar", "2026-09-25", "2026-09-25", "2028-12-31") == ["2027-09-15", "2028-10-03"]
    assert page.evaluate("lunarLabel('2027-02-06').text") == "春节"

    count = lambda title: page.evaluate("title => state.items.filter(item => item.title === title && item.kind === 2).length", title)
    page.evaluate("show(0)")
    expect(page.locator(".lunar").first).to_be_visible()
    if os.getenv("READER_SHOTS"): page.screenshot(path=os.environ["READER_SHOTS"] + "/lunar.png")
    tomorrow = page.evaluate("addDays(iso(), 1)")
    page.evaluate("change(data => data.items.push({ id: 'busy', kind: 2, title: 'Busy', body: '', date: addDays(iso(), 3), time: '07:10', duration: 20, created: 1, photos: [] }))")
    page.evaluate("edit(null, 2)")
    page.fill("#title", "跑步")
    page.fill("#date", tomorrow)
    page.fill("#time", "07:00")
    page.select_option("#repeat", "daily")
    if os.getenv("READER_SHOTS"): page.locator("#repeat").scroll_into_view_if_needed(); page.screenshot(path=os.environ["READER_SHOTS"] + "/repeat.png")
    said = []
    page.on("dialog", lambda dialog: (said.append(dialog.message), dialog.accept()))
    page.locator("#form .primary").click()
    page.wait_for_function("() => state.items.filter(item => item.title === '跑步').length > 1")
    total = count("跑步")
    assert total == 60 and "1 天" in said[0], (total, said)
    # One changes alone. "Later ones" changes the rest and leaves the earlier.
    second = "state.items.filter(item => item.repeat).sort((a, b) => a.date.localeCompare(b.date))[1]"
    page.evaluate(f"edit({second})")
    page.fill("#title", "游泳")
    page.locator("#form .primary").click()
    page.wait_for_function("() => state.items.filter(item => item.title === '游泳').length === 1")
    page.evaluate(f"edit({second})")
    page.locator("#repeatLater").check()
    page.fill("#time", "08:00")
    page.locator("#form .primary").click()
    page.wait_for_function("count => state.items.filter(item => item.title === '游泳' && item.time === '08:00').length === count", arg=total - 1)
    page.evaluate(f"edit({second})")
    page.locator("#removeLater").click()
    page.wait_for_function("() => state.items.filter(item => item.repeat).length === 1")
    assert page.evaluate("Object.keys(state.repeats).length") == 0
    page.locator("#undoBar button").click()
    page.wait_for_function("count => state.items.filter(item => item.repeat).length === count", arg=total)
    # A series that runs out goes on.
    page.evaluate("""change(data => { const [id] = Object.keys(data.repeats); data.repeats[id].made = addDays(iso(), 5);
      data.items = data.items.filter(item => !item.repeat || item.date <= addDays(iso(), 5)); }).then(() => { repeatsChecked = ''; keepRepeats(); })""")
    page.wait_for_function("() => state.items.filter(item => item.repeat).length > 50")

    monday = "new Date(2026, 11, 25, 13)"
    for text, rule, date, minute, title in (("每个星期一早上九点开会", "weekly", "2026-12-28", 540, "开会"), ("每天早上八点提醒我吃药", "daily", "2026-12-26", 480, "吃药"),
            ("每个月15号下午两点交房租", "monthly", "2027-01-15", 840, "交房租"), ("每个工作日早上七点半起床", "weekdays", "2026-12-28", 450, "起床"),
            ("every monday at 9 am team meeting", "weekly", "2026-12-28", 540, "team meeting"), ("remind me to take medicine every day at 8 pm", "daily", "2026-12-25", 1200, "take medicine")):
        got = page.evaluate(f"text => understandJarvis(text, {monday})", text)
        assert (got["type"], got.get("repeat"), got.get("date"), got.get("minute"), got.get("title")) == ("event", rule, date, minute, title), (text, got)
    for text in ("每天都要做什么运动好", "取消每天的会议", "我每天都很累"):
        assert page.evaluate(f"text => understandJarvis(text, {monday}).type", text) == "unknown", text
    page.evaluate("openJarvis(); handleJarvis('每个星期一早上九点开周会').then(() => 1)")
    page.wait_for_function("() => state.items.filter(item => item.title === '开周会').length > 20")
    expect(page.locator(".jarvis-reply").last).to_contain_text("每周")
    page.evaluate("handleJarvis('撤销')")
    page.wait_for_function("() => state.items.every(item => item.title !== '开周会')")
    assert not errors, errors
    browser.close()
print("Repeats and the Chinese calendar OK")
