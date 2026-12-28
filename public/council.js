// One main AI answers; when asked, branch AIs talk the question through first. One model plays them in turn: each gives a view, one
// looks for the weak points, and the main AI decides. LangGraph.js (MIT) runs the meeting.
const councilRoles = [
  ["market", "📈", "选品", "Market", "看需求、价钱和对手。说谁会买、这个价卖不卖得动。", "Look at demand, price and rivals. Say who would buy and whether the price works."],
  ["film", "🎬", "拍片", "Video", "想短视频怎么拍。给开头三秒的一句话和三个镜头。", "Plan the short video. Give the line for the first three seconds and three shots."],
  ["money", "🧮", "算账", "Money", "只用给的数字算每单赚多少、要卖几单才值得。没有数字就说缺哪一个。", "Use only the figures given: profit per sale and how many sales make it worthwhile. If a figure is missing, say which."],
  ["plan", "🗓️", "计划", "Planning", "把事情排成这个星期做得到的三步，写清哪一步先做。", "Turn it into three steps for this week and say which comes first."],
  ["doubt", "🔍", "挑毛病", "Doubt", "指出前面意见里最弱的两点和最大的风险，并说怎样小成本先试。", "Point out the two weakest points above and the biggest risk, and how to test cheaply first."],
];
const councilLeader = ["lead", "✦", "主 AI", "Main AI", "先用一句话说做不做，再说为什么，最后写「下一步」和三行，每行一件今天就能开始的小事。", "First say in one sentence whether to do it, then why, then write \"Next steps\" and three lines, each a small thing that can start today."];
// The app picks who joins from what the question is about; the person can change it.
function councilTeam(topic) {
  const sells = /卖|买|价|商品|生意|店|佣金|带货|sell|buy|price|product|shop|business/i.test(topic), films = /视频|短片|tiktok|拍|文案|带货|video|film|caption/i.test(topic);
  return [...(sells || films ? ["market"] : []), ...(films ? ["film"] : []), ...(sells ? ["money"] : []), ...(films ? [] : ["plan"]), "doubt"];
}
// The person's own agents can join, with the latest entries of their projects.
const councilOwn = () => (state.agents || []).slice(0, 6).map(agent => {
  const projects = new Set(agent.projects.map(project => project.id)), notes = state.items.filter(item => projects.has(item.project)).sort((a, b) => b.created - a.created).slice(0, 5).map(item => (item.body || item.title).replace(/\s+/g, " ").slice(0, 90));
  return ["own-" + agent.id, "🤖", agent.name, agent.name, `从「${agent.name}」的角度，用项目记录里的事实给意见。`, `Give your view as "${agent.name}", using facts from the project notes.`, notes.join("; ")];
});
const councilName = role => `${role[1]} ${copyForLanguage(role[2], role[3], role[3])}`;
const councilHan = text => /\p{Script=Han}/u.test(text);
function councilAsk() {
  if (phoneAIReady()) return (rules, question, show) => phoneAI.ask(rules, [], question, text => show(plainAnswer(text)));
  if (isDesktopWorkspace()) return (rules, question) => askLocalAI(rules + "\n\n" + question);
  return null;
}
const councilRules = (role, han) => han
  ? `你是讨论小组里的「${role[2]}」。${role[4]}用简体中文，最多五句，直接说。你不能上网，不知道最新行情；不要编造数字，不确定就说要去查。`
  : `You are "${role[3]}" in a small discussion group. ${role[5]} At most five sentences, straight to the point. You cannot go online and do not know the current market; never invent figures, say what must be checked.`;
function councilPrompt(topic, facts, team) {
  const han = councilHan(topic), roles = [...team, councilLeader];
  return (han ? "请你一个人扮演下面的小组，轮流讨论这个问题。每人最多五句，后面的人要回应前面的人。不要编造数字，不确定就说要查。\n" : "Play the group below and discuss this question in turn. At most five sentences each, and answer one another. Never invent figures; say what must be checked.\n")
    + roles.map(role => `- ${han ? role[2] : role[3]}: ${han ? role[4] : role[5]}`).join("\n") + `\n\n${han ? "问题" : "Question"}: ${topic}` + (facts ? `\n${han ? "资料" : "Facts"}: ${facts}` : "");
}
// LangGraph runs the meeting: every helper is a node, and after each one it decides whether to go on.
async function councilTalk(roles, speak, goOn) {
  await loadExtra("langgraph.js");
  const { StateGraph, Annotation, START, END } = langGraph;
  const graph = new StateGraph(Annotation.Root({ turn: Annotation() }));
  roles.forEach((role, index) => graph.addNode("helper-" + index, async () => { await speak(role, index); return { turn: index }; }));
  graph.addEdge(START, "helper-0");
  roles.forEach((role, index) => graph.addConditionalEdges("helper-" + index, () => index + 1 < roles.length && goOn() ? "helper-" + (index + 1) : END, index + 1 < roles.length ? ["helper-" + (index + 1), END] : [END]));
  await graph.compile().invoke({ turn: 0 }, { recursionLimit: roles.length + 5 });
}
// The leader's lines after "next steps" become tasks.
function councilSteps(text) {
  const at = text.search(/下一步|next steps?/i);
  if (at < 0) return [];
  return text.slice(at).split("\n").slice(1).map(line => line.replace(/^\s*(?:[-•*]|\d+[.、)）])\s*/, "").trim()).filter(line => line.length > 1 && line.length < 160).slice(0, 5);
}
let councilRun = 0, councilBusy = false, councilTeamOn = false, councilFacts = "";
const councilChat = [], councilPicked = new Map();
function councilDialog() {
  let dialog = $("councilDialog");
  if (dialog) return dialog;
  dialog = document.createElement("dialog");
  dialog.id = "councilDialog";
  dialog.setAttribute("aria-labelledby", "councilTitle");
  dialog.addEventListener("close", stopCouncil);
  document.body.append(dialog);
  return dialog;
}
function stopCouncil() {
  councilRun++;
  if (councilBusy) phoneAI?.stop();
  councilBusy = false;
}
// One main AI answers. With the branches on, it first lets them talk and then decides.
function openCouncil(topic = "", facts = "", start = false, together = Boolean(topic)) {
  stopCouncil();
  const dialog = councilDialog(), ask = councilAsk(), page = element("div", "", "council");
  councilFacts = facts;
  councilTeamOn = together;
  councilPicked.clear();
  const head = element("header", "", "council-head"), title = element("h2", tr("主 AI")), fresh = button("新对话", () => { councilChat.length = 0; openCouncil(); }), close = button("✕", () => dialog.close());
  title.id = "councilTitle";
  close.setAttribute("aria-label", tr("关闭"));
  head.append(close, title, fresh);
  const log = element("div", "", "council-log"), status = element("p", "", "workspace-status"), team = element("div", "", "council-team");
  log.setAttribute("aria-live", "polite");
  status.setAttribute("role", "status");
  const form = element("form", "", "council-form"), question = document.createElement("textarea"), send = element("button", "↑", "council-send"), branch = button("", () => { councilTeamOn = !councilTeamOn; draw(); }, "council-branch");
  Object.assign(question, { rows: 1, maxLength: 600, value: topic, placeholder: tr("问什么都可以") });
  question.setAttribute("aria-label", tr("问主 AI"));
  const everyone = [...councilRoles.slice(0, -1), ...councilOwn(), councilRoles.at(-1)];
  const members = text => { const auto = councilTeam(text + councilFacts); return everyone.filter(role => councilPicked.get(role[0]) ?? auto.includes(role[0])); };
  const fit = () => { question.style.height = "auto"; question.style.height = Math.min(question.scrollHeight, 130) + "px"; };
  const draw = () => {
    branch.textContent = tr("分支讨论");
    branch.prepend(workspaceIcon("users"));
    branch.setAttribute("aria-pressed", String(councilTeamOn));
    team.hidden = !councilTeamOn;
    const joined = members(question.value);
    team.replaceChildren(...everyone.map(role => {
      const chip = button("", () => { councilPicked.set(role[0], !members(question.value).includes(role)); draw(); });
      chip.textContent = councilName(role);
      chip.setAttribute("aria-pressed", String(joined.includes(role)));
      return chip;
    }));
    send.textContent = councilBusy ? "■" : "↑";
    send.setAttribute("aria-label", tr(councilBusy ? "停止" : "发送"));
  };
  const bubble = (text, className) => { const box = element("div", text, className); log.querySelector(".council-hello")?.remove(); log.append(box); box.scrollIntoView({ block: "end" }); return box; };
  // The end of an answer: what can be done with it.
  const offer = (answer, text, said, alone) => {
    const steps = councilSteps(answer), row = element("div", "", "council-offers");
    if (steps.length) {
      const add = button("下一步加进待办", async () => {
        add.disabled = true;
        const added = await changeSoon(data => { for (const title of [...steps].reverse()) data.items.unshift({ id: crypto.randomUUID(), kind: 1, title, body: text, created: Date.now(), folder: "" }); });
        status.textContent = tr(added ? "已加进待办。" : "保存失败，请重试");
        add.disabled = added;
      });
      row.append(add);
    }
    if (alone) row.append(button("叫分支一起讨论", () => { councilTeamOn = true; talk(text); }));
    row.append(button("存成笔记", () => { dialog.close(); saveAIResult(`${tr("AI 讨论")} · ${text.slice(0, 50)}`, said.map(([name, view]) => `${name}\n${view}`).join("\n\n"), status); }));
    log.append(row);
    row.scrollIntoView({ block: "end" });
  };
  const web = async (provider, text, together) => {
    try { await copyAIPrompt(together ? councilPrompt(text, councilFacts, members(text)) : text + (councilFacts ? `\n${councilFacts}` : ""), provider); status.textContent = tr("已复制，在 AI 网页贴上再发送。"); }
    catch { status.textContent = tr("无法复制文案，请自己复制。"); }
  };
  const talk = async text => {
    text = text.trim();
    if (!text || councilBusy) return;
    const run = ++councilRun, together = councilTeamOn, han = councilHan(text), said = [], team = together ? members(text) : [], roles = [...team, councilLeader];
    const alive = () => run === councilRun && dialog.open;
    let stopped = "";
    bubble(text, "council-me");
    question.value = "";
    fit();
    status.textContent = "";
    if (!ask) {
      const row = element("div", "", "council-offers");
      row.append(button("用 ChatGPT 讨论", () => web("chatgpt", text, together)), button("用 DeepSeek 讨论", () => web("deepseek", text, together)));
      if (window.OwnNotedAndroid) row.append(button("下载离线 AI", () => { dialog.close(); openJarvis(); }));
      bubble(tr(window.OwnNotedAndroid ? "手机里还没有离线 AI。下载一次，以后就能直接在这里聊；现在也可以用网页版 AI。" : "这里没有离线 AI，会把整理好的问题交给网页版 AI。"), "council-say is-lead");
      log.append(row);
      return;
    }
    councilBusy = true;
    draw();
    const speak = async (role, index) => {
      const main = role === councilLeader, card = element("article", "", main ? "council-say is-lead" : "council-say is-branch"), words = element("p", tr("正在想…"));
      card.append(element("b", main ? `✦ ${tr("主 AI")}` : councilName(role)), words);
      log.append(card);
      if (together) status.textContent = `${index + 1} / ${roles.length}`;
      card.scrollIntoView({ block: "end" });
      // A phone's model remembers little, so each earlier view is shortened.
      const heard = said.map(([name, view]) => `${name}: ${view.slice(0, 260)}`).join("\n"), before = councilChat.slice(-4).map(line => line.slice(0, 260)).join("\n");
      const prompt = [before && `${han ? "之前聊过" : "Earlier"}:\n${before}`, `${han ? "问题" : "Question"}: ${text}`, councilFacts && `${han ? "资料" : "Facts"}: ${councilFacts.slice(0, 500)}`, role[6] && `${han ? "你负责的项目记录" : "Your project notes"}: ${role[6]}`, heard && `${han ? "大家刚才说" : "Said so far"}:\n${heard}`].filter(Boolean).join("\n");
      try {
        const rules = main && !together ? phoneInstructions(text) : councilRules(role, han);
        const answer = plainAnswer(await ask(rules, prompt, part => { if (alive() && part) { words.textContent = part; card.scrollIntoView({ block: "end" }); } }));
        if (!alive()) return;
        if (!answer) throw Error("failed");
        words.textContent = answer;
        said.push([main ? tr("主 AI") : han ? role[2] : role[3], answer]);
      } catch (error) {
        if (!alive()) return;
        words.textContent = tr("这位没有回答成功。");
        if (error.message === "memory" || !phoneAI) stopped = error.message === "memory" ? tr("手机内存不够，请关掉其他应用再试。") : error.message;
      }
    };
    try { await councilTalk(roles, speak, () => alive() && !stopped); }
    catch (error) { stopped ||= error.message; }
    if (run !== councilRun) return;
    councilBusy = false;
    draw();
    if (stopped) { status.textContent = stopped; return; }
    const answer = said.at(-1)?.[1];
    if (!answer) { status.textContent = tr("没有讨论成功，请再试一次。"); return; }
    councilChat.push(`${han ? "用户" : "User"}: ${text}`, `${han ? "主 AI" : "Main AI"}: ${answer}`);
    status.textContent = together ? tr("讨论好了。这是 AI 的意见，重要的数字请自己查。") : "";
    offer(answer, text, [[tr("问题"), text], ...said], !together);
  };
  const go = () => {
    if (councilBusy) { stopCouncil(); draw(); status.textContent = tr("已停止。"); return; }
    if (!question.value.trim()) { question.focus(); return; }
    talk(question.value);
  };
  question.oninput = () => { fit(); if (councilTeamOn) draw(); };
  question.onkeydown = event => { if (event.key === "Enter" && !event.shiftKey && !event.isComposing && matchMedia("(pointer: fine)").matches) { event.preventDefault(); go(); } };
  form.onsubmit = event => { event.preventDefault(); go(); };
  send.type = "submit";
  const tools = element("div", "", "council-tools");
  tools.append(branch, send);
  form.append(team, question, tools);
  const hello = element("div", "", "council-hello");
  hello.append(element("span", "✦", "council-star"), element("h3", tr("想一起想清楚什么？")), element("p", tr("平时由主 AI 回答。打开「分支讨论」，它会叫几位分支 AI 各说看法，再给你结论。")));
  if (!topic) for (const example of ["要不要卖年饼", "这个月怎样省钱", "怎样拍第一条带货视频"]) hello.append(button(example, () => { question.value = tr(example); fit(); draw(); question.focus(); }));
  log.append(hello);
  draw();
  page.append(head, log, status, form);
  dialog.replaceChildren(page);
  if (!dialog.open) dialog.showModal();
  fit();
  if (start && topic) talk(topic);
}
const productFacts = product => `${product.name} · ${tr("售价")} ${money(product.price || 0)} · ${tr("佣金")} ${product.rate || 0}% · ${tr("每单赚")} ${money(saleEarns(product))}${product.note ? " · " + product.note : ""}`;
