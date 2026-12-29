/**
 * Attention Galaxy 3D — Quiet-by-Default Cosmic Attention Chord Synth
 */
const SCALE_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

export class GalaxyAudioSynth {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.master = null;
  }

  toggle() {
    if (this.enabled) {
      this.enabled = false;
      return false;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.13;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.enabled = true;
    return true;
  }

  playAttentionChord(weights) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const ranked = weights
      .map((w, idx) => ({ w, idx }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 3);

    ranked.forEach(({ w, idx }, rank) => {
      if (w < 0.08) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = rank === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(SCALE_HZ[idx % SCALE_HZ.length], now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.24 * w, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.48);
    });
  }
}
