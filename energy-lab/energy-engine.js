/**
 * AI Economics & Token Energy Lab — Pure Deterministic Engine (`energy-lab/energy-engine.js`)
 *
 * Zero DOM dependencies so every prompt energy/water comparison, Cloud API vs. Local GPU breakeven,
 * Jevons Paradox elasticity curve, and Dual-Depth lens runs identically in browser and Node tests.
 */

export const AI_WORKLOADS = [
  {
    id: 'flash-text',
    icon: '⚡',
    title: 'Flash Text Prompt',
    subtitle: '~600 input + 300 output tokens',
    whPerRun: 0.3, // ~0.3 Wh (modern efficient LLM inference)
    waterMlPerRun: 0.45, // ~0.45 mL indirect cooling water
    co2gPerRun: 0.12,
    costCentsPerRun: 0.04,
    cachedDiscount: 0.55,
  },
  {
    id: 'deep-reasoning',
    icon: '🧠',
    title: 'Deep Reasoning (System-2)',
    subtitle: '~4,000 thinking + answer tokens',
    whPerRun: 2.8,
    waterMlPerRun: 4.2,
    co2gPerRun: 1.1,
    costCentsPerRun: 1.6,
    cachedDiscount: 0.45,
  },
  {
    id: 'hd-image',
    icon: '🎨',
    title: 'HD Diffusion Image',
    subtitle: '1024×1024 · 28 denoising steps',
    whPerRun: 3.4,
    waterMlPerRun: 5.1,
    co2gPerRun: 1.35,
    costCentsPerRun: 3.0,
    cachedDiscount: 0.15,
  },
  {
    id: 'video-clip',
    icon: '🎬',
    title: '5-Sec AI Video Clip',
    subtitle: '720p · 24fps diffusion transformer',
    whPerRun: 48.0,
    waterMlPerRun: 72.0,
    co2gPerRun: 19.2,
    costCentsPerRun: 35.0,
    cachedDiscount: 0.1,
  },
];

export const EVERYDAY_BENCHMARKS = [
  { id: 'google-search', label: '1 Web Search', wh: 0.3 },
  { id: 'phone-charge', label: '1 Full Smartphone Charge', wh: 15.0 },
  { id: 'microwave-min', label: '1 Minute of Microwave', wh: 20.0 },
  { id: 'netflix-hour', label: '1 Hour Streaming 4K Video', wh: 75.0 },
  { id: 'gaming-pc-hour', label: '1 Hour Gaming PC', wh: 350.0 },
];

export function getWorkload(id) {
  return AI_WORKLOADS.find((w) => w.id === id) || AI_WORKLOADS[0];
}

/**
 * Evaluate daily & monthly energy, cooling water, CO2e, and API cost for a selected AI workload.
 */
export function evaluatePromptFootprint({
  workloadId = 'flash-text',
  dailyRuns = 25,
  promptCaching = true,
} = {}) {
  const w = getWorkload(workloadId);
  const runs = Math.max(1, Math.min(200, Number(dailyRuns) || 25));

  const dailyWh = Number((w.whPerRun * runs).toFixed(2));
  const monthlyKwh = Number(((dailyWh * 30) / 1000).toFixed(3));
  const dailyWaterMl = Number((w.waterMlPerRun * runs).toFixed(1));
  const dailyCo2g = Number((w.co2gPerRun * runs).toFixed(1));

  const discountMult = promptCaching ? 1 - w.cachedDiscount : 1;
  const monthlyApiUsd = Number((((w.costCentsPerRun * runs * 30) / 100) * discountMult).toFixed(2));

  // Everyday equivalences so numbers feel real instead of abstract
  const phoneChargesEq = Number((dailyWh / 15.0).toFixed(2));
  const netflixMinsEq = Number(((dailyWh / 75.0) * 60).toFixed(1));
  const teaspoonsWaterEq = Number((dailyWaterMl / 5.0).toFixed(1));

  const scaleTier =
    dailyWh < 15
      ? { label: '🌱 Light (< 1 Phone Charge / Day)', cls: 'is-good' }
      : dailyWh < 120
      ? { label: '⚡ Moderate (~1 hr Streaming / Day)', cls: '' }
      : { label: '🔥 Heavy Media Compute (Video / High-Volume)', cls: 'is-warn' };

  return {
    workload: w,
    dailyRuns: runs,
    promptCaching: Boolean(promptCaching),
    dailyWh,
    monthlyKwh,
    dailyWaterMl,
    dailyCo2g,
    monthlyApiUsd,
    phoneChargesEq,
    netflixMinsEq,
    teaspoonsWaterEq,
    scaleTier,
  };
}

export const HARDWARE_RIGS = [
  { id: 'mac-mini', name: 'Mac Mini M4 Pro (64 GB)', upfrontUsd: 1999, avgWatts: 65, maxMtokMo: 120 },
  { id: 'rtx-5090', name: 'RTX 5090 Workstation (32 GB)', upfrontUsd: 3600, avgWatts: 420, maxMtokMo: 320 },
  { id: 'dual-gpu', name: 'Dual-GPU Studio Server (160 GB)', upfrontUsd: 8800, avgWatts: 780, maxMtokMo: 700 },
];

export const API_TIERS = [
  { id: 'flash', name: 'Frontier Flash API ($0.50 / 1M blended)', usdPerMtok: 0.5 },
  { id: 'pro', name: 'Frontier Pro API ($4.00 / 1M blended)', usdPerMtok: 4.0 },
  { id: 'reasoning', name: 'Frontier Reasoning API ($12.00 / 1M blended)', usdPerMtok: 12.0 },
];

/**
 * Compute 24-month cumulative Cloud API vs. Local GPU total cost of ownership & exact breakeven month.
 */
export function evaluateBuyVsApi({
  rigId = 'mac-mini',
  apiTierId = 'pro',
  monthlyMtok = 40,
  kwhRateUsd = 0.16,
} = {}) {
  const rig = HARDWARE_RIGS.find((r) => r.id === rigId) || HARDWARE_RIGS[0];
  const tier = API_TIERS.find((t) => t.id === apiTierId) || API_TIERS[1];
  const mtok = Math.max(5, Math.min(500, Number(monthlyMtok) || 40));
  const rate = Math.max(0.06, Math.min(0.45, Number(kwhRateUsd) || 0.16));

  const apiMonthlyUsd = Number((mtok * tier.usdPerMtok).toFixed(2));
  // Local electricity assumes active inference duty cycle proportional to volume + idle base
  const activeHoursPerMonth = Math.min(720, 40 + (mtok / rig.maxMtokMo) * 320);
  const localPowerMonthlyUsd = Number((((rig.avgWatts * activeHoursPerMonth) / 1000) * rate).toFixed(2));

  const series = [];
  let breakevenMonth = null;
  for (let m = 0; m <= 24; m++) {
    const apiCum = Math.round(apiMonthlyUsd * m);
    const localCum = Math.round(rig.upfrontUsd + localPowerMonthlyUsd * m);
    if (breakevenMonth === null && m > 0 && localCum <= apiCum) {
      breakevenMonth = m;
    }
    series.push({ month: m, apiCum, localCum });
  }

  const final24Api = series[24].apiCum;
  const final24Local = series[24].localCum;
  const winner = final24Local < final24Api ? 'local' : 'api';
  const savings24Usd = Math.abs(final24Api - final24Local);

  return {
    rig,
    tier,
    monthlyMtok: mtok,
    kwhRateUsd: Number(rate.toFixed(2)),
    apiMonthlyUsd,
    localPowerMonthlyUsd,
    breakevenMonth,
    final24Api,
    final24Local,
    winner,
    savings24Usd,
    series,
  };
}

export const COST_HISTORY = [
  { year: '2023 Q1', usdPerMtok: 30.0, label: 'Early GPT-4 Class' },
  { year: '2024 Q1', usdPerMtok: 10.0, label: 'Turbo & Claude 3 Era' },
  { year: '2024 Q4', usdPerMtok: 2.5, label: 'Mini / Flash Breakthrough' },
  { year: '2025 Q3', usdPerMtok: 0.6, label: 'Sparse MoE & FP8 Serving' },
  { year: '2026 Q4', usdPerMtok: 0.18, label: 'Next-Gen Speculative + Quantized' },
];

/**
 * Model Jevons Paradox: when cost per token drops by `efficiencyGainX`, demand expands with elasticity `e` (> 1 = Jevons!).
 */
export function evaluateJevonsParadox({ efficiencyGainX = 10, demandElasticity = 1.35 } = {}) {
  const gain = Math.max(1, Math.min(100, Number(efficiencyGainX) || 10));
  const elasticity = Math.max(0.4, Math.min(2.0, Number(demandElasticity) || 1.35));

  const unitCostPct = Number((100 / gain).toFixed(1));
  const tokenDemandMultiplier = Number(Math.pow(gain, elasticity).toFixed(1));
  // Total energy = (1 / gain) * tokenDemandMultiplier = gain^(elasticity - 1)
  const totalEnergyMultiplier = Number((tokenDemandMultiplier / gain).toFixed(2));
  const jevonsTriggered = totalEnergyMultiplier > 1.05;

  const narrative = jevonsTriggered
    ? `Jevons Paradox Active! Even though each token uses ${(100 - unitCostPct).toFixed(0)}% less energy, people run ${tokenDemandMultiplier}× more autonomous agent loops—pushing total cluster energy to ${totalEnergyMultiplier}× baseline!`
    : `Efficiency Dividend! Demand grew modestly (${tokenDemandMultiplier}×), so cheaper hardware lets total data-center energy drop to ${totalEnergyMultiplier}× baseline.`;

  return {
    efficiencyGainX: gain,
    demandElasticity: Number(elasticity.toFixed(2)),
    unitCostPct,
    tokenDemandMultiplier,
    totalEnergyMultiplier,
    jevonsTriggered,
    narrative,
  };
}

export function explainEnergyByDepth(mode = 'footprint', depth = 'curious') {
  const map = {
    footprint: {
      curious: {
        badge: '🌱 Everyday Lens · Putting AI Energy Into Real-World Scale',
        body: 'One normal text prompt uses roughly 0.3 Wh—about the same electricity as 1 second of a microwave or 1/50th of charging your phone! Heavy AI video generation is ~160× bigger than a text chat.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Text vs. Reasoning vs. Video & Prompt Caching',
        body: 'Switch between Flash Text, Deep Reasoning, and 5-Sec Video above to see the massive spread in Wh and API cost. Turning on Prompt Caching slashes repeated context bills by up to 55%!',
      },
      builder: {
        badge: '⚡ Builder Lens · Joules/Token, PUE Cooling Water & KV-Cache Reuse',
        body: 'Modern FP8/INT4 MoE serving drives text inference under ~1 J/token (~0.3 Wh/query including ~1.15 PUE). Long chain-of-thought rollouts and video diffusion transformers dominate total cluster Watt-hours.',
      },
    },
    breakeven: {
      curious: {
        badge: '🌱 Everyday Lens · Should You Pay Per Prompt or Buy a Home AI Computer?',
        body: 'For everyday users running 20–50 prompts a day, cloud APIs cost pennies per month—way cheaper than buying a $3,600 GPU! Local hardware pays off when you run massive workloads nonstop or need 100% offline privacy.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Finding the Exact Month Local Hardware Pays for Itself',
        body: 'Slide Monthly Token Volume past 50M tokens/month on Pro or Reasoning tiers to watch the Local GPU line cross under Cloud API inside 12 months—saving thousands over 2 years!',
      },
      builder: {
        badge: '⚡ Builder Lens · CapEx + Local kWh OpEx vs. Blended Token Pricing',
        body: 'Breakeven depends on utilization factor, quantization headroom (VRAM capacity), and marginal $/Mtok. Low-volume bursty traffic strongly favors serverless APIs; sustained high-throughput batch pipelines favor owned GPUs.',
      },
    },
    jevons: {
      curious: {
        badge: '🌱 Everyday Lens · Why Making AI 10× Cheaper Makes Us Use It 25× More!',
        body: 'In 1865, economist William Jevons noticed that efficient steam engines actually burned MORE coal overall because factories suddenly put engines everywhere. The exact same thing is happening with ultra-cheap AI tokens!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · From Single Chats to 100-Step Autonomous Agents',
        body: 'When frontier intelligence dropped >100× in price from 2023 to 2026, developers stopped sending 1 prompt and started running background coding agents, deep research trees, and daily video reels.',
      },
      builder: {
        badge: '⚡ Builder Lens · Price Elasticity e > 1 & Total Compute Scaling E_total ∝ G^(e-1)',
        body: 'When price elasticity of demand e exceeds 1.0, a G× gain in tokens-per-joule multiplies total token demand by G^e, driving net energy consumption up by G^(e-1) unless clean baseload power scales alongside.',
      },
    },
  };
  const bucket = map[mode] || map.footprint;
  return bucket[depth] || bucket.curious;
}
