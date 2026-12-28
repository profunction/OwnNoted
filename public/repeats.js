// Repeated appointments. Every date is an entry of its own, so alerts, free time and moving a single one work as usual.
// data.repeats[id] = { rule, start, made }: entries exist up to the day "made", and more are added as time passes.
const repeatRules = [["", "不重复"], ["daily", "每天"], ["weekdays", "每个工作日"], ["weekly", "每周"], ["biweekly", "每两周"],
  ["monthly", "每月"], ["yearly", "每年"], ["lunar", "每年（农历）"]];
const repeatDays = { daily: 60, weekdays: 90, weekly: 183, biweekly: 183, monthly: 366, yearly: 1100, lunar: 1100 };
const addDays = (key, count) => { const date = dayStart(key); date.setDate(date.getDate() + count); return iso(date); };

const lunarDay = key => { const [year, month, date] = key.split("-").map(Number); return Solar.fromYmd(year, month, date).getLunar(); };
function lunarToKey(year, month, date) {
  const length = LunarMonth.fromYm(year, month).getDayCount();
  return Lunar.fromYmd(year, month, Math.min(date, length)).getSolar().toYmd();
}
// Festivals and solar terms first, then the first day of a month by its name, then the day.
function lunarLabel(key) {
  const lunar = lunarDay(key);
  const festival = lunar.getFestivals().find(name => name.length <= 4);
  return { text: festival || lunar.getJieQi() || (lunar.getDay() === 1 ? `${lunar.getMonthInChinese()}月` : lunar.getDayInChinese()), special: Boolean(festival || lunar.getJieQi()) };
}

function repeatDates(rule, start, after, until) {
  const dates = [], first = dayStart(start);
  const add = key => { if (key > after && key <= until) dates.push(key); };
  if (["daily", "weekdays", "weekly", "biweekly"].includes(rule)) {
    const step = { weekly: 7, biweekly: 14 }[rule] || 1;
    for (let key = start; key <= until; key = addDays(key, step)) if (rule !== "weekdays" || dayStart(key).getDay() % 6) add(key);
  } else if (rule === "monthly" || rule === "yearly") {
    for (let count = 1; count < 2000; count++) {
      const months = first.getMonth() + count * (rule === "yearly" ? 12 : 1);
      // The 31st becomes the last day of a shorter month.
      const length = new Date(first.getFullYear(), months + 1, 0).getDate();
      const key = iso(new Date(first.getFullYear(), months, Math.min(first.getDate(), length)));
      if (key > until) break;
      add(key);
    }
  } else if (rule === "lunar") {
    const lunar = lunarDay(start);
    for (let year = lunar.getYear() + 1; ; year++) {
      const key = lunarToKey(year, Math.abs(lunar.getMonth()), lunar.getDay());
      if (key > until) break;
      add(key);
    }
  }
  return dates;
}
const sameSeries = (data, id) => id ? data.items.filter(item => item.repeat === id && item.kind === 2) : [];
// Adds the coming dates and returns those that were left out because something else is planned then.
function extendRepeat(data, id) {
  const series = data.repeats[id], model = sameSeries(data, id).sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  if (!model) return [];
  const today = iso(), until = addDays(series.start > today ? series.start : today, repeatDays[series.rule]), busy = [];
  const start = mins(model.time), length = durationOf(model);
  for (const date of repeatDates(series.rule, series.start, series.made, until)) {
    if (data.items.some(item => item.date === date && item.time && mins(item.time) < start + length && start < mins(item.time) + durationOf(item))) busy.push(date);
    else data.items.push({ ...model, id: crypto.randomUUID(), date, created: Date.now(), photos: [], rounds: 0, done: "" });
  }
  series.made = until;
  return busy;
}
const repeatRuleOf = item => state?.repeats?.[item?.repeat]?.rule || "";

// Saves an entry's rule. "later" also changes the entries after this one.
function applyRepeat(data, item, old, rule, later) {
  if (item.kind !== 2) { if (item.kind !== 3) delete item.repeat; return []; }
  const id = item.repeat, series = data.repeats?.[id];
  const after = sameSeries(data, id).filter(entry => entry.date > (old?.date || item.date) && entry.id !== item.id);
  if (rule === (series?.rule || "") && !(later && series && old.date !== item.date)) {
    if (later && series) for (const entry of after) {
      const start = mins(item.time);
      if (data.items.some(other => other.id !== entry.id && other.date === entry.date && other.time &&
        mins(other.time) < start + item.duration && start < mins(other.time) + durationOf(other))) continue;
      for (const name of ["title", "body", "project", "time", "duration", "color"]) entry[name] = item[name];
    }
    return [];
  }
  if (series) {
    const gone = new Set(after.map(entry => entry.id));
    data.items = data.items.filter(entry => !gone.has(entry.id));
    delete data.repeats[id];
  }
  delete item.repeat;
  if (!rule) return [];
  item.repeat = crypto.randomUUID();
  (data.repeats ||= {})[item.repeat] = { rule, start: item.date, made: item.date };
  return extendRepeat(data, item.repeat);
}
const repeatBusyText = busy => busy.length ? copyForLanguage(`有 ${busy.length} 天那个时段已有安排，没有加上：`, `Left out ${busy.length} days that are already taken: `, `${busy.length} hari sudah diisi, tidak ditambah: `) +
  busy.slice(0, 5).map(date => shortDate(dayStart(date))).join(", ") : "";

async function removeRepeat(item) {
  if (!await settleNotebook()) return notRemoved();
  const id = item.repeat, series = structuredClone(state.repeats[id]);
  const gone = sameSeries(state, id).filter(entry => entry.date >= item.date).map(entry => entry.id);
  const places = gone.map(wanted => state.items.findIndex(entry => entry.id === wanted));
  if (!await changeSoon(data => { moveToTrash(data, gone); delete data.repeats[id]; })) return notRemoved();
  offerUndo(removedText(item.title, gone.length), data => { takeFromTrash(data, gone, places); (data.repeats ||= {})[id] = series; });
  return true;
}

// The controls in the entry window.
const repeatChoice = $("repeat"), repeatLater = $("repeatLater"), removeLater = $("removeLater");
repeatChoice.append(...repeatRules.map(([rule, name]) => { const option = element("option", tr(name)); option.value = rule; return option; }));
function showRepeat(item) {
  const rule = repeatRuleOf(item), later = rule && item.kind === 2 && sameSeries(state, item.repeat).some(entry => entry.date > item.date);
  repeatChoice.value = rule;
  repeatLater.checked = false;
  repeatLater.parentElement.hidden = removeLater.hidden = !later;
}
removeLater.onclick = async () => { if (editing?.x && await removeRepeat(editing.x)) editor.close(); };

// Once a day, and when the app opens, series that run out get their next dates.
let repeatsChecked = "";
function keepRepeats() {
  const today = iso();
  if (!state || saving || repeatsChecked === today) return;
  repeatsChecked = today;
  const short = Object.entries(state.repeats || {}).filter(([id, series]) => repeatDays[series.rule] && series.made < addDays(today, repeatDays[series.rule] / 2) && sameSeries(state, id).length);
  if (short.length) changeSoon(data => { for (const [id] of short) extendRepeat(data, id); });
}
setInterval(keepRepeats, 5000);
