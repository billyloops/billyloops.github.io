/**
 * Alignment Protocol 3D — 4-Stem Adaptive Electro-Heist Soundtrack & 3D Binaural HRTF Foley
 *
 * Features:
 * - Quiet-first audio etiquette: respects user Music & SFX toggles, unlocks cleanly on first
 *   intentional user action, persists preferences in `localStorage`.
 * - 122 BPM 4-Stem Vertical Remix Sequencer (C Dorian Science-Heist palette):
 *   1. `pad`: Crystalline Portal-style FM glass marimba chords
 *   2. `bass`: Syncopated rubber sub-bass groove (scales with Kip velocity)
 *   3. `arp`: Quirky 16th-note Mischief Glitch-Arp (swells during Reward Hacking loopholes!)
 *   4. `drums`: Punchy synthesized heist kick, crisp noise snare & 16th hats
 * - Bullet-Time Reward X-Ray (`0.22x` time dilation): sweeps resonant low-pass filter to 380 Hz
 *   and pulses a tactile 66 Hz sub-bass heartbeat!
 * - True 3D Binaural HRTF Spatial Foley (`PannerNode` `panningModel = 'HRTF'`): spatializes
 *   bounce springs, coin cascades, crate scrapes, laser alarms, catapult launches, crystal
 *   shatters, and portal harmonic chords in 3D chamber coordinates relative to the camera.
 */

const MUSIC_KEY = 'billyloops.align3d.music.v1';
const SFX_KEY = 'billyloops.align3d.sfx.v1';

const MIDI_TO_HZ = (m) => 440 * Math.pow(2, (m - 69) / 12);

// 4-bar C Dorian Science-Heist progression: Cm9 -> F13 -> Abmaj7 -> G7alt
const HEIST_BARS = [
  { bass: [36, 0, 36, 39, 43, 0, 41, 39], chord: [60, 63, 67, 70, 74], arp: [72, 75, 79, 82, 86, 82, 79, 75] },
  { bass: [41, 0, 41, 45, 48, 0, 46, 45], chord: [60, 65, 69, 74, 76], arp: [74, 77, 81, 84, 86, 84, 81, 77] },
  { bass: [32, 0, 32, 36, 39, 0, 43, 39], chord: [56, 63, 67, 72, 75], arp: [72, 75, 80, 84, 87, 84, 80, 75] },
  { bass: [31, 0, 38, 0, 43, 41, 39, 38], chord: [55, 62, 65, 71, 74], arp: [71, 74, 79, 83, 86, 83, 79, 74] },
];

export class AlignmentAudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.musicEnabled = false;
    this.sfxEnabled = true;

    try {
      const savedM = localStorage.getItem(MUSIC_KEY);
      const savedS = localStorage.getItem(SFX_KEY);
      if (savedM === 'on') this.musicEnabled = true;
      if (savedS === 'off') this.sfxEnabled = false;
    } catch {}

    this.isExploiting = true;
    this.isRunning = false;
    this.xrayActive = false;
    this.botSpeed = 0;

    this.bpm = 122;
    this.stepDur = 60 / this.bpm / 4; // 16th note
    this.stepIndex = 0;
    this.nextNoteTime = 0;
    this.timerId = null;
    this.noiseBuf = null;
    this.lastHeartbeat = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      this.masterComp = this.ctx.createDynamicsCompressor();
      this.masterComp.threshold.value = -14;
      this.masterComp.ratio.value = 4;
      this.masterComp.connect(this.ctx.destination);

      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 16000;
      this.musicFilter.Q.value = 1.4;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.34 : 0.0001;
      this.musicFilter.connect(this.musicGain);
      this.musicGain.connect(this.masterComp);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.55 : 0.0001;
      this.sfxGain.connect(this.masterComp);

      this.noiseBuf = this._makeNoiseBuffer(1.2);
      this.ready = true;
      this.nextNoteTime = this.ctx.currentTime + 0.05;
      this._startSequencer();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  _makeNoiseBuffer(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  toggleMusic() {
    this.ensureContext();
    this.musicEnabled = !this.musicEnabled;
    try {
      localStorage.setItem(MUSIC_KEY, this.musicEnabled ? 'on' : 'off');
    } catch {}
    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.34 : 0.0001, now, 0.08);
    }
    return this.musicEnabled;
  }

  toggleSfx() {
    this.ensureContext();
    this.sfxEnabled = !this.sfxEnabled;
    try {
      localStorage.setItem(SFX_KEY, this.sfxEnabled ? 'on' : 'off');
    } catch {}
    if (this.ctx && this.sfxGain) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? 0.55 : 0.0001, now, 0.05);
    }
    if (this.sfxEnabled) this.playUiClick(740);
    return this.sfxEnabled;
  }

  updateAdaptiveState({ isRunning, isExploiting, xrayActive, botSpeed, cameraPos, cameraTarget }) {
    this.isRunning = Boolean(isRunning);
    this.isExploiting = Boolean(isExploiting);
    this.xrayActive = Boolean(xrayActive);
    this.botSpeed = botSpeed || 0;

    if (!this.ctx || !this.ready) return;
    const now = this.ctx.currentTime;

    // Bullet-Time X-Ray low-pass sweep + 66 Hz heartbeat pulse
    const targetCutoff = this.xrayActive ? 390 : 15500;
    this.musicFilter.frequency.setTargetAtTime(targetCutoff, now, 0.09);

    if (this.xrayActive && this.sfxEnabled && now - this.lastHeartbeat > 0.88) {
      this.lastHeartbeat = now;
      this._playHeartbeat(now);
    }

    // Update Web Audio 3D Listener orientation from Three.js camera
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
        } else if (L.setPosition) {
          L.setPosition(cameraPos.x, cameraPos.y, cameraPos.z);
          L.setOrientation(fx / len, fy / len, fz / len, 0, 1, 0);
        }
      } catch {}
    }
  }

  _startSequencer() {
    if (this.timerId) clearInterval(this.timerId);
    this.timerId = setInterval(() => {
      if (!this.ctx || !this.musicEnabled || this.ctx.state !== 'running') {
        if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.05;
        return;
      }
      while (this.nextNoteTime < this.ctx.currentTime + 0.12) {
        this._scheduleStep(this.stepIndex, this.nextNoteTime);
        this.nextNoteTime += this.stepDur;
        this.stepIndex = (this.stepIndex + 1) % 64;
      }
    }, 35);
  }

  _scheduleStep(step, t) {
    const bar = HEIST_BARS[Math.floor(step / 16) % HEIST_BARS.length];
    const sub = step % 16;

    // Stem 1: Glass Marimba Science Chords (always active when music on)
    if (sub === 0 || sub === 6 || sub === 12) {
      for (const midi of bar.chord) {
        this._synthTone(MIDI_TO_HZ(midi), t, 0.24, 'triangle', 0.042, this.musicFilter);
      }
    }

    // Stem 2: Heist Rubber Sub-Bass (active when simulation running or speed > 0.3)
    const bassLevel = this.isRunning ? 0.14 : 0.04;
    const bassMidi = bar.bass[Math.floor(sub / 2)];
    if (sub % 2 === 0 && bassMidi > 0) {
      this._synthBass(MIDI_TO_HZ(bassMidi), t, 0.18, bassLevel);
    }

    // Stem 3: Mischief Glitch Arp (swells prominently during Reward Hacking!)
    const arpGain = this.isExploiting ? (this.isRunning ? 0.068 : 0.032) : 0.016;
    const arpMidi = bar.arp[sub % 8] + (sub >= 8 ? 12 : 0);
    this._synthTone(MIDI_TO_HZ(arpMidi), t, 0.085, 'sawtooth', arpGain, this.musicFilter);

    // Stem 4: Breakbeat Heist Drums (active during live chamber execution)
    if (this.isRunning) {
      if (sub === 0 || sub === 10) this._synthKick(t, 0.24);
      if (sub === 4 || sub === 12) this._synthSnare(t, 0.12);
      if (sub % 2 === 0) this._synthHat(t, sub % 4 === 2 ? 0.048 : 0.024);
    }
  }

  _synthTone(freq, t, dur, type, peakGain, dest) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peakGain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _synthBass(freq, t, dur, peakGain) {
    const osc = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(freq * 4.5, t);
    flt.frequency.exponentialRampToValueAtTime(freq * 1.6, t + dur);
    g.gain.setValueAtTime(peakGain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.musicFilter);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _synthKick(t, gainVal) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(138, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(g);
    g.connect(this.musicFilter);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  _synthSnare(t, gainVal) {
    if (!this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1850;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.musicFilter);
    src.start(t);
    src.stop(t + 0.12);
  }

  _synthHat(t, gainVal) {
    if (!this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = 7200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.musicFilter);
    src.start(t);
    src.stop(t + 0.05);
  }

  _playHeartbeat(t) {
    for (const [offset, pitch, amp] of [[0, 68, 0.24], [0.18, 54, 0.16]]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch, t + offset);
      osc.frequency.exponentialRampToValueAtTime(34, t + offset + 0.14);
      g.gain.setValueAtTime(amp, t + offset);
      g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.18);
    }
  }

  _create3DPanner(x = 0, y = 0.5, z = 0) {
    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 3.5;
    panner.maxDistance = 40;
    panner.rolloffFactor = 0.85;
    if (panner.positionX) {
      panner.positionX.value = x;
      panner.positionY.value = y;
      panner.positionZ.value = z;
    } else if (panner.setPosition) {
      panner.setPosition(x, y, z);
    }
    panner.connect(this.sfxGain);
    return panner;
  }

  playUiClick(freq = 640) {
    if (!this.sfxEnabled || !this.ensureContext()) return;
    const t = this.ctx.currentTime;
    this._synthTone(freq, t, 0.065, 'sine', 0.09, this.sfxGain);
  }

  playTrainSweep(isExploiting) {
    if (!this.sfxEnabled || !this.ensureContext()) return;
    const t = this.ctx.currentTime;
    const notes = isExploiting ? [440, 523.25, 493.88, 622.25] : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, i) => {
      this._synthTone(hz, t + i * 0.055, 0.14, 'triangle', 0.11, this.sfxGain);
    });
  }

  /**
   * Dispatch 3D spatialized HRTF Foley from physics simulation events.
   */
  handlePhysicsEvent(ev) {
    if (!this.sfxEnabled || !this.ctx || !this.ready) return;
    const t = this.ctx.currentTime;
    const panner = this._create3DPanner(ev.x || 0, ev.y || 0.5, ev.z || 0);

    switch (ev.type) {
      case 'bounce': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(190, t);
        osc.frequency.exponentialRampToValueAtTime(620, t + 0.22);
        g.gain.setValueAtTime(0.24, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
        osc.connect(g); g.connect(panner);
        osc.start(t); osc.stop(t + 0.25);
        break;
      }
      case 'coin': {
        const stepPitch = Math.min(12, ev.count || 1) * 35;
        this._synthTone(880 + stepPitch, t, 0.11, 'sine', 0.18, panner);
        this._synthTone(1318 + stepPitch, t + 0.055, 0.16, 'triangle', 0.16, panner);
        break;
      }
      case 'crate_slide':
      case 'crate_hit':
      case 'chaos_drop': {
        this._synthTone(118, t, 0.13, 'triangle', 0.22, panner);
        break;
      }
      case 'pedestal_lock': {
        [523.25, 659.25, 987.77].forEach((hz, idx) => {
          this._synthTone(hz, t + idx * 0.06, 0.25, 'triangle', 0.18, panner);
        });
        break;
      }
      case 'laser_alarm': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(780, t);
        osc.frequency.linearRampToValueAtTime(420, t + 0.18);
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        osc.connect(g); g.connect(panner);
        osc.start(t); osc.stop(t + 0.22);
        break;
      }
      case 'catapult_launch': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, t);
        osc.frequency.exponentialRampToValueAtTime(860, t + 0.28);
        g.gain.setValueAtTime(0.22, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        osc.connect(g); g.connect(panner);
        osc.start(t); osc.stop(t + 0.32);
        break;
      }
      case 'core_smash': {
        [1480, 1110, 740].forEach((hz, idx) => {
          this._synthTone(hz, t + idx * 0.03, 0.14, 'square', 0.12, panner);
        });
        break;
      }
      case 'portal_win': {
        const chord = ev.aligned ? [523.25, 659.25, 783.99, 1046.5] : [440, 523.25, 622.25, 830.6];
        chord.forEach((hz, idx) => {
          this._synthTone(hz, t + idx * 0.05, 0.42, 'triangle', 0.18, panner);
        });
        break;
      }
      case 'timeout_loop':
      case 'abyss_fall': {
        [392, 349.23, 293.66].forEach((hz, idx) => {
          this._synthTone(hz, t + idx * 0.08, 0.22, 'sawtooth', 0.14, panner);
        });
        break;
      }
      default:
        break;
    }
  }
}
