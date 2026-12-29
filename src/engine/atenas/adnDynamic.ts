import type {
  PerformanceRegimeId,
  PlayerMatchPerspective,
  RapidTour,
} from '../../types/rapid';
import {
  ATENAS_CONSTANTS,
  ATENAS_ENGINE_VERSION,
  type AtenasRivalTier,
} from './constants';
import {
  clampNum,
  countLineProbs,
  normalCdfAtenas,
  shrinkCount,
  type CountLineProbs,
} from './coreMath';

const {
  K_11_CUSUM_H,
  K_11_CUSUM_K,
  K_12_R_ENTER,
  K_12_R_EXIT,
  K_13_EWMA_LONG,
  K_13_EWMA_SHORT,
  K_13_WINDOW_L,
  K_14_MIN_N_R,
  K_15_SIGMA_FLOOR_MULT,
  K_16_VOL_MU_MIN,
  K_16_VOL_WINDOW,
  K_17_MATCHUP_ALPHA,
  K_17_MATCHUP_MAX,
  K_17_MATCHUP_MIN,
  K_18_MATCHUP_KA,
  K_19_FATIGUE_LAMBDA,
  K_20_FATIGUE_WINDOW_DAYS,
  K_23_MU_CAP,
  K_23_SIGMA_CAP,
  K_24_SR_K,
  K_24_SR_MIN_EVENTS,
  K_33_CUSUM_PERSIST,
  K_33_VZ_HIGH,
  K_33_Z_ROBUST_SPIKE,
} = ATENAS_CONSTANTS;

export type AdnNullReason =
  | 'INSUFFICIENT_SAMPLE'
  | 'MEAN_TOO_SMALL'
  | 'NO_SEQUENCE_DATA'
  | 'NO_STEP_EVENTS'
  | 'NO_TIMESTAMPS'
  | 'PLAYER_INACTIVE'
  | 'NOT_APPLICABLE';

export type AdnRegimeLabel = 'ASCENSO' | 'ESTACIONARIO' | 'DECLIVE';
export type AdnWeightStatus = 'ACTIVE' | 'LABEL_ONLY';

export interface AdnScalar {
  value: number | null;
  nullReason: AdnNullReason | null;
  n: number;
  asOf: string;
}

export interface AdnWeights {
  betaR: number;
  betaF: number;
  betaSR: number;
  gammaV: number;
  gammaF: number;
  alpha: number;
  status: AdnWeightStatus;
}

/** Default production weights: 0 until validated by walk-forward gating (K-22, Vol. 3 §3.8.1) */
export const DEFAULT_LABEL_ONLY_WEIGHTS: AdnWeights = {
  betaR: 0,
  betaF: 0,
  betaSR: 0,
  gammaV: 0,
  gammaF: 0,
  alpha: 0,
  status: 'LABEL_ONLY',
};

/** Illustrative weights from Vol. 3 §3.10 worked example (for golden testing GA-08) */
export const EXAMPLE_ADN_WEIGHTS: AdnWeights = {
  betaR: 0.05,
  betaF: 0.04,
  betaSR: 0.05,
  gammaV: 0.10,
  gammaF: 0.08,
  alpha: 0.6,
  status: 'ACTIVE',
};

export interface AdnRegimeResult extends AdnScalar {
  clipped: number | null;
  ewmaShort: number | null;
  ewmaLong: number | null;
  sigmaLong: number | null;
  label: AdnRegimeLabel | null;
}

export interface AdnVolatilityResult extends AdnScalar {
  kind: 'CV' | 'PHI' | 'CLUSTER' | 'SET_PROXY';
  z: number | null;
  phiExcess: number | null;
  clusterPct: number | null;
  setProxyPct: number | null;
}

export interface AdnWindowBiasResult extends AdnScalar {
  muWindow: number | null;
  muPrior: number | null;
  k: number | null;
  exposureUnit: 'matches' | 'points';
}

export interface AdnMatchupResult extends AdnScalar {
  alpha: number;
  allowedIndex: number | null;
  factor: number | null;
}

export interface AdnFatigueResult extends AdnScalar {
  hours: number | null;
  z: number | null;
  scaled: number | null;
  baselineMedian: number | null;
  baselineMad: number | null;
}

export interface AdnStepResponseResult extends AdnScalar {
  active: boolean;
  shrunk: number | null;
  rel: number | null;
  nEvents: number;
}

export interface FactorContribution {
  variable: 'R' | 'V' | 'MU_ADJ' | 'MATCHUP' | 'F' | 'SR';
  label: string;
  value: number;
  effectPct: number;
}

export interface AdnAdjustmentBlock {
  engineVersion: typeof ATENAS_ENGINE_VERSION;
  muAdj: number;
  factorMatchup: number;
  contextTerm: number;
  contextCapped: boolean;
  muProj: number;
  sigmaBase: number;
  sigmaProj: number;
  sigmaCapped: boolean;
  distribution: 'NEGBIN' | 'POISSON' | 'DP_EXACT' | 'TRUNC_NORMAL';
  lineProbs: CountLineProbs | null;
  weightsStatus: AdnWeightStatus;
  contributions: FactorContribution[];
}

export interface AdnProfile {
  playerId: string;
  metricKey: string;
  tour: RapidTour;
  asOf: string;
  regime: AdnRegimeResult;
  volatility: AdnVolatilityResult;
  windowBias: AdnWindowBiasResult;
  matchup?: AdnMatchupResult;
  fatigue: AdnFatigueResult;
  stepResponse: AdnStepResponseResult;
  regimeId: PerformanceRegimeId;
  cusumAlarm: boolean;
  cusumScorePos: number;
  cusumScoreNeg: number;
  adjustment?: AdnAdjustmentBlock;
}

// ============================================================================
// HELPERS
// ============================================================================

export function sampleMean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function sampleStd(xs: number[], ddof = 1): number {
  const n = xs.length;
  if (n <= ddof) return 0;
  const m = sampleMean(xs);
  const s = xs.reduce((acc, x) => acc + (x - m) * (x - m), 0);
  return Math.sqrt(s / (n - ddof));
}

export function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

export function mad(xs: number[], med?: number): number {
  if (xs.length === 0) return 0;
  const m = med ?? median(xs);
  return median(xs.map((x) => Math.abs(x - m)));
}

/**
 * Finite-window normalized EWMA (Vol. 3 §3.2, K-13).
 * Expects chronological array oldest -> newest.
 */
export function computeEwma(valuesOldToNew: number[], period: number): number {
  const n = valuesOldToNew.length;
  if (n === 0) return 0;
  const alpha = 2 / (period + 1);
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const k = n - 1 - i; // k=0 is most recent
    const w = Math.pow(1 - alpha, k);
    num += w * valuesOldToNew[i];
    den += w;
  }
  return den > 0 ? num / den : 0;
}

// ============================================================================
// 1. VARIABLE 1: REGIME INDEX R (Vol. 3 §3.2, GA-01)
// ============================================================================

export function computeRegimeR(
  valuesOldToNew: number[],
  asOf: string,
  options?: { sigmaPrior?: number; prevLabel?: AdnRegimeLabel | null }
): AdnRegimeResult {
  const windowVals = valuesOldToNew.slice(-K_13_WINDOW_L);
  const n = windowVals.length;
  if (n < K_14_MIN_N_R) {
    return {
      value: null,
      nullReason: 'INSUFFICIENT_SAMPLE',
      n,
      asOf,
      clipped: null,
      ewmaShort: null,
      ewmaLong: null,
      sigmaLong: null,
      label: null,
    };
  }

  const ewmaShort = computeEwma(windowVals, K_13_EWMA_SHORT);
  const ewmaLong = computeEwma(windowVals, K_13_EWMA_LONG);
  const rawSigma = sampleStd(windowVals, 1);
  const floorSigma =
    options?.sigmaPrior && options.sigmaPrior > 0
      ? K_15_SIGMA_FLOOR_MULT * options.sigmaPrior
      : 1e-6;
  const sigmaLong = Math.max(rawSigma, floorSigma);

  const R = (ewmaShort - ewmaLong) / sigmaLong;
  const R_c = clampNum(R, -2, 2) / 2;

  const prev = options?.prevLabel ?? null;
  let label: AdnRegimeLabel;
  if (prev === 'ASCENSO') {
    label = R >= K_12_R_EXIT ? 'ASCENSO' : R < -K_12_R_ENTER ? 'DECLIVE' : 'ESTACIONARIO';
  } else if (prev === 'DECLIVE') {
    label = R <= -K_12_R_EXIT ? 'DECLIVE' : R > K_12_R_ENTER ? 'ASCENSO' : 'ESTACIONARIO';
  } else {
    label = R > K_12_R_ENTER ? 'ASCENSO' : R < -K_12_R_ENTER ? 'DECLIVE' : 'ESTACIONARIO';
  }

  return {
    value: R,
    nullReason: null,
    n,
    asOf,
    clipped: R_c,
    ewmaShort,
    ewmaLong,
    sigmaLong,
    label,
  };
}

// ============================================================================
// 2. VARIABLE 2: BEHAVIORAL VOLATILITY V (Vol. 3 §3.3, GA-02)
// ============================================================================

export function computeVolatilityV(
  valuesOldToNew: number[],
  asOf: string,
  options?: { vPopMean?: number; vPopStd?: number; setProxyPct?: number | null }
): AdnVolatilityResult {
  const win = valuesOldToNew.slice(-K_16_VOL_WINDOW);
  const n = win.length;
  if (n < 6) {
    return {
      value: null,
      nullReason: 'INSUFFICIENT_SAMPLE',
      n,
      asOf,
      kind: 'CV',
      z: null,
      phiExcess: null,
      clusterPct: null,
      setProxyPct: options?.setProxyPct ?? null,
    };
  }
  const mu = sampleMean(win);
  if (Math.abs(mu) < K_16_VOL_MU_MIN) {
    return {
      value: null,
      nullReason: 'MEAN_TOO_SMALL',
      n,
      asOf,
      kind: 'CV',
      z: null,
      phiExcess: null,
      clusterPct: null,
      setProxyPct: options?.setProxyPct ?? null,
    };
  }
  const sd = sampleStd(win, 1);
  const cv = sd / Math.abs(mu);
  const variance = sd * sd;
  const phiExcess = mu > 0 ? Math.max(0, (variance - mu) / (mu * mu)) : 0;

  const vPopMean = options?.vPopMean ?? 0.38;
  const vPopStd = options?.vPopStd ?? 0.12;
  const z = vPopStd > 1e-6 ? clampNum((cv - vPopMean) / vPopStd, 0, 3) : 0;

  return {
    value: cv,
    nullReason: null,
    n,
    asOf,
    kind: 'CV',
    z,
    phiExcess,
    clusterPct: null, // Honest null without point-by-point sequence data
    setProxyPct: options?.setProxyPct ?? null,
  };
}

// ============================================================================
// 3. VARIABLE 3: WINDOW BIAS mu_adj (Vol. 3 §3.4, GA-03)
// ============================================================================

export function computeWindowBiasMuAdj(
  valuesOldToNew: number[],
  muPrior: number,
  kStrength: number,
  asOf: string,
  exposureUnit: 'matches' | 'points' = 'matches'
): AdnWindowBiasResult {
  const n = valuesOldToNew.length;
  if (n === 0) {
    return {
      value: muPrior,
      nullReason: 'INSUFFICIENT_SAMPLE',
      n: 0,
      asOf,
      muWindow: null,
      muPrior,
      k: kStrength,
      exposureUnit,
    };
  }
  const sum = valuesOldToNew.reduce((a, b) => a + b, 0);
  const muWindow = sum / n;
  const muAdj = shrinkCount(sum, n, muPrior, kStrength);
  return {
    value: muAdj,
    nullReason: null,
    n,
    asOf,
    muWindow,
    muPrior,
    k: kStrength,
    exposureUnit,
  };
}

// ============================================================================
// 4. VARIABLE 4: MATCHUP COUPLING (Vol. 3 §3.5, GA-04)
// ============================================================================

export function computeMatchupFactor(
  rivalObservedAllowed: number | null,
  rivalExpectedAllowed: number | null,
  circuitMean: number,
  asOf: string,
  options?: { alpha?: number; kA?: number; nRival?: number }
): AdnMatchupResult {
  const alpha = options?.alpha ?? K_17_MATCHUP_ALPHA;
  const kA = options?.kA ?? K_18_MATCHUP_KA;
  const nRival = options?.nRival ?? 0;

  if (
    rivalObservedAllowed === null ||
    rivalExpectedAllowed === null ||
    !Number.isFinite(rivalObservedAllowed) ||
    !Number.isFinite(rivalExpectedAllowed) ||
    circuitMean <= 0
  ) {
    return {
      value: 1.0,
      nullReason: 'INSUFFICIENT_SAMPLE',
      n: nRival,
      asOf,
      alpha,
      allowedIndex: null,
      factor: 1.0,
    };
  }

  const kappa = kA * circuitMean;
  const allowedIndex = (rivalObservedAllowed + kappa) / (rivalExpectedAllowed + kappa);
  const rawFactor = Math.pow(Math.max(0.01, allowedIndex), clampNum(alpha, 0, 1));
  const factor = clampNum(rawFactor, K_17_MATCHUP_MIN, K_17_MATCHUP_MAX);

  return {
    value: factor,
    nullReason: null,
    n: nRival,
    asOf,
    alpha,
    allowedIndex,
    factor,
  };
}

// ============================================================================
// 5. VARIABLE 5: EXPONENTIAL FATIGUE F (Vol. 3 §3.6, GA-05, GA-06)
// ============================================================================

export function computeExponentialFatigueF(
  events: Array<{ hours: number; ageDays: number }>,
  asOf: string,
  options?: { lambda?: number; windowDays?: number; baselineMedian?: number; baselineMad?: number }
): AdnFatigueResult {
  const lambda = options?.lambda ?? K_19_FATIGUE_LAMBDA;
  const windowDays = options?.windowDays ?? K_20_FATIGUE_WINDOW_DAYS;

  let F = 0;
  let validCount = 0;
  for (const ev of events) {
    if (ev.ageDays < 0 || ev.ageDays > windowDays) continue;
    if (!Number.isFinite(ev.hours) || ev.hours <= 0) continue;
    F += ev.hours * Math.exp(-lambda * ev.ageDays);
    validCount++;
  }

  const baseMed = options?.baselineMedian ?? 1.9;
  const baseMad = options?.baselineMad ?? 0.8;
  const denom = 1.4826 * baseMad;
  const z = denom > 1e-6 ? (F - baseMed) / denom : 0;
  const scaled = clampNum(z, 0, 3) / 3;

  return {
    value: F,
    nullReason: null,
    n: validCount,
    asOf,
    hours: F,
    z,
    scaled,
    baselineMedian: baseMed,
    baselineMad: baseMad,
  };
}

/** Legacy V1 loadIndex & recoveryIndex kept for parity verification (GA-06) */
export function computeLegacyLoadIndex(input: {
  mins7d: number;
  mins48h: number;
  sets7d: number;
  tb7d: number;
  longestMin: number;
  daysSinceLast: number | null;
}): { loadIndex: number; recoveryIndex: number } {
  const loadIndex = clampNum(
    Math.round(
      (input.mins7d / 540) * 55 +
        (input.mins48h / 240) * 30 +
        input.sets7d * 1.6 +
        input.tb7d * 4.5 +
        (input.longestMin >= 180 ? 12 : 0)
    ),
    0,
    100
  );
  const restBonus =
    input.daysSinceLast !== null ? Math.min(input.daysSinceLast, 5) * 14 : 30;
  const recoveryIndex = clampNum(
    Math.round(100 - loadIndex * 0.72 + restBonus * 0.35),
    5,
    100
  );
  return { loadIndex, recoveryIndex };
}

// ============================================================================
// 6. VARIABLE 6: STEP RESPONSE SR (Vol. 3 §3.7, GA-07)
// ============================================================================

export function computeStepResponseSR(
  srRaw: number | null,
  nEvents: number,
  muBase: number,
  asOf: string,
  options?: { kSR?: number; minEvents?: number; active?: boolean }
): AdnStepResponseResult {
  const kSR = options?.kSR ?? K_24_SR_K;
  const minEvents = options?.minEvents ?? K_24_SR_MIN_EVENTS;

  if (srRaw === null || nEvents < minEvents) {
    return {
      value: null,
      nullReason: 'NO_STEP_EVENTS',
      n: nEvents,
      asOf,
      active: false,
      shrunk: null,
      rel: null,
      nEvents,
    };
  }

  const shrunk = (srRaw * nEvents) / (nEvents + kSR);
  const rel = muBase > 1e-6 ? clampNum(shrunk / muBase, -1, 1) : 0;

  return {
    value: shrunk,
    nullReason: null,
    n: nEvents,
    asOf,
    active: Boolean(options?.active),
    shrunk,
    rel,
    nEvents,
  };
}

// ============================================================================
// 7. THREE-STEP CAPPED PROJECTION ENGINE (Vol. 3 §3.8, GA-08, GA-13, GA-14)
// ============================================================================

export function runAdnProjectionEngine(params: {
  muAdj: number;
  nWindow: number;
  kPrior: number;
  phi: number;
  regime: AdnRegimeResult;
  volatility: AdnVolatilityResult;
  matchup: AdnMatchupResult;
  fatigue: AdnFatigueResult;
  stepResponse: AdnStepResponseResult;
  line?: number;
  weights?: AdnWeights;
  distribution?: 'NEGBIN' | 'POISSON' | 'DP_EXACT' | 'TRUNC_NORMAL';
}): AdnAdjustmentBlock {
  const w = params.weights ?? DEFAULT_LABEL_ONLY_WEIGHTS;
  const Rc = params.regime.clipped ?? 0;
  const Fc = params.fatigue.scaled ?? 0;
  const SRrel = params.stepResponse.active ? (params.stepResponse.rel ?? 0) : 0;
  const Vz = params.volatility.z ?? 0;

  const rawContextTerm = w.betaR * Rc - w.betaF * Fc + w.betaSR * SRrel;
  const contextTerm = clampNum(rawContextTerm, -K_23_MU_CAP, K_23_MU_CAP);
  const contextCapped = Math.abs(rawContextTerm) > K_23_MU_CAP;

  const factorMatchup = params.matchup.factor ?? 1.0;
  const muProj = Math.max(0.01, params.muAdj * factorMatchup * (1 + contextTerm));

  // Step 2: Dispersion (only widens, capped at +25%)
  const sigmaBaseVar =
    params.muAdj * (1 + 1 / Math.max(1, params.nWindow + params.kPrior)) +
    params.phi * params.muAdj * params.muAdj;
  const sigmaBase = Math.sqrt(Math.max(1e-6, sigmaBaseVar));
  const rawSigmaExpand = w.gammaV * Vz + w.gammaF * Fc;
  const sigmaExpand = clampNum(rawSigmaExpand, 0, K_23_SIGMA_CAP);
  const sigmaCapped = rawSigmaExpand > K_23_SIGMA_CAP;
  const sigmaProj = sigmaBase * (1 + sigmaExpand);

  // Step 3: Probability vs line
  const distType = params.distribution ?? 'NEGBIN';
  let lineProbs: CountLineProbs | null = null;
  if (typeof params.line === 'number' && Number.isFinite(params.line)) {
    if (distType === 'NEGBIN') {
      lineProbs = countLineProbs('negbin', params.line, {
        mu: muProj,
        variance: sigmaProj * sigmaProj,
      });
    } else if (distType === 'POISSON') {
      lineProbs = countLineProbs('poisson', params.line, { mu: muProj });
    } else if (distType === 'TRUNC_NORMAL') {
      const z = (params.line - muProj) / Math.max(1e-6, sigmaProj);
      const over = clampNum(1 - normalCdfAtenas(z), 0, 1);
      lineProbs = {
        over,
        push: 0,
        under: 1 - over,
        mean: muProj,
        variance: sigmaProj * sigmaProj,
        distributionUsed: 'poisson',
      };
    }
  }

  const contributions: FactorContribution[] = [
    { variable: 'R', label: 'Régimen (R)', value: params.regime.value ?? 0, effectPct: w.betaR * Rc * 100 },
    { variable: 'V', label: 'Volatilidad (V)', value: params.volatility.value ?? 0, effectPct: w.gammaV * Vz * 100 },
    { variable: 'MATCHUP', label: 'Matchup', value: factorMatchup, effectPct: (factorMatchup - 1) * 100 },
    { variable: 'F', label: 'Fatiga (F)', value: params.fatigue.value ?? 0, effectPct: -w.betaF * Fc * 100 },
    { variable: 'SR', label: 'Step Response (SR)', value: params.stepResponse.shrunk ?? 0, effectPct: w.betaSR * SRrel * 100 },
  ];

  return {
    engineVersion: ATENAS_ENGINE_VERSION,
    muAdj: params.muAdj,
    factorMatchup,
    contextTerm,
    contextCapped,
    muProj,
    sigmaBase,
    sigmaProj,
    sigmaCapped,
    distribution: distType,
    lineProbs,
    weightsStatus: w.status,
    contributions,
  };
}

// ============================================================================
// 8. BILATERAL CUSUM & ADAPTIVE REGIMES V2 (Vol. 3 §3.9, GA-09)
// ============================================================================

export interface CusumResult {
  scorePos: number;
  scoreNeg: number;
  alarm: boolean;
  alarmDirection: 'POS' | 'NEG' | null;
  sustainedCount: number;
}

export function cusumBilateral(
  zValuesOldToNew: number[],
  k = K_11_CUSUM_K,
  h = K_11_CUSUM_H
): CusumResult {
  let sPos = 0;
  let sNeg = 0;
  let sustainedPos = 0;
  let sustainedNeg = 0;
  let alarmDir: 'POS' | 'NEG' | null = null;

  for (const z of zValuesOldToNew) {
    sPos = Math.max(0, sPos + z - k);
    sNeg = Math.max(0, sNeg - z - k);
    if (sPos >= h) {
      sustainedPos++;
      alarmDir = 'POS';
    } else {
      sustainedPos = 0;
    }
    if (sNeg >= h) {
      sustainedNeg++;
      alarmDir = 'NEG';
    } else {
      sustainedNeg = 0;
    }
  }

  const maxSustained = Math.max(sustainedPos, sustainedNeg);
  return {
    scorePos: sPos,
    scoreNeg: sNeg,
    alarm: sPos >= h || sNeg >= h,
    alarmDirection: sPos >= h ? 'POS' : sNeg >= h ? 'NEG' : alarmDir,
    sustainedCount: maxSustained,
  };
}

/** Robust z-score of last observation relative to previous values (median/MAD) */
export function robustZLast(valuesOldToNew: number[]): number {
  if (valuesOldToNew.length < 5) return 0;
  const last = valuesOldToNew[valuesOldToNew.length - 1];
  const ref = valuesOldToNew.slice(-K_13_WINDOW_L);
  const med = median(ref);
  const m = mad(ref, med);
  const scale = 1.4826 * m;
  return scale > 1e-6 ? (last - med) / scale : 0;
}

/** Classify performance regime strictly in Vol. 3 §3.9 priority order (1..7) */
export function classifyAdaptiveRegime(
  valuesOldToNew: number[],
  regimeR: AdnRegimeResult,
  volatilityV: AdnVolatilityResult,
  olsSlopePositive: boolean,
  olsSlopeNegative: boolean
): { regime: PerformanceRegimeId; cusum: CusumResult } {
  const ref = valuesOldToNew.slice(-K_13_WINDOW_L);
  const mu = sampleMean(ref);
  const sd = Math.max(sampleStd(ref, 1), 1e-6);
  const zs = ref.map((x) => (x - mu) / sd);
  const cusum = cusumBilateral(zs);

  const R = regimeR.value ?? 0;
  const Vz = volatilityV.z ?? 0;
  const zLast = robustZLast(valuesOldToNew);

  // 1. STRUCTURAL_SHIFT: sustained CUSUM >= 3 observations
  if (cusum.sustainedCount >= K_33_CUSUM_PERSIST) {
    return { regime: 'STRUCTURAL_SHIFT', cusum };
  }
  // 2. HIGH_VOLATILITY: V_z > 1.0 and |R| <= 0.5
  if (Vz > K_33_VZ_HIGH && Math.abs(R) <= K_12_R_ENTER) {
    return { regime: 'HIGH_VOLATILITY', cusum };
  }
  // 3. SUSTAINED_UPTREND: R > +0.5 and OLS slope > 0
  if (R > K_12_R_ENTER && olsSlopePositive) {
    return { regime: 'SUSTAINED_UPTREND', cusum };
  }
  // 4. SUSTAINED_DOWNTREND: R < -0.5 and OLS slope < 0
  if (R < -K_12_R_ENTER && olsSlopeNegative) {
    return { regime: 'SUSTAINED_DOWNTREND', cusum };
  }
  // 5. POSITIVE_SPIKE: robust z >= +2 and |R| <= 0.5
  if (zLast >= K_33_Z_ROBUST_SPIKE && Math.abs(R) <= K_12_R_ENTER) {
    return { regime: 'POSITIVE_SPIKE', cusum };
  }
  // 6. STATISTICAL_DIP: robust z <= -2 and |R| <= 0.5
  if (zLast <= -K_33_Z_ROBUST_SPIKE && Math.abs(R) <= K_12_R_ENTER) {
    return { regime: 'STATISTICAL_DIP', cusum };
  }
  // 7. STABLE
  return { regime: 'STABLE', cusum };
}

// ============================================================================
// 9. UNIFIED RIVAL TIER (Vol. 3 §3.16)
// ============================================================================

export function mapRankToAtenasTier(rank: number | null | undefined): AtenasRivalTier {
  if (rank === null || rank === undefined || !Number.isFinite(rank) || rank <= 0) return 'T100P';
  if (rank <= 10) return 'T10';
  if (rank <= 20) return 'T20';
  if (rank <= 50) return 'T50';
  if (rank <= 100) return 'T100';
  return 'T100P';
}

/** Build full AdnProfile for one player × metric slice */
export function buildAdnProfileFromMatches(input: {
  playerId: string;
  metricKey: string;
  tour: RapidTour;
  matchesNewestFirst: PlayerMatchPerspective[];
  valuesNewestFirst: number[];
  muPrior: number;
  kPrior: number;
  phi?: number;
  rivalObservedAllowed?: number | null;
  rivalExpectedAllowed?: number | null;
  circuitMean?: number;
  line?: number;
  weights?: AdnWeights;
  asOf?: string;
}): AdnProfile {
  const asOf = input.asOf ?? input.matchesNewestFirst[0]?.date ?? new Date().toISOString().slice(0, 10);
  const valuesOldToNew = [...input.valuesNewestFirst].reverse();
  const n = valuesOldToNew.length;

  const regime = computeRegimeR(valuesOldToNew, asOf, {
    sigmaPrior: Math.sqrt(Math.max(0.25, input.muPrior)),
  });
  const volatility = computeVolatilityV(valuesOldToNew, asOf);
  const windowBias = computeWindowBiasMuAdj(
    valuesOldToNew,
    input.muPrior,
    input.kPrior,
    asOf,
    'matches'
  );

  // Fatigue from actual match durations over 14d rolling window relative to most recent match
  const refTs = input.matchesNewestFirst[0]?.timestamp ?? Date.now();
  const dayMs = 86_400_000;
  const fEvents = input.matchesNewestFirst
    .filter((m) => m.durationMinutes !== null && m.durationMinutes > 0 && m.durationMinutes < 720)
    .map((m) => ({
      hours: (m.durationMinutes ?? 0) / 60,
      ageDays: Math.max(0, (refTs - m.timestamp) / dayMs),
    }));
  const fatigue = computeExponentialFatigueF(fEvents, asOf);

  const stepResponse = computeStepResponseSR(null, 0, windowBias.value ?? input.muPrior, asOf);
  const matchup = computeMatchupFactor(
    input.rivalObservedAllowed ?? null,
    input.rivalExpectedAllowed ?? null,
    input.circuitMean ?? input.muPrior,
    asOf,
    { alpha: input.weights?.alpha ?? K_17_MATCHUP_ALPHA }
  );

  // Compute OLS slope over last 12 matches to feed regime classification
  const slopeSlice = valuesOldToNew.slice(-12);
  let slope = 0;
  if (slopeSlice.length >= 2) {
    const xm = (slopeSlice.length - 1) / 2;
    const ym = sampleMean(slopeSlice);
    let num = 0;
    let den = 0;
    for (let i = 0; i < slopeSlice.length; i++) {
      num += (i - xm) * (slopeSlice[i] - ym);
      den += (i - xm) * (i - xm);
    }
    slope = den > 0 ? num / den : 0;
  }

  const { regime: regimeId, cusum } = classifyAdaptiveRegime(
    valuesOldToNew,
    regime,
    volatility,
    slope > 0.02,
    slope < -0.02
  );

  const adjustment = runAdnProjectionEngine({
    muAdj: windowBias.value ?? input.muPrior,
    nWindow: n,
    kPrior: input.kPrior,
    phi: input.phi ?? 0.16,
    regime,
    volatility,
    matchup,
    fatigue,
    stepResponse,
    line: input.line,
    weights: input.weights ?? DEFAULT_LABEL_ONLY_WEIGHTS,
    distribution: 'NEGBIN',
  });

  return {
    playerId: input.playerId,
    metricKey: input.metricKey,
    tour: input.tour,
    asOf,
    regime,
    volatility,
    windowBias,
    matchup,
    fatigue,
    stepResponse,
    regimeId,
    cusumAlarm: cusum.alarm,
    cusumScorePos: cusum.scorePos,
    cusumScoreNeg: cusum.scoreNeg,
    adjustment,
  };
}
