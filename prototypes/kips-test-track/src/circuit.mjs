import { Vector3, Matrix4, CatmullRomCurve3 } from "three";

// The car's +X axis points through the nose. Build a tangent + normal frame
// over the road. The vertical loop has its own inward normal even at the apex.
export function buildCircuit(pixel, origin) {
  const up = new Vector3(0, 0, 1),
    out = new Vector3(0.786, 0.618, 0).normalize();
  const surface = (x, y) => pixel(x, y, 1968780 / (530 + y));
  const radius = 0.729,
    base = surface(346, 412);
  const approach = new CatmullRomCurve3([
    origin,
    surface(405, 411),
    surface(370, 414),
    base,
  ]);
  const finish = new CatmullRomCurve3([
    base,
    surface(313, 417),
    surface(251, 419),
    surface(192, 410),
    surface(156, 398),
    surface(148, 383),
    surface(169, 368),
    surface(232, 358),
    surface(345, 350),
    surface(423, 334),
    surface(488, 340),
    surface(512, 351),
    surface(504, 369),
    surface(481, 385),
    origin,
  ]);
  const start = approach.getLength(),
    loop = 2 * Math.PI * radius,
    total = start + loop + finish.getLength();
  return function drive(fraction) {
    const distance = total * fraction;
    let at,
      nose,
      normal = up.clone();
    if (distance < start) {
      const t = distance / start;
      at = approach.getPointAt(t);
      nose = approach.getTangentAt(t);
      nose.lerp(out.clone().negate(), t ** 4).normalize();
    } else if (distance <= start + loop) {
      const t = (distance - start) / radius;
      const c = Math.cos(t),
        s = Math.sin(t);
      at = base
        .clone()
        .addScaledVector(out, -s * radius)
        .addScaledVector(up, radius * (1 - c));
      nose = out.clone().multiplyScalar(-c).addScaledVector(up, s);
      normal = up.clone().multiplyScalar(c).addScaledVector(out, s);
    } else {
      const t = Math.min(1, (distance - start - loop) / finish.getLength());
      at = finish.getPointAt(t);
      nose = finish.getTangentAt(t);
      nose.lerp(out.clone().negate(), Math.max(0, 1 - t * 20)).normalize();
    }
    const axle = new Vector3().crossVectors(normal, nose).normalize();
    normal.crossVectors(nose, axle).normalize();
    return { at, basis: new Matrix4().makeBasis(nose, axle, normal), distance };
  };
}
