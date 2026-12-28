"""Exercise the new home, resources, settings, and durable conversations."""
import functools
import http.server
import os
import threading
from pathlib import Path

import in_chinese
from playwright.sync_api import expect, sync_playwright


def check_workspace(page, touch=False):
    def activate(control):
        control.tap() if touch else control.click()

    page.set_viewport_size({"width": 834, "height": 1194})
    activate(page.locator('nav [data-view="10"]'))
    workspace = page.locator(".workspace-home")
    expect(workspace.get_by_role("heading", name="我的工作台")).to_be_visible()
    expect(workspace.locator(".workspace-learning .workspace-entry-list button")).to_have_count(3)
    expect(workspace.locator(".workspace-sidebar svg").first).to_be_visible()
    activate(workspace.get_by_role("button", name="资源库", exact=True))
    resource = workspace.locator(".workspace-home-main")
    expect(resource.locator(".resource-categories button")).to_have_count(6)
    activate(resource.get_by_role("button", name="模板", exact=True))
    expect(resource.locator(".note-template-tile")).to_have_count(12)
    resource.get_by_label("模板分类").select_option("work")
    expect(resource.get_by_role("button", name="短视频发布计划", exact=True)).to_be_visible()
    expect(resource.get_by_role("button", name="康奈尔笔记", exact=True)).to_have_count(0)
    resource.get_by_label("模板分类").select_option("")
    resource.get_by_role("searchbox", name="搜索模板").fill("收支")
    expect(resource.locator(".note-template-tile")).to_have_count(1)
    activate(resource.get_by_role("button", name="收支记账", exact=True))
    expect(page.locator("#notebookBlocks table")).to_contain_text("金额")

    activate(page.locator('nav [data-view="10"]'))
    activate(workspace.get_by_role("button", name="会议", exact=True))
    activate(resource.get_by_role("button", name="新建会议记录", exact=True))
    expect(page.locator("#notebookBlocks table")).to_contain_text("负责人")
    activate(page.locator('nav [data-view="10"]'))
    expect(workspace.get_by_role("heading", name="我的工作台")).to_be_visible()
    workspace.get_by_role("searchbox", name="搜笔记，或想一个问题").fill("议记")
    activate(workspace.get_by_role("button", name="搜索工作区"))
    search = page.locator("#libraryDialog")
    expect(search.get_by_role("button", name="会议记录", exact=True)).to_be_visible()
    activate(search.get_by_role("button", name="关闭"))
    activate(workspace.get_by_role("button", name="会议", exact=True))
    expect(resource.get_by_role("button", name="会议记录", exact=False)).to_have_count(2)
    activate(page.locator('nav [data-view="10"]'))
    expect(workspace.get_by_role("heading", name="我的工作台")).to_be_visible()
    activate(workspace.get_by_role("button", name="对话", exact=True))
    activate(workspace.get_by_role("button", name="新对话", exact=True))
    page.locator("#workspacePrompt").fill("去哪里找模板")
    activate(resource.get_by_role("button", name="发送", exact=True))
    expect(resource.get_by_role("button", name="打开模板库", exact=True)).to_be_visible()

    activate(workspace.get_by_role("button", name="资源库", exact=True))
    activate(resource.get_by_role("button", name="助手", exact=True))
    activate(resource.get_by_role("button", name="新建助手", exact=True))
    modal = page.locator("#libraryDialog")
    modal.get_by_label("助手名称").fill("复习帮手")
    modal.get_by_label("提问草稿").fill("帮我找学习模板")
    activate(modal.get_by_role("button", name="保存", exact=True))
    row = resource.locator(".workspace-assistant-row").filter(has_text="复习帮手")
    activate(row.get_by_role("button", name="打开对话"))
    expect(page.locator("#workspacePrompt")).to_have_value("帮我找学习模板")

    activate(page.locator("#librarySettings"))
    settings = page.locator("#workspaceSettings")
    settings.get_by_role("searchbox", name="搜索设置").fill("Ollama")
    expect(settings.locator(".settings-row")).to_have_count(1)
    settings.get_by_role("searchbox", name="搜索设置").fill("")
    settings.get_by_label("外观").select_option("dark")
    assert page.evaluate("document.documentElement.classList.contains('dark-theme')")
    settings.get_by_label("外观").select_option("light")
    settings.get_by_label("打开应用时").select_option("10")
    activate(settings.get_by_role("button", name="关闭"))
    page.reload()
    expect(workspace.get_by_role("heading", name="我的工作台")).to_be_visible()
    activate(workspace.get_by_role("button", name="对话", exact=True))
    expect(workspace.locator(".workspace-sidebar")).to_contain_text("去哪里找模板")
    activate(workspace.get_by_role("button", name="资源库", exact=True))
    activate(resource.get_by_role("button", name="助手", exact=True))
    expect(resource.locator(".workspace-assistant-row")).to_contain_text("复习帮手")

    page.set_viewport_size({"width": 375, "height": 800})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if page.locator(".feature-home").is_visible(): activate(page.locator(".feature-home"))
    activate(page.locator("#librarySettings"))
    settings.get_by_label("打开应用时").select_option("0")
    activate(settings.get_by_role("button", name="关闭"))
    activate(page.locator('nav [data-view="0"]'))
    expect(page.locator(".fc-dayGridMonth-view")).to_be_visible()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
        page = browser.new_page(has_touch=True, is_mobile=True)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        # Served from an address, as in the Android and desktop apps. Opened straight from a file, Chromium now and then
        # forgets the settings of a page (not its notes) when it is loaded again.
        serve = functools.partial(http.server.SimpleHTTPRequestHandler, directory="dist")
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), serve)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        page.goto(os.getenv("TEST_URL", f"http://127.0.0.1:{server.server_port}/OwnNoted.html"))
        check_workspace(page, touch=True)
        assert not errors, errors
        print("Verified the workspace, searchable templates, notes, chats, custom assistants, preferences and mobile layout.")
