/**
 * Wingman AI — AAA Adaptive Synthwave Soundtrack & Layered Cinematic Jet SFX Engine
 *
 * 100% self-contained procedural Web Audio studio engine (zero external MP3 downloads):
 * - Master bus DynamicsCompressor + procedural Stereo Convolution Reverb + Stereo Delay send
 * - Sample-accurate lookahead 128 BPM interactive synthwave sequencer (Dm -> Bb -> F -> C)
 *   adapting live across Title, Teach, Solo/Crosswind, Coach, Race, and Boost Overdrive!
 * - Multi-layered Twin-Turbine Jet Engine (sub rumble + turbine whine + pink-noise wash),
 *   Afterburner Ignition Boom, Stereo Doppler Gate Flyby + Combo Chords, Crosswind Howl,
 *   Low-Confidence Cockpit Telemetry Chirp, Metallic Impact Sparks, and Race Fanfare.
 */

const SFX_STORAGE_KEY = 'billyloops.wingman.sfx.v2';
const MUSIC_STORAGE_KEY = 'billyloops.wingman.music.v2';

// Musical helpers (D Minor / Dorian Synthwave scale)
const MIDI_HZ = (m) => 440 * Math.pow(2, (m - 69) / 12);

// 4-bar chord progression: Dm9 (50), Bbmaj7 (46), Fmaj7 (53), Csus2/A (48)
const CHORDS = [
  { root: 38, pad: [50, 57, 60, 64], arp: [62, 65, 69, 72, 74, 72, 69, 65] }, // Dm9
  { root: 34, pad: [46, 53, 57, 62], arp: [58, 62, 65, 69, 70, 69, 65, 62] }, // Bbmaj7
  { root: 41, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76, 77, 76, 72, 69] }, // Fmaj7
  { root: 36, pad: [48, 55, 60, 62], arp: [60, 64, 67, 72, 74, 72, 67, 64] }, // Cadd9
];

// Soaring 16-step heroic lead motif played during Stage 3 Head-to-Head Race
const RACE_LEAD = [
  74, 0, 77, 0, 76, 0, 74, 72,  74, 0, 0, 72, 69, 0, 72, 0,
  70, 0, 74, 0, 72, 0, 70, 69,  70, 0, 0, 69, 65, 0, 69, 0,
  72, 0, 76, 0, 77, 0, 76, 72,  74, 0, 0, 76, 77, 0, 79, 0,
  79, 0, 77, 0, 76, 0, 74, 72,  76, 0, 74, 0, 72, 0, 69, 0,
];

function createNoiseBuffer(ctx, seconds = 2.0, pink = false) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (pink) {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      } else {
        out[i] = white * 0.5;
      }
    }
  }
  return buf;
}

function createReverbImpulse(ctx, duration = 1.85, decay = 2.6) {
  const len = Math.floor(ctx.sampleRate * duration);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(1 - t, decay);
      const n = (Math.random() * 2 - 1) * env;
      // Gentle low-pass damping so reverb tail feels warm & studio-lush
      lp = lp * 0.55 + n * 0.45;
      data[i] = lp;
    }
  }
  return buf;
}

export class WingmanAudio {
  constructor() {
    this.ctx = null;
    this.unlocked = false;
    this.sfxMuted = false;
    this.musicMuted = false;

    try {
      if (localStorage.getItem(SFX_STORAGE_KEY) === 'off') this.sfxMuted = true;
      if (localStorage.getItem(MUSIC_STORAGE_KEY) === 'off') this.musicMuted = true;
    } catch {}

    // Compatibility alias
    this.muted = this.sfxMuted;

    // Live flight & music adaptive state
    this.stageMode = 'title'; // 'title' | 'teach' | 'solo' | 'coach' | 'race' | 'paused'
    this.intensity = 0.25;
    this.boosting = false;
    this.wasBoosting = false;
    this.windNorm = 0;
    this.lowConfidence = false;
    this.lastOodChirpTime = 0;

    // Lookahead sequencer state (128 BPM -> 16th note = 0.1171875s)
    this.bpm = 128;
    this.stepDur = 60 / this.bpm / 4;
    this.nextStepTime = 0;
    this.stepIndex = 0;
    this.schedTimer = null;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    try {
      const ctx = new AC();
      this.ctx = ctx;

      // Master bus with smooth DynamicsCompressor glue so mix stays punchy & clean
      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.006;
      this.compressor.release.value = 0.16;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 0.92;
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);

      // Dedicated Music & SFX sub-mix buses
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = this.musicMuted ? 0 : 0.44;
      this.musicFilter = ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 4200;
      this.musicFilter.Q.value = 0.9;
      this.musicBus.connect(this.musicFilter);
      this.musicFilter.connect(this.compressor);

      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = this.sfxMuted ? 0 : 0.78;
      this.sfxBus.connect(this.compressor);

      // Stereo Convolution Reverb Send Bus
      this.reverbNode = ctx.createConvolver();
      this.reverbNode.buffer = createReverbImpulse(ctx, 1.9, 2.5);
      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 0.34;
      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(this.compressor);

      // Stereo Dotted-8th Synthwave Delay Send Bus
      this.delayL = ctx.createDelay(1.0);
      this.delayR = ctx.createDelay(1.0);
      this.delayL.delayTime.value = this.stepDur * 3; // Dotted 8th
      this.delayR.delayTime.value = this.stepDur * 4;
      this.delayFb = ctx.createGain();
      this.delayFb.gain.value = 0.28;
      this.delaySend = ctx.createGain();
      this.delaySend.gain.value = 0.22;
      const delayMerge = ctx.createChannelMerger(2);
      this.delaySend.connect(this.delayL);
      this.delaySend.connect(this.delayR);
      this.delayL.connect(delayMerge, 0, 0);
      this.delayR.connect(delayMerge, 0, 1);
      this.delayR.connect(this.delayFb);
      this.delayFb.connect(this.delayL);
      delayMerge.connect(this.musicBus);

      // Shared Noise Buffers
      this.whiteBuf = createNoiseBuffer(ctx, 2.0, false);
      this.pinkBuf = createNoiseBuffer(ctx, 2.5, true);

      // ---- CONTINUOUS 3-LAYER TWIN-TURBINE JET ENGINE ----
      // Layer 1: Deep resonant sawtooth sub-rumble
      this.jetSubOsc = ctx.createOscillator();
      this.jetSubOsc.type = 'sawtooth';
      this.jetSubOsc.frequency.value = 64;
      this.jetSubFilter = ctx.createBiquadFilter();
      this.jetSubFilter.type = 'lowpass';
      this.jetSubFilter.frequency.value = 180;
      this.jetSubFilter.Q.value = 2.2;
      this.jetSubGain = ctx.createGain();
      this.jetSubGain.gain.value = 0;
      this.jetSubOsc.connect(this.jetSubFilter);
      this.jetSubFilter.connect(this.jetSubGain);
      this.jetSubGain.connect(this.sfxBus);
      this.jetSubOsc.start();

      // Layer 2: High-pitched aerospace jet turbine whine
      this.jetWhineOsc = ctx.createOscillator();
      this.jetWhineOsc.type = 'triangle';
      this.jetWhineOsc.frequency.value = 420;
      this.jetWhineGain = ctx.createGain();
      this.jetWhineGain.gain.value = 0;
      this.jetWhineOsc.connect(this.jetWhineGain);
      this.jetWhineGain.connect(this.sfxBus);
      this.jetWhineOsc.start();

      // Layer 3: Filtered pink-noise jet exhaust air wash
      this.jetWashSrc = ctx.createBufferSource();
      this.jetWashSrc.buffer = this.pinkBuf;
      this.jetWashSrc.loop = true;
      this.jetWashFilter = ctx.createBiquadFilter();
      this.jetWashFilter.type = 'bandpass';
      this.jetWashFilter.frequency.value = 620;
      this.jetWashFilter.Q.value = 0.85;
      this.jetWashGain = ctx.createGain();
      this.jetWashGain.gain.value = 0;
      this.jetWashSrc.connect(this.jetWashFilter);
      this.jetWashFilter.connect(this.jetWashGain);
      this.jetWashGain.connect(this.sfxBus);
      this.jetWashSrc.start();

      // ---- CONTINUOUS SWIRLING STEREO CROSSWIND HOWL ----
      this.windSrc = ctx.createBufferSource();
      this.windSrc.buffer = this.pinkBuf;
      this.windSrc.loop = true;
      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 480;
      this.windFilter.Q.value = 2.8;
      this.windPanner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0;
      this.windSrc.connect(this.windFilter);
      if (this.windPanner) {
        this.windFilter.connect(this.windPanner);
        this.windPanner.connect(this.windGain);
      } else {
        this.windFilter.connect(this.windGain);
      }
      this.windGain.connect(this.sfxBus);
      this.windSrc.start();

      // Start Adaptive Synthwave Lookahead Sequencer
      this.nextStepTime = ctx.currentTime + 0.08;
      this.stepIndex = 0;
      this.schedTimer = window.setInterval(() => this._scheduleMusic(), 40);

      this.unlocked = true;
    } catch {}
  }

  setStageMode(mode) {
    this.stageMode = mode || 'title';
  }

  setSfxMuted(muted) {
    this.sfxMuted = Boolean(muted);
    this.muted = this.sfxMuted;
    try {
      localStorage.setItem(SFX_STORAGE_KEY, this.sfxMuted ? 'off' : 'on');
    } catch {}
    if (this.ctx && this.sfxBus) {
      this.sfxBus.gain.setTargetAtTime(this.sfxMuted ? 0 : 0.78, this.ctx.currentTime, 0.04);
    }
  }

  setMusicMuted(muted) {
    this.musicMuted = Boolean(muted);
    try {
      localStorage.setItem(MUSIC_STORAGE_KEY, this.musicMuted ? 'off' : 'on');
    } catch {}
    if (this.ctx && this.musicBus) {
      this.musicBus.gain.setTargetAtTime(this.musicMuted ? 0 : 0.44, this.ctx.currentTime, 0.06);
    }
  }

  toggleSfx() {
    this.setSfxMuted(!this.sfxMuted);
    return !this.sfxMuted;
  }

  toggleMusic() {
    this.setMusicMuted(!this.musicMuted);
    return !this.musicMuted;
  }

  // Legacy alias
  toggleMute() {
    return this.toggleSfx();
  }

  /**
   * Called every frame with live flight telemetry so engines, wind, music filter & OOD radar adapt seamlessly!
   */
  updateFlight(active, speedRatio, boosting, windNorm, bankG = 0, aiConfidence = 1.0) {
    if (!this.unlocked || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.boosting = Boolean(boosting && active);
    this.windNorm = windNorm || 0;
    this.lowConfidence = Boolean(active && aiConfidence < 0.65);

    // Trigger punchy Afterburner Ignition BOOM on boost rising edge!
    if (this.boosting && !this.wasBoosting) {
      this.playBoostIgnite();
    }
    this.wasBoosting = this.boosting;

    // Adaptive Music Filter Sweep (opens wide on Race & Boost, dims atmospherically on Title/Paused)
    let targetCut = 1800;
    if (this.stageMode === 'title' || this.stageMode === 'paused') targetCut = 1050;
    else if (this.stageMode === 'teach') targetCut = 2900;
    else if (this.stageMode === 'solo' || this.stageMode === 'coach') targetCut = 3400;
    else if (this.stageMode === 'race') targetCut = 5200;
    if (this.boosting) targetCut += 2800;
    this.musicFilter?.frequency.setTargetAtTime(targetCut, t, 0.14);

    if (this.sfxMuted || !active) {
      this.jetSubGain?.gain.setTargetAtTime(0, t, 0.07);
      this.jetWhineGain?.gain.setTargetAtTime(0, t, 0.07);
      this.jetWashGain?.gain.setTargetAtTime(0, t, 0.07);
      this.windGain?.gain.setTargetAtTime(0, t, 0.07);
      return;
    }

    const spd = Math.max(0.2, Math.min(1.5, speedRatio || 0.6));
    const gMag = Math.min(1, Math.abs(bankG || 0));

    // Twin-turbine jet pitch & wash
    this.jetSubOsc.frequency.setTargetAtTime(56 + spd * 40 + (this.boosting ? 26 : 0), t, 0.06);
    this.jetSubFilter.frequency.setTargetAtTime(160 + spd * 180 + (this.boosting ? 240 : 0), t, 0.07);
    this.jetSubGain.gain.setTargetAtTime(this.boosting ? 0.14 : 0.085, t, 0.08);

    this.jetWhineOsc.frequency.setTargetAtTime(380 + spd * 290 + gMag * 65 + (this.boosting ? 180 : 0), t, 0.07);
    this.jetWhineGain.gain.setTargetAtTime(this.boosting ? 0.026 : 0.014, t, 0.08);

    this.jetWashFilter.frequency.setTargetAtTime(500 + spd * 620 + gMag * 280 + (this.boosting ? 650 : 0), t, 0.06);
    this.jetWashGain.gain.setTargetAtTime((this.boosting ? 0.24 : 0.10) + gMag * 0.05, t, 0.07);

    // Swirling stereo crosswind howl
    const wAbs = Math.min(1, Math.abs(this.windNorm));
    this.windFilter.frequency.setTargetAtTime(340 + wAbs * 560 + Math.sin(t * 4.2) * 85, t, 0.08);
    this.windGain.gain.setTargetAtTime(wAbs > 0.2 ? wAbs * 0.22 : 0, t, 0.09);
    if (this.windPanner) {
      this.windPanner.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, this.windNorm * 0.85)), t, 0.1);
    }

    // Subtle cockpit radar caution chirp when AI confidence dips in unseen crosswinds
    if (this.lowConfidence && wAbs > 0.35 && t - this.lastOodChirpTime > 1.35) {
      this.lastOodChirpTime = t;
      this.playOodCaution();
    }
  }

  /* ---------------- Adaptive 128 BPM Synthwave Lookahead Sequencer ---------------- */
  _scheduleMusic() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const lookahead = 0.14;
    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this._triggerStep(this.stepIndex, this.nextStepTime);
      this.nextStepTime += this.stepDur;
      this.stepIndex = (this.stepIndex + 1) % 64; // 4-bar loop (64 sixteenth notes)
    }
  }

  _triggerStep(step, t) {
    if (this.musicMuted) return;
    const bar = Math.floor(step / 16); // 0..3
    const beatStep = step % 16;
    const chord = CHORDS[bar];
    const mode = this.stageMode;
    const isDriving = mode === 'teach' || mode === 'solo' || mode === 'coach' || mode === 'race';
    const isIntense = mode === 'solo' || mode === 'coach' || mode === 'race';
    const isRace = mode === 'race';

    // 1. Lush Stereo Detuned Synthwave Pad on Bar Downbeat (plays in ALL modes!)
    if (beatStep === 0) {
      this._playPadChord(chord.pad, t, this.stepDur * 16.5, isDriving ? 0.075 : 0.065);
    }

    // 2. Gentle sparkling twilight arp on Title/Paused, full driving 16th arp in Solo/Coach/Race
    if (!isDriving) {
      if (beatStep % 4 === 0) {
        const note = chord.arp[(beatStep / 4) % chord.arp.length];
        this._playArpNote(MIDI_HZ(note), t, 0.32, 0.036);
      }
      return;
    }

    // 3. Punchy Analog Four-on-the-Floor Synthwave Kick (steps 0, 4, 8, 12)
    if (beatStep % 4 === 0) {
      this._playKick(t, isRace ? 0.36 : 0.29);
    }

    // 4. Crisp 80s Gated-Reverb Snare (steps 4, 12)
    if (beatStep === 4 || beatStep === 12) {
      this._playSnare(t, isRace ? 0.20 : 0.16);
    }

    // 5. Crisp Hi-Hats (offbeats in Teach, driving 16th-note groove in Race/Boost!)
    if (beatStep % 2 === 0 || isRace || this.boosting) {
      const accent = beatStep % 4 === 2 ? 0.062 : 0.028;
      this._playHat(t, accent, beatStep % 4 === 2 ? 0.055 : 0.025);
    }

    // 6. Driving Sidechained 16th-Note Synthwave Octave Bass (ducks on kick beatStep % 4 === 0!)
    const bassDuck = beatStep % 4 === 0 ? 0.35 : 1.0;
    const oct = beatStep % 2 === 1 ? 12 : 0;
    this._playBassNote(MIDI_HZ(chord.root + oct), t, this.stepDur * 0.88, 0.15 * bassDuck);

    // 7. Shimmering Cyberpunk Arpeggio (8th notes in Teach, 16th notes in Solo/Coach/Race)
    if (isIntense || beatStep % 2 === 0) {
      const note = chord.arp[step % chord.arp.length];
      this._playArpNote(MIDI_HZ(note), t, this.stepDur * 1.4, isIntense ? 0.058 : 0.042);
    }

    // 8. Soaring Heroic Synthwave Lead Melody in Stage 3 Race!
    if (isRace) {
      const leadMidi = RACE_LEAD[step];
      if (leadMidi > 0) {
        this._playLeadNote(MIDI_HZ(leadMidi), t, this.stepDur * 1.85, 0.072);
      }
    }
  }

  _playKick(t, vol) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.095);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(g);
    g.connect(this.musicBus);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  _playSnare(t, vol) {
    // Noise burst through resonant bandpass + short 190Hz punch body + reverb splash
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1550;
    bp.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
    src.start(t, Math.random() * 0.5, 0.2);

    const body = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(210, t);
    body.frequency.exponentialRampToValueAtTime(115, t + 0.07);
    bg.gain.setValueAtTime(vol * 0.55, t);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    body.connect(bg);
    bg.connect(this.musicBus);
    body.start(t);
    body.stop(t + 0.10);
  }

  _playHat(t, vol, dur) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteBuf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.musicBus);
    src.start(t, Math.random() * 0.8, dur + 0.01);
  }

  _playBassNote(freq, t, dur, vol) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(this.boosting ? 1150 : 720, t);
    lpf.frequency.exponentialRampToValueAtTime(190, t + dur);
    lpf.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(lpf);
    lpf.connect(g);
    g.connect(this.musicBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _playPadChord(midis, t, dur, vol) {
    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 1100;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.35);
    g.gain.setValueAtTime(vol * 0.85, t + dur - 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lpf.connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);

    for (const m of midis) {
      for (const detune of [-7, 7]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(MIDI_HZ(m), t);
        osc.detune.value = detune;
        osc.connect(lpf);
        osc.start(t);
        osc.stop(t + dur + 0.04);
      }
    }
  }

  _playArpNote(freq, t, dur, vol) {
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.musicBus);
    g.connect(this.delaySend);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _playLeadNote(freq, t, dur, vol) {
    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(3400, t);
    lpf.frequency.exponentialRampToValueAtTime(1400, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lpf.connect(g);
    g.connect(this.musicBus);
    g.connect(this.delaySend);
    g.connect(this.reverbSend);

    for (const detune of [-6, 6]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.detune.value = detune;
      osc.connect(lpf);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    }
  }

  /* ---------------- Layered AAA Cinematic Sound FX ---------------- */

  playBoostIgnite() {
    if (this.sfxMuted || !this.unlocked || !this.ctx) return;
    const t = this.ctx.currentTime;
    // Deep sub-bass afterburner ignition BOOM
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.28);
    sg.gain.setValueAtTime(0.38, t);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    sub.connect(sg);
    sg.connect(this.sfxBus);
    sub.start(t);
    sub.stop(t + 0.36);

    // Supersonic plasma air-crack whoosh
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, t);
    bp.frequency.exponentialRampToValueAtTime(420, t + 0.36);
    bp.Q.value = 1.2;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.32, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.sfxBus);
    ng.connect(this.reverbSend);
    src.start(t, 0, 0.40);
  }

  playGate(streak = 1) {
    if (this.sfxMuted || !this.unlocked || !this.ctx) return;
    const t = this.ctx.currentTime;
    // Heroic D-minor / Dorian rising combo chord + Doppler pass-through whoosh!
    const scale = [62, 65, 67, 69, 72, 74, 77, 79, 81];
    const rootMidi = scale[(Math.max(1, streak) - 1) % scale.length];
    const chord = [rootMidi, rootMidi + 7, rootMidi + 12];

    chord.forEach((m, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(MIDI_HZ(m), t + idx * 0.025);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + idx * 0.025);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.16 : 0.095, t + idx * 0.025 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.025 + 0.38);
      osc.connect(g);
      g.connect(this.sfxBus);
      g.connect(this.reverbSend);
      osc.start(t + idx * 0.025);
      osc.stop(t + idx * 0.025 + 0.40);
    });

    // Fast stereo Doppler plasma ring whoosh
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900, t);
    bp.frequency.exponentialRampToValueAtTime(340, t + 0.22);
    bp.Q.value = 1.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxBus);
    src.start(t, Math.random() * 0.4, 0.26);
  }

  playOodCaution() {
    if (this.sfxMuted || !this.unlocked || !this.ctx) return;
    // Double sci-fi radar caution telemetry chirp when AI confidence dips
    this._tone(980, 0.075, 'sine', 0.055, 0, 740);
    this._tone(980, 0.075, 'sine', 0.045, 0.11, 740);
  }

  playMiss() {
    if (this.sfxMuted || !this.unlocked || !this.ctx) return;
    this._tone(240, 0.22, 'sawtooth', 0.075, 0, 125);
  }

  playHit() {
    if (this.sfxMuted || !this.unlocked || !this.ctx) return;
    const t = this.ctx.currentTime;
    // Heavy hull impact thud + metallic shield scrape crunch!
    this._tone(145, 0.26, 'sawtooth', 0.18, 0, 44);
    this._tone(680, 0.14, 'square', 0.07, 0, 290);

    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxBus);
    g.connect(this.reverbSend);
    src.start(t, 0, 0.26);
  }

  playTrainComplete() {
    if (this.sfxMuted || !this.unlocked || !this.ctx) return;
    // Dramatic ascending cyberpunk neural-sync arpeggio with reverb tail
    const notes = [50, 57, 62, 65, 69, 74];
    notes.forEach((m, i) => {
      this._tone(MIDI_HZ(m), 0.28, 'triangle', 0.11, i * 0.06, null, true);
    });
  }

  playCountdown(go = false) {
    if (this.sfxMuted || !this.unlocked || !this.ctx) return;
    if (go) {
      this._tone(MIDI_HZ(74), 0.36, 'sawtooth', 0.14, 0, null, true);
      this._tone(MIDI_HZ(81), 0.42, 'triangle', 0.12, 0.03, null, true);
      this.playBoostIgnite();
    } else {
      this._tone(MIDI_HZ(62), 0.16, 'triangle', 0.12, 0, null, true);
    }
  }

  playVictory(won) {
    if (this.sfxMuted || !this.unlocked || !this.ctx) return;
    const chord = won ? [62, 69, 74, 77, 81, 86] : [62, 65, 69, 72];
    chord.forEach((m, i) => {
      this._tone(MIDI_HZ(m), 0.55, 'triangle', 0.11, i * 0.075, null, true);
    });
  }

  _tone(freq, dur, type, vol, delay = 0, endFreq = null, reverb = false) {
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
    g.connect(this.sfxBus);
    if (reverb) g.connect(this.reverbSend);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }
}
