import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { W, H, clamp } from "./sim.mjs";
import data from "../assets/Workshop.glb";
import { buildCircuit } from "./circuit.mjs";
import { hopPose } from "./hop.mjs";
import { mountProjector } from "./projector.mjs";
import sunset from "../assets/workshop.webp";

// Project each fragment through the fixed Blender camera. The live camera can
// move a little without the wood grain or painted lighting sliding across a face.
function projection(camera, plate) {
  camera.updateMatrixWorld(true);
  return new T.ShaderMaterial({
    uniforms: {
      viewFromArt: {
        value: new T.Matrix4().multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse,
        ),
      },
      plate: { value: plate },
    },
    side: T.DoubleSide,
    vertexShader: `
      uniform mat4 viewFromArt;
      varying vec4 atSource;
      void main(){
        vec4 objectPoint=modelMatrix * vec4(position,1.);
        atSource=viewFromArt*objectPoint;
        gl_Position=projectionMatrix*viewMatrix*objectPoint;
      }`,
    fragmentShader: `
      varying vec4 atSource;
      uniform sampler2D plate;
      void main(){
        vec2 q=.5+.5*atSource.xy/atSource.w;
        gl_FragColor=texture2D(plate,clamp(q,0.,1.));
      }`,
  });
}
function spotMap() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d"),
    r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, a] of [
    [0, 1],
    [0.24, 0.72],
    [0.54, 0.27],
    [0.82, 0.036],
    [1, 0],
  ])
    r.addColorStop(t, "rgba(255,255,255," + a + ")");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
const seats = {
  kip: [330, 339],
  solo: [380, 393],
  question: [799, 448],
  vega: [1378, 354],
  lumi: [325, 663],
  kaia: [1355, 634],
  dock: [833, 480],
  trick: [833, 468],
  trophy: [953, 474],
  medal: [913, 275],
};
export async function createRoom(canvas, reduce) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!gl) return null;
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    antialias: true,
    alpha: false,
  });
  // Only light-dependent toy materials use this roll-off. The projected room
  // remains in the original illustration's display space.
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  const [model, plate] = await Promise.all([
    new GLTFLoader().parseAsync(data.buffer, ""),
    new T.TextureLoader().loadAsync(sunset),
  ]);
  const scene = new T.Scene(),
    root = model.scene,
    part = (n) => root.getObjectByName(n);
  scene.background = new T.Color(0x0b1937);
  scene.add(root);
  const reference = part("ReferenceCamera"),
    camera = reference.clone();
  const material = projection(reference, plate),
    pickables = [],
    adjusted = new Set();
  // Join only the stationary surfaces of each collection. Each keeps its Blender
  // station ID. Individual animated props and their pivots remain independent.
  root.updateMatrixWorld(true);
  const batches = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material.name === "Projection") {
      if (!batches.has(o.parent)) batches.set(o.parent, []);
      batches.get(o.parent).push(o);
    } else if (o.name !== "ScopeTrace") {
      pickables.push(o);
      const m = o.material;
      if (adjusted.has(m)) return;
      adjusted.add(m);
      if (m.name === "Smoked glass") {
        m.envMapIntensity = 0.075;
        m.roughness = 0.2;
        m.color.setHex(0x010613);
      }
      if (m.name === "Pearl") {
        m.color.setHex(0xe6dfde);
        m.roughness = 0.36;
        m.envMapIntensity = 0.42;
      }
      if (m.name === "Loop red" || m.name === "Loop blue") {
        m.envMapIntensity = 0.22;
        m.roughness = 0.44;
        m.polygonOffset = true;
        m.polygonOffsetFactor = -1;
        m.toneMapped = false;
      }
      if (m.name === "Honey" || m.name === "Saffron" || m.name === "Electrum") {
        m.color.multiplyScalar(1.18);
        m.toneMapped = false;
      }
      if (m.name === "Diode") {
        m.emissiveIntensity = 1.32;
        m.toneMapped = false;
      }
    }
  });
  for (const [parent, objects] of batches) {
    const parts = objects.map((o) => {
      o.updateMatrix();
      return o.geometry.clone().applyMatrix4(o.matrix);
    });
    const combined = new T.Mesh(mergeGeometries(parts), material);
    combined.name = parent.name + " surfaces";
    parent.add(combined);
    for (const o of objects) {
      o.removeFromParent();
      o.geometry.dispose();
    }
    for (const g of parts) g.dispose();
    if (parent.userData.station) pickables.push(combined);
  }
  const key = new T.DirectionalLight(0xffebdf, 1.74),
    rim = new T.DirectionalLight(0xffc681, 2.54),
    fill = new T.DirectionalLight(0x9cceff, 0.58);
  key.position.set(-5, -4, 8);
  rim.position.set(2, 5, 2);
  fill.position.set(7, -6, 2);
  const amb = new T.HemisphereLight(0xfff7ef, 0x733461, 0.45);
  amb.position.set(0, 0, 1);
  scene.add(key, rim, fill, amb);
  const env = new RoomEnvironment(),
    gen = new T.PMREMGenerator(renderer);
  scene.environment = gen.fromScene(env, 0.03).texture;
  scene.environmentIntensity = 0.43;
  env.dispose();
  gen.dispose();

  const pixel = (u, v, d) =>
    new T.Vector3(
      ((u - W * 0.5) * d) / 245000,
      ((H * 0.5 - v) * d) / 245000,
      -d / 100,
    ).applyMatrix4(reference.matrixWorld);
  // The vertical loop is hollow. Include the space inside its rim in the
  // picking volume, using the same station parent as the actual road.
  const loopCenter = new T.Mesh(new T.CircleGeometry(0.67, 36), material);
  loopCenter.position.copy(pixel(337, 322, 2230));
  loopCenter.quaternion.copy(reference.quaternion);
  loopCenter.visible = false;
  part("Racer").parent.add(loopCenter);
  loopCenter.updateMatrixWorld(true);
  pickables.push(loopCenter);
  const map = spotMap();
  function contactShadow(position, width, depth, strength) {
    const shade = new T.Mesh(
      new T.PlaneGeometry(width, depth),
      new T.MeshBasicMaterial({
        map,
        color: 0x140919,
        opacity: strength,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        side: T.DoubleSide,
        toneMapped: false,
      }),
    );
    shade.position.copy(position);
    shade.position.z += 0.002;
    shade.renderOrder = 1;
    scene.add(shade);
    return shade;
  }
  function spot(parent, loc, w, h, tint, opacity, add = true) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color: tint,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: add ? T.AdditiveBlending : T.NormalBlending,
      }),
    );
    s.scale.set(w, h, 1);
    s.position.copy(loc);
    parent.add(s);
    s.renderOrder = add ? 2 : 1;
    return s;
  }
  const pip = part("Pip"),
    neck = part("Neck"),
    neckZ = neck.position.z,
    x0 = pip.position.x,
    z0 = pip.position.z,
    iris = [part("IrisL"), part("IrisR")],
    laugh = [part("LaughL"), part("LaughR")],
    ears = [part("ReceiverL"), part("ReceiverR")],
    cheeks = [part("BlushL"), part("BlushR")];
  const pin = part("RelayPin"),
    dial = part("QuestionDial"),
    dot = part("QuestionDot"),
    stop = part("StopLamp");
  dot.material = dot.material.clone();
  stop.material = stop.material.clone();
  contactShadow(pin.position, 0.85, 0.5, 0.79);
  const prize = part("Trophy"),
    medal = part("Medallion"),
    unit = prize.scale.x;
  const prizeShade = contactShadow(prize.position, 0.89, 0.53, 0.78);
  let project;
  const medalGlow = spot(
    prize,
    new T.Vector3(0, 0, 72),
    156,
    137,
    0xffa21a,
    0.55,
  );
  const shine = spot(
    medal,
    new T.Vector3(-14, -15, 23),
    39,
    41,
    0xffefac,
    0.82,
  );
  const pipShadow = contactShadow(pip.position, 2.28, 1.68, 0.96);
  const footShadow = contactShadow(pip.position, 1.66, 1.34, 0.83);
  const ports = [0, 1, 2, 3].map((i) => {
    const dot = part("Port" + i);
    dot.material = new T.MeshBasicMaterial({
      color: 0x243d5b,
      toneMapped: false,
    });
    return dot;
  });
  const halo = spot(scene, pixel(834, 529, 2050), 2.92, 0.62, 0x00bbff, 0.36);
  const eyes = iris.map((eye) =>
    spot(
      neck,
      eye.position.clone().add(new T.Vector3(0, -7, 0)),
      41,
      54,
      0x00dfff,
      0.6,
    ),
  );
  const gems = [0, 1, 2, 3].map((i) => {
    const gem = part("Gem" + i),
      pos = gem.position.clone();
    const glow = spot(gem, new T.Vector3(0, 0, 22), 99, 79, 0xffb531, 0.5);
    contactShadow(
      pos.clone().add(new T.Vector3(0.014, -0.057, 0.001)),
      0.8,
      0.71,
      0.96,
    );
    contactShadow(
      pos.clone().add(new T.Vector3(0.006, -0.032, 0.001)),
      0.56,
      0.56,
      0.89,
    );
    return { gem, pos, glow };
  });
  const lamp = spot(scene, pixel(1478, 304, 1910), 1.36, 1.2, 0xffc835, 0.21);
  const gleam = spot(scene, pixel(1313, 356, 1900), 3.7, 1.9, 0xffba5d, 0);
  const spark = spot(scene, pixel(907, 220, 2360), 2.6, 2.6, 0xffbe67, 0.11);
  const badges = [
    [674, 536],
    [991, 538],
    [747, 565],
    [923, 565],
  ].map(([x, y]) => spot(scene, pixel(x, y, 1980), 0.4, 0.29, 0x36fff8, 0));
  const scope = part("ScopeTrace");
  scope.visible = false;
  // A changing trace in the actual plane of the oscilloscope.
  const wave = new T.Group();
  scene.add(wave);
  const osc = [1.55, 3.4, 7.8].map((thickness, j) => {
    const geom = new T.BufferGeometry(),
      n = 80,
      indices = [];
    const positions = new T.BufferAttribute(new Float32Array((n + 1) * 6), 3);
    positions.setUsage(T.DynamicDrawUsage);
    geom.setAttribute("position", positions);
    for (let i = 0; i < n * 2; i += 2)
      indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    geom.setIndex(indices);
    const line = new T.Mesh(
      geom,
      new T.MeshBasicMaterial({
        color: 0x0deafb,
        toneMapped: false,
        depthWrite: false,
        transparent: true,
        opacity: [0.9, 0.35, 0.11][j],
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
      }),
    );
    line.frustumCulled = false;
    wave.add(line);
    return { thickness, positions };
  });
  // Replace just the glass material. Housing, liner, lip, screws and
  // reflections keep their authored materials in the Blender model.
  const signals = Array.from({ length: 3 }, (_, i) => {
    const lens = part("SoloLamp" + i),
      socket = part("LampSocket" + i);
    const glass = lens.material.clone();
    glass.toneMapped = false;
    glass.envMapIntensity = 0.24;
    lens.material = glass;
    const glow = spot(socket, new T.Vector3(0, 0, 17), 93, 92, 0x18ffda, 0);
    const pool = spot(socket, new T.Vector3(0, 0, 15), 140, 135, 0x06e9ff, 0);
    return { glow, pool, glass };
  });
  const racer = part("Racer"),
    initial = racer.position.clone();
  const shadow = contactShadow(initial, 1.1, 0.6, 0.93);
  const lap = buildCircuit(pixel, initial),
    parked = racer.quaternion.clone();
  const wheels = racer.children.filter((o) => o.name.startsWith("Wheel"));
  const ray = new T.Raycaster(),
    pointer = new T.Vector2();
  let lastSize = 0,
    look = 0.267,
    pitch = 0,
    slide = 0,
    bob = 0,
    roll = 0,
    carTime = 0,
    prev = null;
  const pick = (u, v) => {
    pointer.set(u * 2 - 1, 1 - v * 2);
    ray.setFromCamera(pointer, camera);
    let o = ray.intersectObjects(pickables, false)[0]?.object;
    while (o && !o.userData.station) o = o.parent;
    return o?.userData.station === "relay"
      ? "question"
      : (o?.userData.station ?? null);
  };
  function frame(t, dt, hot, active, amount, lights, turn = 0, state = {}) {
    const width = clamp(
      Math.round(
        canvas.clientWidth *
          Math.min(devicePixelRatio, canvas.clientWidth < 800 ? 1.5 : 2),
      ),
      660,
      2120,
    );
    if (width !== lastSize) {
      renderer.setSize(width, Math.round((width * H) / W), false);
      lastSize = width;
    }
    const [u, v] = seats[active] || seats.dock;
    camera.position.copy(reference.position);
    if (amount > 0) {
      const hero = ["trick", "medal", "trophy", "question"].includes(active);
      const zoom =
        1 +
        amount *
          (active === "medal"
            ? 3.23
            : active === "solo"
              ? state.race
                ? 0.77
                : 1.08
              : hero
                ? 1.45
                : active === "dock"
                  ? 0.51
                  : 1.01);
      camera.position.x +=
        ((u - W / 2) / W) * amount * 0.55 + Math.sin(amount * Math.PI) * 0.072;
      camera.position.z -= ((v - H / 2) / H) * amount * 0.36;
      // Ease toward the center of interest without exposing the back of the set.
      camera.setViewOffset(
        W,
        H,
        clamp(((W - W / zoom) * (u + (u - W / 2) * 0.52)) / W, 0, W - W / zoom),
        clamp(((H - H / zoom) * (v + (v - H / 2) * 0.52)) / H, 0, H - H / zoom),
        W / zoom,
        H / zoom,
      );
    } else if (camera.view?.enabled) camera.clearViewOffset();
    const { gaze, curious, engaged, welcome = 10, proud = 10 } = state;
    const inspect = !!turn || engaged;
    const following = state.race && state.race.drive < 0.97 && !reduce;
    const side = following
      ? -1
      : inspect
        ? 0
        : hot === "medal"
          ? 1
          : hot === "trick"
            ? 0.18
            : gaze
              ? clamp(gaze[0] * 2.25, -1, 1)
              : hot
                ? (seats[hot][0] - 833) / 510
                : 0;
    const dy = following
      ? -0.45 - 0.36 * Math.sin(Math.PI * state.race.drive)
      : inspect
        ? 0
        : gaze
          ? clamp(gaze[1] * 2.7, -1, 1)
          : hot
            ? (seats[hot][1] - 480) / 280
            : 0;
    const target = inspect
      ? 0
      : following
        ? -0.75 + 0.16 * Math.sin(state.race.drive * Math.PI * 2)
        : hot || gaze
          ? side * 0.53
          : 0.175 + 0.086 * Math.sin(t * 1.2);
    const smooth = (k) => (reduce ? 1 : 1 - Math.exp(-dt * k));
    const dance = hopPose(proud, reduce);
    const hop =
      dance.height +
      (reduce || inspect || proud < 2.1
        ? 0
        : Math.max(0, Math.sin(Math.PI * Math.min(1, welcome / 0.49))) * 0.07);
    const asking =
      !inspect && !state.race && (hot === "question" || active === "question");
    dial.rotation.z =
      0.11 +
      (reduce ? 0 : Math.sin(t * (asking ? 6 : 2.3)) * (asking ? 0.22 : 0.037));
    dot.material.emissive.setHex(state.relayWin ? 0x13fdd7 : 0xffb941);
    dot.material.emissiveIntensity = asking ? 1.9 : 0.65;
    stop.material.emissiveIntensity = state.usedStop ? 0 : 1.5;
    stop.material.color.setHex(state.usedStop ? 0x30415e : 0x60ffff);
    part("Worry").visible = part("BrowR").visible = false;
    part("Wonder").visible = part("BrowL").visible = asking;
    const glad =
      !inspect &&
      !asking &&
      !following &&
      ((!reduce && proud < 2.4) ||
        hot === "trick" ||
        hot === "solo" ||
        active === "solo" ||
        !!state.race ||
        hot === "medal" ||
        active === "trick");
    look += (target - look) * smooth(8);
    pitch += (dy * 0.152 - (glad ? 0.076 : 0) - pitch) * smooth(6.4);
    roll +=
      ((asking ? -0.17 : hot === "dock" ? -0.139 : side * 0.089) - roll) *
      smooth(6.1);
    slide +=
      ((curious && !state.medal ? 0.128 * side : 0) - slide) * smooth(4.8);
    bob += ((hot === "dock" ? 0.036 : 0) - bob) * smooth(6);
    const blink = !reduce && t % 5.15 > 5.01;
    pip.rotation.set(0, 0, turn + look * 0.31);
    neck.position.z = neckZ + dance.neck;
    neck.rotation.set(
      pitch + 0.018 * Math.sin(t * 2.4),
      roll + dance.tilt,
      look * 0.69,
    );
    pip.position.x = x0 + slide;
    pip.position.z = z0 + (reduce ? 0 : hop + Math.sin(t * 2.36) * 0.014 + bob);
    pipShadow.position.x = footShadow.position.x = pip.position.x;
    footShadow.material.opacity = 0.83 - hop * 1.91;
    prize.visible = prizeShade.visible = !!state.medal;
    const preview = hot === "medal" || hot === "trophy" || active === "medal";
    if (preview && state.medal && !project)
      project = mountProjector({
        scene,
        camera: reference,
        pixel,
        spot,
        reduce,
      });
    project?.(t, preview, state.medal);
    if (state.medal) {
      const r = reduce ? 1 : clamp(proud / 0.55, 0, 1);
      prize.scale.setScalar(
        unit *
          (0.05 + 0.95 * r + 0.19 * Math.sin(r * Math.PI)) *
          (hot === "medal" ? 1.08 : 1),
      );
      medal.rotation.z = reduce
        ? 0
        : 0.24 * Math.sin(t * 2) + (1 - r) * Math.PI * 2;
      shine.material.opacity = 0.4 + 0.55 * Math.max(0, Math.cos(t * 3.7)) ** 6;
      medalGlow.material.opacity =
        (hot === "medal" ? 0.65 : 0.28) + 0.11 * Math.sin(t * 4.1);
    }
    part("Grin").visible = !asking && (glad || hot === "dock" || !!curious);
    for (let i = 0; i < iris.length; i++) {
      ears[i].rotation.x = reduce
        ? 0
        : (glad ? 0.24 : 0.076) * Math.sin(t * (glad ? 12 : 4) + i * 2);
      cheeks[i].visible = glad || hot === "dock";
      laugh[i].visible = glad;
      iris[i].visible = !glad;
      iris[i].scale.z = blink ? 1.8 : hot === "dock" ? 10.5 : 12.5;
      iris[i].position.x = (i ? 20 : -20) + side * 3;
      iris[i].position.z = 46 - dy * 2.9;
      iris[i].position.y = -73.1 - dy * 0.8 + side * (i ? 0.84 : -0.84);
      eyes[i].material.opacity = blink ? 0.17 : 0.54 + Math.sin(t * 4) * 0.06;
    }
    const lit = Object.values(lights).filter(Boolean).length;
    halo.material.opacity =
      (hot === "dock" ? 0.48 : 0.22) + Math.sin(t * 3) * 0.09 + lit * 0.034;
    lamp.material.opacity =
      (hot === "vega" ? 0.54 : 0.19) + 0.025 * Math.sin(t * 2.3);
    gleam.material.opacity = hot === "vega" ? 0.22 : 0;
    spark.material.opacity = 0.11 + 0.035 * Math.sin(t * 1.3);
    badges.forEach((obj, i) => {
      const lit = lights[["kip", "vega", "lumi", "kaia"][i]];
      obj.material.opacity = lit ? 0.9 : 0;
      ports[i].material.color.setHex(lit ? 0x3ffbff : 0x243d5b);
    });
    for (let i = 0; i < 4; i++) {
      const { gem, pos, glow } = gems[i];
      gem.rotation.z = t * 0.66 + i;
      gem.position.z =
        pos.z +
        (hot === "lumi" && !reduce
          ? 0.048 * (1 + Math.sin(t * 6 - i * 1.56))
          : 0);
      glow.material.opacity =
        (hot === "lumi" ? 0.8 : 0.44) + 0.12 * Math.sin(t * 3 - i * 1.6);
    }
    signals.forEach(({ glow, pool, glass }, i) => {
      const powered = state.signals?.[i];
      glass.emissive.setHex(powered ? 0x049f8a : 0x030c1a);
      glass.color.setHex(powered ? 0x20d9cb : 0x09263a);
      const blink = reduce ? 0 : Math.sin(4 * t - i * 1.5) * 0.07;
      glow.material.opacity = powered ? 0.49 + blink : 0;
      pool.material.opacity = powered ? 0.17 + blink * 0.3 : 0;
    });
    const race = state.race;
    if (!race && !reduce && hot === "kip" && hot !== prev && !carTime)
      carTime = 0.001;
    if (carTime || race || prev === "lap") {
      carTime = race
        ? race.drive
        : prev === "lap"
          ? 0
          : Math.min(1, carTime + dt / 4.1);
      const progress = carTime ** 2 * (3 - 2 * carTime);
      const { at, basis, distance } = lap(progress);
      racer.position.copy(at);
      racer.quaternion.setFromRotationMatrix(basis);
      racer.quaternion.slerp(
        parked,
        1 - Math.min(1, carTime * 9, (1 - carTime) * 9),
      );
      for (const wheel of wheels)
        wheel.rotation.z =
          (Math.sign(wheel.position.y) * distance) / (8.2 * racer.scale.x);
      if (carTime === 1) carTime = 0;
    }
    shadow.position.copy(racer.position);
    shadow.quaternion.copy(racer.quaternion);
    prev = race ? "lap" : hot;
    for (let i = 0; i <= 80; i++) {
      const f = i / 80;
      const y =
        570 +
        17 * f -
        (hot === "kaia" ? 29 : 21) *
          Math.sin(f * Math.PI * 4.45 - 1 - t * (hot === "kaia" ? 5 : 1.8));
      for (const { thickness, positions } of osc)
        for (let n = 0; n < 2; n++) {
          const point = pixel(
            1361 + 99 * f - (y - 580) * 0.132,
            y + (n ? thickness : -thickness),
            1630,
          );
          positions.setXYZ(i * 2 + n, point.x, point.y, point.z);
        }
    }
    for (const { positions } of osc) positions.needsUpdate = true;
    renderer.render(scene, camera);
  }
  return { pick, frame };
}
