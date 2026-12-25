// Layouts adapted from the Anytype experience gallery (MIT, github.com/anyproto/gallery): Daily Journal, Create Your Own World,
// Habit Tracker, Simple Tables, Recipe Book and Meal Planner, Study Hub, Coffee Tracker, Space for Student, Freelance Dashboard,
// Paid Subscriptions Tracking, Items Lent Out, Friends Relationship Management, Plant Tracker, Anytype for Content Creators,
// Startup Planner and Auto Maintenance Service Log. Covers are drawn here. No pictures were taken from the gallery.
const prettyRows = [
  ["personal", "memo", "sun", "彩色日记|Colourful journal|Jurnal harian", [
    ["say", "yellow", "✍️ 写三行就够。先写发生了什么，再写感受。|✍️ Three lines are enough. First what happened, then how it felt.|✍️ Tiga baris sudah cukup. Tulis apa berlaku, kemudian perasaan anda."],
    ["h", "🌤️ 今天的心情|🌤️ Mood today|🌤️ Perasaan hari ini"], ["check", "平静|Calm|Tenang", "开心|Happy|Gembira", "累|Tired|Letih", "有压力|Stressed|Tertekan"],
    ["h", "🙏 感谢的三件事|🙏 Grateful for|🙏 Bersyukur atas"], ["list", "", "", ""],
    ["h", "📖 今天的故事|📖 Today's story|📖 Cerita hari ini"], ["p"],
    ["say", "blue", "🌙 明天想记得：|🌙 To remember tomorrow:|🌙 Untuk diingati esok:"]]],
  ["personal", "calendar", "mint", "彩色周计划|Colourful week|Minggu berwarna", [
    ["say", "red", "周一 · |Monday · |Isnin · "], ["say", "orange", "周二 · |Tuesday · |Selasa · "], ["say", "yellow", "周三 · |Wednesday · |Rabu · "],
    ["say", "green", "周四 · |Thursday · |Khamis · "], ["say", "blue", "周五 · |Friday · |Jumaat · "], ["say", "purple", "周六 · |Saturday · |Sabtu · "], ["say", "pink", "周日 · |Sunday · |Ahad · "],
    ["h", "✅ 这周要做|✅ To do this week|✅ Tugasan minggu ini"], ["check", "", "", "", ""],
    ["h", "💛 这周感谢|💛 Grateful this week|💛 Bersyukur minggu ini"], ["list", "", ""],
    ["h", "💡 提醒自己|💡 Tips and notes|💡 Petua dan nota"], ["p"]]],
  ["personal", "sun", "ocean", "习惯小实验|Habit experiment|Eksperimen tabiat", [
    ["say", "blue", "🔬 我想试：例如「七天不喝咖啡」。只改一件事，才看得出差别。|🔬 I am testing: for example \"seven days without coffee\". Change one thing only.|🔬 Saya menguji: contohnya \"tujuh hari tanpa kopi\". Ubah satu perkara sahaja."],
    ["table", "天数|Day|Hari;睡眠|Sleep|Tidur;早上精神|Energy AM|Tenaga pagi;下午精神|Energy PM|Tenaga petang;专注|Focus|Fokus", "1", "2", "3", "4", "5", "6", "7"],
    ["say", "gray", "⭐ 用 1 到 5 颗星打分，每天同一个时间填。|⭐ Rate with 1 to 5 stars, at the same time each day.|⭐ Beri 1 hingga 5 bintang pada masa yang sama setiap hari."],
    ["h", "📊 结果|📊 What I found|📊 Hasil"], ["p"], ["h", "➡️ 继续、停止还是调整|➡️ Keep, stop or change|➡️ Teruskan, henti atau ubah"], ["p"]]],
  ["personal", "airplane", "sky", "旅行行程表|Trip itinerary|Jadual perjalanan", [
    ["say", "blue", "🧳 目的地：    日期：    同行：|🧳 Destination:    Dates:    With:|🧳 Destinasi:    Tarikh:    Bersama:"],
    ["table", " ;第一天|Day 1|Hari 1;第二天|Day 2|Hari 2;第三天|Day 3|Hari 3", "📍 地点|📍 Place|📍 Tempat", "🚆 交通|🚆 Transport|🚆 Pengangkutan", "🏨 住宿|🏨 Stay|🏨 Penginapan", "🍜 吃什么|🍜 Food|🍜 Makanan", "⭐ 一定要去|⭐ Must visit|⭐ Wajib lawat"],
    ["h", "🎒 行李|🎒 Packing|🎒 Barang"], ["check", "护照和签证|Passport and visa|Pasport dan visa", "充电器和转换插头|Charger and adapter|Pengecas dan penyesuai", "药品|Medicine|Ubat", "上网卡|Data SIM|SIM data"],
    ["say", "green", "💰 预算：    已花：|💰 Budget:    Spent:|💰 Bajet:    Dibelanja:"]]],
  ["personal", "cooking", "sand", "食谱和一周菜单|Recipes and meal plan|Resipi dan menu mingguan", [
    ["table", " ;早餐|Breakfast|Sarapan;午餐|Lunch|Tengah hari;晚餐|Dinner|Malam", "周一|Mon|Isn", "周二|Tue|Sel", "周三|Wed|Rab", "周四|Thu|Kha", "周五|Fri|Jum", "周六|Sat|Sab", "周日|Sun|Aha"],
    ["h", "🛒 要买的|🛒 Shopping list|🛒 Senarai beli"], ["check", "", "", ""],
    ["say", "orange", "🍳 这周想学的一道菜：|🍳 One dish to learn this week:|🍳 Satu masakan untuk dipelajari minggu ini:"],
    ["h", "材料|Ingredients|Bahan"], ["list", "", ""], ["h", "步骤|Instructions|Langkah"], ["steps", "", "", ""]]],
  ["study", "books", "rose", "课程中心|Course hub|Hab kursus", [
    ["say", "red", "📚 课程：    老师：    上课时间：|📚 Course:    Teacher:    Class time:|📚 Kursus:    Guru:    Masa kelas:"],
    ["h", "📝 作业和考试|📝 Assignments and exams|📝 Tugasan dan peperiksaan"],
    ["table", "项目|Item|Perkara;截止|Due|Tarikh akhir;占分|Weight|Wajaran;状态|Status|Status", "", "", ""],
    ["h", "📖 指定阅读|📖 Assigned reading|📖 Bacaan wajib"], ["check", "", ""],
    ["h", "🎧 这堂课的主题|🎧 Lecture topic|🎧 Topik kuliah"], ["p"],
    ["say", "yellow", "❓ 还没懂的问题：|❓ Open questions:|❓ Soalan yang belum jelas:"]]],
  ["study", "graduation-cap", "lilac", "作业单|Assignment|Tugasan", [
    ["say", "purple", "🎯 要交什么：    截止：    科目：|🎯 To hand in:    Due:    Subject:|🎯 Perlu dihantar:    Tarikh akhir:    Subjek:"],
    ["h", "拆成小步|Break it down|Pecahkan kepada langkah"], ["check", "看清楚题目要求|Read the brief|Baca arahan", "找三个资料来源|Find three sources|Cari tiga sumber", "写大纲|Write an outline|Tulis rangka", "写初稿|Write a draft|Tulis draf", "检查后交上去|Check and hand in|Semak dan hantar"],
    ["h", "资料来源|Sources|Sumber"], ["list", "", ""], ["say", "gray", "💬 老师的评语：|💬 Teacher's comments:|💬 Komen guru:"]]],
  ["personal", "hot-beverage", "sand", "手冲咖啡记录|Coffee log|Log kopi", [
    ["say", "brown", "☕ 豆子：    烘焙：    产地：|☕ Beans:    Roast:    Origin:|☕ Biji kopi:    Sangai:    Asal:"],
    ["table", "日期|Date|Tarikh;咖啡粉|Coffee|Kopi;水|Water|Air;水温|Temp.|Suhu;时间|Time|Masa;评分|Rating|Nilai", ";15 g;240 g;93°C;2:45;⭐⭐⭐⭐", "", ""],
    ["h", "步骤|Recipe|Langkah"], ["steps", "倒 45 g 水，等 40 秒|Pour 45 g of water and wait 40 seconds|Tuang 45 g air dan tunggu 40 saat", "分两次倒完剩下的水|Pour the rest in two parts|Tuang baki air dalam dua bahagian", "轻轻摇一下，等它滴完|Swirl gently and let it drain|Goncang perlahan dan biar menitis"],
    ["say", "yellow", "👅 味道，下次要调整的：|👅 Taste, and what to change next time:|👅 Rasa dan apa yang perlu diubah:"]]],
  ["work", "laptop", "night", "自由职业面板|Freelance dashboard|Papan pemuka bebas", [
    ["say", "blue", "🎯 这个月的收入目标：    已到账：|🎯 Income goal this month:    Received:|🎯 Sasaran pendapatan bulan ini:    Diterima:"],
    ["h", "👥 客户和项目|👥 Clients and projects|👥 Pelanggan dan projek"], ["table", "客户|Client|Pelanggan;项目|Project|Projek;截止|Due|Tarikh akhir;状态|Status|Status", "", "", ""],
    ["h", "🧾 发票|🧾 Invoices|🧾 Invois"], ["table", "编号|No.|No.;客户|Client|Pelanggan;金额|Amount|Amaun;已收|Paid|Dibayar", "", ""],
    ["h", "✅ 今天要做|✅ Today|✅ Hari ini"], ["check", "", "", ""], ["say", "green", "📞 要跟进的人：|📞 People to follow up:|📞 Orang untuk dihubungi:"]]],
  ["personal", "credit-card", "ocean", "订阅清单|Subscriptions|Langganan", [
    ["say", "yellow", "💳 每个月总共：    可以取消的：|💳 Total each month:    Could cancel:|💳 Jumlah setiap bulan:    Boleh dibatalkan:"],
    ["table", "服务|Service|Perkhidmatan;月费|Monthly|Bulanan;扣款日|Renews on|Diperbaharui;还在用吗|Still used?|Masih guna?", "", "", "", ""],
    ["h", "✂️ 这个月取消|✂️ Cancel this month|✂️ Batal bulan ini"], ["check", "", ""]]],
  ["personal", "handshake", "mint", "借出和借入|Lent and borrowed|Pinjam dan dipinjam", [
    ["h", "📤 我借给别人|📤 I lent|📤 Saya pinjamkan"], ["table", "东西|Item|Barang;给谁|To|Kepada;日期|Date|Tarikh;还了吗|Back?|Dipulangkan?", "", ""],
    ["h", "📥 我向别人借|📥 I borrowed|📥 Saya pinjam"], ["table", "东西|Item|Barang;谁的|From|Daripada;什么时候还|Return by|Pulang sebelum;还了吗|Returned?|Dipulangkan?", "", ""],
    ["say", "green", "🤝 提醒的话先写好：「上次那本书看完了吗？」|🤝 A friendly reminder: \"Have you finished that book?\"|🤝 Peringatan mesra: \"Sudah habis baca buku itu?\""]]],
  ["personal", "birthday-cake", "rose", "朋友小档案|Friend notes|Nota kawan", [
    ["say", "pink", "🎂 名字：    生日：    怎么认识：|🎂 Name:    Birthday:    How we met:|🎂 Nama:    Hari lahir:    Cara kenal:"],
    ["h", "💛 喜欢和不喜欢|💛 Likes and dislikes|💛 Suka dan tidak suka"], ["list", "", ""],
    ["h", "☕ 见面记录|☕ Times we met|☕ Pertemuan"], ["table", "日期|Date|Tarikh;做了什么|What we did|Aktiviti;聊到什么|We talked about|Perbualan", "", ""],
    ["h", "🎁 礼物点子|🎁 Gift ideas|🎁 Idea hadiah"], ["check", "", ""], ["say", "purple", "💬 下次记得问：|💬 Remember to ask next time:|💬 Ingat untuk tanya lain kali:"]]],
  ["personal", "potted-plant", "mint", "植物照顾|Plant care|Penjagaan tumbuhan", [
    ["say", "green", "🪴 名字：    位置：    多久浇一次：|🪴 Name:    Place:    Water every:|🪴 Nama:    Tempat:    Siram setiap:"],
    ["table", "日期|Date|Tarikh;浇水|Water|Siram;施肥|Feed|Baja;状态|Health|Keadaan", "", "", ""],
    ["h", "🌱 换盆步骤|🌱 Repotting|🌱 Tukar pasu"], ["check", "几小时前先浇透水|Water a few hours before|Siram beberapa jam lebih awal", "轻轻把植物取出|Take it out gently|Keluarkan perlahan-lahan", "剪掉烂掉的根|Cut off rotten roots|Potong akar reput", "新盆只大一点点|Choose a slightly larger pot|Pilih pasu yang sedikit lebih besar"],
    ["say", "yellow", "☀️ 观察：叶子变黄或变软时写下来。|☀️ Notice: write it down when leaves turn yellow or soft.|☀️ Perhatikan: catat apabila daun kuning atau lembik."]]],
  ["work", "clapper-board", "lilac", "视频脚本|Video script|Skrip video", [
    ["say", "red", "🎬 前三秒要说：|🎬 The first three seconds:|🎬 Tiga saat pertama:"],
    ["table", "秒数|Seconds|Saat;画面|Shot|Syot;台词|Words|Dialog;字幕|Caption|Kapsyen", "0–3", "3–10", "10–20", "20–30"],
    ["h", "🖼️ 封面点子|🖼️ Thumbnail ideas|🖼️ Idea gambar kecil"], ["list", "", ""],
    ["h", "✅ 发布前检查|✅ Before publishing|✅ Sebelum terbit"], ["check", "声音清楚|Clear sound|Bunyi jelas", "字幕没有错字|Captions checked|Kapsyen disemak", "标题和标签|Title and tags|Tajuk dan tag", "回复第一批留言|Reply to the first comments|Balas komen pertama"],
    ["say", "blue", "📈 发布后：播放、收藏、下次改什么|📈 Afterwards: views, saves, what to change|📈 Selepas terbit: tontonan, simpanan, perubahan"]]],
  ["work", "rocket", "night", "创业计划|Startup planner|Pelan syarikat baharu", [
    ["say", "purple", "🚀 一句话：我们帮（谁）解决（什么问题）。|🚀 One line: we help (whom) to solve (what problem).|🚀 Satu ayat: kami bantu (siapa) selesaikan (masalah apa)."],
    ["table", "商业模式|Business model|Model perniagaan;写在这里|Write here|Tulis di sini", "👥 客户是谁|👥 Customers|👥 Pelanggan", "🎁 给他们什么价值|🎁 Value offered|🎁 Nilai ditawarkan", "📣 怎样找到他们|📣 Channels|📣 Saluran", "💰 怎样赚钱|💰 Revenue|💰 Hasil", "🧾 主要成本|🧾 Main costs|🧾 Kos utama"],
    ["h", "🪜 步骤|🪜 Steps|🪜 Langkah"], ["check", "写下点子和要解决的问题|Write the idea and the problem|Tulis idea dan masalah", "问十个可能的客户|Ask ten possible customers|Tanya sepuluh bakal pelanggan", "列出第一版一定要有的功能|List what version one needs|Senaraikan keperluan versi pertama", "做出来给三个人试用|Build it and let three people try|Bina dan minta tiga orang cuba"],
    ["say", "orange", "⚠️ 最大的风险：    怎样最快知道答案：|⚠️ Biggest risk:    Fastest way to find out:|⚠️ Risiko terbesar:    Cara terpantas untuk tahu:"]]],
  ["personal", "automobile", "sky", "车辆保养|Car maintenance|Penyelenggaraan kereta", [
    ["say", "blue", "🚗 车牌：    路税到期：    保险到期：|🚗 Plate:    Road tax until:    Insurance until:|🚗 Nombor plat:    Cukai jalan sehingga:    Insurans sehingga:"],
    ["table", "日期|Date|Tarikh;公里数|Mileage|Perbatuan;做了什么|Service|Servis;费用|Cost|Kos", "", "", ""],
    ["h", "🔧 下次要做|🔧 Next service|🔧 Servis seterusnya"], ["check", "机油和滤芯|Oil and filter|Minyak dan penapis", "轮胎气压和换位|Tyre pressure and rotation|Tekanan dan pusingan tayar", "刹车片|Brake pads|Pad brek", "电池|Battery|Bateri"],
    ["say", "orange", "📍 常去的车厂和电话：|📍 Workshop and phone:|📍 Bengkel dan telefon:"]]],
];

// Icon and cover for the templates that were here before, in their order.
const olderLooks = "sparkles:sun open-book:sky pencil:lilac clipboard:ocean bullseye:night light-bulb:sun books:rose seedling:mint calendar:sky money-bag:mint clapper-board:rose artist-palette:lilac".split(" ");
const spareIcons = "memo speech-balloon gear bar-chart puzzle-piece trophy globe-showing-asia-australia magnifying-glass-tilted-left crescent-moon red-heart house robot".split(" ");
const coverTones = ["sun", "sky", "mint", "rose", "lilac", "sand", "ocean", "night"];
const pastel = ["blue", "yellow", "green", "purple", "orange", "pink"];
const lookByName = { 决策记录: "puzzle-piece:ocean", 事故复盘: "magnifying-glass-tilted-left:rose", 项目进展周报: "bar-chart:sky", 项目启动单: "rocket:lilac", 一对一谈话: "speech-balloon:mint",
  旅行计划: "airplane:sky", 食谱: "cooking:sand", 习惯追踪: "seedling:mint", 每月回顾: "trophy:sun", "问 AI 之前": "robot:night" };
noteTemplates.forEach((template, index) => {
  const look = olderLooks[index] || lookByName[template.name[0]] || `${spareIcons[index % spareIcons.length]}:${coverTones[index % coverTones.length]}`;
  const [icon, tone] = look.split(":");
  template.cover = { icon, tone };
});
// The new ones stand first, because they show what a page can look like.
noteTemplates.unshift(...prettyRows.map(([category, icon, tone, name, layout]) =>
  ({ category, name: templateWords(name), cover: { icon, tone }, layout, sections: layout.filter(part => part[0] === "h").map(part => [templateWords(part[1]), ["", "", ""]]) })));

// The same picture in the calm style: a muted colour and a thin line drawing.
const calmTones = ["navy", "ink", "slate", "sage", "wine", "clay", "stone"];
const calmToneFor = { sun: "clay", sky: "navy", mint: "sage", rose: "wine", lilac: "slate", sand: "stone", ocean: "navy", night: "ink" };
const lineFor = {
  sun: "sun", calendar: "calendar-days", seedling: "sprout", airplane: "plane", cooking: "utensils", books: "book-open", "hot-beverage": "coffee", pencil: "pencil",
  laptop: "laptop", "credit-card": "credit-card", handshake: "handshake", "birthday-cake": "cake", "potted-plant": "sprout", "clapper-board": "clapperboard",
  rocket: "rocket", automobile: "car", "bar-chart": "chart-line", "light-bulb": "lightbulb", "open-book": "book-open", memo: "notebook-pen", "speech-balloon": "message-square",
  clipboard: "clipboard-list", bullseye: "target", sparkles: "gem", "money-bag": "banknote", "artist-palette": "palette", "magnifying-glass-tilted-left": "search",
  trophy: "trophy", "red-heart": "heart-pulse", house: "house", gear: "settings", "crescent-moon": "moon", "globe-showing-asia-australia": "globe", robot: "bot",
  "puzzle-piece": "puzzle", "graduation-cap": "graduation-cap",
};

// Calm has muted colours and no emoji, colourful has all of them, plain has no cover and no colours.
const templateStyles = [["mature", "成熟"], ["pretty", "好看"], ["plain", "普通"]];
let templateStyle = "mature";
try {
  const saved = localStorage.getItem("OwnNoted.templateStyle");
  if (templateStyles.some(([id]) => id === saved)) templateStyle = saved;
} catch {}
const templateTint = (color, calm = "") => {
  const chosen = { mature: calm, pretty: color }[templateStyle];
  return chosen ? { backgroundColor: chosen } : {};
};
const templateCover = template => {
  if (templateStyle === "plain" || !template.cover) return null;
  if (templateStyle === "pretty") return { ...template.cover };
  return { ...(template.calm || { icon: `line-${lineFor[template.cover.icon] || "file-text"}`, tone: calmToneFor[template.cover.tone] }) };
};
// The calm gallery starts with the pages about money, health, work and family.
const templatesInOrder = () => templateStyle === "mature"
  ? [...noteTemplates.filter(template => template.grown), ...noteTemplates.filter(template => !template.grown)] : noteTemplates;
function templateStyleChoice(redraw) {
  const choice = element("div", "", "template-style"), options = templateStyles.map(([id, name]) => {
    const option = button(name, () => {
      templateStyle = id;
      try { localStorage.setItem("OwnNoted.templateStyle", id); } catch {}
      mark();
      redraw();
    });
    option.dataset.look = id;
    return option;
  });
  const mark = () => options.forEach(option => option.setAttribute("aria-pressed", String(option.dataset.look === templateStyle)));
  choice.setAttribute("role", "group");
  choice.setAttribute("aria-label", tr("模板样式"));
  choice.append(...options);
  mark();
  return choice;
}

// Turns the short notation above into editor blocks.
function layoutBlocks(layout) {
  const word = value => {
    const text = lessonText(templateWords(value));
    return templateStyle === "mature" ? text.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]+ ?/gu, "") : text;
  };
  return layout.flatMap(([kind, ...rest]) => {
    if (kind === "h") return [{ type: "heading", props: { level: 2 }, content: word(rest[0]) }];
    if (kind === "p") return [{ type: "paragraph", content: "" }];
    if (kind === "say") return [{ type: "paragraph", props: templateTint(rest[0], "gray"), content: word(rest[1]) }];
    if (kind === "check") return rest.map(text => ({ type: "checkListItem", content: word(text) }));
    if (kind === "list") return rest.map(text => ({ type: "bulletListItem", content: word(text) }));
    if (kind === "steps") return rest.map(text => ({ type: "numberedListItem", content: word(text) }));
    const header = rest[0].split(";").map(word), firstNames = rest[0].startsWith(" ");
    const cell = (text, color) => ({ type: "tableCell", content: text, props: color ? templateTint(color, "gray") : {} });
    return [{ type: "table", content: { type: "tableContent", headerRows: 1, ...(firstNames && { headerCols: 1 }), rows: [
      { cells: header.map((text, index) => cell(text, pastel[index % pastel.length])) },
      ...rest.slice(1).map(row => { const cells = row.split(";").map(word); return { cells: header.map((_, index) => cell(cells[index] || "")) }; }),
    ] } }];
  });
}

function coverBanner(cover, className = "") {
  const banner = element("div", "", `cover-banner ${className}`.trim());
  banner.dataset.tone = [...coverTones, ...calmTones].includes(cover.tone) ? cover.tone : "sky";
  banner.classList.toggle("cover-calm", calmTones.includes(cover.tone));
  const line = /^line-/.test(cover.icon) && cover.icon.slice(5);
  if (line && Object.hasOwn(coverLineIcons, line)) banner.append(workspaceIcon(line));
  if (Object.hasOwn(fluentIcons, cover.icon)) {
    const icon = document.createElement("img");
    icon.src = fluentIcons[cover.icon];
    icon.alt = "";
    banner.append(icon);
  }
  return banner;
}
// A small picture of the page, made from the same blocks that a new note gets.
function layoutPreview(template) {
  const page = element("div", "", "cover-preview");
  for (const block of templateBlocks(template).slice(1, 12)) {
    const text = typeof block.content === "string" ? block.content : "";
    if (block.type === "table") {
      const table = element("table");
      for (const row of block.content.rows.slice(0, 4)) {
        const line = element("tr");
        for (const entry of row.cells.slice(0, 4)) {
          const box = element("td", entry.content ?? entry);
          if (entry.props?.backgroundColor) box.dataset.tint = entry.props.backgroundColor;
          line.append(box);
        }
        table.append(line);
      }
      page.append(table);
    } else {
      const mark = { checkListItem: "☐ ", bulletListItem: "• ", numberedListItem: "– " }[block.type] || "";
      const line = element("p", mark + text);
      if (block.type === "heading") line.className = "cover-preview-heading";
      if (block.props?.backgroundColor) line.dataset.tint = block.props.backgroundColor;
      page.append(line);
    }
  }
  return page;
}

// The cover of the open note. Any note can have one, change it or remove it.
function renderNoteCover(item) {
  const place = $("noteCover"), cover = item?.cover;
  place.hidden = !cover;
  $("notebookCover").textContent = tr(cover ? "更换封面" : "加封面");
  if (!cover) { place.replaceChildren(); return; }
  const banner = coverBanner(cover), change = button("更换封面", () => editNoteCover(item.id));
  banner.append(change);
  place.replaceChildren(banner);
}
function editNoteCover(id) {
  $("notebookActions").open = false;
  const item = notebookItem(id);
  if (!item) return;
  let cover = { ...(templateStyle === "pretty" ? { tone: "sky", icon: "sparkles" } : { tone: "navy", icon: "line-file-text" }), ...item.cover };
  const preview = element("div", ""), tones = element("div", "", "cover-tones"), icons = element("div", "", "cover-icons");
  const draw = () => {
    preview.replaceChildren(coverBanner(cover));
    for (const choice of tones.children) choice.setAttribute("aria-pressed", String(choice.dataset.tone === cover.tone));
    for (const choice of icons.children) choice.setAttribute("aria-pressed", String(choice.dataset.icon === cover.icon));
  };
  const toneNames = { sun: "阳光", sky: "天空", mint: "薄荷", rose: "玫瑰", lilac: "丁香", sand: "沙滩", ocean: "海洋", night: "夜空",
    navy: "深蓝", ink: "墨色", slate: "石板灰", sage: "灰绿", wine: "酒红", clay: "陶土", stone: "米灰" };
  for (const tone of [...calmTones, ...coverTones]) {
    const choice = button("", () => { cover = { ...cover, tone }; draw(); }, "cover-tone");
    choice.dataset.tone = tone;
    choice.setAttribute("aria-label", tr(toneNames[tone]));
    tones.append(choice);
  }
  for (const line of Object.keys(coverLineIcons)) {
    const icon = `line-${line}`, choice = button("", () => { cover = { ...cover, icon }; draw(); }, "cover-icon");
    choice.dataset.icon = icon;
    choice.setAttribute("aria-label", line.replaceAll("-", " "));
    choice.append(workspaceIcon(line));
    icons.append(choice);
  }
  for (const [icon, source] of Object.entries(fluentIcons)) {
    const choice = button("", () => { cover = { ...cover, icon }; draw(); }, "cover-icon"), picture = document.createElement("img");
    picture.src = source;
    picture.alt = "";
    choice.dataset.icon = icon;
    choice.setAttribute("aria-label", icon.replaceAll("-", " "));
    choice.append(picture);
    icons.append(choice);
  }
  const save = value => {
    queueNotebookSave(id, { title: item.title || "无标题", cover: value });
    libraryDialog.close();
    renderNotes();
  };
  const actions = element("div", "", "feature-links");
  actions.append(button("保存", () => save(cover), "primary"));
  if (item.cover) actions.append(button("删除封面", () => save(null), "danger"));
  dialogContent("封面和图标", preview, actions, tones, icons);
  draw();
}
$("notebookCover").onclick = () => editNoteCover(notebookSelection);
