// Words from pictures, Word files, and flow charts for notes.
function chooseFile(accept, action, camera = false) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = accept;
  if (camera) input.capture = "environment";
  input.hidden = true;
  input.onchange = () => { const file = input.files[0]; input.remove(); if (file) action(file); };
  document.body.append(input);
  input.click();
}
function addToNote(id, text) {
  const item = notebookItem(id);
  if (!item || !text.trim()) return;
  if (item.richBlocks) {
    const blocks = [...item.richBlocks, ...noteParagraphs(text)], [title = "", ...body] = blockText(blocks);
    queueNotebookSave(id, { title: title.trim().slice(0, 250) || "无标题", body: body.join("\n"), richBlocks: blocks });
    notebookBlockKey = undefined;
  } else queueNotebookSave(id, { title: item.title || text.split("\n")[0].slice(0, 250), body: [item.body, item.title ? text : text.split("\n").slice(1).join("\n")].filter(Boolean).join("\n") });
  notebookBody.blur();
  renderNotes();
}

// Tesseract reads the picture on this device.
const tidyScan = text => text.replace(/(?<=[\p{Script=Han}，。、；：？！（）「」])[ \t]+(?=[\p{Script=Han}，。、；：？！（）「」])/gu, "").replace(/\n{3,}/g, "\n\n").trim();
async function readPictureWords(file, progress) {
  const photo = await encodeNotePhoto(file, 2400);
  await loadExtra("tesseract.js");
  // One script for the worker, because a page opened from a file cannot give it a second one.
  const code = await Promise.all([extraBytes("tesseract-core.js"), extraBytes("tesseract-worker.js")]);
  const url = URL.createObjectURL(new Blob([code[0], "\nself.TesseractCore = TesseractCore;\n", code[1]], { type: "text/javascript" }));
  const [chinese, english] = await Promise.all([extraBytes("chi_sim.packed"), extraBytes("eng.packed")]);
  let worker;
  try {
    worker = await Tesseract.createWorker([{ code: "chi_sim", data: new Uint8Array(chinese) }, { code: "eng", data: new Uint8Array(english) }], 1, {
      workerPath: url, corePath: "included.js", workerBlobURL: false, cacheMethod: "none",
      logger: note => { if (note.status === "recognizing text") progress(Math.round(note.progress * 100)); },
    });
    return tidyScan((await worker.recognize("data:image/jpeg;base64," + photo.raw)).data.text);
  } finally {
    await worker?.terminate();
    URL.revokeObjectURL(url);
  }
}
function scanIntoNote() {
  $("notebookActions").open = false;
  const id = notebookSelection;
  chooseFile("image/jpeg,image/png,image/webp", async file => {
    const status = element("p", tr("正在看图片里的字…"), "workspace-status"), text = document.createElement("textarea");
    status.setAttribute("role", "status");
    text.className = "scan-text";
    text.hidden = true;
    text.setAttribute("aria-label", tr("图片里的字"));
    const save = button("放进笔记", () => { libraryDialog.close(); addToNote(id, text.value); }, "primary");
    save.hidden = true;
    dialogContent("图片转文字", status, text, save);
    try {
      text.value = await readPictureWords(file, percent => { status.textContent = `${tr("正在看图片里的字…")} ${percent}%`; });
      text.hidden = save.hidden = !text.value;
      status.textContent = tr(text.value ? "请先检查有没有认错的字。" : "没有找到文字。请用光线好、拍得正的照片再试。");
    } catch (error) {
      console.error(error);
      status.textContent = tr("图片无法读取");
    }
  });
}
$("noteScan").onclick = scanIntoNote;

// Word files.
async function exportWord() {
  $("notebookActions").open = false;
  if (!(await flushNotebook())) return;
  const item = notebookItem(notebookSelection);
  if (!item) return;
  $("notebookStatus").textContent = tr("正在做 Word 文件…");
  try {
    await loadExtra("docx.js");
    const { Document, HeadingLevel, ImageRun, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType, LevelFormat } = docx;
    const font = { ascii: "Calibri", hAnsi: "Calibri", eastAsia: "Microsoft YaHei" };
    const runs = content => typeof content === "string" ? [new TextRun({ text: content, font })]
      : (content || []).flatMap(part => part.content ? runs(part.content) : [new TextRun({ text: part.text || "", font, bold: part.styles?.bold, italics: part.styles?.italic,
        strike: part.styles?.strike, underline: part.styles?.underline ? {} : undefined })]);
    const picture = async (raw, type) => {
      const bitmap = await createImageBitmap(new Blob([raw], { type: "image/" + type })), scale = Math.min(1, 560 / bitmap.width, 760 / bitmap.height);
      return new Paragraph({ children: [new ImageRun({ type: type === "png" ? "png" : "jpg", data: raw,
        transformation: { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) } })] });
    };
    const bytes = base64 => Uint8Array.from(atob(base64), letter => letter.charCodeAt(0));
    let list = 0, last = "";
    const convert = async (blocks, level = 0) => {
      const out = [];
      for (const block of blocks) {
        if (block.type === "numberedListItem" && last !== block.type && !level) list++;
        if (!level) last = block.type;
        if (block.type === "table") {
          const width = Math.max(1, ...block.content.rows.map(row => row.cells.length));
          out.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, columnWidths: Array(width).fill(Math.floor(9000 / width)), rows: block.content.rows.map(row => new TableRow({
            children: row.cells.map(cell => new TableCell({ width: { size: 100 / width, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: runs(cell?.content ?? cell) })] })) })) }), new Paragraph(""));
        } else if (block.type === "image") {
          const [, type, data] = /^data:image\/(png|jpe?g);base64,(.+)$/s.exec(block.props?.url || "") || [];
          if (data) out.push(await picture(bytes(data), type === "png" ? "png" : "jpeg"));
        } else out.push(new Paragraph({
          children: [...(block.type === "checkListItem" ? [new TextRun({ text: block.props?.checked ? "☑ " : "☐ ", font: "Segoe UI Symbol" })] : []), ...runs(block.content)],
          ...(block.type === "heading" && { heading: [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][(block.props?.level || 1) - 1] || HeadingLevel.HEADING_3 }),
          ...(block.type === "bulletListItem" && { bullet: { level: Math.min(level, 8) } }),
          ...(block.type === "numberedListItem" && { numbering: { reference: "steps", level: Math.min(level, 2), instance: list } }),
        }));
        if (block.children?.length) out.push(...await convert(block.children, level + 1));
      }
      return out;
    };
    const [, ...rest] = item.richBlocks || [];
    const content = item.richBlocks ? await convert(rest) : await convert(noteParagraphs(item.body || ""));
    for (const raw of Object.values(await readPhotos(item.photos || []))) if (raw) content.push(await picture(bytes(raw), "jpeg"));
    const file = new Document({ creator: "OwnNoted", title: item.title,
      numbering: { config: [{ reference: "steps", levels: [0, 1, 2].map(level => ({ level, format: LevelFormat.DECIMAL, text: `%${level + 1}.`, alignment: "left",
        style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } } })) }] },
      sections: [{ children: [new Paragraph({ heading: HeadingLevel.TITLE, children: runs(item.title || tr("无标题")) }), ...content] }] });
    downloadFile(await Packer.toBlob(file), `${(item.title || "OwnNoted").replace(/[\\/:*?"<>|\n]/g, " ").trim().slice(0, 60)}.docx`);
    $("notebookStatus").textContent = tr("已保存");
  } catch (error) {
    console.error(error);
    $("notebookStatus").textContent = tr("无法做成 Word 文件");
  }
}
$("noteWord").onclick = exportWord;

// PDF files. The device itself makes them, so words stay words: they can be searched and copied, in every language it can show.
// A tall picture is cut into pieces that fit a page, at the emptiest line near the end of each piece.
async function printPicture(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const { naturalWidth: width, naturalHeight: height } = image, most = Math.floor(width * 1.36), pieces = [];
  if (height <= most) { image.alt = ""; return [image]; }
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d", { willReadFrequently: true });
  for (let top = 0; top < height;) {
    let end = Math.min(height, top + most);
    if (end < height) {
      const from = top + Math.floor(most * 0.62), rows = end - from;
      canvas.width = width;
      canvas.height = rows;
      pen.drawImage(image, 0, -from);
      const pixels = pen.getImageData(0, 0, width, rows).data;
      let best = Infinity;
      for (let row = rows - 1; row >= 0; row -= 2) {
        let ink = 0;
        for (let at = row * width * 4, last = at + width * 4; at < last; at += 16) if (pixels[at] + pixels[at + 1] + pixels[at + 2] < 640) ink++;
        if (ink < best) { best = ink; end = from + row; }
      }
    }
    canvas.width = width;
    canvas.height = end - top;
    pen.drawImage(image, 0, -top);
    const piece = new Image();
    piece.alt = "";
    piece.src = canvas.toDataURL("image/jpeg", .92);
    await piece.decode();
    pieces.push(piece);
    top = end;
  }
  return pieces;
}
function printWords(content) {
  if (typeof content === "string") return [content];
  return (content || []).flatMap(part => {
    if (part.content) return printWords(part.content);
    let words = document.createTextNode(part.text || "");
    for (const [style, tag] of [["bold", "b"], ["italic", "i"], ["underline", "u"], ["strike", "s"], ["code", "code"]]) if (part.styles?.[style]) {
      const around = document.createElement(tag);
      around.append(words);
      words = around;
    }
    return [words];
  });
}
async function printBlocks(page, blocks, level = 0) {
  let number = 0;
  for (const block of blocks) {
    number = block.type === "numberedListItem" ? number + 1 : 0;
    if (block.type === "table") {
      const table = document.createElement("table");
      (block.content?.rows || []).forEach((row, index) => {
        const line = document.createElement("tr");
        for (const cell of row.cells) {
          const box = document.createElement(index < (block.content.headerRows || 0) ? "th" : "td");
          box.append(...printWords(cell?.content ?? cell).filter(part => part !== ""));
          line.append(box);
        }
        table.append(line);
      });
      page.append(table);
    } else if (block.type === "image") {
      if (/^data:image\//.test(block.props?.url || "")) page.append(...await printPicture(block.props.url));
    } else {
      const line = document.createElement(block.type === "heading" ? `h${Math.min(3, (block.props?.level || 1))}` : "p");
      const mark = { checkListItem: block.props?.checked ? "☑ " : "☐ ", bulletListItem: "• ", numberedListItem: `${number}. ` }[block.type] || "";
      line.append(mark, ...printWords(block.content));
      if (level || mark) line.style.paddingLeft = `${level * 6}mm`;
      if (block.props?.backgroundColor && block.props.backgroundColor !== "default") line.className = "print-tint";
      page.append(line);
    }
    if (block.children?.length) await printBlocks(page, block.children, level + 1);
  }
}
const pdfName = title => (title || "OwnNoted").replace(/[\\/:*?"<>|\s]+/g, " ").trim().slice(0, 60) || "OwnNoted";
async function exportPdf(title, fill, status) {
  status.textContent = tr("正在做 PDF…");
  document.getElementById("printPage")?.remove();
  const page = element("div", ""), before = document.title;
  page.id = "printPage";
  try {
    page.append(element("h1", title || tr("无标题")));
    await fill(page);
    document.body.append(page);
    document.body.classList.add("printing");
    // The name of the page is the name that the system offers for the file.
    document.title = pdfName(title);
    if (window.ownNotedPrint) {
      status.textContent = tr("在打开的画面选「保存为 PDF」。");
      await window.ownNotedPrint(pdfName(title));
    } else if (location.protocol === "ownnoted:") {
      const response = await fetch("/api/pdf", { method: "POST" });
      if (!response.ok) throw Error("Not made");
      downloadFile(await response.blob(), pdfName(title) + ".pdf");
      status.textContent = tr("已保存");
    } else {
      status.textContent = tr("在打开的画面选「保存为 PDF」。");
      window.print();
    }
  } catch (error) {
    console.error(error);
    status.textContent = tr("无法做成 PDF，请再试一次。");
  } finally {
    document.title = before;
    // Android reads the page while its own screen is open, so there it stays until the next one is made.
    if (!window.ownNotedPrint) { document.body.classList.remove("printing"); page.remove(); }
  }
}
$("notePdf").onclick = async () => {
  $("notebookActions").open = false;
  if (!(await flushNotebook())) return;
  const item = notebookItem(notebookSelection);
  if (!item) return;
  await exportPdf(item.title, async page => {
    const [, ...rest] = item.richBlocks || [];
    await printBlocks(page, item.richBlocks ? rest : noteParagraphs(item.body || ""));
    for (const raw of Object.values(await readPhotos(item.photos || []))) if (raw) page.append(...await printPicture("data:image/jpeg;base64," + raw));
  }, $("notebookStatus"));
};

// Turns the HTML that Mammoth makes from a Word file into note blocks.
function htmlBlocks(html) {
  const page = new DOMParser().parseFromString(html, "text/html"), words = node => node.textContent.replace(/\s+/g, " ").trim(), blocks = [];
  const visit = node => {
    const name = node.nodeName;
    if (/^H[1-6]$/.test(name)) blocks.push({ type: "heading", props: { level: Math.min(3, Number(name[1])) }, content: words(node) });
    else if (name === "UL" || name === "OL") {
      for (const entry of node.children) {
        const own = entry.cloneNode(true);
        own.querySelectorAll("ul,ol").forEach(inner => inner.remove());
        if (words(own)) blocks.push({ type: name === "UL" ? "bulletListItem" : "numberedListItem", content: words(own) });
        entry.querySelectorAll(":scope > ul, :scope > ol").forEach(visit);
      }
    } else if (name === "TABLE") {
      const rows = [...node.rows].map(row => [...row.cells].map(words)), width = Math.max(...rows.map(row => row.length));
      if (width > 0) blocks.push({ type: "table", content: { type: "tableContent", headerRows: 1,
        rows: rows.map(row => ({ cells: Array.from({ length: width }, (_, index) => row[index] || "") })) } });
    } else if (words(node)) blocks.push({ type: "paragraph", content: words(node) });
  };
  [...page.body.children].forEach(visit);
  return blocks;
}
async function importDocument(file, status) {
  status.textContent = tr("正在读取文件…");
  try {
    if (file.size > 30e6) throw Error("Too large");
    const name = file.name.replace(/\.[^.]+$/, "").slice(0, 250) || tr("无标题");
    let blocks;
    if (/\.docx$/i.test(file.name)) {
      await loadExtra("mammoth.js");
      const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }, { convertImage: mammoth.images.imgElement(async () => ({ src: "" })) });
      blocks = htmlBlocks(result.value);
    } else if (/\.pdf$/i.test(file.name)) blocks = noteParagraphs((await pdfScheduleLines(file)).map(line => Array.isArray(line) ? line.map(part => part.text ?? part).join(" ") : line.text ?? String(line)).join("\n"));
    else blocks = noteParagraphs((await file.text()).replace(/\r\n?/g, "\n"));
    if (!blocks.some(block => block.type === "table" || block.content?.trim())) throw Error("Empty");
    const all = [{ type: "heading", props: { level: 1 }, content: name }, ...blocks];
    if (!(await createTemplateNote(name, blockText(all).slice(1).join("\n"), all))) throw Error("Not saved");
    workspaceSettings.close();
  } catch (error) {
    console.error(error);
    status.textContent = tr("无法读取这个文件。请选 Word（.docx）、PDF 或文字文件；扫描的 PDF 要用「图片转文字」。");
  }
}

// A flow chart drawn by Mermaid. Each line is a step; "A -> B" joins two steps.
function flowSource(text) {
  if (/^\s*(graph|flowchart|sequenceDiagram|gantt|pie|mindmap|timeline|classDiagram|stateDiagram|journey|erDiagram)\b/.test(text)) return text;
  const names = new Map(), lines = [];
  const step = words => {
    const name = words.trim().replace(/^(?:[-*•☐☑]|\d+[.、)])\s*/, "").slice(0, 60);
    if (!names.has(name)) {
      names.set(name, "s" + names.size);
      const safe = name.replace(/["#<>&;`]/g, letter => `#${letter.charCodeAt(0)};`), [open, close] = /[?？]$/.test(name) ? ["{", "}"] : ["(", ")"];
      lines.push(`${names.get(name)}${open}"${safe}"${close}`);
    }
    return names.get(name);
  };
  let previous;
  for (const line of text.split("\n").filter(line => line.trim()).slice(0, 60)) {
    const parts = line.split(/\s*(?:->|→|=>)\s*/).filter(Boolean).map(step);
    if (parts.length > 1) { for (let index = 1; index < parts.length; index++) lines.push(`${parts[index - 1]} --> ${parts[index]}`); previous = undefined; }
    else if (parts.length) { if (previous) lines.push(`${previous} --> ${parts[0]}`); previous = parts[0]; }
  }
  return "flowchart TD\n" + lines.join("\n");
}
let flowRun = 0;
async function openFlowChart() {
  const id = notebookSelection, item = notebookItem(id);
  if (!item) return;
  const text = document.createElement("textarea"), picture = element("div", "", "flow-picture"), status = element("p", "", "workspace-status");
  text.className = "scan-text";
  text.value = item.flow || (item.body || "").split("\n").filter(line => line.trim()).slice(0, 12).join("\n") || tr("收到订单\n有库存吗？ -> 发货\n有库存吗？ -> 联系客户\n收到订单 -> 有库存吗？");
  text.setAttribute("aria-label", tr("流程图的步骤"));
  status.setAttribute("role", "status");
  let drawing;
  const draw = async () => {
    const run = ++flowRun;
    try {
      const { svg } = await mermaid.render("flow" + run, flowSource(text.value));
      if (run !== flowRun) return;
      drawing = svg;
      picture.innerHTML = svg;
      status.textContent = "";
    } catch {
      document.getElementById("dflow" + run)?.remove();
      if (run === flowRun) status.textContent = tr("这一行还画不出来，请检查写法。");
    }
  };
  let wait;
  text.oninput = () => { clearTimeout(wait); wait = setTimeout(draw, 500); };
  const actions = element("div", "", "feature-links");
  actions.append(button("把图放进笔记", async () => {
    if (!drawing) return;
    try {
      const shape = picture.querySelector("svg"), box = shape.viewBox.baseVal, image = new Image(), scale = Math.min(2, 1900 / Math.max(box.width, box.height));
      const copy = shape.cloneNode(true);
      copy.setAttribute("width", box.width);
      copy.setAttribute("height", box.height);
      image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy));
      await image.decode();
      const canvas = document.createElement("canvas"), pen = canvas.getContext("2d");
      canvas.width = Math.ceil(box.width * scale) + 40;
      canvas.height = Math.ceil(box.height * scale) + 40;
      pen.fillStyle = "#fff";
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.drawImage(image, 20, 20, box.width * scale, box.height * scale);
      if ((notebookItem(id).photos || []).length >= 6) { status.textContent = tr("每条最多 6 张图片"); return; }
      queueNotebookSave(id, { title: item.title || "无标题", flow: text.value }, [{ id: crypto.randomUUID(), raw: canvas.toDataURL("image/jpeg", .9).split(",")[1] }]);
      libraryDialog.close();
    } catch (error) { console.error(error); status.textContent = tr("图片无法读取"); }
  }, "primary"));
  dialogContent("流程图", element("p", tr("一行一个步骤，会照顺序连起来。要分支就写「甲 -> 乙」，问句会变成菱形。")), text, status, picture, actions);
  try {
    await loadExtra("mermaid.js");
    mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "neutral", htmlLabels: false, flowchart: { htmlLabels: false }, suppressErrorRendering: true });
    await draw();
  } catch (error) { status.textContent = error.message; }
}
$("noteFlow").onclick = openFlowChart;
