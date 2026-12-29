// Sound for three things only: opening a project or job page, spinning Pepper's Ghost and the
// Simon Says game. The first two are recordings, listed in sound-data.js. Browsers keep sound
// off until the first click, tap or key press, and the header has a mute button.
{
const AC = window.AudioContext || window.webkitAudioContext;
let ctx, out, ring, on = true;
const clips = {};
try { on = localStorage.getItem("sound") !== "off"; } catch { /* private mode */ }

if (AC && window.recordings) for (const [name, text] of Object.entries(recordings)) {
  const bytes = Uint8Array.from(atob(text), c => c.charCodeAt(0));
  new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes.buffer, b => { clips[name] = b; }, () => {});
}
function wake() {
  if (!on || !AC) return;
  if (!ctx) { ctx = new AC(); out = ctx.createGain(); out.connect(ctx.destination); }
  if (ctx.state === "suspended") ctx.resume();
}
const ready = () => on && ctx && ctx.state === "running";

function tap() {
  const s = ctx.createBufferSource(), v = ctx.createGain();
  s.buffer = clips.tap; v.gain.value = .15; s.connect(v).connect(out); s.start();
}
// The glass gets louder and a touch higher with speed, and dies away as the display slows
function spin(speed) {
  if (!ready() || !clips.glass) return;
  if (!ring) {
    if (!speed) return;
    const s = ctx.createBufferSource(), v = ctx.createGain();
    s.buffer = clips.glass; s.loop = true; s.loopStart = .2; s.loopEnd = 7.2; s.playbackRate.value = .5;
    v.gain.value = 0; s.connect(v).connect(out); s.start(0, .2 + Math.random() * 5); ring = { s, v };
  }
  const k = Math.min(1, speed), t = ctx.currentTime;
  ring.v.gain.setTargetAtTime(.26 * Math.sqrt(k), t, k ? .14 : .35);
  ring.s.playbackRate.setTargetAtTime(.5 + .02 * k, t, .3);
}
// Simon Says: a plain tone, as in the original electronic game
function tone(freq, ms) {
  const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), v = ctx.createGain(), t = ctx.currentTime, e = t + ms / 1000;
  o.type = "square"; o.frequency.value = freq; f.type = "lowpass"; f.frequency.value = 1500;
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(.07, t + .006); v.gain.setValueAtTime(.07, e - .012); v.gain.linearRampToValueAtTime(0, e);
  o.connect(f).connect(v).connect(out); o.start(t); o.stop(e + .02);
}
window.sfx = { spin, tone: (f, ms) => { if (ready()) tone(f, ms); } };

for (const e of ["pointerdown", "pointerup", "keydown"]) addEventListener(e, wake, { passive: true });
// Hold the page for a moment so the tap is heard before the next one loads
let go = false;
document.addEventListener("click", e => {
  const a = e.target.closest('a[href*="projects/"], a[href*="experience/"], .next a[href$=".html"]');
  if (!a || go || a.target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !ready() || !clips.tap) return;
  e.preventDefault(); tap();
  setTimeout(() => { go = true; a.click(); go = false; }, 150);
});

const b = document.createElement("button"), wave = '<path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>', cross = '<path d="m16 9.5 5 5m0-5-5 5"/>';
b.type = "button"; b.className = "mute";
const label = () => {
  b.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" stroke-linejoin="round"/>${on ? wave : cross}</svg>`;
  b.setAttribute("aria-label", on ? "Mute sound" : "Turn sound on"); b.title = on ? "Mute sound" : "Turn sound on";
};
b.addEventListener("click", () => {
  on = !on; try { localStorage.setItem("sound", on ? "on" : "off"); } catch { /* private mode */ }
  if (on) wake(); else ctx?.suspend();
  label();
});
label(); document.querySelector("header").append(b);
}
