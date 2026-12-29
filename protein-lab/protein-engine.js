/**
 * AI Protein & Drug Discovery Fold Lab — Pure Deterministic Bio-AI Engine (`protein-lab/protein-engine.js`)
 *
 * Zero DOM dependencies so every amino-acid folding coordinate, pLDDT confidence score,
 * MSA co-evolution boost, point-mutation misfold, lock-and-key ligand docking affinity (ΔG),
 * and Dual-Depth lens runs identically in browser UI and Node tests.
 */

export const PROTEINS = [
  {
    id: 'insulin',
    num: '01',
    name: 'Human Insulin Hormone',
    sequence: 'GIVEQCCTSICSLYQLENYCN·FVNQHLCGSHLVEALYLVCGERGFFYTPKT',
    motif: 'helix',
    summary: 'Compact alpha-helix hormone that unlocks blood-sugar transport across human cells.',
    targetDock: { steric: 68, charge: 42, hydro: 74 },
  },
  {
    id: 'gfp-barrel',
    num: '02',
    name: 'Glowing GFP Beta-Barrel',
    sequence: 'MSKGEELFTGVVPILVELDGDVNGHKFSVSGEGEGDATYGKLTLKFICTTGK',
    motif: 'barrel',
    summary: 'Jellyfish beta-barrel cage protecting a glowing green chromophore core used across biology.',
    targetDock: { steric: 54, charge: 65, hydro: 58 },
  },
  {
    id: 'crispr-pocket',
    num: '03',
    name: 'CRISPR Enzyme Pocket',
    sequence: 'MDKKYSIGLDIGTNSVGWAVITDEYKVPSKKFKVLGNTDRHSIKKNLIGALL',
    motif: 'pocket',
    summary: 'Precision molecular scissors fold with a positively charged groove for guiding RNA.',
    targetDock: { steric: 78, charge: 80, hydro: 46 },
  },
];

export function getProtein(id) {
  return PROTEINS.find((p) => p.id === id) || PROTEINS[0];
}

/**
 * Evaluate folding progress, pLDDT confidence (0..100), free energy, and 2.5D ribbon points.
 */
export function evaluateProteinFold({
  proteinId = 'insulin',
  foldPct = 100,
  msaDepth = 250,
  mutated = false,
} = {}) {
  const protein = getProtein(proteinId);
  const fold = Math.max(0, Math.min(100, Number(foldPct) ?? 100));
  const msa = Math.max(1, Math.min(500, Number(msaDepth) || 250));
  const hasMutation = Boolean(mutated);

  const msaFactor = Math.min(1, Math.log10(msa + 1) / Math.log10(501));
  const foldFrac = fold / 100;

  // AlphaFold pLDDT confidence scales strongly with evolutionary MSA depth + folding convergence
  const mutationPenalty = hasMutation ? 19 : 0;
  const plddtAvg = Math.max(
    28,
    Math.min(98, Math.round(44 + msaFactor * 36 + foldFrac * 19 - mutationPenalty))
  );

  // Simulated folding free-energy stability (more negative kcal/mol = more stable native fold)
  const stabilityKcal = Number((-2.5 - foldFrac * 16.4 + (hasMutation ? 6.2 : 0)).toFixed(1));

  // Generate 28 amino-acid nodes interpolating from unfolded 1D string -> folded 2.5D ribbon
  const count = 28;
  const residues = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    // Unfolded 1D wavy chain
    const ux = -0.82 + t * 1.64;
    const uy = Math.sin(t * Math.PI * 5) * 0.14;

    // Native folded motif coordinates in normalized [-1, 1] space
    let fx = 0;
    let fy = 0;
    if (protein.motif === 'helix') {
      const a = t * Math.PI * 4.5;
      fx = Math.cos(a) * (0.48 - t * 0.12) + (t - 0.5) * 0.55;
      fy = Math.sin(a) * 0.56;
    } else if (protein.motif === 'barrel') {
      const a = t * Math.PI * 6;
      fx = Math.cos(a) * 0.54;
      fy = (t - 0.5) * 1.15 + Math.sin(a) * 0.18;
    } else {
      const a = -Math.PI * 0.85 + t * Math.PI * 1.7;
      fx = Math.cos(a) * 0.58 + Math.sin(t * Math.PI * 6) * 0.08;
      fy = Math.sin(a) * 0.58;
    }

    // Point mutation at residue #14 locally disrupts pocket geometry & pLDDT confidence
    const isMutSite = hasMutation && Math.abs(i - 14) <= 2;
    if (isMutSite) {
      fx += (i === 14 ? 0.34 : 0.18) * foldFrac;
      fy -= 0.28 * foldFrac;
    }

    const x = ux + (fx - ux) * foldFrac;
    const y = uy + (fy - uy) * foldFrac;
    const localPlddt = Math.max(
      25,
      Math.min(99, Math.round(plddtAvg + Math.sin(i * 0.7) * 5 - (isMutSite ? 34 : 0)))
    );

    const band =
      localPlddt >= 90
        ? 'very-high'
        : localPlddt >= 70
        ? 'confident'
        : localPlddt >= 50
        ? 'low'
        : 'disordered';

    residues.push({ idx: i, x, y, plddt: localPlddt, band, isMutSite });
  }

  const confidenceLabel = hasMutation
    ? '⚠️ Point Mutation Misfold Detected!'
    : plddtAvg >= 90
    ? '✨ Very High Confidence Fold (pLDDT ≥ 90)'
    : plddtAvg >= 70
    ? '🔵 Confident Backbone Fold (pLDDT 70–89)'
    : '🟡 Low Confidence / Disordered Loop';

  return {
    protein,
    foldPct: fold,
    msaDepth: msa,
    mutated: hasMutation,
    plddtAvg,
    stabilityKcal,
    confidenceLabel,
    residues,
  };
}

/**
 * Evaluate lock-and-key drug candidate docking against the target protein's binding pocket.
 */
export function evaluateLigandDocking({
  proteinId = 'insulin',
  steric = 50,
  charge = 50,
  hydro = 50,
} = {}) {
  const protein = getProtein(proteinId);
  const s = Math.max(0, Math.min(100, Number(steric) ?? 50));
  const c = Math.max(0, Math.min(100, Number(charge) ?? 50));
  const h = Math.max(0, Math.min(100, Number(hydro) ?? 50));

  const target = protein.targetDock;
  const err =
    (Math.abs(s - target.steric) + Math.abs(c - target.charge) + Math.abs(h - target.hydro)) / 3;

  const fitScorePct = Math.max(8, Math.min(100, Math.round(100 - err * 1.65)));
  const deltaGKcal = Number((-3.2 - (fitScorePct / 100) * 9.6).toFixed(1));
  const selectivityPct = Math.max(15, Math.min(99, Math.round(fitScorePct * 0.96 + 3)));
  const locked = fitScorePct >= 88;

  const statusLabel = locked
    ? '🏆 Tight Lock-and-Key Binding Achieved!'
    : fitScorePct >= 65
    ? '🔬 Promising Hit — Fine-Tune Pocket Fit'
    : '⚠️ Weak Binding — Adjust Size, Charge & Hydrophobicity';

  return {
    protein,
    steric: s,
    charge: c,
    hydro: h,
    fitScorePct,
    deltaGKcal,
    selectivityPct,
    locked,
    statusLabel,
  };
}

export const IMPACT_COMPARISONS = [
  {
    metric: 'Structure Discovery Time',
    wetLab: '1 – 3 Years (X-Ray / Cryo-EM)',
    aiMethod: '~4 Minutes (AlphaFold / Diffusion)',
    note: 'Predicts atomic 3D coordinates directly from 1D genetic letters.',
  },
  {
    metric: 'Cost Per Protein Structure',
    wetLab: '$50,000 – $150,000',
    aiMethod: '< $1 Compute',
    note: 'Enables academic labs worldwide to explore 200M+ cataloged proteins.',
  },
  {
    metric: 'Drug Candidate Filtering',
    wetLab: 'Test ~5,000 molecules physically',
    aiMethod: 'Screen 10M+ → top 50 wet-lab hits',
    note: 'AI accelerates virtual screening; physical wet-lab & clinical trials remain essential!',
  },
];

export function explainProteinByDepth(mode = 'fold', depth = 'curious') {
  const map = {
    fold: {
      curious: {
        badge: '🌱 Everyday Lens · Why a Protein’s 3D Origami Shape Is Its Superpower',
        body: 'Proteins start as flat strings of chemical beads (amino acids) and instantly fold into intricate 3D shapes—like tiny molecular locks and tools. For 50 years, predicting that 3D shape took years in a lab; AI now does it in minutes!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Reading pLDDT Colors & Evolutionary Clues (MSA)',
        body: 'Slide Evolutionary MSA Depth from 1 to 500 to watch AlphaFold’s pLDDT confidence climb past 90 (deep blue)! Flip "Point Mutation" ON to see how swapping a single amino acid warps a local pocket.',
      },
      builder: {
        badge: '⚡ Builder Lens · Evoformer Pairwise Attention, MSA Co-Evolution & pLDDT',
        body: 'AlphaFold2/3 couples Multiple Sequence Alignment (MSA) co-evolution tracks with triangle multiplicative attention over pairwise distance matrices, outputting per-residue lDDT-Cα confidence (pLDDT).',
      },
    },
    docking: {
      curious: {
        badge: '🌱 Everyday Lens · Designing a Molecular Key That Fits ONLY One Lock',
        body: 'Most medicines work like a tiny key snapping into a specific protein pocket to turn a disease signal off. Adjust Size, Charge, and Water-Repelling balance until your candidate clicks past 88% binding lock!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Binding Affinity (ΔG) & Selectivity vs. Side Effects',
        body: 'More negative ΔG (e.g., -12 kcal/mol) means tighter lock-and-key binding. High selectivity ensures the drug binds its target pocket without accidentally sticking to healthy proteins.',
      },
      builder: {
        badge: '⚡ Builder Lens · SE(3)-Equivariant Diffusion & Structure-Based Virtual Screening',
        body: 'Modern co-folding & generative docking (AlphaFold3, RFdiffusion, Boltz) jointly diffuse protein-ligand atomic coordinates in 3D space, prioritizing high-affinity binders before wet-lab synthesis.',
      },
    },
    impact: {
      curious: {
        badge: '🌱 Everyday Lens · AI Speeds Up Discovery—Real Labs Still Prove Safety!',
        body: 'AI acts like an ultra-fast microscope that narrows millions of molecule ideas down to a handful of smart guesses. Real biologists and clinical trials still test every medicine to make sure it’s safe for humans.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Separating Breakthrough Science From Biotech Hype',
        body: 'Structure prediction solved a 50-year bottleneck (2024 Nobel Prize in Chemistry), slashing early discovery cost—yet human biology is complex, so clinical trials remain the true proving ground.',
      },
      builder: {
        badge: '⚡ Builder Lens · Computational Pre-Screening vs. In-Vivo Pharmacokinetics (ADMET)',
        body: 'While in-silico folding and docking compress hit identification by orders of magnitude, downstream ADMET, toxicity, and Phase I–III clinical validation dominate total therapeutic timelines.',
      },
    },
  };
  const bucket = map[mode] || map.fold;
  return bucket[depth] || bucket.curious;
}
