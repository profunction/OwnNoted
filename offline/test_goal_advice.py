"""Check date-specific AI prompts and the Windows clipboard handoff."""
import json
import os
import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright


def check_goal_advice(page, desktop=False):
    page.click('nav [data-view="7"]')
    page.fill("#day", "2031-06-15")
    page.dispatch_event("#day", "change")
    page.evaluate("""async () => {
      await change(data => {
        data.goals = {
          ...data.goals,
          "2031-06-15": [{title:"写好客户提案",step:"整理客户需求",category:"work",time:"10:00",endTime:"11:00",star:true}],
          "2031-06-16": [{title:"第二天的目标",step:"",time:"",star:false}]
        };
        data.items.push(
          {id:"advice-event",kind:2,date:"2031-06-15",time:"09:00",duration:30,title:"开会",body:"私密项目正文",created:Date.now()},
          {id:"advice-other-event",kind:2,date:"2031-06-16",time:"14:00",duration:45,title:"第二天的日程",body:"",created:Date.now()}
        );
      });
    }""")
    page.click('#featureLinks [data-view="9"]')
    expect(page.locator("#day")).to_have_value("2031-06-15")
    expect(page.locator("#adviceSummary")).to_have_text("这天共有 1 个目标、1 项安排。")
    page.fill("#adviceExtra", "只有两小时")
    page.click("#advicePreview summary")
    prompt = page.input_value("#advicePrompt")
    assert "写好客户提案" in prompt and "09:00–09:30 开会" in prompt
    assert "10:00–11:00" in prompt and "只有两小时" in prompt
    assert "第二天的" not in prompt and "私密项目正文" not in prompt

    if desktop:
        # The tested copy-only action does not launch an external browser.
        with page.expect_response(lambda res: res.url.endswith("/api/advice-link")) as response:
            page.click("#adviceCopy")
        assert response.value.ok
        request = json.loads(response.value.request.post_data)
        assert request == {"prompt": prompt, "provider": ""}
        expect(page.locator("#adviceStatus")).to_have_text("已复制提示词")
        expect(page.locator("#adviceProvider")).to_have_value("chatgpt")
    else:
        assert page.locator("#adviceLocal").is_hidden()
        page.evaluate("""() => {
          Object.defineProperty(navigator, "clipboard", {
            configurable: true, value: { writeText: async text => { window.testClipboard = text; } }
          });
          window.open = url => { window.testOpenedURL = url; };
        }""")
        page.select_option("#adviceProvider", "deepseek")
        page.click("#adviceOpen")
        expect(page.locator("#adviceStatus")).to_contain_text("已复制提示词")
        assert page.evaluate("window.testClipboard") == prompt
        assert page.evaluate("window.testOpenedURL") == "https://chat.deepseek.com/"

    page.click("#next")
    expect(page.locator("#advicePrompt")).to_have_value(
        re.compile("第二天的目标.*第二天的日程", re.S)
    )
    assert "只有两小时" not in page.input_value("#advicePrompt")
    page.click("#prev")
    expect(page.locator("#adviceExtra")).to_have_value("只有两小时")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
        page = browser.new_page(viewport={"width": 1350, "height": 840})
        page.goto(os.getenv("TEST_URL", Path("dist/OwnNoted.html").resolve().as_uri()))
        page.locator(".fc").wait_for()
        check_goal_advice(page)
        page.set_viewport_size({"width":375,"height":720})
        for lang in ["zh-CN", "en", "ms"]:
            page.select_option("#appLanguage", lang)
            assert page.evaluate("document.documentElement.scrollWidth <= 375")
        print("Goal advice copies a date-specific prompt and opens the selected free web AI.")
