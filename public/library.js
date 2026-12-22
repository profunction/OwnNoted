const windowsDesktop = /^win/i.test(navigator.userAgentData?.platform || navigator.platform);
if (windowsDesktop) $("globalFind").querySelector("kbd").textContent = "Ctrl+K";

const libraryDialog = $("libraryDialog");
let selectedNoteFolder = "";
let reviewCardId;
let revealed = false;
const scheduler = FSRS.fsrs();

function button(text, action, className = "") {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = tr(text);
  el.className = className;
  el.onclick = action;
  return el;
}

function element(tag, text, className = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = className;
  return el;
}

function dialogContent(title, ...content) {
  $("notebookActions").open = false;
  $("libraryDialogTitle").textContent = tr(title);
  $("libraryDialogBody").replaceChildren(...content);
  $("libraryStatus").textContent = "";
  if (!libraryDialog.open) libraryDialog.showModal();
}

const folderRows = () => state.folders || [];
function folderLabel(id) {
  const names = [];
  const seen = new Set();
  while (id && !seen.has(id)) {
    seen.add(id);
    const folder = folderRows().find(entry => entry.id === id);
    if (!folder) break;
    names.unshift(folder.name);
    id = folder.parent;
  }
  return names.join(" / ");
}

function folderChoices(select, all, selected) {
  select.replaceChildren(new Option(tr(all ? "全部文件夹" : "无文件夹"), ""));
  for (const folder of folderRows()) select.add(new Option(folderLabel(folder.id), folder.id));
  select.value = selected || "";
}

function renderFolders() {
  folderChoices($("noteFolder"), true, selectedNoteFolder);
}

function inSelectedFolder(item) {
  return !selectedNoteFolder || item.folder === selectedNoteFolder;
}

$("noteFolder").onchange = event => {
  selectedNoteFolder = event.target.value;
  render();
};
$("newNoteFolder").onclick = async () => {
  const name = prompt(tr("文件夹名称"))?.trim();
  if (!name) return;
  const id = crypto.randomUUID();
  if (await change(data => (data.folders ||= []).push({
    id, name: name.slice(0, 80), parent: selectedNoteFolder,
  }))) {
    selectedNoteFolder = id;
    render();
  }
};

function goToNote(id) {
  if (libraryDialog.open) libraryDialog.close();
  selectedNoteFolder = "";
  $("query").value = "";
  notebookSelection = id;
  show(1);
}

function linkItems(item) {
  if (!item) return [];
  return state.items.filter(note => note.id !== item.id &&
    (item.links?.includes(note.id) || note.links?.includes(item.id)));
}
function renderNoteLinks(item) {
  const linked = linkItems(item);
  const tags = new Set((item ? notebookText(item).toLowerCase() : "").match(/#[\p{L}\p{N}_-]+/gu));
  const suggested = tags.size ? state.items.filter(note => note.id !== item.id &&
    !linked.includes(note) && notebookText(note).toLowerCase().match(/#[\p{L}\p{N}_-]+/gu)
      ?.some(tag => tags.has(tag))).slice(0, 3) : [];
  $("noteConnections").hidden = !linked.length && !suggested.length;
  $("noteConnections").replaceChildren(...linked.map(note =>
    button(note.title, () => goToNote(note.id))));
  if (suggested.length) $("noteConnections").append(element("small", tr("相关笔记")),
    ...suggested.map(note => button(note.title, () => goToNote(note.id))));
}
$("noteOrganize").onclick = async () => {
  if (!(await flushNotebook())) return;
  const item = state.items.find(note => note.id === notebookSelection);
  if (!item) return;
  const folder = document.createElement("select");
  folderChoices(folder, false, item.folder);
  const project = document.createElement("select");
  project.add(new Option(tr("个人笔记"), ""));
  for (const option of projects()) project.add(new Option(option.label, option.id));
  project.value = item.project || "";
  const linked = new Set(item.links || []);
  const linkList = element("div", "", "library-list");
  for (const note of state.items.filter(note => note.id !== item.id)) {
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = linked.has(note.id);
    check.onchange = () => check.checked ? linked.add(note.id) : linked.delete(note.id);
    const row = element("label", "", "library-check");
    row.append(check, document.createTextNode(note.title));
    linkList.append(row);
  }
  const save = button("保存", async () => {
    if (await change(data => Object.assign(data.items.find(n => n.id === item.id), {
      folder: folder.value, project: project.value, links: [...linked],
    }))) libraryDialog.close();
  }, "primary");
  dialogContent("整理笔记", element("p", tr("文件夹")), folder,
    element("p", tr("项目")), project, element("p", tr("关联笔记")), linkList, save);
};

$("noteMap").onclick = () => {
  const item = notebookItem(notebookSelection);
  if (!item) return;
  const map = element("div", "", "note-map");
  map.append(element("strong", item.title || tr("无标题")));
  const branches = element("ul", "");
  for (const line of (item.body || "").split("\n").map(x => x.trim()).filter(Boolean).slice(0, 24)) {
    branches.append(element("li", line.replace(/^(?:#+|[-*•])\s+/, "")));
  }
  for (const note of linkItems(item)) {
    const li = element("li", "");
    li.append(button(note.title, () => goToNote(note.id)));
    branches.append(li);
  }
  map.append(branches);
  dialogContent("思维导图", map);
};

function searchWorkspace(initial = "") {
  if (!state || (document.querySelector("dialog[open]") && !libraryDialog.open)) return;
  const query = document.createElement("input");
  query.type = "search";
  query.placeholder = tr("搜索笔记、项目、目标或复习卡");
  query.value = initial;
  query.setAttribute("aria-label", query.placeholder);
  const list = element("div", "", "library-list");
  const workspaceProjects = projects();
  const projectLabels = new Map(workspaceProjects.map(project => [project.id, project.label]));
  const rows = state.items.map(item => ({
    title: item.title,
    text: [item.body, item.memoName, item.memoText, folderLabel(item.folder), projectLabels.get(item.project)].join(" "),
    open: () => goToNote(item.id),
  }));
  for (const project of workspaceProjects) rows.push({
    title: project.label, text: "",
    open: () => { libraryDialog.close(); selectProject(project.id); show(6); },
  });
  for (const [date, goals] of Object.entries(state.goals || {})) {
    const dayGoals = typeof goals === "string" ? goals.split("\n").map(title => ({title})) : goals;
    for (const goal of dayGoals.filter(g => g.title)) rows.push({
      title: goal.title, text: date + " " + (goal.step || ""),
      open: () => { libraryDialog.close(); show(7); day.value = date; render(); },
    });
  }
  for (const card of state.cards || []) rows.push({
    title: card.question, text: card.answer,
    open: () => { libraryDialog.close(); reviewCardId = card.id; revealed = false; show(8); },
  });
  const engine = new MiniSearch({ fields: ["title", "text"], searchOptions: { boost: { title: 3 }, prefix: true, combineWith: "AND" } });
  engine.addAll(rows.map(({title, text}, id) => ({id, title, text})));
  const update = () => {
    const value = query.value.trim();
    const found = value ? workspaceMatches(rows, engine, value) : rows.slice(0, 50);
    list.replaceChildren(...found.map(row => button(row.title, row.open)));
    if (!found.length) list.append(element("p", tr("没有匹配的记录")));
  };
  query.oninput = update;
  query.onkeydown = event => {
    if (event.key === "Enter") list.querySelector("button")?.click();
  };
  dialogContent("全局搜索", query, list);
  update();
  query.focus();
}

function workspaceMatches(rows, engine, query) {
  const ranked = engine.search(query, { fuzzy: term => term.length >= 5 && /^[a-z]+$/i.test(term) ? 0.2 : false });
  const ids = new Set(ranked.slice(0, 50).map(result => result.id));
  // Preserve exact substring matches, including phrases embedded in unsegmented Chinese text.
  const terms = query.toLowerCase().split(/\s+/);
  for (let id = 0; id < rows.length && ids.size < 50; id++) {
    const row = rows[id];
    const text = (row.title + " " + row.text).toLowerCase();
    if (terms.every(term => text.includes(term))) ids.add(id);
  }
  return Array.from(ids, id => rows[id]);
}
$("globalFind").onclick = () => searchWorkspace();
document.addEventListener("keydown", event => {
  if (!(event.metaKey || event.ctrlKey)) return;
  if (event.key.toLowerCase() === "k") {
    event.preventDefault();
    if ($("workspaceSettings").open) { $("settingsSearch").focus(); return; }
    searchWorkspace();
  }
  if (event.shiftKey && event.key.toLowerCase() === "n" && location.protocol !== "ownnoted:") {
    event.preventDefault();
    openQuickCapture();
  }
});

function recordVersions(previous, next) {
  if (next.skipVersioning) { delete next.skipVersioning; return; }
  const existing = new Map(previous.items.map(item => [item.id, item]));
  const now = Date.now();
  for (const item of next.items) {
    const old = existing.get(item.id);
    if (!old || !old.title || (item.title === old.title && item.body === old.body &&
        JSON.stringify(item.richBlocks) === JSON.stringify(old.richBlocks))) continue;
    const archive = item.versions || [];
    if (archive.length && now - archive[0].saved < 60000) continue;
    item.versions = [{
      saved: now, title: old.title, body: old.body, richBlocks: old.richBlocks,
    }, ...archive].slice(0, 12);
  }
}

async function trashItem(id) {
  if (!(await flushNotebook()) || !confirm(tr("移到回收站？"))) return false;
  return change(data => {
    const item = data.items.find(note => note.id === id);
    if (!item) throw Error(tr("记录已更新，请重新打开"));
    (data.trash ||= []).unshift({ ...item, deletedAt: Date.now() });
    data.items = data.items.filter(note => note.id !== id);
  });
}

$("noteTrash").onclick = async () => {
  $("notebookActions").open = false;
  if (blankPages.has(notebookSelection) && !notebookPatches.has(notebookSelection)) {
    blankPages.delete(notebookSelection);
    render();
    return;
  }
  await trashItem(notebookSelection);
};
$("noteHistory").onclick = async () => {
  if (!(await flushNotebook())) return;
  const item = state.items.find(note => note.id === notebookSelection);
  const list = element("div", "", "library-list");
  for (const version of item?.versions || []) {
    const row = element("div", "", "library-version");
    row.append(element("strong", version.title),
      element("small", new Date(version.saved).toLocaleString(appLocale())),
      element("p", version.body),
      button("恢复这个版本", async () => {
        if (!confirm(tr("恢复这个版本？"))) return;
        if (await change(data => {
          const note = data.items.find(entry => entry.id === item.id);
          const { title, body, richBlocks } = note;
          note.versions = [{ saved: Date.now(), title, body, richBlocks }, ...note.versions].slice(0, 12);
          Object.assign(note, { title: version.title, body: version.body, richBlocks: version.richBlocks });
          data.skipVersioning = true;
        })) {
          notebookBlockKey = undefined;
          render();
          libraryDialog.close();
        }
      }));
    list.append(row);
  }
  if (!list.childElementCount) list.append(element("p", tr("暂无历史版本")));
  dialogContent("历史版本", list);
};

function showCardEditor(note, card, draftQuestion, draftAnswer, lessonId) {
  const q = document.createElement("input");
  q.placeholder = tr("问题");
  q.value = card?.question || draftQuestion || "";
  const a = document.createElement("textarea");
  a.rows = 5;
  a.placeholder = tr("答案");
  a.value = card?.answer || draftAnswer || selectedNoteText(note);
  const save = button("保存复习卡", async () => {
    const question = q.value.trim(), answer = a.value.trim();
    if (!question || !answer) {
      $("libraryStatus").textContent = tr("请填写问题和答案");
      return;
    }
    if (await change(data => {
      if (card) Object.assign(data.cards.find(entry => entry.id === card.id), { question, answer });
      else (data.cards ||= []).push({
        id: crypto.randomUUID(), noteId: note?.id || "", question, answer,
        ...(lessonId ? { lessonId } : {}),
        schedule: FSRS.createEmptyCard(),
      });
    })) libraryDialog.close();
  }, "primary");
  dialogContent(card ? "编辑复习卡" : "制作复习卡", q, a, save);
}
function selectedNoteText(note) {
  if (!note) return "";
  const text = notebookBody.dataset.noteId === note.id
    ? notebookBody.value.slice(notebookBody.selectionStart, notebookBody.selectionEnd) : "";
  return text || note.body || "";
}
$("noteLearn").onclick = async () => {
  if (await flushNotebook()) showCardEditor(notebookItem(notebookSelection));
};
const dueCards = () => (state.cards || []).filter(card =>
  new Date(card.schedule.due).getTime() <= Date.now()).sort((a, b) =>
    new Date(a.schedule.due) - new Date(b.schedule.due));

function renderLearning() {
  renderDailyStudy();
  renderLearningShelf();
  const due = dueCards();
  const cards = state.cards || [];
  const card = cards.find(entry => entry.id === reviewCardId) || due[0];
  const layout = element("div", "", "library-grid");
  const review = element("article", "", "library-panel");
  review.id = "learningReview";
  review.append(element("h2", tr("今日复习") + " · " + due.length),
    button("制作复习卡", () => showCardEditor(), "primary"));
  if (card) {
    review.append(element("h3", card.question));
    if (revealed) {
      review.append(element("p", card.answer, "library-answer"));
      const expectedReps = card.schedule.reps;
      const schedule = scheduler.repeat(card.schedule, new Date());
      const grades = element("div", "", "feature-links");
      for (const [rating, label] of [[1, "重来"], [2, "困难"], [3, "记得"], [4, "简单"]]) {
        grades.append(button(label, async () => {
          const result = schedule[rating].card;
          revealed = false;
          reviewCardId = undefined;
          if (!(await change(data => {
            const current = data.cards.find(entry => entry.id === card.id);
            if (current.schedule.reps !== expectedReps) throw Error(tr("记录已更新，请重新打开"));
            Object.assign(current, { schedule: result });
            (data.studyLog ||= []).push({ day: iso(), rating, id: card.id });
          }))) render();
        }));
      }
      review.append(grades);
    } else review.append(button("显示答案", () => { revealed = true; render(); }));
    if (state.items.some(note => note.id === card.noteId)) {
      review.append(button("打开原笔记", () => goToNote(card.noteId)));
    }
  } else review.append(element("p", tr("目前没有到期的复习卡")));
  const catalog = element("article", "", "library-panel");
  catalog.append(element("h2", tr("复习卡") + " · " + cards.length));
  const list = element("div", "", "library-list");
  for (const entry of cards) {
    const row = element("div", "", "row");
    row.append(button(entry.question, () => { reviewCardId = entry.id; revealed = false; render(); }),
      button("编辑", () => showCardEditor(null, entry)));
    list.append(row);
  }
  catalog.append(list);
  if (cards.length) catalog.append(button("导出到 Anki", () => {
    const rows = cards.map(card => [card.question, card.answer].map(field =>
      field.replace(/\t/g, " ").replace(/\r?\n/g, " ⏎ ")).join("\t"));
    const url = URL.createObjectURL(new Blob([rows.join("\n") + "\n"], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "OwnNoted-Anki.tsv";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }));
  layout.append(review, catalog);
  $("content").append(layout);
}

function renderHabits() {
  const panel = element("article", "", "library-panel");
  panel.append(element("h2", tr("习惯")));
  for (const habit of state.habits || []) {
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = Boolean(habit.days?.[day.value]);
    check.onchange = async () => {
      const date = day.value;
      if (!(await change(data => {
        const target = data.habits.find(entry => entry.id === habit.id);
        if (check.checked) (target.days ||= {})[date] = true;
        else delete target.days?.[date];
      }))) render();
    };
    const label = element("label", "", "library-check");
    label.append(check, document.createTextNode(habit.name));
    panel.append(label);
  }
  panel.append(button("添加习惯", async () => {
    const name = prompt(tr("习惯名称"))?.trim();
    if (name) await change(data => (data.habits ||= []).push({
      id: crypto.randomUUID(), name: name.slice(0, 80), days: {},
    }));
  }));
  $("content").prepend(panel);
}

function renderStudyStats() {
  const panel = element("article", "", "library-panel");
  panel.append(element("h2", tr("近七天学习")));
  const graph = element("div", "", "study-chart");
  const recent = [];
  for (let index = 6; index >= 0; index--) {
    const date = dayStart(day.value);
    date.setDate(date.getDate() - index);
    const key = iso(date);
    const log = (state.studyLog || []).filter(entry => entry.day === key);
    recent.push({ date, total: log.length, recalled: log.filter(entry => entry.rating >= 3).length });
  }
  const max = Math.max(1, ...recent.map(row => row.total));
  for (const row of recent) {
    const col = element("div", "", "study-column");
    const meter = document.createElement("meter");
    meter.max = max;
    meter.value = row.total;
    meter.title = tr("复习次数") + " " + row.total;
    col.append(element("span", String(row.total)), meter,
      element("small", new Intl.DateTimeFormat(appLocale(), { weekday: "short" }).format(row.date)));
    graph.append(col);
  }
  const totals = recent.reduce(([count, remembered], r) => [count + r.total, remembered + r.recalled], [0, 0]);
  panel.append(graph, element("p", totals[0]
    ? tr("记得或简单") + " · " + Math.round(totals[1] / totals[0] * 100) + "%"
    : tr("还没有复习记录")));
  $("content").prepend(panel);
}

function renderLibrary() {
  const links = $("featureLinks");
  for (const control of links.children) {
    const section = Number(control.dataset.view);
    control.hidden = section === 9 ? ![7,9].includes(view) :
      section === 2 ? ![7,2].includes(view) :
      section === 4 ? location.protocol === "file:" || ![1,4,5,6,8].includes(view) :
      ![1,4,5,6].includes(view);
  }
  links.hidden = ![...links.children].some(control => !control.hidden);
  if (view === 7) {
    renderHabits();
    const count = dueCards().length;
    if (count) $("content").prepend(button(tr("今日复习") + " · " + count, () => show(8)));
  }
  if (view === 4) renderLocalAssistant();
  if (view === 5) $("content").prepend(button("手绘白板", openDrawing));
  if (view === 8) renderLearning();
  if (view === 3) renderStudyStats();
  if (view === 0 && dueCards().length) {
    $("content").prepend(button(tr("今日复习") + " · " + dueCards().length, () => show(8)));
  }
  $("floatSticky").hidden = location.protocol !== "ownnoted:";
  const pinned = new URLSearchParams(location.search).get("sticky");
  if (pinned) renderFloatingSticky(pinned);
}

function openQuickCapture() {
  if (!state || (document.querySelector("dialog[open]") && !libraryDialog.open)) return;
  if (libraryDialog.open) libraryDialog.close();
  edit(null, 0);
  $("body").placeholder = tr("粘贴截图，或输入文字和网址");
  $("body").focus();
}
$("floatSticky").onclick = () => fetch("/api/float", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ id: notebookSelection }),
});
function renderFloatingSticky(id) {
  document.body.classList.add("floating-sticky");
  let panel = $("floatingNote");
  if (!panel) {
    panel = element("article", "", "library-panel");
    panel.id = "floatingNote";
    const name = document.createElement("input");
    name.placeholder = tr("输入名字");
    const text = document.createElement("textarea");
    text.placeholder = tr("先记一句…");
    panel.append(name, text);
    document.body.append(panel);
    name.oninput = () => queueNotebookSave(id, { memoName: name.value, memoOpen: true });
    text.oninput = () => queueNotebookSave(id, { memoText: text.value, memoOpen: true });
  }
  const item = notebookItem(id);
  if (!item) {
    panel.replaceChildren(element("p", tr("记录已移到回收站")));
    return;
  }
  if (panel.children.length !== 2) { panel.remove(); renderFloatingSticky(id); return; }
  const [name, text] = panel.children;
  if (document.activeElement !== name) name.value = item.memoName || "";
  if (document.activeElement !== text) text.value = item.memoText || "";
}

if (new URLSearchParams(location.search).has("capture")) {
  const waitForCapture = setInterval(() => {
    if (!state) return;
    clearInterval(waitForCapture);
    openQuickCapture();
  }, 100);
}


const aiFormState = { noteId: undefined, question: "", answer: "", busy: false };
function renderLocalAssistant() {
  const panel = element("article", "", "library-panel assistant-panel");
  const note = document.createElement("select");
  note.setAttribute("aria-label", tr("关联笔记"));
  note.add(new Option(tr("不附带笔记"), ""));
  for (const item of state.items) note.add(new Option(item.title, item.id));
  note.value = aiFormState.noteId ?? notebookSelection ?? "";
  note.onchange = () => { aiFormState.noteId = note.value; };
  const promptBox = document.createElement("textarea");
  promptBox.rows = 4;
  promptBox.placeholder = tr("输入你想问的问题");
  promptBox.value = aiFormState.question;
  promptBox.oninput = () => { aiFormState.question = promptBox.value; };
  const actions = element("div", "", "feature-links");
  for (const [label, en, zh, ms] of [
    ["总结", "Summarize the key ideas of the note.", "概括这篇笔记的重点。", "Ringkaskan isi penting nota."],
    ["解释", "Explain the note with a concrete example.", "用一个具体例子解释这篇笔记。", "Terangkan nota dengan contoh."],
    ["翻译", "Translate this note to English.", "把这篇笔记翻译成中文。", "Terjemahkan nota ini ke Bahasa Melayu."],
    ["出一道题", "Write one recall question and its answer as JSON with question and answer keys.", "根据笔记出一道复习题，返回 JSON，包含 question 和 answer。", "Cipta satu soalan ingatan sebagai JSON dengan question dan answer."],
  ]) actions.append(button(label, () => {
    promptBox.value = aiFormState.question = copyForLanguage(zh, en, ms);
    promptBox.focus();
  }));
  const run = button(aiFormState.busy ? "正在整理…" : "提问", async () => {
    if (aiFormState.busy || !promptBox.value.trim()) return;
    aiFormState.busy = true;
    aiFormState.noteId = note.value;
    aiFormState.answer = "";
    const request = { question: promptBox.value, noteId: note.value };
    render();
    try {
      const response = await fetch("/api/ask", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const result = await response.json();
      aiFormState.answer = result.answer || result.error || tr("请检查本地模型服务");
    } catch { aiFormState.answer = tr("请检查本地模型服务"); }
    aiFormState.busy = false;
    render();
  }, "primary");
  run.disabled = aiFormState.busy;
  panel.append(note, actions, promptBox, run);
  if (aiFormState.answer) {
    panel.append(element("p", aiFormState.answer, "library-answer"));
    try {
      const card = JSON.parse(aiFormState.answer.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""));
      if (typeof card.question === "string" && typeof card.answer === "string") {
        panel.append(button("制作复习卡", () =>
          showCardEditor(state.items.find(item => item.id === aiFormState.noteId), null, card.question, card.answer)));
      }
    } catch {}
  }
  $("content").append(panel);
}
