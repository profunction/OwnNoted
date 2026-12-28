"""Verify mouse-wheel scrolling across views and at nested panel boundaries."""
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright


def check_scrolling(page):
    page.set_viewport_size({"width": 1180, "height": 650})
    page.evaluate("""async () => {
      const date = iso();
      await change(data => {
        data.agents = [{id: "scroll-agent", name: "测试", projects: [{id: "scroll-project", name: "项目"}]}];
        data.items = Array.from({length: 32}, (_, index) => ({
          id: "scroll-" + index, kind: index % 2 ? 1 : 3,
          done: index % 2 ? "" : date, project: "scroll-project",
          title: "滚动测试 " + index,
          body: index === 0 ? Array.from({length: 64}, (_, n) => "正文第 " + n + " 行").join("\\n") : "项目记录",
          created: Date.now()
        }));
        data.goals = {[date]: Array.from({length: 18}, (_, index) => ({
          title: "目标 " + index, time: "", step: "", done: false, star: false
        }))};
      });
      day.value = date;
      render();
    }""")

    def scroll_page(label):
        page.evaluate("window.scrollTo(0, 0)")
        page.mouse.move(4, 360)
        page.mouse.wheel(0, 450)
        try:
            page.wait_for_function("() => window.scrollY > 20", timeout=5000)
            page.mouse.wheel(0, -650)
            page.wait_for_function("() => window.scrollY <= 1", timeout=5000)
        except Exception as error:
            raise AssertionError(f"Page must scroll up and down in {label}") from error

    for view in (0, 1, 7, 3):
        page.click(f'nav [data-view="{view}"]')
        scroll_page(view)

    page.set_viewport_size({"width": 850, "height": 560})
    page.click('nav [data-view="11"]')
    page.get_by_role("button", name="全球职业").click()
    page.get_by_role("searchbox", name="搜索职业或 ISCO 编号").fill("")
    scroll_page("occupation directory")
    page.click("#openLearningArchive")
    scroll_page("course archive")
    page.set_viewport_size({"width": 1180, "height": 650})

    page.click('nav [data-view="7"]')
    page.click('#featureLinks [data-view="2"]')
    scroll_page("board")
    for view in (5, 6, 4):
        page.click('nav [data-view="1"]')
        control = page.locator(f'#featureLinks [data-view="{view}"]')
        if control.is_visible():
            control.click()
            scroll_page(view)

    page.click('nav [data-view="1"]')
    page.locator("#notebookList button").first.click()
    page.click("#notebookActions summary")
    page.select_option("#turnDirection", "vertical")
    page.click("#notebookActions summary")
    paper = page.locator("#paperViewport")
    paper.evaluate("node => node.scrollTop = 0")
    paper.hover(position={"x": 160, "y": 140})
    page.mouse.wheel(0, 260)
    page.wait_for_function("() => document.querySelector('#paperViewport').scrollTop > 50")
    page.mouse.wheel(0, -320)
    page.wait_for_function("() => document.querySelector('#paperViewport').scrollTop <= 1")
    paper.evaluate("node => node.scrollTop = node.scrollHeight")
    origin = page.evaluate("window.scrollY")
    page.mouse.wheel(0, 380)
    page.wait_for_function("origin => window.scrollY > origin + 15", arg=origin)
    expect(page.locator("#notebookBody")).to_have_value(
        "滚动测试 0\n" + "\n".join(f"正文第 {i} 行" for i in range(64))
    )
    paper.evaluate("node => node.scrollTop = 0")
    paper.hover(position={"x": 160, "y": 230})
    origin = page.evaluate("window.scrollY")
    assert origin > 0
    page.mouse.wheel(0, -400)
    page.wait_for_function("origin => window.scrollY < origin - 15", arg=origin)

    page.click('nav [data-view="0"]')
    page.locator(".fc-day-today .fc-daygrid-day-number").click()
    scroller = page.locator("#agenda .fc-scroller").filter(visible=True).last
    scroller.hover(position={"x": 140, "y": 70})
    scroller.evaluate("node => node.scrollTop = node.scrollHeight")
    origin = page.evaluate("window.scrollY")
    page.mouse.wheel(0, 450)
    page.wait_for_function("origin => window.scrollY > origin + 15", arg=origin)

    page.click('nav [data-view="1"]')
    page.set_viewport_size({"width": 375, "height": 720})
    assert page.evaluate("document.documentElement.scrollWidth <= 375")
    notes = page.locator("#notebookList")
    notes.hover(position={"x": 120, "y": 40})
    page.mouse.wheel(0, 260)
    page.wait_for_function("() => document.querySelector('#notebookList').scrollTop > 50")
    page.mouse.wheel(0, -320)
    page.wait_for_function("() => document.querySelector('#notebookList').scrollTop <= 1")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(os.getenv("TEST_URL", Path("dist/OwnNoted.html").resolve().as_uri()))
        page.locator(".fc").wait_for()
        check_scrolling(page)
        assert not errors, errors
        print("Verified vertical scrolling across views, long notes, calendar, and the mobile note list")
