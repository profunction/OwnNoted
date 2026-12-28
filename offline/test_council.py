"""Several helpers discuss a question one after another, and the leader's steps become tasks."""
import os
from pathlib import Path

import in_chinese
from playwright.sync_api import expect, sync_playwright

shots, errors = os.getenv("READER_SHOTS"), []
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    context = browser.new_context(viewport={"width": 412, "height": 840}, has_touch=True, is_mobile=True)
    # A stand-in for the AI inside the Android app.
    context.add_init_script("""window.asked = []; window.ownNotedAI = { status: () => ({ state: 'ready', total: 1, done: 1 }), stop() { window.halted = true; window.release?.(); },
      ask: async (rules, turns, question, part) => { asked.push([rules, question]); part('…'); if (window.hold) await new Promise(done => { release = done; });
        if (window.fail === asked.length) throw Error(failWith);
        return rules.includes('「主 AI」') ? '可以小量试卖。\\n下一步\\n1. 做三种口味\\n2. 问十个朋友\\n- 拍一条短视频' : '第' + asked.length + '个意见'; } };""")
    page = context.new_page()
    page.set_default_timeout(8000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((Path(__file__).parents[1] / "dist" / "OwnNoted.html").as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    says, status = page.locator(".council-say"), page.locator("#councilDialog .workspace-status")
    box, send = page.get_by_label("问主 AI"), page.get_by_role("button", name="发送")

    # By default one main AI answers, with what it knows of the notebook, and it remembers the chat.
    page.evaluate("""change(data => { data.agents = [{ id: 'a1', name: '客户跟进', projects: [{ id: 'p1', name: '年饼' }] }];
      data.items.unshift({ id: 'l1', kind: 3, title: '', body: '王太太订了五盒', project: 'p1', created: 1, folder: '' }); })""")
    page.evaluate("openCouncil()")
    if shots: page.wait_for_timeout(300); page.screenshot(path=f"{shots}/council0.png")
    send.tap()
    assert page.evaluate("asked.length") == 0
    box.fill("要不要卖年饼")
    send.tap()
    expect(page.get_by_role("button", name="叫分支一起讨论")).to_be_visible()
    expect(says).to_have_count(1)
    assert page.evaluate("asked[0][0].includes('OwnNoted') && typeof langGraph.StateGraph === 'function'")
    # Then the main AI calls its branches, which follow from the question; the person's own agent can join.
    page.evaluate("asked.length = 0; councilPicked.set('own-a1', true)")
    page.get_by_role("button", name="叫分支一起讨论").tap()
    expect(status).to_contain_text("讨论好了")
    names = page.locator(".council-say.is-branch b").all_text_contents()
    assert names == ["📈 选品", "🧮 算账", "🗓️ 计划", "🤖 客户跟进", "🔍 挑毛病"], names
    expect(says.last).to_contain_text("可以小量试卖")
    asked = page.evaluate("asked")
    assert "王太太订了五盒" in asked[3][1] and "第1个意见" in asked[3][1] and "第5个意见" in asked[5][1] and "之前聊过" in asked[0][1], asked
    if shots: page.wait_for_timeout(300); page.screenshot(path=f"{shots}/council.png")
    page.get_by_role("button", name="下一步加进待办").tap()
    expect(status).to_contain_text("已加进待办")
    assert page.evaluate("state.items.filter(item => item.kind === 1).map(item => item.title)") == ["做三种口味", "问十个朋友", "拍一条短视频"]
    page.get_by_role("button", name="存成笔记").last.tap()
    page.wait_for_function("() => state.items[0].title.startsWith('AI 讨论') && state.items[0].body.includes('可以小量试卖')")

    # One that fails is passed over; too little memory ends the meeting; stopping or closing it stops the model.
    page.evaluate("asked.length = 0; fail = 1; failWith = 'failed'; openCouncil('要不要卖茶叶', '', true)")
    expect(status).to_contain_text("讨论好了")
    expect(says.first).to_contain_text("没有回答成功")
    page.evaluate("asked.length = 0; fail = 2; failWith = 'memory'; openCouncil('要不要卖茶叶', '', true)")
    expect(status).to_contain_text("内存不够")
    assert page.evaluate("asked.length") == 2
    page.evaluate("fail = 0; hold = true; halted = false; asked.length = 0; openCouncil('要不要卖茶叶', '', true)")
    expect(says.first).to_contain_text("…")
    page.wait_for_function("() => asked.length === 1")
    page.get_by_role("button", name="停止").tap()
    expect(status).to_contain_text("已停止")
    page.wait_for_timeout(300)
    assert page.evaluate("halted && asked.length === 1"), "The meeting went on"
    page.evaluate("halted = false; openCouncil('要不要卖茶叶', '', true)")
    page.wait_for_function("() => asked.length === 2")
    page.evaluate("phoneBack()")
    page.wait_for_timeout(300)
    assert page.evaluate("halted && asked.length === 2 && !$('councilDialog').open"), "Closing did not stop it"
    page.evaluate("hold = false")

    # The assistant calls the group; a day in the sentence still makes an entry.
    assert page.evaluate("[understandJarvis('让团队讨论要不要开网店').type, understandJarvis('让团队讨论要不要开网店').text, understandJarvis('明天下午三点讨论合约').type !== 'council', understandJarvis('ask the team to discuss a new shop').text]") == ["council", "要不要开网店", True, "a new shop"]
    # From a product, with its figures.
    page.evaluate("asked.length = 0; change(data => { data.products = [{ id: 'x', name: '唇釉', price: 20, rate: 10, created: 1 }]; }).then(() => openProductForm(state.products[0]))")
    page.get_by_role("button", name="让 AI 讨论").tap()
    send.tap()
    expect(status).to_contain_text("讨论好了")
    assert "10%" in page.evaluate("asked[0][1]") and "2" in page.evaluate("asked[0][1]")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "wider than the screen"

    # Without an AI on the device the question goes to one on the web.
    page.evaluate("ownNotedAI.status = () => ({ state: 'none' }); copyAIPrompt = async (...sent) => { handed = sent; }; openCouncil('要不要卖茶叶')")
    send.tap()
    page.get_by_role("button", name="用 DeepSeek 讨论").tap()
    page.wait_for_function("() => window.handed?.[1] === 'deepseek' && handed[0].includes('主 AI') && handed[0].includes('茶叶')")
    assert not errors, errors
    browser.close()
print("AI discussion OK")
