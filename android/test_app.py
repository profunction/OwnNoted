"""Drive the installed debug app on an emulator through its WebView debugging socket."""
import asyncio
import json
import os
import subprocess
import time
import urllib.request

import websockets

APP = "com.profunction.ownnoted"


def adb(*args, binary=False):
    result = subprocess.run(["adb", *args], check=True, capture_output=True, timeout=90)
    return result.stdout if binary else result.stdout.decode(errors="replace")


def shot(name):
    # Pictures are for people. A slow emulator screen must not stop the checks.
    if os.getenv("NO_PICTURES"):
        return
    try:
        open(f"{name}.png", "wb").write(adb("exec-out", "screencap", "-p", binary=True))
        print("Picture:", name)
    except subprocess.TimeoutExpired:
        print("No picture of", name)


def report():
    """Say what was on screen, and keep the full log with the run."""
    log = adb("logcat", "-d", "-v", "threadtime")
    open("crash-log.txt", "w").write(log)
    shot("failed")
    for line in adb("shell", "dumpsys", "window").splitlines():
        if "mCurrentFocus" in line or "mFocusedApp" in line:
            print(line.strip())
    wanted = ("ownnoted", " OwnNoted", "FATAL", " F DEBUG ", "chromium:", "ANR in", "CONSOLE", "isn't responding", "lowmemorykiller")
    print("\n".join(line[:300] for line in log.splitlines() if any(word in line for word in wanted))[-9000:])


def back():
    # System messages about other emulator apps can cover the screen, so press only when ours has the focus.
    for second in range(30):
        focus = [line.strip() for line in adb("shell", "dumpsys", "window").splitlines() if "mCurrentFocus" in line]
        if any(APP in line for line in focus):
            break
        print("Focus:", focus)
        # Close such a message about another app. One about OwnNoted stays and fails the test.
        for line in focus:
            other = line.partition("Application Not Responding: ")[2].rstrip("}")
            if other and other != APP:
                adb("shell", "am", "force-stop", other)
        if second % 10 == 9:
            adb("shell", "am", "start", "-n", f"{APP}/.MainActivity")
        time.sleep(1)
    else:
        report()
        raise AssertionError("OwnNoted does not have the focus")
    adb("shell", "input", "keyevent", "4")


def connect():
    for _ in range(60):
        try:
            pid = subprocess.run(["adb", "shell", "pidof", APP], capture_output=True, timeout=30).stdout.decode().strip()
        except subprocess.TimeoutExpired:
            # The emulator's shell hung, whatever the app does. Said aloud, and asked again.
            print("The emulator did not answer")
            continue
        if pid:
            adb("forward", "tcp:9222", f"localabstract:webview_devtools_remote_{pid}")
            try:
                pages = json.load(urllib.request.urlopen("http://127.0.0.1:9222/json", timeout=5))
                found = [page for page in pages if "index.html" in page["url"]]
                if found:
                    return found[0]["webSocketDebuggerUrl"]
            except OSError:
                pass
        time.sleep(2)
    report()
    raise RuntimeError("OwnNoted did not open")


async def evaluate(script, timeout=60):
    async with websockets.connect(connect(), max_size=None) as socket:
        await socket.send(json.dumps({"id": 1, "method": "Runtime.evaluate", "params": {
            "expression": script, "awaitPromise": True, "returnByValue": True, "userGesture": True}}))
        while True:
            answer = json.loads(await asyncio.wait_for(socket.recv(), timeout))
            if answer.get("id") == 1:
                if "exceptionDetails" in answer["result"]:
                    raise AssertionError(answer["result"]["exceptionDetails"])
                return answer["result"]["result"].get("value")


def js(script, timeout=60):
    return asyncio.run(evaluate(script, timeout))


def wait(script, seconds=60):
    for _ in range(seconds):
        try:
            if js(script, 20):
                return
        except TimeoutError:
            pass  # The page is being replaced.
        time.sleep(1)
    report()
    raise AssertionError(f"Never true: {script}")


def start():
    adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
    adb("shell", "am", "start", "-W", "-n", f"{APP}/.MainActivity")
    wait("typeof state === 'object' && Boolean(state) && typeof phoneBack === 'function'", 90)
    # The app starts in English; these tests read Chinese.
    js("localStorage.getItem('OwnNoted.language') ?? (languageChoice.value = 'zh-CN', languageChoice.onchange()); 1")


def settle():
    """A fresh emulator updates Google's apps first, and closes apps that use them."""
    for _ in range(24):
        load = float(adb("shell", "cat", "/proc/loadavg").split()[0])
        if load < 4:
            break
        time.sleep(5)
    print("Load after starting:", load)


if __name__ == "__main__":
    settle()
    start()
    assert js("innerWidth <= 680 && getComputedStyle(document.querySelector('header nav')).position === 'fixed'")
    js("openWorkspaceMode('home')")
    time.sleep(2)
    shot("home")
    for view, name in ((0, "calendar"), (1, "notes"), (7, "goals"), (11, "books")):
        js(f"document.querySelector('nav [data-view=\"{view}\"]').click()")
        time.sleep(1.5)
        shot(name)
    js("phoneMenuButton.click()")
    time.sleep(1)
    shot("menu")
    back()
    wait("!phoneMenu.open", 10)
    back()
    wait("view === 0 && layout === 'month'", 10)
    print("Layout and Back button OK")

    # Notes survive closing the app.
    js("change(data => data.items.unshift({id: 'kept', kind: 0, title: 'Kept note', body: '', created: Date.now(), folder: ''}))")
    time.sleep(1)
    adb("shell", "am", "force-stop", APP)
    start()
    assert js("state.items.some(item => item.id === 'kept')")
    print("Saved notes OK")

    js("openShelfBook(bookshelfBooks.find(book => book.id === '3300' || /Wealth/.test(book.title)))")
    wait("bookshelfReader.open")
    js("bookView.value = 'both'; bookView.onchange()")
    translated = "bookParagraphs.filter(entry => /[\\u4e00-\\u9fff]/.test(entry.translation)).length > 2"
    try:
        try:
            wait(translated, 150)
        except AssertionError:
            # The model comes from the network. After a failed download the page asks the reader to try again.
            assert "重新选择" in js("bookTranslationStatus.textContent")
            js("bookView.value = 'original'; bookView.onchange(); bookView.value = 'both'; bookView.onchange()")
            wait(translated, 150)
        print("Translation OK:", js("bookParagraphs.map(entry => entry.translation).filter(Boolean)[1]"))
        # A selected line is translated by itself.
        js("(() => { const node = [...document.querySelectorAll('#bookText .book-source')].find(entry => entry.offsetHeight && entry.textContent.length > 40).firstChild; getSelection().setBaseAndExtent(node, 0, node, 40); })(); 1")
        wait("/[\\u4e00-\\u9fff]/.test(wordTranslation.textContent)", 60)
        print("Selected line OK:", js("[wordMeaning.textContent, wordTranslation.textContent].join(' = ')"))
        js("closeWordPanel(); getSelection().removeAllRanges(); 1")
    finally:
        print("Translation status:", js("bookTranslationStatus.textContent"))
        time.sleep(1)
        shot("reader")
    voices = js("speechSynthesis.getVoices().length")
    print("Voices:", voices, js("speechSynthesis.getVoices().filter(voice => /^(en|zh)/.test(voice.lang)).slice(0, 6).map(voice => voice.name)"))
    if js("Boolean(bestLocalVoice('en'))"):
        js("bookView.value = 'original'; bookView.onchange(); readBookPage.click()")
        wait("document.querySelectorAll('.is-read').length === 1", 20)
        first = js("[...document.querySelectorAll('.book-paragraph')].findIndex(node => node.classList.contains('is-read'))")
        wait(f"[...document.querySelectorAll('.book-paragraph')].findIndex(node => node.classList.contains('is-read')) > {first}", 40)
        js("stopBookVoice.click()")
        print("Reading aloud OK")
    js("bookshelfReader.close()")

    # Exporting opens the system save screen.
    js("exportSnapshot({state: {items: []}})")
    for _ in range(20):
        time.sleep(1)
        if "documentsui" in adb("shell", "dumpsys", "activity", "activities").split("ResumedActivity", 1)[-1][:400]:
            break
    else:
        raise AssertionError("The save screen did not open")
    shot("save")
    print("Backup export OK")
    # The large parts are files inside the app, read when they are first used.
    words = js("""(async () => {
        await Promise.all(['chart.js', 'docx.js', 'mammoth.js', 'jszip.js', 'pinyin.js', 'hanzi-writer.js', 'driver.js', 'mermaid.js', 'peers.js'].map(loadExtra));
        await extraBytes('strokes.packed');
        const canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
        canvas.width = 900; canvas.height = 260;
        pen.fillStyle = '#fff'; pen.fillRect(0, 0, 900, 260);
        pen.fillStyle = '#000'; pen.font = '52px sans-serif';
        pen.fillText('会议改到星期五下午', 30, 90); pen.fillText('Meeting room 12', 30, 190);
        const picture = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        return readPictureWords(new File([picture], 'a.png', { type: 'image/png' }), () => {}).catch(error => 'failed: ' + error);
    })()""")
    print("Words from a picture:", repr(words))
    assert "会议改到星期五下午" in words and "Meeting room 12" in words, words
    assert js("typeof RTCPeerConnection") == "function", "no direct connection for device sync"
    print("Extra parts OK")
