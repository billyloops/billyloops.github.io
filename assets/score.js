import { requestPlayback, releasePlayback, resumePlayback } from './playback.js';
/* Billy Loops — "Afterimage". Original eight-bar score synthesized in the browser. */
export const loopAudio = (() => {
  'use strict';
  const beat = 60 / 74;
  // Bass, then four voices. Shared tones ring through the chord changes.
  const harmony = [
    [38, 57, 61, 64, 66],
    [37, 52, 57, 59, 64],
    [35, 54, 57, 62, 64],
    [31, 50, 57, 59, 66],
    [42, 57, 59, 62, 64],
    [33, 52, 57, 62, 64],
    [35, 54, 57, 62, 66],
    [31, 50, 57, 59, 64],
  ];
  // Eighth-note offsets, pitch, velocity. Leave space for the stereo echoes.
  const melody = [
    [
      [0, 78, 1],
      [2, 81, 0.58],
      [3, 76, 0.78],
      [6, 71, 0.68],
    ],
    [[5, 69, 0.38]],
    [
      [1, 74, 0.75],
      [4, 76, 0.56],
      [7, 69, 0.45],
    ],
    [
      [2, 71, 0.58],
      [5, 66, 0.42],
    ],
    [
      [0, 78, 0.86],
      [2, 81, 0.63],
      [3, 76, 0.8],
      [6, 71, 0.71],
    ],
    [
      [3, 74, 0.5],
      [5, 69, 0.4],
    ],
    [
      [0, 71, 0.65],
      [3, 69, 0.48],
      [5, 66, 0.52],
    ],
    [
      [1, 64, 0.51],
      [3, 69, 0.36],
    ],
  ];
  const notes = [62, 64, 66, 69, 71];
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  let ctx, master, meter, samples, padWave, score, fx;
  let music = false,
    effects = false,
    volume = 0.6;
  let tickId,
    sleepId,
    next = 0,
    step = 0,
    lastPing = -1,
    lastWin = -1,
    epoch = 0;
  const voices = new Set();
  let interrupted = () => {};

  function gain(value, destination) {
    const node = ctx.createGain();
    node.gain.value = value;
    if (destination) node.connect(destination);
    return node;
  }
  function stereo(source, pan, destination) {
    if (!ctx.createStereoPanner) {
      source.connect(destination);
      return null;
    }
    const node = ctx.createStereoPanner();
    node.pan.value = pan;
    source.connect(node);
    node.connect(destination);
    return node;
  }
  function channel(wet) {
    const out = gain(0, master),
      input = gain(1, out);
    for (const side of [-1, 1]) {
      const delay = ctx.createDelay(1),
        filter = ctx.createBiquadFilter();
      delay.delayTime.value = beat * (side < 0 ? 0.75 : 0.5);
      filter.frequency.value = 2250;
      input.connect(delay);
      delay.connect(filter);
      filter.connect(gain(0.28, delay));
      const send = gain(wet, null);
      filter.connect(send);
      stereo(send, side * 0.8, out);
    }
    return { input, out };
  }
  function init() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    ctx = new Context();
    const current = ctx;
    ctx.onstatechange = () => {
      if (current === ctx && (music || effects) && !document.hidden && ctx.state !== 'running') interrupted();
    };
    meter = ctx.createAnalyser();
    meter.fftSize = 1024;
    samples = new Uint8Array(meter.fftSize);
    meter.connect(ctx.destination);
    master = gain(0, meter);
    score = channel(0.18);
    fx = channel(0.11);
    padWave = ctx.createPeriodicWave(new Float32Array(5), new Float32Array([0, 1, 0.24, 0.09, 0.035]));
    return true;
  }
  // Every voice owns its envelope. A short exponential tail avoids clicks.
  function voice(bus, t, f, amplitude, attack, decay, pan, kind) {
    const osc = ctx.createOscillator(),
      env = gain(0, null);
    if (kind === 'pad') osc.setPeriodicWave(padWave);
    osc.frequency.setValueAtTime(f, t);
    if (kind === 'pulse') osc.frequency.exponentialRampToValueAtTime(f * 0.5, t + 0.085);
    const finish = t + attack + decay;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(amplitude, t + attack);
    if (kind === 'pad') env.gain.linearRampToValueAtTime(amplitude * 0.62, t + attack + decay * 0.46);
    env.gain.exponentialRampToValueAtTime(0.00003, finish);
    env.gain.linearRampToValueAtTime(0, finish + 0.01);
    osc.connect(env);
    const panner = stereo(env, pan, bus.input);
    const v = { osc, bus };
    voices.add(v);
    osc.onended = () => {
      voices.delete(v);
      osc.disconnect();
      env.disconnect();
      panner?.disconnect();
    };
    osc.start(t);
    osc.stop(finish + 0.02);
  }
  function glass(bus, t, midi, v, pan = 0) {
    const f = hz(midi);
    voice(bus, t, f, 0.087 * v, 0.012, 2.15, pan);
    voice(bus, t, f * 2.006, 0.023 * v, 0.006, 0.76, pan);
    voice(bus, t, f * 3.018, 0.008 * v, 0.004, 0.21, -pan);
  }
  function schedule() {
    const now = ctx.currentTime;
    if (next < now - 0.06) next = now + 0.02;
    while (next < now + 0.18) {
      const bar = step >> 3,
        eighth = step % 8,
        chord = harmony[bar],
        t = Math.max(next, now);
      if (!eighth) {
        voice(score, t, hz(chord[0]), 0.113, 0.16, beat * 5, 0, 'pad');
        chord.slice(1).forEach((pitch, i) => {
          for (const side of [-1, 1]) {
            voice(
              score,
              t + 0.041 * i,
              hz(pitch) * (1 + 0.0019 * side),
              0.035,
              0.54 + 0.05 * i,
              beat * 6.8,
              0.19 * (i - 1.5) + 0.29 * side,
              'pad'
            );
          }
        });
      }
      if (eighth % 4 === 0) voice(score, t, 132, eighth ? 0.054 : 0.085, 0.009, 0.51, 0, 'pulse');
      for (const [offset, n, v] of melody[bar]) {
        if (offset === eighth) glass(score, t, n, v, 0.22 * Math.sin(step));
      }
      next += beat / 2;
      step = (step + 1) % 64;
    }
  }
  function fade(node, target, timeConstant = 0.022) {
    node.gain.setTargetAtTime(target, ctx.currentTime, timeConstant);
  }
  function silence(bus) {
    for (const v of voices) if (v.bus === bus) v.osc.stop(ctx.currentTime + 0.12);
  }
  async function sync(automatic) {
    if (!ctx) return true;
    const id = ++epoch;
    clearTimeout(sleepId);
    const active = (music || effects) && !document.hidden;
    const running = music && !document.hidden;
    fade(master, active ? volume : 0, automatic ? 0.145 : 0.022);
    fade(score.out, running ? 1 : 0);
    fade(fx.out, active && effects ? 1 : 0);
    if (!effects) silence(fx);
    if (!running && tickId != null) {
      clearInterval(tickId);
      tickId = null;
      silence(score);
      step = 0;
    }
    if (!active) {
      sleepId = setTimeout(() => {
        if (epoch === id && ctx.state !== 'closed') ctx.suspend().catch(() => {});
      }, 165);
      return true;
    }
    try {
      const started = await resumePlayback(ctx, automatic ? 500 : 2000);
      if (id !== epoch) return true;
      if (!started) return false;
      if (running && tickId == null) {
        next = ctx.currentTime + 0.025;
        schedule();
        tickId = setInterval(schedule, 85);
      }
      return true;
    } catch {
      return false;
    }
  }
  const loopAudio = {
    onInterrupted(handler) {
      interrupted = handler;
    },
    async set(enableMusic, enableEffects, amount = volume, { automatic = false } = {}) {
      music = !!enableMusic;
      effects = !!enableEffects;
      if (Number.isFinite(amount)) volume = Math.max(0, Math.min(1, amount));
      try {
        if (music || effects) requestPlayback(loopAudio);
        else releasePlayback(loopAudio);
        if (music || effects) {
          if ((!ctx || ctx.state === 'closed') && !init()) throw Error('Web Audio unavailable');
        }
        if (await sync(automatic)) return true;
      } catch { /* A retry must start with a fresh context. */ }
      releasePlayback(loopAudio);
      clearInterval(tickId);
      clearTimeout(sleepId);
      tickId = null;
      step = 0;
      lastPing = lastWin = -1;
      voices.clear();
      music = effects = false;
      const failed = ctx;
      ctx = null;
      if (failed && failed.state !== 'closed') failed.close().catch(() => {});
      return false;
    },
    ping(index = 0, success = false) {
      if (!effects || !ctx || ctx.state !== 'running' || document.hidden) return;
      const t = ctx.currentTime + 0.008;
      if (success ? t - lastWin < 0.45 : t - lastPing < 0.085) return;
      lastPing = t;
      const n = notes[index] || notes[0];
      glass(fx, t, n, 0.94, -0.12);
      if (success) {
        lastWin = t;
        glass(fx, t + 0.108, 74, 0.6, 0.24);
        glass(fx, t + 0.221, 78, 0.56, -0.2);
        glass(fx, t + 0.36, 81, 0.49, 0.16);
      }
    },
    level() {
      if ((!music && !effects) || !meter || ctx.state !== 'running' || document.hidden) return 0;
      meter.getByteTimeDomainData(samples);
      let power = 0;
      for (const s of samples) power += (s - 128) ** 2;
      return Math.min(1, Math.sqrt(power / samples.length) / 9);
    },
  };
  return loopAudio;
})();
