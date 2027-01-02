"""Verify charts, words from pictures, Word files, flow charts, own e-books, poems, stroke order and the tour."""
import io
import os
import re
import sys
import zipfile
from pathlib import Path

import in_chinese
from playwright.sync_api import expect, sync_playwright

shots = os.getenv("READER_SHOTS")
wanted = sys.argv[1:] or ["notes", "books"]


def epub(name, chapters, cover=None):
    box = io.BytesIO()
    with zipfile.ZipFile(box, "w") as z:
        z.writestr("META-INF/container.xml", '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>')
        items = "".join(f'<item id="c{i}" href="text/c%20{i}.xhtml" media-type="application/xhtml+xml"/>' for i in range(len(chapters)))
        spine = "".join(f'<itemref idref="c{i}"/>' for i in range(len(chapters)))
        z.writestr("OPS/book.opf", f'<package xmlns="http://www.idpf.org/2007/opf" xmlns:dc="http://purl.org/dc/elements/1.1/"><metadata><dc:title>{name}</dc:title><dc:creator>测试作者</dc:creator><meta name="cover" content="pic"/></metadata><manifest><item id="pic" href="cover.png" media-type="image/png"/>{items}</manifest><spine>{spine}</spine></package>')
        if cover: z.writestr("OPS/cover.png", cover)
        for i, text in enumerate(chapters):
            z.writestr(f"OPS/text/c {i}.xhtml", f'<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>第{i + 1}章</h1><p>{text}</p><script>window.bad = 1</script><img src="x" onerror="window.bad = 1"/></body></html>')
    return box.getvalue()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    page = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True, accept_downloads=True).new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: print("console:", message.text[:300]) if message.type == "error" else None)
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")

    def shot(name):
        if shots: page.screenshot(path=f"{shots}/{name}.png")

    def more(name):
        page.locator("#notebookActions summary").click()
        page.locator("#notebookActions").get_by_role("button", name=name, exact=True).click()

    if "notes" in wanted:
        page.evaluate("""change(data => {
            for (let day = 0; day < 9; day++) for (let n = 0; n <= day % 4; n++) data.items.push({ id: `d${day}-${n}`, kind: 3, title: 'x', body: '', done: addDays(iso(), -day), created: 1 });
            data.history = [0, 0, 1, 3].map((day, n) => ({ id: 'h' + n, date: addDays(iso(), -day), earned: 15 }));
            data.habits = [{ id: 'a', name: '喝水', days: { [iso()]: true, [addDays(iso(), -2)]: true } }, { id: 'b', name: '每天晚上散步半小时', days: { [iso()]: true } }];
        })""")
        page.evaluate("openCharts()")
        expect(page.locator(".chart-box canvas")).to_have_count(3)
        page.wait_for_function("() => chartCopy.drawn.length === 3")
        assert page.evaluate("chartCopy.drawn.map(chart => chart.data.datasets[0].data.reduce((a, b) => a + b))") == [21, 100, 3]
        shot("charts")
        page.evaluate("libraryDialog.close()")

        # A table with money becomes a chart. The same note goes to Word and back.
        page.evaluate("""createTemplateNote('预算', '', [
            { type: 'heading', props: { level: 1 }, content: '预算' },
            { type: 'heading', props: { level: 2 }, content: '七月' },
            { type: 'paragraph', content: [{ type: 'text', text: '粗体', styles: { bold: true } }, { type: 'text', text: ' 普通', styles: {} }] },
            { type: 'numberedListItem', content: '第一步' }, { type: 'numberedListItem', content: '第二步' }, { type: 'checkListItem', content: '交电费' },
            { type: 'table', content: { type: 'tableContent', headerRows: 1, rows: [['项目', '预算', '实际'], ['房租', 'RM 1,200', '1200'], ['吃饭', 'RM 600.50', '720'], ['其他', '', '-']].map(cells => ({ cells })) } }])""")
        expect(page.locator("#notebookBlocks table")).to_be_visible()
        more("表格变图表")
        page.wait_for_function("() => chartCopy.drawn.length === 2")
        assert page.evaluate("chartCopy.drawn[0].data.datasets[0].data") == [1200, 600.5]
        shot("table-chart")
        page.evaluate("libraryDialog.close()")
        with page.expect_download() as download: more("导出 Word")
        assert download.value.suggested_filename == "预算.docx"
        data = Path(download.value.path()).read_bytes()
        try:
            import docx
            saved = docx.Document(io.BytesIO(data))
            assert [cell.text for cell in saved.tables[0].rows[1].cells] == ["房租", "RM 1,200", "1200"]
            assert "交电费" in "\n".join(p.text for p in saved.paragraphs)
        except ImportError: print("python-docx is missing, so only OwnNoted reads the file back")
        page.evaluate("openWorkspaceSettings()")
        with page.expect_file_chooser() as chooser: page.evaluate("chooseFile('.docx', file => importDocument(file, settingsStatus))")
        chooser.value.set_files({"name": "回来.docx", "mimeType": "application/octet-stream", "buffer": data})
        page.wait_for_function("() => state.items[0].title === '回来'")
        kinds = page.evaluate("state.items[0].richBlocks.map(block => block.type)")
        assert "table" in kinds and "heading" in kinds and kinds.count("numberedListItem") == 2, kinds

        # Flow chart from lines, saved as a picture.
        more("流程图")
        page.locator(".scan-text").fill('收到订单 -> 有库存吗？\n有库存吗？ -> 发货\n有库存吗？ -> <img src=x onerror="window.bad=1">')
        expect(page.locator(".flow-picture svg")).to_contain_text("发货", timeout=20000)
        shot("flow")
        page.get_by_role("button", name="把图放进笔记").click()
        page.wait_for_function("() => state.items[0].photos?.length === 1 && state.items[0].flow")
        assert page.evaluate("readPhotos(state.items[0].photos).then(all => atob(Object.values(all)[0]).length)") > 5000

        # Words from a picture, in Chinese and English.
        paper = browser.new_page(viewport={"width": 900, "height": 420})
        paper.set_content("<body style='font:44px/1.7 sans-serif;padding:20px'>会议改到星期五下午<br>请准备预算报告<br>Meeting room 12, 3:30 pm")
        picture = paper.screenshot()
        paper.close()
        with page.expect_file_chooser() as chooser: more("图片转文字")
        chooser.value.set_files({"name": "note.png", "mimeType": "image/png", "buffer": picture})
        expect(page.locator(".scan-text")).to_be_visible(timeout=60000)
        found = page.locator(".scan-text").input_value()
        print("Read from the picture:", found.replace("\n", " / "))
        assert "会议改到星期五下午" in found and "预算报告" in found and "Meeting room 12" in found, found
        shot("scan")
        page.get_by_role("button", name="放进笔记", exact=True).click()
        page.wait_for_function("() => state.items[0].body.includes('预算报告')")
        assert "预算报告" in page.locator("#notebookBlocks").inner_text()

    if "books" in wanted:
        page.evaluate("show(11)")
        with page.expect_file_chooser() as chooser: page.get_by_role("button", name="＋ 加入我的电子书").click()
        chooser.value.set_files({"name": "a.epub", "mimeType": "application/epub+zip", "buffer": epub("我的小说", ["春天来了，花开了。" * 300, "结局。"], page.screenshot())})
        book = page.locator(".my-book")
        expect(book).to_have_count(1)
        expect(book.locator(".has-cover img")).to_have_count(1)
        shot("my-books")
        book.locator(".bookshelf-cover").click()
        expect(page.locator("#bookText")).to_contain_text("春天来了")
        assert page.evaluate("bookPages.length") >= 3 and not page.evaluate("window.bad")
        letter = page.locator(".book-source").nth(1)
        letter.click(position={"x": 10, "y": 14})
        expect(page.locator("#wordName")).to_have_text("春天")
        expect(page.locator("#wordPhonetic")).to_contain_text("chūn")
        expect(page.locator("#wordTranslation")).to_contain_text("spring")
        expect(page.locator("#wordMeaning")).to_contain_text("天 heaven")
        page.locator("#wordStrokes").click()
        page.get_by_role("button", name="看笔顺").first.click()
        page.wait_for_timeout(1200)
        shot("strokes")
        page.get_by_role("button", name="练习").first.click()
        expect(page.locator(".stroke-letter [role=status]").first).to_have_text("从第一笔开始写")
        page.evaluate("libraryDialog.close(); bookshelfReader.close()")
        page.reload()
        page.wait_for_function("() => typeof state === 'object' && state && myBooks.length === 1")
        page.evaluate("show(11)")
        page.locator(".my-book").get_by_role("button", name="删除").click()
        expect(book).to_have_count(0)
        # An old Chinese text file.
        with page.expect_file_chooser() as chooser: page.get_by_role("button", name="＋ 加入我的电子书").click()
        chooser.value.set_files({"name": "旧书.txt", "mimeType": "text/plain", "buffer": "第一章\r\n从前有座山。".encode("gb18030")})
        expect(book).to_have_count(1)
        page.evaluate("openShelfBook(bookshelfBooks.find(book => book.id === 'poems-tang'))")
        expect(page.locator("#bookPageNumber")).to_contain_text("1 / 366")
        shot("poem")
        assert page.locator("#bookOriginal").get_attribute("href") == "https://github.com/chinese-poetry/chinese-poetry"
        page.evaluate("bookshelfReader.close()")

        page.evaluate("startTour()")
        expect(page.locator(".driver-popover-title")).to_have_text("换页面")
        shot("tour")
        for _ in range(12):
            if not page.locator(".driver-popover").count(): break
            page.locator(".driver-popover-next-btn").click()
            page.wait_for_timeout(150)
        expect(page.locator(".driver-popover")).to_have_count(0)

        # Using the button the tour points at ends the tour, and the window it opens can be closed again.
        page.evaluate("startTour()")
        for _ in range(8):
            if page.locator("#globalFind.driver-active-element").count(): break
            page.locator(".driver-popover-next-btn").click()
            page.wait_for_timeout(450)
        page.locator("#globalFind").click()
        opened = page.locator("dialog[open]")
        expect(opened).to_have_count(1)
        expect(page.locator(".driver-popover")).to_have_count(0)
        opened.get_by_role("button", name="×").or_(opened.get_by_role("button", name="关闭")).first.click()
        expect(opened).to_have_count(0)
        # A window that opens by itself, such as an alarm, is not locked either. Back leaves the tour too.
        page.evaluate("startTour()")
        expect(page.locator(".driver-popover")).to_have_count(1)
        page.evaluate("libraryDialog.showModal()")
        expect(page.locator(".driver-popover")).to_have_count(0)
        page.evaluate("libraryDialog.close(); startTour()")
        expect(page.locator(".driver-popover")).to_have_count(1)
        assert page.evaluate("phoneBack()")
        expect(page.locator(".driver-popover")).to_have_count(0)
    assert not page.evaluate("window.bad")
    assert not errors, errors
    browser.close()
print("Tools OK", *wanted)
