import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import rover from "../assets/Invention.glb";
import { course, parts } from "./invent-physics.mjs";
export async function makeBench(box, reduce) {
  const canvas = box.querySelector("canvas");
  if (!canvas.getContext("webgl2", { alpha: true, antialias: true }))
    return flat(box);
  const r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  r.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene(),
    pm = new T.PMREMGenerator(r),
    env = new RoomEnvironment();
  scene.environment = pm.fromScene(env).texture;
  scene.environmentIntensity = 0.64;
  pm.dispose();
  env.dispose();
  const key = new T.DirectionalLight(0xffeed6, 2.25);
  key.position.set(3, 6, 4);
  const rim = new T.DirectionalLight(0x83eaff, 2.5);
  rim.position.set(-3, 4, -5);
  const camera = new T.OrthographicCamera(-4, 4, 3, -3, 0.01, 80);
  const car = (await new GLTFLoader().parseAsync(rover.buffer, "")).scene;
  scene.add(key, rim, car);
  const pilot = car.getObjectByName("Pilot"),
    wheels = [],
    eyes = [],
    slots = {};
  car.traverse((o) => {
    if (o.name.startsWith("Wheel")) wheels.push(o);
    if (o.name.startsWith("Eye")) eyes.push(o);
    if (o.isMesh && o.material.name === "Light")
      o.material.emissive.setHex(0x00cccc);
    for (const k of Object.keys(parts))
      if (o.name.startsWith(k === "grip" ? "Tread" : k))
        (slots[k] ??= []).push(o);
  });
  const bench = new T.Group(),
    road = new T.Group();
  scene.add(bench, road);
  function add(parent, geo, col, x, y, z, metal = 0.2) {
    const obj = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color: col,
        metalness: metal,
        roughness: 0.39,
      }),
    );
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  const block = (p, c, x, y, z, w, h, d) =>
    add(p, new T.BoxGeometry(w, h, d), c, x, y, z);
  const disk = (p, c, x, y, z, r, h) =>
    add(p, new T.CylinderGeometry(r, r, h, 96), c, x, y, z, 0.44);
  const navy = 0x102448,
    gold = 0xffad38,
    mint = 0x26ffde;
  disk(bench, navy, 0, -0.55, 0, 3.16, 0.83);
  disk(bench, gold, 0, -0.18, 0, 3.21, 0.13);
  disk(bench, 0x173665, 0, -0.085, 0, 3.12, 0.14).material.envMapIntensity =
    0.16;
  const felt = disk(bench, 0x063047, 0, -0.019, 0, 2.83, 0.036);
  felt.material.metalness = 0;
  felt.material.roughness = 1;
  felt.material.envMapIntensity = 0.12;
  for (const rad of [2.05, 2.67, 3.03]) {
    let ring = add(
      bench,
      new T.TorusGeometry(rad, 0.014, 8, 120),
      rad === 3.03 ? gold : mint,
      0,
      0.003,
      0,
    );
    ring.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 72; i++) {
    let a = (Math.PI * i) / 36;
    block(
      bench,
      i % 6 ? 0x9bbfcc : gold,
      2.88 * Math.sin(a),
      0.006,
      2.88 * Math.cos(a),
      0.033,
      0.023,
      i % 6 ? 0.092 : 0.186,
    ).rotation.y = a;
  }
  const plume = add(
    car,
    new T.ConeGeometry(0.23, 1, 24),
    0xff8613,
    -2.33,
    1.55,
    0,
  );
  plume.rotation.z = Math.PI / 2;
  plume.material.emissive.setHex(0xff6600);
  const shade = add(scene, new T.CircleGeometry(1, 60), 0x00101a, 0, 0.018, 0);
  shade.material.envMapIntensity = 0;
  shade.material.metalness = 0;
  shade.material.roughness = 1;
  shade.rotation.x = -Math.PI / 2;
  shade.material.transparent = true;
  shade.material.opacity = 0.59;
  const decks = [0, 1].map((n) => {
    const g = new T.Group();
    road.add(g);
    block(g, navy, 0, -0.54, 0, 1, 1, 3.45);
    block(g, 0x407283, 0, -0.06, 0, 1, 0.12, 3.39);
    block(g, gold, 0, -0.23, 1.73, 1, 0.1, 0.07);
    for (let i = -4; i <= 4; i++)
      block(g, 0xfff1ba, i / 9, 0.013, 0, 0.05, 0.012, 0.078);
    return g;
  });
  const stripe = block(road, mint, 0, 0.012, 0, 1, 0.02, 3.38);
  stripe.material.emissive.setHex(0x00876e);
  const press = new T.Group();
  road.add(press);
  block(press, navy, 6.8, 1.45, -1.4, 2.4, 3, 0.5);
  block(press, 0xf3651b, 6.8, 3.13, 0, 2.5, 0.42, 3.7);
  for (let i = 0; i < 6; i++)
    block(
      press,
      navy,
      5.81 + i * 0.39,
      3.13,
      1.86,
      0.17,
      0.4,
      0.04,
    ).rotation.z = -0.35;
  const bolt = new T.Group();
  road.add(bolt);
  add(bolt, new T.CylinderGeometry(0.42, 0.42, 0.29, 6), gold, 0, 0.23, 0);
  disk(bolt, gold, 0, -0.08, 0, 0.206, 0.55);
  for (let i = 0; i < 4; i++)
    disk(bolt, gold, 0, -0.3 + i * 0.113, 0, 0.24, 0.063);
  const cargo = block(car, 0xffbe3c, -0.94, 1.58, 0.57, 0.64, 0.66, 0.64);
  block(cargo, navy, 0, 0, 0, 0.17, 0.674, 0.658);
  const finish = block(road, gold, 16, 1.3, -1, 0.09, 2.6, 0.09);
  block(finish, mint, 0.54, 1, 0, 1.04, 0.69, 0.08);
  let w, h;
  box.dataset.render = "three";
  return (v, s, yaw, t, flash) => {
    if (w !== box.clientWidth || h !== box.clientHeight) {
      w = box.clientWidth;
      h = box.clientHeight;
      r.setSize(w, h, false);
    }
    const n = v.n,
      c = course(n, v.a, v.offset),
      x = s?.x || 0,
      y = s ? s.y - 0.45 : 0;
    plume.visible = !!s?.fired && !!n && s.vy > 0 && v.a.includes("boost");
    plume.scale.y = reduce ? 1 : 1 + 0.21 * Math.sin(t * 24);
    const size = s
      ? Math.max(6.9, (13 * h) / w)
      : Math.max(4.98, (6.65 * h) / w);
    camera.top = size / 2;
    camera.bottom = -size / 2;
    camera.right = (size * w) / h / 2;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    let focus = s ? Math.min(13, x + 2.2) : 0,
      up = s ? 1.55 + Math.max(0, y * 0.52) : 1.04;
    camera.position.set(focus + (s ? 1.5 : 7), up + (s ? 3.5 : 4.6), 10);
    camera.lookAt(focus, up, 0);
    car.position.set(x, y + (s || reduce ? 0 : flash * 0.1), 0);
    car.rotation.y = s ? 0 : yaw;
    car.rotation.z = s ? Math.max(-0.23, Math.min(0.23, s.vy * 0.027)) : 0;
    bench.visible = !s;
    road.visible = !!s;
    for (const [k, objects] of Object.entries(slots))
      for (const o of objects) {
        o.visible = v.a.includes(k);
        o.scale.setScalar(
          !reduce && flash && k === v.last ? 1 + 0.23 * flash : 1,
        );
      }
    slots.boost[0].rotation.z = v.high ? 0.64 : 0.12;
    for (const wh of wheels) wh.rotation.z = -x / 0.45;
    const dance = !reduce && s?.ok ? Math.sin(t * 10) : 0;
    pilot.rotation.y =
      (s?.done && !s.ok ? -0.3 : -0.51) +
      dance * 0.32 +
      (reduce ? 0 : Math.sin(t * 1.6) * 0.073);
    pilot.rotation.z = dance * 0.2 + (s?.done && !s.ok ? -0.17 : 0);
    pilot.position.y =
      1.23 + Math.abs(dance) * 0.19 + (reduce ? 0 : 0.022 * Math.sin(t * 3));
    for (const eye of eyes) eye.scale.y = !reduce && t % 3.5 < 0.115 ? 0.08 : 1;
    shade.position.x = x;
    shade.scale.set(1.88, 1.22, 1);
    shade.visible = !s || !n || x < c.edge || x > c.far;
    if (s) {
      decks[0].scale.x = n ? c.edge + 6 : 30;
      decks[0].position.x = decks[0].scale.x / 2 - 6;
      decks[1].visible = !!n;
      decks[1].scale.x = 14;
      decks[1].position.x = c.far + 7;
      stripe.scale.x = c.hi - c.lo;
      stripe.position.x = (c.hi + c.lo) / 2;
      press.visible = bolt.visible = !n;
      bolt.position.set(
        s.grab ? x + 2.23 : 7.4,
        s.grab ? 1.41 : 0.59,
        s.grab ? 0 : 1.19,
      );
      bolt.rotation.y = t * 2;
      cargo.material.color.setHex(
        n === 1 ? mint : s.why === "hard" ? 0xff4533 : gold,
      );
    }
    cargo.visible = !!s && !!n;
    r.render(scene, camera);
  };
}
export function flat(box) {
  box.dataset.render = "canvas";
  const cv = box.lastElementChild;
  cv.hidden = false;
  const g = cv.getContext("2d");
  return (v, s, yaw) => {
    cv.width = box.clientWidth * 2;
    cv.height = box.clientHeight * 2;
    const c = course(v.n, v.a, v.offset),
      d = Math.min(cv.width / (s ? 20 : 7), cv.height / (s ? 10 : 5));
    g.translate(s ? 2 * d : cv.width / 2, cv.height * 0.72);
    g.scale(d, d);
    function rect(x, y, w, h, color) {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    }
    rect(-3, 0, s ? (v.n ? c.edge + 3 : 21) : 6, 0.44, "#407992");
    if (s) {
      rect(c.far, 0, 8, 0.44, "#407992");
      rect(c.lo, 0, c.hi - c.lo, 0.23, "#48ffdb");
      if (!v.n) rect(s.grab ? s.x + 1.42 : 7.25, -0.65, 0.41, 0.59, "orange");
      g.translate(s.x, 0.45 - s.y);
    } else g.scale(Math.cos(yaw) < 0 ? -1 : 1, 1);
    rect(-1.6, -1.22, 3.2, 1, "orange");
    rect(-0.65, -2.25, 1.3, 1.12, "ivory");
    rect(-0.43, -2.03, 1.05, 0.52, "#123");
    for (const x of [-1, 1]) {
      g.fillStyle = v.a.includes("grip") ? "teal" : "#06172a";
      g.beginPath();
      g.arc(x, -0.44, 0.44, 0, 7);
      g.fill();
      rect(x * 0.23, -1.91, 0.12, 0.22, "cyan");
    }
    v.a.forEach((k, i) => {
      g.font = "bold .34px sans-serif";
      rect(i - 1.47, -1, 0.89, 0.48, "#123");
      g.fillStyle = "white";
      g.fillText(k.slice(0, 3), i - 1.35, -0.63);
    });
  };
}
