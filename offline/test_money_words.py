"""Spoken amounts, moves and cancellations, including sentences that must not be taken for them."""
import json, os
from pathlib import Path
import in_chinese
from playwright.sync_api import sync_playwright

NOW = "new Date(2026, 11, 24, 10, 15)"
T, Y, B = "2026-12-24", "2026-12-23", "2026-12-22"
MONEY = [
    ("午餐12块", [("午餐", 12, T)]), ("午餐 12 块", [("午餐", 12, T)]), ("午餐花了十二块五", [("午餐", 12.5, T)]), ("记一下咖啡5块半", [("咖啡", 5.5, T)]),
    ("昨天打车花了十八块", [("打车", 18, Y)]), ("前天晚餐35.5元", [("晚餐", 35.5, B)]), ("花了50", [("", 50, T)]), ("今天花了三百五十块", [("", 350, T)]),
    ("早餐5块，午餐12块，咖啡6块半", [("早餐", 5, T), ("午餐", 12, T), ("咖啡", 6.5, T)]), ("早餐5块午餐12块", [("早餐", 5, T), ("午餐", 12, T)]),
    ("买菜RM45.80", [("买菜", 45.8, T)]), ("lunch 12 dollars", [("lunch", 12, T)]), ("spent $8.50 on coffee", [("coffee", 8.5, T)]), ("grab 15 ringgit", [("grab", 15, T)]),
    ("房租一千二百块", [("房租", 1200, T)]), ("记账 停车费 3 块", [("停车费", 3, T)]), ("yesterday I paid 20 dollars for parking", [("parking", 20, Y)]),
    ("手机两千三百五十元", [("手机", 2350, T)]), ("交电费80块", [("交电费", 80, T)]), ("电脑1,299元", [("电脑", 1299, T)]), ("午餐十二点五块", [("午餐", 12.5, T)]),
]
INCOME = [("收到工资3000块", 3000), ("今天收入200元", 200)]
# These are something else.
OTHER = ["提醒我明天交50块", "记得还他20块", "明天三点开会", "写报告两个小时", "价钱是三点五块", "买两块面包", "怎样省100块", "帮我想三个省钱的方法", "明天要交80块学费",
         "这个多少块", "如果每天存五块钱", "我有100块", "翻译午餐12块", "预算500块", "他欠我50块", "remind me to pay 50 dollars", "meeting at 3", "lunch at 12", "第三块", "花了两个小时写报告", "spent 2 hours on the report"]
SPENT = [("这个月花了多少", "month"), ("今天花了多少钱", "today"), ("上个月用了多少", "lastMonth"), ("how much did I spend this week", "week"), ("本月支出", "month")]
NOT_SPENT = ["今天花了多少时间", "这个多少钱"]
MOVE = [
    ("把9点半做工改到10点", "做工", 570, 600), ("把做工改到10点", "做工", None, 600), ("开会改到下午四点", "开会", None, 960), ("move the meeting to 4 pm", "meeting", None, 960),
    ("改到十点", "", None, 600), ("刚才那个改到十点", "", None, 600), ("reschedule lunch to 1pm", "lunch", None, 780),
]
SHIFT = [("开会推迟半小时", "开会", 30), ("把做工提前一个小时", "做工", -60), ("postpone the meeting by 30 minutes", "meeting", 30), ("开会延后一个半小时", "开会", 90), ("做工推迟15分钟", "做工", 15), ("开会推迟一天", "开会", 1440)]
NOT_MOVE = ["颜色改成蓝色", "记一下把颜色改到红色", "明天三点开会", "把标题改成报告"]

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    read = lambda text: page.evaluate(f"text => understandJarvis(text, {NOW})", text)
    wrong = []
    for text, entries in MONEY:
        got = read(text)
        if [(e["title"], e["amount"], e["date"]) for e in got.get("entries", []) if "amount" in e] != entries: wrong.append((text, got))
    for text, amount in INCOME:
        got = read(text)
        if got["type"] != "expense" or not got["entries"][0]["income"] or got["entries"][0]["amount"] != amount: wrong.append((text, got))
    for text in OTHER + NOT_SPENT:
        got = read(text)
        if got["type"] in ("expense", "spent"): wrong.append((text, got))
    for text, wanted in SPENT:
        got = read(text)
        if got.get("range") != wanted: wrong.append((text, got))
    for text, query, minute, to in MOVE:
        got = read(text)
        if got["type"] != "move" or (got["query"], got["minute"], got.get("to", {}).get("minute")) != (query, minute, to): wrong.append((text, got))
    for text, query, shift in SHIFT:
        got = read(text)
        if got["type"] != "move" or (got["query"], got.get("shift")) != (query, shift): wrong.append((text, got))
    for text in NOT_MOVE:
        got = read(text)
        if got["type"] == "move": wrong.append((text, got))
    assert not wrong, "\n" + "\n".join(json.dumps(row, ensure_ascii=False) for row in wrong)
    assert not errors, errors
    browser.close()
print("Spoken amounts and moves OK")
