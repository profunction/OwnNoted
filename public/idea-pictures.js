// Two more ways to see an idea: bubbles around one thought, and a flow chart with yes and no. Both are drawn here from the note's own words.
// The same drawing is pressed on the screen and turned into the picture for the note and the PDF.
const ideaInk = "#1f2a40", ideaPen = document.createElement("canvas").getContext("2d");
function svgNode(name, values = {}, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(values)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}
const ideaFont = () => getComputedStyle(document.body).fontFamily;
// The largest letters with which the words fit the space.
function fitIdea(text, wide, high, largest, weight = 600) {
  const parts = text.match(/\p{Script=Han}[，。、？！：；）」]*|[^\p{Script=Han}\s]+\s*|\s+/gu) || [""];
  for (let size = largest; ; size -= 2) {
    ideaPen.font = `${weight} ${size}px ${ideaFont()}`;
    const width = words => ideaPen.measureText(words.trimEnd()).width, rows = [""];
    for (const part of parts) for (const piece of width(part) > wide ? Array.from(part) : [part]) {
      if (rows.at(-1) && width(rows.at(-1) + piece) > wide) rows.push("");
      rows[rows.length - 1] += piece;
    }
    const most = Math.max(1, Math.floor(high / (size * 1.22)));
    if (rows.length <= most || size <= 18) {
      if (rows.length > most) { rows.length = most; rows[most - 1] = rows[most - 1].trimEnd().slice(0, -1) + "…"; }
      return { rows: rows.map(row => row.trim()), size, weight };
    }
  }
}
function ideaWords(fit, x, y, fill) {
  const step = fit.size * 1.22, top = y - (fit.rows.length - 1) * step / 2;
  return svgNode("text", { "font-family": ideaFont(), "font-size": fit.size, "font-weight": fit.weight, fill, "text-anchor": "middle", "dominant-baseline": "central" },
    ...fit.rows.map((row, index) => svgNode("tspan", { x, y: top + index * step }, row)));
}
function ideaDrawing(width, height, name, paper) {
  const drawing = svgNode("svg", { viewBox: `0 0 ${width} ${Math.ceil(height)}`, role: "group", "aria-label": name, class: "idea-drawing" });
  drawing.append(svgNode("rect", { width, height: Math.ceil(height), rx: 22, fill: paper }));
  return drawing;
}
// Something in a drawing that can be pressed, by finger or with the keyboard.
function ideaPress(text, pressed, press, ...shapes) {
  const part = svgNode("g", { role: "button", tabindex: 0, "aria-label": text, "aria-pressed": String(pressed), class: "idea-press" }, ...shapes);
  part.onclick = press;
  part.onkeydown = event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); press(); } };
  return part;
}
function drawBubbles(title, names, { pressed = -1, press = () => {} } = {}) {
  title = title.replace(/[（(].*[)）]\s*$/, "") || title;
  const width = 760, wide = 112, high = 80, count = names.length;
  // Up to three stand above the thought and up to three below it. The others stand at its sides.
  const sides = count > 6 ? Math.ceil((count - 6) / 2) : 0, above = Math.ceil((count - Math.min(sides * 2, Math.max(0, count - 6))) / 2), below = count - above - Math.max(0, count - 6);
  const middleHigh = Math.max(120, sides * 88), line = many => many === 1 ? [380] : many === 2 ? [215, 545] : [124, 380, 636];
  const center = 28 + high * 2 + 44 + 26 + middleHigh, height = below ? center + middleHigh + 26 + 44 + high * 2 + 28 : center + middleHigh + 30;
  const spots = line(above).map((x, index) => [x, 28 + high + (above === 3 && index !== 1 ? 26 : 0)]);
  for (let at = 0; at < Math.max(0, count - 6); at++) {
    const row = Math.floor(at / 2), rows = sides;
    spots.push([at % 2 ? 124 : 636, center + (row - (rows - 1) / 2) * 176]);
  }
  if (below) line(below).forEach((x, index) => spots.push([x, height - 28 - high - (below === 3 && index !== 1 ? 26 : 0)]));
  const drawing = ideaDrawing(width, height, title, "#fff");
  for (const [x, y] of spots.slice(0, count)) drawing.append(svgNode("line", { x1: 380, y1: center, x2: x, y2: y, stroke: "#9aa5b8", "stroke-width": 2 }));
  drawing.append(svgNode("ellipse", { cx: 380, cy: center, rx: 128, ry: 98, fill: "#fff", stroke: ideaGold, "stroke-width": 2 }), svgNode("ellipse", { cx: 380, cy: center, rx: 119, ry: 89, fill: ideaNavy }), ideaWords(fitIdea(title, 180, 118, 44, 700), 380, center, "#fff"));
  names.forEach((name, index) => {
    const [x, y] = spots[index], color = ideaMapColors[index % ideaMapColors.length], on = index === pressed, label = name.replace(/[（(].*[)）]\s*$/, "") || name;
    drawing.append(ideaPress(name, on, () => press(index), svgNode("ellipse", { cx: x, cy: y, rx: wide, ry: high, fill: on ? color : "#f7f8fb", stroke: color, "stroke-width": 2.5 }),
      ideaWords(fitIdea(label, 178, 112, 29), x, y, on ? "#fff" : ideaInk)));
  });
  return drawing;
}

// The thought is on top and its parts hang below it, three beside each other, each with its own ideas below that.
function drawBranches(title, branches, { pressed = -1, press = () => {} } = {}) {
  title = title.replace(/[（(].*[)）]\s*$/, "") || title;
  const width = 760, across = Math.min(3, branches.length || 1), gap = 20, wide = across === 1 ? 420 : (width - 40 - gap * (across - 1)) / across, start = (width - across * wide - (across - 1) * gap) / 2, tall = branches.some(branch => branch.leaves.length) ? 74 : 104;
  const head = fitIdea(title, 500, 76, 40, 700), wires = svgNode("g", { stroke: "#8a96aa", "stroke-width": 2.5, fill: "none", "stroke-linejoin": "round" }), parts = [];
  const wire = d => wires.append(svgNode("path", { d })), middle = column => start + column * (wide + gap) + wide / 2;
  let y = 28 + 100, bus = 0;
  parts.push(svgNode("rect", { x: 100, y: 28, width: 560, height: 100, rx: 16, fill: ideaNavy, stroke: ideaGold, "stroke-width": 3 }), ideaWords(head, 380, 78, "#fff"));
  for (let from = 0; from < branches.length; from += across) {
    const row = branches.slice(from, from + across), line = y + 30, top = line + 26;
    // Later rows hang on a line that runs down between the first two columns.
    const trunk = from ? start + wide + gap / 2 : 380;
    wire(`M${trunk} ${from ? bus : y}V${line}`);
    wire(`M${Math.min(trunk, middle(0))} ${line}H${Math.max(trunk, middle(row.length - 1))}`);
    bus = line;
    let end = top;
    row.forEach((branch, column) => {
      const x = middle(column), left = x - wide / 2, color = ideaMapColors[(from + column) % ideaMapColors.length], name = branch.name.replace(/[（(].*[)）]\s*$/, "") || branch.name;
      wire(`M${x} ${line}V${top}`);
      const plain = !branch.leaves.length, on = from + column === pressed, solid = !plain || on;
      parts.push(ideaPress(branch.name, on, () => press(from + column), svgNode("rect", { x: left, y: top, width: wide, height: tall, rx: 12, fill: solid ? color : "#f7f8fb", stroke: color, "stroke-width": 2.5 }),
        ideaWords(fitIdea(name, wide - 24, tall - 10, 28, 700), x, top + tall / 2, solid ? "#fff" : ideaInk)));
      let down = top + tall;
      for (const leaf of branch.leaves) {
        const fit = fitIdea(leaf, wide - 26, 100, 24, 500), high = Math.max(52, fit.rows.length * fit.size * 1.22 + 22);
        wire(`M${x} ${down}V${down + 18}`);
        down += 18;
        parts.push(svgNode("rect", { x: left, y: down, width: wide, height: high, rx: 10, fill: "#f7f8fb", stroke: color, "stroke-width": 1.8 }), ideaWords(fit, x, down + high / 2, ideaInk));
        down += high;
      }
      end = Math.max(end, down);
    });
    y = end + 4;
  }
  const drawing = ideaDrawing(width, y + 24, title, "#fff");
  drawing.append(wires, ...parts);
  return drawing;
}
// first step; question; what to do on no; next step; question; what to do on no; last step; end
const ideaFlows = {
  sell: ["选两三样先做|Choose two or three|Pilih dua atau tiga", "五个人试过，都喜欢？|Did five people like it?|Lima orang suka?", "改味道、样子或分量|Change the taste, look or size|Ubah rasa, rupa atau saiz", "算成本，定价钱|Work out cost and price|Kira kos dan harga", "预订够了吗？|Enough orders?|Tempahan cukup?", "多拍一条，换地方卖|Post again, sell elsewhere|Siar lagi, jual di tempat lain", "买材料、做、包装|Buy, make and pack|Beli, buat, bungkus", "送出去，收钱|Deliver and get paid|Hantar dan terima bayaran"],
  event: ["定日期和人数|Set date and guests|Tetapkan tarikh dan tetamu", "预算够吗？|Is the budget enough?|Bajet cukup?", "减人数，或换地方|Fewer guests or another place|Kurangkan tetamu atau tukar tempat", "订地方，发邀请|Book and invite|Tempah dan jemput", "大家都回复了吗？|Has everyone replied?|Semua sudah jawab?", "一个一个再问|Ask one by one|Tanya seorang demi seorang", "买东西，分工|Shop and share the work|Beli barang, bahagi tugas", "开始，好好玩|Enjoy the day|Nikmati harinya"],
  trip: ["选地方和日期|Choose place and dates|Pilih tempat dan tarikh", "钱和假期够吗？|Enough money and leave?|Wang dan cuti cukup?", "少一天，或换近一点|A day less, or nearer|Kurang sehari, atau lebih dekat", "订交通和住宿|Book travel and stay|Tempah perjalanan dan penginapan", "证件都有效吗？|Are the papers valid?|Dokumen masih sah?", "马上去更新|Renew them now|Perbaharui segera", "排行程，收行李|Plan days and pack|Susun jadual, kemas beg", "出发|Off you go|Bertolak"],
  content: ["写一句开头|Write the first line|Tulis ayat pertama", "三秒内想看下去？|Hooked in three seconds?|Menarik dalam tiga saat?", "换一个开头|Try another opening|Cuba pembukaan lain", "拍和剪一条|Film and edit one|Rakam dan sunting satu", "自己会转发吗？|Would you share it?|Anda akan kongsi?", "剪短，留最好的部分|Cut it to the best part|Potong, simpan yang terbaik", "发出去，回留言|Post and answer|Siar dan balas komen", "看数据，拍下一条|Read the numbers, film the next|Lihat data, rakam seterusnya"],
  learn: ["定一个小目标|Set one small goal|Tetapkan satu matlamat kecil", "每天有十五分钟吗？|Fifteen minutes a day?|Ada 15 minit sehari?", "改成五分钟|Make it five minutes|Jadikan lima minit", "跟着做，练一次|Follow along and practise|Ikut dan berlatih", "不看也做得到吗？|Can you do it alone?|Boleh buat sendiri?", "放慢，再练一次|Slower, once more|Perlahan, sekali lagi", "教给别人听|Teach it to somebody|Ajar orang lain", "学下一个|Learn the next one|Belajar yang seterusnya"],
  make: ["写下材料和做法|Write materials and steps|Tulis bahan dan cara", "手上都有吗？|Is everything there?|Semua sudah ada?", "用别的代替，或去借|Replace or borrow it|Ganti atau pinjam", "做一份样品|Make one sample|Buat satu contoh", "自己愿意花钱买吗？|Would you pay for it?|Anda sanggup beli?", "改一样，再做一次|Change one thing, try again|Ubah satu perkara, cuba lagi", "算成本，拍照片|Cost it and take photos|Kira kos, ambil gambar", "放上去卖|Put it on sale|Mula jual"],
  other: ["写清楚想要什么|Write what you want|Tulis apa yang dimahukan", "一个人做得到吗？|Can you do it alone?|Boleh buat sendiri?", "找人帮忙，或做小一点|Get help or make it smaller|Minta bantuan atau kecilkan", "先试一次|Try it once|Cuba sekali", "有用吗？|Did it work?|Berkesan?", "换一个方法|Try another way|Cuba cara lain", "照这个方法做完|Finish it this way|Siapkan dengan cara ini", "记下来，做下一个|Note it, start the next|Catat, mula yang seterusnya"],
  small: ["今天先做十分钟|Ten minutes today|Sepuluh minit hari ini", "知道下一步吗？|Is the next step clear?|Langkah seterusnya jelas?", "问一个做过的人|Ask someone who has done it|Tanya yang pernah buat", "定日期，放进时间表|Put a date on it|Tetapkan tarikh", "做得比想象中难？可以继续吗？|Harder than expected: go on?|Lebih sukar: teruskan?", "分成更小的三步|Split it into three|Pecahkan kepada tiga", "做完这一部分|Finish this part|Siapkan bahagian ini", "回头看，接下一个|Look back, go to the next|Semak, ke yang seterusnya"],
};
const goodsBranch = name => /^(?:可以卖什么|What to sell|Apa untuk dijual)/i.test(name);
// The steps of a chart: { t } does something, { t, fix } asks and says what to do when the answer is no.
// They are made by themselves; the ones a person changed are kept in the note as "flows".
function ideaFlowOf(charts, at, path, flows = {}) {
  const kept = flows[charts[at].key];
  if (kept?.length) return kept;
  const goods = charts[0].branches.find(branch => goodsBranch(branch.name)), first = readIdea(path[0]);
  const guide = !at && !goods && howToFor(first);
  if (guide) return howToFlow(guide, first.language);
  const kind = !at ? goods ? "sell" : first.kind : at === 1 && goods?.leaves.includes(path[1]) ? "make" : at % 2 ? "other" : "small";
  const [begin, askOne, fixOne, middle, askTwo, fixTwo, last, end] = (ideaFlows[kind] || ideaFlows.other).map(row => row.split("|")[first.language]);
  return [{ t: begin }, { t: askOne, fix: fixOne }, { t: middle }, { t: askTwo, fix: fixTwo }, { t: last }, { t: end }];
}
function drawFlow(title, steps, language, { pressed = "", press = () => {} } = {}) {
  const width = 760, main = 268, side = 622;
  const yes = ["是", "Yes", "Ya"][language], no = ["否", "No", "Tidak"][language], navy = ideaNavy, light = "#edf1f7", white = "#fffdf8", gold = ideaGold, line = "#5b6b85";
  // A question needs something to lead to.
  const rows = steps.at(-1)?.fix === undefined ? steps : [...steps, { t: ["完成", "Done", "Selesai"][language] }];
  const plan = [["pill", title, navy, 96], ...rows.map((step, index) => step.fix !== undefined ? ["ask", step.t, white, 190, step.fix || ["再试一次", "Try again", "Cuba lagi"][language]]
    : index === rows.length - 1 ? ["pill", step.t, navy, 92] : [index === rows.length - 2 ? "box" : "slant", step.t, light, 92])];
  let y = 34;
  for (const part of plan) { part.push(y + part[3] / 2); y += part[3] + 56; }
  const drawing = ideaDrawing(width, y - 56 + 34, title, "#fff"), wires = svgNode("g", { stroke: line, "stroke-width": 2.5, fill: "none", "stroke-linejoin": "round" }), parts = [];
  const wire = d => wires.append(svgNode("path", { d }));
  const tip = (x, ty, turn) => wires.append(svgNode("path", { d: "M-9 -14L0 0L9 -14", transform: `translate(${x} ${ty}) rotate(${turn})` }));
  const tag = (text, x, ty, color) => parts.push(svgNode("rect", { x: x - 32, y: ty - 18, width: 64, height: 34, rx: 17, fill: color }), ideaWords(fitIdea(text, 52, 30, 21, 700), x, ty, "#fff"));
  plan.forEach(([shape, text, color, high, fix, at], index) => {
    if (shape !== "ask") at = fix;
    const dark = color === navy ? "#fff" : ideaInk, on = text === pressed && index > 0, half = shape === "ask" ? 178 : 168, look = { fill: color, stroke: on || shape === "ask" ? gold : color === navy ? navy : line, "stroke-width": on ? 8 : 2.5 };
    const form = shape === "ask" ? svgNode("path", { ...look, "stroke-linejoin": "round", d: `M${main - half} ${at}L${main} ${at - high / 2}L${main + half} ${at}L${main} ${at + high / 2}Z` })
      : shape === "slant" ? svgNode("path", { ...look, "stroke-linejoin": "round", d: `M${main - half + 26} ${at - high / 2}H${main + half}L${main + half - 26} ${at + high / 2}H${main - half}Z` })
        : svgNode("rect", { ...look, x: main - half, y: at - high / 2, width: half * 2, height: high, rx: shape === "pill" ? high / 2 : 8 });
    const words = shape === "ask" ? fitIdea(text, 196, 96, 28, 700) : fitIdea(text, 264, high - 18, index ? 29 : 34, 700);
    parts.push(index ? ideaPress(text, on, () => press(text), form, ideaWords(words, main, at, dark)) : svgNode("g", {}, form, ideaWords(words, main, at, dark)));
    if (index) { const top = at - high / 2; wire(`M${main} ${top - 56}V${top - 3}`); tip(main, top - 3, 0); }
    if (shape !== "ask") return;
    tag(yes, main - 42, at + high / 2 + 24, "#46654f");
    // No leads to a change, and from there back to the step before.
    // After another question the way back joins the line between the two.
    const joins = plan[index - 1][0] === "ask", back = joins ? at - high / 2 - 28 : plan[index - 1].at(-1), end = joins ? main + 4 : main + half - 8, chosen = fix === pressed;
    wire(`M${main + half} ${at}H${side - 116}`);
    tip(side - 119, at, -90);
    wire(`M${side} ${at - 62}V${back}H${end + 2}`);
    tip(end, back, 90);
    tag(no, main + half + 30, at - 26, "#7a4d42");
    parts.push(ideaPress(fix, chosen, () => press(fix), svgNode("rect", { x: side - 116, y: at - 62, width: 232, height: 124, rx: 12, fill: "#fff", stroke: chosen ? gold : line, "stroke-width": chosen ? 8 : 2, "stroke-dasharray": chosen ? "none" : "9 6" }), ideaWords(fitIdea(fix, 208, 108, 27), side, at, ideaInk)));
  });
  drawing.append(wires, ...parts);
  return drawing;
}
async function drawingPicture(drawing) {
  const copy = drawing.cloneNode(true), { width, height } = drawing.viewBox.baseVal, scale = 1.5, image = new Image();
  copy.setAttribute("width", width * scale);
  copy.setAttribute("height", height * scale);
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy));
  await image.decode();
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d");
  canvas.width = width * scale;
  canvas.height = height * scale;
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", .9);
}

// Every step in a row of its own: write over it, move it, take it out or put one in.
function flowForm(steps, save, again) {
  const form = element("div", "", "flow-form"), list = element("ol");
  steps = steps.map(step => ({ ...step }));
  const store = () => save(steps.filter(step => step.t.trim()).map(step => step.fix === undefined ? { t: step.t.trim() } : { t: step.t.trim(), fix: step.fix.trim() }));
  const field = (step, part, label) => {
    const input = element("input");
    Object.assign(input, { value: step[part], maxLength: 80, placeholder: tr(label) });
    input.setAttribute("aria-label", tr(label));
    let wait;
    const keep = () => { clearTimeout(wait); step[part] = input.value; openedValues.set(input, input.value); store(); };
    input.oninput = () => { clearTimeout(wait); wait = setTimeout(keep, 400); };
    input.onchange = keep;
    openedValues.set(input, input.value);
    return input;
  };
  const rebuild = focus => {
    list.replaceChildren(...steps.map((step, at) => {
      const row = element("li"), words = element("div", "", "flow-words"), tools = element("div", "", "flow-tools");
      words.append(field(step, "t", step.fix === undefined ? "步骤" : "问题"));
      if (step.fix !== undefined) words.append(field(step, "fix", "如果不行，就……"));
      const move = to => { steps.splice(to, 0, steps.splice(at, 1)[0]); rebuild(); store(); };
      const tool = (sign, label, work, off) => { const press = button(sign, work); press.setAttribute("aria-label", tr(label)); press.title = tr(label); press.disabled = off; return press; };
      tools.append(tool("↑", "往上移", () => move(at - 1), !at), tool("↓", "往下移", () => move(at + 1), at === steps.length - 1),
        tool("✕", "删除", () => { steps.splice(at, 1); rebuild(); store(); }, steps.length < 2));
      row.append(words, tools);
      return row;
    }));
    if (focus) list.lastElementChild.querySelector("input").focus();
  };
  const add = step => { if (steps.length >= 30) return; steps.push(step); rebuild(true); };
  const foot = element("div", "", "feature-links");
  foot.append(button("＋ 加一步", () => add({ t: "" })), button("＋ 加一个问题", () => add({ t: "", fix: "" })), button("重新自动做", again));
  rebuild();
  form.append(list, foot);
  return form;
}
