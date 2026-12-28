"""Accounts, Plus and the notebook in the cloud, on two devices against a pretend Supabase and a pretend Google Play."""
import json
import os
import re
import sys
from pathlib import Path

import in_chinese
from playwright.sync_api import expect, sync_playwright

SHOTS = os.getenv("READER_SHOTS")
SITE = "https://trial.supabase.co"
users, notebooks, plans, calls = {}, {}, {}, []
tokens, state = {}, {"down": False, "early": 3, "confirm": False, "store": True}


def session(email):
    token = f"t{len(tokens)}"
    tokens[token] = email
    return {"access_token": token, "refresh_token": "r" + token, "expires_in": 3600, "user": {"id": users[email]["id"], "email": email}}


def cloud(route):
    request = route.request
    path = request.url.removeprefix(SITE)
    headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}

    def say(value, status=200):
        route.fulfill(status=status, headers=headers, content_type="application/json", body=json.dumps(value))

    if request.method == "OPTIONS":
        return say({})
    if state["down"]:
        return route.abort()
    calls.append(path)
    body = json.loads(request.post_data or "{}")
    assert request.headers["apikey"].startswith("sb_publishable_")
    who = tokens.get(request.headers.get("authorization", "").removeprefix("Bearer "))
    if path == "/auth/v1/settings":
        return say({"external": {"google": True, "azure": False}})
    if path == "/auth/v1/signup":
        if body["email"] in users:
            return say({"error_code": "user_already_exists"}, 422)
        users[body["email"]] = {"id": f"id-{len(users)}", "password": body["password"]}
        return say({"id": "x", "email": body["email"]} if state["confirm"] else session(body["email"]))
    if path == "/auth/v1/recover":
        return say({})
    if path == "/auth/v1/verify":
        return say(session(body["email"])) if body["token"] == "123456" else say({"error_code": "otp_expired"}, 403)
    if path == "/auth/v1/user":
        users[who]["password"] = body["password"]
        return say({})
    if path.startswith("/auth/v1/token?grant_type=password"):
        good = users.get(body["email"], {}).get("password") == body["password"]
        return say(session(body["email"])) if good else say({"error_code": "invalid_credentials"}, 400)
    if path.startswith("/auth/v1/token?grant_type=pkce"):
        assert body["auth_code"] == "good" and len(body["code_verifier"]) >= 43
        return say(session("ann@x.my"))
    if path.startswith("/auth/v1/token?grant_type=refresh"):
        owner = tokens.get(body["refresh_token"][1:])
        return say(session(owner)) if owner else say({"error_code": "refresh_token_not_found"}, 400)
    if path == "/rest/v1/rpc/plan_status":
        plan = plans.get(who)
        return say({"paid": bool(plan), "product": plan, "until": "2027-03-01T00:00:00Z" if plan == "plus_monthly" else None, "early_left": state["early"]})
    if not who:
        return say({"message": "JWT expired"}, 401)
    if path == "/functions/v1/play-purchase":
        if body.get("token") == "paid-token-123":
            plans[who] = body["product"]
        return say({"active": who in plans})
    if path.startswith("/rest/v1/notebooks"):
        row = notebooks.get(who)
        return say([row if "data" in path else {"rev": row["rev"]}] if row else [])
    if path == "/rest/v1/rpc/save_notebook":
        if who not in plans:
            return say({"message": "no_plan"}, 403)
        now = notebooks.get(who, {"rev": 0})["rev"]
        if now != body["expected"]:
            return say(None)
        notebooks[who] = {"rev": now + 1, "data": body["content"]}
        return say(now + 1)
    if path == "/rest/v1/rpc/delete_account":
        users.pop(who), notebooks.pop(who, 0)
        return say(None)
    if path.startswith("/auth/v1/logout"):
        return say(None)
    raise AssertionError(path)


STORE = """window.ownNotedShop = {
  prices: async () => ({ plus_monthly: 'RM1.50', plus_lifetime_early: 'RM14.99', plus_lifetime: 'RM29.90' }),
  buy: async (product, account) => { window.bought = [product, account]; if (window.cancelNext) { cancelNext = false; throw Error('cancelled'); } return [{ product, token: 'paid-token-123', pending: Boolean(window.slow) }]; },
  owned: async () => window.ownedNow || [],
}"""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    errors = []

    def device():
        context = browser.new_context(viewport={"width": 412, "height": 840}, has_touch=True, is_mobile=True)
        context.route(SITE + "/**", cloud)
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("dialog", lambda dialog: dialog.accept())
        page.goto(Path("dist/OwnNoted.html").resolve().as_uri())
        page.wait_for_function("() => typeof state === 'object' && state")
        page.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
        return page

    def shot(page, name):
        if SHOTS:
            page.wait_for_timeout(300)
            page.screenshot(path=f"{SHOTS}/{name}.png")

    def add(page, name, body="", photos="[]"):
        assert page.evaluate(f"""changeSoon(data => data.items.unshift({{ id: '{name}', kind: 0, title: '{name}', body: '{body}', created: 1, photos: {photos}, folder: '' }}))""")

    def fill(page, *values):
        for index, value in enumerate(values):
            page.locator(".cloud-form input").nth(index).fill(value)
        page.locator(".cloud-form button").click()

    line = "#libraryDialog .cloud-form .workspace-status"
    one = device()
    add(one, "first", "words")
    assert not calls, "Connected without an account"
    one.evaluate("openAccount()")
    header = "eyJhbGciOiJIUzI1NiJ9." + __import__("base64").b64encode(b'{"role":"service_role"}').decode().rstrip("=") + ".x"
    for secret in ("sb_secret_abc", header):
        fill(one, SITE, secret)
        expect(one.locator(line)).to_contain_text("secret key")
    fill(one, "http://evil.example", "sb_publishable_a")
    expect(one.locator(line)).to_contain_text("supabase.co")
    assert not calls
    fill(one, SITE + "/", "sb_publishable_a")
    expect(one.get_by_role("button", name="用 Google 登录")).to_have_count(0)
    one.get_by_role("button", name="注册", exact=True).click()
    fill(one, "ann@x.my", "short")
    expect(one.locator(line)).to_contain_text("8 个字")
    shot(one, "cloud-sign")
    fill(one, "ann@x.my", "longenough1")
    expect(one.locator(".cloud-card")).to_contain_text("免费版")
    one.wait_for_timeout(500)
    assert not notebooks, "Saved without a plan"

    # The plan page, first as on a computer, then with a store.
    one.get_by_role("button", name="看 Plus").click()
    expect(one.locator(".plus-go")).to_have_text("请在 Android 手机上购买")
    one.locator(".plus-close").click()
    one.evaluate(STORE)
    one.evaluate("openPlans()")
    expect(one.locator(".plus-tag")).to_contain_text("还剩 3")
    expect(one.locator(".plus-card").first).to_contain_text("RM14.99")
    shot(one, "plus")
    one.locator(".plus-card").nth(1).click()
    expect(one.locator(".plus-go")).to_have_text("开始每月付款")
    expect(one.locator("#plusDialog")).to_contain_text("直到你取消")
    one.locator(".plus-card").first.click()
    one.evaluate("window.cancelNext = true")
    one.locator(".plus-go").click()
    expect(one.locator(".plus-go")).to_be_enabled()
    assert not plans and one.evaluate("bought[0]") == "plus_lifetime_early"
    one.evaluate("window.slow = true")
    one.locator(".plus-go").click()
    expect(one.locator(".plus-status")).to_contain_text("还在处理")
    assert not plans
    state["early"] = 0
    one.evaluate("slow = false; openPlans()")
    expect(one.locator(".plus-card").first).to_contain_text("RM29.90")
    expect(one.locator(".plus-tag")).to_have_count(0)
    one.locator(".plus-go").click()
    expect(one.locator(".plus-status")).to_contain_text("Plus 已经打开")
    assert plans == {"ann@x.my": "plus_lifetime"} and one.evaluate("bought[1] === cloudUser().id")
    one.wait_for_function("() => document.querySelector('#plusDialog') && localStorage.getItem('OwnNoted.cloud.rev') === '1'")
    shot(one, "plus-done")
    one.locator(".plus-close").click()

    # Another device joins its own notes with it, and changes go both ways.
    two = device()
    add(two, "second")
    two.evaluate(f"cloudSetting('trial', {{ url: '{SITE}', key: 'sb_publishable_a' }}); openAccount()")
    fill(two, "ann@x.my", "wrong-password")
    expect(two.locator(line)).to_contain_text("不对")
    fill(two, "ann@x.my", "longenough1")
    ids = "() => state.items.map(item => item.id).sort().join()"
    two.wait_for_function("() => state.items.length === 2")
    expect(two.locator("#cloudStatus")).to_contain_text("已存到云端", timeout=15000)
    shot(two, "cloud-account")
    one.evaluate("syncCloud()")
    one.wait_for_function("() => state.items.length === 2")

    # Pictures stay where they are, also after the other device changes the note.
    one.evaluate("""changeSoon(data => { data.uploads = { pic: 'AAAA' }; data.items.find(item => item.id === 'first').photos = ['pic']; })""")
    one.evaluate("syncCloud()")
    one.wait_for_function("() => !cloudBusy")
    assert "pic" not in notebooks["ann@x.my"]["data"]
    two.evaluate("syncCloud()")
    two.evaluate("changeSoon(data => { data.items.find(item => item.id === 'first').title = 'renamed'; data.items = data.items.filter(item => item.id !== 'second'); })")
    two.wait_for_function("() => !cloudBusy")
    two.evaluate("syncCloud()")
    one.evaluate("syncCloud()")
    assert one.evaluate("[state.items.length, state.items[0].title, state.items[0].photos.join()]") == [1, "renamed", "pic"]
    # Both write at once: nothing is lost.
    one.evaluate("changeSoon(data => { data.items[0].body = 'from one'; })")
    two.evaluate("changeSoon(data => { data.items[0].body = 'from two'; })")
    one.evaluate("Promise.all([syncCloud()])")
    two.evaluate("syncCloud()")
    one.evaluate("syncCloud()")
    bodies = "state.items.map(item => item.body).sort().join()"
    assert one.evaluate(bodies) == two.evaluate(bodies) == "from one,from two"
    saves = sum("save_notebook" in call for call in calls)
    one.evaluate("syncCloud()")
    assert saves == sum("save_notebook" in call for call in calls), "Saved again without a change"

    # No connection: the notebook works on, and it is saved later.
    state["down"] = True
    add(one, "offline")
    one.evaluate("syncCloud()")
    one.evaluate("openAccount()")
    expect(one.locator("#cloudStatus")).to_contain_text("检查网络")
    state["down"] = False
    # A session that ran out is renewed quietly.
    one.evaluate("cloudSession.until = 0; cloudSetting('session', cloudSession); syncCloud()")
    one.wait_for_function("() => cloudLine.includes('已存到云端')")
    two.evaluate("syncCloud()")
    two.wait_for_function("() => state.items.some(item => item.id === 'offline')")

    # The plan ends: nothing disappears from the device.
    plans.clear()
    add(two, "after")
    two.evaluate("syncCloud()")
    two.wait_for_function("() => cloudPlan.paid === false")
    assert two.evaluate("state.items.length") == 4
    plans["ann@x.my"] = "plus_monthly"
    two.evaluate("checkCloudPlan().then(() => openAccount())")
    expect(two.locator(".cloud-card")).to_contain_text("每月，到")

    # Forgotten password.
    two.get_by_role("button", name="登出").click()
    expect(two.locator(".cloud-form")).to_be_visible()
    assert two.evaluate("state.items.length") == 4
    two.locator(".cloud-form input").first.fill("ann@x.my")
    two.get_by_role("button", name="忘记密码").click()
    expect(two.locator("#libraryDialogTitle")).to_have_text("重新设定密码")
    fill(two, "000000", "newpassword2")
    expect(two.locator(line)).to_contain_text("代码不对")
    fill(two, "123456", "newpassword2")
    expect(two.locator(".cloud-card")).to_be_visible()
    assert users["ann@x.my"]["password"] == "newpassword2"

    # An answer from the browser counts only for a sign-in that was started here.
    two.evaluate("signOutCloud()")
    two.evaluate("cloudReturned('com.profunction.ownnoted://login?code=good')")
    assert two.evaluate("cloudUser()") is None
    two.evaluate("cloudSetting('verifier', { verifier: 'v'.repeat(64), at: Date.now() }); cloudReturned('com.profunction.ownnoted://login?code=good')")
    two.wait_for_function("() => cloudUser()?.email === 'ann@x.my'")

    # Email that must be confirmed first.
    two.evaluate("signOutCloud().then(() => openAccount('', true))")
    state["confirm"] = True
    fill(two, "ben@x.my", "longenough1")
    expect(two.locator("#libraryDialogTitle")).to_have_text("确认 email")
    fill(two, "123456")
    expect(two.locator(".cloud-card")).to_contain_text("ben@x.my")

    one.evaluate("openAccount()")
    one.get_by_role("button", name="删除账号").click()
    expect(one.locator(".cloud-message")).to_contain_text("账号已删除")
    assert "ann@x.my" not in users and one.evaluate("state.items.length") == 3 + 0, one.evaluate(ids)
    assert not errors, errors
    browser.close()
print("Accounts, Plus and cloud notebook OK")
