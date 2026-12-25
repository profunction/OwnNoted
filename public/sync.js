// Keeps two devices the same. They connect to each other directly (WebRTC, by Trystero); public relays only help them find
// each other and see nothing readable. Nothing connects until the person turns this on.
const peerRelays = ["wss://relay.nostr.net", "wss://relay.primal.net", "wss://relay.snort.social", "wss://nostr.data.haus", "wss://yabu.me"];
const peerStatus = { text: "", peers: 0, last: 0 };
let peerRoom, peerAsk, peerTimer, peerBusy = false, peerAgain = false, peerStarting;
const peerFriends = new Map(); // peer id → the permanent id of its device
const peerSetting = (key, value) => {
  try {
    if (value === null) localStorage.removeItem("OwnNoted.peer." + key);
    else if (value !== undefined) localStorage.setItem("OwnNoted.peer." + key, value);
    return localStorage.getItem("OwnNoted.peer." + key) || "";
  } catch { return ""; }
};
const peerDevice = () => peerSetting("device") || peerSetting("device", crypto.randomUUID());
const peerLetters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newPeerCode = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), byte => peerLetters[byte % 32]).join("");
const cleanPeerCode = text => text.toUpperCase().replace(/[^A-Z0-9]/g, "");
const showPeerCode = code => code.match(/.{1,4}/g).join("-");

const peerBases = new Promise((resolve, reject) => {
  const request = indexedDB.open("OwnNoted-Sync", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("bases");
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
peerBases.catch(() => {});
async function peerBase(device, value) {
  const store = (await peerBases).transaction("bases", value ? "readwrite" : "readonly").objectStore("bases");
  return new Promise((resolve, reject) => {
    const request = value ? store.put(value, device) : store.get(device);
    request.onsuccess = () => resolve(value || request.result);
    request.onerror = () => reject(request.error);
  });
}

function peerSay(text, details = "") {
  peerStatus.text = tr(text) + (details ? ` ${details}` : "");
  const line = $("peerStatus");
  if (line) line.textContent = peerStatus.text;
}
async function readPhotos(ids) {
  if (!ids.length) return {};
  if (typeof inOfflineStore === "function") return inOfflineStore("readonly", store => {
    const found = {};
    for (const id of ids) store.get("image:" + id).onsuccess = event => { found[id] = event.target.result; };
    return () => found;
  });
  const found = {};
  for (const id of ids) {
    const url = await fetch("/api/photo/" + encodeURIComponent(id)).then(answer => answer.blob()).then(blob => new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    }));
    found[id] = url.slice(url.indexOf(",") + 1);
  }
  return found;
}
function checkShared(data) {
  const valid = item => item && ["id", "title", "body"].every(key => typeof item[key] === "string") && Number.isInteger(item.kind) &&
    (!item.photos || Array.isArray(item.photos) && item.photos.every(id => typeof id === "string"));
  if (!Array.isArray(data?.items) || !data.items.every(valid) || !Array.isArray(data.trash) || !data.trash.every(valid)) throw Error("Unreadable notebook");
  return data;
}

// Replaces the shared part of this notebook. The timer and the old versions of notes stay as they are.
async function takeShared(shared, photos, rev) {
  const versions = new Map(allSavedNotes(state).map(item => [item.id, item.versions]));
  const before = notebookItem(notebookSelection);
  const saved = await change(next => {
    if (next.rev !== rev) throw Error(tr("记录已更新，请重新打开"));
    const own = Object.fromEntries([...deviceOnly].filter(key => key in next).map(key => [key, next[key]]));
    for (const key of Object.keys(next)) delete next[key];
    Object.assign(next, structuredClone(shared), own, { uploads: photos });
    for (const item of allSavedNotes(next)) if (versions.get(item.id)) item.versions = versions.get(item.id);
  });
  if (saved && before && !sameValue(before.richBlocks, notebookItem(before.id)?.richBlocks)) {
    notebookBlockKey = undefined;
    renderNotes();
  }
  return saved;
}

// One device leads, so both never write a different result at the same time.
const peerLeads = device => peerDevice() < device;
const incomingPhotos = new Map();
async function answerPeer(request, context) {
  if (request.ask === "hello") {
    peerFriends.set(context.peerId, String(request.device));
    return { device: peerDevice() };
  }
  if (request.ask === "sync") { peerSoon(200); return {}; }
  if (request.ask === "state") {
    if (!(await flushNotebook())) return { busy: true };
    return { shared: JSON.stringify(sharedNotebook(state)), rev: state.rev };
  }
  if (request.ask === "photos") return { photos: await readPhotos(request.ids.filter(id => photoIds(state).includes(id))) };
  if (request.ask === "keep") {
    for (const [id, raw] of Object.entries(request.photos)) if (typeof raw === "string") incomingPhotos.set(id, raw);
    return {};
  }
  if (request.ask === "apply") {
    if (notebookPatches.size || saving || state.rev !== request.rev) return { busy: true };
    const shared = checkShared(JSON.parse(request.shared)), own = new Set(photoIds(state));
    const photos = {};
    for (const id of photoIds(shared)) if (!own.has(id)) {
      if (!incomingPhotos.has(id)) return { busy: true };
      photos[id] = incomingPhotos.get(id);
    }
    if (!sameValue(sharedNotebook(state), shared) && !(await takeShared(shared, photos, request.rev))) return { busy: true };
    incomingPhotos.clear();
    await peerBase(String(request.device), shared);
    peerDone();
    return { ok: true };
  }
  return {};
}
function peerDone() {
  peerStatus.last = Date.now();
  peerSetting("last", String(peerStatus.last));
  peerSay("已同步", new Date().toLocaleTimeString(appLocale(), { hour: "2-digit", minute: "2-digit" }));
}
async function inParts(ids, action) {
  for (let index = 0; index < ids.length; index += 3) await action(ids.slice(index, index + 3));
}
async function syncWith(peerId, device) {
  const ask = data => peerAsk.request(data, { target: peerId, timeoutMs: 120000 });
  if (!(await flushNotebook())) return false;
  peerSay("正在同步…");
  const answer = await ask({ ask: "state" });
  if (answer.busy) return false;
  const theirs = checkShared(JSON.parse(answer.shared)), base = await peerBase(device);
  // The first time, keep a full backup of this notebook.
  if (!base) {
    if (typeof saveOfflineSnapshot === "function") await workspaceSaved(true);
    else await fetch("/api/checkpoint", { method: "POST" });
  }
  const rev = state.rev, mine = sharedNotebook(state);
  const merged = mergeNotebooks(base, mine, theirs, tr("（另一台设备）"));
  const wanted = photoIds(merged), here = new Set(photoIds(mine)), there = new Set(photoIds(theirs)), photos = {};
  await inParts(wanted.filter(id => !here.has(id)), async ids => {
    const got = (await ask({ ask: "photos", ids })).photos;
    for (const id of ids) {
      if (typeof got[id] !== "string") throw Error("Missing picture");
      photos[id] = got[id];
    }
  });
  if (!sameValue(mine, merged) && !(await takeShared(merged, photos, rev))) return false;
  await inParts(wanted.filter(id => !there.has(id)), async ids => ask({ ask: "keep", photos: await readPhotos(ids) }));
  const result = await ask({ ask: "apply", shared: JSON.stringify(merged), rev: answer.rev, device: peerDevice() });
  if (!result.ok) return false;
  await peerBase(device, merged);
  peerDone();
  return true;
}
function peerSoon(wait = 3000) {
  if (!peerRoom) return;
  clearTimeout(peerTimer);
  peerTimer = setTimeout(syncPeers, wait);
}
async function syncPeers() {
  if (!peerRoom || !state) return;
  if (peerBusy) { peerAgain = true; return; }
  peerBusy = true;
  try {
    for (const [peerId, device] of peerFriends) {
      if (!peerLeads(device)) {
        const base = await peerBase(device);
        if (!base || !sameValue(base, sharedNotebook(state))) await peerAsk.request({ ask: "sync" }, { target: peerId, timeoutMs: 20000 });
      } else if (!(await syncWith(peerId, device))) peerAgain = true;
    }
  } catch (error) {
    console.error("Sync:", error.message);
    if (peerFriends.size) { peerSay("同步中断，会自动再试"); peerAgain = true; }
  } finally {
    peerBusy = false;
    if (peerAgain) { peerAgain = false; peerSoon(4000); }
  }
}
window.peerChanged = () => { if (peerFriends.size) peerSoon(); };

async function startPeers() {
  const code = peerSetting("code");
  if (!code || peerRoom || peerStarting) return peerStarting;
  peerSay("正在找另一台设备…");
  peerStarting = (async () => {
    await loadExtra("peers.js");
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("OwnNoted room " + code));
    const name = Array.from(new Uint8Array(digest).slice(0, 12), byte => byte.toString(16).padStart(2, "0")).join("");
    if (peerSetting("code") !== code) return;
    const room = OwnNotedPeers.joinRoom({ appId: "ownnoted-notebook-sync", password: code, identity: "none", maxReceiveBytes: 400e6,
      relayConfig: { urls: peerRelays } }, name);
    peerRoom = room;
    peerAsk = room.makeAction("notebook", { kind: "request" });
    peerAsk.onRequest(answerPeer);
    room.onPeerJoin(async peer => {
      const peerId = peer.peerId || peer;
      try {
        const { device } = await peerAsk.request({ ask: "hello", device: peerDevice() }, { target: peerId, timeoutMs: 20000 });
        if (peerRoom !== room) return;
        peerFriends.set(peerId, String(device));
        peerSay("已连接另一台设备");
        peerSoon(300);
      } catch (error) { console.error("Sync:", error.message); }
    });
    room.onPeerLeave(peer => {
      peerFriends.delete(peer.peerId || peer);
      if (peerRoom === room && !peerFriends.size) peerSay("另一台设备没有打开 OwnNoted，正在等它");
    });
  })().catch(error => {
    console.error("Sync:", error.message);
    peerSay("现在无法同步，请检查网络");
  }).finally(() => { peerStarting = undefined; });
  return peerStarting;
}
async function stopPeers() {
  const room = peerRoom;
  peerRoom = undefined;
  clearTimeout(peerTimer);
  peerFriends.clear();
  try { await room?.leave(); } catch {}
}
// A phone cuts connections in the background, so look again when the person comes back.
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !peerSetting("code")) return;
  if (peerFriends.size) { peerSoon(500); return; }
  await stopPeers();
  startPeers();
});
addEventListener("online", async () => { if (peerSetting("code") && !peerFriends.size) { await stopPeers(); startPeers(); } });

function openPeerSync() {
  const code = peerSetting("code"), body = element("div", "", "peer-sync");
  if (!code) {
    const entry = document.createElement("input"), status = element("p", "", "workspace-status");
    entry.autocapitalize = "characters";
    entry.autocomplete = "off";
    entry.placeholder = "ABCD-EFGH-…";
    entry.setAttribute("aria-label", tr("另一台设备上的代码"));
    status.setAttribute("role", "status");
    const begin = async value => {
      peerSetting("code", value);
      openPeerSync();
      await stopPeers();
      startPeers();
    };
    body.append(element("p", tr("让手机和电脑上的笔记、日程和待办保持一样。两台设备直接连接，内容加密，不会存到任何服务器。")),
      element("h3", tr("第一台设备")), button("产生代码", () => begin(newPeerCode()), "primary"),
      element("h3", tr("第二台设备")), entry, button("连接", () => {
        const value = cleanPeerCode(entry.value);
        if (value.length !== 20) { status.textContent = tr("代码是 20 个字母和数字，请再检查。"); return; }
        begin(value);
      }), status, element("p", tr("两台设备都要打开 OwnNoted 并连上网络。第一次同步前会先备份。"), "peer-note"));
  } else {
    const shown = element("output", showPeerCode(code), "peer-code"), last = Number(peerSetting("last"));
    const line = element("p", peerStatus.text || (last ? `${tr("上次同步")} ${new Date(last).toLocaleString(appLocale())}` : tr("正在找另一台设备…")), "workspace-status");
    line.id = "peerStatus";
    line.setAttribute("role", "status");
    const actions = element("div", "", "feature-links");
    actions.append(button("现在同步", async () => {
      if (peerFriends.size) { syncPeers(); return; }
      await stopPeers();
      startPeers();
    }, "primary"), button("停止同步", async () => {
      if (!confirm(tr("停止同步？两台设备上的笔记都会保留。"))) return;
      peerSetting("code", null);
      await stopPeers();
      openPeerSync();
    }));
    body.append(line, element("p", tr("在另一台设备打开「设备同步」，输入这个代码：")), shown, actions,
      element("p", tr("不要把代码给别人，有代码的人可以看到你的全部笔记。两边同时改同一条笔记时，两份都会保留。"), "peer-note"));
  }
  dialogContent("设备同步", body);
}
if (peerSetting("code")) setTimeout(startPeers, 2500);
