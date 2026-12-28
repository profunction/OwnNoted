// Project journals use the same item IDs as the planner. No model calls here.
const zoom = mediumZoom({ background: "#102923eb", margin: 20 });
let agentId, projectId;
const drafts = new Map();
function draft() {
  if (!drafts.has(projectId)) drafts.set(projectId, { pics: [], text: "" });
  return drafts.get(projectId);
}
function projects() {
  return (state.agents || []).flatMap((a) =>
    a.projects.map((p) => ({
      ...p,
      label: a.name + " / " + p.name,
      agent: a.id,
    })),
  );
}
function selectProject(id) {
  projectId = id;
  agentId = projects().find((p) => p.id === id)?.agent;
  $("filterLog").value = "";
}
function projectLabel(x) {
  const label = projects().find((p) => p.id === x.project)?.label;
  if (!label) return "";
  const when = x.created
    ? new Date(x.created).toLocaleString("zh-CN", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "";
  return esc(label) + " · " + when + " · ";
}
function gallery(x) {
  return (
    '<div class="gallery">' +
    (x.photos || [])
      .map(
        (id) =>
          `<img loading="lazy" alt="笔记图片" src="/api/photo/${encodeURIComponent(id)}">`,
      )
      .join("") +
    "</div>"
  );
}
function uploads(context) {
  return Object.fromEntries(
    context.pics.filter((p) => p.raw).map((p) => [p.id, p.raw]),
  );
}
function preview(context, box) {
  box.replaceChildren();
  for (const pic of context.pics) {
    const b = document.createElement("button");
    b.type = "button";
    b.title = "移除图片";
    const img = new Image();
    img.src = pic.raw
      ? "data:image/jpeg;base64," + pic.raw
      : "/api/photo/" + pic.id;
    b.append(img, " ×");
    b.onclick = () => {
      context.pics = context.pics.filter((p) => p !== pic);
      preview(context, box);
    };
    box.append(b);
  }
}
function initPictures(x) {
  $("project").replaceChildren(
    new Option(tr("个人笔记"), ""),
    ...projects().map((p) => new Option(p.label, p.id)),
  );
  $("project").value = x ? x.project || "" : view === 6 ? projectId || "" : "";
  editing.pics = (x?.photos || []).map((id) => ({ id }));
  preview(editing, $("editPics"));
  $("photoStatus").textContent = "";
}
async function encodeNotePhoto(file, maxDimension = 1920) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 20e6
  )
    throw Error(tr("请选择 20 MB 以内的 JPEG、PNG 或 WebP 图片"));
  const blob = await new Promise(
    (success, error) =>
      new Compressor(file, {
        strict: false,
        maxWidth: maxDimension,
        maxHeight: maxDimension,
        mimeType: "image/jpeg",
        quality: 0.84,
        success,
        error,
      }),
  );
  if (blob.size > 2e6) throw Error(tr("压缩后超过 2 MB，请缩小图片"));
  const raw = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result.split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
  return { id: crypto.randomUUID(), raw };
}
async function addImages(files, modal) {
  const context = modal ? editing : draft();
  const status = $(modal ? "photoStatus" : "feedback");
  if (context.busy) return;
  context.busy = true;
  status.textContent = tr("正在处理图片…");
  try {
    for (const file of files) {
      if (context.pics.length >= 6) throw Error(tr("每条最多 6 张图片"));
      context.pics.push(await encodeNotePhoto(file));
    }
    status.textContent = "";
  } catch (e) {
    status.textContent = e.message || tr("图片无法读取");
  } finally {
    context.busy = false;
    if (context === (modal ? editing : draft()))
      preview(context, $(modal ? "editPics" : "entryPics"));
  }
}
function connectImages(button, input, area, modal) {
  $(button).onclick = () => $(input).click();
  $(input).onchange = (e) => {
    addImages([...e.target.files], modal);
    e.target.value = "";
  };
  $(area).onpaste = (e) => {
    if (e.clipboardData.files.length) {
      e.preventDefault();
      addImages([...e.clipboardData.files], modal);
    }
  };
  $(area).ondragover = (e) => e.preventDefault();
  $(area).ondrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files.length)
      addImages([...e.dataTransfer.files], modal);
  };
}
function renderRoom() {
  const agents = state.agents || [];
  const agent = agents.find((a) => a.id === agentId) || agents[0];
  agentId = agent?.id;
  const project =
    agent?.projects.find((p) => p.id === projectId) || agent?.projects[0];
  projectId = project?.id;
  function tabs(box, rows, current, title, select, create) {
    box.replaceChildren();
    for (const row of rows) {
      const b = document.createElement("button");
      b.textContent = row.name;
      b.classList.toggle("active", row.id === current);
      b.onclick = () => {
        select(row.id);
        $("filterLog").value = "";
        render();
      };
      box.append(b);
    }
    const plus = document.createElement("button");
    plus.textContent = "＋ " + tr("新建") + " " + title;
    plus.onclick = async () => {
      const name = prompt(title + "名称")?.trim();
      if (!name) return;
      if (name.length > 50 || rows.some((r) => r.name === name))
        return alert("请使用不重复的名称，最多 50 字");
      const id = crypto.randomUUID();
      if (await change((s) => create(s, { id, name }))) {
        select(id);
        $("filterLog").value = "";
        render();
      }
    };
    box.append(plus);
    if (current) {
      const remove = document.createElement("button");
      remove.textContent = tr(box.id === "agents" ? "删除这个 Agent" : "删除这个项目");
      remove.className = "remove-tab";
      remove.onclick = () => box.id === "agents" ? removeAgent(current) : removeProject(current);
      plus.before(remove);
    }
  }
  tabs(
    $("agents"),
    agents,
    agentId,
    "Agent",
    (id) => {
      agentId = id;
      projectId = null;
    },
    (s, a) => (s.agents ||= []).push({ ...a, projects: [] }),
  );
  $("room").hidden = !agent;
  $("compose").hidden = $("filterLog").hidden = !project;
  if (!agent)
    return `<div class="empty">${tr("新建一个 Agent，例如「客户跟进」或「内容创作」。")}<br>${tr("这里由你记录，不会调用 AI。")}</div>`;
  tabs(
    $("projects"),
    agent.projects,
    projectId,
    tr("项目"),
    selectProject,
    (s, p) => s.agents.find((a) => a.id === agent.id).projects.push(p),
  );
  if (!project)
    return '<div class="empty">' + tr("为这个 Agent 新建项目，分别记录进展和图片。") + "</div>";
  const logs = state.items
    .filter((x) => x.project === projectId)
    .sort((a, b) => b.created - a.created);
  $("summary").textContent =
    logs.length +
    tr(" 条记录") + " · " +
    logs.filter((x) => x.kind === 1 || x.kind === 2).length +
    tr(" 项待完成");
  if ($("entry").value !== draft().text) $("entry").value = draft().text;
  preview(draft(), $("entryPics"));
  const q = $("filterLog").value.toLowerCase();
  return (
    logs
      .filter((x) => (x.title + " " + x.body).toLowerCase().includes(q))
      .map(card)
      .join("") ||
    '<div class="empty">' +
      (q ? "没有匹配记录" : "发送第一条项目记录，支持拖入图片") +
      "</div>"
  );
}
function setupAgents() {
  connectImages("attach", "files", "compose", false);
  connectImages("addPics", "editFiles", "form", true);
  $("filterLog").oninput = render;
  $("entry").oninput = (e) => (draft().text = e.target.value);
  $("entry").onkeydown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") $("send").click();
  };
  $("send").onclick = async () => {
    const d = draft(),
      project = projectId;
    if (d.busy || !project) return;
    const todo = /^\/todo\s+/.test(d.text);
    const text = d.text.replace(/^\/todo\s+/, "").trim();
    if (!text && !d.pics.length) return;
    const [first, ...rest] = text.split("\n");
    const item = {
      id: crypto.randomUUID(),
      project,
      created: Date.now(),
      title: first.slice(0, 250) || "图片笔记",
      body: [first.slice(250), ...rest].join("\n").trim(),
      kind: todo ? 1 : 0,
      date: "",
      time: "",
      done: "",
      photos: d.pics.map((p) => p.id),
    };
    $("send").disabled = $("entry").disabled = true;
    if (
      await change((s) => {
        s.items.unshift(item);
        s.uploads = uploads(d);
      })
    ) {
      drafts.delete(project);
      $("filterLog").value = "";
      $("feedback").textContent = todo ? tr("已添加到任务看板") : tr("已保存到项目");
      render();
    } else $("feedback").textContent = tr("未保存，请稍后重试");
    $("send").disabled = $("entry").disabled = false;
  };
}
