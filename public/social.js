// Posting to TikTok, Instagram, YouTube and Facebook by hand: no service, no key, no payment.
const socialLink = (label, href, look = "studio-save") => Object.assign(element("a", tr(label), look), { href, target: "_blank", rel: "noopener noreferrer" });
// The person posts in each app, and this keeps the caption, the reminder and what is done.
const freePlaces = { tiktok: ["TikTok", "https://www.tiktok.com/tiktokstudio/upload"], instagram: ["Instagram", "https://www.instagram.com/"], youtube: ["YouTube", "https://studio.youtube.com/"], facebook: ["Facebook", "https://www.facebook.com/"] };
function openFreePost(video) {
  const form = element("div", "", "money-form"), note = element("p", "", "money-hint"), caption = Object.assign(document.createElement("textarea"), { rows: 4, maxLength: 2200, value: video.caption || "", placeholder: tr("文案和 #标签") });
  const tomorrow = new Date(Date.now() + 86400000), at = creatorField(`${video.date > iso() ? video.date : iso(tomorrow)}T20:00`, { type: "datetime-local" });
  const keep = edit => changeSoon(data => { const entry = data.videos.find(old => old.id === video.id); if (entry) edit(entry, data); });
  const words = () => caption.value.trim() || video.name;
  note.setAttribute("role", "status");
  caption.onchange = () => keep(entry => { entry.caption = caption.value.trim(); });
  form.append(moneyField("文案", caption));
  for (const [id, [name, site]] of Object.entries(freePlaces)) {
    const row = element("div", "", "social-post"), label = element("label", "", "free-done"), tick = Object.assign(document.createElement("input"), { type: "checkbox", checked: Boolean(video.byHand?.[id]) });
    label.append(tick, element("span", name));
    tick.setAttribute("aria-label", `${name} ${tr("已发")}`);
    // One tick is enough to count as posted; without any it waits again.
    tick.onchange = async () => {
      const done = tick.checked;
      const kept = await keep(entry => {
        entry.byHand = { ...entry.byHand, [id]: done };
        if (done && entry.state !== "posted") { entry.state = "posted"; entry.date = iso(); }
        else if (!done && entry.state === "posted" && !Object.values(entry.byHand).some(Boolean)) entry.state = "ready";
      });
      if (!kept) { tick.checked = !done; note.textContent = tr("保存失败，请重试"); return; }
      note.textContent = done ? tr("记下了。过几天再填播放和佣金。") : "";
      renderCreator();
    };
    const copy = () => copyAIPrompt(words(), "").then(() => true, () => false);
    const tell = copied => { note.textContent = tr(copied ? "文案已复制，在那里长按就能贴上。发好后回来打勾。" : "无法复制文案，请自己复制。"); };
    if (window.ownNotedShareVideo) row.append(label, button("去发", async () => {
      const copied = await copy();
      note.textContent = `${tr("选好视频后，再选")} ${name}`;
      if (await window.ownNotedShareVideo(words()).catch(() => false)) tell(copied); else note.textContent = tr("没有选视频。");
    }));
    else {
      const go = socialLink("去发", site, "map-link");
      go.addEventListener("click", async () => tell(await copy()));
      row.append(label, go);
    }
    form.append(row);
  }
  form.append(moneyField("哪天几点", at), button("到时间提醒我", async () => {
    const when = new Date(at.value);
    if (!(when > new Date())) { note.textContent = tr("时间已经过了，请选晚一点。"); return; }
    const [date, time] = at.value.split("T"), title = `${tr("发视频")}：${video.name}`;
    const kept = await keep((entry, data) => {
      if (entry.state !== "posted") { entry.date = date; entry.state = "ready"; }
      // Another time moves the reminder instead of adding a second one.
      const old = data.items.find(item => item.id === "post-" + video.id);
      if (old) Object.assign(old, { date, time, title });
      else data.items.unshift({ id: "post-" + video.id, kind: 2, title, body: "", created: Date.now(), folder: "", date, time, duration: 15 });
    });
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
  page.append(freePostCard());
  return [page];
}
function socialHomeCard() {
  const card = creatorCard("社交平台", "", null), row = button("", () => openCreator("social"), "shorts-next"), words = element("span");
  words.append(element("b", tr("发到 TikTok、Instagram、YouTube")), element("small", tr("免费自己发，发好打勾")));
  row.append(words, element("em", "›"));
  card.append(row);
  return card;
}
