const occupationGroups = {
  "1": ["管理人员", "Managers", "Pengurus", "管理岗位通常以工资为主，部分私营岗位另有绩效奖励。政府和公共职位请查看公开任职条件。", "Look for salaried management roles. Some private-sector roles also offer performance pay. Check formal eligibility for public roles.", "Cari jawatan pengurusan bergaji. Sesetengah jawatan swasta menawarkan bonus prestasi. Semak syarat untuk jawatan awam."],
  "2": ["专业人员", "Professionals", "Profesional", "常见途径是受雇，或凭资历按项目收费。医疗、法律等受监管职业须先查当地执照。", "Common routes are salaried employment and project fees for qualified work. Check licensing for regulated professions such as health and law.", "Laluan lazim ialah pekerjaan bergaji dan fi projek untuk kerja berkelayakan. Semak lesen bagi profesion terkawal seperti kesihatan dan undang-undang."],
  "3": ["技术与辅助专业人员", "Technicians and associate professionals", "Juruteknik dan profesional bersekutu", "可从学徒或助理岗位开始，按小时、班次或月领薪。有资质后可争取负责更复杂的工作。", "Start with apprenticeships or assistant roles paid by hour, shift or month. Qualifications can open more advanced roles.", "Mulakan dengan perantisan atau jawatan pembantu bergaji mengikut jam, syif atau bulan. Kelayakan membuka peluang lanjutan."],
  "4": ["文职支持人员", "Clerical support workers", "Pekerja sokongan perkeranian", "可以应聘行政、录入或客服岗位。兼职行政支持一般按小时或服务合同计费。", "Apply for office, data entry or service roles. Part-time administrative support is often billed by the hour or contract.", "Mohon jawatan pejabat, kemasukan data atau perkhidmatan. Sokongan pentadbiran sambilan boleh dibayar mengikut jam atau kontrak."],
  "5": ["服务与销售人员", "Service and sales workers", "Pekerja perkhidmatan dan jualan", "常见收入是时薪、月薪或底薪加佣金。先核对佣金算法、退货扣款与排班。", "Common arrangements include hourly pay, salary, or base pay plus commission. Check the commission formula, returns and shifts.", "Pilihan lazim termasuk upah sejam, gaji atau gaji asas dengan komisen. Semak formula komisen, pemulangan dan syif."],
  "6": ["农业、林业与渔业技术人员", "Skilled agricultural, forestry and fishery workers", "Pekerja mahir pertanian, perhutanan dan perikanan", "可受雇领薪、按季受聘或出售农渔产品。自营时先算投入、运输、损耗和季节波动。", "Consider employment, seasonal contracts or selling produce. For self-employment, estimate input, transport, spoilage and seasonal costs.", "Pertimbangkan pekerjaan, kontrak bermusim atau jualan hasil. Jika bekerja sendiri, kira kos input, pengangkutan, kerosakan dan musim."],
  "7": ["工匠与技工", "Craft and related trades workers", "Pekerja pertukangan dan tred berkaitan", "可从学徒和雇员起步。具备资质后，维修、制作或安装可按工时或项目报价。", "Start as an apprentice or employee. Once qualified, quote for repairs, production or installation by time or job.", "Mulakan sebagai perantis atau pekerja. Selepas layak, beri sebut harga pembaikan, pembuatan atau pemasangan mengikut masa atau kerja."],
  "8": ["设备操作与装配人员", "Plant and machine operators and assemblers", "Operator loji, mesin dan pemasang", "通常以工资、班次津贴或计时合同为主。查岗位要求的操作证、驾照和安全培训。", "Expect wages, shift allowances or time-based contracts. Check equipment certification, driving licences and safety training.", "Pendapatan biasanya berupa gaji, elaun syif atau kontrak mengikut masa. Semak sijil mesin, lesen memandu dan latihan keselamatan."],
  "9": ["基础岗位", "Elementary occupations", "Pekerjaan asas", "可找时薪、日薪、固定班次或派遣岗位。比较到手收入、工时、通勤和劳动保障。", "Look for hourly or daily wages, regular shifts or agency work. Compare take-home pay, hours, travel and employment protections.", "Cari upah sejam atau harian, syif tetap atau kerja agensi. Bandingkan gaji bersih, waktu, perjalanan dan perlindungan pekerjaan."],
  "0": ["军队职业", "Armed forces occupations", "Pekerjaan angkatan tentera", "通过当地正式招募渠道查询。收入和福利按公开的国家、军种和级别标准。", "Use official recruitment channels. Pay and benefits follow published country, service and rank rules.", "Rujuk saluran pengambilan rasmi. Gaji dan faedah mengikut peraturan negara, perkhidmatan dan pangkat."],
};
const occupationAliases = {
  "2511": "系统分析 分析师 penganalisis sistem", "2512": "软件工程师 程序员 编程 开发员 programmer pembangun perisian",
  "2513": "网页开发 网站设计 web developer pembangun laman web", "2514": "程序员 编程 pengatur cara",
  "2411": "会计 akauntan", "2413": "金融分析 股票 penganalisis kewangan", "2431": "市场营销 广告 marketing pemasaran",
  "2654": "影视 导演 短视频 video pengarah", "3431": "摄影 摄像 photographer jurugambar", "2641": "作家 penulis",
  "2211": "医生 doctor doktor", "2221": "护士 nurse jururawat", "2341": "小学老师 教师 guru sekolah rendah",
  "5120": "厨师 cook tukang masak", "5141": "理发 理发师 hairdresser pendandan rambut", "5131": "服务员 waiter pelayan",
  "5223": "销售 导购 零售 jualan", "7411": "电工 electrician juruelektrik", "8322": "司机 pemandu",
  "2631": "经济学家 economist ahli ekonomi", "2142": "土木工程师 jurutera awam", "2611": "律师 lawyer peguam",
};
const bookSubjects = {
  new: ["最新的书", "Newest books", "Buku terbaharu"],
  easy: ["容易读的英文", "Easier English", "Inggeris mudah"],
  economics: ["经济", "Economics", "Ekonomi"], memoir: ["传记", "Memoir", "Biografi"],
  business: ["商业思维", "Business thinking", "Pemikiran perniagaan"], process: ["流程与做法", "Process and method", "Proses dan kaedah"],
  world: ["看懂世界怎样运作", "How the world works", "Bagaimana dunia berfungsi"], logic: ["逻辑与思考", "Logic and thinking", "Logik dan pemikiran"], speaking: ["沟通", "Communication", "Komunikasi"],
  fiction: ["文学", "Fiction", "Fiksyen"], philosophy: ["哲学", "Philosophy", "Falsafah"],
  management: ["管理与公共事务", "Management and public affairs", "Pengurusan dan hal awam"],
  service: ["服务与销售", "Service and sales", "Perkhidmatan dan jualan"],
  office: ["办公、法律与新闻", "Office, law and news", "Pejabat, undang-undang dan berita"],
  care: ["教育与护理", "Teaching and care", "Pendidikan dan penjagaan"],
  arts: ["表演与摄影", "Stage and photography", "Pentas dan fotografi"],
  technical: ["工程与技术", "Engineering and technology", "Kejuruteraan dan teknologi"],
  trades: ["手艺与制造", "Crafts and trades", "Kraf dan tred"], food: ["食品", "Food", "Makanan"],
  safety: ["安保与军事", "Safety and defence", "Keselamatan dan pertahanan"],
  nature: ["农林渔牧", "Farming, forestry and fishing", "Pertanian, perhutanan dan perikanan"],
  poetry: ["诗词", "Poetry", "Puisi"], mine: ["我的书", "My books", "Buku saya"],
  transport: ["驾驶与运输", "Driving and transport", "Pemanduan dan pengangkutan"],
};
const libraryText = values => copyForLanguage(...values);
let bookshelfPage = "books", careerQuery = "", careerGroup = "", careerPage = 0;
let bookQuery = "", bookSubject = "";
// Where to begin when you do not know what to read.
const bestBooks = ["2274", "8581", "1661", "24021", "23839", "60979", "24518", "25168", "37423", "11", "148", "poems-tang", "6435", "445", "24050", "23864"];
const bookReason = book => libraryText(bookReasons[book.id.replace(/^(new-\w+)-(?:zh|en)$/, "$1")] || ["", "", ""]);

function shelfLink(label, url) {
  const link = element("a", tr(label));
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function renderBookshelf() {
  const panel = element("section", "", "real-bookshelf");
  const tools = element("div", "", "feature-links bookshelf-tools");
  for (const [key, label] of [["books", "公版书籍"], ["careers", "全球职业"]]) {
    const control = button(label, () => { bookshelfPage = key; renderBookshelf(); });
    control.setAttribute("aria-pressed", String(bookshelfPage === key));
    tools.append(control);
  }
  const archive = button("以往课程与复习", () => show(8));
  archive.id = "openLearningArchive";
  tools.append(archive);
  panel.append(tools);
  if (bookshelfPage === "careers") panel.append(careerDirectory());
  else {
    const form = element("div", "", "career-search");
    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = tr("搜索书名或作者");
    search.setAttribute("aria-label", search.placeholder);
    search.value = bookQuery;
    const filter = document.createElement("select");
    filter.setAttribute("aria-label", tr("书籍类别"));
    filter.add(new Option(tr("全部类别"), ""));
    for (const [key, names] of Object.entries(bookSubjects)) filter.add(new Option(libraryText(names), key));
    filter.add(new Option(tr("更多的书"), "more"));
    for (const key of new Set(moreBooks.map(book => book.category))) filter.add(new Option(`${tr("更多的书")} · ${libraryText(bookSubjects[key])}`, "more:" + key));
    filter.add(new Option(tr("已下载"), "saved"));
    filter.value = bookSubject;
    const importing = element("div", "", "feature-links"), importStatus = element("small", "");
    importStatus.setAttribute("role", "status");
    importing.append(button("＋ 加入我的电子书", () => addMyBook(importStatus)), importStatus);
    form.append(search, filter);
    const books = element("div", "", "bookshelf-books");
    const status = element("p", "", "career-status");
    status.setAttribute("role", "status");
    let key = "", shown = 60;
    const update = () => {
      const words = bookQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const [kind, moreKind] = bookSubject.split(":");
      const fits = book => !kind || (kind === "more" ? book.more && (!moreKind || book.category === moreKind) : kind === "saved" ? savedMore.has(moreKey(book)) : book.category === kind);
      const matches = everyBook().filter(book => fits(book) && words.every(word => `${book.zh} ${book.title} ${book.author} ${bookReason(book)}`.toLowerCase().includes(word)));
      // The books in the app first, then those to download, in the language of the app first.
      const own = book => Number(book.lang === (appLanguage === "zh-CN" ? "zh" : "en"));
      matches.sort((a, b) => Number(Boolean(a.more)) - Number(Boolean(b.more)) || (a.more ? own(b) - own(a) : 0));
      if (key !== bookQuery + "\n" + bookSubject) { key = bookQuery + "\n" + bookSubject; shown = 60; }
      if (!bookQuery.trim() && !bookSubject) {
        books.className = "bookshelf-shelves";
        books.replaceChildren(...bookShelves(key => { bookSubject = filter.value = key; update(); panel.scrollIntoView({ block: "start" }); }));
        status.textContent = copyForLanguage(`${matches.length} 本书`, `${matches.length} books`, `${matches.length} buku`);
        return;
      }
      books.className = "bookshelf-books";
      books.replaceChildren(...matches.slice(0, shown).map(bookOnShelf));
      if (matches.length > shown) books.append(button("再看更多", () => { const at = shown; shown += 60; update(); books.children[at]?.querySelector("button").focus({ preventScroll: true }); }, "more-of-them"));
      status.textContent = copyForLanguage(`${matches.length} 本书`, `${matches.length} books`, `${matches.length} buku`);
    };
    search.oninput = () => { bookQuery = search.value; update(); };
    filter.onchange = () => { bookSubject = filter.value; update(); };
    update();
    const links = element("p", "", "bookshelf-sources");
    links.append(shelfLink("GITenberg", bookshelfResources.gitBooks), shelfLink("OpenStax 教科书", bookshelfResources.openstax), shelfLink("Standard Ebooks", "https://standardebooks.org/ebooks"),
      element("small", tr("封面是旧书原来的封面和插图，或同一时期的名画、国画和老照片，后者不是那本书原来的封面。")));
    panel.append(form, importing, status, books, links);
  }
  $("content").replaceChildren(panel);
}

// Covers and plates printed in the old editions. The shelf is there at once; the pictures follow.
// Those of the books to download are in a file for each subject.
const bookPictures = {};
function picturesOf(book) {
  const name = book.more ? `more-covers-${book.category}.json` : "book-covers.json";
  bookPictures[name] ||= extraBytes(name).then(bytes => JSON.parse(new TextDecoder().decode(bytes)));
  bookPictures[name].catch(error => { console.error(error); delete bookPictures[name]; });
  return bookPictures[name];
}
function putPicture(control, book) {
  const put = (whole, address) => {
    const picture = element("img");
    picture.alt = "";
    picture.src = address;
    picture.onload = () => { control.classList.add(whole === 2 ? "has-art" : whole ? "has-cover" : "has-plate"); control.prepend(picture); };
  };
  if (book.picture) put(true, book.picture);
  else if (!book.mine) picturesOf(book).then(found => { if (Object.hasOwn(found, book.id)) put(found[book.id][0], "data:image/webp;base64," + found[book.id][1]); }).catch(() => {});
}
// A book of one's own can be taken off the shelf again.
function bookOnShelf(book) {
  if (book.more) return moreOnShelf(book);
  if (!book.mine) {
    const place = element("div", "", "book-place");
    place.append(bookCover(book), element("small", bookReason(book)));
    return place;
  }
  const place = element("div", "", "my-book"), remove = button("删除", () => removeMyBook(book));
  remove.setAttribute("aria-label", `${tr("删除")} · ${book.title}`);
  place.append(bookCover(book), remove);
  return place;
}
// The first look at the shelf: what was being read, where to begin, then one shelf for each subject.
function bookShelves(openSubject) {
  const all = [...myBooks, ...bookshelfBooks], shelf = (name, covers, more) => {
    const part = element("section", "", "book-shelf"), head = element("div", "", "book-shelf-head"), row = element("div", "", "book-row");
    head.append(element("h2", name));
    if (more) head.append(button("看全部", more));
    row.append(...covers);
    part.append(head, row);
    return part;
  };
  const withNote = (book, note, share) => {
    const place = element("div", "", "book-place"), cover = bookCover(book);
    place.append(cover);
    if (share !== undefined) { const bar = element("progress"); bar.max = 1; bar.value = share; bar.setAttribute("aria-label", note); place.append(bar); }
    place.append(element("small", note));
    return place;
  };
  const reading = recentBooks().slice(0, 8), out = [];
  if (reading.length) out.push(shelf(tr("继续看"), reading.map(book => {
    const pages = book.size || 0, share = pages ? Math.min(1, (bookPlace(book) + 1) / pages) : undefined;
    return withNote(book, pages ? `${Math.round(share * 100)}%` : `${tr("第几页")} ${bookPlace(book) + 1}`, share);
  })));
  const mine = book => Number(book.lang === appLanguage.slice(0, 2));
  out.push(shelf(libraryText(bookSubjects.new), all.filter(book => book.category === "new").sort((a, b) => mine(b) - mine(a)).map(bookOnShelf)));
  const find = element("details", "", "book-find"), places = element("div", "", "book-find-places");
  places.append(...newBookPlaces.map(([name, address, ...note]) => { const line = element("div"); line.append(shelfLink(name, address), element("small", libraryText(note))); return line; }));
  find.append(element("summary", tr("找今年出版的书")), element("p", tr("今年出版的书大多有版权，应用不能放全文。可以在这里免费借、下载或购买；没有加密的 EPUB 可以用「加入我的电子书」放进书架。")), places);
  out.push(find);
  out.push(shelf(tr("先看这几本"), bestBooks.map(id => bookOnShelf(all.find(book => book.id === id)))));
  out.push(moreShelf(openSubject));
  const order = ["mine", "business", "process", "world", "logic", "economics", "fiction", "easy", "philosophy", "poetry", "memoir", "economics", "speaking", ...Object.keys(bookSubjects)];
  for (const key of new Set(order)) {
    if (key === "new") continue;
    const found = all.filter(book => book.category === key);
    if (found.length) out.push(shelf(libraryText(bookSubjects[key]), found.map(bookOnShelf), found.length > 2 ? () => openSubject(key) : null));
  }
  return out;
}
const bookTitle = book => appLanguage === "zh-CN" ? book.zh : book.title;
function bookCover(book) {
  const control = button("", () => openShelfBook(book), "bookshelf-cover");
  control.dataset.subject = book.category;
  control.dataset.lang = book.lang;
  control.classList.toggle("has-long-word", /[^\s\u3000-\u9fff-]{11,}/.test(bookTitle(book)));
  putPicture(control, book);
  control.append(element("span", libraryText(bookSubjects[book.category]), "bookshelf-genre"),
    element("strong", bookTitle(book)), element("span", [book.author, book.category === "new" ? copyForLanguage(`${book.year} 年更新`, `updated ${book.year}`, `dikemas kini ${book.year}`) : book.year].filter(Boolean).join(" · ")),
    element("span", tr(book.lang === "zh" ? "中文原文" : "英文原文"), "bookshelf-cover-language"));
  return control;
}

function careerDirectory() {
  const directory = element("section", "", "career-directory");
  const form = element("div", "", "career-search");
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = tr("搜索职业或 ISCO 编号");
  search.setAttribute("aria-label", search.placeholder);
  search.value = careerQuery;
  const filter = document.createElement("select");
  filter.setAttribute("aria-label", tr("职业类别"));
  filter.add(new Option(tr("全部类别"), ""));
  for (const [code, group] of Object.entries(occupationGroups)) filter.add(new Option(libraryText(group.slice(0, 3)), code));
  filter.value = careerGroup;
  const result = element("div", "", "career-results");
  result.id = "careerResults";
  form.append(search, filter);
  const update = () => {
    const query = careerQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = bookshelfOccupations.filter(([code, title]) => (!careerGroup || code.startsWith(careerGroup)) &&
      query.every(word => `${code} ${title.toLowerCase()} ${occupationAliases[code] || ""}`.includes(word)));
    const pageSize = 30;
    const total = Math.max(1, Math.ceil(matches.length / pageSize));
    careerPage = Math.min(careerPage, total - 1);
    const list = element("ul", "", "career-list");
    for (const role of matches.slice(careerPage * pageSize, (careerPage + 1) * pageSize)) {
      const entry = element("li", "");
      const control = button("", () => showCareer(role));
      control.append(element("span", role[0]), element("strong", role[1]));
      entry.append(control);
      list.append(entry);
    }
    const pages = element("div", "", "row career-pages");
    const move = step => { careerPage += step; update(); form.scrollIntoView({ block: "nearest" }); };
    const prev = button("上一页", () => move(-1)), next = button("下一页", () => move(1));
    prev.disabled = careerPage === 0;
    next.disabled = careerPage >= total - 1;
    pages.append(prev, element("span", `${careerPage + 1} / ${total}`), next);
    const status = element("p", copyForLanguage(`${matches.length} 个职业分类`, `${matches.length} occupation groups`, `${matches.length} kumpulan pekerjaan`), "career-status");
    status.setAttribute("role", "status");
    result.replaceChildren(status, list, pages);
  };
  search.oninput = () => { careerQuery = search.value; careerPage = 0; update(); };
  filter.onchange = () => { careerGroup = filter.value; careerPage = 0; update(); };
  update();
  const source = element("details", "", "career-source");
  source.append(element("summary", tr("资料来源")),
    element("p", "Gmyrek, Berg, Kamiński, Konopczyński, Ładna, Nafradi, Rosłaniec & Troszyński (2025). Generative AI and Jobs: A Refined Global Index of Occupational Exposure, ILO Working Paper 140. DOI 10.54394/HETP0387. Selected English task descriptions are reproduced with scores removed."),
    element("p", "This is an adaptation of a copyrighted work of the International Labour Organization (ILO). This adaptation has not been prepared, reviewed or endorsed by the ILO and should not be considered an official ILO adaptation. The ILO disclaims all responsibility for its content and accuracy. Responsibility rests solely with the author(s) of the adaptation."));
  const sources = element("div", "", "bookshelf-sources");
  sources.append(shelfLink("ISCO-08", bookshelfResources.ilo), shelfLink("GitHub · ISCO-08", bookshelfResources.structure),
    shelfLink("GitHub · 任务资料", bookshelfResources.tasks), shelfLink("CC BY 4.0", bookshelfResources.license));
  source.append(sources);
  directory.append(form, result, source);
  return directory;
}

function showCareer([code, title, tasks]) {
  const panel = element("div", "", "career-detail");
  const group = occupationGroups[code[0]];
  panel.append(element("p", `ISCO-08 ${code} · ${libraryText(group.slice(0, 3))}`, "career-status"));
  if (tasks.length) {
    const list = element("ul", "");
    tasks.forEach(task => list.append(element("li", task)));
    panel.append(element("h3", tr("典型工作内容")), list);
  }
  const reading = careerReading(code);
  if (reading.books.length) {
    const list = element("div", "", "career-books");
    for (const book of reading.books) {
      const control = button("", () => openShelfBook(book));
      control.append(element("strong", bookTitle(book)), element("span", [book.author, book.category === "new" ? copyForLanguage(`${book.year} 年更新`, `updated ${book.year}`, `dikemas kini ${book.year}`) : book.year].filter(Boolean).join(" · ")));
      list.append(control);
    }
    panel.append(element("h3", tr("可以读的书")), list,
      element("p", tr("公版书年代较早，适合了解行业和学英文。医疗、安全、法律和技术做法请以现行标准为准。"), "career-status"));
  }
  const courses = element("ul", "", "career-links");
  for (const [label, url] of reading.courses) {
    const item = element("li", "");
    item.append(shelfLink(label, url));
    courses.append(item);
  }
  panel.append(element("h3", tr("免费的现代教材")), courses);
  panel.append(element("h3", tr("常见收入方式")), element("p", libraryText(group.slice(3))),
    element("p", tr("收入和资格要求以当地雇主、公开招聘和监管机构为准。")),
    element("h3", tr("求职、培训与薪资资料")));
  const links = element("ul", "", "career-links");
  for (const [label, url] of [
    ["欧洲 · ESCO 职业和技能", bookshelfResources.esco], ["美国 · O*NET 职业和技能", bookshelfResources.onet],
    ["美国 · BLS 薪资和就业", bookshelfResources.bls], ["马来西亚 · MYFutureJobs 招聘", bookshelfResources.malaysiaJobs],
    ["马来西亚 · e-LATiH 培训", bookshelfResources.malaysiaTraining],
  ]) {
    const item = element("li", "");
    item.append(shelfLink(label, url));
    links.append(item);
  }
  panel.append(links);
  dialogContent(title, panel);
}
