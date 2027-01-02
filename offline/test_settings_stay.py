"""What a person chose is still there after every reload of the page opened as a file. Nothing is added to the page here."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_page()
    ready = lambda: page.wait_for_function("() => typeof state === 'object' && state")
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    ready()
    page.evaluate("() => { languageChoice.value = 'ms'; languageChoice.onchange(); }")
    for turn in range(20):
        page.evaluate("turn => localStorage.setItem('turn', turn)", turn)
        page.reload()
        ready()
        kept = page.evaluate("[localStorage.getItem('turn'), localStorage.getItem('OwnNoted.language'), document.documentElement.lang]")
        assert kept == [str(turn), "ms", "ms"], (turn, kept)
    browser.close()
print("Settings stay after 20 reloads")
