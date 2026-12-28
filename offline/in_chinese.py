"""Importing this starts every test page in Chinese, the language these tests read. The app itself starts in English."""
from playwright.sync_api import Browser, BrowserType

CHOOSE = "try { localStorage.getItem('OwnNoted.language') ?? localStorage.setItem('OwnNoted.language', 'zh-CN') } catch {}"
new_context, new_page, connect = Browser.new_context, Browser.new_page, BrowserType.connect_over_cdp


def context_in_chinese(self, **options):
    context = new_context(self, **options)
    context.add_init_script(CHOOSE)
    return context


def page_in_chinese(self, **options):
    page = new_page(self, **options)
    page.context.add_init_script(CHOOSE)
    return page


def desktop_in_chinese(self, *address, **options):
    browser = connect(self, *address, **options)
    for page in browser.contexts[0].pages:
        if page.url.startswith("ownnoted://local/index.html"):
            page.wait_for_function("() => typeof state === 'object' && Boolean(state) && typeof languageChoice === 'object'")
            page.evaluate("if (!localStorage.getItem('OwnNoted.language')) { languageChoice.value = 'zh-CN'; languageChoice.onchange(); }")
    return browser


Browser.new_context, Browser.new_page, BrowserType.connect_over_cdp = context_in_chinese, page_in_chinese, desktop_in_chinese
