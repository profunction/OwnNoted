// A ranking of what sells, built from lists the person copies or downloads. Nothing is fetched from other sites here.
const marketPlaces = { MY: ["马来西亚", "MYR"], SG: ["新加坡", "SGD"] };
// Four rankings. "orders" are the ways each one can be sorted, and the first is the usual one.
const marketBoards = {
  product: { label: "商品", orders: ["sold", "value", "earns", "growth"], fields: ["price", "rate", "sold", "value", "shop", "category"], name: [/product.?name|商品名|商品标题|nama produk/i, /name|title|nama|名称|标题/i, /product|produk|商品/i] },
  video: { label: "爆款视频", orders: ["views", "value", "sold", "growth"], fields: ["views", "sold", "value", "creator"], name: [/video.?(?:title|name|desc|caption)|视频(?:标题|名|描述)/i, /title|caption|description|标题|文案/i, /video|视频/i] },
  creator: { label: "达人", orders: ["value", "sold", "followers", "growth"], fields: ["followers", "sold", "value", "category"], name: [/handle|user.?name|creator.?name|达人(?:名|昵称)/i, /creator|nick.?name|influencer|达人|昵称/i, /name|nama|名称/i] },
  shop: { label: "店铺", orders: ["value", "sold", "growth"], fields: ["sold", "value", "category"], name: [/(?:shop|store|seller).?name|店铺名|nama kedai/i, /shop|store|seller|kedai|店铺/i, /name|nama|名称/i] },
};
const marketFields = {
  price: ["售价", [/price|harga|售价|价格|单价/i]], rate: ["佣金 %", [/commission.?rate|佣金率|kadar komisen/i, /commission.*%|佣金.*%/i]],
  sold: ["7 天卖出", [/sold|terjual|销量|卖出|已售/i, /orders?|pesanan|订单/i, /sales.?volum/i]], value: ["销售额", [/revenue|gmv|销售额|成交额|hasil/i, /^(?:total )?sales$/i]],
  views: ["播放", [/views?\b|plays?\b|播放|tontonan/i]], followers: ["粉丝", [/followers?|粉丝|pengikut/i]],
  shop: ["店铺", [/(?:shop|store|seller).?name|店铺名/i, /^(?:shop|store|seller|kedai|店铺)$/i]], category: ["类别", [/categor|kategori|类目|类别|分类/i]], creator: ["达人", [/creator|handle|达人/i]],
};
const marketTexts = ["shop", "category", "creator"], marketPrices = { "": [0, Infinity], "0": [0, 20], "20": [20, 50], "50": [50, 100], "100": [100, Infinity] };
let marketRegion = "", marketOrder = "sold", marketWords = "", marketBoard = "product", marketCategory = "", marketRange = "";
const marketList = () => state.market || [];
const marketMoney = (amount, region) => signOf(marketPlaces[region][1]) + new Intl.NumberFormat(appLocale(), { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(amount);
const marketMain = entry => entry.sold || entry.value || entry.views || 0;
const marketGrowth = entry => entry.before ? (marketMain(entry) - entry.before) / entry.before * 100 : null;
const marketValue = entry => entry.value || (entry.sold || 0) * (entry.price || 0);
const marketKind = entry => entry.kind || "product";
const marketName = name => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

const marketNumber = "(\\d[\\d,]*(?:\\.\\d+)?)\\s*(k|m|万|千)?(?![\\p{L}\\d])", marketSold = "(?:sold|orders?|sales|terjual|pesanan|已售|卖出|订单|销量|件|单)";
const marketPrice = new RegExp("(?:RM|MYR|S\\$|SGD|\\$)\\s*" + marketNumber, "iu");
const marketCount = new RegExp(`^(?:[^\\d]{0,20}${marketSold}\\s*[:：]?\\s*)?${marketNumber}\\+?\\s*(?:[^\\d]{0,14}${marketSold}.{0,12})?$`, "iu");
const marketAmount = found => Math.round(Number(found[1].replace(/,/g, "")) * ({ k: 1e3, 千: 1e3, m: 1e6, 万: 1e4 }[found[2]?.toLowerCase()] || 1) * 100) / 100;
// Copied tables arrive as one line per row, or as one line per cell, so each part is read by what it looks like.
function readMarketText(text) {
  const entries = [], hasRate = /commission|komisen|佣金/i.test(text);
  let now = null;
  const close = () => { if (now?.name && (now.price || now.sold)) entries.push(now); now = null; };
  const parts = text.split(/\n/).flatMap(line => line.replace(new RegExp(marketPrice.source, "giu"), "\t$&\t").replace(/\s(?=(?:已售|卖出|佣金|commission|komisen)|[+-]?\d+(?:\.\d+)?\s*%\s*$)/gi, "\t").split(/\t|\s{3,}|\s[|·•]\s/)).map(part => part.replace(/^[\s,;|·•–-]+|[\s;|·•–]+$/g, "")).filter(Boolean);
  for (const whole of parts) {
    // "7-day orders" is a heading, not seven orders.
    const part = whole.replace(/\d+\s*-?\s*(?:days?|hari|天)(?![a-z])\s*/i, "");
    if (!part) continue;
    const price = part.match(marketPrice), rate = part.match(/^(?:[^\d%+-]{0,20})(\d+(?:\.\d+)?)\s*%(?:\s*\D{0,14})?$/), count = part.match(marketCount);
    if (price && price[0] === part) { if (now && !now.price) now.price = marketAmount(price); }
    else if (rate) { if (now && hasRate && !now.rate) now.rate = Math.min(100, Number(rate[1])); }
    else if (count) { if (now && !now.sold && (now.price || new RegExp(marketSold, "iu").test(part))) now.sold = Math.round(marketAmount(count)); }
    else if ((part.match(/\p{L}/gu) || []).length > 2 && !/%/.test(part.slice(-1))) {
      if (now && (now.price || now.sold)) close();
      // A category or a shop beside the name is usually the shorter one.
      if (!now) now = { name: "", price: 0, sold: 0, rate: 0 };
      if (part.length > now.name.length) now.name = part.replace(/^#?\d{1,3}[.)]?\s+(?=\p{L})/u, "").slice(0, 100);
    }
  }
  close();
  return entries;
}
// A table with a heading for each column, from a file or copied from a page.
function readMarketRows(rows, kind = "product") {
  const board = marketBoards[kind], unusable = /\bid\b|url|link|image|picture|图片|链接|编号/i;
  const place = (cells, words, not) => { for (const word of words) { const at = cells.findIndex(cell => word.test(String(cell)) && !not?.test(String(cell))); if (at >= 0) return at; } return -1; };
  const at = rows.findIndex(cells => cells.length > 1 && place(cells, board.name, unusable) >= 0 && board.fields.some(field => !marketTexts.includes(field) && place(cells, marketFields[field][1]) >= 0));
  if (at < 0) return kind === "product" ? readMarketText(rows.map(cells => cells.join("\t")).join("\n")) : [];
  const head = rows[at], name = place(head, board.name, unusable);
  const columns = Object.fromEntries(board.fields.map(field => [field, place(head, marketFields[field][1], marketTexts.includes(field) ? unusable : null)]).filter(([, column]) => column >= 0 && column !== name));
  const number = value => { const found = String(value ?? "").match(new RegExp(marketNumber, "iu")); return found ? marketAmount(found) : 0; };
  return rows.slice(at + 1).map(cells => {
    const entry = { name: String(cells[name] ?? "").trim().replace(/\s+/g, " ").slice(0, 100), ...(kind === "product" && { price: 0, sold: 0, rate: 0 }) };
    for (const [field, column] of Object.entries(columns)) {
      const cell = cells[column];
      if (marketTexts.includes(field)) { const text = String(cell ?? "").trim().slice(0, 60); if (text) entry[field] = text; continue; }
      const amount = number(cell);
      // Some files write 10% as 0.1.
      entry[field] = field === "rate" ? Math.min(100, amount && amount < 1 && !/%/.test(cell) ? amount * 100 : amount) : ["price", "value"].includes(field) ? amount : Math.round(amount);
    }
    return entry;
  }).filter(entry => entry.name && (entry.price || marketMain(entry) || entry.followers));
}
function readMarketPaste(text, kind) {
  const rows = text.split(/\r?\n/).filter(line => line.trim()).map(line => line.split("\t").map(cell => cell.trim()));
  if (kind !== "product") return readMarketRows(rows, kind);
  // A copied heading only helps when the rows below have the same columns.
  const found = rows[0]?.length > 2 && rows.slice(1).every(cells => cells.length === rows[0].length) ? readMarketRows(rows) : [];
  return found.length ? found : readMarketText(text);
}
// The first sheet of an Excel file, as rows of text.
async function readSheet(file) {
  await loadExtra("jszip.js");
  const zip = await JSZip.loadAsync(await file.arrayBuffer()), parse = async path => new DOMParser().parseFromString(await zip.file(path)?.async("string") || "<none/>", "text/xml");
  const words = [...(await parse("xl/sharedStrings.xml")).getElementsByTagName("si")].map(entry => [...entry.getElementsByTagName("t")].map(part => part.textContent).join(""));
  const sheet = Object.keys(zip.files).filter(path => /^xl\/worksheets\/[^/]+\.xml$/.test(path)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }))[0];
  return [...(await parse(sheet)).getElementsByTagName("row")].slice(0, 3000).map(row => {
    const cells = [];
    for (const cell of row.getElementsByTagName("c")) {
      const letters = (cell.getAttribute("r") || "").replace(/\d/g, ""), at = letters ? [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1 : cells.length;
      const value = cell.getElementsByTagName("v")[0]?.textContent ?? "";
      if (at < 200) cells[at] = cell.getAttribute("t") === "s" ? words[Number(value)] ?? "" : value || [...cell.getElementsByTagName("t")].map(part => part.textContent).join("");
    }
    return Array.from(cells, cell => cell ?? "");
  });
}

function marketFigure(entry, order) {
  const count = value => value ? chartNumber(value) : "—", growth = marketGrowth(entry), money = value => value ? marketMoney(Math.round(value * 100) / 100, entry.region) : "—";
  return { sold: [count(entry.sold), "7 天卖出"], value: [money(Math.round(marketValue(entry))), entry.value ? "销售额" : "估算"], earns: [money(saleEarns(entry)), "每单赚"],
    views: [count(entry.views), "播放"], followers: [count(entry.followers), "粉丝"], growth: [growth === null ? "—" : marketRise(growth), "比上次"] }[order];
}
const marketRise = growth => `${growth >= 0 ? "▲" : "▼"} ${chartNumber(Math.abs(Math.round(growth)))}%`;
function marketTabs(entries, chosen, choose, name = "money-tabs") {
  const tabs = element("div", "", name);
  for (const [id, label] of entries) {
    const tab = button(label, () => { choose(id); renderCreator(); });
    tab.setAttribute("aria-pressed", String(id === chosen));
    tabs.append(tab);
  }
  return tabs;
}
function creatorMarketPage() {
  marketRegion ||= homeCurrency() === "SGD" ? "SG" : "MY";
  const live = marketBoard === "live", board = marketBoards[live ? "product" : marketBoard], all = marketList().filter(entry => entry.region === marketRegion && marketKind(entry) === marketBoard);
  const tabs = marketTabs(Object.entries(marketPlaces).map(([id, [label]]) => [id, label]), marketRegion, id => { marketRegion = id; marketCategory = ""; });
  const boards = marketTabs([["live", "自动爆款榜"], ...Object.entries(marketBoards).map(([id, entry]) => [id, entry.label])], marketBoard, id => { marketBoard = id; if (id !== "live") marketOrder = marketBoards[id].orders[0]; marketCategory = marketRange = ""; }, "money-codes market-boards");
  if (live) return [tabs, boards, ...hotBoardPage()];
  const links = element("div", "", "market-links");
  for (const [label, address] of marketLinks[marketRegion]) links.append(marketLink(tr(label), address));
  const add = element("div", "", "feature-links");
  add.append(button("放进新的榜单", openMarketImport, "primary"), button("自己加一个", () => openMarketEntry(null)));
  if (!all.length) return [tabs, boards, links, add, creatorEmpty("先打开上面的热卖榜，把整张表复制下来，再按「放进新的榜单」贴上，这里就会排出来。")];
  if (!board.orders.includes(marketOrder)) marketOrder = board.orders[0];
  const order = document.createElement("select"), search = document.createElement("input"), filters = element("div", "", "money-filters market-filters"), body = element("div");
  order.setAttribute("aria-label", tr("排序"));
  const names = { sold: "7 天卖最多", value: "销售额（估算）", earns: "每单赚", growth: "升得最快", views: "播放最多", followers: "粉丝最多" };
  for (const id of board.orders) order.add(new Option(tr(names[id]), id));
  order.value = marketOrder;
  Object.assign(search, { type: "search", value: marketWords, placeholder: tr("搜索") });
  search.setAttribute("aria-label", tr("搜索"));
  filters.append(search, order);
  const categories = [...new Set(all.map(entry => entry.category).filter(Boolean))].sort();
  const choice = (label, entries, value, change) => {
    const select = document.createElement("select");
    select.setAttribute("aria-label", tr(label));
    for (const [id, text] of entries) select.add(new Option(text, id));
    select.value = value;
    select.onchange = () => { change(select.value); draw(); };
    filters.append(select);
  };
  if (!categories.includes(marketCategory)) marketCategory = "";
  if (categories.length) choice("类别", [["", tr("全部类别")], ...categories.map(name => [name, name])], marketCategory, value => { marketCategory = value; });
  if (marketBoard === "product") choice("价格", Object.entries(marketPrices).map(([id, [low, high]]) => [id, !id ? tr("全部价格") : high === Infinity ? `${marketMoney(low, marketRegion)}+` : `${marketMoney(low, marketRegion)}–${high}`]), marketRange, value => { marketRange = value; });
  const latest = all.map(entry => entry.date).sort().at(-1), first = all.map(entry => iso(new Date(entry.created || 0))).sort()[0];
  const draw = () => {
    const score = { sold: entry => entry.sold || 0, value: marketValue, earns: saleEarns, growth: entry => marketGrowth(entry) ?? -Infinity, views: entry => entry.views || 0, followers: entry => entry.followers || 0 }[marketOrder];
    const words = marketWords.trim().toLowerCase(), [low, high] = marketPrices[marketRange];
    const rows = all.filter(entry => [entry.name, entry.shop, entry.creator].some(text => text?.toLowerCase().includes(words)) && (!marketCategory || entry.category === marketCategory) && (!marketRange || (entry.price >= low && entry.price < high)))
      .sort((a, b) => score(b) - score(a) || marketMain(b) - marketMain(a));
    const list = element("div", "", "money-list market-list");
    rows.slice(0, 100).forEach((entry, index) => {
      const growth = marketGrowth(entry), fresh = entry.created && iso(new Date(entry.created)) === latest && first < latest;
      const [value, below] = marketFigure(entry, marketOrder);
      const row = creatorRow(String(index + 1), entry.name, [fresh ? tr("新上榜") : "", entry.price ? marketMoney(entry.price, entry.region) : "", entry.rate ? `${tr("佣金")} ${entry.rate}%` : "", entry.creator || entry.shop || "", marketOrder !== "value" && entry.value ? marketMoney(Math.round(entry.value), entry.region) : "", entry.date < latest ? shortDate(dayStart(entry.date)) : ""].filter(Boolean).join(" · "), value, tr(below), () => openMarketEntry(entry));
      if (marketOrder !== "growth" && growth !== null) row.querySelector(".money-amount").append(element("small", marketRise(growth), growth >= 0 ? "money-in" : "money-out"));
      if (entry.log?.length > 1) { row.querySelector(".money-amount").before(sparkLine(entry.log.slice(-14).map(([, amount]) => amount))); row.classList.add("has-spark"); }
      list.append(row);
    });
    body.replaceChildren(rows.length ? list : creatorEmpty("没有找到。"));
  };
  order.onchange = () => { marketOrder = order.value; draw(); };
  search.oninput = () => { marketWords = search.value; draw(); };
  draw();
  const sums = element("div", "", "money-sums"), total = key => all.reduce((sum, entry) => sum + key(entry), 0), seen = marketBoard === "video";
  for (const [label, value] of [[board.label, chartNumber(all.length)], seen ? ["播放", chartNumber(total(entry => entry.views || 0))] : ["7 天卖出", chartNumber(total(entry => entry.sold || 0))], ["估算销售额", marketMoney(Math.round(total(marketValue)), marketRegion)]]) {
    const box = element("div");
    box.append(element("small", tr(label)), element("b", value));
    sums.append(box);
  }
  const old = Math.round((dayStart(iso()) - dayStart(latest)) / 864e5);
  return [tabs, boards, element("p", `${tr("最新的榜单")}：${shortDate(dayStart(latest))}${old > 0 ? ` · ${tr("要最新的，请再放进一次。")}` : ""}`, "money-hint"), sums, links, add, filters, body];
}
function marketLink(label, address) {
  const link = element("a", label + " ↗");
  return Object.assign(link, { href: address, target: "_blank", rel: "noopener noreferrer" });
}
function openMarketImport() {
  const words = document.createElement("textarea"), kind = marketBoard, examples = { product: "1\tLip Gloss\tRM12.90\t8.5K", video: "Video title\tCreator\tViews\tRevenue", creator: "Creator\tFollowers\tRevenue", shop: "Shop\tItems sold\tRevenue" };
  Object.assign(words, { rows: 8, placeholder: `${tr("例如：")}\n${examples[kind].replace(/\t/g, "  ")}` });
  words.setAttribute("aria-label", tr("榜单的文字"));
  const read = entries => entries.length ? checkMarket(entries.slice(0, 300), kind) : backupStatus(kind === "product" ? "没有找到商品。每个商品要有名称，还有价格或销量。" : "没有读到。复制时请连标题那一行一起选，或用下载好的表格。");
  dialogContent("放进新的榜单", element("p", `${tr(marketBoards[kind].label)} · ${tr("在热卖榜的网页长按，选好整张表再复制，然后贴在这里。")}`), words, button("读取文字", () => read(readMarketPaste(words.value, kind)), "primary"),
    element("h3", tr("或选下载好的表格")), button("选 Excel 或 CSV 文件", () => chooseFile(".csv,.xlsx,text/csv,text/comma-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", async file => {
      try {
        if (file.size > 20e6) throw Error("size");
        const zipped = new Uint8Array(await file.slice(0, 2).arrayBuffer()).join() === "80,75";
        read(readMarketRows(zipped ? await readSheet(file) : Papa.parse((await file.text()).replace(/^\ufeff/, ""), { skipEmptyLines: "greedy" }).data, kind));
      } catch (error) { console.warn("Market:", error.message); backupStatus("这个文件读不到，请换 CSV 再试。"); }
    })));
}
// Every day keeps one point, so the rise and fall can be drawn.
function marketStep(entry, today) {
  const log = (entry.log || []).filter(([date]) => date !== today);
  if (marketMain(entry)) log.push([today, marketMain(entry), Math.round(marketValue(entry))]);
  entry.log = log.slice(-90);
}
function checkMarket(found, kind = "product") {
  const region = marketRegion, rows = [...new Map(found.map(entry => [marketName(entry.name), entry])).values()].map(entry => ({ ...entry, take: true })), list = element("div", "", "statement-list");
  const save = button("", async () => {
    save.disabled = true;
    const today = iso(), taken = rows.filter(row => row.take), before = structuredClone(marketList());
    if (!await changeSoon(data => {
      const board = data.market ||= [];
      for (const { take, ...entry } of taken) {
        let old = board.find(other => other.region === region && marketKind(other) === kind && marketName(other.name) === marketName(entry.name));
        if (!old) board.push(old = { ...entry, id: crypto.randomUUID(), kind, region, date: today, created: Date.now() });
        else {
          if (!old.log) marketStep(old, old.date);
          // Two lists on one day are still compared with the day before.
          if (old.date < today && marketMain(old)) old.before = marketMain(old);
          for (const [field, value] of Object.entries(entry)) if (field !== "name" && value) old[field] = value;
          old.date = today;
        }
        marketStep(old, today);
      }
    })) { save.disabled = false; return backupStatus("保存失败，请重试"); }
    libraryDialog.close();
    openCreator("market");
    offerUndo(`${tr("记好了")} · ${taken.length}`, data => { data.market = before; }, renderCreator);
  }, "primary");
  const count = () => { const number = rows.filter(row => row.take).length; save.textContent = `${tr("放进榜单")} (${number})`; save.disabled = !number; };
  for (const row of rows) {
    const line = element("div", "", "statement-row"), label = element("label"), take = document.createElement("input"), text = element("span");
    Object.assign(take, { type: "checkbox", checked: true });
    take.onchange = () => { row.take = take.checked; count(); };
    text.append(element("span", row.name), element("small", ["sold", "views", "followers", "rate", "creator", "shop"].filter(field => row[field]).map(field => field === "rate" ? `${tr("佣金")} ${row.rate}%` : typeof row[field] === "string" ? row[field] : `${tr(marketFields[field][0])} ${chartNumber(row[field])}`).join(" · ")));
    label.append(take, text, element("b", row.price || row.value ? marketMoney(row.price || row.value, region) : "—"));
    line.append(label);
    list.append(line);
  }
  count();
  dialogContent("看一下再记", element("p", `${tr("找到")} ${rows.length} ${tr("个。请看名称和数字对不对，不要的就取消打勾。")}`), save, list);
}
function openMarketEntry(entry) {
  const kind = entry ? marketKind(entry) : marketBoard, board = marketBoards[kind], start = entry || { kind, region: marketRegion, date: iso() };
  const fields = { name: creatorField(start.name, { required: true, maxLength: 100 }) };
  for (const field of board.fields) fields[field] = marketTexts.includes(field) ? creatorField(start[field], { maxLength: 60 }) : creatorNumber(start[field], { price: { step: "0.01", inputMode: "decimal" }, value: { step: "0.01", inputMode: "decimal" }, rate: { step: "0.1", max: "100", inputMode: "decimal" } }[field]);
  const next = kind === "product" ? [["加入选品", async made => {
    // Prices are kept in the person's own money.
    const price = Math.round(made.price * (rateBetween(marketPlaces[made.region][1], homeCurrency()) || 1) * 100) / 100;
    if (creatorProducts().some(product => marketName(product.name) === marketName(made.name))) return backupStatus("选品里已经有了。");
    if (!await changeSoon(data => { (data.products ||= []).unshift({ id: crypto.randomUUID(), created: Date.now(), name: made.name, price, rate: made.rate, sold: made.sold, link: "", note: "" }); })) return backupStatus("保存失败，请重试");
    openCreator("products");
    backupStatus("已加入选品。");
  }], ["让 AI 讨论", made => openCouncil(copyForLanguage(`要不要带货「${made.name}」？`, `Should I sell "${made.name}"?`, `Patutkah saya jual "${made.name}"?`), [made.name, made.price && marketMoney(made.price, made.region), made.rate && `${tr("佣金")} ${made.rate}%`, made.sold && `${tr("7 天卖出")} ${chartNumber(made.sold)}`].filter(Boolean).join(" · "))]] : kind === "video" ? [["记成拍片想法", async made => {
    if (!await changeSoon(data => { (data.videos ||= []).unshift({ id: crypto.randomUUID(), created: Date.now(), name: made.name, caption: made.creator ? `${tr("参考")}: ${made.creator}` : "", state: "idea", account: "", product: "", date: "" }); })) return backupStatus("保存失败，请重试");
    creatorState = "idea";
    openCreator("videos");
    backupStatus("已加入拍片想法。");
  }]] : [];
  const { form, actions } = creatorForm(board.label, "market", entry && start, fields, next, start);
  for (const [name, control] of Object.entries(fields)) form.append(moneyField(name === "name" ? "名称" : marketFields[name][0], control));
  form.append(actions);
  if (!entry) return;
  const sums = element("div", "", "money-sums"), chart = element("div"), handle = kind === "creator" && /^@?[\w.]{2,24}$/.test(entry.name);
  for (const order of [...board.orders.filter(order => order !== "growth").slice(0, 2), "growth"]) {
    const box = element("div"), [value, label] = marketFigure(entry, order);
    box.append(element("small", tr(label)), element("b", value));
    sums.append(box);
  }
  const links = element("div", "", "market-links");
  links.append(marketLink(tr("在 TikTok 看"), handle ? `https://www.tiktok.com/@${entry.name.replace("@", "")}` : `https://www.tiktok.com/search?q=${encodeURIComponent(entry.name)}`));
  form.prepend(sums, chart, links);
  if (entry.log?.length > 1) loadExtra("chart.js").then(() => {
    if (chart.isConnected) chart.append(chartPanel(tr("走势"), entry.log.slice(-14).map(([date, value]) => ({ label: `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`, full: shortDate(dayStart(date)), value }))));
  }).catch(() => {});
  else chart.append(element("p", tr("再放进一次更新的榜单，这里就会画出走势。"), "money-hint"));
}
