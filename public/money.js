// The spending pages: entries, statistics, accounts and more.
const moneyPage = $("moneyPage");
let moneyMonth = iso().slice(0, 7), moneyTab = "list", moneyPart = "days", moneySide = false, moneyDay = "";
let moneyWords = "", moneyOnly = "", moneyFrom = "", moneySearching = false, moneyShown = 60, moneyQuiet = false;
const accountTypes = { cash: "💵", bank: "🏦", wallet: "📱", card: "💳", saving: "🐷" };
// Four accounts are there from the start. Saved ones with the same id replace them.
function moneyAccounts() {
  const saved = state.accounts || [], start = [["cash", "现金"], ["bank", "银行户口"], ["wallet", "电子钱包"], ["card", "信用卡"]]
    .map(([type, name]) => ({ id: type, name: tr(name), type, start: 0 }));
  return [...start.map(account => saved.find(entry => entry.id === account.id) || account), ...saved.filter(entry => !start.some(account => account.id === entry.id))].filter(account => !account.gone);
}
const accountOf = id => moneyAccounts().find(account => account.id === (id || "cash")) || moneyAccounts()[0];
function accountBalances() {
  const cents = new Map(moneyAccounts().map(account => [account.id, Math.round((account.start || 0) * 100)]));
  const add = (id, amount) => { const place = accountOf(id)?.id; cents.set(place, (cents.get(place) || 0) + Math.round(amount * 100)); };
  for (const entry of moneyList()) {
    add(entry.account, entry.income ? entry.amount : -entry.amount);
    if (entry.to) add(entry.to, entry.amount);
  }
  return new Map([...cents].map(([id, amount]) => [id, amount / 100]));
}
function accountSelect(value, label) {
  const control = document.createElement("select");
  control.setAttribute("aria-label", tr(label));
  for (const account of moneyAccounts()) control.add(new Option(`${accountTypes[account.type] || "💵"} ${account.name}`, account.id));
  control.value = accountOf(value)?.id;
  return control;
}
const signedMoney = value => (value < 0 ? "−" : "") + money(Math.abs(value));
const monthName = (month, options = { year: "numeric", month: "long" }) => new Intl.DateTimeFormat(appLocale(), options).format(new Date(+month.slice(0, 4), +month.slice(5) - 1, 1));
const stepMonth = (month, count) => iso(new Date(+month.slice(0, 4), +month.slice(5) - 1 + count, 1)).slice(0, 7);
const monthEntries = month => moneyList().filter(entry => entry.date.startsWith(month));

function openExpenses(month) {
  if (typeof month === "string") moneyMonth = month;
  libraryDialog.close();
  openMoneyTab("list");
}
function openMoneyTab(tab) {
  moneyTab = tab;
  moneyShown = 60;
  if (view === 12) { renderMoney(); scrollTo(0, 0); } else { show(12); scrollTo(0, 0); }
}
function moneyTile(text, action, icon) {
  const tile = button(text, action);
  if (icon) tile.prepend(workspaceIcon(icon));
  return tile;
}
function renderMoney() {
  moneyPage.hidden = view !== 12;
  document.body.classList.toggle("money-open", view === 12);
  chartCopy.drawn.splice(0).forEach(chart => chart.destroy());
  if (view !== 12) return moneyPage.replaceChildren();
  const top = element("div", "", "money-top"), back = button("", () => openWorkspaceMode("home"), "money-icon");
  back.append(workspaceIcon("house"));
  back.setAttribute("aria-label", tr("首页"));
  top.append(back);
  const year = moneyTab === "list" && moneyPart === "months";
  if (moneyTab === "list" || moneyTab === "stats") {
    const mover = element("div", "", "money-month"), step = count => { moneyMonth = stepMonth(moneyMonth, year ? count * 12 : count); moneyDay = ""; moneyShown = 60; renderMoney(); };
    const before = button("‹", () => step(-1)), after = button("›", () => step(1));
    before.setAttribute("aria-label", tr(year ? "上一年" : "上个月"));
    after.setAttribute("aria-label", tr(year ? "下一年" : "下个月"));
    mover.append(before, element("b", year ? monthName(moneyMonth, { year: "numeric" }) : monthName(moneyMonth)), after);
    top.append(mover);
  } else top.append(element("b", tr(moneyTab === "assets" ? "资产" : "更多"), "money-title"));
  const search = button("", () => {
    moneySearching = !moneySearching;
    moneyWords = moneyOnly = moneyFrom = "";
    if (moneySearching) { moneyTab = "list"; moneyPart = "days"; }
    renderMoney();
    if (moneySearching) moneyPage.querySelector("input[type=search]").focus();
  }, "money-icon");
  search.append(workspaceIcon("search"));
  search.setAttribute("aria-label", tr("搜索和筛选"));
  search.setAttribute("aria-pressed", String(moneySearching));
  top.append(search);

  const body = element("div", "", "money-body");
  body.append(...{ list: moneyListPage, stats: moneyStatsPage, assets: moneyAssetsPage, more: moneyMorePage }[moneyTab]());
  const bar = element("div", "", "money-bar");
  bar.setAttribute("role", "group");
  for (const [tab, label, icon] of [["list", "账单", "list-checks"], ["stats", "统计", "chart-column"], ["assets", "资产", "wallet"], ["more", "更多", "settings"]]) {
    const tile = moneyTile(label, () => openMoneyTab(tab), icon);
    if (tab === moneyTab) tile.setAttribute("aria-current", "page");
    bar.append(tile);
  }
  const add = button("＋", () => openMoneyForm({ date: moneyDay || (moneyMonth === iso().slice(0, 7) ? iso() : `${moneyMonth}-01`) }), "money-add");
  add.setAttribute("aria-label", tr("记一笔"));
  moneyPage.replaceChildren(top, body, bar, add);
}

function moneySums(entries) {
  const sums = element("div", "", "money-sums"), spent = totalMoney(entries), earned = totalMoney(entries, true);
  for (const [label, value, look] of [["收入", earned, "money-in"], ["支出", spent, "money-out"], ["剩下", earned - spent, ""]]) {
    const box = element("div");
    box.append(element("small", tr(label)), element("b", signedMoney(value), look));
    sums.append(box);
  }
  return sums;
}
function moneyRow(entry) {
  const row = button("", () => openMoneyForm(entry), "money-row"), kind = kindOf(entry), label = element("span");
  const where = entry.to ? `${accountOf(entry.account).name} → ${accountOf(entry.to).name}` : accountOf(entry.account).name;
  label.append(element("b", moneyName(entry)), element("small", [!entry.to && entry.title && kind.name, where, entry.place && `📍 ${entry.place.name}`, entry.note].filter(Boolean).join(" · ")));
  const amount = element("span", "", "money-amount");
  amount.append(element("b", money(entry.amount), entry.to ? "" : entry.income ? "money-in" : "money-out"));
  if (entry.foreign) amount.append(element("small", `${entry.foreign.code} ${chartNumber(entry.foreign.amount)}`));
  row.append(element("i", entry.to ? "🔁" : kind.icon), label, amount);
  return row;
}
function moneyDays(entries) {
  const list = element("div", "", "money-list"), sorted = entries.sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
  let day = "", group;
  for (const entry of sorted.slice(0, moneyShown)) {
    if (entry.date !== day) {
      day = entry.date;
      const same = sorted.filter(other => other.date === day), head = element("div", "", "money-day"), date = dayStart(day), weekday = date.getDay();
      const badge = element("span", new Intl.DateTimeFormat(appLocale(), { weekday: "short" }).format(date), "money-weekday" + (weekday === 0 ? " is-sunday" : weekday === 6 ? " is-saturday" : ""));
      const spent = totalMoney(same), earned = totalMoney(same, true);
      head.append(element("b", String(date.getDate())), badge, element("small", day.slice(0, 7).replace("-", ".")), element("span", earned ? money(earned) : "", "money-in"), element("span", spent ? money(spent) : "", "money-out"));
      group = element("section");
      group.append(head);
      list.append(group);
    }
    group.append(moneyRow(entry));
  }
  if (sorted.length > moneyShown) list.append(button(`${tr("显示更多")} (${sorted.length - moneyShown})`, () => { moneyShown += 60; renderMoney(); }));
  return list;
}
function moneyListPage() {
  const tabs = element("div", "", "money-tabs"), entries = monthEntries(moneyMonth);
  if (moneySearching) return moneySearchPage();
  for (const [part, label] of [["days", "每日"], ["bills", "要还"], ["calendar", "日历"], ["months", "月"], ["totals", "总额"], ["memo", "备忘"]]) {
    const tab = button(label, () => { moneyPart = part; moneyDay = ""; renderMoney(); });
    tab.setAttribute("aria-pressed", String(part === moneyPart));
    tabs.append(tab);
  }
  const empty = () => {
    const box = element("div", "", "money-empty");
    box.append(element("p", tr("这个月还没有记账。可以对语音助手说「午餐 12 块」。")), button("记一笔", () => openMoneyForm({}), "primary"), button("导入银行记录", openStatement));
    return box;
  };
  if (moneyPart === "bills") return [tabs, ...moneyBillPage()];
  if (moneyPart === "days") return [tabs, moneySums(entries), entries.length ? moneyDays(entries) : empty()];
  if (moneyPart === "calendar") {
    const grid = element("div", "", "money-calendar"), first = new Date(+moneyMonth.slice(0, 4), +moneyMonth.slice(5) - 1, 1), last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const names = new Intl.DateTimeFormat(appLocale(), { weekday: appLanguage === "zh-CN" ? "narrow" : "short" });
    for (let index = 0; index < 7; index++) grid.append(element("small", names.format(new Date(2026, 10, 1 + index))));
    for (let index = 0; index < first.getDay(); index++) grid.append(element("span", ""));
    const short = value => new Intl.NumberFormat("en", { notation: value >= 10000 ? "compact" : "standard", maximumFractionDigits: value >= 100 ? 0 : 2 }).format(value);
    for (let number = 1; number <= last; number++) {
      const date = `${moneyMonth}-${String(number).padStart(2, "0")}`, same = entries.filter(entry => entry.date === date), cell = button("", () => { moneyDay = date; renderMoney(); });
      const spent = totalMoney(same), earned = totalMoney(same, true);
      cell.append(element("b", String(number)), element("small", earned ? short(earned) : "", "money-in"), element("small", spent ? short(spent) : "", "money-out"));
      cell.setAttribute("aria-label", `${date}${earned ? ` · ${tr("收入")} ${money(earned)}` : ""}${spent ? ` · ${tr("支出")} ${money(spent)}` : ""}`);
      cell.setAttribute("aria-pressed", String(date === moneyDay));
      if (date === iso()) cell.className = "is-today";
      grid.append(cell);
    }
    const chosen = entries.filter(entry => entry.date === moneyDay);
    return [tabs, moneySums(entries), grid, ...(moneyDay ? [chosen.length ? moneyDays(chosen) : element("p", tr("这天没有记账。"), "money-hint")] : [])];
  }
  if (moneyPart === "months") {
    const year = moneyMonth.slice(0, 4), table = element("div", "", "money-table"), now = iso().slice(0, 7);
    for (let number = 12; number > 0; number--) {
      const month = `${year}-${String(number).padStart(2, "0")}`, same = monthEntries(month);
      if (month !== now && !same.length) continue;
      const row = button("", () => { moneyMonth = month; moneyPart = "days"; renderMoney(); }), spent = totalMoney(same), earned = totalMoney(same, true);
      row.append(element("b", monthName(month, { month: "short" })), element("span", money(earned), "money-in"), element("span", money(spent), "money-out"), element("span", signedMoney(earned - spent)));
      table.append(row);
    }
    return [tabs, moneySums(moneyList().filter(entry => entry.date.startsWith(year))), table];
  }
  if (moneyPart === "totals") {
    const spent = totalMoney(entries), before = totalMoney(monthEntries(stepMonth(moneyMonth, -1))), card = element("section", "", "money-card"), budgets = state.budgets || [];
    card.append(element("h3", tr("每月预算")));
    const lines = [{ id: "all", name: tr("全部支出"), icon: "🎯", spent }, ...allKinds().map(kind => ({ ...kind, spent: totalMoney(entries.filter(entry => !entry.income && kindOf(entry).id === kind.id)) }))]
      .map(line => ({ ...line, limit: budgets.find(budget => budget.id === line.id)?.amount })).filter(line => line.limit);
    for (const line of lines) {
      const row = element("div", "", "money-budget"), meter = document.createElement("meter"), left = Math.round((line.limit - line.spent) * 100) / 100;
      Object.assign(meter, { min: 0, max: line.limit, high: line.limit * .8, optimum: 0, value: Math.min(line.spent, line.limit) });
      if (left < 0) meter.className = "is-over";
      meter.setAttribute("aria-label", line.name);
      row.append(element("b", `${line.icon} ${line.name}`), element("span", `${money(line.spent)} / ${money(line.limit)}`), meter,
        element("small", left < 0 ? `${tr("超出了")} ${money(-left)}` : `${tr("还可以花")} ${money(left)}`, left < 0 ? "money-out" : ""));
      card.append(row);
    }
    if (!lines.length) card.append(element("p", tr("定一个上限，就知道这个月还能花多少。")));
    card.append(button(lines.length ? "改预算" : "设预算", openBudgets));
    const compare = element("section", "", "money-card"), table = element("div", "", "money-pairs");
    const pair = (name, value) => table.append(element("span", name), element("b", value));
    pair(tr("这个月支出"), money(spent));
    pair(tr("上个月支出"), money(before));
    if (before) pair(tr("相差"), `${spent >= before ? "+" : "−"}${Math.round(Math.abs(spent - before) / before * 100)}%`);
    for (const account of moneyAccounts()) { const sum = totalMoney(entries.filter(entry => accountOf(entry.account).id === account.id)); if (sum) pair(`${accountTypes[account.type]} ${account.name}`, money(sum)); }
    compare.append(element("h3", tr("对比和账户")), table);
    // Each foreign currency in its own money, with what it came to.
    const abroad = new Map();
    for (const entry of entries) if (entry.foreign && !entry.income && !entry.to) { const sums = abroad.get(entry.foreign.code) || [0, 0]; abroad.set(entry.foreign.code, [sums[0] + entry.foreign.amount, sums[1] + entry.amount]); }
    if (!abroad.size) return [tabs, moneySums(entries), card, compare];
    const other = element("section", "", "money-card"), sums = element("div", "", "money-pairs");
    for (const [code, [amount, counted]] of abroad) sums.append(element("span", `${currencyFlag(code)} ${code}`), element("b", `${signOf(code)}${chartNumber(Math.round(amount * 100) / 100)} ≈ ${money(Math.round(counted * 100) / 100)}`));
    other.append(element("h3", tr("外币支出")), sums);
    return [tabs, moneySums(entries), card, other, compare];
  }
  const memo = document.createElement("textarea"), month = moneyMonth;
  memo.value = (state.moneyNotes || []).find(note => note.id === month)?.text || "";
  memo.rows = 9;
  memo.maxLength = 5000;
  memo.placeholder = tr("例如：下个月要交路税和保险。");
  memo.setAttribute("aria-label", tr("这个月的备忘"));
  memo.onchange = async () => {
    const text = memo.value.trim();
    // Saved without drawing the page again under the keyboard.
    moneyQuiet = true;
    await changeSoon(data => { const notes = data.moneyNotes ||= [], note = notes.find(entry => entry.id === month); if (note) note.text = text; else notes.push({ id: month, text }); });
    moneyQuiet = false;
  };
  const marked = entries.filter(entry => entry.note);
  return [tabs, memo, ...(marked.length ? [element("h3", tr("有备注的账")), moneyDays(marked)] : [])];
}
function moneySearchPage() {
  const search = document.createElement("input"), kind = document.createElement("select"), account = document.createElement("select"), filters = element("div", "", "money-filters"), result = element("div");
  Object.assign(search, { type: "search", placeholder: tr("搜索名称、备注或金额"), value: moneyWords });
  search.setAttribute("aria-label", tr("搜索名称、备注或金额"));
  kind.setAttribute("aria-label", tr("类别"));
  kind.add(new Option(tr("全部类别"), ""));
  for (const income of [false, true]) for (const entry of allKinds(income)) kind.add(new Option(`${entry.icon} ${entry.name}`, `${income}:${entry.id}`));
  account.setAttribute("aria-label", tr("账户"));
  account.add(new Option(tr("全部账户"), ""));
  for (const entry of moneyAccounts()) account.add(new Option(entry.name, entry.id));
  kind.value = moneyOnly;
  account.value = moneyFrom;
  const draw = () => {
    [moneyWords, moneyOnly, moneyFrom] = [search.value, kind.value, account.value];
    const words = moneyWords.trim().toLowerCase();
    const found = moneyList().filter(entry => (!words || [entry.title, entry.note, kindOf(entry).name, String(entry.amount)].some(text => text?.toLowerCase().includes(words))) &&
      (!moneyOnly || (!entry.to && `${Boolean(entry.income)}:${kindOf(entry).id}` === moneyOnly)) && (!moneyFrom || [accountOf(entry.account).id, entry.to].includes(moneyFrom)));
    result.replaceChildren(moneySums(found), found.length ? moneyDays(found) : element("p", tr("没有找到"), "money-hint"));
  };
  search.oninput = kind.onchange = account.onchange = () => { moneyShown = 60; draw(); };
  filters.append(search, kind, account);
  draw();
  return [filters, result];
}
function moneyStatsPage() {
  const entries = monthEntries(moneyMonth), sides = element("div", "", "money-tabs"), mine = entries.filter(entry => !entry.to && Boolean(entry.income) === moneySide), total = totalMoney(entries, moneySide);
  for (const [value, label] of [[false, "支出"], [true, "收入"]]) {
    const side = button(label, () => { moneySide = value; renderMoney(); });
    side.setAttribute("aria-pressed", String(value === moneySide));
    sides.append(side);
  }
  const rows = allKinds(moneySide).map(kind => ({ ...kind, value: totalMoney(mine.filter(entry => kindOf(entry).id === kind.id), moneySide) })).filter(row => row.value).sort((a, b) => b.value - a.value);
  const kinds = element("section", "", "money-card"), chart = element("div");
  chart.id = "moneyChart";
  kinds.append(element("h3", `${tr(moneySide ? "钱从哪里来" : "钱花在哪里")} · ${money(total)}`));
  for (const row of rows) {
    const share = row.value / total, line = button("", () => { openMoneyTab("list"); moneySearching = true; moneyOnly = `${moneySide}:${row.id}`; moneyPart = "days"; renderMoney(); }, "money-share");
    const bar = element("span", "", "money-share-bar");
    bar.style.setProperty("--share", share);
    line.append(element("i", row.icon), element("b", row.name), element("span", `${Math.round(share * 100)}%`), element("b", money(row.value)), bar);
    kinds.append(line);
  }
  if (!rows.length) kinds.append(element("p", tr("这个月还没有。")));
  const months = Array.from({ length: 6 }, (_, index) => stepMonth(moneyMonth, index - 5)), trend = months.map(month => ({ label: monthName(month, { month: "short" }), full: monthName(month), value: totalMoney(monthEntries(month), moneySide) }));
  if (trend.some(row => row.value)) {
    if (typeof Chart === "function") chart.append(chartPanel(tr("最近六个月"), trend, moneySign()));
    else loadExtra("chart.js").then(() => { if (view === 12 && moneyTab === "stats") renderMoney(); }).catch(error => console.error(error));
  }
  return [sides, kinds, chart];
}
function moneyAssetsPage() {
  const balances = accountBalances(), values = [...balances.values()], have = values.filter(value => value > 0).reduce((sum, value) => sum + value, 0), owe = -values.filter(value => value < 0).reduce((sum, value) => sum + value, 0);
  const sums = element("div", "", "money-sums"), list = element("div", "", "money-list");
  for (const [label, value, look] of [["有", have, "money-in"], ["欠", owe, "money-out"], ["总额", have - owe, ""]]) {
    const box = element("div");
    box.append(element("small", tr(label)), element("b", signedMoney(Math.round(value * 100) / 100), look));
    sums.append(box);
  }
  for (const account of moneyAccounts()) {
    const row = button("", () => openMoneyAccount(account), "money-row"), balance = balances.get(account.id) || 0;
    row.append(element("i", accountTypes[account.type] || "💵"), element("span", account.name), element("b", signedMoney(balance), balance < 0 ? "money-out" : ""));
    list.append(row);
  }
  const actions = element("div", "", "feature-links");
  actions.append(button("加账户", () => openMoneyAccount()), button("转账", () => openMoneyForm({ to: "bank" })));
  return [sums, element("p", tr("点一个账户，填现在有多少钱。之后会跟着账单自动加减。"), "money-hint"), list, actions];
}
function moneyMorePage() {
  const list = element("div", "", "money-more"), currency = currencySelect(homeCurrency(), "货币");
  currency.onchange = () => changeHomeCurrency(currency.value);
  const place = element("label", tr("货币"), "money-field");
  place.append(currency);
  for (const [label, detail, action, icon] of [
    ["汇率换算", `${tr("每天更新")} · ${ratesNow.date}`, openRates, "refresh-cw"],
    ["拍收据", tr("读出金额、日期和店名，看过再保存。"), openReceipt, "camera"],
    ["导入银行记录", tr("读对账单 CSV、PDF，或银行短信。"), openStatement, "archive"],
    ["每月预算", tr("定一个上限，就知道这个月还能花多少。"), openBudgets, "target"],
    ["类别", tr("加自己的类别。"), openKinds, "library"],
    ["导出表格", tr("存成 CSV，可以用 Excel 打开。"), exportMoney, "database"],
  ]) {
    const row = button("", action), text = element("span");
    text.append(element("b", tr(label)), element("small", detail));
    row.append(workspaceIcon(icon), text);
    list.append(row);
  }
  return [place, list];
}
async function changeHomeCurrency(code) {
  const old = homeCurrency();
  if (code === old) return;
  const rate = rateBetween(old, code), convert = moneyList().length > 0 && confirm(`${tr("把已经记下的金额也换算过去吗？")}\n1 ${old} = ${rateText(rate)} ${code}`);
  await changeSoon(data => {
    data.currencyCode = code;
    data.currency = signOf(code).trim();
    if (!convert) return;
    const turned = amount => Math.round(amount * rate * 100) / 100;
    for (const entry of data.expenses || []) { entry.foreign ||= { amount: entry.amount, code: old }; entry.amount = Math.max(.01, turned(entry.amount)); if (entry.foreign.code === code) { entry.amount = entry.foreign.amount; delete entry.foreign; } }
    for (const account of data.accounts || []) account.start = turned(account.start || 0);
    for (const entry of [...(data.budgets || []), ...(data.bills || [])]) entry.amount = turned(entry.amount);
  });
}
function exportMoney() {
  const kind = entry => entry.to ? tr("转账") : tr(entry.income ? "收入" : "支出"), head = ["日期", "收入或支出", "类别", "名称", "金额", "货币", "账户", "备注"].map(tr);
  const rows = [...moneyList()].sort((a, b) => a.date.localeCompare(b.date));
  downloadProjectFile([`OwnNoted-${iso()}.csv`, "text/csv", "\uFEFF" + Papa.unparse([head, ...rows.map(entry => [entry.date, kind(entry), entry.to ? "" : kindOf(entry).name, entry.title, entry.amount, homeCurrency(), accountOf(entry.account).name + (entry.to ? ` → ${accountOf(entry.to).name}` : ""), entry.note || ""])], { escapeFormulae: true })]);
}

function moneyField(name, control) {
  const label = element("label", tr(name), "money-field");
  control.setAttribute("aria-label", tr(name));
  label.append(control);
  return label;
}
function openMoneyForm(entry = {}) {
  const old = entry.id ? entry : null, home = homeCurrency(), form = element("form", "", "money-form");
  let side = entry.to ? "move" : entry.income ? "in" : "out", kind = old ? kindOf(entry).id : entry.kind || "";
  const amount = document.createElement("input"), title = document.createElement("input"), date = document.createElement("input"), note = document.createElement("input");
  Object.assign(amount, { type: "number", min: "0.01", max: "1000000000", step: "0.01", required: true, inputMode: "decimal", placeholder: "0.00", value: entry.foreign?.amount ?? entry.amount ?? "" });
  amount.setAttribute("aria-label", tr("金额"));
  Object.assign(title, { type: "text", maxLength: 80, value: entry.title || "" });
  Object.assign(date, { type: "date", required: true, value: entry.date || iso() });
  Object.assign(note, { type: "text", maxLength: 200, value: entry.note || "" });
  let lastAccount = "cash";
  try { lastAccount = localStorage.getItem("OwnNoted.account") || "cash"; } catch {}
  const code = currencySelect(entry.foreign?.code || home, "货币"), account = accountSelect(old ? entry.account : entry.account || lastAccount, "账户"), to = accountSelect(entry.to || "bank", "转到");
  const sides = element("div", "", "money-tabs"), grid = element("div", "", "money-kinds"), equal = element("small", "", "money-equal"), save = element("button", tr("保存"), "primary");
  const fields = { title: moneyField("名称", title), account: moneyField("账户", account), to: moneyField("转到", to), date: moneyField("日期", date), note: moneyField("备注", note) };
  title.placeholder = tr("例如：午餐（可以不写）");
  const value = () => {
    const typed = amount.valueAsNumber || 0;
    if (code.value === home) return Math.round(typed * 100) / 100;
    // An entry that is opened again keeps the rate of its own day.
    if (old?.foreign?.code === code.value) return typed === old.foreign.amount ? old.amount : Math.round(typed * old.amount / old.foreign.amount * 100) / 100;
    return Math.round(typed * rateBetween(code.value, home) * 100) / 100;
  };
  const draw = () => {
    for (const [index, tab] of [...sides.children].entries()) tab.setAttribute("aria-pressed", String(["out", "in", "move"][index] === side));
    grid.hidden = side === "move";
    for (const chip of quick.querySelectorAll("button:not(.money-scan)")) chip.setAttribute("aria-pressed", String(chip.textContent.endsWith(code.value)));
    fields.to.hidden = side !== "move";
    equal.textContent = code.value === home ? "" : `≈ ${money(value())} · 1 ${code.value} = ${rateText(old?.foreign?.code === code.value ? old.amount / old.foreign.amount : rateBetween(code.value, home))} ${home} · ${ratesNow.date}`;
    const guess = moneyKind(title.value.trim(), side === "in"), list = allKinds(side === "in");
    grid.replaceChildren(...list.map(entry => {
      const tile = button("", () => { kind = entry.id; draw(); });
      tile.append(element("i", entry.icon), element("span", entry.name));
      tile.setAttribute("aria-pressed", String((kind || guess) === entry.id));
      return tile;
    }));
  };
  for (const [id, label] of [["out", "支出"], ["in", "收入"], ["move", "转账"]]) sides.append(button(label, () => { side = id; kind = ""; draw(); }));
  amount.oninput = code.onchange = title.oninput = draw;
  const line = element("div", "", "money-amount-line");
  line.append(code, amount);
  const spot = placeField(entry.place), actions = element("div", "", "feature-links");
  actions.append(save);
  if (old) actions.append(button("再记一笔一样的", () => openMoneyForm({ ...old, id: undefined, bill: undefined, billMonth: undefined, date: iso() })), button("删除", () => { libraryDialog.close(); removeFrom("expenses", old.id, moneyName(old), renderMoney); }, "danger"));
  // The currencies used lately and the common ones, one tap away. All others are in the list.
  const quick = element("div", "", "money-codes"), codes = [...new Set([home, entry.foreign?.code, ...moneyList().slice(0, 200).map(other => other.foreign?.code), "MYR", "SGD", "CNY", "USD", "THB", "IDR"].filter(Boolean))].slice(0, 7);
  for (const one of codes) quick.append(button(`${currencyFlag(one)} ${one}`, () => { code.value = one; draw(); }));
  if (!old) { const scan = button("拍收据", openReceipt, "money-scan"); scan.prepend(workspaceIcon("camera")); quick.prepend(scan); }
  form.append(sides, line, quick, equal, grid, fields.title, fields.account, fields.to, fields.date, spot.node, fields.note, actions);
  form.onsubmit = async event => {
    event.preventDefault();
    const sum = value();
    if (!(sum > 0)) return backupStatus("金额太小了。");
    if (side === "move" && to.value === account.value) return backupStatus("请选两个不同的账户。");
    save.disabled = true;
    const made = newMoney({ title: title.value.trim(), amount: sum, date: date.value, income: side === "in", kind, account: account.value,
      ...(note.value.trim() ? { note: note.value.trim() } : {}), ...(spot.value ? { place: spot.value } : {}), ...(entry.bill ? { bill: entry.bill, billMonth: entry.billMonth } : {}), ...(side === "move" ? { to: to.value } : {}), ...(code.value !== home ? { foreign: { amount: amount.valueAsNumber, code: code.value } } : {}) });
    const done = await changeSoon(data => {
      const list = data.expenses ||= [], at = old ? list.findIndex(other => other.id === old.id) : -1;
      if (at >= 0) list[at] = { ...made, id: old.id, created: old.created };
      else list.unshift(made);
    });
    if (!done) { save.disabled = false; return backupStatus("保存失败，请重试"); }
    try { localStorage.setItem("OwnNoted.account", account.value); } catch {}
    moneyMonth = made.date.slice(0, 7);
    libraryDialog.close();
    renderMoney();
  };
  draw();
  dialogContent(old ? "改这一笔" : "记一笔", form);
  if (!old) amount.focus();
}
function openMoneyAccount(account) {
  const form = element("form", "", "money-form"), name = document.createElement("input"), now = document.createElement("input"), type = document.createElement("select"), balance = account ? accountBalances().get(account.id) || 0 : 0;
  Object.assign(name, { type: "text", required: true, maxLength: 40, value: account?.name || "", placeholder: tr("例如：Maybank") });
  Object.assign(now, { type: "number", step: "0.01", inputMode: "decimal", value: balance, required: true });
  for (const [id, label] of [["cash", "现金"], ["bank", "银行户口"], ["wallet", "电子钱包"], ["card", "信用卡"], ["saving", "储蓄"]]) type.add(new Option(`${accountTypes[id]} ${tr(label)}`, id));
  type.value = account?.type || "bank";
  const save = element("button", tr("保存"), "primary"), actions = element("div", "", "feature-links");
  actions.append(save);
  const store = async made => {
    if (!await changeSoon(data => { const list = data.accounts ||= [], at = list.findIndex(entry => entry.id === made.id); if (at < 0) list.push(made); else list[at] = made; })) return backupStatus("保存失败，请重试");
    libraryDialog.close();
    renderMoney();
  };
  if (account && moneyAccounts().length > 1) actions.append(button("删除", async () => {
    const used = moneyList().filter(entry => accountOf(entry.account).id === account.id || entry.to === account.id).length;
    if (used) return backupStatus("这个账户还有账，不能删除。可以改名字。");
    if (!confirm(`${tr("删除")} · ${account.name}`)) return;
    await store({ ...account, gone: true });
  }, "danger"));
  form.append(moneyField("名称", name), moneyField("种类", type), moneyField("现在有多少钱", now), element("small", tr("欠钱就填负数，例如信用卡 -500。")), actions);
  form.onsubmit = event => {
    event.preventDefault();
    store({ id: account?.id || crypto.randomUUID(), name: name.value.trim(), type: type.value, start: Math.round(((account?.start || 0) + now.valueAsNumber - balance) * 100) / 100 });
  };
  dialogContent(account ? "改账户" : "加账户", form);
}
function openBudgets() {
  const form = element("form", "", "money-form"), fields = [{ id: "all", name: tr("全部支出"), icon: "🎯" }, ...allKinds()].map(kind => {
    const input = document.createElement("input");
    Object.assign(input, { type: "number", min: "0", step: "0.01", inputMode: "decimal", placeholder: tr("不设"), value: (state.budgets || []).find(budget => budget.id === kind.id)?.amount || "" });
    form.append(moneyField(`${kind.icon} ${kind.name}`, input));
    return [kind.id, input];
  });
  form.append(element("button", tr("保存"), "primary"));
  form.onsubmit = async event => {
    event.preventDefault();
    if (!await changeSoon(data => { data.budgets = fields.filter(([, input]) => input.valueAsNumber > 0).map(([id, input]) => ({ id, amount: input.valueAsNumber })); })) return backupStatus("保存失败，请重试");
    libraryDialog.close();
    moneyPart = "totals";
    openMoneyTab("list");
  };
  dialogContent("每月预算", element("p", tr("不想设的就留空。")), form);
}
function openKinds() {
  const form = element("form", "", "money-form"), name = document.createElement("input"), icon = document.createElement("select"), side = document.createElement("select"), list = element("div", "", "money-list");
  Object.assign(name, { type: "text", required: true, maxLength: 20, placeholder: tr("例如：宠物") });
  for (const sign of ["🐶", "🌿", "☕", "🍺", "💇", "💄", "🔧", "🚗", "⛽", "🏍", "✈", "🏖", "⚽", "🎮", "🎵", "📷", "💻", "🧾", "🛡", "🙏", "👵", "👶", "💍", "💡", "📈", "⭐"]) icon.add(new Option(sign, sign));
  side.add(new Option(tr("支出"), "")); side.add(new Option(tr("收入"), "1"));
  form.append(moneyField("名称", name), moneyField("图标", icon), moneyField("收入或支出", side), element("button", tr("加类别"), "primary"));
  form.onsubmit = async event => {
    event.preventDefault();
    const kind = { id: crypto.randomUUID(), name: name.value.trim(), icon: icon.value, income: Boolean(side.value) };
    if (!kind.name) return;
    if (await changeSoon(data => { (data.moneyKinds ||= []).push(kind); })) openKinds(); else backupStatus("保存失败，请重试");
  };
  for (const kind of state.moneyKinds || []) {
    const row = element("div", "", "money-row"), remove = button("删除", () => removeFrom("moneyKinds", kind.id, kind.name, () => { if (libraryDialog.open) openKinds(); }));
    remove.setAttribute("aria-label", `${tr("删除")} · ${kind.name}`);
    row.append(element("i", kind.icon), element("span", kind.name), remove);
    list.append(row);
  }
  dialogContent("类别", element("p", tr("名称出现在账单里时，会自动归到这个类别。删掉类别后，那些账会变成「其他」。")), form, list,
    element("p", `${tr("已经有的")}：${[...allKinds(), ...allKinds(true)].filter(kind => !(state.moneyKinds || []).some(own => own.id === kind.id)).map(kind => `${kind.icon} ${kind.name}`).join("  ")}`, "money-hint"));
}
