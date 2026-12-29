"""Exercise the dated notebook and calendar using the installed or offline app."""
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright


def check_daybook(page):
    page.click('nav [data-view="0"]')
    page.fill("#day", "2031-05-12")
    page.dispatch_event("#day", "change")
    page.click('nav [data-view="7"]')
    expect(page.locator("#day")).to_have_value("2031-05-12")
    goals = page.locator("#dailyGoal").bounding_box()
    details = page.locator("#dailyBookDetails").bounding_box()
    assert goals["x"] + goals["width"] < details["x"]
    assert abs(goals["y"] - details["y"]) <= 1

    row = page.locator("#goalRows tr").first
    assert not row.locator("textarea").get_attribute("placeholder")
    assert not row.locator(".goal-step input").get_attribute("placeholder")
    assert not page.locator("#dayJournal").get_attribute("placeholder")
    help_button = page.locator('.daybook-help summary')
    expect(page.locator(".daybook-help-content")).to_be_hidden()
    help_button.click()
    expect(page.locator(".daybook-help-content")).to_be_visible()
    help_button.click()
    row.locator("textarea").fill("写好英文教学视频脚本")
    row.locator(".goal-category select").select_option("work")
    row.locator(".goal-time input").first.fill("09:00")
    row.locator(".goal-end").fill("08:30")
    page.click("#saveGoals")
    expect(page.locator("#goalStatus")).to_have_text("结束时间必须晚于开始时间")
    row.locator(".goal-end").fill("10:00")
    page.click("#saveGoals")
    expect(page.locator("#goalStatus")).to_have_text("已保存")
    page.click("#addGoal")
    next_row = page.locator("#goalRows tr").last
    next_row.locator("textarea").fill("练习用英文介绍项目")
    next_row.locator(".goal-category select").select_option("study")
    next_row.locator(".goal-time input").first.fill("14:00")
    next_row.locator(".goal-end").fill("14:30")
    page.click("#saveGoals")
    expect(page.locator("#goalStatus")).to_have_text("已保存")

    page.fill("#dayJournal", "先把三句话写下来。\n下午试录一遍，记录哪里需要改。")
    page.click("#next")
    expect(page.locator("#dayJournal")).to_have_value("")
    page.click("#prev")
    expect(page.locator("#dayJournal")).to_have_value("先把三句话写下来。\n下午试录一遍，记录哪里需要改。")
    expect(page.locator("#openDayNote")).to_be_visible()
    page.click("#openDayNote")
    expect(page.locator("#notebookBody")).to_have_value("2031-05-12 · 当天笔记\n先把三句话写下来。\n下午试录一遍，记录哪里需要改。")
    page.click('nav [data-view="7"]')

    page.click("#newDayEvent")
    schedule = page.locator("#dayScheduleForm")
    schedule.get_by_label("开始时间").fill("09:30")
    schedule.get_by_label("结束时间").fill("08:30")
    schedule.get_by_label("活动").fill("和团队确认拍摄顺序")
    schedule.get_by_label("备注").fill("确认第一场与最后一场\n记下器材清单")
    page.click("#saveDayEvent")
    expect(page.locator("#dayScheduleStatus")).to_have_text("结束时间必须晚于开始时间")
    page.click("#next")
    expect(schedule).to_be_hidden()
    page.click("#prev")
    expect(schedule.get_by_label("活动")).to_have_value("和团队确认拍摄顺序")
    schedule.get_by_label("结束时间").fill("10:00")
    page.click("#saveDayEvent")
    expect(page.locator("#dayEventRows")).to_contain_text("09:30–10:00")
    expect(page.locator("#dayEventRows")).to_contain_text("记下器材清单")
    expect(page.locator("#dayEvents thead th")).to_have_text(["时间段", "活动", "备注"])
    page.locator("#dayEventRows").get_by_role("button", name="和团队确认拍摄顺序", exact=True).click()
    expect(page.locator("#body")).to_have_value("确认第一场与最后一场\n记下器材清单")
    page.click("#cancelEdit")

    page.click("#dayTemplates")
    page.get_by_label("时间模板").select_option("1")
    expect(page.locator(".template-schedule")).to_contain_text("深度工作")
    page.get_by_role("button", name="加入当天日程").click()
    expect(page.locator("#libraryStatus")).to_have_text("已添加 3 项，跳过 1 个重叠时段。")
    page.get_by_label("时间模板").select_option("2")
    expect(page.locator(".template-schedule")).to_contain_text("09:00–09:25")
    page.get_by_label("时间模板").select_option("0")
    expect(page.locator(".template-schedule")).to_contain_text("晨间计划")
    page.keyboard.press("Escape")
    expect(page.locator("#dayEventRows tr")).to_have_count(4)
    expect(page.locator("#dayEventRows")).to_contain_text("记下器材清单")
    expect(page.locator("#dayEventRows")).to_contain_text("10:45–11:30")

    if os.getenv("CAPTURE"):
        page.mouse.move(0, 0)
        page.screenshot(path=os.environ["CAPTURE"], full_page=True)

    page.click("#calendarFromDay")
    expect(page.locator(".fc-timeGridDay-view")).to_be_visible()
    expect(page.locator("#day")).to_have_value("2031-05-12")
    expect(page.locator(".fc-event-title", has_text="和团队确认拍摄顺序")).to_be_visible()
    page.click("#openGoals")
    expect(page.locator("#day")).to_have_value("2031-05-12")

    page.reload()
    page.locator(".fc").wait_for()
    page.click('nav [data-view="7"]')
    page.fill("#day", "2031-05-12")
    page.dispatch_event("#day", "change")
    expect(row.locator(".goal-category select")).to_have_value("work")
    expect(row.locator(".goal-end")).to_have_value("10:00")
    expect(page.locator("#dayJournal")).to_have_value("先把三句话写下来。\n下午试录一遍，记录哪里需要改。")
    expect(page.locator("#dayEventRows tr")).to_have_count(4)
    page.evaluate("""() => {
      const field = document.querySelector('#dayJournal');
      field.value += '\\n写好后再确认。';
      field.dispatchEvent(new Event('input'));
      document.querySelector('#openDayNote').click();
    }""")
    expect(page.locator("#notebookStatus")).to_have_text("已保存")
    page.click('nav [data-view="7"]')
    expect(page.locator("#dayJournalStatus")).to_have_text("已保存")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
        page = browser.new_page(viewport={"width": 1440, "height": 960})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(os.getenv("TEST_URL", Path("dist/OwnNoted.html").resolve().as_uri()))
        page.locator(".fc").wait_for()
        check_daybook(page)
        page.set_viewport_size({"width": 375, "height": 780})
        goals = page.locator("#dailyGoal").bounding_box()
        details = page.locator("#dailyBookDetails").bounding_box()
        assert goals["y"] + goals["height"] < details["y"]
        for lang in ["zh-CN", "ms", "en"]:
            page.select_option("#appLanguage", lang, force=True)
            assert page.evaluate("document.documentElement.scrollWidth <= 375"), lang
        assert not errors, errors
        print("Verified side-by-side notebooks, time ranges, dated notes, template conflicts, and same-day calendar")
