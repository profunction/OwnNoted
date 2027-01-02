// Every feature is a page of its own: one name, one colour, one line that says what it is for, and only its own buttons.
const featureCount = kind => state.items.filter(item => item.kind === kind).length;
const featurePages = {
  board: ["任务看板", "list-checks", "把要做的事，从待办移到完成", () => `${featureCount(1)} ${tr("待办")} · ${featureCount(3)} ${tr("已完成")}`],
  review: ["每日回顾", "history", "看看今天做到了什么"],
  sketch: ["白板", "sticky-note", "把想法贴出来，再慢慢排", () => `${featureCount(0)} ${tr("笔记")}`],
  projects: ["项目", "folder", "每个项目的进展，分开记", () => `${projects().length} ${tr("项目")}`],
  study: ["课程复习", "graduation-cap", "每天一点点，记得更牢", () => `${dueCards().length} ${tr("今日复习")}`],
  advice: ["AI 目标建议", "target", "先做哪一件，让 AI 帮你排"],
  books: ["书架", "book-open", "每天读一点", () => `${bookshelfBooks.length + moreBooks.length} ${tr("本书")}`],
  chat: ["问我的笔记", "message-square", "从你自己的笔记里找答案"],
  meetings: ["会议", "users", "录下来，最后帮你总结"],
  resources: ["模板", "library", "选一个，马上开始写"],
  databases: ["数据库", "database", "把资料排成表格", () => `${(state.databases || []).length} ${tr("数据库")}`],
  focus: ["专注时钟", "timer", "一次只做一件事"],
  backup: ["备份与恢复", "archive", "把笔记存一份在别处"],
};
let featureAlone = "";
const featureNow = () => featureAlone || (view === 10 ? (workspaceMode === "home" ? "" : workspaceMode) : { 2: "board", 3: "review", 5: "sketch", 6: "projects", 8: "study", 9: "advice", 11: "books" }[view] || "");
const featureTop = element("div", "", "feature-top");
featureTop.hidden = true;
document.querySelector("main").prepend(featureTop);

function drawFeature() {
  const id = featureNow(), page = featurePages[id];
  document.body.classList.toggle("feature-page", Boolean(page));
  document.body.dataset.feature = id;
  featureTop.hidden = !page;
  if (!page) return featureTop.replaceChildren();
  const [name, icon, purpose, count] = page, words = element("div"), home = button("", () => openWorkspaceMode("home"), "feature-home");
  home.append(workspaceIcon("house"));
  home.setAttribute("aria-label", tr("回首页"));
  const mark = element("span", "", "feature-mark");
  mark.append(workspaceIcon(icon));
  const facts = count?.();
  words.append(element("b", tr(name)), element("span", tr(purpose)));
  featureTop.replaceChildren(home, mark, words, ...(facts ? [element("em", facts)] : []));
  if (id === "focus") $("plannerAside").hidden = false;
}
const renderPage = render;
render = function () { renderPage(); drawFeature(); };
const showPage = show;
show = function (next) {
  featureAlone = "";
  // The old page of the assistant is empty: its questions are asked in the conversation.
  if (next === 4) { openNoteAssistant(view === 1 ? notebookSelection : ""); return; }
  showPage(next);
  scrollTo(0, 0);
};
// The clock and the backup live on other pages of a computer; on a phone each gets the whole screen.
function openFeatureAlone(id) {
  workspaceMode = "home";
  show(10);
  featureAlone = id;
  if (id === "backup") $("offlineBackup").open = true;
  render();
}
// Windows that are features themselves fill the phone in their own colour.
const featureWindows = { 统计图表: "charts", 设备同步: "sync", 想点子: "ideas", 账号: "account", "确认 email": "account", 重新设定密码: "account" };
const openContent = dialogContent;
dialogContent = function (title, ...content) {
  libraryDialog.dataset.feature = featureWindows[title] || "";
  openContent(title, ...content);
};
