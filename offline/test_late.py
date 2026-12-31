"""Verify that an appointment can be added late at night, when no time is left today."""
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True, locale="zh-CN", timezone_id="Asia/Kuala_Lumpur").new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.clock.install(time=datetime(2026, 12, 31, 23, 50, tzinfo=timezone(timedelta(hours=8))))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()); edit(null, 2)")
    editor = page.locator("#editor")
    # Tomorrow, which is another year, and a time that is free.
    expect(editor.get_by_label("日期")).to_have_value("2027-01-01")
    expect(editor.locator("#time")).to_have_value("09:00")
    editor.get_by_label("标题").fill("看牙医")
    editor.get_by_role("button", name="保存", exact=True).tap()
    page.wait_for_function("() => state.items.some(item => item.title === '看牙医' && item.date === '2027-01-01' && item.time === '09:00')")
    # A note that becomes an appointment gets a time once a day is chosen.
    page.evaluate("edit(null, 0)")
    editor.locator("#kind").select_option(index=2)
    editor.get_by_label("日期").fill("2027-01-01")
    expect(editor.locator("#time")).to_have_value("09:25")
    assert not errors, errors
    browser.close()
print("Late at night OK")
