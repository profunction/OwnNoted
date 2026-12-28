import os
import re
from pathlib import Path

import in_chinese
from page_server import serve
from playwright.sync_api import expect, sync_playwright


def pdf_file(browser, html):
    page = browser.new_page()
    page.set_content(f"""<meta charset="utf-8">
    <style>body{{font-family:sans-serif}}table{{width:100%;text-align:left}}</style>
    {html}""")
    pdf = page.pdf()
    page.close()
    return {"name": "timetable.pdf", "mimeType": "application/pdf", "buffer": pdf}


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/chromium"))
    undated = pdf_file(browser, """
    <table><tr><th>Time</th><th>Activity</th><th>Notes</th></tr>
    <tr><td>09:00‒10:00</td><td>阅读</td><td>第 3 章</td></tr>
    <tr><td>13:30–14:00</td><td>Project review</td><td>Bring the draft</td></tr>
    </table>""")
    dated = pdf_file(browser, """
    <h2>2026-12-24</h2><p>10:00-11:00 | Skip this event</p>
    <h2>2026-12-25</h2><p>09:30-10:30 | Conflicting event | Check overlap</p>
    <p>15:00-16:00 | Weekly review</p>""")
    cdp = os.getenv("CDP_URL")
    if cdp:
        app = p.chromium.connect_over_cdp(cdp)
        page = next(page for page in app.contexts[0].pages if page.url.startswith("ownnoted://local/"))
    else:
        page = browser.new_page(viewport={"width": 820, "height": 900})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    url = os.environ.get("TEST_URL") or serve()
    if not cdp and "TEST_URL" not in os.environ:
        # Nothing beyond this computer can be reached.
        page.context.route(re.compile(r"^https?://(?!localhost)"), lambda route: route.abort())
    if cdp:
        page.locator('nav [data-view="0"]').click()
        page.locator('[data-layout="month"]').click()
    else:
        page.goto(url)
    button = page.locator("#importSchedulePdf")
    dialog = page.locator("#schedulePdfDialog")
    fields = page.locator("#schedulePdfRows tr")
    file = page.locator("#schedulePdfFile")
    page.locator(".fc-dayGridMonth-view").wait_for()
    expect(button).to_be_hidden()
    page.locator("#day").fill("2026-12-01")
    page.locator("#day").dispatch_event("change")
    page.locator('[data-date="2026-12-25"] .fc-daygrid-day-number').click()
    expect(button).to_be_visible()
    button.click()
    expect(dialog.locator("time")).to_have_attribute("datetime", "2026-12-25")
    file.set_input_files(undated)
    expect(fields).to_have_count(2)
    expect(fields.first.locator('[data-field="title"]')).to_have_value("阅读")
    expect(fields.first.locator('[data-field="body"]')).to_have_value("第 3 章")
    page.locator("#cancelSchedulePdf").click()
    expect(dialog).to_be_hidden()
    assert page.evaluate("state.items.length") == 0

    button.click()
    file.set_input_files(undated)
    expect(fields).to_have_count(2)
    fields.nth(1).locator('[data-field="title"]').fill("Updated review")
    page.locator("#saveSchedulePdf").click(no_wait_after=True)
    expect(dialog).to_be_hidden()
    assert page.evaluate("state.items.map(x => [x.date, x.time, x.duration, x.title, x.body])") == [
        ["2026-12-25", "09:00", 60, "阅读", "第 3 章"],
        ["2026-12-25", "13:30", 30, "Updated review", "Bring the draft"],
    ]

    button.click()
    file.set_input_files(dated)
    expect(fields).to_have_count(2)
    expect(page.locator("#schedulePdfStatus")).to_contain_text("其他日期")
    page.locator("#saveSchedulePdf").click(no_wait_after=True)
    expect(fields.first).to_have_class("has-conflict")
    assert page.evaluate("state.items.length") == 2
    fields.first.get_by_role("checkbox").uncheck()
    page.locator("#saveSchedulePdf").click(no_wait_after=True)
    expect(dialog).to_be_hidden()
    expect(page.locator("#schedulePdfResult")).to_contain_text("1 条")
    expect(page.locator(".fc-event").filter(has_text="Weekly review")).to_have_count(1)
    page.reload()
    page.wait_for_function("state?.items.length === 3")
    assert not errors, errors
    print("PDF timetable import OK")
