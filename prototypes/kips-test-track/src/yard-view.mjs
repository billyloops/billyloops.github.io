import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import R from "@dimforge/rapier3d-compat/rapier.es.js";
import { initPhysics } from "./invent-physics.mjs";
import rover from "../assets/Invention.glb";
import yard from "../assets/Backyard.glb";
import {
  base,
  dist,
  stops,
  logs,
  height,
  wet,
  clamp,
  samples,
} from "./yard-road.mjs";
import { map } from "./yard-map.mjs";
const pi = Math.PI;
function batch(group) {
  const groups = new Map();
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (!o.isMesh) return;
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material).push(o.geometry.clone().applyMatrix4(o.matrixWorld));
  });
  const g = new T.Group();
  for (const [m, geos] of groups) {
    const mesh = new T.Mesh(mergeGeometries(geos), m);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    geos.forEach((x) => x.dispose());
  }
  return g;
}
export async function createYard(canvas, low, reduce) {
  if (!canvas.getContext("webgl2", { antialias: true })) {
    canvas.hidden = true;
    low.hidden = false;
    return (g, t) => map(low, g, true);
  }
  const render = new T.WebGLRenderer({ canvas, antialias: true });
  render.setPixelRatio(Math.min(devicePixelRatio || 1, 1.55));
  render.shadowMap.enabled = true;
  render.shadowMap.type = T.PCFSoftShadowMap;
  render.shadowMap.autoUpdate = false;
  render.shadowMap.needsUpdate = true;
  const loader = new GLTFLoader();
  const [world, car] = await Promise.all(
    [yard, rover]
      .map(async (bytes) => (await loader.parseAsync(bytes.buffer, "")).scene)
      .concat(initPhysics()),
  );
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(52, 1, 0.09, 145);
  scene.background = new T.Color(0x98e4fa);
  scene.fog = new T.FogExp2(0xffeed0, 0.017);
  const sun = new T.DirectionalLight(0xffedc4, 2.46);
  sun.position.set(-26, 52, 23);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -48,
    right: 48,
    top: 48,
    bottom: -48,
    near: 1,
    far: 120,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00037;
  sun.shadow.normalBias = 0.03;
  world.traverse((o) => {
    if (o.isMesh) {
      o.material.flatShading = true;
      o.material.side = T.DoubleSide;
    }
  });
  scene.add(
    batch(world),
    car,
    sun,
    new T.HemisphereLight(0xfff9ef, 0xffd09f, 1.52),
  );
  const wheels = [],
    eyes = [],
    pilot = car.getObjectByName("Pilot"),
    mods = {};
  car.traverse((o) => {
    if (o.name.startsWith("Wheel")) wheels.push(o);
    if (o.name.startsWith("Eye")) eyes.push(o);
    for (const k of ["Tread", "boost", "magnet", "wing", "battery", "eye"])
      if (o.name.startsWith(k)) (mods[k] ??= []).push(o);
    if (!o.isMesh) return;
    o.castShadow = false;
    if (o.material.name === "Light") o.material.emissive.setHex(0x00d4d7);
    if (o.material.name === "Glass") o.material.color.setHex(0x061331);
  });
  function mesh(parent, geo, color, x, y, z, basic = false) {
    let o = new T.Mesh(
      geo,
      basic
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshStandardMaterial({ color, roughness: 0.79 }),
    );
    o.position.set(x, y, z);
    parent.add(o);
    o.receiveShadow = !basic;
    return o;
  }
  const box = (p, x, y, z, w, h, d, c) =>
    mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z);
  const ball = (p, x, y, z, w, h, d, c) => {
    let o = mesh(p, new T.SphereGeometry(1, 12, 8), c, x, y, z);
    o.scale.set(w, h, d);
    return o;
  };
  const cylinder = (p, x, y, z, a, b, h, c) =>
    mesh(p, new T.CylinderGeometry(a, b, h, 20), c, x, y, z);
  let seed = 7231;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const props = new T.Group();
  for (let i = 0; i < 24; i++) {
    const a = (i * pi) / 12,
      L = 59 + rand() * 12;
    ball(
      props,
      Math.cos(a) * L,
      -3,
      Math.sin(a) * L,
      12,
      16 + rand() * 15,
      12,
      [0x438b70, 0x69ab86, 0x659a6c][i % 3],
    );
    for (let j = -1; j <= 1; j++)
      ball(
        props,
        Math.cos(a) * 49 + j * 3,
        20 + Math.sin(i * 7) * 5 - j * j,
        Math.sin(a) * 49,
        5,
        2.4,
        4,
        0xfffdf0,
      );
  }
  scene.add(batch(props));
  const river = box(scene, 0, -0.44, 0, 63, 0.34, 8.3, 0x27bce1);
  river.material.emissive.setHex(0x004066);
  const ripples = new T.InstancedMesh(
    new T.BoxGeometry(1, 0.025, 0.09),
    new T.MeshBasicMaterial({ color: 0xaffafa }),
    105,
  );
  scene.add(ripples);
  for (let i = 0; i < 105; i++)
    ripples.setMatrixAt(
      i,
      new T.Matrix4()
        .makeScale(0.2 + rand(), 1, 1)
        .setPosition(rand() * 60 - 30, -0.254, rand() * 7 - 3.5),
    );
  for (let side of [-1, 1]) {
    const geo = new T.PlaneGeometry(63, 34, 86, 45);
    geo.rotateX(-pi / 2);
    geo.translate(0, 0, side * 20.55);
    const p = geo.attributes.position,
      colors = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      p.setY(i, height([x, z]));
      const c = new T.Color(0x8ec544).multiplyScalar(
        0.81 + 0.14 * Math.sin(z * 0.39 + x * 0.35) + rand() * 0.15,
      );
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    mesh(scene, geo, 0xffffff, 0, 0, 0).material.vertexColors = true;
  }
  function path(list, w) {
    const spline = new T.CatmullRomCurve3(
      list.map(([x, z]) => new T.Vector3(x, 0, z)),
    );
    const pts = [],
      indices = [];
    for (let i = 0; i <= 180; i++) {
      let u = i / 180,
        p = spline.getPoint(u),
        d = spline.getTangent(u);
      for (let sign of [-1, 1]) {
        const width = (w + 0.12 * Math.sin(i * 0.34) + rand() * 0.15) * sign,
          x = p.x + width * d.z,
          z = p.z - width * d.x;
        pts.push(x, height([x, z]) + 0.038, z);
      }
      if (i) {
        let j = i * 2;
        indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const lane = mesh(scene, geo, 0xeeb769, 0, 0, 0);
    lane.material.side = T.DoubleSide;
  }
  path(
    [
      [0, 36],
      [0, 30],
      [-5, 21],
      [-8, 14],
      [-5, 12],
      [2, 12],
      [6, 8],
      [6, 3.6],
    ],
    2.35,
  );
  path(
    [
      [6, -3.6],
      [6, -6],
      [12, -11],
      [15, -16],
      [9, -21],
      [1, -18],
      [-6, -15],
      [-10, -20],
      [-9, -27],
    ],
    2.35,
  );
  const grit = new T.InstancedMesh(
    new T.DodecahedronGeometry(0.125),
    new T.MeshStandardMaterial({ color: 0xffdc92 }),
    550,
  );
  for (let i = 0; i < 550; i++) {
    const x = rand() * 55 - 27.5,
      z = rand() * 68 - 34;
    grit.setMatrixAt(
      i,
      new T.Matrix4()
        .makeScale(1 + rand() * 0.6, 0.36, 1)
        .setPosition(x, height([x, z]) + 0.025, z),
    );
  }
  scene.add(grit);
  const toy = new T.Group();
  cylinder(toy, 0, 1.02, 0, 1.38, 0.99, 2.04, 0xe05927);
  cylinder(toy, 0, 2, 0, 1.51, 1.51, 0.43, 0xf58a41);
  cylinder(toy, 0, 2.25, 0, 1.29, 1.29, 0.09, 0x74302c);
  for (let j = 0; j < 9; j++)
    ball(
      toy,
      Math.sin(j * 3) * 0.6,
      2.55,
      Math.cos(j * 3) * 0.8,
      0.51,
      0.79,
      0.42,
      j % 2 ? 0x83bf23 : 0x41ad50,
    );
  const pot = batch(toy);
  scene.add(pot);
  pot.traverse((o) => (o.castShadow = false));
  const buoy = new T.Group(),
    hook = new T.Group();
  for (let z of [-1.38, 1.38])
    ball(buoy, 0, 0.35, z, 1.86, 0.35, 0.34, 0xff6617);
  box(hook, 1.76, 0.71, 0, 0.19, 0.22, 1.77, 0x14385c);
  for (const k of [-1, 1])
    box(hook, 1.9, 0.87, k * 0.68, 0.23, 0.48, 0.18, 0xffb32a);
  car.add(buoy, hook);
  const sign = new T.Group();
  scene.add(sign);
  const ring = mesh(
    sign,
    new T.TorusGeometry(2.35, 0.105, 8, 64),
    0xfffa78,
    0,
    0.19,
    0,
    true,
  );
  ring.rotation.x = pi / 2;
  const beacon = mesh(sign, new T.OctahedronGeometry(0.89), 0xffb500, 0, 2, 0);
  beacon.material.emissive.setHex(0xf35e00);
  const light = mesh(
    sign,
    new T.CylinderGeometry(0.32, 0.59, 9, 14),
    0xffff6c,
    0,
    4.55,
    0,
    true,
  );
  light.material.transparent = true;
  light.material.opacity = 0.28;
  light.material.depthWrite = false;
  const beam = mesh(
    sign,
    new T.TorusGeometry(1.3, 0.055, 8, 42),
    0xffffc3,
    0,
    2.22,
    0,
    true,
  );
  const butterfly = new T.Group();
  const wings = [-1, 1].map((side) => {
    const wing = new T.Group();
    ball(wing, side * 0.27, 0, -0.11, 0.31, 0.054, 0.22, 0xff9020);
    ball(wing, side * 0.18, 0, 0.16, 0.21, 0.055, 0.15, 0xff506b);
    ball(wing, side * 0.34, 0.03, -0.12, 0.083, 0.04, 0.082, 0xfff4ae);
    butterfly.add(wing);
    return wing;
  });
  ball(butterfly, 0, 0, 0, 0.049, 0.057, 0.32, 0x2a2344);
  scene.add(butterfly);
  const lamp = new T.Group();
  cylinder(
    lamp,
    -1.22,
    1.69,
    0.12,
    0.34,
    0.34,
    0.78,
    0xffb135,
  ).material.emissive.setHex(0xff9300);
  for (let y of [1.33, 2.08])
    cylinder(lamp, -1.22, y, 0.12, 0.43, 0.43, 0.15, 0x253758);
  car.add(lamp);
  const dot = (c, r) => {
    const o = new T.InstancedMesh(
      new T.SphereGeometry(r, 7, 4),
      new T.MeshBasicMaterial({ color: c }),
      460,
    );
    o.frustumCulled = false;
    scene.add(o);
    return o;
  };
  const guide = dot(0xfff6a4, 0.14),
    trail = dot(0x00b3ff, 0.13),
    win = dot(0x19ff82, 0.15);
  function line(o, arr, stride) {
    o.count = 0;
    for (
      let i = Math.max(0, arr.length - 460 * stride);
      i < arr.length;
      i += stride
    ) {
      const p = arr[i];
      o.setMatrixAt(
        o.count++,
        new T.Matrix4().makeTranslation(p[0], height(p) + 0.19, p[1]),
      );
    }
    o.instanceMatrix.needsUpdate = true;
  }
  // Kinematic body nudges the stack of wooden blocks. The driver follows the same positions in Canvas.
  const rw = new R.World({ x: 0, y: -14, z: 0 }),
    vec = (x, y, z) => ({ x, y, z });
  rw.createCollider(
    R.ColliderDesc.cuboid(31, 0.3, 36).setTranslation(0, -0.3, 0),
  );
  const chassis = rw.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
  rw.createCollider(R.ColliderDesc.ball(1.42), chassis);
  const blocks = [];
  for (let i = 0; i < 9; i++) {
    const x = 8 + (i % 3),
      z = 24,
      y = 0.5 + Math.floor(i / 3);
    const b = rw.createRigidBody(
      R.RigidBodyDesc.dynamic().setTranslation(x, y, z),
    );
    rw.createCollider(
      R.ColliderDesc.cuboid(0.46, 0.46, 0.46).setRestitution(0.28),
      b,
    );
    const o = box(
      scene,
      x,
      y,
      z,
      0.92,
      0.92,
      0.92,
      [0xef5141, 0xffce18, 0x259ad9][i % 3],
    );
    o.castShadow = false;
    blocks.push([o, b]);
  }
  const dust = dot(0xffe9aa, 0.092),
    dots = [];
  const shade = mesh(
    scene,
    new T.CircleGeometry(1, 30),
    0x542415,
    0,
    0,
    0,
    true,
  );
  shade.rotation.x = -pi / 2;
  shade.scale.set(1.4, 1.34, 1);
  shade.material.transparent = true;
  shade.material.opacity = 0.25;
  let w,
    h,
    current,
    prevTime = 0,
    camAngle = 0,
    push = 0,
    prevLoc;
  canvas.dataset.ready = "true";
  return (g, t) => {
    let { s, kit, mode } = g,
      [x, z] = s.p;
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      render.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w < h ? 74 : 64;
      camera.updateProjectionMatrix();
    }
    const snap = current !== g || s.time < prevTime;
    if (snap) {
      camAngle = s.yaw;
      current = g;
      prevTime = s.time;
      dots.length = 0;
      prevLoc = s.p;
      chassis.setTranslation(vec(x, 0.72, z), true);
    }
    const steps = Math.round((s.time - prevTime) * 60);
    prevTime = s.time;
    for (let i = 1; i <= Math.min(steps, 3); i++) {
      const f = i / steps;
      chassis.setNextKinematicTranslation(
        vec(
          prevLoc[0] + f * (x - prevLoc[0]),
          s.y + 0.72,
          prevLoc[1] + f * (z - prevLoc[1]),
        ),
      );
      rw.step();
      if (!reduce && Math.abs(s.speed) > 3 && i === 1)
        dots.push([
          x - 1.4 * Math.sin(s.yaw) + rand() - 0.5,
          s.y + 0.18,
          z + 1.4 * Math.cos(s.yaw) + rand() - 0.5,
          t,
        ]);
    }
    prevLoc = s.p;
    for (let [o, b] of blocks) {
      o.position.copy(b.translation());
      o.quaternion.copy(b.rotation());
    }
    while (dots.length && dots[0][3] < t - 0.47) dots.shift();
    dust.count = 0;
    for (const [a, b, c, u] of dots) {
      const k = 1 - (t - u) * 1.9;
      dust.setMatrixAt(
        dust.count++,
        new T.Matrix4().makeScale(k, k, k).setPosition(a, b + (t - u) * 0.8, c),
      );
    }
    dust.instanceMatrix.needsUpdate = true;
    const water = wet(s.p);
    const flutter = reduce ? 0 : t;
    butterfly.position.set(
      g.goal[0] - 2.7 + Math.cos(flutter * 0.8),
      1.84 + 0.41 * Math.sin(2 * flutter),
      g.goal[1] + 5 + Math.sin(flutter) * 1.6,
    );
    butterfly.rotation.y = flutter;
    wings[0].rotation.z = -0.58 + Math.sin(flutter * 14) * 0.59;
    wings[1].rotation.z = -wings[0].rotation.z;
    car.position.set(x, s.y + (water ? 0.09 * Math.sin(t * 5) : 0), z);
    car.rotation.y = pi / 2 - s.yaw;
    car.rotation.x = reduce ? 0 : s.slide * 0.045;
    car.rotation.z = reduce ? 0 : s.vy * 0.023;
    const dancing = mode === "won" && !reduce;
    pilot.rotation.y =
      (Math.abs(s.speed) < 0.2 ? -2.99 : -0.11) +
      (dancing ? Math.sin(9 * t) * 0.32 : 0);
    pilot.position.y =
      1.23 +
      (reduce ? 0 : Math.abs(Math.sin(t * 7)) * (dancing ? 0.22 : 0.032));
    for (let eye of eyes) eye.scale.y = !reduce && t % 3.6 < 0.145 ? 0.12 : 1;
    for (let wh of wheels) {
      wh.rotation.z = -s.spin;
      wh.position.y =
        0.456 +
        (reduce
          ? 0
          : 0.046 *
            Math.sin(wh.position.x * 2 + s.spin) *
            Math.min(1, Math.abs(s.speed) * 0.29));
    }
    for (let [k, objs] of Object.entries(mods))
      for (const o of objs)
        o.visible = kit.includes(k === "Tread" ? "grip" : k);
    buoy.visible = kit.includes("float");
    hook.visible = kit.includes("hook");
    lamp.visible = g.n === 2;
    shade.position.set(x, height(s.p) + 0.075, z);
    sign.visible = mode !== "free";
    sign.position.set(g.goal[0], 0, g.goal[1]);
    beacon.rotation.y = t * 2;
    beam.rotation.y = t;
    beacon.position.y = 2.25 + (reduce ? 0 : 0.23 * Math.sin(t * 3));
    pot.visible = !!g.pot;
    if (g.pot) pot.position.set(g.pot[0], 0, g.pot[1]);
    trail.visible = win.visible = g.brain;
    if (g.brain) {
      line(trail, g.old.length ? g.old : s.trail, 2);
      line(win, g.route.slice(0, g.index), 2);
    }
    line(
      guide,
      mode === "teach" && g.brain && g.guide.length ? samples(g.guide) : [],
      3,
    );
    ripples.position.x = reduce ? 0 : Math.sin(t) * 0.4;
    const target = s.yaw + g.orbit;
    camAngle +=
      Math.atan2(Math.sin(target - camAngle), Math.cos(target - camAngle)) *
      (reduce ? 1 : 0.22);
    const dx = Math.sin(camAngle),
      dz = -Math.cos(camAngle);
    let back = w < h ? 10.5 : 8.25;
    for (const o of [...base, ...(g.pot ? [g.pot] : [])]) {
      const along = (x - o[0]) * dx + (z - o[1]) * dz;
      if (
        along > 0 &&
        along < back + 1 &&
        Math.abs((x - o[0]) * dz - (z - o[1]) * dx) < o[2] + 1.2
      )
        back = Math.min(back, Math.max(2.2, along - o[2] - 0.3));
    }
    if (dx > 0) back = Math.min(back, (x + 29.6) / dx);
    if (dx < 0) back = Math.min(back, (x - 29.6) / dx);
    if (dz > 0) back = Math.min(back, (z + 36.6) / dz);
    if (dz < 0) back = Math.min(back, (z - 36.6) / dz);
    const cx = x - dx * back,
      cz = z - dz * back;
    const elevate = Math.max(0, 7 - Math.hypot(cx - x, cz - z));
    camera.position.set(
      cx,
      (w < h ? 6.1 : 4.75) + elevate * 0.61 + Math.max(0, s.y) * 0.46,
      cz,
    );
    const lead = (w < h ? 1.9 : 2.7) * Math.min(back / 8, 1);
    camera.lookAt(
      x + dx * lead,
      (w < h ? 1.33 : 1.49) + s.y * 0.46,
      z + dz * lead,
    );
    render.render(scene, camera);
  };
}
