"""Verify translation, voices, word cards, excerpts, scripts and career reading."""
import os
import re
from pathlib import Path
import in_chinese
from page_server import serve
from playwright.sync_api import expect, sync_playwright

SHOTS = os.getenv("READER_SHOTS")
MOCKS = """() => {
  window.translated = [];
  window.Translator = { create: async options => ({ translate: async text => {
    translated.push([options.sourceLanguage, options.targetLanguage, text]);
    return '译文' + translated.length + '。';
  } }) };
  window.spoken = [];
  const voice = (name, lang, localService = true) => ({ name, lang, localService, voiceURI: name });
  speechSynthesis.getVoices = () => [voice('Albert', 'en-US'), voice('Samantha (Enhanced)', 'en-US'),
    voice('Microsoft Sonia Online (Natural)', 'en-GB', false), voice('Sinji', 'zh-HK'), voice('Tingting', 'zh-CN')];
  speechSynthesis.speak = speech => { spoken.push({ text: speech.text, rate: speech.rate, voice: speech.chosen, lang: speech.lang, end: () => speech.onend() }); };
  speechSynthesis.cancel = () => {};
  Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { set(value) { this.chosen = value.name; }, configurable: true });
}"""


def shot(page, name):
    if SHOTS:
        page.screenshot(path=str(Path(SHOTS) / f"{name}.png"))


def open_book(page, name):
    page.fill(".career-search input", name)
    page.locator(".bookshelf-cover").first.click()
    expect(page.locator("#bookshelfReader")).to_be_visible()


def click_word(page, word):
    """Click the middle of a word in the visible book text."""
    spot = page.evaluate("""word => {
        const walker = document.createTreeWalker(document.querySelector('#bookText'), NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const at = walker.currentNode.data.search(new RegExp('\\\\b' + word + '\\\\b'));
            if (at < 0) continue;
            walker.currentNode.parentElement.scrollIntoView({ block: 'nearest' });
            const range = document.createRange();
            range.setStart(walker.currentNode, at);
            range.setEnd(walker.currentNode, at + word.length);
            const box = range.getClientRects()[0];
            return [box.x + box.width / 2, box.y + box.height / 2];
        }
    }""", word)
    page.mouse.click(*spot)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_page(viewport={"width": 1000, "height": 850})
    url = serve()
    # Nothing beyond this computer can be reached.
    page.context.route(re.compile(r"^https?://(?!localhost)"), lambda route: route.abort())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    page.wait_for_function("() => typeof state === 'object'")
    page.evaluate("delete window.Translator")
    page.locator('nav [data-view="11"]').click()
    shot(page, "shelf")

    # The browser may lack a translator; Legge's printed translation still works.
    open_book(page, "国富论")
    page.select_option("#bookView", "both")
    expect(page.locator("#bookTranslationStatus")).to_contain_text("Chrome 138")
    page.click("#closeBookReader")
    page.evaluate(MOCKS)
    open_book(page, "论语")
    text = page.locator("#bookText")
    expect(text).to_contain_text("学而时习之")
    expect(text).to_contain_text("Is it not pleasant to learn")
    shot(page, "analects")
    page.select_option("#bookScript", "original")
    expect(text).to_contain_text("學而時習之")
    page.select_option("#bookView", "translation")
    expect(page.locator("#bookVoice option")).to_have_count(3)
    page.click("#readBookPage")
    assert page.evaluate("spoken.at(-1).voice") == "Samantha (Enhanced)", page.evaluate("spoken")
    page.click("#stopBookVoice")
    page.select_option("#bookView", "original")
    expect(page.locator("#bookVoice option")).to_have_count(1)
    page.click("#readBookPage")
    assert page.evaluate("spoken.at(-1).voice") == "Tingting"
    page.select_option("#bookRate", "1.2")
    page.click("#readBookPage")
    assert page.evaluate("spoken.at(-1).rate") > 1.1
    page.click("#closeBookReader")

    # Old prints read as flowing text: no line breaks inside a sentence, no note of who typed it, and chapters to jump to.
    page.fill(".career-search input", "")
    expect(page.locator(".book-shelf h2").first).to_have_text("继续看")
    expect(page.locator(".book-shelf").first.locator(".bookshelf-cover").first).to_contain_text("论语")
    assert page.locator(".book-shelf").nth(2).locator(".bookshelf-cover").count() == 16
    # Books of today come first, with their own headings, source and licence.
    newest = page.locator(".book-shelf").nth(1)
    expect(newest.locator("h2")).to_have_text("最新的书")
    expect(newest.locator(".bookshelf-cover")).to_have_count(8)
    shot(page, "newest")
    newest.locator(".bookshelf-cover").first.click()
    expect(page.locator("#bookText .is-heading").first).to_have_text("AI 智能体简介与智能体应用场景")
    expect(page.locator("#bookOriginal")).to_have_text("Microsoft · GitHub")
    page.click("#bookContents")
    page.locator(".book-contents button").last.click()
    expect(page.locator("#bookText")).to_contain_text("Permission is hereby granted")
    page.click("#closeBookReader")
    page.locator(".book-find summary").click()
    expect(page.locator(".book-find-places a")).to_have_count(7)
    assert page.evaluate("bookshelfBooks.every(book => bookReason(book)) && bestBooks.every(id => bookshelfBooks.some(book => book.id === id))")
    # Old editions lend their covers and plates; every picture opens.
    expect(page.locator(".bookshelf-cover.has-cover").first).to_be_attached()
    assert page.evaluate("bookPictures['book-covers.json'].then(found => Object.keys(found).length >= 168 && Object.keys(found).every(id => bookshelfBooks.some(book => book.id === id)))")
    page.wait_for_function("() => [...document.querySelectorAll('.has-cover img, .has-plate img')].length > 50")
    page.locator(".book-shelf").filter(has=page.get_by_role("heading", name="诗词")).locator(".bookshelf-cover").first.click()
    expect(page.locator("#bookText")).not_to_be_empty()
    page.click("#closeBookReader")
    open_book(page, "国富论")
    expect(page.locator("#bookText")).to_contain_text("which it annually consumes, and which consist always")
    expect(page.get_by_text("Produced by Colin Muir")).to_be_hidden()
    page.click("#bookContents")
    page.locator(".book-contents button", has_text="CHAPTER II.").first.click()
    expect(page.locator("#bookPageNumber")).to_contain_text("7 / 626")
    expect(page.locator("#bookText .is-heading").first).to_contain_text("CHAPTER II.")
    page.click("#bookContents")
    page.get_by_label("跳到第几页").fill("1")
    page.keyboard.press("Enter")
    expect(page.locator("#bookPageNumber")).to_contain_text("1 / 626")
    page.click("#bookLarger")
    assert page.evaluate("getComputedStyle(document.querySelector('#bookText .book-source')).fontSize") == "20px"
    page.select_option("#bookPaper", "night")
    assert page.evaluate("getComputedStyle(bookshelfReader).backgroundColor") == "rgb(20, 22, 27)"
    shot(page, "night")
    page.select_option("#bookPaper", "paper")
    # Verse keeps its lines, and notes in square brackets for the printer go.
    assert page.evaluate("flowingText('Twinkle, twinkle, little bat!\\nHow I wonder what you are at!', 'en', 70)").count("\n") == 1
    assert page.evaluate("flowingText('[Illustration: A cat]\\n_One_ day--at last', 'en', 70)") == "One day—at last"
    page.click("#closeBookReader")

    # Machine translation is stored, so a second visit does not translate again.
    open_book(page, "国富论")
    page.select_option("#bookView", "both")
    expect(page.locator("#bookTranslationStatus")).to_contain_text("机器翻译")
    expect(page.locator(".book-translation").first).to_contain_text("译文")
    count = page.evaluate("translated.length")
    assert count and page.evaluate("translated.every(([from, to, text]) => from === 'en' && to === 'zh' && !text.includes('\\n'))")
    page.click("#closeBookReader")
    open_book(page, "国富论")
    expect(page.locator("#bookTranslationStatus")).to_contain_text("机器翻译")
    assert page.evaluate("translated.length") == count

    # Sentence by sentence: every sentence is followed by its own translation, and reading aloud takes turns.
    page.select_option("#bookView", "lines")
    expect(page.locator("#bookTranslationStatus")).to_contain_text("机器翻译")
    pairs = page.locator(".book-pair")
    assert pairs.count() > page.locator(".book-paragraph").count()
    assert all("译文" in text for text in pairs.locator(".book-translation").all_inner_texts()[1:6])
    assert page.evaluate("bookSentences('Mr. Utterson met Dr. Lanyon. He smiled.\\nThen J. Smith left!', 'en')") == ["Mr. Utterson met Dr. Lanyon.", "He smiled.", "Then J. Smith left!"]
    page.click("#readBookPage")
    page.evaluate("spoken.at(-1).end()")
    langs = page.evaluate("spoken.slice(-2).map(speech => speech.lang)")
    assert langs[0] != langs[1], langs
    page.click("#stopBookVoice")
    shot(page, "lines")
    count = page.evaluate("translated.length")
    page.select_option("#bookView", "both")
    page.select_option("#bookView", "lines")
    expect(page.locator("#bookTranslationStatus")).to_contain_text("机器翻译")
    assert page.evaluate("translated.length") == count
    page.select_option("#bookView", "both")
    expect(page.locator(".book-paragraph:not([hidden]) > .book-source").first).to_be_visible()
    expect(page.locator("#bookTranslationStatus")).to_contain_text("机器翻译")

    click_word(page, "necessaries")
    expect(page.locator("#wordName")).to_have_text("necessaries")
    expect(page.locator("#wordMeaning")).to_contain_text("必需品")
    shot(page, "word")
    page.click("#saveWord")
    expect(page.locator("#wordStatus")).to_have_text("已加入复习卡")
    page.click("#saveWord")
    expect(page.locator("#wordStatus")).to_have_text("这个词已在复习卡里")
    card = page.evaluate("state.cards.find(card => card.lessonId === 'word-necessaries')")
    assert "necessaries and conveniencies" in card["question"] and "必需品" in card["answer"]
    page.evaluate("""() => {
        const node = document.querySelectorAll('.book-paragraph > .book-source')[4].firstChild;
        getSelection().setBaseAndExtent(node, 0, node, 30);
    }""")
    expect(page.locator("#savePassage")).to_be_visible()
    page.click("#savePassage")
    expect(page.locator("#wordStatus")).to_have_text("已存为笔记")
    # Whatever is selected is translated by itself.
    expect(page.locator("#wordTranslation")).to_contain_text("译文")
    select = """([from, to]) => { const node = document.querySelectorAll('.book-paragraph > .book-source')[4].firstChild;
        getSelection().setBaseAndExtent(node, from, node, to); return getSelection().toString(); }"""
    assert page.evaluate(select, [4, 10]) == "annual"
    expect(page.locator("#wordName")).to_have_text("annual")
    expect(page.locator("#wordMeaning")).to_contain_text("年")
    assert page.evaluate(select, [4, 34]) == "annual labour of every nation "
    expect(page.locator("#wordTranslation")).to_contain_text("译文")
    assert page.evaluate("translated.at(-1)") == ["en", "zh", "annual labour of every nation"]
    shot(page, "selected")
    # Without a translator every word still has its meaning.
    page.evaluate("window.kept = Translator; delete window.Translator; wordTranslations.clear()")
    page.evaluate(select, [4, 24])
    expect(page.locator("#wordStatus")).to_contain_text("每个词的意思")
    expect(page.locator("#wordTranslation")).to_contain_text("labour 劳动")
    page.evaluate("window.Translator = kept")
    assert "去" in page.evaluate("lookUpWord('went').then(entry => entry.meaning)")
    assert page.evaluate("state.items[0].title === '摘录 · 国富论' && state.items[0].body.includes('Adam Smith')")
    page.click("#closeBookReader")

    # Every occupation has books that open from its page.
    assert page.evaluate("""() => bookshelfOccupations.every(([code]) => {
        const { books, courses } = careerReading(code);
        return books.length > 1 && books.every(Boolean) && courses.length && courses.every(([, url]) => url);
    })""")
    page.get_by_role("button", name="全球职业").click()
    page.get_by_role("searchbox", name="搜索职业或 ISCO 编号").fill("7411")
    page.locator(".career-list button").first.click()
    shot(page, "career")
    page.locator(".career-books button").first.click()
    expect(page.locator("#bookshelfReaderTitle")).to_have_text("霍金斯电工指南 1")
    page.click("#closeBookReader")
    page.keyboard.press("Escape")

    # All packed books unpack to the advertised number of pages.
    broken = page.evaluate("""async () => {
        const bad = [];
        for (const book of bookshelfBooks) {
            const pages = JSON.parse(await unpackText(`book-${book.id}`));
            if (pages.length !== book.size || pages.some(text => !text.trim() || text.includes('\\ufffd'))) bad.push(book.title);
        }
        return bad;
    }""")
    assert not broken, broken
    page.set_viewport_size({"width": 390, "height": 800})
    page.get_by_role("button", name="公版书籍").click()
    open_book(page, "国富论")
    shot(page, "phone")
    assert page.evaluate("document.querySelector('#bookshelfReader').scrollWidth <= document.querySelector('#bookshelfReader').clientWidth + 1")
    page.click("#closeBookReader")
    page.select_option("#appLanguage", "en", force=True)
    open_book(page, "Wealth")
    expect(page.locator("#readBookPage")).to_have_text("Read this page aloud")
    assert not errors, errors
    # Chinese books: a tapped character is explained with the word it belongs to, offline, and a line is translated.
    page.locator("#closeBookReader").click()
    page.select_option("#appLanguage", "zh-CN", force=True)
    open_book(page, "论语")
    page.wait_for_function("() => document.querySelector('#bookText').textContent.length > 200")
    tap = """word => {
        const walker = document.createTreeWalker(document.querySelector('#bookText'), NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode, at = node.data.search(word);
            if (at < 0 || !node.parentElement.offsetHeight) continue;
            node.parentElement.scrollIntoView({ block: 'center' });
            const range = document.createRange();
            range.setStart(node, at); range.setEnd(node, at + 1);
            const box = range.getBoundingClientRect();
            return [box.x + box.width / 2, box.y + box.height / 2];
        }
    }"""
    for text, name, meaning in [("君子", "君子", "noble person"), ("[學学]而", "學|学", "learn"), ("朋", "朋", "friend")]:
        spot = page.evaluate(tap, text)
        page.mouse.click(*spot)
        expect(page.locator("#wordName")).to_have_text(re.compile(name))
        expect(page.locator("#wordTranslation")).to_contain_text(meaning)
        expect(page.locator("#wordPhonetic")).not_to_be_empty()
    page.evaluate("""() => { const block = [...document.querySelectorAll('#bookText .book-source')].find(node => node.offsetHeight && node.textContent.length > 20);
        getSelection().setBaseAndExtent(block.firstChild, 0, block.firstChild, 14); }""")
    expect(page.locator("#wordTranslation")).to_contain_text("译文")
    assert page.evaluate("translated.at(-1)[1]") == "en"
    shot(page, "selected-zh")
    assert page.evaluate("document.querySelector('#bookshelfReader').scrollWidth <= document.querySelector('#bookshelfReader').clientWidth + 1")
    print("Bilingual reading, voices, word cards, excerpts and career books OK")
