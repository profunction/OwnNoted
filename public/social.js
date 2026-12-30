// Posting to TikTok, Instagram, YouTube and others through Postiz (https://github.com/gitroomhq/postiz-app), an
// open-source program that the person runs or subscribes to. The app or desktop program keeps its key and talks to it.
if (location.protocol === "ownnoted:") {
  const ask = async (what, more = {}) => {
    const response = await fetch("/api/social", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ask: what, ...more }) });
    if (!response.ok) throw Error((await response.json()).fault || "");
    return response.json();
  };
  window.ownNotedSocial = {
    address: async () => (await ask("address")).address,
    connect: (address, key) => ask("connect", { address, key }),
    forget: () => ask("forget"),
    call: (method, path, body) => ask("call", { method, path, body }),
    upload: async () => { const answer = await ask("upload"); return answer.canceled ? null : answer; },
  };
}
const socialCloud = "https://api.postiz.com/public/v1", socialSite = "https://platform.postiz.com/";
// Name, longest text, and whether it takes nothing without a video. Others need choices that are made in Postiz itself.
const socialPlatforms = {
  tiktok: ["TikTok", 2200, true], instagram: ["Instagram", 2200, true], "instagram-standalone": ["Instagram", 2200, true], youtube: ["YouTube", 5000, true],
  facebook: ["Facebook", 5000], threads: ["Threads", 500], x: ["X", 280], linkedin: ["LinkedIn", 3000], "linkedin-page": ["LinkedIn", 3000], bluesky: ["Bluesky", 300], telegram: ["Telegram", 1024],
};
const tiktokWays = [["UPLOAD", "放进 TikTok 收件箱，我加商品链接再发"], ["PUBLIC_TO_EVERYONE", "直接发，所有人能看"], ["MUTUAL_FOLLOW_FRIENDS", "直接发，朋友能看"], ["SELF_ONLY", "直接发，只有自己能看"]];
const socialSells = [["none", "不是推广"], ["own", "推广自己的生意"], ["paid", "帮别人推广，有佣金"]];
const socialStates = { QUEUE: "排好了", PUBLISHED: "已发", ERROR: "没有发出", DRAFT: "草稿" };
let socialAt = null, socialChannels = [], socialPosts = [], socialFault = "", socialBusy = false;
const platformName = id => socialPlatforms[id]?.[0] || id;
const socialReason = status => tr(status === 401 || status === 403 ? "密钥不对，或已经失效。请到 Postiz 再复制一次。" : status === 429 ? "一个小时内用得太多次，请等一下再试。" : status === 404 ? "这个地址找不到 Postiz。" : "Postiz 没有接受，请看清楚内容再试。");

async function socialCall(method, path, body) {
  const answer = await ownNotedSocial.call(method, path, body && JSON.stringify(body)).catch(() => null);
  if (!answer) throw Object.assign(Error(tr("连不上 Postiz，请看网络。")), { unknown: true });
  if (answer.status < 200 || answer.status > 299) throw Object.assign(Error(socialReason(answer.status)), { unknown: answer.status >= 500 });
  try { return answer.body ? JSON.parse(answer.body) : {}; } catch { throw Object.assign(Error(tr("看不懂 Postiz 的回答。")), { unknown: true }); }
}
// A server of one's own may answer below /api, so both places are tried.
function socialAddresses(typed) {
  const text = typed.trim().replace(/\/+$/, "");
  if (!text) return [socialCloud];
  const base = (/^https?:\/\//.test(text) ? text : `https://${text}`).replace(/(\/api)?(\/public\/v1)?$/, "");
  return [`${base}/api/public/v1`, `${base}/public/v1`];
}
async function connectSocial(typed, key) {
  let status = 0;
  for (const address of socialAddresses(typed)) {
    const answer = await ownNotedSocial.connect(address, key).catch(() => null);
    if (answer?.status === 200 && answer.body.startsWith("[")) { socialAt = address; return refreshSocial(); }
    status = answer?.status === 200 ? 404 : answer?.status || status;
    if (status === 401 || status === 403) break;
  }
  throw Error(status ? socialReason(status) : tr("连不上 Postiz，请看网络。"));
}
async function refreshSocial() {
  if (socialBusy) return;
  socialBusy = true;
  socialFault = "";
  try {
    const day = 86400000, from = new Date(Date.now() - 30 * day).toISOString(), to = new Date(Date.now() + 90 * day).toISOString();
    const channels = await socialCall("GET", "/integrations"), list = await socialCall("GET", `/posts?startDate=${encodeURIComponent(from)}&endDate=${encodeURIComponent(to)}`);
    socialChannels = Array.isArray(channels) ? channels : [];
    socialPosts = (Array.isArray(list) ? list : list.posts || []).filter(post => post?.id);
    await keepSocialResults();
  } catch (error) { socialFault = error.message; }
  socialBusy = false;
  if (view === 13 && ["social", "home"].includes(creatorTab)) renderCreator();
}
// A video counts as posted only once Postiz says that every one of its posts went out.
async function keepSocialResults() {
  const found = new Map(socialPosts.map(post => [post.id, post]));
  const next = creatorVideos().filter(video => video.sent?.length).map(video => {
    // One that was waiting and is no longer in the list was taken away in Postiz.
    const sent = video.sent.filter(entry => found.has(entry.id) || entry.state !== "QUEUE" || entry.made > Date.now() - 600000)
      .map(entry => { const post = found.get(entry.id); return post ? { ...entry, state: post.state, link: post.releaseURL || entry.link || "" } : entry; });
    // What lies in the TikTok inbox still has to be posted by hand.
    const out = sent.length && sent.every(entry => entry.state === "PUBLISHED" && !entry.inbox);
    return { ...video, sent, ...(out && video.state !== "posted" && { state: "posted", date: iso(new Date(found.get(sent[0].id)?.publishDate || Date.now())) }) };
  }).filter(video => JSON.stringify(video) !== JSON.stringify(creatorVideos().find(old => old.id === video.id)));
  if (next.length) await changeSoon(data => { for (const video of next) { const at = data.videos.findIndex(old => old.id === video.id); if (at >= 0) data.videos[at] = video; } });
}
// The numbers come from the platforms. A number typed in by hand is never made smaller.
async function readSocialNumbers() {
  const videos = creatorVideos().filter(video => video.sent?.some(entry => entry.state === "PUBLISHED" && !entry.inbox)).sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 10), read = [];
  for (const video of videos) {
    const sums = { views: 0, likes: 0 };
    for (const entry of video.sent.filter(entry => entry.state === "PUBLISHED" && !entry.inbox)) {
      const facts = await socialCall("GET", `/analytics/post/${entry.id}?date=30`);
      if (!Array.isArray(facts)) continue;
      for (const [name, words] of [["views", /view|plays?$|impression/i], ["likes", /like|reaction|favou?rite/i]])
        sums[name] += Number(facts.find(fact => words.test(fact.label))?.data?.at(-1)?.total) || 0;
    }
    if (sums.views > (video.views || 0) || sums.likes > (video.likes || 0)) read.push([video.id, sums]);
  }
  if (read.length) await changeSoon(data => { for (const [id, sums] of read) { const video = data.videos.find(old => old.id === id); if (video) for (const name of ["views", "likes"]) video[name] = Math.max(video[name] || 0, sums[name]); } });
  return [read.length, videos.length];
}

const socialLink = (label, href, look = "studio-save") => Object.assign(element("a", tr(label), look), { href, target: "_blank", rel: "noopener noreferrer" });
function socialConnectForm() {
  const form = element("form", "", "money-form social-connect"), save = element("button", tr("连接"), "primary"), note = element("p", "", "money-hint"), own = element("details");
  const key = creatorField("", { type: "password", required: true, maxLength: 400, autocomplete: "off" }), address = creatorField("", { inputMode: "url", placeholder: "https://postiz.example.com" });
  const steps = element("ol", "", "social-steps");
  for (const step of ["到 Postiz 开一个账号，在里面登录你的 TikTok、Instagram、YouTube。", "在 Postiz 打开 Settings → Developers → Public API，复制密钥。", "贴在下面，按「连接」。"]) steps.append(element("li", tr(step)));
  own.append(element("summary", tr("我用自己的服务器")), moneyField("Postiz 地址", address));
  note.setAttribute("role", "status");
  form.append(steps, socialLink("打开 Postiz", socialSite), moneyField("Postiz 密钥", key), own, save, note);
  form.onsubmit = async event => {
    event.preventDefault();
    save.disabled = true;
    note.textContent = tr("正在连接……");
    try { await connectSocial(address.value, key.value); key.value = ""; } catch (error) { note.textContent = error.message; }
    save.disabled = false;
  };
  return form;
}
function socialPostRow(post) {
  const channel = post.integration || {}, when = new Date(post.publishDate), words = String(post.content || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const row = element("div", "", "social-post"), text = element("span"), side = element("span", "", "social-side");
  text.append(element("b", words.slice(0, 80) || tr("没有文字")), element("small", [platformName(channel.providerIdentifier), channel.name, Number.isNaN(+when) ? "" : new Intl.DateTimeFormat(appLocale(), { dateStyle: "medium", timeStyle: "short" }).format(when)].filter(Boolean).join(" · ")));
  const inbox = post.state === "PUBLISHED" && creatorVideos().some(video => video.sent?.some(entry => entry.id === post.id && entry.inbox));
  const state = element("em", tr(inbox ? "在 TikTok 收件箱，等你发" : socialStates[post.state] || "排好了"));
  state.dataset.state = post.state;
  side.append(state);
  if (/^https:\/\//.test(post.releaseURL || "")) side.append(socialLink("看帖子", post.releaseURL, "map-link"));
  if (post.state === "QUEUE" || post.state === "DRAFT") side.append(button("取消", async () => {
    if (!confirm(tr("取消这条还没发的帖子？"))) return;
    try {
      await socialCall("DELETE", `/posts/${post.id}`);
      // Postiz takes back every post that was made together with this one.
      const group = new Set(socialPosts.filter(other => other.id === post.id || post.group && other.group === post.group).map(other => other.id));
      if (creatorVideos().some(video => video.sent?.some(entry => group.has(entry.id)))) await changeSoon(data => { for (const video of data.videos) if (video.sent) video.sent = video.sent.filter(entry => !group.has(entry.id)); });
      backupStatus("已取消。");
    } catch (error) { backupStatus(error.message); }
    refreshSocial();
  }));
  row.append(text, side);
  return row;
}
// Free, without any service: the person posts in each app, and this keeps the caption, the reminder and what is done.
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
        else if (!done && entry.state === "posted" && !Object.values(entry.byHand).some(Boolean) && !entry.sent?.length) entry.state = "ready";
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
function freePostCard() {
  const card = creatorCard("免费：自己发", "", null), waiting = creatorVideos().filter(video => video.state !== "posted").slice(0, 6);
  card.append(element("p", tr("文案帮你复制好，你在 TikTok、Instagram、YouTube 和 Facebook 自己按发布。不用密钥，也不用付钱。"), "money-hint"));
  for (const video of waiting) {
    const row = button("", () => openFreePost(video), "shorts-next"), words = element("span");
    words.append(element("b", video.name), element("small", video.date ? shortDate(dayStart(video.date)) : tr("还没定日期")));
    row.append(words, element("em", "›"));
    card.append(row);
  }
  card.append(button("加视频", () => openVideoForm(), waiting.length ? "" : "primary"));
  return card;
}
function creatorSocialPage() {
  const page = element("div", "", "shorts-home");
  if (!socialAt) page.append(freePostCard());
  if (!window.ownNotedSocial) {
    page.append(element("p", tr("连接社交平台要用手机应用或电脑版。网页版不能安全地保存密钥。"), "money-hint"));
    return [page];
  }
  if (socialAt === null) {
    ownNotedSocial.address().then(address => { socialAt = address; if (address) refreshSocial(); else if (creatorTab === "social") renderCreator(); }, () => { socialAt = ""; renderCreator(); });
    page.append(element("p", tr("正在连接……"), "money-hint"));
    return [page];
  }
  if (!socialAt) {
    const card = creatorCard("自动发（可选，要付费）", "", null);
    card.append(element("p", tr("连接一次，就能把一条视频排到 TikTok、Instagram、YouTube 和 Facebook。用的是开源的 Postiz。它的网上版要付月费，自己架设就不用。"), "money-hint"), socialConnectForm(),
      element("p", tr("密钥只留在这台设备，不会进笔记、备份或同步。你选的视频和文案会送到 Postiz，再由它发出去。"), "money-hint"));
    page.append(card);
    return [page];
  }
  const people = creatorCard("已连接的账号", socialBusy ? "正在更新……" : "刷新", refreshSocial);
  for (const channel of socialChannels) {
    const row = element("div", "", "social-post"), text = element("span");
    text.append(element("b", channel.name || ""), element("small", platformName(channel.identifier)));
    row.append(text, element("em", tr(channel.disabled ? "要到 Postiz 重新登录" : socialPlatforms[channel.identifier] ? "可以发" : "请在 Postiz 里发")));
    if (channel.disabled) row.lastChild.dataset.state = "ERROR";
    people.append(row);
  }
  if (socialFault) people.append(element("p", socialFault, "money-hint social-fault"));
  else if (!socialChannels.length && !socialBusy) people.append(element("p", tr("Postiz 里还没有账号。先在那里登录 TikTok 或其他平台，再按「刷新」。"), "money-hint"));
  const more = element("div", "", "feature-links");
  more.append(button("发一条", () => openSocialPost(), "primary"), socialLink("在 Postiz 加账号", socialAt === socialCloud ? socialSite : new URL(socialAt).origin + "/", "map-link"), button("断开连接", async () => {
    if (!confirm(tr("断开后，这台设备会删掉密钥。已经排好的帖子还是会发。要断开吗？"))) return;
    await ownNotedSocial.forget();
    [socialAt, socialChannels, socialPosts] = ["", [], []];
    renderCreator();
  }));
  people.append(more);
  page.append(people);
  const now = Date.now(), coming = socialPosts.filter(post => ["QUEUE", "DRAFT"].includes(post.state)).sort((a, b) => a.publishDate.localeCompare(b.publishDate));
  const past = socialPosts.filter(post => !coming.includes(post)).sort((a, b) => (b.state === "ERROR") - (a.state === "ERROR") || b.publishDate.localeCompare(a.publishDate));
  for (const [title, list] of [["要发的", coming], ["发过的", past]]) {
    if (!list.length) continue;
    const card = creatorCard(title, "", null);
    card.append(...list.slice(0, 20).map(socialPostRow));
    if (title === "发过的") card.append(button("更新播放和点赞", async event => {
      const pressed = event.currentTarget;
      pressed.disabled = true;
      try { const [changed, seen] = await readSocialNumbers(); backupStatus(seen ? changed ? "播放和点赞已更新。" : "平台还没有新的数字。" : "只更新从这里发出的视频。"); } catch (error) { backupStatus(error.message); }
      pressed.disabled = false;
    }));
    page.append(card);
  }
  return [page];
}

// Letters that X counts twice, such as Chinese ones.
const socialLength = (text, platform) => platform === "x" ? [...text].reduce((sum, letter) => sum + (letter.codePointAt(0) > 0x10ff ? 2 : 1), 0) : [...text].length;
function socialSettings(platform, choice) {
  if (platform === "tiktok") {
    // In the inbox nothing is public yet; there TikTok asks again who may see it.
    const inbox = choice.tiktok === "UPLOAD";
    return { __type: platform, title: choice.title.slice(0, 90), privacy_level: inbox ? "PUBLIC_TO_EVERYONE" : choice.tiktok, duet: false, stitch: false, comment: true, autoAddMusic: "no",
      brand_content_toggle: !inbox && choice.sells === "paid", brand_organic_toggle: !inbox && choice.sells === "own", content_posting_method: inbox ? "UPLOAD" : "DIRECT_POST" };
  }
  if (platform === "youtube") return { __type: platform, title: choice.title, type: choice.youtube, tags: [] };
  if (platform.startsWith("instagram")) return { __type: platform, post_type: "post", collaborators: [] };
  if (platform === "x") return { __type: platform, who_can_reply_post: "everyone" };
  if (platform.startsWith("linkedin")) return { __type: platform, post_as_images_carousel: false };
  return { __type: platform };
}
// What would make a platform refuse the post, found before anything is sent.
function socialProblems(choice, now = Date.now()) {
  const problems = [], platforms = [...new Set(choice.channels.map(channel => channel.identifier))];
  if (!platforms.length) problems.push(tr("请选要发到哪个账号。"));
  if (!choice.caption && !choice.media) problems.push(tr("请写文案，或选一条视频。"));
  for (const platform of platforms) {
    const [name, most, video] = socialPlatforms[platform], length = socialLength(choice.caption, platform);
    if (length > most) problems.push(`${name}: ${tr("文案太长")} (${length} / ${most})`);
    if (video && !choice.media) problems.push(`${name}: ${tr("要先选视频")}`);
  }
  if (platforms.includes("youtube") && !choice.title) problems.push(`YouTube: ${tr("请写标题。")}`);
  if (platforms.includes("tiktok") && !choice.tiktok) problems.push(`TikTok: ${tr("请选怎样发。")}`);
  if (platforms.includes("tiktok") && choice.sells === "paid" && choice.tiktok === "SELF_ONLY") problems.push(`TikTok: ${tr("有佣金的推广不能只给自己看。")}`);
  if (choice.at && !(choice.at.getTime() > now + 60000)) problems.push(tr("时间已经过了，请选晚一点。"));
  return problems;
}
function openSocialPost(video) {
  if (!window.ownNotedSocial || !socialAt || !socialChannels.length) {
    // Without a connection the free way is there at once.
    if (video && !socialAt) { openFreePost(video); return; }
    libraryDialog.close();
    openCreator("social");
    return;
  }
  let made = video, media = video?.media || null, sending = false;
  const already = new Set((video?.sent || []).filter(entry => entry.state !== "ERROR").map(entry => entry.channel));
  const form = element("form", "", "money-form"), boxes = element("fieldset", "", "social-channels"), send = element("button", "", "primary"), note = element("p", "", "money-hint"), pick = button("", null, "social-pick");
  const title = creatorField(video?.name, { maxLength: 100 }), caption = Object.assign(document.createElement("textarea"), { rows: 5, maxLength: 5000, value: video?.caption || "", placeholder: tr("文案和 #标签") });
  const tiktok = creatorSelect(tiktokWays.map(([id, name]) => [id, tr(name)]), "", "请选"), youtube = creatorSelect([["public", tr("所有人能看")], ["unlisted", tr("有链接才能看")], ["private", tr("只有自己能看")]], "public");
  const sells = creatorSelect(socialSells.map(([id, name]) => [id, tr(name)]), video?.product ? "paid" : "none"), tomorrow = new Date(Date.now() + 86400000);
  const when = creatorSelect([["later", tr("排时间")], ["now", tr("现在发")]], "later"), at = creatorField(`${video?.date > iso() ? video.date : iso(tomorrow)}T20:00`, { type: "datetime-local" });
  boxes.append(element("legend", tr("发到哪里")));
  const ticks = socialChannels.filter(channel => socialPlatforms[channel.identifier]).map(channel => {
    const label = element("label"), tick = Object.assign(document.createElement("input"), { type: "checkbox", disabled: channel.disabled || already.has(channel.id) });
    label.append(tick, element("span", `${platformName(channel.identifier)} · ${channel.name}`), element("small", tr(already.has(channel.id) ? "排过或发过了" : channel.disabled ? "要到 Postiz 重新登录" : "")));
    boxes.append(label);
    return [tick, channel];
  });
  const rows = { title: moneyField("标题", title), tiktok: moneyField("TikTok 怎样发", tiktok), sells: moneyField("推广", sells), youtube: moneyField("YouTube 谁能看", youtube), at: moneyField("哪天几点", at) };
  const read = () => ({ channels: ticks.filter(([tick]) => tick.checked).map(([, channel]) => channel), title: title.value.trim(), caption: caption.value.trim(), media, tiktok: tiktok.value, youtube: youtube.value, sells: sells.value, at: when.value === "later" ? new Date(at.value) : null });
  const draw = () => {
    const chosen = read(), has = platform => chosen.channels.some(channel => channel.identifier === platform);
    rows.title.hidden = !has("youtube");
    rows.tiktok.hidden = !has("tiktok");
    rows.sells.hidden = !has("tiktok") || !tiktok.value || tiktok.value === "UPLOAD";
    rows.youtube.hidden = !has("youtube");
    rows.at.hidden = when.value === "now";
    pick.textContent = media ? `✓ ${tr("视频已送上，按这里换一条")}` : tr("选视频");
    const many = chosen.channels.length;
    send.textContent = copyForLanguage(when.value === "now" ? `现在发到 ${many} 个账号` : `排到 ${many} 个账号`, when.value === "now" ? `Post to ${many} account(s) now` : `Schedule for ${many} account(s)`, when.value === "now" ? `Siar ke ${many} akaun sekarang` : `Jadualkan untuk ${many} akaun`);
  };
  note.setAttribute("role", "status");
  pick.onclick = async () => {
    pick.disabled = send.disabled = true;
    pick.textContent = tr("正在送上视频，请不要关掉……");
    let fault = "";
    try {
      const answer = await ownNotedSocial.upload(percent => { pick.textContent = `${tr("正在送上视频，请不要关掉……")} ${percent}%`; });
      if (answer && answer.status > 199 && answer.status < 300) { const { id, path } = JSON.parse(answer.body); if (!path) throw Error(); media = { id: id || crypto.randomUUID(), path }; }
      else if (answer) fault = answer.status === 413 ? tr("这条视频太大。") : socialReason(answer.status);
    } catch { fault = tr("视频没有送上，请看网络再试。"); }
    pick.disabled = send.disabled = false;
    note.textContent = fault;
    draw();
  };
  form.onchange = () => { if (!send.disabled) note.textContent = ""; draw(); };
  form.onsubmit = async event => {
    event.preventDefault();
    if (sending || send.disabled) return;
    const choice = read(), problems = socialProblems(choice);
    note.textContent = problems.join("\n");
    if (problems.length) return;
    sending = send.disabled = pick.disabled = true;
    note.textContent = tr("正在送出……");
    const date = (choice.at || new Date()).toISOString();
    try {
      const answer = await socialCall("POST", "/posts", { type: choice.at ? "schedule" : "now", shortLink: false, date, tags: [], posts: choice.channels.map(channel => ({
        integration: { id: channel.id }, value: [{ content: choice.caption, image: media ? [media] : [] }], settings: socialSettings(channel.identifier, choice) })) });
      const sent = (Array.isArray(answer) ? answer : []).filter(entry => entry?.postId).map(entry => ({ id: entry.postId, channel: entry.integration, platform: socialChannels.find(channel => channel.id === entry.integration)?.identifier || "", state: "QUEUE", made: Date.now() })).map(entry => entry.platform === "tiktok" && choice.tiktok === "UPLOAD" ? { ...entry, inbox: true } : entry);
      made = { state: "ready", created: Date.now(), ...made, id: made?.id || crypto.randomUUID(), name: made?.name || choice.title || choice.caption.split("\n")[0].slice(0, 100) || tr("短视频"), caption: choice.caption, date: iso(choice.at || new Date()), sent: [...(made?.sent || []).filter(entry => entry.state !== "ERROR"), ...sent] };
      if (made.state !== "posted") made.state = "ready";
      if (media) made.media = media;
      const kept = await changeSoon(data => { const list = data.videos ||= [], place = list.findIndex(entry => entry.id === made.id); if (place < 0) list.unshift(made); else list[place] = { ...list[place], ...made }; });
      libraryDialog.close();
      backupStatus(!kept ? "帖子已送出，但这里没有记下来。请看「要发的」。" : choice.at ? "排好了。到时间 Postiz 会发出去。" : "已交给 Postiz。按「刷新」看有没有发出。");
      openCreator("social");
      refreshSocial();
    } catch (error) {
      // After a broken connection nobody knows, and a second press could post twice.
      note.textContent = error.message + (error.unknown ? `\n${tr("可能已经送出了。先关掉这里，按「刷新」看「要发的」，没有才再送。")}` : "");
      sending = pick.disabled = false;
      send.disabled = Boolean(error.unknown);
    }
  };
  form.append(pick, moneyField("文案", caption), boxes, rows.title, rows.tiktok, rows.sells, rows.youtube, moneyField("什么时候", when), rows.at, send, note);
  dialogContent("发布到平台", form);
  draw();
}
function socialHomeCard() {
  const coming = socialPosts.filter(post => post.state === "QUEUE").length, failed = socialPosts.filter(post => post.state === "ERROR").length, card = creatorCard("社交平台", "", null);
  const row = button("", () => openCreator("social"), "shorts-next"), words = element("span");
  words.append(element("b", tr(socialAt ? "看账号和排好的帖子" : "发到 TikTok、Instagram、YouTube")),
    element("small", socialAt ? [`${socialChannels.length} ${tr("个账号")}`, coming && `${coming} ${tr("条要发")}`, failed && `${failed} ${tr("条没有发出")}`].filter(Boolean).join(" · ") : tr("免费自己发，或连接后自动发")));
  row.append(words, element("em", "›"));
  card.append(row);
  return card;
}
