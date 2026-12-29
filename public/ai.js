const adviceSites = {
  chatgpt: "https://chatgpt.com/",
  deepseek: "https://chat.deepseek.com/",
  tiktok: "https://www.tiktok.com/tiktokstudio/upload",
};

const offlineAI = () => typeof readOfflineSnapshot === "function";
const desktopAI = location.protocol === "ownnoted:";
const windowsAI = desktopAI && /^win/i.test(navigator.userAgentData?.platform || navigator.platform);

function aiConnectionMessage(result) {
  if (result.ready) return tr("本机模型已就绪") + (result.model ? " · " + result.model : "");
  if (result.code === "model_missing") return tr("请下载模型") + " · " + result.model;
  return tr("本机模型服务未连接");
}

async function askLocalAI(question, noteId = "", task = "") {
  const result = await fetch("/api/ask", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, noteId, ...(task && { task }) }),
  });
  const data = await result.json();
  if (result.ok && typeof data.answer === "string" && data.answer.trim()) return data.answer.trim();
  if (data.code === "note_missing") throw Error(tr("找不到这篇笔记，请重新选择"));
  if (data.code === "model_missing" || data.code === "service_unavailable") throw Error(aiConnectionMessage(data));
  throw Error(tr("请检查本地模型服务"));
}

// The same model, with its words shown while they are written.
let localTalk = null;
async function talkToLocalAI(question, show) {
  const talk = localTalk = new AbortController();
  const result = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, signal: talk.signal, body: JSON.stringify({ question, noteId: "", task: "talk" }) });
  if (!result.ok) {
    const data = await result.json();
    throw Error(["model_missing", "service_unavailable"].includes(data.code) ? aiConnectionMessage(data) : tr("请检查本地模型服务"));
  }
  const reader = result.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    show(text += value);
  }
  if (!text.trim()) throw Error(tr("请检查本地模型服务"));
  return text;
}

async function copyAIPrompt(prompt, provider = "") {
  if (desktopAI) {
    const response = await fetch("/api/advice-link", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, provider }),
    });
    if (!response.ok) throw Error("Clipboard handoff failed");
    return;
  }
  // Copying starts first, because it is refused once the other page is in front.
  const copied = navigator.clipboard.writeText(prompt);
  if (provider) window.open(adviceSites[provider], "_blank", "noopener,noreferrer");
  await copied;
}

function previewAIPrompt(prompt) {
  const box = document.createElement("textarea");
  box.rows = 9;
  box.value = prompt;
  box.readOnly = true;
  box.setAttribute("aria-label", tr("AI 提示词"));
  const controls = element("div", "", "feature-links");
  const copy = provider => async () => {
    try {
      await copyAIPrompt(box.value, provider);
      $("libraryStatus").textContent = tr(provider ? "已复制提示词，请在 AI 网页粘贴并发送。" : "已复制提示词");
    } catch {
      box.focus();
      box.select();
      $("libraryStatus").textContent = tr("提示词已选中，可以手动复制。");
    }
  };
  controls.append(button("只复制提示词", copy("")), button("打开 ChatGPT", copy("chatgpt")),
    button("打开 DeepSeek", copy("deepseek")));
  dialogContent("查看提示词和资料", box, controls);
}

function aiConnectionControls() {
  const controls = element("div", "", "feature-links");
  const status = element("small");
  status.setAttribute("role", "status");
  const check = button("检查本机 AI", async () => {
    check.disabled = true;
    status.textContent = tr("正在检查…");
    try {
      const response = await fetch("/api/ai-status", { cache: "no-store" });
      if (!response.ok) throw Error();
      status.textContent = aiConnectionMessage(await response.json());
    } catch {
      status.textContent = tr("本机模型服务未连接");
    } finally {
      check.disabled = false;
    }
  });
  controls.append(check);
  if (windowsAI) {
    const setup = button("安装本机 AI", async () => {
      setup.disabled = true;
      try {
        const response = await fetch("/api/ai-setup", { method: "POST" });
        if (!response.ok) throw Error();
        status.textContent = tr("安装程序已打开。完成后可检查本机 AI。");
      } catch {
        status.textContent = tr("无法打开安装程序。请从 Windows 开始菜单运行 OwnNoted - Set up local AI。");
      } finally {
        setup.disabled = false;
      }
    });
    controls.append(setup);
  } else if (desktopAI) {
    const download = element("a", tr("下载 Ollama"));
    download.href = "https://ollama.com/download";
    download.target = "_blank";
    download.rel = "noopener noreferrer";
    const pull = button("下载本机模型", async () => {
      pull.disabled = true;
      status.textContent = tr("正在下载本机模型…");
      try {
        const response = await fetch("/api/ai-pull", { method: "POST" });
        const result = await response.json();
        if (!response.ok || !result.ready) throw Error();
        status.textContent = aiConnectionMessage(result);
      } catch {
        status.textContent = tr("请先打开 Ollama，并检查网络后重试。");
      } finally {
        pull.disabled = false;
      }
    });
    controls.append(download, pull);
  }
  controls.append(status);
  return controls;
}

async function saveAIResult(title, answer, status) {
  const id = crypto.randomUUID();
  const saved = await change(data => data.items.unshift({
    id, title, kind: 0, created: Date.now(), body: answer, folder: "",
  }));
  if (saved) goToNote(id);
  else status.textContent = tr("保存失败，请重试");
}

function suggestedAICard(answer) {
  try {
    const card = JSON.parse(answer.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""));
    if (typeof card?.question === "string" && card.question.trim() &&
        typeof card.answer === "string" && card.answer.trim()) return card;
  } catch {}
  return null;
}

function openMaterialOrganizer() {
  const form = element("form", "", "workspace-composer");
  const source = lessonField(form, "原始资料", "", { required: true, rows: 8 });
  source.removeAttribute("maxlength");
  const file = document.createElement("input");
  file.type = "file";
  file.accept = ".txt,.md,.csv,text/plain,text/markdown,text/csv";
  file.setAttribute("aria-label", tr("打开文本文件"));
  const limit = 4000;
  const format = document.createElement("select");
  format.setAttribute("aria-label", tr("整理方式"));
  for (const label of ["主题与重点", "待办清单"]) format.add(new Option(tr(label), label));
  const submit = button("生成对话草稿", null, "primary");
  submit.type = "submit";
  const warning = () => { $("libraryStatus").textContent = tr("请把资料分段，每次最多 4,000 字符。"); };
  file.onchange = async () => {
    const selected = file.files[0];
    if (!selected) return;
    if (!/\.(txt|md|csv)$/i.test(selected.name) || selected.size > limit * 4 + 3) return warning();
    try {
      const text = await selected.text();
      if (text.trim().length > limit) return warning();
      source.value = text;
      $("libraryStatus").textContent = "";
    } catch {
      $("libraryStatus").textContent = tr("无法读取这个文件");
    }
  };
  form.append(element("small", tr("请把资料分段，每次最多 4,000 字符。")), file, format, submit);
  form.onsubmit = event => {
    event.preventDefault();
    const material = source.value.trim();
    if (!material) return source.focus();
    if (material.length > limit) return warning();
    const instructions = format.value === "待办清单" ? copyForLanguage(
      "把下面资料整理成行动清单。列出行动、负责人、截止时间和待确认问题。缺失的资料标为待确认。",
      "Turn the material below into an action list. Include actions, owners, deadlines, and questions to clarify. Mark unknown details.",
      "Susun bahan di bawah sebagai senarai tindakan. Nyatakan tindakan, pemilik, tarikh akhir dan soalan. Tandakan maklumat yang belum diketahui.",
    ) : copyForLanguage(
      "帮我整理以下资料。先用一段话概括，再按主题归类要点，最后列出下一步和待核实的问题。只根据资料整理，保留关键人名、数字和日期。",
      "Organize the following material. Start with a short overview, group key details by topic, and list next steps and open questions. Keep key names, numbers and dates. Use only the provided material.",
      "Susun bahan berikut. Mulakan dengan gambaran ringkas, kelompokkan isi mengikut topik, dan senaraikan tindakan seterusnya serta soalan. Kekalkan nama, nombor dan tarikh penting. Gunakan bahan yang diberi sahaja.",
    );
    startAssistantChat("", instructions + "\n\n" + tr("原始资料") + "\n" + material);
  };
  dialogContent("整理资料", form);
  source.focus();
}
