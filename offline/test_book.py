import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROME', '/usr/bin/chromium'))
    page = browser.new_page(viewport={"width": 1350, "height": 840})
    page.set_default_timeout(15000)
    page.set_default_navigation_timeout(30000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(os.getenv("TEST_URL", Path("dist/OwnNoted.html").resolve().as_uri()))
    page.locator(".fc").wait_for()
    page.evaluate("""async () => {
      await change(s => {
        s.items = [
          {id:'a',kind:0,created:Date.now(),title:'周五的想法',body:'咖啡馆窗边的光很好，想在这里拍一条短片。\\n\\n开头先让观众看到成果，再慢慢讲过程。\\n带上小脚架，录一段街边的声音。'},
          {id:'b',kind:0,created:Date.now(),title:'客户提案',body:'列出三个最重要的问题。'},
          {id:'c',kind:0,created:Date.now(),title:'读书随笔',body:'把这句话记下来。'}
        ];
        s.goals = {[iso()]: [
          {title:'准备小脚架',step:'确认电量',time:'08:15',done:true,star:false},
          {title:'拍摄一段短片',step:'在窗边选一个机位',time:'09:30',done:false,star:true},
          {title:'整理素材',step:'挑出三段画面',time:'15:00',done:false,star:false}
        ]};
      });
    }""")
    page.click('nav [data-view="7"]')
    goals = page.locator("#dailyGoal").bounding_box()
    details = page.locator("#dailyBookDetails").bounding_box()
    assert 440 < goals["width"] < 760, goals
    assert details["x"] >= goals["x"] + goals["width"]
    assert abs(goals["y"] - details["y"]) <= 1
    if os.getenv("CAPTURE"):
        page.screenshot(path="../shared/downloads/OwnNoted-Compact-Goals.png")
    page.click('nav [data-view="1"]')
    expect(page.locator("#bookCounter")).to_have_text("1 / 3")
    sheet = page.locator("#paperViewport").bounding_box()
    assert sheet["width"] >= 960 and sheet["height"] >= 512, sheet
    assert sheet["height"] % 32 == 0, sheet
    page.set_viewport_size({"width": 1440, "height": 1024})
    taller = page.locator("#paperViewport").bounding_box()
    assert taller["height"] > sheet["height"] and taller["width"] > sheet["width"], taller
    page.set_viewport_size({"width": 1350, "height": 840})
    lines = 2 * int(sheet["height"] / 32) + 3
    if os.getenv("CAPTURE"):
        page.mouse.move(0,0)
        page.screenshot(path="../shared/downloads/OwnNoted-Large-Preview.png")
    page.click("#bookNext")
    expect(page.locator("#notebookBody")).to_have_value("客户提案\n列出三个最重要的问题。")
    page.click("#notebookActions summary")
    page.select_option("#turnDirection", "vertical")
    page.click("#notebookActions summary")
    expect(page.locator("#bookPrev")).to_have_text("↑")
    page.locator("#bookCounter").scroll_into_view_if_needed()
    rect = page.locator("#bookCounter").bounding_box()
    x = rect["x"] + 5
    y = rect["y"] + 5
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y-90, steps=5)
    page.mouse.up()
    expect(page.locator("#bookCounter")).to_have_text("3 / 3")
    page.click("#bookPrev")
    page.fill("#notebookBody", "\n".join(str(i) for i in range(lines)))
    expect(page.locator("#notebookStatus")).to_have_text("已保存")
    page.evaluate("document.getElementById('paperViewport').scrollTop = 0")
    page.click("#bookNext")
    assert page.evaluate("document.getElementById('paperViewport').scrollTop > 0")
    assert page.input_value("#notebookBody").startswith("0\n1\n2")
    expect(page.locator("#bookCounter")).to_contain_text("第 2 / 3 页")
    page.click("#bookNext")
    expect(page.locator("#bookCounter")).to_contain_text("第 3 / 3 页")
    page.click("#bookPrev")
    expect(page.locator("#bookCounter")).to_contain_text("第 2 / 3 页")
    page.reload()
    page.locator(".fc").wait_for()
    page.click('nav [data-view="1"]')
    expect(page.locator("#turnDirection")).to_have_value("vertical")
    page.locator("#paperViewport").hover()
    page.mouse.wheel(0,150)
    expect(page.locator("#bookCounter")).to_have_text("1 / 3")
    page.click("#bookNext")
    expect(page.locator("#bookCounter")).to_contain_text("2 / 3")
    page.click("#bookPrev")
    page.click("#notebookActions summary")
    page.select_option("#turnDirection", "horizontal")
    page.click("#notebookActions summary")
    page.locator("#paperViewport").hover()
    page.mouse.wheel(150,0)
    expect(page.locator("#notebookBody")).to_have_value("\n".join(str(i) for i in range(lines)))
    page.set_viewport_size({"width":375,"height":750})
    assert page.evaluate("document.documentElement.scrollWidth <= 375")
    assert page.locator("#paperViewport").bounding_box()["height"] >= 448
    assert not errors, errors
    print("Verified goal width, book navigation, long notes, trackpad, and saved direction")
