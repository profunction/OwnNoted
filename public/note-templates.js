const noteTemplates = [
  {
    category: "personal",
    name: ["空白笔记", "Blank note", "Nota kosong"],
    sections: [[["随手记", "Quick note", "Nota pantas"], ["第一行可以直接写标题。", "Type your title on the first line.", "Tulis tajuk pada baris pertama."]]],
    blank: true,
  },
  {
    category: "study",
    name: ["康奈尔笔记", "Cornell notes", "Nota Cornell"],
    table: [
      [["问题 / 关键词", "Questions / cues", "Soalan / kata kunci"], ["课堂笔记", "Class notes", "Nota kelas"]],
      [["什么是现金流？", "What is cash flow?", "Apakah aliran tunai?"], ["记录每笔收入与支出发生的日期。", "Record when each inflow or outflow happens.", "Catat tarikh bagi setiap aliran masuk dan keluar."]],
    ],
    sections: [[["一句话总结", "One-sentence summary", "Ringkasan satu ayat"], ["钱什么时候到账，比只看总额更有用。", "Payment timing matters alongside totals.", "Masa pembayaran penting selain jumlah."]]],
  },
  {
    category: "study",
    name: ["课堂笔记", "Lecture notes", "Nota kuliah"],
    sections: [
      [["核心概念", "Key concept", "Konsep utama"], ["边界值能检验条件是否写对。", "Boundary values test whether a condition is correct.", "Nilai sempadan menguji ketepatan syarat."]],
      [["例子", "Worked example", "Contoh"], ["最低金额 50，分别测试 49.99、50、50.01。", "Test 49.99, 50, and 50.01 for a minimum of 50.", "Uji 49.99, 50 dan 50.01 bagi minimum 50."]],
      [["还想确认", "Open question", "Soalan terbuka"], ["小数点如何舍入？", "How are decimals rounded?", "Bagaimana perpuluhan dibundarkan?"]],
    ],
  },
  {
    id: "meeting",
    category: "work",
    name: ["会议记录", "Meeting notes", "Nota mesyuarat"],
    table: [
      [["下一步", "Next action", "Tindakan"], ["负责人", "Owner", "Pemilik"], ["截止", "Due", "Tarikh akhir"]],
      [["汇总客户反馈", "Summarize feedback", "Ringkaskan maklum balas"], ["我", "Me", "Saya"], ["周五", "Friday", "Jumaat"]],
    ],
    sections: [[["决定与理由", "Decision and reason", "Keputusan dan sebab"], ["先让三位客户试用，再调整方案。", "Pilot with three customers before revising.", "Uji dengan tiga pelanggan sebelum menyemak."]]],
  },
  {
    category: "work",
    name: ["项目计划", "Project plan", "Pelan projek"],
    sections: [
      [["交付目标", "Deliverable", "Hasil"], ["本周发出一页提案。", "Send a one-page proposal this week.", "Hantar cadangan satu halaman minggu ini."]],
      [["验收标准", "Acceptance criteria", "Kriteria penerimaan"], ["包含范围、预算和时间表。", "Include scope, budget, and schedule.", "Sertakan skop, bajet dan jadual."]],
      [["下一步与风险", "Next action and risk", "Tindakan dan risiko"], ["先核对数据，其余内容待确认。", "Verify the figures first. Other details are pending.", "Semak angka dahulu. Butiran lain masih belum disahkan."]],
    ],
  },
  {
    category: "work",
    name: ["头脑风暴", "Brainstorm", "Sumbang saran"],
    sections: [
      [["要解决的问题", "Problem", "Masalah"], ["怎样让第一节课容易开始？", "How could we make the first lesson easy to start?", "Bagaimana cara memudahkan pelajaran pertama?"]],
      [["先写三个想法", "Three ideas", "Tiga idea"], ["给一个例子 · 一道短题 · 一个示范", "An example · a short quiz · a demo", "Contoh · kuiz ringkas · demonstrasi"]],
      [["最先测试", "First test", "Ujian pertama"], ["请一个人只看例子，试着完成练习。", "Ask one person to try the exercise from the example.", "Minta seseorang mencuba latihan berdasarkan contoh."]],
    ],
  },
  {
    category: "study",
    name: ["阅读摘记", "Reading notes", "Nota bacaan"],
    sections: [
      [["来源", "Source", "Sumber"], ["文章标题、作者、发布日期", "Title, author, and publication date", "Tajuk, penulis dan tarikh terbit"]],
      [["一句话摘要", "One-sentence summary", "Ringkasan satu ayat"], ["用自己的话，说出作者的核心观点。", "State the author's main point in your own words.", "Nyatakan isi utama penulis dengan kata sendiri."]],
      [["证据与待核对问题", "Evidence and questions", "Bukti dan soalan"], ["记下一个关键数字，核对它的原始来源。", "Record one number and check its original source.", "Catat satu angka dan semak sumber asal."]],
    ],
  },
  {
    category: "study",
    name: ["每日学习复盘", "Daily learning review", "Ulang kaji pembelajaran harian"],
    sections: [
      [["今天学到", "What I learned", "Apa yang saya pelajari"], ["能独立解释一个概念。", "I can explain one concept independently.", "Saya boleh menerangkan satu konsep sendiri."]],
      [["实际应用", "Where I applied it", "Cara saya menggunakannya"], ["给自己的小项目试一次。", "Try it once in a personal project.", "Cuba sekali dalam projek sendiri."]],
      [["明天复习", "Review tomorrow", "Ulang kaji esok"], ["写一个能闭卷回答的问题。", "Write a question I can answer without notes.", "Tulis soalan yang boleh dijawab tanpa nota."]],
    ],
  },
  {
    category: "personal",
    name: ["每周计划", "Weekly planner", "Pelan mingguan"],
    table: [
      [["日期", "Day", "Hari"], ["时段", "Time block", "Slot masa"], ["安排", "Plan", "Rancangan"]],
      [["周一", "Monday", "Isnin"], ["09:00–10:00", "09:00–10:00", "09:00–10:00"], ["学习五个知识点", "Study five lessons", "Belajar lima topik"]],
    ],
    sections: [[ ["本周重点", "Weekly priorities", "Keutamaan minggu ini"], ["完成报告初稿，留一个晚上读书。", "Finish the report draft and reserve one evening for reading.", "Siapkan draf laporan dan peruntukkan satu malam untuk membaca."] ]],
  },
  {
    category: "personal",
    name: ["收支记账", "Expense log", "Rekod perbelanjaan"],
    table: [
      [["日期", "Date", "Tarikh"], ["类别", "Category", "Kategori"], ["金额", "Amount", "Amaun"], ["备注", "Note", "Catatan"]],
      [["周一", "Monday", "Isnin"], ["餐饮", "Meals", "Makanan"], ["RM 15", "RM 15", "RM 15"], ["午餐", "Lunch", "Makan tengah hari"]],
    ],
    sections: [[ ["本期小结", "Budget review", "Ulasan belanjawan"], ["看看哪一类支出最常出现。", "See which type of expense appears most often.", "Lihat jenis perbelanjaan yang paling kerap."] ]],
  },
  {
    category: "work",
    name: ["短视频发布计划", "Short-video planner", "Pelan video pendek"],
    table: [
      [["选题", "Topic", "Topik"], ["发布日", "Publish day", "Hari terbit"], ["状态", "Status", "Status"]],
      [["三步整理待办", "Three steps to organize tasks", "Tiga langkah susun tugas"], ["周五", "Friday", "Jumaat"], ["写脚本", "Drafting", "Mendraf"]],
    ],
    sections: [[ ["开场与镜头", "Hook and shots", "Pembukaan dan syot"], ["先展示结果，再录下第一步。", "Show the result first, then film step one.", "Tunjukkan hasil dahulu, kemudian rakam langkah pertama."] ]],
  },
  {
    category: "personal",
    name: ["白板", "Whiteboard", "Papan putih"],
    sections: [[["想法", "Idea", "Idea"], ["随手安排草图和便签。", "Arrange sketches and sticky notes.", "Susun lakaran dan nota lekat."]]],
    whiteboard: true,
  },
];

function templatePreview(template) {
  const preview = element("div", "", "note-template-preview");
  preview.setAttribute("aria-hidden", "true");
  preview.classList.toggle("template-whiteboard", Boolean(template.whiteboard));
  preview.append(element("strong", lessonText(template.name)));
  if (template.table) {
    const table = element("table");
    for (const [index, row] of template.table.entries()) {
      const tr = element("tr");
      tr.append(...row.map(cell => element(index ? "td" : "th", lessonText(cell))));
      table.append(tr);
    }
    preview.append(table);
  }
  for (const [label, example] of template.sections) {
    const section = element("div", "", "note-template-sample");
    section.append(element("b", lessonText(label)), element("p", lessonText(example)));
    preview.append(section);
  }
  return preview;
}

function templateBlocks(template) {
  const blocks = [{ type: "heading", props: { level: 1 }, content: lessonText(template.name) }];
  if (template.layout) return blocks.concat(layoutBlocks(template.layout));
  if (template.table) {
    const headers = template.table[0].map(lessonText);
    blocks.push({
      type: "table",
      content: { type: "tableContent", headerRows: 1, rows: [{ cells: headers }, { cells: headers.map(() => "") }] },
    });
  }
  for (const [index, [label]] of template.sections.entries()) {
    blocks.push({ type: "heading", props: { level: 2, ...templateTint(pastel[index % pastel.length]) }, content: lessonText(label) }, { type: "paragraph", content: "" });
  }
  return blocks;
}

async function createTemplateNote(title, body, richBlocks, templateId, cover) {
  if (!(await flushNotebook())) return false;
  const id = crypto.randomUUID();
  const note = { id, kind: 0, title, body, created: Date.now(), folder: selectedNoteFolder || "" };
  if (richBlocks) note.richBlocks = richBlocks;
  if (templateId) note.templateId = templateId;
  if (cover) note.cover = cover;
  if (!(await change(data => data.items.unshift(note)))) return false;
  goToNote(id);
  return true;
}

function markdownTemplateImport(status, onSaved) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".md,.markdown,.txt,text/markdown,text/plain";
  input.hidden = true;
  input.onchange = async () => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    if (file.size > 1000000) {
      status.textContent = tr("请选择小于 1 MB 的文本模板");
      return;
    }
    try {
      const [first, ...rest] = (await file.text()).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
      const heading = /^#\s+(.+)$/.exec(first.trim())?.[1];
      const title = (heading || file.name.replace(/\.[^.]+$/, "") || tr("无标题")).slice(0, 250);
      if (await createTemplateNote(title, (heading ? rest : [first, ...rest]).join("\n"))) {
        onSaved?.();
        return;
      }
    } catch (error) { console.error(error); }
    status.textContent = tr("保存失败，请重试");
  };
  const control = element("div", "", "workspace-actions");
  control.append(button("导入 Markdown 模板", () => input.click()), input);
  return control;
}

async function openNoteTemplate(template) {
  if (template.whiteboard || template.blank) {
    if (!(await flushNotebook())) return false;
    if (libraryDialog.open) libraryDialog.close();
    if (template.whiteboard) show(5);
    else {
      show(1);
      newNotebookPage();
    }
    return true;
  }
  const blocks = templateBlocks(template);
  return createTemplateNote(lessonText(template.name), blockText(blocks).slice(1).join("\n"), blocks, template.id, templateCover(template));
}

function noteTemplateGallery(status) {
  const gallery = element("div", "", "note-template-gallery");
  const grid = element("div", "", "note-template-grid");
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = tr("搜索模板");
  search.setAttribute("aria-label", search.placeholder);
  const category = document.createElement("select");
  category.setAttribute("aria-label", tr("模板分类"));
  for (const [id, name] of [["", "全部"], ["study", "学习"], ["work", "工作"], ["personal", "生活"]]) {
    category.add(new Option(tr(name), id));
  }
  const makeTiles = () => templatesInOrder().map(template => {
    const title = lessonText(template.name);
    const tile = button("", async () => {
      tile.disabled = true;
      const saved = await openNoteTemplate(template);
      tile.disabled = false;
      if (!saved) status.textContent = tr("保存失败，请重试");
    }, "note-template-tile");
    const picture = template.whiteboard || template.blank || (templateStyle === "plain" && !template.layout) ? templatePreview(template) : layoutPreview(template);
    picture.setAttribute("aria-hidden", "true");
    tile.append(...(templateStyle === "plain" ? [] : [coverBanner(templateCover(template), "cover-small")]), element("strong", title), picture);
    return { tile, category: template.category, text: [...template.name, ...template.sections.flat(2)].join(" ").toLowerCase() };
  });
  let tiles = makeTiles();
  // A phone draws a short page much faster, so the rest waits for a press.
  let shown = 12;
  search.oninput = () => { shown = 12; draw(); };
  const draw = () => {
    const found = tiles.filter(item => (!category.value || item.category === category.value) &&
      item.text.includes(search.value.trim().toLowerCase()));
    grid.replaceChildren(...found.slice(0, shown).map(item => item.tile));
    if (found.length > shown) grid.append(button("更多模板", () => { shown += 12; draw(); }, "template-more"));
    if (!found.length) grid.append(element("p", tr("没有匹配的模板")));
  };
  category.onchange = search.oninput;
  search.oninput();
  const toolbar = element("div", "", "template-search-bar");
  toolbar.append(templateStyleChoice(() => { tiles = makeTiles(); search.oninput(); }), search, category, markdownTemplateImport(status));
  const ideas = button("想点子：写一句话，出一份模板", () => openBrainstorm(), "idea-open");
  ideas.prepend(workspaceIcon("lightbulb"));
  gallery.append(ideas, toolbar, grid);
  return gallery;
}

function showNoteTemplates() {
  dialogContent("笔记选择", noteTemplateGallery($("libraryStatus")));
  libraryDialog.scrollTop = 0;
}
