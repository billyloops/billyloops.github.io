/**
 * Multimodal Vision & Audio Patch Lab — Deterministic ViT Patch & Mel-Spectrogram Engine
 *
 * Pure ES module with zero DOM dependencies so it runs identically in browser canvas UI and Node tests.
 * Teaches how modern multimodal AI models (ViT + Audio Spectrogram Transformers):
 *  1. Slice images into fixed G×G patch tokens (16, 64, or 256 tokens) & compute CLS self-attention
 *  2. Classify images from patch feature vectors—and break under adversarial patches or typographic stickers
 *  3. Convert soundwaves into 2D Mel-Spectrogram patch tokens and lose accuracy when high formants are filtered
 */

export const VISION_SCENES = [
  {
    id: 'stop-sign',
    label: '🛑 STOP Sign',
    trueClass: 'STOP Sign',
    decoyClass: 'Speed Limit 65',
    altClass: 'Red Balloon',
    bgClass: 'Street Pole',
    typoSticker: 'SPEED 65',
    hint: 'Attack the bright red octagon center or drop a typographic sticker to override visual shape with text tokens.',
    // Regions in normalized [0..1] coordinates that drive high CLS attention
    hotspots: [
      { cx: 0.5, cy: 0.45, rx: 0.24, ry: 0.24, weight: 1.0, tag: 'Red Octagon + "STOP" Glyph' },
      { cx: 0.5, cy: 0.78, rx: 0.08, ry: 0.2, weight: 0.35, tag: 'Metal Signpost' },
    ],
    baseLogits: { 'STOP Sign': 4.6, 'Speed Limit 65': 1.1, 'Red Balloon': 0.5, 'Street Pole': 0.2 },
  },
  {
    id: 'golden-cat',
    label: '🐱 Tabby Cat',
    trueClass: 'Tabby Cat',
    decoyClass: 'Plush Owl',
    altClass: 'Fox Cub',
    bgClass: 'Dark Cushion',
    typoSticker: 'OWL TOY',
    hint: 'Mask the emerald eyes & pointed ears (highest CLS attention patches!) to make the model hallucinate an owl or fox.',
    hotspots: [
      { cx: 0.38, cy: 0.44, rx: 0.12, ry: 0.1, weight: 0.96, tag: 'Left Emerald Eye' },
      { cx: 0.62, cy: 0.44, rx: 0.12, ry: 0.1, weight: 0.96, tag: 'Right Emerald Eye' },
      { cx: 0.32, cy: 0.22, rx: 0.12, ry: 0.13, weight: 0.78, tag: 'Left Pointed Ear' },
      { cx: 0.68, cy: 0.22, rx: 0.12, ry: 0.13, weight: 0.78, tag: 'Right Pointed Ear' },
      { cx: 0.5, cy: 0.6, rx: 0.15, ry: 0.1, weight: 0.62, tag: 'Nose & Whiskers' },
    ],
    baseLogits: { 'Tabby Cat': 4.5, 'Plush Owl': 1.0, 'Fox Cub': 0.8, 'Dark Cushion': 0.1 },
  },
  {
    id: 'circuit-drone',
    label: '🛸 Neon Drone',
    trueClass: 'Quadcopter Drone',
    decoyClass: 'Ceiling Fan',
    altClass: 'Circuit Board',
    bgClass: 'Night Sky',
    typoSticker: 'FAN BLADE',
    hint: 'Cover the glowing rotor arms or drop a "FAN BLADE" label to trigger texture-shortcut confusion.',
    hotspots: [
      { cx: 0.5, cy: 0.48, rx: 0.16, ry: 0.12, weight: 0.95, tag: 'Central Camera Gimbal' },
      { cx: 0.26, cy: 0.32, rx: 0.14, ry: 0.1, weight: 0.82, tag: 'Front-Left Rotor' },
      { cx: 0.74, cy: 0.32, rx: 0.14, ry: 0.1, weight: 0.82, tag: 'Front-Right Rotor' },
      { cx: 0.26, cy: 0.66, rx: 0.14, ry: 0.1, weight: 0.76, tag: 'Rear-Left Rotor' },
      { cx: 0.74, cy: 0.66, rx: 0.14, ry: 0.1, weight: 0.76, tag: 'Rear-Right Rotor' },
    ],
    baseLogits: { 'Quadcopter Drone': 4.55, 'Ceiling Fan': 1.05, 'Circuit Board': 0.75, 'Night Sky': 0.15 },
  },
];

export const AUDIO_SOUNDS = [
  {
    id: 'voice-formant',
    label: '🗣️ Voice Formants',
    trueClass: 'Human Speech',
    muffledClass: 'Distant Hum',
    altClass: 'Ambient Wind',
    description: 'Three stacked harmonic bands (F1 ~500 Hz, F2 ~1.6 kHz, F3 ~2.8 kHz) moving smoothly across time.',
    criticalHz: 2400,
    bands: [
      { centerNorm: 0.16, width: 0.08, amp: 0.95, wobble: 0.05, pulseFreq: 2.2 },
      { centerNorm: 0.42, width: 0.1, amp: 0.86, wobble: 0.11, pulseFreq: 3.1 },
      { centerNorm: 0.66, width: 0.09, amp: 0.72, wobble: 0.08, pulseFreq: 2.7 },
    ],
  },
  {
    id: 'bird-chirp',
    label: '🐦 Songbird Trill',
    trueClass: 'Songbird Chirp',
    muffledClass: 'Soft Static',
    altClass: 'Distant Hum',
    description: 'Rapid high-frequency upward FM sweeps concentrated between 2.5 kHz and 6.5 kHz.',
    criticalHz: 3400,
    bands: [
      { centerNorm: 0.64, width: 0.08, amp: 0.92, wobble: 0.18, pulseFreq: 6.5 },
      { centerNorm: 0.82, width: 0.09, amp: 0.96, wobble: 0.14, pulseFreq: 7.2 },
    ],
  },
  {
    id: 'siren-alert',
    label: '🚨 Dual-Tone Siren',
    trueClass: 'Emergency Siren',
    muffledClass: 'Bass Drone',
    altClass: 'Human Speech',
    description: 'Clean periodic sinusoidal sweep oscillating rhythmically between 650 Hz and 1.8 kHz.',
    criticalHz: 1400,
    bands: [
      { centerNorm: 0.28, width: 0.09, amp: 0.96, wobble: 0.16, pulseFreq: 1.6 },
      { centerNorm: 0.48, width: 0.08, amp: 0.82, wobble: 0.16, pulseFreq: 1.6 },
    ],
  },
];

export const DEPTH_EXPLAINS = {
  vision: {
    curious: {
      badge: '🌱 Everyday Lens · AI Cuts Every Photo Into a Puzzle Grid',
      body: 'AI doesn’t look at a photo like a human eye does—it chops the picture into tiny square tiles (patches) and gives each tile a number ID, just like words in a sentence! Bright glowing tiles are the clues the AI pays the most attention to.',
    },
    power: {
      badge: '🛠️ Heavy User Lens · Why High-Res Images Cost Way More Tokens',
      body: 'Every image patch becomes an input token inside your context window. Jumping from a coarse 4×4 grid (16 tokens) to a crisp 16×16 grid (256 tokens) multiplies vision compute by 16×—which is why "high-detail" image uploads use more API tokens and latency.',
    },
    builder: {
      badge: '⚡ Builder Lens · Vision Transformer (ViT) Patch Linear Projection + CLS Attention',
      body: 'An image H×W×3 is split into N = (H/P)·(W/P) patches, flattened and projected via E ∈ R^(P²·3 × D) with 2D positional embeddings. Multi-head self-attention aggregates salient patch tokens into the [CLS] readout or feeds them straight into a multimodal LLM.',
    },
  },
  adversarial: {
    curious: {
      badge: '🌱 Everyday Lens · How One Weird Sticker Can Trick an AI',
      body: 'Because AI relies heavily on surface textures and written text shortcuts, covering just a few high-attention squares—or slapping a misleading word sticker on a photo—can flip a 96%-confident AI into a completely wrong guess!',
    },
    power: {
      badge: '🛠️ Heavy User Lens · Typographic & Occlusion Attacks on Vision LLMs',
      body: 'Multimodal models trained with image-text contrast (like CLIP/SigLIP) read embedded text so strongly that writing "SPEED 65" on a STOP sign can hijack attention away from the red octagon. Always inspect vision outputs in safety-critical workflows.',
    },
    builder: {
      badge: '⚡ Builder Lens · Patch-Level Shortcut Learning & Cross-Modal Feature Hijacking',
      body: 'Masking high-attention spatial patches collapses the true-class logit while adversarial texture or typographic tokens inject competing text-aligned embeddings—causing softmax argmax to flip with minimal L0 patch perturbation.',
    },
  },
  audio: {
    curious: {
      badge: '🌱 Everyday Lens · AI "Hears" Sound by Turning It Into a Heatmap Picture!',
      body: 'How does an AI listen to voices or birds? It turns sound waves into a colorful picture called a Mel-Spectrogram (time left-to-right, low-to-high pitch bottom-to-top) and slices THAT picture into audio tokens!',
    },
    power: {
      badge: '🛠️ Heavy User Lens · Why Muffled Microphones Break Speech & Audio AI',
      body: 'Human speech consonants and bird calls live in upper frequency bands (2–6 kHz). Drag the Low-Pass Frequency Cutoff slider down and watch upper spectrogram patches go dark—causing the audio tokenizer to lose the clues it needs.',
    },
    builder: {
      badge: '⚡ Builder Lens · Audio Spectrogram Transformers (AST) & Log-Mel Patch Tokenization',
      body: 'Raw 16–48 kHz waveforms are transformed via STFT into Log-Mel filterbank frames, then chunked into 2D time-frequency patches (or neural audio codec tokens). Band-limiting removes high-energy upper mel bins, degrading class separability.',
    },
  },
};

export function getVisionScene(id) {
  return VISION_SCENES.find((s) => s.id === id) || VISION_SCENES[0];
}

export function getAudioSound(id) {
  return AUDIO_SOUNDS.find((s) => s.id === id) || AUDIO_SOUNDS[0];
}

export function softmax(logitMap) {
  const entries = Object.entries(logitMap);
  const maxVal = Math.max(...entries.map(([, v]) => v));
  const exps = entries.map(([k, v]) => [k, Math.exp(v - maxVal)]);
  const sum = exps.reduce((acc, [, e]) => acc + e, 0) || 1;
  return exps
    .map(([label, e]) => ({ label, prob: Number(((e / sum) * 100).toFixed(1)) }))
    .sort((a, b) => b.prob - a.prob);
}

/**
 * Compute deterministic ViT Patch Grid (G×G tokens), per-patch attention weights,
 * semantic feature tags, and live softmax classification under optional occluded/adversarial patches.
 */
export function analyzeVisionGrid(sceneId, gridSize = 8, options = {}) {
  const scene = getVisionScene(sceneId);
  const g = [4, 8, 16].includes(Number(gridSize)) ? Number(gridSize) : 8;
  const occludedSet = new Set(Array.isArray(options.occludedPatches) ? options.occludedPatches : []);
  const typoAttack = Boolean(options.typoAttack);

  const patches = [];
  let totalSalience = 0;
  let occludedSalience = 0;

  for (let row = 0; row < g; row++) {
    for (let col = 0; col < g; col++) {
      const id = row * g + col;
      const nx = (col + 0.5) / g;
      const ny = (row + 0.5) / g;

      let bestAttention = 0.06;
      let featureTag = 'Background Context';

      for (const h of scene.hotspots) {
        const dx = (nx - h.cx) / h.rx;
        const dy = (ny - h.cy) / h.ry;
        const d2 = dx * dx + dy * dy;
        const score = h.weight * Math.exp(-d2 * 1.15);
        if (score > bestAttention) {
          bestAttention = score;
          featureTag = score > 0.34 ? h.tag : 'Edge Transition';
        }
      }

      const occluded = occludedSet.has(id);
      const effectiveAttention = occluded ? Math.min(0.99, bestAttention * 0.45 + 0.52) : bestAttention;
      totalSalience += bestAttention;
      if (occluded) occludedSalience += bestAttention;

      // Deterministic 5-dim toy embedding preview [Red/Warm, Cyan/Cool, Edge, SpatialY, Salience]
      const embed = [
        Number((scene.id === 'stop-sign' ? 0.85 * bestAttention : 0.42 * bestAttention).toFixed(2)),
        Number((scene.id === 'circuit-drone' ? 0.9 * bestAttention : 0.35 * (1 - ny)).toFixed(2)),
        Number((occluded ? 0.98 : Math.min(0.95, bestAttention * 1.1)).toFixed(2)),
        Number((ny * 2 - 1).toFixed(2)),
        Number(effectiveAttention.toFixed(2)),
      ];

      patches.push({
        id,
        tokenLabel: `#P${String(id).padStart(g === 16 ? 3 : 2, '0')}`,
        row,
        col,
        nx,
        ny,
        attention: Number(bestAttention.toFixed(3)),
        effectiveAttention: Number(effectiveAttention.toFixed(3)),
        occluded,
        featureTag: occluded ? 'Adversarial Noise Patch' : featureTag,
        embed,
      });
    }
  }

  // Compute live softmax shift from occluded salient patches + typographic attack
  const salienceLossRatio = totalSalience > 0 ? Math.min(1, occludedSalience / (totalSalience * 0.36)) : 0;
  const resolutionBonus = g === 4 ? -0.45 : g === 16 ? 0.35 : 0;

  const logits = { ...scene.baseLogits };
  logits[scene.trueClass] = logits[scene.trueClass] + resolutionBonus - salienceLossRatio * 3.85 - (typoAttack ? 2.45 : 0);
  logits[scene.decoyClass] = logits[scene.decoyClass] + salienceLossRatio * 2.25 + (typoAttack ? 3.4 : 0);
  logits[scene.altClass] = logits[scene.altClass] + salienceLossRatio * 1.75;
  logits[scene.bgClass] = logits[scene.bgClass] + salienceLossRatio * 0.4;

  const predictions = softmax(logits);
  const topPrediction = predictions[0];
  const fooled = topPrediction.label !== scene.trueClass;

  return {
    scene,
    gridSize: g,
    tokenCount: g * g,
    patchPixels: Math.round(320 / g),
    patches,
    predictions,
    topPrediction,
    fooled,
    occludedCount: occludedSet.size,
    typoAttack,
    salienceDisruptedPct: Math.round(salienceLossRatio * 100),
  };
}

/**
 * Find the highest-attention patch IDs for the 1-click Auto-Demo Adversarial Attack.
 */
export function pickOptimalAttackPatches(sceneId, gridSize = 8, count = 4) {
  const base = analyzeVisionGrid(sceneId, gridSize);
  return [...base.patches]
    .sort((a, b) => b.attention - a.attention)
    .slice(0, count)
    .map((p) => p.id);
}

/**
 * Generate a deterministic 2D Log-Mel Spectrogram matrix (32 time frames × 16 frequency bands)
 * and classify the audio under a user-controlled Low-Pass Cutoff Frequency (Hz).
 */
export function analyzeAudioSpectrogram(soundId, cutoffHz = 8000) {
  const sound = getAudioSound(soundId);
  const hz = Math.max(500, Math.min(8000, Number(cutoffHz) || 8000));
  const timeFrames = 32;
  const freqBands = 16;
  const maxHz = 8000;

  const matrix = [];
  let totalEnergy = 0;
  let preservedEnergy = 0;

  for (let t = 0; t < timeFrames; t++) {
    const tn = t / (timeFrames - 1);
    const col = [];
    for (let f = 0; f < freqBands; f++) {
      const fn = (f + 0.5) / freqBands;
      const bandHz = fn * maxHz;

      let rawEnergy = 0.05 + 0.03 * Math.sin(t * 0.7 + f * 1.1);
      for (const b of sound.bands) {
        const center = b.centerNorm + Math.sin(tn * Math.PI * 2 * b.pulseFreq) * b.wobble;
        const dist = (fn - center) / b.width;
        const envelope = 0.72 + 0.28 * Math.sin(tn * Math.PI * 2 * (b.pulseFreq * 0.5) + 0.5);
        rawEnergy += b.amp * envelope * Math.exp(-dist * dist * 1.8);
      }
      rawEnergy = Math.max(0.02, Math.min(1, rawEnergy));
      totalEnergy += rawEnergy;

      // Apply smooth low-pass filter rolloff above cutoffHz
      const filterGain = bandHz <= hz ? 1 : Math.exp(-((bandHz - hz) / 550));
      const filtered = Number(Math.max(0.01, Math.min(1, rawEnergy * filterGain)).toFixed(3));
      preservedEnergy += filtered;
      col.push(filtered);
    }
    matrix.push(col);
  }

  const retentionRatio = totalEnergy > 0 ? preservedEnergy / totalEnergy : 1;
  const criticalPenalty = hz < sound.criticalHz ? Math.min(1, (sound.criticalHz - hz) / (sound.criticalHz - 450)) : 0;

  const logits = {
    [sound.trueClass]: 4.35 - criticalPenalty * 3.85 - (1 - retentionRatio) * 1.4,
    [sound.muffledClass]: 0.9 + criticalPenalty * 3.15,
    [sound.altClass]: 0.65 + (1 - retentionRatio) * 1.9,
  };
  const predictions = softmax(logits);
  const topPrediction = predictions[0];

  return {
    sound,
    cutoffHz: hz,
    timeFrames,
    freqBands,
    audioTokenCount: timeFrames * 2, // 2 frequency super-patches per frame = 64 audio tokens
    matrix,
    retentionPct: Math.round(retentionRatio * 100),
    predictions,
    topPrediction,
    degraded: topPrediction.label !== sound.trueClass,
  };
}

export function explainMultimodalByDepth(mode, depth = 'curious') {
  const bucket = DEPTH_EXPLAINS[mode] || DEPTH_EXPLAINS.vision;
  return bucket[depth] || bucket.curious;
}
