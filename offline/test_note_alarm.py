"""A note's alarm rings once, also when its time or title is not saved yet, and with many notes the check stays light."""
import os
from pathlib import Path

import in_chinese
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}).new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("""change(data => { for (let i = 0; i < 3000; i++) data.items.push({ id: 'n' + i, kind: 0, title: 'Note ' + i, body: '', created: i + 1, folder: '', photos: [] });
      data.items.find(item => item.id === 'n5').alarmAt = Date.now() - 1000; data.items.find(item => item.id === 'n9').alarmAt = Date.now() + 36e5; })""")
    expect(page.locator("#notebookRing")).to_be_visible()
    expect(page.locator("#notebookRingText")).to_have_text("Note 5")
    page.wait_for_function("() => !state.items.find(item => item.id === 'n5').alarmAt")
    page.evaluate("$('notebookRing').close()")
    # Not saved yet: the waiting change counts, in both directions.
    page.evaluate("queueNotebookSave('n7', { title: 'Call home', alarmAt: Date.now() - 1000 })")
    expect(page.locator("#notebookRingText")).to_have_text("Call home")
    page.evaluate("$('notebookRing').close()")
    page.wait_for_timeout(2500)
    expect(page.locator("#notebookRing")).to_be_hidden()
    assert page.evaluate("Boolean(state.items.find(item => item.id === 'n9').alarmAt)")
    assert not errors, errors
    browser.close()
print("Note alarms OK")
