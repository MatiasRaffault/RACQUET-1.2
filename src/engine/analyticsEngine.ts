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

/** Exact Markov Hold probability formula from PDF Section 2.2 */
export function computeExpectedHoldProb(p: number): number {
  const sp = clamp(p, 0.01, 0.99);
  const q = 1 - sp;
  const denom = sp * sp + q * q;
  if (denom < 1e-9) return 0.5;
  return (
    Math.pow(sp, 4) * (1 + 4 * q + 10 * q * q) +
    20 * Math.pow(sp, 3) * Math.pow(q, 3) * ((sp * sp) / denom)
  );
}

/** Extract single-match value for any metric key */
export function extractMatchMetricValue(
  match: PlayerMatchPerspective,
  metricKey: string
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
      return match.firstBreakOwn ? 100 : 0;
    case 'firstPointPct': {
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
      return ps.doubleFaults > 0 ? ps.aces / ps.doubleFaults : ps.aces;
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
      return (ps.aces / svpt) / 0.075;
    }
    case 'clutchIndexPct': {
      const totalPts = svpt + oppSvpt;
      if (totalPts <= 0) return null;
      const tpw = (firstWon + secondWon + (oppSvpt - (oppFirstWon + oppSecondWon))) / totalPts;
      const clutchDenom = bpFaced + oppBpFaced + match.tiebreaksPlayed * 3;
      if (clutchDenom <= 0) return 0;
      const clutchNum = bpSaved + breaks + (match.won ? match.tiebreaksPlayed * 2 : match.tiebreaksPlayed);
      return (clutchNum / clutchDenom - tpw) * 100;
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
  const structuralShiftDetected =
    n >= 12 && summary.stdDev > 0.05 && Math.abs(ma5 - avgPrior) >= 0.75 * summary.stdDev;

  let direction: TrendDirection = 'Stable';
  if (summary.cv > 0.65 && Math.abs(normalizedSlope) < 0.85) {
    direction = 'Volatile';
  } else if (normalizedSlope >= 0.55) {
    direction = 'Improving';
  } else if (normalizedSlope <= -0.55) {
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

  let regime: PerformanceRegimeId = 'STABLE';
  if (structuralShiftDetected) {
    regime = 'STRUCTURAL_SHIFT';
  } else if (ma5 - avgPrior > summary.stdDev * 0.65 && summary.stdDev > 0.05) {
    regime = 'POSITIVE_SPIKE';
  } else if (avgPrior - ma5 > summary.stdDev * 0.65 && summary.stdDev > 0.05) {
    regime = 'STATISTICAL_DIP';
  } else if (direction === 'Improving') {
    regime = 'SUSTAINED_UPTREND';
  } else if (direction === 'Declining') {
    regime = 'SUSTAINED_DOWNTREND';
  } else if (direction === 'Volatile') {
    regime = 'HIGH_VOLATILITY';
  }

  const summaryMap: Record<PerformanceRegimeId, string> = {
    POSITIVE_SPIKE: 'Pico positivo reciente sobre el promedio base.',
    STATISTICAL_DIP: 'Bache estadístico con potencial de rebote a la media.',
    SUSTAINED_UPTREND: 'Tendencia alcista sostenida en la ventana reciente.',
    SUSTAINED_DOWNTREND: 'Pendiente descendente sostenida en los últimos partidos.',
    STABLE: 'Comportamiento estable alrededor de su media habitual.',
    HIGH_VOLATILITY: 'Alta dispersión partido a partido; cautela en líneas altas.',
    STRUCTURAL_SHIFT: 'Cambio estructural detectado entre U5 y base histórica.',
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
  const baseSecondWon = tour === 'ATP' ? 0.52 : 0.46;
  const tourSpw = tour === 'ATP' ? 0.65 : 0.58;
  const tourRpw = tour === 'ATP' ? 0.38 : 0.44;
  const tourAceRate = tour === 'ATP' ? 0.08 : 0.04;
  const bpConvRate = oppBpFaced > 0 ? breaks / oppBpFaced : null;
  const bpSavedRate = bpFaced > 0 ? bpSaved / bpFaced : null;
  const aceRate = svpt > 0 ? aces / svpt : null;
  const eloLatest = matches[0]?.eloAfter ?? (tour === 'ATP' ? 1800 : 1750);

  const spwAdj =
    spwRate !== null ? clamp(spwRate + (0.015 * (eloLatest - 1800)) / 300, 0.3, 0.95) * 100 : null;
  const rpwAdj =
    rpwRate !== null ? clamp(rpwRate + (0.012 * (eloLatest - 1800)) / 300, 0.15, 0.7) * 100 : null;

  const holdDelta =
    holdRate !== null && spwRate !== null
      ? (holdRate - computeExpectedHoldProb(spwRate)) * 100
      : null;

  const clutchDenom = bpFaced + oppBpFaced + tiebreaks * 3;
  const clutchNum = bpSaved + breaks + Math.round(tiebreaks * (wins / n) * 3);
  const clutchIndex =
    clutchDenom >= 5 && tpwRate !== null ? (clutchNum / clutchDenom - tpwRate) * 100 : null;

  return {
    // Data Bet (19)
    acesPerMatch: serveMatches > 0 ? round1(aces / serveMatches) : null,
    doubleFaultsPerMatch: serveMatches > 0 ? round1(df / serveMatches) : null,
    breaksPerMatch: serveMatches > 0 ? round1(breaks / serveMatches) : null,
    firstBreakPct: Math.round((firstBreakCount / n) * 100),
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
    aceToDfRatio: df > 0 ? round2(aces / df) : aces > 0 ? round2(aces) : null,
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
    aceAdjMultiplier: aceRate !== null ? round2(aceRate / tourAceRate) : null,
    clutchIndexPct: clutchIndex !== null ? round1(clutchIndex) : null,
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
  period: RankingStatsWindowKey = 'U5'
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
      .map((m) => extractMatchMetricValue(m, metricKey))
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
      const val = extractMatchMetricValue(m, metricKey);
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
      (m) => extractMatchMetricValue(m, filters.metricKey) !== null
    ).length;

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

    const qualified = isRankingMetricQualified(
      filters.period,
      matchesInWindow,
      observedSample,
      filters.metricKey,
      rec.identity.careerDistinctYears,
      isTournamentFiltered,
      isSpecificTournament
    );

    const { rachaU5, u5Avg, baselineAvg: rawBaselineAvg, delta: rawDelta, longestStreak, hitsCount } =
      computeRachaU5AndDelta(filteredMatches, baselineMatches, filters.metricKey, filters.period);
    const baselineAvg = careerMetricOverride !== null ? round1(careerMetricOverride) : rawBaselineAvg;
    const delta = careerMetricOverride !== null ? round1(u5Avg - baselineAvg) : rawDelta;

    const seriesNewToOld = filteredMatches
      .map((m) => extractMatchMetricValue(m, filters.metricKey))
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
      u5AvgForMetric: u5Avg,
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

/** Normal CDF approximation (Abramowitz & Stegun) */
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const prob =
    d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - prob : prob;
}

/** Exact Poisson P(X > k) helper for count markets */
function poissonOverProb(lambda: number, line: number): number {
  const lam = Math.max(0.05, lambda);
  const kMax = Math.floor(line);
  let term = Math.exp(-lam);
  let cdf = term;
  for (let k = 1; k <= kMax; k++) {
    term = (term * lam) / k;
    cdf += term;
  }
  return clamp(1 - cdf, 0.01, 0.99);
}

/**
 * Exact 9-step Dynamic Prop Projection Engine (Motor A) from PDF Section 2.1
 */
export function computeDynamicPropProjection(
  player: PlayerRecord,
  market: RapidMarket,
  line: number,
  side: 'OVER' | 'UNDER',
  surface: BaseSurface,
  windowSize: number,
  opponentRank = 35
): PropProjectionResult {
  const metricKey = marketToMetricKey(market);
  const isHandicap = market === 'GAME_HANDICAP';
  const isCount =
    market === 'ACES' ||
    market === 'DOUBLE_FAULTS' ||
    market === 'BREAK_POINTS_CONVERTED' ||
    market === 'TIEBREAKS';

  const finished = player.matches.filter((m) => m.status === 'Finished');
  const fullVals = finished
    .map((m) => extractMatchMetricValue(m, metricKey))
    .filter((v): v is number => v !== null && Number.isFinite(v));

  const windowSlice = finished.slice(0, windowSize);
  const windowVals = windowSlice
    .map((m) => extractMatchMetricValue(m, metricKey))
    .filter((v): v is number => v !== null && Number.isFinite(v));

  const fullSummary = computeWindowSummary('full', fullVals);
  const windowSummary = computeWindowSummary('win', windowVals);

  // Step 1: Temporal window weight
  const baseRecentWeight =
    windowSize <= 5 ? 0.62 : windowSize <= 10 ? 0.74 : windowSize <= 15 ? 0.84 : 0.92;

  // Step 2: Shrinkage by spike/volatility
  const deviationZ =
    fullSummary.stdDev > 0.2 ? Math.abs(windowSummary.mean - fullSummary.mean) / fullSummary.stdDev : 0;
  const spikeShrinkPenalty = deviationZ >= 1.25 ? 0.14 : deviationZ >= 0.85 ? 0.07 : 0;
  const effectiveRecentWeight = clamp(baseRecentWeight - spikeShrinkPenalty, 0.45, 0.94);
  const blendedMean =
    windowSummary.mean * effectiveRecentWeight + fullSummary.mean * (1 - effectiveRecentWeight);

  // Step 4: Surface impact (%)
  let surfaceDeltaPct = 0;
  if (market === 'ACES') surfaceDeltaPct = surface === 'Grass' ? 9 : surface === 'Clay' ? -9 : 1;
  else if (market === 'DOUBLE_FAULTS') surfaceDeltaPct = surface === 'Grass' ? 3 : surface === 'Clay' ? -3 : 0;
  else if (market === 'BREAK_POINTS_CONVERTED') surfaceDeltaPct = surface === 'Clay' ? 10 : surface === 'Grass' ? -9 : 0;
  else if (market === 'TIEBREAKS' || market === 'FIRST_SET_GAMES')
    surfaceDeltaPct = surface === 'Grass' ? 6 : surface === 'Clay' ? -5 : 0;
  else if (market === 'TOTAL_GAMES' || market === 'PLAYER_GAMES' || market === 'TOTAL_SETS')
    surfaceDeltaPct = surface === 'Grass' ? 3 : surface === 'Clay' ? 1 : 0;

  // Step 5: Rival rank gap
  const rankLogEdge = clamp(Math.log2(Math.max(1, opponentRank) / Math.max(1, player.identity.latestRank)), -2.5, 2.5);
  let rankDeltaPct = 0;
  if (isHandicap) rankDeltaPct = rankLogEdge * 3.8;
  else if (market === 'ACES') rankDeltaPct = rankLogEdge * 2.2;
  else if (market === 'TOTAL_GAMES' || market === 'TOTAL_SETS' || market === 'TIEBREAKS') {
    const gap = Math.abs(rankLogEdge);
    rankDeltaPct = gap >= 1.5 ? -4 : gap <= 0.5 ? 2.5 : 0;
  }

  // Step 6: Physical load delta
  const load = computePhysicalLoad(player.matches);
  const intensity =
    load.marathonAlert === 'Critico' || load.marathonAlert === 'Elevado'
      ? 1.0
      : load.marathonAlert === 'Moderado'
      ? 0.45
      : 0;
  let workloadDeltaPct = 0;
  if (market === 'DOUBLE_FAULTS') workloadDeltaPct = 5 * intensity;
  else if (market === 'ACES') workloadDeltaPct = -3.5 * intensity;
  else if (market === 'TOTAL_GAMES' || market === 'TOTAL_SETS') workloadDeltaPct = 2.5 * intensity;

  // Step 7: Rest delta
  const restHours = load.daysSinceLastMatch * 24;
  let restDeltaPct = 0;
  if (restHours < 22) {
    if (market === 'DOUBLE_FAULTS') restDeltaPct = 6;
    else if (market === 'ACES') restDeltaPct = -5;
  } else if (restHours < 34) {
    if (market === 'DOUBLE_FAULTS') restDeltaPct = 2.5;
    else if (market === 'ACES') restDeltaPct = -2;
  }

  // Step 8: Clamped final projection
  const totalDeltaPct = clamp(surfaceDeltaPct + rankDeltaPct + workloadDeltaPct + restDeltaPct, -18, 18);
  let projectedValue: number;
  if (isHandicap) {
    projectedValue = blendedMean + (totalDeltaPct / 100) * 3.5;
  } else if (market === 'TOTAL_SETS') {
    projectedValue = clamp(blendedMean * (1 + totalDeltaPct / 100), 2.0, 4.8);
  } else if (market === 'FIRST_SET_GAMES') {
    projectedValue = clamp(blendedMean * (1 + totalDeltaPct / 100), 6.2, 12.8);
  } else {
    projectedValue = Math.max(0.1, blendedMean * (1 + totalDeltaPct / 100));
  }

  // Step 9: Empirical + Model probability calibration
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

  let modelProb: number;
  if (isCount) {
    const overP = poissonOverProb(projectedValue, line);
    modelProb = side === 'OVER' ? overP : 1 - overP;
  } else if (isHandicap) {
    const effStd = Math.max(3.4, fullSummary.stdDev * 0.65 + windowSummary.stdDev * 0.35);
    const z = (projectedValue + line) / effStd;
    modelProb = clamp(side === 'OVER' ? normalCdf(z) : 1 - normalCdf(z), 0.02, 0.98);
  } else {
    const minStd =
      market === 'TOTAL_GAMES'
        ? 3.2
        : market === 'PLAYER_GAMES'
        ? 2.2
        : market === 'FIRST_SET_GAMES'
        ? 1.5
        : market === 'TOTAL_SETS'
        ? 0.48
        : 1.2;
    const effStd = Math.max(minStd, fullSummary.stdDev * 0.6 + windowSummary.stdDev * 0.4);
    const z = (projectedValue - line) / effStd;
    modelProb = clamp(side === 'OVER' ? normalCdf(z) : 1 - normalCdf(z), 0.02, 0.98);
  }

  const calibratedProb = clamp(modelProb * 0.72 + empiricalProb * 0.28, 0.02, 0.98);
  const calibratedProbPct = Math.round(calibratedProb * 100);
  const empiricalHitRatePct = decisiveTotal > 0 ? Math.round(empiricalProb * 100) : 0;

  const edge = isHandicap ? round1(projectedValue + line) : round1(projectedValue - line);
  const edgeThreshold =
    market === 'TOTAL_SETS' || market === 'TIEBREAKS'
      ? 0.25
      : market === 'FIRST_SET_GAMES'
      ? 0.6
      : market === 'ACES' || market === 'DOUBLE_FAULTS' || market === 'BREAK_POINTS_CONVERTED'
      ? 0.8
      : 1.2;

  let verdict: PropProjectionResult['verdict'] = 'NEUTRAL';
  if (calibratedProbPct >= 70 && Math.abs(edge) >= edgeThreshold) verdict = 'HIGH_VALUE';
  else if (calibratedProbPct >= 58) verdict = 'FAVORABLE';
  else if (calibratedProbPct < 46) verdict = 'DESFAVORABLE';

  const signalTone: PropProjectionResult['signalTone'] =
    calibratedProbPct >= 65 ? 'high' : calibratedProbPct >= 45 ? 'medium' : 'low';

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
    modelProbPct: Math.round(modelProb * 100),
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
  };
}
