import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { W, H, clamp } from "./sim.mjs";
import data from "../assets/Track.glb";
export async function createView(canvas) {
  const model = await new GLTFLoader().parseAsync(data.buffer, "");
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(0, W, H, 0, 1, 2400);
  cam.position.z = 1200;
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) return null;
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: true,
  });
  const light = new T.DirectionalLight(0xfff3dd, 1.42);
  light.position.set(-450, 780, 780);
  const rim = new T.DirectionalLight(0xffedcf, 0.65);
  rim.position.set(420, 580, 280);
  scene.add(light, rim, new T.HemisphereLight(0xfff5ed, 0xb399a4, 0.55));
  const gen = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment();
  scene.environment = gen.fromScene(room, 0.025).texture;
  scene.environmentIntensity = 0.48;
  room.dispose();
  gen.dispose();
  model.scene.traverse((o) => {
    if (!o.isMesh) return;
    const mat = o.material;
    if (mat.name === "LED" || mat.name.startsWith("Amber")) {
      mat.emissive.copy(mat.color);
      mat.emissiveIntensity = mat.name === "LED" ? 1.4 : 0.46;
    }
    if (mat.name === "Visor") {
      mat.envMapIntensity = 0.16;
    }
    if (mat.name === "Porcelain") {
      mat.color.multiplyScalar(0.8);
      mat.roughness = 0.4;
    }
    if (mat.name === "Ocean" || mat.name === "Rose") {
      o.scale.x = 1.04;
      o.position.x = mat.name === "Ocean" ? 1 : -1;
      o.position.z = 2;
      mat.envMapIntensity = 0.25;
    }
    if (o.name === "Spark") {
      o.position.z += 5;
      o.scale.x = 1.3;
    }
    if (mat.name === "Cobalt" && o.name === "Drive") {
      o.scale.y = 1.04;
      o.position.y = -2;
    }
    if (o.name === "Seal") o.scale.setScalar(0.9);
    if (mat.name === "Slot") mat.color.multiplyScalar(0.32);
  });
  function make(id, n) {
    return Array.from({ length: n }, () => {
      const obj = model.scene.getObjectByName(id).clone();
      obj.position.set(0, 0, 0);
      scene.add(obj);
      return obj;
    });
  }
  const [puck] = make("Puck", 1),
    coins = make("Beacon", 6),
    rails = make("Bumper", 4);
  const part = (name) => puck.getObjectByName(name);
  const LED = part("EyeL").material;
  const eyes = ["L", "R"].map((s) => ({
    eye: part("Eye" + s),
    happy: part("Joy" + s),
    cheek: part("Cheek" + s),
  }));
  function resize() {
    const w = clamp(
      Math.round(canvas.clientWidth * Math.max(1.38, devicePixelRatio)),
      900,
      2160,
    );
    if (canvas.width !== w) renderer.setSize(w, Math.round((w * H) / W), false);
  }
  resize();
  let state = "";
  return (p, level, gems, time, flash, lean, reduced, face, gaze, impact) => {
    resize();
    const blink = !reduced && time % 5.4 < 0.11;
    const key = [
      p.x,
      p.y,
      lean,
      blink,
      face,
      gaze,
      impact,
      level.rails.length,
      gems.join(),
      flash.join(),
      canvas.width,
    ].join(":");
    if (state === key) return;
    state = key;
    puck.position.set(p.x, H - p.y, 110);
    const joy = face === "joy",
      unsure = face === "puzzled" || face === "guess",
      squint = face === "rush" || face === "focus",
      braking = face === "brake";
    puck.rotation.z = 0.14 + lean + (unsure ? -0.32 : joy ? 0.09 : 0);
    const squash = impact * 0.12;
    puck.scale.set(1 + squash, 1 - squash, 1);
    const tint = unsure ? 0xffb531 : braking ? 0xff815f : 0x18ecff;
    LED.color.setHex(tint);
    LED.emissive.setHex(tint);
    part("Pout").visible = unsure || braking;
    part("Smile").visible = !unsure && !braking;
    for (const [i, { eye, happy, cheek }] of eyes.entries()) {
      const s = i ? 1 : -1;
      happy.visible = joy;
      cheek.visible = joy || face === "idle" || unsure;
      cheek.scale.setScalar(joy ? 1.26 : 0.8);
      eye.visible = !joy;
      eye.scale.y =
        blink || braking ? 0.17 : squint ? 0.68 : unsure && i ? 0.54 : 1;
      eye.rotation.z = squint ? s * -0.34 : 0;
      eye.position.set(
        s * 19 + Math.cos(gaze) * 4,
        -7 - Math.sin(gaze) * 4 + (unsure && i ? 2 : 0),
        90,
      );
    }
    for (const [i, rail] of rails.entries()) {
      rail.visible = i < level.rails.length;
      if (rail.visible) {
        const [x, y, a] = level.rails[i];
        rail.position.set(x, H - y, 8);
        rail.rotation.z = -a;
        rail.scale.setScalar(1 + (flash[i] || 0) * 0.07);
      }
    }
    for (const [i, coin] of coins.entries()) {
      coin.visible = i < gems.length;
      if (coin.visible) coin.position.set(gems[i][0], H - gems[i][1], 0);
    }
    renderer.render(scene, cam);
  };
}
