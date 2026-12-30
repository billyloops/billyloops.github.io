// Original Google Ultra / Gemini score. Render a stereo loop, including wrapped release tails.
import fs from "node:fs";
import { spawnSync } from "node:child_process";
const score = JSON.parse(fs.readFileSync("assets/menu-score.json"));
const hz = 44100,
  beat = 60 / 92,
  length = Math.round(hz * beat * 64),
  tau = Math.PI * 2;
const l = new Float32Array(length),
  r = new Float32Array(length);
let seed = 2859;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
function add(i, a, p) {
  i %= length;
  l[i] += a * Math.sqrt(1 - p);
  r[i] += a * Math.sqrt(p);
}
function note(kind, t, midi, d, v, p) {
  const freq = 440 * 2 ** ((midi - 69) / 12),
    speed = (freq * tau) / hz;
  const [decay, attack, tail, partials] = {
    bass: [
      0.46,
      0.009,
      0.09,
      [
        [1, 1],
        [2, 0.38],
        [3, 0.14],
        [4, 0.055],
      ],
    ],
    keys: [
      0.72,
      0.018,
      0.28,
      [
        [1, 1],
        [1.003, 0.41],
        [2, 0.15],
        [3.01, 0.07],
        [5, 0.04],
      ],
    ],
    wood: [
      0.23,
      0.003,
      0.105,
      [
        [1, 1],
        [3.97, 0.24],
        [9.9, 0.04],
      ],
    ],
    bell: [
      0.42,
      0.005,
      0.16,
      [
        [1, 1],
        [2.008, 0.32],
        [5.4, 0.105],
        [8.63, 0.063],
      ],
    ],
  }[kind];
  const start = Math.round(t * hz);
  for (let i = 0; i < hz * (d + tail * 6); i++) {
    const x = i / hz,
      ph = speed * i;
    let a = 0;
    for (const [ratio, vol] of partials)
      a +=
        Math.sin(ph * ratio) * vol * Math.exp((-x * Math.sqrt(ratio)) / decay);
    if (kind === "wood" || kind === "bass")
      a += (rand() - 0.5) * 0.23 * Math.exp(-x * 210);
    add(
      start + i,
      a * v * Math.min(1, x / attack) * Math.exp(-Math.max(0, x - d) / tail),
      p,
    );
  }
}
function brush(t, v, p, low) {
  let prev = 0,
    filter = 0;
  for (let i = 0; i < hz * 0.24; i++) {
    const n = rand() - 0.5,
      x = i / hz;
    filter += (n - filter) * 0.15;
    add(
      Math.round(t * hz) + i,
      (low ? filter : n - prev) *
        v *
        Math.exp(-x * (low ? 24 : 44)) *
        Math.min(1, x / 0.008),
      p,
    );
    prev = n;
  }
}
for (const [j, bar] of score.bars.entries()) {
  const t = (q) => beat * (4 * j + q / 4 + (q % 2 ? 0.042 : 0));
  note("bass", t(0), bar.bass[0], beat * 1.66, 0.29, 0.48);
  note("bass", t(8), bar.bass[1], beat * (j % 2 ? 0.76 : 1.24), 0.22, 0.48);
  bar.chord.forEach((n, i) => {
    note("keys", t(0) + 0.012 * i, n, beat * 1.92, 0.071, 0.24 + i * 0.12);
    note(
      "keys",
      t(j % 2 ? 11 : 10) + 0.009 * i,
      n,
      beat * 0.72,
      0.045,
      0.62 - i * 0.08,
    );
  });
  for (const [q, n, d] of bar.lead)
    note("wood", t(q), n, (d * beat) / 4, 0.178 + rand() * 0.036, 0.37);
  for (const [q, n, d] of bar.reply)
    note("bell", t(q), n, (d * beat) / 4, 0.073, 0.68);
  for (let i = 0; i < 16; i += 2)
    brush(t(i) + 0.009, i % 4 ? 0.016 : 0.025, 0.66, false);
  for (let i of [4, 12]) brush(t(i) + 0.012, 0.17, 0.31, true);
}
for (const side of [l, r]) {
  const dry = side.slice();
  for (const [delay, amount] of [
    [0.031, 0.095],
    [0.057, 0.072],
    [0.112, 0.053],
    [beat * 0.75, 0.065],
    [beat * 1.5, 0.027],
  ]) {
    const offset = Math.round((delay + (side === r ? 0.008 : 0)) * hz);
    for (let i = 0; i < length; i++)
      side[(i + offset) % length] += dry[i] * amount;
  }
}
const samples = new Float32Array(length * 2);
for (let i = 0; i < length; i++) {
  samples[i * 2] = Math.tanh(l[i] * 1.3);
  samples[i * 2 + 1] = Math.tanh(r[i] * 1.3);
}
const enc = spawnSync(
  "ffmpeg",
  [
    "-loglevel",
    "error",
    "-y",
    "-f",
    "f32le",
    "-ar",
    String(hz),
    "-ac",
    "2",
    "-i",
    "pipe:0",
    "-b:a",
    "112k",
    "-metadata",
    "title=" + score.title,
    "assets/legacy-workshop-menu.mp3",
  ],
  { input: Buffer.from(samples.buffer) },
);
if (enc.status !== 0) throw enc.error ?? Error(enc.stderr.toString());
console.log(score.title, length / hz);
