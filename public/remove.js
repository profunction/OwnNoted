// Everything that can be added can be removed. Removal happens at once and can be taken back for a while.
let undoTimer = 0;
const undoBar = element("div", "");
undoBar.id = "undoBar";
undoBar.setAttribute("role", "status");
undoBar.hidden = true;
document.body.append(undoBar);
function hideUndo() {
  clearTimeout(undoTimer);
  undoBar.hidden = true;
  document.body.append(undoBar);
}
function offerUndo(text, restore, after) {
  clearTimeout(undoTimer);
  const undo = button("撤销", async () => {
    undo.disabled = true;
    if (await changeSoon(restore)) { hideUndo(); after?.(); }
    else undo.disabled = false;
  });
  undoBar.replaceChildren(element("span", text), undo);
  // An open window covers the page, so the bar moves into it. Wait first, because the caller may close that window.
  setTimeout(() => {
    ([...document.querySelectorAll("dialog[open]")].at(-1) || document.body).append(undoBar);
    undoBar.hidden = false;
  });
  undoTimer = setTimeout(hideUndo, 12000);
}
// Typing that is still being saved is finished first, instead of ignoring the tap.
async function settleNotebook() {
  for (let tries = 0; tries < 50; tries++) {
    if (!saving) return flushNotebook();
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  return false;
}
const notRemoved = () => { alert(tr("没有删除，请再试一次")); return false; };
const removedText = (name, count) => count === 1 && name
  ? copyForLanguage(`已删除「${name.slice(0, 24)}」`, `Deleted "${name.slice(0, 24)}"`, `"${name.slice(0, 24)}" dipadam`)
  : copyForLanguage(`已删除 ${count} 项`, `${count} deleted`, `${count} dipadam`);

function moveToTrash(data, ids) {
  const wanted = new Set(ids);
  const gone = data.items.filter(item => wanted.has(item.id));
  (data.trash ||= []).unshift(...gone.map(item => ({ ...item, deletedAt: Date.now() })));
  data.items = data.items.filter(item => !wanted.has(item.id));
}
function takeFromTrash(data, ids, places = []) {
  const back = ids.map((id, index) => [data.trash?.find(item => item.id === id), places[index] ?? 0])
    .filter(([item]) => item && !data.items.some(saved => saved.id === item.id)).sort((a, b) => a[1] - b[1]);
  for (const [{ deletedAt, ...note }, place] of back) {
    // Another entry may have taken the time in the meantime.
    const start = note.time && mins(note.time);
    if (note.date && note.time && data.items.some(item => item.date === note.date && item.time &&
        mins(item.time) < start + durationOf(note) && start < mins(item.time) + durationOf(item))) {
      note.kind = 1;
      note.date = note.time = "";
    }
    data.items.splice(Math.min(place, data.items.length), 0, note);
  }
  const returned = new Set(back.map(([item]) => item.id));
  data.trash = (data.trash || []).filter(item => !returned.has(item.id));
}
// Notes, tasks and appointments go to the trash.
async function trashItems(ids) {
  if (!await settleNotebook()) return notRemoved();
  const wanted = new Set(ids), gone = state.items.filter(item => wanted.has(item.id));
  if (!gone.length) return false;
  const known = gone.map(item => item.id), places = known.map(id => state.items.findIndex(item => item.id === id));
  if (!await changeSoon(data => moveToTrash(data, known))) return notRemoved();
  offerUndo(removedText(gone[0].title || tr("无标题"), known.length), data => takeFromTrash(data, known, places));
  return true;
}
const trashItem = id => trashItems([id]);

// Folders, cards, habits, conversations and other lists.
async function removeFrom(key, id, name, after) {
  const index = (state[key] || []).findIndex(entry => entry.id === id);
  if (index < 0) return false;
  const old = structuredClone(state[key][index]);
  if (!await changeSoon(data => { data[key] = data[key].filter(entry => entry.id !== id); })) return notRemoved();
  offerUndo(removedText(name, 1), data => {
    if (!(data[key] ||= []).some(entry => entry.id === id)) data[key].splice(index, 0, old);
  }, after);
  after?.();
  return true;
}
async function removeFolder(id) {
  if (!await settleNotebook()) return notRemoved();
  const index = folderRows().findIndex(folder => folder.id === id), old = structuredClone(folderRows()[index]);
  if (!old) return false;
  // The notes stay. They move to the folder above.
  const parent = old.parent || "", notes = state.items.filter(item => item.folder === id).map(item => item.id);
  const inside = folderRows().filter(folder => folder.parent === id).map(folder => folder.id);
  if (!await changeSoon(data => {
    data.folders = data.folders.filter(folder => folder.id !== id);
    for (const folder of data.folders) if (folder.parent === id) folder.parent = parent;
    for (const item of [...data.items, ...(data.trash || [])]) if (item.folder === id) item.folder = parent;
  })) return notRemoved();
  selectedNoteFolder = parent;
  render();
  offerUndo(removedText(old.name, 1), data => {
    (data.folders ||= []).splice(index, 0, old);
    for (const folder of data.folders) if (inside.includes(folder.id)) folder.parent = id;
    for (const item of data.items) if (notes.includes(item.id)) item.folder = id;
  });
  return true;
}
const withRecords = (name, count) => count ? confirm(copyForLanguage(
  `删除「${name}」吗？里面的 ${count} 条记录会移到回收站。`, `Delete "${name}"? Its ${count} entries move to the trash.`,
  `Padam "${name}"? ${count} rekod akan dialih ke tong sampah.`)) : true;
// A project, a whole group of projects, or a database, together with the entries inside.
async function removeWithRecords(name, belongs, take, putBack, after) {
  if (!await settleNotebook()) return notRemoved();
  const ids = state.items.filter(belongs).map(item => item.id);
  if (!withRecords(name, ids.length)) return false;
  const places = ids.map(id => state.items.findIndex(item => item.id === id));
  if (!await changeSoon(data => { take(data); moveToTrash(data, ids); })) return notRemoved();
  after?.();
  offerUndo(removedText(name, 1), data => { putBack(data); takeFromTrash(data, ids, places); }, after);
  return true;
}
function removeProject(id) {
  const agent = state.agents.find(entry => entry.projects.some(project => project.id === id));
  const index = agent.projects.findIndex(project => project.id === id), old = structuredClone(agent.projects[index]);
  return removeWithRecords(old.name, item => item.project === id, data => {
    const owner = data.agents.find(entry => entry.id === agent.id);
    owner.projects = owner.projects.filter(project => project.id !== id);
  }, data => data.agents.find(entry => entry.id === agent.id)?.projects.splice(index, 0, old), render);
}
function removeAgent(id) {
  const index = state.agents.findIndex(entry => entry.id === id), old = structuredClone(state.agents[index]);
  const inside = new Set(old.projects.map(project => project.id));
  return removeWithRecords(old.name, item => inside.has(item.project), data => {
    data.agents = data.agents.filter(entry => entry.id !== id);
  }, data => data.agents.splice(index, 0, old), render);
}
function removeDatabase(db) {
  const index = state.databases.findIndex(entry => entry.id === db.id), old = structuredClone(db);
  return removeWithRecords(db.name, item => item.databaseId === db.id, data => {
    data.databases = data.databases.filter(entry => entry.id !== db.id);
  }, data => data.databases.splice(index, 0, old), () => openDatabase());
}
async function removeDatabaseField(db, field) {
  const index = db.fields.findIndex(entry => entry.id === field.id), old = structuredClone(field);
  // The values stay in the records, so taking the removal back brings them all back.
  if (!await changeSoon(data => {
    const current = databaseById(db.id, data);
    current.fields = current.fields.filter(entry => entry.id !== field.id);
  })) return notRemoved();
  openDatabase(db.id);
  offerUndo(removedText(field.name, 1), data => databaseById(db.id, data)?.fields.splice(index, 0, old), () => openDatabase(db.id));
  return true;
}

// The open note, with one tap.
async function removeOpenNote() {
  $("notebookActions").open = false;
  if (blankPages.has(notebookSelection) && !notebookPatches.has(notebookSelection)) {
    blankPages.delete(notebookSelection);
    render();
    return;
  }
  await trashItem(notebookSelection);
}
$("noteTrash").onclick = $("notebookDelete").onclick = removeOpenNote;

// The small sticky inside a note.
$("notebookStickyDelete").onclick = async () => {
  if (!await settleNotebook()) return notRemoved();
  const id = notebookSelection, item = state.items.find(entry => entry.id === id);
  if (!item) return;
  const keys = ["memoName", "memoText", "memoColor", "memoPosition", "memoOpen"], old = Object.fromEntries(keys.filter(key => key in item).map(key => [key, item[key]]));
  if (!await changeSoon(data => {
    const note = data.items.find(entry => entry.id === id);
    for (const key of keys) delete note[key];
  })) return notRemoved();
  offerUndo(removedText(tr("便签"), 1), data => Object.assign(data.items.find(entry => entry.id === id) || {}, old));
};

// Several notes at once.
let chosenNotes = null;
function chooseNote(id) {
  if (!chosenNotes) return;
  if (!chosenNotes.delete(id)) chosenNotes.add(id);
  render();
}
function renderNoteChoice() {
  const folder = folderRows().find(entry => entry.id === selectedNoteFolder);
  $("deleteNoteFolder").hidden = !folder;
  $("chooseNotes").setAttribute("aria-pressed", String(Boolean(chosenNotes)));
  const bar = $("noteChoiceBar");
  bar.hidden = !chosenNotes;
  if (!chosenNotes) return;
  const listed = notebookCandidates().filter(item => !blankPages.has(item.id)).map(item => item.id), visible = new Set(listed);
  for (const id of chosenNotes) if (!visible.has(id)) chosenNotes.delete(id);
  const all = listed.length > 0 && chosenNotes.size === listed.length;
  const remove = button(copyForLanguage(`删除所选（${chosenNotes.size}）`, `Delete selected (${chosenNotes.size})`, `Padam pilihan (${chosenNotes.size})`), async () => {
    if (!chosenNotes) return; // Pressed twice: the first press is still at work.
    const ids = [...chosenNotes];
    chosenNotes = null;
    if (!await trashItems(ids)) { chosenNotes = new Set(ids); render(); }
  }, "danger");
  remove.disabled = !chosenNotes.size;
  bar.replaceChildren(button(all ? "取消全选" : "全选", () => { chosenNotes = new Set(all ? [] : listed); render(); }), remove,
    button("完成", () => { chosenNotes = null; render(); }));
}
$("chooseNotes").onclick = () => { chosenNotes = chosenNotes ? null : new Set(); render(); };
$("deleteNoteFolder").onclick = () => removeFolder(selectedNoteFolder);

async function emptyTrash() {
  const count = state.trash?.length || 0;
  if (!count || !confirm(copyForLanguage(`永久删除回收站里的 ${count} 条记录？之后不能恢复。`, `Delete the ${count} entries in the trash for good? This cannot be undone.`,
    `Padam ${count} rekod dalam tong sampah secara kekal? Tindakan ini tidak boleh dibatalkan.`))) return;
  if (await changeSoon(data => { data.trash = []; })) manageWorkspaceData();
  else notRemoved();
}
