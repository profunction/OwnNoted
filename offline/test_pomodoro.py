"""Everything there is to do has a 25-minute timer, its clock stays in sight, and the phone is told when to ring."""
import os

import in_chinese
from page_server import serve
from playwright.sync_api import expect, sync_playwright

shots = os.getenv("READER_SHOTS")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True).new_page()
    page.set_default_timeout(8000)
    errors, asked = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: (asked.append(dialog.message), dialog.accept() if len(asked) > 1 else dialog.dismiss()))
    page.goto(serve())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("""async () => {
        document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
        window.rings = []; window.ownNotedReminders = (items, alerts) => { rings = alerts; };
        await change(data => {
            (data.goals ||= {})[iso()] = [{ ...blankGoal(), title: '交电费' }, { ...blankGoal(), title: '已经做完', done: true }];
            data.items.push({ id: 'meet', kind: 2, title: '团队会议', body: '', date: iso(), time: '10:00', duration: 60, created: 1 }, { id: 'todo', kind: 1, title: '写提案', body: '', created: 2 });
            ((data.dayExtras ||= {})[iso()] ||= { work: [], stickies: [] }).work = [{ id: 'w', title: '回复客户', done: false }];
        });
    }""")
    bar = page.locator(".pomodoro-bar")
    tomato = lambda name: page.get_by_role("button", name=f"番茄钟 25 分钟 · {name}", exact=True)
    shot = lambda name: shots and page.screenshot(path=f"{shots}/pomodoro-{name}.png")

    page.evaluate("show(7)")
    for name in ("交电费", "回复客户", "团队会议"):
        expect(tomato(name)).to_have_count(1)
    expect(tomato("已经做完")).to_have_count(0)
    tomato("交电费").tap()
    expect(bar).to_contain_text("交电费")
    expect(bar.locator("b")).to_have_text("24:59")
    timer = page.evaluate("state.timer")
    assert timer["mode"] == "focus" and 1490 < (timer["end"] - page.evaluate("Date.now()")) / 1000 <= 1500, timer
    ring = page.evaluate("rings[0]")
    assert ring["at"] == timer["end"] and "25 分钟到了" in ring["title"] and ring["text"] == "交电费", ring
    shot("goals")

    # It stays in sight elsewhere, can wait, and asks before it changes to something else.
    page.evaluate("show(0)")
    expect(bar).to_be_visible()
    shot("calendar")
    bar.get_by_role("button", name="暂停").tap()
    expect(bar.get_by_role("button", name="继续")).to_be_visible()
    assert not any(entry["id"] == "timer" for entry in page.evaluate("rings")), "a paused timer must not ring"
    bar.get_by_role("button", name="继续").tap()
    expect(bar.get_by_role("button", name="暂停")).to_be_visible()
    page.evaluate("show(7)")
    tomato("回复客户").tap()
    expect(bar).to_contain_text("交电费")
    tomato("回复客户").tap()
    expect(bar).to_contain_text("回复客户")
    assert len(asked) == 2 and "交电费" in asked[0], asked

    # Twenty-five minutes later it rings, and the finished tomato is counted at its task.
    page.evaluate("change(data => { data.timer.end = Date.now() - 10; })")
    expect(page.locator("#ring")).to_contain_text("「回复客户」25 分钟完成")
    expect(bar).to_be_hidden()
    page.locator("#dismiss").tap()
    expect(tomato("回复客户")).to_contain_text("×1")
    expect(tomato("交电费")).to_contain_text("25")
    page.wait_for_function("() => !state.timer")

    # Entries in the calendar and in the board have it as well, and it does not open the entry.
    page.evaluate("show(0)")
    page.evaluate("goDay(new Date())")
    page.locator(".fc-timeGridDay-view").wait_for()
    page.locator(".fc-event .pomodoro").first.scroll_into_view_if_needed()
    shot("day")
    page.locator(".fc-event .pomodoro").first.evaluate("node => node.click()")
    expect(bar).to_contain_text("团队会议")
    expect(page.locator("#editor")).to_be_hidden()
    page.evaluate("change(data => { data.timer = null; })")
    page.evaluate("show(2)")
    page.locator("#content .card", has_text="写提案").locator(".go").tap()
    expect(bar).to_contain_text("写提案")
    assert page.evaluate("state.timer.id") == "todo"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "wider than the screen"
    page.reload()
    expect(bar).to_contain_text("写提案")
    assert not errors, errors
    browser.close()
print("Pomodoro OK")
