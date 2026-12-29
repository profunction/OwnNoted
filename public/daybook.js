const dailyJournal = $("dayJournal");
const journalStatus = $("dayJournalStatus");
const dayScheduleForm = $("dayScheduleForm");
const dayScheduleStatus = $("dayScheduleStatus");
const dayScheduleDrafts = new Map();
const dayScheduleFields = dayScheduleForm.elements;

function journalFor(date) {
  return state.items.find(item => item.journalDate === date) ||
    [...blankPages.values()].find(item => item.journalDate === date);
}

function renderDaybook() {
  const daily = view === 7;
  $("dailyBook").hidden = dailyGoals.hidden;
  $("dailyBookDetails").hidden = !daily;
  if (!daily) return;
  const date = day.value;
  const journal = journalFor(date);
  const note = journal && notebookItem(journal.id);
  const dateChanged = dailyJournal.dataset.date !== date;
  if (dateChanged || dailyJournal !== document.activeElement) {
    dailyJournal.value = note?.body || "";
  }
  if (dateChanged || (!note && document.activeElement !== dailyJournal)) journalStatus.textContent = "";
  dailyJournal.dataset.date = date;
  dailyJournal.readOnly = Boolean(note?.richBlocks);
  $("openDayNote").hidden = !note;
  if (note && notebookPatches.has(note.id)) journalStatus.textContent = tr("正在保存…");

  const events = eventsForDay(state.items, date);
  const draft = dayScheduleDrafts.get(date);
  const changed = dayScheduleForm.dataset.date !== date;
  dayScheduleForm.dataset.date = date;
  dayScheduleForm.hidden = !draft;
  $("noDayEvents").hidden = events.length > 0 || Boolean(draft);
  $("saveDayEvent").disabled = Boolean(draft?.saving);
  $("cancelDayEvent").disabled = Boolean(draft?.saving);
  dayScheduleForm.querySelectorAll("input, textarea").forEach(field => { field.readOnly = Boolean(draft?.saving); });
  if (changed) {
    dayScheduleStatus.textContent = "";
    if (draft) loadDayScheduleFields(draft);
  }
  $("dayEventRows").replaceChildren(...events.map(event => {
    const row = document.createElement("tr");
    const time = row.insertCell();
    const title = row.insertCell();
    const memo = row.insertCell();
    time.textContent = event.time + "–" + hhmm(mins(event.time) + durationOf(event));
    time.className = "daybook-time";
    const open = element("button", event.title);
    open.type = "button";
    open.onclick = () => edit(event);
    title.append(open);
    if (event.kind === 2) title.append(pomodoroButton(event.title, event));
    memo.className = "daybook-event-note";
    memo.textContent = event.body?.trim() || "—";
    row.classList.toggle("daybook-event-done", event.kind === 3);
    return row;
  }));
}

dailyJournal.oninput = () => {
  const date = dailyJournal.dataset.date;
  let item = journalFor(date);
  if (!item) {
    if (!dailyJournal.value.trim()) return;
    item = {
      id: crypto.randomUUID(), journalDate: date, kind: 0,
      title: date + " · " + tr("当天笔记"), body: "", created: Date.now(),
    };
    blankPages.set(item.id, item);
  }
  if (notebookItem(item.id)?.richBlocks) return;
  queueNotebookSave(item.id, { body: dailyJournal.value });
  journalStatus.textContent = tr("正在保存…");
};

function updateDayJournalStatus(ids, saved) {
  const date = dailyJournal.dataset.date;
  if (!date) return;
  const journal = journalFor(date);
  if (!journal || !ids.includes(journal.id)) return;
  const message = !saved ? "未保存，请重试" : notebookPatches.has(journal.id) ? "正在保存…" : "已保存";
  journalStatus.textContent = tr(message);
}

$("openDayNote").onclick = () => {
  const journal = journalFor(day.value);
  if (journal) goToNote(journal.id);
};
function loadDayScheduleFields(draft) {
  for (const name of ["start", "end", "activity", "memo"]) dayScheduleFields[name].value = draft[name];
}

$("newDayEvent").onclick = () => {
  const date = day.value;
  let draft = dayScheduleDrafts.get(date);
  if (!draft) {
    draft = { start: "", end: "", activity: "", memo: "", saving: false };
    dayScheduleDrafts.set(date, draft);
    loadDayScheduleFields(draft);
    dayScheduleStatus.textContent = "";
    renderDaybook();
  }
  dayScheduleFields.start.focus();
};

dayScheduleForm.oninput = event => {
  const draft = dayScheduleDrafts.get(dayScheduleForm.dataset.date);
  if (!draft || draft.saving) return;
  draft[event.target.name] = event.target.value;
  dayScheduleStatus.textContent = "";
};

$("cancelDayEvent").onclick = () => {
  dayScheduleDrafts.delete(dayScheduleForm.dataset.date);
  dayScheduleStatus.textContent = "";
  renderDaybook();
  $("newDayEvent").focus();
};

dayScheduleForm.onsubmit = async event => {
  event.preventDefault();
  const date = dayScheduleForm.dataset.date;
  const draft = dayScheduleDrafts.get(date);
  if (!draft || draft.saving || !dayScheduleForm.reportValidity()) return;
  const title = dayScheduleFields.activity.value.trim();
  const body = dayScheduleFields.memo.value.trim();
  const time = dayScheduleFields.start.value;
  const end = dayScheduleFields.end.value;
  const endMinute = end === "00:00" && time !== "00:00" ? 1440 : mins(end);
  const duration = endMinute - mins(time);
  if (!title || duration <= 0 || clash(mins(time), date, null, duration)) {
    dayScheduleStatus.textContent = tr(!title ? "请输入活动名称" : duration <= 0
      ? "结束时间必须晚于开始时间" : "这个时段已有安排，请换个时间");
    return;
  }
  draft.saving = true;
  renderDaybook();
  const item = { id: crypto.randomUUID(), kind: 2, date, time, duration, title, body, created: Date.now(), color: 0 };
  const saved = await change(data => data.items.unshift(item));
  draft.saving = false;
  if (saved) dayScheduleDrafts.delete(date);
  if (dayScheduleForm.dataset.date === date && view === 7) {
    renderDaybook();
    dayScheduleStatus.textContent = tr(saved ? "已保存" : "未保存，请重试");
    if (saved) $("newDayEvent").focus();
  }
};
$("calendarFromDay").onclick = () => {
  view = 0;
  goDay(dayStart(day.value));
};

const dayTemplates = [
  {
    name: "富兰克林 · 早晚回顾",
    description: "借鉴富兰克林在自传里的做法。早上决定今天做什么有益的事，晚上回顾做了什么。",
    blocks: [["08:00", 15, "晨间计划"], ["08:15", 90, "重要工作"],
      ["12:00", 60, "午休与阅读"], ["17:30", 15, "晚间回顾"]],
  },
  {
    name: "卡尔·纽波特 · 时间分块",
    description: "借鉴卡尔·纽波特的时间分块。先留出深度工作，再为沟通和收尾安排时间。",
    blocks: [["09:00", 90, "深度工作"], ["10:45", 45, "邮件与跟进"],
      ["14:00", 60, "推进第二项工作"], ["16:45", 15, "收尾与明日计划"]],
  },
  {
    name: "弗朗切斯科·西里洛 · 番茄工作法",
    description: "借鉴西里洛的番茄工作法。专注 25 分钟，再休息 5 分钟。这里预排两轮。",
    blocks: [["09:00", 25, "第一轮专注"], ["09:25", 5, "短休息"],
      ["09:30", 25, "第二轮专注"], ["09:55", 5, "短休息"]],
  },
];

$("dayTemplates").onclick = () => {
  const date = day.value;
  const choice = document.createElement("select");
  choice.setAttribute("aria-label", tr("时间模板"));
  for (const [index, template] of dayTemplates.entries()) {
    choice.add(new Option(tr(template.name), String(index)));
  }
  const description = document.createElement("p");
  const grid = document.createElement("table");
  grid.className = "template-schedule";
  grid.setAttribute("aria-label", tr("模板预览"));
  const body = grid.createTBody();
  const apply = button("加入当天日程", async () => {
    const { blocks } = dayTemplates[Number(choice.value)];
    const available = blocks.filter(([time, duration]) => !clash(mins(time), date, null, duration));
    const blocked = blocks.length - available.length;
    if (!available.length) {
      $("libraryStatus").textContent = tr("这些时段均与现有安排重叠");
      return;
    }
    apply.disabled = true;
    const saved = await change(data => {
      for (const [time, duration, title] of available) {
        data.items.push({
          id: crypto.randomUUID(), kind: 2, date, time, duration, title: tr(title),
          body: "", created: Date.now(), color: 0, done: "",
        });
      }
    });
    apply.disabled = saved;
    $("libraryStatus").textContent = saved ? copyForLanguage(
      `已添加 ${available.length} 项，跳过 ${blocked} 个重叠时段。`,
      `Added ${available.length}, skipped ${blocked} overlapping slots.`,
      `Tambah ${available.length}, langkau ${blocked} slot bertindih.`
    ) : tr("未保存，请重试");
  }, "primary");
  function preview() {
    const template = dayTemplates[Number(choice.value)];
    description.textContent = tr(template.description);
    body.replaceChildren();
    for (const [time, duration, title] of template.blocks) {
      const row = body.insertRow();
      row.insertCell().textContent = time + "–" + hhmm(mins(time) + duration);
      row.insertCell().textContent = tr(title);
    }
    apply.disabled = false;
    $("libraryStatus").textContent = "";
  }
  choice.onchange = preview;
  dialogContent("选择模板", element("p", shortDate(dayStart(date))), choice, description, grid, apply);
  preview();
};
