const adviceSites = {
  chatgpt: "https://chatgpt.com/",
  deepseek: "https://chat.deepseek.com/",
};

const offlineAI = () => typeof readOfflineSnapshot === "function";
const desktopAI = location.protocol === "ownnoted:";

function aiConnectionMessage(result) {
  if (result.ready) return tr("本机模型已就绪") + (result.model ? " · " + result.model : "");
  if (result.code === "model_missing") return tr("请下载模型") + " · " + result.model;
  return tr("本机模型服务未连接");
}

async function askLocalAI(question, noteId = "") {
  const result = await fetch("/api/ask", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, noteId }),
  });
  const data = await result.json();
  if (result.ok && typeof data.answer === "string" && data.answer.trim()) return data.answer.trim();
  if (data.code === "note_missing") throw Error(tr("找不到这篇笔记，请重新选择"));
  if (data.code === "model_missing" || data.code === "service_unavailable") throw Error(aiConnectionMessage(data));
  throw Error(tr("请检查本地模型服务"));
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
  if (provider) window.open(adviceSites[provider], "_blank", "noopener,noreferrer");
  await navigator.clipboard.writeText(prompt);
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
  if (desktopAI) {
    const download = element("a", tr("下载 Ollama"));
    download.href = "https://ollama.com/download";
    download.target = "_blank";
    download.rel = "noopener noreferrer";
    controls.append(download);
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
