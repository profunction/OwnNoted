// A 25-minute tomato timer on everything there is to do, and a small clock that stays in sight on every page.
const pomodoroMinutes = 25;
const pomodoroCount = title => (state.history || []).filter(entry => entry.title === title && entry.date === iso()).length;
async function startPomodoro(title, item) {
  if (!title) return;
  if (state.timer && !state.timer.fired) {
    if (state.timer.mode === "focus" && state.timer.title === title) return;
    if (!confirm(copyForLanguage(`「${state.timer.title || tr("自由专注")}」还没做完。换成「${title}」吗？`, `"${state.timer.title || tr("自由专注")}" is not finished. Change to "${title}"?`, `"${state.timer.title || tr("自由专注")}" belum selesai. Tukar kepada "${title}"?`))) return;
  }
  // Leaves the old timer only together with starting the new one.
  await begin("focus", pomodoroMinutes, item || { title }, true);
}
function pomodoroButton(title, item) {
  const text = () => (typeof title === "function" ? title() : title).split("\n")[0].trim(), node = element("button", "", "pomodoro"), done = pomodoroCount(text());
  node.type = "button";
  node.append(element("span", "🍅"), element("small", done ? `×${done}` : String(pomodoroMinutes)));
  node.title = tr("番茄钟 25 分钟");
  node.setAttribute("aria-label", `${node.title} · ${text()}`);
  node.onclick = event => { event.preventDefault(); event.stopPropagation(); startPomodoro(text(), item); };
  // The calendar must not take this for the start of a drag.
  for (const type of ["pointerdown", "mousedown", "touchstart"]) node.addEventListener(type, event => event.stopPropagation(), { passive: true });
  return node;
}

const pomodoroBar = element("section", "", "pomodoro-bar"), pomodoroClock = element("b"), pomodoroName = element("span"), pomodoroHold = button("暂停", () => $("start").click()), pomodoroEnd = button("结束", () => $("reset").click());
pomodoroBar.hidden = true;
pomodoroBar.setAttribute("role", "timer");
pomodoroBar.append(element("em", "🍅"), pomodoroClock, pomodoroName, pomodoroHold, pomodoroEnd);
document.body.append(pomodoroBar);
function showPomodoro(timer, left) {
  const shown = Boolean(timer && !timer.fired && timer.mode === "focus" && !document.querySelector(".focus").offsetParent);
  if (pomodoroBar.hidden === shown) { pomodoroBar.hidden = !shown; document.body.classList.toggle("has-pomodoro", shown); }
  if (!shown) return;
  setText(pomodoroClock, left);
  setText(pomodoroName, timer.title || tr("自由专注"));
  setText(pomodoroHold, tr(timer.end ? "暂停" : "继续"));
  setText(pomodoroEnd, tr("结束"));
}
// The phone rings at the end even when it is locked or the app is closed.
const pomodoroAlert = () => state.timer?.end > Date.now() ? [{ id: "timer", at: state.timer.end, title: state.timer.mode === "focus" ? `🍅 ${tr("25 分钟到了，休息 5 分钟")}` : tr("时间到"), text: state.timer.title || "OwnNoted" }] : [];
