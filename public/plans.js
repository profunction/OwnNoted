// The page that sells Plus. The moving light around the chosen card follows Magic UI's shine border (MIT).
const plusPrices = { plus_monthly: "RM1.50", plus_lifetime_early: "RM14.99", plus_lifetime: "RM29.90" };
let plusChoice = "lifetime", plusBusy = false;
const plusGains = [
  ["cloud", "资料存在云端", "笔记、日程、待办和记账，换手机也不会丢"],
  ["devices", "手机和电脑都能看", "登录同一个账号，自动保持一样"],
  ["merge", "不怕两边一起改", "两份都会保留，不会盖掉"],
  ["shield", "停了也不怕", "不续费，设备上的资料照样都在"],
];
// Lucide icons (ISC).
const plusIcons = {
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  devices: '<path d="M18 8V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h8"/><path d="M10 19v-3.96 3.15"/><path d="M7 19h5"/><rect width="6" height="10" x="16" y="12" rx="2"/>',
  merge: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
};
function plusIcon(name) {
  const box = element("span", "", "plus-icon");
  box.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${plusIcons[name]}</svg>`;
  return box;
}

async function openPlans(message = "") {
  let dialog = $("plusDialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "plusDialog";
    dialog.setAttribute("aria-labelledby", "plusTitle");
    document.body.append(dialog);
  }
  const shop = window.ownNotedShop;
  let prices = null, status = cloudPlan, problem = "";
  const draw = (note = "") => {
    const early = (status?.early_left ?? 0) > 0, once = early ? "plus_lifetime_early" : "plus_lifetime";
    const show = name => prices?.[name] || (shop ? "…" : plusPrices[name]);
    const close = element("button", "✕", "plus-close"), title = element("h2", "OwnNoted Plus");
    close.type = "button";
    close.setAttribute("aria-label", tr("关闭"));
    close.onclick = () => dialog.close();
    title.id = "plusTitle";
    const head = element("div", "", "plus-head");
    head.append(element("span", tr("你的随身生活本，在哪里都打得开"), "plus-kicker"), title);
    const gains = element("ul", "", "plus-gains");
    for (const [icon, name, detail] of plusGains) {
      const row = element("li"), words = element("div");
      words.append(element("strong", tr(name)), element("span", tr(detail)));
      row.append(plusIcon(icon), words);
      gains.append(row);
    }
    const cards = element("div", "", "plus-cards");
    cards.setAttribute("role", "radiogroup");
    cards.setAttribute("aria-label", tr("选择付款方式"));
    const monthlyNow = cloudPlan?.paid && cloudPlan.product === "plus_monthly";
    for (const [id, name, price, per, detail, tag] of [
      ["lifetime", "买断", show(once), "付一次", "以后不用再付", early ? "early" : ""],
      ["monthly", "每月", show("plus_monthly"), "一个月", "自动续费，可以随时取消", ""],
    ]) {
      if (id === "monthly" && monthlyNow) continue;
      const card = element("button", "", "plus-card");
      card.type = "button";
      card.setAttribute("role", "radio");
      card.setAttribute("aria-checked", String(plusChoice === id || monthlyNow));
      if (tag) card.append(element("span", copyForLanguage(`前 500 人 · 还剩 ${status.early_left}`, `First 500 · ${status.early_left} left`, `500 pertama · tinggal ${status.early_left}`), "plus-tag"));
      card.append(element("span", tr(name), "plus-name"), element("b", price), element("span", tr(per), "plus-per"), element("small", tr(detail)));
      card.onclick = () => { plusChoice = id; draw(); dialog.querySelector("[aria-checked=true]")?.focus(); };
      cards.append(card);
    }
    const line = element("p", note || problem, "plus-status"), go = element("button", "", "plus-go");
    line.setAttribute("role", "status");
    go.type = "button";
    go.disabled = plusBusy;
    const foot = element("div", "", "plus-foot");
    if (!cloudUser()) {
      go.textContent = tr("先登录或注册");
      go.onclick = () => { dialog.close(); openAccount("", true); };
    } else if (cloudPlan?.paid && !monthlyNow) {
      go.textContent = tr("你已经有 Plus，谢谢！");
      go.disabled = true;
    } else if (!shop) {
      go.textContent = tr("请在 Android 手机上购买");
      go.disabled = true;
      line.textContent ||= tr("用同一个账号登录手机版付款，这里就会自动打开。价钱以 Google Play 显示的为准。");
    } else {
      const product = plusChoice === "monthly" && !monthlyNow ? "plus_monthly" : once;
      go.textContent = plusBusy ? tr("请等一下…") : tr(product === "plus_monthly" ? "开始每月付款" : "买断 Plus");
      go.disabled = plusBusy || !prices?.[product] || !status;
      go.onclick = () => pay(product);
    }
    if (shop && cloudUser()) foot.append(button("恢复购买", () => restore()));
    const privacy = element("a", tr("隐私政策"));
    Object.assign(privacy, { href: "https://github.com/profunction/OwnNoted/blob/ownnoted-057/PRIVACY.md", target: "_blank", rel: "noopener noreferrer" });
    foot.append(privacy);
    const small = element("p", tr(plusChoice === "monthly" && !monthlyNow
      ? "每月自动从 Google Play 账号扣款，直到你取消。取消后可以用到这个月结束。" : monthlyNow
        ? "买断后，请自己到 Google Play 取消每月付款。" : "由 Google Play 收款，只付一次。"), "plus-small");
    const page = element("div", "", "plus-page");
    page.append(close, head, gains, cards, go, line, small, foot, element("p", tr("不付钱也可以：其他功能全部照常免费，资料留在这台设备。"), "plus-small"));
    dialog.replaceChildren(page);
  };
  // Google has the money; the server checks it and switches the plan on.
  const confirmPurchase = async list => {
    let waiting = false, active = false;
    for (const { product, token, pending } of list) {
      if (pending) { waiting = true; continue; }
      const answer = await cloudAsk("/functions/v1/play-purchase", { method: "POST", signed: true, body: { product, token } });
      active ||= answer.active;
    }
    status = await readCloudPlan();
    if (active) cloudSoon(200);
    return active ? "active" : waiting ? "waiting" : "none";
  };
  const work = async action => {
    if (plusBusy) return;
    plusBusy = true;
    draw();
    let note = "";
    try { note = await action(); }
    catch (error) {
      note = error instanceof CloudError ? tr("还没确认到付款。钱不会不见，请连上网络后按「恢复购买」。")
        : error.message === "cancelled" ? "" : error.message === "owned" ? tr("你已经买过了，请按「恢复购买」。") : tr("Google Play 现在不能付款，请稍后再试。");
    }
    plusBusy = false;
    draw(note);
    if (cloudPlan?.paid) dialog.querySelector(".plus-page").classList.add("is-done");
  };
  const words = { active: "Plus 已经打开，谢谢你！", waiting: "付款还在处理。完成后请按「恢复购买」。", none: "这个 Google 账号没有找到 Plus。" };
  const pay = product => work(async () => tr(words[await confirmPurchase(await shop.buy(product, cloudUser().id))]));
  const restore = () => work(async () => tr(words[await confirmPurchase(await shop.owned())]));
  draw(message);
  if (!dialog.open) dialog.showModal();
  try { status = await readCloudPlan(); } catch (error) { if (cloudAt()) problem = tr(cloudWords(error)); }
  if (shop) try { prices = await shop.prices(); } catch { problem ||= tr("现在拿不到价钱。请用 Google Play 安装的版本，并检查网络。"); }
  if (dialog.open && !plusBusy) draw();
}
