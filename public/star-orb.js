// The assistant's light: a sky of stars that gathers into a ball while listening and scatters again afterwards.
const starSky = (() => {
  const canvas = $("jarvisStars"), pen = canvas.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  const poses = { idle: [1, .12], listening: [0, .5], thinking: [.3, 1.5], speaking: [.1, .35] }; // how scattered, how fast it turns
  const colours = ["190,226,255", "96,178,255", "255,196,120", "255,255,255"];
  let stars = [], glows = [], frame = 0, last = 0, spread = 1, turn = 0, voice = 0, clock = 0, slow = 0, sharp = 2, box = null, pose = "", lively = 0, rest = 30;
  const random = Math.random;

  function glow(colour) {
    const picture = document.createElement("canvas");
    picture.width = picture.height = 32;
    const ink = picture.getContext("2d"), light = ink.createRadialGradient(16, 16, 0, 16, 16, 16);
    light.addColorStop(0, "#fff");
    light.addColorStop(.16, `rgba(${colour},.95)`);
    light.addColorStop(.4, `rgba(${colour},.22)`);
    light.addColorStop(1, `rgba(${colour},0)`);
    ink.fillStyle = light;
    ink.fillRect(0, 0, 32, 32);
    return picture;
  }
  function create() {
    glows = colours.map(glow);
    stars = Array.from({ length: 560 }, (_, index) => {
      // Evenly placed on a ball, most of them near its surface.
      const height = 1 - 2 * (index + .5) / 560, angle = index * 2.39996, depth = random() < .7 ? .92 + random() * .1 : .25 + random() * .65;
      const ring = Math.sqrt(1 - height * height), pick = random();
      return { x: Math.cos(angle) * ring * depth, y: height * depth, z: Math.sin(angle) * ring * depth,
        // A quarter stays near the middle, so there is always something to tap.
        near: index % 4 === 0, skyX: random(), skyY: random(), far: .25 + random() * .75, phase: random() * 6.283, beat: .5 + random() * 1.8,
        size: random() < .07 ? 11 + random() * 9 : 3 + random() * 5, glow: glows[pick < .42 ? 0 : pick < .72 ? 1 : pick < .86 ? 2 : 3], late: random() };
    });
  }
  function measure() {
    const dialog = jarvisDialog.getBoundingClientRect(), orb = jarvisOrb.getBoundingClientRect(), ratio = Math.min(devicePixelRatio || 1, sharp);
    const next = { width: dialog.width, height: dialog.height, x: orb.left - dialog.left + orb.width / 2, y: orb.top - dialog.top + orb.height / 2, radius: orb.width * .36, ratio };
    if (!box || box.width !== next.width || box.height !== next.height || box.ratio !== ratio) {
      canvas.width = Math.round(next.width * ratio);
      canvas.height = Math.round(next.height * ratio);
      box = next;
      return;
    }
    // The ball glides when messages make room for themselves.
    for (const key of ["x", "y", "radius"]) box[key] += (next[key] - box[key]) * (calm.matches ? 1 : .15);
  }
  function draw(seconds) {
    const state = jarvisOrb.dataset.state, [scatter, speed] = poses[state] || poses.idle;
    clock += seconds;
    const ease = calm.matches ? 1 : 1 - Math.exp(-seconds * 2.6);
    spread += (scatter - spread) * ease;
    turn += seconds * speed;
    const heard = state === "listening" ? Number(jarvisOrb.style.getPropertyValue("--voice")) || .12 + .06 * Math.sin(clock * 3)
      : state === "speaking" ? .3 + .25 * Math.sin(clock * 7) * Math.sin(clock * 2.3) : 0;
    voice += (heard - voice) * Math.min(1, seconds * 12);
    measure();
    const { width, height, x: middleX, y: middleY, radius, ratio } = box, cos = Math.cos(turn), sin = Math.sin(turn), size = radius * (1 + voice * .35);
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.globalCompositeOperation = "source-over";
    pen.globalAlpha = 1;
    pen.clearRect(0, 0, width, height);
    pen.globalCompositeOperation = "lighter";
    const core = radius * (1.5 + voice) * (1.25 - spread * .45);
    pen.globalAlpha = .1 + (1 - spread) * .16 + voice * .15;
    pen.drawImage(glows[1], middleX - core, middleY - core, core * 2, core * 2);
    for (const star of stars) {
      const depth = star.z * cos - star.x * sin, wave = 1 + voice * .12 * Math.sin(clock * 5 + star.y * 5);
      const ballX = middleX + (star.x * cos + star.z * sin) * size * wave, ballY = middleY + star.y * size * wave;
      // Stars leave and return one after another, not as one block.
      const step = Math.min(1, Math.max(0, spread * 1.5 - star.late * .5)), away = step * step * (3 - 2 * step);
      let skyX, skyY;
      if (star.near) {
        const reach = 1.05 + star.late * .55;
        skyX = middleX + (ballX - middleX) * reach + Math.sin(clock * .4 + star.phase) * 9;
        skyY = middleY + (ballY - middleY) * reach + Math.cos(clock * .33 + star.phase) * 9;
      } else {
        skyX = ((star.skyX + clock * .0035 * star.far) % 1) * (width + 40) - 20;
        skyY = star.skyY * height + Math.sin(clock * .3 + star.phase) * 5;
      }
      const lift = Math.sin(away * Math.PI) * radius * .35; // curved paths, like sparks
      const x = ballX + (skyX - ballX) * away + Math.cos(star.phase) * lift, y = ballY + (skyY - ballY) * away + Math.sin(star.phase) * lift;
      const twinkle = .5 + .5 * Math.sin(clock * star.beat + star.phase), front = .4 + (depth + 1) * .3;
      pen.globalAlpha = Math.min(1, (front + voice * .4) * (1 - away) + (.3 + twinkle * .8) * (.35 + star.far * .65) * away);
      const width2 = star.size * ((.7 + (depth + 1) * .25) * (1 - away) + (.75 + star.far * .7) * away);
      pen.drawImage(star.glow, x - width2, y - width2, width2 * 2, width2 * 2);
    }
  }
  function tick(now) {
    if (!jarvisDialog.open || document.hidden) { frame = 0; return; }
    frame = requestAnimationFrame(tick);
    // About 30 pictures a second while something happens, and fewer when the voice stays on and nobody speaks.
    if (pose !== jarvisOrb.dataset.state || Number(jarvisOrb.style.getPropertyValue("--voice")) > .1) lively = now;
    pose = jarvisOrb.dataset.state;
    const quiet = now - lively;
    if (now - last < Math.max(rest, quiet > 20000 ? 120 : quiet > 4000 ? 62 : 30)) return;
    const gap = now - last, before = performance.now();
    last = now;
    draw(Math.min(.1, gap / 1000));
    // A slow phone gets a softer sky with fewer stars instead of a slow app. The gap also shows slow graphics.
    slow = performance.now() - before > 9 || gap > rest + 75 ? slow + 1 : Math.max(0, slow - .2);
    if (slow > 8) {
      rest = Math.min(150, rest * 1.5);
      sharp = Math.max(1, sharp - .5);
      if (stars.length > 160) stars = stars.filter((_, index) => index % 3);
      slow = 0;
    }
  }
  function start() {
    if (!stars.length) create();
    box = null;
    if (calm.matches) { draw(0); return; }
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && jarvisDialog.open) start(); });
  new ResizeObserver(() => { if (calm.matches && jarvisDialog.open) draw(0); }).observe(jarvisDialog);
  return { start, changed: () => { if (calm.matches && jarvisDialog.open && box) draw(0); }, count: () => stars.length };
})();
