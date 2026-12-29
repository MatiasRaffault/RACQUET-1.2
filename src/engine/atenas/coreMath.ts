import {
  ATENAS_CONSTANTS,
  RULESETS,
  type Ruleset,
} from './constants';

const {
  K_01_GAMMA_BC,
  K_02_P_MIN,
  K_02_P_MAX,
  K_07_ELO_K_BASE,
  K_07_ELO_K_BONUS,
  K_07_ELO_K_DECAY,
  K_08_ELO_MULT_DEFAULT,
  K_08_ELO_MULT_G,
  K_08_ELO_MULT_MF,
  K_09_ELO_SCALE,
  K_26_Q_FDR,
  K_26_Z_WILSON,
  K_27_KELLY_FRACTION,
  K_35_ACE_DF_K,
} = ATENAS_CONSTANTS;

export function clampNum(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

// ============================================================================
// 1. DETERMINISTIC PRNG (FNV-1a -> Mulberry32, Vol. 2 §2.13)
// ============================================================================

export function fnv1aHash(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================================
// 2. GAME HOLD & EXPECTED POINTS (Vol. 2 §2.1, GT-01)
// ============================================================================

/** Exact closed-form game hold probability (standard advantage scoring) */
export function gameHoldClosed(p: number): number {
  const q = 1 - p;
  return (
    Math.pow(p, 4) * (1 + 4 * q + 10 * q * q) +
    20 * Math.pow(p, 3) * Math.pow(q, 3) * ((p * p) / (p * p + q * q))
  );
}

/** Exact closed-form game hold probability (no-ad deciding point at 40-40) */
export function gameHoldNoAd(p: number): number {
  const q = 1 - p;
  return Math.pow(p, 4) * (1 + 4 * q + 10 * q * q) + 20 * Math.pow(p, 3) * Math.pow(q, 3) * p;
}

/** Dynamic programming verification of game hold probability */
export function gameHoldDp(p: number, noAd = false): number {
  const q = 1 - p;
  const deuce = noAd ? p : (p * p) / (p * p + q * q);
  const memo = new Float64Array(16).fill(-1);
  const f = (x: number, y: number): number => {
    if (x === 4) return 1.0;
    if (y === 4) return 0.0;
    if (x === 3 && y === 3) return deuce;
    const idx = x * 4 + y;
    if (memo[idx] >= 0) return memo[idx];
    const v = p * f(x + 1, y) + q * f(x, y + 1);
    memo[idx] = v;
    return v;
  };
  return f(0, 0);
}

/** Expected points per service game (DP with exact deuce closure 2/(1-2pq)) */
export function gameExpectedPoints(p: number, noAd = false): number {
  const q = 1 - p;
  const eDeuce = noAd ? 1.0 : 2.0 / (1.0 - 2 * p * q);
  const memo = new Float64Array(16).fill(-1);
  const e = (x: number, y: number): number => {
    if (x === 4 || y === 4) return 0.0;
    if (x === 3 && y === 3) return eDeuce;
    const idx = x * 4 + y;
    if (memo[idx] >= 0) return memo[idx];
    const v = 1.0 + p * e(x + 1, y) + q * e(x, y + 1);
    memo[idx] = v;
    return v;
  };
  return e(0, 0);
}

// ============================================================================
// 3. TIE-BREAK, SET & MATCH EXACT DP (Vol. 2 §2.2–2.5, GT-02..GT-05)
// ============================================================================

/** Exact DP tie-break win probability for Player A (first: 0 = A, 1 = B) */
export function tieBreakWinProb(a: number, b: number, first: 0 | 1 = 0, target = 7): number {
  const tie = (a * (1 - b)) / (a * (1 - b) + (1 - a) * b);
  const dim = target + 1;
  const memo = new Float64Array(dim * dim).fill(-1);

  const server = (n: number): 0 | 1 => {
    return Math.floor((n + 1) / 2) % 2 === 0 ? first : (1 - first as 0 | 1);
  };

  const f = (x: number, y: number): number => {
    if (x >= target && x - y >= 2) return 1.0;
    if (y >= target && y - x >= 2) return 0.0;
    if (x === target - 1 && y === target - 1) return tie;
    const idx = x * dim + y;
    if (memo[idx] >= 0) return memo[idx];
    const pa = server(x + y) === 0 ? a : 1 - b;
    const v = pa * f(x + 1, y) + (1 - pa) * f(x, y + 1);
    memo[idx] = v;
    return v;
  };

  return f(0, 0);
}

/** Outcome key format for exact set distribution: winner|gA|gB|tb|nextFirst */
export interface SetOutcome {
  winner: 0 | 1;
  gA: number;
  gB: number;
  tb: 0 | 1;
  nextFirst: 0 | 1;
  prob: number;
}

/**
 * Exact set outcome distribution via DP.
 * Supports standard TB sets (TB7, TB10, Fast4), no-ad scoring, and exact geometric closure for advantage final sets.
 */
export function setOutcomesDist(
  a: number,
  b: number,
  first: 0 | 1 = 0,
  options?: {
    targetGames?: 4 | 6;
    tbTarget?: number;
    tbAtGames?: number;
    advantage?: boolean;
    noAd?: boolean;
  }
): SetOutcome[] {
  const targetGames = options?.targetGames ?? 6;
  const tbTarget = options?.tbTarget ?? 7;
  const tbAtGames = options?.tbAtGames ?? targetGames;
  const advantage = options?.advantage ?? false;
  const noAd = options?.noAd ?? false;

  const hA = noAd ? gameHoldNoAd(a) : gameHoldClosed(a);
  const hB = noAd ? gameHoldNoAd(b) : gameHoldClosed(b);
  const acc = new Map<string, { winner: 0 | 1; gA: number; gB: number; tb: 0 | 1; nextFirst: 0 | 1; prob: number }>();

  const add = (winner: 0 | 1, gA: number, gB: number, tb: 0 | 1, prob: number) => {
    if (prob <= 0) return;
    const n = gA + gB;
    const nextFirst: 0 | 1 = n % 2 === 0 ? first : (1 - first as 0 | 1);
    const key = `${winner}|${gA}|${gB}|${tb}|${nextFirst}`;
    const prev = acc.get(key);
    if (prev) prev.prob += prob;
    else acc.set(key, { winner, gA, gB, tb, nextFirst, prob });
  };

  // Exact advantage-set closure from (tbAtGames, tbAtGames)
  const advantagePairWinA = (hA * (1 - hB)) / (hA * (1 - hB) + (1 - hA) * hB);
  const advantagePairStay = hA * hB + (1 - hA) * (1 - hB);

  const visited = new Map<string, Array<[0 | 1, number, number, 0 | 1, number]>>();
  const rec = (gA: number, gB: number, srv: 0 | 1): Array<[0 | 1, number, number, 0 | 1, number]> => {
    if (gA >= targetGames && gA - gB >= 2) return [[0, gA, gB, 0, 1.0]];
    if (gB >= targetGames && gB - gA >= 2) return [[1, gA, gB, 0, 1.0]];

    if (gA === tbAtGames && gB === tbAtGames) {
      if (advantage) {
        // Closed-form exact win prob + expected extra games truncated gracefully at tail < 1e-12
        const out: Array<[0 | 1, number, number, 0 | 1, number]> = [];
        let pReach = 1.0;
        let k = 0;
        const pWinPair = hA * (1 - hB);
        const pLosePair = (1 - hA) * hB;
        while (pReach > 1e-12 && k < 80) {
          out.push([0, tbAtGames + k + 2, tbAtGames + k, 0, pReach * pWinPair]);
          out.push([1, tbAtGames + k, tbAtGames + k + 2, 0, pReach * pLosePair]);
          pReach *= advantagePairStay;
          k++;
        }
        if (pReach > 0) {
          out.push([0, tbAtGames + k + 2, tbAtGames + k, 0, pReach * advantagePairWinA]);
          out.push([1, tbAtGames + k, tbAtGames + k + 2, 0, pReach * (1 - advantagePairWinA)]);
        }
        return out;
      }
      const pA = tieBreakWinProb(a, b, srv, tbTarget);
      return [
        [0, gA + 1, gB, 1, pA],
        [1, gA, gB + 1, 1, 1 - pA],
      ];
    }

    const key = `${gA}|${gB}|${srv}`;
    const hit = visited.get(key);
    if (hit) return hit;

    const pAGame = srv === 0 ? hA : 1 - hB;
    const nextSrv = (1 - srv) as 0 | 1;
    const merged = new Map<string, [0 | 1, number, number, 0 | 1, number]>();

    const push = (list: Array<[0 | 1, number, number, 0 | 1, number]>, mult: number) => {
      for (const [w, ga, gb, tb, pr] of list) {
        const mk = `${w}|${ga}|${gb}|${tb}`;
        const prev = merged.get(mk);
        if (prev) prev[4] += pr * mult;
        else merged.set(mk, [w, ga, gb, tb, pr * mult]);
      }
    };

    push(rec(gA + 1, gB, nextSrv), pAGame);
    push(rec(gA, gB + 1, nextSrv), 1 - pAGame);

    const res = Array.from(merged.values());
    visited.set(key, res);
    return res;
  };

  for (const [w, ga, gb, tb, pr] of rec(0, 0, first)) {
    add(w, ga, gb, tb, pr);
  }
  return Array.from(acc.values());
}

/** Exact match distribution entry */
export interface MatchOutcome {
  winner: 0 | 1;
  setsA: number;
  setsB: number;
  gamesA: number;
  gamesB: number;
  totalGames: number;
  tiebreaks: number;
  wonFirstSet: 0 | 1;
  bagelWonA: 0 | 1;
  prob: number;
}

/** Exact joint match distribution via DP (Vol. 2 §2.4–2.5) */
export function matchDist(
  a: number,
  b: number,
  first: 0 | 1 = 0,
  ruleset: Ruleset = RULESETS.BO3_TB7_FINALTB7
): MatchOutcome[] {
  const bestOf = ruleset.bestOf;
  const need = Math.floor(bestOf / 2) + 1;

  const regCache: [SetOutcome[] | null, SetOutcome[] | null] = [null, null];
  const finCache: [SetOutcome[] | null, SetOutcome[] | null] = [null, null];

  const getSetDist = (srv: 0 | 1, isFinal: boolean): SetOutcome[] => {
    if (isFinal) {
      if (!finCache[srv]) {
        if (ruleset.finalSetFormat === 'MATCH_TB10') {
          const pA = tieBreakWinProb(a, b, srv, ruleset.finalSetTbTarget ?? 10);
          finCache[srv] = [
            { winner: 0, gA: 1, gB: 0, tb: 1, nextFirst: srv, prob: pA },
            { winner: 1, gA: 0, gB: 1, tb: 1, nextFirst: srv, prob: 1 - pA },
          ];
        } else {
          finCache[srv] = setOutcomesDist(a, b, srv, {
            targetGames: ruleset.setTargetGames,
            tbTarget: ruleset.finalSetTbTarget ?? ruleset.tbTarget,
            tbAtGames: ruleset.finalSetTbAtGames ?? ruleset.setTargetGames,
            advantage: ruleset.finalSetRule === 'ADVANTAGE',
            noAd: ruleset.noAdScoring,
          });
        }
      }
      return finCache[srv]!;
    }
    if (!regCache[srv]) {
      regCache[srv] = setOutcomesDist(a, b, srv, {
        targetGames: ruleset.setTargetGames,
        tbTarget: ruleset.tbTarget,
        tbAtGames: ruleset.setTargetGames,
        advantage: false,
        noAd: ruleset.noAdScoring,
      });
    }
    return regCache[srv]!;
  };

  // Encode exact state: (sA, sB, f, wonFirstSet)
  // Accumulate over joint (winner, setsA, setsB, gamesA, gamesB, tiebreaks, wonFirstSet, bagelWonA)
  const memo = new Map<string, MatchOutcome[]>();

  const rec = (sA: number, sB: number, f: 0 | 1, firstSetW: 0 | 1 | -1): MatchOutcome[] => {
    if (sA === need) {
      return [
        {
          winner: 0,
          setsA: sA,
          setsB: sB,
          gamesA: 0,
          gamesB: 0,
          totalGames: 0,
          tiebreaks: 0,
          wonFirstSet: firstSetW === 0 ? 1 : 0,
          bagelWonA: 0,
          prob: 1.0,
        },
      ];
    }
    if (sB === need) {
      return [
        {
          winner: 1,
          setsA: sA,
          setsB: sB,
          gamesA: 0,
          gamesB: 0,
          totalGames: 0,
          tiebreaks: 0,
          wonFirstSet: firstSetW === 0 ? 1 : 0,
          bagelWonA: 0,
          prob: 1.0,
        },
      ];
    }

    const key = `${sA}|${sB}|${f}|${firstSetW}`;
    const hit = memo.get(key);
    if (hit) return hit;

    const isFinal = sA === need - 1 && sB === need - 1;
    const sOutcomes = getSetDist(f, isFinal);
    const out = new Map<string, MatchOutcome>();

    for (const so of sOutcomes) {
      const nsA = sA + (so.winner === 0 ? 1 : 0);
      const nsB = sB + (so.winner === 1 ? 1 : 0);
      const nfs = firstSetW === -1 ? so.winner : firstSetW;
      const isBagelA = so.winner === 0 && so.gB === 0 ? 1 : 0;
      const tails = rec(nsA, nsB, so.nextFirst, nfs);

      for (const t of tails) {
        const gA = t.gamesA + so.gA;
        const gB = t.gamesB + so.gB;
        const tb = t.tiebreaks + so.tb;
        const bag = t.bagelWonA || isBagelA ? 1 : 0;
        const ok = `${t.winner}|${t.setsA}|${t.setsB}|${gA}|${gB}|${tb}|${t.wonFirstSet}|${bag}`;
        const pr = so.prob * t.prob;
        const prev = out.get(ok);
        if (prev) prev.prob += pr;
        else {
          out.set(ok, {
            winner: t.winner,
            setsA: t.setsA,
            setsB: t.setsB,
            gamesA: gA,
            gamesB: gB,
            totalGames: gA + gB,
            tiebreaks: tb,
            wonFirstSet: t.wonFirstSet,
            bagelWonA: bag as 0 | 1,
            prob: pr,
          });
        }
      }
    }

    const res = Array.from(out.values());
    memo.set(key, res);
    return res;
  };

  return rec(0, 0, first, -1);
}

export interface MatchSummary {
  totalProb: number;
  pA: number;
  pB: number;
  expectedGames: number;
  stdGames: number;
  expectedGamesA: number;
  expectedGamesB: number;
  expectedHandicapA: number;
  expectedSets: number;
  expectedFirstSetGames: number;
  expectedTb: number;
  pAtLeastOneTb: number;
  pWinASetA: number;
  pWinFirstSetA: number;
  pStraightSetsA: number;
  pWinBagelA: number;
  pWinFromBehindA: number;
  pDecider: number;
  modeGames: number;
  p10Games: number;
  p50Games: number;
  p90Games: number;
  pOverLine?: number;
  pPushLine?: number;
  pUnderLine?: number;
}

function summarizeSingleDist(
  dist: MatchOutcome[],
  expectedFirstSetGames: number,
  lineGames?: number
): MatchSummary {
  let totalProb = 0;
  let pA = 0;
  let eg = 0;
  let eg2 = 0;
  let egA = 0;
  let egB = 0;
  let es = 0;
  let etb = 0;
  let pTb = 0;
  let pWinASetA = 0;
  let pWinFirstSetA = 0;
  let pStraightSetsA = 0;
  let pWinBagelA = 0;
  let pWinFromBehindA = 0;
  let pDecider = 0;
  let bestOfMax = 0;
  let pOver = 0;
  let pPush = 0;
  let pUnder = 0;

  const gamesPmf = new Map<number, number>();
  for (const o of dist) {
    totalProb += o.prob;
    if (o.setsA + o.setsB > bestOfMax) bestOfMax = o.setsA + o.setsB;
  }

  for (const o of dist) {
    const pr = o.prob;
    if (o.winner === 0) pA += pr;
    eg += pr * o.totalGames;
    eg2 += pr * o.totalGames * o.totalGames;
    egA += pr * o.gamesA;
    egB += pr * o.gamesB;
    es += pr * (o.setsA + o.setsB);
    etb += pr * o.tiebreaks;
    if (o.tiebreaks >= 1) pTb += pr;
    if (o.setsA >= 1) pWinASetA += pr;
    if (o.wonFirstSet === 1) pWinFirstSetA += pr;
    if (o.winner === 0 && o.setsB === 0) pStraightSetsA += pr;
    if (o.bagelWonA === 1) pWinBagelA += pr;
    if (o.winner === 0 && o.wonFirstSet === 0) pWinFromBehindA += pr;
    if (o.setsA + o.setsB === bestOfMax) pDecider += pr;
    gamesPmf.set(o.totalGames, (gamesPmf.get(o.totalGames) ?? 0) + pr);

    if (lineGames !== undefined) {
      if (o.totalGames > lineGames + 1e-9) pOver += pr;
      else if (Math.abs(o.totalGames - lineGames) <= 1e-9) pPush += pr;
      else pUnder += pr;
    }
  }

  const varGames = Math.max(0, eg2 - eg * eg);
  const stdGames = Math.sqrt(varGames);

  const sortedG = Array.from(gamesPmf.entries()).sort((x, y) => x[0] - y[0]);
  let modeGames = 0;
  let modeProb = -1;
  let cum = 0;
  let p10 = sortedG[0]?.[0] ?? 0;
  let p50 = sortedG[0]?.[0] ?? 0;
  let p90 = sortedG[0]?.[0] ?? 0;
  let got10 = false;
  let got50 = false;
  let got90 = false;

  for (const [g, pr] of sortedG) {
    if (pr > modeProb) {
      modeProb = pr;
      modeGames = g;
    }
    cum += pr;
    if (!got10 && cum >= 0.1) { p10 = g; got10 = true; }
    if (!got50 && cum >= 0.5) { p50 = g; got50 = true; }
    if (!got90 && cum >= 0.9) { p90 = g; got90 = true; }
  }

  return {
    totalProb,
    pA,
    pB: 1 - pA,
    expectedGames: eg,
    stdGames,
    expectedGamesA: egA,
    expectedGamesB: egB,
    expectedHandicapA: egA - egB,
    expectedSets: es,
    expectedFirstSetGames,
    expectedTb: etb,
    pAtLeastOneTb: pTb,
    pWinASetA,
    pWinFirstSetA,
    pStraightSetsA,
    pWinBagelA,
    pWinFromBehindA,
    pDecider,
    modeGames,
    p10Games: p10,
    p50Games: p50,
    p90Games: p90,
    pOverLine: lineGames !== undefined ? pOver : undefined,
    pPushLine: lineGames !== undefined ? pPush : undefined,
    pUnderLine: lineGames !== undefined ? pUnder : undefined,
  };
}

/**
 * Exact match summary averaged 50/50 over first server when unknown (Vol. 2 §2.4).
 */
export function summarizeMatch(
  a: number,
  b: number,
  options?: {
    firstServer?: 0 | 1 | 'average';
    ruleset?: Ruleset;
    lineGames?: number;
  }
): MatchSummary {
  const firstServer = options?.firstServer ?? 'average';
  const ruleset = options?.ruleset ?? RULESETS.BO3_TB7_FINALTB7;
  const lineGames = options?.lineGames;

  const setExpGames = (srv: 0 | 1) =>
    setOutcomesDist(a, b, srv, {
      targetGames: ruleset.setTargetGames,
      tbTarget: ruleset.tbTarget,
      tbAtGames: ruleset.setTargetGames,
      noAd: ruleset.noAdScoring,
    }).reduce((acc, s) => acc + s.prob * (s.gA + s.gB), 0);

  if (firstServer === 0 || firstServer === 1) {
    const dist = matchDist(a, b, firstServer, ruleset);
    return summarizeSingleDist(dist, setExpGames(firstServer), lineGames);
  }

  const dist0 = matchDist(a, b, 0, ruleset);
  const dist1 = matchDist(a, b, 1, ruleset);
  const combined: MatchOutcome[] = [
    ...dist0.map((o) => ({ ...o, prob: o.prob * 0.5 })),
    ...dist1.map((o) => ({ ...o, prob: o.prob * 0.5 })),
  ];
  const e1 = 0.5 * setExpGames(0) + 0.5 * setExpGames(1);
  return summarizeSingleDist(combined, e1, lineGames);
}

/** Exact marginal distribution over any scalar outcome extracted from matchDist */
export function exactMarginOverLine(
  dist: MatchOutcome[],
  extractor: (o: MatchOutcome) => number,
  line: number,
  isHandicap = false
): { over: number; push: number; under: number; mean: number; std: number } {
  let over = 0;
  let push = 0;
  let under = 0;
  let mean = 0;
  let m2 = 0;

  for (const o of dist) {
    const x = extractor(o);
    mean += o.prob * x;
    m2 += o.prob * x * x;
    const diff = isHandicap ? x + line : x - line;
    if (diff > 1e-9) over += o.prob;
    else if (Math.abs(diff) <= 1e-9) push += o.prob;
    else under += o.prob;
  }

  return {
    over,
    push,
    under,
    mean,
    std: Math.sqrt(Math.max(0, m2 - mean * mean)),
  };
}

/** Exact first break probability with serve order (Vol. 2 §2.10.3, GT-14) */
export function firstBreakProb(
  hA: number,
  hB: number,
  aFirst: boolean | 'average' = 'average'
): number {
  const den = 1 - hA * hB;
  if (den < 1e-9) return 0.5;
  const pIfAFirst = (hA * (1 - hB)) / den;
  const pIfBFirst = (1 - hB) / den;
  if (aFirst === true) return pIfAFirst;
  if (aFirst === false) return pIfBFirst;
  return 0.5 * (pIfAFirst + pIfBFirst);
}

// ============================================================================
// 4. BARNETT-CLARKE & OPPONENT ADJUSTMENTS (Vol. 2 §2.6, GT-06, GT-19)
// ============================================================================

let _k02ClampCount = 0;
export function getK02ClampActivations(): number {
  return _k02ClampCount;
}
export function resetK02ClampActivations(): void {
  _k02ClampCount = 0;
}

export function barnettClarke(
  fI: number,
  gJ: number,
  fT: number,
  gT: number,
  gamma = K_01_GAMMA_BC,
  applySafetyClamp = true
): number {
  const raw = fT + (fI - fT) - gamma * (gJ - gT);
  if (!applySafetyClamp) return raw;
  const clamped = clampNum(raw, K_02_P_MIN, K_02_P_MAX);
  if (clamped !== raw) _k02ClampCount++;
  return clamped;
}

/** Canonical additive SPW opponent adjustment (inverse of Barnett-Clarke, GT-19) */
export function spwAdjAdditive(spwMatch: number, rivalRpwMatch: number, gTour: number): number {
  return clampNum(spwMatch + (rivalRpwMatch - gTour), 0.2, 0.98);
}

/** Canonical additive RPW opponent adjustment (inverse of Barnett-Clarke, GT-19) */
export function rpwAdjAdditive(rpwMatch: number, rivalSpwMatch: number, fTour: number): number {
  return clampNum(rpwMatch + (rivalSpwMatch - fTour), 0.05, 0.85);
}

// ============================================================================
// 5. EMPIRICAL-BAYES SHRINKAGE & DECAY (Vol. 2 §2.7, GT-07)
// ============================================================================

export function betaBinomialPriorStrength(theta0: number, betweenSd: number): number {
  if (betweenSd <= 1e-6) return 1e6;
  return Math.max(0, (theta0 * (1 - theta0)) / (betweenSd * betweenSd) - 1);
}

export function gammaPoissonPriorStrength(mu0: number, betweenSd: number): number {
  if (betweenSd <= 1e-6) return 1e6;
  return Math.max(0, mu0 / (betweenSd * betweenSd));
}

export function shrinkRate(x: number, n: number, theta0: number, k: number): number {
  if (n + k <= 0) return theta0;
  return (x + k * theta0) / (n + k);
}

export function shrinkCount(sumX: number, n: number, mu0: number, k: number): number {
  if (n + k <= 0) return mu0;
  return (sumX + k * mu0) / (n + k);
}

/** Shrunk Ace/DF ratio (K-35, Vol. 4 §4.4) */
export function shrinkAceDfRatio(aces: number, df: number, k = K_35_ACE_DF_K): number {
  return (aces + k) / (df + k);
}

export function decayWeight(deltaDays: number, halfLifeDays: number): number {
  if (halfLifeDays <= 0) return 1;
  return Math.pow(0.5, Math.max(0, deltaDays) / halfLifeDays);
}

/** Effective sample size (Kish formula) */
export function effectiveSampleSize(weights: number[]): number {
  if (weights.length === 0) return 0;
  let sumW = 0;
  let sumW2 = 0;
  for (const w of weights) {
    sumW += w;
    sumW2 += w * w;
  }
  return sumW2 > 1e-12 ? (sumW * sumW) / sumW2 : 0;
}

/** Theoretical continuous-rate ESS: 2 * lambda_per_day * halfLifeDays / ln(2) */
export function theoreticalEss(matchesPerDay: number, halfLifeDays: number): number {
  return (2 * matchesPerDay * halfLifeDays) / Math.LN2;
}

// ============================================================================
// 6. GAUSS-HERMITE QUADRATURE MIXTURE OVER (a, b) (Vol. 2 §2.8)
// ============================================================================

/** Exact 15-point physicist's Gauss-Hermite nodes and weights (weight exp(-x^2)) */
const GH_15_NODES = [
  -4.499990707309392, -3.6699503734044525, -2.967166927905603, -2.3257324861738577,
  -1.7199925751864889, -1.1361155852109206, -0.5650695832555757, 0.0,
  0.5650695832555757, 1.1361155852109206, 1.7199925751864889, 2.3257324861738577,
  2.967166927905603, 3.6699503734044525, 4.499990707309392,
];

const GH_15_WEIGHTS = [
  1.522475804253517e-9, 1.059115547711067e-6, 1.000044412325e-4, 2.778068842912776e-3,
  3.078003387254608e-2, 1.584889157959357e-1, 4.120286874988986e-1, 5.641003087264175e-1,
  4.120286874988986e-1, 1.584889157959357e-1, 3.078003387254608e-2, 2.778068842912776e-3,
  1.000044412325e-4, 1.059115547711067e-6, 1.522475804253517e-9,
];

const GH_7_NODES = [
  -2.6519613568352334, -1.6735516287674714, -0.8162878828589647, 0.0,
  0.8162878828589647, 1.6735516287674714, 2.6519613568352334,
];

const GH_7_WEIGHTS = [
  9.717812450995192e-4, 5.451558281912703e-2, 4.256072526101278e-1, 8.102646175568073e-1,
  4.256072526101278e-1, 5.451558281912703e-2, 9.717812450995192e-4,
];

export interface MixtureMatchSummary extends MatchSummary {
  epistemicSdPA: number;
  pA_p05: number;
  pA_p95: number;
  quadraturePoints: number;
}

/**
 * Integrates exact DP over parameter uncertainty N(aMean, aSd^2) x N(bMean, bSd^2)
 * using deterministic Gauss-Hermite quadrature (15x15 = 225 nodes by default, or fast 7x7 = 49 for UI).
 */
export function summarizeMatchWithUncertainty(
  aMean: number,
  bMean: number,
  aSd: number,
  bSd: number,
  options?: {
    firstServer?: 0 | 1 | 'average';
    ruleset?: Ruleset;
    lineGames?: number;
    fast?: boolean;
  }
): MixtureMatchSummary {
  const nodes = options?.fast ? GH_7_NODES : GH_15_NODES;
  const weights = options?.fast ? GH_7_WEIGHTS : GH_15_WEIGHTS;
  const invSqrtPi = 1 / Math.sqrt(Math.PI);

  let totalW = 0;
  let pA = 0;
  let pA2 = 0;
  let eg = 0;
  let eg2 = 0;
  let egA = 0;
  let egB = 0;
  let es = 0;
  let e1 = 0;
  let etb = 0;
  let pTb = 0;
  let pWinASetA = 0;
  let pWinFirstSetA = 0;
  let pStraightSetsA = 0;
  let pWinBagelA = 0;
  let pWinFromBehindA = 0;
  let pDecider = 0;
  let pOver = 0;
  let pPush = 0;
  let pUnder = 0;

  const pASamples: Array<{ p: number; w: number }> = [];

  for (let i = 0; i < nodes.length; i++) {
    const ai = clampNum(aMean + Math.SQRT2 * aSd * nodes[i], K_02_P_MIN, K_02_P_MAX);
    const wi = weights[i] * invSqrtPi;
    for (let j = 0; j < nodes.length; j++) {
      const bj = clampNum(bMean + Math.SQRT2 * bSd * nodes[j], K_02_P_MIN, K_02_P_MAX);
      const wj = weights[j] * invSqrtPi;
      const w = wi * wj;
      if (w < 1e-12) continue;

      const s = summarizeMatch(ai, bj, {
        firstServer: options?.firstServer,
        ruleset: options?.ruleset,
        lineGames: options?.lineGames,
      });

      totalW += w;
      pA += w * s.pA;
      pA2 += w * s.pA * s.pA;
      eg += w * s.expectedGames;
      eg2 += w * (s.stdGames * s.stdGames + s.expectedGames * s.expectedGames);
      egA += w * s.expectedGamesA;
      egB += w * s.expectedGamesB;
      es += w * s.expectedSets;
      e1 += w * s.expectedFirstSetGames;
      etb += w * s.expectedTb;
      pTb += w * s.pAtLeastOneTb;
      pWinASetA += w * s.pWinASetA;
      pWinFirstSetA += w * s.pWinFirstSetA;
      pStraightSetsA += w * s.pStraightSetsA;
      pWinBagelA += w * s.pWinBagelA;
      pWinFromBehindA += w * s.pWinFromBehindA;
      pDecider += w * s.pDecider;
      if (options?.lineGames !== undefined) {
        pOver += w * (s.pOverLine ?? 0);
        pPush += w * (s.pPushLine ?? 0);
        pUnder += w * (s.pUnderLine ?? 0);
      }
      pASamples.push({ p: s.pA, w });
    }
  }

  pASamples.sort((x, y) => x.p - y.p);
  let cum = 0;
  let p05 = pASamples[0]?.p ?? pA;
  let p95 = pASamples[pASamples.length - 1]?.p ?? pA;
  let got05 = false;
  for (const item of pASamples) {
    cum += item.w / totalW;
    if (!got05 && cum >= 0.05) { p05 = item.p; got05 = true; }
    if (cum >= 0.95) { p95 = item.p; break; }
  }

  const mPA = pA / totalW;
  const mEg = eg / totalW;
  const epistemicSdPA = Math.sqrt(Math.max(0, pA2 / totalW - mPA * mPA));

  return {
    totalProb: totalW,
    pA: mPA,
    pB: 1 - mPA,
    expectedGames: mEg,
    stdGames: Math.sqrt(Math.max(0, eg2 / totalW - mEg * mEg)),
    expectedGamesA: egA / totalW,
    expectedGamesB: egB / totalW,
    expectedHandicapA: (egA - egB) / totalW,
    expectedSets: es / totalW,
    expectedFirstSetGames: e1 / totalW,
    expectedTb: etb / totalW,
    pAtLeastOneTb: pTb / totalW,
    pWinASetA: pWinASetA / totalW,
    pWinFirstSetA: pWinFirstSetA / totalW,
    pStraightSetsA: pStraightSetsA / totalW,
    pWinBagelA: pWinBagelA / totalW,
    pWinFromBehindA: pWinFromBehindA / totalW,
    pDecider: pDecider / totalW,
    modeGames: Math.round(mEg),
    p10Games: Math.round(mEg - 1.28 * Math.sqrt(Math.max(0, eg2 / totalW - mEg * mEg))),
    p50Games: Math.round(mEg),
    p90Games: Math.round(mEg + 1.28 * Math.sqrt(Math.max(0, eg2 / totalW - mEg * mEg))),
    pOverLine: options?.lineGames !== undefined ? pOver / totalW : undefined,
    pPushLine: options?.lineGames !== undefined ? pPush / totalW : undefined,
    pUnderLine: options?.lineGames !== undefined ? pUnder / totalW : undefined,
    epistemicSdPA,
    pA_p05: p05,
    pA_p95: p95,
    quadraturePoints: nodes.length * nodes.length,
  };
}

// ============================================================================
// 7. UNIFIED ELO (Vol. 2 §2.9, GT-09, D-02/D-03 fixes)
// ============================================================================

export function eloExpect(rSelf: number, rOpp: number): number {
  return 1.0 / (1.0 + Math.pow(10, (rOpp - rSelf) / K_09_ELO_SCALE));
}

export function eloK(nMatches: number): number {
  return K_07_ELO_K_BASE + K_07_ELO_K_BONUS * Math.exp(-Math.max(0, nMatches) / K_07_ELO_K_DECAY);
}

export function eloLevelMultiplier(level: string): number {
  const L = level.toUpperCase();
  if (L === 'G') return K_08_ELO_MULT_G;
  if (L === 'M' || L === 'PM' || L === 'F') return K_08_ELO_MULT_MF;
  return K_08_ELO_MULT_DEFAULT;
}

export function eloUpdate(
  rWinner: number,
  rLoser: number,
  kEff: number
): { winnerAfter: number; loserAfter: number; eWinner: number } {
  const eWinner = eloExpect(rWinner, rLoser);
  const delta = kEff * (1 - eWinner);
  return {
    winnerAfter: rWinner + delta,
    loserAfter: rLoser - delta,
    eWinner,
  };
}

export function eloSurfaceBlend(rSurface: number, rGeneral: number, nSurface: number): number {
  const w = nSurface / (nSurface + ATENAS_CONSTANTS.K_06_ELO_N0_SURFACE);
  return w * rSurface + (1 - w) * rGeneral;
}

// ============================================================================
// 8. DISCRETE COUNT DISTRIBUTIONS (Vol. 2 §2.10.1, GT-10)
// ============================================================================

/** Log-Gamma via Lanczos approximation (accurate to ~1e-13) */
function logGamma(z: number): number {
  const g = 7;
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const zm = z - 1;
  let x = c[0];
  for (let i = 1; i < g + 2; i++) {
    x += c[i] / (zm + i);
  }
  const t = zm + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm + 0.5) * Math.log(t) - t + Math.log(x);
}

function poissonPmf(k: number, mu: number): number {
  if (k < 0 || mu <= 0) return k === 0 ? 1 : 0;
  return Math.exp(k * Math.log(mu) - mu - logGamma(k + 1));
}

function negBinPmf(k: number, r: number, p: number): number {
  if (k < 0) return 0;
  return Math.exp(
    logGamma(k + r) - logGamma(r) - logGamma(k + 1) + r * Math.log(p) + k * Math.log(1 - p)
  );
}

function binomPmf(k: number, n: number, p: number): number {
  if (k < 0 || k > n) return 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  return Math.exp(
    logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1) + k * Math.log(p) + (n - k) * Math.log(1 - p)
  );
}

function betaBinomPmf(k: number, n: number, alpha: number, beta: number): number {
  if (k < 0 || k > n) return 0;
  return Math.exp(
    logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1) +
    logGamma(k + alpha) + logGamma(n - k + beta) - logGamma(n + alpha + beta) -
    (logGamma(alpha) + logGamma(beta) - logGamma(alpha + beta))
  );
}

export interface CountLineProbs {
  over: number;
  push: number;
  under: number;
  mean: number;
  variance: number;
  distributionUsed: 'poisson' | 'negbin' | 'binom' | 'betabinom';
  r?: number;
  p?: number;
}

/** Exact Negative Binomial parameters by moments (Vol. 2 §2.10.1) */
export function nbParamsFromMeanPhi(mu: number, phi: number): { r: number; p: number } | null {
  if (mu <= 0 || phi <= 0) return null;
  const r = 1 / phi;
  const p = r / (r + mu);
  return { r, p };
}

export function nbParamsFromMoments(mu: number, variance: number): { r: number; p: number } | null {
  if (mu <= 0 || variance <= mu + 1e-12) return null;
  const r = (mu * mu) / (variance - mu);
  const p = r / (r + mu);
  return { r, p };
}

export function countLineProbs(
  distName: 'poisson' | 'negbin' | 'binom' | 'betabinom',
  line: number,
  params: { mu?: number; phi?: number; variance?: number; n?: number; p?: number; rho?: number }
): CountLineProbs {
  const isIntLine = Math.abs(line - Math.round(line)) < 1e-12;
  const kCut = isIntLine ? Math.round(line) : Math.floor(line);

  let pmfFn: (k: number) => number;
  let mean = 0;
  let variance = 0;
  let used: CountLineProbs['distributionUsed'] = distName;
  let rOut: number | undefined;
  let pOut: number | undefined;

  if (distName === 'poisson') {
    const mu = Math.max(1e-6, params.mu ?? 1);
    pmfFn = (k) => poissonPmf(k, mu);
    mean = mu;
    variance = mu;
  } else if (distName === 'negbin') {
    const mu = Math.max(1e-6, params.mu ?? 1);
    const nb =
      typeof params.variance === 'number'
        ? nbParamsFromMoments(mu, params.variance)
        : nbParamsFromMeanPhi(mu, params.phi ?? 0.16);
    if (!nb) {
      used = 'poisson';
      pmfFn = (k) => poissonPmf(k, mu);
      mean = mu;
      variance = mu;
    } else {
      rOut = nb.r;
      pOut = nb.p;
      pmfFn = (k) => negBinPmf(k, nb.r, nb.p);
      mean = mu;
      variance = mu + (mu * mu) / nb.r;
    }
  } else if (distName === 'binom') {
    const n = Math.max(0, Math.round(params.n ?? 0));
    const p = clampNum(params.p ?? 0.5, 0, 1);
    pmfFn = (k) => binomPmf(k, n, p);
    mean = n * p;
    variance = n * p * (1 - p);
  } else {
    const n = Math.max(0, Math.round(params.n ?? 0));
    const p = clampNum(params.p ?? 0.5, 1e-6, 1 - 1e-6);
    const rho = clampNum(params.rho ?? 0.02, 1e-6, 0.99);
    const alpha = (p * (1 - rho)) / rho;
    const beta = ((1 - p) * (1 - rho)) / rho;
    pmfFn = (k) => betaBinomPmf(k, n, alpha, beta);
    mean = n * p;
    variance = n * p * (1 - p) * (1 + (n - 1) * rho);
  }

  let under = 0;
  let push = 0;
  const maxLoop = isIntLine ? kCut - 1 : kCut;
  for (let k = 0; k <= maxLoop; k++) {
    under += pmfFn(k);
  }
  if (isIntLine && kCut >= 0) {
    push = pmfFn(kCut);
  }
  const over = Math.max(0, 1 - under - push);

  return {
    over: clampNum(over, 0, 1),
    push: clampNum(push, 0, 1),
    under: clampNum(under, 0, 1),
    mean,
    variance,
    distributionUsed: used,
    r: rOut,
    p: pOut,
  };
}

/** Error function approximation (max error ~1.5e-7) */
export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

export function normalCdfAtenas(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

// ============================================================================
// 9. WILSON CI, EXACT BINOMIAL, BH-FDR, EV & KELLY (Vol. 2 §2.11–2.12, GT-12/15)
// ============================================================================

export function wilsonInterval(hits: number, n: number, z = K_26_Z_WILSON): [number, number] {
  if (n <= 0) return [0, 1];
  const ph = hits / n;
  const z2 = z * z;
  const den = 1 + z2 / n;
  const centre = ph + z2 / (2 * n);
  const adj = z * Math.sqrt((ph * (1 - ph)) / n + z2 / (4 * n * n));
  return [clampNum((centre - adj) / den, 0, 1), clampNum((centre + adj) / den, 0, 1)];
}

/** Exact upper-tail binomial p-value: P(Binomial(n, p0) >= hits) */
export function exactBinomialUpperTail(hits: number, n: number, p0: number): number {
  if (n <= 0) return 1;
  if (hits <= 0) return 1;
  if (hits > n) return 0;
  let sum = 0;
  for (let k = hits; k <= n; k++) {
    sum += binomPmf(k, n, p0);
  }
  return clampNum(sum, 0, 1);
}

/** Benjamini-Hochberg FDR adjusted decisions at level q (default 0.10, K-26) */
export function benjaminiHochbergFDR(
  pValues: number[],
  q = K_26_Q_FDR
): { rejected: boolean[]; adjustedP: number[] } {
  const m = pValues.length;
  if (m === 0) return { rejected: [], adjustedP: [] };
  const order = pValues.map((p, idx) => ({ p, idx })).sort((a, b) => a.p - b.p);

  const adjSorted = new Array<number>(m);
  let minSoFar = 1;
  for (let r = m - 1; r >= 0; r--) {
    const val = Math.min(minSoFar, (order[r].p * m) / (r + 1));
    adjSorted[r] = val;
    minSoFar = val;
  }

  let kStar = -1;
  for (let r = 0; r < m; r++) {
    if (order[r].p <= (q * (r + 1)) / m) kStar = r;
  }

  const rejected = new Array<boolean>(m).fill(false);
  const adjustedP = new Array<number>(m).fill(1);
  for (let r = 0; r < m; r++) {
    adjustedP[order[r].idx] = adjSorted[r];
    if (r <= kStar) rejected[order[r].idx] = true;
  }
  return { rejected, adjustedP };
}

export function breakEvenProb(odds: number, push = 0): number {
  if (odds <= 0) return 1;
  return (1 - push) / odds;
}

export function devigProportional(oddsList: number[]): { probs: number[]; overround: number } {
  const inv = oddsList.map((o) => (o > 0 ? 1 / o : 0));
  const sum = inv.reduce((a, b) => a + b, 0);
  if (sum <= 0) return { probs: oddsList.map(() => 0), overround: 0 };
  return {
    probs: inv.map((x) => x / sum),
    overround: sum - 1,
  };
}

export function expectedValueWithPush(pWin: number, odds: number, push = 0): number {
  return pWin * odds - (1 - push);
}

export function kellyFraction(pWin: number, odds: number, push = 0, fraction = 1.0): number {
  const b = odds - 1;
  if (b <= 0) return 0;
  const q = 1 - pWin - push;
  const den = b * (pWin + q);
  if (den <= 1e-12) return 0;
  const full = (pWin * b - q) / den;
  return full * fraction;
}

export function fractionalKellyQuarter(pWin: number, odds: number, push = 0): number {
  return Math.max(0, kellyFraction(pWin, odds, push, K_27_KELLY_FRACTION));
}

// ============================================================================
// 10. STRICTLY PROPER SCORING RULES (Vol. 2 §2.11, GT-12)
// ============================================================================

export function brierScore(prob: number, outcome: 0 | 1): number {
  return (prob - outcome) * (prob - outcome);
}

export function logLoss(prob: number, outcome: 0 | 1): number {
  const p = clampNum(prob, 1e-12, 1 - 1e-12);
  return -(outcome * Math.log(p) + (1 - outcome) * Math.log(1 - p));
}

/** Ranked Probability Score for ordered discrete PMF and 0-based outcome index */
export function rankedProbabilityScore(pmf: number[], outcomeIdx: number): number {
  const k = pmf.length;
  if (k <= 1) return 0;
  let cdfP = 0;
  let sum = 0;
  for (let i = 0; i < k - 1; i++) {
    cdfP += pmf[i];
    const cdfY = i >= outcomeIdx ? 1 : 0;
    sum += (cdfP - cdfY) * (cdfP - cdfY);
  }
  return sum / (k - 1);
}

// ============================================================================
// 11. CLUTCH STATISTICAL CONTRAST (Vol. 4 §4.5)
// ============================================================================

export interface ClutchStatsResult {
  observedPct: number;
  expectedPct: number;
  clutchPp: number;
  sePp: number;
  zScore: number;
  significant: boolean;
  totalBpEvents: number;
}

/**
 * Replaces V1 clutch heuristic with exact observed - expected vs (bpFaced*SPW + bpGenerated*RPW)
 * and standard error z-score (Vol. 4 §4.5). Returns null if bpFaced + bpGenerated < 5.
 */
export function computeClutchContrast(
  bpFaced: number,
  bpSaved: number,
  bpGenerated: number,
  bpConverted: number,
  spwRate: number,
  rpwRate: number
): ClutchStatsResult | null {
  const total = bpFaced + bpGenerated;
  if (total < 5) return null;

  const expected = (bpFaced * spwRate + bpGenerated * rpwRate) / total;
  const observed = (bpSaved + bpConverted) / total;
  const variance =
    (bpFaced * spwRate * (1 - spwRate) + bpGenerated * rpwRate * (1 - rpwRate)) / (total * total);
  const se = Math.sqrt(Math.max(1e-12, variance));
  const z = (observed - expected) / se;

  return {
    observedPct: observed * 100,
    expectedPct: expected * 100,
    clutchPp: (observed - expected) * 100,
    sePp: se * 100,
    zScore: z,
    significant: Math.abs(z) >= 1.96,
    totalBpEvents: total,
  };
}
