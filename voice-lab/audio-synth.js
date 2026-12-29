/**
 * Voice & Deepfake Acoustic Forensics Lab — Quiet-by-Default Web Audio Acoustic Synth (`voice-lab/audio-synth.js`)
 *
 * Synthesizes recognizable acoustic signatures (never auto-plays; strictly triggered by user click):
 *  - Real Human signatures: organic F0 pitch wobble (vibrato/jitter), soft pink-noise micro-breath intakes, warm broadband ambiance.
 *  - AI Clone signatures: phase-locked flat F0 contour, metallic vocoder comb resonance, abruptly gated dead silence between pulses.
 */

export class VoiceForensicsSynth {
  constructor() {
    this.ctx = null;
    this.activeNodes = [];
  }

  _ensureCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  stop() {
    for (const node of this.activeNodes) {
      try {
        node.stop?.();
        node.disconnect?.();
      } catch {}
    }
    this.activeNodes = [];
  }

  /**
   * Play a 2.2-second acoustic prosody signature matching a forensics case.
   */
  playCaseSignature(caseData, { onEnded } = {}) {
    const ctx = this._ensureCtx();
    if (!ctx) return false;
    this.stop();

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.18, now);
    master.connect(ctx.destination);
    this.activeNodes.push(master);

    const isClone = Boolean(caseData.isAiClone);
    const baseHz = caseData.baseHz || 175;
    const pulses = [0.05, 0.42, 0.85, 1.32, 1.72];

    pulses.forEach((offset, idx) => {
      const start = now + offset;
      const dur = isClone ? 0.28 : 0.24 + (idx % 2) * 0.08;

      const osc = ctx.createOscillator();
      const formant = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = isClone ? 'sawtooth' : 'triangle';
      const pitchShift = isClone ? 1.0 : 1.0 + Math.sin(idx * 1.4) * 0.14;
      osc.frequency.setValueAtTime(baseHz * pitchShift, start);

      if (!isClone) {
        // Organic human inflection glide
        osc.frequency.exponentialRampToValueAtTime(baseHz * (pitchShift * 0.92), start + dur);
      }

      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(isClone ? 1650 : 920 + idx * 140, start);
      formant.Q.setValueAtTime(isClone ? 7.5 : 2.6, start);

      g.gain.setValueAtTime(0.001, start);
      g.gain.exponentialRampToValueAtTime(0.45, start + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(formant);
      formant.connect(g);
      g.connect(master);

      osc.start(start);
      osc.stop(start + dur + 0.02);
      this.activeNodes.push(osc, formant, g);
    });

    // Real human cases include subtle micro-breath noise between phrase bursts
    if (!isClone) {
      const len = Math.floor(ctx.sampleRate * 0.18);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.22 * Math.sin((i / len) * Math.PI);
      }
      const breath = ctx.createBufferSource();
      breath.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'highpass';
      bp.frequency.value = 1800;
      const bg = ctx.createGain();
      bg.gain.value = 0.28;
      breath.connect(bp);
      bp.connect(bg);
      bg.connect(master);
      breath.start(now + 0.68);
      this.activeNodes.push(breath, bp, bg);
    }

    if (typeof onEnded === 'function') {
      setTimeout(() => onEnded(), 2200);
    }
    return true;
  }

  playVerdictChime(correct) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = correct ? [440, 659.25] : [220, 164.81];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = correct ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, now + i * 0.09);
      g.gain.setValueAtTime(0.001, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.14, now + i * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.26);
    });
  }
}
