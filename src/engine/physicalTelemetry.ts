import { TOURNAMENTS } from '../data/seedData';
import type {
  BaseSurface,
  ComputedPlayerRow,
  MetricDefinition,
  PlayerMatchPerspective,
} from '../types/rapid';
import { extractMatchMetricValue } from './analyticsEngine';

const TOURNAMENT_COUNTRY_MAP = new Map(TOURNAMENTS.map((t) => [t.id, t]));
const DAY_MS = 86_400_000;

export interface TimelineDaySlot {
  dayIndex: number; // 1..7 (oldest -> newest)
  dayLabel: string; // "Día 1" .. "Día 7"
  date: string; // YYYY-MM-DD
  isRest: boolean;
  matchesCount: number;
  opponentShort: string | null;
  opponentName: string | null;
  durationMinutes: number | null;
  durationHours: number | null;
  durationLabel: string; // "2.7h" or "Duración N/D"
  distanceKm: number | null;
  gamesPlayed: number | null;
  secondaryLabel: string; // "{km} km" | "{games} games" | "KM: N/D"
  setsPlayed: number;
  intensity: 'rest' | 'normal' | 'moderate' | 'heavy';
  cumulativeLoad: number; // 0..100 for SVG curve
  tournamentName: string | null;
}

export interface SetDecayCohort {
  label: string;
  sampleSize: number;
  acesPerSet: number | null;
  firstServePct: number | null;
  relativePct: number | null; // % vs 2-set baseline
  deltaVsBasePct: number | null;
  sufficient: boolean;
}

export interface PhysicalTelemetryReport {
  fatigueScore: number;
  tier: 'critical' | 'medium' | 'fresh';
  tierLabel: 'Carga Crítica' | 'Carga Media' | 'Fresco';
  statusPillText: string;
  hours14d: number;
  hours7d: number;
  offCourtRestHours: number;
  totalSets7d: number;
  totalGames7d: number;
  totalDistanceKm7d: number | null;
  hasRealDistanceKm: boolean;
  totalSummaryLabel: string;
  threeSetMatches7d: number;
  tourShift: {
    hasShift: boolean;
    fromCountry: string | null;
    toCountry: string | null;
    badgeText: string | null;
    detailLabel: string;
  };
  timelineDays: TimelineDaySlot[];
  setDecay: {
    baseline: SetDecayCohort; // 2-set matches
    overall: SetDecayCohort; // all matches
    threeSet: SetDecayCohort; // 3+ set matches (requires n >= 3)
    hasTrueSetLevelStats: boolean;
    transparencyNote: string;
  };
  alert: {
    text: string;
    tone: 'danger' | 'warn' | 'ok';
  };
}

export interface SurfaceMetricBreakdownItem {
  surface: Extract<BaseSurface, 'Hard' | 'Clay' | 'Grass'>;
  color: string;
  avg: number | null;
  count: number;
}

function getOpponentSurname(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  const surname = parts[parts.length - 1] ?? fullName;
  return surname.length > 10 ? `${surname.slice(0, 9)}…` : surname;
}

function formatUtcDate(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

function parseUtcDayStart(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y || 2026, (m || 1) - 1, d || 1);
}

function round1(val: number): number {
  return Number(val.toFixed(1));
}

function readOptionalDistanceKm(match: PlayerMatchPerspective): number | null {
  const maybeDist = (match as PlayerMatchPerspective & { distanceKm?: number | null }).distanceKm;
  return typeof maybeDist === 'number' && Number.isFinite(maybeDist) && maybeDist > 0
    ? round1(maybeDist)
    : null;
}

function computeCohortStats(
  label: string,
  matches: PlayerMatchPerspective[],
  baselineAcesPerSet: number | null,
  minSample: number
): SetDecayCohort {
  const valid = matches.filter(
    (m) =>
      m.setsPlayed !== null &&
      m.setsPlayed > 0 &&
      m.playerStats.aces !== null &&
      m.playerStats.servicePoints !== null &&
      m.playerStats.servicePoints > 0 &&
      m.playerStats.firstServesIn !== null
  );

  if (valid.length < minSample) {
    return {
      label,
      sampleSize: valid.length,
      acesPerSet: null,
      firstServePct: null,
      relativePct: null,
      deltaVsBasePct: null,
      sufficient: false,
    };
  }

  let totalAces = 0;
  let totalSets = 0;
  let totalFirstIn = 0;
  let totalSvpt = 0;

  for (const m of valid) {
    totalAces += m.playerStats.aces ?? 0;
    totalSets += m.setsPlayed ?? 0;
    totalFirstIn += m.playerStats.firstServesIn ?? 0;
    totalSvpt += m.playerStats.servicePoints ?? 0;
  }

  const acesPerSet = totalSets > 0 ? round1(totalAces / totalSets) : null;
  const firstServePct = totalSvpt > 0 ? Math.round((totalFirstIn / totalSvpt) * 100) : null;

  let relativePct: number | null = null;
  let deltaVsBasePct: number | null = null;
  if (acesPerSet !== null && baselineAcesPerSet !== null && baselineAcesPerSet > 0) {
    relativePct = Math.round((acesPerSet / baselineAcesPerSet) * 100);
    deltaVsBasePct = relativePct - 100;
  } else if (acesPerSet !== null) {
    relativePct = 100;
    deltaVsBasePct = 0;
  }

  return {
    label,
    sampleSize: valid.length,
    acesPerSet,
    firstServePct,
    relativePct,
    deltaVsBasePct,
    sufficient: true,
  };
}

/**
 * Pure, strictly dataset-driven physical telemetry engine for Option H (7-Day Chronological Timeline).
 * ZERO simulated/hardcoded km, travel shifts, or set-by-set percentages.
 */
export function computePhysicalTelemetry(row: ComputedPlayerRow): PhysicalTelemetryReport {
  const matches = [...row.allMatches].sort((a, b) => b.timestamp - a.timestamp);
  const fatigueScore = Math.max(0, Math.min(100, Math.round(row.physicalLoad.loadIndex)));

  const tier: 'critical' | 'medium' | 'fresh' =
    fatigueScore >= 70 ? 'critical' : fatigueScore >= 40 ? 'medium' : 'fresh';
  const tierLabel: 'Carga Crítica' | 'Carga Media' | 'Fresco' =
    tier === 'critical' ? 'Carga Crítica' : tier === 'medium' ? 'Carga Media' : 'Fresco';
  const statusPillText =
    tier === 'critical'
      ? `Desgaste Alto · ${fatigueScore}%`
      : tier === 'medium'
      ? `Carga Media · ${fatigueScore}%`
      : `Fresco · ${fatigueScore}%`;

  const refDateStr = matches.length > 0 ? matches[0].date : '2026-04-29';
  const refDayStart = parseUtcDayStart(refDateStr);

  // Real 14-day window (for hours14d & tour shift)
  const ms14dStart = refDayStart - 13 * DAY_MS;
  const recent14 = matches.filter((m) => {
    const dTs = parseUtcDayStart(m.date);
    return dTs >= ms14dStart && dTs <= refDayStart;
  });

  const valid14Durations = recent14
    .map((m) => m.durationMinutes)
    .filter((d): d is number => typeof d === 'number' && d > 0 && d < 660);
  const hours14d = round1(valid14Durations.reduce((acc, d) => acc + d, 0) / 60);

  // Real 14-day tournament/country shift detection
  const recent14Chrono = [...recent14].sort((a, b) => a.timestamp - b.timestamp);
  const countrySequence: string[] = [];
  for (const m of recent14Chrono) {
    const info = TOURNAMENT_COUNTRY_MAP.get(m.tournamentId);
    const code = info?.countryCode ?? null;
    if (code && countrySequence[countrySequence.length - 1] !== code) {
      countrySequence.push(code);
    }
  }
  const hasShift = countrySequence.length >= 2;
  const fromCountry = hasShift ? countrySequence[0] : null;
  const toCountry = hasShift ? countrySequence[countrySequence.length - 1] : null;
  const latestCountry =
    countrySequence.length > 0 ? countrySequence[countrySequence.length - 1] : null;

  const tourShift = {
    hasShift,
    fromCountry,
    toCountry,
    badgeText: hasShift && fromCountry && toCountry ? `Viaje: ${fromCountry} → ${toCountry}` : null,
    detailLabel:
      hasShift && fromCountry && toCountry
        ? `${fromCountry} → ${toCountry} (14d)`
        : latestCountry
        ? `Misma sede (${latestCountry})`
        : 'Sin cambios',
  };

  // Exact 7-Day Chronological Window (Día 1 oldest .. Día 7 newest)
  const matchesByDate = new Map<string, PlayerMatchPerspective[]>();
  for (const m of matches) {
    const existing = matchesByDate.get(m.date);
    if (existing) existing.push(m);
    else matchesByDate.set(m.date, [m]);
  }

  const timelineDays: TimelineDaySlot[] = [];
  let totalMinutes7d = 0;
  let totalSets7d = 0;
  let totalGames7d = 0;
  let threeSetMatches7d = 0;
  let distanceSum7d = 0;
  let matchDaysWithDistance = 0;
  let matchDaysTotal = 0;

  // Seed baseline cumulative load from 8–14d ago real load (so Día 1 starts realistically)
  const older14Matches = recent14.filter((m) => parseUtcDayStart(m.date) < refDayStart - 6 * DAY_MS);
  const older14Mins = older14Matches.reduce(
    (sum, m) => sum + (m.durationMinutes && m.durationMinutes > 0 ? m.durationMinutes : 0),
    0
  );
  let runningLoad = Math.min(35, Math.round((older14Mins / 300) * 28));

  for (let i = 0; i < 7; i++) {
    const dayTs = refDayStart - (6 - i) * DAY_MS;
    const dateStr = formatUtcDate(dayTs);
    const dayMatches = matchesByDate.get(dateStr) ?? [];

    if (dayMatches.length === 0) {
      runningLoad = Math.max(6, Math.round(runningLoad * 0.78));
      timelineDays.push({
        dayIndex: i + 1,
        dayLabel: `Día ${i + 1}`,
        date: dateStr,
        isRest: true,
        matchesCount: 0,
        opponentShort: null,
        opponentName: null,
        durationMinutes: null,
        durationHours: null,
        durationLabel: '24h sin partido',
        distanceKm: null,
        gamesPlayed: null,
        secondaryLabel: '24h sin partido',
        setsPlayed: 0,
        intensity: 'rest',
        cumulativeLoad: runningLoad,
        tournamentName: null,
      });
      continue;
    }

    matchDaysTotal++;
    const primary = dayMatches[0];
    const dayMinsValid = dayMatches
      .map((m) => m.durationMinutes)
      .filter((d): d is number => typeof d === 'number' && d > 0 && d < 660);
    const sumMins = dayMinsValid.length > 0 ? dayMinsValid.reduce((a, b) => a + b, 0) : null;
    const sumSets = dayMatches.reduce((a, m) => a + (m.setsPlayed ?? 0), 0);
    const sumGames = dayMatches.reduce((a, m) => a + (m.totalGames ?? 0), 0);
    const hasGames = dayMatches.some((m) => typeof m.totalGames === 'number' && m.totalGames > 0);
    const threeSetInDay = dayMatches.filter((m) => (m.setsPlayed ?? 0) >= 3).length;

    const distances = dayMatches
      .map(readOptionalDistanceKm)
      .filter((d): d is number => d !== null);
    const dayDist = distances.length === dayMatches.length ? round1(distances.reduce((a, b) => a + b, 0)) : null;

    if (sumMins !== null) totalMinutes7d += sumMins;
    totalSets7d += sumSets;
    if (hasGames) totalGames7d += sumGames;
    threeSetMatches7d += threeSetInDay;
    if (dayDist !== null) {
      distanceSum7d += dayDist;
      matchDaysWithDistance++;
    }

    const durationHours = sumMins !== null ? round1(sumMins / 60) : null;
    const durationLabel = durationHours !== null ? `${durationHours.toFixed(1)}h` : 'Duración N/D';
    const secondaryLabel =
      dayDist !== null
        ? `${dayDist.toFixed(1)} km`
        : hasGames
        ? `${sumGames} games`
        : 'KM: N/D';

    const intensity: 'normal' | 'moderate' | 'heavy' =
      sumSets >= 3 || (sumMins !== null && sumMins >= 150)
        ? 'heavy'
        : (sumMins !== null && sumMins >= 105) || sumGames >= 22
        ? 'moderate'
        : 'normal';

    const stressDelta =
      (sumMins !== null ? (sumMins / 180) * 32 : sumSets * 10) + (sumSets >= 3 ? 10 : 0);
    runningLoad = Math.max(12, Math.min(98, Math.round(runningLoad + stressDelta)));

    timelineDays.push({
      dayIndex: i + 1,
      dayLabel: `Día ${i + 1}`,
      date: dateStr,
      isRest: false,
      matchesCount: dayMatches.length,
      opponentShort: getOpponentSurname(primary.opponentName),
      opponentName: primary.opponentName,
      durationMinutes: sumMins,
      durationHours,
      durationLabel,
      distanceKm: dayDist,
      gamesPlayed: hasGames ? sumGames : null,
      secondaryLabel,
      setsPlayed: sumSets,
      intensity,
      cumulativeLoad: runningLoad,
      tournamentName: primary.tournamentName,
    });
  }

  const hours7d = round1(totalMinutes7d / 60);
  const offCourtRestHours = Math.max(0, Math.round(168 - hours7d));
  const hasRealDistanceKm = matchDaysTotal > 0 && matchDaysWithDistance === matchDaysTotal;
  const totalDistanceKm7d = hasRealDistanceKm ? round1(distanceSum7d) : null;

  const totalSummaryLabel =
    totalDistanceKm7d !== null
      ? `Total 7d: ${totalDistanceKm7d.toFixed(1)} km · ${hours7d.toFixed(1)}h · ${totalSets7d} sets`
      : totalGames7d > 0
      ? `Total 7d: ${totalGames7d} games · ${hours7d.toFixed(1)}h · ${totalSets7d} sets`
      : `Total 7d: ${hours7d.toFixed(1)}h · ${totalSets7d} sets`;

  // Real cohort comparison for Set Decay (transparent because per-set tracking is not in seedData)
  const twoSetMatches = matches.filter((m) => m.setsPlayed === 2);
  const threeSetMatches = matches.filter((m) => (m.setsPlayed ?? 0) >= 3);

  const baseline = computeCohortStats('Set 1 · Base (2 sets)', twoSetMatches, null, 1);
  const overall = computeCohortStats('Set 2 · Promedio global', matches, baseline.acesPerSet, 1);
  const threeSet = computeCohortStats(
    'Set 3 · Partidos 3+ sets',
    threeSetMatches,
    baseline.acesPerSet,
    3
  );

  // Coherent dynamic alert strictly backed by real dataset numbers
  let alert: PhysicalTelemetryReport['alert'];
  if (threeSetMatches7d >= 2) {
    alert = {
      text: `Alerta de carga: ${threeSetMatches7d} partidos a 3+ sets en 7 días (${hours7d.toFixed(1)}h en cancha).`,
      tone: 'danger',
    };
  } else if (fatigueScore >= 70) {
    alert = {
      text: `Carga crítica reciente: ${hours7d.toFixed(1)}h y ${totalSets7d} sets en 7 días. Monitorear desgaste.`,
      tone: 'danger',
    };
  } else if (threeSet.sufficient && (threeSet.deltaVsBasePct ?? 0) <= -10) {
    alert = {
      text: `En partidos a 3+ sets su producción de aces/set cae ${threeSet.deltaVsBasePct}% vs partidos a 2 sets.`,
      tone: 'warn',
    };
  } else if (fatigueScore >= 40) {
    alert = {
      text: `Carga media: ${hours7d.toFixed(1)}h en cancha y ${totalSets7d} sets en los últimos 7 días.`,
      tone: 'warn',
    };
  } else {
    alert = {
      text: 'Fresco: baja carga reciente, sin señales de fatiga.',
      tone: 'ok',
    };
  }

  return {
    fatigueScore,
    tier,
    tierLabel,
    statusPillText,
    hours14d,
    hours7d,
    offCourtRestHours,
    totalSets7d,
    totalGames7d,
    totalDistanceKm7d,
    hasRealDistanceKm,
    totalSummaryLabel,
    threeSetMatches7d,
    tourShift,
    timelineDays,
    setDecay: {
      baseline,
      overall,
      threeSet,
      hasTrueSetLevelStats: false,
      transparencyNote: 'Comparativa real 2 vs 3+ sets (telemetría set a set N/D).',
    },
    alert,
  };
}

/** Computes real per-surface averages for the active metric from the player's actual matches. */
export function computeSurfaceBreakdown(
  matches: PlayerMatchPerspective[],
  metricDef: MetricDefinition
): SurfaceMetricBreakdownItem[] {
  const specs: Array<{ surface: Extract<BaseSurface, 'Hard' | 'Clay' | 'Grass'>; color: string }> = [
    { surface: 'Hard', color: '#008BFF' },
    { surface: 'Clay', color: '#FF8A00' },
    { surface: 'Grass', color: '#00F5B8' },
  ];

  return specs.map(({ surface, color }) => {
    const vals = matches
      .filter((m) => m.baseSurface === surface)
      .map((m) => extractMatchMetricValue(m, metricDef.key))
      .filter((v): v is number => v !== null && Number.isFinite(v));
    return {
      surface,
      color,
      avg: vals.length > 0 ? round1(vals.reduce((a, b) => a + b, 0) / vals.length) : null,
      count: vals.length,
    };
  });
}
