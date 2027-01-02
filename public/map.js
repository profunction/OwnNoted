// The map: where appointments, tasks, notes and spending took place, and places worth keeping.
// Streets come from OpenFreeMap (OpenStreetMap data) and place search from Photon. Neither is asked anything before the
// person opens the map. The position of the phone is only shown on the map and never stored by itself.
const mapPage = $("mapPage"), placeDialog = $("placeDialog"), mapLimit = 300;
const mapKinds = { plan: ["日程", "🗓️"], task: ["待办", "☑️"], note: ["笔记", "📝"], money: ["记账", "💰"], saved: ["收藏", "⭐"] };
const placeIcons = ["⭐", "🏠", "💼", "🍜", "🛒", "🅿️", "🏥", "🏫"];
let mapOnly = "", mapWords = "", mapChosen = "", mapShown = null, mapPins = [], myPlace = null, myWatch = null, mapUsed = false;
const goodPlace = place => Number.isFinite(place?.lat) && Number.isFinite(place?.lon) && Math.abs(place.lat) <= 90 && Math.abs(place.lon) <= 180;
try { mapUsed = localStorage.getItem("OwnNoted.map") === "1"; } catch {}

function distanceBetween(a, b) {
  const turn = Math.PI / 180, up = (b.lat - a.lat) * turn / 2, side = (b.lon - a.lon) * turn / 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(Math.sin(up) ** 2 + Math.cos(a.lat * turn) * Math.cos(b.lat * turn) * Math.sin(side) ** 2)));
}
const distanceText = km => km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;

// Everything that has a place, newest first.
function placesOnMap() {
  const rows = (state.places || []).map(place => ({ key: "p" + place.id, kind: "saved", icon: place.icon || "⭐", title: place.name, detail: place.note || "", place, order: place.created || 0, open: () => openPlaceForm(place) }));
  for (const item of state.items) if (item.place) {
    const kind = item.kind === 0 ? "note" : item.date && item.time ? "plan" : "task";
    rows.push({ key: "i" + item.id, kind, icon: item.kind === 3 ? "✅" : mapKinds[kind][1], title: item.title, place: item.place, order: item.created || 0,
      detail: [item.date && shortDate(dayStart(item.date)), item.time, item.place.name].filter(Boolean).join(" · "),
      open: () => item.kind === 0 ? goToNote(item.id) : edit(state.items.find(entry => entry.id === item.id)) });
  }
  for (const entry of moneyList()) if (entry.place) rows.push({ key: "m" + entry.id, kind: "money", icon: kindOf(entry).icon, title: `${moneyName(entry)} · ${money(entry.amount)}`, place: entry.place,
    detail: [shortDate(dayStart(entry.date)), entry.place.name].filter(Boolean).join(" · "), order: entry.created || 0, open: () => openMoneyForm(entry) });
  return rows.filter(row => goodPlace(row.place)).sort((a, b) => b.order - a.order);
}

function openMap() {
  mapOnly = mapChosen = "";
  libraryDialog.close();
  if (view === 14) renderMap(); else show(14);
  scrollTo(0, 0);
}
function outsideLink(label, url) {
  const link = element("a", tr(label), "map-link");
  Object.assign(link, { href: url, target: "_blank", rel: "noopener noreferrer" });
  return link;
}
const routeLinks = place => [outsideLink("Google 地图导航", `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`), outsideLink("Waze 导航", `https://waze.com/ul?ll=${place.lat},${place.lon}&navigate=yes`)];

// Nothing goes out before this was agreed to once.
function askForMap(ready) {
  const box = element("div", "", "map-ask");
  box.append(element("b", tr("地图要用到网络")), element("p", tr("打开后，你看的区域会向 OpenFreeMap 下载，搜索的文字会送到 Photon；按「我的位置」查地名时，位置也会送给它。你的笔记和账目不会送出去。")),
    button("打开地图", () => { mapUsed = true; try { localStorage.setItem("OwnNoted.map", "1"); } catch {} ready(); }, "primary"));
  return box;
}
let mapStyleReady;
async function makeMap(box, trouble) {
  await loadExtra("maplibre.js");
  mapStyleReady ||= extraBytes("maplibre.css").then(bytes => document.head.append(Object.assign(document.createElement("style"), { textContent: new TextDecoder().decode(bytes) })));
  await mapStyleReady;
  if (!box.isConnected) return null;
  let last = null;
  try { last = JSON.parse(localStorage.getItem("OwnNoted.mapView")); } catch {}
  if (!goodPlace(last)) last = { lat: 3.139, lon: 101.6869, zoom: 9 };
  const map = new maplibregl.Map({
    container: box, center: [last.lon, last.lat], zoom: last.zoom || 12, maxZoom: 19, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, touchPitch: false,
    style: `https://tiles.openfreemap.org/styles/${document.body.classList.contains("dark-theme") ? "dark" : "liberty"}`,
    locale: { "NavigationControl.ZoomIn": tr("放大"), "NavigationControl.ZoomOut": tr("缩小"), "AttributionControl.ToggleAttribution": tr("地图来源"), "Map.Title": tr("地图") },
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
  map.on("error", event => { console.warn("Map:", event.error?.message); if (!map.isStyleLoaded()) trouble.hidden = false; });
  map.on("load", () => {
    trouble.hidden = true;
    const names = { zh: ["name:zh-Hans", "name:zh"], ms: ["name:ms"], en: ["name:en"] }[appLanguage] || [];
    for (const layer of map.getStyle().layers) {
      if (layer.type === "symbol" && JSON.stringify(layer.layout?.["text-field"] || "").includes("name"))
        map.setLayoutProperty(layer.id, "text-field", ["coalesce", ...names.map(name => ["get", name]), ["get", "name:latin"], ["get", "name"]]);
    }
  });
  map.on("moveend", () => {
    const { lng, lat } = map.getCenter();
    try { localStorage.setItem("OwnNoted.mapView", JSON.stringify({ lat, lon: lng, zoom: map.getZoom() })); } catch {}
  });
  return map;
}
// A map can be taken down only once. The graphics part may also have failed on its own before.
const droppedMaps = new WeakSet();
function dropMap(map) {
  if (!map || droppedMaps.has(map)) return;
  droppedMaps.add(map);
  try { map.remove(); } catch (error) { console.warn("Map:", error.message); }
}
function mapTrouble(retry) {
  const box = element("div", "", "map-trouble");
  box.setAttribute("role", "status");
  box.hidden = true;
  box.append(element("p", tr("地图载不到，请检查网络。")), button("再试一次", retry));
  return box;
}

// Once: a promise. The browser or phone asks for permission itself.
function whereAmI() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(Error(tr("这台设备不能定位。请搜索地点，或在地图上选。")));
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve(myPlace = { lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy }),
      problem => reject(Error(tr(problem.code === 1 ? "没有定位权限。请在手机设置里允许 OwnNoted 使用位置。" : "定不到位置。请打开手机的定位，到靠窗或户外再试，或直接在地图上选。"))),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 15000 });
  });
}
function showMe(map, pin) {
  if (!myPlace) return pin;
  if (!pin) {
    const dot = element("div", "", "map-me");
    dot.setAttribute("aria-label", tr("我的位置"));
    pin = new maplibregl.Marker({ element: dot }).setLngLat([myPlace.lon, myPlace.lat]).addTo(map);
  }
  return pin.setLngLat([myPlace.lon, myPlace.lat]);
}
function stopFollowing() {
  if (myWatch !== null) navigator.geolocation.clearWatch(myWatch);
  myWatch = null;
}

async function findPlaces(words, near) {
  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", words);
  url.searchParams.set("limit", "8");
  if (near) { url.searchParams.set("lat", near.lat.toFixed(2)); url.searchParams.set("lon", near.lon.toFixed(2)); }
  return placeAnswer(url);
}
async function placeAnswer(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000), referrerPolicy: "origin", credentials: "omit" });
  if (!response.ok) throw Error(`Place search ${response.status}`);
  return ((await response.json()).features || []).map(({ geometry, properties = {} }) => {
    const [lon, lat] = geometry?.coordinates || [], street = [properties.housenumber, properties.street].filter(Boolean).join(" ");
    const name = properties.name || street || properties.city || properties.country || "";
    return { name: String(name).slice(0, 120), detail: [...new Set([street, properties.district, properties.city, properties.state, properties.country])].filter(part => part && part !== name).join(", ").slice(0, 200), lat, lon };
  }).filter(place => place.name && goodPlace(place));
}

function renderMap() {
  mapPage.hidden = view !== 14;
  document.body.classList.toggle("map-open", view === 14);
  if (view !== 14) {
    stopFollowing();
    dropMap(mapShown?.map);
    mapShown = null; mapPins = [];
    return mapPage.replaceChildren();
  }
  if (!mapShown) buildMapPage();
  drawMapPlaces();
}
function buildMapPage() {
  const top = element("div", "", "money-top"), back = button("", () => openWorkspaceMode("home"), "money-icon"), body = element("div", "", "money-body");
  back.append(workspaceIcon("house"));
  back.setAttribute("aria-label", tr("首页"));
  top.append(back, element("b", tr("地图"), "money-title"), element("span", "", "money-icon"));
  const here = mapShown = { frame: element("div", "", "map-frame"), chips: element("div", "", "money-codes"), chosen: element("div", "", "map-chosen"), list: element("div"), note: element("p", "", "money-hint"), map: null, me: null };
  here.note.setAttribute("role", "status");
  here.note.hidden = true;
  const start = () => {
    const box = element("div", "", "map-box"), trouble = mapTrouble(() => { dropMap(here.map); here.map = here.me = null; mapPins = []; start(); });
    const me = button("我的位置", followMe, "map-locate");
    me.prepend(workspaceIcon("locate"));
    here.locate = me;
    here.frame.replaceChildren(box, trouble, me);
    makeMap(box, trouble).then(map => {
      if (!map) return;
      if (mapShown !== here) return dropMap(map);
      here.map = map;
      drawMapPlaces(true);
    }).catch(error => { console.warn("Map:", error.message); trouble.hidden = false; });
  };
  const search = placeSearch(place => { here.found = place; mapChosen = "found"; drawMapPlaces(); goTo(place); });
  body.append(search, here.chips, here.frame, here.note, here.chosen, here.list);
  const add = button("＋", () => openPlaceForm(), "money-add");
  add.setAttribute("aria-label", tr("收藏地点"));
  mapPage.replaceChildren(top, body, add);
  if (mapUsed) start(); else { search.hidden = true; here.frame.append(askForMap(() => { search.hidden = false; start(); })); }
}
const goTo = (place, zoom = 15) => mapShown?.map?.easeTo({ center: [place.lon, place.lat], zoom: Math.max(mapShown.map.getZoom(), zoom), duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500 });
function followMe() {
  const here = mapShown, say = text => { here.note.textContent = text; here.note.hidden = !text; };
  if (myWatch !== null) { stopFollowing(); here.locate.setAttribute("aria-pressed", "false"); return say(""); }
  say(tr("正在找你的位置…"));
  whereAmI().then(place => {
    if (mapShown !== here || myWatch !== null) return;
    say(`${tr("找到了，误差约")} ${distanceText((place.accuracy || 10) / 1000)}`);
    here.me = here.map ? showMe(here.map, here.me) : null;
    here.locate.setAttribute("aria-pressed", "true");
    goTo(place);
    drawMapPlaces();
    // The dot keeps up while this page is open.
    myWatch = navigator.geolocation.watchPosition(({ coords }) => {
      myPlace = { lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy };
      if (mapShown === here && here.map) here.me = showMe(here.map, here.me);
    }, () => {}, { enableHighAccuracy: true, maximumAge: 5000 });
  }, problem => { if (mapShown === here) say(problem.message); });
}
// Answers come after pressing search, not with every letter, as the free service asks.
function placeSearch(chosen) {
  const form = element("form", "", "map-search"), words = document.createElement("input"), go = element("button", tr("搜索")), results = element("div", "", "map-results");
  Object.assign(words, { type: "search", maxLength: 120, placeholder: tr("找地方，例如：Mid Valley") });
  words.setAttribute("aria-label", tr("找地方"));
  results.setAttribute("role", "status");
  form.append(words, go, results);
  words.oninput = () => { if (!words.value) results.replaceChildren(); };
  form.onsubmit = async event => {
    event.preventDefault();
    if (!words.value.trim() || go.disabled) return;
    go.disabled = true;
    results.replaceChildren(element("p", tr("正在找…")));
    try {
      let near = myPlace;
      try { near ||= JSON.parse(localStorage.getItem("OwnNoted.mapView")); } catch {}
      const found = await findPlaces(words.value.trim(), goodPlace(near) ? near : null);
      results.replaceChildren(...found.map(place => {
        const row = button("", () => { results.replaceChildren(); words.blur(); chosen(place); });
        row.append(element("b", place.name), element("small", place.detail));
        return row;
      }));
      if (!found.length) results.append(element("p", tr("找不到。换个写法，或直接在地图上选。")));
    } catch (error) {
      console.warn("Place search:", error.message);
      results.replaceChildren(element("p", tr("现在搜不到，请检查网络后再试。")));
    } finally { go.disabled = false; }
  };
  return form;
}
function drawMapPlaces(fit = false) {
  const here = mapShown, all = placesOnMap(), counts = Object.groupBy ? Object.groupBy(all, row => row.kind) : all.reduce((sum, row) => ((sum[row.kind] ||= []).push(row), sum), {});
  if (mapOnly && !counts[mapOnly]) mapOnly = "";
  here.chips.replaceChildren(...[["", "全部", ""], ...Object.entries(mapKinds).map(([id, [label, icon]]) => [id, label, icon])].filter(([id]) => !id || counts[id]).map(([id, label, icon]) => {
    const chip = button("", () => { mapOnly = id; mapChosen = ""; drawMapPlaces(true); });
    chip.textContent = `${icon} ${tr(label)} ${id ? counts[id].length : all.length}`.trim();
    chip.setAttribute("aria-pressed", String(mapOnly === id));
    return chip;
  }));
  here.chips.hidden = !all.length;
  const rows = all.filter(row => !mapOnly || row.kind === mapOnly).slice(0, mapLimit);
  // Nearest first once the position is known.
  if (myPlace) for (const row of rows) row.away = distanceBetween(myPlace, row.place);
  const listed = myPlace ? [...rows].sort((a, b) => a.away - b.away) : rows;
  const pick = row => { mapChosen = row.key; drawMapPlaces(); goTo(row.place); here.frame.scrollIntoView({ block: "nearest" }); };
  here.list.replaceChildren(...listed.slice(0, 60).map(row => placeRow(row.icon, row.title, row.detail, row.away === undefined ? "" : distanceText(row.away), "", () => pick(row))));
  if (!rows.length) here.list.append(placeEmpty("还没有地点。按 ＋ 收藏一个，或在日程、笔记、记账里按「加地点」。"));
  const found = here.found && { key: "found", icon: "📍", title: here.found.name, detail: here.found.detail || "", place: here.found };
  const chosen = mapChosen === "found" ? found : rows.find(row => row.key === mapChosen);
  here.chosen.replaceChildren();
  if (chosen) {
    const card = element("section", "", "money-card"), actions = element("div", "", "feature-links");
    if (chosen.key === "found") actions.append(button("收藏", () => openPlaceForm({ name: chosen.title, lat: chosen.place.lat, lon: chosen.place.lon })), button("在这里加日程", () => planAt(chosen.place)));
    else actions.append(button(chosen.kind === "saved" ? "修改" : "打开记录", chosen.open));
    actions.append(...routeLinks(chosen.place));
    card.append(element("h3", `${chosen.icon} ${chosen.title}`), element("p", [chosen.detail, myPlace && distanceText(distanceBetween(myPlace, chosen.place))].filter(Boolean).join(" · "), "money-hint"), actions);
    here.chosen.append(card);
  }
  if (!here.map) return;
  for (const pin of mapPins) pin.remove();
  mapPins = [...rows, ...(chosen === found && found ? [found] : [])].map(row => {
    const pin = button("", event => { event.stopPropagation(); if (row.key !== "found") pick(row); }, "map-pin");
    pin.append(element("span", row.icon));
    pin.setAttribute("aria-label", row.title);
    pin.setAttribute("aria-pressed", String(row.key === mapChosen));
    return new maplibregl.Marker({ element: pin, anchor: "bottom" }).setLngLat([row.place.lon, row.place.lat]).addTo(here.map);
  });
  here.me = showMe(here.map, here.me);
  if (fit && rows.length) {
    const area = new maplibregl.LngLatBounds();
    for (const row of rows) area.extend([row.place.lon, row.place.lat]);
    here.map.fitBounds(area, { padding: 60, maxZoom: 14, duration: 0 });
  }
}
function planAt(place) {
  edit(null, 2);
  setEditorPlace({ name: place.name, lat: place.lat, lon: place.lon });
}

// Places kept on purpose.
function openPlaceForm(place = {}) {
  const form = element("form", "", "money-form"), name = document.createElement("input"), note = document.createElement("input"), icons = element("div", "", "money-codes"), save = element("button", tr("保存"), "primary");
  Object.assign(name, { type: "text", required: true, maxLength: 80, value: place.name || "", placeholder: tr("例如：妈妈家、停车位") });
  Object.assign(note, { type: "text", maxLength: 200, value: place.note || "" });
  let icon = place.icon || "⭐";
  for (const one of placeIcons) icons.append(button(one, () => { icon = one; mark(); }));
  const mark = () => { for (const chip of icons.children) chip.setAttribute("aria-pressed", String(chip.textContent === icon)); };
  mark();
  const spot = placeField(goodPlace(place) ? { name: place.name, lat: place.lat, lon: place.lon } : null, chosen => { if (chosen && !name.value) name.value = chosen.name; });
  const actions = element("div", "", "feature-links");
  actions.append(save);
  if (place.id) actions.append(button("删除", () => { libraryDialog.close(); mapChosen = ""; removeFrom("places", place.id, place.name, renderMap); }));
  form.append(moneyField("名称", name), icons, spot.node, moneyField("备注", note), actions);
  form.onsubmit = async event => {
    event.preventDefault();
    if (!spot.value) return backupStatus("请先选一个地点。");
    save.disabled = true;
    const id = place.id || crypto.randomUUID(), { lat, lon } = spot.value;
    if (!await changeSoon(data => {
      const list = data.places ||= [], at = list.findIndex(other => other.id === id), made = { id, created: place.created || Date.now(), name: name.value.trim(), icon, note: note.value.trim(), lat, lon };
      if (at < 0) list.unshift(made); else list[at] = made;
    })) { save.disabled = false; return backupStatus("保存失败，请重试"); }
    libraryDialog.close();
    mapOnly = ""; mapChosen = "p" + id;
    if (view === 14) { drawMapPlaces(); goTo({ lat, lon }); }
  };
  dialogContent(place.id ? "改地点" : "收藏地点", form);
}

// A line for any form: no place yet, or its name with a way to change and remove it.
function placeField(value, changed = () => {}) {
  const field = { node: element("div", "", "place-field"), value: goodPlace(value) ? value : null, set(next) { field.value = goodPlace(next) ? next : null; draw(); changed(field.value); } };
  const draw = () => {
    const pick = button("", async () => { const next = await pickPlace(field.value); if (next) field.set(next); }, "place-pick");
    pick.append(element("span", "📍"), element("span", field.value ? field.value.name || tr("地图上的位置") : tr("加地点")));
    field.node.replaceChildren(pick);
    if (!field.value) return;
    const clear = button("×", () => field.set(null), "place-clear");
    clear.setAttribute("aria-label", tr("拿掉地点"));
    field.node.append(clear);
  };
  draw();
  return field;
}
// The map with a mark in its middle: search, use the phone's position, or move the map. Resolves to a place or null.
// Closing is reported a moment later. If the window was opened again by then, the report is about the one before.
let placeFinish = null;
placeDialog.onclose = () => { if (!placeDialog.open) placeFinish?.(); };
function pickPlace(now) {
  if (placeDialog.open) return Promise.resolve(null);
  placeFinish?.();
  return new Promise(resolve => {
    let map = null, answer = null, me = null;
    const head = element("div", "", "map-pick-head"), frame = element("div", "", "map-frame map-pick"), name = document.createElement("input"), note = element("p", "", "money-hint"), use = button("用这里", () => {
      if (!map) return;
      const { lng, lat } = map.getCenter();
      answer = { name: name.value.trim() || `${lat.toFixed(5)}, ${lng.toFixed(5)}`, lat: Math.round(lat * 1e6) / 1e6, lon: Math.round((((lng + 540) % 360 + 360) % 360 - 180) * 1e6) / 1e6 };
      placeDialog.close();
    }, "primary"), saved = element("div", "", "money-codes");
    Object.assign(name, { type: "text", maxLength: 80, value: now?.name || "" });
    note.setAttribute("role", "status");
    let typed = Boolean(now?.name);
    name.oninput = () => { typed = Boolean(name.value); };
    const move = place => { map?.jumpTo({ center: [place.lon, place.lat], zoom: Math.max(16, map.getZoom()) }); if (place.name) { name.value = place.name; typed = true; } };
    const start = () => {
      const box = element("div", "", "map-box"), trouble = mapTrouble(() => { dropMap(map); map = me = null; start(); }), mark = element("div", "📍", "map-middle");
      const mine = button("我的位置", async () => {
        note.textContent = tr("正在找你的位置…");
        try {
          const place = await whereAmI();
          if (!placeDialog.open || !map) return;
          note.textContent = `${tr("找到了，误差约")} ${distanceText((place.accuracy || 10) / 1000)}`;
          move({ lat: place.lat, lon: place.lon });
          me = showMe(map, me);
          if (typed) return;
          // The name of the street, if the service knows it.
          const near = await placeAnswer(new URL(`https://photon.komoot.io/reverse?lat=${place.lat}&lon=${place.lon}`)).catch(() => []);
          if (!typed && near[0]) name.value = near[0].name;
        } catch (problem) { note.textContent = problem.message; }
      }, "map-locate");
      mine.prepend(workspaceIcon("locate"));
      mark.setAttribute("aria-hidden", "true");
      frame.replaceChildren(box, trouble, mark, mine);
      use.disabled = true;
      makeMap(box, trouble).then(made => {
        if (!made) return;
        if (!placeDialog.open) return dropMap(made);
        map = made;
        use.disabled = false;
        if (goodPlace(now)) move(now);
      }).catch(error => { console.warn("Map:", error.message); trouble.hidden = false; });
    };
    const search = placeSearch(move), close = button("×", () => placeDialog.close());
    close.setAttribute("aria-label", tr("关闭"));
    head.append(element("h2", tr("选地点")), close);
    for (const place of (state.places || []).slice(0, 12)) saved.append(button(`${place.icon || "⭐"} ${place.name}`, () => { answer = { name: place.name, lat: place.lat, lon: place.lon }; placeDialog.close(); }));
    saved.hidden = !saved.children.length;
    placeDialog.replaceChildren(head, saved, search, frame, note, moneyField("地点名称", name), use);
    placeFinish = () => { placeFinish = null; dropMap(map); map = null; placeDialog.replaceChildren(); resolve(answer); };
    placeDialog.showModal();
    if (mapUsed) start(); else { search.hidden = true; use.disabled = true; frame.append(askForMap(() => { search.hidden = false; start(); })); }
  });
}

// The entry form and the notebook.
const editorPlace = placeField(null);
$("editPics").before(editorPlace.node);
const setEditorPlace = place => editorPlace.set(place);
$("notePlace").onclick = async () => {
  $("notebookActions").open = false;
  const id = notebookSelection, old = state.items.find(item => item.id === id)?.place;
  if (!id) return;
  const form = element("div", "", "money-form"), save = button("保存", async () => {
    if (!await settleNotebook() || !await changeSoon(data => { const item = data.items.find(entry => entry.id === id); if (item) field.value ? item.place = field.value : delete item.place; })) return backupStatus("保存失败，请重试");
    libraryDialog.close();
  }, "primary"), links = element("div", "", "feature-links"), field = placeField(old, draw);
  function draw(place) { links.replaceChildren(...(place ? routeLinks(place) : [])); }
  draw(field.value);
  form.append(field.node, links, save);
  dialogContent("这篇笔记的地点", form);
};

// "带我去妈妈家", "车停在这里" and "我在哪里".
async function placeSpoken(plan) {
  if (plan.type === "map") { jarvisDialog.close(); openMap(); return jarvisSay("好的。", "Done."); }
  if (plan.type === "goto") {
    const words = plan.query.toLowerCase(), found = placesOnMap().find(row => row.kind === "saved" && row.title.toLowerCase().includes(words)) || placesOnMap().find(row => `${row.title} ${row.place.name}`.toLowerCase().includes(words));
    const url = found ? `https://www.google.com/maps/dir/?api=1&destination=${found.place.lat},${found.place.lon}` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(plan.query)}`;
    const link = outsideLink("Google 地图导航", url);
    libraryDialog.close();
    link.click();
    return jarvisSay(`好的，打开地图去${found?.title || plan.query}。`, `Opening the way to ${found?.title || plan.query}.`);
  }
  let place;
  try { place = await whereAmI(); } catch (problem) { return problem.message; }
  if (plan.type === "here") {
    const near = mapUsed ? await placeAnswer(new URL(`https://photon.komoot.io/reverse?lat=${place.lat}&lon=${place.lon}`)).catch(() => []) : [];
    if (near[0]) return jarvisSay(`你在${near[0].name}附近${near[0].detail ? "，" + near[0].detail : ""}。`, `You are near ${near[0].name}${near[0].detail ? ", " + near[0].detail : ""}.`);
    return jarvisSay(`你在 ${place.lat.toFixed(5)}, ${place.lon.toFixed(5)}。打开地图可以看到。`, `You are at ${place.lat.toFixed(5)}, ${place.lon.toFixed(5)}. Open the map to see it.`);
  }
  // The car is always the same entry, so the last place counts.
  const name = plan.car ? jarvisSay("停车位", "Parked car") : plan.name;
  const old = plan.car && (state.places || []).find(other => other.car), id = old?.id || crypto.randomUUID();
  if (!await changeSoon(data => {
    data.places = [{ id, created: Date.now(), name, icon: plan.car ? "🅿️" : "⭐", note: "", lat: place.lat, lon: place.lon, ...(plan.car && { car: true }) }, ...(data.places || []).filter(other => other.id !== id)];
  })) return jarvisSay("保存失败，请再说一次。", "That could not be saved. Please say it again.");
  return plan.car ? jarvisSay("记住了。要找车时说：带我去停车位。", "Got it. Say: take me to my car.") : jarvisSay(`已收藏「${name}」。`, `Saved "${name}".`);
}

function placeRow(icon, title, detail, value, below, action) {
  const row = button("", action, "money-row"), label = element("span"), amount = element("span", "", "money-amount");
  label.append(element("b", title), element("small", detail));
  amount.append(element("b", value), element("small", below));
  row.append(element("i", icon), label, amount);
  return row;
}
const placeEmpty = text => { const box = element("div", "", "money-empty"); box.append(element("p", tr(text))); return box; };
