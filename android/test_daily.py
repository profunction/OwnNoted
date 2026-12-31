"""Backups to a phone folder, sharing from another app, the Home Screen widget and the app lock, through the phone's own screens."""
import json
import re
import subprocess
import time

from test_app import APP, adb, js, report, shot, start, wait


def screen():
    for _ in range(4):
        result = subprocess.run(["adb", "exec-out", "uiautomator", "dump", "/dev/tty"], capture_output=True, timeout=90)
        text = result.stdout.decode(errors="replace")
        if "<hierarchy" in text:
            return text
        time.sleep(1)
    return ""


def tap(words, seconds=40):
    """Tap what shows these words, or carries them as its description."""
    for _ in range(seconds // 2):
        for node in re.findall(r"<node [^>]*>", seen := screen()):
            if re.search(rf'(?:text|content-desc)="(?:{words})"', node, re.I):
                left, top, right, bottom = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', node).groups())
                adb("shell", "input", "tap", str((left + right) // 2), str((top + bottom) // 2))
                return
        time.sleep(1)
    print(re.findall(r'(?:text|content-desc)="([^"]+)"', seen))
    report()
    raise AssertionError(f"Not on the screen: {words}")


def until(check, what, seconds=40):
    for _ in range(seconds):
        if check():
            return
        time.sleep(1)
    print(re.findall(r'(?:text|content-desc)="([^"]+)"', screen()))
    report()
    raise AssertionError(what)


adb("shell", "pm", "grant", APP, "android.permission.POST_NOTIFICATIONS")
start()
js("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()); 1")

# A folder chosen on the system screen gets a complete copy.
adb("shell", "mkdir", "-p", "/sdcard/Documents")
adb("shell", "touch", "/sdcard/Documents/OwnNoted-mine.json")
js("window.chosen = null; window.alert = () => {}; chooseBackupFolder().then(saved => { window.chosen = saved; }); 1")
tap("use this folder")
tap("allow")
wait("window.chosen !== null", 60)
print("Chosen:", js("JSON.stringify([window.chosen, ownNotedFolder.folder(), state.rev, workspacePreference('OwnNoted.backupFailed', '-')])"))
if not js("chosen"):
    report()
    raise AssertionError("The first backup failed")
assert js("ownNotedFolder.folder()") == "Documents", js("ownNotedFolder.folder()")
for _ in range(2):
    time.sleep(1.1)
    assert js("backupToFolder(true)") is True
files = adb("shell", "ls", "/sdcard/Documents").split()
copies = [name for name in files if name.startswith("OwnNoted-auto-")]
print("Files:", files)
assert len(copies) == 1 and "OwnNoted-mine.json" in files, files
assert "items" in json.dumps(json.loads(adb("shell", "cat", f"/sdcard/Documents/{copies[0]}")))
print("Folder backup OK")

# Text and a picture from another app.
adb("shell", "am", "start", "-n", f"{APP}/.MainActivity", "-a", "android.intent.action.SEND", "-t", "text/plain", "--es", "android.intent.extra.TEXT", "shared-from-elsewhere")
wait("libraryDialog.open && document.querySelector('#libraryDialog textarea')?.value === 'shared-from-elsewhere'", 40)
js("[...document.querySelectorAll('#libraryDialog button')].find(control => control.textContent === tr('加入待办')).click(); 1")
wait("state.items.some(item => item.title === 'shared-from-elsewhere' && item.kind === 1)", 30)
adb("push", "android/shared.png", "/sdcard/Pictures/shared.png")
adb("shell", "am", "broadcast", "-a", "android.intent.action.MEDIA_SCANNER_SCAN_FILE", "-d", "file:///sdcard/Pictures/shared.png")
rows = ""
for _ in range(20):
    rows = adb("shell", "content", "query", "--uri", "content://media/external/images/media", "--projection", "_id:_display_name")
    if "shared.png" in rows:
        break
    time.sleep(1)
number = re.search(r"_id=(\d+), _display_name=shared.png", rows)
if number:
    adb("shell", "am", "start", "-n", f"{APP}/.MainActivity", "-a", "android.intent.action.SEND", "-t", "image/png", "--grant-read-uri-permission",
        "-d", f"content://media/external/images/media/{number[1]}", "--eu", "android.intent.extra.STREAM", f"content://media/external/images/media/{number[1]}")
    wait("libraryDialog.open && document.querySelectorAll('#libraryDialog .gallery img').length === 1", 40)
    js("[...document.querySelectorAll('#libraryDialog button')].find(control => control.textContent === tr('存成笔记')).click(); 1")
    wait("state.items.some(item => item.kind === 0 && item.photos?.length === 1)", 30)
    print("Shared picture OK")
else:
    print("The shared picture was NOT tested:", rows[:300])
print("Sharing OK")

# Today's entries on the Home Screen.
# The widget leaves out what is over, so this one lasts all day, and there is one for tomorrow in case midnight passes meanwhile.
js("""change(data => { for (const date of [iso(), addDays(iso(), 1)]) data.items.unshift({ id: 'widget' + date, kind: 2, title: 'Widget-check', body: '', date, time: '00:00', duration: 1439, created: 1, done: '', photos: [], project: '' }); })""")
if js("ownNotedPinWidget()"):
    tap("add to home screen|add automatically|add")
    time.sleep(2)
    adb("shell", "input", "keyevent", "3")
    until(lambda: "Widget-check" in screen(), "The widget does not show the entry")
    shot("widget")
    js("change(data => { data.items = data.items.filter(item => item.title !== 'Widget-check'); })")
    until(lambda: "Widget-check" not in screen(), "The widget still shows a removed entry")
    print("Widget OK")
else:
    print("This Home Screen cannot place widgets; NOT tested")

# The lock: on with the PIN, asked again at the next start, off with the PIN.
def enter_pin():
    until(lambda: re.search(r"PIN|passcode|password", screen()), "The phone did not ask for its PIN")
    time.sleep(1)
    adb("shell", "input", "text", "1234")
    adb("shell", "input", "keyevent", "66")


adb("shell", "locksettings", "set-pin", "1234")
# Today's rates over the real network, and the spending page.
# Android 15 and later give no network to an app behind the Home Screen.
adb("shell", "am", "start", "-n", f"{APP}/.MainActivity")
wait("typeof state === 'object' && Boolean(state) && !document.hidden", 60)
js("window.rateTrouble = []; const warned = console.warn; console.warn = (...words) => { rateTrouble.push(words.join(' ')); warned(...words); }; 1")
js("window.rated = null; fetchRates(true).then(done => { rated = [done, ratesNow.date, rateBetween('USD', 'MYR')]; }); 1")
wait("window.rated !== null", 60)
rated = js("rated")
assert rated[0] is True and 2 < rated[2] < 8, (rated, js("[document.hidden, navigator.onLine, rateTrouble]"))
js("openExpenses(); 1")
wait("document.querySelector('#moneyPage .money-bar') && innerWidth >= document.documentElement.scrollWidth", 10)
print("Rates and spending page OK:", rated)

# A book from the longer list, over the real network, kept on the phone and taken off again.
js("window.fetched = null; { const book = moreBooks.find(entry => entry.id === '1022'); morePages(book).then(pages => { fetched = [pages.length, /walking|saunter/i.test(pages.join(' ')), savedMore.has(moreKey(book))]; }, error => { fetched = [String(error)]; }); } 1")
wait("window.fetched !== null", 95)
print("Book:", js("fetched"))
assert js("fetched[0] > 5 && fetched[1] && fetched[2]")
js("inMyBooks('readwrite', (_, pages) => pages.delete('more-1022')); 1")

# Publishing a short video: the phone's own picker opens, and leaving it is answered.
js("window.sent = null; ownNotedShareVideo('words').then(done => { sent = done; }); 1")
until(lambda: "documentsui" in adb("shell", "dumpsys", "activity", "activities").split("ResumedActivity", 1)[-1][:400], "The video picker did not open")
# A Back that comes before the picker has drawn itself is lost.
for _ in range(6):
    time.sleep(3)
    adb("shell", "input", "keyevent", "4")
    time.sleep(1)
    if "documentsui" not in adb("shell", "dumpsys", "activity", "activities").split("ResumedActivity", 1)[-1][:400]:
        break
wait("window.sent === false", 20)
print("Video picker OK")

# Posting to social media: nothing is connected, nothing but Postiz can be asked, and the phone answers each time.
js("window.social = null; ownNotedSocial.address().then(async address => { const told = [address]; for (const ask of [() => ownNotedSocial.call('GET', '/user'), () => ownNotedSocial.connect('http://example.com/public/v1', 'none')]) told.push(await ask().then(() => 'open', () => 'refused')); social = told; }); 1")
wait("window.social !== null", 20)
assert js("social") == ["", "refused", "refused"], js("social")
print("Social media OK")

# The map: the phone's own position after permission was given, and the streets of the real map.
adb("shell", "pm", "grant", APP, "android.permission.ACCESS_FINE_LOCATION")
adb("shell", "pm", "grant", APP, "android.permission.ACCESS_COARSE_LOCATION")
adb("shell", "settings", "put", "secure", "location_mode", "3")
wait("typeof state === 'object' && Boolean(state) && !document.hidden", 60)
js("mapUsed = true; openMap(); 1")
wait("mapShown && mapShown.map && mapShown.map.isStyleLoaded()", 90)
adb("emu", "geo", "fix", "101.7119", "3.1577")
js("window.stood = null; whereAmI().then(place => { stood = [place.lat, place.lon]; }, problem => { stood = problem.message; }); 1")
for _ in range(12):
    adb("emu", "geo", "fix", "101.7119", "3.1577")
    time.sleep(2)
    if js("window.stood"): break
print("Position:", js("window.stood"))
assert isinstance(js("window.stood"), list) and abs(js("window.stood")[1] - 101.7119) < .01
shot("map")
js("show(0); 1")
print("Map OK")

# The screen turns with a button, stays that way, and turns back.
js("OwnNotedAndroid.turn(true); 1")
wait("innerWidth > innerHeight && OwnNotedAndroid.sideways()", 30)
js("show(10); openPhoneMenu(); 1")
wait("document.querySelector('.phone-turn').getBoundingClientRect().bottom < innerHeight", 10)
shot("sideways")
js("document.querySelector('.phone-turn').click(); phoneMenu.close(); 1")
wait("innerHeight > innerWidth && !OwnNotedAndroid.sideways()", 30)
print("Turning OK")

# A receipt: the phone's own camera opens (or the file window without one), and leaving it is answered.
front = lambda: adb("shell", "dumpsys", "activity", "activities").split("ResumedActivity", 1)[-1][:400]
js("window.photo = null; chooseFile('image/jpeg', file => { photo = file.size; }, true); 1")
until(lambda: "camera" in front().lower() or "documentsui" in front(), "Neither the camera nor the file window opened")
print("Receipt photo opens:", front().split("u0 ", 1)[-1][:60])
for _ in range(6):
    time.sleep(3)
    adb("shell", "input", "keyevent", "4")
    time.sleep(1)
    if "com.profunction.ownnoted" in front(): break
assert js("[photo, typeof state]") == [None, "object"]
print("Receipt photo OK")

# A note as PDF: Android's own print screen opens with it, and leaving it goes back to the note.
js("document.body.insertAdjacentHTML('beforeend', '<p id=printPage>PDF</p>'); window.sent = null; ownNotedPrint('PDF').then(() => { sent = true; }, error => { sent = error.message; }); 1")
wait("window.sent !== null", 30)
assert js("sent") is True, js("sent")
until(lambda: "printspooler" in front(), "The print screen did not open")
print("PDF screen opens:", front().split("u0 ", 1)[-1][:60])
for _ in range(4):
    adb("shell", "input", "keyevent", "4")
    time.sleep(2)
    if "com.profunction.ownnoted" in front(): break
assert js("typeof state") == "object"
js("document.querySelector('#printPage').remove(); 1")
print("PDF OK")

try:
    start()
    js("window.passed = null; ownNotedLock.set(true).then(() => { passed = true; }, error => { passed = error.message; }); 1")
    enter_pin()
    wait("window.passed === true", 30)
    adb("shell", "am", "force-stop", APP)
    adb("shell", "am", "start", "-n", f"{APP}/.MainActivity", "-a", "android.intent.action.SEND", "-t", "text/plain", "--es", "android.intent.extra.TEXT", "kept-while-locked")
    until(lambda: re.search(r"PIN|passcode|password", screen()), "The start was not locked")
    wait("typeof state === 'object' && Boolean(state)", 60)
    assert js("document.visibilityState !== 'x' && !document.querySelector('#libraryDialog')?.open") is True, ("content was shown behind the lock", js("[ownNotedLock.on(), document.querySelector('#libraryDialogBody').innerText.slice(0, 80)]"))
    # Refusing leaves the cover, and its button asks again.
    # The first Back may only close the keyboard.
    for _ in range(4):
        focus = [line for line in adb("shell", "dumpsys", "window").splitlines() if "mCurrentFocus" in line]
        if any("MainActivity" in line for line in focus):
            break
        adb("shell", "input", "keyevent", "4")
        time.sleep(2)
    tap("Unlock / 解锁")
    enter_pin()
    wait("document.querySelector('#libraryDialog textarea')?.value === 'kept-while-locked'", 40)
    assert "Unlock / 解锁" not in screen()
    js("window.passed = null; ownNotedLock.set(false).then(() => { passed = true; }, error => { passed = error.message; }); 1")
    enter_pin()
    wait("window.passed === true", 30)
finally:
    adb("shell", "locksettings", "clear", "--old", "1234")
assert js("ownNotedLock.on()") is False
print("App lock OK")
js("libraryDialog.close(); 1")
