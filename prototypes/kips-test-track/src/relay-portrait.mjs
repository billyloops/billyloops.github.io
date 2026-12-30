import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import model from "../assets/Workshop.glb";
export async function portrait(canvas, reduced, getPose) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!gl) return;
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: true,
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.955;
  const root = (await new GLTFLoader().parseAsync(model.buffer, "")).scene;
  const pip = root.getObjectByName("Pip");
  pip.removeFromParent();
  pip.position.set(0, 0, 0);
  pip.rotation.set(0, 0, 0);
  pip.scale.set(1, 1, 0.96);
  const part = (n) => pip.getObjectByName(n),
    neck = part("Neck");
  const changed = new Set();
  pip.traverse((o) => {
    if (!o.isMesh || changed.has(o.material)) return;
    const m = o.material;
    changed.add(m);
    if (m.name === "Smoked glass") {
      m.envMapIntensity = 0.08;
      m.roughness = 0.17;
      m.color.setHex(0x010613);
    }
    if (m.name === "Pearl") {
      m.color.setHex(0xe9e4de);
      m.roughness = 0.36;
      m.envMapIntensity = 0.41;
    }
    if (["Loop red", "Loop blue"].includes(m.name)) {
      m.envMapIntensity = 0.24;
      m.roughness = 0.42;
      m.toneMapped = false;
      m.polygonOffset = true;
      m.polygonOffsetFactor = -1;
    }
    if (["Honey", "Saffron", "Electrum"].includes(m.name)) {
      m.color.multiplyScalar(1.13);
      m.toneMapped = false;
    }
    if (m.name === "Diode") {
      m.emissiveIntensity = 1.6;
      m.toneMapped = false;
    }
  });
  const lamp = part("StopLamp");
  lamp.material = lamp.material.clone();
  const iris = ["L", "R"].map((c) => part("Iris" + c));
  const scene = new T.Scene();
  scene.add(pip);
  const cam = new T.OrthographicCamera(-160, 160, 100, -100, 1, 2500);
  cam.up.set(0, 0, 1);
  const key = new T.DirectionalLight(0xffebdf, 1.95),
    rim = new T.DirectionalLight(0xffc681, 2.55),
    fill = new T.DirectionalLight(0x8edbff, 0.64),
    hemi = new T.HemisphereLight(0xfffcf4, 0x71376a, 0.54);
  key.position.set(-5, -4, 8);
  rim.position.set(2, 5, 2);
  fill.position.set(7, -6, 2);
  hemi.position.set(0, 0, 1);
  scene.add(key, rim, fill, hemi);
  const env = new RoomEnvironment(),
    gen = new T.PMREMGenerator(renderer);
  scene.environment = gen.fromScene(env, 0.035).texture;
  scene.environmentIntensity = 0.41;
  env.dispose();
  gen.dispose();
  let seen = "",
    w = 0,
    h = 0,
    time = -1,
    old = "",
    last = -100;
  function draw(ms) {
    if (document.hidden) return;
    const W = canvas.clientWidth,
      H = canvas.clientHeight;
    if (W < 2 || H < 2) return;
    const { mood, used, lookX, lookY } = getPose();
    const pose = [mood, used, lookX, lookY].join(":");
    if (
      W === w &&
      H === h &&
      ((reduced && pose === seen) ||
        (!reduced && mood === old && ms - time < 38))
    )
      return;
    const mobile = matchMedia("(max-width:850px)").matches && W / H < 1.45;
    if (w !== W || h !== H) {
      const scale = Math.max(1.6, Math.min(devicePixelRatio, 2.5));
      renderer.setSize(W * scale, H * scale, false);
      w = W;
      h = H;
      const ratio = w / h,
        height = Math.max(mobile ? 190 : 181, (mobile ? 218 : 208) / ratio);
      cam.left = (-height * ratio) / 2;
      cam.right = -cam.left;
      cam.top = height / 2;
      cam.bottom = -height / 2;
      const center = mobile ? 71 : 72;
      cam.position.set(0, -550, center + 90);
      cam.lookAt(0, 0, center);
      cam.updateProjectionMatrix();
    }
    if (mood !== old) {
      last = ms;
      old = mood;
    }
    time = ms;
    seen = pose;
    const t = reduced ? 0 : ms / 1000,
      joy = mood === "lit" || mood === "win",
      think = mood === "ask",
      miss = mood === "miss",
      move = mood === "shoot";
    const q = reduced ? 1 : Math.min(1, (ms - last) / 700);
    const hop = joy ? Math.sin(Math.PI * q) * 12 : 0;
    const gaze = mood === "coach" || move,
      look = gaze
        ? -0.21 + lookX * 0.19
        : think
          ? -0.135
          : miss
            ? -0.24
            : -0.05;
    const follow = reduced ? 1 : 0.26;
    neck.rotation.y +=
      ((think ? -0.155 : miss ? 0.105 : joy ? -0.1 * Math.sin(q * 7) : -0.02) +
        0.021 * Math.sin(t * 2.7) -
        neck.rotation.y) *
      follow;
    neck.rotation.x +=
      ((gaze ? 0.04 + 0.13 * lookY : joy ? 0.018 : miss ? 0.19 : 0.056) +
        0.012 * Math.sin(t * 2.2) -
        neck.rotation.x) *
      follow;
    neck.rotation.z +=
      (look + 0.038 * Math.sin(1.24 * t) - neck.rotation.z) * follow;
    part("BrowL").visible = think;
    part("BrowR").visible = miss;
    part("Worry").visible = miss;
    part("Wonder").visible = think;
    lamp.material.color.setHex(used ? 0x3d4961 : 0x67fff6);
    lamp.material.emissiveIntensity = used ? 0 : 1.75;
    lamp.material.toneMapped = !used;
    pip.position.z = hop + Math.sin(t * 2.35) * 1.26;

    part("Grin").visible = joy;
    for (const [i, c] of ["L", "R"].entries()) {
      const eye = iris[i];
      eye.visible = !joy;
      part("Laugh" + c).visible = joy;
      part("Blush" + c).visible = joy;
      eye.position.x = (i ? 20 : -20) + (gaze ? lookX * 3.1 : think ? -1 : 0);
      eye.position.z = 46 - (gaze ? 3.2 * lookY : think ? -1 : 0);
      eye.scale.z =
        !reduced && t % 4.23 > 4.1
          ? 1.5
          : miss
            ? 7.2
            : think && i === 0
              ? 10.2
              : 12.5;
      part("Receiver" + c).rotation.x = 0.074 * Math.sin(4 * t + i * 2);
    }
    renderer.render(scene, cam);
    canvas.dataset.ready = "true";
  }
  let active = true,
    frame = 0;
  const tick = (t) => {
    frame = 0;
    if (!active || !canvas.offsetWidth || document.hidden) return;
    draw(t);
    frame = requestAnimationFrame(tick);
  };
  canvas.addEventListener("webglcontextlost", () => {
    active = false;
    delete canvas.dataset.ready;
  });
  const play = () => {
    if (!frame && active) frame = requestAnimationFrame(tick);
  };
  document.addEventListener("visibilitychange", play);
  play();
  return play;
}
