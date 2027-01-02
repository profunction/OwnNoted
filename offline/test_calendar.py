import os
from datetime import datetime, timezone
from pathlib import Path
import in_chinese
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROME","/usr/bin/chromium"),args=["--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport=dict(width=1440,height=960),timezone_id="Asia/Singapore")
    page.clock.set_fixed_time(datetime(2026,12,17,2,tzinfo=timezone.utc))
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(8000)
    if "TEST_URL" not in os.environ:page.context.set_offline(True)
    page.goto(os.environ.get("TEST_URL",Path("dist/OwnNoted.html").resolve().as_uri()))
    click=page.click
    def wait(expr):
        for _ in range(140):
            if page.evaluate(expr):return
            page.wait_for_timeout(50)
        raise AssertionError((expr,errors))
    page.wait_for_selector('.fc-dayGridMonth-view')
    click('.fc-day-today .fc-daygrid-day-number')
    page.wait_for_selector('.fc-timeGridDay-view')
    page.fill('#goalText','完成客户提案\n联系客户')
    click("#saveGoals")
    wait('state.goals?.[day.value]?.[0]?.title==="完成客户提案"')
    click('[data-layout=week]')
    page.get_by_text('目标 · 完成客户提案',exact=True).wait_for()
    click('[data-layout=month]')
    page.get_by_text('目标 · 完成客户提案',exact=True).wait_for()
    page.fill('#day','2026-12-31')
    page.dispatch_event('#day','change')
    click('#next')
    wait('day.value==="2027-01-01"')
    click('#prev')
    click('td[data-date="2026-12-16"] .fc-daygrid-day-frame')
    page.wait_for_selector('.fc-timeGridDay-view')
    assert page.input_value('#day')=='2026-12-16'
    page.locator('td.fc-timegrid-slot-lane[data-time="09:00:00"]').click(position=dict(x=100,y=2))
    page.wait_for_selector('#editor[open]')
    assert page.input_value('#time')=='09:00',page.input_value('#time')
    page.fill('#title','准备客户提案')
    page.fill('#duration','60')
    click('#form .primary')
    wait('state.items[0]?.duration===60')
    page.wait_for_selector('.fc-event')
    click('[data-layout=week]')
    page.wait_for_selector('.fc-event')
    page.wait_for_timeout(650)
    rect=page.locator('.fc-event').first.bounding_box()
    x=rect['x']+20;y=rect['y']+10
    page.mouse.move(x,y);page.mouse.down()
    page.mouse.move(x+rect['width']+5,y+80,steps=16);page.mouse.up()
    wait('state.items[0].date==="2026-12-17"')
    wait('state.items[0].time==="10:00"')
    page.wait_for_timeout(420)
    page.locator('.fc-event').first.hover()
    handle=page.locator('.fc-event-resizer-end').first.bounding_box()
    x=handle['x']+12;y=handle['y']+handle['height']/2
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x,y+40,steps=12);page.mouse.up()
    wait('state.items[0].duration===90')
    click('[data-layout=month]')
    click('.fc-event')
    assert page.input_value('#duration')=='90'
    click('#close')
    click('#today')
    page.reload()
    wait('state?.items[0]?.time==="10:00"')
    page.locator('.fc-day-today .fc-daygrid-day-number').click()
    assert page.locator(".goal-name-input").evaluate_all("fields => fields.map(field=>field.value)") == ["完成客户提案", "联系客户"]
    click('#add')
    page.fill('#title','取消这条安排')
    click('#cancelEdit')
    assert not page.locator('#editor').is_visible()
    assert page.evaluate('state.items.length')==1
    page.set_viewport_size(dict(width=375,height=830))
    for layout in ['day','week','month']:
        click('[data-layout='+layout+']')
        assert page.evaluate("document.documentElement.scrollWidth<=375"),layout
    assert not errors,errors
    print("Calendar OK")
    browser.close()
