// A ranking of what sells, built from lists the person copies or downloads. Nothing is fetched from other sites here.
const marketPlaces = { MY: ["马来西亚", "MYR"], SG: ["新加坡", "SGD"] };
let marketRegion = "", marketOrder = "sold", marketWords = "";
const marketList = () => state.market || [];
const marketMoney = (amount, region) => signOf(marketPlaces[region][1]) + new Intl.NumberFormat(appLocale(), { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(amount);
const marketGrowth = entry => entry.before ? (entry.sold - entry.before) / entry.before * 100 : null;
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
function readMarketRows(rows) {
  const place = (cells, words) => cells.findIndex(cell => words.test(String(cell)));
  const at = rows.findIndex(cells => place(cells, /product|name|title|nama|produk|商品|名称|标题/i) >= 0 && place(cells, /price|harga|价|sold|order|sales|terjual|销量|订单/i) >= 0);
  if (at < 0) return readMarketText(rows.map(cells => cells.join("\t")).join("\n"));
  const head = rows[at], find = words => { for (const word of words) { const found = place(head, word); if (found >= 0) return found; } return -1; };
  const name = find([/product.?name|商品名|商品标题|nama produk/i, /name|title|nama|名称|标题/i, /^(?:product|produk|商品)$/i, /product|produk|商品/i]);
  const price = find([/price|harga|售价|价格|单价/i]), sold = find([/sold|terjual|销量|卖出|已售/i, /orders?|pesanan|订单/i, /sales.?volum/i]), rate = find([/commission.?rate|佣金率|kadar komisen/i, /commission.*%|佣金.*%/i]);
  const number = (cells, column) => { const found = column < 0 ? null : String(cells[column] ?? "").match(new RegExp(marketNumber, "iu")); return found ? marketAmount(found) : 0; };
  return rows.slice(at + 1).map(cells => {
    const share = number(cells, rate);
    // Some files write 10% as 0.1.
    return { name: String(cells[name] ?? "").trim().slice(0, 100), price: number(cells, price), sold: Math.round(number(cells, sold)), rate: Math.min(100, share && share < 1 && !/%/.test(cells[rate]) ? share * 100 : share) };
  }).filter(entry => entry.name && (entry.price || entry.sold));
}

function creatorMarketPage() {
  marketRegion ||= homeCurrency() === "SGD" ? "SG" : "MY";
  const tabs = element("div", "", "money-tabs"), all = marketList().filter(entry => entry.region === marketRegion);
  for (const [id, [label]] of Object.entries(marketPlaces)) {
    const tab = button(label, () => { marketRegion = id; renderCreator(); });
    tab.setAttribute("aria-pressed", String(id === marketRegion));
    tabs.append(tab);
  }
  const links = element("div", "", "market-links");
  for (const [label, address] of marketLinks[marketRegion]) {
    const link = element("a", tr(label) + " ↗");
    Object.assign(link, { href: address, target: "_blank", rel: "noopener noreferrer" });
    links.append(link);
  }
  const add = button("放进新的榜单", openMarketImport, "primary");
  if (!all.length) return [tabs, links, add, creatorEmpty("先打开上面的热卖榜，把整张表复制下来，再按「放进新的榜单」贴上，这里就会排出来。")];
  const order = document.createElement("select"), search = document.createElement("input"), filters = element("div", "", "money-filters"), body = element("div");
  order.setAttribute("aria-label", tr("排序"));
  for (const [id, label] of [["sold", "7 天卖最多"], ["value", "销售额（估算）"], ["earns", "每单赚"], ["growth", "升得最快"]]) order.add(new Option(tr(label), id));
  order.value = marketOrder;
  Object.assign(search, { type: "search", value: marketWords, placeholder: tr("搜索") });
  search.setAttribute("aria-label", tr("搜索"));
  filters.append(search, order);
  const latest = all.map(entry => entry.date).sort().at(-1);
  const draw = () => {
    const score = { sold: entry => entry.sold, value: entry => entry.sold * entry.price, earns: saleEarns, growth: entry => marketGrowth(entry) ?? -Infinity }[marketOrder];
    const words = marketWords.trim().toLowerCase(), rows = all.filter(entry => entry.name.toLowerCase().includes(words)).sort((a, b) => score(b) - score(a) || b.sold - a.sold);
    const list = element("div", "", "money-list market-list");
    rows.slice(0, 100).forEach((entry, index) => {
      const growth = marketGrowth(entry), rise = growth === null ? "" : `${growth >= 0 ? "▲" : "▼"} ${chartNumber(Math.abs(Math.round(growth)))}%`;
      const [value, below] = { sold: [chartNumber(entry.sold), "7 天卖出"], value: [marketMoney(Math.round(entry.sold * entry.price), entry.region), "估算"], earns: [entry.rate ? marketMoney(Math.round(saleEarns(entry) * 100) / 100, entry.region) : "—", "每单赚"], growth: [rise || "—", "比上次"] }[marketOrder];
      const row = creatorRow(String(index + 1), entry.name, [entry.price ? marketMoney(entry.price, entry.region) : "", entry.rate ? `${tr("佣金")} ${entry.rate}%` : "", entry.date < latest ? shortDate(dayStart(entry.date)) : ""].filter(Boolean).join(" · "), value, tr(below), () => openMarketEntry(entry));
      if (marketOrder !== "growth" && rise) row.querySelector(".money-amount").append(element("small", rise, growth >= 0 ? "money-in" : "money-out"));
      list.append(row);
    });
    body.replaceChildren(rows.length ? list : creatorEmpty("没有找到。"));
  };
  order.onchange = () => { marketOrder = order.value; draw(); };
  search.oninput = () => { marketWords = search.value; draw(); };
  draw();
  const sums = element("div", "", "money-sums"), total = key => all.reduce((sum, entry) => sum + key(entry), 0);
  for (const [label, value] of [["商品", chartNumber(all.length)], ["7 天卖出", chartNumber(total(entry => entry.sold))], ["估算销售额", marketMoney(Math.round(total(entry => entry.sold * entry.price)), marketRegion)]]) {
    const box = element("div");
    box.append(element("small", tr(label)), element("b", value));
    sums.append(box);
  }
  const old = Math.round((dayStart(iso()) - dayStart(latest)) / 864e5);
  return [tabs, element("p", `${tr("最新的榜单")}：${shortDate(dayStart(latest))}${old > 0 ? ` · ${tr("要最新的，请再放进一次。")}` : ""}`, "money-hint"), sums, links, add, filters, body];
}
function openMarketImport() {
  const words = document.createElement("textarea");
  Object.assign(words, { rows: 8, placeholder: `${tr("例如：")}\n1  Lip Gloss  RM12.90  8.5K` });
  words.setAttribute("aria-label", tr("榜单的文字"));
  const read = entries => entries.length ? checkMarket(entries.slice(0, 300)) : backupStatus("没有找到商品。每个商品要有名称，还有价格或销量。");
  dialogContent("放进新的榜单", element("p", tr("在热卖榜的网页长按，选好整张表再复制，然后贴在这里。")), words, button("读取文字", () => read(readMarketText(words.value)), "primary"),
    element("h3", tr("或选下载好的表格")), button("选 CSV 文件", () => chooseFile(".csv,text/csv,text/comma-separated-values", async file => {
      try {
        if (file.size > 20e6) throw Error("size");
        read(readMarketRows(Papa.parse((await file.text()).replace(/^\ufeff/, ""), { skipEmptyLines: "greedy" }).data));
      } catch (error) { console.warn("Market:", error.message); backupStatus("这个文件读不到，请换 CSV 再试。"); }
    })));
}
function checkMarket(found) {
  const region = marketRegion, rows = [...new Map(found.map(entry => [marketName(entry.name), entry])).values()].map(entry => ({ ...entry, take: true })), list = element("div", "", "statement-list");
  const save = button("", async () => {
    save.disabled = true;
    const today = iso(), taken = rows.filter(row => row.take), before = structuredClone(marketList());
    if (!await changeSoon(data => {
      const board = data.market ||= [];
      for (const { take, ...entry } of taken) {
        const old = board.find(other => other.region === region && marketName(other.name) === marketName(entry.name));
        if (!old) { board.push({ ...entry, id: crypto.randomUUID(), region, date: today, created: Date.now() }); continue; }
        // Two lists on one day are still compared with the day before.
        if (old.date < today && old.sold) old.before = old.sold;
        Object.assign(old, { date: today, price: entry.price || old.price, sold: entry.sold || old.sold, rate: entry.rate || old.rate });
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
    text.append(element("span", row.name), element("small", [row.sold ? `${tr("7 天卖出")} ${chartNumber(row.sold)}` : "", row.rate ? `${tr("佣金")} ${row.rate}%` : ""].filter(Boolean).join(" · ")));
    label.append(take, text, element("b", row.price ? marketMoney(row.price, region) : "—"));
    line.append(label);
    list.append(line);
  }
  count();
  dialogContent("看一下再记", element("p", `${tr("找到")} ${rows.length} ${tr("个商品。请看价格和销量对不对，不要的就取消打勾。")}`), save, list);
}
function openMarketEntry(entry) {
  const fields = {
    name: creatorField(entry.name, { required: true, maxLength: 100 }), price: creatorNumber(entry.price, { step: "0.01", inputMode: "decimal" }),
    rate: creatorNumber(entry.rate, { step: "0.1", max: "100", inputMode: "decimal" }), sold: creatorNumber(entry.sold),
  };
  const { form, actions } = creatorForm("商品", "market", entry, fields, [["加入选品", async made => {
    // Prices are kept in the person's own money.
    const price = Math.round(made.price * (rateBetween(marketPlaces[made.region][1], homeCurrency()) || 1) * 100) / 100;
    if (creatorProducts().some(product => marketName(product.name) === marketName(made.name))) return backupStatus("选品里已经有了。");
    if (!await changeSoon(data => { (data.products ||= []).unshift({ id: crypto.randomUUID(), created: Date.now(), name: made.name, price, rate: made.rate, sold: made.sold, link: "", note: "" }); })) return backupStatus("保存失败，请重试");
    openCreator("products");
    backupStatus("已加入选品。");
  }]]);
  const labels = { name: "名称", price: "售价", rate: "佣金 %", sold: "7 天卖出" };
  for (const [name, control] of Object.entries(fields)) form.append(moneyField(labels[name], control));
  form.append(actions);
}
