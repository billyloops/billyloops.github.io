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
  const eyelids = [];
  puck.traverse((o) => {
    if (o.material?.name === "LED") eyelids.push(o);
  });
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
  return (p, level, gems, time, flash, lean, reduced) => {
    resize();
    const blink = !reduced && time % 5.4 < 0.11;
    const key = [
      p.x,
      p.y,
      lean,
      blink,
      level.rails.length,
      gems.join(),
      flash.join(),
      canvas.width,
    ].join(":");
    if (state === key) return;
    state = key;
    puck.position.set(p.x, H - p.y, 110);
    puck.rotation.z = 0.14 + lean;
    for (const o of eyelids) o.scale.y = blink ? 0.13 : 1;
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
