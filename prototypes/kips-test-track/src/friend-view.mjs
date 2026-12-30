import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import R from "@dimforge/rapier3d-compat/rapier.es.js";
import { initPhysics } from "./invent-physics.mjs";
import pipFile from "../assets/Invention.glb";
import byteFile from "../assets/Byte.glb";
import { missions, x, z, tile, spot } from "./friend-rules.mjs";
const W = 7.86,
  H = 4.88,
  pi = Math.PI;
export const screen = (i) => [
  50 + (100 * (x(i) - 3)) / W,
  50 + (100 * ((z(i) - 2) * 0.8 + 0.093)) / H,
];
const colors = ["#238aff", "#38e9a0"];
export function position(s, r, motion) {
  const a = motion?.paths[r];
  if (!a || a.length < 2) return [x(s.pos[r]) - 3, z(s.pos[r]) - 2, 0];
  const u = motion.u * (a.length - 1),
    k = Math.min(Math.floor(u), a.length - 2),
    p = a[k],
    q = a[k + 1],
    f = u - k;
  return [
    x(p) - 3 + (x(q) - x(p)) * f,
    z(p) - 2 + (z(q) - z(p)) * f,
    Math.sin(f * pi) * 0.086,
  ];
}
function ink(c, s, u, low) {
  const dot = (i, color, size) => {
    const [a, b] = screen(i);
    c.beginPath();
    c.arc(a, b, size, 0, 7);
    c.fillStyle = color;
    c.fill();
  };
  if (u.photo) {
    if (!low) return;
    c.fillStyle = "#174364";
    c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#ae572c";
    c.fillRect(0, 65, 100, 35);
    for (const [r, a] of [28, 72].entries()) {
      c.fillStyle = colors[r];
      c.beginPath();
      c.ellipse(a, 76, 20, 10, 0, 0, 7);
      c.fill();
      c.fillStyle = r ? "#54fcc5" : "#ffab38";
      c.beginPath();
      c.roundRect(a - 16, 25, 32, 49, 6);
      c.fill();
      c.fillStyle = "#062445";
      c.beginPath();
      c.roundRect(a - 14, 30, 28, 32, 6);
      c.fill();
      c.fillStyle = r ? "#ffed80" : "#51fff9";
      for (const d of [-7, 4]) c.fillRect(a + d, 39, 3, 12);
    }
    return;
  }
  if (low) {
    for (let i = 0; i < 35; i++) {
      const [a, b] = screen(i),
        t = tile(s, i);
      c.fillStyle =
        t === "~" || (t === "G" && !s.fixed)
          ? "#27b2df"
          : t === "#"
            ? "#27654d"
            : t === "f" || t === "="
              ? "#a8612b"
              : "#bbdb78";
      c.beginPath();
      c.roundRect(a - 6, b - 7.6, 12, 15.2, 1.4);
      c.fill();
      if (t === "#") dot(i, "#5f9939", 4.6);
    }
  }
  if (u.brain) {
    function trail(steps, color, size) {
      const unique = [...new Set(steps)];
      for (const i of unique) dot(i, color, size);
      for (let i = 1; i < steps.length; i++) {
        const [a, b] = screen(steps[i - 1]),
          [j, k] = screen(steps[i]);
        c.beginPath();
        c.moveTo(a, b);
        c.lineTo(j, k);
        c.strokeStyle = color;
        c.lineWidth = size * 0.88;
        c.stroke();
      }
    }
    trail(s.trail, colors[0], 1.22);
    if (s.awake) trail(s.byte, colors[1], 1.02);
    for (const i of s.byte) if (s.trail.includes(i)) dot(i, "#ffe049", 1.1);
    if (s.n === 2 && s.trail.includes(spot(s, "f")))
      dot(spot(s, "f"), "#f23e46", 2);
  }
  for (let i = 0; i < 35; i++) {
    const [a, b] = screen(i),
      t = tile(s, i);
    const symbols = {
      "*": s.lights.includes(i) ? "✓" : "✦",
      C: "ϟ",
      p: "★",
      b: "★",
      T: "Ⅱ",
      K: "⚿",
      L: s.cargo || s.fixed ? "" : "≡",
      G: s.fixed ? "" : "+",
      f: "!",
      B: s.n === 0 && !s.won ? "?" : "",
    };
    let symbol = symbols[t];
    if (t === "K") symbol = "◆";
    if (!symbol || (s.pos.includes(i) && t !== "B")) continue;
    const hue =
      t === "p"
        ? "#1268c4"
        : t === "b" || s.lights.includes(i)
          ? "#02795c"
          : t === "G" || t === "f"
            ? "#cd3627"
            : "#bc5a0a";
    const y = b - (t === "B" ? 6 : t === "*" && !low ? 2 : 0);
    c.save();
    c.translate(a, y);
    c.scale(1, W / H);
    c.beginPath();
    c.arc(0, 0, t === "B" ? 2.68 : 2.14, 0, 7);
    c.fillStyle = hue;
    c.fill();
    c.lineWidth = 0.265;
    c.strokeStyle = "#fffbca";
    c.stroke();
    c.fillStyle = "white";
    c.font = "bold 3.28px system-ui";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(symbol, 0, -0.09);
    c.restore();
  }
  if (low) {
    for (let r of [0, 1]) {
      if (r && s.n === 0 && !s.won) continue;
      const [xx, zz] = position(s, r, u.motion),
        a = 50 + (100 * xx) / W,
        b = 50 + (100 * (zz * 0.8 + 0.093)) / H;
      c.fillStyle = r ? "#52fab6" : "#fff7cb";
      c.beginPath();
      c.roundRect(a - 4.7, b - 6, 9.4, 11, 1.85);
      c.fill();
      c.fillStyle = "#0a2343";
      c.beginPath();
      c.roundRect(a - 4, b - 4, 8, 6, 1.8);
      c.fill();
      c.fillStyle = r ? "#ffff73" : "#45ffff";
      for (const k of [-1, 1])
        c.fillRect(
          a + k * 1.55 - 0.45,
          b - 2.5,
          0.9,
          r && !s.awake ? 0.55 : 2.2,
        );
    }
  }
  if (!u.motion && !s.won) {
    const [a, b] = screen(s.pos[u.r]);
    c.strokeStyle = "#fff";
    c.lineWidth = 0.46;
    c.beginPath();
    c.roundRect(a - 5.92, b - 7.35, 11.84, 14.7, 2);
    c.stroke();
    if (u.target >= 0) {
      const [j, k] = screen(u.target);
      c.strokeStyle = "#ffed67";
      c.lineWidth = 0.61;
      c.setLineDash([1.2, 0.5]);
      c.beginPath();
      c.roundRect(j - 5.49, k - 6.94, 10.98, 13.88, 2);
      c.stroke();
      c.setLineDash([]);
    }
  }
}
function merged(group) {
  group.updateMatrixWorld();
  const geometry = [];
  group.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    const rgb = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) o.material.color.toArray(rgb, i);
    g.setAttribute("color", new T.BufferAttribute(rgb, 3));
    g.deleteAttribute("uv");
    geometry.push(g);
    o.geometry.dispose();
    o.material.dispose();
  });
  const m = new T.Mesh(
    mergeGeometries(geometry),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.77 }),
  );
  m.receiveShadow = m.castShadow = true;
  return m;
}
export async function friendView(el, reduce) {
  const canvas = el("World"),
    overlay = el("Ink"),
    c = overlay.getContext("2d");
  const paint = (s, u, low = false) => {
    const w = Math.round(
        overlay.clientWidth * Math.min(devicePixelRatio || 1, 2),
      ),
      h = Math.round((w * H) / W);
    if (!w) return;
    if (w !== overlay.width) {
      overlay.width = w;
      overlay.height = h;
    }
    c.setTransform(w / 100, 0, 0, h / 100, 0, 0);
    c.clearRect(0, 0, 100, 100);
    ink(c, s, u, low);
  };
  try {
    if (!canvas.getContext("webgl2", { antialias: true })) {
      el("Field").dataset.renderer = "canvas";
      return (s, u) => paint(s, u, true);
    }
    const render = new T.WebGLRenderer({ canvas, antialias: true });
    render.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
    render.shadowMap.enabled = true;
    render.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene(),
      cam = new T.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0.01, 50);
    const loader = new GLTFLoader();
    const [pip, byte] = await Promise.all(
      [pipFile, byteFile]
        .map(async (d) => (await loader.parseAsync(d.buffer, "")).scene)
        .concat(initPhysics()),
    );
    const sun = new T.DirectionalLight(0xfff0d0, 2.17);
    sun.position.set(-4, 8, 3);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, {
      left: -5.6,
      right: 5.6,
      bottom: -5,
      top: 5,
      near: 0.1,
      far: 19,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0007;
    sun.shadow.normalBias = 0.018;
    scene.background = new T.Color(0x339fbc);
    const pm = new T.PMREMGenerator(render),
      env = new RoomEnvironment();
    scene.environment = pm.fromScene(env).texture;
    scene.environmentIntensity = 0.48;
    pm.dispose();
    env.dispose();
    scene.add(sun, new T.HemisphereLight(0xfff9ee, 0xf9d8a3, 1.54), pip, byte);
    pip.rotation.y = -1.23;
    pip.scale.setScalar(0.273);
    byte.rotation.y = -0.21;
    byte.scale.setScalar(0.316);
    const pilot = pip.getObjectByName("Pilot"),
      head = byte.getObjectByName("Shy"),
      fork = byte.getObjectByName("Forks"),
      sprout = byte.getObjectByName("Sprout"),
      eyes = [];
    for (const model of [pip, byte])
      model.traverse((o) => {
        if (
          ["Tread", "wing", "magnet", "eye", "boost", "battery"].some((n) =>
            o.name.startsWith(n),
          )
        )
          o.visible = false;
        if (o.name.startsWith("Blink")) eyes.push(o);
        if (!o.isMesh) return;
        o.castShadow = true;
        if (["Light", "Sunlight"].includes(o.material.name))
          o.material.emissive.copy(o.material.color).multiplyScalar(0.76);
        if (o.material.name === "Glass") o.material.envMapIntensity = 0.13;
      });
    function mesh(p, geo, color, X, Y, Z) {
      const o = new T.Mesh(geo, new T.MeshStandardMaterial({ color }));
      o.position.set(X, Y, Z);
      o.castShadow = true;
      o.receiveShadow = true;
      p.add(o);
      return o;
    }
    const cube = (p, X, Y, Z, w, h, d, col, r = 0.032) =>
      mesh(
        p,
        r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
        col,
        X,
        Y,
        Z,
      );
    const cyl = (p, X, Y, Z, a, b, h, col) =>
      mesh(p, new T.CylinderGeometry(a, b, h, 14), col, X, Y, Z);
    const ball = (p, X, Y, Z, a, b, d, col) => {
      const o = mesh(p, new T.SphereGeometry(1, 9, 6), col, X, Y, Z);
      o.scale.set(a, b, d);
      return o;
    };
    const pool = new T.Group();
    cube(pool, 0, -0.46, 0, 9, 0.46, 7, 0x16aacf, 0);
    for (let i = 0; i < 98; i++)
      cube(
        pool,
        ((i * 47) % 113) / 13 - 4.25,
        -0.226,
        ((i * 17) % 89) / 15 - 3,
        0.1 + (i % 4) * 0.09,
        0.018,
        0.024,
        0x79ecf7,
        0,
      );
    function daisy(g, x, y, z, col, sz) {
      for (let j = 0; j < 6; j++)
        ball(
          g,
          x + Math.cos((j * pi) / 3) * sz,
          y,
          z + Math.sin((j * pi) / 3) * sz,
          sz * 0.63,
          0.04,
          sz * 0.63,
          col,
        );
      ball(g, x, y + 0.045, z, sz * 0.66, 0.058, sz * 0.66, 0xffaa1c);
    }
    for (let side of [-1, 1]) {
      for (let i = -10; i <= 10; i++) {
        const a = i * 0.38;
        ball(
          pool,
          a,
          0.012,
          2.78 * side,
          0.289,
          0.205,
          0.3,
          i % 3 ? 0x318649 : 0x5baf31,
        );
        if (i % 2)
          daisy(
            pool,
            a,
            0.217,
            2.72 * side,
            i % 3 ? 0xffe6d9 : 0xff7871,
            0.087,
          );
        if (Math.abs(i) > 6) continue;
        ball(
          pool,
          3.76 * side,
          0.019,
          a,
          0.28,
          0.2,
          0.33,
          i % 2 ? 0x4d9634 : 0x83b941,
        );
        if (i % 2) daisy(pool, 3.74 * side, 0.209, a, 0xffc429, 0.087);
      }
    }
    const garden = merged(pool);
    scene.add(garden);
    const room = new T.Group();
    cube(room, 0, 1, -1.5, 5, 3, 0.25, 0x102343);
    for (let i = -5; i <= 5; i++) {
      cube(
        room,
        i * 0.438,
        -0.132,
        0,
        0.433,
        0.16,
        3.5,
        i % 2 ? 0xac5128 : 0xd88239,
      );
      cube(
        room,
        i * 0.438,
        1,
        -1.32,
        0.434,
        3,
        0.093,
        i % 2 ? 0x174464 : 0x153954,
      );
    }
    for (const y of [0, 0.19])
      cube(room, 0, y, -1.18, 5, 0.15, 0.22, y ? 0xee9234 : 0x873d1c);
    for (let i = -4; i <= 4; i++) {
      const h = 1.08 + 0.018 * i * i;
      cube(room, i * 0.43, h, -1.17, 0.445, 0.024, 0.03, 0x151735).rotation.z =
        i * 0.084;
      ball(
        room,
        i * 0.43,
        h - 0.07,
        -1.17,
        0.052,
        0.068,
        0.054,
        [0xffb432, 0x56ffc3, 0xff785f][Math.abs(i) % 3],
      );
    }
    for (const d of [-1, 1]) {
      const a = d * 0.735,
        col = d < 0 ? 0x1988ff : 0x21e8aa;
      cyl(room, a, -0.01, 0, 0.735, 0.749, 0.11, 0x12213c);
      cyl(room, a, 0.046, 0, 0.69, 0.69, 0.026, col);
      cyl(room, a, 0.066, 0, 0.625, 0.636, 0.027, 0x29395b);
      cube(room, a, 0.003, 0.72, 0.32, 0.042, 0.05, col);
    }
    const home = merged(room);
    scene.add(home);
    const signal = ball(scene, 0, 0.74, -1.1, 0.058, 0.058, 0.058, 0xff9f31);
    cyl(home, 0, 0.47, -1.1, 0.018, 0.018, 0.46, 0xc39352);
    const cover = new T.Group();
    cyl(cover, 0, 0.345, 0, 0.345, 0.467, 0.68, 0xee6421);
    cyl(cover, 0, 0.12, 0, 0.491, 0.491, 0.17, 0xff8431);
    cyl(cover, 0, 0.68, 0, 0.198, 0.209, 0.044, 0x7b321a);
    scene.add(cover);
    const rings = [0x36baff, 0x2cffbc].map((col) => {
      const o = mesh(
        scene,
        new T.TorusGeometry(0.412, 0.039, 8, 42),
        col,
        0,
        0.06,
        0,
      );
      o.rotation.x = -pi / 2;
      o.material.emissive.setHex(col);
      return o;
    });
    const beam = cube(scene, 0, 0, 0, 0.93, 0.153, 0.67, 0xea8a31);
    for (const i of [-1, 1])
      cube(beam, i * 0.31, 0, 0, 0.088, 0.164, 0.678, 0xffdc7b);
    const physics = new R.World({ x: 0, y: -11, z: 0 });
    physics.createCollider(
      R.ColliderDesc.cuboid(0.5, 0.07, 0.5).setTranslation(0, -0.15, 0),
    );
    const wood = physics.createRigidBody(
      R.RigidBodyDesc.dynamic().setTranslation(0, 0.48, 0).lockRotations(),
    );
    physics.createCollider(
      R.ColliderDesc.cuboid(0.455, 0.08, 0.33).setRestitution(0.23),
      wood,
    );
    let fixed = false,
      land,
      which = "",
      w = 0,
      photo = false;
    function build(s) {
      if (land) {
        scene.remove(land);
        land.geometry.dispose();
        land.material.dispose();
      }
      const board = new T.Group();
      for (let i = 0; i < 35; i++) {
        const t = tile(s, i),
          a = x(i) - 3,
          b = z(i) - 2;
        if (t === "~" || t === "G") continue;
        if (t === "f" || t === "=") {
          for (let j = -2; j <= 2; j++) {
            cube(
              board,
              a + j * 0.195,
              -0.065,
              b,
              0.18,
              0.15,
              t === "f" ? 0.46 : 0.861,
              t === "f" ? 0xffb553 : 0xbd6d33,
            );
            if (t === "=")
              for (const d of [-1, 1])
                cyl(
                  board,
                  a + j * 0.195,
                  0.016,
                  b + 0.284 * d,
                  0.027,
                  0.027,
                  0.027,
                  0xffd084,
                );
          }
          if (s.n === 4 && t === "=" && !s.open && s.pos[0] !== spot(s, "K"))
            for (let j = -1; j <= 1; j++)
              cube(board, a, 0.194, b + j * 0.29, 0.104, 0.41, 0.2, 0xe94f35);
          continue;
        }
        const isHome = s.n === 4;
        cube(
          board,
          a,
          -0.31,
          b,
          0.999,
          0.435,
          0.999,
          isHome ? 0x8e4327 : 0xa4602e,
          0.065,
        );
        cube(
          board,
          a,
          -0.091,
          b,
          0.974,
          0.18,
          0.974,
          isHome ? (i % 2 ? 0xf9b558 : 0xec9c44) : i % 2 ? 0xa5cc54 : 0xb9d864,
          0.058,
        );
        if (t === "#") {
          ball(board, a, 0.172, b, 0.443, 0.29, 0.402, 0x1e8253);
          for (let k of [-1, 1])
            ball(
              board,
              a + k * 0.225,
              0.247,
              b - 0.063,
              0.246,
              0.266,
              0.296,
              k === 1 ? 0x3fa542 : 0x61b63b,
            );
          daisy(
            board,
            a - 0.08,
            0.493,
            b + 0.052,
            i % 2 ? 0xff8860 : 0xfff2dc,
            0.128,
          );
        } else if ("C*TpbK".includes(t)) {
          const col =
            t === "b"
              ? 0x14b786
              : t === "p"
                ? 0x2385ef
                : s.lights.includes(i)
                  ? 0x4fe1a3
                  : 0xffb41b;
          cyl(board, a, 0.025, b, 0.41, 0.432, 0.089, 0x6e4a30);
          cyl(board, a, 0.091, b, 0.383, 0.395, 0.069, col);
          if (t === "*" && !s.lights.includes(i))
            cyl(board, a, 0.198, b, 0.252, 0.24, 0.19, 0xffdd45);
        } else if (!isHome) {
          for (let k = 0; k < 3; k++)
            ball(
              board,
              a - 0.29 + k * 0.064,
              0.007,
              b + 0.293 + Math.sin(k) * 0.029,
              0.023,
              0.015,
              0.049,
              0x80b33a,
            );
        } else {
          for (let k of [-1, 1])
            cyl(
              board,
              a + 0.34 * k,
              0.006,
              b + 0.31,
              0.029,
              0.03,
              0.017,
              0xad6932,
            );
        }
      }
      land = merged(board);
      scene.add(land);
    }
    el("Field").dataset.renderer = "three";
    return (s, u, t) => {
      if (!canvas.clientWidth) return;
      if (w !== canvas.clientWidth) {
        w = canvas.clientWidth;
        render.setSize(w, Math.round((w * H) / W), false);
      }
      const id =
        s.n +
        ":" +
        s.lights.join(",") +
        ":" +
        (s.open || s.pos[0] === spot(s, "K"));
      if (which !== id) {
        build(s);
        which = id;
      }
      const close = u.photo;
      garden.visible = !close;
      home.visible = signal.visible = close;
      if (close)
        signal.material.emissive
          .setHex(0xff6521)
          .multiplyScalar(reduce ? 1 : 1 + Math.sin(5 * t));
      cam.zoom = close ? 1.96 : 1;
      cam.position.set(0, close ? 3.62 : 8.155, close ? 10 : 6);
      cam.lookAt(0, close ? 0.58 : 0.155, 0);
      cam.updateProjectionMatrix();
      const joy = s.won || close;
      for (const [r, o] of [pip, byte].entries()) {
        const [a, b, y] = position(s, r, u.motion);
        o.position.set(
          close ? (r ? 0.735 : -0.735) : a,
          (close ? 0.08 : 0) +
            (reduce
              ? 0
              : y +
                (close
                  ? 0
                  : joy
                    ? 0.063 * Math.abs(Math.sin(6 * t + r))
                    : 0.011 * Math.sin(t * 4 + r))),
          close ? 0 : b,
        );
        const ring = rings[r];
        ring.visible = !close && u.r === r && !s.won;
        ring.position.set(a, 0.081, b);
        o.scale.setScalar((r ? 0.316 : 0.273) * (close ? 1.34 : 1));
      }
      pilot.rotation.y = close ? -0.06 : -0.285;
      pilot.rotation.z = reduce ? 0 : 0.09 * Math.sin(t * 3);
      head.rotation.x =
        !s.awake && !close ? 0.22 : reduce ? 0 : 0.06 * Math.sin(t * 3);
      head.rotation.z = reduce ? 0 : 0.083 * Math.sin(t * 2);
      sprout.rotation.z = reduce ? 0 : 0.21 * Math.sin(t * 4);
      for (const e of eyes)
        e.scale.z =
          !close && !s.awake ? 0.125 : !reduce && t % 3 < 0.129 ? 0.05 : 1;
      fork.position.y = s.cargo ? 0.877 : 0.42;
      cover.visible = !close && s.n === 0 && !s.won;
      byte.visible = !cover.visible;
      cover.position.copy(byte.position);
      cover.rotation.z = reduce ? 0 : 0.07 * Math.sin(t * 6);
      beam.visible = !close && s.n === 3;
      if (beam.visible) {
        if (s.fixed) {
          if (!fixed) {
            wood.setTranslation({ x: 0, y: 0.59, z: 0 }, true);
            wood.setLinvel({ x: 0, y: 0, z: 0 }, true);
          }
          for (let i = 0; i < Math.min(3, u.steps); i++) physics.step();
          beam.position.set(0, reduce ? 0 : wood.translation().y, 0);
        } else if (s.cargo)
          beam.position.set(byte.position.x, 0.386, byte.position.z + 0.39);
        else beam.position.set(x(spot(s, "L")) - 3, 0.114, z(spot(s, "L")) - 2);
      }
      fixed = s.fixed;
      if (close) {
        land.visible = false;
        overlay.hidden = true;
      } else {
        land.visible = true;
        overlay.hidden = false;
        paint(s, u);
      }
      render.render(scene, cam);
    };
  } catch (error) {
    console.warn("Using the illustrated board", error);
    canvas.hidden = true;
    el("Field").dataset.renderer = "canvas";
    return (s, u) => paint(s, u, true);
  }
}
