// Fills a table in a note one row at a time, with a full-width field for every column.
const tableBlocks = blocks => blocks.flatMap(block => [...(block.type === "table" && block.content?.rows?.length > 1 ? [block] : []), ...tableBlocks(block.children || [])]);
const fillText = cell => {
  const inline = content => typeof content === "string" ? content : (content || []).map(part => part.text ?? inline(part.content)).join("");
  return inline(cell?.content ?? cell);
};
function writeCell(row, index, text) {
  const cell = row.cells[index], content = text ? [{ type: "text", text, styles: {} }] : [];
  row.cells[index] = cell && !Array.isArray(cell) && typeof cell === "object" ? { ...cell, content } : content;
}
// "预算, 实际, 差额": the third is worked out from the first two.
function fillDifference(head, row) {
  const at = head.findIndex(name => /^(?:差额|Difference|Beza)$/i.test(name.trim()));
  if (at < 2) return -1;
  const [planned, actual] = [at - 2, at - 1].map(index => fillText(row.cells[index]).replace(/[^\d.-]/g, ""));
  if (!planned || !actual || isNaN(planned) || isNaN(actual)) return -1;
  writeCell(row, at, String(Math.round((planned - actual) * 100) / 100));
  return at;
}
async function openTableFill(opened = "0:1") {
  const id = notebookSelection, old = [...libraryDialog.querySelectorAll(".fill-row textarea, .fill-row button")];
  // The table that is about to be replaced takes no more words, because they would be lost.
  for (const field of old) field.disabled = true;
  const settled = await settleNotebook();
  for (const field of old) field.disabled = false;
  if (!settled) return;
  const item = notebookItem(id);
  if (!item?.richBlocks) return;
  const blocks = structuredClone(item.richBlocks), parts = [];
  const save = () => {
    const [title = "", ...body] = blockText(blocks);
    queueNotebookSave(id, { title: title.trim().slice(0, 250) || "无标题", body: body.join("\n"), richBlocks: structuredClone(blocks) });
  };
  tableBlocks(blocks).forEach((table, number) => {
    const { rows } = table.content, head = rows[0].cells.map(fillText);
    rows.slice(1).forEach((row, index) => {
      const key = `${number}:${index + 1}`, box = element("details", "", "fill-row"), summary = element("summary"), fields = element("div", "", "fill-fields");
      box.name = "fill-row";
      box.open = key === opened;
      const describe = () => {
        const texts = row.cells.map(fillText);
        summary.replaceChildren(element("b", texts[0].trim() || `${tr("第几行")} ${index + 1}`),
          element("small", texts.slice(1).map((text, at) => text.trim() && `${head[at + 1]} ${text}`).filter(Boolean).join(" · ") || tr("还没有填")));
      };
      const inputs = head.map((name, at) => {
        const label = element("label", name.trim() || `${at + 1}`), input = document.createElement("textarea");
        input.rows = 1;
        input.value = fillText(row.cells[at]);
        input.oninput = () => {
          writeCell(row, at, input.value);
          const sum = fillDifference(head, row);
          if (sum >= 0 && sum !== at) inputs[sum].value = fillText(row.cells[sum]);
          describe();
          save();
        };
        label.append(input);
        fields.append(label);
        return input;
      });
      const actions = element("div", "", "feature-links"), next = rows[index + 2];
      if (next) actions.append(button("下一行", () => { const boxes = [...libraryDialog.querySelectorAll(".fill-row")], at = boxes.indexOf(box); boxes[at + 1].open = true; boxes[at + 1].scrollIntoView({ block: "center" }); boxes[at + 1].querySelectorAll("textarea")[1]?.focus(); }, "primary"));
      actions.append(button("删除这一行", () => {
        if (row.cells.some(cell => fillText(cell).trim()) && !confirm(tr("删除这一行？"))) return;
        rows.splice(index + 1, 1);
        save();
        openTableFill(`${number}:${Math.min(index + 1, rows.length - 1)}`);
      }, "danger"));
      if (rows.length < 3) actions.lastChild.hidden = true;
      describe();
      box.append(summary, fields, actions);
      parts.push(box);
    });
    parts.push(button("＋ 加一行", () => {
      rows.push({ cells: rows[0].cells.map(cell => cell && !Array.isArray(cell) && typeof cell === "object" ? { ...structuredClone(rows.at(-1).cells[0]), content: [] } : []) });
      save();
      openTableFill(`${number}:${rows.length - 1}`);
    }));
  });
  dialogContent("填表格", element("p", tr("点一行，在大格子里填。会自动保存。")), ...parts);
  libraryDialog.querySelector(".fill-row[open]")?.scrollIntoView({ block: "nearest" });
}
$("noteFill").onclick = () => openTableFill();
// The note behind the window shows what was filled in.
libraryDialog.addEventListener("close", () => {
  if (view !== 1 || !libraryDialog.querySelector(".fill-row")) return;
  notebookBlockKey = null;
  renderNotes();
});
