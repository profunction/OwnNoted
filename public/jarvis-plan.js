// Finds free time for tasks and shows the plan first. Nothing is saved until the person agrees.
const PLAN_HOURS = [[540, 720], [780, 1110], [1170, 1290]]; // 9:00-12:00, 13:00-18:30, 19:30-21:30
let jarvisDraft = null;

// Reads "plan my day", "find an hour for the report" and "when am I free". Returns null for anything else.
function jarvisPlanWords(text, spoken, now) {
  // "Tomorrow afternoon" narrows the plan to that part of the day.
  const named = text.match(/早上|上午|中午|下午|傍晚|晚上|(?<=[今明])晚|\b(?:morning|afternoon|evening|tonight)\b/i);
  const part = !named ? "" : /早|上午|morning/i.test(named[0]) ? "morning" : /晚(?!$)|晚$|evening|tonight/i.test(named[0]) && named[0] !== "傍晚" ? "evening" : "afternoon";
  const found = planWords(text.replace(/帮我/g, "").trim(), spoken, now, part);
  return found && part ? { ...found, part } : found;
}
function planWords(text, spoken, now, part) {
  const when = jarvisWhen(text, now);
  if (when.minute !== null) return null;
  const rest = when.title.replace(part ? /早上|上午|中午|下午|傍晚|晚上?/g : /$^/, " ").replace(/[\s，,。]+/g, " ").trim(), tight = rest.replace(/ /g, "");
  const { date, duration } = when;
  if (/^我?(?:(?:什么时候|几时|几点|哪里?个?时间)(?:会?有空|有时间|空闲|得空)|(?:有没有空|有空|得空)(?:吗|的时间)?)$/.test(tight) || /^(?:when |what time )?am i (?:free|available)$|^(?:show )?my free time$/i.test(rest)) {
    return { type: "free", date: date || iso(now) };
  }
  if (QUESTION.test(text)) return null;
  const asked = /帮我|for me/i.test(spoken), object = "(?:时间表?|行程|日程|一天|整天|待办(?:事项)?|任务|事情|工作)";
  if (new RegExp(`^(?:安排|规划|计划|排)(?:一?下|好)*(?:我的?|的)*${object}$|^(?:安排|规划|排)(?:一?下|好)+$|^(?:把)?(?:我的?|的)*${object}(?:都)?(?:安排|排)(?:一?下|好|进去?|到)*$`).test(tight) ||
    (asked && /^(?:安排|规划|计划|排)$/.test(tight)) || (date && /^规划$/.test(tight)) ||
    /^(?:plan|schedule|organi[sz]e)(?: out)?(?: my| the)?(?: (?:day|time|tasks?|to-?dos?))(?: for me)?$|^plan(?: for me)?$/i.test(rest)) {
    return { type: "plan", date, tasks: null };
  }
  const single = rest.match(/^(?:找|留|腾|抽|安排)(?:出|个|一?点|一?些|一下| )*时间(?:去|来|给)?\s*(.+)$/) ||
    (duration && rest.match(/^(?:找|留|腾|抽)(?:出|个| )*(?:去|来|给)?\s*(.+)$/)) || rest.match(/^find (?:some |a )?(?:time )?(?:to|for) (.+)$/i);
  if (single && !QUESTION.test(single[1])) {
    const title = jarvisTitle(single[1].replace(/^的?时间(?:去|来)?/, ""));
    if (title) return { type: "plan", date, tasks: [{ title, duration }] };
  }
  const list = text.match(/^(.+?)[\s，,。]*(?:请|你)?(?:帮我)?(?:安排|排|规划)(?:一?下|好|个)*时间表?$/) || text.match(/^(.+?)[\s,.]*(?:please )?(?:plan|schedule) (?:it|them|these)(?: for me)?$/i);
  if (list) {
    const separator = /[、，,；;]|还有|以及|然后/, words = separator.test(list[1]) ? /[、，,；;]|还有|以及|然后|和|\band\b/i : separator;
    const tasks = list[1].replace(part ? /早上|上午|中午|下午|傍晚|晚上?/ : /$^/, " ").split(words).map(part => {
      const found = jarvisWhen(part, now);
      return { title: jarvisTitle(found.title.trim()), duration: found.duration };
    }).filter(task => task.title);
    if (tasks.length) return { type: "plan", date, tasks };
  }
  return null;
}

function guessMinutes(title) {
  if (/打电话|回复|回信|交(?:电|水|网|学)?费|付款|转账|\b(?:call|pay|reply|email)\b/i.test(title)) return 15;
  if (/写|报告|温习|学习|读书|准备|设计|方案|运动|健身|\b(?:write|report|study|prepare|design|gym|exercise)\b/i.test(title)) return 60;
  return 30;
}
const PLAN_PARTS = { morning: [0, 720], afternoon: [720, 1110], evening: [1110, 1440] };
function freeSlots(date, part = "", now = new Date()) {
  const [partStart, partEnd] = PLAN_PARTS[part] || [0, 1440];
  let from = 0;
  if (date < iso(now)) return [];
  if (date === iso(now)) from = Math.ceil((now.getHours() * 60 + now.getMinutes() + 5) / 15) * 15;
  const busy = state.items.filter(item => item.date === date && item.time).map(item => [mins(item.time), mins(item.time) + durationOf(item)])
    .concat(readGoals(state, date).filter(goal => goal.time && !goal.done).map(goal => [mins(goal.time), goal.endTime ? mins(goal.endTime) : mins(goal.time) + 30]))
    .sort((a, b) => a[0] - b[0]);
  const free = [];
  for (const [open, end] of PLAN_HOURS) {
    if (open >= partEnd || end <= partStart) continue;
    let start = Math.max(open, from);
    for (const [first, last] of busy) {
      if (last <= start || first >= end) continue;
      if (first > start) free.push([start, first]);
      start = Math.max(start, Math.ceil(last / 15) * 15);
    }
    if (start < end) free.push([start, end]);
  }
  return free.filter(([start, end]) => end - start >= 15);
}
function placeTasks(date, tasks, part) {
  const free = freeSlots(date, part), placed = [], left = [];
  for (const task of tasks) {
    const length = Math.max(5, Math.round(task.duration || guessMinutes(task.title)));
    const slot = free.find(([start, end]) => end - start >= length);
    if (!slot) { left.push(task); continue; }
    placed.push({ ...task, minute: slot[0], duration: length });
    // A short pause keeps one late task from moving all the others.
    slot[0] = Math.ceil((slot[0] + length + 5) / 15) * 15;
  }
  return { date, placed: placed.sort((a, b) => a.minute - b.minute), left };
}
// A day plan also keeps 25 minutes for a book: the one being read, or another suggestion each day.
const READING_MINUTES = 25;
function bookForDay(date) {
  const reading = recentBooks().find(book => bookPlace(book) + 1 < (book.size || Infinity));
  if (reading) return reading;
  const own = bestBooks.map(id => bookshelfBooks.find(book => book.id === id));
  return own[Math.floor(dayStart(date) / 864e5) % own.length];
}
function readingFor(date) {
  if (state.items.some(item => item.date === date && /读书|阅读|看书|\bread(?:ing)?\b|membaca/i.test(item.title))) return null;
  const book = bookForDay(date);
  return { title: copyForLanguage(`读书：《${bookTitle(book)}》`, `Read: ${bookTitle(book)}`, `Baca: ${bookTitle(book)}`), duration: READING_MINUTES,
    body: book.mine ? "" : bookReason(book) };
}
function addReading(plan, part) {
  const reading = readingFor(plan.date);
  if (!reading || plan.placed.some(task => /读书|阅读|看书|\bread(?:ing)?\b|membaca/i.test(task.title))) return;
  const taken = plan.placed.map(task => [task.minute, task.minute + task.duration]);
  // The evening suits a book best, otherwise the last free place of the day.
  const starts = freeSlots(plan.date, part).flatMap(([start, end]) => {
    const list = [];
    for (let minute = start; minute + READING_MINUTES <= end; minute += 15) {
      if (!taken.some(([from, to]) => minute < to && from < minute + READING_MINUTES)) list.push(minute);
    }
    return list;
  });
  const minute = starts.find(start => start >= 1170) ?? starts.at(-1);
  if (minute === undefined) return;
  plan.placed.push({ ...reading, minute });
  plan.placed.sort((a, b) => a.minute - b.minute);
}
function openTasks(date) {
  const planned = new Set(state.items.filter(item => item.date === date && item.time).map(item => item.title));
  const goals = readGoals(state, date).filter(goal => goal.title && !goal.done && !goal.time && !planned.has(goal.title))
    .sort((a, b) => Boolean(b.star) - Boolean(a.star)).map(goal => ({ title: goal.title }));
  const names = new Set(goals.map(goal => goal.title));
  return goals.concat(state.items.filter(item => item.kind === 1 && item.title && !names.has(item.title)).map(item => ({ title: item.title, id: item.id })));
}

function describeFree(date, part) {
  const free = freeSlots(date, part);
  if (!free.length) return jarvisSay(`${jarvisDay(date)}没有空档了。`, `You have no free time ${jarvisDay(date)}.`);
  return jarvisSay(`${jarvisDay(date)}有空的时间：`, `You are free ${jarvisDay(date)}: `) +
    free.map(([start, end]) => jarvisSay(`${jarvisTime(hhmm(start))}到${jarvisTime(hhmm(end))}`, `${hhmm(start)} to ${hhmm(end)}`)).join(jarvisSay("、", ", ")) + jarvisSay("。", ".");
}
function draftPlan(plan) {
  dropDraft();
  const today = iso(), later = days => { const date = new Date(); date.setDate(date.getDate() + days); return iso(date); };
  if (plan.date && plan.date < today) return jarvisSay("这一天已经过了，请换一天。", "That day has passed. Please pick another.");
  const whole = !plan.tasks, tasks = day => plan.tasks || openTasks(day).slice(0, 12);
  // Without a day, use the first one that has room for everything, starting today.
  const days = plan.date ? [plan.date] : Array.from({ length: whole ? 2 : 7 }, (_, index) => later(index));
  let best = null;
  for (const day of days) {
    const result = placeTasks(day, tasks(day), plan.part);
    if (!best || result.placed.length > best.placed.length) best = result;
    if (result.placed.length && !result.left.length) break;
  }
  const nothing = !best.placed.length && !best.left.length;
  // Asking for one task gets that task alone.
  if (whole || plan.tasks.length > 1) addReading(best, plan.part);
  if (!best.placed.length && !best.left.length) {
    return jarvisSay("还没有待办可以排。请告诉我要做什么，例如：写报告、买菜、运动，帮我安排时间。", "There are no tasks to plan yet. Tell me what to do, such as: find time to write the report.");
  }
  if (!best.placed.length) return jarvisSay(`${jarvisDay(best.date)}没有足够的空档，请换一天。`, `There is not enough free time ${jarvisDay(best.date)}. Please pick another day.`);
  jarvisDraft = best;
  setTimeout(showDraft);
  const spoken = best.placed.slice(0, 6).map(task => jarvisSay(`${jarvisTime(hhmm(task.minute))}，${task.title}`, `${hhmm(task.minute)}, ${task.title}`)).join(jarvisSay("；", "; "));
  return jarvisSay(`${jarvisDay(best.date)}可以这样排：${spoken}。`, `Here is a plan for ${jarvisDay(best.date)}: ${spoken}.`) +
    (best.left.length ? jarvisSay(`还有${best.left.length}件排不下，会留在原来的地方。`, ` ${best.left.length} did not fit and stay where they are.`) : "") +
    (nothing ? jarvisSay("你还没有写待办，所以先留了读书的时间。", " You have no tasks yet, so this keeps time for reading.") : "") +
    jarvisSay("要保存请说「确认」，时间也可以自己改。", " Say confirm to save it, or change the times first.");
}
function dropDraft() {
  jarvisDraft = null;
  $("jarvisPlan")?.remove();
}
function showDraft() {
  if (!jarvisDraft) return;
  $("jarvisPlan")?.remove();
  const box = element("div", "");
  box.id = "jarvisPlan";
  for (const task of jarvisDraft.placed) {
    const row = element("div", "", "plan-row"), time = document.createElement("input"), remove = element("button", "✕");
    time.type = "time";
    time.value = hhmm(task.minute);
    time.setAttribute("aria-label", jarvisSay(`${task.title}的时间`, `Time for ${task.title}`));
    time.onchange = () => { if (time.value) task.minute = mins(time.value); else time.value = hhmm(task.minute); };
    remove.type = "button";
    remove.setAttribute("aria-label", jarvisSay(`不排${task.title}`, `Leave out ${task.title}`));
    remove.onclick = () => {
      jarvisDraft.placed = jarvisDraft.placed.filter(entry => entry !== task);
      if (jarvisDraft.placed.length) showDraft(); else dropDraft();
    };
    row.append(time, element("span", task.title), element("small", jarvisSay(`${task.duration} 分钟`, `${task.duration} min`)), remove);
    box.append(row);
  }
  const actions = element("div", "", "feature-links");
  const confirmButton = button(jarvisSay("确认安排", "Save this plan"), async () => {
    confirmButton.disabled = true;
    try { answerJarvis(await saveDraft()); } finally { confirmButton.disabled = false; }
  }, "primary");
  actions.append(confirmButton, button(jarvisSay("不要", "Discard"), dropDraft));
  box.append(actions);
  jarvisLog.append(box);
  box.scrollIntoView({ block: "end" });
}
async function saveDraft() {
  const draft = jarvisDraft;
  if (!draft) return jarvisSay("没有等待确认的安排。", "There is no plan to confirm.");
  const tasks = [...draft.placed].sort((a, b) => a.minute - b.minute), nowMinute = draft.date === iso() ? nowMinutes() : -1;
  const taken = state.items.filter(item => item.date === draft.date && item.time).map(item => [mins(item.time), mins(item.time) + durationOf(item), item.title]);
  for (const task of tasks) {
    const end = task.minute + task.duration;
    if (task.minute < nowMinute || draft.date < iso()) return jarvisSay(`「${task.title}」的时间已经过了，请改一下。`, `The time for "${task.title}" has passed. Please change it.`);
    if (end > 1440) return jarvisSay(`「${task.title}」会超过半夜，请改早一点。`, `"${task.title}" would run past midnight. Please move it earlier.`);
    const clash = taken.find(([from, to]) => task.minute < to && from < end);
    if (clash) return jarvisSay(`「${task.title}」和「${clash[2]}」撞时间了，请改一下。`, `"${task.title}" overlaps "${clash[2]}". Please change it.`);
    taken.push([task.minute, end, task.title]);
  }
  if (!await flushNotebook()) return jarvisSay("保存失败，请再试一次。", "That could not be saved. Please try again.");
  const done = [];
  const saved = await changeSoon(data => {
    done.length = 0;
    for (const task of tasks) {
      const slot = { kind: 2, date: draft.date, time: hhmm(task.minute), duration: task.duration };
      const index = task.id ? data.items.findIndex(item => item.id === task.id && item.kind === 1) : -1;
      // A task that was finished or deleted in the meantime is left alone.
      if (task.id && index < 0) continue;
      const id = task.id || crypto.randomUUID(), before = index < 0 ? null : data.items[index];
      const after = before ? { ...before, ...slot } : { id, body: task.body || "", created: Date.now(), folder: "", done: "", photos: [], project: "", title: task.title, ...slot };
      if (before) data.items[index] = after; else data.items.unshift(after);
      done.push({ id, before, after: JSON.stringify(after) });
    }
  });
  if (!saved) return jarvisSay("保存失败，请再试一次。", "That could not be saved. Please try again.");
  dropDraft();
  jarvisUndo = { plan: done };
  return jarvisSay(`排好了，${jarvisDay(draft.date)}共${done.length}件，到时间会提醒你。不要的话可以说「撤销」。`, `Done. ${done.length} planned ${jarvisDay(draft.date)}. Say undo to take it back.`);
}
// Returns false when saving failed, or the number of entries that were changed by hand and therefore kept.
async function undoPlan(entries) {
  let kept = 0;
  const saved = await changeSoon(data => {
    kept = 0;
    for (const { id, before, after } of entries) {
      const index = data.items.findIndex(item => item.id === id);
      if (index < 0) continue;
      if (JSON.stringify(data.items[index]) !== after) { kept++; continue; }
      if (before) data.items[index] = before; else data.items.splice(index, 1);
    }
  });
  return saved ? kept : false;
}
