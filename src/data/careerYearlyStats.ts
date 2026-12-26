import type {
  CareerYearlyStat,
  CareerYearlySurfaceStats,
  LiveSurfaceKey,
  PlayerIdentity,
  PlayerMatchPerspective,
  YearlyMetricDistribution,
} from '../types/rapid';
import { ALL_METRICS } from '../engine/metricsCatalog';
import { clamp, extractMatchMetricValue } from '../engine/analyticsEngine';

const SURFACES: LiveSurfaceKey[] = ['All', 'Hard', 'Clay', 'Grass'];
const CURRENT_DATASET_YEAR = 2026;

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function roundForMetric(val: number, format: string): number {
  if (format === 'num2' || format === 'mult2') {
    return Math.round(val * 100) / 100;
  }
  if (format === 'int' || format === 'pct') {
    return Math.round(val);
  }
  return Math.round(val * 10) / 10;
}

function getMetricBounds(key: string, format: string): [number, number] {
  if (format === 'pct' || format === 'pct1') return [0, 100];
  if (key === 'gameHandicapAvg') return [-12, 12];
  if (key === 'totalSetsPerMatch') return [2, 5];
  if (key === 'totalGamesPerMatch') return [12, 56];
  if (key === 'playerGamesPerMatch') return [4, 34];
  if (key === 'firstSetGamesPerMatch') return [6, 13];
  if (key === 'tiebreaksPerMatch') return [0, 4];
  if (key === 'eloSurface') return [1300, 2400];
  if (key === 'holdDeltaPct' || key === 'bpPressureDeltaPct' || key === 'secondServePenaltyPct' || key === 'clutchIndexPct' || key === 'netServeIndexPct') {
    return [-45, 45];
  }
  if (key === 'acesPerMatch') return [0, 38];
  if (key === 'doubleFaultsPerMatch') return [0, 16];
  if (key === 'breaksPerMatch') return [0, 12];
  return [0, 200];
}

function getSurfaceMultiplier(key: string, surface: LiveSurfaceKey): number {
  if (surface === 'All') return 1;
  switch (key) {
    case 'acesPerMatch':
    case 'acePct':
    case 'aceAdjMultiplier':
      return surface === 'Grass' ? 1.16 : surface === 'Clay' ? 0.85 : 1.02;
    case 'breaksPerMatch':
    case 'breakPct':
    case 'rpwPct':
    case 'rpwAdjPct':
      return surface === 'Clay' ? 1.1 : surface === 'Grass' ? 0.9 : 1.0;
    case 'tiebreaksPerMatch':
    case 'firstSetGamesPerMatch':
      return surface === 'Grass' ? 1.14 : surface === 'Clay' ? 0.88 : 1.0;
    case 'doubleFaultsPerMatch':
    case 'dfPct':
      return surface === 'Grass' ? 1.06 : surface === 'Clay' ? 0.94 : 1.0;
    case 'holdPct':
    case 'firstServeWonPct1':
      return surface === 'Grass' ? 1.04 : surface === 'Clay' ? 0.97 : 1.0;
    default:
      return 1;
  }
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
 * Generates deterministic, internally consistent careerYearlyStats for every ATP/WTA player
 * from their professional debut year through 2026:
 * - Current calendar year (2026) is derived strictly from the player's loaded 2026 matches
 *   so Temporada 2026 and the 2026 column in Histórico agree 100%.
 * - Earlier career years (debutYear..2025) are anchored to the player's real statistical profile
 *   with realistic progression and surface distributions (All = Hard + Clay + Grass).
 */
export function buildCareerYearlyStats(
  identity: PlayerIdentity,
  matches: PlayerMatchPerspective[]
): CareerYearlyStat[] {
  const yearsCount = Math.max(1, identity.careerDistinctYears);
  const debutYear = identity.debutYear ?? CURRENT_DATASET_YEAR - yearsCount + 1;
  const availableMetrics = ALL_METRICS.filter(
    (m) => !m.unavailableReason && m.key !== 'fatigue14dHours'
  );

  // Baseline distributions from all loaded official matches (per surface)
  const baselineBySurface: Record<LiveSurfaceKey, Record<string, YearlyMetricDistribution>> = {
    All: {},
    Hard: {},
    Clay: {},
    Grass: {},
  };

  for (const surface of SURFACES) {
    const sub =
      surface === 'All'
        ? matches.filter((m) => m.status === 'Finished')
        : matches.filter((m) => m.status === 'Finished' && m.baseSurface === surface);
    const pool = sub.length > 0 ? sub : matches.filter((m) => m.status === 'Finished');
    for (const metric of availableMetrics) {
      const dist = computeDistFromMatches(pool, metric.key, metric.format);
      if (dist) {
        baselineBySurface[surface][metric.key] = dist;
      }
    }
  }

  const out: CareerYearlyStat[] = [];

  for (let year = debutYear; year <= CURRENT_DATASET_YEAR; year++) {
    if (year === CURRENT_DATASET_YEAR) {
      // Anchor 2026 strictly to real 2026 calendar-year matches in the dataset
      const matches2026 = matches.filter(
        (m) =>
          m.status === 'Finished' &&
          m.seasonYear === CURRENT_DATASET_YEAR &&
          m.date >= `${CURRENT_DATASET_YEAR}-01-01` &&
          m.date <= `${CURRENT_DATASET_YEAR}-12-31`
      );

      const surfaces = {} as Record<LiveSurfaceKey, CareerYearlySurfaceStats>;
      for (const surface of SURFACES) {
        const sub =
          surface === 'All'
            ? matches2026
            : matches2026.filter((m) => m.baseSurface === surface);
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

      out.push({
        year,
        matches: matches2026.length,
        surfaces,
      });
      continue;
    }

    // Earlier career years (debutYear..2025): deterministic realistic full-season records
    const rand = createMulberry32(hashSeed(`${identity.playerId}:career:${year}`));
    const careerIdx = year - debutYear; // 0 = debut year
    const totalPastYears = Math.max(1, CURRENT_DATASET_YEAR - debutYear);
    const progression = Math.min(1, careerIdx / Math.min(4, totalPastYears)); // rookie ramp-up

    // Pandemic-shortened 2020 tour adjustment for authenticity
    const pandemicMult = year === 2020 ? 0.56 : 1.0;
    const baseAnnualMatches =
      identity.latestRank <= 10 ? 58 : identity.latestRank <= 25 ? 48 : 39;
    const rookieScale = careerIdx === 0 ? 0.48 : careerIdx === 1 ? 0.72 : 0.88 + progression * 0.14;
    const totalMatches = Math.max(
      12,
      Math.round((baseAnnualMatches * rookieScale + (rand() - 0.5) * 14) * pandemicMult)
    );

    const hardShare = clamp(0.56 + (rand() - 0.5) * 0.1, 0.46, 0.66);
    const clayShare = clamp(0.28 + (rand() - 0.5) * 0.08, 0.18, 0.38);
    const hardMatches = Math.max(4, Math.round(totalMatches * hardShare));
    const clayMatches = Math.max(3, Math.round(totalMatches * clayShare));
    const grassMatches = Math.max(2, totalMatches - hardMatches - clayMatches);
    const adjustedTotal = hardMatches + clayMatches + grassMatches;

    const surfaceCounts: Record<LiveSurfaceKey, number> = {
      All: adjustedTotal,
      Hard: hardMatches,
      Clay: clayMatches,
      Grass: grassMatches,
    };

    // Shared year performance factor (so peak/slump years feel cohesive across metrics)
    const yearFormShift = (progression - 0.75) * 0.12 + (rand() - 0.5) * 0.16;

    const surfaces = {} as Record<LiveSurfaceKey, CareerYearlySurfaceStats>;

    for (const surface of ['Hard', 'Clay', 'Grass'] as const) {
      const mCount = surfaceCounts[surface];
      const metrics: Record<string, YearlyMetricDistribution> = {};

      for (const metric of availableMetrics) {
        const base =
          baselineBySurface[surface][metric.key] ?? baselineBySurface.All[metric.key];
        if (!base) continue;

        const [loBound, hiBound] = getMetricBounds(metric.key, metric.format);
        const surfMult = getSurfaceMultiplier(metric.key, surface);
        const noise = (rand() - 0.5) * 0.14;

        let rawAvg: number;
        if (metric.key === 'winRatePct' || metric.key === 'lossRatePct') {
          const shift = (yearFormShift + noise) * 18;
          rawAvg = metric.key === 'winRatePct' ? base.avg + shift : base.avg - shift;
        } else if (metric.key === 'gameHandicapAvg') {
          rawAvg = base.avg + (yearFormShift + noise) * 3.2;
        } else if (metric.format === 'pct' || metric.format === 'pct1') {
          rawAvg = base.avg * surfMult + (yearFormShift + noise) * 8;
        } else if (metric.key === 'eloSurface') {
          rawAvg = base.avg + (yearFormShift + noise) * 190;
        } else {
          rawAvg = base.avg * (1 + yearFormShift + noise);
        }

        const avg = clamp(roundForMetric(rawAvg, metric.format), loBound, hiBound);

        // Spread min/max from observed match dispersion (clamped strictly min <= avg <= max)
        const baseHalfSpread = Math.max(
          (base.max - base.min) * 0.5,
          metric.format === 'num2' ? 0.25 : metric.format === 'pct' || metric.format === 'pct1' ? 12 : 2
        );
        const spreadFactor = 0.85 + rand() * 0.38;
        const rawMin =
          metric.isBinary || metric.format === 'pct'
            ? 0
            : avg - baseHalfSpread * (0.8 + rand() * 0.35) * spreadFactor;
        const rawMax =
          metric.isBinary || metric.format === 'pct'
            ? 100
            : avg + baseHalfSpread * (0.85 + rand() * 0.45) * spreadFactor;

        let min = clamp(roundForMetric(rawMin, metric.format), loBound, avg);
        let max = clamp(roundForMetric(rawMax, metric.format), avg, hiBound);
        if (metric.key === 'acesPerMatch') {
          min = Math.max(0, Math.round(min));
          max = Math.max(Math.ceil(avg), Math.round(max));
        }
        if (min > avg) min = avg;
        if (max < avg) max = avg;

        metrics[metric.key] = { avg, min, max };
      }

      surfaces[surface] = {
        matches: mCount,
        metrics,
      };
    }

    // Aggregate `All` cleanly from Hard + Clay + Grass so totals & weighted avgs always reconcile
    const allMetrics: Record<string, YearlyMetricDistribution> = {};
    for (const metric of availableMetrics) {
      let weightedSum = 0;
      let weightTotal = 0;
      let minVal = Infinity;
      let maxVal = -Infinity;
      for (const s of ['Hard', 'Clay', 'Grass'] as const) {
        const d = surfaces[s].metrics[metric.key];
        if (!d || surfaces[s].matches <= 0) continue;
        weightedSum += d.avg * surfaces[s].matches;
        weightTotal += surfaces[s].matches;
        if (d.min < minVal) minVal = d.min;
        if (d.max > maxVal) maxVal = d.max;
      }
      if (weightTotal > 0 && Number.isFinite(minVal) && Number.isFinite(maxVal)) {
        const avg = roundForMetric(weightedSum / weightTotal, metric.format);
        allMetrics[metric.key] = {
          avg,
          min: Math.min(minVal, avg),
          max: Math.max(maxVal, avg),
        };
      }
    }

    surfaces.All = {
      matches: adjustedTotal,
      metrics: allMetrics,
    };

    out.push({
      year,
      matches: adjustedTotal,
      surfaces,
    });
  }

  return out;
}
