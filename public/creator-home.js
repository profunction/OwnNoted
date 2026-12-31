// The first page for short videos: what was earned, what to do next, and what is selling. The figure cards follow Tremor Blocks (MIT).
const creatorSum = (videos, key) => Math.round(videos.reduce((total, video) => total + (video[key] || 0), 0) * 100) / 100;
const creatorWeeks = 8;
function creatorCard(title, link, open) {
  const card = element("section", "", "shorts-card"), head = element("div", "", "shorts-card-head");
  head.append(element("h3", tr(title)));
  if (link) head.append(button(link, open, "shorts-more"));
  card.append(head);
  return card;
}
// A small line without axes; the numbers are written next to it.
function sparkLine(values) {
  const low = Math.min(...values), range = Math.max(...values) - low || 1;
  const points = values.map((value, index) => [index / (values.length - 1) * 60 + 2, 20 - (value - low) / range * 16]);
  const box = element("span", "", values.at(-1) >= values[0] ? "spark is-up" : "spark is-down");
  box.innerHTML = `<svg viewBox="0 0 64 24" aria-hidden="true"><polyline points="${points.map(point => point.map(value => value.toFixed(1)).join()).join(" ")}" /><circle cx="${points.at(-1)[0].toFixed(1)}" cy="${points.at(-1)[1].toFixed(1)}" r="2.5" /></svg>`;
  return box;
}
function creatorWeekBars(posted) {
  const today = dayStart(iso()), monday = new Date(today);
  monday.setDate(today.getDate() - (today.getDay() + 6) % 7);
  const weeks = Array.from({ length: creatorWeeks }, (_, index) => {
    const from = new Date(monday), to = new Date(monday);
    from.setDate(monday.getDate() - 7 * (creatorWeeks - 1 - index));
    to.setDate(from.getDate() + 7);
    return { from, value: creatorSum(posted.filter(video => video.date >= iso(from) && video.date < iso(to)), "commission") };
  });
  const most = Math.max(...weeks.map(week => week.value), 1), bars = element("div", "", "shorts-bars");
  bars.setAttribute("role", "img");
  bars.setAttribute("aria-label", weeks.map(week => `${shortDate(week.from)} ${money(week.value)}`).join(", "));
  for (const week of weeks) {
    const bar = element("span");
    bar.title = `${shortDate(week.from)} · ${money(week.value)}`;
    bar.style.setProperty("--tall", week.value / most);
    bars.append(bar);
  }
  const ends = element("div", "", "shorts-bar-ends");
  ends.append(element("span", shortDate(weeks[0].from)), element("span", tr("这个星期")));
  const box = element("div");
  box.append(bars, ends);
  return box;
}
function creatorHomePage() {
  const today = iso(), month = today.slice(0, 7), before = dayStart(month + "-01");
  before.setDate(0);
  const posted = creatorVideos().filter(video => video.state === "posted"), now = posted.filter(video => video.date.startsWith(month)), last = posted.filter(video => video.date.startsWith(iso(before).slice(0, 7)));
  const earned = creatorSum(now, "commission"), old = creatorSum(last, "commission"), views = creatorSum(now, "views"), orders = creatorSum(now, "orders");
  const page = element("div", "", "shorts-home"), hero = element("section", "", "shorts-hero"), figure = element("div", "", "shorts-figure");
  figure.append(element("small", tr("这个月的佣金")), element("b", money(earned)));
  const compared = old ? `${earned >= old ? "▲" : "▼"} ${chartNumber(Math.abs(Math.round((earned - old) / old * 100)))}% ${tr("比上个月")}` : tr("按视频发布的日期算");
  figure.append(element("span", compared, old ? "shorts-change" : ""));
  const facts = element("div", "", "shorts-facts");
  for (const [label, value] of [["播放", chartNumber(views)], ["订单", chartNumber(orders)], ["千次播放赚", views ? money(Math.round(earned / views * 100000) / 100) : "–"]]) {
    const box = element("div");
    box.append(element("small", tr(label)), element("b", value));
    facts.append(box);
  }
  hero.append(figure, creatorWeekBars(posted), facts);

  const steps = creatorCard("视频进度", "", null), flow = element("div", "", "shorts-flow");
  for (const [id, label] of videoStates) {
    const step = button("", () => { creatorState = id; openCreator("videos"); });
    step.append(element("b", String(creatorVideos().filter(video => video.state === id).length)), element("span", tr(label)));
    flow.append(step);
  }
  steps.append(flow);
  page.append(hero, steps);

  // What to do next, the most urgent first.
  const todo = [], due = creatorVideos().filter(video => video.state !== "posted" && video.date && video.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  for (const video of due.slice(0, 3)) todo.push([video.name, video.date < today ? `${tr("过了")} ${shortDate(dayStart(video.date))}` : tr("今天要发"), () => openVideoForm(video)]);
  if (!creatorAccounts().length) todo.push([tr("加上你的 TikTok 账号"), tr("只记名字，不用密码"), () => openVideoAccount()]);
  for (const account of creatorAccounts()) if (accountWeek(account).left) todo.push([`${account.name} · ${accountWeek(account).done} / ${account.weekly}`, tr("这个星期还没发够，写下一条"), () => openScriptWriter({ account })]);
  if (!creatorProducts().length) todo.push([tr("选一个商品"), tr("填售价和佣金，算出每单赚多少"), () => openProductForm()]);
  else if (!creatorVideos().length) todo.push([tr("写下第一条视频的想法"), tr("标题、文案和哪天发"), () => openVideoForm()]);
  const empty = posted.filter(video => !video.views);
  if (empty.length) todo.push([tr("补上播放和佣金"), `${empty.length} ${tr("条视频还没填")}`, () => openVideoForm(empty[0])]);
  if (todo.length) {
    const card = creatorCard("接下来做这个", "", null);
    for (const [title, detail, open] of todo.slice(0, 4)) {
      const row = button("", open, "shorts-next"), words = element("span");
      words.append(element("b", title), element("small", detail));
      row.append(words, element("em", "›"));
      card.append(row);
    }
    page.append(card);
  }

  page.append(hotHomeCard(), socialHomeCard());

  const talk = creatorCard("AI 讨论", "", null), faces = element("div", "", "council-faces");
  for (const role of councilRoles) faces.append(element("span", councilName(role)));
  talk.append(element("p", tr("几位 AI 帮你看商品、想拍法、算账和挑毛病，最后给下一步。"), "money-hint"), faces, button("开始讨论", () => {
    const top = [...creatorProducts()].sort((a, b) => saleEarns(b) - saleEarns(a)).slice(0, 5);
    openCouncil(copyForLanguage(top.length ? "这几个商品，先带货哪一个？" : "怎样选第一个带货商品？", top.length ? "Which of these products should I sell first?" : "How do I choose a first product to sell?", top.length ? "Produk mana patut saya jual dahulu?" : "Bagaimana memilih produk pertama untuk dijual?"), top.map(productFacts).join("; "));
  }, "primary"));
  page.append(talk);

  const best = [...creatorProducts()].sort((a, b) => saleEarns(b) - saleEarns(a)).slice(0, 3);
  if (best.length) {
    const card = creatorCard("每单赚最多", "全部", () => openCreator("products"));
    best.forEach((product, index) => card.append(creatorRow(String(index + 1), product.name, `${money(product.price || 0)} · ${product.rate || 0}%`, money(saleEarns(product)), tr("每单赚"), () => openProductForm(product))));
    page.append(card);
  }
  marketRegion ||= homeCurrency() === "SGD" ? "SG" : "MY";
  const hot = marketList().filter(entry => entry.region === marketRegion && marketKind(entry) === "product").sort((a, b) => marketMain(b) - marketMain(a)).slice(0, 3);
  const card = creatorCard("市场热卖", hot.length ? "全部" : "", () => { if (marketBoard === "live") marketBoard = "product"; openCreator("market"); });
  hot.forEach((entry, index) => {
    const row = creatorRow(String(index + 1), entry.name, [entry.price ? marketMoney(entry.price, entry.region) : "", entry.rate ? `${tr("佣金")} ${entry.rate}%` : ""].filter(Boolean).join(" · "), ...marketFigure(entry, "sold").map((text, place) => place ? tr(text) : text), () => openMarketEntry(entry));
    if (entry.log?.length > 1) row.querySelector(".money-amount").before(sparkLine(entry.log.slice(-14).map(([, value]) => value)));
    row.classList.toggle("has-spark", entry.log?.length > 1);
    card.append(row);
  });
  if (!hot.length) card.append(element("p", tr("把免费热卖榜贴进来，就能看到什么在红。"), "money-hint"), button("看市场", () => openCreator("market"), "primary"));
  page.append(card);
  return [page];
}
