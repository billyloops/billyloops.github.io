/**
 * Wingman AI — Procedural Web Audio Synthesizer
 *
 * Zero external audio files. Respects user mute preference & BillyLoops SFX setting.
 */

const SFX_STORAGE_KEY = 'billyloops.wingman.sfx.v1';

export class WingmanAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try {
      const saved = localStorage.getItem(SFX_STORAGE_KEY);
      if (saved === 'off') this.muted = true;
    } catch {}
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      // Subtle sci-fi hover hum
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'triangle';
      this.engineOsc.frequency.value = 92;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 280;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();

      // Filtered white noise for crosswind gusts
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 1.5, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const band = this.ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 540;
      band.Q.value = 1.6;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      noise.connect(band);
      band.connect(this.windGain);
      this.windGain.connect(this.ctx.destination);
      noise.start();

      this.unlocked = true;
    } catch {}
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    try {
      localStorage.setItem(SFX_STORAGE_KEY, this.muted ? 'off' : 'on');
    } catch {}
    if (this.muted && this.ctx) {
      const t = this.ctx.currentTime;
      this.engineGain?.gain.setTargetAtTime(0, t, 0.04);
      this.windGain?.gain.setTargetAtTime(0, t, 0.04);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return !this.muted;
  }

  updateFlight(active, speedRatio, boosting, windNorm) {
    if (!this.unlocked || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.muted || !active) {
      this.engineGain?.gain.setTargetAtTime(0, t, 0.06);
      this.windGain?.gain.setTargetAtTime(0, t, 0.06);
      return;
    }
    const freq = 86 + speedRatio * 48 + (boosting ? 34 : 0);
    this.engineOsc?.frequency.setTargetAtTime(freq, t, 0.07);
    this.engineGain?.gain.setTargetAtTime(boosting ? 0.055 : 0.032, t, 0.08);
    const wLevel = Math.min(0.06, Math.abs(windNorm) * 0.055);
    this.windGain?.gain.setTargetAtTime(wLevel, t, 0.08);
  }

  playGate(streak = 1) {
    if (this.muted || !this.unlocked || !this.ctx) return;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const base = pentatonic[(Math.max(1, streak) - 1) % pentatonic.length];
    this._tone(base, 0.14, 'sine', 0.11, 0);
    this._tone(base * 1.5, 0.16, 'triangle', 0.06, 0.055);
  }

  playMiss() {
    if (this.muted || !this.unlocked || !this.ctx) return;
    this._tone(220, 0.18, 'sawtooth', 0.05, 0, 140);
  }

  playHit() {
    if (this.muted || !this.unlocked || !this.ctx) return;
    this._tone(135, 0.22, 'sawtooth', 0.11, 0, 62);
  }

  playTrainComplete() {
    if (this.muted || !this.unlocked || !this.ctx) return;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, i) => this._tone(f, 0.16, 'triangle', 0.085, i * 0.065));
  }

  playCountdown(go = false) {
    if (this.muted || !this.unlocked || !this.ctx) return;
    this._tone(go ? 880 : 440, go ? 0.24 : 0.12, 'sine', go ? 0.12 : 0.08, 0);
  }

  playVictory(won) {
    if (this.muted || !this.unlocked || !this.ctx) return;
    const chord = won ? [523.25, 659.25, 783.99, 1046.5] : [440, 523.25, 659.25];
    chord.forEach((f, i) => this._tone(f, 0.34, 'triangle', 0.09, i * 0.075));
  }

  _tone(freq, dur, type, vol, delay = 0, endFreq = null) {
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
}
