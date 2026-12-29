// Four ways to hide an object from light, as covered in our EECS 334 video.
// Mirrors and Thin skin trace rays. Metamaterial uses the coordinate map from Pendry, Schurig
// and Smith (2006) for the cloaked field and the exact series for a metal cylinder without it.
// Cancel shows a plane wave plus the dipole wave of a small object, which the shell removes.
{
const cv = document.getElementById("cloak"), g = cv.getContext("2d");
const W = cv.width, H = cv.height, S = 106, CX = W / 2, CY = H / 2;
const INK = "#141414", RED = "#e3122d", BLUE = "#0f5078";
const X = x => CX + x * S, Y = y => CY - y * S;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = matchMedia("(max-width: 640px)");

/* Hankel functions H0 and H1 from their integral forms, tabulated */
function hankel(n, x) {
  let re = 0, im = 0, N = 160;
  for (let i = 0; i < N; i++) {
    const t = (i + .5) * Math.PI / N, a = n * t - x * Math.sin(t);
    re += Math.cos(a) / N; im -= Math.sin(a) / N;
  }
  const top = Math.asinh(40 / x) + n;
  for (let i = 0; i < 300; i++) {
    const t = (i + .5) * top / 300;
    im -= (Math.exp(n * t) + (n ? -1 : 1) * Math.exp(-n * t)) * Math.exp(-x * Math.sinh(t)) * top / 300 / Math.PI;
  }
  return [re, im];
}
const table = (x0, x1, N) => {
  const T = Array.from({ length: N + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / N; return [...hankel(0, x), ...hankel(1, x)]; });
  return x => {
    const u = Math.min(N - 1e-6, Math.max(0, (x - x0) / (x1 - x0) * N)), i = Math.floor(u), f = u - i;
    return T[i].map((v, j) => v + f * (T[i + 1][j] - v));
  };
};
// H0 to Hn by upward recurrence
const ladder = (h, n, x) => {
  const out = [[h[0], h[1]], [h[2], h[3]]];
  for (let m = 1; m < n; m++) out.push([0, 1].map(j => 2 * m / x * out[m][j] - out[m - 1][j]));
  return out;
};

/* Wave fields on a grid: real and imaginary parts, without and with the cloak */
const GW = 320, GH = Math.round(320 * H / W);
function grid(fn) {
  const F = [0, 1, 2, 3].map(() => new Float32Array(GW * GH));
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const v = fn((i + .5 - GW / 2) * W / GW / S, (GH / 2 - j - .5) * H / GH / S);
    for (let q = 0; q < 4; q++) F[q][j * GW + i] = v[q];
  }
  return F;
}
const A = 1, B = 2;
function shellField() {
  const k = 7, n = 16, h = table(k * A, k * 6, 2400), at = ladder(h(k * A), n, k * A);
  // -J_n(ka) / H_n(ka) for a metal cylinder
  const c = at.map(([re, im], m) => {
    let J = 0; for (let i = 0; i < 400; i++) J += Math.cos(m * (i + .5) * Math.PI / 400 - k * A * Math.sin((i + .5) * Math.PI / 400)) / 400;
    const d = re * re + im * im; return [-J * re / d, J * im / d];
  });
  return grid((x, y) => {
    const r = Math.hypot(x, y); if (r < A) return [0, 0, 0, 0];
    let a = Math.cos(k * x), b = Math.sin(k * x);
    const L = ladder(h(k * r), n, k * r), th = Math.atan2(y, x);
    for (let m = 0; m <= n; m++) {
      const [p, q] = c[m], [u, v] = L[m], w = (m ? 2 : 1) * Math.cos(m * th);
      const re = (p * u - q * v) * w, im = (p * v + q * u) * w;
      const t = m % 4; // times i to the m
      a += [re, -im, -re, im][t]; b += [im, re, -im, -re][t];
    }
    const s = r < B ? (r - A) * B / (B - A) / r : 1;
    return [a, b, Math.cos(k * x * s), Math.sin(k * x * s)];
  });
}
function dipoleField() {
  const k = 2.9, R = .3, h = table(k * R, k * 6, 1200);
  return grid((x, y) => {
    const r = Math.hypot(x, y), a = Math.cos(k * x), b = Math.sin(k * x);
    if (r < R) return [0, 0, 0, 0];
    const q = h(k * r), w = .85 * x / r;
    return [a - q[3] * w, b + q[2] * w, a, b];
  });
}

/* Ray paths, as lists of points */
const mirror = on => {
  const X0 = 2.6, D = 1, w = .9, list = [];
  for (let i = 0; i < 10; i++) {
    const y = (i - 4.5) / 4.5 * .8 || 0, s = Math.sign(y), u = Math.abs(y);
    list.push(on ? [[-4.6, y], [-X0 + u, y], [-X0 + u, s * (D + u)], [X0 - u, s * (D + u)], [X0 - u, y], [4.6, y]]
      : [[-4.6, y], [-Math.sqrt(.92 * .92 - y * y), y]]);
  }
  return list;
};
const FLOOR = -1.75, bump = x => FLOOR + 1.15 * Math.exp(-((x / .95) ** 2));
const skin = on => {
  const a = 38 * Math.PI / 180, list = [];
  for (let i = 0; i < 11; i++) {
    let x = (i - 5) * .42 - (3.05 - FLOOR) * Math.tan(a), y = 3.05, dx = Math.sin(a), dy = -Math.cos(a);
    const p = [[x, y]];
    for (let hit = 0; hit < 3; hit++) {
      let n = 0;
      while (n++ < 2500 && y > bump(x) - 1e-9 && y < 3.06 && Math.abs(x) < 4.7) { x += dx * .005; y += dy * .005; }
      p.push([x, y]);
      if (y >= 3.05 || Math.abs(x) >= 4.7) break;
      if (on) { dx = Math.sin(a); dy = Math.cos(a); }
      else {
        const m = (bump(x + .01) - bump(x - .01)) / .02, L = Math.hypot(m, 1), nx = -m / L, ny = 1 / L, d = dx * nx + dy * ny;
        dx -= 2 * d * nx; dy -= 2 * d * ny;
      }
      x += dx * .02; y += dy * .02;
    }
    list.push(p);
  }
  return list;
};
const bend = on => {
  const list = [];
  for (let i = -6; i <= 6; i++) {
    const y0 = (i || .06) * .31, p = [];
    for (let x = -4.6; x <= 4.6; x += .03) {
      const r = Math.hypot(x, y0);
      if (!on) { if (r < A) { p.push([-Math.sqrt(A * A - y0 * y0), y0]); break; } p.push([x, y0]); continue; }
      const s = r < B ? (A + r * (B - A) / B) / r : 1;
      p.push([x * s, y0 * s]);
    }
    list.push(p);
  }
  return list;
};

const modes = {
  mirrors: { rays: mirror, title: "Send it around with mirrors",
    text: "Angled mirrors carry the light over and under the object, then put it back on its old path.",
    limit: "It only works from one direction, and the longer path means the light arrives late.",
    see: ["A shadow where the object is", "The scene behind it"],
    note: "Drawn with exact mirror angles for this page." },
  shell: { rays: bend, field: shellField, title: "Bend it with a metamaterial",
    text: "A shell with tiny structures in it changes how fast light moves at every point. The wave splits, flows around the middle and joins again, like a river around a rock.",
    limit: "The first one, built in 2006, hid a copper cylinder at a single microwave frequency.",
    see: ["A shadow and ripples", "The same flat wave that went in"],
    note: "Uses the published equations for an ideal shell and for a bare metal cylinder." },
  cancel: { rays: () => [], field: dipoleField, title: "Cancel the scattering",
    text: "A small object gives itself away by scattering light. A plasmonic shell scatters an equal and opposite wave, so the two cancel.",
    limit: "The object has to be much smaller than the wavelength, and it works for a narrow band of colors.",
    see: ["Ripples spreading from the object", "Almost nothing, just the wave going by"],
    note: "Shows perfect cancellation. The ripple strength is exaggerated so it can be seen." },
  skin: { rays: skin, title: "Correct it with a thin skin",
    text: "A metasurface covers the object like a skin. It shifts the light by the right amount at each point, so the bump reflects like a flat mirror.",
    limit: "It hides something resting on a surface, and each design suits a set angle and color.",
    see: ["Light thrown in every direction", "A flat mirror with nothing on it"],
    note: "Rays bounce at the true angles of the bump, then at the angle of a flat mirror." }
};

let name = "shell", on = true, mix = 1, last = 0, frame = 0, visible = false, clock = 0;
const small2d = document.createElement("canvas"); small2d.width = GW; small2d.height = GH;
const sg = small2d.getContext("2d"), px = sg.createImageData(GW, GH);
const paths = {}, get = (m, o) => paths[m + o] ||= modes[m].rays(o);

function line(p, color, w, phase) {
  g.beginPath(); p.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](X(x), Y(y)));
  g.strokeStyle = color; g.lineWidth = w; g.setLineDash([]); g.stroke();
  if (phase === undefined) return;
  g.setLineDash([12, 58]); g.lineDashOffset = -phase; g.lineWidth = w * 2.4; g.lineCap = "round"; g.stroke(); g.setLineDash([]);
}
function text(s, x, y, align = "center", color = INK) {
  g.font = `640 ${small.matches ? 42 : 22}px Archivo, Arial, sans-serif`; g.textAlign = align; g.lineJoin = "round";
  g.lineWidth = 7; g.strokeStyle = "#fff"; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y);
}
const disc = (r, fill) => { g.beginPath(); g.arc(CX, CY, r * S, 0, 7); g.fillStyle = fill; g.fill(); };
const plate = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(X(x0), Y(y0)); g.lineTo(X(x1), Y(y1)); g.strokeStyle = BLUE; g.lineWidth = 9; g.lineCap = "round"; g.stroke(); };

function draw() {
  const m = modes[name];
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
  if (m.field) {
    const F = m.data ||= m.field(), c = Math.cos(clock * 2.4), s = Math.sin(clock * 2.4);
    for (let i = 0; i < GW * GH; i++) {
      const off = F[0][i] * c + F[1][i] * s, yes = F[2][i] * c + F[3][i] * s;
      const v = Math.max(-1, Math.min(1, (off + (yes - off) * mix) * .62)), u = Math.abs(v), d = i * 4;
      // White at zero, red for crests, blue for troughs
      px.data[d] = 255 - u * (v > 0 ? 18 : 205); px.data[d + 1] = 255 - u * (v > 0 ? 190 : 140); px.data[d + 2] = 255 - u * (v > 0 ? 170 : 90); px.data[d + 3] = 255;
    }
    sg.putImageData(px, 0, 0);
    g.imageSmoothingQuality = "high"; g.drawImage(small2d, 0, 0, W, H);
  }
  const flow = clock * 130;
  if (name === "shell") {
    if (mix > .02) {
      g.globalAlpha = mix;
      for (let i = 0; i <= 8; i++) { g.beginPath(); g.arc(CX, CY, (A + i * (B - A) / 8) * S, 0, 7); g.strokeStyle = i % 8 ? "#14141455" : INK; g.lineWidth = i % 8 ? 1.2 : 2.5; g.stroke(); }
      g.globalAlpha = 1;
    }
    for (const p of get(name, on)) line(p, "#141414aa", 1.8, flow);
    disc(A, INK);
    if (on) text("Metamaterial shell", CX, CY - 2.12 * S);
  }
  if (name === "cancel") {
    if (mix > .02) { g.globalAlpha = mix; disc(.46, "#f2b632"); g.globalAlpha = 1; }
    disc(.3, INK);
    text("Object", CX, CY + .95 * S);
    if (on) text("Plasmonic shell", CX, CY - .7 * S);
  }
  if (name === "mirrors") {
    disc(.92, INK);
    for (const p of get(name, on)) line(p, RED, 2.5, flow);
    if (on) for (const sx of [-1, 1]) for (const sy of [-1, 1]) { plate(sx * 2.6, 0, sx * 1.7, sy * .9); plate(sx * 2.6, sy, sx * 1.7, sy * 1.9); }
  }
  if (name === "skin") {
    g.beginPath(); g.moveTo(0, H); for (let x = -4.6; x <= 4.6; x += .04) g.lineTo(X(x), Y(bump(x))); g.lineTo(W, H); g.closePath();
    g.fillStyle = "#c9ced3"; g.fill();
    g.beginPath(); for (let x = -1.9; x <= 1.9; x += .04) g.lineTo(X(x), Y(bump(x) - .07)); g.lineTo(X(1.9), Y(FLOOR)); g.lineTo(X(-1.9), Y(FLOOR)); g.closePath(); g.fillStyle = INK; g.fill();
    for (const p of get(name, on)) line(p, RED, 2.5, flow);
    if (on) {
      g.strokeStyle = BLUE; g.lineWidth = 6;
      for (let x = -2; x <= 2; x += .1) { const m2 = (bump(x + .01) - bump(x - .01)) / .02, L = Math.hypot(m2, 1); g.beginPath(); g.moveTo(X(x), Y(bump(x))); g.lineTo(X(x - m2 / L * .1), Y(bump(x) + .1 / L)); g.stroke(); }
    }
    text(on ? "Object under a metasurface" : "Object", CX, Y(FLOOR) + 44);
  }
  if (name === "shell" || name === "mirrors") { g.font = `640 ${small.matches ? 38 : 22}px Archivo, Arial, sans-serif`; g.textAlign = "center"; g.fillStyle = "#fff"; g.fillText("Object", CX, CY + 8); }
  const y = name === "skin" ? 46 : H - 26;
  text(name === "skin" ? "Light in" : "Scene", 22, y, "left"); text("Viewer", W - 22, y, "right");
}

function tick(now) {
  frame = 0;
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (!calm) clock += dt;
  const goal = on ? 1 : 0;
  mix = calm ? goal : mix + Math.sign(goal - mix) * Math.min(Math.abs(goal - mix), dt / .5);
  draw();
  if (!calm) ask();
}
function ask() { if (!frame && visible) frame = requestAnimationFrame(tick); }
function show() {
  const m = modes[name];
  for (const [id, v] of [["way", m.title], ["how", m.text], ["catch", m.limit], ["seen", m.see[+on]], ["about", m.note]]) document.getElementById(id).textContent = v;
  document.querySelectorAll("[data-way]").forEach(b => b.setAttribute("aria-pressed", b.dataset.way === name));
  document.querySelectorAll("[data-on]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.on === +on));
  ask();
}
document.querySelectorAll("[data-way]").forEach(b => b.addEventListener("click", () => { name = b.dataset.way; mix = +on; show(); }));
document.querySelectorAll("[data-on]").forEach(b => b.addEventListener("click", () => { on = b.dataset.on === "1"; show(); }));
new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = performance.now(); ask(); }).observe(cv);
document.fonts?.ready.then(ask);
show();
}
