const goalCategories = {
  work: "工作",
  study: "学习",
  personal: "生活",
  other: "其他",
};

// Legacy backups hold one newline-separated string per date.
function readGoals(data, date) {
  const value = data.goals?.[date];
  if (typeof value === "string") {
    return value.split("\n").map(line => line.trim()).filter(Boolean)
      .map(title => ({ ...blankGoal(), title }));
  }
  if (!Array.isArray(value)) return [];
  return value.filter(row => typeof row?.title === "string").map(row => ({
    title: row.title,
    category: Object.hasOwn(goalCategories, row.category) ? row.category : "",
    step: typeof row.step === "string" ? row.step : "",
    time: typeof row.time === "string" ? row.time : "",
    endTime: typeof row.endTime === "string" ? row.endTime : "",
    done: row.done === true,
    star: row.star === true,
  }));
}

const dailyGoals = document.getElementById("dailyGoal");
const goalDrafts = new Map();
let renderedGoalsKey;
let goalBusy = false;

function blankGoal() {
  return { title: "", category: "", step: "", time: "", endTime: "", done: false, star: false };
}

function calendarGoal(date) {
  const rows = readGoals(state, iso(date));
  if (!rows.length) return [];
  const goal = rows.find(row => row.star && !row.done) || rows.find(row => !row.done);
  const label = document.createElement("span");
  label.className = "calendar-goal";
  label.textContent = goal ? (goal.star ? "★ " : tr("目标") + " · ") + goal.title
    : "✓ " + tr("已全部完成");
  label.title = rows.map(row => (row.done ? "✓ " : "") + (row.time ? row.time + (row.endTime ? "–" + row.endTime : "") + " " : "") + row.title).join("\n");
  return [label];
}

function goalProgress(rows) {
  const filled = rows.filter(row => row.title.trim());
  const done = filled.filter(row => row.done).length;
  $("goalCount").textContent = done + " / " + filled.length;
  $("goalProgress").max = filled.length || 1;
  $("goalProgress").value = done;
}

function renderDailyGoal() {
  dailyGoals.hidden = view !== 7 && (view !== 0 || layout !== "day");
  if (dailyGoals.hidden) return;
  const date = day.value;
  const draft = goalDrafts.get(date);
  const rows = draft?.rows || readGoals(state, date);
  if (view === 7) $("range").textContent = new Intl.DateTimeFormat(appLocale(), {
    year: "numeric", month: "short", day: "numeric", weekday: "short",
  }).format(dayStart(date));
  const key = JSON.stringify([date, view, appLanguage, rows, Boolean(draft), rows.map(row => pomodoroCount(row.title))]);
  if (renderedGoalsKey === key) return;
  renderedGoalsKey = key;
  dailyGoals.dataset.date = date;
  dailyGoals.classList.toggle("goal-compact", view === 0);
  $("openGoals").hidden = view !== 0;
  $("goalTitle").textContent = tr(view === 7 ? "目标表" : "当天目标");
  $("goalStatus").textContent = draft ? tr("有未保存的修改") : "";
  goalProgress(rows);
  const visible = rows.length ? rows : [blankGoal()];
  $("goalRows").replaceChildren(...visible.map((row, index) => goalRow(row, index, date)));
}

function goalRow(row, index, date) {
  const trNode = document.createElement("tr");
  trNode.innerHTML = `
    <td class="goal-done"><input type="checkbox" aria-label="${tr("完成")}"></td>
    <td><div class="goal-name">
      <button type="button" class="goal-star"></button>
      <textarea rows="1" class="goal-name-input" aria-label="${tr("目标")}"></textarea>
    </div></td>
    <td class="goal-details"><button type="button" class="goal-more" aria-expanded="false" aria-label="${tr("类型、时间和更多")}">⋯</button></td>
    <td class="goal-category"><select aria-label="${tr("类型")}"></select></td>
    <td class="goal-step" data-label="${tr("第一步")}"><input aria-label="${tr("第一步")}"></td>
    <td class="goal-time" data-label="${tr("开始时间")} – ${tr("结束时间")}"><div class="goal-time-range">
      <input aria-label="${tr("开始时间")}" type="time">
      <span class="goal-time-separator" aria-hidden="true">–</span>
      <input class="goal-end" aria-label="${tr("结束时间")}" type="time">
    </div></td>
    <td class="goal-tools">
      <button type="button" class="move-goal">${tr(date === iso() ? "移到明天" : "移到次日")} ↗</button>
      <button type="button" class="delete-goal" aria-label="${tr("删除")}" title="${tr("删除")}">×</button>
    </td>`;
  const title = trNode.querySelector("textarea");
  if (index === 0) title.id = "goalText";
  title.value = row.title;
  const category = trNode.querySelector(".goal-category select");
  category.add(new Option(tr("类型"), ""));
  for (const [value, label] of Object.entries(goalCategories)) category.add(new Option(tr(label), value));
  category.value = row.category;
  trNode.querySelector(".goal-step input").value = row.step;
  trNode.querySelector(".goal-time input").value = row.time;
  trNode.querySelector(".goal-end").value = row.endTime;
  trNode.querySelector("[type=checkbox]").checked = row.done;
  trNode.classList.toggle("goal-finished", row.done);
  trNode.querySelector(".move-goal").disabled = row.done || !row.title.trim();
  const star = trNode.querySelector(".goal-star");
  star.setAttribute("aria-pressed", String(row.star));
  star.title = tr(row.star ? "取消重点" : "选为当天重点");
  star.setAttribute("aria-label", star.title);
  star.textContent = row.star ? "★" : "☆";
  if (row.title.trim() && !row.done) trNode.querySelector(".goal-name").append(pomodoroButton(() => title.value));
  return trNode;
}

function captureGoals() {
  const date = dailyGoals.dataset.date;
  const rows = Array.from($("goalRows").rows, row => ({
    title: row.querySelector("textarea").value,
    category: row.querySelector(".goal-category select").value,
    step: row.querySelector(".goal-step input").value,
    time: row.querySelector(".goal-time input").value,
    endTime: row.querySelector(".goal-end").value,
    done: row.querySelector("[type=checkbox]").checked,
    star: row.querySelector(".goal-star").getAttribute("aria-pressed") === "true",
  }));
  const base = goalDrafts.get(date)?.base ?? JSON.stringify(readGoals(state, date));
  goalDrafts.set(date, { rows, base });
  goalProgress(rows);
  $("goalStatus").textContent = tr("有未保存的修改");
  return rows;
}

dailyGoals.oninput = event => {
  if (event.target.type === "checkbox") return;
  const row = event.target.closest("tr");
  const rows = captureGoals();
  const current = rows[row.sectionRowIndex];
  row.querySelector(".move-goal").disabled = current.done || !current.title.trim();
};
dailyGoals.onchange = event => {
  if (event.target.type === "checkbox") saveGoalTable();
};
$("openGoals").onclick = event => {
  event.preventDefault();
  show(7);
};
$("addGoal").onclick = () => {
  const empty = Array.from($("goalRows").querySelectorAll("textarea")).find(field => !field.value.trim());
  if (empty) {
    empty.focus();
    return;
  }
  const rows = captureGoals();
  rows.push(blankGoal());
  renderDailyGoal();
  $("goalRows").lastElementChild.querySelector("textarea").focus();
};
$("goalRows").onclick = event => {
  const button = event.target.closest("button");
  if (!button || button.classList.contains("pomodoro")) return;
  const index = button.closest("tr").sectionRowIndex;
  if (button.classList.contains("goal-more")) {
    button.setAttribute("aria-expanded", button.closest("tr").classList.toggle("goal-open"));
    return;
  }
  if (button.classList.contains("delete-goal")) {
    if (confirm(tr("删除这个目标？"))) saveGoalTable("delete", index);
  } else if (button.classList.contains("goal-star")) {
    saveGoalTable("star", index);
  } else saveGoalTable("move", index);
};

dailyGoals.onsubmit = event => {
  event.preventDefault();
  saveGoalTable();
};

async function saveGoalTable(action, index) {
  if (goalBusy) return;
  const date = dailyGoals.dataset.date;
  const rows = captureGoals();
  const prepared = [];
  let moved, destination;
  for (const [i, row] of rows.entries()) {
    if (action === "delete" && i === index) continue;
    const lines = row.title.split("\n").map(value => value.trim()).filter(Boolean);
    if (!lines.length) {
      if (row.category || row.step || row.time || row.endTime || row.done || row.star || i === index) {
        $("goalStatus").textContent = tr("请先填写目标");
        $("goalRows").rows[i].querySelector("textarea").focus();
        return;
      }
      continue;
    }
    if (row.endTime && (!row.time || row.endTime <= row.time)) {
      $("goalRows").rows[i].classList.add("goal-open");
      $("goalStatus").textContent = tr("结束时间必须晚于开始时间");
      $("goalRows").rows[i].querySelector(".goal-end").focus();
      return;
    }
    const goal = { ...row, title: lines[0], step: row.step.trim() };
    if (action === "star") goal.star = i === index && !row.star;
    if (action === "move" && i === index) {
      const next = dayStart(date);
      next.setDate(next.getDate() + 1);
      destination = iso(next);
      moved = { ...goal, star: false };
    } else prepared.push(goal);
    for (const title of lines.slice(1)) prepared.push({ ...blankGoal(), title });
  }
  const draft = goalDrafts.get(date);
  const tomorrowDraft = goalDrafts.get(destination);
  if (tomorrowDraft && tomorrowDraft.base !== JSON.stringify(readGoals(state, destination))) {
    $("goalStatus").textContent = tr("其他窗口有更新，请检查后重试");
    return;
  }
  if (draft.base !== JSON.stringify(readGoals(state, date))) {
    if (confirm(copyForLanguage(
      "其他窗口更新了目标。放弃本页未保存的修改，加载最新目标？",
      "Goals changed elsewhere. Discard local edits and load the latest goals?",
      "Matlamat berubah di tempat lain. Buang suntingan tempatan dan muat semula?"
    ))) {
      goalDrafts.delete(date);
      renderedGoalsKey = null;
      renderDailyGoal();
    }
    return;
  }
  goalBusy = true;
  dailyGoals.inert = true;
  const saved = await change(data => {
    data.goals ||= {};
    if (prepared.length) data.goals[date] = prepared;
    else delete data.goals[date];
    if (moved) data.goals[destination] = [...readGoals(data, destination), moved];
  });
  dailyGoals.inert = false;
  goalBusy = false;
  if (saved) {
    goalDrafts.delete(date);
    if (moved && tomorrowDraft) {
      tomorrowDraft.rows.push(moved);
      tomorrowDraft.base = JSON.stringify(readGoals(state, destination));
    }
  } else {
    // Revert a failed checkbox toggle while retaining typed changes for a retry.
    const original = JSON.parse(draft.base);
    if (!action) rows.forEach((row, i) => { row.done = original[i]?.done || false; });
  }
  renderedGoalsKey = null;
  renderDailyGoal();
  if (dailyGoals.dataset.date === date) {
    $("goalStatus").textContent = !saved ? tr("未保存，请重试") :
      moved ? tr("已移至") + " " + shortDate(dayStart(destination)) : tr("已保存");
  }
}
