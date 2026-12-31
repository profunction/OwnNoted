const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, "0");
const iso = (d = new Date()) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
const mins = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const hhmm = (n) => pad(Math.floor(n / 60)) + ":" + pad(n % 60);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const startupPages = new Map([[0, "时间表"], [10, "首页"], [1, "笔记"], [11, "书架"], [7, "当天目标"]]);
function getStartupPage() {
  try {
    const choice = Number(localStorage.getItem("OwnNoted.startPage") ?? NaN);
    if (choice === 8) return 11;
    if (startupPages.has(choice)) return choice;
  } catch {}
  // The month comes first unless another page was chosen in the settings.
  return 0;
}
let state,
  view = getStartupPage(),
  editing,
  saving = false;
const day = $("day"),
  editor = $("editor");
day.value = iso();

// Nothing can be pressed until the notebook has been read.
document.body.inert = true;
async function load() {
  try {
    const data = await (await fetch("/api/state")).json();
    if (!saving && (!state || data.rev > state.rev)) {
      state = data;
      document.body.inert = false;
      render();
    }
    $("sync").textContent = tr("● 已同步");
  } catch {
    $("sync").textContent = tr("连接中断");
  }
}
// Waits for a save that is already running instead of giving up.
async function changeSoon(fn) {
  for (let tries = 0; saving && tries < 50; tries++) await new Promise(resolve => setTimeout(resolve, 100));
  return change(fn);
}
async function change(fn) {
  if (saving || !state) return false;
  saving = true;
  const data = structuredClone(state);
  try {
    fn(data);
    recordVersions(state, data);
    const res = await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.status === 409) throw Error(tr("其他窗口有更新，请检查后重试"));
    if (!res.ok) throw Error(tr("保存失败，请重试"));
    delete data.uploads;
    data.rev = (await res.json()).rev;
    state = data;
    render();
    workspaceSaved();
    window.peerChanged?.();
    return true;
  } catch (e) {
    $("sync").textContent = e.message;
    return false;
  } finally {
    saving = false;
  }
}
// Long lists show their first part at once, so that saving stays quick with thousands of entries.
// A phone draws a page of a hundred cards slowly.
const LIST_PART = matchMedia("(max-width: 680px)").matches ? 30 : 100;
let listShown = LIST_PART;
function showMore() {
  listShown += LIST_PART;
  render();
}
function moreButton(total) {
  return button(`${tr("显示更多")} (${total - listShown})`, showMore, "show-more");
}
function show(v) {
  listShown = LIST_PART;
  if (v === 0 && view !== 0) {
    layout = "month";
    targetMinute = null;
  }
  view = v;
  render();
}
document
  .querySelectorAll("[data-view]")
  .forEach((b) => (b.onclick = () => {
    const next = +b.dataset.view;
    if (next === 10) openWorkspaceMode("home");
    else if (next === 4) openNoteAssistant(view === 1 ? notebookSelection : "");
    else show(next);
  }));
function move(n) {
  if(view===0 && layout==="month"){
  const date=dayStart(day.value)
  date.setDate(1)
  date.setMonth(date.getMonth()+n)
  day.value=iso(date)
 }else day.stepUp(n * (view === 0 && layout==="week" ? 7 : 1));
  render();
}
$("prev").onclick = () => move(-1);
$("next").onclick = () => move(1);
$("today").onclick = () => {
  day.value = iso();
  targetMinute=nowMinutes();
  render();
};
day.onchange = () => {
  day.value ||= iso();
  render();
};
$("query").oninput = render;
function card(x) {
  const time = x.time
    ? x.date + " · " + x.time + " – " + hhmm(mins(x.time) + durationOf(x))
    : [tr("笔记"), tr("待办"), "", tr("已完成")][x.kind];
  return `<div class="row card ${x.kind === 3 ? "done" : ""}" data-id="${state.items.indexOf(x)}">
    <div class="record"><button class="edit"><small>${projectLabel(x)}${esc(time)} · ${x.rounds || 0} ${tr("次专注")}</small><br>${esc(x.title)}<p>${esc(view === 6 && !x.recordingOf ? x.body : x.body.slice(0, 120))}</p></button>${gallery(x)}</div>
    ${x.kind !== 3 ? `<button class="go">🍅 ${tr("番茄钟 25 分钟")}</button><button class="check">${tr("完成")}</button>` : ""}</div>`;
}
function render() {
  // The language may have changed since this was written.
  if ($("sync").textContent.startsWith("●")) $("sync").textContent = tr("● 已同步");
  if (!state) return;
  document.body.dataset.view = view;
  window.ownNotedReminders?.(state.items, [...pomodoroAlert(), ...dailyAlerts()]);
  window.ownNotedWidget?.(widgetData());
  for (const control of document.querySelectorAll("[data-view]")) {
    const current = +control.dataset.view === (view === 8 ? 11 : view);
    control.classList.toggle("active", current);
    if (current) control.setAttribute("aria-current", "page");
    else control.removeAttribute("aria-current");
  }
  $("heading").textContent = [
    tr("时间表"),
    tr("全部笔记"),
    tr("任务看板"),
    tr("每日回顾"),
    tr("本地 AI 助手"),
    tr("灵感白板"),
    tr("项目"),
    tr("当天目标"),
    tr("学习"),
    tr("AI 目标建议"),
    tr("首页"),
    tr("书架"),
    tr("记账"),
    tr("短视频"),
    tr("地图"),
  ][view];
  if(view===0){const hint=document.createElement("span");hint.className="calendarTip";hint.textContent=layout==="month"?tr("点日期查看当天 · 拖动安排改日期"):tr("点空白处新增 · 拖动安排改时间 · 拉动底边调整时长");$("heading").append(hint)}
  $("dates").hidden = ![0, 3, 7, 9].includes(view);
  $("add").hidden = [7, 8, 9, 10, 11, 12, 13, 14].includes(view);
  $("query").hidden = view !== 1;
  const items = state.items;
  $("layout").hidden=view!==0;
  $("importSchedulePdf").hidden = view !== 0 || layout !== "day";
  const pdfResult = $("schedulePdfResult");
  pdfResult.hidden = $("importSchedulePdf").hidden || pdfResult.dataset.date !== day.value;
  $("add").textContent=view===0?tr("＋ 新增安排"):tr("＋ 新建记录");
  const oldScroll=stopCalendar();
  $("range").textContent=day.value;
  const empty = (msg) =>
    `<div class="empty">${msg}<button class="primary" id="create">${tr("＋ 新建记录")}</button></div>`;
  const more = (xs) => xs.length > listShown ? `<button type="button" class="show-more">${tr("显示更多")} (${xs.length - listShown})</button>` : "";
  const list = (xs) => xs.slice(0, listShown).map(card).join("") + more(xs);
  $("workspace").hidden = view !== 6;
  let html = view === 6 ? renderRoom() : "";
  if (view === 0) {
    html = timetable(items);
    const backlog = items.filter((x) => x.kind === 1);
    if (backlog.length) html += `<h2>${tr("待安排")}</h2>` + list(backlog);
  }
  if (view === 2) {
    html =
      '<div class="board">' +
      ["待办", "已安排", "已完成"]
        .map(
          (name, i) =>
            `<div><h2>${tr(name)}</h2>${list(items.filter((x) => x.kind === i + 1)) || `<small>${tr("暂无任务")}</small>`}</div>`,
        )
        .join("") +
      "</div>";
  }
  if (view === 3) {
    const rounds = (state.history || []).filter((h) => h.date === day.value);
    const focused = rounds.length * 25, earned = rounds.reduce((sum, h) => sum + (h.earned ?? 15), 0);
    html =
      `<article>${copyForLanguage(`专注 ${focused} 分钟　·　获得奖励 ${earned} 分钟`, `${focused} minutes of focus · ${earned} minutes earned`, `Fokus ${focused} minit · ganjaran ${earned} minit`)}</article><h2>${tr("完成的任务")}</h2>` +
      (list(items.filter((x) => x.done === day.value)) ||
        `<small>${tr("暂无完成记录")}</small>`);
  }
  if (view === 5) {
    html = items.length
      ? `<p>${tr("拖动卡片顶部调整位置，点正文编辑。")}</p><div id="canvas"><div id="surface">` +
        items
          .slice(0, listShown)
          .map(
            (x, i) =>
              `<div class="sticky" style="left:${Number(x.x ?? 16 + (i % 3) * 205)}px;top:${Number(x.y ?? 16 + Math.floor(i / 3) * 150)}px"><span class="grip">⠿　${tr(["笔记", "待办", "已安排", "已完成"][x.kind])}</span><button><b>${esc(x.title)}</b><br>${esc(x.body.slice(0, 50))}</button></div>`,
          )
          .join("") +
        "</div></div>" + more(items)
      : empty(tr("新建一条笔记放在白板上"));
  }
  const scroll = [$("canvas")?.scrollLeft || 0, $("canvas")?.scrollTop || 0];
  $("content").innerHTML = html;
  renderNotes();
  renderDailyGoal();
  renderDaybook();
  renderDayExtras();
  renderGoalAdvice();
  renderLibrary();
  if (view === 10) renderWorkspaceHome();
  if (view === 11) renderBookshelf();
  if (!moneyQuiet) renderMoney();
  renderCreator();
  renderMap();
  if(view===0)bindCalendar(oldScroll);
  zoom.detach();
  zoom.attach(document.querySelectorAll(".gallery img"));
  $("canvas")?.scrollTo(...scroll);
  $("content").querySelectorAll(".sticky").forEach((card, i) => {
    const grip = card.firstElementChild;
    card.lastElementChild.onclick = () => edit(items[i]);
    grip.onpointerdown = (e) => {
      grip.setPointerCapture(e.pointerId);
      const dx = e.clientX - card.offsetLeft,
        dy = e.clientY - card.offsetTop;
      card.style.zIndex = 2;
      grip.onpointermove = (ev) => {
        card.style.left = Math.max(0, Math.min(1410, ev.clientX - dx)) + "px";
        card.style.top = Math.max(0, ev.clientY - dy) + "px";
      };
      grip.onpointerup = () => {
        grip.onpointermove = null;
        change((s) =>
          Object.assign(s.items[i], { x: card.offsetLeft, y: card.offsetTop }),
        );
      };
    };
  });
  if ($("ask")) {
    $("question").oninput = (e) => (question = e.target.value);
    $("ask").onclick = ask;
  }
  $("content").querySelectorAll(".show-more").forEach(control => (control.onclick = showMore));
  if ($("create")) $("create").onclick = () => $("add").click();
  $("content").querySelectorAll("[data-id]").forEach((el) => {
    const x = items[el.dataset.id];
    el.querySelector(".edit").onclick = () => view === 6 && (x.templateId === "meeting" || x.recordingOf || x.summaryOfTranscript) ? goToNote(x.id) : edit(x);
    if (x.kind !== 3) {
      el.querySelector(".go").onclick = () => startPomodoro(x.title, x);
      el.querySelector(".check").onclick = () =>
        change((s) =>
          Object.assign(s.items[el.dataset.id], { kind: 3, done: iso() }),
        );
    }
  });
  const credit = state.credit || 0;
  $("wallet").textContent = copyForLanguage(`自由时间 · ${credit} 分钟`, `Free time · ${credit} min`, `Masa lapang · ${credit} min`);
  const earn = state.earn ?? 15;
  $("settings").textContent = copyForLanguage(`每轮 +${earn} 分钟 · 设置`, `+${earn} min per session · Settings`, `+${earn} min setiap sesi · Tetapan`);
  const spend = state.spend ?? 15;
  $("reward").textContent = copyForLanguage(`使用 ${spend} 分钟`, `Use ${spend} min`, `Guna ${spend} min`);
  $("reward").disabled = (state.credit || 0) < (state.spend ?? 15);
  display();
}
function fields() {
  $("slot").hidden = $("kind").selectedIndex !== 2;
  $("duration").disabled=$("slot").hidden;
  $("date").required = $("time").required = !$("slot").hidden;
}
$("kind").onchange = fields;
function edit(x, kind, quick = false) {
  editing = { x, quick, fromDaybook: view === 7 };
  initPictures(x);
  const [title, ...body] = (quick ? $("draft").value.trim() : "").split("\n");
  $("title").value = x?.title || title;
  $("body").value = x?.body || body.join("\n");
  $("kind").selectedIndex = x?.kind ?? kind;
  $("date").value = x?.date || day.value;
  $("duration").value=x?.duration||25
  $("tone").selectedIndex=x?.color||0
  $("focusItem").hidden=$("finishItem").hidden=!x||x.kind===3
  $("focusItem").onclick=()=>{editor.close();startPomodoro(x.title,x)}
  $("finishItem").onclick=async()=>{
   if(await change(s=>Object.assign(s.items.find(item=>item.id===x.id),{kind:3,done:iso()})))editor.close()
  }
  let time = freeTime(day.value, x?.id);
  // Late at night nothing is left today, so a new appointment starts with tomorrow.
  if (!x && kind === 2 && !time && day.value === iso()) time = freeTime($("date").value = addDays(iso(), 1));
  $("time").value = x?.time || time;
  $("remove").hidden = !x;
  showRepeat(x);
  setEditorPlace(x?.place);
  fields();
  editor.showModal();
}
function freeTime(date, id) {
  let n = date === iso() ? Math.max(540, Math.ceil(nowMinutes() / 5) * 5) : 540;
  while (n <= 1415 && clash(n, date, id)) n += 5;
  return n <= 1415 ? hhmm(n) : "";
}
$("date").addEventListener("change", () => { if ($("date").value && !$("time").value) $("time").value = freeTime($("date").value, editing?.x?.id); });
function clash(n, date, id, duration=25) {
  return state.items.some(
    (x) => x.id !== id && x.date === date && x.time && mins(x.time)<n+duration && n<mins(x.time)+durationOf(x),
  );
}
$("close").onclick = () => editor.close();
$("cancelEdit").onclick = () => editor.close();
$("add").onclick = () => {
  if (view === 1) return newNotebookPage();
  edit(null, [2, 0, 1, 0, 0, 0, 0][view]);
};
$("plan").onclick = () => edit(null, 2, true);
$("note").onclick = () => edit(null, 0, true);
$("remove").onclick = async () => {
  if (editing?.x && await trashItem(editing.x.id)) editor.close();
};
$("form").onsubmit = async (e) => {
  e.preventDefault();
  const { x, quick, fromDaybook } = editing;
  if (editing.busy) return;
  const title =
      $("title").value.trim() || (editing.pics.length ? "图片笔记" : ""),
    kind = $("kind").selectedIndex;
  if (!title) return alert(tr("请输入标题"));
  const date = kind === 2 ? $("date").value : kind === 3 ? x?.date || "" : "";
  const time = kind === 2 ? $("time").value : kind === 3 ? x?.time || "" : "";
  const duration=kind===2?$("duration").valueAsNumber:x?.duration||25
  if(date&&mins(time)+duration>1440)return alert(tr("请选择当天内结束的时段"))
  if (date && clash(mins(time), date, x?.id,duration))
    return alert(tr("这个时段已有安排，请换个时间"));
  if (
    x &&
    state.items.find((i) => i.id === x.id) !== x &&
    JSON.stringify(state.items.find((i) => i.id === x.id)) !== JSON.stringify(x)
  )
    return alert(tr("记录已更新，请重新打开"));
  const item = {
    ...x,
    id: x?.id || crypto.randomUUID(),
    title,
    project: $("project").value,
    folder: x?.folder || (view === 1 ? selectedNoteFolder : ""),
    created: x?.created || Date.now(),
    photos: editing.pics.map((p) => p.id),
    body: $("body").value,
    kind,
    date,
    time, duration,color:$("tone").selectedIndex,
    done: kind === 3 ? x?.done || iso() : "",
  };
  if (editorPlace.value) item.place = editorPlace.value; else delete item.place;
  let busy = [];
  if (
    await change((s) => {
      s.uploads = uploads(editing);
      s.items = [item, ...s.items.filter((i) => i.id !== item.id)];
      busy = applyRepeat(s, item, x, $("repeat").value, $("repeatLater").checked);
    })
  ) {
    editor.close();
    if (busy.length) alert(repeatBusyText(busy));
    if (quick) $("draft").value = "";
    if (date) day.value = date;
    if (kind===2 && view!==6) targetMinute=mins(time);
    $("query").value = "";
    if (view === 6 && item.project) {
      selectProject(item.project);
      show(6);
    } else if (fromDaybook) {
      show(7);
    } else {
      if (kind === 0) notebookSelection = item.id;
      show([1, 2, 0, 2][kind]);
    }
  } else {
    $("photoStatus").textContent = $("sync").textContent;
  }
};

let mutedEnd,
  audio,
  ringing,
  wake,
  retryAfter = 0;
function unlock() {
  try {
    audio ||= new AudioContext();
    audio.resume();
    if (!wake && navigator.wakeLock)
      navigator.wakeLock
        .request("screen")
        .then((w) => {
          wake = w;
          w.onrelease = () => (wake = null);
        })
        .catch(() => {});
  } catch {
    $("warning").textContent = "声音不可用，请设置系统闹钟";
  }
}
function beep() {
  if (!audio) return;
  for (let i = 0; i < 3; i++) {
    const o = audio.createOscillator(),
      g = audio.createGain(),
      at = audio.currentTime + i * 0.27;
    o.frequency.value = [740, 930, 1100][i];
    g.gain.setValueAtTime(0.001, at);
    g.gain.exponentialRampToValueAtTime(0.24, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.24);
    o.connect(g).connect(audio.destination);
    o.start(at);
    o.stop(at + 0.25);
  }
}
$("sound").onclick = () => {
  unlock();
  beep();
};
function begin(mode, n, x, instead = false) {
  if (state.timer && !instead) return alert(tr("请先结束当前计时"));
  unlock();
  return change((s) => {
    if (mode === "reward") s.credit -= n;
    s.timer = {
      mode,
      earned: s.earn ?? 15,
      id: x?.id,
      title: x?.title,
      end: Date.now() + n * 60000,
    };
  });
}
$("reward").onclick = () => begin("reward", state.spend ?? 15);
$("alarm").onclick = () => {
  const n = Number(prompt("几分钟后叫醒你？输入 1 到 25 的整数", "15"));
  if (!n) return;
  if (!Number.isInteger(n) || n < 1 || n > 25)
    return alert("请输入 1 到 25 的整数");
  begin("alarm", n);
};
$("start").onclick = () => {
  const t = state.timer;
  if (!t) return begin("focus", 25);
  unlock();
  if (t.fired || (t.end && t.end <= Date.now())) return;
  change((s) => {
    if (t.end) {
      s.timer.left = t.end - Date.now();
      s.timer.end = null;
    } else s.timer.end = Date.now() + t.left;
  });
};
$("reset").onclick = () => {
  if (
    state.timer &&
    confirm("结束计时？未完成的专注没有奖励，已使用的自由时间不退回。")
  )
    change((s) => (s.timer = null));
};
function finish() {
  change((s) => {
    const t = s.timer;
    t.fired = true;
    if (t.mode === "focus") {
      s.credit = (s.credit || 0) + (t.earned ?? 15);
      (s.history ||= []).push({
        date: iso(new Date(t.end)),
        id: t.id,
        title: t.title,
        earned: t.earned ?? 15,
      });
      const x = s.items.find((x) => x.id === t.id);
      if (x) x.rounds = (x.rounds || 0) + 1;
    }
  });
}
$("dismiss").onclick = () => {
  if (ringing) {
    clearInterval(ringing);
    ringing = null;
  }
  $("ring").close();
  mutedEnd = state.timer?.end;
  if (state.timer?.fired) change((s) => (s.timer = null));
  else {
    mutedEnd = state.timer?.end;
    $("sync").textContent = "等待保存闹钟状态";
  }
};
$("ring").oncancel = (e) => {
  e.preventDefault();
  $("dismiss").click();
};
// Runs four times a second, so it only touches the page when a text really changes.
function setText(target, text) {
  if (target.textContent !== text) target.textContent = text;
}
function display() {
  if (!state) return;
  const t = state.timer;
  const secs = t?.fired
    ? 0
    : t
      ? Math.max(0, Math.ceil((t.end ? t.end - Date.now() : t.left) / 1000))
      : 1500;
  setText($("clock"), pad(Math.floor(secs / 60)) + ":" + pad(secs % 60));
  showPomodoro(t, pad(Math.floor(secs / 60)) + ":" + pad(secs % 60));
  setText($("target"), t?.title ||
    tr({ focus: "自由专注", reward: "自由时间 · 休息一下", alarm: "小睡闹钟" }[
      t?.mode
    ] || "选择一件事，专心做完它"));
  setText($("start"), !t ? tr("开始专注") : t.end ? tr("暂停") : tr("继续"));
  setText(document.querySelector(".focus small"), t
    ? { focus: tr("专注"), reward: tr("休息"), alarm: tr("闹钟") }[t.mode]
    : tr("25 分钟"));
  setText($("warning"), t && audio?.state !== "running"
      ? tr("请点击试听启用声音，保持页面开启")
      : tr(window.ownNotedReminders ? "锁屏后也会响铃" : "请保持页面开启，锁屏可能延迟响铃"));
  if (t?.fired && t.end === mutedEnd && !saving && Date.now() > retryAfter) {
    retryAfter = Date.now() + 3000;
    change((s) => (s.timer = null));
    return;
  }
  if (t && !secs && !ringing && t.end !== mutedEnd) {
    $("message").textContent =
      t.mode === "focus"
        ? copyForLanguage(`「${t.title || tr("自由专注")}」25 分钟完成！休息 5 分钟吧。获得 ${t.earned ?? 15} 分钟自由时间`, `25 minutes done: ${t.title || tr("自由专注")}. Take 5 minutes off. You earned ${t.earned ?? 15} minutes of free time`, `25 minit selesai: ${t.title || tr("自由专注")}. Rehat 5 minit. Anda dapat ${t.earned ?? 15} minit masa lapang`)
        : tr("时间到，该起来啦！");
    $("ring").showModal();
    beep();
    ringing = setInterval(beep, 1600);
  }
  if ((!t || secs > 0) && ringing) {
    clearInterval(ringing);
    ringing = null;
    $("ring").close();
  }
  if (!t && wake) wake.release();
  if (t && !secs && !t.fired && !saving && Date.now() > retryAfter) {
    retryAfter = Date.now() + 3000;
    finish();
  }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    display();
    if (state?.timer) unlock();
  }
});
document.addEventListener("DOMContentLoaded", () => {
  load();
  setInterval(load, 5000);
}, { once: true });
setInterval(display, 250);
setupAgents();
$("settings").onclick = () => {
  $("earn").value = state.earn ?? 15;
  $("spend").value = state.spend ?? 15;
  $("rewards").showModal();
};
$("cancelPref").onclick = () => $("rewards").close();
$("preferences").onsubmit = async (e) => {
  e.preventDefault();
  if (
    await change((s) => {
      s.earn = $("earn").valueAsNumber;
      s.spend = $("spend").valueAsNumber;
    })
  )
    $("rewards").close();
};
