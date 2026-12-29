import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PROTEINS,
  IMPACT_COMPARISONS,
  evaluateProteinFold,
  evaluateLigandDocking,
  explainProteinByDepth,
} from '../protein-lab/protein-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Protein Fold Lab exposes 3 iconic proteins and 3 lab-vs-AI impact benchmarks', () => {
  assert.equal(PROTEINS.length, 3);
  assert.equal(IMPACT_COMPARISONS.length, 3);
  for (const p of PROTEINS) {
    assert.ok(p.id && p.name && p.sequence && p.targetDock);
  }
});

test('Deep evolutionary MSA boosts pLDDT confidence while point mutation degrades local pocket fold', () => {
  const shallow = evaluateProteinFold({ proteinId: 'insulin', foldPct: 100, msaDepth: 2, mutated: false });
  const deep = evaluateProteinFold({ proteinId: 'insulin', foldPct: 100, msaDepth: 400, mutated: false });
  const mutant = evaluateProteinFold({ proteinId: 'insulin', foldPct: 100, msaDepth: 400, mutated: true });

  assert.equal(deep.residues.length, 28);
  assert.ok(deep.plddtAvg > shallow.plddtAvg + 15);
  assert.ok(deep.plddtAvg >= 90);
  assert.ok(mutant.plddtAvg < deep.plddtAvg - 10);
  assert.ok(mutant.residues.some((r) => r.isMutSite));
});

test('Lock-and-Key Ligand Docking locks >= 88% fit & strong negative ΔG when tuned to target pocket', () => {
  const insulin = PROTEINS[0];
  const poor = evaluateLigandDocking({ proteinId: 'insulin', steric: 5, charge: 95, hydro: 5 });
  const optimal = evaluateLigandDocking({
    proteinId: 'insulin',
    steric: insulin.targetDock.steric,
    charge: insulin.targetDock.charge,
    hydro: insulin.targetDock.hydro,
  });

  assert.equal(poor.locked, false);
  assert.equal(optimal.locked, true);
  assert.equal(optimal.fitScorePct, 100);
  assert.ok(optimal.deltaGKcal < poor.deltaGKcal - 5);
});

test('Dual-Depth lenses vary cleanly and protein-lab/index.html meets WebApplication & a11y checks', () => {
  for (const mode of ['fold', 'docking', 'impact']) {
    const c = explainProteinByDepth(mode, 'curious');
    const b = explainProteinByDepth(mode, 'builder');
    assert.ok(c.badge && c.body && b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }

  const html = fs.readFileSync(path.join(ROOT, 'protein-lab/index.html'), 'utf8');
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /"name":\s*"AI Protein & Drug Discovery Fold Lab"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /hidden="until-found"/);
  assert.match(html, /id="foldSlider"/);
  assert.match(html, /id="mutationSwitch"/);
  assert.match(html, /id="dockProg"/);
});
