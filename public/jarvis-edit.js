// Moves an entry that was named aloud. One clear match moves at once, several are offered as buttons.
const plainName = text => toSimplified(text).toLowerCase().replace(/会议|开会|\bmeeting\b/g, "会").replace(/[\s，,。.]+/g, "");
function spokenMatches({ query, date, minute, bare }, kinds = [2]) {
  const wanted = plainName(query), today = iso();
  if (!wanted && !date && minute === null) return [];
  const list = state.items.filter(item => kinds.includes(item.kind) &&
    (date ? item.date === date : item.kind === 1 || item.date >= today) &&
    (minute === null || item.time && (mins(item.time) === minute || bare && mins(item.time) % 720 === minute % 720)))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  if (!wanted) return list;
  const named = list.filter(item => { const name = plainName(item.title); return name && (name.includes(wanted) || name.length > 1 && wanted.includes(name)); });
  // The time alone is enough when only one entry has it.
  return named.length || minute === null || list.length > 1 ? named : list;
}
function movedSlot(item, plan) {
  const start = item.time ? mins(item.time) : null;
  if (plan.shift !== undefined) {
    if (start === null) return null;
    const total = start + plan.shift, days = Math.floor(total / 1440);
    return { date: addDays(item.date, days), minute: total - days * 1440, duration: durationOf(item) };
  }
  let { minute } = plan.to;
  if (minute === null) minute = start;
  else if (plan.to.bare && start !== null) {
    // "改到10点" stays on the same half of the day when that is closer.
    minute = [minute % 720, minute % 720 + 720].sort((a, b) => Math.abs(a - start) - Math.abs(b - start))[0];
    const date = plan.to.date || item.date;
    if (date === iso() && minute <= nowMinutes() && minute < 720) minute += 720;
  }
  if (minute === null) return null;
  return { date: plan.to.date || item.date || iso(), minute, duration: plan.to.duration || (item.kind === 1 ? 30 : durationOf(item)) };
}
async function moveOne(id, plan) {
  if (!await flushNotebook()) return jarvisSay("保存失败，请再试一次。", "That could not be saved. Please try again.");
  const item = state.items.find(entry => entry.id === id), slot = item && movedSlot(item, plan);
  if (!slot) return jarvisSay("请说新的时间，例如：改到四点。", "Please say the new time, such as: to 4 pm.");
  const time = hhmm(slot.minute), words = `${jarvisDay(slot.date)}${jarvisSay("", " ")}${jarvisTime(time)}`;
  if (dayStart(slot.date).getTime() + slot.minute * 60000 < Date.now() - 60000) return jarvisSay(`${words}已经过了，请换个时间。`, `${words} has passed. Please pick another time.`);
  if (slot.minute + slot.duration > 1440) return jarvisSay("这样会超过半夜，请改早一点。", "That would run past midnight. Please pick an earlier time.");
  const busy = state.items.find(entry => entry.id !== id && entry.date === slot.date && entry.time && mins(entry.time) < slot.minute + slot.duration && slot.minute < mins(entry.time) + durationOf(entry));
  if (busy) return jarvisSay(`没有改，因为${words}撞到「${busy.title.slice(0, 20)}」。`, `Not moved: "${busy.title.slice(0, 30)}" is already ${words}.`);
  let change;
  if (!await changeSoon(data => {
    const index = data.items.findIndex(entry => entry.id === id), before = structuredClone(data.items[index]);
    Object.assign(data.items[index], { kind: 2, date: slot.date, time, duration: slot.duration });
    change = { id, before, after: JSON.stringify(data.items[index]) };
  })) return jarvisSay("保存失败，请再试一次。", "That could not be saved. Please try again.");
  jarvisUndo = { plan: [change] };
  return jarvisSay(`改好了：${item.title.slice(0, 40)}，${words}。`, `Moved ${item.title.slice(0, 60)} to ${words}.`);
}
async function moveSpoken(plan) {
  let found;
  if (!plan.query && !plan.date && plan.minute === null) {
    // "改到十点" means what was added last.
    const last = jarvisUndo?.id || (jarvisUndo?.plan?.length === 1 ? jarvisUndo.plan[0].id : "");
    found = state.items.filter(item => item.id === last && item.kind === 2);
    if (!found.length) return jarvisSay("请说要改哪一个，例如：把开会改到四点。", "Please say which one, such as: move the meeting to 4 pm.");
  } else {
    found = spokenMatches(plan);
    if (!found.length && plan.to?.minute != null) found = spokenMatches(plan, [1]);
  }
  if (!found.length) return jarvisSay(`找不到「${plan.query || jarvisSay("那个时间的安排", "")}」，所以没有改。`, `I could not find ${plan.query ? `"${plan.query}"` : "an entry at that time"}, so nothing was changed.`);
  // The nearest day comes first when the same thing is planned again and again.
  if (found.length === 1 || found.every(item => item.repeat && item.repeat === found[0].repeat)) return moveOne(found[0].id, plan);
  setTimeout(() => {
    const list = element("div", "", "delete-choices");
    for (const item of found.slice(0, 6)) {
      const row = element("div", "", "chat-line");
      row.append(element("span", [item.title, item.date && jarvisDay(item.date), item.time].filter(Boolean).join(" · ")),
        button(jarvisSay("改这个", "This one"), async () => { list.remove(); await answerJarvis(await moveOne(item.id, plan)); }));
      list.append(row);
    }
    jarvisLog.append(list);
    list.scrollIntoView({ block: "end" });
  });
  return jarvisSay(`找到${found.length}个，请点要改的那个。`, `I found ${found.length}. Tap the one to move.`);
}
