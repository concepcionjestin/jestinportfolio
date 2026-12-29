// Michelson interferometer on the home page.
// Moving one mirror by d changes the path by 2d, so one fringe passes every half wavelength.
{
const range = document.getElementById("offset");
const mirror = document.getElementById("m2");
const beam = document.getElementById("arm");
const pic = document.getElementById("bench");
const cv = document.getElementById("fringes");
const g = cv.getContext("2d");
const N = cv.width, LAMBDA = 0.633, GAP = 400, SPREAD = 0.1; // micrometres, radians
const img = g.createImageData(N, N);

function draw() {
  const d = +range.value;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.hypot(x - N / 2 + .5, y - N / 2 + .5) / (N / 2);
    const path = 2 * (GAP + d) * Math.cos(r * SPREAD);
    const v = Math.cos(Math.PI * path / LAMBDA) ** 2 * Math.exp(-1.1 * r * r);
    const i = 4 * (y * N + x);
    img.data[i] = 26 + 229 * v;
    img.data[i + 1] = 10 + 60 * v * v;
    img.data[i + 2] = 14 + 66 * v * v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const px = d * 12; // drawn far larger than life
  mirror.setAttribute("transform", `translate(${px} 0)`);
  beam.setAttribute("x2", 590 + px);
  document.getElementById("moved").textContent =
    `${d.toFixed(2)} µm, ${(2 * d / LAMBDA).toFixed(1)} fringes`;
}
range.addEventListener("input", draw);

let from = null;
mirror.addEventListener("pointerdown", e => {
  from = { x: e.clientX, v: +range.value };
  mirror.setPointerCapture(e.pointerId);
  e.preventDefault();
});
mirror.addEventListener("pointermove", e => {
  if (!from) return;
  const scale = 720 / pic.clientWidth;
  range.value = from.v + (e.clientX - from.x) * scale / 12;
  draw();
});
for (const t of ["pointerup", "pointercancel"]) mirror.addEventListener(t, () => { from = null; });
draw();
}
