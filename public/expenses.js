// Money spent and received: one list, a month at a time.
// Order matters: the first kind whose words match is used.
const moneyKinds = [
  ["groceries", "买菜和日用", /买菜|超市|日用|杂货|\b(?:groceries|supermarket|fairprice|ntuc|giant|aeon|lotus'?s?|sheng siong|speedmart|mydin|jaya grocer)\b/i, "🛒"],
  ["food", "吃喝", /餐|饭|吃|喝|咖啡|奶茶|茶|面(?!试)|粿|水果|菜|零食|蛋糕|外卖|\b(?:breakfast|lunch|dinner|supper|food|coffee|tea|grab ?food|foodpanda|starbucks|mcdonald'?s?|kfc|restaurant|restoran|kopitiam|cafe|snacks?|meal)\b/i, "🍜"],
  ["travel", "交通", /车(?!位费)|巴士|地铁|油|停车|机票|船|过路|\b(?:grab|taxi|bus|mrt|lrt|train|petrol|petronas|shell|fuel|parking|toll|flight|airasia|ez-?link|simplygo|touch ?n ?go)\b/i, "🚌"],
  ["home", "住家和账单", /房租|水电|电费|水费|网费|话费|电话费|租金|房贷|保险|账单|\b(?:rent|bills?|electricity|tnb|water|internet|unifi|maxis|celcom|digi|singtel|starhub|simba|phone|insurance|mortgage)\b/i, "🏠"],
  ["family", "孩子和家人", /奶粉|尿片|尿布|孩子|小孩|幼儿园|给爸|给妈|父母|\b(?:kids?|child(?:care)?|diapers?|kindergarten|parents?)\b/i, "👪"],
  ["learn", "学习", /课程|学费|补习|书本|上课|\b(?:course|tuition|school|books?|udemy)\b/i, "📚"],
  ["health", "健康", /药|医|诊所|牙|体检|健身|\b(?:doctor|clinic|klinik|medicine|dentist|gym|pharmacy|watsons|guardian|hospital)\b/i, "💊"],
  ["fun", "娱乐", /电影|游戏|唱|旅|酒店|门票|\b(?:movies?|games?|netflix|spotify|hotel|agoda|tickets?|concert|gsc)\b/i, "🎬"],
  ["social", "人情和礼物", /红包|人情|份子|请客|礼物|捐/, "🎁"],
  ["shopping", "购物", /衣|鞋|裤|包包?$|化妆|买|\b(?:clothes|shoes|shopping|gifts?|shopee|lazada|amazon|uniqlo|ikea)\b/i, "👕"],
  ["other", "其他", /$^/, "📦"],
];
const moneyIncomes = [
  ["salary", "工资", /工资|薪水|薪资|\b(?:salary|payroll|gaji|wages?)\b/i, "💼"],
  ["bonus", "奖金", /奖金|花红|\bbonus\b/i, "🏆"],
  ["trade", "生意和兼职", /生意|兼职|货款|客户|\b(?:sales?|freelance|client|invoice)\b/i, "🏪"],
  ["given", "红包和礼金", /红包|礼金|\b(?:ang ?pow|gift)\b/i, "🎁"],
  ["interest", "利息和分红", /利息|分红|股息|\b(?:interest|dividend|hibah)\b/i, "🏦"],
  ["back", "退款和报销", /退款|报销|退税|\b(?:refund|reimburse\w*|cashback)\b/i, "🔁"],
  ["earned", "其他收入", /$^/, "💰"],
];
// Kinds the person made: { id, name, icon, income }.
const allKinds = (income = false) => [...(income ? moneyIncomes : moneyKinds).slice(0, -1).map(([id, name, , icon]) => ({ id, name: tr(name), icon })),
  ...(state.moneyKinds || []).filter(kind => Boolean(kind.income) === income),
  ...(income ? moneyIncomes : moneyKinds).slice(-1).map(([id, name, , icon]) => ({ id, name: tr(name), icon }))];
const kindOf = entry => allKinds(entry.income).find(kind => kind.id === entry.kind) || allKinds(entry.income).at(-1);
const moneyKind = (title, income = false) => {
  const own = title && (state.moneyKinds || []).find(kind => Boolean(kind.income) === income && title.toLowerCase().includes(kind.name.toLowerCase()));
  const list = income ? moneyIncomes : moneyKinds;
  return own ? own.id : (list.find(([, , words]) => words.test(title)) || list.at(-1))[0];
};
// The currency everything is counted in. Older notebooks only kept its sign.
const homeCurrency = () => state.currencyCode || { RM: "MYR", "S$": "SGD", "¥": "CNY", $: "USD" }[state.currency] || zoneCurrency();
const zoneCurrency = () => ({ "Asia/Kuala_Lumpur": "MYR", "Asia/Kuching": "MYR", "Asia/Singapore": "SGD", "Asia/Shanghai": "CNY", "Asia/Taipei": "TWD", "Asia/Hong_Kong": "HKD",
  "Asia/Bangkok": "THB", "Asia/Jakarta": "IDR", "Asia/Tokyo": "JPY", "Asia/Seoul": "KRW", "Asia/Manila": "PHP", "Asia/Ho_Chi_Minh": "VND", "Asia/Saigon": "VND",
  "Asia/Brunei": "BND", "Europe/London": "GBP", "Australia/Sydney": "AUD" })[Intl.DateTimeFormat().resolvedOptions().timeZone] || "USD";
const signOf = code => ({ MYR: "RM", SGD: "S$", USD: "$", CNY: "¥", EUR: "€", GBP: "£", TWD: "NT$", HKD: "HK$", THB: "฿", JPY: "JP¥", KRW: "₩", VND: "₫", PHP: "₱", INR: "₹" })[code] || code + " ";
const moneySign = () => state.currency === "" && !state.currencyCode ? "" : signOf(homeCurrency());
const money = amount => moneySign() + new Intl.NumberFormat(appLocale(), { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(amount);
const moneyList = () => state.expenses || [];
const moneyName = entry => entry.title || (entry.to ? tr("转账") : kindOf(entry).name);
const totalMoney = (entries, income = false) => entries.filter(entry => !entry.to && Boolean(entry.income) === income).reduce((sum, entry) => sum + Math.round(entry.amount * 100), 0) / 100;
// An entry with "to" moves money between two accounts, so it is neither spending nor income.
const newMoney = ({ title, amount, date, income, kind, ...rest }) => ({ id: crypto.randomUUID(), title, amount, date, income: Boolean(income), kind: rest.to ? "" : kind || moneyKind(title, Boolean(income)), created: Date.now(), ...rest });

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
  const entries = moneyList().filter(entry => match(entry.date)), spent = entries.filter(entry => !entry.income && !entry.to);
  if (!spent.length) return jarvisSay(`${name}还没有记下支出。`, `No spending is noted ${english}.`);
  const top = allKinds().map(({ id, name: label }) => [label, totalMoney(spent.filter(entry => kindOf(entry).id === id))]).filter(([, sum]) => sum).sort((a, b) => b[1] - a[1])[0];
  return jarvisSay(`${name}花了 ${money(totalMoney(spent))}，共${spent.length}笔。最多是${top[0]}，${money(top[1])}。`,
    `You spent ${money(totalMoney(spent))} ${english}. Most went to ${top[0].toLowerCase()}, ${money(top[1])}.`);
}
