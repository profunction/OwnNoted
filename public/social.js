// Posting to TikTok, Instagram, YouTube and Facebook by hand: no service, no key, no payment.
const socialLink = (label, href, look = "studio-save") => Object.assign(element("a", tr(label), look), { href, target: "_blank", rel: "noopener noreferrer" });
// The person posts in each app, and this keeps the caption, the reminder and what is done.
const freePlaces = { tiktok: ["TikTok", "https://www.tiktok.com/tiktokstudio/upload", 2200], instagram: ["Instagram", "https://www.instagram.com/", 2200], youtube: ["YouTube", "https://studio.youtube.com/", 5000], facebook: ["Facebook", "https://www.facebook.com/", 5000] };
const localMinute = (when = new Date()) => `${iso(when)}T${hhmm(when.getHours() * 60 + when.getMinutes())}`;
const postTimes = () => (state.postTimes || [{ id: "20:00" }]).map(entry => entry.id).sort();
// The next of the fixed times that no waiting video has yet.
function nextPostTime(videos, now = localMinute(new Date(Date.now() + 600000))) {
  const taken = new Set(videos.filter(video => video.state !== "posted" && video.date && video.time).map(video => `${video.date}T${video.time}`));
  for (let ahead = 0; ahead < 366; ahead++) for (const time of postTimes()) {
    const date = addDays(iso(), ahead);
    if (`${date}T${time}` > now && !taken.has(`${date}T${time}`)) return [date, time];
  }
  return null;
}
function planPost(data, entry, date, time) {
  const title = `${tr("发视频")}：${entry.name}`;
  if (entry.state !== "posted") Object.assign(entry, { date, time, state: "ready" });
  // Another time moves the reminder instead of adding a second one.
  const old = data.items.find(item => item.id === "post-" + entry.id);
  if (old) Object.assign(old, { date, time, title });
  else data.items.unshift({ id: "post-" + entry.id, kind: 2, title, body: "", created: Date.now(), folder: "", date, time, duration: 15 });
}
// Ready, and without a day or with one that has passed.
const unplannedPost = video => video.state === "ready" && !(video.date && `${video.date}T${video.time || "23:59"}` > localMinute());
async function planAllPosts() {
  let planned = 0;
  const kept = await changeSoon(data => {
    for (const entry of data.videos.filter(unplannedPost).sort((a, b) => a.created - b.created)) {
      const next = nextPostTime(data.videos.filter(video => video !== entry));
      if (next) { planPost(data, entry, ...next); planned++; }
    }
  });
  backupStatus(!kept ? "保存失败，请重试" : copyForLanguage(`排好 ${planned} 条，到时间会提醒你。`, `${planned} planned. You will be reminded.`, `${planned} dijadualkan. Anda akan diingatkan.`));
  renderCreator();
}
let postWeek = 0;
function postWeekCard() {
  const monday = addDays(iso(), 7 * postWeek - (dayStart(iso()).getDay() + 6) % 7), card = creatorCard("发布表", "", null), turn = element("div", "", "post-week-turn");
  const step = (label, icon, count) => { const press = button("", () => { postWeek = count; renderCreator(); }); press.textContent = icon; press.setAttribute("aria-label", tr(label)); return press; };
  turn.append(step("上个星期", "‹", postWeek - 1), element("span", `${shortDate(dayStart(monday))} – ${shortDate(dayStart(addDays(monday, 6)))}`), step("下个星期", "›", postWeek + 1));
  card.firstChild.append(turn);
  for (let index = 0; index < 7; index++) {
    const date = addDays(monday, index), row = element("div", "", "post-day"), day = element("span"), list = element("div");
    if (date === iso()) row.classList.add("is-today");
    day.append(element("b", weekdayName(dayStart(date))), element("small", shortDate(dayStart(date))));
    for (const video of creatorVideos().filter(entry => entry.date === date).sort((a, b) => (a.time || "99").localeCompare(b.time || "99"))) {
      const chip = button("", () => openFreePost(video));
      chip.textContent = `${video.state === "posted" ? "✓ " : ""}${video.time ? video.time + " " : ""}${video.name}`;
      if (video.state !== "posted" && `${date}T${video.time || "23:59"}` < localMinute()) chip.classList.add("is-late");
      list.append(chip);
    }
    row.append(day, list);
    card.append(row);
  }
  const waiting = creatorVideos().filter(unplannedPost).length, times = element("div", "", "post-times"), add = creatorField("", { type: "time" });
  times.append(element("span", tr("每天固定几点发")));
  for (const time of postTimes()) {
    const chip = button("", async () => { await changeSoon(data => { data.postTimes = postTimes().filter(old => old !== time).map(id => ({ id })); }); renderCreator(); });
    chip.textContent = `${time} ×`;
    chip.setAttribute("aria-label", `${tr("删除")} ${time}`);
    times.append(chip);
  }
  add.setAttribute("aria-label", tr("加一个时间"));
  times.append(add, button("加", async () => {
    if (!add.value) return add.focus();
    const time = add.value;
    await changeSoon(data => { data.postTimes = [...new Set([...postTimes(), time])].sort().map(id => ({ id })); });
    renderCreator();
  }));
  card.append(times);
  if (waiting) {
    const press = button("", planAllPosts, "primary");
    press.textContent = copyForLanguage(`把可以发的 ${waiting} 条排进去`, `Plan the ${waiting} ready video(s)`, `Jadualkan ${waiting} video yang sedia`);
    press.disabled = !postTimes().length;
    card.append(press);
  }
  return card;
}
// What did best, from the person's own numbers. Under three videos say nothing about a time of day.
const dayParts = [["早上", "05:00", "11:00"], ["中午", "11:00", "14:00"], ["下午", "14:00", "18:00"], ["晚上", "18:00", "23:00"], ["深夜", "23:00", "29:00"]];
function postResults() {
  const posted = creatorVideos().filter(video => video.state === "posted"), average = list => Math.round(list.reduce((sum, value) => sum + value, 0) / list.length);
  const places = Object.entries(freePlaces).map(([id, [name]]) => { const list = posted.map(video => video.viewsAt?.[id]).filter(Boolean); return list.length ? [name, average(list), list.length] : null; }).filter(Boolean);
  const times = dayParts.map(([name, from, to]) => {
    const list = posted.filter(video => video.views && video.time).filter(video => { const time = video.time < "05:00" ? hhmm(mins(video.time) + 1440) : video.time; return time >= from && time < to; }).map(video => video.views);
    return list.length > 2 ? [tr(name), average(list), list.length] : null;
  }).filter(Boolean);
  return { places, times };
}
function postResultCard() {
  const { places, times } = postResults(), card = creatorCard("哪里和几点最好", "", null);
  for (const [title, rows] of [["每条平均播放，按平台", places], ["每条平均播放，按时间", times]]) {
    if (!rows.length) continue;
    const most = Math.max(...rows.map(([, value]) => value));
    card.append(element("p", tr(title), "money-hint"));
    for (const [name, value, count] of rows.sort((a, b) => b[1] - a[1])) {
      const line = element("div", "", "post-best"), bar = element("span", "", "post-share");
      bar.style.setProperty("--share", value / most);
      line.append(element("b", name), element("span", `${chartNumber(value)} · ${count} ${tr("条视频")}`), bar);
      card.append(line);
    }
  }
  if (!times.length) card.append(element("p", tr("发好打勾，过几天填播放数。同一段时间有 3 条以上，这里就会比较几点发最好。"), "money-hint"));
  return card;
}
function openPostWords(old) {
  const fields = { name: creatorField(old?.name, { required: true, maxLength: 40, placeholder: tr("例如：唇釉标签") }), text: Object.assign(document.createElement("textarea"), { rows: 5, maxLength: 1000, required: true, value: old?.text || "", placeholder: tr("#标签，或常用的留言回复") }) };
  const { form, actions } = creatorForm(old ? "改常用文字" : "加常用文字", "postWords", old, fields);
  form.append(moneyField("名称", fields.name), moneyField("文字", fields.text), actions);
}
const messagePlaces = { TikTok: "https://www.tiktok.com/messages", Instagram: "https://www.instagram.com/direct/inbox/", YouTube: "https://studio.youtube.com/", Facebook: "https://www.facebook.com/messages/" };
function postWordsCard() {
  const card = creatorCard("留言和常用文字", "加常用文字", () => openPostWords()), links = element("div", "", "feature-links");
  for (const [name, site] of Object.entries(messagePlaces)) links.append(socialLink(name, site, "map-link"));
  card.append(element("p", tr("先复制常用回复，再打开平台贴上。"), "money-hint"));
  for (const entry of state.postWords || []) {
    const row = element("div", "", "social-post"), words = element("span");
    words.append(element("b", entry.name), element("small", entry.text.slice(0, 80)));
    row.append(words, button("复制", () => copyAIPrompt(entry.text, "").then(() => backupStatus("已复制。"), () => backupStatus("无法复制文案，请自己复制。"))), button("改", () => openPostWords(entry)));
    card.append(row);
  }
  card.append(links);
  return card;
}
function openFreePost(video) {
  const form = element("div", "", "money-form"), note = element("p", "", "money-hint"), caption = Object.assign(document.createElement("textarea"), { rows: 4, maxLength: 2200, value: video.caption || "", placeholder: tr("文案和 #标签") });
  const planned = video.state !== "posted" && video.date && video.time && `${video.date}T${video.time}` > localMinute() ? [video.date, video.time] : video.state !== "posted" && video.date > iso() ? [video.date, postTimes()[0] || "20:00"] : nextPostTime(creatorVideos().filter(entry => entry.id !== video.id)) || [addDays(iso(), 1), "20:00"];
  const at = creatorField(planned.join("T"), { type: "datetime-local" });
  const keep = edit => changeSoon(data => { const entry = data.videos.find(old => old.id === video.id); if (entry) edit(entry, data); });
  const own = {}, words = id => own[id]?.value.trim() || caption.value.trim() || video.name;
  note.setAttribute("role", "status");
  caption.onchange = () => keep(entry => { entry.caption = caption.value.trim(); });
  form.append(moneyField("文案", caption));
  if (state.postWords?.length) {
    const pick = creatorSelect(state.postWords.map(entry => [entry.id, entry.name]), "", "加上常用文字");
    pick.setAttribute("aria-label", tr("加上常用文字"));
    pick.onchange = () => {
      const text = state.postWords.find(entry => entry.id === pick.value)?.text;
      if (text) { caption.value = `${caption.value.trim()}\n${text}`.trim().slice(0, caption.maxLength); caption.onchange(); }
      pick.value = "";
    };
    form.append(pick);
  }
  for (const [id, [name, site, most]] of Object.entries(freePlaces)) {
    const row = element("div", "", "social-post"), label = element("label", "", "free-done"), tick = Object.assign(document.createElement("input"), { type: "checkbox", checked: Boolean(video.byHand?.[id]) });
    label.append(tick, element("span", name));
    tick.setAttribute("aria-label", `${name} ${tr("已发")}`);
    // One tick is enough to count as posted; without any it waits again.
    tick.onchange = async () => {
      const done = tick.checked;
      const kept = await keep((entry, data) => {
        entry.byHand = { ...entry.byHand, [id]: done };
        if (done && entry.state !== "posted") {
          const now = localMinute();
          // The planned time counts if it has just passed.
          if (entry.date !== iso() || !entry.time || `${entry.date}T${entry.time}` > now) entry.time = now.slice(11);
          entry.state = "posted"; entry.date = iso();
          data.items = data.items.filter(item => item.id !== "post-" + entry.id || item.done || `${item.date}T${item.time}` <= now);
        }
        else if (!done && entry.state === "posted" && !Object.values(entry.byHand).some(Boolean)) entry.state = "ready";
      });
      if (!kept) { tick.checked = !done; note.textContent = tr("保存失败，请重试"); return; }
      views.hidden = !done;
      note.textContent = done ? tr("记下了。过几天再填播放和佣金。") : "";
      renderCreator();
    };
    const copy = () => copyAIPrompt(words(id), "").then(() => true, () => false);
    const tell = copied => { note.textContent = tr(copied ? "文案已复制，在那里长按就能贴上。发好后回来打勾。" : "无法复制文案，请自己复制。"); };
    if (window.ownNotedShareVideo) row.append(label, button("去发", async () => {
      const copied = await copy();
      note.textContent = `${tr("选好视频后，再选")} ${name}`;
      if (await window.ownNotedShareVideo(words(id)).catch(() => false)) tell(copied); else note.textContent = tr("没有选视频。");
    }));
    else {
      const go = socialLink("去发", site, "map-link");
      go.addEventListener("click", async () => tell(await copy()));
      row.append(label, go);
    }
    // How it did in this place. The sum is what the other pages count.
    const views = creatorNumber(video.viewsAt?.[id], { placeholder: tr("播放"), hidden: !tick.checked });
    views.setAttribute("aria-label", `${name} ${tr("播放")}`);
    views.onchange = async () => {
      const kept = await keep(entry => {
        entry.viewsAt = { ...entry.viewsAt, [id]: Math.max(0, views.valueAsNumber || 0) };
        entry.views = Object.values(entry.viewsAt).reduce((sum, value) => sum + value, 0);
      });
      note.textContent = tr(kept ? "播放数已记下。" : "保存失败，请重试");
      if (kept) renderCreator();
    };
    label.after(views);
    const other = element("details", "", "social-own"), text = own[id] = Object.assign(document.createElement("textarea"), { rows: 3, value: video.captions?.[id] || "", placeholder: tr("空着就用上面的文案") }), count = element("small");
    const tally = () => { const length = [...words(id)].length; count.textContent = `${length} / ${most}`; count.classList.toggle("is-over", length > most); };
    text.setAttribute("aria-label", `${name} ${tr("文案")}`);
    text.oninput = tally;
    text.onchange = () => keep(entry => { entry.captions = { ...entry.captions, [id]: text.value.trim() }; });
    caption.addEventListener("input", tally);
    other.append(element("summary", tr("这个平台用别的文案")), text, count);
    other.open = Boolean(text.value);
    tally();
    form.append(row, other);
  }
  form.append(moneyField("哪天几点", at), button("到时间提醒我", async () => {
    const when = new Date(at.value);
    if (!(when > new Date())) { note.textContent = tr("时间已经过了，请选晚一点。"); return; }
    const kept = await keep((entry, data) => planPost(data, entry, ...at.value.split("T")));
    note.textContent = tr(kept ? "已放进时间表。" : "保存失败，请重试");
    if (kept) renderCreator();
  }), note);
  dialogContent(video.name, form);
}
const postedPlaces = video => Object.entries(freePlaces).filter(([id]) => video.byHand?.[id]).map(([, [name]]) => name).join(", ");
// One that is out in some places stays for a week, so that the others can follow.
const unfinishedPost = video => video.state !== "posted" || Boolean(postedPlaces(video)) && video.date > addDays(iso(), -7) && !Object.keys(freePlaces).every(id => video.byHand[id]);
function freePostCard() {
  const card = creatorCard("免费：自己发", "", null), waiting = creatorVideos().filter(unfinishedPost).slice(0, 6);
  card.append(element("p", tr("文案帮你复制好，你在 TikTok、Instagram、YouTube 和 Facebook 自己按发布。不用密钥，也不用付钱。"), "money-hint"));
  for (const video of waiting) {
    const row = button("", () => openFreePost(video), "shorts-next"), words = element("span");
    words.append(element("b", video.name), element("small", postedPlaces(video) ? `${tr("已发")}: ${postedPlaces(video)}` : video.date ? shortDate(dayStart(video.date)) : tr("还没定日期")));
    row.append(words, element("em", "›"));
    card.append(row);
  }
  card.append(button("加视频", () => openVideoForm(), waiting.length ? "" : "primary"));
  return card;
}
function creatorSocialPage() {
  const page = element("div", "", "shorts-home");
  page.append(ownAccountCard(), postWeekCard(), freePostCard(), postResultCard(), postWordsCard());
  return [page];
}
function socialHomeCard() {
  const card = creatorCard("社交平台", "", null), row = button("", () => openCreator("social"), "shorts-next"), words = element("span");
  words.append(element("b", tr("发布表、提醒和常用文字")), element("small", tr("免费自己发，发好打勾")));
  row.append(words, element("em", "›"));
  card.append(row);
  return card;
}
