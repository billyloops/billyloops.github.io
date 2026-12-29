/**
 * Quiet-by-default Procedural Web Audio Synthesizer for Audio Spectrogram Tokenizer
 * Uses a real live BiquadFilterNode low-pass cutoff synced to the user's Hz slider.
 */

export class SpectrogramAudioPlayer {
  constructor() {
    this.ctx = null;
    this.filter = null;
    this.activeNodes = [];
    this.isPlaying = false;
  }

  ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 8000;
      this.filter.Q.value = 1.2;
      this.filter.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setCutoff(hz) {
    if (this.filter && this.ctx) {
      this.filter.frequency.setTargetAtTime(Math.max(400, Math.min(10000, hz)), this.ctx.currentTime, 0.03);
    }
  }

  stop() {
    for (const node of this.activeNodes) {
      try {
        node.stop?.();
        node.disconnect?.();
      } catch {}
    }
    this.activeNodes = [];
    this.isPlaying = false;
  }

  play(soundId, cutoffHz = 8000, durationSec = 2.4) {
    this.stop();
    const ctx = this.ensureCtx();
    if (!ctx || !this.filter) return false;

    this.setCutoff(cutoffHz);
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.exponentialRampToValueAtTime(0.18, now + 0.08);
    master.gain.setValueAtTime(0.16, now + durationSec - 0.25);
    master.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    master.connect(this.filter);
    this.activeNodes.push(master);

    if (soundId === 'voice-formant') {
      // Three harmonic vowel formants (F1, F2, F3)
      const freqs = [220, 660, 1760];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.linearRampToValueAtTime(f * 1.18, now + durationSec * 0.4);
        osc.frequency.linearRampToValueAtTime(f * 0.94, now + durationSec * 0.85);
        g.gain.value = idx === 0 ? 0.45 : idx === 1 ? 0.32 : 0.2;
        osc.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + durationSec);
        this.activeNodes.push(osc, g);
      });
    } else if (soundId === 'bird-chirp') {
      // Crisp high-frequency songbird chirps
      for (let i = 0; i < 4; i++) {
        const start = now + i * 0.54;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2400 + i * 180, start);
        osc.frequency.exponentialRampToValueAtTime(4900, start + 0.14);
        osc.frequency.exponentialRampToValueAtTime(3100, start + 0.32);
        g.gain.setValueAtTime(0.001, start);
        g.gain.exponentialRampToValueAtTime(0.42, start + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
        osc.connect(g);
        g.connect(master);
        osc.start(start);
        osc.stop(start + 0.36);
        this.activeNodes.push(osc, g);
      }
    } else {
      // Dual-tone emergency siren sweep
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1050, now);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(1.5, now);
      lfoGain.gain.setValueAtTime(420, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      osc.connect(master);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + durationSec);
      lfo.stop(now + durationSec);
      this.activeNodes.push(osc, lfo, lfoGain);
    }

    this.isPlaying = true;
    return true;
  }
}
