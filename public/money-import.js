// Reads bank statements and payment messages into entries that the person checks before saving.
const statementMonths = { jan: 1, feb: 2, mac: 3, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, ogos: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dis: 12, dec: 12 };
function statementDate(text, year = new Date().getFullYear()) {
  const words = String(text ?? "").trim();
  let found, parts;
  if (found = words.match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/)) parts = [found[1], found[2], found[3]];
  else if (found = words.match(/^(\d{1,2})[-/ .]?([a-z]{3,4})[a-z]*[-/ .,]*(\d{4}|\d{2}(?![\d:.]|\s+(?:jan|feb|ma[rcy]|apr|mei|ju[nl]|aug|ogos|sep|o[ck]t|nov|de[cs]|dis)\b))?(?![a-z])/i)) parts = [found[3], statementMonths[found[2].toLowerCase()], found[1]];
  else if (found = words.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?(?![\d,.])/)) parts = [found[3], found[2], found[1]];
  if (!parts || !parts[1]) return null;
  let [y, m, d] = parts.map(part => Number(part || 0));
  if (m > 12 && d <= 12) [m, d] = [d, m];
  const guessed = !y;
  y = !y ? year : y < 100 ? 2000 + y : y;
  let date = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const real = new Date(`${date}T12:00:00`);
  if (m < 1 || m > 12 || d < 1 || real.getMonth() !== m - 1 || y < 2000 || y > 2100) return null;
  // A December line in a statement read in January belongs to last year.
  if (guessed && date > addDays(iso(), 1)) date = `${y - 1}${date.slice(4)}`;
  return { date, length: found[0].length };
}
const statementAmount = text => {
  const words = String(text ?? "").trim(), value = Number(words.replace(/[^\d.]/g, ""));
  if (!/\d/.test(words) || !Number.isFinite(value)) return null;
  return /^\s*[-−(]|[-−]\s*$|\bDR\b/i.test(words.replace(/^[A-Z$¥€£]+\s*/i, "")) || /^[A-Z$]+\s*[-−]/i.test(words) ? -value : value;
};
const statementIncome = /salary|gaji|credit(?! card)|deposit|transfer in|received|refund|cashback|interest|dividend|hibah|inward|工资|存入|收到|入账|退款|利息/i;

function readStatementRows(rows) {
  const names = { date: /^(?:.*\bdate\b.*|tarikh.*|.*日期.*|.*时间.*)$/i, out: /withdraw|debit(?!.*credit)|money out|paid out|支出|debet/i, in: /deposit|credit(?!.*debit)|money in|paid in|收入|kredit/i, amount: /amount|jumlah|金额/i, title: /desc|detail|particular|reference|merchant|payee|butir|说明|摘要|商户|备注|交易对方|商品/i, kind: /^(?:收\/支|收支|type|dr\/cr|cr\/dr)$/i };
  let at = {}, start = -1;
  for (let index = 0; index < Math.min(rows.length, 40); index++) {
    const found = {};
    for (const [key, words] of Object.entries(names)) { const column = rows[index].findIndex((cell, place) => words.test(String(cell).trim()) && !Object.values(found).includes(place)); if (column >= 0) found[key] = column; }
    if (found.date !== undefined && (found.amount ?? found.out ?? found.in) !== undefined) { at = found; start = index; break; }
  }
  const entries = [];
  for (const row of rows.slice(start + 1)) {
    const column = at.date ?? row.findIndex(cell => statementDate(cell)), day = statementDate(row[column]);
    if (!day) continue;
    let value;
    if (at.out !== undefined || at.in !== undefined) {
      const out = Math.abs(statementAmount(row[at.out]) || 0), back = Math.abs(statementAmount(row[at.in]) || 0);
      value = back || -out || null;
    }
    if (!value && at.amount !== undefined) {
      value = statementAmount(row[at.amount]);
      const side = String(row[at.kind] ?? "");
      if (/^(?:支出|dr|debit)/i.test(side)) value = -Math.abs(value);
      else if (/^(?:收入|cr|credit)/i.test(side)) value = Math.abs(value);
      else if (at.kind !== undefined && /不计|\//.test(side)) continue;
    }
    if (start < 0) { const cell = row.find((text, place) => place !== column && /^[^\d]{0,4}[-−(]?[\d,]+\.\d\d\)?\s*(?:CR|DR)?$/i.test(String(text).trim())); value = statementAmount(cell); }
    if (!value) continue;
    const title = String(at.title !== undefined ? row[at.title] : row.filter((cell, place) => place !== column && /[a-z\u4e00-\u9fff]{3}/i.test(cell)).join(" ")).replace(/\s+/g, " ").trim().slice(0, 80);
    entries.push({ date: day.date, title, amount: Math.abs(value), income: value > 0, sure: at.out !== undefined || at.in !== undefined || at.kind !== undefined || value < 0 });
  }
  // A plain amount column without any minus sign lists spending, as card statements do.
  if (entries.length && entries.every(entry => entry.income && !entry.sure)) for (const entry of entries) entry.income = statementIncome.test(entry.title);
  return entries;
}
function readStatementLines(lines) {
  const year = Number(lines.join(" ").match(/\b(20[2-4]\d)\b/)?.[1]) || new Date().getFullYear(), entries = [];
  let balance = null, last = null;
  for (const line of lines) {
    const text = line.replace(/\t/g, "  "), day = statementDate(text, year);
    const amounts = [...text.matchAll(/(?<![\d,.])([-−+]?\s?(?:RM|SGD|S?\$)?\s?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2})(?!\d)\s*([-−+]|CR\b|DR\b)?/gi)];
    if (/balance (?:b\/?f|brought|forward)|baki (?:permulaan|awal)|beginning balance|opening balance|previous balance/i.test(text) && amounts.length) { balance = Math.abs(statementAmount(amounts.at(-1)[1])); last = null; continue; }
    if (/^(?:total|jumlah|closing|ending|baki akhir)/i.test(text.trim())) { last = null; continue; }
    if (!day || !amounts.length) {
      // The name of a shop is often on the line below.
      if (last && !amounts.length && last.lines < 2 && /[a-z\u4e00-\u9fff]{3}/i.test(text) && text.length < 60) { last.title = `${last.title} ${text.trim()}`.replace(/\s+/g, " ").trim().slice(0, 80); last.lines++; }
      continue;
    }
    const first = amounts[0], value = Math.abs(statementAmount(first[1])), after = amounts.length > 1 ? Math.abs(statementAmount(amounts.at(-1)[1])) : null;
    let title = text.slice(day.length, first.index).trim();
    const again = statementDate(title, year);
    if (again) title = title.slice(again.length).trim();
    let income = null, sure = true;
    if (after !== null && balance !== null && Math.abs(Math.abs(after - balance) - value) < 0.011) income = after > balance;
    else if (/[-−]|DR/i.test(first[2] || "") || /^[-−]/.test(first[1])) income = false;
    else if (/\+|CR/i.test(first[2] || "") || /^\+/.test(first[1])) income = true;
    else { income = statementIncome.test(title); sure = false; }
    if (after !== null) balance = after;
    if (!value) continue;
    last = { date: day.date, title: title.replace(/\s+/g, " ").slice(0, 80), amount: value, income, sure, lines: 0 };
    entries.push(last);
  }
  return entries;
}
// "You've spent RM23.50 at STARBUCKS on 27/12/26"
function readPaymentWords(text) {
  return text.split(/\n+/).map(line => {
    const found = line.match(/(?:\b(RM|MYR|SGD|USD|CNY)|(S\$|US\$|[$¥￥]))\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)/i) || line.match(/()()((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s*(?:元|块)/);
    if (!found) return null;
    const code = { RM: "MYR", S$: "SGD", US$: "USD", "¥": "CNY", "￥": "CNY" }[(found[1] || found[2]).toUpperCase()] || found[1]?.toUpperCase() || homeCurrency();
    const rest = line.slice(found.index + found[0].length), shop = rest.match(/(?:\bat|\bto|\bfrom|\bkepada|\bdi|\bdaripada|在|向|给)\s*[:：]?\s*(.{2,60}?)(?=\s+(?:on|via|using|at \d|pada|ref|with|from|dated)\b|[.,，。;(]|\s\d{1,2}[/-]\d|消费|支付|付款|转账|$)/i);
    const dated = line.match(/\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d\d-\d\d|\d{1,2} ?(?:jan|feb|ma[rcy]|mei|apr|ju[nl]|aug|ogos|sep|o[ck]t|nov|de[cs]|dis)[a-z]* ?(?:\d{4})?/i), day = dated && statementDate(dated[0]);
    const amount = Number(found[3].replace(/,/g, ""));
    if (!amount) return null;
    return { date: day?.date || iso(), title: (shop?.[1] || line.slice(0, 40)).trim(), amount, code, income: /received|credited|deposit|refund|diterima|masuk|收到|入账|到账|退款/i.test(line), sure: true };
  }).filter(Boolean);
}

function openStatement() {
  const account = accountSelect("cash", "放进哪个账户"), words = document.createElement("textarea"), picked = moneyAccounts().find(entry => entry.type === "bank");
  if (picked) account.value = picked.id;
  words.rows = 4;
  words.placeholder = tr("例如：You have spent RM23.50 at STARBUCKS");
  words.setAttribute("aria-label", tr("银行短信或通知"));
  const place = element("label", tr("放进哪个账户"), "money-field");
  place.append(account);
  const read = (entries, note) => entries.length ? checkStatement(entries, account.value) : backupStatus(note);
  dialogContent("导入银行记录", element("p", tr("在银行应用或网站下载对账单，再选文件。文件只在这台设备里读取，不会上传。")), place,
    button("选对账单（CSV 或 PDF）", () => chooseFile(".csv,.pdf,text/csv,text/comma-separated-values,application/pdf", async file => {
      backupStatus("正在读取…");
      try {
        if (file.size > 20e6) throw Error("size");
        if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") return read(readStatementLines(await pdfScheduleLines(file)), "这份 PDF 里没有找到交易。扫描的图片读不到，请改用 CSV。");
        let text = await file.text();
        if (text.includes("\ufffd")) text = new TextDecoder("gb18030").decode(await file.arrayBuffer());
        read(readStatementRows(Papa.parse(text.replace(/^\ufeff/, ""), { skipEmptyLines: "greedy" }).data), "这个文件里没有找到日期和金额。");
      } catch (error) {
        console.warn("Statement:", error.message);
        backupStatus(error.name === "PasswordException" ? "这份 PDF 有密码。请先存成没有密码的，或改用 CSV。" : "这个文件读不到，请换 CSV 再试。");
      }
    }), "primary"),
    element("h3", tr("或贴上银行短信、通知")), words, button("读取文字", () => read(readPaymentWords(words.value), "没有找到金额。金额前面要有 RM、S$ 或 $。")));
}
function checkStatement(found, account) {
  const home = homeCurrency(), old = moneyList(), used = new Set();
  const rows = found.slice(0, 1000).map(entry => {
    const same = old.find(other => !used.has(other.id) && other.date === entry.date && Boolean(other.income) === entry.income && Math.abs((entry.code && other.foreign?.code === entry.code ? other.foreign.amount : other.amount) - entry.amount) < 0.005);
    if (same) used.add(same.id);
    return { ...entry, kind: moneyKind(entry.title, entry.income), take: !same, same: Boolean(same) };
  });
  const list = element("div", "", "statement-list"), save = button("", async () => {
    const added = rows.filter(row => row.take).map(({ date, title, amount, income, kind, code }) => {
      const foreign = code && code !== home;
      return newMoney({ date, title, income, kind, account, amount: foreign ? Math.max(.01, Math.round(amount * rateBetween(code, home) * 100) / 100) : amount, ...(foreign ? { foreign: { amount, code } } : {}) });
    });
    if (!added.length) return;
    save.disabled = true;
    if (!await changeSoon(data => { data.expenses = [...added, ...(data.expenses || [])]; })) { save.disabled = false; return backupStatus("保存失败，请重试"); }
    libraryDialog.close();
    moneyMonth = added.map(entry => entry.date).sort().at(-1).slice(0, 7);
    openMoneyTab("list");
    const ids = new Set(added.map(entry => entry.id));
    offerUndo(`${tr("记好了")} · ${added.length}`, data => { data.expenses = data.expenses.filter(entry => !ids.has(entry.id)); }, renderMoney);
  }, "primary");
  const count = () => { const number = rows.filter(row => row.take).length; save.textContent = `${tr("记下选好的")} (${number})`; save.disabled = !number; };
  for (const row of rows) {
    const line = element("div", "", "statement-row"), take = document.createElement("input"), label = element("label"), side = document.createElement("select"), kind = document.createElement("select");
    Object.assign(take, { type: "checkbox", checked: row.take });
    take.onchange = () => { row.take = take.checked; count(); };
    const amount = element("b", ""), text = element("span");
    text.append(element("span", row.title || tr("没有名称")), element("small", shortDate(dayStart(row.date)) + (row.same ? ` · ${tr("好像记过了")}` : row.sure ? "" : ` · ${tr("请看一下是收入还是支出")}`)));
    side.setAttribute("aria-label", `${tr("收入或支出")} · ${row.title}`);
    side.add(new Option(tr("支出"), "")); side.add(new Option(tr("收入"), "1"));
    side.value = row.income ? "1" : "";
    kind.setAttribute("aria-label", `${tr("类别")} · ${row.title}`);
    const kinds = () => {
      kind.replaceChildren(...allKinds(row.income).map(entry => new Option(`${entry.icon} ${entry.name}`, entry.id)));
      kind.value = row.kind;
      amount.textContent = (row.code ? signOf(row.code) : moneySign()) + new Intl.NumberFormat(appLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(row.amount);
      amount.className = row.income ? "money-in" : "money-out";
    };
    side.onchange = () => { row.income = Boolean(side.value); row.kind = moneyKind(row.title, row.income); kinds(); };
    kind.onchange = () => { row.kind = kind.value; };
    kinds();
    label.append(take, text, amount);
    line.append(label, side, kind);
    list.append(line);
  }
  count();
  dialogContent("看一下再记", element("p", `${tr("找到")} ${rows.length} ${tr("笔。不要的就取消打勾。")}`), save, list);
}
