// Bar charts drawn with Chart.js, always with the numbers in a table below.
const chartCopy = { drawn: [] };
function chartColours() {
  const dark = document.documentElement.classList.contains("dark-theme");
  return dark ? { bar: "#338ced", text: "#9c9c9c", grid: "#33373f" } : { bar: "#257de0", text: "#666666", grid: "#e6e8ec" };
}
const chartNumber = value => new Intl.NumberFormat(appLocale(), { maximumFractionDigits: 2 }).format(value);
function chartPanel(title, rows, unit = "", sideways = false) {
  const panel = element("section", "", "chart-panel"), colours = chartColours();
  panel.append(element("h3", title));
  const box = element("div", "", "chart-box"), canvas = document.createElement("canvas");
  if (sideways) box.style.height = `${rows.length * 34 + 44}px`;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", title);
  box.append(canvas);
  const details = element("details", "", "chart-table"), table = element("table");
  for (const row of rows) {
    const line = table.insertRow();
    line.append(element("th", row.full || row.label), element("td", `${chartNumber(row.value)} ${unit}`.trim()));
  }
  details.append(element("summary", tr("看数字")), table);
  panel.append(box, details);
  requestAnimationFrame(() => {
    if (!canvas.isConnected) return;
    const value = { beginAtZero: true, grid: { color: colours.grid }, border: { display: false },
      ticks: { color: colours.text, precision: 0, maxTicksLimit: 5, callback: chartNumber } };
    const name = { grid: { display: false }, border: { color: colours.grid }, ticks: { color: colours.text, maxRotation: 0, autoSkip: !sideways,
      callback(index) { const text = String(this.getLabelForValue(index)); return text.length > 9 ? text.slice(0, 8) + "…" : text; } } };
    chartCopy.drawn.push(new Chart(canvas, {
      type: "bar",
      data: { labels: rows.map(row => row.label), datasets: [{ data: rows.map(row => row.value), backgroundColor: colours.bar,
        maxBarThickness: 24, borderRadius: 4, categoryPercentage: .8 }] },
      options: { indexAxis: sideways ? "y" : "x", maintainAspectRatio: false, animation: false,
        interaction: { mode: "index", axis: sideways ? "y" : "x", intersect: false },
        scales: sideways ? { x: value, y: name } : { x: name, y: value },
        plugins: { legend: { display: false }, tooltip: { displayColors: false, callbacks: {
          title: ([point]) => rows[point.dataIndex].full || rows[point.dataIndex].label,
          label: point => `${chartNumber(rows[point.dataIndex].value)} ${unit}`.trim() } } } },
    }));
  });
  return panel;
}
async function showCharts(title, build) {
  dialogContent(title, element("p", tr("正在准备图表…")));
  try { await loadExtra("chart.js"); }
  catch (error) { backupStatus(error.message); return; }
  if (!libraryDialog.open) return;
  chartCopy.drawn.splice(0).forEach(chart => chart.destroy());
  dialogContent(title, ...build());
}

function openCharts() {
  showCharts("统计图表", () => {
    const days = Array.from({ length: 14 }, (_, index) => addDays(iso(), index - 13));
    const byDay = count => days.map(date => ({ label: String(Number(date.slice(8))), value: count(date),
      full: new Intl.DateTimeFormat(appLocale(), { month: "short", day: "numeric", weekday: "short" }).format(dayStart(date)) }));
    const tally = values => { const found = new Map(); for (const value of values) found.set(value, (found.get(value) || 0) + 1); return found; };
    const done = tally(state.items.map(item => item.done).filter(Boolean)), focus = tally((state.history || []).map(round => round.date));
    const panels = [];
    const add = (title, rows, unit, sideways, empty) => panels.push(rows.some(row => row.value) ? chartPanel(tr(title), rows, tr(unit), sideways)
      : Object.assign(element("section", "", "chart-panel"), { innerHTML: `<h3>${tr(title)}</h3><p>${tr(empty)}</p>` }));
    add("近 14 天完成的事", byDay(date => done.get(date) || 0), "件", false, "完成待办后，这里会出现图表。");
    add("近 14 天专注时间", byDay(date => (focus.get(date) || 0) * 25), "分钟", false, "用专注时钟后，这里会出现图表。");
    const month = Array.from({ length: 30 }, (_, index) => addDays(iso(), -index));
    add("近 30 天的习惯", (state.habits || []).map(habit => ({ label: habit.name, value: month.filter(date => habit.days?.[date]).length })),
      "天", true, "在「当天目标」加习惯并打勾后，这里会出现图表。");
    return panels;
  });
}

// Any table in a note that has numbers can become a chart.
const cellText = cell => {
  const content = cell?.content ?? cell;
  return (Array.isArray(content) ? content.map(part => part.text ?? cellText(part)).join("") : typeof content === "string" ? content : "").trim();
};
function cellNumber(text) {
  const plain = text.replace(/[,\s，]/g, "").replace(/^\((.*)\)$/, "-$1");
  const found = /^[^\d-]{0,4}(-?\d+(?:\.\d+)?)[^\d]{0,3}$/.exec(plain);
  return found ? Number(found[1]) : NaN;
}
function noteTables(item) {
  const found = [], visit = blocks => {
    for (const block of blocks || []) {
      if (block.type === "table") found.push((block.content?.rows || []).map(row => row.cells.map(cellText)));
      visit(block.children);
    }
  };
  visit(item.richBlocks);
  const lines = (item.body || "").split("\n").filter(line => /^\s*\|.*\|\s*$/.test(line) && !/^[\s|:-]+$/.test(line));
  if (!item.richBlocks && lines.length > 1) found.push(lines.map(line => line.trim().slice(1, -1).split("|").map(text => text.trim())));
  return found;
}
function numberColumns([header = [], ...rows]) {
  return header.map((name, index) => {
    if (!index) return null;
    const values = rows.map(row => ({ label: row[0], value: cellNumber(row[index] || "") })).filter(row => row.label && Number.isFinite(row.value));
    return values.length > 1 ? { name: name || String(index + 1), rows: values.slice(0, 40) } : null;
  }).filter(Boolean);
}
function openNoteCharts() {
  const item = notebookItem(notebookSelection);
  if (!item) return;
  const columns = noteTables(item).flatMap(numberColumns);
  if (!columns.length) {
    dialogContent("表格变图表", element("p", tr("这篇笔记还没有可以画的表格。表格第一栏放名称，其他栏放数字，至少填两行，再按一次。")));
    return;
  }
  showCharts("表格变图表", () => columns.slice(0, 6).map(column => chartPanel(column.name, column.rows, "", true)));
}
$("noteChart").onclick = openNoteCharts;
