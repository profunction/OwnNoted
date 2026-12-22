let lessonChart;

function lessonCard(lesson) {
  return (state.cards || []).find(card => card.lessonId === lesson.id);
}

let selectedLearningTopic = "";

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

function renderLessonProject(project) {
  const card = element("section", "", "lesson-project-card");
  const detail = element("div");
  const heading = element("h3", project.name);
  const label = project.license ? `${tr("开源练习")} · ${project.license}` : tr("GitHub 项目");
  detail.append(element("small", label), heading);
  if (project.exercise) detail.append(element("p", lessonText(project.exercise)));
  const link = lessonProjectLink(tr("打开 GitHub 项目"), project.url || `https://github.com/${project.repo}`);
  card.append(detail, link);
  return card;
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
  const shelf = element("section", "", "lesson-shelf");
  shelf.setAttribute("aria-label", tr("图文书架"));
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
    button("3D 英文咖啡馆", showCafePractice, "cafe-launch"),
    button("今日复习", () => $("learningReview").scrollIntoView({ block: "start" })),
    button("新增图文课", () => showLessonEditor(null, topics.get(selectedLearningTopic)), "primary"));
  heading.append(element("h2", tr("图文书架")), tools);
  shelf.append(heading);
  const visible = lessons.filter(lesson => !selectedLearningTopic || topicKey(lesson) === selectedLearningTopic);
  const next = visible.find(lesson => !lesson.custom && !lessonCard(lesson));
  if (next) shelf.append(button(tr("建议先学") + " · " + lessonText(next.title), () => showLesson(next), "lesson-next"));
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

function candleExample() {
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
      candles.setData(lessonCandles);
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
  if (chart) lessonTools.append(lessonProjectLink(tr("打开 TradingAI 项目"), "https://github.com/profunction/TradingAI"));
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
  dialogContent(lessonText(lesson.title), lessonTools, intro, ...(project ? [renderLessonProject(project)] : []), quiz);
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
