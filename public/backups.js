const allSavedNotes = data => [...data.items, ...(data.trash || [])];
const photoIds = data => [...new Set(allSavedNotes(data).flatMap(item => item.photos || []))];
const backupStatus = message => { $("libraryStatus").textContent = tr(message); };
let backupRunning = false;

async function workspaceSnapshot() {
  if (typeof readOfflineSnapshot === "function") return readOfflineSnapshot();
  const response = await fetch("/api/backup");
  if (!response.ok) throw Error(tr("无法生成备份"));
  return response.json();
}

async function workspaceSaved(force = false) {
  if (backupRunning || typeof saveOfflineSnapshot !== "function") return;
  backupRunning = true;
  try {
    if (force || Date.now() - Number(await latestOfflineBackup()) >= 1800000) {
      const latest = await latestOfflineBackup();
      const snapshot = await workspaceSnapshot();
      if (force || !latest || (await loadOfflineBackup(latest))?.state?.rev !== snapshot.state?.rev) {
        await saveOfflineSnapshot(snapshot);
      }
    }
  } catch (error) {
    console.error(error);
    $("sync").textContent = tr("无法生成备份");
  } finally {
    backupRunning = false;
  }
}

function exportSnapshot(snapshot) {
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(new Blob([JSON.stringify(snapshot)], { type: "application/json" }));
  anchor.download = "OwnNoted-" + iso() + ".json";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
}

function verifySnapshot(snapshot) {
  const data = snapshot?.state;
  const validNote = item => item && typeof item.id === "string" &&
    typeof item.title === "string" && typeof item.body === "string" &&
    Number.isInteger(item.kind) && (!item.photos || Array.isArray(item.photos));
  if (!Array.isArray(data?.items) || !data.items.every(validNote) ||
      (data.trash && (!Array.isArray(data.trash) || !data.trash.every(validNote))) ||
      !photoIds(data).every(id => typeof snapshot["image:" + id] === "string")) {
    throw Error(tr("无法读取备份"));
  }
  return data;
}

async function restoreSnapshot(snapshot) {
  const data = verifySnapshot(snapshot);
  if (!confirm(tr("用备份替换当前工作区？"))) return;
  if (!(await flushNotebook())) return;
  if (typeof saveOfflineSnapshot === "function") await workspaceSaved(true);
  if (location.protocol === "ownnoted:") {
    const result = await fetch("/api/checkpoint", { method: "POST" });
    if (!result.ok) throw Error(tr("无法生成备份"));
  }
  const saved = await change(next => {
    const rev = next.rev;
    for (const key of Object.keys(next)) delete next[key];
    Object.assign(next, data, { rev, timer: null, uploads: {}, skipVersioning: true });
    for (const id of photoIds(data)) next.uploads[id] = snapshot["image:" + id];
  });
  if (saved) location.reload();
  else backupStatus("保存失败，请重试");
}

function backupUpload(file) {
  return file.text().then(JSON.parse).then(restoreSnapshot).catch(error => {
    backupStatus(error.message || "无法读取备份");
  });
}

async function manageWorkspaceData() {
  if (!state) return;
  const tools = element("div", "", "feature-links");
  const file = document.createElement("input");
  file.type = "file";
  file.accept = ".json,application/json";
  file.hidden = true;
  file.onchange = () => {
    if (file.files[0]) backupUpload(file.files[0]);
    file.value = "";
  };
  tools.append(
    button("导出备份", async () => {
      try {
        if (await flushNotebook()) exportSnapshot(await workspaceSnapshot());
      } catch { backupStatus("无法生成备份"); }
    }, "primary"),
    button("恢复备份", () => file.click()), file,
  );
  if (location.protocol === "ownnoted:") {
    tools.append(button("选择同步文件夹", () => nativeSync("choose")),
      button("同步工作区", () => nativeSync("sync")));
  }
  const recent = element("div", "", "library-list");
  const trash = element("div", "", "library-list");
  for (const item of state.trash || []) {
    const row = element("div", "", "row");
    row.append(element("span", item.title),
      button("恢复记录", async () => {
        if (await change(data => {
          const old = data.trash.find(note => note.id === item.id);
          if (!old || data.items.some(note => note.id === old.id)) throw Error(tr("记录已更新，请重新打开"));
          const { deletedAt, ...note } = old;
          if (note.date && note.time && clash(mins(note.time), note.date, null, durationOf(note))) {
            note.kind = 1;
            note.date = note.time = "";
          }
          data.items.unshift(note);
          data.trash = data.trash.filter(note => note.id !== item.id);
        })) manageWorkspaceData();
      }),
      button("永久删除", async () => {
        if (!confirm(tr("永久删除这条记录？"))) return;
        if (await change(data => { data.trash = data.trash.filter(note => note.id !== item.id); })) manageWorkspaceData();
      }));
    trash.append(row);
  }
  if (trash.childElementCount) trash.prepend(button("清空回收站", emptyTrash));
  else trash.append(element("p", tr("回收站为空")));
  dialogContent("备份与回收站", tools, element("h3", tr("自动备份")), recent,
    element("h3", tr("回收站")), trash);
  try {
    let entries = [];
    if (typeof listOfflineBackups === "function") entries = await listOfflineBackups();
    if (location.protocol === "ownnoted:") entries = await (await fetch("/api/backups")).json();
    for (const entry of entries) {
      recent.append(button(new Date(Number(entry)).toLocaleString(appLocale()), async () => {
        try {
          const snapshot = typeof loadOfflineBackup === "function" ? await loadOfflineBackup(entry)
            : await (await fetch("/api/backups/" + entry)).json();
          await restoreSnapshot(snapshot);
        } catch { backupStatus("无法读取备份"); }
      }));
    }
    if (!entries.length) recent.append(element("p", tr("暂无自动备份")));
  } catch { backupStatus("无法读取备份"); }
}
if (typeof saveOfflineSnapshot === "function") {
  setInterval(() => { if (state?.rev) workspaceSaved(); }, 300000);
}
if ($("backup")) $("backup").onclick = async () => {
  try {
    for (let tries = 0; !await flushNotebook(); tries++) {
      if (tries === 20) throw Error();
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    exportSnapshot(await workspaceSnapshot());
  }
  catch { alert(tr("无法生成备份")); }
};
if ($("restore")) $("restore").onclick = () => $("archive").click();
if ($("archive")) $("archive").onchange = async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try { await restoreSnapshot(JSON.parse(await file.text())); }
  catch { alert(tr("无法读取备份")); }
};

async function nativeSync(action) {
  if (action === "pull" && !confirm(tr("先备份这台电脑，再采用同步文件里的版本？"))) return;
  if (action === "push" && !confirm(tr("将这台电脑 的版本发布到同步文件夹？"))) return;
  if (!(await flushNotebook())) return;
  try {
    const response = await fetch("/api/sync", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const result = await response.json();
    backupStatus(result.message);
    if (result.conflict) {
      const actions = element("span", "", "feature-links");
      actions.append(button("采用同步文件", () => nativeSync("pull")),
        button("保留这台电脑 的版本", () => nativeSync("push")));
      $("libraryStatus").append(actions);
    }
    if (result.changed) await load();
  } catch { backupStatus("同步失败"); }
}
