// Elapsed-time pose. A short spring in Pip's neck takes the impact so the
// rigid shell, drive wheels and floor stay the right shape. Units are metres.
export function hopPose(elapsed, reduce = false) {
  const rest = { height: 0, neck: 0, tilt: 0 };
  if (!Number.isFinite(elapsed) || reduce || elapsed <= 0 || elapsed >= 1.7)
    return rest;
  const u = (start, end) =>
    Math.max(0, Math.min(1, (elapsed - start) / (end - start)));
  function arc(a, b) {
    const v = u(a, b);
    return 4 * v * (1 - v);
  }
  function spring(a, b) {
    const v = u(a, b);
    return v <= 0 || v >= 1 ? 0 : Math.sin(Math.PI * v);
  }
  // Equal acceleration on both arcs. The second lift is 4/9 of the height.
  return {
    height: 0.315 * arc(0.24, 0.84) + 0.14 * arc(0.94, 1.34),
    neck:
      -3.8 * spring(0, 0.24) +
      1.7 * spring(0.24, 0.84) -
      3.15 * spring(0.84, 0.94) +
      1.22 * spring(0.94, 1.34) -
      1.64 * spring(1.34, 1.56) +
      0.54 * spring(1.56, 1.7),
    tilt:
      0.29 * arc(0, 1.7) * Math.exp(-1.73 * elapsed) * Math.sin(14 * elapsed),
  };
}
