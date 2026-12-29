// Pepper's Ghost on the Virtual Optics page, drawn to the size of our HoloDisplay model:
// a 160 mm screen under four 45 degree panels that open from 24 mm to 144 mm over 60 mm.
// A pixel at radius r on the screen appears r - 12 mm up, 12 mm from the center.
// Without WebGL, the still picture in the page stays in place.
import * as THREE from "./vendor/three.module.min.js";

const view = document.getElementById("ghost");
const range = document.getElementById("walk");
const side = document.getElementById("side");
const names = ["Front", "Right", "Back", "Left"];

let gl;
try { gl = new THREE.WebGLRenderer({ antialias: true, stencil: true }); } catch { /* keep the picture */ }
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const chip = view.parentElement.querySelector(".drag");
if (gl) {
  // Wait until it is close to the screen, so the home page opens quickly
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); start(); } }, { rootMargin: "600px" });
  near.observe(view);
} else {
  if (range) range.closest(".ctl").hidden = true;
  if (chip) chip.hidden = true;
}

async function start() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#121316");
  const cam = new THREE.PerspectiveCamera(28, 1, 10, 2000);
  scene.add(new THREE.HemisphereLight("#dfe8f2", "#222226", 1.6));
  const key = new THREE.DirectionalLight("#ffffff", 2);
  key.position.set(-100, 220, 140); scene.add(key);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(260, 72), new THREE.MeshStandardMaterial({ color: "#26282c", roughness: .8 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -9; scene.add(floor);
  const body = new THREE.Mesh(new THREE.BoxGeometry(176, 8, 176), new THREE.MeshStandardMaterial({ color: "#4b4f56", roughness: .45, metalness: .4 }));
  body.position.y = -4.4; scene.add(body);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshBasicMaterial({ color: "#000" }));
  glass.rotation.x = -Math.PI / 2; scene.add(glass);

  let sheet;
  try { sheet = await new THREE.TextureLoader().loadAsync(new URL("../images/pepper-views.jpg", import.meta.url).href); } catch { return; }
  view.replaceChildren(gl.domElement);
  sheet.colorSpace = THREE.SRGBColorSpace;

  // Thin rods, because WebGL lines are always one pixel wide
  const rod = (a, b, color, r, op = 1) => {
    a = new THREE.Vector3(...a); b = new THREE.Vector3(...b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op }));
    m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    m.renderOrder = 20; return m;
  };
  const rays = [];
  names.forEach((_, i) => {
    const g = new THREE.Group(); g.rotation.y = i * Math.PI / 2; scene.add(g);
    // Four views in one picture: front, right / back, left
    const map = sheet.clone(); map.repeat.set(.5, .5); map.offset.set(i % 2 / 2, i < 2 ? .5 : 0);
    const light = { map, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false };

    const tile = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ ...light, opacity: .6, side: THREE.DoubleSide }));
    tile.rotation.x = Math.PI / 2; tile.position.set(0, .3, 42); tile.renderOrder = 1; g.add(tile);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([-12, 0, 12, 12, 0, 12, 72, 60, 72, -72, 60, 72], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const pane = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: "#9cc4e4", transparent: true, opacity: .09, side: THREE.DoubleSide, depthWrite: false,
      stencilWrite: true, stencilRef: i + 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
    pane.renderOrder = 2 + i * 2; g.add(pane);
    const edge = [[-12, 0, 12], [12, 0, 12], [72, 60, 72], [-72, 60, 72]];
    for (let k = 0; k < 3; k++) g.add(rod(edge[k], edge[k + 1], "#bcd8ec", .45, .75));

    // The reflection is only visible through its own panel
    const ghost = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({
      ...light, stencilWrite: true, stencilRef: i + 1, stencilFunc: THREE.EqualStencilFunc }));
    ghost.position.set(0, 30, 12); ghost.renderOrder = 3 + i * 2; g.add(ghost);

    const ray = new THREE.Group();
    ray.add(rod([0, 0, 42], [0, 30, 42], "#ffb83d", .6), rod([0, 30, 42], [0, 30, 100], "#ffb83d", .6));
    for (let z = 12; z < 40; z += 6) ray.add(rod([0, 30, z], [0, 30, z + 3.4], "#6db8ff", .6));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(2.4, 7, 20), new THREE.MeshBasicMaterial({ color: "#ffb83d" }));
    tip.rotation.x = Math.PI / 2; tip.position.set(0, 30, 102); tip.renderOrder = 20; ray.add(tip);
    g.add(ray); rays.push(ray);
  });

  let deg = 24, speed = 0, grab = null, touched = calm, turned = 0, visible = false, frame = 0, last = 0;
  const wrap = d => ((d % 360) + 360) % 360;
  function draw() {
    const d = wrap(deg), a = d * Math.PI / 180, near = Math.round(d / 90) % 4;
    const far = 400 / Math.min(1, cam.aspect * .8), up = 12 * Math.PI / 180;
    cam.position.set(Math.sin(a) * Math.cos(up) * far, 26 + Math.sin(up) * far, Math.cos(a) * Math.cos(up) * far);
    cam.lookAt(0, 26, 0);
    rays.forEach((r, i) => { r.visible = i === near; });
    if (range) { range.value = d; side.textContent = names[near]; }
    else { view.setAttribute("aria-valuenow", Math.round(d)); view.setAttribute("aria-valuetext", names[near]); }
    gl.render(scene, cam);
  }
  // One slow turn to show that it moves, then it waits. After a throw it glides to a stop.
  function tick(now) {
    frame = 0;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!grab) {
      if (!touched) { deg += 14 * dt; turned += 14 * dt; if (turned >= 360) touched = true; }
      else if (speed) { deg += speed * dt; speed *= Math.exp(-3.2 * dt); if (Math.abs(speed) < 4) speed = 0; window.sfx?.spin(Math.abs(speed) / 260); }
    } else if (now - grab.t > 90) { speed = 0; window.sfx?.spin(0); }
    draw();
    if (visible && (grab || !touched || speed)) ask(); else window.sfx?.spin(0);
  }
  function ask() { if (!frame) { if (!last || performance.now() - last > 100) last = performance.now(); frame = requestAnimationFrame(tick); } }
  const took = () => { touched = true; chip?.classList.add("used"); };

  range?.addEventListener("input", () => { took(); speed = 0; deg = +range.value; draw(); });
  if (!range) view.addEventListener("keydown", e => {
    const d = { ArrowLeft: -15, ArrowRight: 15 }[e.key]; if (!d) return;
    e.preventDefault(); took(); speed = 0; deg += d; draw();
  });
  view.addEventListener("pointerdown", e => {
    if (grab) return;
    took(); grab = { id: e.pointerId, x: e.clientX, t: performance.now() }; speed = 0; view.setPointerCapture(e.pointerId); ask();
  });
  view.addEventListener("pointermove", e => {
    if (!grab || e.pointerId !== grab.id) return;
    const now = performance.now(), d = -(e.clientX - grab.x) * 200 / Math.max(320, view.clientWidth);
    deg += d; speed = .6 * speed + .4 * d / Math.max(.008, (now - grab.t) / 1000);
    grab.x = e.clientX; grab.t = now; window.sfx?.spin(Math.abs(speed) / 260); ask();
  });
  for (const end of ["pointerup", "pointercancel"]) view.addEventListener(end, e => {
    if (!grab || e.pointerId !== grab.id) return;
    if (calm || end === "pointercancel" || performance.now() - grab.t > 90) speed = 0;
    grab = null; ask();
  });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) ask(); }).observe(view);
  new ResizeObserver(() => {
    const w = view.clientWidth, h = view.clientHeight;
    if (!w || !h) return;
    gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix(); draw();
  }).observe(view);
}
