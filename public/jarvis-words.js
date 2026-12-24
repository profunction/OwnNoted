// Turns a spoken sentence into one action. Works offline, in Chinese and English.
const jarvisDigits = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function jarvisNumber(text) {
  if (/^\d+$/.test(text)) return Number(text);
  const [tens, ones] = text.includes("十") ? text.split("十") : ["", text];
  if (!text.includes("十")) return [...ones].reduce((sum, digit) => sum * 10 + jarvisDigits[digit], 0);
  return (tens ? jarvisDigits[tens] : 1) * 10 + (ones ? jarvisDigits[ones] : 0);
}
const spokenNumber = "(\\d{1,3}|[零〇一二两三四五六七八九十]{1,3})";
const englishDays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

// Reads the day, time and length out of a sentence and returns what is left as the title.
function jarvisWhen(sentence, now = new Date()) {
  let rest = sentence, date = "", minute = null, duration = 0;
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
  if (take(new RegExp(`(半|${spokenNumber})个?(半)?(分钟|小时|钟头)(?:之|以)?后`), ([, half, amount, extra, unit]) => {
    const count = (half === "半" ? 0.5 : jarvisNumber(amount)) + (extra ? 0.5 : 0);
    afterNow(count * (unit === "分钟" ? 1 : 60));
  }) || take(/\bin (\d+|an?|half an) (minutes?|hours?|hour)\b/i, ([, amount, unit]) => {
    const count = /half/i.test(amount) ? 0.5 : /^an?$/i.test(amount) ? 1 : Number(amount);
    afterNow(count * (/hour/i.test(unit) ? 60 : 1));
  })) return { title: rest, date, minute, duration, relative: true };

  take(new RegExp(`(半|${spokenNumber})个?(半)?(分钟|小时|钟头)`), ([, half, amount, extra, unit]) => {
    duration = ((half === "半" ? 0.5 : jarvisNumber(amount)) + (extra ? 0.5 : 0)) * (unit === "分钟" ? 1 : 60);
  }) || take(/\bfor (\d+|an?|half an) (minutes?|hours?)\b/i, ([, amount, unit]) => {
    duration = (/half/i.test(amount) ? 0.5 : /^an?$/i.test(amount) ? 1 : Number(amount)) * (/hour/i.test(unit) ? 60 : 1);
  });

  let period = "";
  const weekday = (target, next) => {
    // Weeks start on Monday. A day that has passed this week means next week.
    const today = (now.getDay() + 6) % 7, wanted = (target + 6) % 7;
    return later(wanted - today + (next || wanted < today ? 7 : 0));
  };
  take(/大后天/, () => { date = later(3); }) || take(/后天|day after tomorrow/i, () => { date = later(2); }) ||
    take(/明(?=早|晚)|明天|明日|\btomorrow\b/i, () => { date = later(1); }) ||
    take(/今(?=早|晚)|今天|今日|\btoday\b/i, () => { date = later(0); }) ||
    take(/\btonight\b/i, () => { date = later(0); period = "晚"; }) ||
    take(/(下个?|这个?|本)?(?:周|星期|礼拜)([一二三四五六日天])/, ([, which = "", name]) => {
      date = weekday("日一二三四五六".indexOf(name.replace("天", "日")), which.startsWith("下"));
    }) ||
    take(/\b(?:on )?(next |this )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i, ([, which = "", name]) => {
      date = weekday(englishDays.indexOf(name.toLowerCase()), /next/i.test(which));
    }) ||
    take(new RegExp(`(?:${spokenNumber}月)?${spokenNumber}[日号]`), ([, month, number]) => {
      const chosen = month ? jarvisNumber(month) - 1 : now.getMonth(), dayNumber = jarvisNumber(number);
      let found = new Date(now.getFullYear(), chosen, dayNumber);
      if (iso(found) < iso(now)) found = month ? new Date(now.getFullYear() + 1, chosen, dayNumber) : new Date(now.getFullYear(), chosen + 1, dayNumber);
      if (found.getDate() !== dayNumber) return false;
      date = iso(found);
    });
  const settle = (hour, extra, name) => {
    if (hour > 24 || extra > 59) return false;
    if (/下午|傍晚|晚|pm/i.test(name) && hour < 12) hour += 12;
    else if (/中午/.test(name) && hour < 11) hour += 12;
    else if (/凌晨|早|上午|am/i.test(name) && hour === 12) hour = 0;
    // A bare "three o'clock" almost always means the afternoon.
    else if (!name && hour > 0 && hour < 7) hour += 12;
    minute = (hour % 24) * 60 + extra;
  };
  const zhPeriod = "(凌晨|清晨|早上|早晨|早|上午|中午|下午|傍晚|晚上|晚)?\\s*(?:的)?\\s*";
  take(new RegExp(`${zhPeriod}(\\d{1,2})[:：](\\d{2})\\s*(am|pm)?`, "i"), ([, name = "", hour, extra, half = ""]) =>
    settle(Number(hour), Number(extra), name || half || period || (hour.length === 2 ? "24" : ""))) ||
    take(new RegExp(`${zhPeriod}${spokenNumber}[点时](?:钟|整)?(?:(半)|([一三])刻|${spokenNumber}分?)?`), ([, name = "", hour, half, quarter, extra]) =>
      settle(jarvisNumber(hour), half ? 30 : quarter ? jarvisDigits[quarter] * 15 : extra ? jarvisNumber(extra) : 0, name || period)) ||
    take(/\b(?:at )?(\d{1,2}) ?(am|pm|a\.m\.|p\.m\.|o'?clock)(?!\w)/i, ([, hour, name]) =>
      settle(Number(hour), 0, /clock/i.test(name) ? period : name.replaceAll(".", ""))) ||
    take(/\bat (\d{1,2})\b/i, ([, hour]) => settle(Number(hour), 0, period));
  if (minute === null) take(/中午|\bat noon\b/i, () => { minute = 720; });
  if (minute !== null && !date) date = later(minute <= now.getHours() * 60 + now.getMinutes() ? 1 : 0);
  return { title: rest, date, minute, duration };
}

function jarvisTitle(text) {
  return text.replace(/[，。,.!！?？、]+/g, " ").replace(/\s+/g, " ").trim()
    .replace(/^(?:(?:请|帮我|麻烦你?|我要|我想|我|要|在|有个?|的|到|去做|安排|新增|添加|加上?|一个|日程|to|that|please|schedule|add|an? (?=event))\s*)+/i, "")
    .replace(/\s*(?:的)?(?:提醒我|安排|日程|吧|一下|on|at)$/i, "").trim() || "";
}

const jarvisPages = [
  [/时间表|日历|月历|日程表|calendar|timetable/i, 0], [/看板|任务|待办|board|tasks/i, 2], [/目标|goals?/i, 7],
  [/书架|看书|读书|bookshel|books/i, 11], [/回顾|review/i, 3], [/白板|whiteboard/i, 5], [/项目|projects?/i, 6],
  [/首页|主页|home/i, 10], [/^(?:全部)?笔记$|^(?:my )?notes$/i, 1],
];

function understandJarvis(spoken, now = new Date()) {
  const text = toSimplified(spoken).trim()
    .replace(/^(?:嘿|嗨|哈喽|喂|hey|hi|ok|okay)?[\s,，]*(?:jarvis|贾维斯|加维斯|佳维斯)[\s,，。.!！]*/i, "")
    .replace(/[。.!！?？]+$/, "").trim();
  if (!text) return { type: "hello" };
  let match;
  if (/^(?:你好|您好|嗨|hello|hi|早上好|晚上好|good (?:morning|evening))$/i.test(text)) return { type: "hello" };
  if (/^(?:撤销|取消刚才|删掉刚才|不对|undo)/i.test(text)) return { type: "undo" };
  if (/^(?:停|停止|退出|关闭|再见|拜拜|没事了?|谢谢你?|stop|bye|goodbye|close|thanks?|thank you)$/i.test(text)) return { type: "stop" };
  if (/你会(?:做)?什么|能做什么|怎么用|帮助|what can you do|^help$/i.test(text)) return { type: "help" };
  if (/几点了?$|什么时间|what time is it/i.test(text) && !/(?:会|安排|日程)/.test(text)) return { type: "clock" };
  if (/今天(?:是)?(?:几号|星期几|周几|几月几日)|what(?:'s| is) the date/i.test(text)) return { type: "date" };
  if ((match = text.match(/^在?(.{1,50}?)(?:这个)?项目(?:里面?|中)?(?:记录|记一下|记|写)(?:一下)?[\s:：,，]*(.+)$/))) {
    return { type: "project", project: match[1].replace(/^(?:给|帮我在)/, ""), title: match[2] };
  }
  if (/(?:什么|哪些|有没有|看看|读一?下?|念一?下?|告诉我).*(?:安排|日程|行程|会议)|(?:安排|日程|行程).*(?:什么|吗|哪些)|what'?s (?:on|my)|what do i have|my (?:schedule|agenda)/i.test(text)) {
    return { type: "agenda", date: jarvisWhen(text, now).date || iso(now) };
  }
  if (/(?:什么|哪些|看看|读一?下?).*待办|待办.*(?:什么|哪些)|what.*(?:to-?dos?|tasks)/i.test(text)) return { type: "todos" };
  if (/(?:读|念)(?:一下|出)?.*(?:最新|最近|上一篇).*笔记|read.*(?:latest|last) note/i.test(text)) return { type: "read" };
  if (/^(?:开始|start).*(?:专注|番茄|计时|focus|timer)|^专注$/i.test(text)) return { type: "focus" };
  if (/^(?:现在)?(?:开始|开个?|开启|新建)一?个?(?:会议|开会|会)(?:记录)?$|^start (?:a |the )?meeting$/i.test(text)) return { type: "meeting" };
  if ((match = text.match(/^(?:搜索|搜一?下?|查找|查一?下?|找一?下?|search(?: for)?|find)\s*(.+)$/i))) return { type: "search", query: match[1].trim() };
  if ((match = text.match(/^(?:打开|去|进入|回到|open|go to|show(?: me)?)\s*(?:the |my )?(.+)$/i)) && !/\d|点|明天|后天/.test(match[1])) {
    const page = jarvisPages.find(([pattern]) => pattern.test(match[1]));
    return page ? { type: "open", view: page[1] } : { type: "search", query: match[1].replace(/笔记$/, "").trim() };
  }
  if ((match = text.match(/^(?:帮我)?(?:记一?下|记录一?下?|记个?笔记|写个?笔记|新建笔记|笔记|take a note|note(?: that)?|write down)[\s:：,，]*(.+)$/i))) {
    return { type: "note", title: match[1].trim() };
  }
  const reminder = text.match(/(?:请|帮我)?(?:提醒我?|记得|别忘了?)|^(?:帮我)?(?:添加|新增|加)?一?个?待办(?:事项)?|\bremind me\b|^add (?:a )?(?:to-?do|task)/i);
  const plain = reminder ? text.replace(reminder[0], " ") : text;
  const when = jarvisWhen(plain, now), title = jarvisTitle(when.title);
  if (when.minute !== null && title) return { type: "event", ...when, title };
  if (reminder && title) return when.date ? { type: "goal", date: when.date, title } : { type: "todo", title };
  if (/^(?:安排|新增安排|schedule)/i.test(text) && title) return { type: "whichTime", title, date: when.date };
  return { type: "unknown", text };
}
