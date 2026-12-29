// Every recorded trial from our disc study: disc, range and distance from the center line, in inches.
// Trial 46 has no deviation because the launcher moved, so it is not drawn.
{
const trials = `D407,47 M325,73 P336.5,64 D395.5,49.5 D393.5,55 M302.5,49.5 D392,47 D399,39 P317,61.5 P334,72 D379,31.5 M321,57.5 D362,32.5 M320.5,62 D384.5,45 M353,69 D352,43.5 P324,69 D377,36.5 M340,61 M332.5,71 M326,66.5 M349,69 P327,72 M328,76 P326.5,69 P323,78.5 P329,100 M298,46 D393.5,54 M323.5,75.5 M307.5,60.5 P313,85.5 M336,45.5 P315,79 P318.5,86.5 D397,31 P332,76 M313,40.5 D402,44 M338.5,61 M349,71 D413.5,31.5 D383.5,27 P343,132 P321,0 M296.5,48 P327.5,64.5 P321,60 M346,64.5 P328,120 M333.5,39 D396,31 D392.5,20 D401,29 D402,6.5 P321,57 P330,39 M345,39 D401.5,10.5 M330.5,45.5 D377.5,40 M360,120 M351,55 M347,70.5 D395.5,51.5 D394,59.5 D383.5,47 M332,68 P336,131 P321,131 D382,38.5 D369.5,50.5 D369,39 D391,39.5 M329.5,57 D382,30 D364.5,34 D391,35 M327,64 D367.5,48 M331,55.5 M332,51.5 M317.5,61 P307,74.5 P310,127 M358,53 P312,121 D364,28 M325,51.5 P328,62 P319,65 P297,68 D360,38 M326,60 M350,54.5 D340,47.5 M320,59 M354.5,63.5 P316,56 D352,45 P303,81.5 P310,61.5 P324,94 P318.5,55 D373,39.5 P313.5,94 D365,40 D371,38 P316,61.5`
  .split(" ").map((t, i) => { const [r, d] = t.slice(1).split(",").map(Number); return { n: i + 1, disc: t[0], r, d }; }).filter(t => t.d);
const discs = { D: ["Fairway driver", "#e3122d", 382.1, 38.11], M: ["Mid range", "#1f6f9f", 331.8, 58.74], P: ["Putter", "#a86a00", 321.1, 82.04] };
const svg = document.getElementById("landings"), read = document.getElementById("trial"), hidden = new Set();
const X = r => 70 + (r - 290) * 5.05, Y = d => 520 - d * 3.45;
const axis = [300, 320, 340, 360, 380, 400, 420].map(r => `<path d="M${X(r)} 60V520" stroke="#0000001f"/><text x="${X(r)}" y="548" text-anchor="middle">${r}</text>`).join("")
  + [0, 40, 80, 120].map(d => `<path d="M70 ${Y(d)}H740" stroke="${d ? "#0000001f" : "#141414"}" stroke-width="${d ? 1 : 2}"/><text x="60" y="${Y(d) + 6}" text-anchor="end">${d}</text>`).join("")
  + `<text x="405" y="584" text-anchor="middle">Range, inches</text><text x="70" y="36">Distance from the center line, inches</text>`;
function draw() {
  const on = trials.filter(t => !hidden.has(t.disc));
  svg.innerHTML = axis + on.map(t => `<circle data-n="${t.n}" cx="${X(t.r)}" cy="${Y(t.d)}" r="7" fill="${discs[t.disc][1]}" fill-opacity=".62" stroke="#fff" stroke-width="1.5"/>`).join("")
    + Object.entries(discs).filter(([k]) => !hidden.has(k)).map(([, [name, c, r, d]]) => `<g pointer-events="none"><path d="M${X(r) - 13} ${Y(d)}h26M${X(r)} ${Y(d) - 13}v26" stroke="#fff" stroke-width="9"/><path d="M${X(r) - 13} ${Y(d)}h26M${X(r)} ${Y(d) - 13}v26" stroke="${c}" stroke-width="5"/></g>`).join("");
}
function pick(e) {
  const box = svg.getBoundingClientRect(), k = 760 / box.width, x = (e.clientX - box.left) * k, y = (e.clientY - box.top) * k;
  let best = null, near = 30 * Math.max(1, k);
  for (const t of trials) if (!hidden.has(t.disc)) { const d = Math.hypot(X(t.r) - x, Y(t.d) - y); if (d < near) { near = d; best = t; } }
  svg.querySelectorAll("circle").forEach(c => { c.setAttribute("r", best && +c.dataset.n === best.n ? 11 : 7); });
  read.textContent = best ? `Trial ${best.n}, ${discs[best.disc][0].toLowerCase()}: ${best.r} in out, ${best.d} in off center` : "Tap or point at a dot to see its trial.";
}
svg.addEventListener("pointermove", pick); svg.addEventListener("pointerdown", pick);
document.querySelectorAll("[data-disc]").forEach(b => b.addEventListener("click", () => {
  const k = b.dataset.disc; hidden.has(k) ? hidden.delete(k) : hidden.add(k);
  b.setAttribute("aria-pressed", !hidden.has(k)); draw();
}));
draw();
}
