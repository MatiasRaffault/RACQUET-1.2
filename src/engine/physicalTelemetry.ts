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

export type TelemetryMatchScope = 'ALL' | 'OFFICIAL' | 'EXHIBITION';

export interface TimelineDaySlot {
  dayIndex: number; // 1..7 (oldest -> newest)
  dayLabel: string; // "Día 1" .. "Día 7"
  date: string; // YYYY-MM-DD
  isToday: boolean;
  isRest: boolean;
  matchesCount: number;
  hasExhibition: boolean;
  isExhibitionOnly: boolean;
  opponentShort: string | null;
  opponentName: string | null;
  scoreSummary: string | null;
  durationMinutes: number | null;
  durationHours: number | null;
  durationLabel: string; // "2.7h" or "Duración N/D" or "24h sin partido"
  distanceKm: number | null;
  gamesPlayed: number | null;
  secondaryLabel: string; // "{km} km" | "{games} games" | "KM: N/D" | "24h sin partido"
  setsPlayed: number;
  intensity: 'rest' | 'normal' | 'moderate' | 'heavy';
  cumulativeLoad: number; // 0..100 for SVG curve (strictly 0 when no recent load)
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
  matchScope: TelemetryMatchScope;
  referenceDate: string; // YYYY-MM-DD (actual current calendar date)
  windowRangeLabel: string; // e.g. "20 dic – 26 dic 2026"
  fatigueScore: number;
  tier: 'critical' | 'medium' | 'fresh';
  tierLabel: 'Carga Crítica' | 'Carga Media' | 'Sin carga (7d)' | 'Fresco';
  statusPillText: string;
  matches7d: number;
  matches14d: number;
  exhibitionMatches7d: number;
  exhibitionMatches14d: number;
  hours14d: number;
  hours7d: number;
  hasDuration7d: boolean;
  hasDuration14d: boolean;
  hours14dLabel: string;
  offCourtRestHours: number;
  offCourtRestLabel: string;
  totalSets7d: number;
  totalGames7d: number;
  totalDistanceKm7d: number | null;
  hasRealDistanceKm: boolean;
  totalSummaryLabel: string;
  threeSetMatches7d: number;
  lastMatchDate: string | null; // latest official or exhibition match <= referenceDate
  lastMatchIsExhibition: boolean;
  daysSinceLastMatch: number | null;
  tourShift: {
    hasShift: boolean;
    fromCountry: string | null;
    toCountry: string | null;
    badgeText: string | null;
    detailLabel: string;
  };
  timelineDays: TimelineDaySlot[];
  setDecay: {
    baseline: SetDecayCohort; // 2-set matches (official only)
    overall: SetDecayCohort; // all official matches
    threeSet: SetDecayCohort; // 3+ set official matches (requires n >= 3)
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

const SHORT_MONTHS_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

function getOpponentSurname(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  const surname = parts[parts.length - 1] ?? fullName;
  return surname.length > 10 ? `${surname.slice(0, 9)}…` : surname;
}

function formatUtcDate(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

function formatLocalCalendarDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatReadableDateEs(isoDate: string, includeYear = true): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const mon = SHORT_MONTHS_ES[Math.max(0, Math.min(11, (m || 1) - 1))];
  return includeYear ? `${d} ${mon} ${y}` : `${d} ${mon}`;
}

function parseUtcDayStart(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y || 2026, (m || 1) - 1, d || 1);
}

function resolveReferenceDateStr(referenceDate?: Date | string): string {
  if (typeof referenceDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(referenceDate)) {
    return referenceDate;
  }
  const d = referenceDate instanceof Date ? referenceDate : new Date();
  return formatLocalCalendarDate(d);
}

function round1(val: number): number {
  return Number(val.toFixed(1));
}

function isExhibitionMatch(m: PlayerMatchPerspective): boolean {
  return Boolean(m.isExhibition || m.tournamentLevel === 'E');
}

function hasValidDuration(m: PlayerMatchPerspective): boolean {
  return typeof m.durationMinutes === 'number' && m.durationMinutes > 0 && m.durationMinutes < 660;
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
 * Anchored ALWAYS to the real current calendar date (referenceDate, default: today via new Date()).
 * - Includes BOTH official tour matches and verified exhibition matches in physical load / 7-day timeline / 14-day travel.
 * - Keeps Set Decay strictly on official tour matches (never polluted by exhibition formats).
 * - Never shifts stale past matches (e.g. April) into the last-7-days window.
 * - Never includes future-dated matches (> referenceDate).
 * - Never simulates/invents km, durations, load floors, travel shifts, or set-by-set percentages.
 */
export function computePhysicalTelemetry(
  row: ComputedPlayerRow,
  referenceDate?: Date | string,
  matchScope: TelemetryMatchScope = 'ALL'
): PhysicalTelemetryReport {
  const refDateStr = resolveReferenceDateStr(referenceDate);
  const refDayStart = parseUtcDayStart(refDateStr);
  const day1Start = refDayStart - 6 * DAY_MS;
  const ms14dStart = refDayStart - 13 * DAY_MS;

  // Strictly exclude any match dated in the future relative to referenceDate
  const pastOfficialMatches = [...row.allMatches]
    .filter((m) => parseUtcDayStart(m.date) <= refDayStart)
    .sort((a, b) => parseUtcDayStart(b.date) - parseUtcDayStart(a.date));

  const pastExhibitionMatches = [...(row.exhibitionMatches ?? [])]
    .filter((m) => parseUtcDayStart(m.date) <= refDayStart)
    .sort((a, b) => parseUtcDayStart(b.date) - parseUtcDayStart(a.date));

  // Physical workload stream filtered strictly by selected scope (ALL / OFFICIAL / EXHIBITION)
  const pastPhysicalMatches = (
    matchScope === 'OFFICIAL'
      ? pastOfficialMatches
      : matchScope === 'EXHIBITION'
      ? pastExhibitionMatches
      : [...pastOfficialMatches, ...pastExhibitionMatches]
  ).sort((a, b) => {
    const dayDiff = parseUtcDayStart(b.date) - parseUtcDayStart(a.date);
    if (dayDiff !== 0) return dayDiff;
    return (b.timestamp ?? 0) - (a.timestamp ?? 0);
  });

  const lastMatch = pastPhysicalMatches.length > 0 ? pastPhysicalMatches[0] : null;
  const lastMatchDate = lastMatch ? lastMatch.date : null;
  const lastMatchIsExhibition = lastMatch ? isExhibitionMatch(lastMatch) : false;
  const daysSinceLastMatch =
    lastMatchDate !== null
      ? Math.max(0, Math.round((refDayStart - parseUtcDayStart(lastMatchDate)) / DAY_MS))
      : null;

  // Real 14-day window strictly relative to referenceDate ([ref - 13d .. ref])
  const recent14 = pastPhysicalMatches.filter((m) => {
    const dTs = parseUtcDayStart(m.date);
    return dTs >= ms14dStart && dTs <= refDayStart;
  });

  // Real 7-day window strictly relative to referenceDate ([ref - 6d .. ref])
  const recent7 = recent14.filter((m) => parseUtcDayStart(m.date) >= day1Start);

  // Real 48h window ([ref - 1d .. ref])
  const recent48h = recent7.filter((m) => parseUtcDayStart(m.date) >= refDayStart - DAY_MS);

  const exhibitionMatches7d = recent7.filter(isExhibitionMatch).length;
  const exhibitionMatches14d = recent14.filter(isExhibitionMatch).length;

  const sumValidDurationMins = (list: PlayerMatchPerspective[]): number =>
    list.reduce((acc, m) => (hasValidDuration(m) ? acc + (m.durationMinutes as number) : acc), 0);

  const timed14dCount = recent14.filter(hasValidDuration).length;
  const timed7dCount = recent7.filter(hasValidDuration).length;
  const hasDuration14d = timed14dCount > 0;
  const hasDuration7d = timed7dCount > 0;

  const mins14d = sumValidDurationMins(recent14);
  const mins7d = sumValidDurationMins(recent7);
  const mins48h = sumValidDurationMins(recent48h);
  const longest14d = recent14.reduce((mx, m) => {
    const d = m.durationMinutes;
    return typeof d === 'number' && d > 0 && d < 660 && d > mx ? d : mx;
  }, 0);

  const hours14d = round1(mins14d / 60);
  const sets7dForLoad = recent7.reduce((sum, m) => sum + (m.setsPlayed ?? 0), 0);
  const tiebreaks7dForLoad = recent7.reduce((sum, m) => sum + (m.tiebreaksPlayed ?? 0), 0);

  // Untimed match workload (e.g. verified exhibitions whose official duration wasn't published)
  // Derived strictly from real sets/games played — never fabricated minutes
  const untimed7d = recent7.filter((m) => !hasValidDuration(m));
  const untimed48h = recent48h.filter((m) => !hasValidDuration(m));
  const untimedOlder14 = recent14.filter(
    (m) => parseUtcDayStart(m.date) < day1Start && !hasValidDuration(m)
  );

  // Compute fatigueScore strictly from real recent matches relative to TODAY (0% when no activity in 14d)
  let fatigueScore = 0;
  if (recent14.length > 0) {
    const olderMins = Math.max(0, mins14d - mins7d);
    const loadFromMins =
      (mins7d / 540) * 55 + (mins48h / 240) * 30 + (olderMins / 600) * 14;

    const untimed7dSets = untimed7d.reduce((s, m) => s + (m.setsPlayed ?? 0), 0);
    const untimed7dThreeSet = untimed7d.filter((m) => (m.setsPlayed ?? 0) >= 3).length;
    const untimed48hSets = untimed48h.reduce((s, m) => s + (m.setsPlayed ?? 0), 0);
    const untimedOlderSets = untimedOlder14.reduce((s, m) => s + (m.setsPlayed ?? 0), 0);

    const loadFromUntimed =
      untimed7dSets * 7.5 +
      untimed48hSets * 3.5 +
      untimed7dThreeSet * 8 +
      untimedOlderSets * 3.2;

    const loadFromIntensity =
      (timed7dCount > 0 ? sets7dForLoad * 1.6 : 0) +
      tiebreaks7dForLoad * 4.5 +
      (longest14d >= 180 && recent7.length > 0 ? 12 : 0);

    fatigueScore = Math.max(
      0,
      Math.min(100, Math.round(loadFromMins + loadFromUntimed + loadFromIntensity))
    );
  }

  const tier: 'critical' | 'medium' | 'fresh' =
    fatigueScore >= 70 ? 'critical' : fatigueScore >= 40 ? 'medium' : 'fresh';
  const tierLabel: PhysicalTelemetryReport['tierLabel'] =
    tier === 'critical'
      ? 'Carga Crítica'
      : tier === 'medium'
      ? 'Carga Media'
      : recent7.length === 0 && fatigueScore === 0
      ? 'Sin carga (7d)'
      : 'Fresco';
  const statusPillText =
    tier === 'critical'
      ? `Desgaste Alto · ${fatigueScore}%`
      : tier === 'medium'
      ? `Carga Media · ${fatigueScore}%`
      : recent7.length === 0 && fatigueScore === 0
      ? 'Sin actividad 7d · 0%'
      : `Fresco · ${fatigueScore}%`;

  // Real 14-day tournament/country shift detection strictly inside [ref - 13d .. ref]
  const recent14Chrono = [...recent14].sort(
    (a, b) => parseUtcDayStart(a.date) - parseUtcDayStart(b.date)
  );
  const countrySequence: string[] = [];
  for (const m of recent14Chrono) {
    const info = TOURNAMENT_COUNTRY_MAP.get(m.tournamentId);
    const code = m.countryCode ?? info?.countryCode ?? null;
    if (code && countrySequence[countrySequence.length - 1] !== code) {
      countrySequence.push(code);
    }
  }
  const hasShift = countrySequence.length >= 2;
  const fromCountry = hasShift ? countrySequence[0] : null;
  const toCountry = hasShift ? countrySequence[countrySequence.length - 1] : null;
  const latestCountry14d =
    countrySequence.length > 0 ? countrySequence[countrySequence.length - 1] : null;

  const tourShift = {
    hasShift,
    fromCountry,
    toCountry,
    badgeText: hasShift && fromCountry && toCountry ? `Viaje: ${fromCountry} → ${toCountry}` : null,
    detailLabel:
      hasShift && fromCountry && toCountry
        ? `${fromCountry} → ${toCountry} (14d)`
        : latestCountry14d
        ? `Misma sede (${latestCountry14d})`
        : 'Sin viajes (14d)',
  };

  // Exact 7-Day Chronological Window ending TODAY (Día 1 = ref-6d .. Día 7 = ref)
  const matchesByDate = new Map<string, PlayerMatchPerspective[]>();
  for (const m of recent7) {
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

  // Baseline carryover ONLY from real matches (official or exhibition) played 8..13 days before referenceDate (0 if none!)
  const older14Matches = recent14.filter((m) => parseUtcDayStart(m.date) < day1Start);
  const older14Mins = sumValidDurationMins(older14Matches);
  const older14UntimedSets = older14Matches
    .filter((m) => !hasValidDuration(m))
    .reduce((sum, m) => sum + (m.setsPlayed ?? 0), 0);
  let runningLoad =
    older14Mins > 0 || older14UntimedSets > 0
      ? Math.min(35, Math.round((older14Mins / 300) * 28 + older14UntimedSets * 6))
      : 0;

  for (let i = 0; i < 7; i++) {
    const dayTs = day1Start + i * DAY_MS;
    const dateStr = formatUtcDate(dayTs);
    const dayMatches = matchesByDate.get(dateStr) ?? [];
    const isToday = i === 6;

    if (dayMatches.length === 0) {
      // Strictly decay toward 0 (NO artificial minimum floor!)
      runningLoad = runningLoad <= 2 ? 0 : Math.floor(runningLoad * 0.72);
      timelineDays.push({
        dayIndex: i + 1,
        dayLabel: `Día ${i + 1}`,
        date: dateStr,
        isToday,
        isRest: true,
        matchesCount: 0,
        hasExhibition: false,
        isExhibitionOnly: false,
        opponentShort: null,
        opponentName: null,
        scoreSummary: null,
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
    const hasExhibition = dayMatches.some(isExhibitionMatch);
    const isExhibitionOnly = dayMatches.every(isExhibitionMatch);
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
    const dayDist =
      distances.length === dayMatches.length
        ? round1(distances.reduce((a, b) => a + b, 0))
        : null;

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
      (sumMins !== null
        ? (sumMins / 180) * 32
        : sumSets * 10 + (hasGames ? Math.round(sumGames * 0.25) : 0)) +
      (sumSets >= 3 ? 10 : 0);
    runningLoad = Math.max(10, Math.min(98, Math.round(runningLoad + stressDelta)));

    timelineDays.push({
      dayIndex: i + 1,
      dayLabel: `Día ${i + 1}`,
      date: dateStr,
      isToday,
      isRest: false,
      matchesCount: dayMatches.length,
      hasExhibition,
      isExhibitionOnly,
      opponentShort: getOpponentSurname(primary.opponentName),
      opponentName: primary.opponentName,
      scoreSummary: primary.score || null,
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
  const hours14dLabel =
    recent14.length === 0
      ? '0.0h'
      : hasDuration14d
      ? `${hours14d.toFixed(1)}h${timed14dCount < recent14.length ? '*' : ''}`
      : 'Duración N/D';
  const offCourtRestLabel =
    recent7.length === 0
      ? '168h'
      : hasDuration7d
      ? `${offCourtRestHours}h${timed7dCount < recent7.length ? '*' : ''}`
      : 'N/D (sin dur.)';

  const hasRealDistanceKm = matchDaysTotal > 0 && matchDaysWithDistance === matchDaysTotal;
  const totalDistanceKm7d = hasRealDistanceKm ? round1(distanceSum7d) : null;

  const duration7dSegment = hasDuration7d
    ? `${hours7d.toFixed(1)}h${timed7dCount < recent7.length ? '*' : ''}`
    : 'Duración N/D';
  const exhSuffix =
    exhibitionMatches7d > 0 ? ` (${exhibitionMatches7d} exh.)` : '';

  const totalSummaryLabel =
    recent7.length === 0
      ? 'Total 7d: 0 partidos · 0.0h · 0 sets'
      : totalDistanceKm7d !== null
      ? `Total 7d: ${totalDistanceKm7d.toFixed(1)} km · ${duration7dSegment} · ${totalSets7d} sets${exhSuffix}`
      : totalGames7d > 0
      ? `Total 7d: ${totalGames7d} games · ${duration7dSegment} · ${totalSets7d} sets${exhSuffix}`
      : `Total 7d: ${duration7dSegment} · ${totalSets7d} sets${exhSuffix}`;

  // Real cohort comparison for Set Decay strictly from OFFICIAL pastOfficialMatches (<= referenceDate)
  const twoSetMatches = pastOfficialMatches.filter((m) => m.setsPlayed === 2);
  const threeSetMatches = pastOfficialMatches.filter((m) => (m.setsPlayed ?? 0) >= 3);

  const baseline = computeCohortStats('Set 1 · Base (2 sets)', twoSetMatches, null, 1);
  const overall = computeCohortStats(
    'Set 2 · Promedio global',
    pastOfficialMatches,
    baseline.acesPerSet,
    1
  );
  const threeSet = computeCohortStats(
    'Set 3 · Partidos 3+ sets',
    threeSetMatches,
    baseline.acesPerSet,
    3
  );

  // Coherent dynamic alert strictly backed by real current-window data for the selected scope
  const empty7dPrefix =
    matchScope === 'OFFICIAL'
      ? 'Sin partidos oficiales en los últimos 7 días'
      : matchScope === 'EXHIBITION'
      ? 'Sin partidos de exhibición en los últimos 7 días'
      : 'Sin partidos oficiales ni de exhibición en los últimos 7 días';

  let alert: PhysicalTelemetryReport['alert'];
  if (recent7.length === 0) {
    if (recent14.length > 0) {
      const recent14Detail = hasDuration14d
        ? `${hours14d.toFixed(1)}h jugadas`
        : `${recent14.length} ${recent14.length === 1 ? 'partido' : 'partidos'}${
            exhibitionMatches14d > 0 ? ' de exhibición' : ''
          }`;
      alert = {
        text: `${
          matchScope === 'OFFICIAL'
            ? 'Sin partidos oficiales en los últimos 7 días'
            : matchScope === 'EXHIBITION'
            ? 'Sin exhibiciones en los últimos 7 días'
            : 'Sin partidos en los últimos 7 días'
        } (${recent14Detail} entre hace 8 y 14 días). Sin carga activa reciente.`,
        tone: 'ok',
      };
    } else if (lastMatchDate !== null && daysSinceLastMatch !== null) {
      alert = {
        text: `${empty7dPrefix} (último registro: ${formatReadableDateEs(
          lastMatchDate,
          true
        )}${lastMatchIsExhibition ? ' · Exh.' : ''} · hace ${daysSinceLastMatch}d).`,
        tone: 'ok',
      };
    } else {
      alert = {
        text:
          matchScope === 'EXHIBITION'
            ? 'Sin partidos de exhibición registrados hasta la fecha actual. Sin señales de fatiga.'
            : 'Sin partidos registrados hasta la fecha actual. Sin señales de fatiga.',
        tone: 'ok',
      };
    }
  } else if (threeSetMatches7d >= 2) {
    const durDesc = hasDuration7d ? `${hours7d.toFixed(1)}h en cancha` : `${totalSets7d} sets`;
    alert = {
      text: `Alerta de carga: ${threeSetMatches7d} partidos a 3+ sets en 7 días (${durDesc}${exhSuffix}).`,
      tone: 'danger',
    };
  } else if (fatigueScore >= 70) {
    const durDesc = hasDuration7d ? `${hours7d.toFixed(1)}h y ` : '';
    alert = {
      text: `Carga crítica reciente: ${durDesc}${totalSets7d} sets en 7 días${exhSuffix}. Monitorear desgaste.`,
      tone: 'danger',
    };
  } else if (fatigueScore >= 40) {
    const durDesc = hasDuration7d ? `${hours7d.toFixed(1)}h en cancha y ` : '';
    alert = {
      text: `Carga media reciente: ${durDesc}${totalSets7d} sets en ${recent7.length} ${
        recent7.length === 1 ? 'partido' : 'partidos'
      } en los últimos 7 días${exhSuffix}.`,
      tone: 'warn',
    };
  } else {
    alert = {
      text:
        exhibitionMatches7d > 0
          ? `Fresco: baja carga reciente (${recent7.length} ${
              recent7.length === 1 ? 'partido' : 'partidos'
            } en 7d${exhSuffix}), sin señales de fatiga.`
          : 'Fresco: baja carga reciente, sin señales de fatiga.',
      tone: 'ok',
    };
  }

  const windowRangeLabel = `${formatReadableDateEs(
    timelineDays[0].date,
    false
  )} – ${formatReadableDateEs(timelineDays[6].date, true)}`;

  return {
    matchScope,
    referenceDate: refDateStr,
    windowRangeLabel,
    fatigueScore,
    tier,
    tierLabel,
    statusPillText,
    matches7d: recent7.length,
    matches14d: recent14.length,
    exhibitionMatches7d,
    exhibitionMatches14d,
    hours14d,
    hours7d,
    hasDuration7d,
    hasDuration14d,
    hours14dLabel,
    offCourtRestHours,
    offCourtRestLabel,
    totalSets7d,
    totalGames7d,
    totalDistanceKm7d,
    hasRealDistanceKm,
    totalSummaryLabel,
    threeSetMatches7d,
    lastMatchDate,
    lastMatchIsExhibition,
    daysSinceLastMatch,
    tourShift,
    timelineDays,
    setDecay: {
      baseline,
      overall,
      threeSet,
      hasTrueSetLevelStats: false,
      transparencyNote: 'Comparativa oficial 2 vs 3+ sets (excluye exhibiciones; set a set N/D).',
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
