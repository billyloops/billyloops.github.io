/**
 * GPU & Quantization Compute Lab — Deterministic Hardware Math Engine
 *
 * Pure ES module with zero DOM dependencies so it runs identically in browser canvas UI and Node tests.
 * Models:
 *  1. CPU (sequential 4-core) vs. GPU (massively parallel 64-tile Tensor Core) Matrix Multiplication Race
 *  2. Neural Weight Quantization (FP16 -> FP8 -> INT4 -> 1.58-bit Ternary) memory, levels, SNR & hardware fit
 *  3. KV-Cache + Model Weight GPU VRAM scaling across Context Length (2K..128K), Batch Size, and GQA toggle
 */

export const MODEL_PRESETS = [
  { id: '8b', label: '8B Laptop', paramsB: 8, layers: 32, kvHeadsMHA: 32, kvHeadsGQA: 8, headDim: 128 },
  { id: '70b', label: '70B Workstation', paramsB: 70, layers: 80, kvHeadsMHA: 64, kvHeadsGQA: 8, headDim: 128 },
  { id: '405b', label: '405B Frontier', paramsB: 405, layers: 126, kvHeadsMHA: 128, kvHeadsGQA: 8, headDim: 128 },
];

export const QUANT_FORMATS = [
  { id: 'fp16', label: 'FP16 (16-bit)', bits: 16, levels: 65536, qualityPct: 100, speedBoost: 1.0, note: 'Full half-precision baseline used during training & cloud inference.' },
  { id: 'fp8', label: 'FP8 / INT8 (8-bit)', bits: 8, levels: 256, qualityPct: 99.2, speedBoost: 1.75, note: 'Cuts VRAM in half with virtually zero perceptible accuracy loss.' },
  { id: 'int4', label: 'INT4 (4-bit)', bits: 4, levels: 16, qualityPct: 96.4, speedBoost: 2.9, note: 'Sweet spot for local laptops & phones—4× smaller weights with strong reasoning.' },
  { id: 'ternary', label: '1.58-bit Ternary', bits: 1.58, levels: 3, qualityPct: 86.5, speedBoost: 4.8, note: 'Ultra-extreme {-1, 0, +1} weights—tiny footprint & zero-multiply math, slight nuance drop.' },
];

export const DEPTH_EXPLAINS = {
  race: {
    curious: {
      badge: '🌱 Everyday Lens · Why AI Needs GPUs Instead of Regular CPUs',
      body: 'Think of a CPU like 4 brilliant race-car drivers solving math puzzles one after another, while a GPU is a stadium full of 10,000 tiny calculators doing the exact same multiply-add step at the exact same instant!',
    },
    power: {
      badge: '🛠️ Heavy User Lens · Parallel Matrix Tiling & Token Generation Speed',
      body: 'Every time an AI reads your prompt or generates a word, it multiplies giant grids of weights. GPUs smash through entire matrix tiles in parallel waves, delivering 10×–20× faster prompt prefill and tokens/sec.',
    },
    builder: {
      badge: '⚡ Builder Lens · Tensor Core Systolic Arrays & Arithmetic Intensity',
      body: 'General-purpose CPUs optimize single-thread branch latency with large caches; AI GPUs dedicate die area to dense FP16/FP8 systolic matrix units (GEMM tiles) and high-bandwidth HBM memory to maximize FLOP/s.',
    },
  },
  quant: {
    curious: {
      badge: '🌱 Everyday Lens · Shrinking Giant AI Brains to Fit on Your Phone or Laptop',
      body: 'Quantization is like rounding 3.14159265 to 3.1! By storing each AI weight with 4 bits instead of 16 bits, a huge model shrinks by 75%—often letting it run privately right on your laptop with almost the same smarts.',
    },
    power: {
      badge: '🛠️ Heavy User Lens · Why Q4_K_M / INT4 Is the Local AI Sweet Spot',
      body: 'Dropping from FP16 to INT8 saves 50% VRAM with ~99% fidelity; dropping to INT4 saves 75% VRAM (~96% fidelity) so an 8B model fits in ~4.8 GB and a 70B model squeezes onto dual 24 GB consumer GPUs.',
    },
    builder: {
      badge: '⚡ Builder Lens · Symmetric Block-Wise Quantization & Perplexity / SNR Trade-Offs',
      body: 'Mapping continuous FP16 weights W ∈ R to b-bit integer buckets introduces uniform rounding noise Δ = (W_max − W_min)/(2^b − 1). Group-wise scaling preserves outlier channels until ultra-low bitwidths (< 2-bit).',
    },
  },
  kvcache: {
    curious: {
      badge: '🌱 Everyday Lens · Why Super-Long Chats Run Out of AI Memory (VRAM)',
      body: 'To remember everything you pasted earlier without re-reading the whole chat from scratch, an AI keeps a live scratchpad called the KV-Cache. Longer chats and more simultaneous users fill up GPU memory fast!',
    },
    power: {
      badge: '🛠️ Heavy User Lens · Model Weights vs. KV-Cache OOM & How GQA Saves You',
      body: 'Even if a model’s weights fit easily on a 24 GB GPU, cranking context to 64K–128K tokens or high concurrency causes instant CUDA Out-Of-Memory unless the model uses Grouped-Query Attention (GQA) to shrink the cache.',
    },
    builder: {
      badge: '⚡ Builder Lens · KV-Cache Footprint: 2 · L · H_kv · D_h · S · B · sizeof(FP16)',
      body: 'Each cached token stores Key and Value tensors across all layers L. Grouped-Query Attention (GQA) shares K/V heads across query groups, reducing H_kv (e.g. 64 → 8) and slashing KV memory bandwidth by 4×–8×.',
    },
  },
};

export function getModelPreset(id) {
  return MODEL_PRESETS.find((m) => m.id === id) || MODEL_PRESETS[0];
}

export function getQuantFormat(id) {
  return QUANT_FORMATS.find((q) => q.id === id) || QUANT_FORMATS[0];
}

/**
 * Compute deterministic CPU vs GPU matrix-tile race metrics for a grid of `dim × dim` tiles.
 */
export function evaluateMatrixRace(dim = 12) {
  const d = [8, 12, 16].includes(Number(dim)) ? Number(dim) : 12;
  const totalTiles = d * d;
  const cpuParallel = 2;  // 2 tiles per step (4-core scalar/SIMD equivalent)
  const gpuParallel = 24; // 24 tiles per wave (Tensor Core array)

  const cpuSteps = Math.ceil(totalTiles / cpuParallel);
  const gpuSteps = Math.ceil(totalTiles / gpuParallel);
  const cpuMs = Number((cpuSteps * 1.85).toFixed(1));
  const gpuMs = Number((gpuSteps * 1.45).toFixed(1));
  const speedup = Number((cpuMs / gpuMs).toFixed(1));

  return {
    dim: d,
    totalTiles,
    cpuParallel,
    gpuParallel,
    cpuSteps,
    gpuSteps,
    cpuMs,
    gpuMs,
    speedup,
    cpuTflops: 1.4,
    gpuTflops: Number((1.4 * speedup * 4.2).toFixed(1)),
  };
}

/**
 * Evaluate model weight VRAM, memory savings, hardware fit verdict, and quantized curve samples.
 */
export function evaluateQuantization(modelId = '70b', quantId = 'int4') {
  const model = getModelPreset(modelId);
  const quant = getQuantFormat(quantId);

  // Raw weight memory in GB + ~12% runtime activation/overhead buffer
  const fp16Gb = Number((model.paramsB * 2 * 1.08).toFixed(1));
  const weightGb = Number((model.paramsB * (quant.bits / 8) * 1.12).toFixed(1));
  const savedPct = Math.max(0, Math.round((1 - weightGb / fp16Gb) * 100));

  let hardwareFit = '☁️ Needs 8× H100 Server Cluster';
  let fitTier = 'cluster';
  if (weightGb <= 6.5) {
    hardwareFit = '📱 Fits on Smartphone / Standard Laptop';
    fitTier = 'edge';
  } else if (weightGb <= 22) {
    hardwareFit = '💻 Fits on Single 24 GB Consumer GPU';
    fitTier = 'consumer';
  } else if (weightGb <= 74) {
    hardwareFit = '🖥️ Fits on Single 80 GB Data-Center GPU';
    fitTier = 'datacenter';
  }

  // Generate 41 sample points along a smooth Gaussian weight curve [-1..1] vs quantized steps
  const curveSamples = [];
  const steps = Math.min(quant.levels, 64);
  for (let i = 0; i <= 40; i++) {
    const x = -1 + (i / 40) * 2;
    const raw = Math.sin(x * Math.PI * 1.25) * Math.exp(-x * x * 0.45);
    const quantized =
      quant.id === 'fp16'
        ? raw
        : quant.id === 'ternary'
        ? raw > 0.28
          ? 0.75
          : raw < -0.28
          ? -0.75
          : 0
        : Math.round(raw * (steps / 2)) / (steps / 2);
    curveSamples.push({
      x: Number(x.toFixed(2)),
      raw: Number(raw.toFixed(3)),
      quantized: Number(quantized.toFixed(3)),
    });
  }

  return {
    model,
    quant,
    fp16Gb,
    weightGb,
    savedPct,
    qualityPct: quant.qualityPct,
    speedBoost: quant.speedBoost,
    hardwareFit,
    fitTier,
    curveSamples,
  };
}

/**
 * Evaluate GPU VRAM breakdown (INT4 model weights + FP16 KV-Cache) against a GPU VRAM capacity cap.
 */
export function evaluateKvCache({
  modelId = '8b',
  contextK = 32,
  batchSize = 4,
  useGqa = true,
  gpuVramGb = 24,
} = {}) {
  const model = getModelPreset(modelId);
  const ctxK = Math.max(2, Math.min(128, Number(contextK) || 32));
  const batch = Math.max(1, Math.min(16, Number(batchSize) || 1));
  const vramCap = Math.max(8, Number(gpuVramGb) || 24);

  // Assume INT4 weights for realistic consumer/workstation serving
  const weightsGb = Number((model.paramsB * 0.56).toFixed(2));
  const kvHeads = useGqa ? model.kvHeadsGQA : model.kvHeadsMHA;
  const tokens = ctxK * 1024;
  // KV bytes = 2 (K & V) * layers * kvHeads * headDim * tokens * batch * 2 bytes (FP16)
  const kvBytes = 2 * model.layers * kvHeads * model.headDim * tokens * batch * 2;
  const kvCacheGb = Number((kvBytes / (1024 ** 3)).toFixed(2));
  const totalGb = Number((weightsGb + kvCacheGb).toFixed(2));
  const utilizationPct = Math.round((totalGb / vramCap) * 100);
  const oom = totalGb > vramCap;

  // Compute exact GQA savings compared to standard Multi-Head Attention (MHA)
  const mhaRatio = Number((model.kvHeadsMHA / model.kvHeadsGQA).toFixed(1));

  return {
    model,
    contextK: ctxK,
    batchSize: batch,
    useGqa: Boolean(useGqa),
    gpuVramGb: vramCap,
    weightsGb,
    kvCacheGb,
    totalGb,
    utilizationPct,
    barPct: Math.min(100, utilizationPct),
    oom,
    mhaRatio,
  };
}

export function explainComputeByDepth(mode = 'race', depth = 'curious') {
  const bucket = DEPTH_EXPLAINS[mode] || DEPTH_EXPLAINS.race;
  return bucket[depth] || bucket.curious;
}
