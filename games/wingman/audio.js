/**
 * Wingman AI — AAA Google Lyria 4 Adaptive Soundtrack, Voiced Billy Comms & 3D Spatial Jet Audio
 *
 * - Dual-track Google Lyria 4 studio instrumental soundtrack (`wingman_cruise.mp3` & `wingman_race.mp3`)
 *   with smooth 1s crossfading between Teach/Solo/Coach and Head-to-Head Race, dynamic boost filter sweep,
 *   automatic comms ducking, and a 128 BPM procedural synthwave sequencer fallback if offline.
 * - Voiced Billy (`Puck` Gemini TTS) Flight Comms callouts (`assets/comms/*.mp3`) with cockpit radio
 *   mic-squelch clicks and subtle tactical vocal EQ.
 * - Multi-layered Twin-Turbine Jet Engine, 3D Spatialized AI Wingman Doppler Flyby, Low-Altitude
 *   Ocean-Skim Water Spray Swoosh, Afterburner Ignition Boom, Stereo Doppler Gate Chords,
 *   Screen-Matched Crosswind Howl, and Telemetry Caution Chirps.
 */

const SFX_STORAGE_KEY = 'billyloops.wingman.sfx.v2';
const MUSIC_STORAGE_KEY = 'billyloops.wingman.music.v2';
const AUDIO_ASSET_VER = 'v=5';

// Musical helpers (D Minor / Dorian Synthwave scale)
const MIDI_HZ = (m) => 440 * Math.pow(2, (m - 69) / 12);

// 4-bar chord progression: Dm9 (50), Bbmaj7 (46), Fmaj7 (53), Csus2/A (48)
const CHORDS = [
  { root: 38, pad: [50, 57, 60, 64], arp: [62, 65, 69, 72, 74, 72, 69, 65] }, // Dm9
  { root: 34, pad: [46, 53, 57, 62], arp: [58, 62, 65, 69, 70, 69, 65, 62] }, // Bbmaj7
  { root: 41, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76, 77, 76, 72, 69] }, // Fmaj7
  { root: 36, pad: [48, 55, 60, 62], arp: [60, 64, 67, 72, 74, 72, 67, 64] }, // Cadd9
];

// Soaring 16-step heroic lead motif played during Stage 3 Head-to-Head Race (fallback sequencer)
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
    this.xrayActive = false;
    this.lastHeartbeatTime = 0;
    this.stemLevels = { pad: 0.85, bass: 0, arp: 0.35, drums: 0 };

    // Google Lyria 4 dual-track state
    this.lyriaCruiseReady = false;
    this.lyriaRaceReady = false;
    this.cruiseAudio = null;
    this.raceAudio = null;

    // Voiced Billy (Puck) Flight Comms state
    this.commsAudio = null;
    this.commsPlaying = false;
    this._commsFallbackTimer = null;

    // Lookahead procedural fallback sequencer state (128 BPM -> 16th note = 0.1171875s)
    this.bpm = 128;
    this.stepDur = 60 / this.bpm / 4;
    this.nextStepTime = 0;
    this.stepIndex = 0;
    this.schedTimer = null;
  }

  get lyriaActive() {
    return this.lyriaCruiseReady || this.lyriaRaceReady;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
      this._ensureLyriaPlaying();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    try {
      const ctx = new AC();
      this.ctx = ctx;

      // Orient 3D Binaural HRTF Listener at player cockpit looking down-canyon (-Z in Web Audio = forward)
      if (ctx.listener) {
        if (ctx.listener.forwardX) {
          ctx.listener.forwardX.value = 0;
          ctx.listener.forwardY.value = 0;
          ctx.listener.forwardZ.value = -1;
          ctx.listener.upX.value = 0;
          ctx.listener.upY.value = 1;
          ctx.listener.upZ.value = 0;
        } else if (ctx.listener.setOrientation) {
          ctx.listener.setOrientation(0, 0, -1, 0, 1, 0);
        }
      }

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

      // Dedicated Music sub-mix bus with automatic comms ducking & boost filter sweep
      this.musicDuckGain = ctx.createGain();
      this.musicDuckGain.gain.value = 1.0;

      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = this.musicMuted ? 0 : 0.48;

      this.musicFilter = ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 12000;
      this.musicFilter.Q.value = 0.75;

      this.musicDuckGain.connect(this.musicBus);
      this.musicBus.connect(this.musicFilter);
      this.musicFilter.connect(this.compressor);

      // 4-Stem Adaptive Vertical Remix Sub-Buses (Pad, Sidechain Bass, Neural Arp, Overdrive Drums)
      this.stemPadGain = ctx.createGain();
      this.stemPadGain.gain.value = 0.88;
      this.stemPadGain.connect(this.musicDuckGain);

      this.stemBassGain = ctx.createGain();
      this.stemBassGain.gain.value = 0.0;
      this.stemBassGain.connect(this.musicDuckGain);

      this.stemArpGain = ctx.createGain();
      this.stemArpGain.gain.value = 0.40;
      this.stemArpGain.connect(this.musicDuckGain);

      this.stemDrumsGain = ctx.createGain();
      this.stemDrumsGain.gain.value = 0.0;
      this.stemDrumsGain.connect(this.musicDuckGain);

      // SFX sub-mix bus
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

      // Stereo Dotted-8th Synthwave Delay Send Bus (used by procedural fallback)
      this.delayL = ctx.createDelay(1.0);
      this.delayR = ctx.createDelay(1.0);
      this.delayL.delayTime.value = this.stepDur * 3;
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
      delayMerge.connect(this.musicDuckGain);

      // ---- DUAL-TRACK GOOGLE LYRIA 4 STUDIO SOUNDTRACK ----
      this.cruiseGain = ctx.createGain();
      this.cruiseGain.gain.value = 0.0;
      this.cruiseGain.connect(this.musicDuckGain);

      this.raceGain = ctx.createGain();
      this.raceGain.gain.value = 0.0;
      this.raceGain.connect(this.musicDuckGain);

      this._initLyriaTrack('cruise', `./assets/wingman_cruise.mp3?${AUDIO_ASSET_VER}`, this.cruiseGain);
      this._initLyriaTrack('race', `./assets/wingman_race.mp3?${AUDIO_ASSET_VER}`, this.raceGain);

      // ---- VOICED BILLY (PUCK) COCKPIT FLIGHT COMMS CHANNEL ----
      this.commsAudio = new Audio();
      this.commsAudio.crossOrigin = 'anonymous';
      this.commsAudio.preload = 'none';
      const commsSrc = ctx.createMediaElementSource(this.commsAudio);
      // Clean tactical headset EQ (cuts sub-rumble, adds crisp vocal presence)
      const commsHP = ctx.createBiquadFilter();
      commsHP.type = 'highpass';
      commsHP.frequency.value = 185;
      const commsPresence = ctx.createBiquadFilter();
      commsPresence.type = 'peaking';
      commsPresence.frequency.value = 2600;
      commsPresence.Q.value = 1.1;
      commsPresence.gain.value = 2.6;
      this.commsGain = ctx.createGain();
      this.commsGain.gain.value = 1.18;
      commsSrc.connect(commsHP);
      commsHP.connect(commsPresence);
      commsPresence.connect(this.commsGain);
      this.commsGain.connect(this.sfxBus);

      const finishComms = (playClick) => {
        if (!this.commsPlaying) return;
        this.commsPlaying = false;
        clearTimeout(this._commsFallbackTimer);
        if (playClick && !this.sfxMuted) this.playRadioClick(false);
        if (this.ctx && this.musicDuckGain) {
          this.musicDuckGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.14);
        }
      };
      this.commsAudio.addEventListener('ended', () => finishComms(true));
      this.commsAudio.addEventListener('error', () => finishComms(false));

      // Shared Noise Buffers
      this.whiteBuf = createNoiseBuffer(ctx, 2.0, false);
      this.pinkBuf = createNoiseBuffer(ctx, 2.5, true);

      // ---- CONTINUOUS 3-LAYER TWIN-TURBINE JET ENGINE ----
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

      this.jetWhineOsc = ctx.createOscillator();
      this.jetWhineOsc.type = 'triangle';
      this.jetWhineOsc.frequency.value = 420;
      this.jetWhineGain = ctx.createGain();
      this.jetWhineGain.gain.value = 0;
      this.jetWhineOsc.connect(this.jetWhineGain);
      this.jetWhineGain.connect(this.sfxBus);
      this.jetWhineOsc.start();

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

      // ---- 3D BINAURAL HRTF SPATIALIZED AI WINGMAN DOPPLER FLYBY LAYER ----
      this.aiJetOsc = ctx.createOscillator();
      this.aiJetOsc.type = 'sawtooth';
      this.aiJetOsc.frequency.value = 108;
      this.aiJetFilter = ctx.createBiquadFilter();
      this.aiJetFilter.type = 'bandpass';
      this.aiJetFilter.frequency.value = 340;
      this.aiJetFilter.Q.value = 1.6;
      this.aiJetWhine = ctx.createOscillator();
      this.aiJetWhine.type = 'triangle';
      this.aiJetWhine.frequency.value = 540;
      this.aiJetWhineGain = ctx.createGain();
      this.aiJetWhineGain.gain.value = 0.22;
      this.aiPanner = this._create3DPanner(ctx, 5.5);
      this.aiJetGain = ctx.createGain();
      this.aiJetGain.gain.value = 0;
      this.aiJetOsc.connect(this.aiJetFilter);
      this.aiJetWhine.connect(this.aiJetWhineGain);
      if (this.aiPanner) {
        this.aiJetFilter.connect(this.aiPanner);
        this.aiJetWhineGain.connect(this.aiPanner);
        this.aiPanner.connect(this.aiJetGain);
      } else {
        this.aiJetFilter.connect(this.aiJetGain);
        this.aiJetWhineGain.connect(this.aiJetGain);
      }
      this.aiJetGain.connect(this.sfxBus);
      this.aiJetOsc.start();
      this.aiJetWhine.start();

      // ---- 3D BINAURAL HRTF UPCOMING ENERGY GATE HARMONIC BEACON ----
      this.gateBeaconOscA = ctx.createOscillator();
      this.gateBeaconOscA.type = 'sine';
      this.gateBeaconOscA.frequency.value = MIDI_HZ(62); // D4
      this.gateBeaconOscB = ctx.createOscillator();
      this.gateBeaconOscB.type = 'triangle';
      this.gateBeaconOscB.frequency.value = MIDI_HZ(69); // A4 fifth shimmer
      this.gateBeaconFilter = ctx.createBiquadFilter();
      this.gateBeaconFilter.type = 'lowpass';
      this.gateBeaconFilter.frequency.value = 1450;
      this.gatePanner = this._create3DPanner(ctx, 6.5);
      this.gateBeaconGain = ctx.createGain();
      this.gateBeaconGain.gain.value = 0;
      this.gateBeaconOscA.connect(this.gateBeaconFilter);
      this.gateBeaconOscB.connect(this.gateBeaconFilter);
      if (this.gatePanner) {
        this.gateBeaconFilter.connect(this.gatePanner);
        this.gatePanner.connect(this.gateBeaconGain);
      } else {
        this.gateBeaconFilter.connect(this.gateBeaconGain);
      }
      this.gateBeaconGain.connect(this.sfxBus);
      this.gateBeaconOscA.start();
      this.gateBeaconOscB.start();

      // ---- 3D BINAURAL HRTF HAZARD PYLON PROXIMITY PULSE ----
      this.hazardOsc = ctx.createOscillator();
      this.hazardOsc.type = 'sawtooth';
      this.hazardOsc.frequency.value = 92;
      this.hazardFilter = ctx.createBiquadFilter();
      this.hazardFilter.type = 'bandpass';
      this.hazardFilter.frequency.value = 260;
      this.hazardFilter.Q.value = 2.4;
      this.hazardPanner = this._create3DPanner(ctx, 4.5);
      this.hazardGain = ctx.createGain();
      this.hazardGain.gain.value = 0;
      this.hazardOsc.connect(this.hazardFilter);
      if (this.hazardPanner) {
        this.hazardFilter.connect(this.hazardPanner);
        this.hazardPanner.connect(this.hazardGain);
      } else {
        this.hazardFilter.connect(this.hazardGain);
      }
      this.hazardGain.connect(this.sfxBus);
      this.hazardOsc.start();

      // ---- LOW-ALTITUDE OCEAN-SKIM WATER SPRAY SWOOSH ----
      this.skimSrc = ctx.createBufferSource();
      this.skimSrc.buffer = this.pinkBuf;
      this.skimSrc.loop = true;
      this.skimFilter = ctx.createBiquadFilter();
      this.skimFilter.type = 'bandpass';
      this.skimFilter.frequency.value = 1350;
      this.skimFilter.Q.value = 1.15;
      this.skimGain = ctx.createGain();
      this.skimGain.gain.value = 0;
      this.skimSrc.connect(this.skimFilter);
      this.skimFilter.connect(this.skimGain);
      this.skimGain.connect(this.sfxBus);
      this.skimSrc.start();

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

      // Start Adaptive Procedural Synthwave Sequencer (automatically silent while Lyria 4 plays!)
      this.nextStepTime = ctx.currentTime + 0.08;
      this.stepIndex = 0;
      this.schedTimer = window.setInterval(() => this._scheduleMusic(), 40);

      this.unlocked = true;
      this._ensureLyriaPlaying();
    } catch {}
  }

  _initLyriaTrack(kind, url, destGain) {
    try {
      const el = new Audio(url);
      el.crossOrigin = 'anonymous';
      el.loop = true;
      el.preload = 'auto';
      const src = this.ctx.createMediaElementSource(el);
      src.connect(destGain);

      el.addEventListener('error', () => {
        if (kind === 'cruise') this.lyriaCruiseReady = false;
        else this.lyriaRaceReady = false;
      });

      if (kind === 'cruise') this.cruiseAudio = el;
      else this.raceAudio = el;
    } catch {}
  }

  _ensureLyriaPlaying() {
    if (!this.ctx || this.musicMuted) return;
    const tryStart = (el, kind) => {
      if (!el || el.error) return;
      if (!el.paused) {
        if (kind === 'cruise') this.lyriaCruiseReady = true;
        else this.lyriaRaceReady = true;
        return;
      }
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (kind === 'cruise') this.lyriaCruiseReady = true;
          else this.lyriaRaceReady = true;
        }).catch(() => {});
      }
    };
    tryStart(this.cruiseAudio, 'cruise');
    tryStart(this.raceAudio, 'race');
  }

  setStageMode(mode) {
    this.stageMode = mode || 'title';
  }

  _create3DPanner(ctx, refDistance = 5.5) {
    if (ctx.createPanner) {
      const p = ctx.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.refDistance = refDistance;
      p.maxDistance = 120;
      p.rolloffFactor = 1.05;
      p._is3D = true;
      return p;
    }
    if (ctx.createStereoPanner) {
      const sp = ctx.createStereoPanner();
      sp._is3D = false;
      return sp;
    }
    return null;
  }

  _set3DPos(panner, dx, dy, dz, t) {
    if (!panner) return;
    // Canyon coords: +X = screen-left, +Y = up, +Z = forward down-canyon
    // Web Audio HRTF coords: +X = right ear, +Y = up, -Z = forward
    const hx = -dx;
    const hy = dy;
    const hz = -dz;
    if (panner._is3D) {
      if (panner.positionX) {
        panner.positionX.setTargetAtTime(hx, t, 0.05);
        panner.positionY.setTargetAtTime(hy, t, 0.05);
        panner.positionZ.setTargetAtTime(hz, t, 0.05);
      } else if (panner.setPosition) {
        panner.setPosition(hx, hy, hz);
      }
    } else if (panner.pan) {
      const pan = Math.max(-0.92, Math.min(0.92, hx / 8.0));
      panner.pan.setTargetAtTime(pan, t, 0.06);
    }
  }

  getStemLevels() {
    return { ...this.stemLevels };
  }

  setXrayMode(active, silent = false) {
    const next = Boolean(active);
    if (this.xrayActive === next) return;
    this.xrayActive = next;
    if (!this.unlocked || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (next) {
      this.musicFilter?.frequency.setTargetAtTime(340, t, 0.09);
      if (!silent) this.playXraySweep(true);
    } else {
      this.musicFilter?.frequency.setTargetAtTime(this.lyriaActive ? 14000 : 3800, t, 0.11);
      if (!silent) this.playXraySweep(false);
    }
  }

  playXraySweep(entering = true) {
    if (this.sfxMuted || !this.unlocked || !this.ctx) return;
    const t = this.ctx.currentTime;
    // Time-dilation sub-warp sweep + crystalline neural chime
    this._tone(entering ? 380 : 68, 0.28, 'sine', 0.24, 0, entering ? 54 : 440);
    this._tone(entering ? 1320 : 880, 0.18, 'triangle', 0.075, 0.03, entering ? 660 : 1760, true);
  }

  playHeartbeatPulse() {
    if (this.sfxMuted || !this.unlocked || !this.ctx) return;
    // Tactile lub-dub 54 Hz sub-bass heartbeat + delicate 1760 Hz synapse tick
    this._tone(58, 0.11, 'sine', 0.20, 0, 38);
    this._tone(52, 0.13, 'sine', 0.14, 0.14, 34);
    this._tone(1760, 0.045, 'sine', 0.025, 0.02, 1320, true);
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
    if (this.sfxMuted && this.commsAudio && !this.commsAudio.paused) {
      this.commsAudio.pause();
      this.commsPlaying = false;
      clearTimeout(this._commsFallbackTimer);
      if (this.ctx && this.musicDuckGain) {
        this.musicDuckGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.08);
      }
    }
  }

  setMusicMuted(muted) {
    this.musicMuted = Boolean(muted);
    try {
      localStorage.setItem(MUSIC_STORAGE_KEY, this.musicMuted ? 'off' : 'on');
    } catch {}
    if (this.ctx && this.musicBus) {
      this.musicBus.gain.setTargetAtTime(this.musicMuted ? 0 : 0.48, this.ctx.currentTime, 0.06);
    }
    if (!this.musicMuted) {
      this._ensureLyriaPlaying();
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
   * Plays a voiced Billy (Puck) Flight Comms MP3 with cockpit radio mic-squelch & smooth music ducking!
   */
  playComms(key) {
    if (!key || this.sfxMuted || !this.unlocked || !this.ctx || !this.commsAudio) return;
    try {
      clearTimeout(this._commsFallbackTimer);
      this.commsAudio.pause();
      this.commsAudio.currentTime = 0;
      this.commsAudio.src = `./assets/comms/${key}.mp3?${AUDIO_ASSET_VER}`;
      this.commsPlaying = true;
      this.playRadioClick(true);

      // Duck music smoothly while Billy speaks over the radio
      this.musicDuckGain?.gain.setTargetAtTime(0.34, this.ctx.currentTime, 0.06);

      // Safety fallback restore in case 'ended' event is skipped on tab switch
      this._commsFallbackTimer = window.setTimeout(() => {
        if (this.commsPlaying) {
          this.commsPlaying = false;
          this.musicDuckGain?.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.14);
        }
      }, 9500);

      const p = this.commsAudio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          this.commsPlaying = false;
          clearTimeout(this._commsFallbackTimer);
          this.musicDuckGain?.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.1);
        });
      }
    } catch {}
  }

  playRadioClick(opening = true) {
    if (this.sfxMuted || !this.unlocked || !this.ctx) return;
    const t = this.ctx.currentTime;
    // Crisp short static squelch burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = opening ? 2400 : 1850;
    bp.Q.value = 2.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.085, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxBus);
    src.start(t, Math.random() * 0.4, 0.05);

    // Subtle cockpit comm chirp
    this._tone(opening ? 1480 : 1120, 0.036, 'sine', 0.032, 0, opening ? 1820 : 880);
  }

  /**
   * Called every frame with live flight telemetry so Lyria 4 crossfade, jet engines,
   * 3D spatial AI Doppler, ocean-skim water spray, crosswind & OOD radar adapt seamlessly!
   */
  updateFlight(active, speedRatio, boosting, windNorm, bankG = 0, aiConfidence = 1.0, telemetry = null) {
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

    const wantRace = this.stageMode === 'race' && this.lyriaRaceReady;
    const isCalm = this.stageMode === 'title' || this.stageMode === 'paused';
    const isDriving = !isCalm;
    const spdNorm = Math.max(0.2, Math.min(1.4, speedRatio || 0.6));

    // Update 4-Stem Vertical Remix Gain Architecture (Pad, Bass, Neural Arp, Drums)
    const padLvl = isCalm ? 0.84 : 0.96;
    const bassLvl = isCalm ? 0.0 : this.stageMode === 'teach' ? 0.78 : 0.96;
    const arpLvl = isCalm ? 0.34 : Math.min(1.0, 0.55 + spdNorm * 0.28 + (1 - aiConfidence) * 0.22);
    const drumsLvl = isCalm ? 0.0 : this.stageMode === 'race' || this.boosting ? 1.0 : 0.76;
    this.stemLevels = { pad: padLvl, bass: bassLvl, arp: arpLvl, drums: drumsLvl };
    this.stemPadGain?.gain.setTargetAtTime(padLvl, t, 0.16);
    this.stemBassGain?.gain.setTargetAtTime(bassLvl, t, 0.16);
    this.stemArpGain?.gain.setTargetAtTime(arpLvl, t, 0.16);
    this.stemDrumsGain?.gain.setTargetAtTime(drumsLvl, t, 0.16);

    const cruiseTarget = this.lyriaCruiseReady ? (wantRace ? 0.0 : isCalm ? 0.66 : 0.90) : 0.0;
    const raceTarget = wantRace ? 0.94 : 0.0;
    this.cruiseGain?.gain.setTargetAtTime(cruiseTarget, t, 0.36);
    this.raceGain?.gain.setTargetAtTime(raceTarget, t, 0.36);

    // Adaptive Music Filter Sweep (submerged 340 Hz sub-bass during Bullet-Time Neural X-Ray!)
    let targetCut;
    if (this.xrayActive && isDriving) {
      targetCut = 340;
      if (t - this.lastHeartbeatTime > 0.72) {
        this.lastHeartbeatTime = t;
        this.playHeartbeatPulse();
      }
    } else if (this.lyriaActive) {
      if (isCalm) targetCut = 3800;
      else if (this.stageMode === 'race') targetCut = 18500;
      else targetCut = 12800;
      if (this.boosting) targetCut = 20000;
    } else {
      targetCut = isCalm ? 1050 : this.stageMode === 'race' ? 5200 : 3200;
      if (this.boosting) targetCut += 2800;
    }
    this.musicFilter?.frequency.setTargetAtTime(targetCut, t, 0.12);

    if (this.sfxMuted || !active) {
      this.jetSubGain?.gain.setTargetAtTime(0, t, 0.07);
      this.jetWhineGain?.gain.setTargetAtTime(0, t, 0.07);
      this.jetWashGain?.gain.setTargetAtTime(0, t, 0.07);
      this.aiJetGain?.gain.setTargetAtTime(0, t, 0.07);
      this.gateBeaconGain?.gain.setTargetAtTime(0, t, 0.07);
      this.hazardGain?.gain.setTargetAtTime(0, t, 0.07);
      this.skimGain?.gain.setTargetAtTime(0, t, 0.07);
      this.windGain?.gain.setTargetAtTime(0, t, 0.07);
      return;
    }

    const spd = Math.max(0.2, Math.min(1.5, speedRatio || 0.6));
    const gMag = Math.min(1, Math.abs(bankG || 0));

    // Twin-turbine player jet pitch & wash
    this.jetSubOsc.frequency.setTargetAtTime(56 + spd * 40 + (this.boosting ? 26 : 0), t, 0.06);
    this.jetSubFilter.frequency.setTargetAtTime(160 + spd * 180 + (this.boosting ? 240 : 0), t, 0.07);
    this.jetSubGain.gain.setTargetAtTime(this.boosting ? 0.13 : 0.08, t, 0.08);

    this.jetWhineOsc.frequency.setTargetAtTime(380 + spd * 290 + gMag * 65 + (this.boosting ? 180 : 0), t, 0.07);
    this.jetWhineGain.gain.setTargetAtTime(this.boosting ? 0.024 : 0.013, t, 0.08);

    this.jetWashFilter.frequency.setTargetAtTime(500 + spd * 620 + gMag * 280 + (this.boosting ? 650 : 0), t, 0.06);
    this.jetWashGain.gain.setTargetAtTime((this.boosting ? 0.22 : 0.095) + gMag * 0.045, t, 0.07);

    // 3D Binaural HRTF AI Wingman Doppler Flyby
    const aiRel = telemetry?.aiRel;
    if (aiRel && this.aiJetGain) {
      const dy = aiRel.dy || 0;
      const dist = Math.hypot(aiRel.dx, dy, aiRel.dz);
      const prox = Math.max(0, Math.min(1, 1 / (1 + dist * 0.11)));
      const doppler = 1 + Math.max(-0.18, Math.min(0.22, -(aiRel.dvz || 0) * Math.sign(aiRel.dz || 1) * 0.005));
      this._set3DPos(this.aiPanner, aiRel.dx, dy, aiRel.dz, t);
      this.aiJetOsc.frequency.setTargetAtTime(106 * doppler, t, 0.06);
      this.aiJetWhine.frequency.setTargetAtTime(540 * doppler, t, 0.06);
      this.aiJetFilter.frequency.setTargetAtTime(280 + prox * 540, t, 0.07);
      const aiVol = (this.stageMode === 'race' ? 0.15 : 0.075);
      this.aiJetGain.gain.setTargetAtTime(aiVol, t, 0.08);
    } else if (this.aiJetGain) {
      this.aiJetGain.gain.setTargetAtTime(0, t, 0.08);
    }

    // 3D Binaural HRTF Upcoming Energy Gate Harmonic Beacon
    const gateRel = telemetry?.gateRel;
    if (gateRel && this.gateBeaconGain && gateRel.dz > -2 && gateRel.dz < 48) {
      this._set3DPos(this.gatePanner, gateRel.dx, gateRel.dy || 0, gateRel.dz, t);
      const gProx = Math.max(0, 1 - Math.max(0, gateRel.dz) / 48);
      this.gateBeaconFilter.frequency.setTargetAtTime(900 + gProx * 1200, t, 0.06);
      this.gateBeaconGain.gain.setTargetAtTime(gProx * 0.065, t, 0.07);
    } else if (this.gateBeaconGain) {
      this.gateBeaconGain.gain.setTargetAtTime(0, t, 0.08);
    }

    // 3D Binaural HRTF Hazard Pylon Proximity Warning Hum
    const hazRel = telemetry?.hazardRel;
    if (hazRel && this.hazardGain && hazRel.dz > -2 && hazRel.dz < 30) {
      this._set3DPos(this.hazardPanner, hazRel.dx, hazRel.dy || 0, hazRel.dz, t);
      const hProx = Math.max(0, 1 - Math.max(0, hazRel.dz) / 30);
      this.hazardFilter.frequency.setTargetAtTime(220 + hProx * 380 + Math.sin(t * 14) * 45, t, 0.05);
      this.hazardGain.gain.setTargetAtTime(hProx * 0.085, t, 0.06);
    } else if (this.hazardGain) {
      this.hazardGain.gain.setTargetAtTime(0, t, 0.08);
    }

    // Low-Altitude Ocean-Skim Water Spray Swoosh (swells when skimming < 3.6m above ocean!)
    const alt = telemetry?.altitude;
    if (typeof alt === 'number' && alt < 3.6 && this.skimGain) {
      const skimNorm = Math.pow(Math.max(0, Math.min(1, (3.6 - alt) / 2.2)), 1.35);
      this.skimFilter.frequency.setTargetAtTime(980 + skimNorm * 1150 + spd * 240, t, 0.06);
      this.skimGain.gain.setTargetAtTime(skimNorm * (0.17 + (this.boosting ? 0.07 : 0)), t, 0.06);
    } else if (this.skimGain) {
      this.skimGain.gain.setTargetAtTime(0, t, 0.08);
    }

    // Swirling stereo crosswind howl (+X is screen-left -> -pan, -X is screen-right -> +pan)
    const wAbs = Math.min(1, Math.abs(this.windNorm));
    this.windFilter.frequency.setTargetAtTime(340 + wAbs * 560 + Math.sin(t * 4.2) * 85, t, 0.08);
    this.windGain.gain.setTargetAtTime(wAbs > 0.2 ? wAbs * 0.21 : 0, t, 0.09);
    if (this.windPanner) {
      this.windPanner.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, -this.windNorm * 0.85)), t, 0.1);
    }

    // Subtle cockpit radar caution chirp when AI confidence dips in unseen crosswinds
    if (this.lowConfidence && wAbs > 0.35 && t - this.lastOodChirpTime > 1.35) {
      this.lastOodChirpTime = t;
      this.playOodCaution();
    }
  }

  /* ---------------- Adaptive 128 BPM Procedural Synthwave Fallback Sequencer ---------------- */
  _scheduleMusic() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    // When real Google Lyria 4 MP3 soundtrack is playing, keep procedural synthwave silent!
    if (this.lyriaActive) {
      this.nextStepTime = this.ctx.currentTime + 0.1;
      return;
    }
    const lookahead = 0.14;
    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this._triggerStep(this.stepIndex, this.nextStepTime);
      this.nextStepTime += this.stepDur;
      this.stepIndex = (this.stepIndex + 1) % 64; // 4-bar loop (64 sixteenth notes)
    }
  }

  _triggerStep(step, t) {
    if (this.musicMuted || this.lyriaActive) return;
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
    g.connect(this.stemDrumsGain || this.musicDuckGain);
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
    g.connect(this.stemDrumsGain || this.musicDuckGain);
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
    bg.connect(this.stemDrumsGain || this.musicDuckGain);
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
    g.connect(this.stemDrumsGain || this.musicDuckGain);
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
    g.connect(this.stemBassGain || this.musicDuckGain);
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
    g.connect(this.stemPadGain || this.musicDuckGain);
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
    g.connect(this.stemArpGain || this.musicDuckGain);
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
    g.connect(this.stemArpGain || this.musicDuckGain);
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
