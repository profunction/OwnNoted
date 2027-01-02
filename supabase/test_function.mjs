// Runs the play-purchase function against a pretend Google and a pretend Supabase: node supabase/test_function.mjs
import assert from "node:assert";
import { generateKeyPairSync, createVerify } from "node:crypto";
import { readFileSync } from "node:fs";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const secrets = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "secret", GOOGLE_SERVICE_ACCOUNT: JSON.stringify({ client_email: "a@b", private_key: privateKey }) };
let handler, play = {}, confirmed = [];
const rows = new Map();
globalThis.Deno = { env: { get: (name) => secrets[name] }, serve: (action) => { handler = action; } };
console.error = () => {};
globalThis.fetch = async (url, options = {}) => {
  url = new URL(url);
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
  if (url.pathname === "/auth/v1/user") return options.headers.Authorization === "Bearer ann" ? json({ id: "ann" }) : options.headers.Authorization === "Bearer ben" ? json({ id: "ben" }) : json({}, 401);
  if (url.host === "oauth2.googleapis.com") {
    const [head, body, mark] = options.body.get("assertion").split(".");
    assert(createVerify("RSA-SHA256").update(head + "." + body).verify(publicKey, mark, "base64url"));
    return json({ access_token: "google" });
  }
  if (url.host === "androidpublisher.googleapis.com") {
    assert.equal(options.headers.Authorization, "Bearer google");
    if (url.pathname.endsWith(":acknowledge")) { confirmed.push(url.pathname.split("/purchases/")[1]); return new Response(""); }
    const token = decodeURIComponent(url.pathname.split("/").at(-1));
    return play[token] === 500 ? json({}, 500) : play[token] ? json(play[token]) : json({}, 404);
  }
  if (url.pathname === "/rest/v1/purchases") {
    assert.equal(options.headers.Authorization, "Bearer secret");
    if (options.method === "POST") { const row = JSON.parse(options.body); rows.set(row.token, { ...rows.get(row.token), ...row }); return json({}, 201); }
    if (options.method === "PATCH") { const token = url.searchParams.get("token").slice(3); Object.assign(rows.get(token), JSON.parse(options.body)); return new Response(null, { status: 204 }); }
    return json([...rows.values()].filter((row) => "eq." + row.user_id === url.searchParams.get("user_id")));
  }
  throw Error("unexpected " + url);
};
await import("data:text/javascript;base64," + readFileSync(new URL("functions/play-purchase/index.ts", import.meta.url)).toString("base64"));
const ask = async (who, body) => { const answer = await handler(new Request("https://f", { method: "POST", headers: { Authorization: "Bearer " + who }, body: JSON.stringify(body) })); return [answer.status, await answer.json()]; };

assert.equal((await ask("nobody", {}))[0], 401);
assert.deepEqual(await ask("ann", { token: "made-up-token", product: "plus_lifetime" }), [400, { error: "unknown" }]);
assert.equal((await ask("ann", { token: "made-up-token", product: "test" }))[0], 400);
play["life/token+1"] = { purchaseState: 0, acknowledgementState: 0 };
assert.deepEqual(await ask("ann", { token: "life/token+1", product: "plus_lifetime_early" }), [200, { active: true }]);
assert.deepEqual(confirmed, ["products/plus_lifetime_early/tokens/life%2Ftoken%2B1:acknowledge"]);
assert.equal(rows.get("life/token+1").user_id, "ann");
// A payment that is still waiting at a shop counter gives nothing yet.
play["pending-token"] = { purchaseState: 2, acknowledgementState: 0 };
assert.deepEqual(await ask("ann", { token: "pending-token", product: "plus_lifetime" }), [200, { active: false }]);
assert.equal(confirmed.length, 1);
// Restoring in another account moves it.
await ask("ben", { token: "life/token+1", product: "plus_lifetime_early" });
assert.equal(rows.get("life/token+1").user_id, "ben");
play["month-token"] = { subscriptionState: "SUBSCRIPTION_STATE_ACTIVE", acknowledgementState: "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED", lineItems: [{ productId: "plus_monthly", expiryTime: "2027-01-28T00:00:00Z" }] };
await ask("ann", { token: "month-token", product: "plus_monthly" });
play["month-token"].lineItems[0].expiryTime = "2027-02-28T00:00:00Z";
assert.deepEqual(await ask("ann", {}), [200, { active: true }]);
assert.equal(rows.get("month-token").expires_at, "2027-02-28T00:00:00Z");
// A refund ends it. Trouble at Google changes nothing.
play["life/token+1"].purchaseState = 1;
assert.deepEqual(await ask("ben", {}), [200, { active: false }]);
play["month-token"] = 500;
assert.equal((await ask("ann", {}))[0], 500);
assert.equal(rows.get("month-token").active, true);
console.log("Purchase checking OK");
