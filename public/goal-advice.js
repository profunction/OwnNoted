const adviceDays = new Map();
const adviceExtra = $("adviceExtra");
const advicePrompt = $("advicePrompt");
const adviceStatus = $("adviceStatus");

function adviceFor(date) {
  if (!adviceDays.has(date)) adviceDays.set(date, { extra: "", answer: "", error: "", waiting: false });
  return adviceDays.get(date);
}

const adviceLine = (value, length) => String(value || "").trim().replace(/\s+/g, " ").slice(0, length);

function advicePayload(date) {
  const rows = (goalDrafts.get(date)?.rows || readGoals(state, date)).filter(row => row.title.trim());
  const events = eventsForDay(state.items, date);
  const goals = rows.slice(0, 16).map(row => ({
    [tr("目标")]: adviceLine(row.title, 100),
    [tr("完成")]: row.done,
    [tr("重点")]: row.star,
    ...(row.category ? { [tr("类型")]: tr(goalCategories[row.category]) } : {}),
    ...(row.step ? { [tr("第一步")]: adviceLine(row.step, 70) } : {}),
    ...(row.time ? { [tr("计划时段")]: row.time + (row.endTime ? "–" + row.endTime : "") } : {}),
  }));
  const schedule = events.slice(0, 32).map(event => (
    event.time + "–" + hhmm(mins(event.time) + durationOf(event)) + " " + adviceLine(event.title, 70)
  ));
  const extra = adviceLine(adviceFor(date).extra, 350);
  const instructions = copyForLanguage(
    "请用中文帮我安排这一天。先选一件最值得完成的事，再建议一个 25 分钟内可开始的小步骤。给出可行的时间段、留一点缓冲，并说明哪些事可以延后。尊重已有安排和完成状态。资料不足就说明。下面是我的计划数据。",
    "Help me plan this day in English. Pick one priority and suggest a first action that fits within 25 minutes. Propose a realistic time block, include a buffer, and identify what can wait. Respect existing events and completed goals. Say when information is missing. The data below describes my plan.",
    "Bantu saya merancang hari ini dalam Bahasa Melayu. Pilih satu keutamaan dan cadangkan tindakan yang boleh dimulakan dalam 25 minit. Cadangkan slot yang munasabah, sediakan masa penampan dan nyatakan perkara yang boleh ditangguhkan. Hormati acara sedia ada dan matlamat siap. Nyatakan jika maklumat tidak mencukupi."
  );
  const reading = readingFor(date), book = reading ? "\n" + copyForLanguage(
    `另外请留 ${reading.duration} 分钟读书，我想读：${reading.title.replace(/^读书：/, "")}。`,
    `Also keep ${reading.duration} minutes for reading. Book: ${reading.title.replace(/^Read: /, "")}.`,
    `Sediakan juga ${reading.duration} minit untuk membaca. Buku: ${reading.title.replace(/^Baca: /, "")}.`) : "";
  const prompt = instructions + book + "\n\n" + JSON.stringify({
    [tr("日期")]: date,
    [tr("当天目标")]: goals,
    [tr("当天日程")]: schedule,
    [tr("可用时间或特别要求")]: extra,
    [tr("目标总数")]: rows.length,
    [tr("日程总数")]: events.length,
  }, null, 2);
  return { prompt, goalCount: rows.length, eventCount: events.length };
}

function renderGoalAdvice() {
  $("goalAdvice").hidden = view !== 9;
  if (view !== 9) return;
  const date = day.value;
  const entry = adviceFor(date);
  const payload = advicePayload(date);
  const changedDate = adviceExtra.dataset.date !== date;
  if (changedDate) adviceStatus.textContent = "";
  adviceExtra.dataset.date = date;
  if (changedDate || document.activeElement !== adviceExtra) adviceExtra.value = entry.extra;
  advicePrompt.value = payload.prompt;
  $("range").textContent = new Intl.DateTimeFormat(appLocale(), { dateStyle: "full" }).format(dayStart(date));
  $("adviceSummary").textContent = copyForLanguage(
    `这天共有 ${payload.goalCount} 个目标、${payload.eventCount} 项安排。`,
    `This day has ${payload.goalCount} goals and ${payload.eventCount} scheduled events.`,
    `Hari ini ada ${payload.goalCount} matlamat dan ${payload.eventCount} acara.`
  );
  $("adviceLocal").hidden = offlineAI();
  $("adviceWeb").hidden = $("adviceWebHint").hidden = !offlineAI();
  if (!offlineAI() && !$("adviceConnection").childElementCount) {
    $("adviceConnection").append(aiConnectionControls());
  }
  $("adviceRunLocal").disabled = entry.waiting;
  $("adviceSave").hidden = entry.waiting || !entry.answer;
  $("adviceAnswer").textContent = entry.waiting ? tr("正在整理…") : entry.error || entry.answer;
  $("adviceAnswer").hidden = !entry.waiting && !entry.answer && !entry.error;
}

adviceExtra.oninput = () => {
  adviceFor(adviceExtra.dataset.date).extra = adviceExtra.value;
  advicePrompt.value = advicePayload(adviceExtra.dataset.date).prompt;
};

async function copyAdvice(provider) {
  const prompt = advicePayload(day.value).prompt;
  try {
    await copyAIPrompt(prompt, provider);
    adviceStatus.textContent = tr(provider ? "已复制提示词，请在 AI 网页粘贴并发送。" : "已复制提示词");
  } catch {
    $("advicePreview").open = true;
    advicePrompt.focus();
    advicePrompt.select();
    adviceStatus.textContent = tr("提示词已选中，可以手动复制。");
  }
}
$("adviceCopy").onclick = () => copyAdvice("");
$("adviceOpen").onclick = () => copyAdvice($("adviceProvider").value);

$("adviceRunLocal").onclick = async () => {
  const entry = adviceFor(day.value);
  if (entry.waiting) return;
  const question = advicePayload(day.value).prompt;
  entry.answer = entry.error = "";
  entry.waiting = true;
  renderGoalAdvice();
  try {
    entry.answer = await askLocalAI(question);
  } catch (error) {
    entry.error = error instanceof TypeError ? tr("请检查本地模型服务") : error.message;
  } finally {
    entry.waiting = false;
    renderGoalAdvice();
  }
};
$("adviceSave").onclick = () => {
  const date = day.value;
  const entry = adviceFor(date);
  if (entry.answer && !entry.waiting) saveAIResult(tr("AI 目标建议") + " · " + date, entry.answer, adviceStatus);
};
