import type {
  BaseSurface,
  ComputedPlayerRow,
  FilterState,
  LiveSurfaceKey,
  MarathonAlertLevel,
  PerformanceRegimeId,
  PhysicalLoadReport,
  PlayerDNA,
  PlayerIdentity,
  PlayerMatchPerspective,
  PlayerRecord,
  PlayerStatsAggregateSummary,
  PropProjectionResult,
  RachaCheckItem,
  RankingStatsWindowKey,
  RapidMarket,
  RapidTour,
  RegressionToMeanReport,
  SequenceAnalysis,
  SidebarRivalTier,
  TrendDirection,
  WindowStatsSummary,
} from '../types/rapid';
import {
  getMetricDef,
  isRankingMetricQualified,
  RANKING_BINARY_KEYS,
  WINDOW_ELIGIBILITY,
} from './metricsCatalog';
import {
  ATENAS_CONSTANTS,
  ATENAS_ENGINE_VERSION,
  barnettClarke,
  breakEvenProb,
  buildAdnProfileFromMatches,
  classifyAdaptiveRegime,
  computeClutchContrast,
  computeRegimeR,
  computeVolatilityV,
  countLineProbs,
  decayWeight,
  effectiveSampleSize,
  expectedValueWithPush,
  firstBreakProb,
  fractionalKellyQuarter,
  gameHoldClosed,
  gammaPoissonPriorStrength,
  getDefaultBaseline,
  normalCdfAtenas,
  resolveRuleset,
  rpwAdjAdditive,
  shrinkAceDfRatio,
  spwAdjAdditive,
  summarizeMatch,
  wilsonInterval,
} from './atenas';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const weight = idx - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

/** Exact ATENAS V2 Markov Hold probability formula (Vol. 2 §2.1, GT-01) */
export function computeExpectedHoldProb(p: number): number {
  const sp = clamp(p, 0.01, 0.99);
  return gameHoldClosed(sp);
}

/** Extract single-match value for any metric key */
export function extractMatchMetricValue(
  match: PlayerMatchPerspective,
  metricKey: string,
  tour: RapidTour = 'ATP'
): number | null {
  const ps = match.playerStats;
  const os = match.opponentStats;
  const svGms = ps.serviceGamesObserved ?? ps.serviceGamesDerived ?? 0;
  const oppSvGms = os.serviceGamesObserved ?? os.serviceGamesDerived ?? 0;
  const svpt = ps.servicePoints ?? 0;
  const oppSvpt = os.servicePoints ?? 0;
  const firstIn = ps.firstServesIn ?? 0;
  const firstWon = ps.firstServePointsWon ?? 0;
  const secondWon = ps.secondServePointsWon ?? 0;
  const oppFirstWon = os.firstServePointsWon ?? 0;
  const oppSecondWon = os.secondServePointsWon ?? 0;
  const bpSaved = ps.breakPointsSaved ?? 0;
  const bpFaced = ps.breakPointsFaced ?? 0;
  const oppBpSaved = os.breakPointsSaved ?? 0;
  const oppBpFaced = os.breakPointsFaced ?? 0;
  const breaks = Math.max(0, oppBpFaced - oppBpSaved);
  const breaksConceded = Math.max(0, bpFaced - bpSaved);

  switch (metricKey) {
    case 'acesPerMatch':
      return ps.aces;
    case 'doubleFaultsPerMatch':
      return ps.doubleFaults;
    case 'breaksPerMatch':
      return match.hasCompleteServeStats ? breaks : null;
    case 'firstBreakPct':
      if (svGms > 0 && oppSvGms > 0) {
        const hA = clamp(1 - breaksConceded / svGms, 0.05, 0.99);
        const hB = clamp(1 - breaks / oppSvGms, 0.05, 0.99);
        return firstBreakProb(hA, hB, 'average') * 100;
      }
      return match.firstBreakOwn ? 100 : 0;
    case 'firstPointPct': {
      // Vol. 4 §4.3: P(first point) = a if serving first, 1-b if receiving first (50/50 avg when order unknown)
      if (svpt <= 0 || oppSvpt <= 0) return null;
      const spw = (firstWon + secondWon) / svpt;
      const rpw = (oppSvpt - (oppFirstWon + oppSecondWon)) / oppSvpt;
      return (0.5 * spw + 0.5 * rpw) * 100;
    }
    case 'totalGamesPerMatch':
      return match.totalGames;
    case 'playerGamesPerMatch':
      return match.playerGames;
    case 'gameHandicapAvg':
      return match.playerGames !== null && match.opponentGames !== null
        ? match.playerGames - match.opponentGames
        : null;
    case 'firstSetGamesPerMatch':
      return match.firstSetGames;
    case 'totalSetsPerMatch':
      return match.setsPlayed;
    case 'winRatePct':
      return match.won ? 100 : 0;
    case 'lossRatePct':
      return match.won ? 0 : 100;
    case 'winASetPct':
      return match.wonASet ? 100 : 0;
    case 'winFirstSetPct':
      return match.wonFirstSet ? 100 : 0;
    case 'winStraightSetsPct':
      return match.wonStraightSets ? 100 : 0;
    case 'winBagelSetPct':
      return match.wonBagelSet ? 100 : 0;
    case 'winFromBehindPct':
      return match.wonFromBehind ? 100 : 0;
    case 'tiebreaksPerMatch':
      return match.tiebreaksPlayed;
    case 'fatigue14dHours':
      return match.durationMinutes !== null ? match.durationMinutes / 60 : null;
    case 'eloSurface':
      return match.eloAfter;
    case 'spwPct':
    case 'spwAdjPct':
      return svpt > 0 ? ((firstWon + secondWon) / svpt) * 100 : null;
    case 'rpwPct':
    case 'rpwAdjPct':
      return oppSvpt > 0 ? ((oppSvpt - (oppFirstWon + oppSecondWon)) / oppSvpt) * 100 : null;
    case 'dominanceRatio': {
      if (svpt <= 0 || oppSvpt <= 0) return null;
      const spw = (firstWon + secondWon) / svpt;
      const rpw = (oppSvpt - (oppFirstWon + oppSecondWon)) / oppSvpt;
      return 1 - spw > 1e-6 ? rpw / (1 - spw) : null;
    }
    case 'tpwPct': {
      const total = svpt + oppSvpt;
      if (total <= 0) return null;
      const won = firstWon + secondWon + (oppSvpt - (oppFirstWon + oppSecondWon));
      return (won / total) * 100;
    }
    case 'holdPct':
      return svGms > 0 ? clamp(1 - breaksConceded / svGms, 0, 1) * 100 : null;
    case 'breakPct':
      return oppSvGms > 0 ? clamp(breaks / oppSvGms, 0, 1) * 100 : null;
    case 'firstServeInPct':
      return svpt > 0 ? (firstIn / svpt) * 100 : null;
    case 'firstServeWonPct1':
      return firstIn > 0 ? (firstWon / firstIn) * 100 : null;
    case 'secondServeWonPct1': {
      const secondIn = Math.max(0, svpt - firstIn);
      return secondIn > 0 ? (secondWon / secondIn) * 100 : null;
    }
    case 'secondServePenaltyPct': {
      const secondIn = Math.max(0, svpt - firstIn);
      return secondIn > 0 ? (secondWon / secondIn - 0.5) * 100 : null;
    }
    case 'acePct':
      return svpt > 0 && ps.aces !== null ? (ps.aces / svpt) * 100 : null;
    case 'dfPct':
      return svpt > 0 && ps.doubleFaults !== null ? (ps.doubleFaults / svpt) * 100 : null;
    case 'aceToDfRatio':
      if (ps.aces === null || ps.doubleFaults === null) return null;
      return shrinkAceDfRatio(ps.aces, ps.doubleFaults, ATENAS_CONSTANTS.K_35_ACE_DF_K);
    case 'netServeIndexPct':
      return svpt > 0 && ps.aces !== null && ps.doubleFaults !== null
        ? ((ps.aces - ps.doubleFaults) / svpt) * 100
        : null;
    case 'serveDependencePct': {
      const svWon = firstWon + secondWon;
      const retWon = oppSvpt - (oppFirstWon + oppSecondWon);
      const totWon = svWon + retWon;
      return totWon > 0 ? (svWon / totWon) * 100 : null;
    }
    case 'bpConvertedPct1':
    case 'breakEfficiencyPct':
      return oppBpFaced > 0 ? (breaks / oppBpFaced) * 100 : null;
    case 'bpSavedPct':
      return bpFaced > 0 ? (bpSaved / bpFaced) * 100 : null;
    case 'bpGeneratedPerReturnGame':
      return oppSvGms > 0 ? oppBpFaced / oppSvGms : null;
    case 'bpPressureDeltaPct': {
      const conv = oppBpFaced > 0 ? (breaks / oppBpFaced) * 100 : null;
      const brk = oppSvGms > 0 ? clamp(breaks / oppSvGms, 0, 1) * 100 : null;
      return conv !== null && brk !== null ? conv - brk : null;
    }
    case 'holdDeltaPct': {
      if (svGms <= 0 || svpt <= 0) return null;
      const holdRate = clamp(1 - breaksConceded / svGms, 0, 1);
      const spwRate = (firstWon + secondWon) / svpt;
      return (holdRate - computeExpectedHoldProb(spwRate)) * 100;
    }
    case 'aceAdjMultiplier': {
      if (svpt <= 0 || ps.aces === null) return null;
      const baseline = getDefaultBaseline(tour, match.baseSurface);
      const expectedAces = svpt * baseline.aceRate;
      const kappa = ATENAS_CONSTANTS.K_18_MATCHUP_KA * baseline.acesPerMatch;
      return (ps.aces + kappa) / (expectedAces + kappa);
    }
    case 'clutchIndexPct': {
      // ATENAS V2 Vol. 4 §4.5: observed - expected vs (bpFaced*SPW + bpGenerated*RPW)
      if (svpt <= 0 || oppSvpt <= 0) return null;
      const spwRate = (firstWon + secondWon) / svpt;
      const rpwRate = (oppSvpt - (oppFirstWon + oppSecondWon)) / oppSvpt;
      const contrast = computeClutchContrast(bpFaced, bpSaved, oppBpFaced, breaks, spwRate, rpwRate);
      return contrast ? contrast.clutchPp : null;
    }
    case 'setFatiguePct':
    case 'servePlusOnePct':
      return null;
    default:
      return ps.aces;
  }
}

/** Exact WindowStatsSummary from PDF Section 3.2 */
export function computeWindowSummary(label: string, values: number[]): WindowStatsSummary {
  const clean = values.filter((v) => Number.isFinite(v));
  const n = clean.length;
  if (n === 0) {
    return {
      label,
      sampleSize: 0,
      validMetricCount: 0,
      mean: 0,
      median: 0,
      stdDev: 0,
      variance: 0,
      min: 0,
      max: 0,
      p10: 0,
      p25: 0,
      p75: 0,
      p90: 0,
      floor: 0,
      ceiling: 0,
      cv: 0,
      consistency: 5,
    };
  }
  const sum = clean.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const variance = clean.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / n;
  const stdDev = Math.sqrt(variance);
  const sorted = [...clean].sort((a, b) => a - b);
  const cv = Math.abs(mean) > 0.01 ? stdDev / Math.abs(mean) : stdDev;
  const consistency = clamp(Math.round((1 - Math.min(cv, 1.2) / 1.2) * 100), 5, 99);

  return {
    label,
    sampleSize: n,
    validMetricCount: n,
    mean,
    median: percentile(sorted, 50),
    stdDev,
    variance,
    min: sorted[0],
    max: sorted[n - 1],
    p10: percentile(sorted, 10),
    p25: percentile(sorted, 25),
    p75: percentile(sorted, 75),
    p90: percentile(sorted, 90),
    floor: percentile(sorted, 15),
    ceiling: percentile(sorted, 85),
    cv,
    consistency,
  };
}

/** Exact regression to the mean report from PDF Section 3.2 */
export function analyzeRegressionToMean(valuesOldToNew: number[]): RegressionToMeanReport {
  if (valuesOldToNew.length < 8) {
    return {
      highOutlierThreshold: 0,
      highOutlierCount: 0,
      lowOutlierThreshold: 0,
      lowOutlierCount: 0,
      postHighNextMean: null,
      postLowNextMean: null,
      deltaVsHabitualMean: 0,
      interpretation: 'Muestra insuficiente (<8 partidos) para detectar regresión estadística.',
    };
  }
  const summary = computeWindowSummary('reg', valuesOldToNew);
  const highTh = summary.ceiling;
  const lowTh = summary.p25; // tight p20 approximation
  const postHigh: number[] = [];
  const postLow: number[] = [];

  for (let i = 0; i < valuesOldToNew.length - 1; i++) {
    if (valuesOldToNew[i] >= highTh) postHigh.push(valuesOldToNew[i + 1]);
    if (valuesOldToNew[i] <= lowTh) postLow.push(valuesOldToNew[i + 1]);
  }

  const postHighNextMean = postHigh.length > 0 ? postHigh.reduce((a, b) => a + b, 0) / postHigh.length : null;
  const postLowNextMean = postLow.length > 0 ? postLow.reduce((a, b) => a + b, 0) / postLow.length : null;
  const lastVal = valuesOldToNew[valuesOldToNew.length - 1];
  const deltaVsHabitualMean = lastVal - summary.mean;

  let interpretation = 'Rendimiento alineado con su media habitual.';
  if (postHighNextMean !== null && postHighNextMean < summary.mean * 0.92) {
    interpretation = 'Tras picos altos tiende a revertir hacia la media base.';
  } else if (postHighNextMean !== null && postHighNextMean > summary.mean * 1.05) {
    interpretation = 'Inercia positiva: sostiene rendimiento sobre la media tras picos.';
  }

  return {
    highOutlierThreshold: highTh,
    highOutlierCount: postHigh.length,
    lowOutlierThreshold: lowTh,
    lowOutlierCount: postLow.length,
    postHighNextMean,
    postLowNextMean,
    deltaVsHabitualMean,
    interpretation,
  };
}

/** Exact OLS slope & sequence trend analysis from PDF Section 3.2 */
export function analyzeSequencesAndTrend(valuesNewToOld: number[], baselineMean?: number): SequenceAnalysis {
  const recentValues = [...valuesNewToOld].slice(0, 12).reverse(); // oldest -> newest
  const n = recentValues.length;
  if (n === 0) {
    return {
      recentValues: [],
      direction: 'Stable',
      movingAverage3: 0,
      movingAverage5: 0,
      movingAverage10: 0,
      slopePerMatch: 0,
      normalizedSlope: 0,
      currentOverStreak: 0,
      currentUnderStreak: 0,
      structuralShiftDetected: false,
      regime: 'STABLE',
      summary: 'Sin datos suficientes para analizar tendencia.',
    };
  }
  const summary = computeWindowSummary('seq', recentValues);
  const avg = (arr: number[]) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const ma3 = avg(valuesNewToOld.slice(0, 3));
  const ma5 = avg(valuesNewToOld.slice(0, 5));
  const ma10 = avg(valuesNewToOld.slice(0, 10));

  // OLS slope
  let slopePerMatch = 0;
  if (n >= 2) {
    const xMean = (n - 1) / 2;
    const yMean = summary.mean;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      num += (i - xMean) * (recentValues[i] - yMean);
      den += (i - xMean) * (i - xMean);
    }
    slopePerMatch = den > 0 ? num / den : 0;
  }

  const normalizedSlope = summary.stdDev > 0.01 ? (slopePerMatch * n) / summary.stdDev : 0;
  const avgPrior = valuesNewToOld.length > 5 ? avg(valuesNewToOld.slice(5, 20)) : summary.mean;

  // ATENAS V2 Adaptive Regimes (Vol. 3 §3.2, §3.3, §3.9): R with hysteresis + V_z + bilateral CUSUM
  const fullOldToNew = [...valuesNewToOld].reverse();
  const adnR = computeRegimeR(fullOldToNew, 'asOf', {
    sigmaPrior: Math.max(0.25, summary.stdDev || 1),
  });
  const adnV = computeVolatilityV(fullOldToNew, 'asOf');
  const { regime, cusum } = classifyAdaptiveRegime(
    fullOldToNew,
    adnR,
    adnV,
    slopePerMatch > 0 && normalizedSlope >= 0.35,
    slopePerMatch < 0 && normalizedSlope <= -0.35
  );
  const structuralShiftDetected =
    regime === 'STRUCTURAL_SHIFT' ||
    (n >= 12 && summary.stdDev > 0.05 && Math.abs(ma5 - avgPrior) >= 0.75 * summary.stdDev);

  let direction: TrendDirection = 'Stable';
  if (regime === 'HIGH_VOLATILITY') {
    direction = 'Volatile';
  } else if (regime === 'SUSTAINED_UPTREND' || (adnR.value !== null && adnR.value > ATENAS_CONSTANTS.K_12_R_ENTER)) {
    direction = 'Improving';
  } else if (regime === 'SUSTAINED_DOWNTREND' || (adnR.value !== null && adnR.value < -ATENAS_CONSTANTS.K_12_R_ENTER)) {
    direction = 'Declining';
  }

  const ref = baselineMean ?? summary.mean;
  let currentOverStreak = 0;
  let currentUnderStreak = 0;
  for (let i = 0; i < valuesNewToOld.length; i++) {
    if (valuesNewToOld[i] >= ref) {
      if (currentUnderStreak === 0) currentOverStreak++;
      else break;
    } else {
      if (currentOverStreak === 0) currentUnderStreak++;
      else break;
    }
  }

  const summaryMap: Record<PerformanceRegimeId, string> = {
    POSITIVE_SPIKE: 'Pico positivo robusto (z ≥ +2) sobre el rango reciente.',
    STATISTICAL_DIP: 'Bache estadístico robusto (z ≤ −2) con potencial reversión.',
    SUSTAINED_UPTREND: 'Tendencia alcista sostenida validada por régimen R y pendiente.',
    SUSTAINED_DOWNTREND: 'Tendencia bajista sostenida validada por régimen R y pendiente.',
    STABLE: 'Comportamiento estacionario alrededor de su media habitual.',
    HIGH_VOLATILITY: 'Alta volatilidad estandarizada (V_z > 1.0); cautela en líneas altas.',
    STRUCTURAL_SHIFT: `Cambio estructural detectado por CUSUM bilateral (S⁺=${cusum.scorePos.toFixed(1)}, S⁻=${cusum.scoreNeg.toFixed(1)}).`,
  };

  return {
    recentValues,
    direction,
    movingAverage3: ma3,
    movingAverage5: ma5,
    movingAverage10: ma10,
    slopePerMatch,
    normalizedSlope,
    currentOverStreak,
    currentUnderStreak,
    structuralShiftDetected,
    regime,
    summary: summaryMap[regime],
  };
}

/** Exact PlayerDNA formula & styleTag priority from PDF Section 3.1 */
export function buildPlayerDNA(
  player: PlayerIdentity,
  matches: PlayerMatchPerspective[]
): PlayerDNA {
  const valid = matches.filter((m) => m.status === 'Finished' && m.hasCompleteServeStats);
  const n = valid.length;
  const aceScale = player.tour === 'ATP' ? 1.15 : 0.65;
  const retBase = player.tour === 'ATP' ? 28 : 34;

  if (n === 0) {
    return {
      playerId: player.playerId,
      playerName: player.officialName,
      tour: player.tour,
      sampleSize: 0,
      serveDependence: 50,
      servePower: 50,
      secondServeQuality: 50,
      returnStrength: 50,
      offensiveProfile: 50,
      defensiveProfile: 50,
      consistency: 50,
      pressurePerformance: 50,
      holdRatePct: 0,
      breakRatePct: 0,
      tiebreakFrequencyPct: 0,
      acesPerServiceGame: 0,
      doubleFaultsPerSecondServePct: 0,
      firstServeInPct: 0,
      firstServeWonPct: 0,
      secondServeWonPct: 0,
      returnPointsWonPct: 0,
      bpSavedPct: 0,
      bpConvertedPct: 0,
      avgServiceGamesPerMatch: 0,
      styleTag: 'All-Court Equilibrado',
    };
  }

  let aces = 0;
  let df = 0;
  let svpt = 0;
  let firstIn = 0;
  let firstWon = 0;
  let secondWon = 0;
  let svGms = 0;
  let bpSaved = 0;
  let bpFaced = 0;
  let oppSvpt = 0;
  let oppFirstWon = 0;
  let oppSecondWon = 0;
  let oppSvGms = 0;
  let oppBpSaved = 0;
  let oppBpFaced = 0;
  let tbMatches = 0;
  const acePerMatchArr: number[] = [];

  for (const m of valid) {
    const ps = m.playerStats;
    const os = m.opponentStats;
    aces += ps.aces ?? 0;
    df += ps.doubleFaults ?? 0;
    svpt += ps.servicePoints ?? 0;
    firstIn += ps.firstServesIn ?? 0;
    firstWon += ps.firstServePointsWon ?? 0;
    secondWon += ps.secondServePointsWon ?? 0;
    svGms += ps.serviceGamesObserved ?? ps.serviceGamesDerived ?? 0;
    bpSaved += ps.breakPointsSaved ?? 0;
    bpFaced += ps.breakPointsFaced ?? 0;
    oppSvpt += os.servicePoints ?? 0;
    oppFirstWon += os.firstServePointsWon ?? 0;
    oppSecondWon += os.secondServePointsWon ?? 0;
    oppSvGms += os.serviceGamesObserved ?? os.serviceGamesDerived ?? 0;
    oppBpSaved += os.breakPointsSaved ?? 0;
    oppBpFaced += os.breakPointsFaced ?? 0;
    if (m.tiebreaksPlayed > 0) tbMatches++;
    acePerMatchArr.push(ps.aces ?? 0);
  }

  const secondServes = Math.max(1, svpt - firstIn);
  const acesPerServiceGame = svGms > 0 ? aces / svGms : 0;
  const dfPerSecondServePct = (df / secondServes) * 100;
  const firstServeInPct = svpt > 0 ? (firstIn / svpt) * 100 : 0;
  const firstServeWonPct = firstIn > 0 ? (firstWon / firstIn) * 100 : 0;
  const secondServeWonPct = (secondWon / secondServes) * 100;
  const retPtsWon = oppSvpt - (oppFirstWon + oppSecondWon);
  const returnPointsWonPct = oppSvpt > 0 ? (retPtsWon / oppSvpt) * 100 : 0;
  const bpSavedPct = bpFaced > 0 ? (bpSaved / bpFaced) * 100 : 60;
  const breaks = Math.max(0, oppBpFaced - oppBpSaved);
  const bpConvertedPct = oppBpFaced > 0 ? (breaks / oppBpFaced) * 100 : 40;
  const breaksConceded = Math.max(0, bpFaced - bpSaved);
  const holdRatePct = svGms > 0 ? clamp(1 - breaksConceded / svGms, 0, 1) * 100 : 0;
  const breakRatePct = oppSvGms > 0 ? clamp(breaks / oppSvGms, 0, 1) * 100 : 0;

  const aceSummary = computeWindowSummary('aces', acePerMatchArr);

  const servePower = clamp(
    Math.round((acesPerServiceGame / aceScale) * 55 + ((firstServeWonPct - 55) / 25) * 45),
    15,
    99
  );
  const secondServeQuality = clamp(Math.round(((secondServeWonPct - 35) / 28) * 100), 15, 99);
  const returnStrength = clamp(Math.round(((returnPointsWonPct - retBase) / 18) * 100), 15, 99);
  const serveDependence = clamp(Math.round(50 + (servePower - returnStrength) * 0.65), 15, 99);
  const offensiveProfile = clamp(
    Math.round(servePower * 0.6 + (100 - dfPerSecondServePct * 2.5) * 0.4),
    20,
    98
  );
  const defensiveProfile = clamp(
    Math.round(returnStrength * 0.65 + bpSavedPct * 0.35),
    20,
    98
  );
  const pressurePerformance = clamp(Math.round(bpSavedPct * 0.6 + holdRatePct * 0.4), 20, 98);
  const consistency = clamp(
    Math.round((1 - Math.min(aceSummary.stdDev / Math.max(1, aceSummary.mean), 1.1) / 1.1) * 55 + holdRatePct * 0.45),
    15,
    98
  );

  // Exact priority order from PDF Section 3.1
  let styleTag = 'All-Court Equilibrado';
  if (servePower >= 75 && serveDependence >= 65) {
    styleTag = 'Big Server / Dominante al Saque';
  } else if (returnStrength >= 72 && servePower >= 68) {
    styleTag = 'Elite Completo (Saque + Resto)';
  } else if (returnStrength >= 70) {
    styleTag = 'Restador Élite / Presión Constante';
  } else if (secondServeQuality >= 70 && consistency >= 70) {
    styleTag = 'Consistente / Fondo Sólido';
  }

  return {
    playerId: player.playerId,
    playerName: player.officialName,
    tour: player.tour,
    sampleSize: n,
    serveDependence,
    servePower,
    secondServeQuality,
    returnStrength,
    offensiveProfile,
    defensiveProfile,
    consistency,
    pressurePerformance,
    holdRatePct: round1(holdRatePct),
    breakRatePct: round1(breakRatePct),
    tiebreakFrequencyPct: round1((tbMatches / n) * 100),
    acesPerServiceGame: round2(acesPerServiceGame),
    doubleFaultsPerSecondServePct: round1(dfPerSecondServePct),
    firstServeInPct: round1(firstServeInPct),
    firstServeWonPct: round1(firstServeWonPct),
    secondServeWonPct: round1(secondServeWonPct),
    returnPointsWonPct: round1(returnPointsWonPct),
    bpSavedPct: round1(bpSavedPct),
    bpConvertedPct: round1(bpConvertedPct),
    avgServiceGamesPerMatch: round1(svGms / n),
    styleTag,
  };
}

/** Exact Physical Load & Fat 14d engine from PDF Section 2.2 */
export function computePhysicalLoad(matches: PlayerMatchPerspective[]): PhysicalLoadReport {
  if (matches.length === 0) {
    return {
      fat14dHours: 0,
      minutes7d: 0,
      minutes48h: 0,
      setsLast7d: 0,
      tiebreaksLast7d: 0,
      daysSinceLastMatch: 99,
      longestRecentMatchMinutes: 0,
      loadIndex: 0,
      recoveryIndex: 100,
      marathonAlert: 'Normal',
      fatigueImpactOnServePct: 0,
    };
  }
  const refTs = matches[0].timestamp;
  const dayMs = 86_400_000;
  let mins14d = 0;
  let mins7d = 0;
  let mins48h = 0;
  let setsLast7d = 0;
  let tiebreaksLast7d = 0;
  let longest = 0;

  for (const m of matches) {
    const d = m.durationMinutes ?? 0;
    if (d <= 0 || d >= 660) continue;
    const ageDays = Math.max(0, (refTs - m.timestamp) / dayMs);
    if (ageDays <= 14) mins14d += d;
    if (ageDays <= 7) {
      mins7d += d;
      setsLast7d += m.setsPlayed ?? 2;
      tiebreaksLast7d += m.tiebreaksPlayed;
    }
    if (ageDays <= 2) mins48h += d;
    if (ageDays <= 14 && d > longest) longest = d;
  }

  const daysSinceLastMatch = Math.max(0, Math.round((refTs - matches[0].timestamp) / dayMs));
  const loadFromMins = (mins7d / 540) * 55 + (mins48h / 240) * 30;
  const loadFromIntensity = setsLast7d * 1.6 + tiebreaksLast7d * 4.5 + (longest >= 180 ? 12 : 0);
  const loadIndex = clamp(Math.round(loadFromMins + loadFromIntensity), 0, 100);
  const restBonus = Math.min(daysSinceLastMatch, 5) * 14;
  const recoveryIndex = clamp(Math.round(100 - loadIndex * 0.72 + restBonus * 0.35), 5, 100);

  let marathonAlert: MarathonAlertLevel = 'Normal';
  let fatigueImpactOnServePct = 0;
  if (loadIndex >= 78 || (mins48h >= 260 && daysSinceLastMatch <= 1)) {
    marathonAlert = 'Critico';
    fatigueImpactOnServePct = -5.5;
  } else if (loadIndex >= 58 || mins7d >= 390) {
    marathonAlert = 'Elevado';
    fatigueImpactOnServePct = -2.8;
  } else if (loadIndex >= 36 || mins7d >= 220) {
    marathonAlert = 'Moderado';
    fatigueImpactOnServePct = -0.8;
  }

  return {
    fat14dHours: round1(mins14d / 60),
    minutes7d: mins7d,
    minutes48h: mins48h,
    setsLast7d,
    tiebreaksLast7d,
    daysSinceLastMatch,
    longestRecentMatchMinutes: longest,
    loadIndex,
    recoveryIndex,
    marathonAlert,
    fatigueImpactOnServePct,
  };
}

/** Aggregate all 47 metrics from a filtered slice of matches */
export function computeMatchAggregates(
  matches: PlayerMatchPerspective[],
  tour: RapidTour,
  physicalLoad: PhysicalLoadReport
): Record<string, number | null> {
  const n = matches.length;
  if (n === 0) {
    return {};
  }

  let wins = 0;
  let winASet = 0;
  let winFirstSet = 0;
  let winStraight = 0;
  let winBagel = 0;
  let winFromBehind = 0;
  let firstBreakCount = 0;
  let totalGames = 0;
  let playerGames = 0;
  let oppGames = 0;
  let gamesMatches = 0;
  let firstSetGamesSum = 0;
  let firstSetCount = 0;
  let totalSets = 0;
  let tiebreaks = 0;

  let serveMatches = 0;
  let aces = 0;
  let df = 0;
  let svpt = 0;
  let firstIn = 0;
  let firstWon = 0;
  let secondWon = 0;
  let svGms = 0;
  let bpSaved = 0;
  let bpFaced = 0;
  let oppSvpt = 0;
  let oppFirstWon = 0;
  let oppSecondWon = 0;
  let oppSvGms = 0;
  let oppBpSaved = 0;
  let oppBpFaced = 0;

  for (const m of matches) {
    if (m.won) wins++;
    if (m.wonASet) winASet++;
    if (m.wonFirstSet) winFirstSet++;
    if (m.wonStraightSets) winStraight++;
    if (m.wonBagelSet) winBagel++;
    if (m.wonFromBehind) winFromBehind++;
    if (m.firstBreakOwn) firstBreakCount++;
    if (m.totalGames !== null && m.playerGames !== null && m.opponentGames !== null) {
      totalGames += m.totalGames;
      playerGames += m.playerGames;
      oppGames += m.opponentGames;
      gamesMatches++;
    }
    if (m.firstSetGames !== null) {
      firstSetGamesSum += m.firstSetGames;
      firstSetCount++;
    }
    totalSets += m.setsPlayed ?? 2;
    tiebreaks += m.tiebreaksPlayed;

    if (m.hasCompleteServeStats) {
      serveMatches++;
      const ps = m.playerStats;
      const os = m.opponentStats;
      aces += ps.aces ?? 0;
      df += ps.doubleFaults ?? 0;
      svpt += ps.servicePoints ?? 0;
      firstIn += ps.firstServesIn ?? 0;
      firstWon += ps.firstServePointsWon ?? 0;
      secondWon += ps.secondServePointsWon ?? 0;
      svGms += ps.serviceGamesObserved ?? ps.serviceGamesDerived ?? 0;
      bpSaved += ps.breakPointsSaved ?? 0;
      bpFaced += ps.breakPointsFaced ?? 0;
      oppSvpt += os.servicePoints ?? 0;
      oppFirstWon += os.firstServePointsWon ?? 0;
      oppSecondWon += os.secondServePointsWon ?? 0;
      oppSvGms += os.serviceGamesObserved ?? os.serviceGamesDerived ?? 0;
      oppBpSaved += os.breakPointsSaved ?? 0;
      oppBpFaced += os.breakPointsFaced ?? 0;
    }
  }

  const svWon = firstWon + secondWon;
  const retWon = oppSvpt - (oppFirstWon + oppSecondWon);
  const spwRate = svpt > 0 ? svWon / svpt : null;
  const rpwRate = oppSvpt > 0 ? retWon / oppSvpt : null;
  const tpwRate = svpt + oppSvpt > 0 ? (svWon + retWon) / (svpt + oppSvpt) : null;
  const breaks = Math.max(0, oppBpFaced - oppBpSaved);
  const breaksConceded = Math.max(0, bpFaced - bpSaved);
  const holdRate = svGms > 0 ? clamp(1 - breaksConceded / svGms, 0, 1) : null;
  const breakRate = oppSvGms > 0 ? clamp(breaks / oppSvGms, 0, 1) : null;
  const secondIn = Math.max(0, svpt - firstIn);
  const secondWonRate = secondIn > 0 ? secondWon / secondIn : null;
  // ATENAS V2 circuit-aware baseline satisfying SPW + RPW = 1 (D-10 fix, PT-11)
  const baseline = getDefaultBaseline(tour, 'All');
  const baseSecondWon = baseline.secondWon;
  const tourSpw = baseline.spw;
  const tourRpw = baseline.rpw;
  const tourAceRate = baseline.aceRate;
  const bpConvRate = oppBpFaced > 0 ? breaks / oppBpFaced : null;
  const bpSavedRate = bpFaced > 0 ? bpSaved / bpFaced : null;
  const aceRate = svpt > 0 ? aces / svpt : null;
  const eloLatest = matches[0]?.eloAfter ?? (tour === 'ATP' ? 1800 : 1750);

  // Canonical additive opponent adjustment (inverse of Barnett-Clarke, Vol. 2 §2.6.2, GT-19)
  let spwAdjSum = 0;
  let rpwAdjSum = 0;
  let adjWeightSum = 0;
  for (const m of matches) {
    if (!m.hasCompleteServeStats) continue;
    const ps = m.playerStats;
    const os = m.opponentStats;
    const pSvpt = ps.servicePoints ?? 0;
    const oSvpt = os.servicePoints ?? 0;
    if (pSvpt <= 0 || oSvpt <= 0) continue;
    const pSpw = ((ps.firstServePointsWon ?? 0) + (ps.secondServePointsWon ?? 0)) / pSvpt;
    const pRpw = (oSvpt - ((os.firstServePointsWon ?? 0) + (os.secondServePointsWon ?? 0))) / oSvpt;
    const oppRpwProxy = 1 - pSpw;
    const oppSpwProxy = 1 - pRpw;
    const surfBase = getDefaultBaseline(tour, m.baseSurface);
    spwAdjSum += spwAdjAdditive(pSpw, oppRpwProxy, surfBase.rpw) * pSvpt;
    rpwAdjSum += rpwAdjAdditive(pRpw, oppSpwProxy, surfBase.spw) * oSvpt;
    adjWeightSum += pSvpt;
  }
  const spwAdj =
    spwRate !== null
      ? (adjWeightSum > 0
          ? 0.5 * (spwRate * 100) + 0.5 * ((spwAdjSum / adjWeightSum) * 100)
          : spwRate * 100)
      : null;
  const rpwAdj =
    rpwRate !== null
      ? (adjWeightSum > 0
          ? 0.5 * (rpwRate * 100) + 0.5 * ((rpwAdjSum / adjWeightSum) * 100)
          : rpwRate * 100)
      : null;

  const holdDelta =
    holdRate !== null && spwRate !== null
      ? (holdRate - computeExpectedHoldProb(spwRate)) * 100
      : null;

  // ATENAS V2 shrunk Ace allowed multiplier (K-18)
  const expectedAces = svpt * tourAceRate;
  const kappaAce = ATENAS_CONSTANTS.K_18_MATCHUP_KA * baseline.acesPerMatch;
  const aceAdjMult = svpt > 0 ? (aces + kappaAce) / (expectedAces + kappaAce) : null;

  // ATENAS V2 Clutch statistical contrast (observed - expected vs SPW/RPW, Vol. 4 §4.5)
  const clutchContrast =
    spwRate !== null && rpwRate !== null
      ? computeClutchContrast(bpFaced, bpSaved, oppBpFaced, breaks, spwRate, rpwRate)
      : null;

  // ATENAS V2 exact first-break probability (Vol. 2 §2.10.3, GT-14)
  const exactFirstBreakPct =
    holdRate !== null && breakRate !== null
      ? Math.round(firstBreakProb(holdRate, clamp(1 - breakRate, 0.05, 0.99), 'average') * 100)
      : Math.round((firstBreakCount / n) * 100);

  return {
    // Data Bet (19)
    acesPerMatch: serveMatches > 0 ? round1(aces / serveMatches) : null,
    doubleFaultsPerMatch: serveMatches > 0 ? round1(df / serveMatches) : null,
    breaksPerMatch: serveMatches > 0 ? round1(breaks / serveMatches) : null,
    firstBreakPct: exactFirstBreakPct,
    firstPointPct:
      spwRate !== null && rpwRate !== null ? Math.round((0.5 * spwRate + 0.5 * rpwRate) * 100) : null,
    totalGamesPerMatch: gamesMatches > 0 ? round1(totalGames / gamesMatches) : null,
    playerGamesPerMatch: gamesMatches > 0 ? round1(playerGames / gamesMatches) : null,
    gameHandicapAvg: gamesMatches > 0 ? round1((playerGames - oppGames) / gamesMatches) : null,
    firstSetGamesPerMatch: firstSetCount > 0 ? round1(firstSetGamesSum / firstSetCount) : null,
    totalSetsPerMatch: round1(totalSets / n),
    winRatePct: Math.round((wins / n) * 100),
    lossRatePct: Math.round(((n - wins) / n) * 100),
    winASetPct: Math.round((winASet / n) * 100),
    winFirstSetPct: Math.round((winFirstSet / n) * 100),
    winStraightSetsPct: Math.round((winStraight / n) * 100),
    winBagelSetPct: Math.round((winBagel / n) * 100),
    winFromBehindPct: Math.round((winFromBehind / n) * 100),
    tiebreaksPerMatch: round2(tiebreaks / n),
    fatigue14dHours: physicalLoad.fat14dHours,
    // Data Analytics (28)
    eloSurface: Math.round(eloLatest),
    dominanceRatio:
      spwRate !== null && rpwRate !== null && 1 - spwRate > 1e-6
        ? round2(rpwRate / (1 - spwRate))
        : null,
    spwPct: spwRate !== null ? round1(spwRate * 100) : null,
    rpwPct: rpwRate !== null ? round1(rpwRate * 100) : null,
    tpwPct: tpwRate !== null ? round1(tpwRate * 100) : null,
    holdPct: holdRate !== null ? round1(holdRate * 100) : null,
    breakPct: breakRate !== null ? round1(breakRate * 100) : null,
    firstServeInPct: svpt > 0 ? round1((firstIn / svpt) * 100) : null,
    firstServeWonPct1: firstIn > 0 ? round1((firstWon / firstIn) * 100) : null,
    secondServeWonPct1: secondWonRate !== null ? round1(secondWonRate * 100) : null,
    secondServePenaltyPct:
      secondWonRate !== null ? round1((secondWonRate - baseSecondWon) * 100) : null,
    acePct: aceRate !== null ? round1(aceRate * 100) : null,
    dfPct: svpt > 0 ? round1((df / svpt) * 100) : null,
    aceToDfRatio: serveMatches > 0 ? round2(shrinkAceDfRatio(aces, df, ATENAS_CONSTANTS.K_35_ACE_DF_K)) : null,
    netServeIndexPct: svpt > 0 ? round1(((aces - df) / svpt) * 100) : null,
    serveDependencePct:
      svWon + retWon > 0 ? round1((svWon / (svWon + retWon)) * 100) : null,
    bpConvertedPct1: bpConvRate !== null ? round1(bpConvRate * 100) : null,
    bpSavedPct: bpSavedRate !== null ? round1(bpSavedRate * 100) : null,
    bpGeneratedPerReturnGame: oppSvGms > 0 ? round2(oppBpFaced / oppSvGms) : null,
    breakEfficiencyPct: bpConvRate !== null ? round1(bpConvRate * 100) : null,
    bpPressureDeltaPct:
      bpConvRate !== null && breakRate !== null ? round1((bpConvRate - breakRate) * 100) : null,
    spwAdjPct: spwAdj !== null ? round1(spwAdj) : round1(tourSpw * 100),
    rpwAdjPct: rpwAdj !== null ? round1(rpwAdj) : round1(tourRpw * 100),
    holdDeltaPct: holdDelta !== null ? round1(holdDelta) : null,
    aceAdjMultiplier: aceAdjMult !== null ? round2(aceAdjMult) : null,
    clutchIndexPct: clutchContrast !== null ? round1(clutchContrast.clutchPp) : null,
    setFatiguePct: null,
    servePlusOnePct: null,
  };
}

/**
 * Returns the active calendar year (auto-resets every Jan 1).
 * Accepts an optional reference date for deterministic unit testing.
 */
export function getCurrentCalendarYear(referenceDate?: Date | string): number {
  if (typeof referenceDate === 'string') {
    const parsed = Number(referenceDate.slice(0, 4));
    if (Number.isFinite(parsed) && parsed >= 1970) return parsed;
  }
  if (referenceDate instanceof Date) {
    return referenceDate.getUTCFullYear();
  }
  return new Date().getFullYear();
}

/**
 * Filter matches by Surface, Tournament, and Period.
 * Note: Returns newest-first array.
 * - "SEASON" strictly filters the active calendar year [YYYY-01-01 .. YYYY-12-31].
 * - "ALL" includes all recorded matches.
 */
export function filterPlayerMatches(
  allMatches: PlayerMatchPerspective[],
  surface: LiveSurfaceKey,
  tournament: string,
  period: RankingStatsWindowKey,
  referenceYear?: number
): PlayerMatchPerspective[] {
  let list = allMatches.filter((m) => m.status === 'Finished');

  if (surface !== 'All') {
    list = list.filter((m) => m.baseSurface === surface);
  }
  if (tournament !== 'ALL') {
    list = list.filter((m) => m.tournamentId === tournament);
  }

  const rule = WINDOW_ELIGIBILITY[period];
  if (period === 'SEASON') {
    const activeYear = referenceYear ?? getCurrentCalendarYear();
    const startIso = `${activeYear}-01-01`;
    const endIso = `${activeYear}-12-31`;
    return list.filter(
      (m) => m.seasonYear === activeYear && m.date >= startIso && m.date <= endIso
    );
  }
  if (period === 'ALL') {
    return list;
  }
  return list.slice(0, rule.maxCount);
}

/**
 * Compute Racha streak (vs player active metric average) and Delta (window avg vs baseline season/surface avg).
 * Matches the active period length: U5=5, U10=10, U15=15, U20=20 (capped at 20 recent matches for SEASON/ALL).
 */
export function computeRachaU5AndDelta(
  filteredMatches: PlayerMatchPerspective[],
  baselineMatches: PlayerMatchPerspective[],
  metricKey: string,
  period: RankingStatsWindowKey = 'U5',
  tour: RapidTour = 'ATP'
): {
  rachaU5: RachaCheckItem[];
  u5Avg: number;
  baselineAvg: number;
  delta: number;
  longestStreak: number;
  hitsCount: number;
} {
  const def = getMetricDef(metricKey);
  const extractVals = (arr: PlayerMatchPerspective[]) =>
    arr
      .map((m) => extractMatchMetricValue(m, metricKey, tour))
      .filter((v): v is number => v !== null && Number.isFinite(v));

  const windowVals = extractVals(filteredMatches);
  const baselineVals = extractVals(baselineMatches);
  const baselineAvg =
    baselineVals.length > 0
      ? baselineVals.reduce((a, b) => a + b, 0) / baselineVals.length
      : windowVals.length > 0
      ? windowVals.reduce((a, b) => a + b, 0) / windowVals.length
      : 0;

  // Player mean for hit/miss check in the streak strip: compares against player baseline (or window avg if tight)
  const comparisonMean = baselineVals.length >= 6 ? baselineAvg : (windowVals.reduce((a, b) => a + b, 0) / Math.max(1, windowVals.length));

  const streakLimit = Math.min(WINDOW_ELIGIBILITY[period]?.maxCount ?? 5, 20);
  const streakMatches = (filteredMatches.length > 0 ? filteredMatches : baselineMatches).slice(
    0,
    streakLimit
  );
  const u5Vals = extractVals(streakMatches);
  const u5Avg = u5Vals.length > 0 ? u5Vals.reduce((a, b) => a + b, 0) / u5Vals.length : 0;

  const rachaU5: RachaCheckItem[] = streakMatches
    .map((m) => {
      const val = extractMatchMetricValue(m, metricKey, tour);
      if (val === null) return null;
      const hit = def.sortDir === 'asc' ? val <= comparisonMean : val >= comparisonMean;
      return {
        matchId: m.matchId,
        date: m.date,
        tournamentName: m.tournamentName,
        surface: m.baseSurface,
        opponentName: m.opponentName,
        opponentRank: m.opponentRank,
        score: m.score,
        won: m.won,
        value: round1(val),
        hit,
      };
    })
    .filter((item): item is RachaCheckItem => item !== null)
    .reverse(); // oldest on left -> newest on right for intuitive streak reading

  let longestStreak = 0;
  let running = 0;
  let hitsCount = 0;
  for (const item of rachaU5) {
    if (item.hit) {
      running++;
      hitsCount++;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  const delta = round1(u5Avg - baselineAvg);

  return {
    rachaU5,
    u5Avg: round1(u5Avg),
    baselineAvg: round1(baselineAvg),
    delta,
    longestStreak,
    hitsCount,
  };
}

export function getTierMaxRank(tier: SidebarRivalTier): number {
  switch (tier) {
    case 'TOP_10':
      return 10;
    case 'TOP_20':
      return 20;
    case 'TOP_50':
      return 50;
    case 'TOP_100':
      return 100;
    case 'ALL':
    default:
      return Number.POSITIVE_INFINITY;
  }
}

export function computeActiveFilterCircuitAverage(
  rows: ComputedPlayerRow[],
  metricKey: string
): number | null {
  const qualifiedVals = rows
    .filter((r) => r.qualified && r.metrics[metricKey] !== null && r.metrics[metricKey] !== undefined)
    .map((r) => r.metrics[metricKey] as number);
  const pool =
    qualifiedVals.length > 0
      ? qualifiedVals
      : rows
          .map((r) => r.metrics[metricKey])
          .filter((v): v is number => v !== null && v !== undefined);
  if (pool.length === 0) return null;
  return pool.reduce((a, b) => a + b, 0) / pool.length;
}

/**
 * Resolves the best matching `playerStatsBySurface` summary for a requested surface.
 * Uses the exact surface (`Hard`/`Clay`/`Grass`) when present, otherwise falls back to `All` (`general`).
 */
export function resolvePlayerStatsAggregate(
  rec: PlayerRecord,
  surface: LiveSurfaceKey
): PlayerStatsAggregateSummary | null {
  const bySurface = rec.playerStatsBySurface;
  if (!bySurface) return null;
  if (surface !== 'All' && bySurface[surface]) {
    return bySurface[surface] ?? null;
  }
  return bySurface.All ?? null;
}

/** Exact 5-tier sorting hierarchy from PDF Section 5.4 */
export function sortAndFilterRankingPlayers(
  records: PlayerRecord[],
  filters: FilterState
): ComputedPlayerRow[] {
  const def = getMetricDef(filters.metricKey);
  const maxRank = getTierMaxRank(filters.tier);
  const normalizeText = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const q = normalizeText(filters.search.trim());
  const rankDigits = q.replace(/^#/, '');
  const isTournamentFiltered = filters.tournament !== 'ALL';
  const isSpecificTournament = filters.tournament !== 'ALL';

  const rows: ComputedPlayerRow[] = [];

  for (const rec of records) {
    if (rec.identity.tour !== filters.tour) continue;
    if (rec.identity.latestRank > maxRank) continue;

    if (q.length > 0) {
      const nameMatch =
        normalizeText(rec.identity.officialName).includes(q) ||
        normalizeText(rec.identity.shortName).includes(q);
      const countryMatch =
        normalizeText(rec.identity.countryName).includes(q) ||
        normalizeText(rec.identity.nationality) === q;
      const rankMatch =
        rankDigits.length > 0 &&
        /^\d+$/.test(rankDigits) &&
        String(rec.identity.latestRank) === rankDigits;
      const tournMatch = rec.matches.some((m) => normalizeText(m.tournamentName).includes(q));
      if (!nameMatch && !countryMatch && !rankMatch && !tournMatch) continue;
    }

    const filteredMatches = filterPlayerMatches(
      rec.matches,
      filters.surface,
      filters.tournament,
      filters.period
    );
    // Baseline matches for Delta calculation: broader season/surface history (independent of U5 cap)
    const baselineMatches = filterPlayerMatches(
      rec.matches,
      filters.surface,
      'ALL',
      'ALL'
    );

    const physicalLoad = computePhysicalLoad(rec.matches);
    const metrics = computeMatchAggregates(filteredMatches, filters.tour, physicalLoad);
    let matchesInWindow = filteredMatches.length;
    let observedSample = filteredMatches.filter(
      (m) => extractMatchMetricValue(m, filters.metricKey, filters.tour) !== null
    ).length;

    // Fallback to TennisStats /player-stats (last12) aggregate when finished box-scores aren't in the snapshot
    const statsAggregate = resolvePlayerStatsAggregate(rec, filters.surface);
    let usedPlayerStatsAggregate = false;
    if (statsAggregate) {
      for (const [mKey, val] of Object.entries(statsAggregate.metrics)) {
        if (val !== null && val !== undefined && Number.isFinite(val)) {
          if (metrics[mKey] === null || metrics[mKey] === undefined) {
            metrics[mKey] = val;
            if (mKey === filters.metricKey) {
              usedPlayerStatsAggregate = true;
            }
          }
        }
      }
      if (usedPlayerStatsAggregate && observedSample === 0) {
        if (statsAggregate.sampleMatches && statsAggregate.sampleMatches > 0) {
          observedSample = statsAggregate.sampleMatches;
          matchesInWindow = Math.max(matchesInWindow, statsAggregate.sampleMatches);
        }
      }
    }

    const careerStats = rec.careerYearlyStats ?? [];
    let careerMetricOverride: number | null = null;
    if (filters.period === 'ALL' && filters.tournament === 'ALL' && careerStats.length > 0) {
      let totalCareerMatches = 0;
      const weightedSums: Record<string, number> = {};
      const weightedCounts: Record<string, number> = {};

      for (const yearRow of careerStats) {
        const surfSlice = yearRow.surfaces[filters.surface];
        if (!surfSlice || surfSlice.matches <= 0) continue;
        totalCareerMatches += surfSlice.matches;
        for (const [mKey, dist] of Object.entries(surfSlice.metrics)) {
          weightedSums[mKey] = (weightedSums[mKey] ?? 0) + dist.avg * surfSlice.matches;
          weightedCounts[mKey] = (weightedCounts[mKey] ?? 0) + surfSlice.matches;
        }
      }

      if (totalCareerMatches > 0) {
        matchesInWindow = totalCareerMatches;
        observedSample = totalCareerMatches;
        for (const [mKey, sumVal] of Object.entries(weightedSums)) {
          if (mKey === 'fatigue14dHours') continue;
          const cnt = weightedCounts[mKey];
          if (cnt > 0) {
            const mDef = getMetricDef(mKey);
            const raw = sumVal / cnt;
            metrics[mKey] =
              mDef.format === 'num2' || mDef.format === 'mult2'
                ? round2(raw)
                : mDef.format === 'int' || mDef.format === 'pct'
                ? Math.round(raw)
                : round1(raw);
          }
        }
        careerMetricOverride = metrics[filters.metricKey] ?? null;
      }
    }

    const activeVal = metrics[filters.metricKey] ?? null;

    const qualified =
      usedPlayerStatsAggregate && activeVal !== null
        ? true
        : isRankingMetricQualified(
            filters.period,
            matchesInWindow,
            observedSample,
            filters.metricKey,
            rec.identity.careerDistinctYears,
            isTournamentFiltered,
            isSpecificTournament
          );

    const { rachaU5, u5Avg, baselineAvg: rawBaselineAvg, delta: rawDelta, longestStreak, hitsCount } =
      computeRachaU5AndDelta(
        filteredMatches,
        baselineMatches,
        filters.metricKey,
        filters.period,
        filters.tour
      );
    const baselineAvg =
      careerMetricOverride !== null
        ? round1(careerMetricOverride)
        : usedPlayerStatsAggregate && activeVal !== null
        ? round1(activeVal)
        : rawBaselineAvg;
    const delta =
      careerMetricOverride !== null
        ? round1(u5Avg - baselineAvg)
        : usedPlayerStatsAggregate && rachaU5.length === 0
        ? 0
        : rawDelta;

    const seriesNewToOld = filteredMatches
      .map((m) => extractMatchMetricValue(m, filters.metricKey, filters.tour))
      .filter((v): v is number => v !== null && Number.isFinite(v));

    const windowSummary = computeWindowSummary(def.label, seriesNewToOld);
    const sequence = analyzeSequencesAndTrend(seriesNewToOld, baselineAvg);
    const regression = analyzeRegressionToMean([...seriesNewToOld].reverse());
    const dna = buildPlayerDNA(rec.identity, filteredMatches.length > 0 ? filteredMatches : baselineMatches);

    rows.push({
      player: rec.identity,
      metrics,
      activeMetricValue: activeVal,
      activeMetricDelta: delta,
      rachaU5,
      u5AvgForMetric: usedPlayerStatsAggregate && rachaU5.length === 0 && activeVal !== null ? round1(activeVal) : u5Avg,
      baselineAvgForMetric: baselineAvg,
      longestStreak,
      hitsCount,
      matchesInWindow,
      observedSample,
      qualified,
      filteredMatches,
      allMatches: rec.matches,
      exhibitionMatches: rec.exhibitionMatches ?? [],
      careerYearlyStats: careerStats,
      dna,
      physicalLoad,
      windowSummary,
      sequence,
      regression,
      deltaVsCircuit: null,
      hasPlayerStatsAggregate: Boolean(statsAggregate),
    });
  }

  const circuitAvg = computeActiveFilterCircuitAverage(rows, filters.metricKey);
  if (circuitAvg !== null) {
    for (const r of rows) {
      if (r.activeMetricValue !== null) {
        r.deltaVsCircuit = round1(r.activeMetricValue - circuitAvg);
      }
    }
  }

  const isBinary = RANKING_BINARY_KEYS.has(filters.metricKey);
  const isWorst = filters.sortOrder === 'WORST';
  const effectiveSortDir: 'asc' | 'desc' = isWorst
    ? def.sortDir === 'asc'
      ? 'desc'
      : 'asc'
    : def.sortDir;

  rows.sort((a, b) => {
    const aVal = a.activeMetricValue;
    const bVal = b.activeMetricValue;
    // 1. Nulls always last (tie-break rank asc)
    if (aVal === null && bVal === null) return a.player.latestRank - b.player.latestRank;
    if (aVal === null) return 1;
    if (bVal === null) return -1;

    // 2. Qualified always above non-qualified
    if (a.qualified !== b.qualified) return a.qualified ? -1 : 1;

    // 3. Binary metric tie hierarchy: value -> longestStreak -> hits ratio -> sample
    if (isBinary) {
      if (aVal !== bVal) {
        return effectiveSortDir === 'asc' ? aVal - bVal : bVal - aVal;
      }
      if (b.longestStreak !== a.longestStreak) {
        return isWorst ? a.longestStreak - b.longestStreak : b.longestStreak - a.longestStreak;
      }
      const aRatio = a.rachaU5.length > 0 ? a.hitsCount / a.rachaU5.length : 0;
      const bRatio = b.rachaU5.length > 0 ? b.hitsCount / b.rachaU5.length : 0;
      if (bRatio !== aRatio) {
        return isWorst ? aRatio - bRatio : bRatio - aRatio;
      }
      if (b.observedSample !== a.observedSample) return b.observedSample - a.observedSample;
    } else {
      // 4. Numeric metric: value by effectiveSortDir -> observedSample desc -> matches desc
      if (aVal !== bVal) {
        return effectiveSortDir === 'asc' ? aVal - bVal : bVal - aVal;
      }
      if (b.observedSample !== a.observedSample) return b.observedSample - a.observedSample;
      if (b.matchesInWindow !== a.matchesInWindow) return b.matchesInWindow - a.matchesInWindow;
    }

    // 5. Final tie-break: rank asc -> name asc
    if (a.player.latestRank !== b.player.latestRank) {
      return a.player.latestRank - b.player.latestRank;
    }
    return a.player.officialName.localeCompare(b.player.officialName);
  });

  return rows;
}

/** Exact Podium Top 3 (qualified only) from PDF Section 5.4 */
export function computeRankingTop3Podium(rows: ComputedPlayerRow[]): ComputedPlayerRow[] {
  const qualified = rows.filter((r) => r.qualified && r.activeMetricValue !== null);
  if (qualified.length >= 3) return qualified.slice(0, 3);
  const fallback = rows.filter((r) => r.activeMetricValue !== null);
  return fallback.slice(0, 3);
}

/** Format unified sample chip for Podium Top 3 (e.g. "U5 · Todas · 5 part.") */
export function formatUnifiedSampleChip(
  period: RankingStatsWindowKey,
  surface: LiveSurfaceKey,
  matchCount: number
): string {
  const pLabel = WINDOW_ELIGIBILITY[period].shortLabel;
  const sLabel = surface === 'All' ? 'Todas' : surface;
  return `${pLabel} · ${sLabel} · ${matchCount} part.`;
}

/** Exact evaluateLineOutcome from PDF Section 5.1 */
export function evaluateLineOutcome(
  value: number,
  line: number,
  side: 'OVER' | 'UNDER',
  options?: { isBinary?: boolean; isHandicap?: boolean }
): 'HIT' | 'MISS' | 'PUSH' {
  if (options?.isBinary) {
    const yes = value >= 1;
    if (side === 'OVER') return yes ? 'HIT' : 'MISS';
    return !yes ? 'HIT' : 'MISS';
  }
  if (options?.isHandicap) {
    const adjusted = round2(value + line);
    if (adjusted === 0) return 'PUSH';
    if (side === 'OVER') return adjusted > 0 ? 'HIT' : 'MISS';
    return adjusted < 0 ? 'HIT' : 'MISS';
  }
  const diff = round2(value - line);
  if (diff === 0) return 'PUSH';
  if (side === 'OVER') return diff > 0 ? 'HIT' : 'MISS';
  return diff < 0 ? 'HIT' : 'MISS';
}

function marketToMetricKey(market: RapidMarket): string {
  switch (market) {
    case 'ACES':
      return 'acesPerMatch';
    case 'DOUBLE_FAULTS':
      return 'doubleFaultsPerMatch';
    case 'BREAK_POINTS_CONVERTED':
      return 'breaksPerMatch';
    case 'TOTAL_GAMES':
      return 'totalGamesPerMatch';
    case 'PLAYER_GAMES':
      return 'playerGamesPerMatch';
    case 'GAME_HANDICAP':
      return 'gameHandicapAvg';
    case 'FIRST_SET_GAMES':
      return 'firstSetGamesPerMatch';
    case 'TOTAL_SETS':
      return 'totalSetsPerMatch';
    case 'TIEBREAKS':
      return 'tiebreaksPerMatch';
  }
}

/** ATENAS V2: normalCdf & poissonOverProb replaced by exact DP and Negative Binomial in ./atenas/coreMath */

/**
 * ATENAS-v2.0.0-rc1 Dynamic Prop Projection Engine.
 * Replaces RAPID V1 parallel Motor A / Normal approx with:
 * - Empirical-Bayes shrinkage (Gamma-Poisson) & half-life ESS (K-03 / K-04)
 * - Exact DP match/set/game/TB distributions (Vol. 2 §2.4)
 * - Negative Binomial count distributions with explicit Push (K-25, Vol. 2 §2.10.1)
 * - ADN Dinámico capped adjustment (C in [-12%, +12%], sigma <= +25%)
 * - Wilson 95% CI, EV with push, break-even odds & quarter Kelly (Vol. 2 §2.12, Vol. 5 §5.5)
 */
export function computeDynamicPropProjection(
  player: PlayerRecord,
  market: RapidMarket,
  line: number,
  side: 'OVER' | 'UNDER',
  surface: BaseSurface,
  windowSize: number,
  opponentRank = 35,
  odds?: number
): PropProjectionResult {
  const metricKey = marketToMetricKey(market);
  const isHandicap = market === 'GAME_HANDICAP';
  const isCount =
    market === 'ACES' ||
    market === 'DOUBLE_FAULTS' ||
    market === 'BREAK_POINTS_CONVERTED';
  const isDpMarket =
    market === 'TOTAL_GAMES' ||
    market === 'PLAYER_GAMES' ||
    market === 'GAME_HANDICAP' ||
    market === 'FIRST_SET_GAMES' ||
    market === 'TOTAL_SETS' ||
    market === 'TIEBREAKS';

  const finished = player.matches.filter((m) => m.status === 'Finished');
  const fullVals = finished
    .map((m) => extractMatchMetricValue(m, metricKey, player.identity.tour))
    .filter((v): v is number => v !== null && Number.isFinite(v));

  const windowSlice = finished.slice(0, windowSize);
  const windowVals = windowSlice
    .map((m) => extractMatchMetricValue(m, metricKey, player.identity.tour))
    .filter((v): v is number => v !== null && Number.isFinite(v));

  const fullSummary = computeWindowSummary('full', fullVals);
  const windowSummary = computeWindowSummary('win', windowVals);
  const baseline = getDefaultBaseline(player.identity.tour, surface);

  // Half-life decay weights & Kish ESS (K-03 structural 180d vs K-04 form 60d)
  const halfLife = isCount
    ? ATENAS_CONSTANTS.K_03_HALF_LIFE_STRUCTURAL_DAYS
    : ATENAS_CONSTANTS.K_04_HALF_LIFE_FORM_DAYS;
  const refTs = finished[0]?.timestamp ?? Date.now();
  const dayMs = 86_400_000;
  const decayWeights = finished.map((m) =>
    decayWeight(Math.max(0, (refTs - m.timestamp) / dayMs), halfLife)
  );
  const ess = effectiveSampleSize(decayWeights);

  // Prior strength via Gamma-Poisson empirical-Bayes
  const muPrior = Math.max(
    0.5,
    fullSummary.sampleSize > 0
      ? fullSummary.mean
      : market === 'ACES'
      ? baseline.acesPerMatch
      : market === 'DOUBLE_FAULTS'
      ? 3.0
      : 2.5
  );
  const betweenSd = Math.max(0.5, fullSummary.stdDev * 0.45);
  const kPrior = isCount ? gammaPoissonPriorStrength(muPrior, betweenSd) : 6.0;
  const phiPrior = ATENAS_CONSTANTS.K_25_NB_PHI[
    market === 'DOUBLE_FAULTS'
      ? 'DOUBLE_FAULTS'
      : market === 'BREAK_POINTS_CONVERTED'
      ? 'BREAK_POINTS_CONVERTED'
      : market === 'TOTAL_GAMES'
      ? 'TOTAL_GAMES'
      : market === 'TOTAL_SETS'
      ? 'TOTAL_SETS'
      : market === 'TIEBREAKS'
      ? 'TIEBREAKS'
      : 'ACES'
  ];

  // Build ADN Dinámico profile (default LABEL_ONLY weights -> zero distortion until validated)
  const adn = buildAdnProfileFromMatches({
    playerId: player.identity.playerId,
    metricKey,
    tour: player.identity.tour,
    matchesNewestFirst: finished,
    valuesNewestFirst: windowVals.length > 0 ? windowVals : fullVals,
    muPrior,
    kPrior,
    phi: phiPrior,
    circuitMean: baseline.acesPerMatch,
    line,
  });

  // Compute observed player SPW / RPW for exact DP solver (Vol. 2 §2.4–2.6)
  let svpt = 0;
  let svWon = 0;
  let oSvpt = 0;
  let oSvWon = 0;
  for (const m of finished.slice(0, 20)) {
    if (!m.hasCompleteServeStats) continue;
    svpt += m.playerStats.servicePoints ?? 0;
    svWon += (m.playerStats.firstServePointsWon ?? 0) + (m.playerStats.secondServePointsWon ?? 0);
    oSvpt += m.opponentStats.servicePoints ?? 0;
    oSvWon +=
      (m.opponentStats.firstServePointsWon ?? 0) + (m.opponentStats.secondServePointsWon ?? 0);
  }
  const playerSpw = svpt > 0 ? svWon / svpt : baseline.spw;
  const playerRpw = oSvpt > 0 ? (oSvpt - oSvWon) / oSvpt : baseline.rpw;

  // Approximate opponent serve/return strength from rank log gap relative to circuit baseline
  const rankLogEdge = clamp(
    Math.log2(Math.max(1, opponentRank) / Math.max(1, player.identity.latestRank)),
    -2.5,
    2.5
  );
  const oppStrengthShift = -rankLogEdge * 0.015;
  const oppSpw = clamp(baseline.spw + oppStrengthShift, 0.44, 0.78);
  const oppRpw = clamp(baseline.rpw - oppStrengthShift, 0.22, 0.56);

  // Barnett-Clarke (gamma = 1.00, K-01) point win probs
  const aMatch = barnettClarke(playerSpw, oppRpw, baseline.spw, baseline.rpw);
  const bMatch = barnettClarke(oppSpw, playerRpw, baseline.spw, baseline.rpw);

  // Physical load context from ADN Dinámico exponential fatigue
  const fatigueHours = adn.fatigue.hours ?? 0;
  const fatigueExcess = Math.max(0, adn.fatigue.z ?? 0);

  let surfaceDeltaPct = 0;
  if (market === 'ACES') {
    surfaceDeltaPct = ((getDefaultBaseline(player.identity.tour, surface).aceRate /
      getDefaultBaseline(player.identity.tour, 'All').aceRate) - 1) * 100;
  } else if (market === 'BREAK_POINTS_CONVERTED') {
    surfaceDeltaPct = surface === 'Clay' ? 8 : surface === 'Grass' ? -8 : 0;
  } else if (market === 'TIEBREAKS' || market === 'FIRST_SET_GAMES') {
    surfaceDeltaPct = surface === 'Grass' ? 5 : surface === 'Clay' ? -4 : 0;
  }
  const rankDeltaPct = isHandicap ? rankLogEdge * 3.2 : market === 'ACES' ? rankLogEdge * 2.0 : 0;
  const workloadDeltaPct = -fatigueExcess * 1.5;
  const restDeltaPct = 0; // Guarded: no sub-day hour penalty without exact timestamps (D-01 fix)
  const totalDeltaPct = clamp(surfaceDeltaPct + rankDeltaPct + workloadDeltaPct, -12, 12);

  // Empirical hit / miss / push on the window slice
  let hits = 0;
  let misses = 0;
  let pushes = 0;
  let currentStreak = 0;
  let streakBroken = false;
  let bestStreak = 0;
  let running = 0;

  for (const val of windowVals) {
    const out = evaluateLineOutcome(val, line, side, { isHandicap });
    if (out === 'PUSH') {
      pushes++;
      continue;
    }
    if (out === 'HIT') {
      hits++;
      running++;
      if (running > bestStreak) bestStreak = running;
      if (!streakBroken) currentStreak++;
    } else {
      misses++;
      running = 0;
      streakBroken = true;
    }
  }

  const decisiveTotal = hits + misses;
  const empiricalProb = decisiveTotal > 0 ? hits / decisiveTotal : 0.5;
  const [wilsonLo, wilsonHi] = wilsonInterval(hits, decisiveTotal);

  let projectedValue = adn.adjustment?.muProj ?? muPrior;
  let modelProb = 0.5;
  let pushProb = 0;
  let distributionUsed: PropProjectionResult['distributionUsed'] = 'NEGBIN';
  let sigmaProj = adn.adjustment?.sigmaProj ?? Math.max(0.5, fullSummary.stdDev);

  if (isDpMarket) {
    distributionUsed = 'DP_EXACT';
    const ruleset = resolveRuleset(3);
    const summaryDp = summarizeMatch(aMatch, bMatch, {
      firstServer: 'average',
      ruleset,
      lineGames: market === 'TOTAL_GAMES' ? line : undefined,
    });

    if (market === 'TOTAL_GAMES') {
      projectedValue = summaryDp.expectedGames;
      sigmaProj = summaryDp.stdGames;
      const pOver = summaryDp.pOverLine ?? 0.5;
      pushProb = summaryDp.pPushLine ?? 0;
      modelProb = side === 'OVER' ? pOver : Math.max(0, 1 - pOver - pushProb);
    } else if (market === 'PLAYER_GAMES') {
      projectedValue = summaryDp.expectedGamesA;
      sigmaProj = summaryDp.stdGames * 0.62;
      const z = (line - projectedValue) / Math.max(0.5, sigmaProj);
      const pOver = clamp(1 - normalCdfAtenas(z), 0.01, 0.99);
      modelProb = side === 'OVER' ? pOver : 1 - pOver;
    } else if (market === 'GAME_HANDICAP') {
      projectedValue = summaryDp.expectedHandicapA;
      sigmaProj = Math.max(2.5, summaryDp.stdGames * 0.72);
      const z = (projectedValue + line) / sigmaProj;
      modelProb = clamp(side === 'OVER' ? normalCdfAtenas(z) : 1 - normalCdfAtenas(z), 0.01, 0.99);
    } else if (market === 'FIRST_SET_GAMES') {
      projectedValue = summaryDp.expectedFirstSetGames;
      sigmaProj = 1.85;
      const z = (line - projectedValue) / sigmaProj;
      const pOver = clamp(1 - normalCdfAtenas(z), 0.01, 0.99);
      modelProb = side === 'OVER' ? pOver : 1 - pOver;
    } else if (market === 'TOTAL_SETS') {
      projectedValue = summaryDp.expectedSets;
      sigmaProj = 0.5;
      const p3Sets = summaryDp.pDecider;
      const isInt = Math.abs(line - Math.round(line)) < 1e-9;
      if (line < 2.5) {
        modelProb = side === 'OVER' ? p3Sets : 1 - p3Sets;
      } else if (isInt && Math.round(line) === 2) {
        pushProb = 1 - p3Sets;
        modelProb = side === 'OVER' ? p3Sets : 0;
      } else {
        modelProb = side === 'OVER' ? p3Sets : 1 - p3Sets;
      }
    } else {
      // TIEBREAKS
      projectedValue = summaryDp.expectedTb;
      const nb = countLineProbs('negbin', line, { mu: Math.max(0.05, projectedValue), phi: phiPrior });
      distributionUsed = 'NEGBIN';
      pushProb = nb.push;
      modelProb = side === 'OVER' ? nb.over : nb.under;
      sigmaProj = Math.sqrt(nb.variance);
    }
  } else {
    // Count markets: Negative Binomial by moments (Vol. 2 §2.10.1, GT-10)
    const adjMu = Math.max(0.1, projectedValue * (1 + totalDeltaPct / 100));
    projectedValue = adjMu;
    const varTarget = Math.max(
      adjMu * 1.05,
      adjMu + phiPrior * adjMu * adjMu
    );
    const nb = countLineProbs('negbin', line, { mu: adjMu, variance: varTarget });
    distributionUsed = nb.distributionUsed === 'poisson' ? 'POISSON' : 'NEGBIN';
    pushProb = nb.push;
    modelProb = side === 'OVER' ? nb.over : nb.under;
    sigmaProj = Math.sqrt(nb.variance);
  }

  // ATENAS V2: report pure model probability (never fake 0.72/0.28 blend, D-15 fix)
  const modelProbPct = Math.round(clamp(modelProb, 0.01, 0.99) * 100);
  const calibratedProbPct = modelProbPct;
  const empiricalHitRatePct = decisiveTotal > 0 ? Math.round(empiricalProb * 100) : 0;

  const edge = isHandicap ? round1(projectedValue + line) : round1(projectedValue - line);
  const hasOdds = typeof odds === 'number' && Number.isFinite(odds) && odds > 1.01;
  const ev = hasOdds ? expectedValueWithPush(modelProb, odds!, pushProb) : undefined;
  const beProb = hasOdds ? breakEvenProb(odds!, pushProb) : undefined;
  const beOdds = modelProb > 0.01 ? (1 - pushProb) / modelProb : undefined;
  const kellyQ = hasOdds ? fractionalKellyQuarter(modelProb, odds!, pushProb) * 100 : undefined;

  // Vol. 5 §5.5 Verdict rule: VALOR requires price + EV_lo > 0; without odds only FAVORABLE/NEUTRAL/NO BET
  let verdict: PropProjectionResult['verdict'] = 'NEUTRAL';
  if (ess < 4 && decisiveTotal < 4) {
    verdict = 'NEUTRAL';
  } else if (hasOdds && ev !== undefined && ev > 0.03 && modelProb >= (beProb ?? 0.5) + 0.02) {
    verdict = 'HIGH_VALUE';
  } else if (modelProbPct >= 58) {
    verdict = 'FAVORABLE';
  } else if (modelProbPct < 45) {
    verdict = 'DESFAVORABLE';
  }

  // Confidence by interval width (Vol. 5 §5.5)
  const ciWidth = wilsonHi - wilsonLo;
  const confidenceLabel: PropProjectionResult['confidenceLabel'] =
    decisiveTotal < 4 ? 'INSUFICIENTE' : ciWidth <= 0.25 ? 'ALTA' : ciWidth <= 0.45 ? 'MEDIA' : 'BAJA';

  const signalTone: PropProjectionResult['signalTone'] =
    calibratedProbPct >= 62 ? 'high' : calibratedProbPct >= 46 ? 'medium' : 'low';

  const every = hits > 0 ? Math.round(decisiveTotal / hits) : 0;
  const frequencyLabel = hits > 0 ? `1 de cada ${every} partidos` : 'Sin aciertos en muestra';

  return {
    market,
    line,
    side,
    windowMean: round1(windowSummary.mean),
    fullMean: round1(fullSummary.mean),
    projectedValue: round1(projectedValue),
    empiricalHitRatePct,
    modelProbPct,
    calibratedProbPct,
    edge,
    verdict,
    signalTone,
    surfaceDeltaPct: round1(surfaceDeltaPct),
    rankDeltaPct: round1(rankDeltaPct),
    workloadDeltaPct: round1(workloadDeltaPct),
    restDeltaPct: round1(restDeltaPct),
    totalDeltaPct: round1(totalDeltaPct),
    hits,
    misses,
    pushes,
    currentStreak,
    bestStreak,
    frequencyLabel,
    engineVersion: ATENAS_ENGINE_VERSION,
    distributionUsed,
    pushProbPct: round1(pushProb * 100),
    wilsonLowPct: round1(wilsonLo * 100),
    wilsonHighPct: round1(wilsonHi * 100),
    effectiveSampleSize: round1(ess),
    sigmaProj: round2(sigmaProj),
    confidenceLabel,
    evWithPush: ev !== undefined ? round2(ev) : undefined,
    breakEvenOdds: beOdds !== undefined ? round2(beOdds) : undefined,
    kellyQuarterPct: kellyQ !== undefined ? round2(kellyQ) : undefined,
    adnRegimeLabel: adn.regime.label,
    adnFatigueHours: round2(fatigueHours),
    adnContextCapped: adn.adjustment?.contextCapped ?? false,
  };
}
