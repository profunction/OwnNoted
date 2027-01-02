// Questions that are not commands go to an AI model that runs inside the phone. Only the Android app has it.
const phoneAI = window.ownNotedAI, phoneTalk = [];
let phoneModelTimer = 0;

const phoneAIReady = () => phoneAI?.status().state === "ready";
const phoneSize = bytes => bytes < 1e9 ? `${Math.round(bytes / 1e6)} MB` : `${(bytes / 1e9).toFixed(1)} GB`;

// Pairs of characters find related notes in Chinese as well as in English.
function phonePairs(text) {
  const plain = toSimplified(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ");
  return new Set(plain.split(" ").flatMap(word => /\p{Script=Han}/u.test(word)
    ? Array.from(word).slice(1).map((_, index) => word.slice(index, index + 2)) : word.length > 2 ? [word] : []));
}
function phoneNotes(question) {
  const wanted = phonePairs(question);
  return state.items.filter(item => item.kind === 0).map(item => {
    const title = phonePairs(item.title), body = phonePairs(item.body.slice(0, 3000));
    let score = 0;
    for (const pair of wanted) score += title.has(pair) ? 3 : body.has(pair) ? 1 : 0;
    return { item, score };
  }).filter(entry => entry.score > 1).sort((a, b) => b.score - a.score || b.item.created - a.item.created).slice(0, 2)
    .map(({ item }) => `${item.title}: ${item.body.replace(/\s+/g, " ").slice(0, 240)}`);
}
function phoneInstructions(question) {
  const chinese = /\p{Script=Han}/u.test(question), say = (zh, en) => chinese ? zh : en;
  const day = offset => { const date = new Date(); date.setDate(date.getDate() + offset); return date; };
  const names = [say("今天", "Today"), say("明天", "Tomorrow")], plans = [];
  // The phone reads all of this before its first word, so the rest of the week and the tasks come only when they are asked about.
  const week = /周|星期|礼拜|后天|几时|什么时候|哪天|最近|下个?月|这个月|week|when|day\b/i.test(question);
  for (let offset = 0; offset < (week ? 7 : 2); offset++) {
    const date = day(offset), key = iso(date);
    const label = names[offset] || date.toLocaleDateString(chinese ? "zh-CN" : "en-GB", { month: "long", day: "numeric", weekday: "long" });
    const entries = state.items.filter(item => item.kind === 2 && item.date === key && item.time)
      .sort((a, b) => a.time.localeCompare(b.time)).slice(0, 8).map(item => `${item.time} ${item.title}`)
      .concat(readGoals(state, key).filter(goal => goal.title && !goal.done).slice(0, 5).map(goal => goal.title));
    if (entries.length || offset < 2) plans.push(`${label}: ${entries.join(say("；", "; ")) || say("没有安排", "nothing planned")}`);
  }
  const todos = state.items.filter(item => item.kind === 1).slice(0, 5).map(item => item.title.slice(0, 40));
  const notes = phoneNotes(question);
  const now = new Date().toLocaleString(chinese ? "zh-CN" : "en-GB", { dateStyle: "full", timeStyle: "short" });
  return [
    say("你是 OwnNoted 里的私人助手，在用户的手机上离线运行。用简体中文回答，像朋友说话。第一句就直接回答，最多两三句，用户要求详细才多说。回答会读出来，所以不用标题、列表、符号和英文。",
      "You are the personal assistant inside OwnNoted, running offline on the user's phone. Answer in English, like a helpful friend. Answer in the first sentence, and use two or three at most unless more is asked for. The answer is read aloud, so use no headings, lists or symbols."),
    say("你不能上网，不知道最新消息。不确定就说不知道，不要编造。你不能自己保存或修改记录，所以不要说已经帮用户记下或安排好。用户想记录时，请他说「记一下」或「提醒我」；想排时间时，请他说「帮我安排今天」。",
      "You cannot go online and do not know recent news. If you are unsure, say so and never invent facts. You cannot save or change entries, so never say that you did. To save something, the user can say \"take a note\", \"remind me\" or \"plan my day\"."),
    say(`现在是${now}。下面是用户自己的资料，只在跟问题有关时使用。`, `It is ${now}. Below is the user's own information. Use it only when it is relevant.`),
    ...plans,
    say("待办: ", "Tasks: ") + (todos.join(say("；", "; ")) || say("没有", "none")),
    ...(notes.length ? [say("相关笔记:", "Related notes:"), ...notes] : []),
  ].join("\n").slice(0, 1800);
}
const plainAnswer = text => text.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").replace(/\*\*|__|^#+\s*|`/gm, "").replace(/^\s*[*-]\s+/gm, "• ").trim();

let answerBeingWritten = false;
async function askPhoneAI(question) {
  const run = ++jarvisRun, started = Date.now();
  let line = null, speaker = null;
  jarvisState("thinking", jarvisSay("正在想…第一次会比较慢", "Thinking… The first answer takes longer"));
  const show = text => {
    text = plainAnswer(text);
    if (run !== jarvisRun || !text) return;
    line ||= jarvisLine("jarvis-reply", "");
    line.textContent = text;
    line.scrollIntoView({ block: "end" });
    aloud(text, false);
  };
  // The first sentence is read while the next ones are still being written.
  let latest = "";
  const aloud = (text, done) => {
    latest = text;
    if (document.hidden || !(speaker || readyToSay(text, 0, done).chunks.length) || !(speaker || canBeHeard())) return;
    const begins = !speaker;
    speaker ||= answerSpeaker(run);
    speaker.hear(text, done);
    if (!begins) return;
    console.info(`First words after ${Date.now() - started} ms`);
    jarvisState("speaking", speakingNote());
    listenOverAnswer(() => latest);
  };
  // Seconds that count up show that the phone is still at work.
  const ticking = setInterval(() => {
    if (run !== jarvisRun) { clearInterval(ticking); return; }
    const seconds = Math.round((Date.now() - started) / 1000);
    if (!line) $("jarvisStatus").textContent = jarvisSay(`正在想… ${seconds} 秒。手机离线回答，可能要半分钟`, `Thinking… ${seconds} s. An offline answer can take half a minute`);
  }, 1000);
  let answer;
  answerBeingWritten = true;
  try {
    answer = plainAnswer(await (desktopAI ? talkToLocalAI(question, show) : phoneAI.ask(phoneInstructions(question), phoneTalk.slice(-2), question.slice(0, 1000), show)));
    if (!answer) throw Error("failed");
  } catch (error) {
    clearInterval(ticking);
    if (run !== jarvisRun) return false;
    answerBeingWritten = false;
    line?.remove();
    hushAnswer();
    if (desktopAI) return answerJarvis(error.message);
    return answerJarvis(error.message === "memory"
      ? jarvisSay("手机内存不够，离线 AI 被关掉了。请先关掉其他应用再试。你的笔记没有受影响。", "The phone ran out of memory, so the offline AI was closed. Close other apps and try again. Your notes are not affected.")
      : jarvisSay("这次没有回答成功，请再问一次。", "That did not work. Please ask again."));
  }
  clearInterval(ticking);
  if (run !== jarvisRun) return false;
  answerBeingWritten = false;
  show(answer);
  aloud(answer, true);
  phoneTalk.push(question.slice(0, 400), answer.slice(0, 600));
  console.info(`Offline AI answered in ${Date.now() - started} ms`);
  const row = element("div", "", "feature-links");
  row.append(button(jarvisSay("存成笔记", "Keep as a note"), async () => {
    let reply;
    try {
      await jarvisAdd({ kind: 0, title: question.slice(0, 60), body: answer });
      row.remove();
      reply = jarvisSay("记好了。", "Noted.");
    } catch (error) { reply = error.message; }
    answerJarvis(reply);
  }));
  jarvisLog.append(row);
  row.scrollIntoView({ block: "end" });
  // An answer that arrives after leaving the app waits on the screen in silence.
  if (document.hidden) {
    jarvisState("idle", voiceIdle());
    return false;
  }
  await speaker?.finished();
  if (run !== jarvisRun) return false;
  jarvisState("idle", voiceIdle());
  return true;
}
function stopPhoneAI() {
  if (!answerBeingWritten) return;
  answerBeingWritten = false;
  if (desktopAI) localTalk?.abort(); else phoneAI?.stop();
}

// One box per model that can be downloaded: the phone's own ear, and the AI.
function renderModelBox(box, store, texts) {
  const model = store?.status();
  box.hidden = !model || model.state === "unsupported" || !texts[model.state === "ready" ? "ready" : "none"];
  if (box.hidden) return false;
  const { state: step, total, done, mobile } = model;
  box.dataset.state = step;
  const text = {
    failed: jarvisSay("下载没有完成，请再试一次。", "The download did not finish. Please try again."),
    waiting: mobile ? jarvisSay("等待网络继续下载…", "Waiting for a connection to continue…") : jarvisSay("等待 Wi-Fi 继续下载…", "Waiting for Wi-Fi to continue…"),
    downloading: jarvisSay(`正在下载${texts.title}：${phoneSize(done)} / ${phoneSize(total)}。可以先离开。`, `Downloading ${texts.title}: ${phoneSize(done)} of ${phoneSize(total)}. You can leave this page.`),
    checking: jarvisSay("正在检查文件…", "Checking the file…"),
  }[step] || texts[step](model);
  const parts = [element("p", text)];
  if (step === "downloading" && total) {
    const bar = element("progress", "");
    bar.max = total;
    bar.value = done;
    bar.setAttribute("aria-label", text);
    parts.push(bar);
  }
  const download = overMobile => {
    const problem = store.download(overMobile);
    renderPhoneModel();
    if (problem === "space") box.querySelector("p").textContent = jarvisSay(`手机空间不够，请先空出约 ${phoneSize(total * 1.5 + 5e8)}。`, `Not enough space. Free about ${phoneSize(total * 1.5 + 5e8)} first.`);
  };
  if (step === "none" || step === "failed") parts.push(button(jarvisSay("用 Wi-Fi 下载", "Download over Wi-Fi"), () => download(false)),
    button(jarvisSay("用手机流量下载", "Use mobile data"), () => download(true)));
  if (step === "waiting" && !mobile) parts.push(button(done ? jarvisSay("改用手机流量（重新下载）", "Use mobile data (starts again)") : jarvisSay("改用手机流量", "Use mobile data"), () => download(true)));
  if (step === "waiting" || step === "downloading") parts.push(button(jarvisSay("取消", "Cancel"), () => {
    // It may have finished a moment ago. A finished model stays.
    if (store.status().state !== "ready") store.delete();
    setTimeout(renderPhoneModel, 300);
  }));
  box.replaceChildren(...parts);
  return ["waiting", "downloading", "checking"].includes(step);
}
function renderPhoneModel() {
  clearTimeout(phoneModelTimer);
  const ear = renderModelBox($("jarvisEar"), window.ownNotedEar, {
    title: jarvisSay("离线语音", "offline speech"),
    none: ({ total }) => jarvisSay(`下载离线语音（${phoneSize(total)}），不用网络也能听懂你说话，而且更稳定。`, `Download offline speech (${phoneSize(total)}). It understands you without a connection, and more reliably.`),
  });
  const mind = renderModelBox($("jarvisModel"), phoneAI, {
    title: jarvisSay("离线 AI", "the offline AI"),
    none: ({ name, total }) => jarvisSay(`下载离线 AI，就能问我任何问题。${name}，${phoneSize(total)}，只需下载一次。用手机流量可能会另外收费。`,
      `Download the offline AI to ask me anything. ${name}, ${phoneSize(total)}, only once. Mobile data may cost extra.`),
    ready: ({ name }) => jarvisSay(`离线 AI 已就绪（${name}）。它可能会答错，重要的事请再确认。`, `The offline AI is ready (${name}). It can be wrong, so check anything important.`),
  });
  if (jarvisDialog.open && (ear || mind)) phoneModelTimer = setTimeout(renderPhoneModel, 1500);
}
