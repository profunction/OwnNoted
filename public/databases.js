const databaseTypes = new Map([
  ["text", "文本"], ["number", "数字"], ["date", "日期"], ["checkbox", "复选框"],
  ["select", "单选"], ["relation", "关联记录"],
]);
const databaseViews = new Map([
  ["table", "表格"], ["board", "看板"], ["calendar", "日历"], ["gallery", "图库"], ["list", "列表"],
]);
let activeDatabaseId = "";
const databaseViewState = new Map();
const databasePageSize = 40;

function databasesOf(data = state) {
  return Array.isArray(data.databases) ? data.databases : [];
}

function databaseById(id, data = state) {
  return databasesOf(data).find(db => db.id === id);
}

function databaseRecords(id, data = state) {
  return data.items.filter(item => item.databaseId === id && item.kind === 0);
}

function openDatabase(id = "") {
  activeDatabaseId = id;
  openWorkspaceMode("databases");
}

function databaseField(name, type, options = []) {
  return { id: crypto.randomUUID(), name, type, ...(options.length && {options}) };
}

function databaseCaption(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, 250) : "";
}

function databaseForm(heading, build, save, done) {
  const form = element("form", "", "workspace-composer database-form");
  build(form);
  const submit = button("保存", null, "primary");
  submit.type = "submit";
  form.append(submit);
  form.onsubmit = async event => {
    event.preventDefault();
    submit.disabled = true;
    $("libraryStatus").textContent = "";
    try {
      if (await save()) {
        libraryDialog.close();
        done?.();
      } else if (!$("libraryStatus").textContent) {
        $("libraryStatus").textContent = $("sync").textContent || tr("保存失败，请重试");
      }
    } catch (error) {
      $("libraryStatus").textContent = error.message || tr("保存失败，请重试");
    } finally {
      submit.disabled = false;
    }
  };
  dialogContent(heading, form);
}

function editDatabase(db) {
  const id = db?.id || crypto.randomUUID();
  let name, starter;
  databaseForm(db ? "重命名数据库" : "新建数据库", form => {
    name = lessonField(form, "数据库名称", db?.name, { required: true, maxLength: 90 });
    if (!db) {
      starter = document.createElement("select");
      starter.setAttribute("aria-label", tr("初始字段"));
      starter.add(new Option(tr("项目跟踪"), "projects"));
      starter.add(new Option(tr("空白数据库"), "blank"));
      form.append(starter);
    }
  }, () => {
    const title = databaseCaption(name.value);
    if (!title) throw Error(tr("请输入标题"));
    return change(data => {
      if (db) {
        const current = databaseById(id, data);
        if (!current || current.name !== db.name) throw Error(tr("记录已更新，请重新打开"));
        current.name = title;
      } else {
        const fields = starter.value === "projects" ? [
          databaseField(tr("状态"), "select", ["待办", "进行中", "已完成"].map(tr)),
          databaseField(tr("负责人"), "text"),
          databaseField(tr("截止日期"), "date"),
        ] : [];
        (data.databases ||= []).push({ id, name: title, fields });
      }
    });
  }, () => openDatabase(id));
}

function editDatabaseField(db, existing) {
  let name, type, choices, target;
  databaseForm(existing ? "重命名字段" : "添加字段", form => {
    name = lessonField(form, "字段名称", existing?.name, { required: true, maxLength: 80 });
    if (existing) return;
    type = document.createElement("select");
    type.setAttribute("aria-label", tr("字段类型"));
    for (const [id, label] of databaseTypes) type.add(new Option(tr(label), id));
    form.append(type);
    choices = lessonField(form, "选项（每行一个）", "", { rows: 4, maxLength: 1400 });
    target = document.createElement("select");
    target.setAttribute("aria-label", tr("关联数据库"));
    for (const table of databasesOf()) target.add(new Option(table.name, table.id));
    form.append(target);
    type.onchange = () => {
      choices.parentElement.hidden = type.value !== "select";
      target.hidden = type.value !== "relation";
    };
    type.onchange();
  }, () => {
    const title = databaseCaption(name.value);
    if (!title) throw Error(tr("请输入标题"));
    const options = type?.value === "select" ? [...new Set(choices.value.split("\n").map(databaseCaption).filter(Boolean))] : [];
    if (type?.value === "select" && !options.length) throw Error(tr("至少添加一个选项"));
    const relationId = type?.value === "relation" ? target.value : "";
    return change(data => {
      const current = databaseById(db.id, data);
      if (!current) throw Error(tr("记录已更新，请重新打开"));
      if (current.fields.some(field => field.id !== existing?.id && field.name === title)) {
        throw Error(tr("已存在同名字段"));
      }
      if (existing) {
        const field = current.fields.find(entry => entry.id === existing.id);
        if (!field || field.name !== existing.name) throw Error(tr("记录已更新，请重新打开"));
        field.name = title;
      } else {
        const field = databaseField(title, type.value, options);
        if (relationId) field.databaseId = relationId;
        current.fields.push(field);
      }
    });
  });
}

function recordPropertyInput(field, value) {
  if (field.type === "select" || field.type === "relation") {
    const select = document.createElement("select");
    select.add(new Option("—", ""));
    if (field.type === "select") {
      for (const option of field.options || []) select.add(new Option(option));
    } else {
      for (const note of databaseRecords(field.databaseId)) select.add(new Option(note.title, note.id));
    }
    select.value = value ?? "";
    if (select.selectedIndex < 0) select.add(new Option(tr("记录不可用"), value, false, true));
    return select;
  }
  const control = document.createElement("input");
  control.type = field.type;
  if (field.type === "number") control.step = "any";
  if (field.type === "checkbox") control.checked = Boolean(value);
  else control.value = value ?? "";
  return control;
}

function editDatabaseRecord(db, item) {
  const id = item?.id || crypto.randomUUID();
  const entries = new Map();
  let title, notes;
  databaseForm(item ? "编辑属性" : "新建记录", form => {
    title = lessonField(form, "标题", item?.title, { required: true, maxLength: 250 });
    title.readOnly = Boolean(item?.richBlocks);
    if (!item) notes = lessonField(form, "笔记正文", "", { rows: 3, maxLength: 12000 });
    for (const field of db.fields) {
      const label = element("label", field.name);
      const input = recordPropertyInput(field, item?.dbValues?.[field.id]);
      label.append(input);
      entries.set(field, input);
      form.append(label);
    }
  }, () => {
    const name = databaseCaption(title.value);
    if (!name) throw Error(tr("请输入标题"));
    const values = Object.fromEntries([...entries].map(([field, input]) => [
      field.id,
      field.type === "checkbox" ? input.checked :
        field.type === "number" && input.value !== "" ? input.valueAsNumber : input.value,
    ]));
    return change(data => {
      const current = databaseById(db.id, data);
      if (!current || JSON.stringify(current.fields) !== JSON.stringify(db.fields)) {
        throw Error(tr("记录已更新，请重新打开"));
      }
      if (!item) {
        data.items.unshift({ id, kind: 0, databaseId: db.id, dbValues: values,
          title: name, body: notes.value, created: Date.now(), folder: "" });
        return;
      }
      const note = data.items.find(entry => entry.id === id && entry.databaseId === db.id);
      if (!note || note.title !== item.title || JSON.stringify(note.dbValues) !== JSON.stringify(item.dbValues)) {
        throw Error(tr("记录已更新，请重新打开"));
      }
      if (!note.richBlocks) note.title = name;
      note.dbValues = values;
    });
  });
}

function addNoteToDatabase(db) {
  let select;
  databaseForm("加入现有笔记", form => {
    select = document.createElement("select");
    select.setAttribute("aria-label", tr("选择笔记"));
    for (const note of state.items.filter(item => item.kind === 0 && !item.databaseId)) {
      select.add(new Option(note.title, note.id));
    }
    form.append(select);
  }, () => change(data => {
    const note = data.items.find(item => item.id === select.value && !item.databaseId);
    if (!note || !databaseById(db.id, data)) throw Error(tr("记录已更新，请重新打开"));
    note.databaseId = db.id;
    note.dbValues = {};
  }));
}

function databaseDisplayValue(item, field) {
  const raw = item.dbValues?.[field.id];
  if (field.type === "relation") {
    return raw ? state.items.find(note => note.id === raw)?.title || tr("记录不可用") : "";
  }
  if (field.type === "checkbox") return raw ? tr("已勾选") : "";
  return raw ?? "";
}

function downloadDatabase(db, items) {
  const rows = items.map(item => [item.title, ...db.fields.map(field => databaseDisplayValue(item, field)), item.body]);
  rows.unshift([tr("标题"), ...db.fields.map(field => field.name), tr("笔记正文")]);
  downloadProjectFile([db.name.replace(/[\\/:*?"<>|]/g, "_") + ".csv", "text/csv",
    "\uFEFF" + Papa.unparse(rows, { escapeFormulae: true })]);
}

function importDatabaseCSV() {
  let file, name;
  databaseForm("导入 CSV", form => {
    file = document.createElement("input");
    file.type = "file";
    file.required = true;
    file.accept = ".csv,text/csv";
    file.setAttribute("aria-label", tr("选择 CSV 文件"));
    name = lessonField(form, "数据库名称", "", { required: true, maxLength: 90 });
    file.onchange = () => {
      if (file.files[0] && !name.value) name.value = file.files[0].name.replace(/\.csv$/i, "");
    };
    form.prepend(file);
  }, async () => {
    const input = file.files[0];
    if (!input || input.size > 4e6) throw Error(tr("请选择小于 4 MB 的 CSV 文件"));
    const csv = Papa.parse(await input.text(), { delimiter: ",", skipEmptyLines: "greedy" });
    const [headers, ...rows] = csv.data;
    if (csv.errors.length || !headers?.length || rows.some(row => row.length !== headers.length)) {
      throw Error(tr("CSV 列数不一致或格式有误"));
    }
    const title = databaseCaption(name.value);
    if (!title) throw Error(tr("请输入标题"));
    const bodyIndex = headers.findIndex((label, index) => index > 0 && ["笔记正文", "Note text", "Kandungan nota"].includes(label.trim()));
    const columns = headers.map((header, index) => ({ header, index })).filter(({index}) => index && index !== bodyIndex);
    const fields = columns.map(({header, index}) => databaseField(databaseCaption(header) || tr("字段") + " " + index, "text"));
    const id = crypto.randomUUID();
    const created = Date.now();
    const items = rows.map(row => ({
      id: crypto.randomUUID(), kind: 0, databaseId: id, created, folder: "",
      title: databaseCaption(row[0]) || tr("无标题"), body: row[bodyIndex] || "",
      dbValues: Object.fromEntries(fields.map((field, i) => [field.id, row[columns[i].index]])),
    }));
    const saved = await change(data => {
      (data.databases ||= []).push({ id, name: title, fields });
      data.items = items.concat(data.items);
    });
    if (saved) activeDatabaseId = id;
    return saved;
  }, () => openDatabase(activeDatabaseId));
}

function databaseRecordCard(item, db, fields, kind) {
  const card = element("article", "", "database-card " + kind);
  const picture = item.photos?.[0];
  if (kind === "gallery" && picture) {
    const cover = element("div", "", "database-cover");
    cover.innerHTML = gallery({ photos: [picture] });
    card.append(cover);
  }
  card.append(button(item.title, () => goToNote(item.id), "database-record-title"));
  if (kind === "gallery" && item.body) card.append(element("p", item.body.slice(0, 150)));
  for (const field of fields) {
    const value = databaseDisplayValue(item, field);
    if (value !== "") card.append(element("small", field.name + " · " + value, "database-property"));
  }
  const open = button("编辑属性", () => editDatabaseRecord(db, item));
  card.append(open);
  return card;
}

function drawDatabaseTable(root, db, records) {
  const table = element("table", "", "database-table");
  table.setAttribute("aria-label", db.name);
  const heading = table.createTHead().insertRow();
  for (const label of [tr("标题"), ...db.fields.map(field => field.name), tr("操作")]) {
    const head = element("th", label);
    head.scope = "col";
    heading.append(head);
  }
  const body = table.createTBody();
  for (const item of records) {
    const row = body.insertRow();
    row.insertCell().append(button(item.title, () => goToNote(item.id), "database-record-title"));
    for (const field of db.fields) {
      const cell = row.insertCell();
      const value = databaseDisplayValue(item, field);
      const related = field.type === "relation" && state.items.find(note => note.id === item.dbValues?.[field.id]);
      if (related) cell.append(button(related.title, () => goToNote(related.id), "database-record-title"));
      else cell.textContent = value === "" ? "—" : value;
    }
    row.insertCell().append(button("编辑属性", () => editDatabaseRecord(db, item)));
  }
  const wrap = element("div", "", "database-table-scroll");
  wrap.tabIndex = 0;
  wrap.setAttribute("role", "region");
  wrap.setAttribute("aria-label", tr("表格"));
  wrap.append(table);
  root.append(wrap);
}

function drawDatabaseBoard(root, db, field, records) {
  const columns = element("div", "", "database-board");
  const groups = new Map([["", []], ...field.options.map(option => [option, []])]);
  for (const row of records) {
    const value = row.dbValues?.[field.id];
    (groups.get(value) || groups.get("")).push(row);
  }
  for (const [label, items] of groups) {
    const column = element("section", "", "database-board-column");
    column.append(element("h3", (label || tr("未分组")) + " · " + items.length));
    for (const item of items) column.append(databaseRecordCard(item, db,
      db.fields.filter(property => property.id !== field.id).slice(0, 2), "compact"));
    columns.append(column);
  }
  root.append(columns);
}

function drawDatabaseCalendar(root, db, field, records, month, selectMonth) {
  const byDate = new Map();
  for (const item of records) {
    const key = item.dbValues?.[field.id];
    if (key) {
      if (!byDate.has(key)) byDate.set(key, []);
      byDate.get(key).push(item);
    }
  }
  const previous = button("‹", () => selectMonth(-1));
  previous.setAttribute("aria-label", tr("上个月"));
  const next = button("›", () => selectMonth(1));
  next.setAttribute("aria-label", tr("下个月"));
  const controls = element("div", "", "database-calendar-heading");
  controls.append(previous, element("strong", new Intl.DateTimeFormat(appLocale(), {
    month: "long", year: "numeric",
  }).format(month)), next);
  const table = element("table", "", "database-calendar");
  table.setAttribute("aria-label", tr("日历"));
  const header = table.createTHead().insertRow();
  const monday = new Date(2025, 0, 6);
  for (let index = 0; index < 7; index++) {
    const head = element("th", weekdayName(monday));
    head.scope = "col";
    header.append(head);
    monday.setDate(monday.getDate() + 1);
  }
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const nextMonth = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const date = new Date(first);
  date.setDate(date.getDate() - (date.getDay() + 6) % 7);
  const tableBody = table.createTBody();
  while (date < nextMonth) {
    const row = tableBody.insertRow();
    for (let index = 0; index < 7; index++) {
      const cell = row.insertCell();
      if (date >= first && date < nextMonth) {
        cell.append(element("span", date.getDate(), "database-calendar-day"));
        for (const item of byDate.get(iso(date)) || []) {
          cell.append(button(item.title, () => goToNote(item.id), "database-record-title"));
        }
      }
      date.setDate(date.getDate() + 1);
    }
  }
  const undated = records.filter(item => !item.dbValues?.[field.id]).length;
  root.append(controls, table);
  if (undated) root.append(element("small", copyForLanguage(
    `${undated} 条记录未填写日期`, `${undated} records have no date`, `${undated} rekod tiada tarikh`)));
}

function databaseSelect(label, choices, value, onChange) {
  const select = document.createElement("select");
  select.setAttribute("aria-label", tr(label));
  for (const [id, name] of choices) select.add(new Option(name, id));
  select.value = value;
  select.onchange = () => onChange(select.value);
  return select;
}

function databaseDetail(root, db) {
  if (!databaseViewState.has(db.id)) databaseViewState.set(db.id, {
    view: "table", sort: "recent", query: "", group: "", filter: "", month: new Date(), page: 0,
  });
  const prefs = databaseViewState.get(db.id);
  const choices = db.fields.filter(field => field.type === "select");
  const dates = db.fields.filter(field => field.type === "date");
  const group = choices.find(field => field.id === prefs.group) || choices[0];
  const dateField = dates.find(field => field.id === prefs.dateField) || dates[0];
  const title = element("h2", db.name);
  const heading = element("div", "", "database-heading");
  heading.append(button("所有数据库", () => openDatabase()), title);
  const tools = element("div", "", "database-tools");
  tools.append(button("新建记录", () => editDatabaseRecord(db), "primary"));
  const menu = element("details", "", "database-menu");
  menu.append(element("summary", tr("数据库设置")));
  const menuActions = element("div", "", "feature-links");
  const addNote = button("加入现有笔记", () => addNoteToDatabase(db));
  addNote.disabled = !state.items.some(item => item.kind === 0 && !item.databaseId);
  menuActions.append(button("添加字段", () => editDatabaseField(db)),
    button("重命名数据库", () => editDatabase(db)), addNote,
    button("导出 CSV", () => downloadDatabase(db, databaseRecords(db.id))),
    button(db.archived ? "恢复数据库" : "归档数据库", async () => {
      const saved = await change(data => {
        const current = databaseById(db.id, data);
        if (!current) throw Error(tr("记录已更新，请重新打开"));
        current.archived = !db.archived;
      });
      if (saved) openDatabase(db.archived ? db.id : "");
    }), button("删除数据库", () => removeDatabase(db), "danger"));
  for (const field of db.fields) {
    menuActions.append(button(tr("重命名字段") + " · " + field.name, () => editDatabaseField(db, field)),
      button(tr("删除字段") + " · " + field.name, () => removeDatabaseField(db, field)));
  }
  menu.append(menuActions);
  tools.append(menu);

  const list = element("section", "", "database-results");
  const views = element("div", "", "database-views");
  const viewButtons = [];
  for (const [key, name] of databaseViews) {
    const option = button(name, () => {
      prefs.view = key;
      prefs.page = 0;
      updateViews();
    });
    views.append(option);
    viewButtons.push([key, option]);
  }
  const filters = element("div", "", "database-filters");
  const find = document.createElement("input");
  find.type = "search";
  find.placeholder = tr("筛选记录");
  find.setAttribute("aria-label", find.placeholder);
  find.value = prefs.query;
  find.oninput = () => {
    prefs.query = find.value;
    prefs.page = 0;
    draw();
  };
  const sort = databaseSelect("排序", [
    ["recent", tr("最近添加")], ["title", tr("标题")],
    ...db.fields.map(field => [field.id, field.name]),
  ], prefs.sort, value => {
    prefs.sort = value;
    prefs.page = 0;
    draw();
  });
  const grouping = group && databaseSelect("分组字段", choices.map(field => [field.id, field.name]), group.id, value => {
    prefs.group = value;
    prefs.filter = "";
    prefs.page = 0;
    render();
  });
  const filter = group && databaseSelect("筛选选项", [
    ["", tr("全部")], ...group.options.map(value => [value, value]),
  ], prefs.filter, value => {
    prefs.filter = value;
    prefs.page = 0;
    draw();
  });
  const calendarField = dateField && databaseSelect("日历日期字段", dates.map(field => [field.id, field.name]), dateField.id, value => {
    prefs.dateField = value;
    render();
  });
  filters.append(find, sort);
  if (grouping) filters.append(grouping, filter);
  if (calendarField) filters.append(calendarField);

  function draw() {
    const field = db.fields.find(entry => entry.id === prefs.sort);
    const records = databaseRecords(db.id).filter(row => {
      if (group && prefs.filter && row.dbValues?.[group.id] !== prefs.filter) return false;
      const text = [row.title, row.body, ...db.fields.map(property => databaseDisplayValue(row, property))].join(" ").toLowerCase();
      return prefs.query.toLowerCase().trim().split(/\s+/).every(term => text.includes(term));
    }).sort((a, b) => {
      if (field) {
        const aValue = databaseDisplayValue(a, field);
        const bValue = databaseDisplayValue(b, field);
        if (aValue === "") return bValue === "" ? 0 : 1;
        if (bValue === "") return -1;
        return String(aValue).localeCompare(String(bValue), appLocale(), { numeric: true });
      }
      return prefs.sort === "title" ? a.title.localeCompare(b.title, appLocale()) : b.created - a.created;
    });
    const lastPage = Math.max(0, Math.ceil(records.length / databasePageSize) - 1);
    prefs.page = Math.min(lastPage, prefs.page);
    const paged = records.slice(prefs.page * databasePageSize, (prefs.page + 1) * databasePageSize);
    list.replaceChildren();
    if (prefs.view === "table") drawDatabaseTable(list, db, paged);
    else if (prefs.view === "board" && group) drawDatabaseBoard(list, db, group, paged);
    else if (prefs.view === "calendar" && dateField) drawDatabaseCalendar(list, db, dateField, records, prefs.month, delta => {
      prefs.month = new Date(prefs.month.getFullYear(), prefs.month.getMonth() + delta, 1);
      draw();
    });
    else if (prefs.view === "board" || prefs.view === "calendar") {
      list.append(button("添加字段", () => editDatabaseField(db)));
    } else {
      const cards = element("div", "", "database-" + prefs.view);
      for (const row of paged) cards.append(databaseRecordCard(row, db, db.fields.slice(0, 3), prefs.view));
      list.append(cards);
    }
    if (!records.length) list.append(element("p", tr("没有匹配的记录"), "database-empty"));
    if (lastPage && prefs.view !== "calendar") {
      const pagination = element("div", "", "database-calendar-heading");
      const previous = button("上一页", () => { prefs.page -= 1; draw(); });
      const next = button("下一页", () => { prefs.page += 1; draw(); });
      previous.disabled = prefs.page === 0;
      next.disabled = prefs.page === lastPage;
      pagination.append(previous, element("span", `${prefs.page + 1} / ${lastPage + 1}`), next);
      list.append(pagination);
    }
  }

  function updateViews() {
    for (const [key, option] of viewButtons) option.setAttribute("aria-pressed", String(prefs.view === key));
    if (grouping) grouping.hidden = prefs.view !== "board";
    if (calendarField) calendarField.hidden = prefs.view !== "calendar";
    draw();
  }

  root.append(heading, tools, views, filters, list);
  updateViews();
}

function workspaceDatabases(root) {
  const db = databaseById(activeDatabaseId);
  if (db) {
    databaseDetail(root, db);
    return;
  }
  const tools = element("div", "", "database-tools");
  tools.append(button("新建数据库", () => editDatabase(), "primary"), button("导入 CSV", importDatabaseCSV));
  const items = element("div", "", "database-gallery");
  const archived = element("div", "", "database-gallery");
  for (const entry of databasesOf()) {
    const card = element("article", "", "database-card");
    card.append(button(entry.name, () => openDatabase(entry.id), "database-record-title"));
    const count = databaseRecords(entry.id).length;
    card.append(element("small", copyForLanguage(`${count} 条记录`, `${count} records`, `${count} rekod`)));
    (entry.archived ? archived : items).append(card);
  }
  root.append(element("h2", tr("数据库")), tools, items);
  if (archived.childElementCount) {
    const recovery = element("details", "", "database-menu");
    recovery.append(element("summary", tr("已归档数据库")), archived);
    root.append(recovery);
  }
}
