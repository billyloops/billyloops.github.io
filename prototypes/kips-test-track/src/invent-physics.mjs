import R from "@dimforge/rapier3d-compat/rapier.es.js";
let ready;
export const initPhysics = () => (ready ??= R.init());
export const parts = {
  magnet: ["Magnet", 1, "Pull the bolt in from farther away."],
  grip: ["Grip wheels", 0, "Scoop the bolt up close. Cushion a hard landing."],
  boost: ["Booster", 2, "Jump the gap. Turn the nozzle to change the arc."],
  battery: ["Battery", 0, "Supply two more power units."],
  wing: ["Glider", 1, "Ride an updraft and soften the landing."],
  eye: ["Sensor", 1, "Trigger the fitted tools at the green stripe."],
};
export const power = (a) => a.reduce((v, k) => v + parts[k][1], 0);
export const capacity = (a) => (a.includes("battery") ? 4 : 2);
export function fit(a, k) {
  if (!parts[k]) return a;
  if (a.includes(k)) return a.filter((x) => x !== k);
  return a.length < 3 ? [...a, k] : a;
}
export function course(n, a, offset = 0) {
  return {
    lo: n ? 5.4 : a.includes("magnet") ? 3.4 : 5.8,
    hi: n ? 7.35 : 7.5,
    end: 16,
    edge: 7.6,
    far: (n === 2 ? 11.8 : 11.35) + offset,
  };
}
// A velocity-controlled motor, one pulse and rigid contacts. Y is vertical.
export function run(n, a, high = false, offset = 0) {
  const w = new R.World({ x: 0, y: -16, z: 0 }),
    c = course(n, a, offset);
  w.timestep = 1 / 60;
  function floor(l, r) {
    w.createCollider(
      R.ColliderDesc.cuboid((r - l) / 2, 0.4, 2)
        .setTranslation((l + r) / 2, -0.4, 0)
        .setFriction(0),
    );
  }
  floor(-3, n ? c.edge : 20);
  if (n) floor(c.far, 20);
  const b = w.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(0, 0.46, 0)
      .lockRotations()
      .setCcdEnabled(true),
  );
  w.createCollider(R.ColliderDesc.ball(0.45).setFriction(0), b);
  const has = (k) => a.includes(k),
    s = {
      x: 0,
      y: 0.46,
      vy: 0,
      t: 0,
      fired: false,
      grab: false,
      landing: 0,
      done: false,
      ok: false,
    };
  function finish(ok, why) {
    Object.assign(s, { done: true, ok, why });
    w.free();
  }
  function step(tap = false) {
    if (s.done) return s;
    let vy = b.linvel().y;
    if (!s.fired && (tap || (has("eye") && s.x >= 6.25))) {
      s.fired = true;
      s.at = s.x;
      if (!n)
        s.grab = (has("magnet") || has("grip")) && s.x >= c.lo && s.x <= c.hi;
      else if (s.x < c.edge + 0.15) {
        if (has("boost")) vy = high ? 12 : 10;
        else if (has("wing")) vy = 6.6;
        if (has("wing")) b.setGravityScale(has("boost") ? 1 : 0.48, true);
      }
    }
    if (has("wing") && s.fired && vy < -5) vy = -5;
    b.setLinvel({ x: 4.5, y: vy, z: 0 }, true);
    w.step();
    const p = b.translation();
    Object.assign(s, { x: p.x, y: p.y, vy: b.linvel().y, t: s.t + 1 });
    if (n && p.x > c.far && p.y < 0.5 && vy < -1 && !s.landing) {
      s.landing = -vy * (has("grip") ? 0.6 : 1);
      if (n === 2 && s.landing > 8) finish(false, "hard");
    }
    if (s.done) return s;
    if (p.y < -1 || s.t > 300)
      finish(
        false,
        !has("boost") && !has("wing")
          ? "lift"
          : !s.fired || s.at > c.hi
            ? "late"
            : "short",
      );
    else if (p.x >= c.end && (!n || p.y < 0.5))
      finish(
        n > 0 || s.grab,
        n || s.grab
          ? "win"
          : !has("magnet") && !has("grip")
            ? "tool"
            : s.at < c.lo
              ? "early"
              : "late",
      );
    return s;
  }
  return {
    s,
    step,
    dispose() {
      if (!s.done) {
        w.free();
        s.done = true;
      }
    },
  };
}
