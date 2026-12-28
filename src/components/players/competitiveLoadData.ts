import type { PlayerMatchPerspective, PlayerRecord, RapidTour } from '../../types/rapid';

export type LoadWindowKey = '14D' | '30D';
export type IccLevel = 'BAJA' | 'MEDIA' | 'ALTA';
export type RankingStratum = 'Top 10' | 'Top 11-20' | 'Top 21-50' | 'Tour';
export type LoadDiffTone = 'low' | 'avg' | 'high';

export interface LoadWindowMatchSummary {
  matchId: string;
  date: string;
  timestamp: number;
  tournamentName: string;
  round: string;
  surface: string;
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
  /** Hours of real off-court rest since the end of the previous match in the window (null for oldest match in window). */
  restHoursBefore: number | null;
}

export interface CompetitiveLoadRawMetrics {
  matchesCount: number;
  courtHours: number;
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
}

export interface CompetitiveLoadBaseline {
  icc: number;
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
  windowKey: LoadWindowKey;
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
  positions: {
    sets: number;
    games: number;
    tiebreaks: number;
    rest: number;
  };
}

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

const FALLBACK_BASELINES: Record<LoadWindowKey, Omit<CompetitiveLoadBaseline, 'stratum' | 'usedTourFallback'>> = {
  '14D': {
    icc: 54,
    setsPlayed: 11,
    gamesPlayed: 108,
    tiebreaksPlayed: 2,
    avgRestHours: 48,
    courtHours: 7.4,
    matchesCount: 4,
    samplePlayers: 0,
  },
  '30D': {
    icc: 52,
    setsPlayed: 19,
    gamesPlayed: 184,
    tiebreaksPlayed: 3,
    avgRestHours: 64,
    courtHours: 13.1,
    matchesCount: 7,
    samplePlayers: 0,
  },
};

const round1 = (val: number): number => Math.round(val * 10) / 10;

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

/** Exact Competitive Load Index (ICC, 0–100) formula. */
export function computeIccScore(params: {
  matchesCount: number;
  gamesPlayed: number;
  tiebreaksPlayed: number;
  avgRestHours: number;
}): number {
  const { matchesCount, gamesPlayed, tiebreaksPlayed, avgRestHours } = params;
  if (matchesCount === 0) return 0;
  return Math.min(
    100,
    Math.round(
      ((gamesPlayed + 3 * tiebreaksPlayed) / matchesCount) *
        (48 / Math.max(avgRestHours || 48, 18)) *
        2.2
    )
  );
}

export function getIccLevel(icc: number): IccLevel {
  if (icc >= 70) return 'ALTA';
  if (icc >= 45) return 'MEDIA';
  return 'BAJA';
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

/** Computes raw competitive load metrics for a player within the last 14 or 30 days of their latest finished match. */
export function computeCompetitiveLoadMetrics(
  matches: PlayerMatchPerspective[],
  windowKey: LoadWindowKey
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
      windowTotalHours,
      offCourtHours: windowTotalHours,
      setsPlayed: 0,
      gamesPlayed: 0,
      tiebreaksPlayed: 0,
      avgRestHours: 72,
      hasRestSample: false,
      windowMatches: [],
    };
  }

  const refTs = finished[0].timestamp;
  const windowMatchesDesc = finished.filter((m) => (refTs - m.timestamp) / DAY_MS <= windowDays);
  const windowMatchesChrono = windowMatchesDesc.slice().sort((a, b) => a.timestamp - b.timestamp);

  let totalMinutes = 0;
  let setsPlayed = 0;
  let gamesPlayed = 0;
  let tiebreaksPlayed = 0;
  let diffSumHours = 0;
  let diffCount = 0;

  const summariesChrono: LoadWindowMatchSummary[] = [];

  for (let i = 0; i < windowMatchesChrono.length; i++) {
    const m = windowMatchesChrono[i];
    const durationMinutes = m.durationMinutes ?? 105;
    const matchSets = m.setsPlayed ?? parseSetsCount(m.score) ?? 2;
    const matchGames = m.totalGames ?? parseGamesCount(m.score) ?? 18;
    const matchTbs = countTiebreaksFromMatch(m);

    totalMinutes += durationMinutes;
    setsPlayed += matchSets;
    gamesPlayed += matchGames;
    tiebreaksPlayed += matchTbs;

    let restHoursBefore: number | null = null;
    if (i > 0) {
      const prev = windowMatchesChrono[i - 1];
      const prevDurationMinutes = prev.durationMinutes ?? 105;
      const prevEndTs = prev.timestamp + prevDurationMinutes * 60_000;
      // Real time without playing: end of previous match to start of current match
      const gapHours = Math.max(0, (m.timestamp - prevEndTs) / HOUR_MS);
      restHoursBefore = Math.round(gapHours);
      diffSumHours += gapHours;
      diffCount++;
    }

    summariesChrono.push({
      matchId: m.matchId,
      date: m.date,
      timestamp: m.timestamp,
      tournamentName: m.tournamentName,
      round: m.round,
      surface: m.surface,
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
      restHoursBefore,
    });
  }

  const avgRestHours = diffCount > 0 ? Math.round(diffSumHours / diffCount) : 72;
  const hasRestSample = diffCount > 0;
  const courtHours = round1(totalMinutes / 60);
  const offCourtHours = round1(Math.max(0, windowTotalHours - courtHours));

  return {
    matchesCount: windowMatchesDesc.length,
    courtHours,
    windowTotalHours,
    offCourtHours,
    setsPlayed,
    gamesPlayed,
    tiebreaksPlayed,
    avgRestHours,
    hasRestSample,
    windowMatches: summariesChrono.slice().reverse(),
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
  usedTourFallback: boolean
): CompetitiveLoadBaseline {
  const fallback = FALLBACK_BASELINES[windowKey];
  let setsSum = 0;
  let gamesSum = 0;
  let tbSum = 0;
  let hoursSum = 0;
  let matchesSum = 0;
  let iccSum = 0;
  let activeCount = 0;
  let restSum = 0;
  let restCount = 0;

  for (const peer of peers) {
    const m = computeCompetitiveLoadMetrics(getPlayerAllLoadMatches(peer), windowKey);
    if (m.matchesCount === 0) continue;
    setsSum += m.setsPlayed;
    gamesSum += m.gamesPlayed;
    tbSum += m.tiebreaksPlayed;
    hoursSum += m.courtHours;
    matchesSum += m.matchesCount;
    iccSum += computeIccScore(m);
    activeCount++;
    if (m.hasRestSample) {
      restSum += m.avgRestHours;
      restCount++;
    }
  }

  if (activeCount === 0) {
    return {
      ...fallback,
      stratum,
      usedTourFallback,
    };
  }

  return {
    icc: Math.round(iccSum / activeCount),
    setsPlayed: round1(setsSum / activeCount),
    gamesPlayed: round1(gamesSum / activeCount),
    tiebreaksPlayed: round1(tbSum / activeCount),
    avgRestHours: restCount > 0 ? Math.round(restSum / restCount) : fallback.avgRestHours,
    courtHours: round1(hoursSum / activeCount),
    matchesCount: round1(matchesSum / activeCount),
    samplePlayers: activeCount,
    stratum,
    usedTourFallback,
  };
}

/** Computes real ATP/WTA tour baseline averages across peers in the same window. */
export function computeTourLoadBaseline(
  tourPlayers: PlayerRecord[],
  windowKey: LoadWindowKey,
  stratum: RankingStratum = 'Tour'
): CompetitiveLoadBaseline {
  if (stratum !== 'Tour' && tourPlayers.length > 0) {
    const stratumPeers = tourPlayers.filter(
      (p) => getRankingStratum(p.identity.latestRank) === stratum
    );
    const stratumActive = stratumPeers.filter(
      (p) => computeCompetitiveLoadMetrics(getPlayerAllLoadMatches(p), windowKey).matchesCount > 0
    );
    if (stratumActive.length >= 2) {
      return aggregateBaselineFromPeers(stratumActive, windowKey, stratum, false);
    }
    return aggregateBaselineFromPeers(tourPlayers, windowKey, stratum, true);
  }
  return aggregateBaselineFromPeers(tourPlayers, windowKey, stratum, false);
}

/** Single unified competitive load calculation hook/function for both H2+ banner card & ICC Dashboard. */
export function computePlayerLoad(
  player: PlayerRecord,
  tourPlayers: PlayerRecord[],
  windowKey: LoadWindowKey
): CompetitiveLoadData {
  const stratum = getRankingStratum(player.identity.latestRank);
  const raw = computeCompetitiveLoadMetrics(getPlayerAllLoadMatches(player), windowKey);
  const baseline = computeTourLoadBaseline(tourPlayers, windowKey, stratum);
  const icc = computeIccScore(raw);
  const iccLevel = getIccLevel(icc);
  const tour = player.identity.tour;

  const diffPct = baseline.icc > 0 ? Math.round(((icc - baseline.icc) / baseline.icc) * 100) : 0;
  const diffLabel = getLoadDiffLabel(diffPct, tour);
  const diffTone = getLoadDiffTone(diffPct);
  const comparisonLabel = getComparisonLabel(diffPct, tour);

  return {
    ...raw,
    windowKey,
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
