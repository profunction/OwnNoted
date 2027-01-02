// The mind map that can be changed by hand: tap a word, drag it elsewhere, add to it, without an end. Mind Elixir (MIT) draws it.
// The note keeps it as { t: words, c: [the ones below it] }, so nothing but plain words ever comes back out of it.
function mindTree(item, title) {
  if (item.mindMap?.t) return item.mindMap;
  const grown = item.ideas || {}, tidy = name => name.replace(/[（(].*[)）]\s*$/, "") || name;
  const below = (branches, path) => branches.map(({ name, leaves }) => ({ t: tidy(name), c: leaves.map(leaf => {
    const key = path ? `${path}\n${leaf}` : leaf;
    return { t: plainIdea(leaf), c: grown[key] ? below(grown[key], key) : [] };
  }) }));
  const root = ideaBranches(item.richBlocks || []);
  return { t: title, c: below(root.length ? root : grown["\n"] || [], "") };
}
let mindReady;
const loadMind = () => mindReady ||= Promise.all([loadExtra("mind-elixir.js"), extraBytes("mind-elixir.css").then(bytes => document.head.append(element("style", new TextDecoder().decode(bytes))))])
  .catch(error => { mindReady = null; throw error; });
async function openMindMap(place, tree, save) {
  await loadMind();
  const box = element("div", "", "mind-box"), tools = element("div", "", "mind-tools");
  place.replaceChildren(tools, box);
  let count = 0;
  // Only the first ring is open at the start, so the map fits a phone. The + on each word opens the rest.
  const give = (node, depth = 0) => ({ id: "n" + ++count, topic: node.t, expanded: depth === 0, children: (node.c || []).map(entry => give(entry, depth + 1)) });
  const take = node => ({ t: String(node.topic || "").replace(/\s+/g, " ").trim().slice(0, 300), c: (node.children || []).map(take) });
  const mind = new MindElixir({ el: box, direction: 3, editable: true, contextMenu: false, toolBar: false, keypress: true, allowUndo: true, newTopicName: tr("新的点子"), scaleMin: .2, scaleMax: 2.5,
    theme: { name: "OwnNoted", type: "light", palette: ideaMapColors, cssVar: { "--node-gap-x": "22px", "--node-gap-y": "8px", "--main-gap-x": "46px", "--main-gap-y": "12px", "--main-color": ideaInk, "--main-bgcolor": "#ffffff",
      "--color": ideaInk, "--bgcolor": "#f7f8fb", "--root-color": "#ffffff", "--root-bgcolor": ideaNavy, "--root-border-color": ideaGold, "--selected": ideaGold, "--accent-color": ideaGold, "--root-radius": "12px", "--main-radius": "10px", "--topic-padding": "5px", "--map-padding": "60px" } } });
  mind.init({ nodeData: give(tree), direction: 3 });
  let timer = 0;
  const now = () => { clearTimeout(timer); timer = 0; return save(take(mind.nodeData)); };
  mind.bus.addListener("operation", () => { clearTimeout(timer); timer = setTimeout(now, 400); });
  const chosen = () => mind.currentNode || box.querySelector(".me-root .me-tpc"), top = node => !node.nodeObj.parent;
  // The first letter replaces the words that a new idea starts with.
  const write = () => {
    const input = box.querySelector("#input-box");
    if (!input) return;
    const first = input.textContent, all = () => getSelection().selectAllChildren(input);
    input.focus();
    all();
    // While the map moves, the library takes the selection away for a moment, and typing right then would keep the old words.
    // So the first letter selects them again, unless the person has put the cursor somewhere.
    let placed = false;
    input.addEventListener("pointerdown", () => { placed = true; });
    input.addEventListener("keydown", event => { if (/^(Arrow|Home|End)/.test(event.key)) placed = true; });
    input.addEventListener("beforeinput", () => { if (!placed && input.textContent === first && getSelection().toString() !== first) all(); });
  };
  const tool = (label, work) => { const press = button(label, async () => { await work(chosen()); write(); }); press.type = "button"; tools.append(press); return press; };
  tool("＋ 下一个", node => mind.addChild(node));
  tool("＋ 旁边", node => top(node) ? mind.addChild(node) : mind.insertSibling("after", node));
  tool("改字", node => mind.beginEdit(node));
  tool("删除", node => { if (!top(node)) mind.removeNodes(mind.currentNodes?.length ? mind.currentNodes.filter(entry => !top(entry)) : [node]); });
  tool("撤销", () => mind.undo());
  tool("看全部", () => { mind.scaleFit(); });
  // A phone shows the start of the map in a size that can be read. The rest is a swipe away.
  requestAnimationFrame(() => {
    const root = box.querySelector(".me-root");
    if (!root) return;
    const reach = () => {
      const all = [...box.querySelectorAll(".me-tpc")].map(word => word.getBoundingClientRect()), left = Math.min(...all.map(word => word.left)), top = Math.min(...all.map(word => word.top));
      return { left, top, wide: Math.max(...all.map(word => word.right)) - left, high: Math.max(...all.map(word => word.bottom)) - top };
    };
    const first = reach(), to = box.getBoundingClientRect();
    mind.scale(Math.max(.6, Math.min(1, (to.width - 20) / first.wide, (to.height - 20) / first.high)));
    const now = root.getBoundingClientRect();
    mind.move(to.left + to.width / 2 - now.left - now.width / 2, to.top + 24 - now.top);
  });
  return { now: () => timer ? now() : Promise.resolve(true), tree: () => take(mind.nodeData), close: () => { clearTimeout(timer); mind.destroy?.(); } };
}
// The whole map for the paper: every word on its own line, joined to the one it belongs to.
function drawMindTree(tree) {
  const width = 760, rows = [], fits = new Map();
  let y = 30;
  const walk = (node, depth, color, parent) => {
    const x = 28 + Math.min(depth, 9) * 40, room = width - 28 - x, fit = fitIdea(node.t || "…", room - 32, depth ? 96 : 100, depth ? depth === 1 ? 30 : 26 : 38, depth < 2 ? 700 : 500);
    const high = fit.rows.length * fit.size * 1.22 + (depth ? 20 : 34), row = { node, depth, color, parent, x, y, high, wide: room, fit };
    rows.push(row);
    y += high + 12;
    (node.c || []).forEach((entry, index) => walk(entry, depth + 1, depth ? color : ideaMapColors[index % ideaMapColors.length], row));
  };
  walk(tree, 0, ideaNavy, null);
  // Each picture holds a part that a phone can draw. A line that began earlier comes in from the top.
  const drawings = [];
  for (let at = 0; at < rows.length;) {
    const start = rows[at].y - 30, part = [];
    while (at < rows.length && (!part.length || rows[at].y + rows[at].high - start < 1000)) part.push(rows[at++]);
    const last = part.at(-1), drawing = ideaDrawing(width, last.y + last.high + 30 - start, tree.t, "#fff");
    for (const row of part) if (row.parent) {
      const from = Math.max(0, row.parent.y + row.parent.high - start), x = row.parent.x + 18, middle = row.y + row.high / 2 - start;
      if (x < row.x) drawing.append(svgNode("path", { d: `M${x} ${from}V${middle}H${row.x}`, stroke: row.color, "stroke-width": 2, fill: "none" }));
    }
    for (const row of part) {
      const { depth, color, x, high, wide, fit } = row, top = row.y - start;
      drawing.append(svgNode("rect", { x, y: top, width: wide, height: high, rx: 10, fill: depth < 2 ? color : "#f7f8fb", stroke: depth ? color : ideaGold, "stroke-width": depth > 1 ? 1.2 : 2 }));
      drawing.append(ideaWords(fit, x + wide / 2, top + high / 2, depth < 2 ? "#fff" : ideaInk));
    }
    drawings.push(drawing);
  }
  return drawings;
}
