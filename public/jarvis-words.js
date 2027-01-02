// Turns a spoken sentence into one action. Works offline, in Chinese and English.
const jarvisDigits = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function jarvisNumber(text) {
  if (/^\d+$/.test(text)) return Number(text);
  if (text.includes("百")) { const [h, r] = text.split("百"); return jarvisDigits[h] * 100 + (r ? jarvisNumber(r.replace(/^[零〇]/, "")) : 0); }
  const [tens, ones] = text.includes("十") ? text.split("十") : ["", text];
  if (!text.includes("十")) return [...ones].reduce((sum, digit) => sum * 10 + jarvisDigits[digit], 0);
  return (tens ? jarvisDigits[tens] : 1) * 10 + (ones ? jarvisDigits[ones] : 0);
}
const spokenNumber = "(\\d{1,3}|[零〇一二两三四五六七八九十百]{1,5})";
const englishDays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

// Reads the day, time and length out of a sentence and returns what is left as the title.
function jarvisWhen(sentence, now = new Date()) {
  const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, "forty-five": 45 };
  const word = Object.keys(words).join("|"), value = name => words[name.toLowerCase()];
  sentence = sentence.replace(/\b([ap])\.\s?m\b\.?/gi, "$1m")
    .replace(/(?:(?<![今明当每])[晚早]|[快慢多少好大小高低有])一点(?![半钟整的])|(?:\d|[一二两三四五六七八九十])点(?=水(?!灾)|意见|问题|建议|要求|理由|原因|[一二三四五六七八九\d]+(?:块|百|千|万|亿|巴仙|%|percent))/g, text => text.replace("点", "\uE000"))
    .replace(new RegExp(`\\b(half|quarter) past (\\d{1,2}|${word})\\b`, "gi"), (_, part, hour) => `at ${value(hour) || hour}:${/half/i.test(part) ? 30 : 15}`)
    .replace(new RegExp(`\\bat (${word})(?: (fifteen|thirty|forty-five))?\\b`, "gi"), (_, hour, extra) => `at ${value(hour)}${extra ? ":" + value(extra) : ""}`)
    .replace(new RegExp(`\\b(in|for) (${word})(?= (?:minutes?|hours?)\\b)`, "gi"), (_, first, count) => `${first} ${value(count)}`)
    .replace(/\b(in|for) an hour and a half\b/gi, "$1 90 minutes")
    .replace(/(周|星期|礼拜|(?<!礼)拜)([1-6])(?!\d|[点:：])/g, (_, name, day) => name + "日一二三四五六"[day]);
  let rest = sentence, date = "", minute = null, duration = 0, bare = false;
  const take = (pattern, use) => {
    const match = rest.match(pattern);
    if (!match || use(match) === false) return false;
    rest = rest.slice(0, match.index) + " " + rest.slice(match.index + match[0].length);
    return true;
  };
  const later = days => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
  const afterNow = minutes => {
    const moment = new Date(now.getTime() + minutes * 60000);
    date = iso(moment);
    minute = moment.getHours() * 60 + moment.getMinutes();
  };
  if (take(new RegExp(`(?:再?过)?(半|${spokenNumber})个?(半)?(分钟|小时|钟头)(?:之|以)?后|再?过(半|${spokenNumber})个?(半)?(分钟|小时|钟头)`), ([, h1, a1, e1, u1, h2, a2, e2, u2]) => {
    const half = h1 || h2, amount = a1 || a2, extra = e1 || e2, unit = u1 || u2;
    const count = (half === "半" ? 0.5 : jarvisNumber(amount)) + (extra ? 0.5 : 0);
    afterNow(count * (unit === "分钟" ? 1 : 60));
  }) || take(/\bin (\d+|an?|half an) (minutes?|hours?|hour)\b/i, ([, amount, unit]) => {
    const count = /half/i.test(amount) ? 0.5 : /^an?$/i.test(amount) ? 1 : Number(amount);
    afterNow(count * (/hour/i.test(unit) ? 60 : 1));
  })) return { title: rest, date, minute, duration, relative: true, dated: true };

  take(new RegExp(`(半|${spokenNumber})个?(半)?(分钟|小时|钟头)`), ([, half, amount, extra, unit]) => {
    duration = ((half === "半" ? 0.5 : jarvisNumber(amount)) + (extra ? 0.5 : 0)) * (unit === "分钟" ? 1 : 60);
  }) || take(/\bfor (\d+|an?|half an) (minutes?|hours?)\b/i, ([, amount, unit]) => {
    duration = (/half/i.test(amount) ? 0.5 : /^an?$/i.test(amount) ? 1 : Number(amount)) * (/hour/i.test(unit) ? 60 : 1);
  });

  let period = "";
  sentence = rest;
  take(/\bfrom (\d{1,2}) ?(?:am|pm)? ?(?:to|until|till) (\d{1,2}) ?(am|pm)?\b/i, ([, from, to, half]) => {
    let start = Number(from) % 12 + (/pm/i.test(half) && Number(from) <= Number(to) || !half && Number(from) < 7 ? 12 : 0), end = Number(to) % 12;
    while (end <= start) end += 12;
    minute = start * 60; duration = (end - start) * 60;
  });
  take(/\b(?:in the )?(morning|afternoon|evening|night)\b/i, ([, name]) => { period = /morning/i.test(name) ? "早" : "晚"; });
  const weekday = (target, next) => {
    // Weeks start on Monday. A day that has passed this week means next week.
    const today = (now.getDay() + 6) % 7, wanted = (target + 6) % 7;
    return later(wanted - today + (next || wanted < today ? 7 : 0));
  };
  const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
  const onDay = (month, day) => {
    let found = new Date(now.getFullYear(), month, day);
    if (iso(found) < iso(now)) found = new Date(now.getFullYear() + 1, month, day);
    if (found.getDate() !== day) return false;
    date = iso(found);
  };
  const month = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
  take(new RegExp(`${spokenNumber}(天|个?(?:星期|礼拜)|周)(?:之|以)?后`), ([, count, unit]) => { date = later(jarvisNumber(count) * (unit === "天" ? 1 : 7)); }) ||
    take(/圣诞节|\b(?:on )?christmas(?: day)?\b/i, () => onDay(11, 25)) ||
    take(new RegExp(`\\b(?:on )?${month} (\\d{1,2})(?:st|nd|rd|th)?\\b(?!:)`, "i"), ([, name, day]) => onDay(months.indexOf(name.toLowerCase()), Number(day))) ||
    take(new RegExp(`\\b(?:on )?(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${month}\\b`, "i"), ([, day, name]) => onDay(months.indexOf(name.toLowerCase()), Number(day))) ||
    take(new RegExp(`(下|这|本)个?月(?:底)?${spokenNumber}[日号]`), ([, which, number]) => {
      const day = jarvisNumber(number), found = new Date(now.getFullYear(), now.getMonth() + (which === "下" ? 1 : 0), day);
      if (found.getDate() !== day) return false;
      date = iso(found);
    }) ||
    take(/(下+)个?下?个?(?:周|星期|礼拜|拜)([一二三四五六日天])/, ([all, , name]) => {
      const target = "日一二三四五六".indexOf(name.replace("天", "日"));
      date = later((target + 6) % 7 - (now.getDay() + 6) % 7 + 7 * all.split("下").slice(1).length);
    }) ||
    take(/\bnext week (?:on )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i, ([, name]) => { date = weekday(englishDays.indexOf(name.toLowerCase()), true); }) ||
    take(/大后天/, () => { date = later(3); }) || take(/后天|(?:the )?day after tomorrow/i, () => { date = later(2); }) ||
    take(/明(?=早|晚)|明天|明日|\btomorrow\b/i, () => { date = later(1); }) ||
    take(/今(?=早|晚)|今天|今日|\btoday\b/i, () => { date = later(0); }) ||
    take(/\btonight\b/i, () => { date = later(0); period = "晚"; }) ||
    take(/(下个?|这个?|本)?(?:周|星期|礼拜|拜)([一二三四五六日天])/, ([, which = "", name]) => {
      date = weekday("日一二三四五六".indexOf(name.replace("天", "日")), which.startsWith("下"));
    }) ||
    take(/\b(?:on )?(next |this )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i, ([, which = "", name]) => {
      date = weekday(englishDays.indexOf(name.toLowerCase()), /next/i.test(which));
    }) ||
    take(new RegExp(`(?:(?:\\d{4}年)?${spokenNumber}月)?${spokenNumber}[日号]`), ([, month, number]) => {
      const chosen = month ? jarvisNumber(month) - 1 : now.getMonth(), dayNumber = jarvisNumber(number);
      let found = new Date(now.getFullYear(), chosen, dayNumber);
      if (iso(found) < iso(now)) found = month ? new Date(now.getFullYear() + 1, chosen, dayNumber) : new Date(now.getFullYear(), chosen + 1, dayNumber);
      if (found.getDate() !== dayNumber) return false;
      date = iso(found);
    });
  const settle = (hour, extra, name) => {
    if (hour > 24 || extra > 59) return false;
    bare = (!name || name === "24") && hour > 0 && hour <= 12;
    if (/晚/.test(name) && (hour === 12 || hour > 0 && hour < 4)) {
      // "Tonight at twelve" is the start of the next day.
      hour %= 12;
      const [year, monthNumber, day] = (date || iso(now)).split("-").map(Number);
      date = iso(new Date(year, monthNumber - 1, day + 1));
    } else if (/下午|傍晚|晚|pm/i.test(name) && hour < 12) hour += 12;
    else if (/中午/.test(name) && hour < 11) hour += 12;
    else if (/凌晨|早|上午|am/i.test(name) && hour === 12) hour = 0;
    // A bare "three o'clock" almost always means the afternoon.
    else if (!name && hour > 0 && hour < 7) hour += 12;
    minute = (hour % 24) * 60 + extra;
  };
  const zhPeriod = "(凌晨|清晨|早上|早晨|早|上午|中午|下午|傍晚|晚上|晚)?\\s*(?:的)?\\s*";
  take(new RegExp(`(?:\\bat )?${zhPeriod}(\\d{1,2})[:：](\\d{2})分?\\s*(am|pm)?`, "i"), ([, name = "", hour, extra, half = ""]) =>
    settle(Number(hour), Number(extra), name || half || period || (hour.length === 2 ? "24" : ""))) ||
    take(new RegExp(`${zhPeriod}${spokenNumber}[点时](?:钟|整)?(?:(半)|([一三])刻|${spokenNumber}分|([零〇][一二三四五六七八九]|[二三四五]?十[一二三四五六七八九]?|\\d{2})(?![个位年月号日万千百块]))?\\s*(am|pm)?`, "i"), ([, name = "", hour, half, quarter, minutes, bare, suffix]) => {
      const extra = minutes || bare;
      return settle(jarvisNumber(hour), half ? 30 : quarter ? jarvisDigits[quarter] * 15 : extra ? jarvisNumber(extra) : 0, name || suffix || period);
    }) ||
    take(/\b(?:at )?(\d{1,2}) ?(am|pm|a\.m\.|p\.m\.|o'?clock)(?!\w)/i, ([, hour, name]) =>
      settle(Number(hour), 0, /clock/i.test(name) ? period : name.replaceAll(".", ""))) ||
    take(/\bat (\d{1,2})\b/i, ([, hour]) => settle(Number(hour), 0, period));
  const until = minute === null ? null : rest.match(new RegExp(`^(\\s*|.*\\s)(?:到|至)${spokenNumber}[点时](半)?`));
  if (until) {
    let end = (jarvisNumber(until[2]) % 24) * 60 + (until[3] ? 30 : 0);
    if (end <= minute) end += 720;
    if (end > minute) { duration = end - minute; rest = until[1] + rest.slice(until[0].length); }
  }
  if (minute === null) take(/中午|\bat noon\b/i, () => { minute = 720; });
  const dated = Boolean(date);
  if (minute !== null && !date) date = later(minute <= now.getHours() * 60 + now.getMinutes() ? 1 : 0);
  return { title: rest.replaceAll("\uE000", "点"), date, minute, duration, dated, bare };
}

function jarvisTitle(text) {
  return text.replace(/(?<!\d)[,.]+|[,.]+(?!\d)|[，。!！?？、]+/g, " ").replace(/\s+/g, " ").trim()
    .replace(/^(?:(?:请|帮我|麻烦你?|我要|我想|我|要|在|有个?(?!时间|空)|的|到(?=\s)|去做|安排|新增|添加|加上?|一个|日程|to|that|please|schedule|add|(?:an? )?event(?= ))\s*)+/i, "")
    .replace(/\s*(?:的)?(?:提醒我|安排|日程|吧|一下|\b(?:on|at))$/i, "").trim() || "";
}

const jarvisPages = [
  [/时间表|日历|月历|日程表|calendar|timetable/i, 0], [/看板|任务|待办|board|tasks/i, 2], [/目标|goals?/i, 7],
  [/书架|看书|读书|bookshel|books/i, 11], [/回顾|review/i, 3], [/白板|whiteboard/i, 5], [/项目|projects?/i, 6],
  [/首页|主页|home/i, 10], [/^(?:全部)?笔记$|^(?:my )?notes$/i, 1],
];

// "Every Monday at nine" becomes a rule and the first date to start from.
const repeatWords = [
  [/每(?:隔一个?|两个?|2个?)(?:周|星期|礼拜)(?:的?(?:周|星期|礼拜)?([一二三四五六日天1-6]))?/, "biweekly", day => day ? "周" + day : ""],
  [/每一?个?(?:周|星期|礼拜|拜)(?:的?(?:周|星期|礼拜))?([一二三四五六日天1-6])/, "weekly", day => "周" + day],
  [/每一?个?月(?:的)?(\d{1,2}|[一二三四五六七八九十]{1,3})[号日]/, "monthly", day => day + "号"],
  [/每一?个?(?:工作日|上班日)|\b(?:every|each) (?:weekday|working day)s?\b/i, "weekdays", () => ""],
  [/每(?:一?天|日)的?/, "daily", () => ""], [/每(?:天|日)?(?:个)?晚上?/, "daily", () => "晚上"], [/每(?:天|日)?(?:个)?早上?/, "daily", () => "早上"],
  [/\b(?:every|each) (?:other|second) (sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i, "biweekly", day => "on " + day],
  [/\b(?:every|each) (sunday|monday|tuesday|wednesday|thursday|friday|saturday)s?\b/i, "weekly", day => "on " + day],
  [/\b(?:every ?day|each day|daily)\b/i, "daily", () => ""], [/\bevery (morning|evening|night)\b/i, "daily", part => "in the " + part],
];
function jarvisRepeat(text, now) {
  for (const [pattern, repeat, words] of repeatWords) {
    const match = text.match(pattern);
    if (!match) continue;
    const once = text.replace(match[0], ` ${words(match[1])} `).replace(/\s+/g, " ").trim();
    if (NOT_NEW.test(once) || QUESTION.test(once) || PAST.test(once)) return null;
    const plain = once.replace(/(?:can|could) you|\bremind\s*(?:me|我)(?: to\b)?|(?:请|帮我)?(?:提醒我?(?:一下)?|记得|别忘了?)|叫我(?=\S)/gi, " ");
    const when = jarvisWhen(plain, now), title = jarvisTitle(when.title);
    if (when.minute === null || !title) return null;
    if (repeat === "weekdays") while (dayStart(when.date).getDay() % 6 === 0) when.date = addDays(when.date, 1);
    return { type: "event", ...when, title, repeat };
  }
  return null;
}

// "At 8 fetch the car, 9 reach Bugis, 9:30 work" is several entries. Returns null unless at least two parts have their own time.
const CLOCK_START = new RegExp(`(?:(?:今天?|明天?|后天|大后天)的?\\s*)?(?:凌晨|清晨|早上|早晨|早|上午|中午|下午|傍晚|晚上|晚)?\\s*(?:(?<!\\d)\\d{1,2}[:：]\\d{2}|(?<![\\d零〇一二两三四五六七八九十百])${spokenNumber}[点时])|\\b(?:at )?\\d{1,2}(?::\\d{2})? ?(?:am|pm)\\b|\\bat \\d{1,2}\\b`, "gi");
function jarvisDayList(text, now) {
  const pieces = [];
  for (const part of text.split(/[，,。；;、\n]+|然后|接着|之后再|还有|\b(?:and )?then\b|\bafter that\b/i)) {
    let from = 0, end = -1;
    for (const match of part.matchAll(CLOCK_START)) {
      // "9点到11点" is one stretch of time.
      const range = end >= 0 && /^(?:半|[一三]刻|\d{1,2}分?|钟|整|\s)*(?:到|至|-|–|~|to|until|till)\s*$/i.test(part.slice(end, match.index));
      if (end >= 0 && !range) { pieces.push(part.slice(from, match.index)); from = match.index; }
      end = match.index + match[0].length;
    }
    pieces.push(part.slice(from));
  }
  const command = /(?:请|帮我|你)*(?:安排|规划|计划|排)(?:一?下|好)*(?:我的?|的)*(?:时间表?|行程|日程|一天)?|(?:我的?|的)*(?:行程|日程|时间表|安排)(?:是|有|如下)*[:：]?|(?:please )?(?:plan|schedule) (?:it|them|these|my day)(?: for me)?/gi;
  const found = [];
  let before = "", day = "";
  for (const piece of pieces) {
    const when = jarvisWhen(piece.replace(/(?:请|帮我)?(?:提醒我?(?:一下)?|记得|别忘了?)|叫我(?=\S)|\bremind me(?: to)?\b/gi, " "), now), last = found.at(-1);
    if (when.minute !== null) {
      if (when.dated) day = when.date;
      found.push({ ...when, date: day, title: `${before} ${when.title}` });
      before = "";
      continue;
    }
    const words = when.title.replace(command, " ").trim();
    if (when.date && !words) { day = when.date; continue; }
    if (last && !when.date) last.title += " " + words;
    else { if (when.date) day = when.date; before += " " + words; }
  }
  if (found.length < 2) return null;
  for (const entry of found) entry.title = jarvisTitle(entry.title);
  // In "三点去七点便利店" the second time is part of a name.
  if (found.some(entry => !entry.title || /^(?:去|到|在|跟|和|去到)$/.test(entry.title))) return null;
  // After eight in the evening, "nine" is nine in the evening.
  const inOrder = first => {
    let earlier = null;
    return found.map(entry => {
      let minute = entry.minute;
      const choices = [minute % 720, minute % 720 + 720];
      if (entry.bare && earlier?.date === entry.date) minute = choices.find(choice => choice > earlier.minute) ?? minute;
      else if (entry.bare && first && !earlier) minute = choices[1];
      else if (entry.bare && !earlier && /起床|早餐|早饭|晨|\bwake|breakfast/i.test(entry.title)) minute = choices[0];
      return (earlier = { ...entry, minute });
    });
  };
  const today = iso(now), nowMinute = now.getHours() * 60 + now.getMinutes();
  const over = list => list.filter(entry => !entry.date || entry.date === today).every(entry => entry.minute <= nowMinute);
  let list = inOrder(false);
  // Everything over already means the evening, or tomorrow when no day was said.
  if ((!found[0].date || found[0].date === today) && over(list)) {
    const evening = inOrder(true);
    if (!over(evening)) list = evening;
    else if (!found[0].date) return { type: "events", entries: list.map(entry => dayEntry(entry, addDays(today, 1))) };
  }
  return { type: "events", entries: list.map(entry => dayEntry(entry, today)) };
}
const dayEntry = ({ title, date, minute, duration }, day) => ({ title, date: date || day, minute, duration });

// The first rule that matches wins, so notes come before everything they might mention.
const FILLER = /^(?:(?:嗯+|呃+|啊|哦|那个|就是|请问?|麻烦你?|(?:你?(?:可不可以|可以|能不能|能))?帮我|你?可以(?=提醒)|um+|uh+|please|(?:can|could) you)\s*)+/i;
const NOTE = /^(?:记一?下(?!来)|记录(?:一下|(?!仪|片))|记住|[记写做]个?笔记(?!本)|新建笔记|笔记(?!本)|(?:take|make) (?:a )?note(?: that)?|note(?: that)?\b|write down)[\s:：,，]*(.+)$/i;
const REMIND_START = /^(?:提醒|记得|别忘|remind)/i;
const QUESTION = /[吗呢]$|什么|怎么|为何|如何|几点|多少|哪[里个些儿]|是不是|有没有|好不好|要不要|会不会|谁|^(?:what|when|where|who|why|how|which|is|am|are|do|does|did|should|will|would)\b/i;
const NOT_NEW = /^(?:取消|删|不用|不要|不对|别(?!忘)|翻译|cancel|postpone|delete|remove|move|reschedule|change|translate|don'?t)|不用提醒|不要提醒|推到|刚才|改到|改成|推迟|延后|提前到|昨天|昨晚|前天|上个?(?:周|星期|礼拜|月)|yesterday|\blast (?:week|month|night|\w+day)|每(?:天|日|周|晚|个|隔|月|年)|\bevery\b|\bdaily\b|周末/i;
// Something that already happened is not a plan.
const PAST = /(?:取消|不开)了?$|[吃喝去见买看做开付交]了(?!吧|就)|\d (?:percent|per cent)\b/i;

// "午餐 12 块" is money spent. Returns null unless every part of the sentence is one.
const moneyNumber = text => {
  if (/^[\d.]+$/.test(text)) return Number(text);
  let total = 0, digit = 0, unit = 1;
  for (const letter of text) {
    if (letter in jarvisDigits) { digit = jarvisDigits[letter]; if (!digit) unit = 1; continue; }
    unit = { 十: 10, 百: 100, 千: 1000, 万: 10000 }[letter];
    if (unit === 10000) { total = (total + digit) * unit; } else total += (digit || 1) * unit;
    digit = 0;
  }
  // "三千五" is 3500.
  return total + digit * (unit > 10 && total ? unit / 10 : 1);
};
const SPENT = /花了?|用了|付了|给了|记一?笔|记账|\b(?:spent|paid)\b/i, EARNED = /收到|收入|进账|工资|薪水|赚了|发薪|\b(?:received|earned|salary|income)\b/i;
const NOT_MONEY = /[想省借欠涨跌第]|如果|方法|建议|预算|目标|价钱|价格|报价|房价|打折|优惠|平均|每|多少|提醒|记得|别忘|[要该去]交|要付|需要|应该|^我?(?:还|只)?(?:有|剩)|\b(?:save|budget|worth|owes?|remind|should|need|if|price|costs?|have)\b/i;
const CURRENCY = "(?:令吉|马币|新币|人民币|dollars?|bucks|ringgit|sgd|myr|rm)";
const MONEY = new RegExp(`(?:\\bRM|S?\\$|¥)\\s*(\\d+(?:\\.\\d{1,2})?)|(\\d+(?:\\.\\d{1,2})?|[零〇一二两三四五六七八九十百千万]{1,9})\\s*(?:${CURRENCY}(?![a-z])|(块钱?|元|圆)(?:(半)|(\\d{1,2}|[一二两三四五六七八九])(?:毛|角)?(?![\\d点块个.]))?钱?)`, "gi");
function jarvisMoney(sentence, now) {
  const text = sentence.replace(/(\d),(?=\d{3}(?!\d))/g, "$1").replace(/(\d)点(\d{1,2})(?=\s*(?:块|元|圆|令吉|新币|马币))/g, "$1.$2")
    .replace(/([一二两三四五六七八九十]+)点([一二三四五六七八九])(?=\s*(?:块|元|圆|令吉|新币|马币))/g, (_, whole, part) => `${moneyNumber(whole)}.${jarvisDigits[part]}`);
  if (NOT_MONEY.test(text) || QUESTION.test(text) || /^(?:取消|删|不|改|别|翻译|搜|找|查|打开|cancel|delete|translate|search|find|open)/i.test(text)) return null;
  const parts = [];
  for (const part of text.split(/[，,、；;。\n]+|还有|然后|\band\b/i)) {
    const amounts = [...part.matchAll(MONEY)];
    // "早餐5块午餐12块" has a cut after each amount.
    if (amounts.length < 2 || !part.slice(0, amounts[0].index).trim()) { parts.push(part); continue; }
    let from = 0;
    for (const match of amounts) { parts.push(part.slice(from, match.index + match[0].length)); from = match.index + match[0].length; }
    if (part.slice(from).trim()) parts[parts.length - 1] += part.slice(from);
  }
  const entries = [], today = iso(now), before = days => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
  let day = today;
  for (const part of parts) {
    if (!part.trim()) continue;
    let rest = part;
    rest = rest.replace(/前天|昨[天晚]|yesterday/i, word => { day = before(word === "前天" ? 2 : 1); return " "; });
    const amounts = [...rest.matchAll(MONEY)], spent = SPENT.test(rest);
    let amount, found = amounts[0];
    if (amounts.length > 1) return null;
    if (found) {
      amount = moneyNumber(found[1] || found[2]) + (found[4] ? 0.5 : found[5] ? jarvisExtra(found[5]) : 0);
      const after = rest.slice(found.index + found[0].length);
      // "两块面包" counts pieces, unless the sentence says that it was paid.
      if (!spent && /^块/.test(found[3] || "") && !/钱$/.test(found[0]) && !found[4] && !found[5] && /^\s*\p{Script=Han}/u.test(after) && !/^\s*(?:吃|买|坐|搭|打车|喝|给|加油|的$|了?$)/.test(after)) return null;
    } else {
      found = rest.match(/(?:花了?|用了|付了|记账|\b(?:spent|paid))\s*(\d+(?:\.\d{1,2})?)(?![\d点:：年月日号个分小天次])(?!\s*(?:hours?|minutes?|days?|am|pm)\b)/i);
      if (!found) return null;
      amount = Number(found[1]);
      found = { index: found.index, 0: found[0] };
    }
    rest = rest.slice(0, found.index) + " " + rest.slice(found.index + found[0].length);
    const when = jarvisWhen(rest, now);
    if (when.minute !== null || when.date > today || !(amount > 0) || amount > 1e8) return null;
    if (when.date) day = when.date;
    const income = EARNED.test(rest);
    const title = jarvisTitle(when.title.replace(/总共|一共|花了?|用了|付了|给了|记一?笔|记账|收到了?|\b(?:i|spent|paid|received|earned|for|on|today)\b/gi, " ")).replace(/^[了是:：]\s*|\s*[了是:：]$/g, "").trim();
    if (title.length > 24 || !title && !spent && !income) return null;
    entries.push({ title, amount: Math.round(amount * 100) / 100, date: day, income });
  }
  return entries.length ? { type: "expense", entries } : null;
}
const jarvisExtra = text => text.length === 2 ? Number(text) / 100 : (jarvisDigits[text] ?? Number(text)) / 10;
function jarvisSpending(text, now) {
  if (/^(?:打开|看看?|查看|open|show(?: me)?)\s*(?:我的|my |the )?(?:记账|账本|账单|支出|开销|expenses?|spending)(?:表|本)?$/i.test(text) || /^(?:记账|账本|expenses?)$/i.test(text)) return { type: "expenses" };
  if (!/(?:花了?|用了|支出|开销|消费|花费).{0,6}(?:多少|几多)|多少.{0,4}(?:花|用)了?|how much.*spen[dt]|(?:今天|昨天|周|星期|礼拜|月)的?(?:总)?(?:支出|开销|花费|消费)$|(?:spent|spending) (?:today|this (?:week|month)|last month)$/i.test(text)) return null;
  if (/时间|小时|分钟|\b(?:time|hours?)\b/i.test(text)) return null;
  const range = /今天|today/i.test(text) ? "today" : /昨天|yesterday/i.test(text) ? "yesterday" : /上个?月|last month/i.test(text) ? "lastMonth" : /周|星期|礼拜|week/i.test(text) ? "week" : "month";
  return { type: "spent", range };
}

// "把9点半做工改到10点", "开会推迟半小时" and "move the meeting to 4 pm".
function jarvisWhich(words, now) {
  const when = jarvisWhen(words.replace(/^\s*(?:the|my)\b/i, " "), now);
  const query = jarvisTitle(when.title.replace(/刚才|那个|这个|那[条场]|这[条场]|(?:不对|不是)|提醒我|^\s*它|\b(?:the|my|it|that)\b/gi, " ").replace(/的(?:安排|日程|行程|时间)?\s*$|(?:安排|日程|行程)\s*$/, " "));
  return { query: /^的?$/.test(query) ? "" : query, date: when.dated ? when.date : "", minute: when.minute, bare: when.bare };
}
function jarvisMove(text, now) {
  const plain = text.replace(/^(?:取消|不对|不是|cancel)\s*(?=.+(?:改|换|移|推迟|提前)[到成])/i, "").replace(/\s*(?:吧|好了|才对)$/, "");
  const step = plain.match(new RegExp(`^(?:把|将)?(.*?)[\\s，,]*(推迟|延后|延迟|往后推|提前|提早)(?:多)?\\s*(半|一刻钟|${spokenNumber})\\s*个?(半)?(分钟|小时|钟头|天)?$`)) ||
    plain.match(/^(?:postpone|delay|push(?: back)?|(move) (?:up|forward))\s+(.+?) by (\d+|an?|half an) (minutes?|hours?|days?)$/i);
  if (step) {
    const english = /by/i.test(step[0]) && !/[推延提]/.test(step[0]);
    const [words, sooner, count, half, unit] = english ? [step[2], Boolean(step[1]), step[3], "", step[4]] : [step[1], /提/.test(step[2]), step[3], step[5], step[6]];
    if (count !== "一刻钟" && !unit) return null;
    const amount = (count === "一刻钟" ? 15 : /^(?:半|half an)$/i.test(count) ? 0.5 : /^an?$/i.test(count) ? 1 : jarvisNumber(count)) + (half ? 0.5 : 0);
    const minutes = amount * (count === "一刻钟" || /分钟|minute/i.test(unit) ? 1 : /天|day/i.test(unit) ? 1440 : 60);
    return { type: "move", ...jarvisWhich(words, now), shift: Math.round(sooner ? -minutes : minutes) };
  }
  const match = plain.match(/^(?:把|将)?(.*?)(?:的时间|时间)?[\s，,]*(?:改|换|移|挪|调|推迟|推|延后|延迟|提前|提早)(?:到|成|为|在)\s*(.+)$/) ||
    plain.match(/^(?:move|reschedule|change|postpone|push|shift|bring forward)\s+(.+?)\s+(?:to|until|till)\s+(.+)$/i);
  if (!match) return null;
  const to = jarvisWhen(/^\d{1,2}$/.test(match[2]) ? "at " + match[2] : match[2], now);
  if (to.minute === null && !to.dated || jarvisTitle(to.title.replace(/开始|再/g, " "))) return null;
  return { type: "move", ...jarvisWhich(match[1], now), to: { date: to.dated ? to.date : "", minute: to.minute, bare: to.bare, duration: to.duration } };
}
function understandJarvis(spoken, now = new Date()) {
  let text = toSimplified(spoken).trim()
    .replace(/^(?:嘿|嗨|哈喽|喂|hey|hi|ok|okay)?[\s,，]*(?:jarvis|贾维斯|加维斯|佳维斯)[\s,，。.!！]*/i, "")
    .replace(/[。.!！?？]+$/, "").trim().replace(FILLER, "").replace(/\s*(?:啊|吧|哦|啦|呀|咯|now|please)$/i, "").trim();
  const polite = /^(?:.{0,3}(?:可以|能不能|可不可以)|can you|could you)/i.test(spoken);
  if (polite) text = text.replace(/吗$/, "");
  if (!text) return { type: "hello" };
  let match;
  // The assistant hands a question to the group.
  const group = text.match(/^(?:请|帮我)?(?:让|叫|请)?(?:团队|大家|几个|多个|各个)?\s*(?:ai|agents?)?\s*(?:团队|小组)?(?:一起|来|帮我)*讨论(?:一下)?[\s:：,，]*(.*)$/i) || text.match(/^(?:please )?(?:ask|let|have) (?:the |my )?(?:team|agents?|group) (?:to )?(?:discuss|talk about)\s*(.*)$/i);
  if (group && !/\d\s*(?:点|am|pm)|明天|后天|星期/i.test(text)) return { type: "council", text: group[1].replace(/[。.?？!！]+$/, "") };
  // "我要卖年饼" asks for a page of ideas. With a day or a time in it, it is an entry like any other.
  if (/^(?:帮我|请)?(?:用)?(?:脑力激荡|头脑风暴|想(?:一?些)?点子|brainstorm)/i.test(text) ||
    /^(?:我们?)?(?:想要?|要|打算|准备)(?:在.{1,10})?(?:卖(?!完|掉|力|了)|开.{0,6}店|摆摊|做.{0,6}生意|创业).*$|^i(?:'m going| want| plan|'d like)\s+to\s+(?:sell|start a .{0,20}(?:business|shop))\b/i.test(text) && !jarvisWhen(text, now).dated && jarvisWhen(text, now).minute === null) {
    return { type: "ideas", text };
  }
  // "记一下午餐12块" is money too.
  const spending = jarvisSpending(text, now) || !REMIND_START.test(text) && jarvisMoney(text.replace(/^(?:记一?下|记录(?:一下)?|note)\s*(?=.)/i, ""), now);
  if (spending) return spending;
  if ((match = text.match(NOTE))) return { type: "note", title: match[1].trim() };
  const asked = REMIND_START.test(text), plan = !asked && !NOT_NEW.test(text) && jarvisPlanWords(text, spoken, now);
  if (plan) return plan;
  if (/^(?:你好|您好|嗨|hello|hi|早上好|晚上好|good (?:morning|evening))$/i.test(text)) return { type: "hello" };
  if (/^(?:撤销|(?:取消|删掉)刚才.{0,3}$|刚才.{0,3}不要了?$|不对$|undo(?: that| it)?$)/i.test(text)) return { type: "undo" };
  if (/^(?:(?:好了?|可以了|ok|okay|that'?s all)\s*)?(?:停|停止|退出|关闭|再见|拜拜|没事了?|谢谢你?|stop|bye(?: bye)?|goodbye|close|thanks?|thank you)$/i.test(text)) return { type: "stop" };
  if (/^你会(?:做)?什么|^你?能做什么|^怎么用$|^帮助$|what can you do|^help$/i.test(text)) return { type: "help" };
  if (/^(?:现在|今天)?(?:是)?几点(?:钟)?了?$|^现在(?:是)?什么时间$|what time is it|what'?s the time$/i.test(text) && !/(?:会|安排|日程)/.test(text)) return { type: "clock" };
  if (/^今天(?:是)?(?:几号|星期几|礼拜几|周几|几月几[日号])$|what day is it|what(?:'s| is) the date/i.test(text)) return { type: "date" };
  if (!asked && (match = text.match(/^(?:在|给)?((?!这个|那个).{1,50}?)(?:这个)?(?:项目|\s*project\s*)(?:里面?|中)?(?:记录(?:一下)?|记一?下|记|写(?!手|得|的))(?:一下)?[\s:：,，]*(.+)$/))) {
    return { type: "project", project: match[1].replace(/^(?:给|帮我在)/, ""), title: match[2] };
  }
  if ((match = text.match(/^(?:把)?(?:删除?掉?|delete|remove)(?:一?下)?\s*(.+)$/i) || text.match(/^把(.+?)删(?:除|掉|了)*$/))) {
    const when = jarvisWhen(match[1], now);
    const query = jarvisTitle(when.title.replace(/^\s*(?:the|my)\b|提醒我|这?那?[个条](?=$)|的?(?:笔记|待办|安排|日程)(?=\s*$)|^\s*(?:笔记|待办|安排|日程)(?=.)|\b(?:note|task|event)s?\b/gi, " "));
    return { type: "delete", query, date: when.date };
  }
  // Which one of a series is meant is unclear, so those are left to the person.
  const series = /每(?:天|日|周|个|星期|礼拜|月|年)|\bevery\b/i.test(text);
  const move = !series && jarvisMove(text, now);
  if (move) return move;
  if (!series && !asked && (match = text.match(/^(?:取消|cancel)\s*(?:掉|了)?\s*(.+)$/i) || text.match(/^(?:把)?(.+?)(?:取消|不开)了?$/)) && !/[，,]/.test(match[1])) {
    const which = jarvisWhich(match[1], now);
    if (which.query || which.date || which.minute !== null) return { type: "delete", ...which, only: "schedule" };
  }
  if (/^(?:取消|cancel)/i.test(text)) return { type: "unknown", text, change: true };
  if (!asked && /(?:什么|哪些).*待办|待办.*(?:什么|哪些)|(?:看看|读一?下?).*待办|(?:什么|哪些)\s*tasks?|what.*(?:to-?dos?|to do\b|tasks)/i.test(text)) return { type: "todos" };
  if (!asked && /(?:什么|哪些|有没有|看看|读一?下?|念一?下?).*(?:安排|日程|行程|会议|meeting)(?!时间)|有(?:什么|哪些)?(?:会议?|\s*meeting\s*|安排|日程|行程)吗$|(?:今天|明天|后天|[周期拜][一二三四五六日天])的?(?:安排|日程|行程)$|^我?(?:今天|明天|后天)(?:要做|还?有)什么(?:事|要做)?$|^what'?s on(?: (?:my (?:calendar|schedule|agenda)|today|tomorrow|tonight|(?:on )?\w+day))+$|what'?s my (?:schedule|agenda)|what do i have|do i have (?:any|an?) (?:meetings?|events?|appointments?)|(?:my|today'?s|tomorrow'?s) (?:schedule|agenda)/i.test(text)) {
    return { type: "agenda", date: jarvisWhen(text, now).date || iso(now) };
  }
  if (/(?:读|念)(?:一下|出)?.*(?:最新|最近|上一篇).*笔记|read.*(?:latest|last) note/i.test(text)) return { type: "read" };
  if (/^(?:我要)?(?:开始|start)?\s*(?:a |the )?(?:专注|番茄钟?|计时|focus|timer)(?: timer)?(?:.{1,6}分钟)?$/i.test(text)) return { type: "focus" };
  if (/^(?:现在)?(?:开始|开个?|开启|新建)一?个?(?:会议|开会|会|\s*meeting)(?:记录)?$|^start (?:a |the )?meeting$/i.test(text)) return { type: "meeting" };
  if ((match = text.match(/^(?:搜索|搜一?下?|查找|查一?下?|找(?!工作|不到)一?下?|search(?: for)?(?:一下)?|find)\s*(.+)$/i))) return { type: "search", query: match[1].trim() };
  if (/^(?:打开|看看?|open|show(?: me)?)\s*(?:the |my )?(?:地图|maps?)$/i.test(text)) return { type: "map" };
  if (/^我(?:现在)?在(?:哪里?|什么地方)|^where am i\b/i.test(text)) return { type: "here" };
  if (/^(?:记住|记下)?(?:我的?)?(?:车(?:子)?|car)(?:停|放|泊)?在(?:这里?|这边)了?$|^(?:记住|记下)?(?:我的?)?(?:停车位|车位)(?:在这里?)?$|^(?:remember where )?i(?:'ve)? parked(?: here)?$|^my car is here$/i.test(text)) return { type: "keep", car: true };
  if ((match = text.match(/^(?:收藏|记住|保存)(?:这里|这个地方|这个位置)(?:是|叫|叫做|，|,|\s)*(.{0,40})$|^(?:save|remember) this place(?: as)?\s*(.{0,40})$/i))) return { type: "keep", name: (match[1] || match[2] || "").trim() || iso(now) };
  if ((match = text.match(/^(?:带我去|导航(?:去|到)?|怎么去|take me to|navigate to|directions to)\s*(?:my |the )?(.{1,60})$/i))) return { type: "goto", query: /^(?:停车位|车|我的车|car|parked car)$/i.test(match[1]) ? jarvisSay("停车位", "Parked car") : match[1].trim() };
  if ((match = text.match(/^(?:打开|去|进入|回到|open|go to|show(?: me)?)\s*(?:the |my )?(.+)$/i)) && !/\d|点|明天|后天/.test(match[1])) {
    const page = jarvisPages.find(([pattern]) => pattern.test(match[1]));
    if (page) return { type: "open", view: page[1] };
    if (/^(?:打开|open)|笔记$|\bnotes?$/i.test(text)) return { type: "search", query: match[1].replace(/笔记$/, "").trim() };
  }
  if ((match = text.match(/^add (.+) to (?:my |the )?(?:to[- ]?do|task)s?(?: list)?$|^把(.+?)(?:加进|加到|放进)待办$/i))) return { type: "todo", title: (match[1] || match[2]).trim() };
  const repeated = jarvisRepeat(text, now);
  if (repeated) return repeated;
  const reminds = asked || /提醒我|remind/i.test(text);
  if (NOT_NEW.test(text)) return { type: "unknown", text, change: true };
  if (!reminds && (QUESTION.test(text) || PAST.test(text))) return { type: "unknown", text };
  const several = jarvisDayList(text, now);
  if (several) return several;
  const reminder = text.match(/(?:(?:can|could) you )?\bremind\s*(?:me|我)(?: to\b)?|(?:请|帮我)?(?:提醒我?(?:一下)?|记得|别忘了?)|叫我(?=\S)|^(?:添加|新增|加)?(?:到|一?个)?待办(?:事项)?|^add (?:a )?(?:to[- ]?do|task)/i);
  const plain = reminder ? text.replace(reminder[0], " ") : text;
  const when = jarvisWhen(plain, now), title = jarvisTitle(when.title);
  if (when.minute !== null && title) return { type: "event", ...when, title };
  if (!reminder && title && when.date && /^我?(?:.{0,8})(?:要|去|交|的目标)/.test(text)) return { type: "goal", date: when.date, title: title.replace(/^目标是?/, "") };
  if (reminder && title) return when.date ? { type: "goal", date: when.date, title } : { type: "todo", title };
  if (/^(?:安排|新增安排|schedule)/i.test(text) && title) return { type: "whichTime", title, date: when.date };
  return { type: "unknown", text };
}
