"""Download the offline speech model on the emulator and let it hear a recorded sentence."""
import time

from test_app import APP, adb, js, report, start, wait

adb("shell", "pm", "grant", APP, "android.permission.RECORD_AUDIO")
start()
wait("typeof state === 'object' && Boolean(state)", 60)
print("Ear:", js("JSON.stringify(ownNotedEar.status())"))
assert js("ownNotedEar.download(true)") == ""
for _ in range(100):
    status = js("JSON.stringify(ownNotedEar.status())")
    if '"ready"' in status:
        break
    assert '"failed"' not in status, status
    time.sleep(3)
else:
    report()
    raise AssertionError(f"The speech model did not arrive: {status}")

adb("push", "android/speech.pcm", "/data/local/tmp/speech.pcm")
adb("shell", f"cat /data/local/tmp/speech.pcm | run-as {APP} sh -c 'mkdir -p files && cat > files/speech.pcm'")
print(adb("shell", f"run-as {APP} ls -l files/speech.pcm").strip())
started = time.time()
js("jarvisLanguage = 'zh'; openJarvis(true); 1")
try:
    wait("state.items.some(item => item.kind === 2 && item.time === '15:00' && item.title.includes('客户开会'))", 60)
except BaseException:
    report()
    print("Heard:", js("[jarvisStatus.textContent, jarvisLog.innerText].join(' | ')"))
    raise
print(f"Heard, understood and saved after {time.time() - started:.0f} s: {js('document.querySelector(`.jarvis-heard`).textContent')}")
# Silence keeps the switch on, and pressing it stops the microphone.
wait("jarvisOrb.dataset.state === 'listening'", 40)
time.sleep(12)
assert js("voiceOn && jarvisOrb.dataset.state === 'listening'") is True
js("jarvisMic.click(); jarvisDialog.close(); 1")
assert "FATAL" not in adb("logcat", "-d", "-s", "AndroidRuntime:E")
print("Offline speech OK")
# The later tests use the phone's own service again.
js("ownNotedEar.delete(); 1")
wait("ownNotedEar.status().state === 'none'", 20)
