"""Verify that everything a person can add can also be removed, and that a removal can be taken back."""
import json
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

SETUP = """change(data => {
  const base = { body: '', created: 1, folder: '', date: '', time: '', done: '', photos: [], project: '' };
  data.folders = [{ id: 'f', name: '工作', parent: '' }, { id: 'g', name: '客户', parent: 'f' }];
  data.agents = [{ id: 'a', name: '组', projects: [{ id: 'p', name: '网站' }, { id: 'q', name: '广告' }] }];
  data.items = [{ ...base, id: 'n1', kind: 0, title: '买菜' }, { ...base, id: 'n2', kind: 0, title: '客户笔记', folder: 'g' },
    { ...base, id: 'n3', kind: 1, title: '交电费' }, { ...base, id: 'n4', kind: 2, title: '开会', date: '2031-01-02', time: '09:00', duration: 30 },
    { ...base, id: 'l1', kind: 0, title: '网站进度', project: 'p' }, { ...base, id: 'l2', kind: 0, title: '广告进度', project: 'q' },
    { ...base, id: 'r1', kind: 0, title: '表格记录', databaseId: 'd', dbValues: { s: '进行中' } }];
  data.cards = [{ id: 'c', noteId: '', question: '问题一', answer: '答', schedule: FSRS.createEmptyCard() }];
  data.habits = [{ id: 'h', name: '喝水', days: {} }];
  data.databases = [{ id: 'd', name: '表格', fields: [{ id: 's', name: '状态', type: 'select', options: ['进行中'] }, { id: 't', name: '备注', type: 'text' }] }];
  data.assistantChats = [{ id: 'k', title: '旧对话', turns: [{ question: '问', answer: '答' }] }];
  data.workspaceAssistants = [{ id: 'w', name: '我的助手甲', prompt: '帮我' }];
})"""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True).new_page()
    page.set_default_timeout(8000)
    errors, asked = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: (asked.append(dialog.message), dialog.accept()))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    assert page.evaluate(SETUP)
    core = "JSON.stringify([state.items, state.folders, state.agents, state.cards, state.habits, state.databases, state.assistantChats, state.workspaceAssistants])"
    before = page.evaluate(core)
    undo, bar = page.locator("#undoBar button"), page.locator("#undoBar")

    def check(gone, name):
        """The entry is gone, and one tap brings the workspace back exactly as it was."""
        expect(bar).to_be_visible()
        assert page.evaluate(gone), name
        undo.tap()
        expect(bar).to_be_hidden()
        after = page.evaluate(core)
        assert json.loads(after) == json.loads(before), f"{name}: undo changed something\n{before}\n{after}"
        print("Removed and restored:", name)

    has = lambda id: f"!state.items.some(item => item.id === '{id}')"
    page.evaluate("goToNote('n1')")
    page.locator("#notebookDelete").tap()
    check(has("n1") + " && state.trash.some(item => item.id === 'n1')", "note")

    # Deleting straight after typing must work, and keeps the last words.
    page.evaluate("goToNote('n1')")
    page.locator("#notebookBody").fill("买菜\n刚写的字")
    page.locator("#notebookDelete").tap()
    expect(bar).to_be_visible()
    assert page.evaluate("state.trash.find(item => item.id === 'n1').body") == "刚写的字"
    undo.tap()
    expect(bar).to_be_hidden()
    page.evaluate("change(data => { const note = data.items.find(item => item.id === 'n1'); note.body = ''; delete note.versions; })")
    page.evaluate("change(data => { const saved = JSON.parse(%r); data.items = saved[0]; })" % before)

    page.locator("#chooseNotes").tap()
    page.locator("#notebookList button", has_text="买菜").tap()
    page.locator("#notebookList button", has_text="交电费").tap()
    if os.getenv("READER_SHOTS"): page.screenshot(path=os.environ["READER_SHOTS"] + "/choose.png")
    # Two quick presses must delete once and raise nothing.
    page.get_by_role("button", name="删除所选（2）").evaluate("node => { const note = notebookList.querySelector('button'); node.click(); node.click(); note.click(); }")
    check(has("n1") + " && " + has("n3"), "several notes")

    page.locator("#noteFolder").select_option("f")
    page.locator("#deleteNoteFolder").tap()
    check("state.folders.length === 1 && state.folders[0].parent === '' && state.items.some(item => item.id === 'n2')", "folder, keeping its notes")

    # The sticky inside a note.
    page.evaluate("change(data => { Object.assign(data.items.find(item => item.id === 'n1'), { memoOpen: true, memoText: '小便签' }); })")
    kept, before = before, page.evaluate(core)
    page.evaluate("goToNote('n1')")
    page.locator("#notebookStickyDelete").tap()
    check("!state.items.find(item => item.id === 'n1').memoText", "sticky inside a note")
    page.evaluate("change(data => { data.items = JSON.parse(%r)[0]; })" % kept)
    before = page.evaluate(core)

    # An appointment through its own window.
    page.evaluate("edit(state.items.find(item => item.id === 'n4'))")
    page.locator("#remove").tap()
    check(has("n4"), "appointment")

    page.evaluate("selectProject('p'); show(6)")
    page.get_by_role("button", name="删除这个项目").tap()
    check(has("l1") + " && state.agents[0].projects.length === 1", "project")
    page.get_by_role("button", name="删除这个 Agent").tap()
    check(has("l1") + " && " + has("l2") + " && !state.agents.length", "group of projects")

    page.evaluate("show(8)")
    page.locator(".library-panel .row", has_text="问题一").get_by_role("button", name="删除").tap()
    check("!state.cards.length", "review card")
    page.evaluate("show(3)")
    if not page.locator(".habit-row").count(): page.evaluate("show(7)")
    page.locator(".habit-row button").tap()
    check("!state.habits.length", "habit")

    page.evaluate("openDatabase('d')")
    page.locator(".database-menu summary").tap()
    page.get_by_role("button", name="删除字段 · 备注").tap()
    check("state.databases[0].fields.length === 1", "database field")
    page.locator(".database-menu summary").tap()
    page.get_by_role("button", name="删除数据库").tap()
    check(has("r1") + " && !state.databases.length", "database")

    page.evaluate("openWorkspaceMode('chat')")
    page.locator(".chat-line button", has_text="删除").first.evaluate("control => control.click()")
    check("!state.assistantChats.length", "conversation")
    page.evaluate("openWorkspaceMode('resources', 'agents')")
    page.locator(".workspace-assistant-row").get_by_role("button", name="删除").tap()
    check("!state.workspaceAssistants.length", "own assistant")

    # By voice or typing, always with a tap to confirm.
    page.evaluate("openJarvis(); handleJarvis('删除买菜')")
    page.locator(".delete-choices button").tap()
    check(has("n1"), "note through the assistant")
    page.evaluate("handleJarvis('把交电费删掉')")
    expect(page.locator(".delete-choices").last).to_contain_text("交电费")
    page.locator("#jarvisClose").tap()

    page.evaluate("trashItems(['n1', 'n3'])")
    expect(bar).to_be_visible()
    page.evaluate("manageWorkspaceData()")
    page.get_by_role("button", name="清空回收站").tap()
    page.wait_for_function("() => state.trash.length === 0")
    assert any("永久删除" in text for text in asked)
    assert not errors, errors
    browser.close()
print("Everything added can be removed OK")
