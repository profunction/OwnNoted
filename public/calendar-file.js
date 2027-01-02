// Calendar files (.ics, or the .zip that Google Calendar exports) become appointments after a look.
async function calendarTexts(file) {
  if (file.size > 20e6) throw Error("size");
  if (!/\.zip$/i.test(file.name) && !/zip/.test(file.type)) return [await file.text()];
  await loadExtra("jszip.js");
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  return Promise.all(Object.values(zip.files).filter(entry => !entry.dir && /\.ics$/i.test(entry.name)).slice(0, 50).map(entry => entry.async("string")));
}
function calendarEvents(text, from, until) {
  const root = new ICAL.Component(ICAL.parse(text)), calendars = root.name === "vcalendar" ? [root] : root.getAllSubcomponents("vcalendar"), found = [];
  for (const calendar of calendars) {
    for (const zone of calendar.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(zone);
    const parts = calendar.getAllSubcomponents("vevent").filter(part => part.getFirstProperty("dtstart")), events = new Map(), changes = [];
    for (const part of parts) {
      const event = new ICAL.Event(part, { exceptions: [] });
      if (event.isRecurrenceException()) changes.push(event); else events.set(event.uid || crypto.randomUUID(), event);
    }
    for (const change of changes) {
      const master = events.get(change.uid);
      if (master) master.relateException(change); else events.set(crypto.randomUUID(), change);
    }
    const add = (event, start, end) => {
      if (/^cancelled$/i.test(event.component.getFirstPropertyValue("status") || "")) return;
      const title = String(event.summary || "").trim().slice(0, 240) || tr("没有名称"), body = [event.location, event.description].filter(Boolean).join("\n").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim().slice(0, 4000);
      if (start.isDate) { const date = start.toString().slice(0, 10); if (date >= from && date <= until) found.push({ title, body, date, time: "" }); return; }
      const begin = start.toJSDate(), finish = end?.toJSDate() || begin, date = iso(begin), time = begin.getHours() * 60 + begin.getMinutes();
      // An entry stays inside its own day.
      if (date >= from && date <= until) found.push({ title, body, date, time: hhmm(time), duration: Math.min(1440 - time, Math.max(5, Math.round((finish - begin) / 60000) || 30)) });
    };
    for (const event of events.values()) {
      try {
        if (!event.isRecurring() || event.isRecurrenceException()) { add(event, event.startDate, event.endDate); continue; }
        const steps = event.iterator();
        for (let count = 0, next; count < 20000 && (next = steps.next()); count++) {
          if (next.toString().slice(0, 10) > addDays(until, 1)) break;
          const details = event.getOccurrenceDetails(next);
          add(details.item, details.startDate, details.endDate);
        }
      } catch (error) { console.warn("Calendar event:", error.message); }
    }
  }
  return found;
}
function importCalendar() {
  chooseFile(".ics,.zip,text/calendar,application/zip", async file => {
    const status = element("p", tr("正在读取…"), "workspace-status");
    status.setAttribute("role", "status");
    dialogContent("导入日历", status);
    try {
      await loadExtra("ical.js");
      const from = iso(), until = addDays(from, 366), found = (await calendarTexts(file)).flatMap(text => calendarEvents(text, from, until));
      if (!status.isConnected) return;
      if (!found.length) { status.textContent = tr("从今天起的一年里没有找到安排。"); return; }
      checkCalendar(found.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)));
    } catch (error) {
      console.warn("Calendar file:", error.message);
      status.textContent = tr("这个文件读不到。请选日历导出的 .ics 或 .zip 文件。");
    }
  });
}
function checkCalendar(found) {
  const limit = 500, rows = [], busy = (list, row) => list.some(item => item.date === row.date && item.time && mins(item.time) < mins(row.time) + row.duration && mins(row.time) < mins(item.time) + durationOf(item));
  const known = new Set(state.items.filter(item => item.kind === 2 || item.kind === 3).map(item => `${item.date} ${item.time} ${item.title}`));
  for (const row of found.slice(0, limit)) {
    const had = row.time ? known.has(`${row.date} ${row.time} ${row.title}`) : readGoals(state, row.date).some(goal => goal.title === row.title);
    const taken = !had && Boolean(row.time) && (busy(state.items, row) || busy(rows.filter(other => other.take), row));
    rows.push({ ...row, had, taken, take: !had && !taken && Boolean(row.time) });
  }
  const list = element("div", "", "statement-list"), save = button("", async () => {
    const chosen = rows.filter(row => row.take), made = [], goals = {};
    let left = 0;
    save.disabled = true;
    if (!await settleNotebook() || !await changeSoon(data => {
      made.length = left = 0;
      for (const key of Object.keys(goals)) delete goals[key];
      for (const row of chosen) {
        if (!row.time) { ((data.goals ||= {})[row.date] = [...readGoals(data, row.date), { ...blankGoal(), title: row.title }]); (goals[row.date] ||= []).push(row.title); continue; }
        if (busy(data.items, row)) { left++; continue; }
        const item = { id: crypto.randomUUID(), kind: 2, title: row.title, body: row.body, created: Date.now(), folder: "", date: row.date, time: row.time, duration: row.duration, done: "", photos: [], project: "", color: 0 };
        data.items.push(item); made.push(item.id);
      }
    })) { save.disabled = false; return backupStatus("保存失败，请重试"); }
    goalDrafts.clear(); renderedGoalsKey = null;
    libraryDialog.close();
    day.value = chosen[0].date;
    show(0);
    const ids = new Set(made);
    offerUndo(`${tr("已加入")} · ${chosen.length - left}${left ? ` · ${tr("时段已满")} ${left}` : ""}`, data => {
      data.items = data.items.filter(item => !ids.has(item.id));
      for (const [date, titles] of Object.entries(goals)) data.goals[date] = readGoals(data, date).filter(goal => { const at = titles.indexOf(goal.title); if (at < 0) return true; titles.splice(at, 1); return false; });
    }, () => { goalDrafts.clear(); renderedGoalsKey = null; render(); });
  }, "primary");
  const count = () => { const number = rows.filter(row => row.take).length; save.textContent = `${tr("加入时间表")} (${number})`; save.disabled = !number; };
  for (const row of rows) {
    const label = element("label", "", "statement-row calendar-row"), take = document.createElement("input"), text = element("span");
    Object.assign(take, { type: "checkbox", checked: row.take, disabled: row.had || row.taken });
    take.onchange = () => { row.take = take.checked; count(); };
    text.append(element("b", row.title), element("small", [shortDate(dayStart(row.date)), row.time || tr("全天，会放进当天目标"), row.had ? tr("已经有了") : row.taken ? tr("那个时段已有安排") : ""].filter(Boolean).join(" · ")));
    label.append(take, text);
    list.append(label);
  }
  count();
  dialogContent("导入日历", element("p", `${tr("找到")} ${found.length} ${tr("个安排。不要的就取消打勾。")}${found.length > limit ? ` ${tr("一次先放 500 个，之后可以再导入。")}` : ""}`), save, list);
}
