function openDrawing() {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 520;
  canvas.className = "drawing-sheet";
  canvas.setAttribute("aria-label", tr("手绘白板"));
  const context = canvas.getContext("2d");
  context.lineCap = "round";
  context.lineJoin = "round";
  const strokes = structuredClone(state.drawing || []);
  let current;
  let pointerId;

  function redraw() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const stroke of [...strokes, ...(current ? [current] : [])]) {
      const [start, ...rest] = stroke.points;
      context.strokeStyle = stroke.color;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(...start);
      for (const point of rest) context.lineTo(...point);
      if (!rest.length) context.lineTo(start[0] + 0.1, start[1]);
      context.stroke();
    }
  }

  function coordinate(event) {
    const rect = canvas.getBoundingClientRect();
    return [Math.round((event.clientX - rect.left) / rect.width * canvas.width),
      Math.round((event.clientY - rect.top) / rect.height * canvas.height)];
  }

  const color = document.createElement("input");
  color.type = "color";
  color.value = "#415cc2";
  color.setAttribute("aria-label", tr("画笔颜色"));
  canvas.onpointerdown = event => {
    if (event.button !== 0 || pointerId !== undefined) return;
    pointerId = event.pointerId;
    current = { color: color.value, points: [coordinate(event)] };
    canvas.setPointerCapture(pointerId);
    redraw();
  };
  canvas.onpointermove = event => {
    if (pointerId !== event.pointerId || !current) return;
    current.points.push(coordinate(event));
    redraw();
  };
  canvas.onlostpointercapture = event => {
    if (pointerId !== event.pointerId || !current) return;
    strokes.push(current);
    current = undefined;
    pointerId = undefined;
    redraw();
  };
  const tools = element("div", "", "feature-links");
  tools.append(color, button("撤销一笔", () => { strokes.pop(); redraw(); }),
    button("保存", async () => {
      if (await change(data => { data.drawing = strokes; })) libraryDialog.close();
    }, "primary"));
  dialogContent("手绘白板", tools, canvas);
  redraw();
}
