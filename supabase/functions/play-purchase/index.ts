// Asks Google whether a payment is real, then switches the plan on. The app only sends the purchase token.
// Also called without a token: looks again at this person's purchases, for renewals and refunds.
// Secret needed: GOOGLE_SERVICE_ACCOUNT, the whole JSON file of a service account that may view orders in Play Console.
const PACKAGE = "com.profunction.ownnoted";
const PRODUCTS = ["plus_monthly", "plus_lifetime_early", "plus_lifetime"];
const PLAY = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE}/purchases`;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const say = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const base64url = (value) => btoa(typeof value === "string" ? value : String.fromCharCode(...new Uint8Array(value)))
  .replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

async function googleKey() {
  const account = JSON.parse(Deno.env.get("GOOGLE_SERVICE_ACCOUNT") || "null");
  if (!account) throw Error("GOOGLE_SERVICE_ACCOUNT is not set");
  const now = Math.floor(Date.now() / 1000);
  const claim = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + base64url(JSON.stringify({
    iss: account.client_email, scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  }));
  const der = Uint8Array.from(atob(account.private_key.replace(/-----[^-]+-----|\s/g, "")), (letter) => letter.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signed = claim + "." + base64url(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(claim)));
  const answer = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: signed }),
  });
  if (!answer.ok) throw Error("Google did not accept the service account: " + answer.status);
  return (await answer.json()).access_token;
}

// Returns null when Google does not know this purchase.
async function askGoogle(key, product, token) {
  const headers = { Authorization: "Bearer " + key }, name = encodeURIComponent(token);
  const monthly = product === "plus_monthly";
  const path = monthly ? `/subscriptionsv2/tokens/${name}` : `/products/${product}/tokens/${name}`;
  const answer = await fetch(PLAY + path, { headers });
  if ([400, 404, 410].includes(answer.status)) return null;
  if (!answer.ok) throw Error("Google Play answered " + answer.status);
  const found = await answer.json();
  let result;
  if (monthly) {
    const line = found.lineItems?.find((entry) => entry.productId === product);
    if (!line) return null;
    // A cancelled plan still runs until the day that was paid for.
    result = {
      active: ["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "SUBSCRIPTION_STATE_CANCELED"].includes(found.subscriptionState),
      expires_at: line.expiryTime,
      waiting: found.acknowledgementState !== "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED",
    };
  } else result = { active: found.purchaseState === 0, expires_at: null, waiting: found.acknowledgementState !== 1 };
  // Google returns the money after three days when nobody confirms.
  if (result.active && result.waiting) {
    const kind = monthly ? "subscriptions" : "products";
    const done = await fetch(`${PLAY}/${kind}/${product}/tokens/${name}:acknowledge`, { method: "POST", headers });
    if (!done.ok) throw Error("Could not confirm the purchase: " + done.status);
  }
  return { active: result.active, expires_at: result.expires_at };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers: cors });
  const site = Deno.env.get("SUPABASE_URL"), secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  try {
    const who = await fetch(site + "/auth/v1/user", { headers: { apikey: secret, Authorization: request.headers.get("Authorization") || "" } });
    if (!who.ok) return say({ error: "sign_in" }, 401);
    const person = (await who.json()).id;
    if (!person) return say({ error: "sign_in" }, 401);
    const { token, product } = await request.json().catch(() => ({}));
    const table = (query, options = {}) => fetch(site + "/rest/v1/purchases" + query, {
      ...options, headers: { apikey: secret, Authorization: "Bearer " + secret, "Content-Type": "application/json", ...options.headers },
    });
    if (token !== undefined) {
      if (typeof token !== "string" || token.length < 10 || token.length > 2000 || !PRODUCTS.includes(product)) return say({ error: "unknown" }, 400);
      const found = await askGoogle(await googleKey(), product, token);
      if (!found) return say({ error: "unknown" }, 400);
      // One purchase belongs to one account. Restoring it in another account moves it there.
      const saved = await table("?on_conflict=token", {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates" },
        body: JSON.stringify({ token, product, user_id: person, ...found, checked_at: new Date().toISOString() }),
      });
      if (!saved.ok) throw Error("Saving failed: " + saved.status);
      return say({ active: found.active });
    }
    const list = await table(`?user_id=eq.${person}&product=neq.test&select=token,product&order=created_at.desc&limit=5`);
    if (!list.ok) throw Error("Reading failed: " + list.status);
    const rows = await list.json(), key = rows.length ? await googleKey() : "";
    let active = false;
    for (const row of rows) {
      const found = await askGoogle(key, row.product, row.token) || { active: false };
      active ||= found.active;
      const saved = await table("?token=eq." + encodeURIComponent(row.token), {
        method: "PATCH", body: JSON.stringify({ ...found, checked_at: new Date().toISOString() }),
      });
      if (!saved.ok) throw Error("Saving failed: " + saved.status);
    }
    return say({ active });
  } catch (error) {
    console.error(error);
    return say({ error: "later" }, 500);
  }
});
