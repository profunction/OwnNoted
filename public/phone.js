// Page bar icons, the menu behind ☰, and the Back button used on phones.
for (const [target, icon] of [[7, "target"], [11, "book-open"]]) {
  const mark = workspaceIcon(icon);
  mark.classList.add("phone-icon");
  document.querySelector(`nav [data-view="${target}"]`).prepend(mark);
}
for (const [target, icon] of [["globalFind", "search"], ["librarySettings", "settings"]]) {
  const mark = workspaceIcon(icon);
  mark.classList.add("phone-icon");
  $(target).append(mark);
}
if (window.OwnNotedAndroid) {
  const [advice, dictation] = $("offlineBackup").querySelectorAll("p");
  advice.textContent = tr("笔记只保存在这个应用里。卸载应用或清除应用数据会删除笔记，请定期导出备份。备份含图片和正文，请妥善保管。");
  dictation.remove();
}
const phoneMenu = $("phoneMenu");
function phonePage(next) {
  return () => {
    if (next === 4) openNoteAssistant(view === 1 ? notebookSelection : "");
    else show(next);
  };
}
const phoneMenuGroups = [
  ["记录和项目", [
    ["项目", "folder", phonePage(6)], ["任务看板", "list-checks", phonePage(2)],
    ["白板", "sticky-note", phonePage(5)], ["数据库", "database", () => openWorkspaceMode("databases")],
    ["会议", "video", () => openWorkspaceMode("meetings")], ["模板", "library", () => openWorkspaceMode("resources", "templates")],
    ["回顾", "history", phonePage(3)], ["快速记录", "notebook-pen", () => openQuickCapture()],
  ]],
  ["学习和工具", [
    ["AI 助手", "message-square", phonePage(4)], ["以往课程与复习", "graduation-cap", phonePage(8)],
    ["专注时钟", "timer", () => { openWorkspaceMode("home"); $("plannerAside").scrollIntoView(); }],
    ["设置", "settings", () => openWorkspaceSettings()],
    ...($("offlineBackup") ? [["备份与恢复", "archive", () => {
      $("offlineBackup").open = true;
      window.scrollTo(0, 0);
    }]] : []),
  ]],
];
function openPhoneMenu() {
  const head = element("div", "", "phone-menu-head");
  head.append(element("h2", tr("全部功能")), button("关闭", () => phoneMenu.close()));
  phoneMenu.replaceChildren(head, ...phoneMenuGroups.flatMap(([title, entries]) => {
    const grid = element("div", "", "phone-menu-grid");
    for (const [label, icon, action] of entries) {
      const tile = button(label, () => { phoneMenu.close(); action(); });
      tile.prepend(workspaceIcon(icon));
      grid.append(tile);
    }
    return [element("h3", tr(title)), grid];
  }));
  phoneMenu.showModal();
}
$("phoneMenuButton").onclick = openPhoneMenu;
phoneMenu.onclick = event => { if (event.target === phoneMenu) phoneMenu.close(); };

// Give the keyboard the space of the page bar.
let phoneHeight = 0, phoneWidth = 0;
function watchKeyboard() {
  const { width, height } = window.visualViewport;
  if (width !== phoneWidth) { phoneWidth = width; phoneHeight = 0; }
  phoneHeight = Math.max(phoneHeight, height);
  document.body.classList.toggle("phone-typing", height < phoneHeight * 0.75);
}
window.visualViewport?.addEventListener("resize", watchKeyboard);

// The Android app asks this first. False means there is nothing left to go back to.
function phoneBack() {
  const dialogs = [...document.querySelectorAll("dialog[open]")];
  if (dialogs.length) {
    const top = dialogs.at(-1);
    if (top.requestClose) top.requestClose();
    else top.close();
    return true;
  }
  if (view === 10 && workspaceMode === "home") return false;
  openWorkspaceMode("home");
  return true;
}
