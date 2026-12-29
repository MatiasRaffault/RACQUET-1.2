import type { ComputedPlayerRow, FilterState, MetricDefinition } from '../types/rapid';
import { extractMatchMetricValue, getCurrentCalendarYear } from './analyticsEngine';
import { shrinkCount } from './atenas';

export type AccordionChartMode = 'match' | 'monthly' | 'yearly';

export interface AccordionMatchDetail {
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

export interface AccordionBarPoint {
  matchId: string;
  date: string;
  opponentShort: string;
  opponentName: string;
  surface: string;
  value: number;
  isHit: boolean;
  /** Single-match metadata for U5 / U10 / U15 / U20 */
  score?: string;
  won?: boolean;
  tournamentName?: string;
  round?: string;
  /** Optional range & count metadata for Temporada (monthly) and Histórico (yearly) views */
  min?: number;
  max?: number;
  matchesCount?: number;
  wins?: number;
  losses?: number;
  matches?: AccordionMatchDetail[];
  year?: number;
  monthIndex?: number;
  hasData?: boolean;
  fullLabel?: string;
}

export interface AccordionAnalyticsResult {
  chartMode: AccordionChartMode;
  barUnitLabel: 'partidos' | 'meses' | 'años';
  bars: AccordionBarPoint[];
  activeBarsCount: number;
  totalMatchesInPeriod: number;
  avg10: number;
  threshold: number;
  hits: number;
  misses: number;
  hitRatePct: number;
  projectionValue: number;
  probabilityLabel: 'Alta probabilidad' | 'Media probabilidad' | 'Cautela';
  probabilityTone: 'high' | 'mid' | 'low';
  minAxis: number;
  maxAxis: number;
  midAxis: number;
  windowSubtitle: string;
}

const MONTH_LABELS_SHORT = [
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
];

const MONTH_LABELS_FULL = [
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
];

function getOpponentSurname(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  const surname = parts[parts.length - 1] ?? fullName;
  return surname.length > 9 ? `${surname.slice(0, 8)}…` : surname;
}

function getWindowMaxMatches(period?: FilterState['period']): number | null {
  switch (period) {
    case 'U5':
      return 5;
    case 'U10':
      return 10;
    case 'U15':
      return 15;
    case 'U20':
      return 20;
    case 'SEASON':
    case 'ALL':
      return null;
    default:
      return 10;
  }
}

function roundStat(val: number, format: MetricDefinition['format']): number {
  if (format === 'num2' || format === 'mult2') return Math.round(val * 100) / 100;
  if (format === 'int' || format === 'pct') return Math.round(val);
  return Math.round(val * 10) / 10;
}

function computeProbabilityTone(
  hitRatePct: number,
  projBeatsThreshold: boolean
): { label: 'Alta probabilidad' | 'Media probabilidad' | 'Cautela'; tone: 'high' | 'mid' | 'low' } {
  if (hitRatePct >= 80 || (hitRatePct >= 70 && projBeatsThreshold && hitRatePct >= 75)) {
    return { label: 'Alta probabilidad', tone: 'high' };
  }
  if (hitRatePct >= 50) {
    return { label: 'Media probabilidad', tone: 'mid' };
  }
  return { label: 'Cautela', tone: 'low' };
}

function computeAxisBounds(values: number[]): { minAxis: number; maxAxis: number; midAxis: number } {
  const valid = values.filter((v) => Number.isFinite(v));
  const rawMin = valid.length > 0 ? Math.min(0, ...valid) : 0;
  const rawMax = Math.max(...valid, 1);

  const step = rawMax <= 5 ? 1 : rawMax <= 15 ? 4 : rawMax <= 40 ? 8 : rawMax <= 100 ? 25 : 200;
  const maxAxis = Math.ceil((rawMax * 1.18) / step) * step;
  const minAxis = rawMin < 0 ? Math.floor((rawMin * 1.16) / (step / 2 || 1)) * (step / 2 || 1) : 0;
  const midAxis = Number(((maxAxis + minAxis) / 2).toFixed(maxAxis - minAxis <= 10 ? 1 : 0));

  return { minAxis, maxAxis, midAxis };
}

function buildMatchSubtitle(
  tour: string,
  count: number,
  filters?: Pick<FilterState, 'surface' | 'tournament'>
): string {
  const surfaceLabel =
    !filters?.surface || filters.surface === 'All' ? 'Todas' : filters.surface;
  const tournamentSuffix =
    filters?.tournament && filters.tournament !== 'ALL' ? ` · ${filters.tournament}` : '';
  return `Últimos ${count} partidos ${tour} · ${surfaceLabel}${tournamentSuffix}`;
}

/**
 * Computes dynamic accordion analytics synchronized with the active Top Index filters:
 * - U5, U10, U15, U20 -> 'match' mode (1 bar = 1 match, rival below)
 * - SEASON -> 'monthly' mode (Ene–Dic for strict calendar year Jan 1–Dec 31 with monthly avg + min/max whiskers)
 * - ALL -> 'yearly' mode (debutYear–currentYear annual avg bars + min/max whiskers from careerYearlyStats)
 */
export function computeTopIndexAccordionAnalytics(
  row: ComputedPlayerRow,
  metricDef: MetricDefinition,
  filters?: Pick<FilterState, 'period' | 'surface' | 'tournament'>
): AccordionAnalyticsResult {
  const period = filters?.period ?? 'U10';
  const surfaceKey = filters?.surface ?? 'All';
  const surfaceLabel = surfaceKey === 'All' ? 'Todas' : surfaceKey;
  const tournamentSuffix =
    filters?.tournament && filters.tournament !== 'ALL' ? ` · ${filters.tournament}` : '';
  const activeYear = getCurrentCalendarYear();

  // =========================================================================
  // 1) HISTÓRICO ('ALL') -> Annual view from careerYearlyStats (with min/max)
  // =========================================================================
  if (period === 'ALL' && (!filters?.tournament || filters.tournament === 'ALL')) {
    const careerRows = [...(row.careerYearlyStats ?? [])].sort((a, b) => a.year - b.year);
    const activeYears = careerRows
      .map((yr) => {
        const surf = yr.surfaces[surfaceKey];
        const dist = surf?.metrics[metricDef.key];
        if (!surf || surf.matches <= 0 || !dist) return null;
        return {
          year: yr.year,
          matchesCount: surf.matches,
          avg: dist.avg,
          min: dist.min,
          max: dist.max,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (activeYears.length > 0) {
      const totalMatches = activeYears.reduce((acc, y) => acc + y.matchesCount, 0);
      const weightedAvgRaw =
        totalMatches > 0
          ? activeYears.reduce((acc, y) => acc + y.avg * y.matchesCount, 0) / totalMatches
          : row.baselineAvgForMetric;
      const weightedAvg = roundStat(weightedAvgRaw, metricDef.format);
      const threshold = Number(weightedAvg.toFixed(1));

      const bars: AccordionBarPoint[] = activeYears.map((y) => {
        const isHit = metricDef.sortDir === 'asc' ? y.avg <= threshold : y.avg >= threshold;
        const yearMatches: AccordionMatchDetail[] = row.allMatches
          .filter(
            (m) =>
              m.seasonYear === y.year &&
              (surfaceKey === 'All' || m.baseSurface === surfaceKey)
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
            value: roundStat(extractMatchMetricValue(m, metricDef.key) ?? 0, metricDef.format),
          }));
        const yearWins = yearMatches.length > 0 ? yearMatches.filter((m) => m.won).length : undefined;
        const yearLosses =
          yearMatches.length > 0 ? yearMatches.length - (yearWins ?? 0) : undefined;
        return {
          matchId: `year-${y.year}`,
          date: String(y.year),
          opponentShort: String(y.year),
          opponentName: `Año ${y.year}`,
          fullLabel: `Año ${y.year}`,
          surface: surfaceLabel,
          value: y.avg,
          min: y.min,
          max: y.max,
          matchesCount: y.matchesCount,
          wins: yearWins,
          losses: yearLosses,
          matches: yearMatches.length > 0 ? yearMatches : undefined,
          year: y.year,
          hasData: true,
          isHit,
        };
      });

      const hits = bars.filter((b) => b.isHit).length;
      const misses = bars.length - hits;
      const hitRatePct = bars.length > 0 ? Number(((hits / bars.length) * 100).toFixed(1)) : 0;

      const avg5 = row.u5AvgForMetric || weightedAvg;
      const projectionValue = Number(shrinkCount(avg5 * 5, 5, weightedAvg, 4).toFixed(1));
      const projBeats =
        metricDef.sortDir === 'asc' ? projectionValue <= threshold : projectionValue >= threshold;
      const prob = computeProbabilityTone(hitRatePct, projBeats);

      const { minAxis, maxAxis, midAxis } = computeAxisBounds([
        threshold,
        projectionValue,
        ...bars.flatMap((b) => [b.value, b.min ?? b.value, b.max ?? b.value]),
      ]);

      const firstYear = activeYears[0].year;
      const lastYear = activeYears[activeYears.length - 1].year;
      const surfaceSuffix = surfaceKey === 'All' ? '' : ` · ${surfaceLabel}`;

      return {
        chartMode: 'yearly',
        barUnitLabel: 'años',
        bars,
        activeBarsCount: bars.length,
        totalMatchesInPeriod: totalMatches,
        avg10: weightedAvg,
        threshold,
        hits,
        misses,
        hitRatePct,
        projectionValue,
        probabilityLabel: prob.label,
        probabilityTone: prob.tone,
        minAxis,
        maxAxis,
        midAxis,
        windowSubtitle: `Carrera histórica · ${firstYear}–${lastYear} · ${totalMatches} partidos totales${surfaceSuffix}`,
      };
    }
  }

  // =========================================================================
  // 2) TEMPORADA ('SEASON') -> Strict Jan 1–Dec 31 grouped by Month (Ene–Dic)
  // =========================================================================
  if (period === 'SEASON') {
    const startIso = `${activeYear}-01-01`;
    const endIso = `${activeYear}-12-31`;
    const seasonMatches = row.filteredMatches.filter(
      (m) => m.seasonYear === activeYear && m.date >= startIso && m.date <= endIso
    );

    const monthBuckets: number[][] = Array.from({ length: 12 }, () => []);
    const monthMatchBuckets: AccordionMatchDetail[][] = Array.from({ length: 12 }, () => []);
    for (const m of seasonMatches) {
      const mIdx = Number(m.date.slice(5, 7)) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        const val = extractMatchMetricValue(m, metricDef.key);
        if (val !== null && Number.isFinite(val)) {
          monthBuckets[mIdx].push(val);
          monthMatchBuckets[mIdx].push({
            matchId: m.matchId,
            date: m.date,
            opponentName: m.opponentName,
            score: m.score,
            won: m.won,
            tournamentName: m.tournamentName,
            round: m.round,
            surface: m.baseSurface,
            value: roundStat(val, metricDef.format),
          });
        }
      }
    }

    const allValidVals = monthBuckets.flat();
    const totalMatches = seasonMatches.length;
    const avgSeasonRaw =
      allValidVals.length > 0
        ? allValidVals.reduce((acc, v) => acc + v, 0) / allValidVals.length
        : 0;
    const avgSeason = roundStat(avgSeasonRaw, metricDef.format);
    const threshold = Number(avgSeason.toFixed(1));

    const bars: AccordionBarPoint[] = MONTH_LABELS_SHORT.map((shortLabel, idx) => {
      const vals = monthBuckets[idx];
      if (vals.length === 0) {
        return {
          matchId: `month-${activeYear}-${idx + 1}`,
          date: `${activeYear}-${String(idx + 1).padStart(2, '0')}`,
          opponentShort: shortLabel,
          opponentName: `${MONTH_LABELS_FULL[idx]} ${activeYear}`,
          fullLabel: `${MONTH_LABELS_FULL[idx]} ${activeYear}`,
          surface: surfaceLabel,
          value: 0,
          matchesCount: 0,
          monthIndex: idx,
          hasData: false,
          isHit: false,
        };
      }
      const mAvg = roundStat(vals.reduce((a, b) => a + b, 0) / vals.length, metricDef.format);
      const mMin = roundStat(Math.min(...vals), metricDef.format);
      const mMax = roundStat(Math.max(...vals), metricDef.format);
      const isHit = metricDef.sortDir === 'asc' ? mAvg <= threshold : mAvg >= threshold;
      const monthMatches = [...monthMatchBuckets[idx]].sort((a, b) =>
        a.date < b.date ? 1 : a.date > b.date ? -1 : 0
      );
      const wins = monthMatches.filter((m) => m.won).length;
      const losses = monthMatches.length - wins;

      return {
        matchId: `month-${activeYear}-${idx + 1}`,
        date: `${activeYear}-${String(idx + 1).padStart(2, '0')}`,
        opponentShort: shortLabel,
        opponentName: `${MONTH_LABELS_FULL[idx]} ${activeYear}`,
        fullLabel: `${MONTH_LABELS_FULL[idx]} ${activeYear}`,
        surface: surfaceLabel,
        value: mAvg,
        min: mMin,
        max: mMax,
        matchesCount: vals.length,
        wins,
        losses,
        matches: monthMatches,
        monthIndex: idx,
        hasData: true,
        isHit,
      };
    });

    const activeBars = bars.filter((b) => b.hasData);
    const hits = activeBars.filter((b) => b.isHit).length;
    const misses = activeBars.length - hits;
    const hitRatePct =
      activeBars.length > 0 ? Number(((hits / activeBars.length) * 100).toFixed(1)) : 0;

    const avg5 = row.u5AvgForMetric || avgSeason;
    const avgAll = row.baselineAvgForMetric || avgSeason;
    const projectionValue = Number(shrinkCount(avg5 * 5, 5, avgAll, 4).toFixed(1));
    const projBeats =
      metricDef.sortDir === 'asc' ? projectionValue <= threshold : projectionValue >= threshold;
    const prob = computeProbabilityTone(hitRatePct, projBeats);

    const { minAxis, maxAxis, midAxis } = computeAxisBounds([
      threshold,
      projectionValue,
      ...activeBars.flatMap((b) => [b.value, b.min ?? b.value, b.max ?? b.value]),
    ]);

    const surfaceSuffix = surfaceKey === 'All' ? '' : ` · ${surfaceLabel}`;
    const wins2026 = seasonMatches.filter((m) => m.won).length;
    const losses2026 = seasonMatches.length - wins2026;
    const recordSuffix = seasonMatches.length > 0 ? ` (${wins2026}–${losses2026})` : '';

    return {
      chartMode: 'monthly',
      barUnitLabel: 'meses',
      bars,
      activeBarsCount: activeBars.length,
      totalMatchesInPeriod: totalMatches,
      avg10: avgSeason,
      threshold,
      hits,
      misses,
      hitRatePct,
      projectionValue,
      probabilityLabel: prob.label,
      probabilityTone: prob.tone,
      minAxis,
      maxAxis,
      midAxis,
      windowSubtitle: `Temporada ${activeYear} · 1 Ene – 31 Dic · ${totalMatches} partidos${recordSuffix}${surfaceSuffix}${tournamentSuffix}`,
    };
  }

  // =========================================================================
  // 3) U5, U10, U15, U20 -> Classic per-match view (1 bar = 1 match)
  // =========================================================================
  const sourceMatches = row.filteredMatches.length > 0 ? row.filteredMatches : row.allMatches;
  const limit = getWindowMaxMatches(period);
  const sliced = limit !== null ? sourceMatches.slice(0, limit) : sourceMatches;
  const chronologicalMatches = [...sliced].reverse();

  const rawPoints = chronologicalMatches.map((match) => ({
    match,
    value: extractMatchMetricValue(match, metricDef.key) ?? 0,
  }));

  const count = rawPoints.length;
  const avgWindow =
    count > 0
      ? Number((rawPoints.reduce((acc, p) => acc + p.value, 0) / count).toFixed(1))
      : row.baselineAvgForMetric;

  const threshold = Number(avgWindow.toFixed(1));

  const bars: AccordionBarPoint[] = rawPoints.map(({ match, value }) => {
    const isHit = metricDef.sortDir === 'asc' ? value <= threshold : value >= threshold;
    return {
      matchId: match.matchId,
      date: match.date,
      opponentShort: getOpponentSurname(match.opponentName),
      opponentName: match.opponentName,
      fullLabel: `${match.date} vs ${match.opponentName}`,
      surface: match.baseSurface,
      score: match.score,
      won: match.won,
      tournamentName: match.tournamentName,
      round: match.round,
      value: Number(value.toFixed(1)),
      hasData: true,
      isHit,
    };
  });

  const hits = bars.filter((b) => b.isHit).length;
  const misses = bars.length - hits;
  const hitRatePct = bars.length > 0 ? Number(((hits / bars.length) * 100).toFixed(1)) : 0;

  const avg5 =
    count >= 5
      ? rawPoints.slice(-5).reduce((acc, p) => acc + p.value, 0) / 5
      : count > 0
      ? rawPoints.reduce((acc, p) => acc + p.value, 0) / count
      : row.u5AvgForMetric;
  const avgAll = row.baselineAvgForMetric || avgWindow;
  const projectionValue = Number(shrinkCount(avg5 * Math.min(5, count), Math.min(5, count), avgAll, 4).toFixed(1));

  const projBeatsThreshold =
    metricDef.sortDir === 'asc' ? projectionValue <= threshold : projectionValue >= threshold;
  const prob = computeProbabilityTone(hitRatePct, projBeatsThreshold);

  const { minAxis, maxAxis, midAxis } = computeAxisBounds([
    threshold,
    projectionValue,
    ...bars.map((b) => b.value),
  ]);

  return {
    chartMode: 'match',
    barUnitLabel: 'partidos',
    bars,
    activeBarsCount: bars.length,
    totalMatchesInPeriod: bars.length,
    avg10: avgWindow,
    threshold,
    hits,
    misses,
    hitRatePct,
    projectionValue,
    probabilityLabel: prob.label,
    probabilityTone: prob.tone,
    minAxis,
    maxAxis,
    midAxis,
    windowSubtitle: buildMatchSubtitle(row.player.tour, bars.length, filters),
  };
}
