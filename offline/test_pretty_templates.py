"""Every template makes a page with a cover that saves, reopens, changes and comes off again."""
import os
import re
from pathlib import Path
import in_chinese
from playwright.sync_api import sync_playwright, expect

errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME"))
    page = browser.new_context(viewport={"width": 412, "height": 840}).new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((Path(__file__).parents[1] / "dist" / "OwnNoted.html").as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    assert page.evaluate("templateStyle") == "mature"

    wrong = page.evaluate("""() => {
      const bad = [];
      for (const t of noteTemplates) {
        if (!fluentIcons[t.cover?.icon] || !coverTones.includes(t.cover.tone)) bad.push([t.name[0], 'cover']);
        if (t.name.length !== 3 || t.name.some(name => !name)) bad.push([t.name[0], 'name']);
        for (const part of t.layout || []) for (const text of part.slice(1).flatMap(value => value.split(';')))
          if (![1, 3].includes(text.split('|').length)) bad.push([t.name[0], text]);
      }
      const names = noteTemplates.map(t => t.name[0]);
      return bad.concat(names.filter((name, i) => names.indexOf(name) !== i));
    }""")
    assert wrong == [], wrong
    names = page.evaluate("noteTemplates.filter(t => !t.blank && !t.whiteboard).map(t => t.name[0])")
    assert len(names) >= 56, len(names)

    page.evaluate("openWorkspaceMode('resources', 'templates')")
    # Calm is first: no emoji anywhere, muted colours, line drawings, money and family pages in front.
    expect(page.locator(".note-template-tile .cover-calm svg")).to_have_count(12)
    expect(page.locator(".note-template-tile > strong").first).to_have_text("家庭预算")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "The gallery is wider than the phone"
    for name in names:
        page.evaluate("name => openNoteTemplate(noteTemplates.find(t => t.name[0] === name))", name)
        expect(page.locator("#notebookBlocks .bn-editor h1").first).to_contain_text(name)
        expect(page.locator("#noteCover .cover-calm svg")).to_be_visible()
        text = page.evaluate("JSON.stringify(state.items[0].richBlocks)")
        assert not page.evaluate("text => /\\p{Extended_Pictographic}/u.test(text)", text), name
        assert set(re.findall(r'"backgroundColor":"(\w+)"', text)) <= {"gray", "default"}, name
    page.evaluate("openWorkspaceMode('resources', 'templates')")
    page.get_by_role("button", name="好看", exact=True).click()
    expect(page.locator(".note-template-tile .cover-banner img")).to_have_count(12)
    page.get_by_role("searchbox", name="搜索模板").fill("一对一")
    expect(page.locator(".note-template-tile")).to_have_count(1)
    page.get_by_role("searchbox", name="搜索模板").fill("")
    for _ in range(4):
        page.get_by_role("button", name="更多模板").click()
    expect(page.locator(".note-template-tile .cover-banner img")).to_have_count(page.evaluate("noteTemplates.length"))
    expect(page.get_by_role("button", name="更多模板")).to_have_count(0)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "The gallery is wider than the phone"

    # The editor must accept every template and keep its blocks.
    for name in names:
        page.evaluate("name => openNoteTemplate(noteTemplates.find(t => t.name[0] === name))", name)
        expect(page.locator("#notebookBlocks .bn-editor h1").first).to_contain_text(name)
        assert page.evaluate("Boolean(state.items[0].cover && state.items[0].templateId !== '')"), name
        expect(page.locator("#noteCover .cover-banner img")).to_be_visible()

    page.evaluate("openNoteTemplate(noteTemplates.find(t => t.name[0] === '彩色周计划'))")
    first = page.locator("#notebookBlocks [data-content-type=paragraph]").first
    expect(first).to_contain_text("周一")
    # Dark words on the pastel blocks, also in the dark theme.
    page.evaluate("document.body.classList.add('dark-theme')")
    expect(first.locator(".bn-inline-content")).to_have_css("color", "rgb(29, 39, 66)")
    page.evaluate("document.body.classList.remove('dark-theme')")
    first.click()
    page.keyboard.press("End")
    page.keyboard.type("交报告")
    page.locator("#noteCover button").click()
    page.locator(".cover-tone[data-tone=night]").click()
    page.locator(".cover-icon[data-icon=rocket]").click()
    page.locator("#libraryDialogBody").get_by_role("button", name="保存", exact=True).click()
    page.evaluate("flushNotebook()")
    page.wait_for_function("state.items[0].cover.tone === 'night'")
    note = page.evaluate("notebookSelection")
    page.reload()
    page.wait_for_function("() => typeof state === 'object' && state && state.items.length")
    page.evaluate("id => goToNote(id)", note)
    expect(page.locator("#noteCover .cover-banner")).to_have_attribute("data-tone", "night")
    expect(page.locator("#notebookBlocks")).to_contain_text("交报告")
    page.locator("#noteCover button").click()
    page.get_by_role("button", name="删除封面").click()
    expect(page.locator("#noteCover")).to_be_hidden()
    page.evaluate("flushNotebook()")
    page.wait_for_function("id => !state.items.find(item => item.id === id).cover", arg=note)

    # A page written by hand can have a cover too, and keeps its words.
    page.evaluate("change(data => data.items.unshift({ id: 'plain', kind: 0, title: '手写', body: '内容', created: Date.now(), folder: '' }))")
    page.evaluate("goToNote('plain')")
    page.evaluate("editNoteCover('plain')")
    page.locator("#libraryDialogBody").get_by_role("button", name="保存", exact=True).click()
    page.evaluate("flushNotebook()")
    page.wait_for_function("state.items.find(item => item.id === 'plain').cover")
    assert page.evaluate("(({ title, body }) => title + body)(state.items.find(item => item.id === 'plain'))") == "手写内容"
    # An unknown cover from a damaged backup must not break the page.
    page.evaluate("change(data => { data.items.find(item => item.id === 'plain').cover = { tone: 'x', icon: 'constructor' }; }).then(renderNotes)")
    expect(page.locator("#noteCover .cover-banner")).to_have_attribute("data-tone", "sky")

    # The plain style brings back pages without cover or colours, and is remembered.
    page.evaluate("openWorkspaceMode('resources', 'templates')")
    page.get_by_role("button", name="普通", exact=True).click()
    expect(page.locator(".note-template-tile .cover-banner")).to_have_count(0)
    page.reload()
    page.wait_for_function("() => typeof state === 'object' && state && state.items.length")
    for name in ("彩色周计划", "项目计划", "旅行行程表"):
        page.evaluate("name => openNoteTemplate(noteTemplates.find(t => t.name[0] === name))", name)
        expect(page.locator("#notebookBlocks .bn-editor h1").first).to_contain_text(name)
        assert page.evaluate("!state.items[0].cover && !/backgroundColor\":\"(?!default)/.test(JSON.stringify(state.items[0].richBlocks))"), name
        expect(page.locator("#noteCover")).to_be_hidden()
    page.evaluate("openWorkspaceMode('resources', 'templates')")
    page.get_by_role("button", name="好看", exact=True).click()
    expect(page.locator(".note-template-tile .cover-banner")).to_have_count(12)
    browser.close()
assert errors == [], errors
print("Pretty templates OK:", len(names))
