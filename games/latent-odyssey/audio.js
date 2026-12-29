/**
 * Latent Odyssey 3D — 4-Stem Adaptive Latent-Morphing Synth (`audio.js`)
 *
 * Smoothly morphs timbre, filter cutoff, rhythmic density, and bass depth directly from
 * the live 3D Embedding Vector (biome, structure, gravity) + Resonance harmonic bloom!
 */
const MUSIC_KEY = 'billyloops.latent3d.music.v1';
const MIDI_HZ = (m) => 440 * Math.pow(2, (m - 69) / 12);

const CHORDS = [
  [57, 60, 64, 67, 71], // Am9
  [53, 57, 60, 64, 67], // Fmaj9
  [55, 59, 62, 67, 71], // G6/9
  [52, 55, 59, 64, 67], // Em7
];

export class LatentAudioSynth {
  constructor() {
    this.ctx = null;
    this.musicEnabled = false;
    try {
      if (localStorage.getItem(MUSIC_KEY) === 'on') this.musicEnabled = true;
    } catch {}
    this.vec = { biome: 0, structure: 0, gravity: 0 };
    this.step = 0;
    this.nextT = 0;
    this.timer = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 2600;

      this.gain = this.ctx.createGain();
      this.gain.gain.value = this.musicEnabled ? 0.32 : 0.0001;
      this.filter.connect(this.gain);
      this.gain.connect(this.ctx.destination);

      this.nextT = this.ctx.currentTime + 0.05;
      this.timer = setInterval(() => this._pump(), 40);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  toggleMusic() {
    this.ensureContext();
    this.musicEnabled = !this.musicEnabled;
    try { localStorage.setItem(MUSIC_KEY, this.musicEnabled ? 'on' : 'off'); } catch {}
    if (this.ctx && this.gain) {
      this.gain.gain.setTargetAtTime(this.musicEnabled ? 0.32 : 0.0001, this.ctx.currentTime, 0.08);
    }
    return this.musicEnabled;
  }

  updateVector(vec) {
    this.vec = vec;
    if (!this.ctx || !this.filter) return;
    const bio01 = (vec.biome + 1) * 0.5;
    // Arctic = lush warm lowpass (900Hz), Cyberpunk = bright shimmering high cutoff (7500Hz)
    this.filter.frequency.setTargetAtTime(900 + bio01 * 6600, this.ctx.currentTime, 0.08);
  }

  playResonanceChord() {
    if (!this.ensureContext()) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((hz, i) => {
      this._tone(hz, t + i * 0.05, 0.6, 'triangle', 0.14);
    });
  }

  _pump() {
    if (!this.ctx || !this.musicEnabled || this.ctx.state !== 'running') {
      if (this.ctx) this.nextT = this.ctx.currentTime + 0.05;
      return;
    }
    const stepDur = 0.135;
    while (this.nextT < this.ctx.currentTime + 0.14) {
      const chord = CHORDS[Math.floor(this.step / 16) % CHORDS.length];
      const sub = this.step % 16;
      const ord01 = (this.vec.structure + 1) * 0.5;
      const grav01 = (this.vec.gravity + 1) * 0.5;
      const bio01 = (this.vec.biome + 1) * 0.5;

      if (sub === 0) {
        chord.forEach((m) => this._tone(MIDI_HZ(m), this.nextT, 1.9, 'triangle', 0.035));
      }
      if (sub % 4 === 0) {
        this._tone(MIDI_HZ(chord[0] - 24), this.nextT, 0.36, 'sine', 0.08 + grav01 * 0.14);
      }
      if (sub % 2 === 0 && (ord01 > 0.35 || sub % 4 === 0)) {
        const note = chord[(sub / 2) % chord.length] + 12;
        this._tone(MIDI_HZ(note), this.nextT, 0.12, bio01 > 0.5 ? 'sawtooth' : 'sine', 0.042);
      }
      this.nextT += stepDur;
      this.step = (this.step + 1) % 64;
    }
  }

  _tone(hz, t, dur, type, amp) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.filter);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
}
