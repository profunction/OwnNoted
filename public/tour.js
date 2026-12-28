// A short guided tour, made with driver.js. It locks the page around what it points at, so it steps aside
// as soon as anything is really used: a tap on the highlighted button, a window that opens, or Back.
let tour;
function endTour() {
  if (!tour?.isActive()) return false;
  tour.destroy();
  return true;
}
document.addEventListener("click", event => { if (event.target.closest?.(".driver-active-element")) endTour(); }, true);
new MutationObserver(changes => { if (changes.some(({ target }) => target.localName === "dialog" && target.open)) endTour(); })
  .observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
async function startTour() {
  await loadExtra("driver.js");
  if (!$("tourStyle")) {
    const style = element("style", new TextDecoder().decode(await extraBytes("driver.css")));
    style.id = "tourStyle";
    document.head.append(style);
  }
  show(0);
  const steps = [
    [".phone-only-nav, header nav", "换页面", "在这里换到首页、时间表、笔记、当天目标和记账。"],
    ["#add", "新增", "按这里新增安排、待办或笔记。安排可以选「重复」。"],
    ["#calendar, #content", "时间表", "点日期看当天，按住安排可以拖动改时间。"],
    ["#jarvisButton", "语音助手", "打开语音，用说的记事和排日程。例如「明天下午三点开会」。"],
    ["#globalFind", "搜索", "找笔记、项目和目标。"],
    ["#phoneMenuButton", "全部功能", "项目、会议、模板、统计图表和设备同步都在这里。"],
  ].map(([place, title, text]) => ({ element: [...document.querySelectorAll(place)].find(node => node.checkVisibility()), popover: { title: tr(title), description: tr(text) } }))
    .filter(step => step.element);
  steps.push({ popover: { title: tr("记得备份"), description: tr("笔记只在这台设备上。请定期导出备份，或打开「设备同步」。") } });
  endTour();
  tour = DriverTour.driver({ showProgress: true, animate: !matchMedia("(prefers-reduced-motion: reduce)").matches, nextBtnText: tr("下一步"), prevBtnText: tr("上一步"), doneBtnText: tr("完成"),
    progressText: "{{current}} / {{total}}", popoverClass: "ownnoted-tour", steps });
  tour.drive();
}
