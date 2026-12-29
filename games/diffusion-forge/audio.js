/**
 * 3D Diffusion Forge — Quiet-by-default Adaptive Noise-to-Harmony Web Audio Synth
 * Crossfades from filtered Gaussian static (t = 50) into shimmering crystalline chords (t -> 0).
 */
export class DiffusionAudioSynth {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.noiseGain = null;
    this.noiseFilter = null;
    this.chordGain = null;
    this.masterGain = null;
    this.oscs = [];
  }

  toggle() {
    if (this.enabled) {
      this.stop();
      return false;
    }
    this.start();
    return this.enabled;
  }

  start() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.14;
      this.masterGain.connect(this.ctx.destination);

      // Filtered white noise buffer for high-t Gaussian static
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      this.noiseFilter = this.ctx.createBiquadFilter();
      this.noiseFilter.type = 'bandpass';
      this.noiseFilter.frequency.value = 1400;
      this.noiseGain = this.ctx.createGain();
      this.noiseGain.gain.value = 0.32;
      src.connect(this.noiseFilter);
      this.noiseFilter.connect(this.noiseGain);
      this.noiseGain.connect(this.masterGain);
      src.start();

      // Crystalline triad chord emerging as t -> 0
      this.chordGain = this.ctx.createGain();
      this.chordGain.gain.value = 0.01;
      this.chordGain.connect(this.masterGain);
      for (const freq of [261.63, 329.63, 392.0, 523.25]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        osc.connect(this.chordGain);
        osc.start();
        this.oscs.push(osc);
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.masterGain.gain.setTargetAtTime(0.14, this.ctx.currentTime, 0.08);
    this.enabled = true;
  }

  stop() {
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    }
    this.enabled = false;
  }

  update(state) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const nLevel = Math.max(0.005, state.noiseCoeff * 0.34);
    const cLevel = Math.max(0.01, state.signalCoeff * 0.28);
    this.noiseGain?.gain.setTargetAtTime(nLevel, now, 0.06);
    this.noiseFilter?.frequency.setTargetAtTime(600 + state.noiseCoeff * 2200, now, 0.06);
    this.chordGain?.gain.setTargetAtTime(cLevel, now, 0.06);
  }
}
