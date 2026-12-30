"""One line such as "I want to sell New Year cookies" becomes a page of ideas for it."""
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import sync_playwright, expect

SHOTS = os.environ.get("READER_SHOTS")
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME"))
    context = browser.new_context(viewport={"width": 412, "height": 840})
    # A stand-in for the AI inside the Android app.
    context.add_init_script("""window.ownNotedAI = { status: () => ({ state: 'ready', total: 1, done: 1 }), stop() {},
      ask: async () => '1. 做一款榴莲口味\\n2. 找花店一起卖|礼盒;\\n\\n- 开放厨房直播' };""")
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((Path(__file__).parents[1] / "dist" / "OwnNoted.html").as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")

    # What is understood from the sentence.
    for text, kind, topic, language in [
        ("我要卖年饼", "sell", "年饼", 0), ("我想在新加坡卖奶茶", "sell", "奶茶", 0), ("我打算开一家咖啡店", "sell", "开一家咖啡店", 0),
        ("I want to sell New Year cookies", "sell", "New Year cookies", 1), ("Saya nak jual kuih raya", "sell", "kuih raya", 2),
        ("办一个生日派对", "event", "办一个生日派对", 0), ("去槟城旅行三天", "trip", "去槟城旅行三天", 0), ("拍美食短视频", "content", "拍美食短视频", 0),
        ("我想学吉他", "learn", "学吉他", 0), ("怎么让房间整齐", "other", "怎么让房间整齐", 0), ("脑力激荡：卖蜡烛", "sell", "蜡烛", 0),
    ]:
        found = page.evaluate("text => readIdea(text)", text)
        assert (found["kind"], found["topic"], found["language"]) == (kind, topic, language), (text, found)
    # The festival is the next one that leaves at least a week.
    season = "([text, today]) => { const found = ideaSeason(text, today); return found && [found.date, found.days]; }"
    assert page.evaluate(season, ["卖年饼", "2026-12-28"]) == ["2027-02-06", 40]
    assert page.evaluate(season, ["卖年饼", "2027-02-03"])[0] == "2028-01-26"
    assert page.evaluate(season, ["卖月饼", "2026-12-28"])[0] == "2027-09-15"
    assert page.evaluate(season, ["卖奶茶", "2026-12-28"]) is None
    # Every text has one or three languages, and every page has its parts, for all kinds of goods.
    wrong = page.evaluate("""() => {
      const bad = [];
      for (const text of ['卖年饼','卖月饼','卖粽子','卖奶茶','卖蛋糕','卖裙子','卖口红','卖蜡烛','卖二手书','卖电子书','补习服务，做生意','卖木头','办派对','去旅行','拍视频','学英文','整理房间']) {
        const idea = readIdea(text);
        for (const part of ideaLayout(idea, ['AI'], '2026-12-28')) for (const value of part.slice(1).flatMap(value => value.split(';')))
          if (![1, 3].includes(value.split('|').length)) bad.push([text, value]);
        for (const language of ['', 'I want to do this: ', 'saya nak ']) {
          const { blocks } = ideaNote(language + text, [], '2026-12-28'), all = JSON.stringify(blocks);
          if (blocks.length < 20 || /\\{x\\}|undefined|NaN|\\|/.test(all)) bad.push([language + text, blocks.length]);
          const days = [...all.matchAll(/(\\d{4}-\\d\\d-\\d\\d) · /g)].map(match => match[1]);
          if (days.length < 3 || days.some((day, at) => day <= '2026-12-28' || day < days[at - 1])) bad.push([text, days]);
        }
      }
      return bad;
    }""")
    assert wrong == [], wrong
    steps = page.evaluate("JSON.stringify(ideaNote('我要卖年饼', [], '2026-12-28').blocks)")
    assert "2027-02-03 · 送完全部订单" in steps, steps[-1500:]
    assert "黄梨挞" in steps and "过敏原" in steps
    assert "过敏原" not in page.evaluate("JSON.stringify(ideaNote('我要卖裙子').blocks)")

    # By hand, from the menu.
    page.locator('nav [data-view="10"]').click()
    page.locator(".home-features").get_by_role("button", name="想点子", exact=True).click()
    page.get_by_role("button", name="我要卖年饼", exact=True).click()
    page.get_by_role("button", name="请离线 AI 多想几个").click()
    expect(page.locator(".idea-more input")).to_have_count(3)
    page.locator(".idea-more input").first.uncheck()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if SHOTS: page.screenshot(path=SHOTS + "/idea1.png")
    page.get_by_role("button", name="出模板", exact=True).click()
    editor = page.locator("#notebookBlocks .bn-editor")
    expect(editor.locator("h1").first).to_have_text("年饼 · 脑力激荡")
    for text in ["黄梨挞", "农历新年是", "开放厨房直播", "找花店一起卖 礼盒"]: expect(editor).to_contain_text(text)
    expect(editor).not_to_contain_text("榴莲")
    # The picture, like a flow chart, stands under the title.
    picture = editor.locator("img")
    expect(picture).to_have_count(2)
    page.wait_for_function("() => [...document.querySelectorAll('#notebookBlocks img')].every(image => image.naturalWidth === 1140)")
    names = page.evaluate("ideaBranches(state.items[0].richBlocks).map(branch => branch.name)")
    assert names[0] == "卖给谁" and "时间表" in names and "价钱" not in names, names
    first = page.evaluate("state.items[0].richBlocks[1].props.url")
    assert first.startswith("data:image/jpeg;base64,") and len(first) < 900_000, len(first)
    if SHOTS:
        import base64
        Path(SHOTS, "ideamap.jpg").write_bytes(base64.b64decode(first.split(",")[1]))
    expect(page.locator("#noteCover svg").first).to_be_visible()
    if SHOTS:
        page.wait_for_timeout(600)
        for name in ("idea2", "idea3", "idea4"):
            page.screenshot(path=f"{SHOTS}/{name}.png")
            page.mouse.move(200, 500)
            page.mouse.wheel(0, 640)
            page.wait_for_timeout(400)
    # It is an ordinary note: it is still there after a reload.
    page.reload()
    page.wait_for_function("() => typeof state === 'object' && state && state.items[0].title === '年饼 · 脑力激荡'")

    # One chart leads to the next, and that one to another, without an end.
    page.evaluate("show(1)")
    page.locator("#notebookBlocks .bn-block-content[data-content-type=checkListItem]", has_text="花生饼").locator("input").check()
    page.locator("#noteIdeasOpen").click()
    charts = page.locator(".idea-chart")
    pick = lambda at, name: charts.nth(at).get_by_role("button", name=name, exact=True).click()
    # The branches, with the thought on top: an idea grows the next chart below it, and so on.
    expect(charts).to_have_count(1)
    order = page.evaluate("[...document.querySelectorAll('.idea-drawing rect')].slice(1, 3).map(box => box.getBoundingClientRect().top)")
    assert order[0] < order[1], order
    # Only the parts show at first. Each press opens one more layer, for as long as one likes.
    expect(charts.first.get_by_role("button")).to_have_count(8)
    pick(0, "可以卖什么（喜欢的打勾）")
    expect(charts).to_have_count(2)
    for at in (1, 2, 3):
        charts.nth(at).get_by_role("button").first.click()
        expect(charts).to_have_count(at + 2)
    expect(charts).to_have_count(5)
    if SHOTS:
        page.wait_for_timeout(900)
        for at in range(4): charts.nth(at).screenshot(path=f"{SHOTS}/tree{at}.png")
    outside = page.evaluate("""() => [1, 2, 3, 4, 5, 7, 8].flatMap(count => {
      const drawing = drawBranches('题目', Array.from({ length: count }, (_, at) => ({ name: '部分 ' + at, leaves: Array.from({ length: at + 1 }, (_, to) => '很长很长的一个点子'.repeat(to % 4 + 1)) }))), { width, height } = drawing.viewBox.baseVal;
      document.body.append(drawing);
      const bad = [...drawing.querySelectorAll('.idea-press')].map(part => part.getBBox()).filter(box => box.x < 0 || box.x + box.width > width || box.y + box.height > height);
      drawing.remove();
      return bad.map(box => [count, box.x, box.y]);
    })""")
    assert outside == [], outside
    page.evaluate("libraryDialog.close()")
    page.locator("#noteIdeasOpen").click()
    page.get_by_role("button", name="泡泡图", exact=True).click()
    # Bubbles: a part opens its ideas, an idea opens the next chart, and so on.
    expect(charts).to_have_count(1)
    expect(charts.first.get_by_role("button")).to_have_count(8)
    pick(0, "跟别人不一样的地方")
    expect(charts).to_have_count(2)
    pick(1, "附一张祝福卡，客人说内容你来写")
    expect(charts).to_have_count(3)
    pick(2, "第一步")
    pick(3, "定一个日期")
    pick(4, "合起来")
    expect(charts).to_have_count(6)
    if SHOTS:
        page.wait_for_timeout(900)
        for at in range(4): charts.nth(at).screenshot(path=f"{SHOTS}/bubble{at}.png")
    # The mind map can be changed by hand and goes on without an end.
    page.get_by_role("button", name="自己改", exact=True).click()
    topics = page.locator(".mind-box .me-tpc")
    expect(topics.first).to_have_text("年饼")
    expect(topics).to_have_count(9)
    assert page.evaluate("(tree => ['附一张祝福卡，客人说内容你来写', '定一个日期', '合起来'].every(text => tree.includes(text)))(JSON.stringify(mindTree(state.items[0], '年饼')))")
    page.wait_for_timeout(300)
    if SHOTS: page.screenshot(path=SHOTS + "/mind0.png")
    words = "<img src=x onerror=boom()>海盐"
    for depth in range(12):
        page.get_by_role("button", name="＋ 下一个", exact=True).click()
        page.wait_for_function("() => document.activeElement?.id === 'input-box' && getSelection().toString() === '新的点子'")
        # While the map moves, its library takes the selection away for a moment. A letter typed right then still replaces the words.
        if depth % 2: page.evaluate("getSelection().removeAllRanges()")
        page.keyboard.type(f"第 {depth} 层" if depth else words)
        page.keyboard.press("Enter")
    page.wait_for_function("() => { let node = state.items[0].mindMap, deep = 0; const walk = (entry, at) => { deep = Math.max(deep, at); entry.c.forEach(next => walk(next, at + 1)); }; if (!node) return false; walk(node, 0); return JSON.stringify(node).includes('第 11 层'); }")
    assert page.evaluate("JSON.stringify(state.items[0].mindMap).includes('新的点子')") is False, page.evaluate("JSON.stringify(state.items[0].mindMap).slice(-400)")
    assert page.evaluate("[typeof boom, document.querySelectorAll('.mind-box img').length]") == ["undefined", 0]
    # A cursor that the person puts at the end stays there.
    page.get_by_role("button", name="改字", exact=True).click()
    page.wait_for_function("() => document.activeElement?.id === 'input-box'")
    page.keyboard.press("End")
    page.keyboard.type("完")
    page.keyboard.press("Enter")
    page.wait_for_function("() => JSON.stringify(state.items[0].mindMap).includes('第 11 层完')")
    if SHOTS:
        page.wait_for_timeout(500)
        page.screenshot(path=SHOTS + "/mind1.png")
        page.get_by_role("button", name="看全部", exact=True).click()
        page.wait_for_timeout(500)
        page.screenshot(path=SHOTS + "/mind2.png")
        for at, picture in enumerate(page.evaluate("Promise.all(drawMindTree(state.items[0].mindMap).map(drawingPicture))")[:3]):
            Path(SHOTS, f"mindpaper{at}.jpg").write_bytes(base64.b64decode(picture.split(",")[1]))
    before = page.evaluate("JSON.stringify(state.items[0].mindMap).length")
    page.get_by_role("button", name="删除", exact=True).last.click()
    page.get_by_role("button", name="泡泡图", exact=True).click()
    page.wait_for_function("old => JSON.stringify(state.items[0].mindMap).length < old", arg=before)
    page.wait_for_function("() => document.querySelector('.idea-drawing')")
    # Every bubble stays inside the paper, away from the others, for any number of ideas.
    crowded = page.evaluate("""() => {
      const bad = [];
      for (let count = 1; count <= 16; count++) {
        const drawing = drawBubbles('题目', Array.from({ length: count }, (_, at) => '点子 ' + at)), { width, height } = drawing.viewBox.baseVal;
        document.body.append(drawing);
        const boxes = [...drawing.querySelectorAll('.idea-press')].map(part => part.getBBox());
        if (boxes.length !== count) bad.push([count, boxes.length]);
        boxes.push({ x: 254, width: 252, ...(({ y, height }) => ({ y, height }))(drawing.querySelector('ellipse').getBBox()) });
        boxes.forEach((box, at) => {
          if (box.x < 0 || box.y < 0 || box.x + box.width > width || box.y + box.height > height) bad.push([count, at, 'outside']);
          boxes.slice(0, at).forEach((other, to) => { if (box.x < other.x + other.width && other.x < box.x + box.width && box.y < other.y + other.height && other.y < box.y + box.height) bad.push([count, at, to]); });
        });
        drawing.remove();
      }
      return bad;
    }""")
    assert crowded == [], crowded
    # Going back to an earlier bubble leaves the later charts, but they are kept.
    pick(0, "卖给谁")
    expect(charts).to_have_count(2)
    # The flow chart with yes and no goes on the same way.
    page.get_by_role("button", name="流程图", exact=True).last.click()
    expect(charts).to_have_count(1)
    expect(charts.first).to_contain_text("算成本，定价钱")
    pick(0, "算成本，定价钱")
    expect(charts).to_have_count(2)
    pick(1, "先试一次")
    charts.nth(2).get_by_role("button", name="问一个做过的人").press("Enter")
    expect(charts).to_have_count(4)
    if SHOTS:
        page.wait_for_timeout(900)
        for at in range(3): charts.nth(at).screenshot(path=f"{SHOTS}/flow{at}.png")
    # The chart was made by itself. Its steps can be changed, added, moved and removed by hand.
    kept = lambda: page.evaluate("state.items[0].flows?.['\\n']")
    charts.first.get_by_role("button", name="改这张图").click()
    rows = charts.first.locator(".flow-form li")
    expect(rows).to_have_count(6)
    rows.first.get_by_label("步骤").fill("先问十个朋友")
    expect(charts.first.locator(".idea-drawing")).to_contain_text("先问十个朋友")
    expect(charts).to_have_count(4)
    charts.first.get_by_role("button", name="＋ 加一个问题").click()
    page.keyboard.type("<b>客人</b>满意吗？")
    rows.last.get_by_label("如果不行，就……").fill("马上换新的")
    rows.last.get_by_role("button", name="往上移").click()
    expect(rows.nth(5).get_by_label("问题")).to_have_value("<b>客人</b>满意吗？")
    rows.nth(5).get_by_role("button", name="往上移").click()
    rows.nth(3).get_by_role("button", name="往下移").click()
    page.wait_for_function("() => state.items[0].flows['\\n'].length === 7")
    page.wait_for_timeout(700)
    assert [step["t"] for step in kept()][:2] == ["先问十个朋友", "五个人试过，都喜欢？"] and {"t": "<b>客人</b>满意吗？", "fix": "马上换新的"} in kept(), kept()
    assert page.evaluate("[...libraryDialog.querySelectorAll('.flow-form input')].every(input => input.value === openedValues.get(input))"), "Back would ask about saved words"
    if SHOTS: charts.first.screenshot(path=SHOTS + "/flowedit.png")
    # Without the step that the next chart grew from, that chart goes too.
    rows.nth(2).get_by_role("button", name="删除").click()
    expect(charts).to_have_count(1)
    charts.first.get_by_role("button", name="改好了").click()
    expect(rows).to_have_count(0)
    page.evaluate("libraryDialog.close()")
    page.locator("#noteIdeasOpen").click()
    page.get_by_role("button", name="流程图", exact=True).last.click()
    expect(charts.first).to_contain_text("先问十个朋友")
    pick(0, "马上换新的")
    expect(charts).to_have_count(2)
    charts.first.get_by_role("button", name="改这张图").click()
    charts.first.get_by_role("button", name="重新自动做").click()
    expect(charts.first.locator(".idea-drawing")).to_contain_text("选两三样先做")
    assert kept() is None
    assert page.evaluate("Object.values(ideaFlows).every(rows => rows.length === 8 && rows.every(row => row.split('|').length === 3))")
    page.evaluate("libraryDialog.close()")
    page.locator("#noteIdeasOpen").click()
    page.get_by_role("button", name="分支图", exact=True).click()
    # Ticked ideas alone remain of that part.
    pick(0, "可以卖什么（喜欢的打勾）")
    expect(charts.nth(1).get_by_role("button")).to_have_count(1)
    pick(1, "花生饼")
    expect(charts.nth(2)).to_contain_text("怎么包装")
    seen = []
    for step in range(3, 15, 2):
        seen.append(charts.nth(step - 1).get_by_role("button").first.get_attribute("aria-label"))
        charts.nth(step - 1).get_by_role("button").first.click()
        expect(charts).to_have_count(step + 1)
        charts.nth(step).get_by_role("button").first.click()
        expect(charts).to_have_count(step + 2)
    assert len(set(seen[:4])) == 4 and seen[1] == seen[4], seen
    assert page.evaluate("libraryDialog.scrollWidth <= libraryDialog.clientWidth + 1"), "The chart is wider than its window"
    if SHOTS: page.screenshot(path=SHOTS + "/idea5.png")
    pick(0, "可以卖什么（喜欢的打勾）")
    pick(1, "花生饼")
    # The offline AI goes on from the last chart.
    page.get_by_role("button", name="请离线 AI 多想几个").click()
    expect(charts.nth(3)).to_contain_text("做一款榴莲口味")
    # The offline AI can write the steps of a flow chart as well.
    page.get_by_role("button", name="流程图", exact=True).last.click()
    page.evaluate("window.oldAsk = phoneAI.ask; phoneAI.ask = async () => '1. 买材料\\n2. 够钱吗？ => 先卖一半\\n- 做一百罐\\n4. 送货'; 1")
    before = charts.count()
    page.get_by_role("button", name="请离线 AI 做流程图").click()
    expect(charts.nth(before - 1)).to_contain_text("先卖一半")
    page.evaluate("phoneAI.ask = oldAsk; 1")
    page.get_by_role("button", name="分支图", exact=True).click()
    # The charts as a PDF.
    page.evaluate("window.print = () => { window.printed = [document.title, document.querySelectorAll('#printPage img').length]; }; 1")
    page.get_by_role("dialog").get_by_role("button", name="导出 PDF", exact=True).click()
    page.wait_for_function("() => window.printed")
    assert page.evaluate("printed[0]") == "年饼" and page.evaluate("printed[1]") >= 3, page.evaluate("printed")
    # The whole chain becomes the one picture of the note.
    page.get_by_role("button", name="把图放进笔记", exact=True).click()
    page.wait_for_function("old => state.items[0].richBlocks[1].props.url !== old", arg=first)
    expect(page.locator("#notebookBlocks img")).to_have_count(2)
    if SHOTS:
        Path(SHOTS, "ideamap2.jpg").write_bytes(base64.b64decode(page.evaluate("state.items[0].richBlocks[1].props.url").split(",")[1]))
    # It is still there after a reload, and a chart that was made before is not made again.
    page.reload()
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("goToNote(state.items[0].id)")
    page.locator("#noteIdeasOpen").click()
    pick(0, "可以卖什么（喜欢的打勾）")
    pick(1, "花生饼")
    expect(charts.nth(2).get_by_role("button", name="AI", exact=True)).to_be_visible()
    page.evaluate("libraryDialog.close()")
    # Any note can start one, even without a list in it.
    page.evaluate("change(data => { data.items.unshift({ id: 'plain', kind: 0, title: '整理房间', body: '一行字', created: Date.now() }); }).then(() => goToNote('plain'))")
    page.wait_for_function("() => notebookSelection === 'plain'")
    expect(page.locator("#noteIdeasOpen")).to_be_hidden()
    page.evaluate("document.querySelector('#noteIdeas').click()")
    expect(charts).to_have_count(1)
    pick(0, "怎么做")
    expect(charts).to_have_count(2)
    page.evaluate("libraryDialog.close()")

    # The gallery and the assistant lead there too.
    page.evaluate("openWorkspaceMode('resources', 'templates')")
    page.locator(".idea-open").click()
    expect(page.locator(".idea-form textarea")).to_be_visible()
    page.evaluate("libraryDialog.close()")
    plan = "text => { const plan = understandJarvis(text, new Date(2026, 11, 28, 9)); return plan.type; }"
    for text, kind in [("我要卖年饼", "ideas"), ("帮我脑力激荡卖奶茶", "ideas"), ("I want to sell candles", "ideas"), ("我想开一家咖啡店", "ideas"),
                       ("明天下午三点我要卖年饼", "event"), ("明天要卖年饼", "goal"), ("提醒我卖旧书", "todo"), ("卖年饼收到50块", "expense")]:
        assert page.evaluate(plan, text) == kind, (text, page.evaluate(plan, text))
    page.evaluate("openJarvis(); handleJarvis('我想卖手工蜡烛')")
    page.wait_for_function("() => state.items[0].title === '手工蜡烛 · 脑力激荡'")
    # An English app still answers a Chinese sentence in Chinese, and an English one in English.
    page.evaluate("libraryDialog.open && libraryDialog.close(); appLanguage = 'en'")
    assert page.evaluate("ideaNote('我要卖年饼').title") == "年饼 · 脑力激荡"
    assert page.evaluate("ideaNote('I want to sell New Year cookies').title") == "New Year cookies · Brainstorm"
    assert errors == [], errors
    browser.close()
print("Brainstorm pages OK")
