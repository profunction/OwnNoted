// Jarvis listens, acts on the workspace and answers aloud.
const jarvisDialog = $("jarvisDialog"), jarvisLog = $("jarvisLog"), jarvisOrb = $("jarvisOrb");
const jarvisCanListen = Boolean(window.OwnNotedAndroid);
let jarvisRun = 0, jarvisUndo = null, jarvisLanguage = appLanguage === "zh-CN" ? "zh" : "en";
window.jarvisLanguageChanged = () => { jarvisLanguage = appLanguage === "zh-CN" ? "zh" : "en"; jarvisLog.replaceChildren(); };
const jarvisSay = (zh, en) => jarvisLanguage === "zh" ? zh : en;

// The voice switch is on for the whole spoken conversation, also while the answer is read aloud.
let voiceTalk = 0;
function voiceSwitch(on) {
  $("jarvisMic").setAttribute("aria-checked", String(on));
  $("jarvisMicText").textContent = on ? jarvisSay("语音开着", "Voice on") : jarvisSay("语音", "Voice");
}
function endVoice() {
  voiceTalk++;
  jarvisRun++;
  stopPhoneAI();
  window.ownNotedStopListening?.();
  window.speechSynthesis?.cancel();
  voiceSwitch(false);
}

function jarvisState(name, text) {
  jarvisOrb.dataset.state = name;
  jarvisOrb.style.removeProperty("--voice");
  starSky.changed();
  $("jarvisStatus").textContent = text;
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
async function jarvisAdd(item) {
  const id = crypto.randomUUID();
  const saved = await changeSoon(data => data.items.unshift({
    id, body: "", created: Date.now(), folder: "", date: "", time: "", done: "", photos: [], project: "", ...item,
  }));
  if (!saved) throw Error(jarvisSay("保存失败，请再说一次。", "That could not be saved. Please say it again."));
  jarvisUndo = { id, added: JSON.stringify(state.items.find(entry => entry.id === id)) };
  return id;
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
    "你可以说：帮我安排今天；明天什么时候有空；记一下明天要买的东西；明天下午三点跟客户开会；提醒我交电费；今天有什么安排；开始会议；搜索报价；打开书架。",
    "Try: plan my day. When am I free tomorrow? Take a note, buy milk. Meet the client tomorrow at 3 pm. Remind me to pay the bill. What's on today? Start a meeting. Search for quote. Open books.");
  if (type === "clock") return jarvisSay(`现在${jarvisTime(hhmm(nowMinutes()))}。`, `It is ${hhmm(nowMinutes())}.`);
  if (type === "date") return new Date().toLocaleDateString(jarvisLanguage === "zh" ? "zh-CN" : "en-GB", { dateStyle: "full" });
  if (type === "undo") {
    if (!jarvisUndo) return jarvisSay("没有可以撤销的操作。", "There is nothing to undo.");
    if (jarvisUndo.plan) {
      const kept = await flushNotebook() && await undoPlan(jarvisUndo.plan);
      if (kept === false) return jarvisSay("撤销失败，请再试一次。", "That could not be undone. Please try again.");
      jarvisUndo = null;
      return kept ? jarvisSay(`已撤销，有${kept}条后来改过，我没有动。`, `Undone, except ${kept} that changed since.`) : jarvisSay("已撤销，待办回到原来的样子。", "Undone. Your tasks are as they were.");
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
      if (!await changeSoon(data => { data.items = data.items.filter(entry => entry.id !== id); })) {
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
    const busy = state.items.find(item => item.date === plan.date && item.time && mins(item.time) < plan.minute + duration &&
      plan.minute < mins(item.time) + durationOf(item));
    if (busy) return jarvisSay(`${jarvisDay(plan.date)}${jarvisTime(time)}已经有「${busy.title}」，请换个时间。`,
      `You already have "${busy.title}" ${jarvisDay(plan.date)} at ${time}. Please pick another time.`);
    if (dayStart(plan.date).getTime() + plan.minute * 60000 < Date.now() - 60000) {
      return jarvisSay("这个时间已经过了，请换个时间。", "That time has passed. Please pick another.");
    }
    await jarvisAdd({ kind: 2, title: plan.title, date: plan.date, time, duration });
    return jarvisSay(`已安排：${jarvisDay(plan.date)}${jarvisTime(time)}，${plan.title}。`, `Scheduled ${plan.title} ${jarvisDay(plan.date)} at ${time}.`);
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
    return jarvisSay(desktopAI ? "会议开始了。" : "会议记录已打开。手机上还不能录音，请直接写重点。",
      desktopAI ? "The meeting has started." : "The meeting notes are open. Recording is not available on the phone yet.");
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
  if (type === "delete") {
    const query = plan.query.toLowerCase();
    const found = !query && !plan.date ? [] : state.items.filter(item => (!plan.date || item.date === plan.date) && item.title.toLowerCase().includes(query)).slice(0, 6);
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
  if (plan.change) return jarvisSay("取消、改时间和重复的安排，请在时间表里点开那条记录来改。我没有动任何内容。",
    "To cancel, move or repeat an entry, please open it in the timetable. I have not changed anything.");
  if (desktopAI) return askLocalAI(plan.text);
  setTimeout(() => jarvisOffer(plan.text));
  const model = phoneAI?.status().state;
  if (["waiting", "downloading", "checking"].includes(model)) return jarvisSay("离线 AI 还在准备，好了我就能回答。", "The offline AI is still getting ready. After that I can answer.");
  if (model === "none" || model === "failed") return jarvisSay("要回答这类问题，请先点上面的「下载离线 AI」。", "To answer questions like this, first tap Download above.");
  if (model === "unsupported") return jarvisSay("这部手机的内存不够运行离线 AI。你可以交给 ChatGPT 回答，或存成笔记。", "This phone does not have enough memory for the offline AI. You can ask ChatGPT, or keep it as a note.");
  return jarvisSay("这个我还不会。你可以交给 ChatGPT 回答，或存成笔记。", "I can't do that yet. You can ask ChatGPT, or keep it as a note.");
}
function jarvisOffer(text) {
  const row = element("div", "", "feature-links");
  row.append(button("问 ChatGPT", () => copyAIPrompt(text, "chatgpt")),
    button("存成笔记", async () => {
      let reply;
      try { reply = await actOnJarvis({ type: "note", title: text }); row.remove(); } catch (error) { reply = error.message; }
      answerJarvis(reply);
    }));
  jarvisLog.append(row);
}

// Says why an answer stays silent, once each time the assistant is opened.
let silenceExplained = false;
function explainSilence(text) {
  if (silenceExplained) return;
  silenceExplained = true;
  jarvisLine("jarvis-hint", text);
}
function speakJarvis(text) {
  return new Promise(resolve => {
    if (window.ownNotedSoundOff?.()) {
      explainSilence(jarvisSay("手机的媒体音量是 0，所以听不到回答。请按音量键调大。", "The media volume is 0, so you cannot hear the answer. Turn it up with the volume key."));
      resolve();
      return;
    }
    const voices = rankedVoices(jarvisLanguage).filter(voice => voice.localService);
    const voice = (jarvisLanguage === "en" && voices.find(entry => /^en[-_]gb/i.test(entry.lang))) || voices[0];
    if (!voice && !jarvisCanListen) { resolve(); return; }
    const speech = new SpeechSynthesisUtterance(text);
    if (voice) speech.voice = voice;
    // Some phones list no voices and still speak when asked for the language.
    speech.lang = voice?.lang || (jarvisLanguage === "zh" ? "zh-CN" : "en-US");
    speech.onend = resolve;
    speech.onerror = () => {
      explainSilence(jarvisSay("手机没有能用的中文声音，先用文字回答。可以到手机设置搜索「文字转语音」，安装中文语音。", "The phone has no usable English voice, so answers stay on the screen. Search the phone's settings for \"text-to-speech\" to install one."));
      resolve();
    };
    window.speechSynthesis.speak(speech);
    // Never wait forever for a voice that does not report back.
    setTimeout(resolve, 4000 + text.length * 450);
  });
}
async function answerJarvis(text) {
  const run = ++jarvisRun;
  jarvisLine("jarvis-reply", text);
  jarvisState("speaking", jarvisSay("正在回答", "Speaking"));
  await speakJarvis(text);
  if (run === jarvisRun) jarvisState("idle", jarvisSay("打开语音就能说话", "Turn on voice to speak"));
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
  if (plan.type === "unknown" && !plan.change && phoneAIReady()) return await askPhoneAI(text) && jarvisDialog.open;
  jarvisState("thinking", jarvisSay("正在处理", "Working"));
  let reply;
  try { reply = await actOnJarvis(plan); } catch (error) { reply = error.message; }
  return await answerJarvis(reply) && jarvisDialog.open;
}
async function listenJarvis() {
  const run = ++jarvisRun, talk = ++voiceTalk;
  stopPhoneAI();
  window.speechSynthesis?.cancel();
  if (!jarvisCanListen) { $("jarvisText").focus(); return; }
  voiceSwitch(true);
  jarvisState("listening", jarvisSay("正在听…", "Listening…"));
  let heard;
  try { heard = await window.ownNotedListen(jarvisLanguage === "zh" ? "zh-CN" : "en-US", part => {
    if (run === jarvisRun) $("jarvisStatus").textContent = part === "\u0001" ? jarvisSay("换了一个语音服务，请再说一次", "Using another speech service. Please say it again") : part;
  }); } catch (error) {
    if (run !== jarvisRun) return;
    voiceSwitch(false);
    const [reason, code] = error.message.split(":");
    jarvisState("idle", {
      silence: jarvisSay("没听到声音，打开语音再说一次", "I heard nothing. Turn on voice to try again"),
      permission: jarvisSay("请在手机设置里允许 OwnNoted 使用麦克风", "Allow OwnNoted to use the microphone in the phone's settings"),
      network: navigator.onLine
        ? jarvisSay(`手机的语音服务连不上（代码 ${code}）。可以先打字，或用键盘上的麦克风`, `The phone's speech service cannot connect (code ${code}). Type, or use the microphone on the keyboard`)
        : jarvisSay("现在没有网络，语音识别用不了，可以先打字", "There is no connection for speech recognition. You can type"),
      service: jarvisSay(`手机的语音服务出错（代码 ${code}）。可以先打字，或用键盘上的麦克风`, `The phone's speech service failed (code ${code}). Type, or use the microphone on the keyboard`),
      missing: jarvisSay("这部手机没有可用的语音识别，请打字", "This phone has no speech recognition. Please type"),
      language: jarvisSay("手机的语音识别不支持这个语言，请换语言或打字", "Speech recognition does not support this language. Switch language or type"),
    }[reason] || jarvisSay("没听清楚，打开语音再说一次", "I did not catch that. Turn on voice to try again"));
    return;
  }
  if (run !== jarvisRun) return;
  // Keep the conversation going until the user is silent or says stop.
  const more = await handleJarvis(heard);
  if (talk !== voiceTalk) return;
  if (more) listenJarvis();
  else voiceSwitch(false);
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
  voiceSwitch(false);
  jarvisState("idle", jarvisCanListen ? jarvisSay("打开语音就能说话", "Turn on voice to speak") : jarvisSay("请打字告诉我", "Type what you need"));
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
    example.onclick = () => { endVoice(); handleJarvis(text); };
    return example;
  }));
  jarvisLog.replaceChildren(row);
}
// The sky is only a picture. Speaking starts with the microphone.
$("jarvisMic").onclick = () => {
  if ($("jarvisMic").getAttribute("aria-checked") !== "true") { listenJarvis(); return; }
  endVoice();
  jarvisState("idle", jarvisSay("打开语音就能说话", "Turn on voice to speak"));
};
$("jarvisClose").onclick = () => jarvisDialog.close();
jarvisDialog.onclose = () => { dropDraft(); endVoice(); clearTimeout(phoneModelTimer); phoneTalk.length = 0; silenceExplained = false; };
$("jarvisLanguage").onchange = () => { jarvisLanguage = $("jarvisLanguage").value; endVoice(); jarvisExamples(); openJarvis(); };
$("jarvisForm").onsubmit = event => {
  event.preventDefault();
  const text = $("jarvisText").value.trim();
  if (!text) return;
  $("jarvisText").value = "";
  endVoice();
  handleJarvis(text);
};
$("jarvisButton").onclick = () => openJarvis(true);
// Leaving the app ends the conversation, so the microphone never stays on.
window.jarvisPaused = () => { if (["listening", "speaking"].includes(jarvisOrb.dataset.state)) { endVoice(); jarvisState("idle", jarvisSay("打开语音就能说话", "Turn on voice to speak")); } };
