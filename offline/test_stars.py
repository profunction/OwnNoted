"""The assistant's stars fill the screen when idle, gather while listening, and cost little."""
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import sync_playwright

# Share of the light that lies outside the ball.
OUTSIDE = """() => { const c = jarvisStarsCopy(), o = jarvisOrb.getBoundingClientRect(), d = c.width / jarvisDialog.clientWidth;
  const x = (o.left + o.width / 2) * d, y = (o.top + o.height / 2) * d, r = o.width / 2 * d, p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let out = 0, all = 0;
  for (let i = 3, n = 0; i < p.length; i += 4, n++) if (p[i] > 90) { all++; if (Math.hypot(n % c.width - x, Math.floor(n / c.width) - y) > r) out++; }
  return out / all; }"""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    shots = os.getenv("READER_SHOTS")
    for motion in ("no-preference", "reduce"):
        page = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True, device_scale_factor=2, reduced_motion=motion).new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
        page.wait_for_function("() => typeof state === 'object' && state")
        page.wait_for_timeout(500)
        moving = page.evaluate("document.getAnimations().filter(entry => entry.playState === 'running').length")
        assert moving == 0, "Something keeps moving while nobody uses the app"
        page.evaluate("window.jarvisStarsCopy = () => document.getElementById('jarvisStars'); openJarvis()")
        page.wait_for_timeout(1500)
        spread = page.evaluate(OUTSIDE)
        if shots: page.screenshot(path=f"{shots}/stars-{motion}-idle.png")
        page.evaluate("jarvisState('listening', '正在听'); jarvisOrb.style.setProperty('--voice', .5)")
        if shots and motion != "reduce":
            page.wait_for_timeout(450)
            page.screenshot(path=f"{shots}/stars-between.png")
        page.wait_for_timeout(3000)
        gathered = page.evaluate(OUTSIDE)
        if shots: page.screenshot(path=f"{shots}/stars-{motion}-listening.png")
        print(motion, "light outside the ball: idle", round(spread, 2), "listening", round(gathered, 2), "stars", page.evaluate("starSky.count()"))
        assert spread > .3 and gathered < .1
        # The orb is still on top and can be tapped; closing stops the drawing.
        assert page.evaluate("(() => { const r = jarvisOrb.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).id; })()") != "jarvisOrb", "The sky must not be pressable"
        page.locator("#jarvisClose").tap()
        page.wait_for_timeout(200)
        still = page.evaluate("new Promise(done => { let n = 0; const real = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (...a) { n++; return real.apply(this, a); }; setTimeout(() => done(n), 500); })")
        assert still == 0, still
        assert not errors, errors
    browser.close()
print("Star sky OK")
