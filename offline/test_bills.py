"""Verify regular bills: writing one once, paying, changing amounts, short months, instalments, card payments and the Home card."""
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

shots = os.getenv("READER_SHOTS")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True, locale="zh-CN", timezone_id="Asia/Kuala_Lumpur").new_page()
    page.set_default_timeout(8000)
    page.clock.install(time="2027-01-10T10:00:00+08:00")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close())")
    page.evaluate("openExpenses()")
    money, dialog = page.locator("#moneyPage"), page.locator("#libraryDialog")
    form = dialog.locator(".money-form")
    save = lambda: (form.get_by_role("button", name="保存", exact=True).tap(), expect(dialog).to_be_hidden())
    row = lambda name: money.locator(".bill-row", has_text=name)
    move = lambda name: money.get_by_role("button", name=name, exact=True).tap()

    money.get_by_role("button", name="要还", exact=True).tap()
    if shots: page.screenshot(path=f"{shots}/b0.png")
    money.get_by_role("button", name="房租", exact=True).tap()
    expect(form.get_by_label("名称")).to_have_value("房租")
    form.get_by_label("金额").fill("850")
    form.get_by_label("几号要还").select_option("5")
    if shots: page.screenshot(path=f"{shots}/b1.png")
    save()
    for name, amount, day, until in (("车贷", "620.50", "31", "2027-03"), ("水电费", "", "15", "")):
        money.get_by_role("button", name="加固定账单").tap()
        form.get_by_label("名称").fill(name)
        if amount: form.get_by_label("金额").fill(amount)
        form.get_by_label("几号要还").select_option(day)
        if until: form.get_by_label("还到哪个月（没有就留空）").fill(until)
        save()
    expect(money.locator(".money-sums")).to_contain_text("RM1,470.50")
    expect(row("房租")).to_contain_text("过期了")
    expect(row("车贷")).to_contain_text("还剩 3 期")
    row("房租").get_by_role("button", name="还了").tap()
    expect(row("房租")).to_contain_text("已还")
    entry = page.evaluate("state.expenses[0]")
    assert (entry["amount"], entry["date"], entry["kind"], entry["billMonth"], entry["account"]) == (850, "2027-01-10", "home", "2027-01", "bank"), entry
    # A bill that changes asks for its amount.
    row("水电费").get_by_role("button", name="还了").tap()
    form.get_by_label("金额").fill("133.20")
    save()
    expect(row("水电费")).to_contain_text("RM133.20")
    if shots: page.screenshot(path=f"{shots}/b2.png")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "wider than the screen"

    # The next month starts open again, and day 31 is the last day of February.
    move("下个月")
    expect(money.locator(".is-paid")).to_have_count(0)
    expect(row("车贷")).to_contain_text("2月28日")
    move("下个月"); move("下个月")
    expect(row("车贷")).to_have_count(0)
    move("上个月"); move("上个月"); move("上个月")

    # A copy of a payment is an entry of its own; removing the payment opens the bill again.
    page.evaluate("openMoneyForm(state.expenses.find(entry => entry.title === '房租'))")
    form.get_by_role("button", name="再记一笔一样的").tap()
    save()
    assert page.evaluate("state.expenses.filter(entry => entry.bill === state.bills[0].id).length") == 1
    page.evaluate("removeFrom('expenses', state.expenses.find(entry => entry.bill === state.bills[0].id).id, 'x', renderMoney)")
    expect(row("房租").get_by_role("button", name="还了")).to_be_visible()

    # Paying the person's own card moves money and is not spent twice.
    before = page.evaluate("totalMoney(monthEntries('2027-01'))")
    page.evaluate("openBill({ title: '信用卡', to: 'card' })")
    expect(form.get_by_label("类别")).to_be_hidden()
    form.get_by_label("金额").fill("300")
    form.get_by_label("几号要还").select_option("12")
    save()
    row("信用卡").get_by_role("button", name="还了").tap()
    expect(row("信用卡")).to_contain_text("已还")
    assert page.evaluate("totalMoney(monthEntries('2027-01'))") == before
    assert page.evaluate("accountBalances().get('card')") == 300
    # Every three months.
    assert page.evaluate("(() => { const bill = { from: '2026-11', every: 3, day: 1, created: 1 }; const old = state.bills; state.bills = [bill]; const found = ['2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-05'].map(month => billsOf(month).length); state.bills = old; return found.join(''); })()") == "010011"
    # On the day, the phone reminds; what is paid stays quiet.
    alerts = page.evaluate("dailyAlerts().filter(alert => alert.id.startsWith('bill-')).map(alert => alert.title)")
    assert any("车贷" in title for title in alerts) and not any("信用卡" in title for title in alerts), alerts

    page.evaluate("openWorkspaceMode('home')")
    card = page.locator(".today-card", has_text="快要还的账单")
    expect(card).to_contain_text("房租 (过期了)")
    if shots: page.screenshot(path=f"{shots}/b3.png")
    card.get_by_role("button", name="看一看").tap()
    row("房租").locator(".money-row").tap()
    form.get_by_role("button", name="删除").tap()
    expect(row("房租")).to_have_count(0)
    page.get_by_role("button", name="撤销").tap()
    expect(row("房租")).to_be_visible()
    page.evaluate("() => { languageChoice.value = 'en'; languageChoice.onchange(); renderMoney(); }")
    expect(money).to_contain_text("Left to pay")
    assert not errors, errors
    browser.close()
print("Regular bills OK")
