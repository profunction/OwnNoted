import os, base64
from pathlib import Path
import in_chinese
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1400,'height':880})
    page.set_default_timeout(10000)
    page.set_default_navigation_timeout(30000)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(os.environ.get('TEST_URL',Path('dist/OwnNoted.html').resolve().as_uri()))
    page.locator('.fc-dayGridMonth-view').wait_for()
    page.get_by_role('button', name='笔记', exact=True).click()
    assert not page.locator('#plannerAside').is_visible()
    assert page.locator('nav [data-view="1"] + button').inner_text()=="当天目标"
    page.fill('#notebookBody','整理客户提案\n先记下客户需求，再写第一版提案。')
    page.locator("#notebookStatus").get_by_text("已保存",exact=True).wait_for()
    page.click('#notebookChoice')
    page.get_by_role('searchbox', name='搜索模板').fill('头脑')
    page.get_by_role('button', name='头脑风暴', exact=True).wait_for()
    page.get_by_role('searchbox', name='搜索模板').fill('')
    page.keyboard.press('Escape')
    png=page.screenshot()
    page.locator('#notebookBody').evaluate('''(node, encoded) => {
        const data=new DataTransfer()
        data.items.add(new File([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))],'example.png',{type:'image/png'}))
        node.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}))
    }''',base64.b64encode(png).decode())
    page.locator("#notebookPictures img").wait_for()
    for _ in range(50):
        if page.locator("#notebookPictures img").evaluate("image => image.naturalWidth > 0"): break
        page.wait_for_timeout(100)
    else: raise AssertionError("Pasted image did not load")
    page.click('#notebookActions summary')
    page.click('#notebookStickyToggle')
    memo = page.locator('#notebookSticky')
    box = memo.bounding_box()
    assert box['width'] >= 250 and box['height'] >= 210, box
    assert page.locator('#notebookStickyText').evaluate(
        'el => el.clientHeight >= 6 * parseFloat(getComputedStyle(el).lineHeight)')
    name = page.locator('#notebookStickyName')
    assert name.input_value() == ''
    name.fill('灵感')
    name.fill('提案提醒')
    name.press('Enter')
    assert page.evaluate("document.activeElement.id === 'notebookStickyText'")
    page.fill('#notebookStickyText','先发草稿给自己看。')
    target=page.locator('#notebookStickyHandle')
    initial=target.bounding_box()
    page.mouse.move(initial['x']+initial['width']/2,initial['y']+12)
    page.mouse.down()
    page.mouse.move(initial['x']-155,initial['y']+160,steps=12)
    page.mouse.up()
    page.locator("#notebookStatus").get_by_text("已保存",exact=True).wait_for()
    final=target.bounding_box()
    scrolled=page.evaluate('scrollY')
    assert final['x'] < initial['x']-120 and final['y'] > initial['y']+120,(initial,final)
    page.reload()
    page.get_by_role('button',name='笔记',exact=True).click()
    assert page.input_value('#notebookStickyText')=='先发草稿给自己看。'
    assert name.input_value() == '提案提醒'
    restored=target.bounding_box()
    # Compared on the page itself, because it may have been scrolled a little before.
    restored['y']+=page.evaluate('scrollY')-scrolled
    assert abs(restored['x']-final['x'])<3 and abs(restored['y']-final['y'])<3,(restored,final)
    page.get_by_role('button',name='当天目标',exact=True).click()
    page.fill('#goalText','完成客户提案')
    page.click("#saveGoals")
    page.locator("#goalStatus").get_by_text("已保存",exact=True).wait_for()
    page.click('nav [data-view="0"]')
    page.locator('.fc-day-today .fc-daygrid-day-number').click()
    assert page.input_value('#goalText')=='完成客户提案'
    page.click('[data-layout="month"]')
    page.get_by_text('目标 · 完成客户提案',exact=True).wait_for()
    page.get_by_role('button',name='笔记',exact=True).click()
    page.set_viewport_size({'width':375,'height':760})
    page.wait_for_function("""() => {
        const area = document.getElementById('notebookWriting').getBoundingClientRect();
        const memo = document.getElementById('notebookSticky').getBoundingClientRect();
        return memo.width > 0 && memo.left >= area.left && memo.right <= area.right + 1 &&
               memo.top >= area.top && memo.bottom <= area.bottom + 1;
    }""")
    for _ in range(20):
        if page.evaluate('document.documentElement.scrollWidth <= 375'):
            break
        page.wait_for_timeout(50)
    else:
        overflow = page.evaluate('''[...document.querySelectorAll('body *')]
          .filter(el => el.getBoundingClientRect().right > 376)
          .slice(0, 8).map(el => [el.tagName, el.id, el.getBoundingClientRect().right])''')
        raise AssertionError(overflow)
    assert not errors,errors
    print('Verified shared goals, pasted image, notebook save, sticky dragging and reload, and mobile layout')
