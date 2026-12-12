import { requestPlayback, releasePlayback, resumePlayback } from './playback.js';
import { parts } from './ui-sounds.js?v=sounds1';
// Pocket Mix shares the master volume and hero analyser with the independent lab effects.
export const loopAudio = (() => {
  'use strict';
  const beat = 60 / 116;
  const track = new URL('./midnight-drive-pocket-mix.mp3', import.meta.url);
  const notes = [62, 64, 66, 69, 71];
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  let ctx, master, meter, samples, score, fx, ui;
  let loading, source, startedAt = 0, position = 0;
  let music = false,
    effects = false,
    volume = 0.6;
  let sleepId,
    lastPing = -1,
    lastWin = -1,
    lastAction = -1,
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
    fx = channel(0.11);
    // Bypass the lab's echo delay so rapid taps stay crisp.
    ui = { input: fx.out };
    source = loading = null;
    position = 0;
    return true;
  }
  // Every voice owns its envelope. A short exponential tail avoids clicks.
  function voice(bus, t, f, amplitude, attack, decay, pan, bend = 0, wave = 'sine') {
    const osc = ctx.createOscillator(),
      env = gain(0, null);
    osc.type = wave;
    osc.frequency.setValueAtTime(f * 2 ** (bend / 12), t);
    if (bend) osc.frequency.exponentialRampToValueAtTime(f, t + Math.min(0.038, decay * 0.28));
    const finish = t + attack + decay;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(amplitude, t + attack);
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
  // Start loading only once the audio context is unlocked. Reuse the decoded
  // clip across slider changes and pauses, and let the audio clock loop it.
  async function loadTrack(context) {
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort(), 20000);
    try {
      const response = await fetch(track, { signal: request.signal });
      if (!response.ok) throw Error('Pocket Mix unavailable');
      return await context.decodeAudioData(await response.arrayBuffer());
    } finally {
      clearTimeout(timeout);
    }
  }
  function pauseTrack() {
    if (!source) return;
    const elapsed = Math.max(0, ctx.currentTime - startedAt);
    position = (position + elapsed) % source.buffer.duration;
    fade(score, 0);
    source.stop(ctx.currentTime + 0.12);
    source = null;
  }
  function playTrack(buffer) {
    const player = ctx.createBufferSource();
    player.buffer = buffer;
    player.loop = true;
    // A rapid mute and restart can overlap the previous source's fading tail.
    const output = gain(0, master);
    player.connect(output);
    player.onended = () => {
      player.disconnect();
      output.disconnect();
    };
    startedAt = ctx.currentTime;
    player.start(startedAt, position);
    source = player;
    score = output;
    fade(score, 0.69, 0.08);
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
    if (!running) pauseTrack();
    fade(fx.out, active && effects ? 1 : 0);
    if (!effects) {
      silence(fx);
      silence(ui);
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
      if (running && !source) {
        loading ??= loadTrack(ctx);
        const buffer = await loading;
        if (id !== epoch || document.hidden) return true;
        playTrack(buffer);
      }
      return true;
    } catch {
      // A superseded request must never tear down a newer playback session.
      return id !== epoch;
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
      clearTimeout(sleepId);
      source = loading = null;
      position = 0;
      lastPing = lastWin = lastAction = -1;
      voices.clear();
      music = effects = false;
      const failed = ctx;
      ctx = null;
      if (failed && failed.state !== 'closed') failed.close().catch(() => {});
      return false;
    },
    effect(kind, offset = 0) {
      if (!effects || !volume || !ctx || ctx.state !== 'running' || document.hidden) return false;
      const t = ctx.currentTime + 0.008;
      // Sketch accepts touch saves on pointerup, before the compatibility click.
      if (t - lastAction < 0.026 || (kind === 'save' && t - lastWin < 0.15) || voices.size > 30) return true;
      lastAction = t;
      for (const [note, delay, tail, level, bend = 0, pan = 0, wave] of parts(kind)) {
        voice(ui, t + delay / 1000, hz(note + offset), music ? level * 1.5 : level, .003, tail / 1000, pan, bend, wave);
      }
      return true;
    },
    ping(index = 0, success = false) {
      if (!effects || !ctx || ctx.state !== 'running' || document.hidden) return;
      const t = ctx.currentTime + 0.008;
      // Old lab handlers also ping during the same activation. Keep standalone game feedback.
      if (t - lastAction < 0.12 || (success ? t - lastWin < 0.45 : t - lastPing < 0.085)) return;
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
