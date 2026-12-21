const cafeRounds = [
  {
    id: "order",
    topic: ["点单", "Order", "Pesan"],
    prompt: "Hi! What can I get you?",
    translation: ["你好！想点些什么？", "The barista asks what you want to order.", "Hai! Nak pesan apa?"],
    choices: ["Could I have a latte, please?", "Could I have the bill, please?", "I'll pay by card, thanks."],
    correct: 0,
    reply: "One latte. For here or to go?",
    hint: ["用 “Could I have …, please?” 点你要的饮品。", "Use “Could I have …, please?” to order your drink.", "Gunakan “Could I have …, please?” untuk memesan minuman."],
    card: ["怎样礼貌地用英文点一杯拿铁？", "How do you politely order a latte?", "Bagaimanakah cara memesan latte dengan sopan?"],
  },
  {
    id: "takeout",
    topic: ["选择外带", "Takeaway", "Bawa pulang"],
    prompt: "For here or to go?",
    translation: ["堂食还是外带？", "The barista asks where you will drink it.", "Minum di sini atau bawa pulang?"],
    choices: ["For here, please.", "To go, please.", "Can I pay by card?"],
    correct: 1,
    reply: "To go. That'll be four fifty.",
    hint: ["“To go” 是外带，“For here” 是堂食。", "“To go” is takeout. “For here” means you will stay.", "“To go” bermaksud bawa pulang. “For here” bermaksud minum di sini."],
    card: ["店员问 “For here or to go?” 想外带怎么答？", "How do you answer “For here or to go?” if taking it away?", "Apakah jawapan kepada “For here or to go?” jika mahu bawa pulang?"],
  },
  {
    id: "pay",
    topic: ["刷卡付款", "Pay by card", "Bayar dengan kad"],
    prompt: "That'll be four fifty. How would you like to pay?",
    translation: ["一共四块五。你想怎么付？", "The barista asks how you would like to pay.", "Jumlahnya empat lima puluh. Bagaimana anda mahu bayar?"],
    choices: ["I'll pay in cash, please.", "Could I have a latte, please?", "Can I pay by card?"],
    correct: 2,
    reply: "Of course. Tap your card here. Thanks!",
    hint: ["“By card” 是刷卡，“In cash” 是付现金。", "“By card” means using a card. “In cash” means paying with notes or coins.", "“By card” bermaksud menggunakan kad. “In cash” bermaksud bayar tunai."],
    card: ["怎样用英文问「可以刷卡吗」？", "How do you ask to pay by card?", "Bagaimanakah cara bertanya jika boleh bayar dengan kad?"],
  },
];

let cafeScene;

function closeCafeScene() {
  cafeScene?.dispose();
  cafeScene = undefined;
  libraryDialog.classList.remove("cafe-dialog");
  window.speechSynthesis?.cancel();
}
libraryDialog.addEventListener("close", closeCafeScene);

function showCafePractice() {
  closeCafeScene();
  disposeLessonChart();
  let round = -1;
  let answered = false;
  const container = element("div", "", "cafe-layout");
  const visual = element("section", "", "cafe-visual");
  const stage = element("div", "", "cafe-stage");
  stage.setAttribute("role", "img");
  stage.setAttribute("aria-label", tr("咖啡馆柜台和点单道具"));
  const stageControls = element("div", "", "cafe-stage-controls");
  const left = button("向左转", () => cafeScene?.rotate(-0.18));
  const right = button("向右转", () => cafeScene?.rotate(0.18));
  stageControls.append(left, right, element("small", tr("拖动场景可转动视角")));
  visual.append(stage, stageControls);
  const panel = element("section", "", "cafe-panel");
  panel.setAttribute("aria-label", tr("点单练习"));
  container.append(visual, panel);
  libraryDialog.classList.add("cafe-dialog");
  dialogContent("3D 英文咖啡馆", container);
  libraryDialog.scrollTop = 0;

  try {
    cafeScene = buildCafeScene(stage);
  } catch {
    stage.dataset.renderer = "2d";
    stage.append(lessonImage(learningLessons[0], "cafe-photo"));
    stageControls.replaceChildren(element("small", tr("当前使用图片场景，点单练习可以继续。")));
  }

  function speak(text, status) {
    const engine = window.speechSynthesis;
    const voice = engine?.getVoices().find(entry => entry.localService && /^en[-_]/i.test(entry.lang));
    if (!voice) {
      status.textContent = tr("这台设备没有可用的本机英文语音，可以读屏幕上的台词。");
      return;
    }
    status.textContent = "";
    engine.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.88;
    utterance.onerror = event => {
      if (!["canceled", "interrupted"].includes(event.error)) {
        status.textContent = tr("英文语音暂时无法播放，可以读屏幕上的台词。");
      }
    };
    engine.speak(utterance);
  }

  function restart() {
    window.speechSynthesis?.cancel();
    round = -1;
    answered = false;
    cafeScene?.setRound(-1);
    renderRound(true);
  }

  function renderRound(focus = false) {
    panel.replaceChildren();
    if (round < 0) {
      panel.append(element("h3", tr("走到柜台")),
        element("p", tr("练习点一杯拿铁、选外带，再用卡付款。")),
        button("开始点单", () => {
          round = 0;
          cafeScene?.setRound(0);
          renderRound(true);
        }, "primary"));
    } else if (round >= cafeRounds.length) {
      const status = element("p", "", "cafe-feedback");
      status.setAttribute("role", "status");
      const save = button("把三句加入复习卡", async () => {
        save.disabled = true;
        const saved = await change(data => {
          data.cards ||= [];
          for (const item of cafeRounds) {
            const lessonId = "cafe-" + item.id;
            if (data.cards.some(card => card.lessonId === lessonId)) continue;
            data.cards.push({
              id: crypto.randomUUID(), noteId: "", lessonId,
              question: lessonText(item.card), answer: item.choices[item.correct],
              schedule: FSRS.createEmptyCard(),
            });
          }
        });
        status.textContent = tr(saved ? "三句点单英语已加入复习卡" : "保存失败，请重试");
        save.disabled = saved;
      }, "primary");
      panel.append(element("h3", tr("点单完成")),
        element("p", tr("你已经点了一杯外带拿铁，并用卡付了款。")),
        save, button("再练一次", restart), status);
    } else {
      const step = cafeRounds[round];
      const count = round + 1;
      const barista = element("p", step.prompt, "cafe-barista");
      barista.lang = "en";
      const audioStatus = element("small", "", "cafe-audio-status");
      audioStatus.setAttribute("role", "status");
      const promptTools = element("div", "", "cafe-prompt-tools");
      promptTools.append(button("听店员说", () => speak(step.prompt, audioStatus)));
      const translate = document.createElement("details");
      translate.append(element("summary", tr("看提示")), element("p", lessonText(step.translation)));
      promptTools.append(translate);
      const options = element("div", "", "cafe-options");
      const feedback = element("p", "", "cafe-feedback");
      feedback.setAttribute("role", "status");
      const next = button(count === cafeRounds.length ? "完成练习" : "下一轮", () => {
        round++;
        answered = false;
        cafeScene?.setRound(round);
        renderRound(true);
      }, "primary");
      next.hidden = true;
      for (const [index, phrase] of step.choices.entries()) {
        const response = button(phrase, () => {
          if (answered) return;
          for (const option of options.children) option.setAttribute("aria-pressed", String(option === response));
          const correct = index === step.correct;
          feedback.classList.toggle("cafe-correct", correct);
          feedback.textContent = correct ? step.reply : lessonText(step.hint);
          feedback.lang = correct ? "en" : appLocale();
          if (!correct) return;
          answered = true;
          cafeScene?.setRound(count);
          for (const option of options.children) option.disabled = true;
          next.hidden = false;
          next.focus();
        });
        response.lang = "en";
        response.setAttribute("aria-pressed", "false");
        options.append(response);
      }
      panel.append(element("small", count + " / " + cafeRounds.length + " · " + lessonText(step.topic)),
        element("h3", tr("店员")), barista, promptTools, audioStatus, options, feedback, next);
    }
    if (focus) panel.querySelector("button")?.focus();
  }

  renderRound();
}
