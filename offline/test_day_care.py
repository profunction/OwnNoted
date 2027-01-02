"""Spending, unfinished things, moving by voice, folder backups, alerts, the widget, sharing and the app lock."""
import base64, io, json, os, re
from datetime import datetime, timedelta
from pathlib import Path
from PIL import Image
import in_chinese
from playwright.sync_api import sync_playwright

PHONE = """
window.calls = []; window.files = {}; window.folderName = ''; window.failBackup = false; window.locked = false; window.lockFault = '';
const phoneParts = {
  finishBackup(id, name) { setTimeout(() => { if (!failBackup) files[name] = window.draft; ownNotedReply(id, !failBackup, 'full'); }, 10); },
  addBackup(first, part) { window.draft = (first ? '' : window.draft) + part; window.parts = first ? 1 : window.parts + 1; return ''; },
  backupFolder: () => folderName, forgetBackupFolder: () => { folderName = ''; },
  chooseBackupFolder(id) { folderName = 'Documents/Notes'; setTimeout(() => ownNotedReply(id, true, '')); },
  setWidget: text => { window.widget = JSON.parse(text); }, pinWidget: () => false,
  lockOn: () => locked, setLock(id, on) { setTimeout(() => { if (!lockFault) locked = on; ownNotedReply(id, !lockFault, lockFault); }); },
  setReminders: text => { window.alerts = JSON.parse(text); }, voices: () => '[]',
};
window.OwnNotedAndroid = new Proxy(phoneParts, { get: (target, name) => target[name] || (() => {}) });
"""
shots = os.getenv("READER_SHOTS")
picture = io.BytesIO(); Image.new("RGB", (300, 200), "#4358D2").save(picture, "PNG")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    context = browser.new_context(viewport={"width": 412, "height": 840}, device_scale_factor=2 if shots else 1, has_touch=True, is_mobile=True, locale="zh-CN")
    # The app's own page at the app's own address, so its security rules apply too.
    def serve(route):
        path = route.request.url.split("/", 3)[3]
        if path.startswith("shared/"): route.fulfill(body=picture.getvalue(), content_type="application/octet-stream")
        elif (Path("dist/android") / path).is_file(): route.fulfill(path=Path("dist/android") / path)
        else: route.fulfill(status=404)
    context.route("https://appassets.androidplatform.net/**", serve)
    page = context.new_page()
    page.set_default_timeout(8000)
    errors, messages = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: (messages.append(dialog.message), dialog.accept()))
    page.add_init_script(PHONE)
    # A fixed evening makes "today" and "tomorrow" certain.
    page.clock.install(time=datetime(2026, 12, 24, 19, 0))
    page.clock.resume()
    ready = "() => typeof state === 'object' && state"
    page.goto("https://appassets.androidplatform.net/index.html", timeout=30000); page.wait_for_function(ready)
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close())")
    shot = lambda name: shots and page.screenshot(path=f"{shots}/{name}.png")
    say = lambda text: page.evaluate("async text => actOnJarvis(understandJarvis(text))", text)
    settle = lambda: page.evaluate("settleNotebook()")

    # Spending by voice and on its page.
    answer = say("早餐5块，午餐12块半")
    assert "17.50" in answer, answer
    assert "17.50" in say("今天花了多少") and "吃喝" in say("这个月花了多少")
    say("昨天打车18块"); say("撤销")
    assert page.evaluate("state.expenses.length") == 2
    say("收到工资3000块"); say("房租1200块"); say("打车18块")
    page.evaluate("openExpenses()")
    assert "1,235.50" in page.locator(".money-sums").inner_text()
    page.get_by_label("记一笔").tap()
    form = page.locator(".money-form")
    form.locator("[type=number]").fill("3.9"); form.get_by_label("名称").fill("奶茶"); form.get_by_role("button", name="保存").tap()
    page.get_by_text("奶茶").wait_for()
    page.wait_for_timeout(600); shot("money")
    page.evaluate("document.querySelector('.money-list').scrollIntoView()"); shot("money-list")
    page.get_by_text("奶茶").tap(); form.get_by_role("button", name="娱乐").tap(); form.get_by_role("button", name="保存").tap()
    page.wait_for_function("() => state.expenses.find(entry => entry.title === '奶茶').kind === 'fun'")
    page.get_by_text("奶茶").tap(); form.get_by_role("button", name="删除").tap()
    page.wait_for_function("() => !state.expenses.some(entry => entry.title === '奶茶')")
    page.locator("#undoBar button").tap()
    page.wait_for_function("() => state.expenses.some(entry => entry.title === '奶茶')")
    page.get_by_role("button", name="统计", exact=True).tap()
    page.wait_for_selector("#moneyChart canvas")
    page.get_by_role("button", name="更多", exact=True).tap()
    page.locator("#moneyPage").get_by_label("货币").select_option("MYR")
    page.wait_for_function("() => state.currencyCode === 'MYR'")
    page.get_by_role("button", name="账单", exact=True).tap()
    assert "RM" in page.locator(".money-sums").inner_text()
    page.get_by_label("上个月").tap()
    assert "还没有记账" in page.locator("#moneyPage").inner_text()

    # Moving and cancelling.
    say("明天早上9点半做工"); say("明天下午三点开会")
    item = lambda title: page.evaluate("title => state.items.find(item => item.title === title)", title)
    assert "改好了" in say("把9点半做工改到10点") and item("做工")["time"] == "10:00"
    assert "改好了" in say("开会推迟半小时") and item("开会")["time"] == "15:30"
    say("撤销"); assert item("开会")["time"] == "15:00"
    say("开会改到4点"); assert item("开会")["time"] == "16:00", item("开会")
    assert "撞到「做工」" in say("把开会改到早上十点") and item("开会")["time"] == "16:00"
    assert "找不到" in say("把看牙医改到三点")
    say("后天下午三点开会")
    assert "找到2个" in say("开会改到五点")
    page.evaluate("openJarvis()"); page.wait_for_timeout(300); shot("move")
    page.evaluate("jarvisDialog.close()")
    say("明天早上8点跑步"); say("改到7点"); assert item("跑步")["time"] == "07:00"
    say("取消明天的跑步")
    page.wait_for_selector(".delete-choices", state="attached")
    assert item("跑步"), "a cancelled entry needs one tap first"

    # Unfinished things in the evening.
    page.evaluate("""async () => { await settleNotebook(); await change(data => {
      const make = (title, date, time, more = {}) => ({ id: title, kind: 2, title, body: "", date, time, duration: 30, created: Date.now(), done: "", photos: [], project: "", ...more });
      data.items = [make("交表格", "2026-12-24", "10:00"), make("写报告", "2026-12-23", "15:00"), make("晨会", "2026-12-24", "09:00", { repeat: "r" }), make("晚课", "2026-12-24", "20:00"), make("撞时间", "2026-12-25", "15:10"), make("旧事", "2026-12-20", "09:00")];
      data.goals = { "2026-12-24": [{ ...blankGoal(), title: "买菜" }, { ...blankGoal(), title: "运动", done: true }], "2026-12-22": [{ ...blankGoal(), title: "打电话" }] };
    }); show(10); }""")
    names = page.evaluate("unfinished().map(entry => (entry.item || entry.goal).title)")
    assert sorted(names) == sorted(["交表格", "写报告", "买菜", "打电话"]), names
    assert "还有 4 件没做完" in page.locator(".today-card").first.inner_text()
    page.wait_for_timeout(300); shot("home-cards")
    page.evaluate("openCarryOver()"); page.wait_for_timeout(200); shot("carry")
    page.get_by_label("做完了 · 交表格").tap()
    page.wait_for_function("() => state.items.find(item => item.id === '交表格').kind === 3")
    page.get_by_label("移到明天 · 写报告").tap()
    page.wait_for_function("() => state.items.find(item => item.id === '写报告').kind === 1")
    assert "已放进待办" in page.locator("#libraryDialog").inner_text()
    page.get_by_role("button", name="全部移到明天").tap()
    page.wait_for_function("() => unfinished().length === 0")
    assert page.evaluate("readGoals(state, '2026-12-25').filter(goal => goal.title).map(goal => goal.title).sort()") == sorted(["买菜", "打电话"])
    assert [goal["title"] for goal in page.evaluate("readGoals(state, '2026-12-24').filter(goal => goal.title)")] == ["运动"]
    page.evaluate("libraryDialog.close()")

    # Alerts and the widget.
    page.evaluate("render()"); page.wait_for_timeout(200)
    alerts = page.evaluate("alerts")
    morning = next(a for a in alerts if a["id"] == "morning-2026-12-25")
    assert "3" in morning["title"] and "15:10 撞时间" in morning["text"], morning
    assert any(a["id"] == "evening-2026-12-25" and a["open"] == "review" for a in alerts)
    assert any(a["title"] == "晚课" for a in alerts)
    widget = page.evaluate("widget")
    assert {"date": "2026-12-24", "time": "20:00", "end": "20:30", "title": "晚课"} in widget["entries"], widget
    page.evaluate("saveSetting('OwnNoted.alert.morning', ''); render()")
    assert not page.evaluate("alerts.some(alert => alert.id.startsWith('morning'))")

    # Backup to a folder.
    page.get_by_role("button", name="选文件夹").tap()
    page.wait_for_function("() => Object.keys(files).length === 1")
    page.wait_for_timeout(200)
    assert messages and "已备份" in messages[-1], messages
    name, text = page.evaluate("Object.entries(files)[0]")
    assert re.fullmatch(r"OwnNoted-auto-2026-12-24-19\d{4}\.json", name), name
    assert "晚课" in text and json.loads(text)
    # Every character survives being sent in parts, and the file can be restored.
    page.evaluate("async () => { await change(data => { data.items[0].body = 'a' + '😀'.repeat(400000); }); await backupToFolder(true); }")
    assert page.evaluate("parts") > 1 and page.evaluate("draft.includes('a' + '😀'.repeat(400000))")
    page.evaluate("async () => { const copy = JSON.parse(draft); await change(data => { data.items = []; }); await restoreSnapshot(copy); }")
    page.wait_for_function("() => state?.items.some(item => item.title === '晚课')")
    page.evaluate("async () => { await change(data => { data.items[0].body = ''; }); folderName = 'Documents'; failBackup = true; await backupToFolder(true); show(10); }")
    page.get_by_text("自动备份没有成功").wait_for()
    page.evaluate("async () => { failBackup = false; await backupToFolder(true); render(); }")
    assert page.get_by_text("自动备份没有成功").count() == 0

    # Sharing.
    page.evaluate("receiveShared('看看这个 https://example.com/a?b=1', 2)")
    page.wait_for_function("() => document.querySelectorAll('#libraryDialog .gallery img').length === 2")
    page.wait_for_timeout(200); shot("share")
    page.get_by_role("button", name="存成笔记").tap()
    page.wait_for_function("() => state.items[0].title.startsWith('看看这个') && state.items[0].photos.length === 2")
    page.evaluate("receiveShared('明天早上十一点见客户', 0)")
    page.get_by_role("button", name="排进时间表").tap()
    page.wait_for_function("() => state.items.some(item => item.title === '见客户' && item.time === '11:00')")
    page.evaluate("receiveShared('买牛奶', 0)")
    assert not page.get_by_role("button", name="排进时间表").is_visible()
    page.get_by_role("button", name="加入待办").tap()
    page.wait_for_function("() => state.items.some(item => item.title === '买牛奶' && item.kind === 1)")

    # The app lock and its explanations.
    page.evaluate("openWorkspaceSettings()")
    page.wait_for_timeout(300)
    lock = page.locator("#workspaceSettings").get_by_role("button", name="打开应用锁")
    page.evaluate("lockFault = 'none'"); lock.click()
    page.get_by_text("请先在手机设置里").wait_for()
    page.evaluate("lockFault = ''"); lock.click()
    page.get_by_role("button", name="关掉应用锁").wait_for()
    page.wait_for_timeout(200); shot("lock-settings")
    settle()
    assert not errors, errors
    browser.close()
print("Spending, unfinished things, moving, backups, alerts, sharing and lock OK")
