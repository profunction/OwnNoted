const notebook = $("notebook");
const notebookBody = $("notebookBody");
const notebookMemo = $("notebookSticky");
const notebookHandle = $("notebookStickyHandle");
const notebookStickyName = $("notebookStickyName");
const notebookStickyText = $("notebookStickyText");
const notebookStickyColor = $("notebookStickyColor");
const notebookWriting = $("notebookWriting");
const notebookPatches = new Map();
const blankPages = new Map();
let notebookSelection, notebookSaveTimer, notebookAlarmId, notebookPasteBusy;
let notebookPhotoKey;
let notebookBlockKey, notebookBlockEditor;
const notebookBlocks = $("notebookBlocks");

function noteParagraphs(text) {
  return text.split("\n").map(content => ({ type: "paragraph", content }));
}

function blockText(blocks) {
  return blocks.flatMap(block => {
    const inline = content => Array.isArray(content)
      ? content.map(part => part.text ?? inline(part.content)).join("")
      : typeof content === "string" ? content : "";
    if (block.type === "table") {
      return (block.content?.rows || []).map(row => row.cells.map(cell => inline(cell.content ?? cell)).join(" · "));
    }
    return [inline(block.content) || block.props?.caption || "", ...blockText(block.children || [])];
  });
}

function renderNotebookBlocks(item) {
  const key = item?.richBlocks && item.id + ":" + appLanguage;
  if (notebookBlockKey !== key) {
    notebookBlockEditor?.destroy();
    notebookBlockEditor = null;
    notebookBlockKey = key;
    if (key) {
      notebookBlockEditor = window.mountOwnNotedBlocks(notebookBlocks, {
        blocks: item.richBlocks,
        language: appLanguage,
        uploadImage: async file => {
          const photo = await encodeNotePhoto(file);
          return "data:image/jpeg;base64," + photo.raw;
        },
        onChange: blocks => {
          const [title = "", ...body] = blockText(blocks);
          queueNotebookSave(item.id, {
            title: title.trim().slice(0, 250) || "无标题",
            body: body.join("\n"),
            richBlocks: structuredClone(blocks),
          });
        },
      });
    }
  }
  notebookBlocks.hidden = !key;
  $("noteIdeasOpen").hidden = !item?.ideas && !item?.mindMap && !item?.flows && !item?.richBlocks?.some(block => block.type === "image" && block.props?.name === "OwnNoted idea map");
  $("noteHowTo").hidden = $("noteIdeasOpen").hidden;
  $("noteFill").hidden = !key || !tableBlocks(item.richBlocks).length;
  notebookBody.hidden = Boolean(key);
}
const notebookDate = stamp => new Intl.DateTimeFormat(appLocale(), {
  month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
}).format(stamp);

function notebookItem(id) {
  const item = state.items.find(entry => entry.id === id) || blankPages.get(id);
  return item && { ...item, ...notebookPatches.get(id)?.fields };
}

function notebookText(item) {
  return [item.title, item.body].filter(Boolean).join("\n");
}

function makeBlankPage() {
  const item = { id: crypto.randomUUID(), title: "", body: "", kind: 0, created: Date.now(), folder: selectedNoteFolder || "" };
  blankPages.set(item.id, item);
  notebookSelection = item.id;
}

function newNotebookPage() {
  if (!state) return;
  if (!blankPages.has(notebookSelection) || notebookPatches.has(notebookSelection)) makeBlankPage();
  $("query").value = "";
  render();
  notebookBody.focus();
}

function queueNotebookSave(id, fields, pictures = [], removedPhotos = []) {
  const pending = notebookPatches.get(id);
  notebookPatches.set(id, {
    fields: { ...pending?.fields, ...fields },
    pictures: [...(pending?.pictures || []), ...pictures],
    removedPhotos: [...(pending?.removedPhotos || []), ...removedPhotos],
  });
  $("notebookStatus").textContent = tr("正在保存…");
  clearTimeout(notebookSaveTimer);
  notebookSaveTimer = setTimeout(flushNotebook, 240);
}

async function flushNotebook() {
  if (!notebookPatches.size) return true;
  if (saving) {
    notebookSaveTimer = setTimeout(flushNotebook, 240);
    return false;
  }
  const batch = [...notebookPatches];
  const result = await change(next => {
    for (const [id, patch] of batch) {
      let item = next.items.find(entry => entry.id === id);
      if (!item && blankPages.has(id)) {
        item = { ...blankPages.get(id) };
        if (item.journalDate && next.items.some(note => note.journalDate === item.journalDate)) {
          throw Error(tr("记录已更新，请重新打开"));
        }
        next.items.unshift(item);
      }
      // A page deleted elsewhere must not block saving the others. Its last words go to the copy in the trash.
      item ||= next.trash?.find(entry => entry.id === id);
      if (!item) continue;
      Object.assign(item, patch.fields);
      if (patch.pictures.length || patch.removedPhotos.length) {
        const removed = new Set(patch.removedPhotos);
        const images = new Set((item.photos || []).filter(photoId => !removed.has(photoId)));
        for (const { id: photoId, raw } of patch.pictures) {
          if (removed.has(photoId)) continue;
          if (images.size >= 6 && !images.has(photoId)) throw Error(tr("每条最多 6 张图片"));
          if (!images.has(photoId)) (next.uploads ||= {})[photoId] = raw;
          images.add(photoId);
        }
        item.photos = [...images];
      }
    }
  });
  if (result) {
    for (const [id, patch] of batch) {
      if (notebookPatches.get(id) === patch) notebookPatches.delete(id);
      blankPages.delete(id);
    }
    $("notebookStatus").textContent = notebookPatches.size ? tr("正在保存…") : tr("已保存");
    if (notebookPatches.size) {
      clearTimeout(notebookSaveTimer);
      notebookSaveTimer = setTimeout(flushNotebook, 240);
    }
  } else {
    $("notebookStatus").textContent = $("sync").textContent || tr("未保存，请重试");
    $("notebookPictures").querySelectorAll(".notebook-remove-photo:disabled").forEach(button => {
      button.disabled = false;
    });
  }
  updateDayJournalStatus(batch.map(([id]) => id), result);
  return result;
}

function notebookCandidates() {
  const q = $("query").value.trim().toLowerCase();
  const saved = new Map(state.items.map(item => [item.id, item]));
  return [...new Set([...blankPages.keys(), ...saved.keys()])]
    .map(id => ({ ...(saved.get(id) || blankPages.get(id)), ...notebookPatches.get(id)?.fields }))
    .filter(item => inSelectedFolder(item) && (!q || notebookText(item).toLowerCase().includes(q)));
}

function renderNotes() {
  notebook.hidden = view !== 1;
  notebook.closest("main").classList.toggle("goals-view", view === 7);
  $("plannerAside").hidden = [1,7,8,9,10,11,12,13].includes(view);
  notebook.closest("main").classList.toggle("notes-view", [1,7,8,9,10,11,12,13].includes(view));
  notebook.closest("main").classList.toggle("learning-view", view === 8);
  notebook.closest("main").classList.toggle("workspace-home-view", view === 10);
  if (notebook.hidden) { renderNotebookBlocks(); renderMeetingTools(null); return; }
  renderFolders();
  renderNoteChoice();
  if (!state.items.length && !blankPages.size) makeBlankPage();
  const items = notebookCandidates();
  if (!items.some(item => item.id === notebookSelection)) notebookSelection = items[0]?.id;
  const item = notebookItem(notebookSelection);
  if (!item) setNotebookList(true);
  $("notebookPage").hidden = !item;
  $("notebookDatabase").hidden = !item?.databaseId || !databaseById(item.databaseId);
  $("notebookDatabase").onclick = async () => {
    if (await flushNotebook()) openDatabase(item.databaseId);
  };
  renderMeetingTools(item);
  renderNoteLinks(item);
  renderNoteCover(item);
  // The open note stays in the list, however far down it is.
  const listed = items.filter((entry, index) => index < listShown || entry.id === notebookSelection);
  $("notebookList").replaceChildren(...listed.map(entry => {
    const button = document.createElement("button");
    const heading = document.createElement("strong");
    const summary = document.createElement("small");
    button.type = "button";
    heading.textContent = entry.title || tr("无标题");
    const dayLabel = entry.created ? new Date(entry.created).toLocaleDateString(appLocale()) : "";
    summary.textContent = [dayLabel, entry.body?.trim().split("\n")[0]].filter(Boolean).join(" · ");
    if (entry.id === notebookSelection) button.setAttribute("aria-current", "true");
    button.append(heading, summary);
    if (chosenNotes) button.setAttribute("aria-pressed", String(chosenNotes.has(entry.id)));
    button.onclick = () => chosenNotes ? chooseNote(entry.id) : openBookNote(entry.id);
    return button;
  }), ...(items.length > listed.length ? [moreButton(items.length)] : []));
  if (!item) {
    renderNotebookBlocks();
    $("notebookList").textContent = tr("没有匹配的笔记");
    return;
  }

  const focused = notebookBody === document.activeElement && notebookBody.dataset.noteId === item.id;
  if (!focused) notebookBody.value = notebookText(item);
  notebookBody.dataset.noteId = item.id;
  $("notebookDate").textContent = item.alarmAt
    ? tr("闹钟") + " · " + notebookDate(item.alarmAt)
    : item.created ? notebookDate(item.created) : "";
  $("notebookDetail").disabled = Boolean(item.richBlocks) || !state.items.some(saved => saved.id === item.id);
  $("notebookBlocksToggle").hidden = Boolean(item.richBlocks);
  renderNotebookBlocks(item);
  fitNotebookBody();
  $("notebookAlarm").textContent = item.alarmAt ? tr("编辑闹钟") : tr("设闹钟");
  $("notebookStickyToggle").textContent = item.memoOpen ? tr("收起便签") : tr("展开便签");
  notebookMemo.hidden = !item.memoOpen;
  notebookStickyColor.value = item.memoColor || "blue";
  if (!notebookStickyColor.value) notebookStickyColor.value = "blue";
  notebookMemo.dataset.color = notebookStickyColor.value;
  for (const [input, value] of [[notebookStickyName, item.memoName], [notebookStickyText, item.memoText]]) {
    if (input !== document.activeElement || input.dataset.noteId !== item.id) {
      input.value = value || "";
      input.dataset.noteId = item.id;
    }
  }
  if (!notebookDrag) positionNotebookMemo(item.memoPosition);
  renderNotebookPictures(item);
  updateBook(item.id, items);
}

function renderNotebookPictures(item) {
  const photos = item.photos || [];
  const photoKey = [item.id, appLanguage, ...photos].join(":");
  if (photoKey === notebookPhotoKey) return;
  const pictures = $("notebookPictures");
  pictures.replaceChildren(...photos.map(photoId => {
    const figure = document.createElement("figure");
    figure.innerHTML = gallery({ photos: [photoId] });
    const button = document.createElement("button");
    button.type = "button";
    button.className = "notebook-remove-photo";
    button.textContent = tr("删除图片");
    button.onclick = () => {
      button.disabled = true;
      queueNotebookSave(item.id, {}, [], [photoId]);
    };
    figure.append(button);
    return figure;
  }));
  notebookPhotoKey = photoKey;
}

function fitNotebookBody() {
  if (notebookBody.hidden || notebook.hidden || CSS.supports("field-sizing", "content")) return;
  notebookBody.style.height = "auto";
  notebookBody.style.height = `${notebookBody.scrollHeight}px`;
}

window.addEventListener("resize", fitNotebookBody);
notebookBody.oninput = () => {
  fitNotebookBody();
  const [first, ...rest] = notebookBody.value.split("\n");
  const title = first.trim().slice(0, 250);
  const body = first.trim().length > 250 ? [first.trim().slice(250), ...rest].join("\n") : rest.join("\n");
  queueNotebookSave(notebookSelection, { title: title || "无标题", body });
};
window.addEventListener("beforeunload", event => {
  if (notebookPatches.size) {
    event.preventDefault();
    event.returnValue = "";
  }
});
function setNotebookList(expanded) {
  $("notebookSidebar").hidden = !expanded;
  notebook.classList.toggle("notebook-wide", !expanded);
  $("notebookListToggle").setAttribute("aria-expanded", String(expanded));
}

$("notebookListToggle").onclick = () => setNotebookList($("notebookSidebar").hidden);
$("notebookChoice").onclick = () => showNoteTemplates();

$("notebookBlocksToggle").onclick = () => {
  const item = notebookItem(notebookSelection);
  if (!item || item.richBlocks) return;
  $("notebookActions").open = false;
  queueNotebookSave(item.id, {
    title: item.title || "无标题",
    richBlocks: noteParagraphs(notebookBody.value),
  });
  renderNotes();
};
$("notebookDetail").onclick = async () => {
  const id = notebookSelection;
  $("notebookActions").open = false;
  if (!await flushNotebook()) return;
  const item = state.items.find(entry => entry.id === id);
  if (item) edit(item);
};
notebookBody.onpaste = async event => {
  const files = Array.from(event.clipboardData.files).filter(file => file.type.startsWith("image/"));
  if (!files.length) return;
  event.preventDefault();
  if (notebookPasteBusy) return;
  const id = notebookSelection;
  notebookPasteBusy = true;
  $("notebookStatus").textContent = tr("正在处理图片…");
  try {
    const item = notebookItem(id);
    const count = (item.photos || []).length + (notebookPatches.get(id)?.pictures.length || 0);
    if (count + files.length > 6) throw Error(tr("每条最多 6 张图片"));
    const pictures = await Promise.all(files.map(encodeNotePhoto));
    queueNotebookSave(id, item.title ? {} : { title: "图片笔记" }, pictures);
  } catch (error) {
    $("notebookStatus").textContent = error.message || tr("图片无法读取");
  } finally {
    notebookPasteBusy = false;
  }
};

$("notebookStickyToggle").onclick = () => {
  const item = notebookItem(notebookSelection);
  $("notebookActions").open = false;
  queueNotebookSave(item.id, { title: item.title || "无标题", memoOpen: !item.memoOpen });
  renderNotes();
  if (!notebookMemo.hidden) notebookStickyText.focus();
};
notebookStickyColor.onchange = () => {
  notebookMemo.dataset.color = notebookStickyColor.value;
  queueNotebookSave(notebookSelection, { memoColor: notebookStickyColor.value });
};
notebookStickyName.oninput = event =>
  queueNotebookSave(notebookSelection, { memoName: event.target.value });
notebookStickyName.onkeydown = event => {
  if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    notebookStickyText.focus();
  }
};
notebookStickyText.oninput = event =>
  queueNotebookSave(notebookSelection, { memoText: event.target.value });

let notebookDrag;
function memoBounds() {
  return {
    x: Math.max(0, notebookWriting.clientWidth - notebookMemo.offsetWidth),
    y: Math.max(0, notebookWriting.clientHeight - notebookMemo.offsetHeight),
  };
}
function positionNotebookMemo(position) {
  if (notebookMemo.hidden) return;
  const bounds = memoBounds();
  notebookMemo.style.left = Math.round(bounds.x * Math.max(0, Math.min(1, position?.x ?? 1))) + "px";
  notebookMemo.style.top = Math.round(bounds.y * Math.max(0, Math.min(1, position?.y ?? 0.56))) + "px";
}
function moveNotebookMemo(x, y) {
  const bounds = memoBounds();
  const point = {
    x: bounds.x ? Math.min(1, Math.max(0, x / bounds.x)) : 0,
    y: bounds.y ? Math.min(1, Math.max(0, y / bounds.y)) : 0,
  };
  positionNotebookMemo(point);
  return point;
}
notebookHandle.onpointerdown = event => {
  if (event.button !== 0) return;
  notebookDrag = {
    id: notebookSelection,
    x: event.clientX - notebookMemo.offsetLeft,
    y: event.clientY - notebookMemo.offsetTop,
  };
  notebookHandle.setPointerCapture(event.pointerId);
};
notebookHandle.onpointermove = event => {
  if (!notebookDrag) return;
  notebookDrag.position = moveNotebookMemo(event.clientX - notebookDrag.x, event.clientY - notebookDrag.y);
};
notebookHandle.onlostpointercapture = () => {
  if (notebookDrag?.position)
    queueNotebookSave(notebookDrag.id, { memoPosition: notebookDrag.position });
  notebookDrag = null;
};
notebookHandle.onkeydown = event => {
  const step = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[event.key];
  if (!step) return;
  event.preventDefault();
  const position = moveNotebookMemo(notebookMemo.offsetLeft + step[0], notebookMemo.offsetTop + step[1]);
  queueNotebookSave(notebookSelection, { memoPosition: position });
};
new ResizeObserver(() => {
  if (!notebook.hidden && !notebookDrag) positionNotebookMemo(notebookItem(notebookSelection)?.memoPosition);
}).observe(notebookWriting);

$("notebookAlarm").onclick = () => {
  const item = notebookItem(notebookSelection);
  notebookAlarmId = item.id;
  $("notebookActions").open = false;
  unlock();
  const time = new Date(item.alarmAt || Date.now() + 300000);
  time.setMinutes(time.getMinutes() - time.getTimezoneOffset());
  $("notebookAlarmTime").value = time.toISOString().slice(0, 16);
  $("notebookAlarmClear").hidden = !item.alarmAt;
  $("notebookAlarmError").textContent = "";
  $("notebookAlarmDialog").showModal();
};
$("notebookAlarmForm").onsubmit = event => {
  event.preventDefault();
  const time = new Date($("notebookAlarmTime").value).getTime();
  if (!Number.isFinite(time) || time <= Date.now()) {
    $("notebookAlarmError").textContent = tr("请选择晚一点的时间。");
    return;
  }
  const item = notebookItem(notebookAlarmId);
  queueNotebookSave(notebookAlarmId, { title: item.title || "无标题", alarmAt: time });
  $("notebookAlarmDialog").close();
  renderNotes();
};
$("notebookAlarmClear").onclick = () => {
  queueNotebookSave(notebookAlarmId, { alarmAt: null });
  $("notebookAlarmDialog").close();
  renderNotes();
};
$("notebookAlarmCancel").onclick = () => $("notebookAlarmDialog").close();
setInterval(() => {
  if (!state || document.querySelector("dialog[open]")) return;
  // This runs every second, so it looks at each entry once.
  const now = Date.now(), due = state.items.find(entry => {
    const { alarmAt } = { alarmAt: entry.alarmAt, ...notebookPatches.get(entry.id)?.fields };
    return alarmAt && alarmAt <= now;
  });
  if (!due) return;
  const item = notebookItem(due.id);
  queueNotebookSave(item.id, { alarmAt: null });
  $("notebookRingText").textContent = item.title;
  $("notebookRing").showModal();
  beep();
}, 1000);
