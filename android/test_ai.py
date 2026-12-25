"""Download a small offline AI model on the emulator, ask it a question, and lose its process."""
import subprocess
import time

from test_app import APP, adb, js, report, start, wait

js_state = "ownNotedAI.status().state"


def ask(question, seconds):
    js(f"window.answer = null; ownNotedAI.ask('You are a helpful assistant.', [], '{question}', text => window.part = text)"
       ".then(text => window.answer = 'OK ' + text, error => window.answer = 'NO ' + error.message); 1")
    wait("Boolean(window.answer)", seconds)
    return js("window.answer")


subprocess.run(["adb", "logcat", "-c"], timeout=60)
start()
print("Model:", js("JSON.stringify(ownNotedAI.status())"))
assert js(js_state) == "none"
assert ask("Hello", 20) == "NO missing"
assert js("ownNotedAI.download()") == ""
for _ in range(120):
    state = js("JSON.stringify(ownNotedAI.status())")
    if '"ready"' in state:
        break
    assert '"failed"' not in state, state
    time.sleep(4)
else:
    report()
    raise AssertionError(f"The model did not arrive: {state}")
print("Model downloaded and checked")

started = time.time()
answer = ask("What is the capital of France? Answer in one word.", 150)
print(f"First answer after {time.time() - started:.0f} s: {answer}")
if "Paris" not in answer:
    report()
    raise AssertionError(answer)

# The page and the notes stay when Android ends the AI, and the next question starts it again.
page = adb("shell", "pidof", APP).strip()
js("window.answer = null; ownNotedAI.ask('You tell long stories.', [], 'Tell me a very long story.', () => {})"
   ".then(() => window.answer = 'finished', error => window.answer = error.message); 1")
time.sleep(4)
model = adb("shell", "pidof", f"{APP}:ai").strip()
adb("shell", "run-as", APP, "kill", "-9", model)
wait("Boolean(window.answer)", 60)
assert js("window.answer") == "memory", js("window.answer")
assert adb("shell", "pidof", APP).strip() == page
assert "Paris" in ask("What is the capital of France? Answer in one word.", 150)
print("The notebook survives losing the AI OK")

js("ownNotedAI.ask('You tell long stories.', [], 'Tell me a very long story.', () => {}).catch(error => window.answer = error.message); window.answer = null; 1")
time.sleep(3)
js("ownNotedAI.stop()")
wait("window.answer === 'stopped'", 20)
js("ownNotedAI.delete()")
wait(f"{js_state} === 'none'", 20)
print("Offline AI OK")
