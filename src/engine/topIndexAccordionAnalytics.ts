import type { ComputedPlayerRow, FilterState, MetricDefinition } from '../types/rapid';
import { extractMatchMetricValue } from './analyticsEngine';

export interface AccordionBarPoint {
  matchId: string;
  date: string;
  opponentShort: string;
  opponentName: string;
  surface: string;
  value: number;
  isHit: boolean;
}

export interface AccordionAnalyticsResult {
  bars: AccordionBarPoint[];
  avg10: number;
  threshold: number;
  hits: number;
  misses: number;
  hitRatePct: number;
  projectionValue: number;
  probabilityLabel: 'Alta probabilidad' | 'Media probabilidad' | 'Cautela';
  probabilityTone: 'high' | 'mid' | 'low';
  maxAxis: number;
  midAxis: number;
  windowSubtitle: string;
}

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

function buildWindowSubtitle(
  tour: string,
  count: number,
  filters?: Pick<FilterState, 'period' | 'surface' | 'tournament'>
): string {
  const period = filters?.period ?? 'U10';
  const surfaceLabel =
    !filters?.surface || filters.surface === 'All' ? 'Todas' : filters.surface;
  const tournamentSuffix =
    filters?.tournament && filters.tournament !== 'ALL' ? ` · ${filters.tournament}` : '';

  if (period === 'SEASON') {
    return `Temporada 2026 · ${count} partidos ${tour} · ${surfaceLabel}${tournamentSuffix}`;
  }
  if (period === 'ALL') {
    return `Histórico · ${count} partidos ${tour} · ${surfaceLabel}${tournamentSuffix}`;
  }
  return `Últimos ${count} partidos ${tour} · ${surfaceLabel}${tournamentSuffix}`;
}

/**
 * Computes the dynamic rolling history + projection analytics for the inline accordion.
 * Synchronized with the active Top Index filters (U5, U10, U15, U20, Temporada, Histórico).
 * Projection formula: projectionValue = Number((avg5 * 0.6 + avgAll * 0.4).toFixed(1))
 */
export function computeTopIndexAccordionAnalytics(
  row: ComputedPlayerRow,
  metricDef: MetricDefinition,
  filters?: Pick<FilterState, 'period' | 'surface' | 'tournament'>
): AccordionAnalyticsResult {
  const sourceMatches = row.filteredMatches.length > 0 ? row.filteredMatches : row.allMatches;
  const limit = getWindowMaxMatches(filters?.period);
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

  // Threshold anchored to the selected window average
  const threshold = Number(avgWindow.toFixed(1));

  const bars: AccordionBarPoint[] = rawPoints.map(({ match, value }) => {
    const isHit = metricDef.sortDir === 'asc' ? value <= threshold : value >= threshold;
    return {
      matchId: match.matchId,
      date: match.date,
      opponentShort: getOpponentSurname(match.opponentName),
      opponentName: match.opponentName,
      surface: match.baseSurface,
      value: Number(value.toFixed(1)),
      isHit,
    };
  });

  const hits = bars.filter((b) => b.isHit).length;
  const misses = bars.length - hits;
  const hitRatePct = bars.length > 0 ? Number(((hits / bars.length) * 100).toFixed(1)) : 0;

  // Exact projection formula required by blueprint
  const avg5 =
    count >= 5
      ? rawPoints.slice(-5).reduce((acc, p) => acc + p.value, 0) / 5
      : count > 0
      ? rawPoints.reduce((acc, p) => acc + p.value, 0) / count
      : row.u5AvgForMetric;
  const avgAll = row.baselineAvgForMetric || avgWindow;
  const projectionValue = Number((avg5 * 0.6 + avgAll * 0.4).toFixed(1));

  const projBeatsThreshold =
    metricDef.sortDir === 'asc' ? projectionValue <= threshold : projectionValue >= threshold;

  let probabilityLabel: 'Alta probabilidad' | 'Media probabilidad' | 'Cautela';
  let probabilityTone: 'high' | 'mid' | 'low';
  if (hitRatePct >= 80 || (hitRatePct >= 70 && projBeatsThreshold && hitRatePct >= 75)) {
    probabilityLabel = 'Alta probabilidad';
    probabilityTone = 'high';
  } else if (hitRatePct >= 50) {
    probabilityLabel = 'Media probabilidad';
    probabilityTone = 'mid';
  } else {
    probabilityLabel = 'Cautela';
    probabilityTone = 'low';
  }

  const peakRaw = Math.max(threshold, projectionValue, ...bars.map((b) => b.value), 1);
  // Nice rounded upper axis ceiling (multiple of 2 or 4 or 10 depending on scale)
  const step = peakRaw <= 5 ? 1 : peakRaw <= 15 ? 4 : peakRaw <= 40 ? 8 : peakRaw <= 100 ? 25 : 200;
  const maxAxis = Math.ceil((peakRaw * 1.12) / step) * step;
  const midAxis = Number((maxAxis / 2).toFixed(maxAxis <= 10 ? 1 : 0));

  return {
    bars,
    avg10: avgWindow,
    threshold,
    hits,
    misses,
    hitRatePct,
    projectionValue,
    probabilityLabel,
    probabilityTone,
    maxAxis,
    midAxis,
    windowSubtitle: buildWindowSubtitle(row.player.tour, bars.length, filters),
  };
}
