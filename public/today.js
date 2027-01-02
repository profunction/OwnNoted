// The home page of a phone: what today holds, one line to add to it, and the four features this person uses. Everything else is one tap further.
const homeTiles = () => phoneMenuGroups.flatMap(([, entries]) => entries);
function chosenTiles() {
  let names;
  try { names = JSON.parse(workspacePreference("OwnNoted.homeTiles", "")); } catch {}
  const all = homeTiles(), chosen = (Array.isArray(names) ? names : []).map(name => all.find(entry => entry[0] === name)).filter(Boolean);
  const usual = ["快速记录", "任务看板", "专注时钟", "想点子"].map(name => all.find(entry => entry[0] === name));
  // A feature that is no longer in the app leaves no gap.
  if (chosen.length && chosen.length < names.length) chosen.push(...usual.filter(entry => !chosen.includes(entry)).slice(0, Math.min(4, names.length) - chosen.length));
  return chosen.length ? chosen.slice(0, 4) : usual;
}
function chooseTiles() {
  const chosen = new Set(chosenTiles().map(entry => entry[0])), grid = element("div", "", "phone-menu-grid tile-choices"), note = element("p", "", "workspace-status");
  note.setAttribute("role", "status");
  const mark = () => { note.textContent = copyForLanguage(`已选 ${chosen.size} 个，最多 4 个`, `${chosen.size} chosen, up to 4`, `${chosen.size} dipilih, paling banyak 4`); };
  for (const [name, icon] of homeTiles()) {
    const tile = button(name, () => {
      if (chosen.has(name)) { if (chosen.size > 1) chosen.delete(name); }
      else if (chosen.size < 4) chosen.add(name);
      tile.setAttribute("aria-pressed", chosen.has(name));
      mark();
    });
    tile.prepend(workspaceIcon(icon));
    tile.setAttribute("aria-pressed", chosen.has(name));
    grid.append(tile);
  }
  mark();
  dialogContent("首页放哪几个功能", note, grid, button("保存", () => { writeWorkspacePreference("OwnNoted.homeTiles", JSON.stringify([...chosen])); libraryDialog.close(); render(); }, "primary"));
}

function todayRows() {
  const date = iso(), now = nowMinutes();
  const events = state.items.filter(item => item.kind === 2 && item.date === date && item.time).sort((a, b) => a.time.localeCompare(b.time))
    .map(item => ({ name: item.title, time: item.time, over: mins(item.time) + durationOf(item) <= now, open: () => showWorkspaceDay(date), tick: item.repeat ? null : { date, item } }));
  const goals = openGoals(date).map(goal => ({ name: goal.title, time: goal.time || "", star: goal.star, open: () => { day.value = date; show(7); }, tick: { date, goal } }));
  return [...events, ...goals.sort((a, b) => Number(b.star) - Number(a.star))];
}
function todayCard() {
  const card = element("section", "", "workspace-card today-list"), rows = todayRows(), head = element("div", "", "today-head");
  head.append(element("h2", new Intl.DateTimeFormat(appLocale(), { month: "long", day: "numeric", weekday: "long" }).format(new Date())),
    element("span", rows.length ? copyForLanguage(`${rows.length} 件事`, `${rows.length} to do`, `${rows.length} perkara`) : ""));
  card.append(head);
  for (const row of rows.slice(0, 6)) {
    const line = element("div", "", row.over ? "today-row is-over" : "today-row"), name = button("", row.open, "today-name");
    const tick = element("input");
    tick.type = "checkbox";
    tick.disabled = !row.tick;
    tick.setAttribute("aria-label", `${tr("完成")} · ${row.name}`);
    tick.onchange = async () => { tick.disabled = true; if (!await settleEntry(row.tick, "done")) { tick.disabled = tick.checked = false; } };
    name.append(element("b", (row.star ? "★ " : "") + row.name), ...(row.time ? [element("small", row.time)] : []));
    line.append(...(row.tick ? [tick] : [element("span", "", "today-dot")]), name);
    card.append(line);
  }
  if (rows.length > 6) card.append(button(copyForLanguage(`还有 ${rows.length - 6} 件`, `${rows.length - 6} more`, `${rows.length - 6} lagi`), () => showWorkspaceDay(iso()), "today-more"));
  if (!rows.length) card.append(element("p", tr("今天还没有安排，写一句就好。"), "today-empty"));
  const form = element("form", "", "today-write"), field = element("input"), send = element("button", "", "primary");
  field.type = "text";
  field.enterKeyHint = "send";
  field.placeholder = tr("例如：明天下午三点开会");
  field.setAttribute("aria-label", tr("写一句，我帮你安排"));
  send.setAttribute("aria-label", tr("交给助手"));
  send.append(workspaceIcon("arrow-right"));
  form.append(field, send);
  // One line for everything: the assistant finds out whether it is an entry, money, a note or a question.
  form.onsubmit = event => {
    event.preventDefault();
    const text = field.value.trim();
    if (!text) { field.focus(); return; }
    field.value = "";
    field.blur();
    openJarvis();
    handleJarvis(text);
  };
  card.append(form);
  return card;
}
// The newest notes, next to what the day holds.
function notesCard() {
  const card = element("section", "", "workspace-card notes-list"), head = element("div", "", "today-head"), notes = state.items.filter(item => item.kind === 0).sort((a, b) => b.created - a.created).slice(0, 3);
  head.append(element("h2", tr("最近的笔记")), button("＋ 写笔记", () => { show(1); newNotebookPage(); }, "today-change"));
  card.append(head);
  for (const note of notes) {
    const line = button("", () => goToNote(note.id), "today-name");
    line.append(element("b", note.title || (note.body || "").replace(/\s+/g, " ").trim().slice(0, 40) || tr("无标题")), element("small", shortDate(new Date(note.created))));
    card.append(line);
  }
  if (!notes.length) card.append(element("p", tr("还没有笔记。想到什么就写下来。"), "today-empty"));
  return card;
}
function phoneToday() {
  const features = element("section", "", "home-features"), head = element("div", "", "today-head"), grid = element("div", "", "phone-menu-grid");
  features.setAttribute("aria-label", tr("常用功能"));
  head.append(element("h3", tr("常用功能")), button("换一换", chooseTiles, "today-change"));
  for (const [name, icon, action] of chosenTiles()) {
    const tile = button(name, action);
    tile.prepend(workspaceIcon(icon));
    grid.append(tile);
  }
  features.append(head, grid, button("全部功能", openPhoneMenu, "today-all"));
  const coming = state.items.some(item => item.kind === 2 && item.time && item.date > iso());
  return [todayCard(), notesCard(), ...workspaceToday(true), features, ...(coming ? [workspaceAgenda(addDays(iso(), 1))] : []), homeLanguages()];
}

// The round buttons step aside while the page is read, and come back when it is scrolled up.
let scrolledTo = 0;
addEventListener("scroll", () => {
  const now = Math.max(0, scrollY);
  if (Math.abs(now - scrolledTo) < 12) return;
  document.body.classList.toggle("is-reading", now > scrolledTo && now > 40);
  scrolledTo = now;
}, { passive: true });
