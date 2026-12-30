// Jarvis listens, acts on the workspace and answers aloud.
const jarvisDialog = $("jarvisDialog"), jarvisLog = $("jarvisLog"), jarvisOrb = $("jarvisOrb");
const jarvisCanListen = Boolean(window.OwnNotedAndroid);
let jarvisRun = 0, jarvisUndo = null, jarvisLanguage = "en";
// The assistant speaks the language of the app, until another one is chosen for it.
function useJarvisLanguage() {
  let chosen = null;
  try { chosen = localStorage.getItem("OwnNoted.voiceLanguage"); } catch {}
  jarvisLanguage = ["en", "zh"].includes(chosen) ? chosen : appLanguage === "zh-CN" ? "zh" : "en";
}
useJarvisLanguage();
window.jarvisLanguageChanged = () => { try { localStorage.removeItem("OwnNoted.voiceLanguage"); } catch {} useJarvisLanguage(); jarvisLog.replaceChildren(); };
const jarvisSay = (zh, en) => jarvisLanguage === "zh" ? zh : en;

// The voice switch stays on until the person turns it off or closes the assistant.
// Silence, a typed question or a fault only starts the next round of listening.
let voiceOn = false, voiceAway = false, voiceTimer = 0, voiceNote = "", voiceFaults = 0;
function voiceSwitch(on) {
  voiceOn = on;
  $("jarvisMic").setAttribute("aria-checked", String(on));
  soundSwitch(answerSound);
  $("jarvisMicText").textContent = on ? jarvisSay("语音开着", "Voice on") : jarvisSay("语音", "Voice");
}
const voiceIdle = () => voiceOn ? jarvisSay("语音开着，请说", "Voice is on. Go ahead") : jarvisSay("打开语音就能说话", "Turn on voice to speak");
function voiceAgain(delay) {
  clearTimeout(voiceTimer);
  if (voiceOn && !voiceAway) voiceTimer = setTimeout(() => { if (voiceOn && !voiceAway && jarvisDialog.open) listenJarvis(); }, delay);
}
// Stops listening, thinking and speaking, and leaves the switch as it is.
function interruptJarvis() {
  clearTimeout(voiceTimer);
  jarvisRun++;
  stopPhoneAI();
  window.ownNotedStopListening?.();
  hushAnswer();
}
function endVoice() {
  voiceSwitch(false);
  voiceNote = "";
  voiceFaults = 0;
  interruptJarvis();
}

function jarvisState(name, text) {
  clearTimeout(voiceTimer);
  jarvisOrb.dataset.state = name;
  jarvisOrb.style.removeProperty("--voice");
  starSky.changed();
  $("jarvisStatus").textContent = text;
  if (name === "speaking") {
    const hush = element("button", jarvisSay("停止朗读", "Stop reading"));
    hush.id = "jarvisHush";
    hush.type = "button";
    hush.onclick = () => { interruptJarvis(); jarvisState("idle", voiceIdle()); };
    $("jarvisStatus").append(hush);
  }
  // Whatever was going on is over, so the conversation continues.
  if (name === "idle") voiceAgain(300);
}
function jarvisLine(who, text) {
  const line = element("p", text, who);
  jarvisLog.append(line);
  line.scrollIntoView({ block: "end" });
  return line;
}
const jarvisDay = date => date === iso() ? jarvisSay("今天", "today") :
  date === iso(new Date(new Date().setDate(new Date().getDate() + 1))) ? jarvisSay("明天", "tomorrow") :
    dayStart(date).toLocaleDateString(jarvisLanguage === "zh" ? "zh-CN" : "en-GB", { month: "long", day: "numeric", weekday: "long" });
const jarvisTime = time => {
  const total = mins(time), hour = Math.floor(total / 60), minute = total % 60;
  if (jarvisLanguage !== "zh") return time;
  const part = hour < 6 ? "凌晨" : hour < 11 ? "上午" : hour < 13 ? "中午" : hour < 18 ? "下午" : "晚上";
  return `${part}${hour > 12 ? hour - 12 : hour}点${minute === 30 ? "半" : minute ? minute + "分" : ""}`;
};
async function jarvisAdd(item, rule = "") {
  let busy = [];
  const id = crypto.randomUUID();
  const saved = await changeSoon(data => {
    const entry = { id, body: "", created: Date.now(), folder: "", date: "", time: "", done: "", photos: [], project: "", ...item };
    data.items.unshift(entry);
    if (rule) busy = applyRepeat(data, entry, null, rule, false);
  });
  if (!saved) throw Error(jarvisSay("保存失败，请再说一次。", "That could not be saved. Please say it again."));
  jarvisUndo = { id, added: JSON.stringify(state.items.find(entry => entry.id === id)) };
  return rule ? busy : id;
}
// Goals typed on the page but not saved yet stay there, next to the row that changed here.
async function changeJarvisGoals(date, edit) {
  const draft = goalDrafts.get(date), before = JSON.stringify(readGoals(state, date));
  if (!await changeSoon(data => { (data.goals ||= {})[date] = edit(readGoals(data, date)); })) return false;
  if (draft?.base === before) {
    draft.rows = edit(draft.rows);
    draft.base = JSON.stringify(readGoals(state, date));
    renderedGoalsKey = null;
    renderDailyGoal();
  }
  return true;
}
function jarvisNoteTitle(text) {
  return text.length > 40 ? { title: text.slice(0, 40), body: text } : { title: text };
}

async function actOnJarvis(plan) {
  const { type } = plan, close = () => jarvisDialog.close();
  if (type === "hello") return jarvisSay("我在，请说。", "I'm here. Go ahead.");
  if (type === "help") return jarvisSay(
    "你可以说：帮我安排今天；把开会改到四点；午餐12块；这个月花了多少；明天什么时候有空；记一下明天要买的东西；明天下午三点跟客户开会；提醒我交电费；今天有什么安排；开始会议；搜索报价；打开书架。",
    "Try: plan my day. Move the meeting to 4 pm. Lunch 12 dollars. How much did I spend this month? When am I free tomorrow? Take a note, buy milk. Meet the client tomorrow at 3 pm. Remind me to pay the bill. What's on today? Start a meeting. Search for quote. Open books.");
  if (type === "clock") return jarvisSay(`现在${jarvisTime(hhmm(nowMinutes()))}。`, `It is ${hhmm(nowMinutes())}.`);
  if (type === "date") return new Date().toLocaleDateString(jarvisLanguage === "zh" ? "zh-CN" : "en-GB", { dateStyle: "full" });
  if (type === "undo") {
    if (jarvisUndo?.expenses) {
      const ids = new Set(jarvisUndo.expenses);
      if (!await changeSoon(data => { data.expenses = data.expenses.filter(entry => !ids.has(entry.id)); })) return jarvisSay("撤销失败，请再试一次。", "That could not be undone. Please try again.");
      jarvisUndo = null;
      return jarvisSay("已撤销。", "Undone.");
    }
    if (!jarvisUndo) return jarvisSay("没有可以撤销的操作。", "There is nothing to undo.");
    if (jarvisUndo.plan) {
      const kept = await flushNotebook() && await undoPlan(jarvisUndo.plan);
      if (kept === false) return jarvisSay("撤销失败，请再试一次。", "That could not be undone. Please try again.");
      jarvisUndo = null;
      return kept ? jarvisSay(`已撤销，有${kept}条后来改过，我没有动。`, `Undone, except ${kept} that changed since.`) : jarvisSay("已撤销，回到原来的样子。", "Undone. Everything is as it was.");
    }
    const { id, added, date } = jarvisUndo, changed = jarvisSay("这条记录后来改过，我没有删除。请打开它处理。", "That entry has changed since, so I left it alone. Please open it to edit or delete it.");
    if (!await flushNotebook()) return jarvisSay("撤销失败，请再试一次。", "That could not be undone. Please try again.");
    if (date) {
      if (!readGoals(state, date).some(goal => JSON.stringify(goal) === added)) return changed;
      if (!await changeJarvisGoals(date, goals => {
        const last = goals.findLastIndex(goal => JSON.stringify(goal) === added);
        return goals.filter((_, index) => index !== last);
      })) {
        return jarvisSay("撤销失败，请再试一次。", "That could not be undone. Please try again.");
      }
    } else {
      if (JSON.stringify(state.items.find(entry => entry.id === id)) !== added) return changed;
      const series = state.items.find(entry => entry.id === id).repeat;
      if (!await changeSoon(data => {
        data.items = data.items.filter(entry => entry.id !== id && !(series && entry.repeat === series && entry.kind === 2));
        if (series) delete data.repeats[series];
      })) {
        return jarvisSay("撤销失败，请再试一次。", "That could not be undone. Please try again.");
      }
    }
    jarvisUndo = null;
    return jarvisSay("已撤销。", "Undone.");
  }
  if (type === "note") {
    await jarvisAdd({ kind: 0, ...jarvisNoteTitle(plan.title) });
    return jarvisSay("记好了。", "Noted.");
  }
  if (type === "todo") {
    await jarvisAdd({ kind: 1, title: plan.title });
    return jarvisSay(`已加入待办：${plan.title}。`, `Added to your tasks: ${plan.title}.`);
  }
  if (type === "goal") {
    const goal = { ...blankGoal(), title: plan.title };
    if (!await changeJarvisGoals(plan.date, goals => [...goals, goal])) {
      return jarvisSay("保存失败，请再说一次。", "That could not be saved. Please say it again.");
    }
    jarvisUndo = { date: plan.date, added: JSON.stringify(readGoals(state, plan.date).at(-1)) };
    return jarvisSay(`已写进${jarvisDay(plan.date)}的目标：${plan.title}。想要响铃提醒，请说一个时间。`,
      `Added to your goals for ${jarvisDay(plan.date)}: ${plan.title}. Say a time if you want an alert.`);
  }
  if (type === "plan") return draftPlan(plan);
  if (type === "whichTime") return draftPlan({ date: plan.date, tasks: [{ title: plan.title }] });
  if (type === "free") return describeFree(plan.date, plan.part);
  if (type === "event") {
    const duration = Math.min(Math.max(5, Math.round(plan.duration || 30)), 1440 - plan.minute), time = hhmm(plan.minute);
    const past = () => dayStart(plan.date).getTime() + plan.minute * 60000 < Date.now() - 60000;
    if (plan.repeat && past()) plan.date = repeatDates(plan.repeat, plan.date, iso(), addDays(iso(), 1100))[0];
    const busy = state.items.find(item => item.date === plan.date && item.time && mins(item.time) < plan.minute + duration &&
      plan.minute < mins(item.time) + durationOf(item));
    if (busy) return jarvisSay(`${jarvisDay(plan.date)}${jarvisTime(time)}已经有「${busy.title}」，请换个时间。`,
      `You already have "${busy.title}" ${jarvisDay(plan.date)} at ${time}. Please pick another time.`);
    if (past()) {
      return jarvisSay("这个时间已经过了，请换个时间。", "That time has passed. Please pick another.");
    }
    if (plan.repeat) {
      const left = await jarvisAdd({ kind: 2, title: plan.title, date: plan.date, time, duration }, plan.repeat);
      const name = repeatRules.find(([rule]) => rule === plan.repeat)[1];
      return jarvisSay(`已安排${name}：${jarvisTime(time)}，${plan.title}，从${jarvisDay(plan.date)}开始。`,
        `Scheduled ${plan.title} at ${time}, ${({ daily: "every day", weekdays: "every weekday", weekly: "every week", biweekly: "every two weeks", monthly: "every month", yearly: "every year" })[plan.repeat]}, starting ${jarvisDay(plan.date)}.`) +
        (left.length ? jarvisSay(`有${left.length}天那个时段已有安排，没有加。`, ` ${left.length} days were already taken and left out.`) : "");
    }
    await jarvisAdd({ kind: 2, title: plan.title, date: plan.date, time, duration });
    return jarvisSay(`已安排：${jarvisDay(plan.date)}${jarvisTime(time)}，${plan.title}。`, `Scheduled ${plan.title} ${jarvisDay(plan.date)} at ${time}.`);
  }
  if (type === "events") {
    const wanted = [...plan.entries].sort((a, b) => a.date.localeCompare(b.date) || a.minute - b.minute), done = [], taken = [];
    // Two things at the same moment share one entry.
    for (let index = wanted.length - 1; index > 0; index--) {
      const [first, second] = [wanted[index - 1], wanted[index]];
      if (first.date !== second.date || first.minute !== second.minute) continue;
      first.title += jarvisSay("、", ", ") + second.title;
      wanted.splice(index, 1);
    }
    const saved = await changeSoon(data => {
      done.length = taken.length = 0;
      wanted.forEach((entry, index) => {
        const next = wanted[index + 1], room = next?.date === entry.date ? next.minute - entry.minute : 1440 - entry.minute;
        const duration = Math.min(Math.max(5, Math.round(entry.duration || 30)), Math.max(room, 1)), end = entry.minute + duration;
        const busy = data.items.find(item => item.date === entry.date && item.time && !done.some(({ id }) => id === item.id) &&
          mins(item.time) < end && entry.minute < mins(item.time) + durationOf(item));
        if (busy) { taken.push({ ...entry, busy: busy.title }); return; }
        const item = { id: crypto.randomUUID(), kind: 2, title: entry.title, body: "", created: Date.now(), folder: "", date: entry.date, time: hhmm(entry.minute), duration, done: "", photos: [], project: "" };
        data.items.unshift(item);
        done.push({ id: item.id, item, before: null, after: JSON.stringify(item) });
      });
    });
    if (!saved) return jarvisSay("保存失败，请再说一次。", "That could not be saved. Please say it again.");
    let day = "";
    const list = done.map(({ item }) => {
      const name = item.date === day ? "" : jarvisDay(day = item.date);
      return jarvisSay(`${name}${jarvisTime(item.time)}，${item.title}`, `${name && name + " "}${item.time}, ${item.title}`);
    }).join(jarvisSay("；", "; "));
    if (done.length) jarvisUndo = { plan: done };
    return (done.length ? jarvisSay(`已安排${done.length}件：${list}。`, `Scheduled ${done.length}: ${list}.`) : "") + taken.map(entry =>
      jarvisSay(`${jarvisTime(hhmm(entry.minute))}的「${entry.title}」没有加，因为撞到「${entry.busy.slice(0, 20)}」。`, ` "${entry.title}" at ${hhmm(entry.minute)} was left out because of "${entry.busy.slice(0, 30)}".`)).join("");
  }
  if (type === "agenda") {
    const events = state.items.filter(item => item.date === plan.date && item.time && item.kind === 2)
      .sort((a, b) => a.time.localeCompare(b.time));
    const goals = readGoals(state, plan.date).filter(goal => goal.title && !goal.done);
    if (!events.length && !goals.length) return jarvisSay(`${jarvisDay(plan.date)}没有安排。`, `Nothing is planned ${jarvisDay(plan.date)}.`);
    const parts = [];
    if (events.length) parts.push(jarvisSay(`${jarvisDay(plan.date)}有${events.length}个安排：`, `You have ${events.length} ${jarvisDay(plan.date)}: `) +
      events.slice(0, 6).map(item => jarvisSay(`${jarvisTime(item.time)}，${item.title}`, `${item.time}, ${item.title}`)).join(jarvisSay("；", "; ")));
    if (goals.length) parts.push(jarvisSay("目标有：", "Goals: ") + goals.slice(0, 5).map(goal => goal.title).join(jarvisSay("、", ", ")));
    return parts.join(jarvisSay("。", ". ")) + jarvisSay("。", ".");
  }
  if (type === "todos") {
    const todos = state.items.filter(item => item.kind === 1);
    if (!todos.length) return jarvisSay("没有待办。", "You have no open tasks.");
    return jarvisSay(`有${todos.length}个待办：`, `You have ${todos.length} tasks: `) + todos.slice(0, 6).map(item => item.title).join(jarvisSay("、", ", ")) + jarvisSay("。", ".");
  }
  if (type === "read") {
    const note = state.items.filter(item => item.kind === 0).sort((a, b) => b.created - a.created)[0];
    return note ? `${note.title}。${note.body}`.slice(0, 1500) : jarvisSay("还没有笔记。", "There are no notes yet.");
  }
  if (type === "project") {
    const name = plan.project.toLowerCase();
    const project = projects().find(entry => entry.name.toLowerCase() === name) || projects().find(entry => entry.name.toLowerCase().includes(name));
    if (!project) return jarvisSay(`找不到「${plan.project}」这个项目。`, `I could not find the project "${plan.project}".`);
    await jarvisAdd({ kind: 0, project: project.id, ...jarvisNoteTitle(plan.title) });
    return jarvisSay(`已记到「${project.name}」。`, `Saved to ${project.name}.`);
  }
  if (type === "focus") {
    if (state.timer) return jarvisSay("专注计时已经在进行。", "A timer is already running.");
    if (!await begin("focus", 25)) return jarvisSay("没有开始，请再说一次。", "It did not start. Please say it again.");
    jarvisUndo = null;
    return jarvisSay("开始专注 25 分钟。", "Focus started for 25 minutes.");
  }
  if (type === "meeting") {
    const id = await startMeetingRecord(projectId || "");
    if (!id) return jarvisSay("保存失败，请再说一次。", "That could not be saved. Please say it again.");
    jarvisUndo = null;
    close();
    goToNote(id);
    return jarvisSay(canRecordMeeting() ? "会议开始了。" : "会议记录已打开。下载离线语音后就能录音转文字。",
      canRecordMeeting() ? "The meeting has started." : "The meeting notes are open. Download offline speech to record and transcribe.");
  }
  if (type === "open") {
    close();
    if (plan.view === 10) openWorkspaceMode("home");
    else show(plan.view);
    return jarvisSay("好的。", "Done.");
  }
  if (type === "search") {
    close();
    searchWorkspace(plan.query);
    return jarvisSay(`这是「${plan.query}」的搜索结果。`, `Here are the results for ${plan.query}.`);
  }
  if (type === "expense") return saveSpoken(plan.entries);
  if (type === "spent") return describeSpending(plan.range);
  if (type === "expenses") { close(); openExpenses(); return jarvisSay("好的。", "Done."); }
  if (["map", "here", "keep", "goto"].includes(type)) return placeSpoken(plan);
  if (type === "move") return moveSpoken(plan);
  if (type === "council") {
    jarvisDialog.close();
    openCouncil(plan.text, "", Boolean(plan.text));
    return jarvisSay("好，我叫大家一起讨论。", "OK, I am calling the group together.");
  }
  if (type === "ideas") {
    const about = readIdea(plan.text).topic, asked = /^(?:帮我|请)?(?:用)?(?:脑力激荡|头脑风暴|想(?:一?些)?点子|brainstorm)(?:一下)?$/i.test(plan.text);
    close();
    if (asked) { openBrainstorm(); return jarvisSay("写一句你想做的事。", "Write one line about what you want to do."); }
    return await saveIdeaNote(plan.text)
      ? jarvisSay(`「${about}」的点子模板做好了，已经打开。`, `The page of ideas for "${about}" is ready and open.`)
      : jarvisSay("没有保存成功，请再试一次。", "It was not saved. Please try again.");
  }
  if (type === "delete") {
    const query = plan.query.toLowerCase();
    const found = plan.only ? spokenMatches(plan).slice(0, 6) : !query && !plan.date ? [] : state.items.filter(item => (!plan.date || item.date === plan.date) && item.title.toLowerCase().includes(query)).slice(0, 6);
    if (!found.length) return jarvisSay("找不到这条记录。请说出标题，例如：删除买牛奶。", "I could not find that entry. Say its title, such as: delete buy milk.");
    setTimeout(() => {
      const list = element("div", "", "delete-choices");
      for (const item of found) {
        const row = element("div", "", "chat-line");
        row.append(element("span", [item.title, item.date && jarvisDay(item.date), item.time].filter(Boolean).join(" · ")),
          button(jarvisSay("删除", "Delete"), async () => { if (await trashItem(item.id)) row.remove(); }));
        list.append(row);
      }
      jarvisLog.append(list);
      list.scrollIntoView({ block: "end" });
    });
    return jarvisSay(`找到${found.length}条，请点「删除」确认。`, `I found ${found.length}. Tap Delete to confirm.`);
  }
  if (plan.change) return jarvisSay("我没听懂要改什么，所以没有动任何内容。你可以说：把做工改到10点；开会推迟半小时；取消明天三点的会。",
    "I did not catch what to change, so I left everything alone. Try: move the meeting to 4 pm. Postpone lunch by 30 minutes. Cancel the 3 pm meeting.");
  setTimeout(() => jarvisOffer(plan.text));
  const model = phoneAI?.status().state;
  if (["waiting", "downloading", "checking"].includes(model)) return jarvisSay("离线 AI 还在准备，好了我就能回答。", "The offline AI is still getting ready. After that I can answer.");
  if (model === "none" || model === "failed") return jarvisSay("要回答这类问题，请先点上面的「下载离线 AI」。", "To answer questions like this, first tap Download above.");
  if (model === "unsupported") return jarvisSay("这部手机的内存不够运行离线 AI。你可以交给 ChatGPT 回答，或存成笔记。", "This phone does not have enough memory for the offline AI. You can ask ChatGPT, or keep it as a note.");
  return jarvisSay("这个我还不会。你可以交给 ChatGPT 回答，或存成笔记。", "I can't do that yet. You can ask ChatGPT, or keep it as a note.");
}
function jarvisOffer(text) {
  const row = element("div", "", "feature-links");
  row.append(button("问 ChatGPT", async () => {
    try {
      await copyAIPrompt(text, "chatgpt");
      jarvisLine("jarvis-hint", jarvisSay("问题已复制，请在 ChatGPT 粘贴并发送。", "The question is copied. Paste it into ChatGPT and send it."));
    } catch {
      jarvisLine("jarvis-hint", jarvisSay("没有复制成功，请按住你的问题来复制。", "Copying did not work. Hold your question to copy it."));
    }
  }),
    button("存成笔记", async () => {
      let reply;
      try { reply = await actOnJarvis({ type: "note", title: text }); row.remove(); } catch (error) { reply = error.message; }
      answerJarvis(reply);
    }));
  jarvisLog.append(row);
}

const speakingNote = () => voiceOn && window.ownNotedEar?.status().state === "ready" ? jarvisSay("正在回答，你可以直接插话", "Speaking. Just talk to interrupt") : jarvisSay("正在回答", "Speaking");
// Says why an answer stays silent, once each time the assistant is opened.
let silenceExplained = false;
function explainSilence(text, help) {
  if (silenceExplained) return;
  silenceExplained = true;
  const line = jarvisLine("jarvis-hint", text);
  if (help) line.append(help);
}
// The second switch: answers are read aloud, or only shown. Turning it on says a sentence at once, so it can be checked.
let answerSound = true;
try { answerSound = localStorage.getItem("OwnNoted.answerSound") !== "0"; } catch {}
function soundSwitch(on) {
  answerSound = on;
  speedChoice();
  $("jarvisSound").setAttribute("aria-checked", String(on));
  $("jarvisSoundText").textContent = jarvisSay("回答声音", "Sound");
}
$("jarvisSound").onclick = async () => {
  soundSwitch(!answerSound);
  try { localStorage.setItem("OwnNoted.answerSound", answerSound ? "1" : "0"); } catch {}
  if (!answerSound) {
    if (jarvisOrb.dataset.state === "speaking") { interruptJarvis(); jarvisState("idle", voiceIdle()); }
    return;
  }
  if (["thinking", "speaking"].includes(jarvisOrb.dataset.state)) return;
  silenceExplained = false;
  answerJarvis(jarvisSay("好的，我会把回答读给你听。", "OK, I will read my answers aloud."));
};
const speedNames = () => [["1", jarvisSay("慢一点", "Slower")], ["1.15", jarvisSay("正常", "Normal")], ["1.3", jarvisSay("快一点", "Faster")]];
function speedChoice() {
  $("jarvisSpeed").setAttribute("aria-label", jarvisSay("说话速度", "Speaking speed"));
  $("jarvisSpeed").replaceChildren(...speedNames().map(([value, name]) => new Option(name, value)));
  $("jarvisSpeed").value = String(answerSpeed);
}
$("jarvisSpeed").onchange = () => {
  answerSpeed = Number($("jarvisSpeed").value);
  try { localStorage.setItem("OwnNoted.answerSpeed", String(answerSpeed)); } catch {}
  if (answerSound && !["thinking", "speaking"].includes(jarvisOrb.dataset.state)) answerJarvis(jarvisSay("好的，我用这个速度说话。", "OK, I will speak at this speed."));
};
function noVoice() {
  explainSilence(jarvisSay("手机没有读出声音，所以先用文字回答。请安装或选择中文语音，再打开一次「回答声音」试听。", "The phone did not read this aloud, so answers stay on the screen. Install or choose an English voice, then turn Sound on again to test it."),
    window.ownNotedVoiceSettings && button(jarvisSay("打开手机语音设置", "Open the phone's voice settings"), () => ownNotedVoiceSettings()));
}
// Whether an answer can be heard at all. The reason is told when it cannot.
function canBeHeard() {
  if (!answerSound) return false;
  if (!window.ownNotedSoundOff?.()) return true;
  explainSilence(jarvisSay("手机的媒体音量是 0，所以听不到回答。请按音量键调大。", "The media volume is 0, so you cannot hear the answer. Turn it up with the volume key."));
  return false;
}
// The voice of the phone or the computer. Tells whether something was read.
function systemSay(text) {
  return new Promise(resolve => {
    const voices = rankedVoices(jarvisLanguage).filter(voice => voice.localService);
    const first = (jarvisLanguage === "en" && voices.find(entry => /^en[-_]gb/i.test(entry.lang))) || voices[0];
    if (!first && !jarvisCanListen) { noVoice(); resolve(false); return; }
    // Signs that are only for the eye are not read.
    const words = text.replace(/[*#`_>|]+/g, " ");
    let run = 0;
    const say = voice => {
      const speech = new SpeechSynthesisUtterance(words), started = Date.now(), turn = ++run;
      if (voice) speech.voice = voice;
      // Some phones list no voices and still speak when asked for the language.
      speech.lang = voice?.lang || (jarvisLanguage === "zh" ? "zh-CN" : "en-US");
      speech.rate = answerSpeed;
      const failed = () => {
        if (turn !== run) return;
        // A listed voice may be broken or not downloaded. The phone's own choice is tried next.
        if (voice && jarvisCanListen) say(null); else { noVoice(); resolve(false); }
      };
      // Some engines report a long sentence as read without having made a sound.
      speech.onend = () => { if (turn === run) words.length > 12 && Date.now() - started < 250 ? failed() : resolve(true); };
      speech.onerror = failed;
      window.speechSynthesis.speak(speech);
    };
    say(first);
    // Never wait forever for a voice that does not report back.
    setTimeout(() => resolve(true), 4000 + text.length * 450);
  });
}
async function speakJarvis(text) {
  if (!canBeHeard()) return;
  const speaker = answerSpeaker(jarvisRun);
  speaker.hear(text, true);
  listenOverAnswer(() => text);
  await speaker.finished();
}

// While an answer is read aloud the microphone also hears the phone itself. Words that sound like the answer are its own voice.
const plainSound = sound => sound.replace(/^([zcs])h/, "$1").replace(/ng$/, "n");
function soundsOf(text) {
  const words = [...text.matchAll(/\p{Script=Han}|[a-z']+|\d+/giu)].map(match => ({ sound: match[0].toLowerCase(), at: match.index }));
  const letters = words.filter(word => /\p{Script=Han}/u.test(word.sound));
  if (letters.length) {
    PinyinPro.pinyin(letters.map(word => word.sound).join(""), { toneType: "none", type: "array" })
      .forEach((sound, index) => { if (letters[index]) letters[index].sound = plainSound(sound); });
  }
  return words;
}
const HUSH = /停|等一下|等等|别[说念读讲]|不要再?[说念读讲]|安静|闭嘴|够了|\b(?:stop|wait|quiet|enough|shut up)\b/i;
const ONLY_HUSH = /^(?:好了?|ok|okay)?[\s,，]*(?:你?先?停(?:一下|下来?|止)?|等一下|等等|别[说念读讲]了?|不要再?[说念读讲]了?|安静(?:一下)?|闭嘴|够了|stop(?: it| talking| reading)?|wait|(?:be )?quiet|(?:that'?s )?enough|shut up)[\s,，。.!！]*(?:了|吧|谢谢|please)?[。.!！]*$/i;
// Returns what the person said, or "" while only the answer itself was heard.
function saidOver(heard, answer) {
  const own = new Set(), sounds = soundsOf(answer).map(word => word.sound), words = soundsOf(heard);
  sounds.forEach((sound, index) => own.add(`${sound} ${sounds[index + 1]}`));
  const known = words.map((word, index) => own.has(`${words[index - 1]?.sound} ${word.sound}`) || own.has(`${word.sound} ${words[index + 1]?.sound}`));
  const quiet = heard.match(HUSH);
  if (quiet && !HUSH.test(answer)) return known.slice(0, 3).every(Boolean) && words.length > 3 ? heard.slice(quiet.index) : heard;
  let start = -1, length = 0;
  const mostlyNew = known.filter(echo => !echo).length >= words.length * 0.4;
  known.forEach((echo, index) => {
    length = echo ? 0 : length + 1;
    if (start < 0 && length >= (mostlyNew ? 3 : 4)) start = index - length + 1;
  });
  if (start < 0) return "";
  // Only a real stretch of the answer in front is cut away.
  return known.slice(0, start).filter(Boolean).length >= 3 ? heard.slice(words[start].at) : heard;
}
async function listenOverAnswer(answer) {
  if (!voiceOn || !window.ownNotedListenOver || ownNotedEar.status().state !== "ready" || meetingBusy()) return;
  let run = jarvisRun, caught = false;
  try { await loadExtra("pinyin.js"); } catch { return; }
  const notice = text => {
    const said = caught ? saidOver(text, answer()) || text : saidOver(text, answer());
    if (!said) return "";
    if (!caught) {
      caught = true;
      run = ++jarvisRun;
      stopPhoneAI();
      hushAnswer();
      jarvisState("listening", said);
    } else $("jarvisStatus").textContent = said;
    return said;
  };
  while (run === jarvisRun && (caught || jarvisOrb.dataset.state === "speaking")) {
    let heard;
    try { heard = await window.ownNotedListenOver(jarvisLanguage === "zh" ? "zh-CN" : "en-US", part => { if (run === jarvisRun) notice(part); }); } catch {
      if (caught && run === jarvisRun) jarvisState("idle", voiceIdle());
      return;
    }
    if (run !== jarvisRun) return;
    const said = notice(heard);
    if (!said) continue;
    if (ONLY_HUSH.test(said.trim())) { jarvisLine("jarvis-heard", said); jarvisState("idle", voiceIdle()); } else handleJarvis(said);
    return;
  }
}
async function answerJarvis(text) {
  const run = ++jarvisRun;
  // The usual listening would take the answer for a question.
  window.ownNotedStopListening?.();
  jarvisLine("jarvis-reply", text);
  jarvisState("speaking", speakingNote());
  await speakJarvis(text);
  if (run === jarvisRun) jarvisState("idle", voiceIdle());
  return run === jarvisRun;
}
async function handleJarvis(text) {
  jarvisLine("jarvis-heard", text);
  if (jarvisDraft && /^(?:确认|确定|可以|好的?|是的?|对|就这样|保存|yes|ok|okay|confirm|sure|save(?: it)?)(?:安排)?[。.!！]?$/i.test(text.trim())) return await answerJarvis(await saveDraft()) && jarvisDialog.open;
  if (jarvisDraft && /^(?:取消|不要了?|不用了?|no|cancel|discard)[。.!！]?$/i.test(text.trim())) {
    dropDraft();
    return await answerJarvis(jarvisSay("好，没有保存。", "OK, nothing was saved.")) && jarvisDialog.open;
  }
  const plan = understandJarvis(text);
  if (plan.type === "stop") { jarvisDialog.close(); return false; }
  if (plan.type === "unknown" && !plan.change && (desktopAI || phoneAIReady())) return await askPhoneAI(text) && jarvisDialog.open;
  jarvisState("thinking", jarvisSay("正在处理", "Working"));
  let reply;
  try { reply = await actOnJarvis(plan); } catch (error) { reply = error.message; }
  return await answerJarvis(reply) && jarvisDialog.open;
}
async function listenJarvis() {
  if (!jarvisCanListen) { $("jarvisText").focus(); return; }
  interruptJarvis();
  if (meetingBusy()) {
    endVoice();
    jarvisState("idle", jarvisSay("会议正在录音，请先结束录音，或打字告诉我", "A meeting is being recorded. Stop it first, or type"));
    return;
  }
  const run = jarvisRun, started = Date.now();
  voiceSwitch(true);
  jarvisState("listening", voiceNote || jarvisSay("正在听…", "Listening…"));
  let heard;
  try { heard = await window.ownNotedListen(jarvisLanguage === "zh" ? "zh-CN" : "en-US", part => {
    if (run === jarvisRun) $("jarvisStatus").textContent = part === "\u0001" ? jarvisSay("换了一个语音服务，请再说一次", "Using another speech service. Please say it again") : part;
  }); } catch (error) {
    if (run !== jarvisRun) return;
    const [reason, code] = error.message.split(":");
    const fault = {
      permission: jarvisSay("请在手机设置里允许 OwnNoted 使用麦克风", "Allow OwnNoted to use the microphone in the phone's settings"),
      missing: jarvisSay("这部手机没有可用的语音识别，请打字", "This phone has no speech recognition. Please type"),
      language: jarvisSay("手机的语音识别不支持这个语言，请换语言或打字", "Speech recognition does not support this language. Switch language or type"),
      network: navigator.onLine
        ? jarvisSay(`手机的语音服务连不上（代码 ${code}），正在再试。也可以先打字`, `The phone's speech service cannot connect (code ${code}). Trying again. You can also type`)
        : jarvisSay("现在没有网络，语音识别用不了。有网络后会继续听，可以先打字", "There is no connection for speech recognition. Listening goes on once there is one. You can type"),
      service: jarvisSay(`手机的语音服务出错（代码 ${code}），正在再试。也可以先打字`, `The phone's speech service failed (code ${code}). Trying again. You can also type`),
    }[reason];
    // Listening can never work in these cases, so the switch does not pretend that it does.
    if (["permission", "missing", "language"].includes(reason)) {
      endVoice();
      jarvisState("idle", fault);
      return;
    }
    if (fault) {
      voiceNote = fault;
      jarvisState("idle", fault);
      voiceAgain(Math.min(3000 * ++voiceFaults, 15000));
      return;
    }
    // Nobody spoke. A service that gives up at once gets a longer rest.
    voiceNote = "";
    voiceFaults = 0;
    $("jarvisStatus").textContent = jarvisSay("还在听，随时可以说", "Still listening. Speak whenever you like");
    voiceAgain(Date.now() - started < 1500 ? 2000 : 300);
    return;
  }
  if (run !== jarvisRun) return;
  voiceNote = "";
  voiceFaults = 0;
  handleJarvis(heard);
}
function openJarvis(listen = false) {
  $("jarvisMic").hidden = !jarvisCanListen;
  if (!state) { setTimeout(() => openJarvis(listen), 300); return; }
  if (!jarvisDialog.open) {
    for (const dialog of document.querySelectorAll("dialog[open]")) if (dialog !== jarvisDialog) return;
    jarvisDialog.showModal();
    starSky.start();
  }
  $("jarvisLanguage").value = jarvisLanguage;
  // Made ready now, so that the first answer does not wait for it.
  if (answerSound) window.ownNotedNaturalVoice?.warm();
  if (phoneAIReady()) phoneAI.warm?.();
  voiceSwitch(voiceOn);
  jarvisState("idle", jarvisCanListen ? voiceIdle() : jarvisSay("请打字告诉我", "Type what you need"));
  if (!jarvisLog.childElementCount) jarvisExamples();
  renderPhoneModel();
  if (listen && jarvisCanListen) listenJarvis();
}
function jarvisExamples() {
  const examples = jarvisLanguage === "zh" ? ["帮我安排今天", "今天有什么安排", "明天下午三点跟客户开会", "提醒我交电费", ...(phoneAIReady() ? ["帮我想三个省钱的方法"] : ["记一下买牛奶"])]
    : ["Plan my day", "What's on today", "Meet the client tomorrow at 3 pm", "Remind me to pay the bill", ...(phoneAIReady() ? ["Give me three ways to save money"] : ["Take a note buy milk"])];
  const row = element("div", "", "jarvis-examples");
  row.append(...examples.map(text => {
    const example = element("button", text);
    example.type = "button";
    example.onclick = () => { interruptJarvis(); handleJarvis(text); };
    return example;
  }));
  // The longer conversations about a note or a whole day have their own pages.
  const more = element("div", "", "jarvis-examples jarvis-more");
  for (const [label, page] of [[jarvisSay("问我的笔记", "Ask about a note"), () => openNoteAssistant(view === 1 ? notebookSelection : "")], [jarvisSay("当天目标建议", "Advice for the day"), () => show(9)], [jarvisSay("一起讨论一个决定", "Talk a decision over"), () => openCouncil()]]) {
    more.append(button(label, () => { jarvisDialog.close(); page(); }));
  }
  jarvisLog.replaceChildren(row, more);
}
// The sky is only a picture. Speaking starts with the microphone.
$("jarvisMic").onclick = () => {
  if (!voiceOn) { listenJarvis(); return; }
  endVoice();
  jarvisState("idle", voiceIdle());
};
$("jarvisClose").onclick = () => jarvisDialog.close();
jarvisDialog.onclose = () => { dropDraft(); endVoice(); clearTimeout(phoneModelTimer); phoneTalk.length = 0; silenceExplained = false; };
$("jarvisLanguage").onchange = () => { jarvisLanguage = $("jarvisLanguage").value; try { localStorage.setItem("OwnNoted.voiceLanguage", jarvisLanguage); } catch {} interruptJarvis(); jarvisExamples(); openJarvis(); };
$("jarvisForm").onsubmit = event => {
  event.preventDefault();
  const text = $("jarvisText").value.trim();
  if (!text) return;
  $("jarvisText").value = "";
  interruptJarvis();
  handleJarvis(text);
};
$("jarvisButton").onclick = () => openJarvis(true);
// The microphone rests while the app is away, and goes on when the person returns.
window.jarvisPaused = () => {
  voiceAway = true;
  clearTimeout(voiceTimer);
  if (["listening", "speaking"].includes(jarvisOrb.dataset.state)) { interruptJarvis(); jarvisState("idle", voiceIdle()); }
};
window.jarvisResumed = () => {
  if (!voiceAway) return;
  voiceAway = false;
  if (jarvisOrb.dataset.state === "idle") voiceAgain(300);
};
