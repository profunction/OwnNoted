import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROME', '/usr/bin/chromium'))
    page = browser.new_page(viewport={"width": 1260, "height": 760})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(15000)
    page.goto(os.getenv("TEST_URL", Path("dist/OwnNoted.html").resolve().as_uri()))
    page.locator(".fc").wait_for()
    page.click('nav [data-view="7"]')
    page.fill("#day", "2026-12-31")
    page.dispatch_event("#day", "change")
    page.evaluate("""async () => {
        await change(s => {
          s.goals = {"2026-12-31":"整理客户名单\\n写一份提案", "2027-01-01":"跑步"};
        });
    }""")
    rows = page.locator("#goalRows tr")
    expect(rows).to_have_count(2)
    rows.last.locator(".goal-step input").fill("列出客户遇到的问题")
    rows.last.locator(".goal-time input").first.fill("09:15")
    rows.last.locator(".goal-star").click()
    expect(rows.last.locator(".goal-star")).to_have_attribute("aria-pressed", "true")
    rows.first.get_by_role("checkbox").check()
    expect(page.locator("#goalCount")).to_have_text("1 / 2")
    page.click("#addGoal")
    rows.last.locator("textarea").fill("剪辑视频")
    page.click("#saveGoals")
    expect(page.locator("#goalStatus")).to_have_text("已保存")
    if os.getenv("CAPTURE"):
        page.screenshot(path=os.environ["CAPTURE"])
    rows.last.locator(".move-goal").click()
    expect(rows).to_have_count(2)
    page.click("#next")
    expect(rows).to_have_count(2)
    expect(rows.first.locator("textarea")).to_have_value("跑步")
    expect(rows.last.locator("textarea")).to_have_value("剪辑视频")
    page.once("dialog", lambda d: d.accept())
    rows.last.locator(".delete-goal").click()
    expect(rows).to_have_count(1)
    page.click("#prev")
    expect(rows.last.locator(".goal-time input").first).to_have_value("09:15")
    page.click('nav [data-view="0"]')
    page.click('[data-layout="month"]')
    expect(page.locator(".calendar-goal", has_text="★ 写一份提案")).to_be_visible()
    page.reload()
    page.locator(".fc").wait_for()
    page.click('nav [data-view="7"]')
    page.fill("#day", "2026-12-31")
    page.dispatch_event("#day", "change")
    expect(rows.first.get_by_role("checkbox")).to_be_checked()
    expect(rows.last.locator(".goal-step input")).to_have_value("列出客户遇到的问题")
    page.set_viewport_size({"width": 375, "height": 780})
    for lang in ["zh-CN", "ms", "en"]:
        page.select_option("#appLanguage",lang, force=True)
        assert page.evaluate("document.documentElement.scrollWidth<=375"),lang
    assert not errors, errors
    print("Verified goal table, legacy data, priority, rollover, persistence and language layouts")
