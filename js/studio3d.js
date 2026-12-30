// A car in a dark studio that you can turn and zoom, on the headlight page.
// The body is adapted from an openly licensed model. See models/README.md.
// Without WebGL, the still picture in the page stays in place.
import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader, OrbitControls, RoomEnvironment, MeshoptDecoder } from "./vendor/three-addons.min.js";

const view = document.getElementById("studio");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const chip = view.parentElement.querySelector(".drag");
const zoom = view.parentElement.querySelector(".zoom");
const hide = () => { if (chip) chip.hidden = true; if (zoom) zoom.hidden = true; view.removeAttribute("tabindex"); };

let gl;
try { gl = new THREE.WebGLRenderer({ antialias: true }); } catch { hide(); }
if (gl) {
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); start().catch(hide); } }, { rootMargin: "500px" });
  near.observe(view);
}

// The three LED lenses on one side, in meters
const LENS = [[0.59, 0.609, 1.801], [0.66, 0.611, 1.769], [0.73, 0.613, 1.734]];
const CLEAR = ["glass", "lens", "tailglass", "led", "drl", "tail"];

// Small repeating pictures, drawn here so there is nothing extra to download
function texture(w, h, paint, repeat) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  paint(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  return t;
}
const grain = (g, w, h) => {
  const d = g.createImageData(w, h);
  for (let i = 0; i < d.data.length; i += 4) { const v = 120 + Math.random() * 110; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  // A few soft blotches, like polished concrete
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 70, s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, `rgba(${Math.random() < .5 ? "60,60,60" : "230,230,230"},.16)`); s.addColorStop(1, "rgba(128,128,128,0)");
    g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
};
const glow = (g, w) => {
  const s = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  s.addColorStop(0, "rgba(255,255,255,1)"); s.addColorStop(.18, "rgba(255,255,255,.34)"); s.addColorStop(.5, "rgba(255,255,255,.07)"); s.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = s; g.fillRect(0, 0, w, w);
};

function materials() {
  const P = o => new THREE.MeshPhysicalMaterial(o);
  return {
    paint: P({ color: "#b80510", metalness: .45, roughness: .34, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.1 }),
    trim: P({ color: "#070708", metalness: 0, roughness: .22, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: .8 }),
    plastic: P({ color: "#0b0c0d", metalness: 0, roughness: .62, envMapIntensity: .6 }),
    glass: P({ color: "#05070a", metalness: 0, roughness: .03, clearcoat: 1, clearcoatRoughness: .02, transparent: true, opacity: .93, depthWrite: false, envMapIntensity: .6 }),
    lens: P({ color: "#aab4c0", metalness: 0, roughness: .02, clearcoat: 1, clearcoatRoughness: .02, transparent: true, opacity: .13, depthWrite: false }),
    chrome: P({ color: "#c4c9d0", metalness: 1, roughness: .16 }),
    rim: P({ color: "#2b2d31", metalness: 1, roughness: .34, envMapIntensity: 1.25, side: THREE.DoubleSide }),
    rubber: P({ color: "#0c0c0d", metalness: 0, roughness: .93, envMapIntensity: .6 }),
    disc: P({ color: "#8f949b", metalness: 1, roughness: .36 }),
    caliper: P({ color: "#b80f18", metalness: 0, roughness: .32, clearcoat: 1, clearcoatRoughness: .1 }),
    mirror: P({ color: "#dfe5ec", metalness: 1, roughness: .02 }),
    inside: P({ color: "#0e0f11", metalness: 0, roughness: .8, envMapIntensity: .5, side: THREE.DoubleSide }),
    drl: P({ color: "#eef4ff", emissive: "#e6efff", emissiveIntensity: 2.6, roughness: .15 }),
    led: P({ color: "#ffffff", emissive: "#f2f7ff", emissiveIntensity: 7, roughness: .1 }),
    tail: P({ color: "#3a0205", emissive: "#ff0a14", emissiveIntensity: 2.4, roughness: .15, clearcoat: 1 }),
    tailglass: P({ color: "#1c0305", metalness: 0, roughness: .04, clearcoat: 1, transparent: true, opacity: .42, depthWrite: false }),
    reflector: P({ color: "#4a0508", emissive: "#ff0a12", emissiveIntensity: .25, roughness: .2, clearcoat: 1 }),
    signal: P({ color: "#c2560a", emissive: "#ff7a10", emissiveIntensity: .35, roughness: .2, clearcoat: 1 }),
  };
}

async function start() {
  const file = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL("../models/car.glb", import.meta.url).href);
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = .9;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.VSMShadowMap; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene(), dark = new THREE.Color("#0b0c0e");
  scene.background = dark;
  const pmrem = new THREE.PMREMGenerator(gl);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .62; pmrem.dispose();

  // Key light, high and to one side, with a soft shadow
  const key = new THREE.DirectionalLight("#fff4e6", 3.6);
  key.position.set(-4.6, 5.6, -.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 2, far: 16 });
  key.shadow.radius = 7; key.shadow.blurSamples = 20; key.shadow.bias = -.0004; key.shadow.normalBias = .02;
  const rim = new THREE.DirectionalLight("#e4ecfa", 1); rim.position.set(-5, 3.5, -5);
  scene.add(key, rim);

  const rough = texture(512, 512, grain, [20, 20]);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 96), new THREE.MeshPhysicalMaterial({
    color: "#34353a", roughness: .7, roughnessMap: rough, bumpMap: rough, bumpScale: .3, metalness: 0, envMapIntensity: .12, transparent: true,
    alphaMap: texture(256, 256, (g, w) => {
      const s = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      s.addColorStop(.16, "#fff"); s.addColorStop(.4, "#777"); s.addColorStop(.75, "#111"); s.addColorStop(1, "#000");
      g.fillStyle = s; g.fillRect(0, 0, w, w); }, [1, 1]) }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // Darker right under the car, where little light reaches
  const under = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 6), new THREE.MeshBasicMaterial({
    color: "#000", transparent: true, depthWrite: false, opacity: .95, alphaMap: texture(256, 256, (g, w) => {
      g.fillStyle = "#000"; g.fillRect(0, 0, w, w); g.filter = "blur(20px)"; g.fillStyle = "#fff"; g.fillRect(w * .19, w * .14, w * .62, w * .72); }, [1, 1]) }));
  under.rotation.x = -Math.PI / 2; under.position.set(0, .004, 0); under.renderOrder = 1; scene.add(under);

  const kit = materials(), car = file.scene;
  car.traverse(o => {
    if (!o.isMesh) return;
    const name = o.material.name; o.material = kit[name] || kit.plastic;
    o.castShadow = !CLEAR.includes(name); o.receiveShadow = !CLEAR.includes(name);
    if (o.material.transparent) o.renderOrder = 5;
  });
  scene.add(car);

  // Light from the lamps: a halo on each lens and a pool on the floor
  const halo = texture(128, 128, glow, [1, 1]);
  const flare = (x, y, z, size, color, a) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: a }));
    s.position.set(x, y, z); s.scale.setScalar(size); s.renderOrder = 6; scene.add(s); return s;
  };
  const front = [], back = [];
  for (const s of [-1, 1]) {
    for (const [x, y, z] of LENS) front.push(flare(x * s, y, z + .05, .26, "#cfe2ff", .6));
    back.push(flare(s * .56, .745, -2.19, .4, "#ff2030", .4));
    const beam = new THREE.SpotLight("#e6f0ff", 9, 9, .5, .9, 1.6);
    beam.position.set(s * .66, .62, 2.05); beam.target.position.set(s * .75, 0, 5.4); scene.add(beam, beam.target);
  }

  const cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
  view.replaceChildren(gl.domElement);
  const orbit = new OrbitControls(cam, gl.domElement);
  orbit.target.set(0, .55, 0); orbit.enableDamping = !calm; orbit.dampingFactor = .07; orbit.enablePan = false;
  orbit.rotateSpeed = .75; orbit.zoomSpeed = .7; orbit.minPolarAngle = .5; orbit.maxPolarAngle = 1.5;
  // One finger sideways turns the car, and up or down still scrolls the page
  gl.domElement.style.touchAction = "pan-y";
  // The wheel scrolls the page until the car is clicked
  orbit.enableZoom = matchMedia("(pointer: coarse)").matches;
  view.addEventListener("pointerdown", () => { orbit.enableZoom = true; });
  view.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !e.buttons) orbit.enableZoom = false; });

  let fit = 1, visible = false, frame = 0, turned = calm ? 9 : 0, last = 0;
  const place = (yaw, pitch, far) => cam.position.setFromSphericalCoords(far * fit, pitch, yaw).add(orbit.target);
  function draw() {
    // The halos fade when a lamp points away
    const f = cam.position.z - 2.2, n = cam.position.length() || 1;
    for (const s of front) s.material.opacity = .62 * Math.max(0, Math.min(1, f / n * 1.6));
    for (const s of back) s.material.opacity = .42 * Math.max(0, Math.min(1, (-cam.position.z - 1.4) / n * 1.8));
    gl.render(scene, cam);
  }
  function tick(now) {
    frame = 0;
    const dt = Math.min(.2, (now - last) / 1000 || 0); last = now;
    orbit.autoRotate = turned < 1; if (orbit.autoRotate) { turned += dt / 7; orbit.autoRotateSpeed = -2.2 * Math.sin(Math.PI * Math.min(1, turned)); }
    const moved = orbit.update(dt); draw();
    if (visible && (moved || orbit.autoRotate)) ask();
  }
  function ask() { if (!frame) frame = requestAnimationFrame(tick); }
  const took = () => { turned = 9; chip?.classList.add("used"); };
  orbit.addEventListener("start", took); orbit.addEventListener("change", ask);

  const step = (yaw, pitch, by) => {
    took();
    const s = new THREE.Spherical().setFromVector3(cam.position.clone().sub(orbit.target));
    s.theta += yaw; s.phi = THREE.MathUtils.clamp(s.phi + pitch, orbit.minPolarAngle, orbit.maxPolarAngle);
    s.radius = THREE.MathUtils.clamp(s.radius * by, orbit.minDistance, orbit.maxDistance);
    cam.position.setFromSpherical(s).add(orbit.target); ask();
  };
  view.addEventListener("keydown", e => {
    const d = { ArrowLeft: [-.2, 0, 1], ArrowRight: [.2, 0, 1], ArrowUp: [0, -.1, 1], ArrowDown: [0, .1, 1], "+": [0, 0, .87], "=": [0, 0, .87], "-": [0, 0, 1.15] }[e.key];
    if (!d || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); step(...d);
  });
  zoom?.addEventListener("click", e => { const b = e.target.closest("button"); if (b) step(0, 0, b.dataset.zoom === "in" ? .85 : 1.18); });

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) ask(); }).observe(view);
  let first = true;
  new ResizeObserver(() => {
    const w = view.clientWidth, h = view.clientHeight;
    if (!w || !h) return;
    gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    const was = fit; fit = Math.max(1, 1.3 / cam.aspect);
    orbit.minDistance = 3.6 * Math.min(fit, 1.3); orbit.maxDistance = 10 * fit;
    if (first) { place(.98, 1.4, 8); first = false; } else cam.position.sub(orbit.target).multiplyScalar(fit / was).add(orbit.target);
    orbit.update(); draw();
  }).observe(view);
  window.studioView = { cam, orbit, draw, step };
}
