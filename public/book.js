// A leaf is one viewport of a note. At its ends, continue in the filtered list.
const paper = $("paperViewport");
const paperContent = $("paperContent");
const direction = $("turnDirection");
const bookTurn = $("bookTurn");
let bookNotes = [];
let bookIndex = -1;
let turnAnimation;
// On a touch screen a note is one long page that scrolls with the screen. Pages that turn under a finger get in the way of tables.
const flowing = matchMedia("(max-width: 680px), (pointer: coarse)");

try {
  if (localStorage.getItem("OwnNoted.turnDirection") === "vertical") direction.value = "vertical";
} catch {}

function updateDirection() {
  const vertical = direction.value === "vertical";
  $("bookPrev").textContent = vertical ? "↑" : "←";
  $("bookNext").textContent = vertical ? "↓" : "→";
  paper.style.touchAction = vertical || flowing.matches ? "auto" : "pan-y pinch-zoom";
}
direction.onchange = () => {
  try { localStorage.setItem("OwnNoted.turnDirection", direction.value); } catch {}
  updateDirection();
  lastWheel = -Infinity;
};
updateDirection();

function updateBook(id, items) {
  if (bookNotes[bookIndex] !== id) paper.scrollTop = 0;
  bookNotes = items.map(item => item.id);
  bookIndex = bookNotes.indexOf(id);
  fitPaper();
}

// Complete the last page with blank lines, so a reverse turn lands on the same line.
function fitPaper() {
  const height = paper.clientHeight;
  if (!height) return;
  if (flowing.matches) { paper.style.setProperty("--paper-tail", "0px"); updateBookCounter(); return; }
  const tail = (height - paperContent.offsetHeight % height) % height;
  paper.style.setProperty("--paper-tail", tail + "px");
  updateBookCounter();
}

function updateBookCounter() {
  if (!paper.clientHeight || bookIndex < 0) return;
  const count = flowing.matches ? 1 : Math.ceil(paper.scrollHeight / paper.clientHeight);
  const end = flowing.matches || paper.scrollTop + paper.clientHeight >= paper.scrollHeight - 1;
  const page = end ? count : Math.floor(paper.scrollTop / paper.clientHeight) + 1;
  const note = (bookIndex + 1) + " / " + bookNotes.length;
  $("bookCounter").textContent = count === 1 ? note : note + " · " +
    copyForLanguage(`第 ${page} / ${count} 页`, `Page ${page} / ${count}`, `Halaman ${page} / ${count}`);
  $("bookPrev").disabled = bookIndex === 0 && paper.scrollTop <= 1;
  $("bookNext").disabled = bookIndex === bookNotes.length - 1 && end;
}

function animateTurn(step) {
  turnAnimation?.cancel();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const vertical = direction.value === "vertical";
  const start = vertical ? `translateY(${step * 32}px) rotateX(${-step * 12}deg)`
    : `translateX(${step * 32}px) rotateY(${step * 16}deg)`;
  turnAnimation = paper.animate([
    { transform: "perspective(800px) " + start, opacity: 0.45 },
    { transform: "none", opacity: 1 },
  ], { duration: 230, easing: "ease-out" });
}

function openBookNote(id, fromEnd = false) {
  const step = Math.sign(bookNotes.indexOf(id) - bookIndex);
  notebookSelection = id;
  $("notebookActions").open = false;
  render();
  paper.scrollTop = fromEnd ? paper.scrollHeight : 0;
  if (step && flowing.matches) $("notebookPage").scrollIntoView();
  if (step) animateTurn(step);
  updateBookCounter();
}

function turnPage(step) {
  if (flowing.matches) { const next = bookNotes[bookIndex + step]; if (next) openBookNote(next); return; }
  const max = paper.scrollHeight - paper.clientHeight;
  if (step > 0 ? paper.scrollTop < max - 1 : paper.scrollTop > 1) {
    const position = paper.scrollTop / paper.clientHeight;
    const target = step > 0 ? Math.floor(position) + 1 : Math.ceil(position) - 1;
    paper.scrollTop = target * paper.clientHeight;
    animateTurn(step);
    updateBookCounter();
    return;
  }
  const id = bookNotes[bookIndex + step];
  if (id) openBookNote(id, step < 0);
}

$("bookPrev").onclick = () => turnPage(-1);
$("bookNext").onclick = () => turnPage(1);
paper.addEventListener("scroll", updateBookCounter);
const paperResize = new ResizeObserver(fitPaper);
paperResize.observe(paperContent);
paperResize.observe(paper);

let swipe;
function finishSwipe(dx, dy) {
  const [distance, cross] = direction.value === "vertical" ? [dy, dx] : [dx, dy];
  if (Math.abs(distance) > 38 && Math.abs(distance) > Math.abs(cross) * 1.3) {
    turnPage(distance < 0 ? 1 : -1);
  }
}
bookTurn.onpointerdown = event => {
  if (event.target.closest("button") || event.button !== 0) return;
  swipe = { x: event.clientX, y: event.clientY };
  bookTurn.setPointerCapture(event.pointerId);
};
bookTurn.onpointerup = event => {
  if (swipe) finishSwipe(event.clientX - swipe.x, event.clientY - swipe.y);
  swipe = null;
};
bookTurn.onpointercancel = () => { swipe = null; };

// Vertical gestures scroll the note or the surrounding page.
let touchStart;
paper.ontouchstart = event => {
  touchStart = event.touches.length === 1 ? event.touches[0] : null;
};
paper.ontouchcancel = () => { touchStart = null; };
paper.ontouchend = event => {
  const last = event.changedTouches[0];
  if (touchStart && last && !flowing.matches && direction.value === "horizontal") {
    finishSwipe(last.clientX - touchStart.clientX, last.clientY - touchStart.clientY);
  }
  touchStart = null;
};
let lastWheel = -Infinity;
let wheelDistance = 0;
let wheelTurned = false;
paper.addEventListener("wheel", event => {
  const delta = event.deltaX;
  if (flowing.matches || direction.value !== "horizontal" || event.ctrlKey ||
      Math.abs(delta) <= Math.abs(event.deltaY)) return;
  if (event.timeStamp - lastWheel > 180) {
    wheelDistance = 0;
    wheelTurned = false;
  }
  lastWheel = event.timeStamp;
  event.preventDefault();
  wheelDistance += delta;
  if (!wheelTurned && Math.abs(wheelDistance) > 38) {
    wheelTurned = true;
    turnPage(Math.sign(wheelDistance));
  }
}, { passive: false });
flowing.addEventListener("change", () => { updateDirection(); fitPaper(); });
