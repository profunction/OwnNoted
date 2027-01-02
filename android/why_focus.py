"""Leave and come back at once, many times, with OwnNoted and with Android's own Settings. Who loses the touches?"""
import re, subprocess, sys, time
OURS = "com.profunction.ownnoted"
APPS = {OURS: OURS + "/.MainActivity", "com.android.settings": "com.android.settings/.Settings"}


def adb(command, seconds=90):
    try:
        return subprocess.run(["adb", "shell", command], capture_output=True, timeout=seconds).stdout.decode(errors="replace")
    except subprocess.TimeoutExpired:
        return ""


def focused():
    text = adb("dumpsys input | grep -A3 -E 'FocusedWindows:'")
    return re.findall(r"name='([^']*)'", text)


def anrs(app):
    return adb("logcat -d -b events | grep am_anr").count(f",{app},")


adb("settings put global hide_error_dialogs 1")
if "540" not in adb("wm size"):
    adb("wm size 540x1200; wm density 210")
print("Android", adb("getprop ro.build.version.sdk").strip(), "navigation mode", adb("settings get secure navigation_mode").strip())
for app, part in APPS.items():
    adb(f"am start -n {part}")
    time.sleep(20)
print("Focus reads as", focused())
end = time.time() + float(sys.argv[1]) * 60
tell, number = {app: dict(tries=0, slow=0, lost=0, anr=0, monkey=0, monkey_anr=0) for app in APPS}, 0
shown = 0
while time.time() < end:
    for app, part in APPS.items():
        score = tell[app]
        adb(f"am start -n {part}")
        time.sleep(3)
        before = anrs(app)
        for turn in range(40):
            adb("logcat -b events -v threadtime -t 1 >/dev/null")
            gap = turn % 8 * 0.1
            adb(f"input swipe 270 1198 270 {600 if turn % 2 else 300} {80 + turn % 5 * 60}; sleep {gap:.1f}; am start -n {part} >/dev/null; sleep 0.2; input keyevent 59 &")
            score["tries"] += 1
            began = time.time()
            while time.time() - began < 20:
                now = focused()
                if any(app in name for name in now): break
                time.sleep(0.5)
            took = time.time() - began
            if took > 4: score["slow"] += 1
            if took >= 20:
                score["lost"] += 1
                print("LOST", app, turn, now, adb("dumpsys window | grep -E 'mCurrentFocus|mFocusedApp'"))
            if took > 4 and shown < 6:
                shown += 1
                print("SLOW", app, turn, round(took, 1), now)
                print(adb("logcat -d -v threadtime -b events,main,system | grep -E 'input_focus|wm_|am_anr|Transition|InputDispatcher|WindowManager' | tail -70 | cut -c1-230"))
                adb(f"am start -n {part}")
        now = anrs(app)
        score["anr"] += max(0, now - before)
        adb("logcat -b all -c")
        for seed in (21,):
            adb(f"am start -n {part}")
            time.sleep(2)
            adb(f"monkey -p {app} -s {seed} --throttle 40 --pct-syskeys 0 --pct-appswitch 3 --pct-rotation 3 --pct-anyevent 0 --ignore-security-exceptions --ignore-timeouts --ignore-crashes 4000", 600)
            score["monkey"] += 1
            time.sleep(5)
            found = anrs(app)
            score["monkey_anr"] += found
            if found:
                log = adb("logcat -d -v threadtime -b events,main,system")
                lines = log.splitlines()
                at = next(i for i, line in enumerate(lines) if "am_anr" in line and f",{app}," in line)
                want = [line[:230] for line in lines[max(0, at - 6000):at + 800] if re.search(r"input_focus|wm_|am_anr|Transition|InputDispatcher|WindowManager|BLASTSync|RecentsView|Reason", line)]
                where = next(i for i, line in enumerate(want) if "am_anr" in line)
                print("ANR IN RANDOM ACTIONS", app, "focus now", focused())
                print("\n".join(want[max(0, where - 90):where + 25]))
            adb("logcat -b all -c")
        print("SO FAR", app, score, flush=True)
print("RESULT", tell)
