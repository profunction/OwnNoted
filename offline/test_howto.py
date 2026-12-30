"""\"Make New Year cookies\" teaches how to make them: amounts, steps, repairs and advice, with nothing left to fill in."""
import base64, os
from pathlib import Path
import in_chinese
from page_server import serve
from playwright.sync_api import expect, sync_playwright

SHOTS = os.environ.get("READER_SHOTS")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME"))
    context = browser.new_context(viewport={"width": 412, "height": 840})
    context.add_init_script("""window.ownNotedAI = { status: () => ({ state: 'ready', total: 1, done: 1 }), stop() {},
      ask: async () => '1. 关掉总水阀\\n2. 拆开水龙头|手柄\\n3. 换新的垫圈\\n4. 装回去，开水试\\n建议：先拍照再拆' };""")
    page = context.new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(serve())
    page.wait_for_function("() => typeof state === 'object' && state")

    # Which lesson, and only for making: selling keeps its own page.
    for text, guide in [("做年饼", "peanut"), ("我想做黄梨挞", "tart"), ("做杏仁饼", "almond"), ("做牛油曲奇", "butter"), ("学做鸡蛋卷", None), ("做鸡蛋卷", "kapit"), ("我要卖年饼", None),
                        ("修水龙头", None), ("make pineapple tarts", "tart"), ("bake butter cookies", "butter"), ("make New Year cookies", "peanut"), ("Saya nak buat biskut kacang", "peanut")]:
        assert page.evaluate("text => howToFor(readIdea(text))?.id ?? null", text) == guide, text
    # Every text in three languages, table rows complete, the steps and the flow chart whole, and the dates in order.
    wrong = page.evaluate("""() => {
      const bad = [];
      for (const guide of howTos) {
        for (const text of [guide.name, guide.level, guide.why, ...guide.say ? [guide.say] : [], ...guide.steps, ...guide.done, ...guide.tips, ...(guide.tools || []), ...[...guide.needs, ...guide.fixes].flatMap(row => row.split(';'))])
          if (![1, 3].includes(text.split('|').length)) bad.push(text);
        for (const row of [...guide.needs, ...guide.fixes]) if (row.split(';').length !== 3) bad.push(row);
        for (const step of guide.steps) if (!step.split('|').every(text => /^[^：:]{1,30}[：:]/.test(text))) bad.push(step);
        if (new Set([guide.flow, guide.flowEn, guide.flowMs].map(flow => JSON.stringify(flow.map(step => Array.isArray(step))))).size !== 1) bad.push(guide.id);
        for (const [language, text] of ['做' + guide.name.split('|')[0], 'make ' + guide.name.split('|')[1], 'saya nak buat ' + guide.name.split('|')[2]].entries())
          for (const today of ['2026-12-29', '2027-01-29']) {
            const { title, blocks } = ideaNote(text, [], today), all = JSON.stringify(blocks), days = [...all.matchAll(/(\\d{4}-\\d\\d-\\d\\d) · /g)].map(match => match[1]);
            if (howToFor(readIdea(text)) !== guide || days.length !== 4 || days.some((day, at) => day <= (at ? days[at - 1] : today))) bad.push([text, today, days]);
            if (/undefined|NaN|\\||＿|        /.test(all) || (language && /\\p{Script=Han}/u.test(title + all))) bad.push([text, all.match(/undefined|NaN|\\||＿|        |\\p{Script=Han}/u)?.[0], all.slice(Math.max(0, all.search(/undefined|\\||\\p{Script=Han}/u) - 60)).slice(0, 120)]);
          }
      }
      const { blocks } = ideaNote('做年饼', [], '2026-12-29');
      if (!JSON.stringify(blocks).includes('2027-02-03 · 贴名字')) bad.push('festival');
      return bad;
    }""")
    assert wrong == [], wrong

    page.locator('nav [data-view="10"]').click()
    page.locator(".home-features").get_by_role("button", name="想点子", exact=True).click()
    page.get_by_role("button", name="做年饼", exact=True).click()
    page.get_by_role("button", name="出模板", exact=True).click()
    editor = page.locator("#notebookBlocks .bn-editor")
    expect(editor.locator("h1").first).to_have_text("做年饼 · 一步一步做")
    for text in ["350 克", "170°C 烤 15–20 分钟", "一次加 1 茶匙油", "先烤 3 个试温度", "花生或坚果过敏"]: expect(editor).to_contain_text(text)
    for text in ["为谁做", "最简单的做法"]: expect(editor).not_to_contain_text(text)
    expect(editor.locator("img")).to_have_count(2)
    pictures = page.evaluate("state.items[0].richBlocks.slice(1, 3).map(block => block.props.url)")
    if SHOTS:
        for at, url in enumerate(pictures): Path(SHOTS, f"howto-map{at}.jpg").write_bytes(base64.b64decode(url.split(",")[1]))
        page.wait_for_timeout(600)
        page.screenshot(path=SHOTS + "/howto1.png")
        page.get_by_text("一步一步做", exact=True).last.scroll_into_view_if_needed()
        page.mouse.move(200, 500); page.mouse.wheel(0, 500); page.wait_for_timeout(400)
        page.screenshot(path=SHOTS + "/howto2.png")
    # A ticked step does not take the others out of the picture.
    page.locator("#notebookBlocks .bn-block-content[data-content-type=checkListItem]", has_text="1. 烤花生").locator("input").check()
    page.evaluate("flushNotebook()")
    assert page.evaluate("ideaBranches(state.items[0].richBlocks).find(branch => branch.name === '一步一步做').leaves.slice(0, 2)") == ["1. 烤花生", "2. 磨碎"]
    # The other cookies are one press away.
    page.locator("#noteHowTo").click()
    expect(page.locator(".howto-list button")).to_have_count(5)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if SHOTS: page.screenshot(path=SHOTS + "/howto3.png")
    page.locator(".howto-list button", has_text="黄梨挞").click()
    expect(editor.locator("h1").first).to_have_text("做黄梨挞 · 一步一步做")
    expect(editor).to_contain_text("165°C 烤 20–23 分钟")

    # Anything else is taught by the AI inside the phone, above what is there, and says that it can be wrong.
    page.evaluate("saveIdeaNote('修水龙头')")
    expect(editor.locator("h1").first).to_have_text("修水龙头 · 脑力激荡")
    expect(editor).to_contain_text("先做最小的一份")
    expect(editor).not_to_contain_text("为谁做")
    page.locator("#noteHowTo").click()
    page.get_by_role("button", name="请离线 AI 一步一步教").click()
    expect(editor).to_contain_text("3. 换新的垫圈")
    expect(editor).to_contain_text("先拍照再拆")
    expect(editor).to_contain_text("可能有错")
    expect(editor).to_contain_text("先做最小的一份")
    assert errors == [], errors
    browser.close()
print("Lessons OK")
