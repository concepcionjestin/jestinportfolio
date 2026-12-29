// A playable version of the memory game: make a sequence, show it, read the player and compare.
{
const pads = [...document.querySelectorAll("[data-pad]")], start = document.getElementById("start");
const say = document.getElementById("say"), level = document.getElementById("level"), best = document.getElementById("best");
// Red, green, blue and yellow, at the pitches and speeds measured on the original game
const notes = [310, 415, 209, 252];
let order = [], at = 0, open = false, run = 0, top = 0;
const wait = ms => new Promise(r => setTimeout(r, ms));
function light(i, ms) {
  pads[i].classList.add("lit"); window.sfx?.tone(notes[i], ms);
  setTimeout(() => pads[i].classList.remove("lit"), ms);
}
async function round() {
  const id = run; open = false; at = 0;
  order.push(Math.floor(Math.random() * 4)); level.textContent = order.length; say.textContent = "Watch the lights.";
  await wait(700);
  const n = order.length, ms = n < 6 ? 420 : n < 14 ? 320 : 220;
  for (const i of order) { if (id !== run) return; light(i, ms); await wait(ms + 50); }
  if (id !== run) return;
  open = true; say.textContent = "Your turn. Repeat the sequence.";
}
start.addEventListener("click", () => { run++; order = []; start.textContent = "Start over"; round(); });
pads.forEach((p, i) => p.addEventListener("click", async () => {
  if (!open) { if (!order.length) light(i, 220); return; }
  if (order[at] !== i) {
    open = false; window.sfx?.tone(42, 1500); pads[order[at]].classList.add("lit");
    say.textContent = `Not quite. You reached level ${order.length}.`; order = []; start.textContent = "Play again";
    await wait(700); pads.forEach(q => q.classList.remove("lit")); return;
  }
  light(i, 220); at++;
  if (at === order.length) { open = false; top = Math.max(top, at); best.textContent = top; say.textContent = "Correct."; const id = run; await wait(650); if (id === run) round(); }
}));
}
