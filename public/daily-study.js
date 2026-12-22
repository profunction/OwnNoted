let selectedStudyDate = "";
const todayStudy = () => selectedStudyDate || iso();
const volumeLessonCandles = [
  { time: "2025-05-06", open: 100.5, high: 102, low: 100, close: 101.5, volume: 1000000 },
  { time: "2025-05-07", open: 101.5, high: 102, low: 100, close: 100.5, volume: 3000000 },
];

function renderDailyStudy() {
  const date = todayStudy();
  const lessons = lessonsForDate(date);
  const record = state.dailyLearning?.[date] || {};
  const completed = lessons.filter(lesson => record[lesson.id]?.done).length;
  const schedule = element("section", "", "daily-study");
  schedule.id = "dailyStudy";
  schedule.dataset.date = date;
  const header = element("div", "", "daily-study-heading");
  const title = element("div");
  const count = copyForLanguage(`已学 ${completed} / 5`, `Completed ${completed} / 5`, `Selesai ${completed} / 5`);
  title.append(element("h2", tr("每日 5 个专业知识")), element("span", count, "daily-study-count"));
  const controls = element("div", "", "lesson-tools");
  const dateInput = document.createElement("input");
  dateInput.type = "date";
  dateInput.id = "studyDate";
  dateInput.value = date;
  dateInput.setAttribute("aria-label", tr("学习日期"));
  dateInput.onchange = () => { selectedStudyDate = dateInput.value; render(); };
  const step = offset => {
    const next = dayStart(date);
    next.setDate(next.getDate() + offset);
    selectedStudyDate = iso(next);
    render();
  };
  const previous = button("‹", () => step(-1));
  previous.setAttribute("aria-label", tr("上一天"));
  const next = button("›", () => step(1));
  next.setAttribute("aria-label", tr("下一天"));
  controls.append(previous, dateInput, next, button("今天", () => { selectedStudyDate = ""; render(); }),
    button("今日复习", () => $("learningReview").scrollIntoView({ block: "start" })));
  controls.append(button("3D 英文咖啡馆", showCafePractice, "cafe-launch"));
  header.append(title, controls);
  const list = element("div", "", "daily-study-list");
  for (const lesson of lessons) {
    const template = learningLessons.find(course => course.id === lesson.topicId);
    const card = button("", () => showDailyLesson(lesson, date), "daily-study-card");
    card.dataset.lessonId = lesson.id;
    const meta = element("span", lessonText(template.topic) + " · " + learningProjects[lesson.topicId].name, "lesson-topic");
    card.append(meta, element("strong", lessonText(lesson.title)),
      element("span", lessonText(lesson.explanation), "daily-study-summary"));
    if (record[lesson.id]?.done) card.append(element("small", tr("已完成"), "lesson-complete"));
    list.append(card);
  }
  schedule.append(header, list);
  $("content").append(schedule);
}

function showDailyLesson(lesson, date, startAt = 0) {
  disposeLessonChart();
  const record = state.dailyLearning?.[date]?.[lesson.id];
  const existingNote = state.items.find(note => note.id === record?.noteId);
  const subject = learningLessons.find(course => course.id === lesson.topicId);
  const candles = lesson.id === "daily-stocks-candles-1" ? volumeLessonCandles : undefined;
  const chart = candles ? candleExample(candles) : undefined;
  const title = lessonText(lesson.title);
  const concept = lessonText(lesson.explanation);
  const exampleText = lessonText(lesson.example);
  const practice = lessonText(lesson.practice);
  const article = element("section", "", "daily-study-detail");
  article.append(element("p", date + " · " + lessonText(subject.topic), "lesson-topic"));
  const example = element("section", "", "daily-study-step");
  example.append(element("p", exampleText, "lesson-example"));
  if (chart) example.append(chart.wrap);
  const exercise = element("section", "", "daily-study-step");
  exercise.append(element("p", practice), button("请 AI 辅导这节课", () => openLessonTutor(lesson)),
    renderLessonProject(learningProjects[lesson.topicId], lesson, candles));
  const activity = element("section", "", "daily-study-practice");
  activity.append(element("p", tr("用自己的话写下结果，或记下一个下次要复习的问题。")));
  const tools = element("div", "", "lesson-tools");
  const fieldLabel = element("label", tr("学习笔记（选填）"));
  const field = document.createElement("textarea");
  field.rows = 3;
  field.maxLength = 12000;
  fieldLabel.append(field);
  if (existingNote) tools.append(button("打开学习笔记", () => goToNote(existingNote.id)));
  else activity.append(fieldLabel);
  const done = button(record?.done ? "保存学习记录" : "完成这节课", async () => {
    const comment = field.value.trim();
    done.disabled = true;
    const saved = await change(data => {
      const log = (data.dailyLearning ||= {});
      const today = (log[date] ||= {});
      const current = (today[lesson.id] ||= {});
      current.done = true;
      if (comment && !data.items.some(note => note.id === current.noteId)) {
        current.noteId = crypto.randomUUID();
        data.items.unshift({ id: current.noteId, kind: 0, title, created: Date.now(), folder: "",
          body: [date, concept, practice, comment].join("\n\n") });
      }
    });
    done.disabled = false;
    if (saved) showDailyLesson(lesson, date, 3);
    else $("libraryStatus").textContent = tr("保存失败，请重试");
  }, "primary");
  tools.append(done, button("加入复习卡", () => {
    disposeLessonChart();
    showCardEditor(existingNote, lessonCard(lesson), title, concept, lesson.id);
  }), button("安排学习时间", () => {
    libraryDialog.close();
    view = 0;
    goDay(dayStart(date));
    edit(null, 2);
    $("date").value = date;
    $("title").value = title;
  }));
  activity.append(tools);
  if (record?.done) activity.append(element("small", tr("学习记录已保存"), "lesson-complete"));

  const stages = [
    ["理解概念", element("p", concept)],
    ["看一个示例", example],
    ["动手练习", exercise],
    ["记录与完成", activity],
  ];
  let activeStep = startAt;
  const progress = element("div", "", "lesson-steps");
  progress.setAttribute("role", "group");
  progress.setAttribute("aria-label", tr("分步教程"));
  const stepButtons = stages.map(([label], index) => {
    const control = button("", () => selectStep(index, true));
    const number = element("span", index + 1, "lesson-step-number");
    number.setAttribute("aria-hidden", "true");
    control.append(number, element("span", tr(label)));
    return control;
  });
  progress.append(...stepButtons);
  const stage = element("section", "", "daily-step-panel");
  const heading = element("h3");
  heading.tabIndex = -1;
  const previous = button("上一步", () => selectStep(activeStep - 1, true));
  const next = button("下一步", () => selectStep(activeStep + 1, true), "primary");
  const navigation = element("div", "", "lesson-tools lesson-step-actions");
  navigation.append(previous, next);

  function selectStep(index, focus) {
    activeStep = index;
    disposeLessonChart();
    for (const [i, control] of stepButtons.entries()) {
      if (i === index) control.setAttribute("aria-current", "step");
      else control.removeAttribute("aria-current");
    }
    const [label, content] = stages[index];
    heading.textContent = tr(label);
    stage.replaceChildren(heading, content);
    previous.disabled = index === 0;
    next.hidden = index === stages.length - 1;
    libraryDialog.scrollTop = 0;
    if (index === 1) chart?.mount();
    if (focus) heading.focus({preventScroll: true});
  }

  article.append(progress, stage, navigation);
  dialogContent(title, article);
  selectStep(activeStep, startAt > 0);
}

setInterval(() => {
  if (view === 8 && !selectedStudyDate && !libraryDialog.open && $("dailyStudy")?.dataset.date !== iso()) render();
}, 15000);
