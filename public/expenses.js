// Money spent and received: one list, a month at a time.
const moneyKinds = [
  ["food", "吃喝", /餐|饭|吃|喝|咖啡|奶茶|茶|面(?!试)|粿|水果|菜|超市|零食|蛋糕|外卖|\b(?:breakfast|lunch|dinner|supper|food|coffee|tea|groceries|grab ?food|snacks?|meal)\b/i],
  ["travel", "交通", /车(?!位费)|巴士|地铁|油|停车|机票|船|过路|\b(?:grab|taxi|bus|mrt|lrt|train|petrol|fuel|parking|toll|flight|ez-?link|touch ?n ?go)\b/i],
  ["home", "住家和账单", /房租|水电|电费|水费|网费|话费|电话费|租金|房贷|保险|账单|\b(?:rent|bills?|electricity|water|internet|phone|insurance|mortgage)\b/i],
  ["shopping", "购物", /衣|鞋|裤|包包?$|化妆|买|礼物|\b(?:clothes|shoes|shopping|gifts?|shopee|lazada|amazon)\b/i],
  ["health", "健康", /药|医|诊所|牙|体检|健身|\b(?:doctor|clinic|medicine|dentist|gym|pharmacy)\b/i],
  ["fun", "娱乐", /电影|游戏|唱|旅|酒店|门票|\b(?:movies?|games?|netflix|spotify|hotel|tickets?|concert)\b/i],
  ["other", "其他", /$^/],
];
const moneyKind = title => (moneyKinds.find(([, , words]) => words.test(title)) || moneyKinds.at(-1))[0];
const moneySign = () => state.currency ?? "$";
const money = amount => moneySign() + new Intl.NumberFormat(appLocale(), { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(amount);
const moneyList = () => state.expenses || [];
const moneyName = entry => entry.title || tr(entry.income ? "收入" : moneyKinds.find(([id]) => id === entry.kind)?.[1] || "其他");
const totalMoney = (entries, income = false) => entries.filter(entry => Boolean(entry.income) === income).reduce((sum, entry) => sum + Math.round(entry.amount * 100), 0) / 100;
const newMoney = ({ title, amount, date, income, kind }) => ({ id: crypto.randomUUID(), title, amount, date, income: Boolean(income), kind: income ? "" : kind || moneyKind(title), created: Date.now() });

async function saveSpoken(entries) {
  const added = entries.map(newMoney);
  if (!await changeSoon(data => { data.expenses = [...added, ...(data.expenses || [])]; })) return jarvisSay("保存失败，请再说一次。", "That could not be saved. Please say it again.");
  jarvisUndo = { expenses: added.map(entry => entry.id) };
  const list = added.map(entry => `${moneyName(entry)} ${money(entry.amount)}`).join(jarvisSay("，", ", ")), day = added[0].date;
  const sum = totalMoney(moneyList().filter(entry => entry.date === day));
  return jarvisSay(`记好了：${list}。`, `Noted: ${list}.`) + (added.every(entry => entry.income) ? "" : jarvisSay(`${jarvisDay(day)}一共花了 ${money(sum)}。`, ` Spent ${jarvisDay(day)}: ${money(sum)}.`));
}
function describeSpending(range) {
  const today = iso(), month = today.slice(0, 7), last = iso(new Date(new Date().getFullYear(), new Date().getMonth(), 0)).slice(0, 7);
  const monday = addDays(today, -((new Date().getDay() + 6) % 7));
  const [name, english, match] = {
    today: ["今天", "today", date => date === today], yesterday: ["昨天", "yesterday", date => date === addDays(today, -1)],
    week: ["这个星期", "this week", date => date >= monday && date <= today], lastMonth: ["上个月", "last month", date => date.startsWith(last)],
    month: ["这个月", "this month", date => date.startsWith(month)],
  }[range];
  const entries = moneyList().filter(entry => match(entry.date)), spent = entries.filter(entry => !entry.income);
  if (!spent.length) return jarvisSay(`${name}还没有记下支出。`, `No spending is noted ${english}.`);
  const top = moneyKinds.map(([id, label]) => [label, totalMoney(spent.filter(entry => entry.kind === id))]).filter(([, sum]) => sum).sort((a, b) => b[1] - a[1])[0];
  return jarvisSay(`${name}花了 ${money(totalMoney(spent))}，共${spent.length}笔。最多是${top[0]}，${money(top[1])}。`,
    `You spent ${money(totalMoney(spent))} ${english}. Most went to ${tr(top[0]).toLowerCase()}, ${money(top[1])}.`);
}

let moneyMonth = "";
function openExpenses(month = iso().slice(0, 7)) {
  moneyMonth = month;
  drawExpenses();
  loadExtra("chart.js").then(() => { if (libraryDialog.open && document.getElementById("moneyChart")) drawExpenses(); }).catch(error => console.error(error));
}
function drawExpenses() {
  const entries = moneyList().filter(entry => entry.date.startsWith(moneyMonth)).sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
  const [year, number] = moneyMonth.split("-").map(Number), again = () => { if (libraryDialog.open && $("moneyChart")) drawExpenses(); };
  const step = count => { moneyMonth = iso(new Date(year, number - 1 + count, 1)).slice(0, 7); drawExpenses(); };
  const head = element("div", "", "money-head"), name = new Intl.DateTimeFormat(appLocale(), { year: "numeric", month: "long" }).format(new Date(year, number - 1, 1));
  const back = button("‹", () => step(-1)), next = button("›", () => step(1));
  back.setAttribute("aria-label", tr("上个月"));
  next.setAttribute("aria-label", tr("下个月"));
  head.append(back, element("b", name), next);
  const sums = element("div", "", "money-sums"), spent = totalMoney(entries), earned = totalMoney(entries, true);
  for (const [label, value] of [["支出", spent], ["收入", earned], ["剩下", earned - spent]]) {
    if (label === "剩下" && !earned) continue;
    const box = element("div");
    box.append(element("small", tr(label)), element("b", (value < 0 ? "−" : "") + money(Math.abs(value))));
    sums.append(box);
  }

  const form = element("form", "", "money-form"), field = (type, label, value = "") => {
    const input = document.createElement("input");
    Object.assign(input, { type, value });
    if (type !== "date") input.placeholder = tr(label);
    input.setAttribute("aria-label", tr(label));
    return input;
  };
  const amount = field("number", "金额"), title = field("text", "买了什么"), date = field("date", "日期", moneyMonth === iso().slice(0, 7) ? iso() : `${moneyMonth}-01`), kind = document.createElement("select");
  Object.assign(amount, { min: "0.01", max: "100000000", step: "0.01", required: true, inputMode: "decimal" });
  title.maxLength = 80;
  date.required = true;
  kind.setAttribute("aria-label", tr("类别"));
  kind.add(new Option(tr("自动分类"), ""));
  for (const [id, label] of moneyKinds) kind.add(new Option(tr(label), id));
  kind.add(new Option(tr("收入"), "income"));
  const add = element("button", tr("记下来"), "primary");
  form.append(amount, title, kind, date, add);
  form.onsubmit = async event => {
    event.preventDefault();
    const value = Math.round(amount.valueAsNumber * 100) / 100;
    if (!(value > 0)) return;
    add.disabled = true;
    const entry = newMoney({ title: title.value.trim(), amount: value, date: date.value, income: kind.value === "income", kind: kind.value });
    if (await changeSoon(data => { data.expenses = [entry, ...(data.expenses || [])]; })) { moneyMonth = entry.date.slice(0, 7); drawExpenses(); }
    else { add.disabled = false; backupStatus("保存失败，请重试"); }
  };

  const chart = element("div");
  chart.id = "moneyChart";
  const rows = moneyKinds.map(([id, label]) => ({ label: tr(label), value: totalMoney(entries.filter(entry => entry.kind === id)) })).filter(row => row.value).sort((a, b) => b.value - a.value);
  chartCopy.drawn.splice(0).forEach(old => old.destroy());
  if (rows.length && typeof Chart === "function") chart.append(chartPanel(tr("钱花在哪里"), rows, moneySign(), true));

  const list = element("div", "", "money-list");
  let day = "";
  for (const entry of entries) {
    if (entry.date !== day) list.append(element("h4", shortDate(dayStart(day = entry.date))));
    const row = element("div", "", "money-row"), choice = document.createElement("select");
    if (!entry.income) {
      for (const [id, label] of moneyKinds) choice.add(new Option(tr(label), id));
      choice.value = entry.kind;
      choice.setAttribute("aria-label", `${tr("类别")} · ${moneyName(entry)}`);
      choice.onchange = async () => { await changeSoon(data => { const found = data.expenses.find(other => other.id === entry.id); if (found) found.kind = choice.value; }); again(); };
    }
    const remove = button("删除", () => removeFrom("expenses", entry.id, moneyName(entry), again));
    remove.setAttribute("aria-label", `${tr("删除")} · ${moneyName(entry)}`);
    row.append(element("span", moneyName(entry)), element("b", (entry.income ? "+" : "") + money(entry.amount)), entry.income ? element("small", tr("收入")) : choice, remove);
    list.append(row);
  }
  if (!entries.length) list.append(element("p", tr("这个月还没有记账。可以对语音助手说「午餐 12 块」。")));
  const sign = settingsChoice("货币", [["$", "$"], ["S$", "S$"], ["RM", "RM"], ["¥", "¥"], ["", "不显示"]], moneySign(), async value => { await changeSoon(data => { data.currency = value; }); again(); });
  const signRow = element("label", "", "money-sign");
  signRow.append(element("span", tr("货币")), sign);
  dialogContent("记账", head, sums, form, chart, list, signRow);
}
