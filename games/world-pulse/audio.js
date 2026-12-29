/**
 * World Pulse 3D — Quiet-by-default Synthwave World-Model Audio Engine
 */
export class WorldPulseAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.master = null;
    this.droneOsc = null;
    this.droneFilter = null;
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
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.12;
      this.master.connect(this.ctx.destination);

      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 520;
      this.droneFilter.connect(this.master);

      this.droneOsc = this.ctx.createOscillator();
      this.droneOsc.type = 'sawtooth';
      this.droneOsc.frequency.value = 110;
      this.droneOsc.connect(this.droneFilter);
      this.droneOsc.start();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.master.gain.setTargetAtTime(0.12, this.ctx.currentTime, 0.08);
    this.enabled = true;
  }

  stop() {
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    }
    this.enabled = false;
  }

  update(coherencePct) {
    if (!this.enabled || !this.ctx || !this.droneOsc) return;
    const now = this.ctx.currentTime;
    const detune = coherencePct < 60 ? (60 - coherencePct) * 3.5 : 0;
    this.droneOsc.detune.setTargetAtTime(detune, now, 0.08);
    this.droneFilter.frequency.setTargetAtTime(360 + coherencePct * 8, now, 0.08);
  }

  playGateChime(hit = false) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = hit ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(hit ? 140 : 523.25, now);
    osc.frequency.exponentialRampToValueAtTime(hit ? 85 : 783.99, now + 0.18);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.24);
  }
}
