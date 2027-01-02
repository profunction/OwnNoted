"""The phone's home page: what today holds, one line for everything, and four features of one's own choice."""
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

shots = os.getenv("READER_SHOTS")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    context = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.clock.install(time="2026-12-24T10:20:00")
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state && view === 0 && layout === 'month'")
    expect(page.locator(".fc-daygrid-body")).to_be_visible()
    page.locator('nav [data-view="10"]').tap()
    home = page.locator(".today-list")
    expect(home).to_contain_text("今天还没有安排")
    seen = page.evaluate("[...document.querySelectorAll('main button')].filter(node => node.checkVisibility()).length")
    assert seen <= 13, seen
    if shots: page.screenshot(path=f"{shots}/today-empty.png")

    # One line is enough: the assistant arranges it.
    home.get_by_role("textbox").fill("今天下午三点跟客户开会")
    home.get_by_role("button", name="交给助手").tap()
    page.wait_for_function("() => state.items.some(item => item.kind === 2 && item.time === '15:00')")
    page.evaluate("jarvisDialog.close()")
    page.evaluate("""() => change(data => {
      const make = (title, time, more = {}) => ({ id: title, kind: 2, title, body: "", date: "2026-12-24", time, duration: 30, created: Date.now(), done: "", photos: [], project: "", ...more });
      data.items.push(make("晨会", "09:00"), make("每天跑步", "18:00", { repeat: "r" }), make("明天的事", "08:00", { date: "2026-12-25" }));
      data.goals = { "2026-12-24": [{ ...blankGoal(), title: "买菜" }, { ...blankGoal(), title: "写报告", star: true }] };
    })""")
    page.evaluate("show(10)")
    names = home.locator(".today-name b")
    expect(names).to_have_count(5)
    texts = names.all_inner_texts()
    assert "晨会" in texts[0] and "开会" in texts[1] and texts[2:] == ["每天跑步", "★ 写报告", "买菜"], texts
    expect(home.locator(".is-over")).to_have_count(1)
    # No boxes to tick: each line has a dot and opens its day.
    expect(home.get_by_role("checkbox")).to_have_count(0)
    expect(home.locator(".today-dot")).to_have_count(5)
    expect(page.locator(".workspace-agenda, .workspace-card", has_text="接下来的日程").last).to_contain_text("明天的事")
    if shots: page.screenshot(path=f"{shots}/today-full.png")
    expect(page.locator(".today-card", has_text="没做完")).to_have_count(0)
    line, card = home.locator(".today-row").first.bounding_box(), home.bounding_box()
    assert line["width"] > card["width"] - 40, (line, card)
    home.get_by_role("button", name="买菜").tap()
    assert page.evaluate("view") == 7
    # What is done on its own page leaves the list.
    page.evaluate("""async () => { await settleEntry({ date: '2026-12-24', goal: readGoals(state, '2026-12-24').find(goal => goal.title === '买菜') }, 'done'); await settleEntry({ date: '2026-12-24', item: state.items.find(item => item.id === '晨会') }, 'done'); show(10); }""")
    expect(names).to_have_count(3)

    # The four features can be exchanged, and the choice stays.
    tiles = page.locator(".home-features .phone-menu-grid button")
    expect(tiles).to_have_count(4)
    page.get_by_role("button", name="换一换").tap()
    choices = page.locator(".tile-choices")
    choices.get_by_role("button", name="地图", exact=True).tap()
    expect(choices.locator("[aria-pressed=true]")).to_have_count(4)
    choices.get_by_role("button", name="想点子", exact=True).tap()
    choices.get_by_role("button", name="地图", exact=True).tap()
    if shots: page.screenshot(path=f"{shots}/today-choose.png")
    page.locator("#libraryDialog").get_by_role("button", name="保存", exact=True).tap()
    assert tiles.all_inner_texts() == ["快速记录", "任务看板", "专注时钟", "地图"], tiles.all_inner_texts()

    # The voice button is part of the page bar and lies on nothing; elsewhere it steps aside while reading.
    for view in (0, 1, 7, 10):
        page.evaluate("view => show(view)", view)
        voice, bar = page.locator("#jarvisButton").bounding_box(), page.locator("header nav").bounding_box()
        assert voice["y"] >= bar["y"], (view, voice, bar)
        for box in page.locator("header nav button").evaluate_all("nodes => nodes.filter(node => node.checkVisibility()).map(node => node.getBoundingClientRect().toJSON())"):
            assert box["right"] <= voice["x"] + 1 or box["left"] >= voice["x"] + voice["width"] - 1, (box, voice)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), view
        if shots: page.wait_for_timeout(250); page.screenshot(path=f"{shots}/tidy-{view}.png")
    page.evaluate("show(11)")
    page.wait_for_timeout(300)
    page.evaluate("scrollTo(0, 600)")
    page.wait_for_function("() => document.body.classList.contains('is-reading') && getComputedStyle(jarvisButton).opacity === '0'")
    page.evaluate("scrollTo(0, 300)")
    page.wait_for_function("() => getComputedStyle(jarvisButton).opacity === '1'")

    # A goal is one line until its details are wanted, and a wrong time shows them.
    page.evaluate("show(7)")
    row = page.locator("#goalRows tr").last
    expect(row.locator(".goal-time")).to_be_hidden()
    row.get_by_label("类型、时间和更多").tap()
    expect(row.locator(".goal-time")).to_be_visible()
    if shots: page.screenshot(path=f"{shots}/tidy-goal.png")
    row.locator(".goal-time input").first.fill("14:00")
    row.locator(".goal-end").fill("13:00")
    row.get_by_label("类型、时间和更多").tap()
    page.locator("#dailyGoal").get_by_role("button", name="保存目标").tap()
    expect(page.locator("#goalStatus")).to_have_text("结束时间必须晚于开始时间")
    expect(row.locator(".goal-time")).to_be_visible()

    # One way to the AI, which knows the others. No page is empty.
    page.evaluate("show(1)")
    assert "⌘" not in page.locator("#notebookBody").get_attribute("placeholder")
    page.evaluate("openJarvis()")
    page.get_by_role("button", name="一起讨论一个决定").tap()
    page.wait_for_function("() => document.querySelector('.council-head')")
    page.evaluate("for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close()")
    page.evaluate("show(4)")
    page.wait_for_function("() => view === 10 && workspaceMode === 'chat'")
    for language in ("en", "ms", "zh-CN"):
        page.select_option("#appLanguage", language, force=True)
        page.evaluate("openWorkspaceMode('home')")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), language
        if shots: page.screenshot(path=f"{shots}/today-{language}.png")
    assert not errors, errors
    browser.close()
print("Today page OK")
