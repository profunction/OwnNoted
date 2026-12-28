"""Store pictures: the icon, the banner and real app screens with sample content, in three languages."""
import json, os, sys
from datetime import datetime
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path("store/graphics"); out.mkdir(parents=True, exist_ok=True)
MARK = '<svg viewBox="0 0 108 108"><path fill="#fff" d="M39,31h30a8,8 0 0 1 8,8v30a8,8 0 0 1 -8,8h-30a8,8 0 0 1 -8,-8v-30a8,8 0 0 1 8,-8z"/><path stroke="#4358D2" stroke-width="5" stroke-linecap="round" d="M42,47h24M42,61h16"/></svg>'
WORDS = {
    "zh": dict(html="zh", tag="笔记、日程和记账，都在你的手机里", items=["团队会议", "写季度报告", "和妈妈吃晚饭", "看牙医"], goals=["交电费", "运动 30 分钟"], money=["早餐", "午餐", "地铁", "超市买菜", "电费", "看电影"], pay="工资",
               ask="明天下午三点跟客户开会，五点去健身", ask2="午餐 12 块半"),
    "en": dict(html="en", tag="Notes, schedule and spending, kept on your phone", items=["Team meeting", "Quarterly report", "Dinner with Mum", "Dentist"], goals=["Pay the electricity bill", "Exercise 30 minutes"], money=["Breakfast", "Lunch", "Train", "Groceries", "Electricity bill", "Movie"], pay="Salary",
               ask="Meet the client tomorrow at 3 pm", ask2="lunch 12.50 dollars"),
    "ms": dict(html="ms", tag="Nota, jadual dan perbelanjaan dalam telefon anda", items=["Mesyuarat pasukan", "Laporan suku tahun", "Makan malam dengan ibu", "Doktor gigi"], goals=["Bayar bil elektrik", "Senaman 30 minit"], money=["Breakfast", "Lunch", "Train", "Groceries", "Electricity bill", "Movie"], pay="Gaji",
               ask="Meet the client tomorrow at 3 pm", ask2="lunch 12.50 dollars"),
}
SEED = """async w => {
  const day = iso(), make = (title, date, time, duration, color) => ({ id: crypto.randomUUID(), kind: 2, title, body: "", date, time, duration, color, created: Date.now(), done: "", photos: [], project: "" });
  await change(data => {
    data.items = [make(w.items[0], day, "10:00", 60, 1), make(w.items[1], day, "14:00", 90, 2), make(w.items[2], day, "19:00", 90, 3), make(w.items[3], addDays(day, 1), "09:30", 45, 4)];
    data.goals = { [day]: w.goals.map(title => ({ ...blankGoal(), title })) };
    data.expenses = [[5.2, 0], [12.5, 0], [2.4, 0], [48.9, 1], [86, 2], [15, 3]].map(([amount, back], index) => newMoney({ title: w.money[index], amount, date: addDays(day, -back) })).concat(newMoney({ title: w.pay, amount: 3200, date: addDays(day, -8), income: true }));
  });
  writeWorkspacePreference("OwnNoted.backupHint", "no");
}"""

def draw(language):
    w = WORDS[language]
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
        if language == "zh":
            page = browser.new_page(viewport={"width": 512, "height": 512})
            page.set_content(f"<style>body{{margin:0;background:#4358D2}}svg{{width:760px;margin:-124px}}</style>{MARK}")
            page.screenshot(path=out / "icon-512.png")
        page = browser.new_page(viewport={"width": 1024, "height": 500})
        page.set_content(f"""<style>body{{margin:0;height:500px;background:linear-gradient(120deg,#26368f,#4358D2 60%,#6f86ff);color:#fff;font-family:Inter,'Noto Sans CJK SC',sans-serif;display:flex;align-items:center;justify-content:center;gap:28px}}
          svg{{width:250px;margin:-40px}} b{{font-size:84px;letter-spacing:-2px;display:block}} span{{font-size:30px;opacity:.92}}</style>{MARK}<div><b>OwnNoted</b><span>{w['tag']}</span></div>""")
        page.screenshot(path=out / f"banner-{language}.png")
        context = browser.new_context(viewport={"width": 412, "height": 824}, device_scale_factor=2.625, has_touch=True, is_mobile=True, locale={"zh": "zh-CN", "en": "en-SG", "ms": "ms-MY"}[language])
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.clock.install(time=datetime(2026, 12, 28, 9, 12)); page.clock.resume()
        page.goto(Path("dist/OwnNoted.html").resolve().as_uri()); page.wait_for_function("() => typeof state === 'object' && state")
        page.evaluate("language => { document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()); const choice = document.getElementById('appLanguage'); choice.value = [...choice.options].find(option => option.value.startsWith(language)).value; choice.onchange ? choice.onchange({ target: choice }) : choice.dispatchEvent(new Event('change')); }", language)
        page.evaluate(SEED, w)
        shot = lambda number, name: (page.wait_for_timeout(700), page.screenshot(path=out / f"{language}-{number}-{name}.png"))
        page.evaluate("show(10)"); page.wait_for_timeout(300); page.evaluate("show(0)")
        page.get_by_role("button", name={"zh": "日", "en": "Day", "ms": "Hari"}[language], exact=True).first.click(); shot(1, "schedule")
        page.evaluate("openJarvis()")
        for text in (w["ask"], w["ask2"]):
            page.locator("#jarvisForm input, #jarvisForm textarea").first.fill(text)
            page.locator("#jarvisForm button[type=submit], #jarvisForm button").last.click(); page.wait_for_timeout(900)
        shot(2, "assistant")
        page.evaluate("jarvisDialog.close()"); page.wait_for_timeout(200)
        page.evaluate("openExpenses()"); page.wait_for_selector("#moneyChart canvas"); shot(3, "spending"); page.evaluate("libraryDialog.close()")
        page.evaluate("openWorkspaceMode('resources', 'templates')"); shot(4, "templates")
        page.evaluate("show(11)"); shot(5, "books")
        page.evaluate("openWorkspaceMode('home')"); shot(6, "home")
        assert not errors, errors
        browser.close()

for language in sys.argv[1:] or WORDS: draw(language)
