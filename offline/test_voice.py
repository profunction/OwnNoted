import os
from pathlib import Path
import in_chinese
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'))
    page=browser.new_page()
    page.on('pageerror',lambda e:print(str(e)[:300],flush=True))
    page.on('console',lambda m:print(m.text[:240],flush=True))
    if 'TEST_URL' not in os.environ:page.context.set_offline(True)
    page.goto(os.environ.get('TEST_URL',Path('dist/OwnNoted-Voice.html').resolve().as_uri()))
    page.locator('.voice input').nth(1).set_input_files('.mac/sherpa-onnx-whisper-base/test_wavs/0.wav',timeout=5000)
    for i in range(240):
        page.wait_for_timeout(500)
        s=page.locator('.voice small').nth(1).text_content()
        if s and '本机转写' not in s:break
    print(s,flush=True)
    result=page.input_value('#draft')
    print(result,flush=True)
    assert 'yellow lamps' in result.lower()
    browser.close()
