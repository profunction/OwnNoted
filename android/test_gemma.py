"""Download the real 2.5 GB model over mobile data the way a person does, go offline, and ask it questions in Chinese."""
import json
import subprocess
import time

from test_app import APP, adb, js, report, settle, shot, start, wait


def tell(command):
    return subprocess.run(["adb", "shell", command], capture_output=True, timeout=90).stdout.decode(errors="replace")


def stuck(message):
    report()
    print(tell("dumpsys jobscheduler | grep -A40 'com.android.providers.downloads' | head -90"))
    print(tell("dumpsys connectivity | grep -E 'NetworkAgentInfo|Active default' | cut -c1-400 | head"))
    raise AssertionError(message)


settle()
start()
print("Memory:", tell("grep MemTotal /proc/meminfo").strip(), "Free space:", tell("df -h /data | tail -1").strip())
js("jarvisLanguage = 'zh'; openJarvis(); 1")
status = lambda: js("ownNotedAI.status()")
first = status()
print("Model:", first)
assert first["name"] == "Gemma 4 E2B" and first["total"] == 2481831936 and first["state"] == "none", first
press = lambda name: js(f"[...document.querySelectorAll('#jarvisModel button')].find(control => control.textContent === '{name}').click()")
# Without Wi-Fi the ordinary download waits and spends no mobile data.
tell("svc data enable; svc wifi disable")
time.sleep(10)
print("Networks:", tell("dumpsys connectivity | grep 'Active default'").strip())
press("用 Wi-Fi 下载")
time.sleep(20)
held = status()
print("Without Wi-Fi:", held)
assert held["state"] == "waiting" and held["done"] == 0, held
wait("[...document.querySelectorAll('#jarvisModel button')].some(control => control.textContent === '改用手机流量')", 10)
press("改用手机流量")

started = changed = time.time()
last = pictured = 0
while True:
    now = status()
    if now["state"] == "ready":
        break
    if now["state"] in ("failed", "none"):
        stuck(f"Download ended as {now}")
    if now["done"] != last or now["state"] == "checking":
        last, changed = now["done"], time.time()
    if time.time() - changed > 300:
        stuck(f"Nothing arrived for five minutes: {now}")
    if now["state"] == "downloading" and now["done"] > 5e8 and not pictured:
        pictured = 1
        shot("gemma-downloading")
    print(f"{time.time() - started:.0f} s: {now['state']} {now['done'] / 1e9:.2f} GB")
    time.sleep(15)
print(f"Gemma downloaded and checked in {time.time() - started:.0f} s")

tomorrow = "const day = new Date(); day.setDate(day.getDate() + 1);"
js("(() => { " + tomorrow + " return change(data => data.items.push({ id: 'g1', kind: 2, title: '交月结单', body: '', created: 1, folder: '', date: iso(day), time: '09:00', duration: 30, done: '', photos: [], project: '' })); })()")
tell("svc data disable")
time.sleep(5)
print("Online:", js("navigator.onLine"))
assert not js("navigator.onLine")

for question, wanted in (("帮我想三个省钱的方法", ""), ("我明天几点要交什么", "月结单"), ("法国的首都是哪里", "巴黎")):
    asked = time.time()
    js(f"window.answer = 0; askPhoneAI({json.dumps(question)}).then(() => window.answer = 1); 1")
    wait("Boolean(document.querySelector('#jarvisLog .jarvis-reply:last-of-type')?.textContent)", 240)
    begun = time.time() - asked
    wait("jarvisOrb.dataset.state !== 'thinking'", 240)
    answer = js("[...document.querySelectorAll('#jarvisLog .jarvis-reply')].at(-1).textContent")
    print(f"Question: {question}\nWords after {begun:.0f} s, finished after {time.time() - asked:.0f} s\nAnswer: {answer}")
    if len(answer) < 2 or wanted not in answer or "没有回答成功" in answer or "内存不够" in answer:
        stuck(f"Bad answer: {answer}")
    print(tell("dumpsys meminfo " + APP + ":ai | grep -E 'TOTAL (PSS|RSS)' | head -1").strip())
    shot("gemma-answer")
    js("window.speechSynthesis?.cancel(); jarvisRun++; jarvisState('idle', ''); jarvisLog.replaceChildren(); 1")
print("Real Gemma offline OK")
