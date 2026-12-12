import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const simulations = process.env.BL_ROOT
  ? pathToFileURL(resolve(process.env.BL_ROOT, 'assets/quick-sim.js'))
  : new URL('../assets/quick-sim.js', import.meta.url);
const { arm, courses, evolution, frames, limit, odds, parseChallenge, scan, swarm, temperature, weeklyCourse } =
  await import(simulations);

test('course changes on Monday at 00:00 UTC and repeats every four weeks', () => {
  const start = Date.UTC(2026, 11, 7);
  const week = 7 * 86400000;
  assert.deepEqual(courses.map(c => c.name), ['The gap', 'High pass', 'Low bridge', 'Needle eye']);
  for (let i = 0; i <= 4; i++) {
    assert.equal(weeklyCourse(start + week * i - 1), (i + 3) % 4);
    assert.equal(weeklyCourse(start + week * i), i % 4);
  }
});

test('shared v1 scores stay reproducible on all courses across different draw rates', () => {
  assert.equal(frames, 240);
  // Frozen examples cover each course, both slider limits, and the first screen.
  const scores = [[52, 51, 38], [52, 52, 41], [52, 49, 36], [52, 45, 34]];
  scores.forEach((row, layout) => {
    [0, 46, 100].forEach((spacing, i) => {
      const link = '#challenge=swarm-v1.' + layout + '.' + spacing;
      const target = row[i];
      assert.deepEqual(parseChallenge(link), { layout, spacing, target });
      const sim = swarm(spacing, layout);
      assert.equal(sim.units.length, 52);
      assert.equal(sim.score, 0);
      let previous = 0;
      for (const frame of [1, 27, 80, 117, 198, 240, 290]) {
        sim.advance(frame);
        assert.ok(sim.score >= previous && sim.score <= target);
        assert.equal(sim.score, sim.units.filter(bot => bot.crossed).length);
        previous = sim.score;
      }
      assert.equal(sim.score, target);
    });
  });
  assert.equal(parseChallenge('#challenge=swarm-v1.0.42').target, 52);
  assert.equal(parseChallenge('#challenge=swarm-v1.0.43').target, 51);
});

test('challenge links reject invalid versions, courses, spacing and score overrides', () => {
  for (const input of ['', '#challenge=', '#lab=swarm', '#challenge=swarm-v2.0.46',
    ...['4.50', '-1.0', '0.101', '0.-1', '0.02', '1.2.5', '0.46&score=52', '0.46#extra']
      .map(suffix => '#challenge=swarm-v1.' + suffix)]) {
    assert.equal(parseChallenge(input), null, input);
  }
});

test('raising temperature flattens word probabilities while preserving the favorite', () => {
  assert.equal(temperature(0), 0.2);
  assert.ok(Math.abs(temperature(100) - 2) < 1e-12);
  for (const v of [0, 54, 100]) {
    const p = odds(v);
    assert.equal(p.length, 5);
    assert.ok(p.every((x, i) => x > 0 && (!i || x < p[i - 1])));
    assert.ok(Math.abs(p.reduce((a, b) => a + b) - 1) < 1e-12);
  }
  assert.ok(odds(0)[0] > odds(100)[0]);
  assert.ok(odds(0)[4] < odds(100)[4]);
});

test('the race keeps its strongest drivers and zero mutation leaves the leader unchanged', () => {
  const race = evolution(24), control = evolution(0);
  const initial = race.drivers[0].error;
  for (let generation = 2; generation <= 12; generation++) {
    const previous = race.drivers[0].error;
    race.next();
    control.next();
    assert.equal(race.generation, generation);
    assert.equal(race.drivers.length, 16);
    assert.ok(race.drivers[0].error <= previous);
    assert.equal(control.drivers[0].error, initial);
  }
  assert.ok(race.drivers[0].error < initial);
});

test('centering the scanner opens sight lines and every ray stops at a wall', () => {
  assert.equal(scan(12).count, 7);
  assert.equal(scan(50).count, 12);
  for (const v of [0, 12, 50, 100]) {
    const s = scan(v);
    assert.equal(s.rays.length, 56);
    assert.equal(s.count, s.rays.filter(r => r.x > s.wall).length);
    for (const ray of s.rays) {
      const onWall = ray.x === s.wall || ray.x === 621 || Math.abs(ray.y - 16) < 1e-8 || Math.abs(ray.y - 272) < 1e-8;
      assert.ok(onWall);
      if (ray.x === s.wall) assert.ok(ray.y < 114 || ray.y > 174);
    }
  }
});

test('the arm reaches its last feasible slider step without stretching either link', () => {
  assert.ok(arm(limit).margin >= 0);
  assert.ok(arm(limit + 0.1).margin < 0);
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const v of [0, 57, limit, limit + 0.1, 100]) {
    const { base, elbow, end, x, y, margin } = arm(v);
    assert.ok(Math.abs(distance(base, elbow) - 200) < 1e-8);
    assert.ok(Math.abs(distance(elbow, end) - 163) < 1e-8);
    assert.ok(Math.abs(distance(end, [x, y]) - Math.max(0, -margin)) < 1e-8);
  }
});
