"""Download the offline speech model on the emulator and let it hear a recorded sentence."""
import time

from test_app import APP, adb, js, report, start, wait

adb("shell", "pm", "grant", APP, "android.permission.RECORD_AUDIO")
# The question about notices would cover the app and pause the meeting.
adb("shell", "pm", "grant", APP, "android.permission.POST_NOTIFICATIONS")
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

# Talking while an answer is read aloud stops it.
adb("shell", f"cat /data/local/tmp/speech.pcm | run-as {APP} sh -c 'cat > files/speech.pcm'")
js("change(data => { data.items = []; }).then(() => { openJarvis(); voiceSwitch(true); answerJarvis('这是一个很长的回答。'.repeat(20)); }); 1")
try:
    wait("state.items.some(item => item.kind === 2 && item.time === '15:00')", 40)
except BaseException:
    report()
    print("Over:", js("[jarvisOrb.dataset.state, jarvisStatus.textContent, jarvisLog.innerText].join(' | ')"))
    raise
print("Talking over an answer OK")
js("jarvisDialog.close(); 1")

# A meeting is written down until it is finished, also when the app is left in between.
adb("shell", f"cat /data/local/tmp/speech.pcm | run-as {APP} sh -c 'cat > files/speech.pcm'")
js("startMeetingRecord(''); 1")
try:
    wait("meetingSession?.lines.some(line => line.includes('客户'))", 60)
    adb("shell", "input", "keyevent", "3")
    time.sleep(3)
    adb("shell", "am", "start", "-n", f"{APP}/.MainActivity")
    wait("meetingBar.textContent.includes('让 OwnNoted 开着')", 30)
    js("finishMeetingAudio(meetingSession); 1")
    wait("meetingSession.phase === 'done' && state.items.some(item => item.recordingOf && item.body.includes('客户'))", 60)
except BaseException:
    report()
    print("Meeting:", js("JSON.stringify([meetingSession?.phase, meetingSession?.status, meetingSession?.lines])"))
    raise
print("Meeting OK:", js("state.items.find(item => item.recordingOf).body"))
assert "FATAL" not in adb("logcat", "-d", "-s", "AndroidRuntime:E")
# The later tests use the phone's own service again.
js("ownNotedEar.delete(); 1")
wait("ownNotedEar.status().state === 'none'", 20)
