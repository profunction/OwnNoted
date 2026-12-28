"""Verify personal databases, the notebook link, shared views and CSV import."""
import os
import re
from pathlib import Path

import in_chinese
from playwright.sync_api import expect, sync_playwright


def check_databases(page):
    page.locator('nav [data-view="10"]').click()
    home = page.locator(".workspace-home")
    sidebar = home.locator(".workspace-sidebar")
    sidebar.get_by_role("button", name="数据库", exact=True).click()
    panel = home.locator(".workspace-home-main")
    modal = page.locator("#libraryDialog")

    panel.get_by_role("button", name="新建数据库", exact=True).click()
    modal.get_by_label("数据库名称").fill("创作计划")
    modal.get_by_role("button", name="保存", exact=True).click()
    expect(panel.get_by_role("heading", name="创作计划")).to_be_visible()

    panel.get_by_role("button", name="新建记录", exact=True).click()
    modal.get_by_label("标题").fill("第一集脚本")
    modal.get_by_label("笔记正文").fill("为示例准备一个可执行的小练习")
    modal.get_by_label("状态").select_option("进行中")
    modal.get_by_label("负责人").fill("Mei")
    modal.get_by_label("截止日期").fill("2026-12-25")
    modal.get_by_role("button", name="保存", exact=True).click()
    table = panel.get_by_role("table", name="创作计划")
    expect(table).to_contain_text("Mei")

    panel.get_by_role("button", name="看板", exact=True).click()
    column = panel.locator(".database-board-column").filter(has_text="进行中")
    expect(column.get_by_role("button", name="第一集脚本")).to_be_visible()
    panel.get_by_role("button", name="图库", exact=True).click()
    expect(panel.locator(".database-gallery")).to_contain_text("可执行的小练习")
    panel.get_by_role("button", name="列表", exact=True).click()
    panel.get_by_label("筛选记录").fill("找不到")
    expect(panel.get_by_text("没有匹配的记录")).to_be_visible()
    panel.get_by_label("筛选记录").fill("Mei")
    expect(panel.locator(".database-list")).to_contain_text("第一集脚本")

    page.evaluate("""() => {
      const db = databasesOf().find(table => table.name === "创作计划");
      databaseViewState.get(db.id).month = new Date(2026, 11, 1);
    }""")
    panel.get_by_role("button", name="日历", exact=True).click()
    expect(panel.get_by_role("table", name="日历")).to_contain_text("第一集脚本")
    panel.get_by_role("button", name="第一集脚本").click()
    expect(page.locator("#notebookBody")).to_have_value(re.compile("可执行的小练习"))
    page.get_by_role("button", name="返回数据库").click()
    expect(panel.get_by_role("heading", name="创作计划")).to_be_visible()

    panel.get_by_role("button", name="所有数据库").click()
    panel.get_by_role("button", name="导入 CSV").click()
    modal.get_by_label("选择 CSV 文件").set_input_files({
        "name": "资料索引.csv", "mimeType": "text/csv",
        "buffer": '标题,来源,笔记正文\r\n"参考,一",公开资料,"第一行\n第二行"\r\n'.encode("utf-8"),
    })
    expect(modal.get_by_label("数据库名称")).to_have_value("资料索引")
    modal.get_by_role("button", name="保存", exact=True).click()
    expect(panel.get_by_role("heading", name="资料索引")).to_be_visible()
    expect(panel.get_by_role("table", name="资料索引")).to_contain_text("公开资料")

    page.reload()
    page.locator('nav [data-view="10"]').click()
    sidebar.get_by_role("button", name="数据库", exact=True).click()
    panel.get_by_role("button", name="资料索引", exact=True).click()
    panel.get_by_role("button", name="参考,一", exact=True).click()
    expect(page.locator("#notebookBody")).to_have_value("参考,一\n第一行\n第二行")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
        page = browser.new_page(viewport={"width": 1240, "height": 900})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(os.getenv("TEST_URL", Path("dist/OwnNoted.html").resolve().as_uri()))
        check_databases(page)
        assert not errors, errors
        print("Verified typed properties, views, notebook, CSV quoting and reload.")
