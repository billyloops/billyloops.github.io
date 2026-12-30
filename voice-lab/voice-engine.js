/**
 * Voice & Deepfake Acoustic Forensics Lab — Pure Deterministic Engine (`voice-lab/voice-engine.js`)
 *
 * Zero DOM dependencies so every acoustic metric, forensics verdict, safe-word protocol,
 * and Dual-Depth explanation runs identically in browser and Node unit tests.
 */

export const CLONING_STAGES = [
  {
    id: 'capture',
    step: '01',
    title: '3-Second Audio Scrape',
    tag: 'Voicemail · Reel · Phone Greeting',
    summary: 'Any public 3-second clip with clear speech gives a cloning model enough raw vocal timbre.',
  },
  {
    id: 'codec',
    step: '02',
    title: 'Neural Audio Codec (RVQ)',
    tag: '24 kHz → Discrete Acoustic Tokens',
    summary: 'A neural encoder compresses the wave into Residual Vector Quantization tokens (~50–75 tokens/sec).',
  },
  {
    id: 'embedding',
    step: '03',
    title: 'Speaker Timbre Vector',
    tag: '256-dim Identity Fingerprint',
    summary: 'Separates WHO is speaking (vocal tract resonance, accent) from WHAT words they said.',
  },
  {
    id: 'vocoder',
    step: '04',
    title: 'Neural Vocoder Synthesis',
    tag: 'Text + Timbre → Forged Waveform',
    summary: 'Generates brand-new words in that voice—often leaving subtle >8 kHz smearing & flat micro-breaths.',
  },
];

/**
 * Compute simulated 3-second zero-shot voice cloning fidelity & forensic artifact visibility.
 */
export function simulateVoiceCloneMetrics({
  sampleSeconds = 3,
  codecBitrateKbps = 24,
  backgroundNoisePct = 10,
} = {}) {
  const secs = Math.max(1, Math.min(30, Number(sampleSeconds) || 3));
  const kbps = Math.max(6, Math.min(64, Number(codecBitrateKbps) || 24));
  const noise = Math.max(0, Math.min(80, Number(backgroundNoisePct) ?? 10));

  const secBoost = Math.min(1, Math.log2(secs + 1) / Math.log2(16));
  const bitrateFactor = Math.min(1, (kbps - 4) / 48);
  const noisePenalty = noise * 0.42;

  const speakerSimilarityPct = Math.max(
    28,
    Math.min(98, Math.round(52 + secBoost * 34 + bitrateFactor * 18 - noisePenalty))
  );

  // Higher bitrate & clean sample reduce telltale vocoder high-frequency smearing
  const highFreqSmearPct = Math.max(
    8,
    Math.min(95, Math.round(78 - bitrateFactor * 54 + noise * 0.35))
  );

  // Zero-shot 1-3s clones still struggle with authentic micro-breaths & emotional crackle
  const breathNaturalnessPct = Math.max(
    18,
    Math.min(92, Math.round(28 + secBoost * 42 + bitrateFactor * 20 - noise * 0.2))
  );

  const artifactFlags = [];
  if (highFreqSmearPct >= 45) artifactFlags.push('High-frequency (>8 kHz) vocoder phase smearing');
  if (breathNaturalnessPct <= 58) artifactFlags.push('Missing or clipped micro-breath intakes between phrases');
  if (noise >= 30) artifactFlags.push('Background noise floor cuts off sharply during pauses (gating)');
  if (secs <= 3) artifactFlags.push('Flat emotional cadence when pitch spikes under simulated panic');
  if (!artifactFlags.length) {
    artifactFlags.push('Ultra-clean high-bitrate clone — rely on Family Safe-Word & Callback Verification!');
  }

  const detectionDifficulty =
    speakerSimilarityPct >= 86
      ? 'Hard (Human Ear Fooled — Use Safe-Word!)'
      : speakerSimilarityPct >= 70
      ? 'Medium (Inspect Spectrogram & Breaths)'
      : 'Easy (Audible Robotic Artifacts)';

  return {
    sampleSeconds: secs,
    codecBitrateKbps: kbps,
    backgroundNoisePct: noise,
    speakerSimilarityPct,
    highFreqSmearPct,
    breathNaturalnessPct,
    artifactFlags,
    detectionDifficulty,
  };
}

export const FORENSICS_CASES = [
  {
    id: 'grandparent-urgent',
    num: '01',
    title: 'Case 01 · Urgent Late-Night Car Trouble Call',
    transcript: '"Grandma, it’s me—my phone died and I’m stranded! Don’t tell Mom, just wire $900 right now!"',
    isAiClone: true,
    baseHz: 215,
    jitterPct: 0.14,
    highFreqEnergyPct: 24,
    breathPauses: 0,
    clues: [
      'Flat F0 pitch contour (0.14% micro-jitter vs. 0.6%+ natural human vocal stress)',
      'Zero audible breath intake across a panicked 16-word sentence',
      'Sharp high-frequency energy cutoff above 7.8 kHz typical of neural vocoders',
      'Classic social-engineering red flag: urgency + secrecy ("Don’t tell Mom")',
    ],
    verdictNote:
      'AI Voice Clone! Even when voice timbre sounds familiar, zero-breath cadence + flat pitch + secrecy pressure are classic 3-second clone scam signatures. Hang up and call back on their saved number!',
  },
  {
    id: 'school-pickup-real',
    num: '02',
    title: 'Case 02 · Carpool Schedule Change Voicemail',
    transcript: '"Hey—[inhale]—traffic on I-4 is wild today, so I’ll be ten minutes late for pickup. Call me back if needed!"',
    isAiClone: false,
    baseHz: 182,
    jitterPct: 0.88,
    highFreqEnergyPct: 76,
    breathPauses: 2,
    clues: [
      'Organic micro-breath intake and slight consonant plosive pop before "traffic"',
      'Natural vocal-cord jitter (0.88%) and lively pitch inflection on "wild today"',
      'Continuous broadband room/car ambiance even between spoken words',
      'Invites independent callback verification rather than rushing payment or secrecy',
    ],
    verdictNote:
      'Real Human Voice! Authentic micro-breaths, organic pitch jitter, continuous ambient noise floor, and zero urgency/secrecy traps confirm a genuine call.',
  },
  {
    id: 'ceo-wire-clone',
    num: '03',
    title: 'Case 03 · Executive Urgent Vendor Wire Request',
    transcript: '"Hi, I’m stepping onto a flight—approve the confidential $14,500 vendor transfer immediately before 5 PM."',
    isAiClone: true,
    baseHz: 128,
    jitterPct: 0.19,
    highFreqEnergyPct: 29,
    breathPauses: 0,
    clues: [
      'Metallic phase-locked harmonics at 3.2 kHz–6.4 kHz (vocoder buzz artifact)',
      'Unnaturally dead silence (-90 dB gate) between words despite claiming "airport flight"',
      'Uniform syllable timing with zero natural throat clearing or cadence stumble',
      'High-stakes financial deadline paired with "confidential" isolation',
    ],
    verdictNote:
      'AI Voice Clone! Scammers scrape 5 seconds from a webinar or podcast to spoof executives. Notice the studio-quiet background despite claiming to board a flight—always verify via a second channel!',
  },
  {
    id: 'voicemail-coach-real',
    num: '04',
    title: 'Case 04 · Rainy Soccer Practice Cancellation',
    transcript: '"Hi families—[sigh]—lightning just hit the field radar, so practice is moved to Thursday at six. Stay dry!"',
    isAiClone: false,
    baseHz: 148,
    jitterPct: 0.79,
    highFreqEnergyPct: 81,
    breathPauses: 2,
    clues: [
      'Clear human exhale sigh & natural vocal-fry dip at the end of "at six"',
      'Rich un-smeared sibilant consonants ("practice", "six", "stay") up to 11 kHz',
      'Consistent light rain background sound seamlessly bridging speech and pauses',
      'Low-pressure informational message with zero request for money or codes',
    ],
    verdictNote:
      'Real Human Voice! Natural vocal-fry endings, full high-frequency sibilance ("s" sounds), and continuous environmental sound are hard for low-latency phone clones to fake.',
  },
];

export function getForensicsCase(id) {
  return FORENSICS_CASES.find((c) => c.id === id) || FORENSICS_CASES[0];
}

export function evaluateForensicsVerdict(caseId, guessIsClone) {
  const c = getForensicsCase(caseId);
  const correct = Boolean(guessIsClone) === Boolean(c.isAiClone);
  return {
    caseId: c.id,
    correct,
    expectedIsClone: c.isAiClone,
    guessedIsClone: Boolean(guessIsClone),
    verdictNote: c.verdictNote,
  };
}

export function scoreForensicsSession(verdictsMap = {}) {
  const total = FORENSICS_CASES.length;
  let answered = 0;
  let correct = 0;
  for (const c of FORENSICS_CASES) {
    if (Object.prototype.hasOwnProperty.call(verdictsMap, c.id)) {
      answered++;
      if (verdictsMap[c.id]?.correct) correct++;
    }
  }
  const accuracyPct = answered > 0 ? Math.round((correct / answered) * 100) : 0;
  const completed = answered === total;
  const mastered = completed && correct >= 3;
  const rank =
    correct === total
      ? '🏆 Acoustic Forensics Ace (4/4)'
      : correct >= 3
      ? '🛡️ Verified Scam Shield (3/4)'
      : answered > 0
      ? '🔍 Inspector in Training'
      : '🎧 Ready to Analyze';

  return { total, answered, correct, accuracyPct, completed, mastered, rank };
}

export const VOICE_TIMING_COMPARISON = Object.freeze({
  id: 'ttfa-vs-completion-2026',
  title: 'Blind Voice Timing Replay: First Audio vs. Correct Completion',
  taskPrompt: 'User asks: "Book Tuesday after 4 PM, skip Room B, and attach the peanut-allergy note."',
  publishedDate: 'Published reference timings: 2024–2025 vendor & public benchmark docs (replayed offline)',
  settings: 'English clean speech · Turn-end to first spoken audio byte (TTFA) measured separately from 3-constraint task completion · Zero microphone or live API calls.',
  methodFlag: 'Method log (Rev 1 · Dec 2026): No blended score — speed (ms to first audio) and task accuracy (3/3 rules kept) are plotted on separate axes.',
  coreLesson: 'Time-to-First-Audio (TTFA) measures how quickly a voice starts talking. Correct completion measures whether it followed every rule without forcing you to repeat yourself.',
  systems: [
    {
      blindId: 'A',
      blindLabel: 'System A',
      revealedName: 'Native Speech-to-Speech Realtime Architecture',
      ttfaMs: 320,
      rulesKept: 2,
      rulesTotal: 3,
      spokenReply: '"Done! I booked Tuesday at 4:30 PM in Room B and added your allergy note."',
      outcomeTag: 'Started 0.50s faster · Missed 1 rule (booked Room B -> requires human follow-up)',
      sourceLabel: 'OpenAI GPT-4o / Realtime API Latency Docs (320 ms avg response)',
      sourceUrl: 'https://openai.com/index/introducing-the-realtime-api/',
    },
    {
      blindId: 'B',
      blindLabel: 'System B',
      revealedName: 'Verify-First Pipeline (ASR + Constraint Check + Streaming TTS)',
      ttfaMs: 820,
      rulesKept: 3,
      rulesTotal: 3,
      spokenReply: '"Booked Tuesday at 4:30 PM in Room C — skipped Room B and attached the peanut-allergy note."',
      outcomeTag: 'Started 0.50s later · Followed all 3 rules on turn 1 (zero rework)',
      sourceLabel: 'Artificial Analysis Speech & Voice Latency Benchmarks (2025)',
      sourceUrl: 'https://artificialanalysis.ai/text-to-speech',
    },
  ],
  priorLog: [
    {
      date: '2026-12-30',
      note: 'Rev 1 baseline: Blind A/B replay pairing published 320 ms native speech-to-speech TTFA against 820 ms verify-first pipeline TTFA on a 3-constraint task.',
    },
  ],
});

export function evaluateBlindTimingVote(choiceId) {
  const picked = VOICE_TIMING_COMPARISON.systems.find((s) => s.blindId === choiceId);
  if (!picked) return null;
  const preferred = choiceId === 'B';
  return {
    choiceId,
    preferred,
    headline: preferred
      ? 'Exactly — waiting 0.50 seconds saved a whole 4-second correction turn.'
      : 'Fast first audio feels snappy, but System A broke the "skip Room B" rule — forcing you to interrupt and repeat yourself.',
    takeaway: VOICE_TIMING_COMPARISON.coreLesson,
    systems: VOICE_TIMING_COMPARISON.systems,
  };
}

export const SAFE_WORD_PRESETS = [
  'Blue Pancake Compass',
  'Purple Otter Telescope',
  'Mango Rocket Waffle',
  'Velvet Penguin Lantern',
  'Cinnamon Comet Pickle',
  'Cobalt Alpaca Pretzel',
];

export const DEFAULT_RED_FLAGS = [
  'Urgent demand for cash, wire transfer, crypto, or gift cards',
  'Begs you to "keep it secret" or "don’t hang up"',
  'Caller ID looks familiar (spoofable!) or calls from an "unknown" number',
  'Refuses to answer the agreed Family Safe-Word question',
];

export function buildSafeWordProtocol({
  familyName = 'Our Family',
  safeWord = SAFE_WORD_PRESETS[0],
  callbackRule = 'Hang up immediately and call back using our saved contact number.',
  backupContact = 'Trusted Family Member / Parent',
} = {}) {
  const cleanFamily = String(familyName || 'Our Family').trim().slice(0, 40) || 'Our Family';
  const cleanWord = String(safeWord || SAFE_WORD_PRESETS[0]).trim().slice(0, 48) || SAFE_WORD_PRESETS[0];
  const cleanRule =
    String(callbackRule || '').trim().slice(0, 140) ||
    'Hang up immediately and call back using our saved contact number.';
  const cleanBackup = String(backupContact || 'Trusted Family Member').trim().slice(0, 48) || 'Trusted Family Member';

  return {
    familyName: cleanFamily,
    safeWord: cleanWord,
    callbackRule: cleanRule,
    backupContact: cleanBackup,
    redFlags: DEFAULT_RED_FLAGS,
    privacyNote: '100% local in your browser — never uploaded or stored on any server.',
  };
}

export function explainVoiceByDepth(mode = 'clone', depth = 'curious') {
  const map = {
    clone: {
      curious: {
        badge: '🌱 Everyday Lens · How 3 Seconds of Your Voice Gets Copied',
        body: 'Modern AI voice cloners don’t need hours of recordings anymore—just 3 seconds from a voicemail greeting or social video is enough to copy how your voice sounds and make it read any script.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Timbre Cloning vs. Real-Time Scams',
        body: 'Slide Sample Length and Codec Bitrate to see why crisp 10-second clips fool human ears (>90% similarity)—which is why behavioral checks (safe-word + hang-up callback) beat relying on your ears alone!',
      },
      builder: {
        badge: '⚡ Builder Lens · Zero-Shot RVQ Audio Codecs & Speaker Embeddings',
        body: 'Zero-shot TTS pipelines encode reference audio into Residual Vector Quantization (RVQ) tokens, extract a 256-dim speaker d-vector/x-vector, and condition a flow-matching or autoregressive decoder + neural vocoder.',
      },
    },
    forensics: {
      curious: {
        badge: '🌱 Everyday Lens · Listen for Breaths, Background Noise & Urgency Traps',
        body: 'Play each audio signature and inspect the Spectrogram X-Ray! AI clones often forget natural breath intakes, sound eerily silent between words, or combine robotic smoothness with panic & secrecy.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Spectrogram Clues: Jitter, Sibilance & >8 kHz Smearing',
        body: 'Human vocal cords naturally wobble (~0.6–1.0% F0 jitter) and preserve crisp "s/t" harmonics past 10 kHz. Fast phone-scam clones flatten pitch jitter and smear high frequencies above 8 kHz.',
      },
      builder: {
        badge: '⚡ Builder Lens · Neural Vocoder Phase Coherence & Mel-Spectrogram Forensics',
        body: 'HiFi-GAN and BigVGAN vocoders reconstruct phase from 80-bin mel spectrograms, frequently leaving micro-periodicity artifacts, unnaturally low pitch jitter, and narrowband high-frequency attenuation detectable via STFT.',
      },
    },
    safeword: {
      curious: {
        badge: '🌱 Everyday Lens · The #1 Defense Against AI Voice Scams Costs $0',
        body: 'Pick one silly, memorable phrase your whole family knows offline (like "Blue Pancake Compass"). If anyone calls sounding panicked asking for money, ask for the safe-word—an AI scammer will NEVER know it!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Out-of-Band Callback Beats Caller-ID Spoofing',
        body: 'Never trust incoming Caller ID or voice familiarity alone. Always hang up and dial the person’s saved contact number yourself—even a 98%-accurate voice clone fails out-of-band verification instantly.',
      },
      builder: {
        badge: '⚡ Builder Lens · Why Shared-Secret Out-of-Band Auth Beats Acoustic Detectors',
        body: 'As flow-matching voice synthesis closes the acoustic detection gap on noisy 8 kHz cellular channels, human cryptographic hygiene (offline shared secret + out-of-band callback) remains provably resilient.',
      },
    },
    timing: {
      curious: {
        badge: '🌱 Everyday Lens · Fast Talking Is Not the Same as Getting It Right',
        body: 'One voice assistant starts answering in a third of a second; another pauses half a second to double-check your instructions. Replay both blind and see which one actually saves you time!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Separating Time-to-First-Audio (TTFA) from Task Completion',
        body: 'Marketing demos spotlight sub-400 ms TTFA, but if a fast voice skips a constraint and forces a repair turn, total task time gets worse. Keep speed and accuracy on separate axes.',
      },
      builder: {
        badge: '⚡ Builder Lens · End-to-End Speech-to-Speech vs. Cascaded Tool-Verified Pipelines',
        body: 'Native audio-in/audio-out models minimize turn-end TTFA (~320 ms), while ASR + structured tool/constraint verification + streaming TTS trades ~500 ms upfront latency for deterministic multi-rule execution.',
      },
    },
  };

  const bucket = map[mode] || map.clone;
  return bucket[depth] || bucket.curious;
}
