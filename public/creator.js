// Short videos: what to make, which products to show, and how each video did. Publishing goes through the phone's
// own share screen, or the site's upload page, so no password or sign-in is ever kept here.
const creatorPage = $("creatorPage"), videoStates = [["idea", "想法"], ["filming", "在拍"], ["ready", "可以发"], ["posted", "已发"]];
let creatorTab = "home", creatorState = "idea", creatorOrder = "commission", creatorMonth = "";
const creatorVideos = () => state.videos || [], creatorProducts = () => state.products || [], creatorAccounts = () => state.videoAccounts || [];
const nameIn = (list, id) => list.find(entry => entry.id === id)?.name || "";
// What one sale earns.
const saleEarns = product => (product.price || 0) * (product.rate || 0) / 100;

function openCreator(tab = "home") {
  creatorTab = tab;
  libraryDialog.close();
  if (view === 13) renderCreator(); else show(13);
  scrollTo(0, 0);
}
function renderCreator() {
  creatorPage.hidden = view !== 13;
  document.body.classList.toggle("creator-open", view === 13);
  if (view !== 13) return creatorPage.replaceChildren();
  const top = element("div", "", "money-top"), back = button("", () => openWorkspaceMode("home"), "money-icon"), people = button("", () => openCreator("accounts"), "money-icon");
  back.append(workspaceIcon("house"));
  back.setAttribute("aria-label", tr("首页"));
  people.append(workspaceIcon("users"));
  people.setAttribute("aria-label", tr("账号"));
  if (creatorTab === "accounts") people.setAttribute("aria-current", "page");
  top.append(back, element("b", tr("短视频"), "money-title"), people);
  const body = element("div", "", "money-body"), bar = element("div", "", "money-bar");
  body.append(...{ home: creatorHomePage, market: creatorMarketPage, videos: creatorVideoPage, products: creatorProductPage, results: creatorResultPage, teardowns: creatorTeardownPage, accounts: creatorAccountPage, social: creatorSocialPage }[creatorTab]());
  bar.setAttribute("role", "group");
  for (const [tab, label, icon] of [["home", "总览", "house"], ["market", "市场", "trending-up"], ["teardowns", "拆解", "lightbulb"], ["videos", "视频", "video"], ["products", "选品", "package"], ["results", "数据", "chart-column"]]) {
    const tile = moneyTile(label, () => openCreator(tab), icon);
    if (tab === creatorTab) tile.setAttribute("aria-current", "page");
    bar.append(tile);
  }
  creatorPage.replaceChildren(top, body, bar);
  if (["home", "results", "market", "social"].includes(creatorTab)) return;
  const [label, open] = { videos: ["加视频", openVideoForm], products: ["加商品", openProductForm], accounts: ["加账号", openVideoAccount], teardowns: ["拆解视频", openTeardown] }[creatorTab];
  const add = button("＋", () => open(), "money-add");
  add.setAttribute("aria-label", tr(label));
  creatorPage.append(add);
}
function creatorRow(icon, title, detail, value, below, action) {
  const row = button("", action, "money-row"), label = element("span"), amount = element("span", "", "money-amount");
  label.append(element("b", title), element("small", detail));
  amount.append(element("b", value), element("small", below));
  row.append(element("i", icon), label, amount);
  return row;
}
const creatorEmpty = text => { const box = element("div", "", "money-empty"); box.append(element("p", tr(text))); return box; };

function creatorVideoPage() {
  const tabs = element("div", "", "money-tabs"), list = element("div", "", "money-list");
  for (const [id, label] of videoStates) {
    const tab = button("", () => { creatorState = id; renderCreator(); }), count = creatorVideos().filter(video => video.state === id).length;
    tab.textContent = tr(label) + (count ? ` ${count}` : "");
    tab.setAttribute("aria-pressed", String(id === creatorState));
    tabs.append(tab);
  }
  const videos = creatorVideos().filter(video => video.state === creatorState)
    .sort((a, b) => creatorState === "posted" ? b.date.localeCompare(a.date) : (a.date || "9").localeCompare(b.date || "9"));
  for (const video of videos) {
    const row = creatorRow("", video.name, [nameIn(creatorProducts(), video.product), nameIn(creatorAccounts(), video.account)].filter(Boolean).join(" · "),
      video.state === "posted" ? chartNumber(video.views || 0) : video.date ? shortDate(dayStart(video.date)) : "", video.state === "posted" ? tr("播放") : video.date ? video.date < iso() ? tr("过了日期") : tr("要发") : "", () => openVideoForm(video));
    const cover = row.querySelector("i");
    cover.className = "shorts-cover";
    cover.dataset.tone = String([...video.id].reduce((sum, letter) => sum + letter.codePointAt(0), 0) % 5);
    cover.append(workspaceIcon("video"));
    row.classList.add("shorts-video");
    if (video.state !== "posted" && video.date && video.date < iso()) row.classList.add("is-late");
    if (video.state === "posted" && video.commission) row.querySelector("small").before(element("em", `${money(video.commission)} · ${chartNumber(video.orders || 0)} ${tr("订单")}`));
    list.append(row);
  }
  return [tabs, videos.length ? list : creatorEmpty("这里还没有视频。按 ＋ 加一条。")];
}
function creatorProductPage() {
  const list = element("div", "", "money-list"), products = [...creatorProducts()].sort((a, b) => saleEarns(b) - saleEarns(a));
  for (const product of products) {
    const made = creatorVideos().filter(video => video.product === product.id).length;
    list.append(creatorRow("📦", product.name, [money(product.price || 0), `${product.rate || 0}%`, product.sold ? `${tr("卖出")} ${chartNumber(product.sold)}` : "", made ? `${tr("视频")} ${made}` : ""].filter(Boolean).join(" · "),
      money(saleEarns(product)), tr("每单赚"), () => openProductForm(product)));
  }
  return products.length ? [element("p", tr("每单赚得最多的排在前面。"), "money-hint"), list] : [creatorEmpty("把看中的商品记下来，会算出每单赚多少。")];
}
function creatorResultPage() {
  const posted = creatorVideos().filter(video => video.state === "posted"), months = [...new Set(posted.map(video => video.date.slice(0, 7)))].sort().reverse();
  if (!posted.length) return [creatorEmpty("视频发了以后，把播放和佣金填进去，这里会排出哪条最好。")];
  if (!months.includes(creatorMonth)) creatorMonth = "";
  const month = document.createElement("select"), order = document.createElement("select"), filters = element("div", "", "money-filters");
  month.setAttribute("aria-label", tr("月份"));
  order.setAttribute("aria-label", tr("排序"));
  month.add(new Option(tr("全部时间"), ""));
  for (const value of months) month.add(new Option(monthName(value), value));
  for (const [id, label] of [["commission", "佣金"], ["orders", "订单"], ["views", "播放"], ["likes", "点赞"]]) order.add(new Option(tr(label), id));
  month.value = creatorMonth; order.value = creatorOrder;
  month.onchange = () => { creatorMonth = month.value; renderCreator(); };
  order.onchange = () => { creatorOrder = order.value; renderCreator(); };
  filters.append(month, order);
  const videos = posted.filter(video => video.date.startsWith(creatorMonth)), sum = (list, key) => Math.round(list.reduce((total, video) => total + (video[key] || 0), 0) * 100) / 100;
  const show = value => creatorOrder === "commission" ? money(value) : chartNumber(value);
  const sums = element("div", "", "money-sums");
  for (const [label, value] of [["播放", chartNumber(sum(videos, "views"))], ["订单", chartNumber(sum(videos, "orders"))], ["佣金", money(sum(videos, "commission"))]]) {
    const box = element("div");
    box.append(element("small", tr(label)), element("b", value));
    sums.append(box);
  }
  const ranking = (title, icon, rows) => {
    const card = element("section", "", "money-card"), most = Math.max(...rows.map(row => row.value), 1);
    card.append(element("h3", tr(title)));
    for (const row of rows.sort((a, b) => b.value - a.value).slice(0, 10)) {
      const line = button("", row.open, "money-share"), share = element("span", "", "money-share-bar");
      share.style.setProperty("--share", row.value / most);
      line.append(element("i", icon), element("b", row.name), element("span", show(row.value)), share);
      card.append(line);
    }
    return card;
  };
  const groups = (list, key, open) => list.map(entry => ({ name: entry.name, value: sum(videos.filter(video => video[key] === entry.id), creatorOrder), open: () => open(entry) })).filter(row => row.value);
  const cards = [ranking("视频排行", "🎬", videos.map(video => ({ name: video.name, value: video[creatorOrder] || 0, open: () => openVideoForm(video) })))];
  for (const [title, icon, rows] of [["商品排行", "📦", groups(creatorProducts(), "product", openProductForm)], ["账号排行", "👤", groups(creatorAccounts(), "account", openVideoAccount)]]) if (rows.length) cards.push(ranking(title, icon, rows));
  return [filters, sums, ...cards];
}
function creatorAccountPage() {
  const list = element("div", "", "money-list");
  for (const account of creatorAccounts()) {
    const posted = creatorVideos().filter(video => video.account === account.id && video.state === "posted").length;
    const { done } = accountWeek(account), row = creatorRow("👤", account.name, [account.topic, account.viewers, account.note].filter(Boolean).join(" · "),
      account.weekly ? `${done} / ${account.weekly}` : String(posted), tr(account.weekly ? "这个星期" : "已发"), () => openVideoAccount(account)), advice = accountAdvice(account);
    list.append(row);
    if (!advice.length) continue;
    const card = element("div", "", "studio-advice");
    card.append(...advice.map(text => element("p", text)), button("写脚本", () => openScriptWriter({ account })));
    list.append(card);
  }
  return [element("p", tr("这里只记账号名字和目标，请不要写密码。发视频请到「社交平台」。"), "money-hint"),
    creatorAccounts().length ? list : creatorEmpty("按 ＋ 加上你的 TikTok 账号。")];
}

// One form for a video, a product or an account.
function creatorForm(title, key, old, fields, extra = [], base = old) {
  const form = element("form", "", "money-form"), save = element("button", tr("保存"), "primary"), actions = element("div", "", "feature-links");
  const read = () => {
    const made = { ...base, ...old, id: old?.id || crypto.randomUUID(), created: old?.created || Date.now() };
    for (const [name, control] of Object.entries(fields)) made[name] = control.type === "number" ? control.valueAsNumber || 0 : control.value.trim();
    return made;
  };
  const store = async () => {
    if (!form.reportValidity()) return null;
    const made = read();
    if (key === "videos" && made.state === "posted") made.date ||= iso();
    if (!await changeSoon(data => {
      const list = data[key] ||= [], at = list.findIndex(entry => entry.id === made.id);
      if (at < 0) list.unshift(made); else list[at] = made;
    })) { backupStatus("保存失败，请重试"); return null; }
    return old = made;
  };
  actions.append(save, ...extra.map(([label, action]) => button(label, async () => { const made = await store(); if (made) await action(made); })));
  if (old) actions.append(button("删除", () => { libraryDialog.close(); removeFrom(key, old.id, old.name, renderCreator); }, "danger"));
  form.onsubmit = async event => {
    event.preventDefault();
    save.disabled = true;
    const made = await store();
    save.disabled = false;
    if (!made) return;
    if (key === "videos") creatorState = made.state;
    libraryDialog.close();
    renderCreator();
  };
  dialogContent(title, form);
  return { form, actions };
}
const creatorField = (value, more = {}) => Object.assign(document.createElement("input"), { type: "text", maxLength: 200, value: value ?? "", ...more });
const creatorNumber = (value, more = {}) => creatorField(value || "", { type: "number", min: "0", step: "1", inputMode: "numeric", ...more });
function creatorSelect(list, value, none) {
  const control = document.createElement("select");
  if (none) control.add(new Option(tr(none), ""));
  for (const [id, name] of list) control.add(new Option(name, id));
  control.value = list.some(([id]) => id === value) ? value : none ? "" : list[0][0];
  return control;
}
function openVideoForm(video) {
  const caption = document.createElement("textarea");
  Object.assign(caption, { rows: 5, maxLength: 2200, value: video?.caption || "", placeholder: tr("文案和 #标签") });
  const fields = {
    name: creatorField(video?.name, { required: true, maxLength: 100 }), caption,
    script: Object.assign(document.createElement("textarea"), { rows: 6, maxLength: 3000, value: video?.script || "", placeholder: tr("一行一个镜头：拍什么 | 屏幕上的字") }),
    state: creatorSelect(videoStates.map(([id, name]) => [id, tr(name)]), video?.state || creatorState),
    account: creatorSelect(creatorAccounts().map(entry => [entry.id, entry.name]), video?.account ?? creatorAccounts()[0]?.id, "未选"),
    product: creatorSelect(creatorProducts().map(entry => [entry.id, entry.name]), video?.product, "没有商品"),
    date: creatorField(video?.date, { type: "date" }),
    views: creatorNumber(video?.views), likes: creatorNumber(video?.likes), orders: creatorNumber(video?.orders),
    commission: creatorNumber(video?.commission, { step: "0.01", inputMode: "decimal" }),
  };
  const { form, actions } = creatorForm(video ? "改视频" : "加视频", "videos", video, fields, [["AI 写脚本", made => openScriptWriter({ video: made })], ["生成视频", openVideoMaker], ["发布到平台", openFreePost], ["去 TikTok 发布", publishVideo], ["让 AI 讨论", made => openCouncil(copyForLanguage(`这条短视频「${made.name}」怎样拍会更好？`, `How can the short video "${made.name}" be better?`, `Bagaimana video "${made.name}" boleh jadi lebih baik?`), [made.caption, productOf(made.product)].filter(Boolean).join(" · "))]]);
  const labels = { name: "标题", caption: "文案", script: "镜头", state: "进度", account: "账号", product: "商品", date: "哪天发", views: "播放", likes: "点赞", orders: "订单", commission: "佣金" }, rows = {};
  for (const [name, control] of Object.entries(fields)) form.append(rows[name] = moneyField(labels[name], control));
  form.append(actions);
  const results = () => { for (const name of ["views", "likes", "orders", "commission"]) rows[name].hidden = fields.state.value !== "posted"; };
  fields.state.onchange = results;
  results();
}
const productOf = id => { const product = creatorProducts().find(entry => entry.id === id); return product ? productFacts(product) : ""; };
async function publishVideo(video) {
  // Copying starts first, because it is refused once another page is in front.
  const copied = copyAIPrompt(video.caption || video.name, window.ownNotedShareVideo ? "" : "tiktok").then(() => true, () => false);
  if (window.ownNotedShareVideo) {
    await copied;
    backupStatus("选好视频后，再选 TikTok。");
    if (!await window.ownNotedShareVideo(video.caption || video.name).catch(() => false)) return backupStatus("没有选视频。");
  }
  backupStatus(await copied ? "文案已复制，在 TikTok 长按就能贴上。发好后把进度改成「已发」。" : "无法复制文案，请自己复制。");
}
function openProductForm(product) {
  const fields = {
    name: creatorField(product?.name, { required: true, maxLength: 100 }),
    price: creatorNumber(product?.price, { step: "0.01", inputMode: "decimal" }),
    rate: creatorNumber(product?.rate, { step: "0.1", max: "100", inputMode: "decimal" }),
    sold: creatorNumber(product?.sold), link: creatorField(product?.link, { type: "url", maxLength: 1000, placeholder: "https://" }), note: creatorField(product?.note),
  };
  const { form, actions } = creatorForm(product ? "改商品" : "加商品", "products", product, fields, [["让 AI 讨论", made => openCouncil(copyForLanguage(`要不要带货「${made.name}」？视频怎样拍？`, `Should I sell "${made.name}" with short videos, and how?`, `Patutkah saya jual "${made.name}" dengan video pendek, dan bagaimana?`), productFacts(made))]]);
  const labels = { name: "名称", price: "售价", rate: "佣金 %", sold: "已卖出", link: "链接", note: "备注" };
  for (const [name, control] of Object.entries(fields)) form.append(moneyField(labels[name], control));
  form.append(actions);
}
function openVideoAccount(account) {
  const fields = { place: creatorSelect(Object.entries(accountPlaces).map(([id, [name]]) => [id, name]), account?.place || "tiktok"), name: creatorField(account?.name, { required: true, maxLength: 60, placeholder: "@" }), topic: creatorField(account?.topic, { placeholder: tr("例如：上班族省钱") }), viewers: creatorField(account?.viewers, { placeholder: tr("例如：25 到 35 岁的上班族") }),
    goal: creatorSelect(accountGoals.map(([id, name]) => [id, tr(name)]), account?.goal, "未选"), weekly: creatorNumber(account?.weekly, { max: "70" }), note: creatorField(account?.note) };
  const { form, actions } = creatorForm(account ? "改账号" : "加账号", "videoAccounts", account, fields);
  form.append(moneyField("平台", fields.place), moneyField("名称", fields.name), moneyField("拍什么内容", fields.topic), moneyField("给谁看", fields.viewers), moneyField("目标", fields.goal), moneyField("每星期几条", fields.weekly), moneyField("备注", fields.note), actions);
}
