// What is still open from today and the last days, the morning and evening alerts, and backups to a folder.
const alertChoices = { morning: ["", "06:00", "07:00", "07:30", "08:00", "09:00"], evening: ["", "19:00", "20:00", "21:00", "22:00", "23:00"] };
const alertTime = part => {
  const saved = workspacePreference("OwnNoted.alert." + part, part === "morning" ? "07:30" : "21:00");
  return alertChoices[part].includes(saved) ? saved : "";
};
const openGoals = (date, data = state) => readGoals(data, date).filter(goal => goal.title.trim() && !goal.done);
const openEvents = date => state.items.filter(item => item.kind === 2 && item.date === date && item.time && !item.repeat).sort((a, b) => a.time.localeCompare(b.time));

// Goals of the last week, and entries of yesterday and today that are over.
function unfinished() {
  const today = iso(), found = [];
  for (let back = 7; back >= 0; back--) {
    const date = addDays(today, -back);
    if (back < 2) for (const item of openEvents(date)) if (back || mins(item.time) + durationOf(item) <= nowMinutes()) found.push({ date, item });
    if (back || nowMinutes() >= 1080) for (const goal of openGoals(date)) found.push({ date, goal });
  }
  return found;
}
const carryDay = () => nowMinutes() >= 1080 ? addDays(iso(), 1) : iso();

async function settleEntry({ date, item, goal }, what) {
  if (!await settleNotebook()) return false;
  const target = carryDay();
  let note = "";
  const saved = await changeSoon(data => {
    note = "";
    if (goal) {
      const rows = readGoals(data, date), index = rows.findIndex(row => sameValue(row, goal));
      if (index < 0) return;
      if (what === "done") rows[index].done = true; else rows.splice(index, 1);
      (data.goals ||= {})[date] = rows;
      if (what === "move") data.goals[target] = [...readGoals(data, target), { ...goal }];
      return;
    }
    const entry = data.items.find(other => other.id === item.id);
    if (!entry || !sameValue(entry, item)) return;
    if (what === "done") Object.assign(entry, { kind: 3, done: date });
    else if (what === "drop") moveToTrash(data, [entry.id]);
    else {
      const from = mins(entry.time), to = from + durationOf(entry), late = target === iso() && from <= nowMinutes();
      const busy = data.items.some(other => other.id !== entry.id && other.date === target && other.time && mins(other.time) < to && from < mins(other.time) + durationOf(other));
      // Without a free place it waits among the tasks.
      if (busy || late) { Object.assign(entry, { kind: 1, date: "", time: "" }); note = tr("原来的时段不行，已放进待办。"); }
      else entry.date = target;
    }
  });
  if (saved) goalDrafts.delete(date), goalDrafts.delete(target), renderedGoalsKey = null, render();
  return saved ? note || true : false;
}
function openCarryOver() {
  if (!state) return;
  const list = unfinished(), today = iso(), tomorrow = carryDay() !== today;
  const status = element("p", "", "workspace-status");
  status.setAttribute("role", "status");
  const act = async (entries, what) => {
    let note = "", failed = false;
    for (const entry of entries) { const result = await settleEntry(entry, what); if (!result) failed = true; else if (result !== true) note = result; }
    if (!libraryDialog.open) return;
    openCarryOver();
    $("libraryStatus").textContent = failed ? tr("保存失败，请重试") : note;
  };
  const rows = element("div", "", "carry-list");
  for (const entry of list) {
    const row = element("div", "", "carry-row"), actions = element("div", "", "feature-links"), title = (entry.item || entry.goal).title;
    const words = element("div");
    words.append(element("b", title), element("small", (entry.date === today ? tr("今天") : shortDate(dayStart(entry.date))) + (entry.item ? ` · ${entry.item.time}` : ` · ${tr("目标")}`)));
    actions.append(button("做完了", () => act([entry], "done"), "primary"), button(tomorrow ? "移到明天" : "移到今天", () => act([entry], "move")), button("不做了", () => act([entry], "drop")));
    for (const control of actions.children) control.setAttribute("aria-label", `${control.textContent} · ${title}`);
    row.append(words, actions);
    rows.append(row);
  }
  if (!list.length) { dialogContent("没做完的事", element("p", tr("都做完了，很好！"))); return; }
  const all = element("div", "", "feature-links");
  all.append(button(tomorrow ? "全部移到明天" : "全部移到今天", () => act(list, "move")), button("今天不再提醒", () => {
    writeWorkspacePreference("OwnNoted.carrySeen", carryDay());
    libraryDialog.close();
    render();
  }));
  dialogContent("没做完的事", element("p", tr("这些还没有打勾。选一个，或全部移过去。")), rows, all, status);
}

// The top of the Home page: today at a glance, what is left, and a hint about backups.
function workspaceToday(listed = false) {
  const cards = [billCard()].filter(Boolean), left = unfinished();
  // What is left of today only is already in the list of the day.
  if (left.length && (!listed || left.some(entry => entry.date < iso())) && workspacePreference("OwnNoted.carrySeen", "") !== carryDay()) {
    const card = element("section", "", "workspace-card today-card");
    card.append(element("h3", copyForLanguage(`还有 ${left.length} 件没做完`, `${left.length} not finished yet`, `${left.length} belum selesai`)),
      element("p", left.slice(0, 3).map(entry => (entry.item || entry.goal).title).join(" · ")), button("看一看", openCarryOver, "primary"));
    cards.push(card);
  }
  if (folderBackup) {
    const folder = folderBackup.folder(), failed = workspacePreference("OwnNoted.backupFailed", "");
    if (folder && failed || !folder && workspacePreference("OwnNoted.backupHint", "") !== "no" && state.items.length) {
      const card = element("section", "", "workspace-card today-card"), actions = element("div", "", "feature-links");
      card.append(element("h3", tr(folder ? "自动备份没有成功" : "保护你的笔记")), element("p", tr(folder ? "可能文件夹被移走了，或手机空间不够。请重新选文件夹。" : "选一个手机文件夹，每天自动存一份备份。卸载应用也不会丢失。")));
      actions.append(button("选文件夹", chooseBackupFolder, "primary"));
      if (!folder) actions.append(button("以后再说", () => { writeWorkspacePreference("OwnNoted.backupHint", "no"); render(); }));
      card.append(actions);
      cards.push(card);
    }
  }
  return cards;
}

// One alert in the morning and one in the evening for the next days, worked out from what is known now.
function dailyAlerts() {
  const alerts = [];
  for (let ahead = 0; ahead < 4; ahead++) {
    const date = addDays(iso(), ahead), goals = openGoals(date), events = state.items.filter(item => item.kind === 2 && item.date === date && item.time).sort((a, b) => a.time.localeCompare(b.time));
    const when = part => alertTime(part) && new Date(`${date}T${alertTime(part)}:00`).getTime();
    const names = [...events.map(item => `${item.time} ${item.title.slice(0, 40)}`), ...goals.map(goal => goal.title.slice(0, 40))];
    if (!names.length) continue;
    if (when("morning")) alerts.push({ id: "morning-" + date, at: when("morning"), title: copyForLanguage(`今天有 ${names.length} 件事`, `${names.length} things today`, `${names.length} perkara hari ini`), text: names.slice(0, 5).join("\n") });
    const left = [...events.filter(item => !item.repeat && item.time < alertTime("evening")).map(item => item.title), ...goals.map(goal => goal.title)];
    if (when("evening") && left.length) alerts.push({ id: "evening-" + date, at: when("evening"), open: "review", title: copyForLanguage(`今天有 ${left.length} 件还没打勾`, `${left.length} not ticked off today`, `${left.length} belum ditanda hari ini`),
      text: left.slice(0, 4).map(title => title.slice(0, 40)).join("\n") + "\n" + tr("点这里打勾，或移到明天。") });
  }
  return [...billAlerts(), ...alerts];
}
function widgetData() {
  const from = iso(), until = addDays(from, 7), entries = [];
  for (const item of state.items) if (item.kind === 2 && item.time && item.date >= from && item.date <= until) {
    entries.push({ date: item.date, time: item.time, end: hhmm(Math.min(mins(item.time) + durationOf(item), 1439)), title: item.title.slice(0, 60) });
  }
  entries.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  for (let ahead = 0; ahead <= 7; ahead++) for (const goal of openGoals(addDays(from, ahead))) entries.push({ date: addDays(from, ahead), time: "", end: "", title: goal.title.slice(0, 60) });
  return { language: appLocale(), entries: entries.slice(0, 200), empty: tr("今天没有其他安排"), more: tr("还有 %d 件"), locked: tr("已锁定，点开解锁") };
}

// Android only: a dated copy in a folder outside the app.
const folderBackup = window.ownNotedFolder || null;
let folderBackupRunning = null;
// One at a time: a second request waits for the first.
function backupToFolder(force = false) {
  const run = async () => writeFolderBackup(force);
  return folderBackupRunning = folderBackupRunning ? folderBackupRunning.then(run) : run();
}
async function writeFolderBackup(force) {
  if (!folderBackup || !state?.rev || !folderBackup.folder()) return false;
  const last = Number(workspacePreference("OwnNoted.folderBackupAt", "0")), rev = String(state.rev);
  if (!force && (workspacePreference("OwnNoted.folderBackupRev", "") === rev || iso(new Date(last)) === iso() && Date.now() - last < 3 * 3600000)) return true;
  try {
    await folderBackup.save(await workspaceSnapshot());
    writeWorkspacePreference("OwnNoted.folderBackupAt", String(Date.now()));
    writeWorkspacePreference("OwnNoted.folderBackupRev", rev);
    writeWorkspacePreference("OwnNoted.backupFailed", "");
    return true;
  } catch (error) {
    console.warn("Folder backup:", error.message);
    writeWorkspacePreference("OwnNoted.backupFailed", "yes");
    return false;
  }
}
async function chooseBackupFolder() {
  try { await folderBackup.choose(); } catch (error) { console.warn("No folder:", error.message); return false; }
  const saved = await backupToFolder(true);
  if (view === 10) render();
  if (workspaceSettings.open) renderWorkspaceSettings();
  alert(tr(saved ? "已备份。以后每天会自动存一份，保留最近 10 天。" : "备份失败，请换一个文件夹再试。"));
  return saved;
}
window.backupWhenLeaving = async () => { if (await flushNotebook()) await backupToFolder(); };
if (folderBackup) setInterval(() => backupToFolder(), 600000), setTimeout(() => backupToFolder(), 20000);

// Text, links and pictures that another app shares with OwnNoted.
async function receiveShared(words, count) {
  for (let tries = 0; !state && tries < 100; tries++) await new Promise(resolve => setTimeout(resolve, 100));
  if (!state) return;
  const pictures = [], text = document.createElement("textarea"), shown = element("div", "", "gallery");
  text.value = words.trim();
  text.rows = 5;
  text.placeholder = tr("写几个字（可以不写）");
  text.setAttribute("aria-label", tr("内容"));
  const save = async kind => {
    const lines = text.value.trim(), first = lines.split("\n")[0].slice(0, 80);
    if (!lines && !pictures.length) return;
    const item = { id: crypto.randomUUID(), kind, title: first || tr("图片笔记"), body: lines === first ? "" : lines, created: Date.now(), folder: "", date: "", time: "", done: "", photos: pictures.map(picture => picture.id), project: "" };
    if (await changeSoon(data => { data.items.unshift(item); data.uploads = { ...data.uploads, ...Object.fromEntries(pictures.map(({ id, raw }) => [id, raw])) }; })) {
      libraryDialog.close();
      if (kind === 0) goToNote(item.id); else show(2);
    } else backupStatus("保存失败，请重试");
  };
  const actions = element("div", "", "feature-links"), schedule = button("排进时间表", async () => {
    const plan = understandJarvis(text.value.trim());
    if (!["event", "events"].includes(plan.type)) return;
    const before = jarvisUndo;
    const answer = await actOnJarvis(plan);
    if (jarvisUndo === before) { backupStatus(answer); return; }
    libraryDialog.close();
    day.value = (plan.entries?.[0] || plan).date;
    show(0);
  });
  const pay = button("记账", () => { const found = readPaymentWords(text.value); if (found.length) checkStatement(found, "bank"); });
  const look = () => { pay.hidden = !readPaymentWords(text.value).length; schedule.hidden = text.value.length > 200 || !["event", "events"].includes(understandJarvis(text.value.trim()).type); };
  text.oninput = look;
  look();
  actions.append(button("存成笔记", () => save(0), "primary"), button("加入待办", () => save(1)), schedule, pay);
  for (const dialog of [...document.querySelectorAll("dialog[open]")].reverse()) if (dialog !== libraryDialog && dialog.id !== "editor") dialog.close();
  dialogContent("存到 OwnNoted", text, shown, actions);
  if (count) backupStatus("正在处理图片…");
  let failed = 0;
  for (let index = 0; index < count; index++) {
    try {
      const response = await fetch(`https://appassets.androidplatform.net/shared/${index}`);
      if (!response.ok) throw Error("missing");
      const bytes = new Uint8Array(await response.arrayBuffer());
      const type = bytes[0] === 0x89 ? "image/png" : bytes[0] === 0xff ? "image/jpeg" : "image/webp";
      const picture = await encodeNotePhoto(new File([bytes], "shared", { type }));
      const image = new Image();
      image.src = "data:image/jpeg;base64," + picture.raw;
      image.alt = tr("图片笔记");
      shown.append(image);
      pictures.push(picture);
    } catch (error) { failed++; console.warn("Shared picture:", error.message); }
  }
  if (count) $("libraryStatus").textContent = failed ? tr("有图片读不到。请用 JPEG、PNG 或 WebP。") : "";
}
