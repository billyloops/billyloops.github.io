import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import mesh from "../assets/Experiment.glb";
import { portrait } from "./relay-portrait.mjs";
export function labView(el, reduce) {
  const canvas = el("Model"),
    hud = el("Ink"),
    c = hud.getContext("2d");
  const pose = { mood: "ask", used: false, lookX: 0, lookY: 0 };
  let pet,
    render,
    prev,
    busy = false;
  const ink = (color, width = 3) => {
    c.strokeStyle = color;
    c.lineWidth = width;
  };
  const circle = (x, y, r, color, w = 3, fill = false) => {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    if (fill) {
      c.fillStyle = color;
      c.fill();
    } else {
      ink(color, w);
      c.stroke();
    }
  };
  const line = (pts, col, w, dash = []) => {
    c.beginPath();
    c.setLineDash(dash);
    for (const [x, y] of pts) c.lineTo(x, y);
    ink(col, w);
    c.stroke();
    c.setLineDash([]);
  };
  const text = (txt, x, y, col, size = 18) => {
    c.font = "800 " + size + "px Outfit";
    c.fillStyle = col;
    c.textAlign = "center";
    c.fillText(txt, x, y);
  };
  const box = (x, y, w, h, r, color) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = color;
    c.fill();
  };
  async function init() {
    if (!pet && !busy) {
      busy = true;
      portrait(el("Pip"), reduce, () => pose)
        .then((fn) => {
          pet = fn;
          pet?.();
        })
        .catch(() => {});
    }
    if (render || canvas.dataset.mode) return;
    canvas.dataset.mode = "loading";
    try {
      const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
      if (!gl) throw Error();
      const rnd = new T.WebGLRenderer({
        canvas,
        context: gl,
        alpha: true,
        antialias: true,
      });
      rnd.setSize(1550, 868, false);
      const camera = new T.OrthographicCamera(0, 1000, 0, -560, 0.1, 2500);
      camera.position.set(0, 1200, 0);
      camera.up.set(0, 0, -1);
      camera.lookAt(0, 0, 0);
      const scene = (await new GLTFLoader().parseAsync(mesh.buffer, "")).scene;
      const env = new RoomEnvironment(),
        pm = new T.PMREMGenerator(rnd);
      scene.environment = pm.fromScene(env, 0.05).texture;
      scene.environmentIntensity = 0.48;
      env.dispose();
      pm.dispose();
      const key = new T.DirectionalLight(0xffeed6, 2.15);
      key.position.set(-250, 720, -380);
      scene.add(key, new T.HemisphereLight(0xfff7ea, 0x7095c0, 1.23));
      const pip = scene.getObjectByName("Pilot"),
        gem = scene.getObjectByName("Prism"),
        gate = scene.getObjectByName("Gate");
      const occlusion = document.createElement("canvas");
      occlusion.width = occlusion.height = 128;
      const ctx = occlusion.getContext("2d"),
        g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "#000918ee");
      g.addColorStop(0.54, "#000918b5");
      g.addColorStop(1, "#00091800");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      const texture = new T.CanvasTexture(occlusion);
      function shadow(obj, size) {
        const o = new T.Mesh(
          new T.PlaneGeometry(size, size),
          new T.MeshBasicMaterial({
            map: texture,
            transparent: true,
            depthWrite: false,
          }),
        );
        o.rotation.x = -Math.PI / 2;
        o.position.set(4, 7, 10);
        obj.add(o);
      }
      shadow(pip, 108);
      shadow(gate, 136);
      shadow(gem, 96);
      render = (t, x, y, a) => {
        pip.position.set(x, 0, y);
        pip.rotation.y = -a;
        gem.position.z = t.y;
        gate.visible = !!t.gate;
        gate.position.z = t.gate;
        rnd.render(scene, camera);
      };
      canvas.dataset.mode = "three";
      if (prev) paint(...prev);
    } catch {
      fallback();
    }
  }
  function fallback() {
    canvas.dataset.mode = "canvas";
    canvas.hidden = true;
    render = null;
    if (prev) paint(...prev);
  }
  canvas.addEventListener("webglcontextlost", fallback);
  function paint(t, info) {
    prev = [t, info];
    const {
      guess,
      actual,
      brain,
      aim,
      trail,
      mood,
      ball = [120, 280],
      angle = 0,
      flash = 0,
    } = info;
    const [x, y] = ball;
    Object.assign(pose, {
      mood,
      lookX: (x - 500) / 500,
      lookY: (y - 280) / 220,
    });
    pet?.();
    c.setTransform(1.6, 0, 0, 1.6, 0, 0);
    c.clearRect(0, 0, 1000, 560);
    c.lineCap = "round";
    c.lineJoin = "round";
    if (render) render(t, x, y, angle);
    else {
      box(3, 4, 994, 552, 60, "#d49756");
      box(25, 26, 950, 508, 45, "#073650");
      for (const j of [10, 505]) box(100, j, 800, 45, 19, "#163873");
      if (t.gate) {
        circle(610, t.gate, 40, "#ff682a", 0, true);
        circle(610, t.gate, 22, "#ffdd92", 0, true);
      }
      circle(865, t.y, 28, "#ffca52", 0, true);
      circle(865, t.y, 21, "#52fff2", 0, true);
      circle(x, y, 29, "#fff1d8", 0, true);
      box(x - 21, y - 14, 42, 28, 12, "#031631");
      for (let i of [-8, 8]) circle(x + i, y, 4, "#76fff2", 0, true);
    }
    c.save();
    c.beginPath();
    c.roundRect(59, 54, 882, 452, 32);
    c.clip();
    const shade = c.createRadialGradient(460, 250, 100, 480, 280, 540);
    shade.addColorStop(0, "#006fad13");
    shade.addColorStop(1, "#02103190");
    c.fillStyle = shade;
    c.fillRect(0, 0, 1000, 560);
    const edge = c.createLinearGradient(0, 54, 0, 506);
    edge.addColorStop(0, "#030921ae");
    edge.addColorStop(0.09, "#03122800");
    edge.addColorStop(0.91, "#03122800");
    edge.addColorStop(1, "#03092199");
    c.fillStyle = edge;
    c.fillRect(0, 0, 1000, 560);
    c.restore();
    if (render) {
      c.save();
      c.globalCompositeOperation = "destination-out";
      circle(865, t.y, 29, "white", 0, true);
      if (t.gate) circle(610, t.gate, 40, "white", 0, true);
      circle(x, y, 31, "white", 0, true);
      c.restore();
    }
    if (info.move === 0 || info.move === 1) {
      const u = info.move === 0 ? 865 : 610,
        from = info.move === 0 ? t.y : t.gate,
        end = info.move === 0 ? 400 : 135,
        dir = Math.sign(end - from);
      if (Math.abs(end - from) > 100) {
        c.setLineDash([6, 7]);
        circle(u, end, 36, "#ffedb4ab", 3);
        c.setLineDash([]);
        line(
          [
            [u, from + dir * 53],
            [u, end - dir * 49],
          ],
          "#fff0a4",
          4,
          [5, 8],
        );
        line(
          [
            [u - 10, end - dir * 63],
            [u, end - dir * 49],
            [u + 10, end - dir * 63],
          ],
          "#fff0a4",
          4,
        );
      }
    }
    for (let j = 110; j <= 450; j += 34)
      for (let i = 170; i <= 818; i += 34)
        circle(i, j, 1.25, "#c1ebff3d", 0, true);
    for (let side of [-1, 1]) {
      const z = 280 + side * 221;
      if (side === t.rail) {
        c.shadowBlur = 18;
        c.shadowColor = "#ffcd45";
        line(
          [
            [304, z],
            [696, z],
          ],
          "#ffe58b",
          6,
        );
        c.shadowBlur = 0;
        for (let i = -3; i <= 3; i++)
          line(
            [
              [493 + i * 23, z - side * 20],
              [500 + i * 23, z - side * 13],
              [507 + i * 23, z - side * 20],
            ],
            "#ffdc71",
            3,
          );
      }
    }
    line(
      [
        [865, 91],
        [865, t.y - 42],
      ],
      "#9ed6f776",
      2,
      [5, 8],
    );
    line(
      [
        [865, t.y + 42],
        [865, 469],
      ],
      "#9ed6f776",
      2,
      [5, 8],
    );
    circle(865, t.y, 38, "#85fff7", 2);
    circle(865, t.y, 34, "#ffcf66", 3);
    if (t.gate) circle(610, t.gate, 44, "#ff976d", 2);
    if (guess && brain) {
      line(guess.pts, "#62baff", 5, [12, 11]);
      let end = guess.pts.at(-1);
      circle(...end, 13, "#62baff");
    }
    if (aim) {
      line(aim.pts, "#ffdc7b", 4, [8, 8]);
      const [u, v] = aim.pts[1];
      circle(u, v, 15, "#fff1b6", 4);
      circle(u, v, 5, "#ffe16a", 0, true);
    }
    if (trail?.length > 1) {
      const color = !actual || actual.ok ? "#54ffb0" : "#ff9761";
      c.shadowBlur = 13;
      c.shadowColor = color;
      line(trail, color, 6);
      c.shadowBlur = 0;
      line(trail, "#fff9df", 2);
      if (actual?.hit) circle(...actual.hit, 22, "#ff8451", 5);
    }
    if (render) {
      c.save();
      c.globalCompositeOperation = "destination-out";
      circle(x, y, 27, "white", 0, true);
      c.restore();
    }
    if (flash) {
      c.globalAlpha = flash;
      for (let j = 0; j < 12; j++) {
        let a = (j * Math.PI) / 6;
        const at = (n) => [x + n * Math.cos(a), y + n * Math.sin(a)];
        line([at(44), at(46 + 24 * flash)], "#ffef96", 4);
      }
      c.globalAlpha = 1;
    }
    if (
      brain &&
      guess &&
      !aim &&
      !trail &&
      (!t.gate || Math.abs(t.gate - 280) > 80)
    ) {
      box(385, 239, 230, 45, 20, "#05233ac9");
      text("Pip’s prediction", 500, 268, "#86d5ff", 22);
    }
  }
  return { init, paint };
}
