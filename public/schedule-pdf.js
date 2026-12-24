// PDF.js runs in a worker. The offline HTML embeds the same modules as inert text.
async function pdfScheduleLines(file) {
  const urls = [];
  const moduleUrl = name => {
    const source = $(`${name}-inline`).textContent;
    if (!source) return new URL(`vendor/${name}.mjs`, document.baseURI).href;
    const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    urls.push(url);
    return url;
  };
  let port, task, workerFailed = false;
  try {
    const pdfjs = await import(moduleUrl("pdfjs"));
    const data = await file.arrayBuffer();
    port = new Worker(moduleUrl("pdfjs-worker"), { type: "module" });
    const failed = new Promise((_, reject) => {
      port.addEventListener("error", () => {
        workerFailed = true;
        reject(new Error("workerFailed"));
      }, { once: true });
    });
    const worker = pdfjs.PDFWorker.create({ port });
    task = pdfjs.getDocument({ data, worker, isEvalSupported: false, useWasm: false });
    const pdf = await Promise.race([task.promise, failed]);
    if (pdf.numPages > 30) throw new Error("tooLarge");
    const lines = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const text = await page.getTextContent();
      lines.push(...timetableTextLines(text.items));
      page.cleanup();
    }
    return lines;
  } finally {
    try { if (!workerFailed) await task?.destroy(); }
    finally {
      port?.terminate();
      urls.forEach(url => URL.revokeObjectURL(url));
    }
  }
}

function timetableTextLines(items) {
  const parts = items.filter(item => item.str?.trim() && item.transform)
    .sort((a, b) => b.transform[5] - a.transform[5]);
  const lines = [];
  let row;
  for (const item of parts) {
    const y = item.transform[5];
    if (!row || row.y - y > 3) {
      row = { y, parts: [] };
      lines.push(row);
    }
    row.parts.push(item);
  }
  return lines.map(line => {
    let end = null;
    return line.parts.sort((a, b) => a.transform[4] - b.transform[4]).map(item => {
      const x = item.transform[4];
      const gap = end === null ? 0 : x - end;
      end = x + item.width;
      const fontSize = Math.max(Math.abs(item.transform[3]), 8);
      return (gap > fontSize * 1.3 ? "\t" : gap > fontSize * .13 ? " " : "") + item.str;
    }).join("").trim();
  });
}

const pdfClock = String.raw`(\d{1,2})(?:\s*[:：]\s*(\d{2}))?\s*(am|pm)?`;
const pdfTimeRange = new RegExp(`^${pdfClock}\\s*(?:[-–—−~～]|至)\\s*${pdfClock}(?=\\s|[|｜]|$)`, "i");
function pdfClockMinutes(hour, minute, suffix) {
  const h = Number(hour), m = Number(minute || 0);
  if (m > 59 || h > 24 || (h === 24 && m)) return NaN;
  if (!suffix) return h * 60 + m;
  if (h < 1 || h > 12) return NaN;
  return (h % 12 + (suffix.toLowerCase() === "pm" ? 12 : 0)) * 60 + m;
}

function timetablePdfRows(lines, date) {
  const rows = [];
  let sectionDate = "", otherDateRows = 0, invalidRows = 0;
  for (const raw of lines) {
    let line = raw.trim().replace(/\u00a0/g, " ");
    // Common headings and optional date on each timetable row. Numeric slash dates use day/month/year.
    const dated = line.match(/^(?:(?:日期|date|tarikh)\s*[:：]?\s*)?(?:(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})日?|(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}))(?=$|\s|[|｜])/i);
    if (dated) {
      const [, year, month, dayNumber, dayFirst, monthFirst, yearLast] = dated;
      sectionDate = `${year || yearLast}-${pad(month || monthFirst)}-${pad(dayNumber || dayFirst)}`;
      line = line.slice(dated[0].length).replace(/^[\s|｜]+/, "");
    }
    const range = line.match(pdfTimeRange);
    if (!range) continue;
    if (sectionDate && sectionDate !== date) {
      otherDateRows++;
      continue;
    }
    const start = pdfClockMinutes(range[1], range[2], range[3]);
    const end = pdfClockMinutes(range[4], range[5], range[6]);
    const [title, ...remarks] = line.slice(range[0].length).replace(/^[\s|｜]+/, "")
      .split(/\s*[|｜]\s*|\t+| {2,}/).map(cell => cell.trim());
    if (!title || !(start < end)) {
      invalidRows++;
      continue;
    }
    rows.push({ start: hhmm(start), end: hhmm(end), title, body: remarks.filter(Boolean).join(" ") });
  }
  return { rows, otherDateRows, invalidRows };
}

const schedulePdfDialog = $("schedulePdfDialog");
const schedulePdfFile = $("schedulePdfFile");
const schedulePdfRows = $("schedulePdfRows");
const schedulePdfStatus = $("schedulePdfStatus");
const schedulePdfSave = $("saveSchedulePdf");
let schedulePdfDate, pdfReadAttempt = 0, schedulePdfSaving = false;

$("importSchedulePdf").onclick = () => {
  schedulePdfDate = day.value;
  const date = $("schedulePdfDate");
  date.dateTime = schedulePdfDate;
  date.textContent = new Intl.DateTimeFormat(appLocale(), { dateStyle: "long" }).format(dayStart(schedulePdfDate));
  schedulePdfFile.value = "";
  schedulePdfStatus.textContent = "";
  showSchedulePdfRows([]);
  schedulePdfDialog.showModal();
};
$("cancelSchedulePdf").onclick = () => schedulePdfDialog.close();
schedulePdfDialog.oncancel = event => { if (schedulePdfSaving) event.preventDefault(); };
schedulePdfDialog.onclose = () => { pdfReadAttempt++; };

function showSchedulePdfRows(rows) {
  $("schedulePdfPreview").hidden = !rows.length;
  schedulePdfSave.disabled = !rows.length;
  schedulePdfRows.replaceChildren(...rows.map((values, index) => {
    const row = document.createElement("tr");
    const field = (cell, name, label, value, type = "text") => {
      const control = document.createElement("input");
      control.type = type;
      control.dataset.field = name;
      control.setAttribute("aria-label", `${tr(label)} ${index + 1}`);
      control.value = value;
      cell.append(control);
      return control;
    };
    const checked = field(row.insertCell(), "included", "导入", "", "checkbox");
    checked.checked = true;
    const time = row.insertCell();
    field(time, "start", "开始时间", values.start).placeholder = "HH:MM";
    field(time, "end", "结束时间", values.end).placeholder = "HH:MM";
    field(row.insertCell(), "title", "活动", values.title).maxLength = 240;
    field(row.insertCell(), "body", "备注", values.body).maxLength = 4000;
    checked.onchange = () => {
      row.querySelectorAll('input[type="text"]').forEach(input => { input.disabled = !checked.checked; });
      row.classList.remove("has-conflict");
      schedulePdfSave.disabled = !schedulePdfRows.querySelector("input:checked");
    };
    return row;
  }));
}

schedulePdfFile.onchange = async () => {
  const attempt = ++pdfReadAttempt;
  const file = schedulePdfFile.files[0];
  showSchedulePdfRows([]);
  schedulePdfStatus.textContent = "";
  if (!file) return;
  try {
    if (file.size > 20 * 1024 * 1024) throw new Error("tooLarge");
    schedulePdfStatus.textContent = tr("正在读取 PDF…");
    const lines = await pdfScheduleLines(file);
    if (attempt !== pdfReadAttempt || !schedulePdfDialog.open) return;
    const { rows, otherDateRows, invalidRows } = timetablePdfRows(lines, schedulePdfDate);
    if (rows.length > 200) throw new Error("tooManyRows");
    showSchedulePdfRows(rows);
    const messages = [tr(rows.length ? "检查时间和活动，再导入选中的行。" : !lines.length
      ? "PDF 没有可读取的文字。请先用 OCR 转成可选中文字的 PDF。"
      : "未找到当天可导入的安排。请检查日期和时间格式。")];
    if (otherDateRows) messages.push(tr("其他日期的安排已略过。"));
    if (invalidRows) messages.push(tr("缺少活动或时段有误的行已略过。"));
    schedulePdfStatus.textContent = messages.join(" ");
  } catch (error) {
    if (attempt !== pdfReadAttempt || !schedulePdfDialog.open) return;
    schedulePdfStatus.textContent = tr(error.message === "tooLarge" ? "请选择不超过 30 页、20 MB 的 PDF。"
      : error.message === "tooManyRows" ? "单次最多导入 200 条，请先拆分 PDF。"
      : "无法读取 PDF。请选择未加密、可以打开的 PDF 文件。");
  }
};

function editedPdfTime(value) {
  const text = value.trim();
  return /^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(text) ? mins(text) : NaN;
}

$("schedulePdfForm").onsubmit = async event => {
  event.preventDefault();
  if (schedulePdfSaving || !state) return;
  const date = schedulePdfDate;
  const items = [];
  let firstProblem;
  for (const row of schedulePdfRows.rows) {
    row.classList.remove("has-conflict");
    if (!row.querySelector("input:checked")) continue;
    const read = key => row.querySelector(`[data-field="${key}"]`).value.trim();
    const start = editedPdfTime(read("start")), end = editedPdfTime(read("end"));
    const title = read("title");
    const duration = end - start;
    const overlaps = items.some(item => mins(item.time) < end && start < mins(item.time) + item.duration);
    if (!title || !(start < end) || overlaps || clash(start, date, null, duration)) {
      row.classList.add("has-conflict");
      firstProblem ||= row;
      continue;
    }
    items.push({ id: crypto.randomUUID(), kind: 2, date, time: hhmm(start), duration,
      title, body: read("body"), created: Date.now(), color: 0 });
  }
  if (firstProblem) {
    schedulePdfStatus.textContent = tr("请修正标出的行，或取消勾选。时间须为 HH:MM，且不能和其他安排重叠。");
    firstProblem.scrollIntoView({ block: "nearest" });
    firstProblem.querySelector('[data-field="start"]').focus({ preventScroll: true });
    return;
  }
  if (!items.length) return;
  schedulePdfSaving = true;
  schedulePdfSave.disabled = schedulePdfFile.disabled = $("cancelSchedulePdf").disabled = true;
  $("schedulePdfPreview").inert = true;
  schedulePdfStatus.textContent = tr("正在保存…");
  const saved = await change(data => data.items.unshift(...items));
  schedulePdfSaving = false;
  schedulePdfSave.disabled = schedulePdfFile.disabled = $("cancelSchedulePdf").disabled = false;
  $("schedulePdfPreview").inert = false;
  if (!saved) {
    schedulePdfStatus.textContent = tr("未保存，请重试");
    return;
  }
  schedulePdfDialog.close();
  const result = $("schedulePdfResult");
  result.dataset.date = date;
  result.textContent = copyForLanguage(`已导入 ${items.length} 条安排`, `${items.length} events imported`, `${items.length} acara diimport`);
  result.hidden = false;
};
