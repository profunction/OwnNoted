let lessonChart;

function lessonCard(lesson) {
  return (state.cards || []).find(card => card.lessonId === lesson.id);
}

function openLessonTutor(lesson) {
  const request = copyForLanguage(
    "请用中文辅导我学这节课。先用一个不同的例子解释，再给我一道题。先让我答，等我的回答后再点评。",
    "Tutor me in English on this lesson. Explain it with a different example and ask one question. Wait for my answer before giving feedback.",
    "Bimbing saya dalam Bahasa Melayu. Terangkan pelajaran ini dengan contoh lain dan beri satu soalan. Tunggu jawapan saya sebelum menilainya.",
  );
  const lessonData = [lessonText(lesson.title), lessonText(lesson.explanation), lessonText(lesson.practice)].filter(Boolean);
  startAssistantChat("", request + "\n\n" + lessonData.join("\n"));
}

let selectedLearningTopic = "";
let learningShelfOpen = false;

function topicKey(lesson) {
  if (!lesson.custom) return lesson.id;
  const name = lesson.topic.toLocaleLowerCase();
  const existing = learningLessons.find(course => course.topic.some(label => label.toLocaleLowerCase() === name));
  return existing?.id || "custom:" + name;
}

function lessonProject(lesson) {
  return learningRepository(lesson.projectUrl) || learningProjects[topicKey(lesson)];
}

function lessonProjectLink(label, url) {
  const link = element("a", label, "lesson-project-link");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function renderLessonProject(project, lesson, candles = lessonCandles) {
  const card = element("section", "", "lesson-project-card");
  const detail = element("div");
  const heading = element("h3", project.name);
  const label = project.license ? `${tr("开源练习")} · ${project.license}` : tr("GitHub 项目");
  detail.append(element("small", label), heading);
  const task = lessonText(lesson.practice || project.exercise);
  if (task && !lesson.practice) detail.append(element("p", task));
  const actions = element("div", "", "lesson-tools");
  const topicId = lesson.topicId || topicKey(lesson);
  const tool = project.license ? learningProjectTools[topicId] : undefined;
  if (tool) {
    actions.append(lessonProjectLink(tr("工具与教程"), tool.url));
    const file = tool.file || (topicId === "writing-summary" ? ["OwnNoted-learning.md", "text/markdown", `# ${lessonText(lesson.title)}\n\n${lessonText(lesson.explanation)}\n\n## ${tr("动手练习")}\n\n${task}\n`] : null);
    if (file) actions.append(button("下载练习文件", () => downloadProjectFile(file)));
    if (topicId === "stocks-candles") {
      actions.append(lessonProjectLink(tr("TradingAI Windows 测试包"), tradingAILearningDownload));
      actions.append(button("导出图表样例", () => downloadProjectFile([
        "Lightweight-Charts-sample.json", "application/json", JSON.stringify(candles, null, 2),
      ])));
    }
    if (task) actions.append(button("复制练习", async () => {
      try {
        await navigator.clipboard.writeText(task);
        $("libraryStatus").textContent = tr("练习已复制");
      } catch {
        $("libraryStatus").textContent = tr("无法访问剪贴板，请选中文字复制");
      }
    }));
  }
  actions.append(lessonProjectLink(tr(tool ? "查看源码" : "打开 GitHub 项目"), project.url || `https://github.com/${project.repo}`));
  card.append(detail, actions);
  if (tool && topicId === "ai-tokens") card.append(renderTokenizerPractice());
  return card;
}

function downloadProjectFile([filename, type, contents]) {
  const link = element("a");
  link.href = URL.createObjectURL(new Blob([contents], { type: type + ";charset=utf-8" }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function renderTokenizerPractice() {
  const tokenizer = new OwnNotedTokenizers.Tokenizer({
    added_tokens: [], normalizer: null, post_processor: null,
    pre_tokenizer: { type: "Whitespace" },
    decoder: { type: "WordPiece", prefix: "##", cleanup: true },
    model: { type: "WordPiece", unk_token: "[UNK]", continuing_subword_prefix: "##",
      vocab: { "[UNK]": 0, coffee: 1, bud: 2, "##get": 3, "预算": 4, "!": 5, hello: 6, world: 7 },
      max_input_chars_per_word: 100 },
  }, {});
  const panel = element("div", "", "lesson-tokenizer");
  const label = element("label", tr("用示例词表试分词"));
  const input = document.createElement("input");
  input.maxLength = 350;
  input.value = "coffee! budget 预算";
  const tokens = element("output");
  input.oninput = () => { tokens.textContent = tokenizer.tokenize(input.value).join("  ·  "); };
  input.oninput();
  label.append(input);
  panel.append(label, tokens);
  return panel;
}

function lessonImage(lesson, extraClass = "") {
  const picture = element("span", "", "lesson-image " + extraClass);
  const image = document.createElement("img");
  image.alt = lessonText(lesson.imageAlt || lesson.topic);
  if (lesson.custom && lesson.image?.startsWith("data:image/jpeg;base64,")) {
    image.src = lesson.image;
    image.className = "lesson-upload";
    picture.append(image);
  } else {
    const coverIndex = learningLessons.indexOf(lesson);
    const core = coverIndex >= 0 && coverIndex < 4;
    const columns = core ? 2 : 3;
    const tile = core ? coverIndex : coverIndex >= 4 ? coverIndex - 4 : 8;
    const frame = element("span", "", "lesson-image-frame");
    image.src = core ? learningCoverImage : learningExtraImage;
    image.style.width = 100 * columns + "%";
    image.style.left = -100 * (tile % columns) + "%";
    image.style.top = -100 * Math.floor(tile / columns) + "%";
    frame.append(image);
    picture.append(frame);
  }
  return picture;
}

function renderLearningShelf() {
  const custom = state.learningLessons || [];
  const lessons = [...learningLessons, ...custom];
  const shelf = element("details", "", "lesson-shelf");
  shelf.setAttribute("aria-label", tr("图文书架"));
  shelf.open = learningShelfOpen;
  const summary = element("summary", tr("图文书架"));
  summary.onclick = event => {
    event.preventDefault();
    learningShelfOpen = !shelf.open;
    shelf.open = learningShelfOpen;
  };
  const heading = element("div", "", "lesson-shelf-heading");
  const tools = element("div", "", "lesson-tools");
  const filter = document.createElement("select");
  filter.setAttribute("aria-label", tr("筛选学习主题"));
  filter.add(new Option(tr("全部主题"), ""));
  const topics = new Map(lessons.map(lesson => [topicKey(lesson), lessonText(lesson.topic)]));
  for (const [key, label] of topics) filter.add(new Option(label, key));
  if (!topics.has(selectedLearningTopic)) selectedLearningTopic = "";
  filter.value = selectedLearningTopic;
  filter.onchange = () => {
    selectedLearningTopic = filter.value;
    render();
  };
  tools.append(filter,
    button("新增图文课", () => showLessonEditor(null, topics.get(selectedLearningTopic)), "primary"));
  heading.append(tools);
  shelf.append(summary, heading);
  const visible = lessons.filter(lesson => !selectedLearningTopic || topicKey(lesson) === selectedLearningTopic);
  const grid = element("div", "", "lesson-grid");
  for (const lesson of visible) {
    const tile = button("", () => showLesson(lesson), "lesson-tile");
    const copy = element("span", "", "lesson-tile-copy");
    copy.append(element("span", lessonText(lesson.topic), "lesson-topic"),
      element("span", lessonText(lesson.title), "lesson-title"));
    const project = lessonProject(lesson);
    if (project) copy.append(element("span", project.name, "lesson-project-name"));
    if (lessonCard(lesson)) copy.append(element("span", tr("已加入复习"), "lesson-complete"));
    tile.append(lessonImage(lesson), copy);
    grid.append(tile);
  }
  shelf.append(grid);
  $("content").append(shelf);
}

function disposeLessonChart() {
  lessonChart?.remove();
  lessonChart = undefined;
}

libraryDialog.addEventListener("close", disposeLessonChart);

const lessonCandles = [
  { time: "2025-05-06", open: 44, high: 47, low: 42, close: 46 },
  { time: "2025-05-07", open: 46, high: 48, low: 41, close: 43 },
  { time: "2025-05-08", open: 43, high: 46, low: 40, close: 45 },
  { time: "2025-05-09", open: 45, high: 48, low: 44, close: 47 },
  { time: "2025-05-12", open: 47, high: 51, low: 46, close: 50 },
];

function candleExample(data = lessonCandles) {
  const dark = document.documentElement.classList.contains("dark-theme");
  const canvas = element("div", "", "lesson-chart");
  canvas.setAttribute("aria-label", tr("K 线图示例"));
  const wrap = element("figure", "", "lesson-chart-wrap");
  const credit = document.createElement("a");
  credit.href = "https://www.tradingview.com/";
  credit.target = "_blank";
  credit.rel = "noopener noreferrer";
  credit.textContent = "TradingView Lightweight Charts™ · © 2025 TradingView, Inc.";
  wrap.append(canvas, element("figcaption", tr("示例数据")), credit);
  return {
    wrap,
    mount() {
      lessonChart = LightweightCharts.createChart(canvas, {
        autoSize: true,
        height: 172,
        layout: {
          background: { color: dark ? "#17243a" : "#f5f7fb" },
          textColor: dark ? "#c8d4ed" : "#4e6082",
          attributionLogo: false,
        },
        grid: {
          vertLines: { color: dark ? "#273858" : "#e6ebf2" },
          horzLines: { color: dark ? "#273858" : "#e6ebf2" },
        },
        timeScale: { borderVisible: false },
      });
      const candles = lessonChart.addSeries(LightweightCharts.CandlestickSeries, {
        upColor: "#237d68", wickUpColor: "#237d68", borderUpColor: "#237d68",
        downColor: "#bf5249", wickDownColor: "#bf5249", borderDownColor: "#bf5249",
      });
      candles.setData(data);
      if (data[0]?.volume !== undefined) {
        const volume = lessonChart.addSeries(LightweightCharts.HistogramSeries, {
          priceScaleId: "", priceFormat: { type: "volume" }, color: "#778dce",
        });
        volume.priceScale().applyOptions({ scaleMargins: { top: 0.78, bottom: 0 } });
        candles.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.3 } });
        volume.setData(data.map(row => ({ time: row.time, value: row.volume })));
      }
      lessonChart.timeScale().fitContent();
    },
  };
}

function showLesson(lesson) {
  disposeLessonChart();
  const chart = lesson.id === "stocks-candles" ? candleExample() : undefined;
  const intro = element("section", "", "lesson-intro");
  intro.append(lessonImage(lesson, "lesson-hero"), element("p", lessonText(lesson.explanation)));
  if (lesson.example) {
    const label = lesson.exampleLabel ? lessonText(lesson.exampleLabel) + "  " : "";
    intro.append(element("p", label + lesson.example, "lesson-example"));
  }
  if (chart) intro.append(chart.wrap);

  const lessonTools = element("div", "", "lesson-tools");
  lessonTools.append(button("请 AI 辅导这节课", () => openLessonTutor(lesson)));
  if (lesson.id === "english-coffee") lessonTools.append(button("3D 英文咖啡馆", showCafePractice, "primary"));
  if (lesson.custom) {
    lessonTools.append(button("编辑图文课", () => showLessonEditor(lesson)),
      button("删除图文课", async () => {
        if (!confirm(tr("删除这节自建课？"))) return;
        if (await change(data => {
          data.learningLessons = data.learningLessons.filter(course => course.id !== lesson.id);
        })) libraryDialog.close();
      }));
  }
  const quiz = element("section", "", "lesson-quiz");
  quiz.append(element("h3", lessonText(lesson.question)));
  const choices = element("div", "", "lesson-choices");
  const feedback = element("p", "", "lesson-feedback");
  feedback.setAttribute("role", "status");
  const review = button("加入复习卡", () => {
    disposeLessonChart();
    showCardEditor(null, lessonCard(lesson), lessonText(lesson.question), lessonText(lesson.answer), lesson.id);
  }, "primary lesson-review");
  review.hidden = true;
  for (const [index, choice] of (lesson.choices || []).entries()) {
    const option = button(lessonText(choice), () => {
      for (const other of choices.children) other.setAttribute("aria-pressed", String(other === option));
      const accurate = index === lesson.correct;
      feedback.textContent = tr(accurate ? "答对了" : "看一下解答") + " · " + lessonText(lesson.answer);
      feedback.classList.toggle("correct", accurate);
      review.hidden = false;
    });
    option.setAttribute("aria-pressed", "false");
    choices.append(option);
  }
  if (lesson.custom && lesson.question && lesson.answer) {
    choices.append(button("显示答案", () => {
      feedback.textContent = lesson.answer;
      review.hidden = false;
    }));
  }
  quiz.append(choices, feedback, review);
  quiz.hidden = !lesson.question;
  const project = lessonProject(lesson);
  dialogContent(lessonText(lesson.title), lessonTools, intro, ...(project ? [renderLessonProject(project, lesson)] : []), quiz);
  chart?.mount();
  libraryDialog.scrollTop = 0;
}

function lessonField(form, label, value, options = {}) {
  const row = element("label", tr(label));
  const field = document.createElement(options.rows ? "textarea" : "input");
  if (options.rows) field.rows = options.rows;
  field.required = Boolean(options.required);
  field.value = value || "";
  field.maxLength = options.maxLength || 250;
  row.append(field);
  form.append(row);
  return field;
}

function showLessonEditor(existing, defaultTopic = "") {
  disposeLessonChart();
  const form = element("form", "", "lesson-editor");
  const topic = lessonField(form, "学习主题", existing?.topic || defaultTopic, {
    required: true, maxLength: 60,
  });
  const list = element("datalist", "");
  list.id = "lesson-topic-suggestions";
  const names = new Set([
    ...learningLessons.map(lesson => lessonText(lesson.topic)),
    ...(state.learningLessons || []).map(lesson => lesson.topic),
  ]);
  for (const name of names) list.append(new Option(name));
  form.append(list);
  topic.setAttribute("list", list.id);
  const title = lessonField(form, "课程名称", existing?.title, { required: true });
  const explanation = lessonField(form, "课程内容", existing?.explanation, {
    rows: 5, maxLength: 16000, required: true,
  });
  const projectUrl = lessonField(form, "GitHub 项目链接（选填）", existing?.projectUrl);
  const question = lessonField(form, "复习问题（选填）", existing?.question);
  const answer = lessonField(form, "答案（选填）", existing?.answer, { rows: 2, maxLength: 3000 });

  let cover = existing?.image || "";
  let loadingImage = false;
  const imagePreview = document.createElement("img");
  imagePreview.className = "lesson-form-preview";
  imagePreview.alt = tr("封面预览");
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/jpeg,image/png,image/webp";
  input.hidden = true;
  const choose = button("选择封面图", () => input.click());
  const remove = button("移除封面", () => { cover = ""; renderCover(); });
  const attach = element("div", "", "lesson-tools");
  attach.append(choose, remove, element("small", tr("也可以直接粘贴截图")), input);
  const save = element("button", tr("保存图文课"), "primary");
  save.type = "submit";
  form.append(attach, imagePreview, save);

  function renderCover() {
    imagePreview.hidden = !cover;
    remove.hidden = !cover;
    if (cover) imagePreview.src = cover;
    else imagePreview.removeAttribute("src");
  }
  async function attachImage(file) {
    if (!file || loadingImage) return;
    loadingImage = save.disabled = true;
    try {
      const image = await encodeNotePhoto(file, 960);
      cover = "data:image/jpeg;base64," + image.raw;
      renderCover();
      $("libraryStatus").textContent = "";
    } catch (error) {
      $("libraryStatus").textContent = error.message;
    } finally {
      loadingImage = save.disabled = false;
    }
  }
  input.onchange = () => {
    attachImage(input.files[0]);
    input.value = "";
  };
  form.onpaste = event => {
    const image = [...event.clipboardData.files].find(file => file.type.startsWith("image/"));
    if (!image) return;
    event.preventDefault();
    attachImage(image);
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const course = {
      id: existing?.id || crypto.randomUUID(), custom: true,
      topic: topic.value.trim(), title: title.value.trim(), explanation: explanation.value.trim(),
      question: question.value.trim(), answer: answer.value.trim(), image: cover,
    };
    if (!course.topic || !course.title || !course.explanation) {
      $("libraryStatus").textContent = tr("请填写主题、课程名称和内容");
      return;
    }
    if (Boolean(course.question) !== Boolean(course.answer)) {
      $("libraryStatus").textContent = tr("请同时填写复习问题和答案");
      return;
    }
    if (projectUrl.value.trim()) {
      const project = learningRepository(projectUrl.value);
      if (!project) {
        $("libraryStatus").textContent = tr("请填写 GitHub 项目主页链接");
        projectUrl.focus();
        return;
      }
      course.projectUrl = project.url;
    }
    save.disabled = true;
    const saved = await change(data => {
      data.learningLessons ||= [];
      if (existing) {
        const index = data.learningLessons.findIndex(item => item.id === existing.id);
        if (index < 0) throw Error(tr("记录已更新，请重新打开"));
        data.learningLessons[index] = course;
      } else data.learningLessons.push(course);
    });
    save.disabled = false;
    if (saved) {
      render();
      showLesson(course);
    } else $("libraryStatus").textContent = tr("保存失败，请重试");
  };
  dialogContent(existing ? "编辑图文课" : "新增图文课", form);
  renderCover();
  topic.focus();
}
