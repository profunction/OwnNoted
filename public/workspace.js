const workspaceSettings = $("workspaceSettings");
const settingsSearch = $("settingsSearch");
const settingsStatus = $("settingsStatus");
const onboardThemes = new Set(["light", "dark", "system"]);
const systemAppearance = matchMedia("(prefers-color-scheme: dark)");
let settingsCategory = "general";
let workspaceMode = "home";
let resourceCategory = "discover";
let workspaceDraft = "";
let assistantNoteId = "";
let assistantChatId;
let assistantBusy = false;
let assistantStatus = "";
const workspaceQuestionLimit = 5500;

const isDesktopWorkspace = () => location.protocol === "ownnoted:";

function workspacePreference(key, fallback) {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}

function writeWorkspacePreference(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}

function currentAppearance() {
  const stored = workspacePreference("OwnNoted.theme", "light");
  return onboardThemes.has(stored) ? stored : "light";
}

function applyAppearance() {
  const current = currentAppearance();
  document.documentElement.classList.toggle("dark-theme",
    current === "dark" || (current === "system" && systemAppearance.matches));
}

systemAppearance.addEventListener("change", applyAppearance);
applyAppearance();

function showWorkspaceCalendar() {
  layout = "month";
  show(0);
}

function showWorkspaceDay(date) {
  view = 0;
  goDay(dayStart(date));
}

function openDayTemplates() {
  show(7);
  $("dayTemplates").click();
}

function openLearningTools() {
  learningShelfOpen = true;
  show(8);
}

async function createWorkspaceMeeting(status) {
  if (!(await openNoteTemplate(noteTemplates.find(template => template.id === "meeting")))) {
    status.textContent = tr("保存失败，请重试");
  }
}

function settingsChoice(title, options, value, choose) {
  const control = document.createElement("select");
  control.setAttribute("aria-label", tr(title));
  for (const [id, label] of options) control.add(new Option(tr(label), id));
  control.value = value;
  control.onchange = () => choose(control.value);
  return control;
}

function leaveSettings(action) {
  workspaceSettings.close();
  action();
}

function saveSetting(key, value) {
  const ok = writeWorkspacePreference(key, value);
  settingsStatus.textContent = tr(ok ? "已保存" : "保存失败，请重试");
  return ok;
}

function settingsGroups() {
  return [
    { id: "general", label: "常规", rows: [
      ["打开应用时", "在这台设备选择启动页。", () => settingsChoice("打开应用时", startupPages,
        getStartupPage(), value => saveSetting("OwnNoted.startPage", value))],
      ["使用教学", "一分钟看完主要的按钮。", () => button("开始教学", () => leaveSettings(startTour))],
      ["外观", "", () => settingsChoice("外观", [["light", "浅色"], ["dark", "深色"], ["system", "跟随系统"]],
        currentAppearance(), value => { if (saveSetting("OwnNoted.theme", value)) applyAppearance(); })],
      ["界面语言", "", () => settingsChoice("界面语言", [["en", "English"], ["zh-CN", "简体中文"], ["ms", "Bahasa Melayu"]],
        appLanguage, value => {
          languageChoice.value = value;
          languageChoice.onchange();
          settingsSearch.value = "";
          renderWorkspaceSettings();
        })],
      ...(window.ownNotedLock ? [["应用锁", "打开应用时要用指纹或手机密码。离开超过一分钟会再锁上。", () => {
        const on = ownNotedLock.on();
        return button(on ? "关掉应用锁" : "打开应用锁", async () => {
          let message = "已保存";
          try { await ownNotedLock.set(!on); } catch (error) { message = error.message === "none" ? "请先在手机设置里设好锁屏密码或指纹。" : "没有验证成功，设置没有改。"; }
          renderWorkspaceSettings();
          settingsStatus.textContent = tr(message);
        });
      }], ["桌面小组件", "不用打开应用，就看到今天的安排。", () => button("放到桌面", () => {
        if (!ownNotedPinWidget()) settingsStatus.textContent = tr("请长按手机桌面，选「小组件」，再找 OwnNoted。");
      })]] : []),
    ] },
    { id: "notes", label: "笔记", rows: [
      ["翻页方向", "", () => settingsChoice("翻页方向", [["horizontal", "左右翻页"], ["vertical", "上下翻页"]],
        direction.value, value => { direction.value = value; direction.onchange(); updateBookCounter(); })],
      ["笔记选择", "预览版式后新建笔记。", () => button("打开模板库", () => leaveSettings(() => openWorkspaceMode("resources", "templates")))],
      ["快速记录", "", () => button("快速记录", () => leaveSettings(openQuickCapture))],
      ["统计图表", "完成的事、专注时间和习惯。", () => button("打开图表", () => leaveSettings(openCharts))],
      ["会议记录", "整理决定、负责人和截止时间。", () => button("打开会议", () => leaveSettings(() => openWorkspaceMode("meetings")))],
    ] },
    { id: "planning", label: "学习与时间表", rows: [
      ["时间表", "打开月历，点日期进入当天。", () => button("打开月历", () => leaveSettings(showWorkspaceCalendar))],
      ["记账", "对语音助手说「午餐 12 块」就能记下。", () => button("打开记账", () => leaveSettings(openExpenses))],
      ["没做完的事", "打勾，或移到明天。", () => button("看一看", () => leaveSettings(openCarryOver))],
      ...(window.ownNotedReminders ? [["早上提醒", "告诉你今天有什么。"], ["晚上提醒", "告诉你还有什么没做完。"]].map(([title, detail], index) => {
        const part = ["morning", "evening"][index];
        return [title, detail, () => settingsChoice(title, alertChoices[part].map(time => [time, time || "关掉"]), alertTime(part), value => { if (saveSetting("OwnNoted.alert." + part, value)) render(); })];
      }) : []),
      ["书架", "阅读公版书籍或查工作类型。", () => button("打开书架", () => leaveSettings(() => show(11)))],
      ["时间模板", "", () => button("选用时间模板", () => leaveSettings(openDayTemplates))],
    ] },
    { id: "storage", label: "导入与备份", rows: [
      ["Markdown", "从文本文件新建可编辑的笔记。", () => markdownTemplateImport(settingsStatus, () => workspaceSettings.close())],
      ["Word、PDF 和文字文件", "读成可以编辑的笔记。图片不会带进来。", () => button("选文件", () => chooseFile(".docx,.pdf,.txt,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf,text/plain", file => importDocument(file, settingsStatus)))],
      ...(folderBackup ? [["自动备份到文件夹", folderBackup.folder() ? `${tr("现在的文件夹：")}${folderBackup.folder()}` : "每天存一份到手机文件夹，保留最近 10 天。文件没有加密。", () => {
        const controls = element("div", "", "feature-links");
        controls.append(button(folderBackup.folder() ? "换文件夹" : "选文件夹", chooseBackupFolder));
        if (folderBackup.folder()) controls.append(button("现在备份", async () => { settingsStatus.textContent = tr(await backupToFolder(true) ? "备份好了" : "备份失败，请换一个文件夹再试。"); }),
          button("停止", () => { folderBackup.forget(); renderWorkspaceSettings(); }));
        return controls;
      }]] : []),
      ["Google 或其他日历", "选日历导出的 .ics 或 .zip，先看再加入时间表。", () => button("导入日历", () => leaveSettings(importCalendar))],
      ["备份与回收站", "导出或恢复工作区，找回删除的记录。", () => button("备份与回收站", () => leaveSettings(manageWorkspaceData))],
    ] },
    { id: "connections", label: "连接", rows: [
      ["账号", "登录后，用 Plus 把资料存在云端，在哪里都看得到。", () => button("账号", () => leaveSettings(() => openAccount()))],
      ["设备同步", "手机和电脑直接连接，自动保持一样。", () => button("设备同步", () => leaveSettings(openPeerSync))],
      ["同步工作区", isDesktopWorkspace() ? "通过同步文件夹交换工作区副本。" : "用工作区备份在设备之间传递记录。",
        () => button(isDesktopWorkspace() ? "管理同步文件夹" : "备份与回收站", () => leaveSettings(manageWorkspaceData))],
      ["本机 AI", "桌面版用 Ollama 在本机处理你选择的笔记。", () => offlineAI()
        ? button("打开对话", () => leaveSettings(() => openWorkspaceMode("chat"))) : aiConnectionControls()],
      ["开源项目", "GitHub 学习工具、教程和练习文件。", () => button("打开图文书架", () => leaveSettings(openLearningTools))],
    ] },
  ];
}

function renderWorkspaceSettings(focusCategory = false) {
  const groups = settingsGroups();
  const terms = settingsSearch.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const categories = $("settingsCategories");
  categories.replaceChildren(...groups.map(group => {
    const control = button(group.label, () => {
      settingsCategory = group.id;
      settingsSearch.value = "";
      settingsStatus.textContent = "";
      renderWorkspaceSettings(true);
    });
    control.setAttribute("aria-pressed", String(!terms.length && settingsCategory === group.id));
    return control;
  }));
  if (focusCategory) categories.querySelector('[aria-pressed="true"]')?.focus();
  const content = $("settingsContent");
  const results = [];
  for (const group of groups) {
    if (!terms.length && group.id !== settingsCategory) continue;
    const rows = group.rows.filter(([title, detail]) => {
      const data = [group.label, title, detail, tr(group.label), tr(title), tr(detail)].join(" ").toLowerCase();
      return terms.every(term => data.includes(term));
    });
    if (!rows.length) continue;
    const section = element("section", "", "settings-group");
    section.append(element("h3", tr(group.label)));
    for (const [title, detail, control] of rows) {
      const row = element("div", "", "settings-row");
      const copy = element("div");
      copy.append(element("b", tr(title)));
      if (detail) copy.append(element("p", tr(detail)));
      row.append(copy, control());
      section.append(row);
    }
    results.push(section);
  }
  content.replaceChildren(...(results.length ? results : [element("p", tr("没有匹配的设置"))]));
}

function openWorkspaceSettings(section = "general") {
  if (!state || workspaceSettings.open) return;
  settingsCategory = section;
  settingsSearch.value = "";
  settingsStatus.textContent = "";
  renderWorkspaceSettings();
  workspaceSettings.showModal();
}

settingsSearch.oninput = () => {
  settingsStatus.textContent = "";
  renderWorkspaceSettings();
};
$("librarySettings").onclick = () => openWorkspaceSettings();

function workspaceIcon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  for (const [key, value] of Object.entries({
    viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round",
    "aria-hidden": "true", focusable: "false", class: "workspace-icon",
  })) svg.setAttribute(key, value);
  for (const [tag, attrs] of workspaceIcons[name]) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    svg.append(node);
  }
  return svg;
}

function workspaceButton(label, action, icon, className = "") {
  const control = button(label, action, "workspace-control " + className);
  control.prepend(workspaceIcon(icon));
  return control;
}

document.querySelector('nav [data-view="10"]').prepend(workspaceIcon("house"));

function openWorkspaceMode(mode, category) {
  workspaceMode = mode;
  if (category) resourceCategory = category;
  show(10);
}

function workspaceStatus() {
  const status = element("p", "", "workspace-status");
  status.setAttribute("role", "status");
  return status;
}

function workspaceSidebar() {
  const sidebar = element("section", "", "workspace-sidebar");
  sidebar.setAttribute("aria-label", tr("工作区导航"));
  const find = workspaceButton("全局搜索", () => searchWorkspace(), "search", "workspace-find");
  sidebar.append(find);
  const views = element("div", "", "workspace-views");
  for (const [mode, label, icon] of [
    ["home", "总览", "house"], ["chat", "对话", "message-square"],
    ["meetings", "会议", "video"], ["resources", "资源库", "library"],
    ["databases", "数据库", "list-checks"],
  ]) {
    const control = workspaceButton(label, () => openWorkspaceMode(mode), icon);
    control.setAttribute("aria-pressed", String(mode === workspaceMode));
    views.append(control);
  }
  sidebar.append(views);
  if (workspaceMode === "chat") {
    const history = element("div", "", "workspace-nav-list");
    const newChat = button("新对话", () => startAssistantChat(), "primary");
    newChat.disabled = assistantBusy;
    history.append(newChat);
    for (const chat of state.assistantChats || []) {
      const control = button(chat.title, () => {
        assistantChatId = chat.id;
        assistantNoteId = chat.turns.at(-1)?.noteId || "";
        assistantStatus = "";
        workspaceDraft = "";
        render();
      });
      control.disabled = assistantBusy;
      if (chat.id === assistantChatId) control.setAttribute("aria-current", "true");
      const line = element("div", "", "chat-line"), remove = button("删除", () => {
        if (chat.id === assistantChatId) assistantChatId = "";
        removeFrom("assistantChats", chat.id, chat.title);
      });
      remove.disabled = assistantBusy;
      remove.setAttribute("aria-label", `${tr("删除")} · ${chat.title}`);
      line.append(control, remove);
      history.append(line);
    }
    sidebar.append(history);
  }
  const shortcuts = element("div", "", "workspace-nav-list");
  shortcuts.append(
    workspaceButton("时间表", showWorkspaceCalendar, "calendar-days"),
    workspaceButton("书架", () => show(11), "book-open"),
    workspaceButton("笔记", () => show(1), "notebook-pen"),
    workspaceButton("任务看板", () => show(2), "list-checks"),
    workspaceButton("目标与习惯", () => { day.value = iso(); show(7); }, "target"),
    workspaceButton("设置", () => openWorkspaceSettings(), "settings"),
  );
  sidebar.append(shortcuts);
  return sidebar;
}

function workspaceAgenda() {
  const panel = element("section", "", "workspace-card");
  panel.append(element("h3", tr("接下来的日程")));
  const now = iso() + "T" + hhmm(nowMinutes());
  const events = state.items.filter(item => item.date && item.time &&
    item.date + "T" + hhmm(mins(item.time) + durationOf(item)) >= now && item.kind !== 3)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 5);
  const list = element("div", "", "workspace-entry-list");
  for (const item of events) {
    const control = button("", () => showWorkspaceDay(item.date), "workspace-entry");
    control.append(element("b", item.title), element("small", shortDate(dayStart(item.date)) + " · " + item.time + (item.place ? ` · 📍 ${item.place.name}` : "")));
    list.append(control);
  }
  if (!events.length) list.append(element("p", tr("暂无接下来的安排")));
  panel.append(list, workspaceButton("打开月历", showWorkspaceCalendar, "calendar-days"));
  return panel;
}

function workspaceBooks() {
  const panel = element("section", "", "workspace-card workspace-learning");
  const list = element("div", "", "workspace-entry-list");
  for (const book of bookshelfBooks.filter(book => book.lang === (appLanguage === "zh-CN" ? "zh" : "en")).slice(0, 3)) {
    list.append(workspaceButton(appLanguage === "zh-CN" ? book.zh : book.title, () => openShelfBook(book), "book-open"));
  }
  panel.append(element("h3", tr("公版书籍")), list, workspaceButton("打开书架", () => show(11), "arrow-right"));
  return panel;
}

// The three languages, one tap away on the home page. Each is written in its own language.
function homeLanguages() {
  const row = element("div", "", "home-languages");
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", tr("界面语言"));
  for (const [code, name] of [["en", "English"], ["zh-CN", "中文"], ["ms", "Melayu"]]) {
    const choice = button(name, () => {
      if (appLanguage === code) return;
      languageChoice.value = code;
      languageChoice.onchange();
      document.querySelector(".home-languages [aria-pressed=true]")?.focus();
    });
    choice.lang = code;
    choice.setAttribute("aria-pressed", appLanguage === code);
    row.append(choice);
  }
  return row;
}

function workspaceOverview(main, status) {
  main.append(homeLanguages());
  if (matchMedia("(max-width: 680px)").matches) {
    const features = element("section", "", "home-features");
    features.setAttribute("aria-label", tr("全部功能"));
    features.append(...phoneMenuTiles());
    main.append(features, ...workspaceToday(), workspaceAgenda(), workspaceBooks());
    return;
  }
  const intro = element("section", "", "workspace-intro");
  const date = new Intl.DateTimeFormat(appLocale(), { dateStyle: "full" }).format(new Date());
  const form = element("form", "", "workspace-composer");
  const prompt = document.createElement("input");
  prompt.type = "search";
  prompt.placeholder = tr("搜笔记，或想一个问题");
  prompt.setAttribute("aria-label", prompt.placeholder);
  form.onsubmit = event => { event.preventDefault(); searchWorkspace(prompt.value); };
  const actions = element("div", "", "workspace-actions");
  const search = workspaceButton("搜索工作区", null, "search", "primary");
  search.type = "submit";
  actions.append(search, workspaceButton("打开对话", () => {
    const question = prompt.value.trim();
    if (question) startAssistantChat("", question);
    else openWorkspaceMode("chat");
  }, "message-square"));
  form.append(prompt, actions);
  intro.append(element("p", date, "workspace-date"), element("h2", tr("我的工作台")), form);
  main.append(intro, ...workspaceToday());
  const cards = element("div", "", "workspace-grid");
  const quick = element("section", "", "workspace-card");
  quick.append(element("h3", tr("常用操作")));
  const quickActions = element("div", "", "workspace-nav-list");
  quickActions.append(workspaceButton("快速记录", openQuickCapture, "notebook-pen"),
    workspaceButton("新建会议记录", () => createWorkspaceMeeting(status), "video"),
    workspaceButton("打开模板库", () => openWorkspaceMode("resources", "templates"), "library"));
  quick.append(quickActions);
  cards.append(quick, workspaceAgenda());
  main.append(cards, workspaceBooks());
}

function workspaceMeetings(main, status) {
  const panel = element("section", "", "workspace-card");
  panel.append(element("h2", tr("会议记录")),
    button("新建会议记录", () => createWorkspaceMeeting(status), "primary"));
  const meetings = state.items.filter(note => note.templateId === "meeting");
  const list = element("div", "", "workspace-entry-list");
  for (const note of meetings) {
    const control = button("", () => goToNote(note.id), "workspace-entry");
    control.append(element("b", note.title), element("small", shortDate(new Date(note.created))));
    list.append(control);
  }
  if (!meetings.length) list.append(element("p", tr("暂无会议记录")));
  panel.append(list);
  main.append(panel, workspaceAgenda());
}

function guideForQuestion(question) {
  if (question.includes("\n")) return null;
  if (/模板|templates?|templat/i.test(question)) return {
    action: "templates",
    answer: tr("在资源库可以按名称找模板、预览样式，再点卡片创建笔记。"),
  };
  if (/安排今天|排时间|plan today|jadual hari ini/i.test(question)) return {
    action: "planning",
    answer: tr("打开当天目标，写下优先事项，再给它安排开始和结束时间。"),
  };
  return null;
}

function startAssistantChat(noteId = "", question = "") {
  if (assistantBusy || !state) return;
  proposedWorkspaceAction = null;
  assistantChatId = "";
  workspaceDraft = question.slice(0, workspaceQuestionLimit);
  assistantNoteId = state.items.some(item => item.id === noteId) ? noteId : "";
  assistantStatus = "";
  if (libraryDialog.open) libraryDialog.close();
  openWorkspaceMode("chat");
  $("workspacePrompt")?.focus();
}

async function openNoteAssistant(noteId) {
  if (view === 1 && !(await flushNotebook())) return;
  startAssistantChat(noteId);
}

function workspaceModelQuestion(question, chat, noteId) {
  const previous = (chat?.turns || []).slice(-2)
    .filter(turn => !turn.action && (turn.noteId || "") === noteId)
    .map(turn => turn.question + "\n" + turn.answer).join("\n").slice(-650);
  return previous ? previous + "\n\n" + question : question;
}

function workspaceWebPrompt(question, noteId, chat) {
  const input = workspaceModelQuestion(question, chat, noteId);
  const note = state.items.find(item => item.id === noteId);
  const reference = note ? "\n\n" + tr("关联笔记") + "\n" + note.title + "\n" + note.body : "";
  previewAIPrompt(input + reference.slice(0, Math.min(6000, 8000 - input.length)));
}

async function sendWorkspaceQuestion(question, noteId) {
  if (assistantBusy || !question) return;
  const input = question.slice(0, workspaceQuestionLimit);
  const existing = (state.assistantChats || []).find(chat => chat.id === assistantChatId);
  const id = existing?.id || crypto.randomUUID();
  const turn = { question: input, noteId, ...(!noteId && guideForQuestion(input)) };
  assistantBusy = true;
  assistantStatus = "";
  render();
  if (!turn.answer && offlineAI()) {
    turn.action = "web";
    turn.answer = tr("先预览问题和资料，再复制到网页 AI。");
  } else if (!turn.answer) {
    try {
      turn.answer = (await askLocalAI(workspaceModelQuestion(input, existing, noteId), noteId)).slice(0, 12000);
    } catch (error) {
      assistantStatus = error instanceof TypeError ? tr("请检查本地模型服务") : error.message;
      assistantBusy = false;
      render();
      return;
    }
  }
  assistantChatId = id;
  const saved = await change(data => {
    const chats = (data.assistantChats ||= []);
    const index = chats.findIndex(chat => chat.id === id);
    const chat = index < 0 ? {id, title: input.slice(0, 52), turns: []} : chats.splice(index, 1)[0];
    chat.turns.push(turn);
    chats.unshift(chat);
  });
  assistantBusy = false;
  if (saved) workspaceDraft = "";
  else {
    assistantChatId = existing?.id || "";
    assistantStatus = tr("保存失败，请重试");
  }
  render();
}

function workspaceChat(main, status) {
  const chat = (state.assistantChats || []).find(chat => chat.id === assistantChatId);
  main.append(element("h2", chat?.title || tr("对话")));
  const transcript = element("div", "", "workspace-transcript");
  transcript.setAttribute("aria-label", tr("对话记录"));
  for (const turn of chat?.turns || []) {
    const question = element("section", "", "workspace-question");
    question.append(element("b", tr("你")), element("p", turn.question));
    const answer = element("section", "", "workspace-answer");
    answer.append(element("b", tr(turn.action ? "工作区向导" : "本机 AI")), element("p", turn.answer));
    if (turn.action === "templates") {
      answer.append(button("打开模板库", () => openWorkspaceMode("resources", "templates")),
        button("选用时间模板", openDayTemplates));
    }
    if (turn.action === "planning") answer.append(button("当天目标", () => { day.value = iso(); show(7); }));
    if (turn.action === "web") answer.append(button("查看提示词和资料", () => workspaceWebPrompt(turn.question, turn.noteId)));
    if (!turn.action) {
      answer.append(button("把回答存为笔记", () => saveAIResult(
        tr("本机 AI") + " · " + turn.question.slice(0, 45), turn.answer, status)));
      const card = suggestedAICard(turn.answer);
      if (card) answer.append(button("制作复习卡", () =>
        showCardEditor(state.items.find(item => item.id === turn.noteId), null, card.question, card.answer)));
    }
    transcript.append(question, answer);
  }
  const form = element("form", "", "workspace-composer");
  const text = document.createElement("textarea");
  text.id = "workspacePrompt";
  text.rows = 3;
  text.maxLength = workspaceQuestionLimit;
  text.placeholder = tr("问一个问题，或试试「找模板」");
  text.setAttribute("aria-label", text.placeholder);
  text.value = workspaceDraft;
  text.disabled = assistantBusy;
  text.oninput = () => { workspaceDraft = text.value; };
  const actions = element("div", "", "workspace-actions");
  const note = document.createElement("select");
  note.setAttribute("aria-label", tr("关联笔记"));
  note.add(new Option(tr("不附带笔记"), ""));
  for (const item of state.items.filter(item => item.kind === 0)) note.add(new Option(item.title, item.id));
  note.value = assistantNoteId;
  if (note.selectedIndex < 0) note.value = "";
  note.onchange = () => { assistantNoteId = note.value; render(); };
  note.disabled = assistantBusy;
  actions.append(note);
  const starters = element("div", "", "workspace-actions");
  const organize = button("整理资料", openMaterialOrganizer);
  organize.disabled = assistantBusy;
  starters.append(organize);
  if (note.value) {
    const selected = state.items.find(item => item.id === note.value);
    const requests = [
      ["总结", "概括这篇笔记的三个重点。", "Summarize three key points from this note.", "Ringkaskan tiga isi penting nota ini."],
      ["解释", "用一个具体例子解释这篇笔记。", "Explain this note with a worked example.", "Terangkan nota ini dengan satu contoh."],
      ["翻译", "把这篇笔记翻译成英文。", "Translate this note into Simplified Chinese.", "Terjemahkan nota ini ke Bahasa Inggeris."],
      ["出一道题", "根据笔记出一道复习题，返回 JSON，包含 question 和 answer。", "Write a recall question for this note as JSON with question and answer keys.", "Cipta satu soalan ulang kaji sebagai JSON dengan question dan answer."],
    ];
    if (selected?.templateId === "meeting") requests.push(
      ["整理会议纪要", "整理决定与行动。列出负责人和截止日期，缺失的信息标为待确认。",
        "Summarize decisions and actions. List owners and due dates, and flag missing details.",
        "Ringkaskan keputusan dan tindakan. Senaraikan pemilik, tarikh akhir dan maklumat yang perlu disahkan."],
    );
    for (const [label, zh, en, ms] of requests) {
      const preset = button(label, () => {
        text.value = workspaceDraft = copyForLanguage(zh, en, ms);
        text.focus();
      });
      preset.disabled = assistantBusy;
      starters.append(preset);
    }
  }
  form.onsubmit = event => { event.preventDefault(); sendWorkspaceQuestion(text.value.trim(), note.value); };
  const submit = button(assistantBusy ? "正在整理…" : "发送", null, "primary");
  submit.type = "submit";
  submit.disabled = assistantBusy;
  actions.append(submit);
  if (!offlineAI()) {
    const execute = button("让 AI 执行", () => {
      if (text.value.trim()) proposeWorkspaceAction(text.value.trim(), chat);
      else text.focus();
    });
    execute.disabled = assistantBusy;
    actions.append(execute);
    if (proposedWorkspaceAction) actions.append(button("查看待确认操作", reviewWorkspaceAction));
  }
  const web = button("网页 AI", () => {
    if (text.value.trim()) workspaceWebPrompt(text.value.trim(), note.value, chat);
    else text.focus();
  });
  web.disabled = assistantBusy;
  if (offlineAI()) actions.append(web);
  const access = "HTML 版可先预览资料。要在应用内直接对话，请用桌面版。";
  form.append(text, actions, starters);
  if (offlineAI()) form.append(element("small", tr(access)));
  if (!offlineAI()) form.append(aiConnectionControls());
  status.textContent = assistantStatus;
  main.append(transcript, form);
}

const workspaceResourceCategories = [
  ["discover", "发现"], ["templates", "模板"], ["agents", "助手"], ["consultants", "顾问"],
  ["skills", "技能"], ["connections", "连接"],
];

function editWorkspaceAssistant(assistant) {
  const form = element("form", "", "workspace-composer");
  const name = lessonField(form, "助手名称", assistant?.name, { required: true, maxLength: 52 });
  const prompt = lessonField(form, "提问草稿", assistant?.prompt, { required: true, rows: 4, maxLength: 1200 });
  const save = button("保存", null, "primary");
  save.type = "submit";
  form.append(save);
  form.onsubmit = async event => {
    event.preventDefault();
    if (!name.value.trim() || !prompt.value.trim()) return;
    save.disabled = true;
    const saved = await change(data => {
      const list = (data.workspaceAssistants ||= []);
      const fields = { name: name.value.trim(), prompt: prompt.value.trim() };
      if (assistant) {
        const existing = list.find(item => item.id === assistant.id);
        if (!existing) throw Error(tr("记录已更新，请重新打开"));
        Object.assign(existing, fields);
      } else list.push({ id: crypto.randomUUID(), ...fields });
    });
    if (saved) libraryDialog.close();
    else { save.disabled = false; $("libraryStatus").textContent = tr("保存失败，请重试"); }
  };
  dialogContent(assistant ? "编辑助手" : "新建助手", form);
}

function workspaceResourceItems(category, status) {
  const goStudy = () => show(8);
  const goPlan = () => { day.value = iso(); show(7); };
  const promptWith = question => startAssistantChat("", tr(question));
  const actions = {
    discover: [
      ["笔记选择", "预览版式后新建笔记。", "浏览模板", () => openWorkspaceMode("resources", "templates")],
      ["书架", "阅读公版书籍或查工作类型。", "打开书架", () => show(11)],
      ["会议记录", "整理决定、负责人和截止时间。", "打开会议", () => openWorkspaceMode("meetings")],
    ],
    agents: [
      ["学习助手", "查看每日五课和复习卡。", "打开学习", goStudy],
      ["会议助手", "整理决定、负责人和截止时间。", "新建会议记录", () => createWorkspaceMeeting(status)],
      ["专案助手", "给每个项目留独立的记录。", "打开项目", () => show(6)],
    ],
    consultants: [
      ["学习顾问", "把本周想学的技能拆成每天的小练习。", "编辑问题", () => promptWith("帮我把这周要学的技能拆成每天 15 分钟的练习。")],
      ["计划顾问", "检查手头任务的优先级和时间。", "编辑问题", () => promptWith("请根据我接下来描述的任务，帮我选择优先级并估算时间。")],
    ],
    skills: [
      ["查找模板", "预览版式后新建笔记。", "编辑问题", () => promptWith("帮我找可用的笔记模板。")],
      ["安排今天", "打开当天目标，点选适合的时间模板。", "选用时间模板", openDayTemplates],
      ["目标与习惯", "查看今天的计划和习惯打卡。", "当天目标", goPlan],
    ],
    connections: [
      ["开源项目", "GitHub 学习工具、教程和练习文件。", "打开图文书架", openLearningTools],
      ["同步工作区", isDesktopWorkspace() ? "通过同步文件夹交换工作区副本。" : "用工作区备份在设备之间传递记录。", "备份与回收站", manageWorkspaceData],
      ["本机 AI", "在本机处理你选择的笔记。", "打开对话", () => openWorkspaceMode("chat")],
    ],
  };
  return actions[category];
}

function workspaceResources(main, status) {
  main.append(element("h2", tr("资源库")));
  const categories = element("div", "", "resource-categories");
  for (const [key, label] of workspaceResourceCategories) {
    const control = button(label, () => openWorkspaceMode("resources", key));
    control.setAttribute("aria-pressed", String(key === resourceCategory));
    categories.append(control);
  }
  main.append(categories);
  if (resourceCategory === "templates") {
    main.append(noteTemplateGallery(status));
    return;
  }
  const grid = element("div", "", "workspace-resource-grid");
  for (const [title, detail, label, action] of workspaceResourceItems(resourceCategory, status)) {
    const card = element("article", "", "workspace-resource-card");
    card.append(element("h3", tr(title)), element("p", tr(detail)), button(label, action));
    grid.append(card);
  }
  main.append(grid);
  if (resourceCategory === "agents") {
    const custom = element("section", "", "workspace-card");
    custom.append(element("h3", tr("我的助手")), button("新建助手", () => editWorkspaceAssistant(), "primary"));
    const list = element("div", "", "workspace-entry-list");
    for (const assistant of state.workspaceAssistants || []) {
      const row = element("div", "", "workspace-assistant-row");
      row.append(element("b", assistant.name), button("打开对话", () => startAssistantChat("", assistant.prompt)),
        button("编辑", () => editWorkspaceAssistant(assistant)),
        button("删除", () => removeFrom("workspaceAssistants", assistant.id, assistant.name)));
      list.append(row);
    }
    custom.append(list);
    main.append(custom);
  }
}

function renderWorkspaceHome() {
  if (assistantChatId === undefined) assistantChatId = state.assistantChats?.[0]?.id || "";
  const workspace = element("div", "", "workspace-home");
  const main = element("section", "", "workspace-home-main");
  const status = workspaceStatus();
  if (workspaceMode === "home") workspaceOverview(main, status);
  else if (workspaceMode === "chat") workspaceChat(main, status);
  else if (workspaceMode === "meetings") workspaceMeetings(main, status);
  else if (workspaceMode === "databases") workspaceDatabases(main);
  else workspaceResources(main, status);
  main.append(status);
  workspace.classList.toggle("is-overview", workspaceMode === "home");
  workspace.append(workspaceSidebar(), main);
  $("content").append(workspace);
}
