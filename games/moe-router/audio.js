/**
 * MoE Switchboard 3D — Quiet-by-default Polyphonic Expert-Tower Routing Harp
 */
import { EXPERTS } from './moe-engine.js';

export class MoeAudioHarp {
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
      this.master.gain.value = 0.14;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.enabled = true;
    return true;
  }

  playRouteChord(expertIds, collapsed = false) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    for (const id of expertIds) {
      const exp = EXPERTS[id];
      if (!exp) continue;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = collapsed ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(collapsed ? 115 : exp.freq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.22 / Math.max(1, expertIds.length), now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }
}
