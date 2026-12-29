// Figures for the project pages and their previews on the home page.
// Each one runs on any element with data-figure, and reads its controls if the page has them.
{
const $ = id => document.getElementById(id);

/* ---------- 8x8 DCT, applied to a picture drawn in code ---------- */
function road(W, H) {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  const fill = (stops, y0, y1) => {
    const s = g.createLinearGradient(0, y0, 0, y1);
    stops.forEach((v, i) => s.addColorStop(i / (stops.length - 1), v));
    g.fillStyle = s;
  };
  fill(["#12294b", "#4a6a94", "#e79a78"], 0, H * .56); g.fillRect(0, 0, W, H);
  const ridge = (base, amp, k, col) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 2)
      g.lineTo(x, H * (base - amp * (Math.sin(x / W * k) + .4 * Math.sin(x / W * k * 2.7 + 1) + .12 * Math.sin(x / W * k * 11))));
    g.lineTo(W, H); g.fill();
  };
  ridge(.5, .09, 7, "#6d7fa0"); ridge(.56, .07, 5, "#3c4f70");
  fill(["#c9d4e4", "#8ea2be"], H * .56, H); g.fillRect(0, H * .57, W, H);
  // Road, narrowing toward the horizon
  const mid = t => W * (.56 + .16 * Math.sin(t * 3.4 + .3) * t);
  const at = (t, side) => [mid(t) + side * W * (.012 + .4 * t * t), H * (.57 + .45 * t)];
  const curve = (a, b, add) => { for (let i = a; i !== b; i += Math.sign(b - a)) add(i / 60); };
  g.fillStyle = "#23262d"; g.beginPath();
  curve(0, 61, t => g.lineTo(...at(t, -1)));
  curve(60, -1, t => g.lineTo(...at(t, 1)));
  g.fill();
  const trail = (side, col, w) => {
    for (let i = 0; i < 60; i++) {
      const t = i / 60; g.strokeStyle = col; g.lineWidth = w * (.3 + 3 * t); g.lineCap = "round";
      g.beginPath(); g.moveTo(...at(t, side)); g.lineTo(...at(t + 1 / 60, side)); g.stroke();
    }
  };
  trail(.62, "#d3122c", 2.2); trail(.62, "#ff8d8d", .7); trail(.36, "#d3122c", 2.2); trail(.36, "#ff8d8d", .7);
  trail(-.6, "#fff1cf", 1.6); trail(-.34, "#fff1cf", 1.6);
  // Fir trees give the picture fine detail
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const trees = Array.from({ length: 70 }, () => [rnd(), rnd(), rnd()]).sort((a, b) => a[1] - b[1]);
  for (const [u, t, r] of trees) {
    const side = u < .5 ? -1 : 1, q = t * .8;
    const x = at(q, side)[0] + side * (12 + (u < .5 ? u * 2 : u * 2 - 1) * W * .5), y = at(q, 0)[1];
    const h = H * (.05 + .34 * q) * (.7 + .6 * r);
    for (let k = 0; k < 6; k++) {
      const top = y - h + k * h * .14, w = h * (.07 + .042 * k);
      g.fillStyle = "#1b2f3b"; g.beginPath(); g.moveTo(x, top); g.lineTo(x - w, top + h * .22); g.lineTo(x + w, top + h * .22); g.fill();
      g.fillStyle = "#e8eef6"; g.beginPath(); g.moveTo(x, top); g.lineTo(x - w * .75, top + h * .15); g.lineTo(x - w * .1, top + h * .1); g.fill();
    }
  }
  return g.getImageData(0, 0, W, H);
}

const C = Array.from({ length: 8 }, (_, u) => Array.from({ length: 8 }, (_, x) =>
  (u ? .5 : Math.SQRT1_2 / 2) * Math.cos((2 * x + 1) * u * Math.PI / 16)));
// Zigzag order: rank[u * 8 + v] is how early a coefficient is kept
const rank = [];
[...Array(64).keys()].sort((a, b) => {
  const [p, q] = [a, b].map(i => [i >> 3, i & 7]), A = p[0] + p[1], B = q[0] + q[1];
  return A - B || (A % 2 ? p[0] - q[0] : p[1] - q[1]);
}).forEach((i, n) => { rank[i] = n; });

function transform(src, out, inverse, keep) {
  const tmp = new Float32Array(64);
  for (let a = 0; a < 8; a++) for (let j = 0; j < 8; j++) {
    let t = 0;
    for (let i = 0; i < 8; i++) if (!inverse || rank[i * 8 + j] < keep) t += (inverse ? C[i][a] : C[a][i]) * src[i * 8 + j];
    tmp[a * 8 + j] = t;
  }
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) {
    let t = 0;
    for (let j = 0; j < 8; j++) t += tmp[a * 8 + j] * (inverse ? C[j][b] : C[b][j]);
    out[a * 8 + b] = t;
  }
}

function dct(cv) {
  const W = cv.width, H = cv.height, g = cv.getContext("2d");
  const orig = road(W, H), blocks = [];
  for (let c = 0; c < 3; c++) for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) {
    const b = new Float32Array(64), f = new Float32Array(64);
    for (let i = 0; i < 64; i++) b[i] = orig.data[4 * ((y + (i >> 3)) * W + x + (i & 7)) + c] - 128;
    transform(b, f, false);
    blocks.push([c, x, y, f]);
  }
  const back = new Float32Array(64), res = new ImageData(new Uint8ClampedArray(orig.data), W, H);
  const slider = $("keep");
  function draw() {
    const keep = slider ? +slider.value : +cv.dataset.keep;
    let err = 0;
    for (const [c, x, y, f] of blocks) {
      transform(f, back, true, keep);
      for (let i = 0; i < 64; i++) {
        const k = 4 * ((y + (i >> 3)) * W + x + (i & 7)) + c;
        res.data[k] = back[i] + 128;
        err += (res.data[k] - orig.data[k]) ** 2;
      }
    }
    g.putImageData(orig, 0, 0);
    g.putImageData(res, 0, 0, W / 2, 0, W / 2, H);
    g.fillStyle = "#fff"; g.fillRect(W / 2 - 1, 0, 2, H);
    if (!slider) return;
    const mse = err / (W * H * 3);
    $("kept").textContent = `${keep} of 64`;
    $("psnr").textContent = mse < .01 ? "no visible error" : `${(10 * Math.log10(65025 / mse)).toFixed(1)} dB`;
  }
  slider?.addEventListener("input", draw);
  draw();
}

/* ---------- Doorway seen by a 32 x 24 thermal camera ----------
   Follows the steps in the project: learn the room, mark pixels 2 degrees above it,
   flood fill them into groups, use group size to decide one person or two,
   then count when a group crosses the middle column. Temperatures are simulated. */
function thermal(cv) {
  const COLS = 32, ROWS = 24, ROOM = 22, HOT = ROOM + 2, TWO = 350;
  const g = cv.getContext("2d"), S = cv.width / COLS;
  const noise = Array.from({ length: COLS * ROWS }, (_, i) => ((i * 7919) % 101) / 101 * .7 - .35);
  // A person covers about 200 of the 768 pixels
  const temps = people => noise.map((v, i) => ROOM + v + people.reduce((t, [x, y]) =>
    Math.max(t, 10 * Math.exp(-1.609 * (((i % COLS + .5 - x) / 10.4) ** 2 + ((Math.floor(i / COLS) + .5 - y) / 6.1) ** 2))), 0));
  const stops = [[21, 38, 43, 66], [24, 104, 38, 92], [28, 227, 18, 45], [32, 255, 214, 130]];
  const colour = t => {
    let i = 0; while (i < 2 && t > stops[i + 1][0]) i++;
    const [a, b] = [stops[i], stops[i + 1]], k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
    return `rgb(${[1, 2, 3].map(j => Math.round(a[j] + k * (b[j] - a[j])))})`;
  };
  // Flood fill: size of every connected group of hot pixels
  function groups(T) {
    const hot = T.map(t => t > HOT), sizes = [];
    for (let i = 0; i < hot.length; i++) {
      if (!hot[i]) continue;
      const stack = [i]; let size = 0; hot[i] = false;
      while (stack.length) {
        const j = stack.pop(), x = j % COLS; size++;
        for (const n of [x > 0 && j - 1, x < COLS - 1 && j + 1, j - COLS, j + COLS])
          if (n !== false && hot[n]) { hot[n] = false; stack.push(n); }
      }
      if (size > 12) sizes.push(size);
    }
    return sizes;
  }
  const people = sizes => sizes.reduce((n, s) => n + (s >= TWO ? 2 : 1), 0);
  function draw(list) {
    const T = temps(list);
    g.fillStyle = "#0e0f16"; g.fillRect(0, 0, cv.width, cv.height);
    T.forEach((t, i) => { g.fillStyle = colour(t); g.fillRect((i % COLS) * S, Math.floor(i / COLS) * S, S - 2, S - 2); });
    g.fillStyle = "#fff"; g.fillRect(cv.width / 2 - 2.5, 0, 3, cv.height);
    return groups(T);
  }
  const buttons = document.querySelectorAll("[data-walk]");
  if (!buttons.length) {
    // On the home page the two people pass each other as the page scrolls
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { draw([[11, 6.2], [22, 17.6]]); return; }
    let shown = null, frame = 0;
    const tick = () => {
      frame = 0;
      const box = cv.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight - box.top) / (innerHeight + box.height)));
      shown = shown === null || Math.abs(p - shown) < .001 ? p : shown + (p - shown) * .22;
      const d = (shown - .5) * 70; draw([[16 + d, 6.2], [16 - d, 17.6]]);
      if (shown !== p) frame = requestAnimationFrame(tick);
    };
    const ask = () => { if (!frame) frame = requestAnimationFrame(tick); };
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); ask();
    return;
  }
  let inside = 0;
  const show = sizes => {
    $("inside").textContent = inside;
    $("hot").textContent = sizes.length ? sizes.join(" + ") : "0";
  };
  show(draw([[11, 12]]));
  $("out").disabled = true;
  buttons.forEach(b => b.addEventListener("click", () => {
    const [dir, ...ys] = b.dataset.walk.split(",").map(Number), t0 = performance.now();
    let crossed = false;
    buttons.forEach(o => { o.disabled = true; });
    requestAnimationFrame(function step(now) {
      const k = Math.min(1, Math.max(0, (now - t0) / 2200)), x = dir > 0 ? -12 + 56 * k : 44 - 56 * k;
      const sizes = draw(ys.map(y => [x, y]));
      if (!crossed && k >= .5) { crossed = true; inside = Math.max(0, inside + dir * people(sizes)); }
      show(sizes);
      if (k < 1) return requestAnimationFrame(step);
      buttons.forEach(o => { o.disabled = false; });
      $("out").disabled = inside < 1;
    });
  }));
}

/* ---------- Quantum well, infinite barrier estimate ---------- */
function well(svg) {
  const slider = $("width"), me = .2, mh = .7;
  function draw() {
    const L = slider ? +slider.value : +svg.dataset.width;
    const e = n => .376 * n * n / (L * L); // eV for a free electron mass, L in nm
    const half = L * 15, cx = 320, top = 60, floor = 165, vtop = 285, vbot = 390, s = 420;
    const band = (a, b) => `M0 ${a}H${cx - half}V${b}H${cx + half}V${a}H640`;
    const wave = (y, amp, n) => {
      let d = "";
      for (let i = 0; i <= 60; i++) d += `${i ? "L" : "M"}${cx - half + 2 * half * i / 60} ${y - amp * Math.sin(n * Math.PI * i / 60)}`;
      return d;
    };
    let h = `<path d="${band(top, floor)}L640 0H0Z" fill="#141414" fill-opacity=".07"/>
      <path d="${band(vbot, vtop)}L640 450H0Z" fill="#141414" fill-opacity=".07"/>
      <path d="${band(top, floor)}" fill="none" stroke="#141414" stroke-width="3"/>
      <path d="${band(vbot, vtop)}" fill="none" stroke="#141414" stroke-width="3"/>`;
    for (const n of [1, 2]) for (const [m, edge, dir] of [[me, floor, -1], [mh, vtop, 1]]) {
      const y = edge + dir * e(n) / m * s;
      if (y < top + 4 || y > vbot - 4) continue;
      h += `<path d="M${cx - half} ${y}H${cx + half}" stroke="#141414" stroke-width="1.5" stroke-dasharray="5 5"/>
        <path d="${wave(y, 15 * -dir, n)}" fill="none" stroke="${dir < 0 ? "#e3122d" : "#2c6b8c"}" stroke-width="3"/>`;
    }
    const a = vtop + e(1) / mh * s, b = floor - e(1) / me * s;
    h += `<path d="M${cx} ${a}V${b + 10}" stroke="#e3122d" stroke-width="4"/><path d="M${cx - 9} ${b + 14}h18l-9-14z" fill="#e3122d"/>
      <text x="30" y="${top - 14}">Conduction band</text><text x="30" y="${vbot + 30}">Valence band</text>`;
    svg.innerHTML = h;
    if (slider) {
      $("nm").textContent = `${L.toFixed(1)} nm`;
      $("shift").textContent = `${Math.round(1000 * e(1) * (1 / me + 1 / mh))} meV`;
    }
  }
  slider?.addEventListener("input", draw);
  draw();
}

const kinds = { dct, thermal, well };
document.querySelectorAll("[data-rays]").forEach(b => b.addEventListener("click", () => {
  document.getElementById("beam-rays").classList.toggle("off", b.dataset.rays === "0");
  document.querySelectorAll("[data-rays]").forEach(o => o.setAttribute("aria-pressed", o === b));
}));
document.querySelectorAll("[data-figure]").forEach(el => kinds[el.dataset.figure](el));
}
