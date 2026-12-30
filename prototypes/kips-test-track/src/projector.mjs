import * as T from "three";
import { goal, predict, roll, gemX } from "./trick.mjs";

// A working miniature over the star, drawn in local tabletop coordinates.
// All tubes and the moving puck share the earned final attempt.
export function mountProjector({ scene, camera, pixel, spot, reduce }) {
  const host = new T.Group();
  host.name = "Pip’s saved trajectory";
  host.quaternion.copy(camera.quaternion);
  host.position.copy(pixel(916, 244, 1845));
  const unit = (0.222 * 1845) / 245000;
  scene.add(host);
  const vector = ([x, y], z = 0) => new T.Vector3(x - 833, 503 - y, z);
  const geometry = (shape, color, alpha = 1, z = 0) => {
    const mesh = new T.Mesh(
      shape,
      new T.MeshBasicMaterial({
        color,
        transparent: alpha < 1,
        opacity: alpha,
        side: T.DoubleSide,
        toneMapped: false,
        depthWrite: alpha >= 1,
      }),
    );
    mesh.position.z = z;
    mesh.renderOrder = 3 + z;
    host.add(mesh);
    return mesh;
  };
  const corners = new T.Shape(),
    rx = 739,
    ry = 324,
    r = 160;
  corners.moveTo(-rx + r, ry);
  corners.lineTo(rx - r, ry);
  corners.absarc(rx - r, ry - r, r, Math.PI * 0.5, 0, true);
  corners.lineTo(rx, -ry + r);
  corners.absarc(rx - r, -ry + r, r, 0, -Math.PI * 0.5, true);
  corners.lineTo(-rx + r, -ry);
  corners.absarc(-rx + r, -ry + r, r, -Math.PI * 0.5, -Math.PI, true);
  corners.lineTo(-rx, ry - r);
  corners.absarc(-rx + r, ry - r, r, Math.PI, Math.PI * 0.5, true);
  const shadow = spot(
    host,
    new T.Vector3(0, 0, -8),
    2414,
    1121,
    0x0046ff,
    0.78,
  );
  shadow.renderOrder = 1;
  geometry(new T.ShapeGeometry(corners), 0x011b40, 0.91);
  const path = new T.CurvePath();
  for (const c of corners.curves) {
    const pts = c.getPoints(26);
    for (let j = 1; j < pts.length; j++) {
      const v = (i) => new T.Vector3(pts[i].x, pts[i].y, 2);
      path.add(new T.LineCurve3(v(j - 1), v(j)));
    }
  }
  const outline = new T.TubeGeometry(path, 156, 6, 7, true);
  geometry(outline, 0x75fbff);
  geometry(new T.TubeGeometry(path, 156, 18, 6, true), 0x2ac3ff, 0.19);
  const capsule = new T.CapsuleGeometry(31, 144, 8, 12);
  const rail = geometry(capsule, 0xfad288, 1, 20);
  rail.rotation.z = Math.PI / 2;
  const pad = geometry(new T.RingGeometry(64, 72, 40), 0x6ceaff, 0.63);
  pad.position.copy(vector([312, 503], 13));
  const gem = geometry(new T.OctahedronGeometry(45), 0xffbb17);
  const gold = geometry(new T.RingGeometry(63, 70, 40), 0xffe499, 0.91);
  const puck = geometry(new T.SphereGeometry(45, 24, 12), 0xeaffff);
  const halo = spot(puck, new T.Vector3(0, 0, 2), 299, 299, 0x13edff, 0.87);
  halo.renderOrder = 48;
  const beamGeometry = new T.BufferGeometry();
  beamGeometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [216, -789, 0, -593, -312, 0, 590, -312, 0],
      3,
    ),
  );
  beamGeometry.setAttribute(
    "color",
    new T.Float32BufferAttribute(
      [0.38, 0.98, 1, 0.53, 0, 0.69, 1, 0.05, 0, 0.68, 1, 0.085],
      4,
    ),
  );
  const beam = new T.Mesh(
    beamGeometry,
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: T.DoubleSide,
    }),
  );
  host.add(beam);
  let lastBook = null,
    trail,
    points,
    flare,
    start = null;
  function redraw(book) {
    lastBook = book;
    const y = goal(2, book);
    const run = roll(predict(book, y), y);
    points = run.points.map((p) => vector(p, 35));
    const arc = new T.CatmullRomCurve3(points);
    if (trail)
      for (const o of [trail, flare]) {
        o.removeFromParent();
        o.geometry.dispose();
        o.material.dispose();
      }
    trail = geometry(new T.TubeGeometry(arc, 128, 9, 7, false), 0x6affff);
    flare = geometry(
      new T.TubeGeometry(arc, 128, 23, 7, false),
      0x00dcff,
      0.27,
    );
    gem.position.copy(vector([gemX, y], 43));
    gold.position.copy(vector([gemX, y], 26));
  }
  host.visible = false;
  return (time, visible, book) => {
    host.visible = !!(visible && book);
    if (!host.visible) {
      start = null;
      return;
    }
    if (lastBook !== book) redraw(book);
    if (start === null) start = time;
    const elapsed = time - start;
    const u = reduce ? 1 : Math.min(1, (elapsed % 2.62) / 1.8);
    const growth = reduce ? 1 : Math.min(1, 0.41 + elapsed * 2.8);
    host.scale.setScalar(unit * growth);
    const n = 128 * 7 * 6;
    trail.geometry.setDrawRange(0, n);
    flare.geometry.setDrawRange(0, Math.floor(128 * u) * 7 * 6);
    const frame = (points.length - 1) * u,
      i = Math.floor(frame);
    puck.position.copy(points[i]).lerp(points[i + 1] || points[i], frame - i);
    gem.rotation.y = time * 3.4;
    gold.scale.setScalar(
      !reduce && u === 1 ? 1.2 + 0.19 * Math.sin(time * 15) : 1,
    );
  };
}
