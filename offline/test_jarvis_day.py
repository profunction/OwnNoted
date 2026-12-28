"""Several appointments said in one sentence become several entries."""
import os
from pathlib import Path

import in_chinese
from playwright.sync_api import sync_playwright

D, N, F = "2026-12-26", "2026-12-27", "2026-12-28"
MORNING, EVENING = "new Date(2026, 11, 26, 7, 54)", "new Date(2026, 11, 26, 19, 54)"
SAID = "今天8点 去拿车，9点到bugis，9点半做工，10点驾车去找家人10：45到家人那边"
CASES = [
    (MORNING, SAID, [(D, "08:00", "去拿车"), (D, "09:00", "到bugis"), (D, "09:30", "做工"), (D, "10:00", "驾车去找家人"), (D, "10:45", "到家人那边")]),
    (EVENING, SAID, [(D, "20:00", "去拿车"), (D, "21:00", "到bugis"), (D, "21:30", "做工"), (D, "22:00", "驾车去找家人"), (D, "22:45", "到家人那边")]),
    ("new Date(2026, 11, 26, 8, 20)", "今天8点去拿车9点到bugis", [(D, "08:00", "去拿车"), (D, "09:00", "到bugis")]),
    (MORNING, "明天早上八点拿车，然后九点半见客户，下午一点吃饭，三点开会", [(N, "08:00", "拿车"), (N, "09:30", "见客户"), (N, "13:00", "吃饭"), (N, "15:00", "开会")]),
    (MORNING, "明天晚上8点吃饭，9点看电影", [(N, "20:00", "吃饭"), (N, "21:00", "看电影")]),
    (MORNING, "今天三点开会，明天十点看牙医", [(D, "15:00", "开会"), (N, "10:00", "看牙医")]),
    (MORNING, "明天9点到11点开会，12点吃饭", [(N, "09:00", "开会"), (N, "12:00", "吃饭")]),
    (MORNING, "明天5点起床，6点跑步，8点上班", [(N, "05:00", "起床"), (N, "06:00", "跑步"), (N, "08:00", "上班")]),
    (MORNING, "提醒我明天9点交报告，2点打电话给客户", [(N, "09:00", "交报告"), (N, "14:00", "打电话给客户")]),
    (MORNING, "帮我安排明天的行程，8点拿车，9点上班", [(N, "08:00", "拿车"), (N, "09:00", "上班")]),
    (MORNING, "明天8点拿车，9点上班，帮我安排时间", [(N, "08:00", "拿车"), (N, "09:00", "上班")]),
    (MORNING, "明天开会3点，吃饭6点", [(N, "15:00", "开会"), (N, "18:00", "吃饭")]),
    (MORNING, "明天8点去拿车，记得带钥匙，9点上班", [(N, "08:00", "去拿车 带钥匙"), (N, "09:00", "上班")]),
    ("new Date(2026, 11, 26, 23, 0)", "8点拿车，9点上班", [(N, "08:00", "拿车"), (N, "09:00", "上班")]),
    (MORNING, "tomorrow 8am pick up the car, 9am reach bugis, then lunch at 1pm", [(N, "08:00", "pick up the car"), (N, "09:00", "reach bugis"), (N, "13:00", "lunch")]),
]
# These stay one entry, or no entry.
SINGLE = [("明天下午三点跟客户开会", "event", "跟客户开会"), ("明天9点到11点开会", "event", "开会"), ("明天三点到bugis", "event", "到bugis"),
          ("取消明天三点的会，改到四点", "move", None), ("明天三点开会，两点有什么安排", "agenda", None), ("记一下8点拿车9点上班", "note", "8点拿车9点上班"),
          ("提醒我到三点开会", "event", "开会")]

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}).new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    wrong = []
    for now, text, entries in CASES:
        got = page.evaluate(f"text => understandJarvis(text, {now})", text)
        found = [(e["date"], f"{e['minute'] // 60:02}:{e['minute'] % 60:02}", e["title"]) for e in got.get("entries", [])]
        if found != entries: wrong.append((text, found or got))
    for text, kind, title in SINGLE:
        got = page.evaluate(f"text => understandJarvis(text, {MORNING})", text)
        if got["type"] != kind or title and got["title"] != title: wrong.append((text, got))
    assert not wrong, "\n".join(map(str, wrong))

    # All are saved at once, one that clashes is named, and one undo takes them all back.
    page.evaluate("""change(data => { data.items = [{ id: 'm', kind: 2, title: '看牙医', body: '', created: 1, date: addDays(iso(), 1), time: '09:30', duration: 30 }]; })""")
    reply = page.evaluate("actOnJarvis(understandJarvis('明天8点拿车，9点到bugis，9点半做工，9点45打电话，10点找家人'))")
    assert "已安排3件" in reply and "做工」没有加" in reply and "打电话」没有加" in reply and reply.count("看牙医") == 2, reply
    assert page.evaluate("state.items.filter(item => item.id !== 'm').map(item => [item.time, item.title, item.duration]).sort()") == [["08:00", "拿车", 30], ["09:00", "到bugis", 30], ["10:00", "找家人", 30]]
    page.evaluate("actOnJarvis({ type: 'undo' })")
    assert page.evaluate("state.items.map(item => item.id)") == ["m"]
    assert not errors, errors
    browser.close()
print("Several appointments OK")
