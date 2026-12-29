/**
 * Fine-Tuning & LoRA Rank Studio — Deterministic W + B·A Matrix & Catastrophic Forgetting Engine
 *
 * Pure ES module with zero DOM dependencies so it runs identically in browser canvas UI and Node tests.
 * Models:
 *  1. Full Fine-Tuning vs. LoRA (W_0 + (alpha/r) * B·A) vs. QLoRA (4-bit Frozen Base + FP16 Adapter)
 *  2. Training Epochs vs. Domain Mastery & Catastrophic Forgetting Retention curves
 *  3. Hot-Swapping tiny 32 MB LoRA skill cartridges onto a single frozen base model
 */

export const LORA_RANKS = [2, 4, 8, 16, 32, 64];

export const BASE_MODELS = [
  { id: '8b', label: '8B Model (d=4096)', paramsB: 8, dim: 4096, adaptedLayers: 128 },
  { id: '70b', label: '70B Model (d=8192)', paramsB: 70, dim: 8192, adaptedLayers: 320 },
];

export const TUNING_METHODS = [
  { id: 'full', label: '🔥 Full Fine-Tuning (FP16)' },
  { id: 'lora', label: '🧊 LoRA (Frozen FP16 Base)' },
  { id: 'qlora', label: '⚡ QLoRA (Frozen 4-bit Base)' },
];

export const HOTSWAP_CARTRIDGES = [
  {
    id: 'base',
    icon: '🧠',
    name: 'Base Model Only (No Adapter)',
    sizeMb: 0,
    rank: 0,
    prompt: 'Analyze a sudden spike in customer checkout errors on Friday evening.',
    reply:
      'There could be several reasons checkout errors increase on Friday evening, such as higher traffic, payment gateway timeouts, or a recent website update. Consider checking your logs.',
    styleTag: 'Generic · Broad Knowledge',
  },
  {
    id: 'sql-lora',
    icon: '💻',
    name: 'SQL & SRE Incident LoRA',
    sizeMb: 34,
    rank: 16,
    prompt: 'Analyze a sudden spike in customer checkout errors on Friday evening.',
    reply:
      'SELECT status_code, COUNT(*) AS errs, percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms) FROM checkout_events WHERE ts >= NOW() - INTERVAL \'3 hours\' GROUP BY 1 ORDER BY 2 DESC; -- Check Stripe 502 retry queue & DB pool exhaustion.',
    styleTag: 'Precision SQL · Zero Fluff',
  },
  {
    id: 'med-lora',
    icon: '🏥',
    name: 'Clinical Triage LoRA',
    sizeMb: 34,
    rank: 16,
    prompt: 'Analyze a sudden spike in customer checkout errors on Friday evening.',
    reply:
      'TRIAGE CLASSIFICATION: Non-clinical operational incident (Out of Scope). Escalating to Site Reliability Engineering protocol; no patient-safety risk detected.',
    styleTag: 'Strict Domain Guardrails',
  },
  {
    id: 'story-lora',
    icon: '🎨',
    name: 'Noir Detective Story LoRA',
    sizeMb: 34,
    rank: 16,
    prompt: 'Analyze a sudden spike in customer checkout errors on Friday evening.',
    reply:
      'Rain hammered the server room glass at 7:14 PM. Every shopping cart in the district froze dead in its tracks—someone had pushed an unindexed migration before the weekend, and the payment gateway wasn’t talking.',
    styleTag: 'Stylistic Voice Transfer',
  },
];

export const DEPTH_EXPLAINS = {
  matrix: {
    curious: {
      badge: '🌱 Everyday Lens · Teaching an AI a New Job Without Rewriting Its Whole Brain',
      body: 'Full fine-tuning tries to re-edit every single one of an AI’s 8 billion connections—needing huge datacenter GPUs! LoRA freezes the giant base brain in ice and snaps on two tiny sticky-note matrices (B and A) that train 99% fewer numbers.',
    },
    power: {
      badge: '🛠️ Heavy User Lens · Why QLoRA Lets You Fine-Tune 8B–70B Models on 1 GPU',
      body: 'Switching from Full Fine-Tuning (~128 GB VRAM for 8B!) to QLoRA (4-bit frozen base + r=16 adapter) shrinks training memory to ~7.5 GB—and saves a tiny ~34 MB adapter file you can share or swap instantly.',
    },
    builder: {
      badge: '⚡ Builder Lens · Low-Rank Update ΔW = (α/r)·B·A Where B ∈ R^(d×r), A ∈ R^(r×d)',
      body: 'Since intrinsic task adaptation lives in a low-dimensional subspace, freezing W_0 and optimizing only 2·d·r adapter parameters per projection slashes optimizer state memory (AdamW 8–12 bytes/param) by >95%.',
    },
  },
  forgetting: {
    curious: {
      badge: '🌱 Everyday Lens · Why Over-Training Makes AI Forget Everything Else It Knew',
      body: 'If you force an AI to study only pirate stories for 12 rounds while editing its entire brain, it becomes a great pirate—but forgets how to do basic math! Freezing the base brain with LoRA stops that memory wipe.',
    },
    power: {
      badge: '🛠️ Heavy User Lens · Balancing Epochs, Overfitting & Catastrophic Forgetting',
      body: 'Drag Training Epochs past 6 under Full Fine-Tuning and watch General Knowledge collapse (Catastrophic Forgetting). Switching to LoRA preserves >91% general capability while reaching high domain mastery in 3–5 epochs.',
    },
    builder: {
      badge: '⚡ Builder Lens · Representation Drift vs. Low-Rank Regularization',
      body: 'Unconstrained full-parameter gradient updates shift pretrained singular directions globally. Constraining ΔW to rank r acts as an implicit structural regularizer that preserves general pretrained representations.',
    },
  },
  hotswap: {
    curious: {
      badge: '🌱 Everyday Lens · One AI Brain, Infinite Swappable Skill Cartridges!',
      body: 'Instead of storing 4 giant 16 GB copies of an AI model for coding, medicine, and writing, companies keep ONE frozen base model and snap in tiny 34 MB LoRA "game cartridges" in milliseconds!',
    },
    power: {
      badge: '🛠️ Heavy User Lens · Multi-Tenant Serving & Zero-Overhead Adapter Routing',
      body: 'Because LoRA adapters are only ~0.4% of base model size, one GPU can host dozens of specialized customer or persona adapters concurrently and route each request to its exact LoRA weights on the fly.',
    },
    builder: {
      badge: '⚡ Builder Lens · Batched S-LoRA / Punica Dynamic Adapter Fusion',
      body: 'At inference, h = W_0·x + (α/r)·B_i·(A_i·x) computes shared base projections once while gathering per-request low-rank adapters (A_i, B_i) dynamically with negligible latency overhead.',
    },
  },
};

export function getBaseModel(id) {
  return BASE_MODELS.find((m) => m.id === id) || BASE_MODELS[0];
}

export function getCartridge(id) {
  return HOTSWAP_CARTRIDGES.find((c) => c.id === id) || HOTSWAP_CARTRIDGES[0];
}

/**
 * Evaluate exact matrix parameter count, trainable %, training VRAM (GB), adapter size (MB), and hardware fit.
 */
export function evaluateLoraConfig({ modelId = '8b', method = 'qlora', rank = 16 } = {}) {
  const model = getBaseModel(modelId);
  const r = LORA_RANKS.includes(Number(rank)) ? Number(rank) : 16;
  const layerParamsFull = model.dim * model.dim;
  const totalParams = model.paramsB * 1e9;

  let trainableParams = totalParams;
  let trainablePct = 100;
  let trainingVramGb = 0;
  let adapterSizeMb = 0;

  if (method === 'full') {
    // FP16 weights (2B) + FP16 grads (2B) + FP32 AdamW master/m/v (12B) = ~16 bytes/param
    trainingVramGb = Number((model.paramsB * 16).toFixed(1));
    adapterSizeMb = Math.round(model.paramsB * 2000);
  } else {
    trainableParams = model.adaptedLayers * 2 * model.dim * r;
    trainablePct = Number(((trainableParams / totalParams) * 100).toFixed(3));
    adapterSizeMb = Math.max(2, Math.round((trainableParams * 2) / (1024 * 1024)));
    const baseGb = method === 'qlora' ? model.paramsB * 0.58 : model.paramsB * 2.08;
    const adapterOptGb = (trainableParams * 16) / (1024 ** 3);
    const activationGb = model.id === '70b' ? 6.5 : 2.2;
    trainingVramGb = Number((baseGb + adapterOptGb + activationGb).toFixed(1));
  }

  let hardwareFit = '☁️ Needs Multi-Node 8× H100 Cluster';
  let fitTier = 'cluster';
  if (trainingVramGb <= 12) {
    hardwareFit = '💻 Trains on Single 12–16 GB Consumer GPU!';
    fitTier = 'consumer';
  } else if (trainingVramGb <= 24) {
    hardwareFit = '🎮 Trains on Single 24 GB Consumer GPU!';
    fitTier = 'consumer';
  } else if (trainingVramGb <= 78) {
    hardwareFit = '🖥️ Trains on Single 80 GB Data-Center GPU';
    fitTier = 'datacenter';
  }

  return {
    model,
    method,
    rank: r,
    layerParamsFull,
    layerParamsLora: 2 * model.dim * r,
    trainableParams,
    trainablePct,
    trainingVramGb,
    adapterSizeMb,
    hardwareFit,
    fitTier,
  };
}

/**
 * Simulate Domain Mastery vs. General Knowledge Retention across epochs 1..12.
 */
export function simulateForgettingCurve({ method = 'full', epochs = 8, rank = 16 } = {}) {
  const ep = Math.max(1, Math.min(12, Math.round(Number(epochs) || 6)));
  const r = LORA_RANKS.includes(Number(rank)) ? Number(rank) : 16;
  const isFull = method === 'full';
  const points = [];

  for (let e = 1; e <= 12; e++) {
    const mastery = Math.min(98, Math.round(48 + (1 - Math.exp(-e * (isFull ? 0.55 : 0.44))) * (isFull ? 50 : 47 + Math.min(3, r / 20))));
    const retention = isFull
      ? Math.max(24, Math.round(98 - Math.pow(e, 1.48) * 2.1))
      : Math.max(86, Math.round(99 - e * (0.45 + r * 0.008)));
    points.push({ epoch: e, mastery, retention });
  }

  const current = points[ep - 1];
  const catastrophic = current.retention < 65;

  return {
    method,
    epochs: ep,
    rank: r,
    points,
    currentMastery: current.mastery,
    currentRetention: current.retention,
    catastrophic,
  };
}

export function explainLoraByDepth(mode = 'matrix', depth = 'curious') {
  const bucket = DEPTH_EXPLAINS[mode] || DEPTH_EXPLAINS.matrix;
  return bucket[depth] || bucket.curious;
}
