function buildCafeScene(host) {
  const T = OwnNotedThree;
  const scene = new T.Scene();
  scene.background = new T.Color("#e3cfb7");
  scene.fog = new T.Fog("#e3cfb7", 12, 30);

  function material(color, roughness = 0.72, extra = {}) {
    return new T.MeshStandardMaterial({ color, roughness, ...extra });
  }

  const cream = material("#e6d2ae");
  const stone = material("#ecdcc7", 0.52);
  const wood = material("#916144");
  const oak = material("#ba825a");
  const sage = material("#3f6556");
  const white = material("#f7eee0", 0.23);
  const dark = material("#262825", 0.4);
  const steel = material("#899993", 0.4, { metalness: 0.6 });
  const screen = new T.MeshBasicMaterial({ color: "#a5e2b4" });
  const bulb = material("#ffe6b6", 0.3, { emissive: "#f7b963", emissiveIntensity: 0.55 });

  function add(shape, finish, x, y, z, parent = scene) {
    const mesh = new T.Mesh(shape, finish);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const box = (w, h, d, finish, x, y, z, parent) => add(new T.BoxGeometry(w, h, d), finish, x, y, z, parent);
  const cylinder = (top, bottom, h, finish, x, y, z, parent) =>
    add(new T.CylinderGeometry(top, bottom, h, 40), finish, x, y, z, parent);

  box(14, 0.12, 12, wood, 0, -0.08, -0.7);
  for (let i = -6; i <= 6; i++) box(0.85, 0.015, 11, i % 2 ? oak : wood, i * 0.88, 0.0, -0.5);
  box(13, 5.3, 0.22, cream, 0, 2.6, -3.25);
  box(0.22, 5.3, 8, cream, -6.45, 2.6, -1);
  box(6.8, 0.1, 1.25, stone, 0, 1.22, -2.45);
  box(6.6, 1.18, 1.0, sage, 0, 0.6, -2.48);

  box(6.4, 1.17, 1.37, sage, 0, 0.58, 0);
  for (let i = -17; i <= 17; i++) box(0.105, 0.96, 0.064, i % 4 === 0 ? wood : oak, i * 0.18, 0.6, 0.705);
  box(6.59, 0.14, 1.58, stone, 0, 1.23, 0);
  box(6.45, 0.09, 1.44, dark, 0, 0.10, 0.04);

  // The poster and the latte art are local canvas textures.
  function texture(width, height, paint) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext("2d"));
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  const menu = texture(640, 480, ctx => {
    ctx.fillStyle = "#1d382e";
    ctx.fillRect(0, 0, 640, 480);
    ctx.strokeStyle = "#a8aa84";
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 604, 444);
    ctx.fillStyle = "#f1dfba";
    ctx.textAlign = "center";
    ctx.font = "bold 73px serif";
    ctx.fillText("OWNNOTED CAFÉ", 320, 122);
    ctx.font = "26px sans-serif";
    ctx.fillText("COFFEE   ·   TEA", 320, 178);
    ctx.textAlign = "left";
    ctx.font = "30px sans-serif";
    ctx.fillText("LATTE", 90, 266);
    ctx.fillText("AMERICANO", 90, 325);
    ctx.fillText("TEA", 90, 385);
    ctx.textAlign = "right";
    ctx.fillText("4.50", 550, 266);
    ctx.fillText("3.50", 550, 325);
    ctx.fillText("3.00", 550, 385);
  });
  box(2.34, 1.76, 0.075, wood, -0.35, 3.16, -3.06);
  add(new T.PlaneGeometry(2.21, 1.62), new T.MeshBasicMaterial({ map: menu }), -0.35, 3.16, -3.015);

  const daylight = new T.MeshBasicMaterial({ color: "#f5dfb9" });
  box(2.18, 2.14, 0.06, daylight, 2.62, 2.91, -3.03);
  for (const x of [1.53, 2.62, 3.71]) box(0.075, 2.22, 0.09, wood, x, 2.91, -2.98);
  for (const y of [1.82, 2.58, 3.99]) box(2.29, 0.073, 0.09, wood, 2.62, y, -2.94);
  box(2.45, 0.11, 0.32, oak, 2.62, 1.80, -2.9);

  box(1.39, 0.65, 0.66, steel, -2.04, 1.59, -2.34);
  box(1.49, 0.24, 0.72, dark, -2.04, 1.86, -2.29);
  box(0.72, 0.40, 0.04, dark, -2.04, 1.54, -1.99);
  for (const x of [-2.26,-1.84]) {
    cylinder(0.107, 0.107, 0.07, steel, x, 1.68, -1.95);
    cylinder(0.073, 0.062, 0.17, white, x, 1.37, -1.88);
  }
  box(1.09, 0.07, 0.33, steel, -2.03, 1.28, -1.98);
  box(1.07, 0.075, 0.35, oak, -2.99, 2.69, -2.92);
  for (const [i, color] of ["#cfb478", "#9e6d53", "#b0bc86", "#8f9671"].entries()) {
    cylinder(0.095, 0.095, 0.31, material(color), -3.31 + i * 0.24, 2.88, -2.82);
    cylinder(0.10, 0.10, 0.06, wood, -3.31 + i * 0.24, 3.05, -2.82);
  }

  for (const x of [-2.05, 2.3]) {
    cylinder(0.018, 0.018, 1.7, dark, x, 4.23, -0.73);
    add(new T.SphereGeometry(0.24, 28, 16), bulb, x, 3.36, -0.73);
    const lamp = new T.PointLight("#ffd5a1", 12, 5);
    lamp.position.set(x, 3.26, -0.73);
    scene.add(lamp);
  }

  const plant = new T.Group();
  plant.position.set(2.85, 1.26, -2.11);
  scene.add(plant);
  cylinder(0.28, 0.20, 0.32, material("#ad6e54"), 0, 0.16, 0, plant);
  cylinder(0.245, 0.245, 0.025, dark, 0, 0.31, 0, plant);
  const leaf = material("#447656");
  for (let i = 0; i < 11; i++) {
    const angle = i * 2.4;
    const y = 0.44 + i * 0.065;
    const sprig = add(new T.SphereGeometry(1, 16, 10), leaf,
      Math.cos(angle) * 0.20, y, Math.sin(angle) * 0.22, plant);
    sprig.scale.set(0.13, 0.29, 0.05);
    sprig.rotation.set(Math.sin(angle) * 0.62, angle, Math.cos(angle) * 0.61);
  }

  const tray = cylinder(0.7, 0.69, 0.07, wood, 0, 1.33, 0.18);
  tray.scale.z = 0.82;
  const tableCup = new T.Group();
  const takeoutCup = new T.Group();
  for (const cup of [tableCup, takeoutCup]) {
    cup.position.set(0, 1.37, 0.18);
    scene.add(cup);
  }
  cylinder(0.40, 0.37, 0.065, white, 0, 0.035, 0, tableCup);
  const profile = [[0,0.06],[0.19,0.06],[0.25,0.13],[0.28,0.43],[0.27,0.46],[0.247,0.446],[0.22,0.15],[0.15,0.10],[0,0.10]];
  add(new T.LatheGeometry(profile.map(([r,y]) => new T.Vector2(r,y)), 48), white, 0, 0, 0, tableCup);
  add(new T.TorusGeometry(0.118, 0.034, 12, 30), white, 0.278, 0.276, 0.0, tableCup);
  const latte = texture(256, 256, ctx => {
    const gradient = ctx.createRadialGradient(119, 117, 12, 128, 128, 130);
    gradient.addColorStop(0, "#cf995b");
    gradient.addColorStop(0.81, "#b97944");
    gradient.addColorStop(1, "#8e4c2c");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#f6e2bd";
    ctx.fillStyle = "#f0d8ae";
    ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      const y = 65 + i * 19;
      ctx.beginPath();
      ctx.ellipse(128, y, 51 - 4 * i, 17 - i, 0, 0, Math.PI * 2);
      if (i === 0) ctx.fill();
      else ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(121, 54);
    ctx.quadraticCurveTo(139, 111, 127, 164);
    ctx.stroke();
  });
  const coffee = add(new T.CircleGeometry(0.246, 48), material("#ffffff", 0.62, { map: latte }), 0, 0.417, 0, tableCup);
  coffee.rotation.x = -Math.PI / 2;

  cylinder(0.226, 0.157, 0.60, cream, 0, 0.31, 0, takeoutCup);
  cylinder(0.208, 0.181, 0.215, sage, 0, 0.32, 0, takeoutCup);
  cylinder(0.246, 0.24, 0.07, white, 0, 0.622, 0, takeoutCup);
  cylinder(0.209, 0.223, 0.034, white, 0, 0.671, 0, takeoutCup);
  takeoutCup.visible = false;

  const reader = new T.Group();
  reader.position.set(1.38, 1.35, 0.32);
  reader.rotation.set(-0.28, 0.22, 0);
  scene.add(reader);
  box(0.39, 0.15, 0.61, dark, 0, 0.02, 0, reader);
  box(0.28, 0.01, 0.24, screen, 0, 0.101, -0.12, reader);
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    box(0.053, 0.016, 0.046, steel, (col-1)*0.08, 0.105, 0.035+0.070*row, reader);
  }
  const bankCard = new T.Group();
  bankCard.position.set(1.38, 1.69, 0.30);
  bankCard.rotation.y = 0.45;
  scene.add(bankCard);
  box(0.49, 0.025, 0.31, material("#647ec4", 0.45), 0, 0, 0, bankCard);
  box(0.09, 0.005, 0.10, material("#e2be6b"), -0.12, 0.016, 0.022, bankCard);
  bankCard.visible = false;

  scene.add(new T.HemisphereLight("#fff2dd", "#607467", 2.0));
  const sun = new T.DirectionalLight("#ffe1b7", 2.5);
  sun.position.set(4.8, 7.0, 4.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 22 });
  sun.shadow.normalBias = 0.035;
  scene.add(sun);

  const camera = new T.PerspectiveCamera(38, 1, 0.1, 40);
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
  } catch (error) {
    releaseScene();
    throw error;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.replaceChildren(renderer.domElement);
  host.dataset.renderer = "3d";

  function releaseScene() {
    const materials = new Set();
    const usedTextures = new Set();
    scene.traverse(object => {
      object.geometry?.dispose();
      if (object.material) materials.add(object.material);
      object.shadow?.map?.dispose();
    });
    for (const finish of materials) {
      if (finish.map) usedTextures.add(finish.map);
      finish.dispose();
    }
    usedTextures.forEach(map => map.dispose());
  }

  let angle = 0.30, targetAngle = 0.30;
  let distance = 9.2, targetDistance = distance;
  let frame, drag, tapStart;
  const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  function redraw() {
    if (frame === undefined) frame = requestAnimationFrame(render);
  }
  function rotate(amount) {
    targetAngle = Math.max(-0.60, Math.min(0.60, targetAngle + amount));
    redraw();
  }
  const canvas = renderer.domElement;
  canvas.onpointerdown = event => {
    if (event.button !== 0) return;
    drag = { x: event.clientX, id: event.pointerId };
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove = event => {
    if (!drag || event.pointerId !== drag.id) return;
    rotate((drag.x - event.clientX) * 0.004);
    drag.x = event.clientX;
  };
  canvas.onlostpointercapture = () => { drag = undefined; };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return;
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.fov = camera.aspect < 1.45 ? 48 : 38;
    camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    redraw();
  }
  function render(time) {
    frame = undefined;
    const easing = motion ? 0.13 : 1;
    const settle = (value, target) => Math.abs(value - target) < 0.004
      ? target : value + (target - value) * easing;
    angle = settle(angle, targetAngle);
    distance = settle(distance, targetDistance);
    camera.position.set(Math.sin(angle) * distance, 3.9 - (9.2 - distance) * 0.37, Math.cos(angle) * distance);
    camera.lookAt(0, 1.63, -0.65);
    const tapping = motion && bankCard.visible && tapStart !== undefined;
    const tap = tapping ? Math.max(0, Math.min(1, (time - tapStart) / 450)) : 1;
    if (bankCard.visible) bankCard.position.y = 1.72 - 0.22 * (1 - (1 - tap) ** 2);
    renderer.render(scene, camera);
    if (angle !== targetAngle || distance !== targetDistance || tap < 1) redraw();
  }
  resize();
  return {
    rotate,
    setRound(number) {
      targetDistance = number < 0 ? 9.2 : 6.6;
      tableCup.visible = number < 0 || number === 1;
      takeoutCup.visible = number >= 2;
      if (number >= 3 && !bankCard.visible) tapStart = performance.now();
      bankCard.visible = number >= 3;
      redraw();
    },
    dispose() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      observer.disconnect();
      releaseScene();
      renderer.dispose();
      canvas.remove();
    },
  };
}
