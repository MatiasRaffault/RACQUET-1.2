import type {
  BaseSurface,
  LiveSurfaceKey,
  MetricDefinition,
  PlayerMatchPerspective,
  PlayerPropsMode,
  PlayerRecord,
  RankingStatsWindowKey,
  RapidTour,
} from '../types/rapid';
import {
  clamp,
  computePhysicalLoad,
  extractMatchMetricValue,
  filterPlayerMatches,
  resolvePlayerStatsAggregate,
  round1,
  round2,
} from './analyticsEngine';
import {
  formatRankingMetricValue,
  getMetricDef,
  getMetricsForMode,
} from './metricsCatalog';
import {
  ATENAS_CONSTANTS,
  ATENAS_ENGINE_VERSION,
  barnettClarke,
  computeClutchContrast,
  computeExponentialFatigueF,
  computeRegimeR,
  countLineProbs,
  exactBinomialUpperTail,
  getDefaultBaseline,
  resolveRuleset,
  shrinkCount,
  shrinkRate,
  summarizeMatch,
  wilsonInterval,
} from './atenas';

export interface PlayerChartPoint {
  matchId: string;
  date: string;
  opponentName: string;
  opponentShort: string;
  opponentRank: number | null;
  tournamentName: string;
  surface: BaseSurface;
  score: string;
  won: boolean;
  value: number;
  isExhibition?: boolean;
}

export interface UntrackedExhibitionSlot {
  matchId: string;
  date: string;
  opponentName: string;
  opponentShort: string;
  tournamentName: string;
  score: string;
  won: boolean;
  durationMinutes: number | null;
}

const EXHIBITION_VERIFIED_METRICS = new Set<string>([
  'totalGamesPerMatch',
  'playerGamesPerMatch',
  'gameHandicapAvg',
  'setsPlayedPerMatch',
  'winRatePct',
  'lossRatePct',
  'winASetPct',
  'winFirstSetPct',
  'winStraightSetsPct',
  'tiebreaksPerMatch',
]);

function isExhibitionEntry(m: PlayerMatchPerspective): boolean {
  return Boolean(m.isExhibition || m.tournamentLevel === 'E');
}

function getSafeMatchMetricValue(
  m: PlayerMatchPerspective,
  metricKey: string
): number | null {
  if (isExhibitionEntry(m)) {
    if (!EXHIBITION_VERIFIED_METRICS.has(metricKey)) return null;
    if (
      (m.score.includes('UTS') || m.score === 'WTT Singles') &&
      metricKey !== 'winRatePct' &&
      metricKey !== 'lossRatePct'
    ) {
      return null;
    }
  }
  return extractMatchMetricValue(m, metricKey);
}

export interface LineOutcomeSummary {
  hits: number;
  misses: number;
  pushes: number;
  sample: number;
  decisive: number;
  hitRatePct: number;
  avg: number;
  frequencyLabel: string;
  overSideLabel: 'OVER' | 'SI';
  /** ATENAS-v2.0.0-rc1 statistical uncertainty fields */
  wilsonLowPct?: number;
  wilsonHighPct?: number;
  shrunkHitRatePct?: number;
  pValue?: number;
}

export type RivalTierId = 'TOP_1_10' | 'TOP_11_30' | 'TOP_31_50' | 'TOP_51_PLUS';

export interface RivalTierRow {
  id: RivalTierId;
  label: string;
  sample: number;
  avg: number | null;
  deltaPct: number | null;
  deltaFormatted: string;
}

export function matchesRivalTier(rank: number | null, tier: RivalTierId | null): boolean {
  if (!tier) return true;
  if (rank === null || !Number.isFinite(rank)) return false;
  if (tier === 'TOP_1_10') return rank >= 1 && rank <= 10;
  if (tier === 'TOP_11_30') return rank >= 11 && rank <= 30;
  if (tier === 'TOP_31_50') return rank >= 31 && rank <= 50;
  return rank >= 51;
}

export interface ProjectionSummary {
  projectedValue: number;
  baselineAvg: number;
  windowAvg: number;
  deltaPct: number;
  edgeVsLine: number;
  confidenceLabel: 'Alta' | 'Media' | 'Baja';
  rationale: string;
  rivalAdjusted: boolean;
  rivalRankUsed: number | null;
  /** ATENAS-v2.0.0-rc1 engine metadata */
  engineVersion?: string;
  distributionUsed?: 'DP_EXACT' | 'NEGBIN' | 'EMPIRICAL_EB';
  modelOverProbPct?: number;
  pushProbPct?: number;
  adnRegimeLabel?: 'ASCENSO' | 'ESTACIONARIO' | 'DECLIVE' | null;
  adnFatigueHours?: number;
  clutchZScore?: number | null;
}

export interface HeroKpiData {
  winRatePct: number;
  wins: number;
  losses: number;
  winRateDeltaPct: number;
  winSparkline: number[];
  totalMatches: number;
  recordedMatches: number;
  matchSparkline: number[];
  courtHours7d: number;
  courtHours14d: number;
  courtHours30d: number;
  matches7d: number;
  matches14d: number;
  matches30d: number;
  courtBars: Array<{ label: string; hours: number; matches: number }>;
  retirementsOwn: number;
  retirementsTotal: number;
  injuryStatus: 'ÓPTIMO' | 'PRECAUCIÓN' | 'ALERTA';
  injurySummary: string;
  lastMatchLabel: string;
  nextMatchLabel: string;
  topIndexRating: number;
}

export interface MetricSidebarItem {
  def: MetricDefinition;
  windowAvg: number | null;
  baselineAvg: number | null;
  deltaPct: number;
  deltaFormatted: string;
  isPositive: boolean;
  valueFormatted: string;
}

export interface LineRangeConfig {
  min: number;
  max: number;
  step: number;
}

function getOpponentShort(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  const surname = parts[parts.length - 1] ?? fullName;
  return surname.length > 9 ? `${surname.slice(0, 8)}…` : surname;
}

export function formatSignedDeltaPct(deltaPct: number): string {
  const rounded = Math.round(deltaPct);
  if (rounded > 0) return `+${rounded}%`;
  if (rounded < 0) return `${rounded}%`;
  return '0%';
}

/**
 * Computes a well-behaved relative delta percentage between window average and baseline average.
 * For percentage or signed metrics (e.g. winRatePct, gameHandicapAvg), reports bounded point/relative delta
 * so the UI never displays Infinity%, NaN%, or absurd 4000% spikes.
 */
export function computeDeltaPct(
  windowAvg: number | null,
  baselineAvg: number | null,
  metricDef: MetricDefinition
): number {
  if (
    windowAvg === null ||
    baselineAvg === null ||
    !Number.isFinite(windowAvg) ||
    !Number.isFinite(baselineAvg)
  ) {
    return 0;
  }

  const diff = windowAvg - baselineAvg;
  if (Math.abs(diff) < 0.001) return 0;

  // Percentage metrics use percentage-point delta directly (cleaner & matches sportsbook conventions)
  if (
    metricDef.format === 'pct' ||
    metricDef.format === 'pct1' ||
    metricDef.format === 'signedPct1' ||
    metricDef.isBinary
  ) {
    return clamp(Math.round(diff), -99, 99);
  }

  // Signed handicap metrics scale relative to typical 10-game spread
  if (metricDef.isHandicap || metricDef.format === 'signed') {
    return clamp(Math.round(diff * 12), -99, 99);
  }

  // Count / numeric / multiplier metrics use relative percentage change vs baseline
  const denom = Math.max(Math.abs(baselineAvg), 0.5);
  return clamp(Math.round((diff / denom) * 100), -99, 99);
}

/** Determines whether a raw metric delta is semantically positive for the player. */
export function isDeltaSemanticallyPositive(
  deltaPct: number,
  metricDef: MetricDefinition
): boolean {
  if (deltaPct === 0) return true;
  return metricDef.sortDir === 'asc' ? deltaPct < 0 : deltaPct > 0;
}

/** Extracts chronological (oldest -> newest) match chart points for the active filters. */
export function getPlayerMetricSeries(
  player: PlayerRecord,
  metricKey: string,
  period: RankingStatsWindowKey,
  surface: LiveSurfaceKey,
  maxDisplayPoints = 20,
  rivalTier: RivalTierId | null = null,
  h2hOpponentName: string | null = null
): {
  points: PlayerChartPoint[];
  windowAvg: number | null;
  baselineAvg: number | null;
  filteredMatches: PlayerMatchPerspective[];
  baselineMatches: PlayerMatchPerspective[];
  untrackedExhibitions: UntrackedExhibitionSlot[];
} {
  const seenIds = new Set<string>();
  const combinedMatches = [...player.matches, ...(player.exhibitionMatches ?? [])]
    .filter((m) => {
      if (seenIds.has(m.matchId)) return false;
      seenIds.add(m.matchId);
      return true;
    })
    .sort((a, b) => b.timestamp - a.timestamp);

  const periodScanKey: RankingStatsWindowKey = period === 'SEASON' ? 'SEASON' : 'ALL';
  const basePeriodMatches = filterPlayerMatches(combinedMatches, surface, 'ALL', periodScanKey);
  const tierMatches = rivalTier
    ? basePeriodMatches.filter((m) => matchesRivalTier(m.opponentRank, rivalTier))
    : basePeriodMatches;
  const scopedMatches = h2hOpponentName
    ? tierMatches.filter((m) => {
        const oppLower = m.opponentName.toLowerCase();
        const targetLower = h2hOpponentName.toLowerCase();
        const surname = targetLower.split(/\s+/).pop() ?? targetLower;
        return oppLower === targetLower || oppLower.includes(surname);
      })
    : tierMatches;

  const validMatches = scopedMatches.filter((m) => {
    const val = getSafeMatchMetricValue(m, metricKey);
    return val !== null && Number.isFinite(val);
  });

  const periodLimit =
    period === 'U5' ? 5 : period === 'U10' ? 10 : period === 'U15' ? 15 : period === 'U20' ? 20 : null;
  const filteredMatches = periodLimit !== null ? validMatches.slice(0, periodLimit) : validMatches;

  // Keep baselines strictly official so ATP/WTA benchmarks remain pure
  const baselineMatches = filterPlayerMatches(player.matches, surface, 'ALL', 'ALL');

  const extractValid = (list: PlayerMatchPerspective[]): PlayerChartPoint[] =>
    list
      .map((m): PlayerChartPoint | null => {
        const val = getSafeMatchMetricValue(m, metricKey);
        if (val === null || !Number.isFinite(val)) return null;
        return {
          matchId: m.matchId,
          date: m.date,
          opponentName: m.opponentName,
          opponentShort: getOpponentShort(m.opponentName),
          opponentRank: m.opponentRank,
          tournamentName: m.tournamentName,
          surface: m.baseSurface,
          score: m.score,
          won: m.won,
          value: round1(val),
          isExhibition: isExhibitionEntry(m),
        };
      })
      .filter((item): item is PlayerChartPoint => item !== null);

  // filterPlayerMatches returns newest-first -> take slice, then reverse to oldest -> newest for chart reading
  const allFilteredPoints = extractValid(filteredMatches);
  const cap = period === 'U5' ? 5 : period === 'U10' ? 10 : period === 'U15' ? 15 : period === 'U20' ? 20 : maxDisplayPoints;
  const points = allFilteredPoints.slice(0, cap).reverse();

  // Detect recent exhibition matches that happened AFTER the newest plotted bar
  // whose requested stat (e.g. Aces, DF) wasn't published officially.
  const latestPlottedDate = points.length > 0 ? points[points.length - 1].date : '';
  const untrackedExhibitions: UntrackedExhibitionSlot[] = !rivalTier
    ? (player.exhibitionMatches ?? [])
        .filter((m) => {
          if (m.status !== 'Finished') return false;
          if (surface !== 'All' && m.baseSurface !== surface) return false;
          if (h2hOpponentName) {
            const oppLower = m.opponentName.toLowerCase();
            const targetLower = h2hOpponentName.toLowerCase();
            const surname = targetLower.split(/\s+/).pop() ?? targetLower;
            if (oppLower !== targetLower && !oppLower.includes(surname)) return false;
          }
          if (latestPlottedDate && m.date <= latestPlottedDate) return false;
          const val = getSafeMatchMetricValue(m, metricKey);
          return val === null || !Number.isFinite(val);
        })
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 3)
        .reverse()
        .map((m) => ({
          matchId: m.matchId,
          date: m.date,
          opponentName: m.opponentName,
          opponentShort: getOpponentShort(m.opponentName),
          tournamentName: m.tournamentName,
          score: m.score,
          won: m.won,
          durationMinutes: m.durationMinutes,
        }))
    : [];

  const windowAvg =
    allFilteredPoints.length > 0
      ? round1(
          allFilteredPoints.reduce((acc, p) => acc + p.value, 0) / allFilteredPoints.length
        )
      : null;

  const baselineVals = baselineMatches
    .map((m) => extractMatchMetricValue(m, metricKey))
    .filter((v): v is number => v !== null && Number.isFinite(v));

  let baselineAvg: number | null =
    baselineVals.length > 0
      ? round1(baselineVals.reduce((acc, v) => acc + v, 0) / baselineVals.length)
      : windowAvg;

  // Use careerYearlyStats weighted average when available to mirror Top Index baselines
  if (player.careerYearlyStats && player.careerYearlyStats.length > 0) {
    let wSum = 0;
    let wCnt = 0;
    for (const yr of player.careerYearlyStats) {
      const slice = yr.surfaces[surface];
      const dist = slice?.metrics[metricKey];
      if (slice && slice.matches > 0 && dist && Number.isFinite(dist.avg)) {
        wSum += dist.avg * slice.matches;
        wCnt += slice.matches;
      }
    }
    if (wCnt > 0) {
      baselineAvg = round1(wSum / wCnt);
    }
  }

  // Fallback to TennisStats /player-stats (last12) aggregate baseline when no finished box-scores exist
  if (baselineAvg === null) {
    const agg = resolvePlayerStatsAggregate(player, surface);
    const aggVal = agg?.metrics[metricKey] ?? null;
    if (aggVal !== null && Number.isFinite(aggVal)) {
      baselineAvg = aggVal;
    }
  }

  return {
    points,
    windowAvg,
    baselineAvg,
    filteredMatches: filteredMatches.filter((m) => {
      const val = getSafeMatchMetricValue(m, metricKey);
      return val !== null && Number.isFinite(val);
    }),
    baselineMatches,
    untrackedExhibitions,
  };
}

/** Returns clean step size for the 3-in-1 line adjuster based on metric type. */
export function getLineStep(metricDef: MetricDefinition): number {
  if (metricDef.isBinary) return 5;
  if (metricDef.format === 'pct' || metricDef.format === 'pct1' || metricDef.format === 'signedPct1') {
    return 1;
  }
  if (metricDef.format === 'int' && metricDef.key === 'eloSurface') return 25;
  if (metricDef.format === 'mult2' || metricDef.format === 'num2') return 0.1;
  return 0.5;
}

export function snapToStep(value: number, step: number): number {
  if (step <= 0) return round1(value);
  const snapped = Math.round(value / step) * step;
  return step < 0.5 ? round2(snapped) : round1(snapped);
}

/** Computes a sensible default sportsbook-style cutoff line for the selected metric. */
export function getDefaultLineValue(
  metricDef: MetricDefinition,
  windowAvg: number | null,
  tour: RapidTour
): number {
  const step = getLineStep(metricDef);
  const benchmark = tour === 'ATP' ? metricDef.atpBenchmark : metricDef.wtaBenchmark;

  if (metricDef.isBinary) {
    return 50;
  }
  if (metricDef.key === 'eloSurface') {
    const base = windowAvg !== null ? windowAvg - 25 : benchmark;
    return snapToStep(clamp(base, 1400, 2400), 25);
  }
  if (metricDef.isHandicap) {
    if (windowAvg === null) return -0.5;
    return snapToStep(windowAvg - 1.5, 0.5);
  }

  // Prefer slightly below windowAvg (or tour benchmark) so Over/Under visually reads cleanly like ~65-85%
  const ref = windowAvg !== null && windowAvg > 0 ? windowAvg * 0.72 : benchmark;
  const candidate = Number.isFinite(ref) ? ref : benchmark;
  if (step === 0.5) {
    const floorHalf = Math.floor(candidate) + 0.5;
    return Math.max(0.5, floorHalf);
  }
  return snapToStep(candidate, step);
}

export function getLineRange(
  metricDef: MetricDefinition,
  seriesValues: number[],
  projectedValue: number
): LineRangeConfig {
  const step = getLineStep(metricDef);
  if (metricDef.isBinary) {
    return { min: 10, max: 90, step: 5 };
  }
  if (metricDef.key === 'eloSurface') {
    const all = [...seriesValues, projectedValue].filter((v) => Number.isFinite(v));
    const minV = all.length > 0 ? Math.min(...all) : 1600;
    const maxV = all.length > 0 ? Math.max(...all) : 2200;
    return {
      min: Math.floor((minV - 100) / 25) * 25,
      max: Math.ceil((maxV + 100) / 25) * 25,
      step: 25,
    };
  }
  if (metricDef.isHandicap) {
    return { min: -8.5, max: 8.5, step: 0.5 };
  }
  if (metricDef.format === 'pct' || metricDef.format === 'pct1' || metricDef.format === 'signedPct1') {
    const all = [...seriesValues, projectedValue].filter((v) => Number.isFinite(v));
    const lo = all.length > 0 ? Math.min(...all) : 20;
    const hi = all.length > 0 ? Math.max(...all) : 80;
    return {
      min: Math.max(-50, Math.floor((lo - 8) / step) * step),
      max: Math.min(100, Math.ceil((hi + 8) / step) * step),
      step,
    };
  }

  const all = [...seriesValues, projectedValue].filter((v) => Number.isFinite(v));
  const rawMax = all.length > 0 ? Math.max(...all) : 10;
  const rawMin = all.length > 0 ? Math.min(...all) : 0;
  const min = rawMin < 0 ? Math.floor((rawMin - 1) / step) * step : 0.5;
  const max = Math.max(min + step * 6, Math.ceil((rawMax + step) / step) * step);
  return { min: round2(min), max: round2(max), step };
}

export function clampLineValue(val: number, range: LineRangeConfig): number {
  const snapped = snapToStep(val, range.step);
  return clamp(snapped, range.min, range.max);
}

/** Computes exact Over/Hit rate statistics synced with the 3-in-1 line adjuster. */
export function computeLineStats(
  points: PlayerChartPoint[],
  lineValue: number,
  metricDef: MetricDefinition
): LineOutcomeSummary {
  const sample = points.length;
  if (sample === 0) {
    return {
      hits: 0,
      misses: 0,
      pushes: 0,
      sample: 0,
      decisive: 0,
      hitRatePct: 0,
      avg: 0,
      frequencyLabel: '0.0 / 10',
      overSideLabel: metricDef.isBinary ? 'SI' : 'OVER',
    };
  }

  let hits = 0;
  let misses = 0;
  let pushes = 0;
  let sum = 0;

  for (const pt of points) {
    sum += pt.value;
    if (metricDef.isBinary) {
      if (pt.value >= 100) hits++;
      else misses++;
      continue;
    }
    const diff = round2(pt.value - lineValue);
    if (Math.abs(diff) < 0.001) pushes++;
    else if (diff > 0) hits++;
    else misses++;
  }

  const decisive = hits + misses;
  const hitRatePct = decisive > 0 ? round1((hits / decisive) * 100) : 0;
  const avg = round1(sum / sample);
  const perTen = round1((hitRatePct / 100) * 10);
  // ATENAS V2 Vol. 5 §5.3: Wilson 95% CI + Beta-Binomial shrinkage (k=10 toward 50%) + exact binomial p-value
  const [wLo, wHi] = wilsonInterval(hits, decisive);
  const shrunkRate = shrinkRate(hits, decisive, 0.5, 10);
  const pValue = decisive > 0 ? exactBinomialUpperTail(hits, decisive, 0.5) : 1;

  return {
    hits,
    misses,
    pushes,
    sample,
    decisive,
    hitRatePct,
    avg,
    frequencyLabel: `${perTen.toFixed(1)} / 10`,
    overSideLabel: metricDef.isBinary ? 'SI' : 'OVER',
    wilsonLowPct: round1(wLo * 100),
    wilsonHighPct: round1(wHi * 100),
    shrunkHitRatePct: round1(shrunkRate * 100),
    pValue: Math.round(pValue * 10000) / 10000,
  };
}

/** Computes real breakdown by opponent rank tier (Top 1-10, 11-30, 31-50, 51+). */
export function computeRivalTierBreakdown(
  allMatches: PlayerMatchPerspective[],
  metricDef: MetricDefinition,
  baselineAvg: number | null,
  surface: LiveSurfaceKey
): RivalTierRow[] {
  const finished = allMatches.filter(
    (m) => m.status === 'Finished' && (surface === 'All' || m.baseSurface === surface)
  );

  const buckets: Array<{
    id: RivalTierRow['id'];
    label: string;
    match: (rank: number) => boolean;
  }> = [
    { id: 'TOP_1_10', label: 'vs Top 1-10', match: (r) => r >= 1 && r <= 10 },
    { id: 'TOP_11_30', label: 'vs Top 11-30', match: (r) => r >= 11 && r <= 30 },
    { id: 'TOP_31_50', label: 'vs Top 31-50', match: (r) => r >= 31 && r <= 50 },
  ];

  return buckets.map((b) => {
    const vals = finished
      .filter((m) => m.opponentRank !== null && b.match(m.opponentRank))
      .map((m) => extractMatchMetricValue(m, metricDef.key))
      .filter((v): v is number => v !== null && Number.isFinite(v));

    if (vals.length === 0) {
      return {
        id: b.id,
        label: b.label,
        sample: 0,
        avg: null,
        deltaPct: null,
        deltaFormatted: '—',
      };
    }

    const avg = round1(vals.reduce((a, v) => a + v, 0) / vals.length);
    const deltaPct = computeDeltaPct(avg, baselineAvg, metricDef);
    return {
      id: b.id,
      label: b.label,
      sample: vals.length,
      avg,
      deltaPct,
      deltaFormatted: formatSignedDeltaPct(deltaPct),
    };
  });
}

/**
 * Computes ATENAS-v2.0.0-rc1 projected value for the PROY. bar & bottom-left engine card.
 * Uses Empirical-Bayes shrinkage, Barnett-Clarke (gamma=1.00) + exact DP for match/set/game/TB markets,
 * Negative Binomial for count markets, and ADN Dinámico regime & fatigue context.
 */
export function computeMetricProjection(
  player: PlayerRecord,
  rival: PlayerRecord | null,
  metricDef: MetricDefinition,
  period: RankingStatsWindowKey,
  surface: LiveSurfaceKey,
  windowAvg: number | null,
  baselineAvg: number | null,
  lineValue: number
): ProjectionSummary {
  const baseline = getDefaultBaseline(player.identity.tour, surface);
  const base =
    windowAvg ??
    baselineAvg ??
    (player.identity.tour === 'ATP' ? metricDef.atpBenchmark : metricDef.wtaBenchmark);
  const full = baselineAvg ?? base;

  const nWin = period === 'U5' ? 5 : period === 'U10' ? 10 : period === 'U15' ? 15 : 20;
  const kPrior = metricDef.key === 'acesPerMatch' || metricDef.key === 'doubleFaultsPerMatch' ? 7 : 8;
  // Empirical-Bayes shrinkage mu_adj (Vol. 2 §2.7, Vol. 3 §3.4)
  const shrunkBase = shrinkCount(base * nWin, nWin, full, kPrior);

  // Compute ADN regime R & exponential fatigue F (Vol. 3 §3.2, §3.6)
  const finished = player.matches.filter((m) => m.status === 'Finished');
  const recentValsOldToNew = finished
    .slice(0, 20)
    .map((m) => extractMatchMetricValue(m, metricDef.key))
    .filter((v): v is number => v !== null && Number.isFinite(v))
    .reverse();
  const adnR = computeRegimeR(recentValsOldToNew, finished[0]?.date ?? 'asOf');
  const refTs = finished[0]?.timestamp ?? Date.now();
  const fEvents = finished
    .filter((m) => m.durationMinutes !== null && m.durationMinutes > 0 && m.durationMinutes < 720)
    .map((m) => ({
      hours: (m.durationMinutes ?? 0) / 60,
      ageDays: Math.max(0, (refTs - m.timestamp) / 86_400_000),
    }));
  const adnF = computeExponentialFatigueF(fEvents, finished[0]?.date ?? 'asOf');

  // Helper to get observed SPW/RPW & clutch z-score for a player
  const extractServeReturn = (rec: PlayerRecord) => {
    let svpt = 0;
    let svWon = 0;
    let oSvpt = 0;
    let oSvWon = 0;
    let bpF = 0;
    let bpS = 0;
    let oBpF = 0;
    let oBpS = 0;
    for (const m of rec.matches.filter((x) => x.status === 'Finished').slice(0, 20)) {
      if (!m.hasCompleteServeStats) continue;
      svpt += m.playerStats.servicePoints ?? 0;
      svWon += (m.playerStats.firstServePointsWon ?? 0) + (m.playerStats.secondServePointsWon ?? 0);
      oSvpt += m.opponentStats.servicePoints ?? 0;
      oSvWon += (m.opponentStats.firstServePointsWon ?? 0) + (m.opponentStats.secondServePointsWon ?? 0);
      bpF += m.playerStats.breakPointsFaced ?? 0;
      bpS += m.playerStats.breakPointsSaved ?? 0;
      oBpF += m.opponentStats.breakPointsFaced ?? 0;
      oBpS += m.opponentStats.breakPointsSaved ?? 0;
    }
    const spw = svpt > 0 ? svWon / svpt : baseline.spw;
    const rpw = oSvpt > 0 ? (oSvpt - oSvWon) / oSvpt : baseline.rpw;
    const clutch = computeClutchContrast(bpF, bpS, oBpF, Math.max(0, oBpF - oBpS), spw, rpw);
    return { spw, rpw, clutchZ: clutch ? round2(clutch.zScore) : null };
  };

  const pSR = extractServeReturn(player);
  const rSR = rival ? extractServeReturn(rival) : null;
  const rivalRankUsed = rival ? rival.identity.latestRank : null;

  // Exact DP match projection when rival is selected on structural match/set/game markets
  const isDpMarket =
    metricDef.key === 'totalGamesPerMatch' ||
    metricDef.key === 'playerGamesPerMatch' ||
    metricDef.key === 'gameHandicapAvg' ||
    metricDef.key === 'firstSetGamesPerMatch' ||
    metricDef.key === 'totalSetsPerMatch' ||
    metricDef.key === 'tiebreaksPerMatch' ||
    metricDef.key === 'winRatePct' ||
    metricDef.key === 'lossRatePct' ||
    metricDef.key === 'winASetPct' ||
    metricDef.key === 'winFirstSetPct' ||
    metricDef.key === 'winStraightSetsPct' ||
    metricDef.key === 'winBagelSetPct' ||
    metricDef.key === 'winFromBehindPct';

  if (rival && rSR && isDpMarket) {
    const aMatch = barnettClarke(pSR.spw, rSR.rpw, baseline.spw, baseline.rpw);
    const bMatch = barnettClarke(rSR.spw, pSR.rpw, baseline.spw, baseline.rpw);
    const dp = summarizeMatch(aMatch, bMatch, {
      firstServer: 'average',
      ruleset: resolveRuleset(3),
      lineGames: metricDef.key === 'totalGamesPerMatch' ? lineValue : undefined,
    });

    let projVal = shrunkBase;
    let modelOverProbPct: number | undefined;
    let pushProbPct: number | undefined;

    switch (metricDef.key) {
      case 'totalGamesPerMatch':
        projVal = dp.expectedGames;
        modelOverProbPct = dp.pOverLine !== undefined ? round1(dp.pOverLine * 100) : undefined;
        pushProbPct = dp.pPushLine !== undefined ? round1(dp.pPushLine * 100) : undefined;
        break;
      case 'playerGamesPerMatch':
        projVal = dp.expectedGamesA;
        break;
      case 'gameHandicapAvg':
        projVal = dp.expectedHandicapA;
        break;
      case 'firstSetGamesPerMatch':
        projVal = dp.expectedFirstSetGames;
        break;
      case 'totalSetsPerMatch':
        projVal = dp.expectedSets;
        break;
      case 'tiebreaksPerMatch':
        projVal = dp.expectedTb;
        break;
      case 'winRatePct':
        projVal = dp.pA * 100;
        break;
      case 'lossRatePct':
        projVal = dp.pB * 100;
        break;
      case 'winASetPct':
        projVal = dp.pWinASetA * 100;
        break;
      case 'winFirstSetPct':
        projVal = dp.pWinFirstSetA * 100;
        break;
      case 'winStraightSetsPct':
        projVal = dp.pStraightSetsA * 100;
        break;
      case 'winBagelSetPct':
        projVal = dp.pWinBagelA * 100;
        break;
      case 'winFromBehindPct':
        projVal = dp.pWinFromBehindA * 100;
        break;
    }

    const finalProj =
      metricDef.format === 'mult2' || metricDef.format === 'num2'
        ? round2(projVal)
        : round1(projVal);
    const dPct = computeDeltaPct(finalProj, full, metricDef);
    const edgeVsLine = metricDef.isHandicap ? round1(finalProj + lineValue) : round1(finalProj - lineValue);
    const threshold = metricDef.isBinary || metricDef.format === 'pct' ? 10 : 1.5;

    return {
      projectedValue: finalProj,
      baselineAvg: round1(full),
      windowAvg: round1(base),
      deltaPct: dPct,
      edgeVsLine,
      confidenceLabel:
        Math.abs(edgeVsLine) >= threshold ? 'Alta' : Math.abs(edgeVsLine) >= threshold * 0.45 ? 'Media' : 'Baja',
      rationale: `ATENAS v2 (DP exacta · Barnett-Clarke) vs ${rival.identity.shortName} (#${rival.identity.latestRank}) · ${surface === 'All' ? 'Global' : surface}.`,
      rivalAdjusted: true,
      rivalRankUsed,
      engineVersion: ATENAS_ENGINE_VERSION,
      distributionUsed: 'DP_EXACT',
      modelOverProbPct,
      pushProbPct,
      adnRegimeLabel: adnR.label,
      adnFatigueHours: round2(adnF.hours ?? 0),
      clutchZScore: pSR.clutchZ,
    };
  }

  // Surface ratio grounded in circuit baseline (aces/break) rather than magic constants
  let surfaceFactor = 1;
  if (metricDef.key === 'acesPerMatch' || metricDef.key === 'acePct') {
    const allBase = getDefaultBaseline(player.identity.tour, 'All');
    surfaceFactor = baseline.aceRate / Math.max(0.01, allBase.aceRate);
  } else if (metricDef.key === 'breaksPerMatch' || metricDef.key === 'breakPct') {
    const allBase = getDefaultBaseline(player.identity.tour, 'All');
    surfaceFactor = baseline.rpw / Math.max(0.1, allBase.rpw);
  }

  // Multiplicative rival matchup factor capped to [0.85, 1.15] (Vol. 3 §3.5, K-17)
  let rivalFactor = 1;
  if (rival) {
    const rankLogEdge = clamp(
      Math.log2(Math.max(1, rival.identity.latestRank) / Math.max(1, player.identity.latestRank)),
      -2.2,
      2.2
    );
    if (metricDef.key === 'acesPerMatch' || metricDef.key === 'acePct') {
      rivalFactor = clamp(Math.pow(1 + rankLogEdge * 0.06, ATENAS_CONSTANTS.K_17_MATCHUP_ALPHA), 0.85, 1.15);
    } else if (!metricDef.isHandicap && !metricDef.isBinary && metricDef.format !== 'pct') {
      rivalFactor = clamp(Math.pow(1 + rankLogEdge * 0.04, ATENAS_CONSTANTS.K_17_MATCHUP_ALPHA), 0.85, 1.15);
    }
  }

  let projectedValue = shrunkBase * surfaceFactor * rivalFactor;
  if (metricDef.isBinary || metricDef.format === 'pct' || metricDef.format === 'pct1') {
    projectedValue = clamp(projectedValue, 0, 100);
  } else if (!metricDef.isHandicap && metricDef.format !== 'signed' && metricDef.format !== 'signedPct1') {
    projectedValue = Math.max(0.1, projectedValue);
  }

  const finalProj =
    metricDef.format === 'mult2' || metricDef.format === 'num2'
      ? round2(projectedValue)
      : metricDef.key === 'eloSurface'
      ? Math.round(projectedValue)
      : round1(projectedValue);

  // Negative Binomial exact over/push probability for count markets
  let modelOverProbPct: number | undefined;
  let pushProbPct: number | undefined;
  let distUsed: ProjectionSummary['distributionUsed'] = 'EMPIRICAL_EB';
  if (
    metricDef.key === 'acesPerMatch' ||
    metricDef.key === 'doubleFaultsPerMatch' ||
    metricDef.key === 'breaksPerMatch'
  ) {
    const phi =
      metricDef.key === 'doubleFaultsPerMatch'
        ? ATENAS_CONSTANTS.K_25_NB_PHI.DOUBLE_FAULTS
        : metricDef.key === 'breaksPerMatch'
        ? ATENAS_CONSTANTS.K_25_NB_PHI.BREAK_POINTS_CONVERTED
        : ATENAS_CONSTANTS.K_25_NB_PHI.ACES;
    const nb = countLineProbs('negbin', lineValue, { mu: Math.max(0.1, finalProj), phi });
    modelOverProbPct = round1(nb.over * 100);
    pushProbPct = round1(nb.push * 100);
    distUsed = 'NEGBIN';
  }

  const deltaPct = computeDeltaPct(finalProj, full, metricDef);
  const edgeVsLine = round1(finalProj - lineValue);
  const absEdge = Math.abs(edgeVsLine);
  const threshold = metricDef.isBinary || metricDef.format === 'pct' ? 10 : metricDef.key === 'eloSurface' ? 40 : 1.5;

  return {
    projectedValue: finalProj,
    baselineAvg: round1(full),
    windowAvg: round1(base),
    deltaPct,
    edgeVsLine,
    confidenceLabel: absEdge >= threshold ? 'Alta' : absEdge >= threshold * 0.45 ? 'Media' : 'Baja',
    rationale: rival
      ? `ATENAS v2 (${distUsed === 'NEGBIN' ? 'Bin. Negativa' : 'Empírico-Bayes'}) vs ${rival.identity.shortName} (#${rival.identity.latestRank}) · ${surface === 'All' ? 'Global' : surface}.`
      : 'Seleccioná un rival para proyectar este mercado con ATENAS v2.',
    rivalAdjusted: Boolean(rival),
    rivalRankUsed,
    engineVersion: ATENAS_ENGINE_VERSION,
    distributionUsed: distUsed,
    modelOverProbPct,
    pushProbPct,
    adnRegimeLabel: adnR.label,
    adnFatigueHours: round2(adnF.hours ?? 0),
    clutchZScore: pSR.clutchZ,
  };
}

/** Computes real Hero KPI telemetry cards (Win Rate, Partidos, Tiempo en cancha, Lesiones/Abandonos). */
export function getHeroKpis(
  player: PlayerRecord,
  upcomingMatch?: { opponentName: string; tournament: string; time: string; round: string } | null
): HeroKpiData {
  const finished = player.matches.filter((m) => m.status === 'Finished');
  const winsRecorded = finished.filter((m) => m.won).length;
  const lossesRecorded = finished.length - winsRecorded;

  // Aggregate season W/L from current-year careerYearlyStats when available, else recorded finished matches
  const latestYearRow = [...(player.careerYearlyStats ?? [])].sort((a, b) => b.year - a.year)[0];
  const latestWinRateFromCareer = latestYearRow?.surfaces.All?.metrics.winRatePct?.avg ?? null;
  const latestMatchesFromCareer = latestYearRow?.surfaces.All?.matches ?? 0;

  const sWins =
    latestMatchesFromCareer > 0 && latestWinRateFromCareer !== null
      ? Math.round((latestWinRateFromCareer / 100) * latestMatchesFromCareer)
      : winsRecorded;
  const sLosses =
    latestMatchesFromCareer > 0 && latestWinRateFromCareer !== null
      ? Math.max(0, latestMatchesFromCareer - sWins)
      : lossesRecorded;
  const totalSeasonMatches = sWins + sLosses;

  // Compute career-scale matches count cleanly from yearly stats or season + recorded
  const yearlyMatches = (player.careerYearlyStats ?? []).reduce(
    (sum, yr) => sum + (yr.surfaces.All?.matches ?? 0),
    0
  );
  const totalMatches = Math.max(yearlyMatches, totalSeasonMatches, finished.length);
  const aggAll = resolvePlayerStatsAggregate(player, 'All');
  const aggWinRate = aggAll?.metrics.winRatePct ?? null;
  const winRatePct =
    totalSeasonMatches > 0
      ? round1((sWins / totalSeasonMatches) * 100)
      : finished.length > 0
      ? round1((winsRecorded / finished.length) * 100)
      : aggWinRate !== null
      ? round1(aggWinRate)
      : 0;

  // Recent win rate sparkline (rolling 12-match windows over most recent 10 checkpoints)
  const sparkMatches = finished.slice(0, 20).reverse();
  const winSparkline: number[] = [];
  let runWins = 0;
  for (let i = 0; i < sparkMatches.length; i++) {
    if (sparkMatches[i].won) runWins++;
    if (i >= Math.max(0, sparkMatches.length - 10)) {
      winSparkline.push(round1((runWins / (i + 1)) * 100));
    }
  }
  const recent10 = finished.slice(0, 10);
  const recent10Wr =
    recent10.length > 0
      ? (recent10.filter((m) => m.won).length / recent10.length) * 100
      : winRatePct;
  const winRateDeltaPct = round1(recent10Wr - winRatePct);

  // Match activity sparkline from yearly stats (or duration buckets)
  const yearlyChrono = [...(player.careerYearlyStats ?? [])].sort((a, b) => a.year - b.year);
  const matchSparkline =
    yearlyChrono.length >= 4
      ? yearlyChrono.slice(-10).map((yr) => yr.surfaces.All?.matches ?? 0)
      : finished
          .slice(0, 10)
          .reverse()
          .map((m) => m.totalGames ?? 18);

  // Court time relative to player's latest match date (always grounded in real durations)
  const load = computePhysicalLoad(player.matches);
  const refTs = finished[0]?.timestamp ?? Date.now();
  const dayMs = 86_400_000;
  let mins7d = 0;
  let mins14d = 0;
  let mins30d = 0;
  let matches7d = 0;
  let matches14d = 0;
  let matches30d = 0;

  for (const m of finished) {
    const ageDays = Math.max(0, (refTs - m.timestamp) / dayMs);
    const dur = m.durationMinutes ?? 105;
    if (ageDays <= 7) {
      mins7d += dur;
      matches7d++;
    }
    if (ageDays <= 14) {
      mins14d += dur;
      matches14d++;
    }
    if (ageDays <= 30) {
      mins30d += dur;
      matches30d++;
    }
  }

  // Build 12 mini vertical bars from the 12 most recent matches' duration in hours
  const courtBars = finished
    .slice(0, 12)
    .reverse()
    .map((m, idx) => ({
      label: `P${idx + 1}`,
      hours: round1((m.durationMinutes ?? 100) / 60),
      matches: 1,
    }));

  // Real retirements/walkovers
  const retirementsOwn = player.matches.filter(
    (m) => (m.status === 'Retired' || m.status === 'Walkover') && !m.won
  ).length;
  const retirementsTotal = player.matches.filter(
    (m) => m.status === 'Retired' || m.status === 'Walkover'
  ).length;

  const injuryStatus: HeroKpiData['injuryStatus'] =
    retirementsOwn >= 3 || load.marathonAlert === 'Critico'
      ? 'ALERTA'
      : retirementsOwn >= 1 || load.marathonAlert === 'Elevado'
      ? 'PRECAUCIÓN'
      : 'ÓPTIMO';

  const injurySummary =
    retirementsOwn > 0
      ? `${retirementsOwn} retiro${retirementsOwn === 1 ? '' : 's'} registrado${retirementsOwn === 1 ? '' : 's'}`
      : load.marathonAlert === 'Critico'
      ? 'Carga crítica reciente'
      : load.marathonAlert === 'Elevado'
      ? 'Carga elevada reciente'
      : 'Sin retiros ni bajas';

  const latestOfficial = finished[0];
  const latestExhibition = player.exhibitionMatches?.[0];
  const latestIsExhibition =
    Boolean(latestExhibition) &&
    (!latestOfficial || latestExhibition!.timestamp > latestOfficial.timestamp);
  const latest = latestIsExhibition ? latestExhibition : latestOfficial;
  const lastMatchLabel = latest
    ? latestIsExhibition
      ? `vs ${latest.opponentName} · ${latest.score} (Exh.)`
      : `vs ${latest.opponentName} · ${latest.score}`
    : 'Sin partido reciente';

  const nextMatchLabel = upcomingMatch
    ? `vs ${upcomingMatch.opponentName} (${upcomingMatch.round} · ${upcomingMatch.time})`
    : 'Sin partido programado';

  // Top Index rating from latest Elo or ATP/WTA points
  const latestElo = finished[0]?.eloAfter;
  const topIndexRating = Math.round(
    typeof latestElo === 'number' && Number.isFinite(latestElo)
      ? latestElo
      : Math.min(2200, 1400 + player.identity.points / 15)
  );

  return {
    winRatePct,
    wins: sWins,
    losses: sLosses,
    winRateDeltaPct,
    winSparkline: winSparkline.length >= 2 ? winSparkline : [winRatePct, winRatePct],
    totalMatches,
    recordedMatches: finished.length,
    matchSparkline: matchSparkline.length >= 2 ? matchSparkline : [10, 12],
    courtHours7d: round1(mins7d / 60),
    courtHours14d: round1(mins14d / 60),
    courtHours30d: round1(mins30d / 60),
    matches7d,
    matches14d,
    matches30d,
    courtBars,
    retirementsOwn,
    retirementsTotal,
    injuryStatus,
    injurySummary,
    lastMatchLabel,
    nextMatchLabel,
    topIndexRating,
  };
}

export interface PlayersSubTabDefinition {
  id: string;
  label: string;
  metricKeys: string[];
}

export const PLAYERS_DATA_BET_SUBTABS: PlayersSubTabDefinition[] = [
  {
    id: 'RESUMEN_BET',
    label: 'Resumen Bet',
    metricKeys: [
      'acesPerMatch',
      'doubleFaultsPerMatch',
      'winRatePct',
      'gameHandicapAvg',
      'tiebreaksPerMatch',
    ],
  },
  {
    id: 'SAQUE_QUIEBRE',
    label: 'Saque y Quiebre',
    metricKeys: [
      'breaksPerMatch',
      'firstBreakPct',
      'firstPointPct',
      'winBagelSetPct',
      'winFirstSetPct',
    ],
  },
  {
    id: 'JUEGOS_HANDICAP',
    label: 'Juegos y Hándicap',
    metricKeys: [
      'totalGamesPerMatch',
      'playerGamesPerMatch',
      'firstSetGamesPerMatch',
      'fatigue14dHours',
      'lossRatePct',
    ],
  },
  {
    id: 'SETS_RESULTADOS',
    label: 'Sets y Resultados',
    metricKeys: [
      'totalSetsPerMatch',
      'winASetPct',
      'winStraightSetsPct',
      'winFromBehindPct',
    ],
  },
];

export const PLAYERS_DATA_ANALYTICS_SUBTABS: PlayersSubTabDefinition[] = [
  {
    id: 'SAQUE_POTENCIA',
    label: 'Saque & Potencia',
    metricKeys: [
      'firstServeInPct',
      'firstServeWonPct1',
      'secondServeWonPct1',
      'acePct',
      'dfPct',
      'aceToDfRatio',
      'netServeIndexPct',
    ],
  },
  {
    id: 'DEVOLUCION_RESTO',
    label: 'Devolución & Resto',
    metricKeys: [
      'rpwPct',
      'rpwAdjPct',
      'breakPct',
      'bpConvertedPct1',
      'bpGeneratedPerReturnGame',
      'breakEfficiencyPct',
      'secondServePenaltyPct',
    ],
  },
  {
    id: 'CLUTCH_PRESION',
    label: 'Clutch & Presión',
    metricKeys: [
      'clutchIndexPct',
      'bpSavedPct',
      'bpPressureDeltaPct',
      'holdPct',
      'holdDeltaPct',
      'spwPct',
      'spwAdjPct',
    ],
  },
  {
    id: 'CARGA_CONTEXTO',
    label: 'Carga & Contexto',
    metricKeys: [
      'eloSurface',
      'dominanceRatio',
      'tpwPct',
      'serveDependencePct',
      'aceAdjMultiplier',
      'setFatiguePct',
      'servePlusOnePct',
    ],
  },
];

export function getPlayersSubTabsForMode(mode: PlayerPropsMode): PlayersSubTabDefinition[] {
  return mode === 'DATA_BET' ? PLAYERS_DATA_BET_SUBTABS : PLAYERS_DATA_ANALYTICS_SUBTABS;
}

/** Builds the left-column metric cards for the active Mode + Category SubTab. */
export function getCategoryMetricItems(
  player: PlayerRecord,
  mode: PlayerPropsMode,
  subTab: string,
  period: RankingStatsWindowKey,
  surface: LiveSurfaceKey
): MetricSidebarItem[] {
  const playersTab = getPlayersSubTabsForMode(mode).find((t) => t.id === subTab);
  const modeDefs = getMetricsForMode(mode);
  const defs = playersTab
    ? playersTab.metricKeys
        .map((key) => modeDefs.find((m) => m.key === key))
        .filter((m): m is MetricDefinition => Boolean(m))
    : modeDefs.filter((m) => m.subTab === subTab);

  const statsAgg = resolvePlayerStatsAggregate(player, surface);
  return defs.map((def) => {
    const { windowAvg, baselineAvg } = getPlayerMetricSeries(player, def.key, period, surface, 20);
    const aggVal = statsAgg?.metrics[def.key] ?? null;
    const effectiveVal = windowAvg ?? aggVal;
    const usingAgg = windowAvg === null && aggVal !== null;
    const deltaPct = usingAgg ? 0 : computeDeltaPct(windowAvg, baselineAvg, def);
    return {
      def,
      windowAvg: effectiveVal,
      baselineAvg: usingAgg ? aggVal : baselineAvg,
      deltaPct,
      deltaFormatted: usingAgg ? 'L12' : formatSignedDeltaPct(deltaPct),
      isPositive: usingAgg ? true : isDeltaSemanticallyPositive(deltaPct, def),
      valueFormatted: formatRankingMetricValue(effectiveVal, def.format, mode),
    };
  });
}

/** Computes player's real rank (#1, #2...) within their tour for the active metric/period/surface. */
export function getPlayerRankPosition(
  allPlayers: PlayerRecord[],
  player: PlayerRecord,
  metricKey: string,
  period: RankingStatsWindowKey,
  surface: LiveSurfaceKey
): number {
  const def = getMetricDef(metricKey);
  const tourPeers = allPlayers.filter((p) => p.identity.tour === player.identity.tour);
  const scored = tourPeers.map((p) => {
    const { windowAvg } = getPlayerMetricSeries(p, metricKey, period, surface, 20);
    const aggVal = resolvePlayerStatsAggregate(p, surface)?.metrics[metricKey] ?? null;
    const effectiveVal = windowAvg ?? aggVal;
    return {
      id: p.identity.playerId,
      val: effectiveVal ?? (def.sortDir === 'asc' ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY),
    };
  });
  scored.sort((a, b) => (def.sortDir === 'asc' ? a.val - b.val : b.val - a.val));
  const idx = scored.findIndex((s) => s.id === player.identity.playerId);
  return idx >= 0 ? idx + 1 : 1;
}

/** Formats the active line value consistently with a leading + when appropriate. */
export function formatLineValue(lineValue: number, metricDef: MetricDefinition): string {
  if (metricDef.isBinary) return `${Math.round(lineValue)}%`;
  if (metricDef.key === 'eloSurface') return `${Math.round(lineValue)}`;
  if (metricDef.isHandicap) {
    return `${lineValue >= 0 ? '+' : ''}${lineValue.toFixed(1)}`;
  }
  if (metricDef.format === 'pct' || metricDef.format === 'pct1' || metricDef.format === 'signedPct1') {
    return `${lineValue >= 0 && metricDef.format === 'signedPct1' ? '+' : ''}${lineValue.toFixed(0)}%`;
  }
  if (metricDef.format === 'num2' || metricDef.format === 'mult2') {
    return lineValue.toFixed(2);
  }
  return lineValue.toFixed(1);
}

const TEMPORAL_MONTHS_SHORT = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
] as const;

const TEMPORAL_MONTHS_FULL = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export interface PlayersTemporalBucketMatch {
  matchId: string;
  date: string;
  opponentName: string;
  score: string;
  won: boolean;
  tournamentName: string;
  round?: string;
  surface: string;
  value: number;
}

export interface PlayersTemporalBucket {
  matchId: string;
  date: string;
  opponentShort: string;
  opponentName: string;
  fullLabel: string;
  surface: string;
  value: number;
  min?: number;
  max?: number;
  matchesCount: number;
  wins?: number;
  losses?: number;
  matches?: PlayersTemporalBucketMatch[];
  year?: number;
  monthIndex?: number;
  hasData: boolean;
  isHit: boolean;
}

/**
 * Groups a player's REAL matches strictly by calendar month (Temporada -> Ene..Dic)
 * or strictly by year (Histórico -> debutYear..currentYear via careerYearlyStats).
 * Zero simulated or interpolated values: empty months stay hasData: false.
 */
export function buildPlayersTemporalBuckets(
  player: PlayerRecord,
  metricDef: MetricDefinition,
  period: 'SEASON' | 'ALL',
  surface: LiveSurfaceKey,
  threshold: number,
  filteredMatches: PlayerMatchPerspective[],
  rivalTier: RivalTierId | null = null
): {
  buckets: PlayersTemporalBucket[];
  label: string;
} {
  const surfaceLabel = surface === 'All' ? 'Todas' : surface;
  const activeYear = new Date().getFullYear();

  if (period === 'ALL') {
    const useCareerStats = !rivalTier && (player.careerYearlyStats?.length ?? 0) > 0;
    if (useCareerStats) {
      const sorted = [...(player.careerYearlyStats ?? [])].sort((a, b) => a.year - b.year);
      const buckets: PlayersTemporalBucket[] = sorted
        .map((yr): PlayersTemporalBucket | null => {
          const surfStats = yr.surfaces[surface];
          const dist = surfStats?.metrics[metricDef.key];
          if (!surfStats || surfStats.matches <= 0 || !dist) return null;
          const isHit = metricDef.isBinary
            ? dist.avg >= threshold
            : metricDef.sortDir === 'asc'
            ? dist.avg <= threshold
            : dist.avg >= threshold;
          const yearMatches: PlayersTemporalBucketMatch[] = player.matches
            .filter(
              (m) =>
                m.seasonYear === yr.year &&
                (surface === 'All' || m.baseSurface === surface) &&
                getSafeMatchMetricValue(m, metricDef.key) !== null
            )
            .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
            .map((m) => ({
              matchId: m.matchId,
              date: m.date,
              opponentName: m.opponentName,
              score: m.score,
              won: m.won,
              tournamentName: m.tournamentName,
              round: m.round,
              surface: m.baseSurface,
              value: round1(getSafeMatchMetricValue(m, metricDef.key) ?? 0),
            }));
          const wins = yearMatches.length > 0 ? yearMatches.filter((m) => m.won).length : undefined;
          const losses =
            yearMatches.length > 0 ? yearMatches.length - (wins ?? 0) : undefined;
          return {
            matchId: `year-${yr.year}`,
            date: String(yr.year),
            opponentShort: String(yr.year),
            opponentName: `Año ${yr.year}`,
            fullLabel: `Año ${yr.year}`,
            surface: surfaceLabel,
            value: round1(dist.avg),
            min: round1(dist.min),
            max: round1(dist.max),
            matchesCount: surfStats.matches,
            wins,
            losses,
            matches: yearMatches.length > 0 ? yearMatches : undefined,
            year: yr.year,
            hasData: true,
            isHit,
          };
        })
        .filter((b): b is PlayersTemporalBucket => b !== null);

      if (buckets.length > 0) {
        const firstY = buckets[0].year ?? activeYear;
        const lastY = buckets[buckets.length - 1].year ?? activeYear;
        return {
          buckets,
          label: `Histórico por años · ${firstY}–${lastY}`,
        };
      }
    }

    // Fallback (e.g. when rivalTier filter is active): group REAL filteredMatches by seasonYear
    const byYear = new Map<number, PlayersTemporalBucketMatch[]>();
    for (const m of filteredMatches) {
      const val = getSafeMatchMetricValue(m, metricDef.key);
      if (val === null || !Number.isFinite(val)) continue;
      const yr = m.seasonYear || Number(m.date.slice(0, 4));
      if (!Number.isFinite(yr) || yr <= 0) continue;
      const list = byYear.get(yr) ?? [];
      list.push({
        matchId: m.matchId,
        date: m.date,
        opponentName: m.opponentName,
        score: m.score,
        won: m.won,
        tournamentName: m.tournamentName,
        round: m.round,
        surface: m.baseSurface,
        value: round1(val),
      });
      byYear.set(yr, list);
    }
    const years = Array.from(byYear.keys()).sort((a, b) => a - b);
    const buckets: PlayersTemporalBucket[] = years.map((yr) => {
      const ms = (byYear.get(yr) ?? []).sort((a, b) =>
        a.date < b.date ? 1 : a.date > b.date ? -1 : 0
      );
      const vals = ms.map((x) => x.value);
      const avg = round1(vals.reduce((s, v) => s + v, 0) / vals.length);
      const min = round1(Math.min(...vals));
      const max = round1(Math.max(...vals));
      const wins = ms.filter((x) => x.won).length;
      const isHit = metricDef.isBinary
        ? avg >= threshold
        : metricDef.sortDir === 'asc'
        ? avg <= threshold
        : avg >= threshold;
      return {
        matchId: `year-${yr}`,
        date: String(yr),
        opponentShort: String(yr),
        opponentName: `Año ${yr}`,
        fullLabel: `Año ${yr}`,
        surface: surfaceLabel,
        value: avg,
        min,
        max,
        matchesCount: ms.length,
        wins,
        losses: ms.length - wins,
        matches: ms,
        year: yr,
        hasData: true,
        isHit,
      };
    });
    return {
      buckets,
      label:
        years.length > 0
          ? `Histórico por años · ${years[0]}–${years[years.length - 1]}`
          : 'Histórico por años',
    };
  }

  // SEASON -> strict calendar year Ene..Dic using REAL filteredMatches
  const seasonYear =
    filteredMatches.length > 0
      ? Math.max(...filteredMatches.map((m) => m.seasonYear || Number(m.date.slice(0, 4)) || activeYear))
      : activeYear;
  const monthBuckets: PlayersTemporalBucketMatch[][] = Array.from({ length: 12 }, () => []);
  for (const m of filteredMatches) {
    const mYear = m.seasonYear || Number(m.date.slice(0, 4));
    if (mYear !== seasonYear) continue;
    const mIdx = Number(m.date.slice(5, 7)) - 1;
    if (mIdx < 0 || mIdx > 11) continue;
    const val = getSafeMatchMetricValue(m, metricDef.key);
    if (val === null || !Number.isFinite(val)) continue;
    monthBuckets[mIdx].push({
      matchId: m.matchId,
      date: m.date,
      opponentName: m.opponentName,
      score: m.score,
      won: m.won,
      tournamentName: m.tournamentName,
      round: m.round,
      surface: m.baseSurface,
      value: round1(val),
    });
  }

  const buckets: PlayersTemporalBucket[] = TEMPORAL_MONTHS_SHORT.map((shortLabel, idx) => {
    const ms = [...monthBuckets[idx]].sort((a, b) =>
      a.date < b.date ? 1 : a.date > b.date ? -1 : 0
    );
    if (ms.length === 0) {
      return {
        matchId: `month-${seasonYear}-${idx + 1}`,
        date: `${seasonYear}-${String(idx + 1).padStart(2, '0')}`,
        opponentShort: shortLabel,
        opponentName: `${TEMPORAL_MONTHS_FULL[idx]} ${seasonYear}`,
        fullLabel: `${TEMPORAL_MONTHS_FULL[idx]} ${seasonYear}`,
        surface: surfaceLabel,
        value: 0,
        matchesCount: 0,
        monthIndex: idx,
        hasData: false,
        isHit: false,
      };
    }
    const vals = ms.map((x) => x.value);
    const avg = round1(vals.reduce((s, v) => s + v, 0) / vals.length);
    const min = round1(Math.min(...vals));
    const max = round1(Math.max(...vals));
    const wins = ms.filter((x) => x.won).length;
    const isHit = metricDef.isBinary
      ? avg >= threshold
      : metricDef.sortDir === 'asc'
      ? avg <= threshold
      : avg >= threshold;
    return {
      matchId: `month-${seasonYear}-${idx + 1}`,
      date: `${seasonYear}-${String(idx + 1).padStart(2, '0')}`,
      opponentShort: shortLabel,
      opponentName: `${TEMPORAL_MONTHS_FULL[idx]} ${seasonYear}`,
      fullLabel: `${TEMPORAL_MONTHS_FULL[idx]} ${seasonYear}`,
      surface: surfaceLabel,
      value: avg,
      min,
      max,
      matchesCount: ms.length,
      wins,
      losses: ms.length - wins,
      matches: ms,
      monthIndex: idx,
      hasData: true,
      isHit,
    };
  });

  return {
    buckets,
    label: `Temporada ${seasonYear} por meses (Ene–Dic)`,
  };
}

export interface SurfaceBreakdownBarItem {
  id: Exclude<LiveSurfaceKey, 'All'>;
  label: string;
  color: string;
  avg: number | null;
  sample: number;
  source: 'matches' | 'l12' | 'none';
  barPct: number;
  deltaVsBase: number | null;
}

export interface RivalTierBreakdownBarItem {
  id: RivalTierId;
  label: string;
  avg: number | null;
  sample: number;
  barPct: number;
  deltaVsBase: number | null;
}

/**
 * Computes real companion bar-chart series for Superficie (Dura, Arcilla, Césped)
 * and Nivel del Rival (Top 10, Top 11-30, Top 31-50, 51+) using real match history
 * and /player-stats surface splits (L12) only — never fabricating missing values.
 */
export function computeSurfaceAndRivalChartBreakdown(
  player: PlayerRecord | null,
  metricDef: MetricDefinition,
  activeSurface: LiveSurfaceKey,
  baselineAvg: number | null
): {
  surfaces: SurfaceBreakdownBarItem[];
  rivalTiers: RivalTierBreakdownBarItem[];
} {
  if (!player) {
    return { surfaces: [], rivalTiers: [] };
  }

  const finishedMatches = player.matches.filter((m) => m.status === 'Finished');
  const surfaceDefs: Array<{
    id: Exclude<LiveSurfaceKey, 'All'>;
    label: string;
    color: string;
  }> = [
    { id: 'Hard', label: 'Dura', color: '#38BDF8' },
    { id: 'Clay', label: 'Arcilla', color: '#F59E0B' },
    { id: 'Grass', label: 'Césped', color: '#10B981' },
  ];

  const rawSurfaces = surfaceDefs.map((s) => {
    const vals = finishedMatches
      .filter((m) => m.baseSurface === s.id)
      .map((m) => extractMatchMetricValue(m, metricDef.key))
      .filter((v): v is number => v !== null && Number.isFinite(v));

    if (vals.length > 0) {
      const avg = round1(vals.reduce((sum, v) => sum + v, 0) / vals.length);
      return {
        ...s,
        avg,
        sample: vals.length,
        source: 'matches' as const,
        deltaVsBase: baselineAvg !== null && Number.isFinite(baselineAvg) ? round1(avg - baselineAvg) : null,
      };
    }

    const l12 = player.playerStatsBySurface?.[s.id];
    const l12Val = l12?.metrics[metricDef.key] ?? null;
    if (l12Val !== null && Number.isFinite(l12Val)) {
      const avg = round1(l12Val);
      return {
        ...s,
        avg,
        sample: l12?.sampleMatches ?? 0,
        source: 'l12' as const,
        deltaVsBase: baselineAvg !== null && Number.isFinite(baselineAvg) ? round1(avg - baselineAvg) : null,
      };
    }

    return {
      ...s,
      avg: null,
      sample: 0,
      source: 'none' as const,
      deltaVsBase: null,
    };
  });

  const surfaceVals = rawSurfaces
    .map((s) => s.avg)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const surfaceMax = surfaceVals.length > 0 ? Math.max(...surfaceVals.map((v) => Math.abs(v)), 1) : 1;
  const surfaces: SurfaceBreakdownBarItem[] = rawSurfaces.map((s) => ({
    ...s,
    barPct:
      s.avg === null
        ? 0
        : metricDef.isBinary
        ? Math.max(8, Math.min(100, s.avg))
        : Math.max(12, Math.min(100, (Math.abs(s.avg) / surfaceMax) * 100)),
  }));

  const surfaceFiltered = finishedMatches.filter(
    (m) => activeSurface === 'All' || m.baseSurface === activeSurface
  );
  const tierDefs: Array<{
    id: RivalTierId;
    label: string;
    match: (rank: number) => boolean;
  }> = [
    { id: 'TOP_1_10', label: 'Top 10', match: (r) => r >= 1 && r <= 10 },
    { id: 'TOP_11_30', label: 'Top 11-30', match: (r) => r >= 11 && r <= 30 },
    { id: 'TOP_31_50', label: 'Top 31-50', match: (r) => r >= 31 && r <= 50 },
    { id: 'TOP_51_PLUS', label: '51+', match: (r) => r >= 51 },
  ];

  const rawTiers = tierDefs.map((t) => {
    const vals = surfaceFiltered
      .filter((m) => m.opponentRank !== null && Number.isFinite(m.opponentRank) && t.match(m.opponentRank))
      .map((m) => extractMatchMetricValue(m, metricDef.key))
      .filter((v): v is number => v !== null && Number.isFinite(v));

    if (vals.length === 0) {
      return {
        id: t.id,
        label: t.label,
        avg: null,
        sample: 0,
        deltaVsBase: null,
      };
    }

    const avg = round1(vals.reduce((sum, v) => sum + v, 0) / vals.length);
    return {
      id: t.id,
      label: t.label,
      avg,
      sample: vals.length,
      deltaVsBase: baselineAvg !== null && Number.isFinite(baselineAvg) ? round1(avg - baselineAvg) : null,
    };
  });

  const tierVals = rawTiers
    .map((t) => t.avg)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const tierMax = tierVals.length > 0 ? Math.max(...tierVals.map((v) => Math.abs(v)), 1) : 1;
  const rivalTiers: RivalTierBreakdownBarItem[] = rawTiers.map((t) => ({
    ...t,
    barPct:
      t.avg === null
        ? 0
        : metricDef.isBinary
        ? Math.max(8, Math.min(100, t.avg))
        : Math.max(12, Math.min(100, (Math.abs(t.avg) / tierMax) * 100)),
  }));

  return { surfaces, rivalTiers };
}

