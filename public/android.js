// Inside the Android app, use the phone's own voices, translation and file saving.
if (window.OwnNotedAndroid) {
  const phone = window.OwnNotedAndroid;
  const waiting = new Map();
  let request = 0;
  window.ownNotedReply = (id, ok, value) => {
    waiting.get(id)?.[ok ? 0 : 1](ok ? value : Error(value));
    waiting.delete(id);
  };
  const ask = (method, ...values) => new Promise((resolve, reject) => {
    const id = String(++request);
    waiting.set(id, [resolve, reject]);
    phone[method](id, ...values);
  });

  let current = null;
  const speech = {
    paused: false,
    getVoices: () => JSON.parse(phone.voices()),
    speak(utterance) {
      current = utterance;
      ask("speak", utterance.text, utterance.voice?.voiceURI || "", utterance.lang || "", utterance.rate).then(
        () => { if (current === utterance && !speech.paused) { current = null; utterance.onend?.(); } },
        () => { if (current === utterance) { current = null; utterance.onerror?.({ error: "synthesis-failed" }); } },
      );
    },
    cancel() { current = null; speech.paused = false; phone.stopSpeaking(); },
    // Android cannot pause a sentence, so it starts again from its beginning.
    pause() { if (current) { speech.paused = true; phone.stopSpeaking(); } },
    resume() { speech.paused = false; if (current) speech.speak(current); },
    addEventListener(name, action) { if (name === "voiceschanged") window.ownNotedVoicesChanged = action; },
  };
  Object.defineProperty(window, "speechSynthesis", { value: speech, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.rate = 1; } };

  window.Translator = {
    async create({ sourceLanguage, targetLanguage }) {
      const from = sourceLanguage.slice(0, 2);
      // Without a connection the phone would wait for the language model forever.
      await Promise.race([ask("prepareTranslation", from, targetLanguage),
        new Promise((_, reject) => setTimeout(() => reject(Error("Translation model unavailable")), 180000))]);
      return { translate: text => ask("translate", from, targetLanguage, from === "zh" ? toSimplified(text) : text) };
    },
  };

  let onPart = () => {};
  window.ownNotedHeard = text => onPart(text);
  window.ownNotedListen = (language, part) => { onPart = part; return ask("listen", language); };
  window.ownNotedListenOver = (language, part) => { onPart = part; return ask("listenOver", language); };
  window.ownNotedVolume = level => document.getElementById("jarvisOrb").style.setProperty("--voice", level);
  window.ownNotedSoundOff = () => phone.soundOff() === true;
  window.ownNotedStopListening = () => phone.stopListening();

  window.ownNotedEar = {
    status: () => JSON.parse(phone.earStatus() || '{"state":"unsupported"}'),
    download: mobile => phone.downloadEar(Boolean(mobile)),
    delete: () => phone.deleteEar(),
  };

  window.ownNotedNaturalVoice = {
    ready: () => phone.naturalVoice?.() === true,
    warm: () => phone.warmVoice?.(),
    prepare: text => ask("makeVoice", text, answerSpeed),
    play: sound => ask("playVoice", sound),
    stop: () => phone.stopVoice?.(),
  };

  let onSentence = () => {};
  window.ownNotedSentence = text => onSentence(text);
  window.ownNotedMeeting = {
    ready: () => ownNotedEar.status().state === "ready",
    record: sentence => { onSentence = sentence; return ask("recordMeeting"); },
    finish: () => phone.finishMeeting(),
  };

  let onAnswer = () => {};
  window.ownNotedAnswer = text => onAnswer(text);
  window.ownNotedAI = {
    status: () => JSON.parse(phone.modelStatus() || '{"state":"unsupported"}'),
    download: mobile => phone.downloadModel(Boolean(mobile)),
    delete: () => phone.deleteModel(),
    ask: (system, turns, question, part) => { onAnswer = part; return ask("askModel", system, JSON.stringify(turns), question); },
    stop: () => phone.stopModel(),
    warm: () => phone.warmModel?.(),
  };

  // The phone rings for every scheduled entry, even when the app is closed.
  let sent = "[]";
  window.ownNotedReminders = (items, alerts = []) => {
    const coming = items.filter(item => item.kind === 2 && item.date && item.time)
      .map(item => ({ id: item.id, title: item.title, at: new Date(`${item.date}T${item.time}:00`).getTime() }))
      .concat(alerts).filter(entry => entry.at > Date.now()).sort((a, b) => a.at - b.at).slice(0, 60);
    const list = JSON.stringify(coming);
    if (list === sent) return;
    sent = list;
    phone.setReminders(list);
  };

  let widget = "";
  window.ownNotedWidget = data => {
    const text = JSON.stringify(data);
    if (text === widget) return;
    widget = text;
    phone.setWidget(text);
  };
  window.ownNotedPrint = title => ask("print", title);
  window.ownNotedShareVideo = words => ask("shareVideo", words).then(value => value === "true");
  // Posting to social media: the phone keeps the key and gives the page only the answers.
  let onSent = () => {};
  window.ownNotedSent = percent => onSent(percent);
  const socialAnswer = text => text ? { status: Number(text.split("\n", 1)[0]), body: text.slice(text.indexOf("\n") + 1) } : null;
  if (phone.socialAddress) window.ownNotedSocial = {
    address: async () => phone.socialAddress() || "",
    connect: (address, key) => ask("socialConnect", address, key).then(socialAnswer),
    forget: async () => phone.socialForget(),
    call: (method, path, body = "") => ask("socialCall", method, path, body).then(socialAnswer),
    upload(sent) { onSent = sent; return ask("socialVideo").then(socialAnswer); },
  };
  window.ownNotedVoiceSettings = () => phone.voiceSettings();
  window.ownNotedPinWidget = () => phone.pinWidget() === true;
  const parsed = answer => answer.then(JSON.parse);
  window.ownNotedShop = { prices: () => parsed(ask("shopPrices")), buy: (product, account) => parsed(ask("shopBuy", product, account)), owned: () => parsed(ask("shopOwned")) };
  window.ownNotedLock = { on: () => phone.lockOn() === true, set: on => ask("setLock", on) };
  window.ownNotedFolder = {
    folder: () => phone.backupFolder() || "",
    choose: () => ask("chooseBackupFolder"),
    forget: () => phone.forgetBackupFolder(),
    async save(snapshot) {
      const text = JSON.stringify(snapshot), size = 1 << 19;
      for (let from = 0, to; from < text.length; from = to) {
        to = Math.min(text.length, from + size);
        // Never cut one letter in two.
        if (to < text.length && /[\uD800-\uDBFF]/.test(text[to - 1])) to++;
        const fault = phone.addBackup(from === 0, text.slice(from, to));
        if (fault) throw Error(fault);
        await new Promise(resolve => setTimeout(resolve));
      }
      const now = new Date(), time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(part => String(part).padStart(2, "0")).join("");
      await ask("finishBackup", `OwnNoted-auto-${iso(now)}-${time}.json`);
    },
  };

  const files = new Map();
  const createURL = URL.createObjectURL.bind(URL), openLink = HTMLAnchorElement.prototype.click;
  URL.createObjectURL = blob => {
    const url = createURL(blob);
    files.set(url, blob);
    return url;
  };
  const revokeURL = URL.revokeObjectURL.bind(URL);
  URL.revokeObjectURL = url => { files.delete(url); revokeURL(url); };
  const saveFile = link => {
    const reader = new FileReader();
    reader.onload = () => phone.saveFile(link.download, reader.result.slice(reader.result.indexOf(",") + 1));
    reader.readAsDataURL(files.get(link.href));
  };
  HTMLAnchorElement.prototype.click = function () {
    if (this.download && files.has(this.href)) saveFile(this);
    else openLink.call(this);
  };
  document.addEventListener("click", event => {
    const link = event.target.closest?.("a[download]");
    if (!link || !files.has(link.href)) return;
    event.preventDefault();
    saveFile(link);
  });
}
