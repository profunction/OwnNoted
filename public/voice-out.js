// How the assistant sounds: a natural voice made inside the app, sentence by sentence, while the rest of the answer is still being written.
// The phone's or computer's own voice is used where the natural one cannot be.
let answerSpeed = 1.15;
try { const kept = Number(localStorage.getItem("OwnNoted.answerSpeed")); if (kept >= 0.8 && kept <= 1.6) answerSpeed = kept; } catch {}

const handDigits = "零一二三四五六七八九";
function chineseNumber(digits) {
  if (digits.length > 8 || (digits.length > 1 && digits[0] === "0")) return [...digits].map(digit => handDigits[digit]).join("");
  const four = part => {
    let words = "", gap = false;
    [...part].forEach((digit, at) => {
      if (digit === "0") { gap = Boolean(words); return; }
      words += (gap ? "零" : "") + handDigits[digit] + ["", "十", "百", "千"][part.length - 1 - at];
      gap = false;
    });
    return words;
  };
  const value = Number(digits);
  if (!value) return "零";
  const high = Math.floor(value / 10000), low = value % 10000;
  return ((high ? four(String(high)) + "万" + (low && low < 1000 ? "零" : "") : "") + (low ? four(String(low)) : "")).replace(/^一十/, "十");
}
// "3:30" is said as half past three, not as three, three, ten.
function spokenChinese(text) {
  const number = digits => { const [whole, part] = digits.replace(/,/g, "").split("."); return chineseNumber(whole) + (part ? "点" + [...part].map(digit => handDigits[digit]).join("") : ""); };
  const hour = digits => Number(digits) === 2 ? "两" : chineseNumber(String(Number(digits)));
  const figure = "\\d[\\d,]*(?:\\.\\d+)?";
  return text
    .replace(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?!\d)/g, (_, year, month, day) => `${chineseNumber(String(Number(month)))}月${chineseNumber(String(Number(day)))}日`)
    .replace(/(\d{4})(?=年)/g, year => [...year].map(digit => handDigits[digit]).join(""))
    .replace(/(?<!\d)([01]?\d|2[0-4])[:：]([0-5]\d)(?!\d)/g, (_, hours, minutes) => `${hour(hours)}点${minutes === "00" ? "" : minutes === "30" ? "半" : (minutes[0] === "0" ? "零" : "") + chineseNumber(String(Number(minutes))) + "分"}`)
    .replace(new RegExp(`(${figure})\\s*%`, "g"), (_, value) => "百分之" + number(value))
    .replace(new RegExp(`(RM|S\\$|US\\$|\\$|¥|￥)\\s*(${figure})`, "g"), (_, sign, value) => number(value) + ({ RM: "令吉", "S$": "新币", "US$": "美元", $: "元" }[sign] || "元"))
    .replace(/(\d)\s*[–—~～]\s*(?=\d)/g, "$1到")
    .replace(/(\d)\s*°\s*C?/g, "$1度")
    .replace(/(?<![\d.,])2(?=\s*(?:个|位|次|天|小时|分钟|块|杯|件|条|本|张|样|点(?!\d)|种|周|家|份))/g, "两")
    .replace(new RegExp(figure, "g"), number)
    // Signs that are only for the eye are not read.
    .replace(/[|•()（）[\]【】]+/g, "，").replace(/[*#`_>「」『』“”"]+/g, "").replace(/\p{Extended_Pictographic}|\u{FE0F}/gu, "").replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu, "").replace(/^[，\s]+/, "").replace(/，+(?=[，。！？、；])/g, "").trim();
}

// The sentences that are complete since the last look. The very first one may end at a comma, so that the answer starts sooner.
function readyToSay(text, from, done) {
  const chunks = [];
  for (;;) {
    const rest = text.slice(from), first = from === 0 && !chunks.length;
    let end = rest.match(/^[\s\S]*?(?:[。！？!?\n]+[”」』"]?|\.(?=\s))/)?.[0].length || 0;
    if (first) {
      const comma = rest.slice(0, end || rest.length).slice(8).search(/[，,；;：:](?!\d)/);
      if (comma >= 0) end = comma + 9;
    }
    // What the model is still writing may go on after this sign.
    if (!done && end && end === rest.length && !/[。！？!?\n，；：][”」』"]?$/.test(rest)) end = 0;
    if (!end && done) end = rest.length;
    if (!end) return { chunks, from };
    if (/[\p{L}\p{N}]/u.test(rest.slice(0, end))) chunks.push(rest.slice(0, end).trim());
    from += end;
  }
}

let soundOut;
const desktopVoice = {
  async prepare(text, language) {
    const response = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: text.slice(0, 1000), language, rate: answerSpeed }) });
    if (!response.ok) throw Error("Speech synthesis failed");
    return { samples: new Float32Array(await response.arrayBuffer()), rate: Number(response.headers.get("X-Sample-Rate")) };
  },
  play({ samples, rate }) {
    if (!samples.length) return;
    soundOut ||= new AudioContext();
    const buffer = soundOut.createBuffer(1, samples.length, rate), player = soundOut.createBufferSource();
    buffer.copyToChannel(samples, 0);
    player.buffer = buffer;
    player.connect(soundOut.destination);
    return new Promise(resolve => { player.onended = resolve; player.start(); });
  },
  stop() { soundOut?.close(); soundOut = null; },
};
// The natural voice for these words, or null. The Chinese one passes over English words, so such a sentence is left to the system's voice.
function naturalVoice(text) {
  const han = /\p{Script=Han}/u.test(text), language = han || jarvisLanguage === "zh" ? "zh" : "en";
  if (language === "zh" && /[a-z]{2,}/i.test(text.replace(/\b(?:RM|US)(?=\s*\$?\s*\d)/g, ""))) return null;
  const engine = desktopAI ? desktopVoice : language === "zh" && window.ownNotedNaturalVoice?.ready() ? ownNotedNaturalVoice : null;
  return engine && { prepare: () => engine.prepare(language === "zh" ? spokenChinese(text) : text.replace(/[*#`_>|•]+/g, " "), language), play: sound => engine.play(sound) };
}
function hushAnswer() {
  window.speechSynthesis?.cancel();
  if (desktopAI) desktopVoice.stop(); else window.ownNotedNaturalVoice?.stop();
}
// Takes an answer as it grows. Each sentence is made while the one before it is heard.
function answerSpeaker(run) {
  let from = 0, silent = false, made = Promise.resolve(), said = Promise.resolve();
  const live = () => run === jarvisRun && !silent;
  const system = async text => { if (live() && !(await systemSay(text))) silent = true; };
  const add = text => {
    const voice = naturalVoice(text);
    if (!voice) { said = said.then(() => system(text)); return; }
    const sound = made = made.catch(() => {}).then(() => live() ? voice.prepare() : null);
    sound.catch(() => {});
    said = said.then(async () => {
      try {
        const ready = await sound;
        // Never wait forever for a sound that does not report back.
        if (live() && ready) await Promise.race([voice.play(ready), new Promise(resolve => setTimeout(resolve, 4000 + text.length * 450))]);
      } catch (error) { console.warn("The natural voice failed", error); await system(text); }
    });
  };
  return {
    // True once there is something to hear.
    hear(text, done = false) {
      const ready = readyToSay(text, from, done);
      from = ready.from;
      ready.chunks.forEach(add);
      return from > 0;
    },
    finished: () => said,
  };
}
