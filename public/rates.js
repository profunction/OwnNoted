// Exchange rates of the day. Only a list of rates is downloaded; nothing about the person is sent.
const rateSources = ["https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.min.json", "https://latest.currency-api.pages.dev/v1/currencies/eur.min.json"];
const commonCurrencies = ["MYR", "SGD", "USD", "CNY", "THB", "IDR", "JPY", "TWD", "HKD", "KRW", "VND", "PHP", "AUD", "GBP", "EUR", "INR"];
let ratesNow = startRates, ratesChecked = "", ratesBusy;
try {
  const kept = JSON.parse(localStorage.getItem("OwnNoted.rates"));
  if (kept?.rates?.USD && kept.date >= startRates.date) { ratesNow = { date: kept.date, rates: { ...startRates.rates, ...kept.rates } }; ratesChecked = kept.checked || ""; }
} catch {}
// How much of "to" one unit of "from" buys.
const rateBetween = (from, to) => ratesNow.rates[to] / ratesNow.rates[from];
async function fetchRates(force = false) {
  if (ratesBusy) return ratesBusy;
  if (!force && ratesChecked === iso()) return true;
  return ratesBusy = (async () => {
    for (const source of rateSources) {
      try {
        const response = await fetch(source, { cache: "no-cache", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout?.(15000) });
        if (!response.ok) continue;
        const found = await response.json(), rates = {};
        for (const code of Object.keys(startRates.rates)) {
          const value = found.eur?.[code.toLowerCase()];
          if (Number.isFinite(value) && value > 0) rates[code] = value;
        }
        if (!rates.USD || !rates.MYR || !/^\d{4}-\d\d-\d\d$/.test(found.date)) continue;
        if (found.date >= ratesNow.date) ratesNow = { date: found.date, rates: { ...startRates.rates, ...rates } };
        ratesChecked = iso();
        try { localStorage.setItem("OwnNoted.rates", JSON.stringify({ ...ratesNow, checked: ratesChecked })); } catch {}
        return true;
      } catch (error) { console.warn("Rates:", error.message); }
    }
    return false;
  })().finally(() => { ratesBusy = null; });
}
// Every day, once someone keeps spending here.
function dailyRates() {
  if (!state || !navigator.onLine || (!state.expenses?.length && view !== 12)) return;
  if (ratesChecked !== iso()) fetchRates().then(done => { if (done && view === 12 && !document.querySelector("dialog[open]")) renderMoney(); });
}
addEventListener("online", dailyRates);
document.addEventListener("visibilitychange", () => { if (!document.hidden) dailyRates(); });
setTimeout(dailyRates, 4000);
setInterval(dailyRates, 3600000);

let currencyNames, currencyNamesFor;
function currencyList() {
  if (currencyNamesFor === appLanguage) return currencyNames;
  const place = new Intl.DisplayNames([appLocale()], { type: "region" }), coin = new Intl.DisplayNames([appLocale()], { type: "currency" }), found = new Map();
  for (const [country, code] of Object.entries(countryCurrencies)) {
    let name = country;
    try { name = place.of(country); } catch {}
    if (!found.has(code)) found.set(code, []);
    found.get(code).push([country, name]);
  }
  currencyNames = [...found].map(([code, countries]) => {
    // A currency carries its own country's flag: the first two letters of its code.
    const own = countries.find(([country]) => country === code.slice(0, 2));
    const home = own || (code === "EUR" ? ["EU"] : countries[0]);
    let name = code;
    try { name = coin.of(code); } catch {}
    return { code, name, countries: countries.map(([, country]) => country), flag: String.fromCodePoint(...[...home[0]].map(letter => letter.charCodeAt(0) + 127397)) };
  }).sort((a, b) => {
    const [x, y] = [a, b].map(({ code }) => commonCurrencies.indexOf(code) + 1 || 99);
    return x - y || a.code.localeCompare(b.code);
  });
  currencyNamesFor = appLanguage;
  return currencyNames;
}
const currencyFlag = code => currencyList().find(entry => entry.code === code)?.flag || "";
const rateText = value => new Intl.NumberFormat(appLocale(), value >= 1 ? { maximumFractionDigits: value >= 1000 ? 0 : value >= 100 ? 2 : 4 } : { maximumSignificantDigits: 4 }).format(value);
function currencySelect(value, label) {
  const control = document.createElement("select");
  control.setAttribute("aria-label", tr(label));
  for (const { code, name } of currencyList()) control.add(new Option(`${code} · ${name}`, code));
  control.value = value;
  return control;
}
let converting = { amount: "100", from: "" };
function openRates() {
  const { amount: typed } = converting, amount = document.createElement("input"), search = document.createElement("input"), list = element("div", "", "rate-list");
  const from = currencySelect(converting.from || homeCurrency(), "从哪种钱");
  Object.assign(amount, { type: "number", min: "0", step: "any", inputMode: "decimal", value: typed });
  amount.setAttribute("aria-label", tr("金额"));
  Object.assign(search, { type: "search", placeholder: tr("搜索国家或货币") });
  search.setAttribute("aria-label", tr("搜索国家或货币"));
  const draw = () => {
    converting = { amount: amount.value, from: from.value };
    const words = search.value.trim().toLowerCase(), home = homeCurrency();
    const rows = currencyList().filter(entry => entry.code !== from.value && (!words || [entry.code, entry.name, ...entry.countries].some(text => text.toLowerCase().includes(words))));
    rows.sort((a, b) => (b.code === home) - (a.code === home));
    list.replaceChildren(...rows.map(({ code, name, flag, countries }) => {
      const row = button("", () => { amount.value = String(Number((amount.valueAsNumber * rateBetween(from.value, code)).toPrecision(6)) || 0); from.value = code; search.value = ""; draw(); libraryDialog.scrollTo(0, 0); }, "rate-row");
      const label = element("span"), match = words && countries.find(country => country.toLowerCase().includes(words));
      label.append(element("b", code), element("small", match && match !== name ? `${name} · ${match}` : name));
      const value = element("span", "", "rate-value");
      value.append(element("b", rateText((amount.valueAsNumber || 0) * rateBetween(from.value, code))), element("small", `1 ${from.value} = ${rateText(rateBetween(from.value, code))}`));
      row.append(element("i", flag), label, value);
      return row;
    }), ...(rows.length ? [] : [element("p", tr("没有找到"))]));
  };
  amount.oninput = search.oninput = from.onchange = draw;
  const head = element("div", "", "rate-head"), note = element("p", "", "rate-note");
  head.append(amount, from);
  const about = () => { note.textContent = `${tr("汇率日期")} ${ratesNow.date} · ${tr("中间价，银行和换钱店会有差别。")}`; };
  const update = button("更新汇率", async () => {
    update.disabled = true;
    const done = await fetchRates(true);
    update.disabled = false;
    if (!update.isConnected) return;
    about(); draw();
    backupStatus(done ? "汇率已更新" : "现在连不上，先用上次的汇率。");
  });
  about(); draw();
  dialogContent("汇率换算", head, note, update, search, list);
  if (ratesChecked !== iso()) fetchRates().then(done => { if (done && list.isConnected) { about(); draw(); } });
}
