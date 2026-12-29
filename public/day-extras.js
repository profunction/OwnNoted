const dayWorkForm = $("dayWorkForm");
const dayWorkInput = $("dayWorkTitle");
const dayStickyBoard = $("dayStickyBoard");
const dayStickyDialog = $("dayStickyDialog");
const dayStickyForm = $("dayStickyForm");
let dayStickyOpen = false, workKey, stickyKey, editingDaySticky, stickyBusy = false;

function readDayExtras(data, date) {
  const entry = data.dayExtras?.[date];
  return { work: Array.isArray(entry?.work) ? entry.work : [],
    stickies: Array.isArray(entry?.stickies) ? entry.stickies : [] };
}

async function saveDayExtras(date, update, status) {
  status.textContent = tr("正在保存…");
  const saved = await change(data => {
    const next = readDayExtras(data, date);
    update(next);
    data.dayExtras ||= {};
    if (next.work.length || next.stickies.length) data.dayExtras[date] = next;
    else delete data.dayExtras[date];
  });
  if (day.value === date || status.closest("dialog[open]")) {
    status.textContent = saved ? "" : tr("未保存，请重试");
  }
  return saved;
}

function dailyWorkRow(item, date) {
  const row = element("li", "");
  const check = document.createElement("input");
  check.type = "checkbox";
  check.checked = item.done;
  check.setAttribute("aria-label", `${tr("完成")} · ${item.title}`);
  const title = document.createElement("input");
  title.type = "text";
  title.value = item.title;
  title.maxLength = 240;
  title.setAttribute("aria-label", tr("工作事项"));
  row.classList.toggle("work-done", item.done);
  const update = async fields => {
    row.inert = true;
    const saved = await saveDayExtras(date, next => {
      const current = next.work.find(entry => entry.id === item.id);
      if (!current) throw Error(tr("记录已更新，请重新打开"));
      Object.assign(current, fields);
    }, $("dayWorkStatus"));
    if (!saved) {
      check.checked = item.done;
      title.value = item.title;
    }
    row.inert = false;
  };
  check.onchange = () => update({ done: check.checked });
  title.onchange = () => {
    if (title.value.trim() && title.value.trim() !== item.title) update({ title: title.value.trim() });
    else title.value = item.title;
  };
  title.onkeydown = event => { if (event.key === "Enter" && !event.isComposing) title.blur(); };
  const remove = button("×", () => {
    if (confirm(tr("删除这项工作？"))) saveDayExtras(date, next => {
      next.work = next.work.filter(entry => entry.id !== item.id);
    }, $("dayWorkStatus"));
  });
  remove.setAttribute("aria-label", `${tr("删除")} · ${item.title}`);
  row.append(check, title, ...(item.done ? [] : [pomodoroButton(() => title.value)]), remove);
  return row;
}

dayWorkForm.onsubmit = async event => {
  event.preventDefault();
  const date = day.value;
  const title = dayWorkInput.value.trim();
  if (!title || dayWorkForm.inert) return;
  dayWorkForm.inert = true;
  const saved = await saveDayExtras(date, next => {
    next.work.push({ id: crypto.randomUUID(), title, done: false });
  }, $("dayWorkStatus"));
  dayWorkForm.inert = false;
  if (saved && day.value === date) {
    dayWorkInput.value = "";
    dayWorkInput.focus();
  }
};

function renderDayExtras() {
  const daily = view === 7;
  if (!daily) dayStickyOpen = false;
  $("dayPages").hidden = $("dailyWork").hidden = !daily;
  $("dayPlannerPage").setAttribute("aria-pressed", String(!dayStickyOpen));
  $("dayStickyPage").setAttribute("aria-pressed", String(dayStickyOpen));
  $("dailyBook").hidden = dailyGoals.hidden || dayStickyOpen;
  $("daySticky").hidden = !dayStickyOpen;
  if (!daily) return;
  const date = day.value;
  const { work, stickies } = readDayExtras(state, date);
  if (dayWorkForm.dataset.date !== date) {
    dayWorkForm.dataset.date = date;
    dayWorkInput.value = "";
    $("dayWorkStatus").textContent = $("dayStickyStatus").textContent = "";
  }
  const key = JSON.stringify([date, appLanguage, work, work.map(item => pomodoroCount(item.title))]);
  if (key !== workKey) {
    workKey = key;
    $("dayWorkCount").textContent = work.length ? `${work.filter(item => item.done).length} / ${work.length}` : "";
    $("dayWorkRows").replaceChildren(...work.map(item => dailyWorkRow(item, date)));
  }
  if (!dayStickyOpen) return;
  const nextStickyKey = JSON.stringify([date, appLanguage, stickies]);
  if (nextStickyKey === stickyKey) return;
  stickyKey = nextStickyKey;
  dayStickyBoard.style.minHeight = `${Math.max(448, ...stickies.map(note => note.y + 210))}px`;
  dayStickyBoard.replaceChildren(...stickies.map(note => dailyStickyCard(note, date)));
}

$("dayPlannerPage").onclick = () => { dayStickyOpen = false; renderDayExtras(); };
$("dayStickyPage").onclick = () => { dayStickyOpen = true; renderDayExtras(); };

function showDayStickyEditor(note) {
  editingDaySticky = { date: day.value, id: note?.id };
  $("dayStickyName").value = note?.title || "";
  $("dayStickyBody").value = note?.body || "";
  $("dayStickyColor").value = note?.color || "blue";
  $("deleteDaySticky").hidden = !note;
  $("dayStickyDialogStatus").textContent = "";
  dayStickyDialog.showModal();
}
$("addDaySticky").onclick = () => showDayStickyEditor();
$("cancelDaySticky").onclick = () => dayStickyDialog.close();
dayStickyDialog.oncancel = event => { if (stickyBusy) event.preventDefault(); };

async function updateDaySticky(update) {
  if (stickyBusy) return;
  stickyBusy = true;
  dayStickyForm.inert = true;
  const saved = await saveDayExtras(editingDaySticky.date, update, $("dayStickyDialogStatus"));
  dayStickyForm.inert = false;
  stickyBusy = false;
  if (saved) dayStickyDialog.close();
}
dayStickyForm.onsubmit = event => {
  event.preventDefault();
  const title = $("dayStickyName").value.trim();
  if (!title) return;
  const fields = { title, body: $("dayStickyBody").value, color: $("dayStickyColor").value };
  const id = editingDaySticky.id;
  updateDaySticky(next => {
    if (id) {
      const note = next.stickies.find(item => item.id === id);
      if (!note) throw Error(tr("记录已更新，请重新打开"));
      Object.assign(note, fields);
      return;
    }
    const columns = Math.max(1, Math.floor(dayStickyBoard.clientWidth / 242));
    const occupied = new Set(next.stickies.map(({ x, y }) => `${Math.round(x * (columns - 1))},${Math.floor(y / 195)}`));
    let slot = 0;
    while (occupied.has(`${slot % columns},${Math.floor(slot / columns)}`)) slot++;
    next.stickies.push({ ...fields, id: crypto.randomUUID(),
      x: columns === 1 ? 0 : (slot % columns) / (columns - 1), y: Math.floor(slot / columns) * 195 + 10 });
  });
};
$("deleteDaySticky").onclick = () => {
  if (confirm(tr("删除这张便签？"))) updateDaySticky(next => {
    next.stickies = next.stickies.filter(note => note.id !== editingDaySticky.id);
  });
};

function dailyStickyCard(note, date) {
  const card = element("article", "", "day-sticky-card");
  card.dataset.color = note.color;
  const handle = element("button", "⠿", "day-sticky-grip");
  handle.type = "button";
  handle.setAttribute("aria-label", tr("移动便签，可使用方向键"));
  const content = button("", () => showDayStickyEditor(note), "day-sticky-content");
  content.textContent = note.title;
  content.append(element("span", note.body));
  card.append(handle, content);
  const place = ({ x, y }) => {
    card.style.left = `calc(10px + (100% - var(--day-sticky-width) - 20px) * ${x})`;
    card.style.top = `${y}px`;
  };
  const position = (left, top) => ({
    x: Math.min(1, Math.max(0, (left - 10) / Math.max(1, dayStickyBoard.clientWidth - card.offsetWidth - 20))),
    y: Math.round(Math.min(dayStickyBoard.clientHeight - card.offsetHeight - 10, Math.max(10, top))),
  });
  place(note);
  const commit = async point => {
    if (!point || (point.x === note.x && point.y === note.y)) return;
    const saved = await saveDayExtras(date, next => {
      const item = next.stickies.find(entry => entry.id === note.id);
      if (!item) throw Error(tr("记录已更新，请重新打开"));
      Object.assign(item, point);
    }, $("dayStickyStatus"));
    if (!saved) place(note);
  };
  let drag;
  handle.onpointerdown = event => {
    if (event.button !== 0) return;
    drag = { x: event.clientX - card.offsetLeft, y: event.clientY - card.offsetTop };
    handle.setPointerCapture(event.pointerId);
    card.classList.add("day-sticky-dragging");
  };
  handle.onpointermove = event => {
    if (!drag) return;
    drag.point = position(event.clientX - drag.x, event.clientY - drag.y);
    place(drag.point);
  };
  handle.onlostpointercapture = () => {
    card.classList.remove("day-sticky-dragging");
    commit(drag?.point);
    drag = null;
  };
  handle.onkeydown = event => {
    const step = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[event.key];
    if (!step) return;
    event.preventDefault();
    const point = position(card.offsetLeft + step[0], card.offsetTop + step[1]);
    place(point);
    commit(point).then(() => [...dayStickyBoard.children].find(node => node.dataset.id === note.id)?.firstChild.focus());
  };
  card.dataset.id = note.id;
  return card;
}
