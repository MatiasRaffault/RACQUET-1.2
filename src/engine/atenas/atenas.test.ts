import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATENAS_ENGINE_VERSION,
  CONSTANT_REGISTRY,
  DEFAULT_CIRCUIT_BASELINES,
  EXAMPLE_ADN_WEIGHTS,
  RULESETS,
  barnettClarke,
  benjaminiHochbergFDR,
  betaBinomialPriorStrength,
  breakEvenProb,
  brierScore,
  buildMatchKeyV2,
  computeClutchContrast,
  computeExponentialFatigueF,
  computeLegacyLoadIndex,
  computeMatchupFactor,
  computeRegimeR,
  computeStepResponseSR,
  computeVolatilityV,
  computeWindowBiasMuAdj,
  countLineProbs,
  cusumBilateral,
  decayWeight,
  deriveServiceGamesInfo,
  devigProportional,
  eloK,
  eloUpdate,
  evaluateRestThresholdHours,
  exactBinomialUpperTail,
  expectedValueWithPush,
  firstBreakProb,
  fnv1aHash,
  fractionalKellyQuarter,
  gameExpectedPoints,
  gameHoldClosed,
  gameHoldDp,
  isMatchStrictlyBeforeAsOf,
  kellyFraction,
  logLoss,
  matchDist,
  mulberry32,
  parseSetScores,
  rankedProbabilityScore,
  rpwAdjAdditive,
  runAdnProjectionEngine,
  shrinkAceDfRatio,
  shrinkRate,
  spwAdjAdditive,
  summarizeMatch,
  summarizeMatchWithUncertainty,
  theoreticalEss,
  tieBreakWinProb,
  validateMatchIntegrity,
  wilsonInterval,
} from './index';
import type { PlayerMatchStats } from '../../types/rapid';

const near = (actual: number, expected: number, tol: number, label?: string) => {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label ? `${label}: ` : ''}expected ${actual} to be within ${tol} of ${expected} (diff=${Math.abs(actual - expected)})`
  );
};

// ============================================================================
// GOLDEN TESTS: CORE MATH (Vol. 2, GT-01 .. GT-19)
// ============================================================================

test('GT-01: gameHoldClosed matches DP to machine precision & E[pts]', () => {
  assert.equal(gameHoldClosed(0.5), 0.5);
  near(gameHoldClosed(0.65), 0.829645, 1e-6);
  near(gameExpectedPoints(0.65), 6.1882, 1e-4);

  for (const p of [0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8]) {
    near(gameHoldClosed(p), gameHoldDp(p), 1e-15, `p=${p}`);
    near(gameHoldClosed(p) + gameHoldClosed(1 - p), 1.0, 1e-15, `sym p=${p}`);
  }
});

test('GT-02: tieBreakWinProb first-server invariance & TB10', () => {
  const tbA = tieBreakWinProb(0.65, 0.63, 0, 7);
  const tbB = tieBreakWinProb(0.65, 0.63, 1, 7);
  near(tbA, 0.533173, 1e-6, 'TB7 A first');
  near(tbA, tbB, 1e-12, 'TB7 first-server invariant');

  const tb10 = tieBreakWinProb(0.65, 0.63, 0, 10);
  near(tb10, 0.538834, 1e-6, 'TB10');
});

test('GT-03/04/05: exact Bo3 & Bo5 match summaries and Over 22.5', () => {
  const bo3 = summarizeMatch(0.65, 0.63, {
    firstServer: 'average',
    ruleset: RULESETS.BO3_TB7_FINALTB7,
    lineGames: 22.5,
  });
  near(bo3.totalProb, 1.0, 1e-12, 'Bo3 sum');
  near(bo3.pA, 0.5985, 1e-3, 'Bo3 P(A)');
  near(bo3.expectedGames, 25.55, 0.05, 'Bo3 E[J]');
  near(bo3.stdGames, 5.9, 0.05, 'Bo3 SD[J]');
  near(bo3.pAtLeastOneTb, 0.4685, 5e-3, 'Bo3 P(>=1 TB)');
  near(bo3.pOverLine ?? 0, 0.6068, 5e-3, 'Bo3 P(Over 22.5)');

  const bo5 = summarizeMatch(0.65, 0.63, {
    firstServer: 'average',
    ruleset: RULESETS.BO5_TB7_FINALTB7,
    lineGames: 36.5,
  });
  near(bo5.totalProb, 1.0, 1e-12, 'Bo5 sum');
  near(bo5.pA, 0.6225, 1e-3, 'Bo5 P(A)');
  near(bo5.expectedGames, 42.04, 0.08, 'Bo5 E[J]');
  near(bo5.pOverLine ?? 0, 0.6999, 5e-3, 'Bo5 P(Over 36.5)');
});

test('Vol. 2 §2.8: Gauss-Hermite 15x15 uncertainty mixture', () => {
  const mix = summarizeMatchWithUncertainty(0.65, 0.63, 0.015, 0.015, {
    firstServer: 'average',
    ruleset: RULESETS.BO3_TB7_FINALTB7,
    lineGames: 22.5,
  });
  assert.equal(mix.quadraturePoints, 225);
  near(mix.pA, 0.5953, 2e-3, 'mixture P(A)');
  near(mix.expectedGames, 25.417, 0.1, 'mixture E[J]');
  near(mix.pOverLine ?? 0, 0.5972, 5e-3, 'mixture Over 22.5');
});

test('GT-06 & GT-19: Barnett-Clarke and canonical additive SPW/RPW adjustment', () => {
  near(barnettClarke(0.68, 0.37, 0.64, 0.36, 1.0), 0.67, 1e-12, 'GT-06');
  near(spwAdjAdditive(0.66, 0.40, 0.36), 0.70, 1e-12, 'GT-19 SPW');
  near(rpwAdjAdditive(0.38, 0.68, 0.64), 0.42, 1e-12, 'GT-19 RPW');
});

test('GT-07: empirical-Bayes Beta-Binomial shrinkage', () => {
  const k = betaBinomialPriorStrength(0.64, 0.03);
  near(k, 255, 0.5, 'k');
  near(shrinkRate(1088, 1600, 0.64, k), 0.6745, 5e-4, '1088/1600');
  near(shrinkRate(22, 30, 0.64, k), 0.6498, 5e-4, '22/30');
});

test('GT-09: unified Elo update & continuous K(n)', () => {
  const res = eloUpdate(1600, 1500, 32);
  near(res.eWinner, 0.64006, 1e-5, 'eWinner');
  near(res.winnerAfter, 1611.52, 0.01, 'winnerAfter');
  near(res.loserAfter, 1488.48, 0.01, 'loserAfter');
  near(res.winnerAfter + res.loserAfter, 3100, 1e-12, 'zero-sum');
  near(eloK(0), 40, 1e-12, 'K(0)');
  near(eloK(10), 33.7, 0.05, 'K(10)');
  near(eloK(30), 27.6, 0.05, 'K(30)');
  near(eloK(100), 24.1, 0.05, 'K(100)');
});

test('GT-10: count distributions Poisson, NB, Binom, Beta-Binom', () => {
  const pois = countLineProbs('poisson', 5.5, { mu: 6.4 });
  const nb = countLineProbs('negbin', 5.5, { mu: 6.4, phi: 0.16 });
  const nbInt = countLineProbs('negbin', 6.0, { mu: 6.4, phi: 0.16 });
  near(pois.over, 0.6163, 1e-3, 'Poisson Over 5.5');
  near(nb.over, 0.5456, 1e-3, 'NB Over 5.5');
  near(nbInt.push, 0.1133, 1e-3, 'NB Push 6.0');
  near(nbInt.over + nbInt.push + nbInt.under, 1.0, 1e-12, 'NB pmf sum');

  const binom = countLineProbs('binom', 5.5, { n: 80, p: 0.08 });
  const bb = countLineProbs('betabinom', 5.5, { n: 80, p: 0.08, rho: 0.02 });
  near(binom.over, 0.625, 1e-3, 'Binom Over 5.5');
  near(bb.over, 0.532, 2e-3, 'BetaBinom Over 5.5');
});

test('GT-12: strictly proper scoring rules (Brier, LogLoss, RPS)', () => {
  near(brierScore(0.7, 1), 0.09, 1e-12);
  near(logLoss(0.7, 1), 0.3567, 1e-4);
  near(logLoss(0.7, 0), 1.204, 1e-4);
  near(rankedProbabilityScore([0.2, 0.15, 0.25, 0.25, 0.15], 3), 0.13625, 1e-6);
});

test('GT-14: firstBreakProb with serve order', () => {
  near(firstBreakProb(0.8296, 0.7947, true), 0.5, 1e-3, 'A first');
  near(firstBreakProb(0.8296, 0.7947, false), 0.6026, 1e-3, 'B first');
  near(firstBreakProb(0.8296, 0.7947, 'average'), 0.5513, 1e-3, 'average');
});

test('GT-15: EV with push, break-even, quarter Kelly & devig', () => {
  near(breakEvenProb(1.9, 0.1), 0.4737, 1e-4, 'BE push=0.1');
  near(expectedValueWithPush(0.58, 1.9, 0), 0.102, 1e-4, 'EV');
  near(fractionalKellyQuarter(0.58, 1.9, 0), 0.0283, 1e-3, 'Kelly/4');
  near(kellyFraction(0.55, 1.9, 0.1), 0.179, 2e-3, 'Kelly push');

  const dv = devigProportional([1.8, 2.0]);
  near(dv.overround, 0.0556, 1e-3, 'overround');
  near(dv.probs[0], 0.5263, 1e-3, 'devig p0');
  near(dv.probs[1], 0.4737, 1e-3, 'devig p1');
});

test('Vol. 4 §4.5: Clutch statistical contrast worked example', () => {
  const c = computeClutchContrast(40, 26, 55, 24, 0.65, 0.38);
  assert.ok(c !== null);
  near(c.expectedPct, 49.37, 0.05, 'expected%');
  near(c.observedPct, 52.63, 0.05, 'observed%');
  near(c.clutchPp, 3.26, 0.05, 'clutch pp');
  near(c.sePp, 4.94, 0.05, 'SE pp');
  near(c.zScore, 0.66, 0.02, 'zScore');
  assert.equal(c.significant, false);
  assert.equal(computeClutchContrast(2, 1, 2, 1, 0.65, 0.38), null);
});

test('Vol. 5 §5.3: Wilson CI, exact binomial tail & BH-FDR', () => {
  const [lo, hi] = wilsonInterval(8, 10, 1.96);
  near(lo, 0.49, 2e-3, 'Wilson lo');
  near(hi, 0.943, 2e-3, 'Wilson hi');
  near(exactBinomialUpperTail(8, 10, 0.5), 0.0547, 5e-4, '8/10 fair coin');

  const bh = benjaminiHochbergFDR([0.005, 0.02, 0.09, 0.5], 0.1);
  assert.equal(bh.rejected[0], true);
  assert.equal(bh.rejected[3], false);
});

// ============================================================================
// GOLDEN TESTS: ADN DINAMICO (Vol. 3, GA-01 .. GA-14)
// ============================================================================

test('GA-01 .. GA-08: complete ADN Dinámico worked example', () => {
  const series = [7, 9, 5, 8, 6, 10, 7, 4, 9, 8, 6, 7, 11, 9, 12, 8, 10, 13, 9, 11];
  const asOf = '2026-12-28';

  const r = computeRegimeR(series, asOf);
  near(r.value ?? 0, 0.502165, 1e-5, 'GA-01 R');
  assert.equal(r.label, 'ASCENSO');

  const v = computeVolatilityV(series, asOf, { vPopMean: 0.38, vPopStd: 0.12 });
  near(v.value ?? 0, 0.231366, 1e-5, 'GA-02 V_cv');
  near(v.z ?? 0, 0.0, 1e-9, 'GA-02 V_z');
  assert.equal(v.clusterPct, null);

  const w = computeWindowBiasMuAdj(series.slice(-10), 7.2, 7.2, asOf);
  near(w.value ?? 0, 8.595349, 1e-5, 'GA-03 mu_adj');

  const m = computeMatchupFactor(120, 100, 6.4, asOf, { alpha: 0.6, kA: 6.25 });
  near(m.allowedIndex ?? 0, 1.142857, 1e-5, 'GA-04 A_rival');
  near(m.factor ?? 0, Math.pow(160 / 140, 0.6), 1e-6, 'GA-04 FactorMatchup (160/140)^0.6');

  // Vol. 3 §3.5 & §3.10 worked example uses A_rival = 1.12, alpha = 0.6 -> FactorMatchup = 1.070362
  const mExFactor = Math.pow(1.12, 0.6);
  near(mExFactor, 1.070362, 1e-5, '§3.10 FactorMatchup (1.12)^0.6');
  const mEx = { ...m, allowedIndex: 1.12, factor: mExFactor, value: mExFactor };

  const f = computeExponentialFatigueF(
    [
      { hours: 2.5, ageDays: 1 },
      { hours: 1.8, ageDays: 3 },
      { hours: 2.9, ageDays: 4 },
    ],
    asOf,
    { lambda: 0.3, baselineMedian: 1.9, baselineMad: 0.8 }
  );
  near(f.value ?? 0, 3.457334, 1e-5, 'GA-05 F');

  const legacy = computeLegacyLoadIndex({
    mins7d: 300,
    mins48h: 150,
    sets7d: 6,
    tb7d: 1,
    longestMin: 190,
    daysSinceLast: 1,
  });
  assert.equal(legacy.loadIndex, 75, 'GA-06 loadIndex');
  assert.equal(legacy.recoveryIndex, 51, 'GA-06 recoveryIndex');

  const sr = computeStepResponseSR(-1.1, 4, 8.595349, asOf, { kSR: 4, active: true });
  near(sr.shrunk ?? 0, -0.55, 1e-6, 'GA-07 SR_shr');
  near(sr.rel ?? 0, -0.063988, 1e-5, 'GA-07 SR_rel');

  const srInactive = { ...sr, active: false };
  const proj = runAdnProjectionEngine({
    muAdj: w.value ?? 0,
    nWindow: 10,
    kPrior: 7.2,
    phi: 0.16,
    regime: r,
    volatility: v,
    matchup: mEx,
    fatigue: f,
    stepResponse: srInactive,
    line: 8.5,
    weights: EXAMPLE_ADN_WEIGHTS,
    distribution: 'NEGBIN',
  });
  near(proj.muProj, 9.154572, 1e-4, 'GA-08 mu_proj');
  near(proj.sigmaProj, 4.733519, 1e-4, 'GA-08 sigma_proj');
  near(proj.lineProbs?.over ?? 0, 0.500714, 1e-3, 'GA-08 Over 8.5');
});

test('GA-09: bilateral CUSUM example triggers positive alarm', () => {
  const c = cusumBilateral([0.2, -0.4, 0.9, 1.4, 1.1, 0.8, 1.6, 1.2, 1.0, 0.7], 0.5, 4.0);
  near(c.scorePos, 4.7, 1e-9, 'CUSUM scorePos');
  assert.equal(c.alarm, true);
  assert.equal(c.alarmDirection, 'POS');
});

test('GA-12/13/14: honest nulls, projection caps & zero-weight identity', () => {
  const shortR = computeRegimeR([1, 2, 3, 4, 5], '2026-12-28');
  assert.equal(shortR.value, null);
  assert.equal(shortR.nullReason, 'INSUFFICIENT_SAMPLE');

  const smallV = computeVolatilityV([0.1, 0.2, 0.1, 0.2, 0.1, 0.2], '2026-12-28');
  assert.equal(smallV.value, null);
  assert.equal(smallV.nullReason, 'MEAN_TOO_SMALL');

  const capProj = runAdnProjectionEngine({
    muAdj: 10,
    nWindow: 10,
    kPrior: 5,
    phi: 0.16,
    regime: { value: 3, clipped: 1, nullReason: null, n: 20, asOf: '', ewmaShort: 12, ewmaLong: 9, sigmaLong: 1, label: 'ASCENSO' },
    volatility: { value: 1.5, z: 3, nullReason: null, n: 10, asOf: '', kind: 'CV', phiExcess: 0.5, clusterPct: null, setProxyPct: null },
    matchup: { value: 1, factor: 1, allowedIndex: 1, alpha: 0, nullReason: null, n: 10, asOf: '' },
    fatigue: { value: 0, hours: 0, z: 3, scaled: 1, baselineMedian: 1, baselineMad: 0.5, nullReason: null, n: 10, asOf: '' },
    stepResponse: { value: 5, shrunk: 5, rel: 1, nEvents: 5, active: true, nullReason: null, n: 5, asOf: '' },
    weights: { betaR: 0.5, betaF: 0, betaSR: 0.5, gammaV: 0.5, gammaF: 0.5, alpha: 0, status: 'ACTIVE' },
  });
  assert.equal(capProj.contextCapped, true);
  assert.equal(capProj.contextTerm, 0.12);
  assert.equal(capProj.sigmaCapped, true);
  near(capProj.sigmaProj / capProj.sigmaBase, 1.25, 1e-12, 'sigma cap +25%');

  const zeroProj = runAdnProjectionEngine({
    muAdj: 10,
    nWindow: 10,
    kPrior: 5,
    phi: 0.16,
    regime: { value: 2, clipped: 1, nullReason: null, n: 20, asOf: '', ewmaShort: 12, ewmaLong: 9, sigmaLong: 1, label: 'ASCENSO' },
    volatility: { value: 0.8, z: 2, nullReason: null, n: 10, asOf: '', kind: 'CV', phiExcess: 0.5, clusterPct: null, setProxyPct: null },
    matchup: { value: 1.07, factor: 1.07, allowedIndex: 1.1, alpha: 0.5, nullReason: null, n: 10, asOf: '' },
    fatigue: { value: 4, hours: 4, z: 2, scaled: 0.67, baselineMedian: 1, baselineMad: 0.5, nullReason: null, n: 10, asOf: '' },
    stepResponse: { value: 2, shrunk: 2, rel: 0.2, nEvents: 5, active: true, nullReason: null, n: 5, asOf: '' },
  });
  near(zeroProj.muProj, 10 * 1.07, 1e-12, 'zero-weight mu identity');
  near(zeroProj.sigmaProj, zeroProj.sigmaBase, 1e-12, 'zero-weight sigma identity');
});

// ============================================================================
// PROPERTY TESTS (Vol. 2, PT-01 .. PT-13)
// ============================================================================

test('PT-01..PT-11: mathematical invariants, determinism & baselines SPW+RPW=1', () => {
  const dist = matchDist(0.64, 0.62, 0, RULESETS.BO3_TB7_FINALTB7);
  const sum = dist.reduce((acc, o) => acc + o.prob, 0);
  near(sum, 1.0, 1e-12, 'PT-01 pmf sum');

  const sym = summarizeMatch(0.65, 0.65, { firstServer: 'average' });
  near(sym.pA, 0.5, 1e-12, 'PT-02 symmetry');

  const s0 = summarizeMatch(0.67, 0.59, { firstServer: 0 });
  const s1 = summarizeMatch(0.67, 0.59, { firstServer: 1 });
  near(s0.pA, s1.pA, 1e-12, 'PT-05 P(A) invariant to first server');

  const stronger = summarizeMatch(0.68, 0.59, { firstServer: 'average' });
  assert.ok(stronger.pA > s0.pA, 'PT-06 monotonicity in a');

  // PT-07 determinism
  const r1 = mulberry32(fnv1aHash('ATENAS-TEST'))();
  const r2 = mulberry32(fnv1aHash('ATENAS-TEST'))();
  assert.equal(r1, r2, 'PT-07 PRNG determinism');

  // PT-10 Barnett-Clarke neutral point
  near(barnettClarke(0.64, 0.36, 0.64, 0.36), 0.64, 1e-12, 'PT-10');

  // PT-11 SPW + RPW = 1 across every circuit and surface
  for (const tour of ['ATP', 'WTA'] as const) {
    for (const surf of ['All', 'Hard', 'Clay', 'Grass'] as const) {
      const b = DEFAULT_CIRCUIT_BASELINES[tour][surf];
      near(b.spw + b.rpw, 1.0, 1e-12, `PT-11 ${tour}/${surf}`);
    }
  }

  // Registry completeness & shrunk Ace/DF sanity
  assert.ok(CONSTANT_REGISTRY.length >= 34);
  assert.equal(ATENAS_ENGINE_VERSION, 'ATENAS-v2.0.0-rc1');
  near(shrinkAceDfRatio(10, 0), 13 / 3, 1e-12, 'K-35 Ace/DF shrinkage');
  near(decayWeight(180, 180), 0.5, 1e-12);
  near(theoreticalEss(0.2, 180), 103.9, 0.1);
});

// ============================================================================
// DATA INTEGRITY TESTS (Vol. 1, DT-01 .. DT-08)
// ============================================================================

const makeStats = (overrides: Partial<PlayerMatchStats> = {}): PlayerMatchStats => ({
  aces: 8,
  doubleFaults: 2,
  servicePoints: 60,
  firstServesIn: 40,
  firstServePointsWon: 30,
  secondServePointsWon: 12,
  serviceGamesObserved: 10,
  serviceGamesDerived: null,
  breakPointsSaved: 2,
  breakPointsFaced: 3,
  ...overrides,
});

test('DT-01..DT-08: integrity rules IR-01..IR-12, bounded SvGms, keys & rest intervals', () => {
  const validSets = parseSetScores('6-4 6-4');
  const valid = validateMatchIntegrity({
    playerA: makeStats(),
    playerB: makeStats({ breakPointsFaced: 4, breakPointsSaved: 1 }),
    sets: validSets,
    status: 'Finished',
    winner: 'A',
    durationMinutes: 95,
    totalPointsPlayed: 120,
  });
  assert.equal(valid.valid, true, 'valid match passes IR-01..IR-12');
  assert.equal(valid.quarantined, false);

  // IR-01: df > svpt - 1stIn
  const ir01 = validateMatchIntegrity({
    playerA: makeStats({ doubleFaults: 25 }),
    playerB: makeStats(),
    sets: validSets,
    status: 'Finished',
    winner: 'A',
  });
  assert.ok(ir01.issues.some((i) => i.rule === 'IR-01'));
  assert.equal(ir01.quarantined, true);

  // IR-05: bpS > bpF
  const ir05 = validateMatchIntegrity({
    playerA: makeStats({ breakPointsSaved: 5, breakPointsFaced: 2 }),
    playerB: makeStats(),
    sets: validSets,
    status: 'Finished',
    winner: 'A',
  });
  assert.ok(ir05.issues.some((i) => i.rule === 'IR-05'));

  // IR-11: Completed 1-1 Bo3
  const ir11 = validateMatchIntegrity({
    playerA: makeStats(),
    playerB: makeStats(),
    sets: parseSetScores('6-4 4-6'),
    status: 'Finished',
    winner: 'A',
  });
  assert.ok(ir11.issues.some((i) => i.rule === 'IR-11'));

  // IR-12: duration outside [15, 720]
  const ir12 = validateMatchIntegrity({
    playerA: makeStats(),
    playerB: makeStats(),
    sets: validSets,
    status: 'Finished',
    winner: 'A',
    durationMinutes: 800,
  });
  assert.ok(ir12.issues.some((i) => i.rule === 'IR-12' && i.severity === 'soft'));
  assert.equal(ir12.quarantined, false);

  // Bounded serviceGames excludes tiebreak
  const bounded = deriveServiceGamesInfo(null, null, parseSetScores('7-6(5) 6-3'));
  assert.equal(bounded.kind, 'bounded');
  if (bounded.kind === 'bounded') {
    assert.deepEqual(bounded.a, [10, 11]);
    assert.deepEqual(bounded.b, [10, 11]);
  }
  assert.equal(deriveServiceGamesInfo(null, null, []).kind, 'unknown');

  // DT-04: Date-free V2 key distinguishes two tournaments 10 days apart
  const k1 = buildMatchKeyV2('ATP_MASTERS_1', 60, 'pA', 'pB', 2026);
  const k2 = buildMatchKeyV2('ATP_500_2', 60, 'pA', 'pB', 2026);
  assert.notEqual(k1, k2);
  assert.equal(
    buildMatchKeyV2('ATP_MASTERS_1', 60, 'pB', 'pA', 2026),
    k1,
    'player order invariant'
  );

  // D-01: Day precision straddling 22h returns null
  assert.equal(evaluateRestThresholdHours(1, 22, 'day'), null);
  assert.equal(evaluateRestThresholdHours(1, 22, 'timestamp', 19), true);
  assert.equal(evaluateRestThresholdHours(1, 22, 'timestamp', 25), false);

  // Point-in-time guard
  assert.equal(isMatchStrictlyBeforeAsOf('2026-05-01', '2026-05-02'), true);
  assert.equal(isMatchStrictlyBeforeAsOf('2026-05-02', '2026-05-02'), false);
});
