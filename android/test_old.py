"""An old Android with an outdated WebView gets an explanation, not a blank screen or a crash."""
import subprocess
import time

subprocess.run(["adb", "shell", "am", "start", "-W", "-n", "com.profunction.ownnoted/.MainActivity"], check=True)
for _ in range(20):
    time.sleep(2)
    subprocess.run(["adb", "shell", "uiautomator", "dump", "/sdcard/screen.xml"], capture_output=True)
    screen = subprocess.run(["adb", "shell", "cat", "/sdcard/screen.xml"], capture_output=True).stdout.decode()
    if "Android System WebView" in screen:
        break
else:
    raise AssertionError("No explanation on screen: " + screen[-1500:])
open("old.png", "wb").write(subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, check=True).stdout)
print("Old WebView explanation OK")
