// Bills that come back: written once, listed every month. A bill is paid when an entry names it, so removing that entry opens it again.
const billList = () => state.bills || [];
const billMonths = (from, to) => (+to.slice(0, 4) - +from.slice(0, 4)) * 12 + +to.slice(5) - +from.slice(5);
const billsOf = month => billList().filter(bill => bill.from <= month && (!bill.until || month <= bill.until) && billMonths(bill.from, month) % bill.every === 0)
  .sort((a, b) => a.day - b.day || a.created - b.created);
// Day 31 is the last day of a shorter month.
const billDate = (bill, month) => `${month}-${String(Math.min(bill.day, new Date(+month.slice(0, 4), +month.slice(5), 0).getDate())).padStart(2, "0")}`;
const billPaid = (bill, month) => moneyList().find(entry => entry.bill === bill.id && entry.billMonth === month);
const billIcon = bill => bill.to ? "💳" : allKinds().find(kind => kind.id === bill.kind)?.icon || "🧾";
// Still open from last month and this month, up to a day.
function openBills(until) {
  const month = iso().slice(0, 7);
  return [stepMonth(month, -1), month, stepMonth(month, 1)].flatMap(month => billsOf(month).filter(bill => !billPaid(bill, month)).map(bill => ({ bill, month, date: billDate(bill, month) }))).filter(entry => entry.date <= until);
}
function billAlerts() {
  return openBills(addDays(iso(), 31)).map(({ bill, date }) => ({ id: `bill-${bill.id}-${date}`, at: new Date(`${date}T09:00:00`).getTime(),
    title: copyForLanguage(`今天要还：${bill.title}`, `Due today: ${bill.title}`, `Perlu dibayar hari ini: ${bill.title}`), text: bill.amount ? money(bill.amount) : "" }));
}
function billCard() {
  const due = openBills(addDays(iso(), 3));
  if (!due.length) return null;
  const card = element("section", "", "workspace-card today-card"), sum = due.reduce((total, { bill }) => total + Math.round((bill.amount || 0) * 100), 0) / 100;
  card.append(element("h3", `${tr("快要还的账单")} · ${due.length}${sum ? ` · ${money(sum)}` : ""}`),
    element("p", due.slice(0, 3).map(({ bill, date }) => `${bill.title} (${date < iso() ? tr("过期了") : date === iso() ? tr("今天") : shortDate(dayStart(date))})`).join(" · ")),
    button("看一看", () => openBillPage(due[0].month), "primary"));
  return card;
}
function openBillPage(month) {
  moneyMonth = month;
  moneyPart = "bills";
  moneySearching = false;
  openExpenses();
}

function billsLeft(bill) {
  const count = Math.floor(billMonths(moneyMonth, bill.until) / bill.every) + 1;
  return copyForLanguage(`还剩 ${count} 期`, `${count} left`, `${count} lagi`);
}
async function payBill(bill, month) {
  if (billPaid(bill, month)) return;
  const due = billDate(bill, month), date = month === iso().slice(0, 7) ? iso() : due;
  const entry = { title: bill.title, amount: bill.amount, date, kind: bill.kind, account: bill.account, bill: bill.id, billMonth: month, ...(bill.to ? { to: bill.to } : {}) };
  // The amount of a bill such as electricity is asked for each time.
  if (!bill.amount) return openMoneyForm(entry);
  const made = newMoney(entry);
  if (!await changeSoon(data => { (data.expenses ||= []).unshift(made); })) return backupStatus("保存失败，请重试");
  offerUndo(`${tr("还了")} · ${bill.title}`, data => { data.expenses = data.expenses.filter(other => other.id !== made.id); }, renderMoney);
  renderMoney();
}
function moneyBillPage() {
  const bills = billsOf(moneyMonth), today = iso(), sums = element("div", "", "money-sums"), list = element("div", "", "money-list");
  const cents = amount => Math.round((amount || 0) * 100), paid = bills.reduce((sum, bill) => sum + cents(billPaid(bill, moneyMonth)?.amount), 0) / 100;
  const left = bills.filter(bill => !billPaid(bill, moneyMonth)).reduce((sum, bill) => sum + cents(bill.amount), 0) / 100;
  for (const [label, value, look] of [["这个月要还", paid + left, ""], ["已还", paid, "money-in"], ["还差", left, "money-out"]]) {
    const box = element("div");
    box.append(element("small", tr(label)), element("b", money(value), look));
    sums.append(box);
  }
  for (const bill of bills) {
    const entry = billPaid(bill, moneyMonth), date = billDate(bill, moneyMonth), row = element("div", "", "bill-row"), edit = button("", () => openBill(bill), "money-row");
    const label = element("span"), amount = element("span", "", "money-amount"), late = !entry && date < today;
    label.append(element("b", bill.title), element("small", `${shortDate(dayStart(date))} · ${accountOf(bill.account).name}${bill.to ? ` → ${accountOf(bill.to).name}` : ""}${bill.until ? ` · ${billsLeft(bill)}` : ""}`));
    amount.append(element("b", entry ? money(entry.amount) : bill.amount ? money(bill.amount) : "?"));
    if (late) amount.append(element("small", tr("过期了"), "money-out"));
    edit.append(element("i", billIcon(bill)), label, amount);
    const tick = entry ? button("✓ 已还", () => openMoneyForm(entry), "is-paid") : button("还了", () => payBill(bill, moneyMonth), "primary");
    tick.setAttribute("aria-label", `${tick.textContent} · ${bill.title}`);
    row.append(edit, tick);
    list.append(row);
  }
  const add = button("加固定账单", () => openBill(), bills.length ? "" : "primary");
  if (bills.length) return [sums, list, add, element("p", tr("写一次就好，每个月会自动列出来。到那天早上 9 点会提醒。"), "money-hint")];
  const quick = element("div", "", "bill-quick");
  for (const [title, kind] of [["房租", "home"], ["房贷", "home"], ["车贷", "travel"], ["水电费", "home"], ["网费", "home"], ["电话费", "home"], ["保险", "home"], ["信用卡", ""], ["学贷", "learn"], ["给父母", "family"], ["订阅", "fun"]]) {
    quick.append(button(title, () => openBill({ title: tr(title), kind, ...(title === "信用卡" ? { to: "card" } : {}) })));
  }
  return [element("p", tr(billList().length ? "这个月没有要还的账单。" : "把每个月固定要还的写下来，例如房租、车贷。写一次就好，每个月会自动列出来。"), "money-hint"), quick, add];
}
function openBill(bill = {}) {
  const old = bill.id ? bill : null, form = element("form", "", "money-form"), field = more => Object.assign(document.createElement("input"), more);
  const title = field({ type: "text", required: true, maxLength: 80, value: bill.title || "" }), amount = field({ type: "number", min: "0.01", max: "1000000000", step: "0.01", inputMode: "decimal", value: bill.amount || "", placeholder: tr("每次不一样就留空") });
  const day = document.createElement("select"), every = document.createElement("select"), kind = document.createElement("select"), to = document.createElement("select"), account = accountSelect(bill.account || "bank", "从哪个账户还");
  const from = field({ type: "month", required: true, value: bill.from || (moneyMonth > iso().slice(0, 7) ? moneyMonth : iso().slice(0, 7)) }), until = field({ type: "month", value: bill.until || "" });
  for (let number = 1; number <= 31; number++) day.add(new Option(copyForLanguage(`${number} 号`, String(number), String(number)), number));
  day.value = bill.day || new Date().getDate();
  for (const [value, label] of [[1, "每个月"], [3, "每 3 个月"], [6, "每半年"], [12, "每年"]]) every.add(new Option(tr(label), value));
  every.value = bill.every || 1;
  for (const entry of allKinds()) kind.add(new Option(`${entry.icon} ${entry.name}`, entry.id));
  kind.value = bill.kind || "home";
  to.add(new Option(tr("不是，是付给别人"), ""));
  for (const entry of moneyAccounts()) to.add(new Option(`${accountTypes[entry.type] || "💵"} ${entry.name}`, entry.id));
  to.value = bill.to || "";
  const kindField = moneyField("类别", kind), save = element("button", tr("保存"), "primary"), actions = element("div", "", "feature-links");
  to.onchange = () => { kindField.hidden = Boolean(to.value); };
  to.onchange();
  actions.append(save);
  if (old) actions.append(button("删除", () => { libraryDialog.close(); removeFrom("bills", old.id, old.title, renderMoney); }, "danger"));
  form.append(moneyField("名称", title), moneyField("金额", amount), moneyField("几号要还", day), moneyField("多久一次", every), kindField, moneyField("从哪个账户还", account),
    moneyField("是还自己的信用卡吗", to), moneyField("从哪个月开始", from), moneyField("还到哪个月（没有就留空）", until), actions);
  form.onsubmit = async event => {
    event.preventDefault();
    // Some browsers show a month as plain text.
    const months = [from, until].map(input => input.value.trim());
    if (!title.value.trim() || !/^\d{4}-(0[1-9]|1[0-2])$/.test(months[0]) || (months[1] && !/^\d{4}-(0[1-9]|1[0-2])$/.test(months[1]))) return backupStatus("月份请写成 2027-01 这样。");
    if (months[1] && months[1] < months[0]) return backupStatus("结束的月份要在开始之后。");
    if (to.value && to.value === account.value) return backupStatus("请选两个不同的账户。");
    save.disabled = true;
    const made = { id: old?.id || crypto.randomUUID(), created: old?.created || Date.now(), title: title.value.trim(), amount: amount.valueAsNumber || 0, day: Number(day.value), every: Number(every.value),
      kind: to.value ? "" : kind.value, account: account.value, to: to.value, from: months[0], until: months[1] };
    if (!await changeSoon(data => { const list = data.bills ||= [], at = list.findIndex(entry => entry.id === made.id); if (at < 0) list.push(made); else list[at] = made; })) { save.disabled = false; return backupStatus("保存失败，请重试"); }
    if (made.from > moneyMonth) moneyMonth = made.from;
    moneyPart = "bills";
    openExpenses();
  };
  dialogContent(old ? "改固定账单" : "加固定账单", form, ...(old ? [element("p", tr("改了以后，已经还的不会变。"), "money-hint")] : []));
  (old || bill.title ? amount : title).focus();
}
