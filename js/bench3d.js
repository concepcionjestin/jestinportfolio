// 3D optical bench on the home page. Scrolling swings the camera from a plan view
// down to the frosted screen, and moves the mirror so the rings change.
// Without WebGL, the flat drawing in index.html stays in place.
import * as THREE from "./vendor/three.module.min.js";

const view = document.getElementById("view3d");
const range = document.getElementById("offset");
const rings = document.getElementById("fringes");
const stage = document.querySelector(".bench");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

let gl;
try { gl = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { /* keep the drawing */ }
if (gl) start(); else document.documentElement.classList.add("flat");

function start() {
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  view.prepend(gl.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight("#dfe8f2", "#2a2a2e", 1.5));
  const key = new THREE.DirectionalLight("#fff4e6", 3.4);
  key.position.set(-6, 11, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, far: 30 });
  scene.add(key);
  const rim = new THREE.DirectionalLight("#9fc3e6", 1.2);
  rim.position.set(8, 5, -8);
  scene.add(rim);

  const mat = (color, metalness = 0, roughness = .6, more) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...more });
  const steel = mat("#c3c7cc", .35, .38), black = mat("#1a1b1e", .2, .5), red = mat("#e3122d", .1, .45);
  const H = 1.15; // beam height above the table

  const add = (geo, m, x, y, z, parent = scene) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const rod = (r, h) => new THREE.CylinderGeometry(r, r, h, 40);
  const post = (x, z, parent = scene) => {
    add(rod(.34, .12), black, x, .06, z, parent);
    add(rod(.17, .5), black, x, .3, z, parent);
    add(rod(.1, .75), steel, x, .45, z, parent);
  };

  // Table with tapped holes
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#34363a"; g.fillRect(0, 0, 128, 128);
  g.fillStyle = "#0a0a0b"; g.beginPath(); g.arc(64, 64, 13, 0, 7); g.fill();
  g.strokeStyle = "#6a6d72"; g.lineWidth = 2; g.beginPath(); g.arc(64, 64, 14, .3, 2.8); g.stroke();
  const holes = new THREE.CanvasTexture(c);
  holes.wrapS = holes.wrapT = THREE.RepeatWrapping;
  holes.repeat.set(30, 30);
  holes.colorSpace = THREE.SRGBColorSpace;
  holes.anisotropy = gl.capabilities.getMaxAnisotropy();
  const table = add(box(30, .5, 30), [black, black, mat("#fff", .25, .55, { map: holes }), black, black, black], 0, -.25, 0);
  table.castShadow = false;

  // Laser
  const tube = add(rod(.42, 3.3), steel, -6, H, 0); tube.rotation.z = Math.PI / 2;
  const cap = add(rod(.44, .35), black, -4.3, H, 0); cap.rotation.z = Math.PI / 2;
  const back = add(rod(.44, .5), black, -7.6, H, 0); back.rotation.z = Math.PI / 2;
  post(-7, 0); post(-5, 0);

  // Beam splitter
  post(0, 0);
  const bs = new THREE.Group(); bs.position.set(0, H, 0); bs.rotation.y = Math.PI / 4; scene.add(bs);
  add(box(1.5, .12, .22), black, 0, -.68, 0, bs);
  const glass = add(box(1.4, 1.25, .08), new THREE.MeshStandardMaterial({ color: "#a9d8ee", transparent: true, opacity: .38, roughness: .08, metalness: .1 }), 0, 0, 0, bs);
  glass.castShadow = false;

  // Mirrors
  const mirror = parent => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .13, 20, 60), black);
    ring.castShadow = true; ring.position.y = H; parent.add(ring);
    const face = add(rod(.58, .12), mat("#eef4f8", .55, .12), 0, H, 0, parent); face.rotation.x = Math.PI / 2;
    const plate = add(rod(.6, .1), black, 0, H, -.12, parent); plate.rotation.x = Math.PI / 2;
    post(0, -.08, parent);
  };
  const fixed = new THREE.Group(); fixed.position.set(0, 0, -5.1); scene.add(fixed); mirror(fixed);
  const arm = new THREE.Group(); arm.position.set(5.4, 0, 0); arm.rotation.y = -Math.PI / 2; scene.add(arm);
  add(box(1.5, .22, 2.3), black, 5.9, .11, 0);
  const slide = new THREE.Group(); slide.position.y = .16; arm.add(slide); mirror(slide);
  const knob = add(rod(.2, .7), red, 7, .45, 0); knob.rotation.z = Math.PI / 2;

  // Lens that spreads the light onto the screen
  post(0, 2);
  const holder = new THREE.Mesh(new THREE.TorusGeometry(.42, .1, 16, 48), black); holder.position.set(0, H, 2); holder.castShadow = true; scene.add(holder);
  const lens = add(new THREE.SphereGeometry(.4, 40, 24), glass.material, 0, H, 2); lens.scale.z = .3; lens.castShadow = false;

  // Frosted screen, seen from behind
  const R = 1.35, Y = 1.75, Z = 5;
  const tex = new THREE.CanvasTexture(rings);
  tex.colorSpace = THREE.SRGBColorSpace;
  add(box(3.3, .16, .7), black, 0, .08, Z);
  add(box(3.3, .12, .16), black, 0, .24, Z); add(box(3.3, .12, .16), black, 0, 3.32, Z);
  add(box(.12, 3.2, .16), black, -1.6, 1.78, Z); add(box(.12, 3.2, .16), black, 1.6, 1.78, Z);
  const frost = add(new THREE.PlaneGeometry(3.1, 3), mat("#2c1316", 0, .9, { side: THREE.DoubleSide }), 0, Y, Z);
  frost.castShadow = false;
  const spot = new THREE.Mesh(new THREE.CircleGeometry(R, 72), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false }));
  spot.position.set(0, Y, Z + .012); scene.add(spot);

  // Beams: a bright core inside a soft sleeve
  const core = new THREE.MeshBasicMaterial({ color: "#ff5264", toneMapped: false });
  const glow = new THREE.MeshBasicMaterial({ color: "#ff1c36", transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false });
  const beam = () => {
    const b = new THREE.Group();
    for (const [r, m] of [[.028, core], [.085, glow]]) {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 12), m); o.rotation.z = Math.PI / 2; o.position.x = .5; b.add(o);
    }
    scene.add(b); return b;
  };
  const lay = (b, x, z, len, turn = 0) => { b.position.set(x, H, z); b.rotation.y = turn; b.scale.x = len; };
  lay(beam(), -4.1, 0, 4.1); lay(beam(), 0, 0, 5, Math.PI / 2); lay(beam(), 0, 0, 2, -Math.PI / 2);
  const moving = beam();
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(R, .04, 1, 64, 1, true),
    new THREE.MeshBasicMaterial({ color: "#ff1c36", transparent: true, opacity: .09, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  const from = new THREE.Vector3(0, H, 2.1), to = new THREE.Vector3(0, Y, Z);
  cone.position.copy(from).lerp(to, .5); cone.scale.y = from.distanceTo(to);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  scene.add(cone);

  // Labels, pinned to the parts and hidden once the camera drops
  const labels = [["Laser, 633 nm", -6, 1.6, -.9], ["Fixed mirror", 2.1, 1, -5.1], ["Beam splitter", 1.9, 1, .95], ["Moving mirror", 5.6, 1.4, -1.7], ["Screen", -2.6, 1, 5]].map(([t, ...p]) => {
    const el = document.createElement("span"); el.textContent = t; view.append(el);
    return { el, p: new THREE.Vector3(...p) };
  });

  // Camera path: position, target. "wide" is how much width must stay in view.
  const path = [
    { p: [0, 21, .9], t: [0, 0, .1], wide: 18.6 },
    { p: [-9.5, 10.5, 14], t: [0, .6, .4], wide: 15 },
    { p: [-5.6, 3.6, 13.6], t: [0, 1.2, 2.4], wide: 9 },
    { p: [-1.5, 2.3, 12], t: [0, 1.7, 5], wide: 4.6 }
  ];
  const curve = k => new THREE.CatmullRomCurve3(path.map(s => new THREE.Vector3(...s[k])));
  const eye = curve("p"), aim = curve("t"), at = new THREE.Vector3(), tmp = new THREE.Vector3();
  let W = 0, Hh = 0;

  function render(p) {
    const s = p * p * (3 - 2 * p);
    eye.getPoint(s, cam.position); aim.getPoint(s, at);
    const i = Math.min(2, Math.floor(s * 3)), wide = path[i].wide + (path[i + 1].wide - path[i].wide) * (s * 3 - i);
    // Pull back until the needed width fits this frame
    const need = wide / 2 / (Math.tan(cam.fov * Math.PI / 360) * Math.min(cam.aspect, 1.35));
    tmp.copy(cam.position).sub(at).setLength(need);
    cam.position.copy(at).add(tmp);
    cam.lookAt(at);
    slide.position.z = -(+range.value) * .22;
    lay(moving, 0, 0, 5.4 + +range.value * .22);
    knob.rotation.x = +range.value * 1.5;
    tex.needsUpdate = true;
    gl.render(scene, cam);
    const seen = Math.max(0, 1 - p * 7);
    for (const { el, p: q } of labels) {
      tmp.copy(q).project(cam);
      el.style.transform = `translate(${(tmp.x + 1) / 2 * W}px, ${(1 - tmp.y) / 2 * Hh}px) translate(-50%, -50%)`;
      el.style.opacity = seen;
    }
  }

  // Scroll progress of whichever element is the sticky one at this width
  function progress() {
    const el = getComputedStyle(stage).position === "sticky" ? stage : stage.closest(".stage");
    const box = el.parentElement.getBoundingClientRect(), room = box.height - el.offsetHeight;
    return room < 40 ? 0 : Math.min(1, Math.max(0, -box.top / room));
  }

  let shown = 0, frame = 0, touched = false, visible = true;
  const setMirror = v => { range.value = v; range.dispatchEvent(new Event("input")); };
  function tick() {
    frame = 0;
    const goal = calm ? 0 : progress(), gap = goal - shown;
    shown = Math.abs(gap) < .0008 ? goal : shown + gap * .16;
    if (!touched && !calm) setMirror(1 + shown * 3);
    render(shown);
    if (shown !== goal) ask();
  }
  function ask() { if (!frame && visible) frame = requestAnimationFrame(tick); }

  range.addEventListener("pointerdown", () => { touched = true; });
  range.addEventListener("keydown", () => { touched = true; });
  range.addEventListener("input", ask);
  addEventListener("scroll", ask, { passive: true });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; ask(); }).observe(view);
  new ResizeObserver(() => {
    W = view.clientWidth; Hh = view.clientHeight;
    if (!W || !Hh) return;
    gl.setPixelRatio(Math.min(devicePixelRatio, 2));
    gl.setSize(W, Hh, false);
    cam.aspect = W / Hh; cam.updateProjectionMatrix();
    render(shown);
  }).observe(view);
  stage.classList.add("live");
  shown = calm ? 0 : progress();
  ask();
}
