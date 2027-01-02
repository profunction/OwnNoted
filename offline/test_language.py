"""The app starts in English, changes to Chinese and Malay, and remembers the choice."""
import os
import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    # Also on a phone set to Chinese.
    page = browser.new_context(viewport={"width": 412, "height": 840}, locale="zh-CN").new_page()
    page.goto((Path(__file__).parents[1] / "dist/OwnNoted.html").as_uri())
    ready = "() => typeof state === 'object' && Boolean(state)"
    page.wait_for_function(ready)
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()); show(0)")
    bar = page.locator("header nav")
    expect(bar).to_contain_text("Calendar")
    assert page.evaluate("[document.documentElement.lang, jarvisLanguage, languageChoice.options[0].value, languageChoice.options[1].value]") == ["en", "en", "en", "zh-CN"]
    shown = page.evaluate("document.body.innerText.replace('简体中文', '')")
    assert not re.search("[\u4e00-\u9fff]", shown), re.findall("[\u4e00-\u9fff]+", shown)[:9]

    # The assistant can speak Chinese while the app stays English, also after the app was closed.
    page.evaluate("openJarvis(); document.getElementById('jarvisLanguage').value = 'zh'; document.getElementById('jarvisLanguage').onchange()")
    page.reload()
    page.wait_for_function(ready)
    assert page.evaluate("[appLanguage, jarvisLanguage]") == ["en", "zh"]
    for language, voice, word in (("zh-CN", "zh", "时间表"), ("ms", "en", "Kalendar"), ("en", "en", "Calendar")):
        page.evaluate("value => { languageChoice.value = value; languageChoice.onchange(); }", language)
        page.reload()
        page.wait_for_function(ready)
        expect(bar).to_contain_text(word)
        assert page.evaluate("jarvisLanguage") == voice

    # The home page has the three languages, starts in English, and every page changes with it.
    fresh = browser.new_context(viewport={"width": 412, "height": 840}, locale="ms-MY").new_page()
    fresh.goto((Path(__file__).parents[1] / "dist/OwnNoted.html").as_uri())
    fresh.wait_for_function(ready)
    fresh.locator('nav [data-view="10"]').click()
    choices = fresh.locator(".home-languages")
    expect(choices.locator("[aria-pressed=true]")).to_have_text("English")
    for name, language, word in (("Melayu", "ms", "Kalendar"), ("中文", "zh-CN", "时间表"), ("English", "en", "Calendar")):
        choices.get_by_role("button", name=name, exact=True).click()
        expect(choices.locator("[aria-pressed=true]")).to_have_text(name)
        expect(fresh.locator("header nav")).to_contain_text(word)
        assert fresh.evaluate("[document.documentElement.lang, localStorage.getItem('OwnNoted.language')]") == [language] * 2
        if language != "zh-CN":
            left = fresh.evaluate("""() => { const found = new Set(), look = () => { for (const word of document.body.innerText.replaceAll('中文', '').match(/[\u4e00-\u9fff]+/g) || []) found.add(word); };
              look();
              for (const [name, , purpose] of Object.values(featurePages)) for (const text of [name, purpose]) if (tr(text) === text) found.add(text);
              return [...found]; }""")
            assert not left, (language, left[:12])
    browser.close()
print("Language OK")
