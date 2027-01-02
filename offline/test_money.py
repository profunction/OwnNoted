"""Verify the spending pages, daily rates, bank statements, the regrouped menu and notes that no longer turn under a finger."""
import json
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

shots = os.getenv("READER_SHOTS")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    context = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True, locale="zh-CN", timezone_id="Asia/Kuala_Lumpur")
    asked = []
    def rates(route):
        asked.append(route.request.url)
        if "jsdelivr" in route.request.url: return route.abort()
        route.fulfill(headers={"Access-Control-Allow-Origin": "*"}, content_type="application/json",
                      body=json.dumps({"date": "2027-01-02", "eur": {"usd": 1.2, "myr": 4.8, "sgd": 1.5, "btc": 0.00001}}))
    context.route("**/*currency-api*/**", rates)
    context.route("**/latest.currency-api.pages.dev/**", rates)
    page = context.new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close())")
    shot = lambda name: shots and page.screenshot(path=f"{shots}/{name}.png")
    money = lambda name: page.locator("#moneyPage").get_by_role("button", name=name, exact=True)
    form = page.locator("#libraryDialog .money-form")

    page.locator("#phoneMenuButton").tap()
    assert page.locator("#phoneMenu h3").all_inner_texts() == ["每天的安排", "笔记", "更多", "资料和设置"]
    page.locator("#phoneMenu summary").tap()
    page.locator("#phoneMenu").get_by_role("button", name="记账").tap()
    assert page.evaluate("view === 12 && homeCurrency() === 'MYR'")
    # Rates come from the second address when the first one fails, and are kept for the day.
    assert page.evaluate("fetchRates(true)") and len(asked) >= 2
    assert page.evaluate("[ratesNow.date, rateBetween('USD', 'MYR'), 'BTC' in ratesNow.rates, JSON.parse(localStorage['OwnNoted.rates']).date, currencyList().length > 140]") == ["2027-01-02", 4, False, "2027-01-02", True]

    # A foreign purchase counts in the home currency and keeps what was paid.
    money("记一笔").first.tap()
    form.get_by_label("货币").select_option("USD")
    form.get_by_label("金额").fill("10")
    expect(form.locator(".money-equal")).to_contain_text("RM40")
    form.get_by_label("名称").fill("晚餐")
    expect(form.get_by_role("button", name="吃喝")).to_have_attribute("aria-pressed", "true")
    form.get_by_role("button", name="保存").tap()
    page.wait_for_function("() => state.expenses?.[0]?.amount === 40 && state.expenses[0].foreign.code === 'USD'")
    # A transfer changes two accounts and is not spending.
    page.locator(".money-add").tap()
    form.get_by_role("button", name="转账").tap()
    form.get_by_label("金额").fill("100")
    form.get_by_role("button", name="保存").tap()
    page.wait_for_function("() => state.expenses.length === 2")
    assert page.evaluate("[totalMoney(moneyList()), accountBalances().get('cash'), accountBalances().get('bank')]") == [40, -140, 100]
    money("资产").tap()
    page.locator("#moneyPage").get_by_role("button", name="银行户口").tap()
    form.get_by_label("现在有多少钱").fill("2500")
    form.get_by_role("button", name="保存").tap()
    page.wait_for_function("() => accountBalances().get('bank') === 2500")
    money("更多").tap()
    page.locator(".money-more button", has_text="每月预算").tap()
    form.locator("input").first.fill("50")
    form.get_by_role("button", name="保存").tap()
    expect(page.locator(".money-budget")).to_contain_text("还可以花")
    for part in ("日历", "月", "备忘", "每日"):
        money(part).tap()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), part
        shot("money-" + part)

    # Bank statements: columns, running balances, repeated import and pasted messages.
    csv = "Date,Description,Withdrawal,Deposit,Balance\n01/12/2026,STARBUCKS KLCC,18.90,,981.10\n03/12/2026,SALARY DEC,,\"4,500.00\",\"5,481.10\"\n"
    for expected in ("(2)", "(0)"):
        page.evaluate("openStatement()")
        with page.expect_file_chooser() as chooser: page.get_by_role("button", name="选对账单").tap()
        chooser.value.set_files({"name": "bank.csv", "mimeType": "text/csv", "buffer": csv.encode()})
        save = page.locator("#libraryDialog button.primary")
        expect(save).to_contain_text(expected)
        if expected == "(2)": save.tap(); page.wait_for_function("() => state.expenses.length === 4")
    page.evaluate("libraryDialog.close()")
    assert page.evaluate("state.expenses.filter(entry => entry.account === 'bank').map(entry => [entry.amount, entry.income, entry.kind])") == [[18.9, False, "food"], [4500, True, "salary"]]
    lines = page.evaluate("readStatementLines(['Statement 31/12/2026', 'BEGINNING BALANCE 1,000.00', '01/12\\tSALE DEBIT\\t12.00\\t988.00', 'GRAB RIDE', '02/12\\tTRANSFER ALI\\t100.00\\t1,088.00', '03 Dec 03 Dec SHOPEE SG 45.60', '04 Dec 26 REFUND 5.00 CR', 'TOTAL 162.60']).map(entry => [entry.date, entry.amount, entry.income])")
    assert lines == [["2026-12-01", 12, False], ["2026-12-02", 100, True], ["2026-12-03", 45.6, False], ["2026-12-04", 5, True]], lines
    assert page.evaluate("readStatementRows([['交易时间','交易对方','收/支','金额(元)'],['2026-12-02 11:20','超市','支出','¥35.00'],['2026-12-03 09:00','朋友','收入','¥20.00']]).map(entry => [entry.amount, entry.income])") == [[35, False], [20, True]]
    assert page.evaluate("readPaymentWords('You have spent RM23.50 at STARBUCKS on 27/12/26').map(entry => [entry.title, entry.amount, entry.code, entry.date])") == [["STARBUCKS", 23.5, "MYR", "2026-12-27"]]

    # Another home currency converts what is there, and back again without loss.
    page.on("dialog", lambda dialog: dialog.accept())
    page.evaluate("changeHomeCurrency('USD')"); page.wait_for_function("() => state.currencyCode === 'USD'")
    assert page.evaluate("state.expenses.find(entry => entry.title === '晚餐')").get("amount") == 10
    page.evaluate("changeHomeCurrency('MYR')"); page.wait_for_function("() => state.currencyCode === 'MYR'")
    assert page.evaluate("state.expenses.find(entry => entry.title === '晚餐').amount") == 40
    money("统计").tap(); expect(page.locator(".money-share").first).to_be_visible()
    assert page.evaluate("[phoneBack(), moneyTab, phoneBack(), view]") == [True, "list", True, 0]

    # A sideways finger leaves the note where it is, and the table fits the screen.
    page.evaluate("openWorkspaceMode('resources', 'templates')")
    page.get_by_role("button", name="家庭预算").first.tap()
    page.wait_for_selector("#paperContent table")
    page.evaluate("newNotebookPage()"); page.evaluate("openBookNote(state.items.find(item => item.title === '家庭预算').id)")
    page.wait_for_selector("#paperContent table")
    note = page.evaluate("notebookSelection")
    assert page.evaluate("(() => { const table = document.querySelector('#paperContent table').getBoundingClientRect(); return table.right <= innerWidth && paper.scrollHeight <= paper.clientHeight + 1 && document.documentElement.scrollWidth <= innerWidth; })()")
    page.evaluate("document.querySelector('#paperContent table').scrollIntoView({ block: 'center' })")
    before, touch = page.evaluate("scrollY"), context.new_cdp_session(page)
    for start, end in ((330, 60), (60, 330)):
        touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": start, "y": 420}]})
        for step in range(1, 6): touch.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": start + (end - start) * step / 5, "y": 420}]})
        touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        page.wait_for_timeout(250)
    assert page.evaluate("[notebookSelection, scrollY]") == [note, before]
    page.locator("#noteFill").tap()
    fields = page.locator(".fill-row[open] textarea")
    fields.nth(1).fill("1000"); fields.nth(2).fill("940")
    expect(fields.nth(3)).to_have_value("60")
    # Saving comes first, then the new table. What is typed in between must not go into the old one and get lost.
    page.evaluate("""{ const settle = settleNotebook; settleNotebook = async () => {
      const done = await settle();
      await new Promise(resolve => { libraryDialog.addEventListener('input', () => resolve(), { once: true }); setTimeout(resolve, 600); });
      return done;
    }; }""")
    page.get_by_role("button", name="＋ 加一行").tap()
    page.locator(".fill-row[open] textarea").first.fill("宠物")
    page.evaluate("libraryDialog.close()")
    expect(page.locator("#paperContent table")).to_contain_text("宠物")
    expect(page.locator("#paperContent table")).to_contain_text("房贷")
    page.wait_for_function("() => state.items.find(item => item.id === notebookSelection).body.includes('1000 · 940 · 60')")
    page.evaluate("document.documentElement.classList.add('dark-theme'); openExpenses()"); shot("money-dark")
    assert not errors, errors
    print("Spending pages, rates, statements, menu and note tables OK")
