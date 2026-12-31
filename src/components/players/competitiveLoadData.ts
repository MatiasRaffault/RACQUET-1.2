import type { PlayerMatchPerspective, PlayerRecord, RapidTour } from '../../types/rapid';

export type LoadWindowKey = '14D' | '30D';
export type LoadFormatFilter = 'MIXTO' | 'BO3' | 'BO5';
export type IccLevel = 'BAJA' | 'MEDIA' | 'ALTA' | 'CRÍTICA';
export type RankingStratum = 'Top 10' | 'Top 11-20' | 'Top 21-50' | 'Tour';
export type LoadDiffTone = 'low' | 'avg' | 'high';
export type SurfaceType = 'clay' | 'hard' | 'grass' | 'indoor';

/** ICC v2 calibrated physiological constants (Banister impulse-response adaptation). */
export const ICC_V2_VERSION = '2.0' as const;
export const SURFACE_FACTOR: Record<SurfaceType, number> = {
  clay: 1.12,
  hard: 1.0,
  grass: 0.92,
  indoor: 0.92,
};
export const DECAY_TAU_DAYS = 5.5; // ~3.8d biological half-life
export const ELITE_LOAD_CEILING = 9.5; // accumulated eq. hours mapped to ICC 100
export const RECOVERY_RATE_EQ_PER_HOUR = 0.045; // eq. hours recovered per off-court hour

export interface MatchLoadInput {
  dateISO: string;
  durationHours: number;
  games: number;
  sets: number;
  tiebreaks: number;
  surface: SurfaceType;
  isBo5?: boolean;
  isExhibition?: boolean;
  restHoursBefore?: number | null;
}

export interface IccV2Result {
  icc: number;
  level: IccLevel;
  accumulatedLoad: number;
  congestionFactor: number;
  avgRest7d: number | null;
}

export interface LoadFormatCounts {
  mixto: number;
  bo3: number;
  bo5: number;
}

export interface LoadFormatBreakdown {
  bo3Count: number;
  bo5Count: number;
  bo3Hours: number;
  bo5Hours: number;
  bo3EqHours: number;
  bo5EqHours: number;
  bo3Games: number;
  bo5Games: number;
  bo3Pct: number;
  bo5Pct: number;
  hasTransition: boolean;
  /** Latest format switch direction inside the active window, if any. */
  lastTransitionLabel: 'BO3 → BO5' | 'BO5 → BO3' | null;
}

export interface LoadWindowMatchSummary {
  matchId: string;
  date: string;
  timestamp: number;
  tournamentName: string;
  round: string;
  surface: string;
  surfaceType?: SurfaceType;
  surfaceFactor?: number;
  opponentName: string;
  score: string;
  won: boolean;
  isRetirement: boolean;
  isExhibition?: boolean;
  durationMinutes: number;
  setsPlayed: number;
  gamesPlayed: number;
  tiebreaksPlayed: number;
  bestOf?: 3 | 5;
  /** Equivalent load hours P_i from ICC v2 Equation 1. */
  equivalentHours?: number;
  /** Decay weight exp(-d_i / 5.5) at evaluation timestamp. */
  decayWeight?: number;
  /** Decayed contribution P_i * exp(-d_i / 5.5) inside C_acum. */
  decayedEqHours?: number;
  /** Days elapsed since match relative to the evaluation reference timestamp. */
  daysAgo?: number;
  /** Hours of real off-court rest since the end of the previous match in the window (null for oldest match in window). */
  restHoursBefore: number | null;
}

export interface CompetitiveLoadRawMetrics {
  matchesCount: number;
  courtHours: number;
  /** Total raw equivalent hours sum(P_i) without decay. */
  totalEqHours?: number;
  /** Accumulated load C_acum = sum(P_i * exp(-d_i / 5.5)). */
  accumulatedLoad?: number;
  /** Bounded congestion multiplier F_cong in [1.00, 1.35]. */
  congestionFactor?: number;
  /** Effective load C_acum * F_cong. */
  effectiveLoad?: number;
  /** Average rest hours across intervals within the last 7 days (null when none). */
  avgRest7d?: number | null;
  /** Total hours inside the active window (336h for 14D, 720h for 30D). */
  windowTotalHours: number;
  /** Real hours NOT playing a match inside the active window (windowTotalHours - courtHours). */
  offCourtHours: number;
  setsPlayed: number;
  gamesPlayed: number;
  tiebreaksPlayed: number;
  /** Real mean off-court hours between consecutive matches in window (prev end -> next start), or 72 healthy fallback when < 2 matches. */
  avgRestHours: number;
  /** True only when at least 2 matches exist in the window to measure rest intervals. */
  hasRestSample: boolean;
  windowMatches: LoadWindowMatchSummary[];
  /** Counts of matches inside the unfiltered window (always stable across MIXTO / BO3 / BO5). */
  formatCounts?: LoadFormatCounts;
  /** Breakdown of BO3 vs BO5 load inside the returned windowMatches. */
  formatBreakdown?: LoadFormatBreakdown;
}

export interface CompetitiveLoadBaseline {
  icc: number;
  accumulatedLoad?: number;
  congestionFactor?: number;
  setsPlayed: number;
  gamesPlayed: number;
  tiebreaksPlayed: number;
  avgRestHours: number;
  courtHours: number;
  matchesCount: number;
  samplePlayers: number;
  stratum: RankingStratum;
  usedTourFallback: boolean;
}

export interface CompetitiveLoadData extends CompetitiveLoadRawMetrics {
  modelVersion?: '2.0';
  windowKey: LoadWindowKey;
  formatFilter?: LoadFormatFilter;
  tour: RapidTour;
  playerRank: number;
  stratum: RankingStratum;
  icc: number;
  iccLevel: IccLevel;
  diffPct: number;
  diffLabel: string;
  diffTone: LoadDiffTone;
  comparisonLabel: string;
  baseline: CompetitiveLoadBaseline;
  /** Real-time completed hours elapsed since the end of the player's latest finished match (official or exhibition). */
  hoursSinceLastMatch?: number | null;
  /** Real-time total minutes elapsed since the end of the latest finished match. */
  lastMatchElapsedMinutes?: number | null;
  /** Human-readable elapsed label (e.g. "18h 48m" or "32d 22h"). */
  lastMatchElapsedLabel?: string | null;
  /** Compact description of the latest finished match used for live rest tracking. */
  lastMatchShortLabel?: string | null;
  /** ISO UTC end timestamp of the latest finished match. */
  lastMatchEndedAtIso?: string | null;
  /** Numeric end timestamp (ms) of the latest finished match. */
  lastMatchEndTimestamp?: number | null;
  /** Duration in minutes used to determine match end time. */
  lastMatchDurationMinutes?: number | null;
  /** Whether the latest finished match was an exhibition. */
  lastMatchIsExhibition?: boolean;
  positions: {
    sets: number;
    games: number;
    tiebreaks: number;
    rest: number;
  };
}

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

const ZERO_BASELINE: Omit<CompetitiveLoadBaseline, 'stratum' | 'usedTourFallback'> = {
  icc: 0,
  accumulatedLoad: 0,
  congestionFactor: 1.0,
  setsPlayed: 0,
  gamesPlayed: 0,
  tiebreaksPlayed: 0,
  avgRestHours: 0,
  courtHours: 0,
  matchesCount: 0,
  samplePlayers: 0,
};

const round1 = (val: number): number => Math.round(val * 10) / 10;
const round2 = (val: number): number => Math.round(val * 100) / 100;

/** Normalizes any tournament surface label into one of the 4 ICC v2 ergonomic categories. */
export function normalizeSurfaceType(surface: string | undefined, indoor?: boolean): SurfaceType {
  const s = (surface ?? '').toLowerCase();
  if (s.includes('clay') || s.includes('polvo') || s.includes('tierra') || s.includes('arcilla')) {
    return 'clay';
  }
  if (s.includes('grass') || s.includes('césped') || s.includes('cesped') || s.includes('hierba')) {
    return 'grass';
  }
  if (indoor || s.includes('indoor') || s.includes('carpet') || s.includes('moqueta')) {
    return 'indoor';
  }
  return 'hard';
}

/** Assigns a player's ranking stratum for baseline peer comparison. */
export function getRankingStratum(rank: number): RankingStratum {
  if (Number.isFinite(rank) && rank >= 1 && rank <= 10) return 'Top 10';
  if (Number.isFinite(rank) && rank >= 11 && rank <= 20) return 'Top 11-20';
  if (Number.isFinite(rank) && rank >= 21 && rank <= 50) return 'Top 21-50';
  return 'Tour';
}

/** Parses real set scores like "7-6(5) 4-6 6-7(3)" and counts tiebreaks (7-6 or 6-7). */
export function countTiebreaksFromMatch(
  match: Pick<PlayerMatchPerspective, 'score' | 'tiebreaksPlayed'>
): number {
  const score = (match.score ?? '').trim();
  if (score.length > 0) {
    const scoreTokens = score.match(/\b(?:7-6|6-7)(?:\(\d+\))?/g);
    if (scoreTokens && scoreTokens.length > 0) {
      return scoreTokens.length;
    }
    if (/\b\d+-\d+\b/.test(score)) {
      return Math.max(0, match.tiebreaksPlayed ?? 0);
    }
  }
  return Math.max(0, match.tiebreaksPlayed ?? 0);
}

/** Parses fallback sets count from a tennis score string when setsPlayed is null. */
function parseSetsCount(score: string | undefined): number | null {
  if (!score) return null;
  const sets = score.match(/\b\d+-\d+(?:\(\d+\))?/g);
  return sets && sets.length > 0 ? sets.length : null;
}

/** Parses fallback total games from a tennis score string when totalGames is null. */
function parseGamesCount(score: string | undefined): number | null {
  if (!score) return null;
  const sets = score.match(/\b(\d+)-(\d+)(?:\(\d+\))?/g);
  if (!sets || sets.length === 0) return null;
  let total = 0;
  for (const token of sets) {
    const m = token.match(/^(\d+)-(\d+)/);
    if (m) total += Number(m[1]) + Number(m[2]);
  }
  return total > 0 ? total : null;
}

/** ICC v2 Equation 1: Converts a match into Equivalent Load Hours (P_i). */
export function computeMatchEquivalentHours(m: MatchLoadInput): number {
  const baseHours = m.durationHours > 0 ? m.durationHours : m.games * 0.075;
  const tbBonus = 0.25 * Math.max(0, m.tiebreaks);
  const densityBonus = 0.015 * Math.max(0, m.games - 18);
  const fSup = SURFACE_FACTOR[m.surface] ?? 1.0;
  return Number(((baseHours + tbBonus + densityBonus) * fSup).toFixed(2));
}

/** ICC v2 Section 3.1: Residual physiological load in a valley after R real off-court hours. */
export function computeValleyResidualLoad(prevPeakEqHours: number, restHours: number | null): number {
  if (restHours === null) return 0;
  return round2(Math.max(0, prevPeakEqHours - RECOVERY_RATE_EQ_PER_HOUR * Math.max(0, restHours)));
}

/** ICC v2 4-tier classification: 0-44 BAJA (#10B981), 45-69 MEDIA (#0EA5E9), 70-84 ALTA (#F97316), 85-100 CRÍTICA (#EF4444). */
export function getIccLevel(icc: number): IccLevel {
  if (icc >= 85) return 'CRÍTICA';
  if (icc >= 70) return 'ALTA';
  if (icc >= 45) return 'MEDIA';
  return 'BAJA';
}

/** ICC v2 Equations 1–4: Accumulates decayed equivalent hours and applies bounded congestion factor. */
export function computeICC_v2(matches: MatchLoadInput[], referenceDate = new Date()): IccV2Result {
  if (matches.length === 0) {
    return {
      icc: 0,
      level: 'BAJA',
      accumulatedLoad: 0,
      congestionFactor: 1.0,
      avgRest7d: null,
    };
  }

  let accumulatedLoad = 0;
  const recent7dRests: number[] = [];

  for (const m of matches) {
    const matchDate = new Date(m.dateISO);
    const daysAgo = Math.max(0, (referenceDate.getTime() - matchDate.getTime()) / DAY_MS);
    const eqHours = computeMatchEquivalentHours(m);
    accumulatedLoad += eqHours * Math.exp(-daysAgo / DECAY_TAU_DAYS);

    if (daysAgo <= 7 && typeof m.restHoursBefore === 'number' && Number.isFinite(m.restHoursBefore)) {
      recent7dRests.push(Math.max(0, m.restHoursBefore));
    }
  }

  const avgRest7d =
    recent7dRests.length > 0
      ? recent7dRests.reduce((a, b) => a + b, 0) / recent7dRests.length
      : null;

  const restForFactor = avgRest7d !== null ? avgRest7d : 48;
  const congestionFactor = Math.min(
    1.35,
    1 + 0.35 * Math.max(0, (48 - restForFactor) / 48)
  );
  const rawIcc = ((accumulatedLoad * congestionFactor) / ELITE_LOAD_CEILING) * 100;
  const icc = Math.min(100, Math.round(rawIcc));
  const level = getIccLevel(icc);

  return {
    icc,
    level,
    accumulatedLoad: Number(accumulatedLoad.toFixed(2)),
    congestionFactor: Number(congestionFactor.toFixed(2)),
    avgRest7d: avgRest7d !== null ? Math.round(avgRest7d) : null,
  };
}

/**
 * ICC v2 score calculator from either accumulatedLoad+congestionFactor or window summaries.
 * Backwards-compatible helper exported for tests and cards.
 */
export function computeIccScore(params: {
  accumulatedLoad?: number;
  congestionFactor?: number;
  matchesCount: number;
  gamesPlayed: number;
  tiebreaksPlayed: number;
  avgRestHours: number;
}): number {
  if (params.matchesCount === 0) return 0;
  if (
    typeof params.accumulatedLoad === 'number' &&
    typeof params.congestionFactor === 'number'
  ) {
    return Math.min(
      100,
      Math.round(((params.accumulatedLoad * params.congestionFactor) / ELITE_LOAD_CEILING) * 100)
    );
  }
  // Fallback when invoked with aggregate stats only: estimate equivalent hours and bounded F_cong
  const estEqHours =
    params.gamesPlayed * 0.075 +
    params.tiebreaksPlayed * 0.25 +
    0.015 * Math.max(0, params.gamesPlayed - 18 * params.matchesCount);
  const avgRest = Math.max(0, params.avgRestHours || 48);
  const fCong =
    params.matchesCount >= 2
      ? Math.min(1.35, 1 + 0.35 * Math.max(0, (48 - avgRest) / 48))
      : 1.0;
  return Math.min(100, Math.round(((estEqHours * fCong) / ELITE_LOAD_CEILING) * 100));
}

export function getLoadDiffTone(diffPct: number): LoadDiffTone {
  if (diffPct >= 10) return 'high';
  if (diffPct <= -10) return 'low';
  return 'avg';
}

export function getLoadDiffLabel(diffPct: number, tour: RapidTour): string {
  return `${diffPct > 0 ? `+${diffPct}` : diffPct}% vs ${tour}`;
}

export function getComparisonLabel(diffPct: number, tour: RapidTour): string {
  if (diffPct > 5) return `Sobre media ${tour}`;
  if (diffPct < -5) return `Bajo media ${tour}`;
  return `En media ${tour}`;
}

/** Exact mini-lollipop marker position (12–88%, 50 = equal to tour baseline). */
export const getLollipopPos = (value: number, baseline: number): number => {
  if (!baseline) return 50;
  const ratio = (value - baseline) / baseline;
  return Math.min(88, Math.max(12, Math.round(50 + ratio * 42)));
};

/** Returns whether a match passes the active BO3 / BO5 / MIXTO format filter. */
export function matchPassesFormatFilter(
  match: { bestOf?: 3 | 5 },
  formatFilter: LoadFormatFilter = 'MIXTO'
): boolean {
  if (formatFilter === 'BO5') return match.bestOf === 5;
  if (formatFilter === 'BO3') return match.bestOf !== 5;
  return true;
}

/** Computes a breakdown of BO3 vs BO5 workload and format transitions across chronological summaries. */
export function computeFormatBreakdown(
  summariesChrono: LoadWindowMatchSummary[]
): LoadFormatBreakdown {
  let bo3Count = 0;
  let bo5Count = 0;
  let bo3Minutes = 0;
  let bo5Minutes = 0;
  let bo3EqHours = 0;
  let bo5EqHours = 0;
  let bo3Games = 0;
  let bo5Games = 0;
  let lastTransitionLabel: LoadFormatBreakdown['lastTransitionLabel'] = null;

  for (let i = 0; i < summariesChrono.length; i++) {
    const m = summariesChrono[i];
    const eq = m.equivalentHours ?? m.durationMinutes / 60;
    if (m.bestOf === 5) {
      bo5Count++;
      bo5Minutes += m.durationMinutes;
      bo5EqHours += eq;
      bo5Games += m.gamesPlayed;
    } else {
      bo3Count++;
      bo3Minutes += m.durationMinutes;
      bo3EqHours += eq;
      bo3Games += m.gamesPlayed;
    }

    if (i > 0) {
      const prevFmt = summariesChrono[i - 1].bestOf === 5 ? 5 : 3;
      const currFmt = m.bestOf === 5 ? 5 : 3;
      if (prevFmt !== currFmt) {
        lastTransitionLabel = prevFmt === 3 ? 'BO3 → BO5' : 'BO5 → BO3';
      }
    }
  }

  const totalMinutes = bo3Minutes + bo5Minutes;
  const bo3Pct = totalMinutes > 0 ? Math.round((bo3Minutes / totalMinutes) * 100) : bo3Count > 0 ? 100 : 0;
  const bo5Pct = totalMinutes > 0 ? 100 - bo3Pct : bo5Count > 0 ? 100 : 0;

  return {
    bo3Count,
    bo5Count,
    bo3Hours: round1(bo3Minutes / 60),
    bo5Hours: round1(bo5Minutes / 60),
    bo3EqHours: round2(bo3EqHours),
    bo5EqHours: round2(bo5EqHours),
    bo3Games,
    bo5Games,
    bo3Pct,
    bo5Pct,
    hasTransition: lastTransitionLabel !== null,
    lastTransitionLabel,
  };
}

/** Computes raw competitive load metrics + ICC v2 accumulated terms inside the player's 14D or 30D window. */
export function computeCompetitiveLoadMetrics(
  matches: PlayerMatchPerspective[],
  windowKey: LoadWindowKey,
  formatFilter: LoadFormatFilter = 'MIXTO'
): CompetitiveLoadRawMetrics {
  const finished = matches
    .filter((m) => m.status === 'Finished' && Number.isFinite(m.timestamp))
    .slice()
    .sort((a, b) => b.timestamp - a.timestamp);

  const windowDays = windowKey === '14D' ? 14 : 30;
  const windowTotalHours = windowDays * 24;

  if (finished.length === 0) {
    return {
      matchesCount: 0,
      courtHours: 0,
      totalEqHours: 0,
      accumulatedLoad: 0,
      congestionFactor: 1.0,
      effectiveLoad: 0,
      avgRest7d: null,
      windowTotalHours,
      offCourtHours: windowTotalHours,
      setsPlayed: 0,
      gamesPlayed: 0,
      tiebreaksPlayed: 0,
      avgRestHours: 72,
      hasRestSample: false,
      windowMatches: [],
      formatCounts: { mixto: 0, bo3: 0, bo5: 0 },
      formatBreakdown: computeFormatBreakdown([]),
    };
  }

  // Always anchor window to ALL finished matches so switching to BO3/BO5 keeps the exact calendar window.
  const refTs = finished[0].timestamp;
  const windowMatchesDesc = finished.filter((m) => (refTs - m.timestamp) / DAY_MS <= windowDays);
  const windowMatchesChrono = windowMatchesDesc.slice().sort((a, b) => a.timestamp - b.timestamp);

  const formatCounts: LoadFormatCounts = {
    mixto: windowMatchesChrono.length,
    bo3: windowMatchesChrono.filter((m) => m.bestOf !== 5).length,
    bo5: windowMatchesChrono.filter((m) => m.bestOf === 5).length,
  };

  // Compute real off-court rest & ICC v2 Equation 1 equivalent hours across ALL consecutive matches first.
  const allSummariesChrono: Array<{ summary: LoadWindowMatchSummary; rawGapHours: number | null }> = [];
  for (let i = 0; i < windowMatchesChrono.length; i++) {
    const m = windowMatchesChrono[i];
    const hasRealDuration = typeof m.durationMinutes === 'number' && m.durationMinutes > 0;
    const matchSets = m.setsPlayed ?? parseSetsCount(m.score) ?? 2;
    const matchGames = m.totalGames ?? parseGamesCount(m.score) ?? 18;
    const durationMinutes = hasRealDuration ? m.durationMinutes! : Math.round(matchGames * 0.075 * 60);
    const matchTbs = countTiebreaksFromMatch(m);
    const surfaceType = normalizeSurfaceType(m.surface, m.indoor ?? undefined);
    const surfaceFactor = SURFACE_FACTOR[surfaceType];

    let rawGapHours: number | null = null;
    let restHoursBefore: number | null = null;
    if (i > 0) {
      const prev = windowMatchesChrono[i - 1];
      const prevGames = prev.totalGames ?? parseGamesCount(prev.score) ?? 18;
      const prevDurationMinutes =
        typeof prev.durationMinutes === 'number' && prev.durationMinutes > 0
          ? prev.durationMinutes
          : Math.round(prevGames * 0.075 * 60);
      const prevEndTs = prev.timestamp + prevDurationMinutes * 60_000;
      rawGapHours = Math.max(0, (m.timestamp - prevEndTs) / HOUR_MS);
      restHoursBefore = Math.round(rawGapHours);
    }

    const eqHours = computeMatchEquivalentHours({
      dateISO: m.date,
      durationHours: hasRealDuration ? m.durationMinutes! / 60 : 0,
      games: matchGames,
      sets: matchSets,
      tiebreaks: matchTbs,
      surface: surfaceType,
      isBo5: m.bestOf === 5,
      isExhibition: Boolean(m.isExhibition || m.tournamentLevel === 'E'),
      restHoursBefore,
    });

    const daysAgo = Math.max(0, (refTs - m.timestamp) / DAY_MS);
    const decayWeight = Math.exp(-daysAgo / DECAY_TAU_DAYS);
    const decayedEqHours = round2(eqHours * decayWeight);

    allSummariesChrono.push({
      rawGapHours,
      summary: {
        matchId: m.matchId,
        date: m.date,
        timestamp: m.timestamp,
        tournamentName: m.tournamentName,
        round: m.round,
        surface: m.surface,
        surfaceType,
        surfaceFactor,
        opponentName: m.opponentName,
        score: m.score,
        won: m.won,
        isRetirement: /\bret\b/i.test(m.score ?? ''),
        isExhibition: Boolean(m.isExhibition || m.tournamentLevel === 'E'),
        durationMinutes,
        setsPlayed: matchSets,
        gamesPlayed: matchGames,
        tiebreaksPlayed: matchTbs,
        bestOf: m.bestOf === 5 ? 5 : 3,
        equivalentHours: eqHours,
        decayWeight: round2(decayWeight),
        decayedEqHours,
        daysAgo: round1(daysAgo),
        restHoursBefore,
      },
    });
  }

  const filteredEntries =
    formatFilter === 'MIXTO'
      ? allSummariesChrono
      : allSummariesChrono.filter((item) => matchPassesFormatFilter(item.summary, formatFilter));

  const summariesChrono = filteredEntries.map((item) => item.summary);
  const formatBreakdown = computeFormatBreakdown(summariesChrono);

  if (summariesChrono.length === 0) {
    return {
      matchesCount: 0,
      courtHours: 0,
      totalEqHours: 0,
      accumulatedLoad: 0,
      congestionFactor: 1.0,
      effectiveLoad: 0,
      avgRest7d: null,
      windowTotalHours,
      offCourtHours: windowTotalHours,
      setsPlayed: 0,
      gamesPlayed: 0,
      tiebreaksPlayed: 0,
      avgRestHours: 72,
      hasRestSample: false,
      windowMatches: [],
      formatCounts,
      formatBreakdown,
    };
  }

  let totalMinutes = 0;
  let setsPlayed = 0;
  let gamesPlayed = 0;
  let tiebreaksPlayed = 0;
  let diffSumHours = 0;
  let diffCount = 0;
  let totalEqHours = 0;
  let rawAccumulatedLoad = 0;
  let rest7dSum = 0;
  let rest7dCount = 0;

  for (const item of filteredEntries) {
    const s = item.summary;
    totalMinutes += s.durationMinutes;
    setsPlayed += s.setsPlayed;
    gamesPlayed += s.gamesPlayed;
    tiebreaksPlayed += s.tiebreaksPlayed;
    totalEqHours += s.equivalentHours ?? 0;
    const daysAgo = Math.max(0, (refTs - s.timestamp) / DAY_MS);
    rawAccumulatedLoad += (s.equivalentHours ?? 0) * Math.exp(-daysAgo / DECAY_TAU_DAYS);

    if (item.rawGapHours !== null) {
      diffSumHours += item.rawGapHours;
      diffCount++;
      if (daysAgo <= 7) {
        rest7dSum += item.rawGapHours;
        rest7dCount++;
      }
    }
  }

  const avgRestHours = diffCount > 0 ? Math.round(diffSumHours / diffCount) : 72;
  const avgRest7d = rest7dCount > 0 ? Math.round(rest7dSum / rest7dCount) : null;
  const restForFactor = rest7dCount > 0 ? rest7dSum / rest7dCount : 48;
  const congestionFactor = round2(
    Math.min(1.35, 1 + 0.35 * Math.max(0, (48 - restForFactor) / 48))
  );
  const accumulatedLoad = round2(rawAccumulatedLoad);
  const effectiveLoad = round2(rawAccumulatedLoad * congestionFactor);

  const hasRestSample = diffCount > 0;
  const courtHours = round1(totalMinutes / 60);
  const offCourtHours = round1(Math.max(0, windowTotalHours - courtHours));

  return {
    matchesCount: summariesChrono.length,
    courtHours,
    totalEqHours: round2(totalEqHours),
    accumulatedLoad,
    congestionFactor,
    effectiveLoad,
    avgRest7d,
    windowTotalHours,
    offCourtHours,
    setsPlayed,
    gamesPlayed,
    tiebreaksPlayed,
    avgRestHours,
    hasRestSample,
    windowMatches: summariesChrono.slice().reverse(),
    formatCounts,
    formatBreakdown,
  };
}

/** Merges official and exhibition matches so cumulative load always counts every minute, set, game, and tiebreak played. */
export function getPlayerAllLoadMatches(player: PlayerRecord): PlayerMatchPerspective[] {
  const seen = new Set<string>();
  const combined: PlayerMatchPerspective[] = [];
  for (const m of player.matches) {
    if (seen.has(m.matchId)) continue;
    seen.add(m.matchId);
    combined.push(m);
  }
  for (const m of player.exhibitionMatches ?? []) {
    if (seen.has(m.matchId)) continue;
    seen.add(m.matchId);
    combined.push(m);
  }
  return combined.sort((a, b) => b.timestamp - a.timestamp);
}

function aggregateBaselineFromPeers(
  peers: PlayerRecord[],
  windowKey: LoadWindowKey,
  stratum: RankingStratum,
  usedTourFallback: boolean,
  formatFilter: LoadFormatFilter = 'MIXTO'
): CompetitiveLoadBaseline {
  let setsSum = 0;
  let gamesSum = 0;
  let tbSum = 0;
  let hoursSum = 0;
  let matchesSum = 0;
  let iccSum = 0;
  let acumSum = 0;
  let fCongSum = 0;
  let activeCount = 0;
  let restSum = 0;
  let restCount = 0;

  for (const peer of peers) {
    const m = computeCompetitiveLoadMetrics(getPlayerAllLoadMatches(peer), windowKey, formatFilter);
    if (m.matchesCount === 0) continue;
    setsSum += m.setsPlayed;
    gamesSum += m.gamesPlayed;
    tbSum += m.tiebreaksPlayed;
    hoursSum += m.courtHours;
    matchesSum += m.matchesCount;
    acumSum += m.accumulatedLoad ?? 0;
    fCongSum += m.congestionFactor ?? 1.0;
    iccSum += computeIccScore({
      accumulatedLoad: m.accumulatedLoad,
      congestionFactor: m.congestionFactor,
      matchesCount: m.matchesCount,
      gamesPlayed: m.gamesPlayed,
      tiebreaksPlayed: m.tiebreaksPlayed,
      avgRestHours: m.avgRestHours,
    });
    activeCount++;
    if (m.hasRestSample) {
      restSum += m.avgRestHours;
      restCount++;
    }
  }

  if (activeCount === 0) {
    return {
      ...ZERO_BASELINE,
      stratum,
      usedTourFallback,
    };
  }

  return {
    icc: Math.round(iccSum / activeCount),
    accumulatedLoad: round2(acumSum / activeCount),
    congestionFactor: round2(fCongSum / activeCount),
    setsPlayed: round1(setsSum / activeCount),
    gamesPlayed: round1(gamesSum / activeCount),
    tiebreaksPlayed: round1(tbSum / activeCount),
    avgRestHours: restCount > 0 ? Math.round(restSum / restCount) : 0,
    courtHours: round1(hoursSum / activeCount),
    matchesCount: round1(matchesSum / activeCount),
    samplePlayers: activeCount,
    stratum,
    usedTourFallback,
  };
}

/** Computes real ATP/WTA tour baseline averages across peers in the same window and format. */
export function computeTourLoadBaseline(
  tourPlayers: PlayerRecord[],
  windowKey: LoadWindowKey,
  stratum: RankingStratum = 'Tour',
  formatFilter: LoadFormatFilter = 'MIXTO'
): CompetitiveLoadBaseline {
  if (stratum !== 'Tour' && tourPlayers.length > 0) {
    const stratumPeers = tourPlayers.filter(
      (p) => getRankingStratum(p.identity.latestRank) === stratum
    );
    const stratumActive = stratumPeers.filter(
      (p) =>
        computeCompetitiveLoadMetrics(getPlayerAllLoadMatches(p), windowKey, formatFilter)
          .matchesCount > 0
    );
    if (stratumActive.length >= 2) {
      return aggregateBaselineFromPeers(stratumActive, windowKey, stratum, false, formatFilter);
    }
    return aggregateBaselineFromPeers(tourPlayers, windowKey, stratum, true, formatFilter);
  }
  return aggregateBaselineFromPeers(tourPlayers, windowKey, stratum, false, formatFilter);
}

export interface RestSinceLastMatch {
  hoursSinceLastMatch: number | null;
  elapsedMinutes: number | null;
  elapsedLabel: string | null;
  lastMatchShortLabel: string | null;
  lastMatchEndedAtIso: string | null;
  lastMatchEndTimestamp: number | null;
  lastMatchDurationMinutes: number | null;
  lastMatchIsExhibition: boolean;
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

function formatMatchShortDateEs(dateIso: string): string {
  const parts = dateIso.slice(0, 10).split('-');
  if (parts.length !== 3) return dateIso;
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!Number.isFinite(monthIdx) || !Number.isFinite(day) || monthIdx < 0 || monthIdx > 11) {
    return dateIso;
  }
  return `${day} ${SHORT_MONTHS_ES[monthIdx]}`;
}

/**
 * Computes live elapsed rest hours since the END of a player's most recent finished match
 * (including verified exhibition matches).
 */
export function computeRestSinceLastMatch(
  matches: PlayerMatchPerspective[],
  referenceDate: Date = new Date()
): RestSinceLastMatch {
  const finished = matches
    .filter((m) => m.status === 'Finished' && Number.isFinite(m.timestamp))
    .slice()
    .sort((a, b) => b.timestamp - a.timestamp);

  if (finished.length === 0) {
    return {
      hoursSinceLastMatch: null,
      elapsedMinutes: null,
      elapsedLabel: null,
      lastMatchShortLabel: null,
      lastMatchEndedAtIso: null,
      lastMatchEndTimestamp: null,
      lastMatchDurationMinutes: null,
      lastMatchIsExhibition: false,
    };
  }

  const latest = finished[0];
  const hasRealDuration = typeof latest.durationMinutes === 'number' && latest.durationMinutes > 0;
  const parsedGames = latest.totalGames ?? parseGamesCount(latest.score);
  if (!hasRealDuration && parsedGames === null) {
    return {
      hoursSinceLastMatch: null,
      elapsedMinutes: null,
      elapsedLabel: null,
      lastMatchShortLabel: `vs ${latest.opponentName} · ${formatMatchShortDateEs(latest.date)}${Boolean(latest.isExhibition || latest.tournamentLevel === 'E') ? ' (Exh.)' : ''}`,
      lastMatchEndedAtIso: null,
      lastMatchEndTimestamp: null,
      lastMatchDurationMinutes: null,
      lastMatchIsExhibition: Boolean(latest.isExhibition || latest.tournamentLevel === 'E'),
    };
  }
  const durationMinutes = hasRealDuration
    ? Math.round(latest.durationMinutes!)
    : Math.round(parsedGames! * 0.075 * 60);

  const endTimestamp = latest.timestamp + durationMinutes * 60_000;
  const elapsedMs = Math.max(0, referenceDate.getTime() - endTimestamp);
  const elapsedMinutes = Math.floor(elapsedMs / 60_000);
  const hoursSinceLastMatch = Math.floor(elapsedMinutes / 60);
  const remainderMinutes = elapsedMinutes % 60;
  const days = Math.floor(hoursSinceLastMatch / 24);
  const remHours = hoursSinceLastMatch % 24;

  const elapsedLabel =
    hoursSinceLastMatch < 48
      ? `${hoursSinceLastMatch}h ${String(remainderMinutes).padStart(2, '0')}m`
      : `${days}d ${remHours}h (${hoursSinceLastMatch}h)`;

  const isExhibition = Boolean(latest.isExhibition || latest.tournamentLevel === 'E');
  const shortDate = formatMatchShortDateEs(latest.date);
  const lastMatchShortLabel = `vs ${latest.opponentName} · ${shortDate}${isExhibition ? ' (Exh.)' : ''}`;

  return {
    hoursSinceLastMatch,
    elapsedMinutes,
    elapsedLabel,
    lastMatchShortLabel,
    lastMatchEndedAtIso: new Date(endTimestamp).toISOString(),
    lastMatchEndTimestamp: endTimestamp,
    lastMatchDurationMinutes: durationMinutes,
    lastMatchIsExhibition: isExhibition,
  };
}

/** Single unified ICC v2 competitive load calculation for H2+ banner card, ICC Dashboard & Card 03. */
export function computePlayerLoad(
  player: PlayerRecord,
  tourPlayers: PlayerRecord[],
  windowKey: LoadWindowKey,
  formatFilter: LoadFormatFilter = 'MIXTO',
  referenceDate: Date = new Date()
): CompetitiveLoadData {
  const allMatches = getPlayerAllLoadMatches(player);
  const stratum = getRankingStratum(player.identity.latestRank);
  const raw = computeCompetitiveLoadMetrics(allMatches, windowKey, formatFilter);
  const restSince = computeRestSinceLastMatch(allMatches, referenceDate);
  const baseline = computeTourLoadBaseline(tourPlayers, windowKey, stratum, formatFilter);
  const icc = computeIccScore({
    accumulatedLoad: raw.accumulatedLoad,
    congestionFactor: raw.congestionFactor,
    matchesCount: raw.matchesCount,
    gamesPlayed: raw.gamesPlayed,
    tiebreaksPlayed: raw.tiebreaksPlayed,
    avgRestHours: raw.avgRestHours,
  });
  const iccLevel = getIccLevel(icc);
  const tour = player.identity.tour;

  const diffPct = baseline.icc > 0 ? Math.round(((icc - baseline.icc) / baseline.icc) * 100) : 0;
  const diffLabel = getLoadDiffLabel(diffPct, tour);
  const diffTone = getLoadDiffTone(diffPct);
  const comparisonLabel = getComparisonLabel(diffPct, tour);

  return {
    ...raw,
    modelVersion: ICC_V2_VERSION,
    windowKey,
    formatFilter,
    tour,
    playerRank: player.identity.latestRank,
    stratum,
    icc,
    iccLevel,
    diffPct,
    diffLabel,
    diffTone,
    comparisonLabel,
    baseline,
    hoursSinceLastMatch: restSince.hoursSinceLastMatch,
    lastMatchElapsedMinutes: restSince.elapsedMinutes,
    lastMatchElapsedLabel: restSince.elapsedLabel,
    lastMatchShortLabel: restSince.lastMatchShortLabel,
    lastMatchEndedAtIso: restSince.lastMatchEndedAtIso,
    lastMatchEndTimestamp: restSince.lastMatchEndTimestamp,
    lastMatchDurationMinutes: restSince.lastMatchDurationMinutes,
    lastMatchIsExhibition: restSince.lastMatchIsExhibition,
    positions: {
      sets: getLollipopPos(raw.setsPlayed, baseline.setsPlayed),
      games: getLollipopPos(raw.gamesPlayed, baseline.gamesPlayed),
      tiebreaks: getLollipopPos(raw.tiebreaksPlayed, baseline.tiebreaksPlayed),
      rest: raw.hasRestSample ? getLollipopPos(raw.avgRestHours, baseline.avgRestHours) : 50,
    },
  };
}

/** Backwards-compatible alias pointing directly to computePlayerLoad. */
export const buildCompetitiveLoadData = computePlayerLoad;
