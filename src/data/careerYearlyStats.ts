import type {
  CareerYearlyStat,
  CareerYearlySurfaceStats,
  LiveSurfaceKey,
  PlayerIdentity,
  PlayerMatchPerspective,
  YearlyMetricDistribution,
} from '../types/rapid';
import { ALL_METRICS } from '../engine/metricsCatalog';
import { extractMatchMetricValue } from '../engine/analyticsEngine';

const SURFACES: LiveSurfaceKey[] = ['All', 'Hard', 'Clay', 'Grass'];

function roundForMetric(val: number, format: string): number {
  if (format === 'num2' || format === 'mult2') {
    return Math.round(val * 100) / 100;
  }
  if (format === 'int' || format === 'pct') {
    return Math.round(val);
  }
  return Math.round(val * 10) / 10;
}

function computeDistFromMatches(
  subset: PlayerMatchPerspective[],
  metricKey: string,
  format: string
): YearlyMetricDistribution | null {
  const vals = subset
    .map((m) => extractMatchMetricValue(m, metricKey))
    .filter((v): v is number => v !== null && Number.isFinite(v));
  if (vals.length === 0) return null;
  const sum = vals.reduce((acc, v) => acc + v, 0);
  const avg = sum / vals.length;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  return {
    avg: roundForMetric(avg, format),
    min: roundForMetric(min, format),
    max: roundForMetric(max, format),
  };
}

/**
 * STRICT ZERO-MOCK POLICY:
 * Aggregates careerYearlyStats strictly from real finished matches observed in the source feed.
 * Zero PRNG, zero synthetic prior years, zero invented surface distributions.
 */
export function buildCareerYearlyStats(
  _identity: PlayerIdentity,
  matches: PlayerMatchPerspective[]
): CareerYearlyStat[] {
  const finished = matches.filter((m) => m.status === 'Finished');
  if (finished.length === 0) return [];

  const availableMetrics = ALL_METRICS.filter(
    (m) => !m.unavailableReason && m.key !== 'fatigue14dHours'
  );

  const byYear = new Map<number, PlayerMatchPerspective[]>();
  for (const match of finished) {
    const bucket = byYear.get(match.seasonYear) ?? [];
    bucket.push(match);
    byYear.set(match.seasonYear, bucket);
  }

  const years = Array.from(byYear.keys()).sort((a, b) => a - b);

  return years.map((year) => {
    const yearMatches = byYear.get(year) ?? [];
    const surfaces = {} as Record<LiveSurfaceKey, CareerYearlySurfaceStats>;

    for (const surface of SURFACES) {
      const sub =
        surface === 'All'
          ? yearMatches
          : yearMatches.filter((m) => m.baseSurface === surface);
      const metrics: Record<string, YearlyMetricDistribution> = {};

      if (sub.length > 0) {
        for (const metric of availableMetrics) {
          const dist = computeDistFromMatches(sub, metric.key, metric.format);
          if (dist) {
            metrics[metric.key] = dist;
          }
        }
      }

      surfaces[surface] = {
        matches: sub.length,
        metrics,
      };
    }

    return {
      year,
      matches: yearMatches.length,
      surfaces,
    };
  });
}
