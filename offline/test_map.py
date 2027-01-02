"""Verify the map: consent first, position, search, places on entries, saved places and spoken requests."""
import json
import os
from pathlib import Path
import in_chinese
from playwright.sync_api import expect, sync_playwright

shots, real = os.getenv("READER_SHOTS"), os.getenv("REAL_MAP")
STYLE = {"version": 8, "sources": {}, "layers": [{"id": "ground", "type": "background", "paint": {"background-color": "#dfe8d8"}}]}
found = lambda name, lon, lat: {"features": [{"geometry": {"coordinates": [lon, lat]}, "properties": {"name": name, "city": "Kuala Lumpur", "country": "Malaysia"}}]}

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    context = browser.new_context(viewport={"width": 412, "height": 840}, is_mobile=True, has_touch=True, locale="zh-CN", timezone_id="Asia/Kuala_Lumpur",
        geolocation={"latitude": 3.1577, "longitude": 101.7119, "accuracy": 18})
    page, asked, errors = context.new_page(), [], []
    page.set_default_timeout(9000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: request.url.startswith("https://") and asked.append(request.url))
    cors = {"Access-Control-Allow-Origin": "*"}
    if not real:
        page.route("https://tiles.openfreemap.org/**", lambda route: route.fulfill(json=STYLE, headers=cors))
    page.route("https://photon.komoot.io/**", lambda route: route.fulfill(headers=cors,
            json=found("Jalan Ampang", 101.712, 3.158) if "/reverse" in route.request.url else {"features": []} if "nowhere" in route.request.url else found("Mid Valley Megamall", 101.677, 3.118)))
    page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
    page.wait_for_function("() => typeof state === 'object' && state")
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close())")
    maps, dialog, picker = page.locator("#mapPage"), page.locator("#libraryDialog"), page.locator("#placeDialog")
    shot = lambda name: shots and page.screenshot(path=f"{shots}/{name}.png")
    outside = lambda: [url for url in asked if "openfreemap" in url or "photon" in url]
    ready = "() => mapShown?.map?.isStyleLoaded()"

    # Nothing is asked of the map service before the person agrees.
    page.locator("#phoneMenuButton").tap()
    page.locator("#phoneMenu summary").tap()
    page.locator("#phoneMenu").get_by_role("button", name="地图").tap()
    expect(maps.get_by_text("地图要用到网络")).to_be_visible()
    assert not outside(), outside()
    maps.get_by_role("button", name="打开地图").tap()
    page.wait_for_function(ready)
    assert maps.locator(".maplibregl-canvas").bounding_box()["height"] > 300, "the map has no height"

    # The position: refused, then allowed and followed.
    maps.get_by_role("button", name="我的位置").tap()
    expect(maps.get_by_text("没有定位权限")).to_be_visible()
    context.grant_permissions(["geolocation"])
    maps.get_by_role("button", name="我的位置").tap()
    expect(maps.get_by_text("误差约")).to_be_visible()
    expect(maps.locator(".map-me")).to_be_visible()
    page.wait_for_function("() => Math.abs(mapShown.map.getCenter().lng - 101.7119) < .001")
    context.set_geolocation({"latitude": 3.16, "longitude": 101.715, "accuracy": 9})
    page.wait_for_function("() => Math.abs(myPlace.lon - 101.715) < .0001")
    assert not page.evaluate("JSON.stringify(state).includes('101.71')"), "the position was stored"

    # Search, keep it, and find the way there.
    maps.get_by_label("找地方").fill("Mid Valley")
    maps.get_by_role("button", name="搜索", exact=True).tap()
    maps.locator(".map-results button").first.tap()
    expect(maps.locator(".map-chosen h3")).to_contain_text("Mid Valley")
    assert maps.get_by_role("link", name="Google 地图导航").get_attribute("href").startswith("https://www.google.com/maps/dir/?api=1&destination=3.1")
    assert maps.get_by_role("link", name="Waze 导航").get_attribute("href").startswith("https://waze.com/ul?ll=3.1")
    page.wait_for_timeout(2500 if real else 700)
    shot("m1")
    maps.get_by_role("button", name="收藏", exact=True).tap()
    dialog.get_by_label("名称").fill("妈妈家")
    dialog.get_by_role("button", name="🏠").tap()
    dialog.get_by_role("button", name="保存", exact=True).tap()
    page.wait_for_function("() => state.places?.[0]?.name === '妈妈家' && state.places[0].icon === '🏠'")

    # A place on an appointment, chosen on the map itself.
    page.evaluate("edit(null, 2)")
    editor = page.locator("#editor")
    editor.get_by_label("标题").fill("看牙医")
    editor.get_by_label("日期").fill("2030-01-15")
    editor.get_by_role("button", name="加地点").tap()
    page.wait_for_function("() => !document.querySelector('#placeDialog > .primary').disabled")
    picker.get_by_role("button", name="我的位置").tap()
    expect(picker.get_by_label("地点名称")).not_to_have_value("")
    picker.get_by_label("地点名称").fill("Klinik Tan")
    page.wait_for_timeout(2000 if real else 100)
    shot("m2")
    picker.get_by_role("button", name="用这里").tap()
    expect(picker).to_be_hidden()
    expect(editor.locator(".place-pick")).to_contain_text("Klinik Tan")
    editor.get_by_role("button", name="保存", exact=True).tap()
    page.wait_for_function("() => state.items.find(item => item.title === '看牙医')?.place?.name === 'Klinik Tan'")
    place = page.evaluate("state.items.find(item => item.title === '看牙医').place")
    assert abs(place["lat"] - 3.16) < .001 and abs(place["lon"] - 101.715) < .001, place

    # On spending, with a kept place in one tap, and taken off again.
    page.evaluate("openMoneyForm()")
    dialog.get_by_label("金额").fill("12")
    dialog.get_by_role("button", name="加地点").tap()
    picker.get_by_role("button", name="🏠 妈妈家").tap()
    dialog.get_by_role("button", name="保存", exact=True).tap()
    page.wait_for_function("() => state.expenses?.[0]?.place?.name === '妈妈家'")
    page.evaluate("openMoneyForm(state.expenses[0])")
    dialog.get_by_role("button", name="拿掉地点").tap()
    dialog.get_by_role("button", name="保存", exact=True).tap()
    page.wait_for_function("() => !state.expenses[0].place")
    page.evaluate("openMoneyForm(state.expenses[0])")
    dialog.get_by_role("button", name="加地点").tap()
    picker.get_by_role("button", name="🏠 妈妈家").tap()
    dialog.get_by_role("button", name="保存", exact=True).tap()
    page.wait_for_function("() => state.expenses[0].place")

    # On a note, from its menu.
    page.evaluate("changeSoon(s => s.items.push({ id: 'trip', kind: 0, title: '旅行', body: '好吃', created: Date.now(), photos: [], folder: '' })).then(() => goToNote('trip'))")
    page.locator("#notebookActions summary").tap()
    page.locator("#notePlace").tap()
    dialog.get_by_role("button", name="加地点").tap()
    picker.get_by_role("button", name="🏠 妈妈家").tap()
    expect(dialog.get_by_role("link", name="Waze 导航")).to_be_visible()
    dialog.get_by_role("button", name="保存", exact=True).tap()
    page.wait_for_function("() => state.items.find(item => item.id === 'trip').place")

    # All of them are on the map; one kind can be chosen, and a pin opens its entry.
    page.evaluate("openMap()")
    page.wait_for_function(ready)
    expect(maps.locator(".map-pin")).to_have_count(4)
    frame, pin = maps.locator(".map-frame").bounding_box(), maps.locator(".map-pin").first.bounding_box()
    assert frame["y"] < pin["y"] < frame["y"] + frame["height"], (frame, pin)
    assert maps.locator(".money-codes button").all_inner_texts() == ["全部 4", "🗓️ 日程 1", "📝 笔记 1", "💰 记账 1", "⭐ 收藏 1"]
    expect(maps.locator(".money-row").first).to_contain_text("看牙医")
    page.wait_for_timeout(2500 if real else 100)
    shot("m3")
    maps.get_by_role("button", name="日程 1").tap()
    expect(maps.locator(".map-pin")).to_have_count(1)
    maps.locator(".money-row", has_text="看牙医").tap()
    maps.get_by_role("button", name="打开记录").tap()
    expect(editor.get_by_label("标题")).to_have_value("看牙医")
    page.evaluate("document.querySelector('#editor').close()")
    assert page.evaluate("phoneBack() && !mapChosen && view === 14")

    # Spoken.
    say = lambda words: page.evaluate("words => understandJarvis(words)", words)
    for words, wanted in {"打开地图": {"type": "map"}, "我在哪里": {"type": "here"}, "车停在这里": {"type": "keep", "car": True}, "我的车停在这里了": {"type": "keep", "car": True},
            "带我去妈妈家": {"type": "goto", "query": "妈妈家"}, "导航去 Mid Valley": {"type": "goto", "query": "Mid Valley"}, "收藏这里叫好吃的面店": {"type": "keep", "name": "好吃的面店"},
            "take me to KLCC": {"type": "goto", "query": "KLCC"}, "打开时间表": {"type": "open", "view": 0}}.items():
        assert say(words) == wanted, (words, say(words))
    assert say("明天下午三点去看牙医")["type"] not in ("goto", "map", "here", "keep")
    assert "记住了" in page.evaluate("placeSpoken({ type: 'keep', car: true })")
    page.evaluate("placeSpoken({ type: 'keep', car: true })")
    assert page.evaluate("state.places.filter(place => place.car).length") == 1
    page.evaluate("() => { HTMLAnchorElement.prototype.click = function () { window.went = this.href; }; }")
    page.evaluate("placeSpoken({ type: 'goto', query: '停车位' })")
    assert "destination=3.16" in page.evaluate("went"), page.evaluate("went")

    # Removing asks nothing and can be undone.
    page.evaluate("openPlaceForm(state.places.find(place => place.name === '妈妈家'))")
    dialog.get_by_role("button", name="删除", exact=True).tap()
    page.wait_for_function("() => !state.places.some(place => place.name === '妈妈家')")
    page.get_by_role("button", name="撤销").tap()
    page.wait_for_function("() => state.places.some(place => place.name === '妈妈家')")

    # Without a network the places are still listed.
    if not real:
        page.evaluate("show(0)")
        assert page.evaluate("myWatch === null && mapShown === null"), "the position is still followed"
        page.unroute("https://tiles.openfreemap.org/**")
        page.route("https://tiles.openfreemap.org/**", lambda route: route.abort())
        page.evaluate("openMap()")
        expect(maps.get_by_text("地图载不到")).to_be_visible()
        expect(maps.locator(".money-row")).to_have_count(5)
        page.evaluate("fetch('https://example.com').then(() => { window.leak = true; }, () => { window.leak = false; })")
        page.wait_for_function("() => window.leak === false")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    # Closed and opened again at once: one window's end is not taken for the other's.
    page.evaluate("""async () => {
      document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close());
      await new Promise(done => setTimeout(done, 100));
      window.ends = [];
      pickPlace(null).then(() => ends.push(1)); placeDialog.close();
      pickPlace(null).then(() => ends.push(2));
      await new Promise(done => setTimeout(done, 1500));
    }""")
    assert page.evaluate("[ends.join(), placeDialog.open, Boolean(placeDialog.querySelector('.maplibregl-canvas'))]") == ["1", True, True]
    page.evaluate("placeDialog.close(); placeDialog.showModal(); placeDialog.close()")
    page.wait_for_function("() => ends.join() === '1,2'")
    assert not errors, errors
    browser.close()
print("Map, position, places and directions OK")
