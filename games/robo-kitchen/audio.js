/**
 * Robo-Kitchen 3D — Quiet-by-Default Servo & Grasp Chime Web Audio Synth
 */
export class RoboAudioSynth {
  constructor() {
    this.ctx = null;
    this.enabled = false;
  }

  toggle() {
    if (this.enabled) {
      this.enabled = false;
      return false;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!this.ctx) this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.enabled = true;
    return true;
  }

  playCycleChime(success) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = success ? [392.0, 523.25, 659.25] : [196.0, 146.83];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = success ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      g.gain.setValueAtTime(0.001, now + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.12, now + i * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.28);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.3);
    });
  }
}
