"""Verify receipts read from a photo, spending in other currencies, and calendar files."""
import io
import os
import zipfile
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

shots = os.getenv("READER_SHOTS")
ICS = """BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Google Inc//Google Calendar 70.9054//EN
BEGIN:VTIMEZONE
TZID:America/New_York
BEGIN:STANDARD
DTSTART:20261101T020000
TZOFFSETFROM:-0400
TZOFFSETTO:-0500
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU
END:STANDARD
END:VTIMEZONE
BEGIN:VEVENT
UID:one
DTSTART:20270112T020000Z
DTEND:20270112T033000Z
SUMMARY:看牙医
LOCATION:Klinik Tan
END:VEVENT
BEGIN:VEVENT
UID:two
DTSTART;TZID=America/New_York:20270112T200000
DTEND;TZID=America/New_York:20270112T210000
SUMMARY:Call with New York
END:VEVENT
BEGIN:VEVENT
UID:week
DTSTART:20200106T010000Z
DTEND:20200106T020000Z
RRULE:FREQ=WEEKLY;UNTIL=20270125T235959Z
EXDATE:20270118T010000Z
SUMMARY:Weekly class
END:VEVENT
BEGIN:VEVENT
UID:week
RECURRENCE-ID:20270125T010000Z
DTSTART:20270125T060000Z
DTEND:20270125T070000Z
SUMMARY:Weekly class (moved)
END:VEVENT
BEGIN:VEVENT
UID:day
DTSTART;VALUE=DATE:20270206
DTEND;VALUE=DATE:20270207
SUMMARY:Holiday <b>x</b>
END:VEVENT
BEGIN:VEVENT
UID:gone
STATUS:CANCELLED
DTSTART:20270113T020000Z
DTEND:20270113T030000Z
SUMMARY:Cancelled
END:VEVENT
BEGIN:VEVENT
UID:clash
DTSTART:20270112T023000Z
DTEND:20270112T030000Z
SUMMARY:Clash
END:VEVENT
END:VCALENDAR
""".replace("\n", "\r\n")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True, locale="zh-CN", timezone_id="Asia/Kuala_Lumpur").new_page()
    page.set_default_timeout(8000)
    page.clock.set_fixed_time("2027-01-10T10:00:00+08:00")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close())")
    read = lambda text: page.evaluate("text => readReceipt(text)", text)
    got = lambda text: [read(text)[key] for key in ("title", "amount", "date", "code")]

    assert got("99 SPEED MART SDN BHD\n(519537-X)\nTax Invoice\nDate: 08/01/2027 14:33\nMILO 1KG 21.90\nSub Total 30.45\nRounding 0.00\nTotal RM 30.45\nCash 50.00\nChange 19.55") == ["99 SPEED MART SDN BHD", 30.45, "2027-01-08", "MYR"]
    assert got("Ya Kun Kaya Toast\nSINGAPORE\n9 Jan 2027\nKopi 2.10\nSUBTOTAL S$8.20\nGST 9% 0.74\nGRAND TOTAL\n8.94\nNETS 8.94") == ["Ya Kun Kaya Toast", 8.94, "2027-01-09", "SGD"]
    assert got("好 味 道 餐 厅\n2027年1月5日\n炒饭 28.00\n合计：56 .00\n实付 50.00") == ["好 味 道 餐 厅", 50, "2027-01-05", ""]
    # The largest number stands in when no total was read, and the page says so.
    lone = read("KEDAI ALI\nTeh 2.00\nNasi 1,234.50")
    assert lone["amount"] == 1234.5 and not lone["sure"]
    assert read("hello")["amount"] == 0
    assert got("Shop Name\nTotal items 3\nTOTAL 12.00\nDate 31/12/2030")[1:3] == [12, ""]

    # A real picture, a little crooked, through the reader in the app.
    paper = browser.new_page(viewport={"width": 760, "height": 900})
    paper.set_content("""<body style="background:#b9b2a6;padding:30px"><pre style="font:27px/1.5 monospace;background:#fbfaf6;padding:26px;transform:rotate(.8deg)">     KOPITIAM MAJU
  12 Jalan Bukit, Penang
  Date: 09/01/2027  12:41
--------------------------------
Nasi Lemak            RM 8.50
Teh Tarik x2          RM 5.00
--------------------------------
Subtotal              RM13.50
SST 6%                RM 0.81
TOTAL                 RM14.31
Cash                  RM20.00
Change                RM 5.69

       THANK YOU</pre>""")
    picture = paper.screenshot(type="jpeg", quality=70)
    paper.close()
    page.evaluate("openExpenses()")
    money, dialog = page.locator("#moneyPage"), page.locator("#libraryDialog")
    money.get_by_role("button", name="记一笔", exact=True).last.tap()
    if shots: page.screenshot(path=f"{shots}/r0.png")
    dialog.get_by_role("button", name="拍收据").tap()
    with page.expect_file_chooser() as chooser: dialog.get_by_role("button", name="拍照").tap()
    chooser.value.set_files({"name": "receipt.jpg", "mimeType": "image/jpeg", "buffer": picture})
    expect(dialog.get_by_label("金额")).to_have_value("14.31", timeout=60000)
    expect(dialog.get_by_label("日期")).to_have_value("2027-01-09")
    expect(dialog.get_by_label("名称")).to_have_value("KOPITIAM MAJU")
    expect(dialog.get_by_text("请先对一下")).to_be_visible()
    if shots: page.screenshot(path=f"{shots}/r1.png")
    assert not page.evaluate("state.expenses?.length"), "saved before the person agreed"
    dialog.get_by_role("button", name="保存", exact=True).tap()
    expect(money).to_contain_text("KOPITIAM MAJU")

    # Another currency is one tap away, and has a sum of its own.
    money.get_by_role("button", name="记一笔", exact=True).last.tap()
    dialog.get_by_role("button", name="🇸🇬 SGD").tap()
    dialog.get_by_label("金额").fill("10")
    expect(dialog.get_by_label("货币")).to_have_value("SGD")
    expect(dialog.locator(".money-equal")).to_contain_text("1 SGD =")
    dialog.get_by_role("button", name="保存", exact=True).tap()
    money.get_by_role("button", name="总额", exact=True).tap()
    expect(money.locator(".money-card", has_text="外币支出")).to_contain_text("S$10")

    # Google exports a zip of .ics files.
    packed = io.BytesIO()
    with zipfile.ZipFile(packed, "w") as archive: archive.writestr("me@example.com.ics", ICS)
    def choose(name, data):
        with page.expect_file_chooser() as chooser: page.evaluate("importCalendar()")
        chooser.value.set_files({"name": name, "mimeType": "application/octet-stream", "buffer": data})
    choose("calendar.ical.zip", packed.getvalue())
    rows = dialog.locator(".calendar-row")
    expect(rows).to_have_count(6)
    if shots: page.screenshot(path=f"{shots}/r2.png")
    # Text can be read once it is drawn.
    expect(rows.first).to_contain_text("09:00", use_inner_text=True)
    words = rows.all_inner_texts()
    assert "09:00" in words[0] and "1月11日" in words[0], words
    assert "看牙医" in words[1] and "10:00" in words[1], words
    expect(rows.filter(has_text="Clash").locator("input")).to_be_disabled()
    assert any("Call with New York" in word and "1月13日 · 09:00" in word for word in words), words
    assert any("(moved)" in word and "1月25日 · 14:00" in word for word in words), words
    assert not any("1月18日" in word or "Cancelled" in word for word in words), words
    rows.filter(has_text="Holiday").locator("input").check()
    dialog.get_by_role("button", name="加入时间表 (5)").tap()
    expect(dialog).to_be_hidden()
    dentist = page.evaluate("state.items.find(item => item.title === '看牙医')")
    assert (dentist["date"], dentist["time"], dentist["duration"], dentist["body"]) == ("2027-01-12", "10:00", 90, "Klinik Tan"), dentist
    assert page.evaluate("readGoals(state, '2027-02-06')[0].title") == "Holiday <b>x</b>"
    choose("again.ics", ICS.encode())
    expect(rows.filter(has_text="已经有了")).to_have_count(5)
    dialog.get_by_role("button", name="关闭").first.tap()
    page.get_by_role("button", name="撤销").tap()
    page.wait_for_function("() => !state.items.some(item => item.title === '看牙医') && !readGoals(state, '2027-02-06').length")
    choose("bad.ics", b"not a calendar")
    expect(dialog).to_contain_text("这个文件读不到")
    assert not errors, errors
    browser.close()
print("Receipts, currencies and calendar files OK")
