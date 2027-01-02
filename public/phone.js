// Page bar icons, the menu behind ☰, and the Back button used on phones.
for (const [target, icon] of [[7, "target"], [11, "book-open"], [12, "wallet"]]) {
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
// The day and the notes come first. What is used less waits behind 更多.
const phoneMenuGroups = [
  ["每天的安排", [
    ["任务看板", "list-checks", phonePage(2)], ["专注时钟", "timer", () => openFeatureAlone("focus")],
    ["每日回顾", "history", phonePage(3)], ["想点子", "lightbulb", () => openBrainstorm()],
  ]],
  ["笔记", [
    ["快速记录", "notebook-pen", () => openQuickCapture()], ["模板", "library", () => openWorkspaceMode("resources", "templates")],
    ["白板", "sticky-note", phonePage(5)], ["AI 助手", "message-square", () => openJarvis()],
  ]],
  ["更多", [
    ["记账", "wallet", () => openExpenses()], ["书架", "book-open", phonePage(11)], ["地图", "map-pin", () => openMap()], ["课程复习", "graduation-cap", phonePage(8)],
    ["项目", "folder", phonePage(6)], ["会议", "users", () => openWorkspaceMode("meetings")], ["数据库", "database", () => openWorkspaceMode("databases")], ["统计图表", "chart-column", () => openCharts()],
  ], true],
  ["资料和设置", [
    ["账号", "users", () => openAccount()], ["设备同步", "refresh-cw", () => openPeerSync()],
    ...($("offlineBackup") ? [["备份与恢复", "archive", () => openFeatureAlone("backup")]] : []),
    ["使用教学", "circle-help", () => startTour()], ["设置", "settings", () => openWorkspaceSettings()],
  ]],
];
function phoneMenuTiles() {
  return phoneMenuGroups.flatMap(([title, entries, folded]) => {
    const grid = element("div", "", "phone-menu-grid");
    for (const [label, icon, action] of entries) {
      const tile = button(label, () => { phoneMenu.close(); action(); });
      tile.prepend(workspaceIcon(icon));
      grid.append(tile);
    }
    if (!folded) return [element("h3", tr(title)), grid];
    const more = element("details", "", "phone-more"), head = element("summary");
    head.append(element("h3", tr(title)), element("small", entries.map(([label]) => tr(label)).join(" · ")));
    more.append(head, grid);
    return [more];
  });
}
// Turns the screen of the phone. Only the Android app can do that.
function turnButton() {
  const phone = window.OwnNotedAndroid, now = phone?.turn && phone.sideways?.();
  if (typeof now !== "boolean") return [];
  const turn = button(now ? "手机直放" : "手机横放", () => {
    phone.turn(!phone.sideways());
    turn.textContent = tr(phone.sideways() ? "手机直放" : "手机横放");
  });
  turn.className = "phone-turn";
  return [turn];
}
function openPhoneMenu() {
  const head = element("div", "", "phone-menu-head");
  head.append(element("h2", tr("全部功能")), ...turnButton(), button("关闭", () => phoneMenu.close()));
  phoneMenu.replaceChildren(head, ...phoneMenuTiles());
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
// A turned phone or a resized window gets the home page that fits it.
matchMedia("(max-width: 680px)").addEventListener("change", () => { if (state && view === 10 && workspaceMode === "home") render(); });

// Back closes the dialog opened last, and asks before it drops typed text.
const openedDialogs = [], openedValues = new WeakMap();
const typedFields = dialog => dialog.id === "jarvisDialog" ? [] : dialog.querySelectorAll('textarea:not([readonly]), input[type="text"], input:not([type])');
const showModalDialog = HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal = function () {
  // A quick second tap must not open the same window twice.
  if (this.open) return;
  showModalDialog.call(this);
  if (openedDialogs.includes(this)) openedDialogs.splice(openedDialogs.indexOf(this), 1);
  openedDialogs.push(this);
  setTimeout(() => { for (const field of typedFields(this)) openedValues.set(field, field.value); });
};

// The Android app asks this first. False means there is nothing left to go back to.
function phoneBack() {
  if (endTour()) return true;
  const top = openedDialogs.findLast(dialog => dialog.open);
  if (top) {
    const typed = [...typedFields(top)].some(field => field.value.trim() && field.value !== openedValues.get(field));
    if (typed && !confirm(tr("放弃未保存的修改？"))) return true;
    if (top.requestClose) top.requestClose();
    else top.close();
    return true;
  }
  if (view === 12 && (moneyTab !== "list" || moneySearching)) { moneySearching = false; moneyWords = moneyOnly = moneyFrom = ""; openMoneyTab("list"); return true; }
  if (view === 14 && mapChosen) { mapChosen = ""; drawMapPlaces(); return true; }
  // Back goes to the month or the home page, whichever the app opens with, and from there it leaves the app.
  if (view === 0 && layout !== "month") { layout = "month"; render(); return true; }
  const month = getStartupPage() === 0;
  if (month ? view === 0 : view === 10 && workspaceMode === "home" && !featureAlone) return false;
  if (month) show(0); else openWorkspaceMode("home");
  return true;
}
