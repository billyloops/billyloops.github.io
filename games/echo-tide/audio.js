/**
 * Echo Tide: Abyssal Swarm 3D — 4-Stem Adaptive Arctic Synth, Hydrophone Reverb & 3D HRTF Sonar Audio
 *
 * - Quiet-respectful audio toggles (`musicOn`, `sfxOn`) persisted in localStorage
 * - 110 BPM F-Dorian 4-stem adaptive soundtrack (Deep Arctic Pad, Sonar Sub-Bass, Ice Chime Arp, Storm Pulse)
 * - Bullet-Time Swarm X-Ray (`0.25x`): sweeps resonant low-pass filter to 420 Hz with deep underwater hydrophone feel
 * - True 3D Binaural HRTF Spatial Foley (`PannerNode` `panningModel = 'HRTF'`): directional sonar echoes,
 *   rescue harmonic chords, iceberg hull thuds, and mission victory fanfare
 */

const MUSIC_KEY = 'billyloops.echotide.music.v1';
const SFX_KEY = 'billyloops.echotide.sfx.v1';
const MIDI_HZ = (m) => 440 * Math.pow(2, (m - 69) / 12);

// F Dorian atmospheric Arctic chords: Fm9 -> Bb13 -> Dbmaj7 -> C7sus4
const ARCTIC_BARS = [
  { bass: 41, chord: [53, 56, 60, 63, 67], arp: [65, 68, 72, 75, 79, 75, 72, 68] },
  { bass: 46, chord: [53, 58, 62, 65, 67], arp: [67, 70, 74, 77, 79, 77, 74, 70] },
  { bass: 37, chord: [49, 56, 60, 65, 68], arp: [65, 68, 73, 77, 80, 77, 73, 68] },
  { bass: 36, chord: [48, 55, 58, 63, 65], arp: [63, 67, 72, 75, 77, 75, 72, 67] },
];

export class EchoAudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.musicEnabled = false;
    this.sfxEnabled = true;

    try {
      if (localStorage.getItem(MUSIC_KEY) === 'on') this.musicEnabled = true;
      if (localStorage.getItem(SFX_KEY) === 'off') this.sfxEnabled = false;
    } catch {}

    this.xrayActive = false;
    this.rescuedRatio = 0;
    this.bpm = 110;
    this.stepDur = 60 / this.bpm / 4;
    this.stepIdx = 0;
    this.nextNote = 0;
    this.timerId = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();

      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -14;
      this.comp.connect(this.ctx.destination);

      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 14000;
      this.musicFilter.Q.value = 1.6;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.34 : 0.0001;
      this.musicFilter.connect(this.musicGain);
      this.musicGain.connect(this.comp);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.56 : 0.0001;
      this.sfxGain.connect(this.comp);

      this.ready = true;
      this.nextNote = this.ctx.currentTime + 0.05;
      this._startSequencer();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  toggleMusic() {
    this.ensureContext();
    this.musicEnabled = !this.musicEnabled;
    try { localStorage.setItem(MUSIC_KEY, this.musicEnabled ? 'on' : 'off'); } catch {}
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.34 : 0.0001, this.ctx.currentTime, 0.08);
    }
    return this.musicEnabled;
  }

  toggleSfx() {
    this.ensureContext();
    this.sfxEnabled = !this.sfxEnabled;
    try { localStorage.setItem(SFX_KEY, this.sfxEnabled ? 'on' : 'off'); } catch {}
    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? 0.56 : 0.0001, this.ctx.currentTime, 0.05);
    }
    if (this.sfxEnabled) this.playUiClick(760);
    return this.sfxEnabled;
  }

  updateAdaptive({ xrayActive, rescuedRatio, cameraPos, cameraTarget }) {
    this.xrayActive = Boolean(xrayActive);
    this.rescuedRatio = rescuedRatio || 0;
    if (!this.ctx || !this.ready) return;

    const now = this.ctx.currentTime;
    this.musicFilter.frequency.setTargetAtTime(this.xrayActive ? 420 : 14000, now, 0.1);

    if (cameraPos && cameraTarget && this.ctx.listener) {
      const L = this.ctx.listener;
      const fx = cameraTarget.x - cameraPos.x;
      const fy = cameraTarget.y - cameraPos.y;
      const fz = cameraTarget.z - cameraPos.z;
      const len = Math.hypot(fx, fy, fz) || 1;
      try {
        if (L.positionX) {
          L.positionX.setTargetAtTime(cameraPos.x, now, 0.03);
          L.positionY.setTargetAtTime(cameraPos.y, now, 0.03);
          L.positionZ.setTargetAtTime(cameraPos.z, now, 0.03);
          L.forwardX.setTargetAtTime(fx / len, now, 0.03);
          L.forwardY.setTargetAtTime(fy / len, now, 0.03);
          L.forwardZ.setTargetAtTime(fz / len, now, 0.03);
        }
      } catch {}
    }
  }

  _startSequencer() {
    if (this.timerId) clearInterval(this.timerId);
    this.timerId = setInterval(() => {
      if (!this.ctx || !this.musicEnabled || this.ctx.state !== 'running') {
        if (this.ctx) this.nextNote = this.ctx.currentTime + 0.05;
        return;
      }
      while (this.nextNote < this.ctx.currentTime + 0.12) {
        this._scheduleStep(this.stepIdx, this.nextNote);
        this.nextNote += this.stepDur;
        this.stepIdx = (this.stepIdx + 1) % 64;
      }
    }, 35);
  }

  _scheduleStep(step, t) {
    const bar = ARCTIC_BARS[Math.floor(step / 16) % ARCTIC_BARS.length];
    const sub = step % 16;

    // Stem 1: Deep Arctic Synth Pad
    if (sub === 0) {
      for (const m of bar.chord) {
        this._tone(MIDI_HZ(m), t, 1.8, 'triangle', 0.032, this.musicFilter);
      }
    }
    // Stem 2: Deep Sonar Sub-Bass Pulse
    if (sub === 0 || sub === 6 || sub === 10) {
      this._tone(MIDI_HZ(bar.bass), t, 0.32, 'sine', 0.16, this.musicFilter);
    }
    // Stem 3: Ice Chime Arp
    if (sub % 2 === 0) {
      const m = bar.arp[(sub / 2) % 8];
      this._tone(MIDI_HZ(m), t, 0.14, 'sine', 0.045 + this.rescuedRatio * 0.03, this.musicFilter);
    }
    // Stem 4: Deep Hull Percussion
    if (sub === 0 || sub === 8) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(98, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g); g.connect(this.musicFilter);
      osc.start(t); osc.stop(t + 0.18);
    }
  }

  _tone(hz, t, dur, type, amp, dest) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(dest);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  _panner(x = 0, y = 0.5, z = 0) {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = 4.5;
    p.maxDistance = 48;
    if (p.positionX) {
      p.positionX.value = x;
      p.positionY.value = y;
      p.positionZ.value = z;
    }
    p.connect(this.sfxGain);
    return p;
  }

  playUiClick(hz = 680) {
    if (!this.sfxEnabled || !this.ensureContext()) return;
    this._tone(hz, this.ctx.currentTime, 0.06, 'sine', 0.09, this.sfxGain);
  }

  handleEvent(ev) {
    if (!this.sfxEnabled || !this.ctx || !this.ready) return;
    const t = this.ctx.currentTime;
    const pan = this._panner(ev.x || 0, ev.y || 0.5, ev.z || 0);

    if (ev.type === 'sonar_ping') {
      this._tone(1180, t, 0.55, 'sine', 0.22, pan);
      this._tone(590, t + 0.04, 0.65, 'triangle', 0.12, pan);
    } else if (ev.type === 'survivor_ping') {
      this._tone(1480, t, 0.24, 'sine', 0.18, pan);
      this._tone(1975, t + 0.08, 0.28, 'sine', 0.15, pan);
    } else if (ev.type === 'survivor_pickup') {
      [587.33, 880, 1174.66].forEach((hz, i) => this._tone(hz, t + i * 0.055, 0.22, 'triangle', 0.16, pan));
    } else if (ev.type === 'survivor_rescued' || ev.type === 'mission_complete') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((hz, i) =>
        this._tone(hz, t + i * 0.065, 0.42, 'triangle', 0.18, pan)
      );
    } else if (ev.type === 'ice_bump') {
      this._tone(110, t, 0.14, 'triangle', 0.18, pan);
    }
  }
}
