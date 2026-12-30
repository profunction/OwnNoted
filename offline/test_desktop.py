"""Smoke test the packaged app while it is listening on test-only CDP."""
import os
import re
import in_chinese
from playwright.sync_api import expect, sync_playwright
from test_daybook import check_daybook
from test_scrolling import check_scrolling
from test_goal_advice import check_goal_advice
from test_learning_shelf import check_learning_shelf
from test_daily_study import check_daily_study
from test_workspace import check_workspace
from test_ai_workspace import check_ai_workspace
from test_databases import check_databases

with sync_playwright() as p:
    browser = p.chromium.connect_over_cdp(os.environ.get("CDP_URL", "http://127.0.0.1:9322"))
    context = browser.contexts[0]
    page = next(page for page in context.pages if page.url.startswith("ownnoted://local/"))
    page.locator('nav [data-view="0"]').click()
    page.locator(".fc").wait_for()
    windows = page.evaluate("/^win/i.test(navigator.userAgentData?.platform || navigator.platform)")
    page.click('nav [data-view="1"]')
    expect(page.locator("#notebook > div").get_by_text("录音转文字")).to_be_visible()
    page.fill("#notebookBody", "Desktop smoke test\nLocal notes")
    expect(page.locator("#notebookStatus")).to_have_text("已保存")
    assert page.evaluate("""async () => {
        const response = await fetch('/api/backup');
        const backup = await response.json();
        return backup.state.items.some(item => item.title === 'Desktop smoke test');
    }""")
    page.click("#notebookActions summary")
    page.click("#notebookStickyToggle")
    page.fill("#notebookStickyName", "Pinned")
    expect(page.locator("#notebookStatus")).to_have_text("已保存")
    page.click("#notebookActions summary")
    with context.expect_page() as popup:
        page.click("#floatSticky")
    sticky = popup.value
    # The window loads the whole notebook, which takes an old Mac a while.
    expect(sticky.locator("#floatingNote input")).to_have_value("Pinned", timeout=30000)
    sticky.locator("#floatingNote textarea").fill("Desktop sticky edits")
    expect(page.locator("#notebookStickyText")).to_have_value("Desktop sticky edits", timeout=10000)
    # Nothing is connected to social media yet, and the page cannot ask for anything but Postiz.
    assert page.evaluate("ownNotedSocial.address()") == ""
    assert page.evaluate("ownNotedSocial.call('GET', '/user').then(() => 'open', () => 'refused')") == "refused"
    voice_sample = os.getenv("OWNNOTED_TEST_AUDIO")
    if voice_sample:
        expect(page.locator("#globalFind kbd")).to_have_text("Ctrl+K" if windows else "⌘K")
        page.keyboard.press("Control+k" if windows else "Meta+k")
        expect(page.locator("#libraryDialog")).to_be_visible()
        page.keyboard.press("Escape")
        page.click("#notebookActions summary")
        page.click("#notebookBlocksToggle")
        blocks = page.locator("#notebookBlocks .bn-editor")
        expect(blocks).to_contain_text("Local notes")
        page.locator("#notebookPage > .voice input[type=file]").set_input_files(voice_sample)
        expect(blocks).to_contain_text(re.compile(r"yellow lamps", re.I), timeout=120000)
        expect(page.locator("#notebookStatus")).to_have_text("已保存")
        page.reload()
        page.locator(".fc").wait_for()
        page.click('nav [data-view="1"]')
        expect(blocks).to_contain_text(re.compile(r"yellow lamps", re.I))
        print("Desktop shortcut, bundled offline speech recognition and transcription persistence passed")
    for text, language in [("今天的会议九点开始。", "zh"), ("The meeting starts at nine.", "en")]:
        seconds = page.evaluate("""async ([text, language]) => {
            const response = await fetch('/api/speak', { method: 'POST', body: JSON.stringify({ text, language, rate: 1 }) });
            if (!response.ok) return 0;
            const samples = new Float32Array(await response.arrayBuffer());
            return samples.some(sample => Math.abs(sample) > 0.05) ? samples.length / Number(response.headers.get('X-Sample-Rate')) : 0;
        }""", [text, language])
        assert 1 < seconds < 6, (language, seconds)
    print("Desktop offline Chinese and English reading voices passed")
    # The assistant answers in that voice too, and says it when there is no AI on this computer.
    spoken = page.evaluate("""async () => {
        const heard = [], play = desktopVoice.play;
        desktopVoice.play = async sound => { heard.push(sound.samples.length / sound.rate); };
        jarvisLanguage = 'zh';
        openJarvis();
        await handleJarvis('今天有什么安排');
        const count = heard.length;
        await handleJarvis('为什么天空是蓝色的');
        const answer = [...document.querySelectorAll('.jarvis-reply')].at(-1).textContent;
        jarvisDialog.close();
        desktopVoice.play = play;
        return [count, heard.every(seconds => seconds > 0.2), answer];
    }""")
    assert spoken[0] > 0 and spoken[1] and spoken[2], spoken
    print("Desktop assistant speaks in the natural voice:", spoken)
    page.set_viewport_size({"width": 1280, "height": 900})  # In a small window the shelf is behind ☰.
    # The desktop app makes the PDF itself, without a print window.
    pdf = page.evaluate("""async () => {
        document.body.append(Object.assign(document.createElement('div'), { id: 'printPage', textContent: 'PDF 测试' }));
        document.body.classList.add('printing');
        const response = await fetch('/api/pdf', { method: 'POST' });
        document.body.classList.remove('printing');
        document.querySelector('#printPage').remove();
        return [response.status, String.fromCharCode(...new Uint8Array(await response.arrayBuffer()).slice(0, 5))];
    }""")
    assert pdf == [200, "%PDF-"], pdf
    print("Desktop PDF passed")
    page.click('nav [data-view="11"]')
    page.click('#openLearningArchive')
    expect(page.locator("#content")).to_contain_text("今日复习")
    print("Packaged desktop, notebook voice controls, native snapshots, floating sticky and learning passed")
    if voice_sample:
        check_daybook(page)
        print("Desktop daily notebook, time ranges, schedule templates and same-day calendar passed")
        check_scrolling(page)
        print("Desktop vertical scrolling passed across all sections and at nested edges")
        check_goal_advice(page, desktop=True)
        print("Desktop goal advice prepared the selected day for direct local AI")
        check_learning_shelf(page)
        print("Desktop illustrated lessons and custom course persistence passed")
        page.select_option("#appLanguage", "zh-CN", force=True)
        check_daily_study(page)
        print("Desktop daily lessons, notebook templates and month-to-day navigation passed")
        check_workspace(page)
        print("Desktop workspace, preferences, resource library and durable chat passed")
        check_ai_workspace(page, voice_sample)
        print("Desktop local AI actions, material organization, meeting audio and summary passed")
        check_databases(page)
        print("Desktop personal databases, linked notes, views and CSV import passed")
