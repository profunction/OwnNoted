let selectedStudyDate = "";
const todayStudy = () => selectedStudyDate || iso();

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

function showDailyLesson(lesson, date) {
  disposeLessonChart();
  const record = state.dailyLearning?.[date]?.[lesson.id];
  const existingNote = state.items.find(note => note.id === record?.noteId);
  const subject = learningLessons.find(course => course.id === lesson.topicId);
  const chart = lesson.topicId === "stocks-candles" ? candleExample() : undefined;
  const title = lessonText(lesson.title);
  const concept = lessonText(lesson.explanation);
  const practice = lessonText(lesson.practice);
  const article = element("section", "", "daily-study-detail");
  article.append(element("p", date + " · " + lessonText(subject.topic), "lesson-topic"), element("p", concept));
  if (chart) article.append(chart.wrap);
  const project = renderLessonProject(learningProjects[lesson.topicId], lesson);
  const activity = element("section", "", "daily-study-practice");
  activity.append(element("h3", tr("动手练习")), element("p", practice));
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
    if (saved) showDailyLesson(lesson, date);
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
  dialogContent(title, article, activity, project);
  chart?.mount();
  libraryDialog.scrollTop = 0;
}

setInterval(() => {
  if (view === 8 && !selectedStudyDate && !libraryDialog.open && $("dailyStudy")?.dataset.date !== iso()) render();
}, 15000);
