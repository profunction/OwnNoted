"""Two devices with a small local relay: first join, changes both ways, deletion, pictures, and a text changed on both sides.
Needs `pip install websockets`."""
import asyncio
import json
import os
import re
import tempfile
import threading
from pathlib import Path

import in_chinese
from playwright.sync_api import expect, sync_playwright
from websockets.asyncio.server import serve

subscriptions = {}


async def relay(socket):
    # The few Nostr messages that Trystero needs.
    mine = subscriptions.setdefault(socket, {})
    try:
        async for message in socket:
            kind, *rest = json.loads(message)
            if kind == "REQ":
                mine[rest[0]] = rest[1:]
                await socket.send(json.dumps(["EOSE", rest[0]]))
            elif kind == "CLOSE":
                mine.pop(rest[0], None)
            elif kind == "EVENT":
                event = rest[0]
                await socket.send(json.dumps(["OK", event["id"], True, ""]))
                for other, wanted in list(subscriptions.items()):
                    for name, filters in list(wanted.items()):
                        if any(event["kind"] in f.get("kinds", [event["kind"]]) and all(
                                any(tag[0] == key[1:] and tag[1] in values for tag in event["tags"])
                                for key, values in f.items() if key[0] == "#") for f in filters):
                            await other.send(json.dumps(["EVENT", name, event]))
    except Exception:
        pass
    finally:
        subscriptions.pop(socket, None)


started = threading.Event()
address = []


async def run():
    async with serve(relay, "127.0.0.1", 0, max_size=None) as server:
        address.append(f"ws://127.0.0.1:{server.sockets[0].getsockname()[1]}")
        started.set()
        await asyncio.Future()


threading.Thread(target=lambda: asyncio.run(run()), daemon=True).start()
assert started.wait(10)
html = Path("dist/OwnNoted.html").read_text()
relays = re.search(r"const peerRelays = \[(.*?)\]", html)[1]
html = html.replace(relays, f'"{address[0]}"').replace(relays.replace('"', "").replace(",", ""), address[0])
copy = Path(tempfile.mkdtemp()) / "OwnNoted.html"
copy.write_text(html)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    errors, pages = [], []
    for name in ("phone", "computer"):
        page = browser.new_context(viewport={"width": 412, "height": 840} if name == "phone" else {"width": 1200, "height": 800}).new_page()
        if name == "phone":
            page.add_init_script("delete Promise.withResolvers")  # as in an older phone
        page.on("pageerror", lambda error, name=name: errors.append(f"{name}: {error}"))
        page.on("console", lambda message, name=name: print(name, message.text[:200]) if message.type == "error" else None)
        page.on("dialog", lambda dialog: dialog.accept())
        page.goto(copy.as_uri())
        page.wait_for_function("() => typeof state === 'object' && state")
        pages.append(page)
    phone, computer = pages
    titles = lambda page: page.evaluate("() => state.items.map(item => item.title).sort()")
    same = lambda: phone.evaluate("JSON.stringify(sharedNotebook(state), (key, value) => plainObject(value) ? Object.fromEntries(Object.entries(value).sort()) : value)") == \
        computer.evaluate("JSON.stringify(sharedNotebook(state), (key, value) => plainObject(value) ? Object.fromEntries(Object.entries(value).sort()) : value)")

    def settle(page, script):
        page.wait_for_function("() => (" + script + ")", timeout=30000)

    note = "{ id: '%s', kind: 0, title: '%s', body: '%s', created: 1, photos: %s }"
    picture = "/9j/4AAQSkZJRg=="
    assert phone.evaluate("change(data => { data.items.push(" + note % ("p1", "From the phone", "a", "['pic1']") + "); data.uploads = { pic1: '" + picture + "' }; data.habits = [{ id: 'h', name: 'Walk', days: {} }]; })")
    assert computer.evaluate("change(data => { data.items.push(" + note % ("c1", "From the computer", "b", "[]") + "); data.folders = [{ id: 'f', name: 'Work' }]; })")

    phone.evaluate("openPeerSync()")
    phone.get_by_role("button", name="产生代码").click()
    code = phone.locator(".peer-code").inner_text()
    assert re.fullmatch(r"([A-Z2-9]{4}-){4}[A-Z2-9]{4}", code), code
    if os.getenv("READER_SHOTS"): phone.screenshot(path=os.environ["READER_SHOTS"] + "/sync.png")
    computer.evaluate("openPeerSync()")
    computer.get_by_label("另一台设备上的代码").fill("abc")
    computer.get_by_role("button", name="连接", exact=True).click()
    expect(computer.get_by_text("代码是 20 个字母和数字")).to_be_visible()
    computer.get_by_label("另一台设备上的代码").fill(code.lower())
    computer.get_by_role("button", name="连接", exact=True).click()
    for page in pages: expect(page.locator("#peerStatus")).to_contain_text("已同步", timeout=60000)
    assert titles(phone) == titles(computer) == ["From the computer", "From the phone"], (titles(phone), titles(computer))
    assert same()
    assert computer.evaluate("readPhotos(['pic1'])") == {"pic1": picture}
    assert computer.evaluate("listOfflineBackups()"), "no backup before the first sync"
    for page in pages: page.evaluate("libraryDialog.close()")

    # Changes and deletion go both ways by themselves.
    computer.evaluate("change(data => { data.items.find(item => item.id === 'p1').body = 'better'; data.habits[0].days['2026-01-01'] = true; })")
    settle(phone, "state.items.find(item => item.id === 'p1').body === 'better' && state.habits[0].days['2026-01-01']")
    phone.evaluate("change(data => { const item = data.items.find(item => item.id === 'c1'); data.items = data.items.filter(entry => entry !== item); (data.trash ||= []).push({ ...item, deletedAt: 5 }); })")
    settle(computer, "!state.items.some(item => item.id === 'c1') && state.trash.some(item => item.id === 'c1')")
    phone.wait_for_timeout(1500)
    assert same()

    # Both write in the same note while apart. Neither text is lost, and only one copy is made.
    for page, text in ((phone, "phone words"), (computer, "computer words")):
        page.evaluate("stopPeers()")
        page.evaluate("text => change(data => { data.items.find(item => item.id === 'p1').body = text; data.habits[0].days[text] = true; })", text)
    for page in pages: page.evaluate("startPeers()")
    for page in pages: settle(page, "state.items.length === 2 && Object.keys(state.habits[0].days).length === 3")
    phone.wait_for_timeout(5000)
    assert same()
    found = phone.evaluate("state.items.map(item => item.body).sort()")
    assert found == ["computer words", "phone words"], found
    assert phone.evaluate("state.items.some(item => item.versions?.length)") or computer.evaluate("state.items.some(item => item.versions?.length)")

    # Words that are still being typed are saved first.
    phone.evaluate("queueNotebookSave('p1', { body: 'typed' })")
    settle(computer, "state.items.find(item => item.id === 'p1').body === 'typed'")
    computer.evaluate("openPeerSync()")
    computer.get_by_role("button", name="停止同步").click()
    expect(computer.get_by_role("button", name="产生代码")).to_be_visible()
    assert computer.evaluate("!peerRoom && state.items.length === 2")
    assert not errors, errors
    browser.close()
print("Device sync OK")
