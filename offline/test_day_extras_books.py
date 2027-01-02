"""Verify day-specific lists, persistent sticky positions, books and the speech controls."""
import os
import re
import in_chinese
from page_server import serve
from playwright.sync_api import expect, sync_playwright


with sync_playwright() as playwright:
    cdp = os.getenv("CDP_URL")
    if cdp:
        browser = playwright.chromium.connect_over_cdp(cdp)
        page = next(page for page in browser.contexts[0].pages if page.url.startswith("ownnoted://local/"))
    else:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
        page = browser.new_page(viewport={"width": 900, "height": 850})
        url = serve()
        # Nothing beyond this computer can be reached.
        page.context.route(re.compile(r"^https?://(?!localhost)"), lambda route: route.abort())
        page.goto(url)
    page.wait_for_function("() => typeof state === 'object'")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.select_option("#appLanguage", "zh-CN", force=True)
    page.locator('nav [data-view="7"]').click()
    page.locator("#day").fill("2028-06-25")
    page.locator("#day").dispatch_event("change")
    page.fill("#goalText", "做完作品")
    page.click("#saveGoals")
    expect(page.locator("#goalCount")).to_have_text("0 / 1")
    page.fill("#dayWorkTitle", "发客户报价")
    page.locator("#dayWorkForm button").click()
    expect(page.locator("#dayWorkRows input[type=text]")).to_have_value("发客户报价")
    page.locator("#dayWorkRows input[type=checkbox]").check()
    expect(page.locator("#dayWorkCount")).to_have_text("1 / 1")
    expect(page.locator("#goalCount")).to_have_text("0 / 1")

    page.click("#dayStickyPage")
    expect(page.locator("#dailyBook")).to_be_hidden()
    for index, color in enumerate(["pink", "green", "yellow", "blue", "purple"], start=1):
        page.click("#addDaySticky")
        page.fill("#dayStickyName", f"想法 {index}")
        page.fill("#dayStickyBody", f"写在第 {index} 张便签")
        page.select_option("#dayStickyColor", color)
        page.locator("#dayStickyForm button[type=submit]").click()
        expect(page.locator("#dayStickyDialog")).to_be_hidden()
        expect(page.locator(".day-sticky-card")).to_have_count(index)
    first = page.locator(".day-sticky-card").first
    expect(first).to_have_attribute("data-color", "pink")
    first.locator(".day-sticky-grip").press("ArrowDown")
    page.wait_for_function("() => state.dayExtras['2028-06-25'].stickies[0].y === 22")
    page.click("#next")
    expect(page.locator(".day-sticky-card")).to_have_count(0)
    page.click("#prev")
    expect(page.locator(".day-sticky-card")).to_have_count(5)
    page.reload()
    page.wait_for_function("() => state?.dayExtras?.['2028-06-25']?.stickies.length === 5")

    page.locator('nav [data-view="11"]').click()
    expect(page.locator(".bookshelf-cover").first).to_be_visible()
    assert page.evaluate("bookshelfBooks.length") == 170
    page.get_by_role("button", name="国富论", exact=False).click()
    expect(page.locator("#bookText")).to_contain_text("WEALTH OF NATIONS", ignore_case=True)
    page.click("#nextBookPage")
    expect(page.locator("#bookPageNumber")).to_contain_text("2 /")
    # Exercise speech dispatch without playing audio on the test machine.
    page.evaluate("""() => {
        window.spoken = [];
        bookVoice.getVoices = () => [{ localService: true, lang: 'en-GB' }];
        bookVoice.speak = speech => spoken.push({ text: speech.text, language: speech.lang });
        bookVoice.cancel = () => {};
        Object.defineProperty(bookVoice, 'paused', { configurable: true, writable: true, value: false });
        bookVoice.pause = () => { bookVoice.paused = true; };
        bookVoice.resume = () => { bookVoice.paused = false; };
        Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { set: () => {}, configurable: true });
        listBookVoices();
    }""")
    # The desktop app starts with its bundled voice, so choose the system one.
    page.select_option("#bookVoice", "en-GB")
    page.click("#readBookPage")
    assert page.evaluate("spoken[0].language === 'en-GB' && spoken[0].text.length > 0")
    page.click("#pauseBookVoice")
    expect(page.locator("#pauseBookVoice")).to_have_text("继续")
    page.click("#stopBookVoice")
    expect(page.locator("#readBookPage")).to_be_enabled()
    page.click("#closeBookReader")
    page.get_by_role("button", name="全球职业").click()
    expect(page.locator("#careerResults [role=status]")).to_contain_text("436")
    page.get_by_role("searchbox", name="搜索职业或 ISCO 编号").fill("软件工程师")
    page.locator(".career-list button").get_by_text("Software Developers").click()
    expect(page.locator("#libraryDialog")).to_contain_text("常见收入方式")
    expect(page.locator("#libraryDialog")).to_contain_text("MYFutureJobs")
    page.keyboard.press("Escape")
    page.click("#openLearningArchive")
    expect(page.locator("#content")).to_contain_text("今日复习")
    assert not errors, errors
    print("Work, daily sticky board, book reading, speech controls and occupation directory OK")
