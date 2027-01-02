"""Try hard to crash the installed app. Any crash, freeze or page error fails the run."""
import re
import subprocess
import time

APP = "com.profunction.ownnoted"
FAULTS = re.compile(rf"FATAL EXCEPTION|ANR in {APP}|Fatal signal|CONSOLE.*Uncaught")


def adb(*args, check=True):
    return subprocess.run(["adb", *args], check=check, capture_output=True, timeout=90).stdout.decode(errors="replace")


def faults():
    pids = {}
    found = []
    for line in adb("logcat", "-d", "-v", "threadtime").splitlines():
        started = re.search(rf"Start proc (\d+):{re.escape(APP)}/", line)
        if started:
            pids[started[1]] = True
        if FAULTS.search(line):
            parts = line.split()
            if f"ANR in {APP}" in line or (len(parts) > 2 and parts[2] in pids):
                found.append(line)
    return found


def tell():
    # Who left, who came back, and which window the touches went to.
    print(adb("shell", "dumpsys window | grep -E 'mCurrentFocus|mFocusedApp|mFocusedWindow|NO_FOCUS|mAppTransitionState' | head -12", check=False), flush=True)
    events = adb("logcat", "-d", "-b", "events", "-v", "threadtime", check=False)
    print("\n".join(line[:220] for line in events.splitlines() if re.search(r"wm_(set_resumed|on_|task_to|task_moved|pause|resume|restart|stop|new_intent|create|finish|focused)|input_focus|am_anr", line))[-9000:], flush=True)


def check(name):
    time.sleep(3)
    log = adb("logcat", "-d", "-v", "threadtime")
    found = faults()
    if found:
        open("crash-log.txt", "w").write(log)
        try:
            from test_app import js
            print("Page shown:", js("JSON.stringify({ view, open: [...document.querySelectorAll('dialog[open]')].map(d => d.id), title: document.querySelector('dialog[open] h2')?.textContent, height: document.documentElement.scrollHeight, size: [innerWidth, innerHeight], elements: document.getElementsByTagName('*').length, note: notebookItem(notebookSelection)?.title })", 20), flush=True)
        except BaseException as error:  # noqa: BLE001 - the real fault is reported below
            print("Page did not answer:", type(error).__name__, flush=True)
        tell()
        # Why Android thought that the app had stopped, and how busy the whole phone was.
        detail = adb("shell", "dumpsys", "activity", "lastanr", check=False)
        print("\n".join(detail.splitlines()[:45]), flush=True)
        stacks = adb("shell", "cat /data/anr/$(ls -t /data/anr | head -1) 2>/dev/null | grep -A32 '\"main\" prio' | head -80", check=False)
        print(stacks, flush=True)
        print(adb("shell", "top -b -n 1 -m 12 | tail -14", check=False), flush=True)
        print("\n".join(line[:200] for line in log.splitlines() if "ActivityManager" in line and re.search(r"CPU usage|Load:|% \d+/", line))[:4000], flush=True)
        around = [line for line in log.splitlines() if any(line.split()[2:3] == bad.split()[2:3] for bad in found)]
        raise AssertionError(f"{name}: " + "\n".join(found[:10]) + "\n" + "\n".join(around[-60:]))
    print(name, "OK", flush=True)


def start(*extra):
    # Without -W: that option waits forever when the screen is left again at once.
    command = ["adb", "shell", "am", "start", "-n", f"{APP}/.MainActivity", *extra]
    first = subprocess.run(command, capture_output=True, timeout=90)
    if first.returncode:
        # Android itself refused. Its reason is written down, and it is asked once more; a fault of the app still shows in check().
        print("Android did not open it:", (first.stdout + first.stderr).decode(errors="replace").strip()[:600], flush=True)
        time.sleep(10)
        adb(*command[1:])


def monkey(events, seed, again=False):
    # Random taps, swipes, typing and rotation inside the app.
    result = subprocess.run(["adb", "shell", "monkey", "-p", APP, "-s", str(seed), "--throttle", "40",
                             "--pct-syskeys", "0", "--pct-appswitch", "3", "--pct-rotation", "3", "--pct-anyevent", "0",
                             "--ignore-security-exceptions", str(events)], capture_output=True, timeout=600)
    output = result.stdout.decode(errors="replace")
    assert "CRASH" not in output and "NOT RESPONDING" not in output, output[-3000:]
    # Android's tool sometimes stops by itself, for example when the emulator cannot turn the screen.
    if "Events injected" not in output:
        check(f"The random input tool stopped early in round {seed}, app")
        assert not again, output[-3000:]
        start()
        monkey(events, seed, True)


adb("logcat", "-G", "16M", check=False)
adb("logcat", "-c", check=False)
level = int(adb("shell", "getprop", "ro.build.version.sdk"))
# Start from a fresh process, so that its number is in the log.
adb("shell", "am", "force-stop", APP)
start()
time.sleep(6)
if level < 34:
    monkey(1000, 1)
    check("Random input on an old phone")
    raise SystemExit

from test_app import js, shot, wait  # noqa: E402

wait("typeof state === 'object' && Boolean(state)", 60)
adb("shell", "pm", "grant", APP, "android.permission.POST_NOTIFICATIONS")

# Jarvis: a typed request, then the microphone with and without permission.
js("openJarvis(); handleJarvis('后天下午三点跟客户开会').then(() => 1)")
wait("state.items.some(item => item.title === '跟客户开会' && item.time === '15:00')", 30)
adb("shell", "pm", "grant", APP, "android.permission.RECORD_AUDIO")
js("openJarvis(true)")
time.sleep(4)
shot("jarvis")
for _ in range(15):
    js("listenJarvis(); listenJarvis(); ownNotedStopListening()")
js("window.rounds = 0; const listenOnce = window.ownNotedListen; window.ownNotedListen = (...all) => { window.rounds++; return listenOnce(...all); }; listenJarvis(); 1")
wait("window.rounds >= 3", 90)
print("Microphone result:", js("jarvisStatus.textContent"))
assert js("voiceOn") is True, "The voice switch turned itself off"
adb("shell", "input", "keyevent", "3")
time.sleep(3)
start()
wait("jarvisOrb.dataset.state === 'listening'", 30)
js("jarvisMic.click(); 1")
assert js("voiceOn") is False and js("jarvisOrb.dataset.state") == "idle"
js("jarvisDialog.close()")
check("Jarvis")

# A scheduled entry rings while the app is closed.
js("""(() => { const at = new Date(Date.now() + 80000);
  return change(data => data.items.unshift({id: 'ring', kind: 2, title: 'Ring now', body: '', created: Date.now(), folder: '',
    date: iso(at), time: String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0'), duration: 5})); })()""")
time.sleep(2)
adb("shell", "input", "keyevent", "3")
adb("shell", "am", "kill", APP)
for _ in range(100):
    time.sleep(1)
    if "Ring now" in adb("shell", "dumpsys", "notification", "--noredact"):
        break
else:
    raise AssertionError("The reminder did not appear")
check("Reminder while closed")

# Refusing a permission is an answer, not a crash. Revoking one restarts the process.
adb("shell", "pm", "revoke", APP, "android.permission.RECORD_AUDIO")
start()
wait("typeof state === 'object' && Boolean(state)", 60)
js("openJarvis(true)")
time.sleep(3)
adb("shell", "input", "keyevent", "4")
wait("jarvisOrb.dataset.state !== 'listening'", 45)
js("jarvisDialog.open && jarvisDialog.close(); 1")
check("Refused microphone")

# Odd launches, and leaving and returning quickly.
for _ in range(12):
    start("-a", f"{APP}.JARVIS")
    adb("shell", "input", "keyevent", "3")
    start("-a", "android.intent.action.ASSIST")
    adb("shell", "input", "keyevent", "4")
start()
wait("typeof state === 'object' && Boolean(state) && innerWidth > 0", 60)
check("Leaving and returning")

# The app is left, by Back or for a window that picks a file, and at the same moment it is opened again.
# Whichever comes last wins, but the program in front must always get the touches.
# A phone can have a second screen, with a pair of lines of its own. The screen with OwnNoted in front is the one that counts.
def gets_touches(windows):
    pairs, focus = [], None
    for word, value in re.findall(r"(mCurrentFocus|mFocusedApp)=(.*)", windows):
        name = re.search(r"([\w.]+)/", value)
        if word == "mCurrentFocus": focus = name and name[1]
        elif name: pairs.append((focus, name[1]))
    own = [pair for pair in pairs if pair[1] == APP]
    return all(focus == front for focus, front in own) if own else any(focus == front for focus, front in pairs)


def in_front(name):
    for _ in range(40):
        windows = adb("shell", "dumpsys", "window")
        if gets_touches(windows): return
        time.sleep(0.25)
    try:
        check(name)
    finally:
        tell()
    raise AssertionError(f"{name}: nothing has the touches")


for number in range(32):
    # The Back of the round before may still be on its way and win over this start. Then the person opens the app once more, and that must work.
    for again in range(3):
        start()
        shown = [time.sleep(0.5) or js("document.visibilityState") for _ in range(8)]
        if shown[-1] == "visible": break
    else:
        raise AssertionError(f"Opened three times and still not in front: {shown}")
    picker = number % 2
    js("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()); layout = 'month'; show(0); 1")
    if picker: js("ownNotedShareVideo('words').catch(() => 0); 1")
    adb("shell", f"{'true' if picker else 'input keyevent 4'} & sleep {number // 2 % 8 * 0.15:.2f}; am start -n {APP}/.MainActivity >/dev/null; wait")
    in_front(f"{'A file window' if picker else 'Back'} and at once in again, round {number}")
start()
time.sleep(2)
check("Left and at once in again")

# Android closes the screen as soon as it is left.
adb("shell", "settings", "put", "global", "always_finish_activities", "1")
for _ in range(8):
    start()
    time.sleep(0.6)
    adb("shell", "input", "keyevent", "3")
adb("shell", "settings", "put", "global", "always_finish_activities", "0")
adb("shell", "am", "force-stop", APP)
start()
wait("typeof state === 'object' && Boolean(state)", 60)
check("Screen reclaimed by Android")

# Losing the page process must bring the page back with its notes. After three losses in a minute the app asks first.
adb("root")
time.sleep(4)
adb("wait-for-device")


def lose_page():
    renderer = [line.split()[1] for line in adb("shell", "ps", "-A").splitlines() if "sandboxed_process" in line]
    assert renderer, "No page process found"
    for number in renderer:
        adb("shell", "kill", "-9", number, check=False)
    time.sleep(5)


def tap_reopen():
    for _ in range(15):
        adb("shell", "uiautomator", "dump", "/sdcard/screen.xml", check=False)
        found = re.search(r'text="[^"]*Reopen[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', adb("shell", "cat", "/sdcard/screen.xml", check=False), re.I)
        if found:
            left, top, right, bottom = map(int, found.groups())
            adb("shell", "input", "tap", str((left + right) // 2), str((top + bottom) // 2))
            return
        time.sleep(1)
    shot("no-reopen")
    raise AssertionError("The app did not offer to reopen the page")


for loss in (1, 2, 3):
    lose_page()
    if loss == 3:
        tap_reopen()
        time.sleep(3)
    wait("typeof state === 'object' && Boolean(state)", 60)
    assert js("state.items.some(item => item.id === 'ring')")
    print("Page came back after loss", loss, flush=True)
check("Lost page process")

# Large notebook.
js("""change(data => { for (let i = 0; i < 3000; i++) data.items.push({id: 'many' + i, kind: i % 4 === 2 ? 2 : i % 2, title: 'Entry ' + i,
  body: 'text '.repeat(40), created: Date.now() - i * 60000, folder: '', date: i % 4 === 2 ? iso(new Date(Date.now() + (i % 200) * 864e5)) : '',
  time: i % 4 === 2 ? '08:00' : '', duration: 30}); })""", 90)
for view in (0, 1, 2, 3, 5, 6, 7, 8, 9, 11, 10):
    js(f"document.querySelector('dialog[open]')?.close(); show({view}); 1")
    time.sleep(0.7)
assert js("state.items.length") > 3000
check("3000 entries")

# These emulators draw every pixel without a graphics chip, and Android 15 and 16 use the slowest way of all: the whole
# system then waits seconds for one picture. Half the pixels in each direction, with the same layout, keeps the test
# about the app. Android 14 still draws the full size.
if int(adb("shell", "getprop", "ro.build.version.sdk")) > 34:
    before = js("[innerWidth, innerHeight].join('x')")
    adb("shell", "wm", "size", "540x1200")
    adb("shell", "wm", "density", "210")
    time.sleep(5)
    start()
    wait("typeof state === 'object' && Boolean(state)", 90)
    print("Smaller picture:", before, "->", js("[innerWidth, innerHeight, devicePixelRatio].join('x')"))

for seed in (7, 21, 404, 1999):
    start()
    monkey(4000, seed)
    check(f"4000 random actions, round {seed}")
adb("shell", "am", "force-stop", APP)
start()
wait("typeof state === 'object' && Boolean(state)", 90)
print("Still opens afterwards, entries:", js("state.items.length"))
check("Final")
