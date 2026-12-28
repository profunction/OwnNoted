"""Eight hundred and thirty further books: found by subject or name, downloaded when tapped, kept offline, removed again."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

TEXT = ("The Project Gutenberg EBook of X\r\n*** START OF THIS PROJECT GUTENBERG EBOOK X ***\r\n\r\nCHAPTER I.\r\n\r\n"
        + "It was a caf\u00e9 of the old kind, and nobody\r\nhad ever asked why.\r\n\r\n" * 150 + "THE LAST LINE\r\n\r\nEnd of the Project Gutenberg EBook of X\r\nlicence words")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    context = browser.new_context(viewport={"width": 412, "height": 840})
    context.add_init_script("localStorage.getItem('OwnNoted.language') ?? localStorage.setItem('OwnNoted.language', 'zh-CN')")
    asked, online = [], [True]

    def answer(route):
        asked.append(route.request.url)
        if online[0]: route.fulfill(status=200, headers={"access-control-allow-origin": "*"}, body=TEXT.encode("cp1252"))
        else: route.abort()
    context.route("https://raw.githubusercontent.com/**", answer)
    page = context.new_page()
    failures = []
    page.on("pageerror", lambda error: failures.append(str(error)))
    page.goto((Path(__file__).parents[1] / "dist/OwnNoted.html").as_uri())
    ready = "() => typeof state === 'object' && Boolean(state)"
    page.wait_for_function(ready)
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()); show(11)")

    def shot(name):
        if os.getenv("READER_SHOTS"): page.wait_for_timeout(400); page.screenshot(path=f"{os.environ['READER_SHOTS']}/{name}.png")

    assert page.evaluate("[bookshelfBooks.length, moreBooks.length]") == [170, 830]
    assert page.evaluate("new Set(everyBook().map(book => book.id)).size") == 1000
    assert page.evaluate("moreBooks.every(book => book.title && /[\\u4e00-\\u9fff]|^\\d/.test(book.zh) && book.author && bookSubjects[book.category])")
    more = page.locator(".more-books")
    expect(more.locator("h2")).to_have_text("更多的书 · 830")
    more.scroll_into_view_if_needed()
    shot("more0")
    more.get_by_role("button", name="侦探与悬疑").click()
    places = page.locator(".bookshelf-books .book-place")
    expect(page.locator(".career-status").first).to_contain_text("本书")
    expect(places.first.locator("small")).to_contain_text("按一下下载")
    expect(places.first.locator(".has-art img")).to_be_attached()
    shot("more1")
    assert not asked

    # Without a connection the shelf says so; with one, the book opens and stays.
    page.get_by_placeholder("搜索书名或作者").fill("罪与罚")
    expect(places).to_have_count(1)
    online[0] = False
    places.locator(".bookshelf-cover").click()
    expect(places.locator("small")).to_contain_text("下载不成功")
    online[0] = True
    places.locator(".bookshelf-cover").click()
    expect(page.locator("#bookshelfReader")).to_be_visible()
    expect(page.locator("#bookText")).to_contain_text("It was a café of the old kind, and nobody had ever asked why.")
    expect(page.locator("#bookText")).not_to_contain_text("START OF")
    assert asked[-1] == "https://raw.githubusercontent.com/GITenberg/Crime-and-Punishment_2554/master/2554-0.txt", asked
    page.evaluate("bookPage = bookPages.length - 1; showBookPage()")
    expect(page.locator("#bookText")).to_contain_text("THE LAST LINE")
    expect(page.locator("#bookText")).not_to_contain_text("licence words")
    page.click("#closeBookReader")
    expect(places.locator("small")).to_have_text("已下载，离线可看")

    online[0] = False
    count = len(asked)
    page.reload()
    page.wait_for_function(ready)
    page.evaluate("savedMoreReady.then(() => show(11))")
    expect(page.locator(".book-shelf").first).to_contain_text("罪与罚")
    page.locator(".more-books").get_by_role("button", name="已下载").click()
    expect(places).to_have_count(1)
    shot("more2")
    places.locator(".bookshelf-cover").click()
    expect(page.locator("#bookText")).to_contain_text("THE LAST LINE")
    assert len(asked) == count
    page.click("#closeBookReader")
    page.get_by_role("button", name="删除下载 · 罪与罚").click()
    expect(places.locator("small")).to_contain_text("按一下下载")
    assert page.evaluate("inMyBooks('readonly', (_, pages) => pages.getAllKeys())") == []

    # The whole list comes a part at a time, and every one is reached.
    page.get_by_label("书籍类别").select_option("more")
    expect(places).to_have_count(60)
    while page.locator(".more-of-them").count(): page.locator(".more-of-them").click()
    expect(places).to_have_count(830)
    assert not failures, failures
    browser.close()
print("More books OK")
