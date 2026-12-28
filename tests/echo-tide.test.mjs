import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ECHO_MISSIONS,
  waveHeight,
  EchoSwarmWorld,
  explainEchoByDepth,
} from '../games/echo-tide/swarm-sim.js';

const read = (p) => readFileSync(new URL('..' + p, import.meta.url), 'utf8');

test('Gerstner storm wave height is bounded and varies dynamically over space and time', () => {
  const h1 = waveHeight(0, 0, 0, 0.5);
  const h2 = waveHeight(4.2, -3.1, 1.8, 0.5);
  assert.notEqual(h1, h2);
  assert.ok(Math.abs(h1) <= 0.6 && Math.abs(h2) <= 0.6);
});

test('Autonomous rescue swarm maintains local acoustic mesh and rescues survivors in Whiteout Beacon', () => {
  assert.equal(ECHO_MISSIONS.length, 3);
  const world = new EchoSwarmWorld('whiteout');
  assert.equal(world.drones.length, 6);
  assert.equal(world.survivors.length, 3);

  for (let i = 0; i < 60 * 16; i++) {
    world.step(1 / 60);
    if (world.finished) break;
  }

  const rescued = world.survivors.filter((s) => s.rescued).length;
  assert.ok(rescued >= 2, `Expected swarm to rescue at least 2/3 survivors within 16s, got ${rescued}`);
  assert.ok(world.coveragePct > 15);
});

test('Abyssal Trench hides survivors initially until 3D Sonar Ping shockwave reveals them', () => {
  const world = new EchoSwarmWorld('trench');
  assert.equal(world.survivors.filter((s) => s.discovered).length, 0, 'Trench survivors start hidden in fog');

  world.triggerSonarPing(2.0, 0.0);
  for (let i = 0; i < 90; i++) {
    world.step(1 / 60);
  }
  const revealed = world.survivors.filter((s) => s.discovered).length;
  assert.ok(revealed >= 3, `Expected Sonar Ping to reveal hidden Trench survivors, revealed ${revealed}`);
});

test('All 3 Dual-Depth lenses deliver distinct swarm intelligence explanations across all missions', () => {
  for (const m of ECHO_MISSIONS) {
    const unique = new Set(['curious', 'power', 'builder'].map((d) => explainEchoByDepth(m.id, d).body));
    assert.equal(unique.size, 3);
  }
});

test('Echo Tide 3D HTML exposes accessible tablist, range sliders, switches, X-Ray & VideoGame schema', () => {
  const html = read('/games/echo-tide/index.html');
  assert.match(html, /role="tablist"/);
  assert.equal((html.match(/role="tab"/g) || []).length, 3);
  assert.equal((html.match(/type="range"/g) || []).length, 3);
  assert.equal((html.match(/role="switch"/g) || []).length, 2);
  assert.match(html, /"@type":\s*"VideoGame"/);
  assert.match(html, /"three":\s*"\.\.\/wingman\/vendor\/three\.module\.js"/);

  // Homepage Echo Tide card should now point natively to games/echo-tide/ instead of external chatgpt.site
  const home = read('/index.html');
  assert.match(home, /href="games\/echo-tide\/"/);
  assert.doesNotMatch(home, /echo-tide-07-flight-m4nz/);
});
