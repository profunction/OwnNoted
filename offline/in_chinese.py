"""Importing this starts every test page in Chinese, the language these tests read. The app itself starts in English."""
from playwright.sync_api import Browser

CHOOSE = "try { localStorage.getItem('OwnNoted.language') ?? localStorage.setItem('OwnNoted.language', 'zh-CN') } catch {}"
new_context, new_page = Browser.new_context, Browser.new_page


def context_in_chinese(self, **options):
    context = new_context(self, **options)
    context.add_init_script(CHOOSE)
    return context


def page_in_chinese(self, **options):
    page = new_page(self, **options)
    page.context.add_init_script(CHOOSE)
    return page


Browser.new_context, Browser.new_page = context_in_chinese, page_in_chinese
