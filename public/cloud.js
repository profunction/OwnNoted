// An account, and with a plan the notebook in the cloud. Without an account nothing here connects anywhere.
const cloudSetting = (key, value) => {
  try {
    if (value === null) localStorage.removeItem("OwnNoted.cloud." + key);
    else if (value !== undefined) localStorage.setItem("OwnNoted.cloud." + key, typeof value === "string" ? value : JSON.stringify(value));
    return localStorage.getItem("OwnNoted.cloud." + key) || "";
  } catch { return ""; }
};
const cloudStored = key => { try { return JSON.parse(cloudSetting(key)) || null; } catch { return null; } };
const cloudAddress = /^https:\/\/[a-z0-9-]+\.supabase\.co$/;
// A trial project can be filled in by hand while none is built in.
const cloudAt = () => cloudProject.url ? cloudProject : cloudStored("trial");
// A secret key would let anyone read everything, so it is refused.
function secretCloudKey(key) {
  if (/^sb_secret_/i.test(key)) return true;
  try { return JSON.parse(atob(key.split(".")[1].replaceAll("-", "+").replaceAll("_", "/"))).role !== "anon"; } catch { return false; }
}
let cloudSession = cloudStored("session"), cloudPlan = cloudStored("plan"), cloudRefreshing, cloudBusy = false, cloudAgain = false, cloudTimer, cloudLine = "";
const cloudUser = () => cloudSession?.user || null;
const cloudMain = !new URLSearchParams(location.search).has("sticky");

class CloudError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}
async function cloudAsk(path, { method = "GET", body, signed = false, headers = {} } = {}) {
  const at = cloudAt();
  if (!at) throw new CloudError("no_project", 0);
  const token = signed ? await cloudToken() : at.key.startsWith("sb_") ? "" : at.key;
  let answer;
  try {
    answer = await fetch(at.url + path, { method, signal: AbortSignal.timeout(60000), ...(body && { body: JSON.stringify(body) }),
      headers: { apikey: at.key, ...(token && { Authorization: "Bearer " + token }), ...(body && { "Content-Type": "application/json" }), ...headers } });
  } catch { throw new CloudError("offline", 0); }
  const text = await answer.text();
  let value = null;
  try { value = text ? JSON.parse(text) : null; } catch {}
  if (!answer.ok) throw new CloudError(value?.error_code || value?.message || value?.error || value?.msg || "server", answer.status);
  return value;
}
function keepCloudSession(value) {
  cloudSession = { token: value.access_token, refresh: value.refresh_token, until: Date.now() + value.expires_in * 1000, user: { id: value.user.id, email: value.user.email || "" } };
  cloudSetting("session", cloudSession);
}
function forgetCloudSession() {
  cloudSession = cloudPlan = null;
  cloudSetting("session", null);
  cloudSetting("plan", null);
  clearTimeout(cloudTimer);
}
async function cloudToken() {
  // Another window may have renewed it already.
  cloudSession = cloudStored("session");
  if (!cloudSession) throw new CloudError("sign_in", 401);
  if (cloudSession.until - Date.now() > 60000) return cloudSession.token;
  cloudRefreshing ||= cloudAsk("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: cloudSession.refresh } })
    .then(keepCloudSession, error => {
      if (error.status >= 400 && error.status < 500 && error.status !== 429) { forgetCloudSession(); throw new CloudError("sign_in", 401); }
      throw error;
    }).finally(() => { cloudRefreshing = undefined; });
  await cloudRefreshing;
  return cloudSession.token;
}

function cloudWords(error) {
  const code = String(error?.code || "");
  if (code === "offline") return "现在连不上，请检查网络。";
  if (code === "sign_in") return "登录已过期，请重新登录。";
  if (code === "no_plan") return "需要 Plus 才能存到云端。";
  if (/invalid_credentials|invalid_grant/.test(code)) return "email 或密码不对。";
  if (code === "email_not_confirmed") return "请先按 email 里的确认链接，再登录。";
  if (/user_already_exists|email_exists/.test(code)) return "这个 email 已经注册，请直接登录。";
  if (code === "weak_password") return "密码太简单，请至少用 8 个字，加上数字。";
  if (/otp_expired|otp/.test(code)) return "代码不对或已过期，请再寄一次。";
  if (error?.status === 429) return "试太多次了，请等几分钟。";
  if (/octet_length|check constraint/.test(code)) return "资料太大，存不进云端。请先清理旧笔记。";
  return "云端暂时有问题，请稍后再试。";
}

// Google and Microsoft open in the browser, because they refuse to sign people in inside another app.
const cloudReturn = () => window.OwnNotedAndroid ? "com.profunction.ownnoted://login" : isDesktopWorkspace() ? "http://127.0.0.1:53682/login" : "";
async function cloudSignInWith(provider) {
  const bytes = crypto.getRandomValues(new Uint8Array(48)), text = value => btoa(String.fromCharCode(...new Uint8Array(value))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  const verifier = text(bytes), challenge = text(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  cloudSetting("verifier", { verifier, at: Date.now() });
  const url = `${cloudAt().url}/auth/v1/authorize?` + new URLSearchParams({ provider, redirect_to: cloudReturn(), code_challenge: challenge, code_challenge_method: "s256",
    ...(provider === "azure" && { scopes: "email" }) });
  if (window.OwnNotedAndroid) { open(url, "_blank"); return; }
  const answer = await (await fetch("/api/cloud-login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) })).json();
  if (answer.back) await cloudReturned(answer.back);
}
window.cloudReturned = async back => {
  const kept = cloudStored("verifier"), values = new URLSearchParams(back.split(/[?#]/).slice(1).join("&"));
  // Only an answer to a sign-in that was started here a moment ago.
  if (!kept || Date.now() - kept.at > 15 * 60000) return;
  cloudSetting("verifier", null);
  try {
    if (!values.get("code")) throw new CloudError("server", 400);
    keepCloudSession(await cloudAsk("/auth/v1/token?grant_type=pkce", { method: "POST", body: { auth_code: values.get("code"), code_verifier: kept.verifier } }));
    await cloudSignedIn();
  } catch (error) { openAccount(tr(cloudWords(error))); }
};

function cloudSay(text, details = "") {
  cloudLine = tr(text) + (details ? " " + details : "");
  if ($("cloudStatus")) $("cloudStatus").textContent = cloudLine;
}
async function readCloudPlan() {
  const value = await cloudAsk("/rest/v1/rpc/plan_status", { method: "POST", body: {}, signed: Boolean(cloudSession) });
  if (cloudSession) { cloudPlan = value; cloudSetting("plan", value); }
  return value;
}
// Google is asked again when a month has ended, and once a week for the rest.
async function checkCloudPlan() {
  let plan = await readCloudPlan();
  const last = Number(cloudSetting("checked"));
  if (Date.now() - last > (plan.paid ? 7 * 864e5 : 36e5) && plan.product !== "test") {
    cloudSetting("checked", String(Date.now()));
    try {
      await cloudAsk("/functions/v1/play-purchase", { method: "POST", body: {}, signed: true });
      plan = await readCloudPlan();
    } catch {}
  }
  return plan;
}
async function cloudSignedIn() {
  cloudSetting("checked", null);
  openAccount();
  try { await checkCloudPlan(); } catch {}
  openAccount();
  cloudSoon(200);
}

// Pictures stay on the device, so the copy in the cloud does not mention them.
const withoutPhotos = shared => {
  const plain = ({ photos, ...item }) => item;
  return { ...shared, items: shared.items.map(plain), trash: shared.trash.map(plain) };
};
function withOwnPhotos(shared, mine) {
  const photos = new Map([...mine.items, ...mine.trash].map(item => [item.id, item.photos]));
  const back = item => photos.get(item.id) ? { ...item, photos: photos.get(item.id) } : item;
  return { ...shared, items: shared.items.map(back), trash: (shared.trash || []).map(back) };
}
async function syncCloud() {
  if (!cloudSession || !state || !cloudMain) return;
  if (cloudBusy) { cloudAgain = true; return; }
  cloudBusy = true;
  try {
    const user = cloudSession.user.id, owner = cloudSetting("owner");
    if (!cloudPlan?.paid) await checkCloudPlan();
    if (!cloudPlan?.paid) { cloudSay("需要 Plus 才能存到云端。"); return; }
    if (owner && owner !== user) {
      if (!confirm(tr("这台设备的记录之前属于另一个账号。要合并到现在的账号吗？"))) { await signOutCloud(); return; }
    }
    cloudSetting("owner", user);
    for (let tries = 0; tries < 6; tries++) {
      if (!(await flushNotebook())) { cloudAgain = true; return; }
      cloudSay("正在同步…");
      const [row] = await cloudAsk("/rest/v1/notebooks?select=rev,data", { signed: true }), name = "cloud:" + user, base = await peerBase(name);
      const rev = state.rev, mine = sharedNotebook(state), theirs = row && checkShared(JSON.parse(row.data));
      let merged = mine;
      if (theirs) {
        // The first time, keep a full backup of this notebook.
        if (!base) {
          if (typeof saveOfflineSnapshot === "function") await workspaceSaved(true);
          else await fetch("/api/checkpoint", { method: "POST" });
        }
        merged = mergeNotebooks(base && withOwnPhotos(base, mine), mine, withOwnPhotos(theirs, mine), tr("（另一台设备）"));
        if (state.rev !== rev || !sameValue(mine, merged) && !(await takeShared(merged, {}, rev))) { await new Promise(resolve => setTimeout(resolve, 400)); continue; }
      }
      const upload = withoutPhotos(merged);
      if (!theirs || !sameValue(theirs, upload)) {
        const saved = await cloudAsk("/rest/v1/rpc/save_notebook", { method: "POST", signed: true, body: { expected: row?.rev || 0, content: JSON.stringify(upload) } });
        if (saved === null) continue;
        cloudSetting("rev", String(saved));
      } else cloudSetting("rev", String(row.rev));
      await peerBase(name, upload);
      cloudSetting("last", String(Date.now()));
      cloudSay("已存到云端", new Date().toLocaleTimeString(appLocale(), { hour: "2-digit", minute: "2-digit" }));
      return;
    }
    cloudAgain = true;
  } catch (error) {
    if (error.code === "no_plan") { cloudPlan = { ...cloudPlan, paid: false }; cloudSetting("plan", cloudPlan); }
    cloudSay(cloudWords(error));
    if (error.code === "offline") cloudSoon(60000);
    else if (!(error instanceof CloudError)) console.error("Cloud:", error.message);
  } finally {
    cloudBusy = false;
    if (cloudAgain) { cloudAgain = false; cloudSoon(5000); }
  }
}
function cloudSoon(wait = 6000) {
  if (!cloudSession || !cloudMain) return;
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(syncCloud, wait);
}
const tellPeers = window.peerChanged;
window.peerChanged = () => { tellPeers(); if (cloudPlan?.paid) cloudSoon(); };
// Looks for news from the other devices, first only at the version number.
async function lookAtCloud() {
  if (document.hidden || !cloudSession || !cloudPlan?.paid || cloudBusy) return;
  try {
    const [row] = await cloudAsk("/rest/v1/notebooks?select=rev", { signed: true });
    if (String(row?.rev || 0) !== cloudSetting("rev")) syncCloud();
  } catch {}
}
document.addEventListener("visibilitychange", lookAtCloud);
addEventListener("online", () => cloudSoon(1000));
setInterval(lookAtCloud, 120000);
if (cloudSession) setTimeout(async () => { try { await checkCloudPlan(); } catch {} cloudSoon(0); }, 3000);

async function signOutCloud() {
  try { await cloudAsk("/auth/v1/logout?scope=local", { method: "POST", signed: true }); } catch {}
  forgetCloudSession();
}
async function deleteCloudAccount() {
  if (!confirm(tr("删除账号和云端的全部资料？这不能恢复。这台设备上的记录会保留。"))) return;
  if (cloudPlan?.product === "plus_monthly" && !confirm(tr("你的每月付款要自己到 Google Play 取消，不然会继续收钱。现在删除账号吗？"))) return;
  try {
    await cloudAsk("/rest/v1/rpc/delete_account", { method: "POST", body: {}, signed: true });
    forgetCloudSession();
    cloudSetting("owner", null);
    openAccount(tr("账号已删除。"));
  } catch (error) { openAccount(tr(cloudWords(error))); }
}

const cloudField = (type, label, complete) => {
  const input = document.createElement("input");
  Object.assign(input, { type, placeholder: tr(label), autocomplete: complete, required: true });
  input.setAttribute("aria-label", tr(label));
  return input;
};
function cloudForm(fields, label, action) {
  const form = document.createElement("form"), send = element("button", tr(label), "primary"), status = element("p", "", "workspace-status");
  form.className = "cloud-form";
  form.noValidate = true;
  send.type = "submit";
  status.setAttribute("role", "status");
  form.append(...fields, send, status);
  form.onsubmit = async event => {
    event.preventDefault();
    const missing = fields.find(field => !field.checkValidity());
    if (missing) { status.textContent = tr(missing.type === "email" ? "请写正确的 email。" : missing.minLength > 0 ? "密码至少 8 个字。" : "请填好每一格。"); missing.focus(); return; }
    send.disabled = true;
    status.textContent = tr("请等一下…");
    try { status.textContent = tr(await action(...fields.map(field => field.type === "password" ? field.value : field.value.trim())) || ""); }
    catch (error) { status.textContent = tr(cloudWords(error)); }
    finally { send.disabled = false; }
  };
  return form;
}
function newPasswordField() {
  const field = cloudField("password", "密码（至少 8 个字）", "new-password");
  field.minLength = 8;
  return field;
}
function askCloudCode(email, type) {
  const code = cloudField("text", "email 里的代码", "one-time-code");
  code.inputMode = "numeric";
  const fields = type === "recovery" ? [code, newPasswordField()] : [code];
  dialogContent(type === "recovery" ? "重新设定密码" : "确认 email", element("p", `${tr("已寄到")} ${email}`),
    element("p", tr(type === "recovery" ? "写下信里的代码和新的密码。" : "写下信里的代码。如果信里只有链接，按了链接再回来登录。"), "peer-note"),
    cloudForm(fields, type === "recovery" ? "换密码" : "确认", async (token, password) => {
      keepCloudSession(await cloudAsk("/auth/v1/verify", { method: "POST", body: { type, email, token } }));
      if (password) await cloudAsk("/auth/v1/user", { method: "PUT", signed: true, body: { password } });
      await cloudSignedIn();
    }), button("回到登录", () => openAccount()));
}
function openTrialProject() {
  const url = cloudField("url", "Project URL", "off"), key = cloudField("text", "Publishable key", "off"), kept = cloudStored("trial");
  url.value = kept?.url || "";
  key.value = kept?.key || "";
  return [element("p", tr("云端还没有开放。现在可以填自己的 Supabase 项目来测试。")), cloudForm([url, key], "连接测试", async (address, value) => {
    const clean = address.replace(/\/+$/, "");
    if (!cloudAddress.test(clean)) return "网址应该像 https://abcd.supabase.co";
    if (secretCloudKey(value)) return "这是 secret key，不可以放进应用。请用 publishable 或 anon key。";
    cloudSetting("trial", { url: clean, key: value });
    try { await cloudAsk("/auth/v1/settings"); } catch (error) { cloudSetting("trial", null); return error.code === "offline" ? "连不上这个项目，请检查网址。" : "这个 key 不对，请再复制一次。"; }
    try { await cloudAsk("/rest/v1/rpc/plan_status", { method: "POST", body: {} }); } catch { cloudSetting("trial", null); return "项目连上了，但还没有放进 setup.sql。"; }
    openAccount();
  })];
}
async function showCloudProviders(place) {
  if (!cloudReturn()) return;
  try {
    const { external } = await cloudAsk("/auth/v1/settings");
    for (const [id, label] of [["google", "用 Google 登录"], ["azure", "用 Microsoft 登录"]]) {
      if (external?.[id]) place.append(button(label, () => cloudSignInWith(id).catch(error => openAccount(tr(cloudWords(error)))), "cloud-provider " + id));
    }
    if (place.childElementCount) place.append(element("span", tr("或用 email"), "cloud-or"));
  } catch {}
}
function openAccount(message = "", joining = false) {
  const body = element("div", "", "cloud-account"), user = cloudUser();
  if (!cloudAt()) body.append(...openTrialProject());
  else if (!user) {
    const tabs = element("div", "", "money-tabs"), providers = element("div", "", "cloud-providers");
    for (const [label, value] of [["登录", false], ["注册", true]]) {
      const tab = button(label, () => openAccount("", value));
      tab.setAttribute("aria-pressed", String(joining === value));
      tabs.append(tab);
    }
    const email = cloudField("email", "email", "email"), password = joining ? newPasswordField() : cloudField("password", "密码", "current-password");
    email.value = cloudSetting("email");
    body.append(element("p", tr("有账号，就能在任何手机或电脑看到自己的资料。不登录也可以照常用。")), tabs, providers,
      cloudForm([email, password], joining ? "建立账号" : "登录", async (address, secret) => {
        cloudSetting("email", address);
        if (joining) {
          const made = await cloudAsk("/auth/v1/signup", { method: "POST", body: { email: address, password: secret } });
          if (!made.access_token) { askCloudCode(address, "signup"); return ""; }
          keepCloudSession(made);
        } else keepCloudSession(await cloudAsk("/auth/v1/token?grant_type=password", { method: "POST", body: { email: address, password: secret } }));
        await cloudSignedIn();
      }));
    if (!joining) body.append(button("忘记密码", async () => {
      const line = body.querySelector("form .workspace-status");
      if (!email.value || !email.checkValidity()) { line.textContent = tr("请先写 email。"); email.focus(); return; }
      try { await cloudAsk("/auth/v1/recover", { method: "POST", body: { email: email.value.trim() } }); askCloudCode(email.value.trim(), "recovery"); }
      catch (error) { line.textContent = tr(cloudWords(error)); }
    }, "cloud-link"));
    if (!cloudProject.url) body.append(button("换测试项目", () => { cloudSetting("trial", null); openAccount(); }, "cloud-link"));
    void showCloudProviders(providers);
  } else {
    const last = Number(cloudSetting("last")), paid = cloudPlan?.paid;
    const line = element("p", cloudLine || (paid && last ? `${tr("已存到云端")} ${new Date(last).toLocaleString(appLocale())}` : paid ? tr("正在同步…") : tr("需要 Plus 才能存到云端。")), "workspace-status");
    line.id = "cloudStatus";
    line.setAttribute("role", "status");
    const card = element("div", "", "cloud-card"), actions = element("div", "", "feature-links");
    card.append(element("strong", user.email), element("span", paid ? cloudPlanName() : tr("免费版"), paid ? "cloud-badge is-plus" : "cloud-badge"));
    if (paid) actions.append(button("现在同步", () => syncCloud(), "primary"));
    if (!paid || cloudPlan.product === "plus_monthly") actions.append(button(paid ? "改成买断" : "看 Plus", () => openPlans(), paid ? "" : "primary"));
    actions.append(button("登出", async () => { if (confirm(tr("登出？这台设备上的记录会保留。"))) { await signOutCloud(); openAccount(); } }));
    body.append(card, line, actions, element("p", tr("云端存文字：笔记、日程、待办和记账。照片只留在拍的那台设备。"), "peer-note"));
    if (cloudPlan?.product === "plus_monthly") body.append(cloudManageLink());
    body.append(button("删除账号", deleteCloudAccount, "cloud-link is-danger"));
  }
  if (message) body.prepend(element("p", message, "cloud-message"));
  dialogContent("账号", body);
}
function cloudPlanName() {
  const until = cloudPlan.until && new Date(cloudPlan.until).toLocaleDateString(appLocale());
  return "Plus · " + (cloudPlan.product === "plus_monthly" ? `${tr("每月，到")} ${until}` : cloudPlan.product === "test" ? `${tr("测试，到")} ${until}` : tr("永久"));
}
function cloudManageLink() {
  const link = element("a", tr("在 Google Play 管理或取消每月付款"), "cloud-link");
  Object.assign(link, { href: "https://play.google.com/store/account/subscriptions?sku=plus_monthly&package=com.profunction.ownnoted", target: "_blank", rel: "noopener noreferrer" });
  return link;
}
