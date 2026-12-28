// A photo of a receipt becomes one entry. The picture is read on this device and is not kept.
function receiptAmounts(line) {
  // Scans often put a space or a comma where the point is: "12 .90", "12,90".
  const text = line.replace(/(\d)\s*([.,])\s*(\d{2})(?!\d)/g, "$1.$3");
  return [...text.matchAll(/(?<![\d.:/-])(\d{1,3}(?:,\d{3})+|\d{1,7})\.(\d{2})(?![\d%:/-]|\s*%)/g)].map(found => Number(found[1].replace(/,/g, "") + "." + found[2])).filter(Boolean);
}
function readReceipt(text) {
  const lines = text.split("\n").map(line => line.replace(/\s+/g, " ").trim()).filter(Boolean), found = [];
  lines.forEach((line, index) => {
    const words = line.toLowerCase().replace(/(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, "");
    if (/sub\s*-?\s*total|total\s*(?:qty|quantity|items?|item\(s\)|savings?|discount|sst|gst|tax|excl)|小计|折扣|优惠|找零|找赎|change|baki|tunai|\bcash\b(?!\s*sale)|tender|rounding|pembundaran|数量|件数/.test(words)) return;
    const rank = /grand\s*total|amount\s*(?:due|payable)|nett?\s*(?:total|amount)|total\s*(?:due|payable|amount|sales|rm|sgd|incl)|jumlah\s*(?:besar|perlu|bersih|keseluruhan)|实付|实收|应付|应收/.test(words) ? 3 : /\bt[o0]ta[l1i]\b|jumlah|合计|总计|总额|总数|共计/.test(words) ? 2 : /\b(?:visa|master(?:card)?|debit|paynow|duitnow|nets|grabpay|tng|e-?wallet)\b|微信|支付宝/.test(words) ? 1 : 0;
    if (!rank) return;
    // The amount may stand on the line below its word.
    const own = receiptAmounts(line), below = own.length ? own : /^\D*$/.test(lines[index + 1] || "x") || (lines[index + 1] || "").length > 14 ? [] : receiptAmounts(lines[index + 1]);
    if (below.length) found.push({ rank, amount: below.at(-1), index });
  });
  found.sort((a, b) => b.rank - a.rank || b.index - a.index);
  const paidWith = /change|找零|baki|tunai|\bcash\b|tender/i, others = lines.filter(line => !paidWith.test(line)).flatMap(receiptAmounts);
  const amount = found[0]?.amount || Math.max(0, ...others);
  let date = "";
  for (const line of lines) {
    for (const part of line.match(/20\d\d\s?[-/.年]\s?\d{1,2}\s?[-/.月]\s?\d{1,2}|\d{1,2}\s?[-/.]\s?\d{1,2}\s?[-/.]\s?(?:20)?\d\d(?!\d)|\d{1,2}[ -]?(?:jan|feb|ma[rcy]|mei|apr|ju[nl]|aug|ogos|sep|o[ck]t|nov|de[cs]|dis)[a-z]*[ -,]*(?:20)?\d\d/gi) || []) {
      const read = statementDate(part.replace(/\s?([-/.年月])\s?/g, "$1"));
      if (read && read.date <= addDays(iso(), 1) && read.date > addDays(iso(), -1100)) { date = read.date; break; }
    }
    if (date) break;
  }
  const dull = /receipt|invoice|resit|welcome|selamat|thank|terima kasih|tax|gst|sst|reg\.?\s*no|co\.?\s*reg|tel|phone|fax|www|http|@|date|time|table|cashier|小票|收据|发票|欢迎|电话|日期|单号|订单/i;
  const named = line => line.length < 60 && ((line.match(/\p{L}/gu) || []).length >= 4 || (line.match(/\p{Script=Han}/gu) || []).length >= 2) && (line.match(/[\p{L}\s&'.()-]/gu) || []).length / line.length > .7;
  const title = (lines.slice(0, 7).find(line => named(line) && !dull.test(line) && !receiptAmounts(line).length) || "").replace(/^[^\p{L}\d]+|[^\p{L}\d).]+$/gu, "").slice(0, 60);
  const code = /S\$|\bSGD\b|singapore/i.test(text) ? "SGD" : /\bRM\s?\d|\bMYR\b|malaysia|sdn\.?\s*bhd/i.test(text) ? "MYR" : /元|￥/.test(text) ? "CNY" : /฿|\bTHB\b/.test(text) ? "THB" : /\bIDR\b|\bRp\.?\s?\d/.test(text) ? "IDR" : /\bUSD\b|US\$/.test(text) ? "USD" : "";
  return { amount, date, title, code, sure: Boolean(found.length) };
}
function openReceipt() {
  const status = element("p", tr("放平、光线够、拍到整张。照片只在这台设备里读，读完不会留着。")), choices = element("div", "", "feature-links");
  status.setAttribute("role", "status");
  const take = async file => {
    choices.hidden = true;
    status.textContent = tr("正在看图片里的字…");
    try {
      const text = await readPictureWords(file, percent => { status.textContent = `${tr("正在看图片里的字…")} ${percent}%`; });
      if (!status.isConnected) return;
      const read = readReceipt(text), home = homeCurrency();
      if (!read.amount) throw Error("nothing");
      const foreign = read.code && read.code !== home;
      openMoneyForm({ title: read.title, date: read.date || iso(), amount: read.amount, ...(foreign ? { foreign: { amount: read.amount, code: read.code } } : {}) });
      const note = element("p", tr(read.sure ? "读好了。请先对一下金额和日期，再保存。" : "没找到总数，先用了最大的数字。请改对再保存。"), "money-hint");
      note.setAttribute("role", "status");
      $("libraryDialogBody").prepend(note);
    } catch (error) {
      console.warn("Receipt:", error.message);
      choices.hidden = false;
      status.textContent = tr("没有读到金额。请拍近一点、光线亮一点再试，或自己填。");
    }
  };
  choices.append(button("拍照", () => chooseFile("image/jpeg,image/png,image/webp", take, true), "primary"), button("选图片", () => chooseFile("image/jpeg,image/png,image/webp", take)));
  dialogContent("拍收据", status, choices);
}
