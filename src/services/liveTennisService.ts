import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BaseSurface,
  ContextNewsItem,
  MatchStatus,
  PlayerIdentity,
  PlayerMatchPerspective,
  PlayerMatchStats,
  PlayerRecord,
  RapidSurface,
  RapidTour,
  TournamentInfo,
} from '../types/rapid';
import { buildCareerYearlyStats } from '../data/careerYearlyStats';
import { parseTennisStatsSnapshot } from './tennisStatsLocalService';
import {
  applyMatchHistoryToRecord,
  applyPlayerDetailsToRecord,
  applyPlayerStatsToRecord,
  buildRecordFromPlayerDetails,
  clearTennisStatsCache,
  extractRawTennisStatsId,
  extractSpotlightPlayer,
  getCombinedPlayerProfile,
  getPlayerDetails,
  getPlayerMatchHistory,
  getPlayerRankings,
  getPlayerStats,
  getRawPlayerJson,
  getUpcomingMatches,
  mergePlayerRankingsIntoRecords,
  TennisStatsApiError,
  type RawPlayerJsonBundle,
  type TennisStatsSpotlightPlayer,
} from './tennisStatsService';

export const SPOTLIGHT_PLAYER_ID = 75;
export const STATS_BATCH_TARGET = 50;
export const STATS_BATCH_CONCURRENCY = 2;
export const HISTORY_PRELOAD_TARGET = 50;
export const HISTORY_PRELOAD_CONCURRENCY = 2;
export const MATCH_HISTORY_LIMIT = 25;
const BATCH_CHUNK_DELAY_MS = 120;
const sleepMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface StatsBatchProgress {
  completed: number;
  total: number;
  isLoading: boolean;
  tour: RapidTour;
}

export const LIVE_POLL_INTERVAL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 12_000;

export type LiveSyncStatus = 'unconfigured' | 'syncing' | 'local' | 'sackmann' | 'live' | 'error';
export type DataSourceMode = 'none' | 'local' | 'sackmann' | 'live' | 'hybrid' | 'api';

export interface LiveFeaturedMatch {
  id: string;
  tour: RapidTour;
  tournament: string;
  round: string;
  surface: BaseSurface;
  time: string;
  status: 'live' | 'upcoming';
  playerA: string;
  rankA: number;
  playerB: string;
  rankB: number;
  scoreSummary: string;
  suggestedProp: string;
  probPct: number | null;
}

export interface LiveDataSnapshot {
  status: LiveSyncStatus;
  sourceMode: DataSourceMode;
  players: PlayerRecord[];
  featuredMatches: LiveFeaturedMatch[];
  news: ContextNewsItem[];
  tournaments: TournamentInfo[];
  lastUpdatedAt: number | null;
  lastError: string | null;
  statusMessage: string;
  configured: boolean;
  loadedYears: Record<RapidTour, number[]>;
  matchCount: number;
  liveMatchCount?: number;
  tournamentCount?: number;
  playerStatsCount?: number;
  apiConnected?: boolean;
  apiWarning?: string | null;
  apiWarningKind?: 'cors' | 'unconfigured' | 'http' | null;
  spotlightPlayer?: TennisStatsSpotlightPlayer | null;
  spotlightStats?: PlayerRecord['playerStatsBySurface'] | null;
  statsBatchProgress?: StatsBatchProgress;
  historyBatchProgress?: StatsBatchProgress;
  historyLoadingIds?: string[];
  revision: number;
}

export interface LiveTennisApiConfig {
  url: string;
  apiKey: string;
  apiHost?: string;
}

export interface IncomingMatchUpdate {
  playerId: string;
  match: PlayerMatchPerspective;
  identityPatch?: Partial<PlayerIdentity>;
}

const EMPTY_STATS: PlayerMatchStats = {
  aces: null,
  doubleFaults: null,
  servicePoints: null,
  firstServesIn: null,
  firstServePointsWon: null,
  secondServePointsWon: null,
  serviceGamesObserved: null,
  serviceGamesDerived: null,
  breakPointsSaved: null,
  breakPointsFaced: null,
};

function getEnvValue(name: string): string {
  const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
  const fromVite = meta?.env?.[name];
  if (typeof fromVite === 'string') return fromVite.trim();
  if (typeof process !== 'undefined' && process.env && typeof process.env[name] === 'string') {
    return process.env[name]!.trim();
  }
  return '';
}

export function readLiveTennisApiConfig(
  overrides?: Partial<LiveTennisApiConfig>
): LiveTennisApiConfig | null {
  const url = (overrides?.url ?? getEnvValue('VITE_TENNIS_API_URL')).trim();
  const apiKey = (overrides?.apiKey ?? getEnvValue('VITE_TENNIS_API_KEY')).trim();
  const apiHost = (overrides?.apiHost ?? getEnvValue('VITE_TENNIS_API_HOST')).trim();

  if (!url || !apiKey) {
    return null;
  }

  return {
    url,
    apiKey,
    ...(apiHost ? { apiHost } : {}),
  };
}

function toFiniteNumberOrNull(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function toBoolean(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function normalizeBaseSurface(raw: unknown): BaseSurface {
  const s = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (s.includes('clay') || s.includes('polvo') || s.includes('tierra') || s.includes('arcilla')) {
    return 'Clay';
  }
  if (s.includes('grass') || s.includes('cesped') || s.includes('césped') || s.includes('hierba')) {
    return 'Grass';
  }
  if (s.includes('hard') || s.includes('dura') || s.includes('indoor') || s.includes('cement')) {
    return 'Hard';
  }
  return 'Unknown';
}

function normalizeRapidSurface(raw: unknown, indoor: boolean | null): RapidSurface {
  const base = normalizeBaseSurface(raw);
  if (base === 'Hard') return indoor ? 'Hard Indoor' : 'Hard Outdoor';
  if (base === 'Clay') return indoor ? 'Clay Indoor' : 'Clay Outdoor';
  if (base === 'Grass') return 'Grass';
  const s = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (s.includes('carpet')) return 'Carpet';
  return 'Unknown';
}

function normalizeMatchStatus(raw: unknown): MatchStatus {
  const s = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (s.includes('live') || s.includes('progress') || s.includes('playing')) return 'Live';
  if (s.includes('finish') || s.includes('ended') || s.includes('complete') || s === 'ft') {
    return 'Finished';
  }
  if (s.includes('retir') || s.includes('ret')) return 'Retired';
  if (s.includes('walkover') || s === 'wo' || s === 'w/o') return 'Walkover';
  if (s.includes('cancel')) return 'Cancelled';
  if (s.includes('suspend') || s.includes('postpon')) return 'Suspended';
  return 'Scheduled';
}

function normalizeStatsObject(raw: unknown): PlayerMatchStats {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_STATS };
  const s = raw as Record<string, unknown>;
  return {
    aces: toFiniteNumberOrNull(s.aces),
    doubleFaults: toFiniteNumberOrNull(s.doubleFaults ?? s.double_faults),
    servicePoints: toFiniteNumberOrNull(s.servicePoints ?? s.service_points),
    firstServesIn: toFiniteNumberOrNull(s.firstServesIn ?? s.first_serves_in),
    firstServePointsWon: toFiniteNumberOrNull(s.firstServePointsWon ?? s.first_serve_points_won),
    secondServePointsWon: toFiniteNumberOrNull(s.secondServePointsWon ?? s.second_serve_points_won),
    serviceGamesObserved: toFiniteNumberOrNull(s.serviceGamesObserved ?? s.service_games_observed),
    serviceGamesDerived: toFiniteNumberOrNull(s.serviceGamesDerived ?? s.service_games_derived),
    breakPointsSaved: toFiniteNumberOrNull(s.breakPointsSaved ?? s.break_points_saved),
    breakPointsFaced: toFiniteNumberOrNull(s.breakPointsFaced ?? s.break_points_faced),
  };
}

function normalizeMatchPerspective(raw: unknown): PlayerMatchPerspective | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  const matchId = typeof m.matchId === 'string' && m.matchId.trim()
    ? m.matchId.trim()
    : typeof m.id === 'string' || typeof m.id === 'number'
    ? String(m.id)
    : '';
  const dateRaw = typeof m.date === 'string' ? m.date.slice(0, 10) : '';
  if (!matchId || !dateRaw) return null;

  const timestamp =
    toFiniteNumberOrNull(m.timestamp) ??
    (Date.parse(typeof m.date === 'string' ? m.date : dateRaw) || Date.parse(`${dateRaw}T12:00:00Z`));
  if (!Number.isFinite(timestamp)) return null;

  const seasonYear = toFiniteNumberOrNull(m.seasonYear) ?? Number(dateRaw.slice(0, 4));
  const indoor = typeof m.indoor === 'boolean' ? m.indoor : null;
  const playerStats = normalizeStatsObject(m.playerStats);
  const opponentStats = normalizeStatsObject(m.opponentStats);
  const hasCompleteServeStats =
    typeof m.hasCompleteServeStats === 'boolean'
      ? m.hasCompleteServeStats
      : playerStats.servicePoints !== null &&
        playerStats.firstServesIn !== null &&
        playerStats.firstServePointsWon !== null &&
        playerStats.secondServePointsWon !== null;

  const levelRaw = m.tournamentLevel;
  const tournamentLevel: PlayerMatchPerspective['tournamentLevel'] =
    levelRaw === 'G' || levelRaw === 'M' || levelRaw === 'A' || levelRaw === 'C' || levelRaw === 'E'
      ? levelRaw
      : 'A';

  return {
    matchId,
    date: dateRaw,
    timestamp,
    seasonYear,
    tournamentId: typeof m.tournamentId === 'string' ? m.tournamentId : 'live-event',
    tournamentName: typeof m.tournamentName === 'string' ? m.tournamentName : '—',
    tournamentLevel,
    ...(typeof m.isExhibition === 'boolean' ? { isExhibition: m.isExhibition } : {}),
    ...(typeof m.countryCode === 'string' ? { countryCode: m.countryCode } : {}),
    round: typeof m.round === 'string' ? m.round : '—',
    roundOrder: toFiniteNumberOrNull(m.roundOrder) ?? 1,
    surface: normalizeRapidSurface(m.surface ?? m.baseSurface, indoor),
    baseSurface: normalizeBaseSurface(m.baseSurface ?? m.surface),
    indoor,
    bestOf: m.bestOf === 5 ? 5 : 3,
    score: typeof m.score === 'string' ? m.score : '—',
    status: normalizeMatchStatus(m.status),
    won: toBoolean(m.won),
    wonFirstSet: toBoolean(m.wonFirstSet),
    wonASet: toBoolean(m.wonASet),
    wonStraightSets: toBoolean(m.wonStraightSets),
    wonBagelSet: toBoolean(m.wonBagelSet),
    wonFromBehind: toBoolean(m.wonFromBehind),
    playerRank: toFiniteNumberOrNull(m.playerRank),
    opponentId: typeof m.opponentId === 'string' ? m.opponentId : 'unknown-opp',
    opponentName: typeof m.opponentName === 'string' ? m.opponentName : '—',
    opponentNationality:
      typeof m.opponentNationality === 'string' ? m.opponentNationality.toUpperCase() : '',
    opponentRank: toFiniteNumberOrNull(m.opponentRank),
    durationMinutes: toFiniteNumberOrNull(m.durationMinutes),
    setsPlayed: toFiniteNumberOrNull(m.setsPlayed),
    playerGames: toFiniteNumberOrNull(m.playerGames),
    opponentGames: toFiniteNumberOrNull(m.opponentGames),
    totalGames: toFiniteNumberOrNull(m.totalGames),
    firstSetGames: toFiniteNumberOrNull(m.firstSetGames),
    tiebreaksPlayed: toFiniteNumberOrNull(m.tiebreaksPlayed) ?? 0,
    firstBreakOwn: toBoolean(m.firstBreakOwn),
    firstPointOwn: toBoolean(m.firstPointOwn),
    playerStats,
    opponentStats,
    hasCompleteServeStats,
    eloAfter: toFiniteNumberOrNull(m.eloAfter) ?? 0,
  };
}

function normalizePlayerRecord(raw: unknown): PlayerRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const idRaw = r.identity as Record<string, unknown> | undefined;
  if (!idRaw || typeof idRaw.playerId !== 'string' || !idRaw.playerId.trim()) return null;

  const tour: RapidTour = idRaw.tour === 'WTA' ? 'WTA' : 'ATP';
  const officialName =
    typeof idRaw.officialName === 'string' && idRaw.officialName.trim()
      ? idRaw.officialName.trim()
      : idRaw.playerId;

  const matches = Array.isArray(r.matches)
    ? r.matches
        .map(normalizeMatchPerspective)
        .filter((m): m is PlayerMatchPerspective => m !== null)
        .sort((a, b) => b.timestamp - a.timestamp)
    : [];

  const exhibitionMatches = Array.isArray(r.exhibitionMatches)
    ? r.exhibitionMatches
        .map(normalizeMatchPerspective)
        .filter((m): m is PlayerMatchPerspective => m !== null)
        .sort((a, b) => b.timestamp - a.timestamp)
    : [];

  const observedYears = new Set(matches.map((m) => m.seasonYear));
  const minYear =
    observedYears.size > 0 ? Math.min(...observedYears) : undefined;

  const identity: PlayerIdentity = {
    playerId: idRaw.playerId.trim(),
    officialName,
    shortName:
      typeof idRaw.shortName === 'string' && idRaw.shortName.trim()
        ? idRaw.shortName.trim()
        : officialName,
    initials:
      typeof idRaw.initials === 'string' && idRaw.initials.trim()
        ? idRaw.initials.trim().slice(0, 2).toUpperCase()
        : officialName
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0] ?? '')
            .join('')
            .toUpperCase(),
    nationality:
      typeof idRaw.nationality === 'string' ? idRaw.nationality.toUpperCase() : '',
    countryName: typeof idRaw.countryName === 'string' ? idRaw.countryName : '',
    tour,
    hand: idRaw.hand === 'L' || idRaw.hand === 'R' ? idRaw.hand : 'U',
    heightCm: toFiniteNumberOrNull(idRaw.heightCm),
    age: toFiniteNumberOrNull(idRaw.age) ?? 0,
    latestRank: toFiniteNumberOrNull(idRaw.latestRank) ?? 0,
    points: toFiniteNumberOrNull(idRaw.points) ?? 0,
    rankDelta: toFiniteNumberOrNull(idRaw.rankDelta) ?? 0,
    careerDistinctYears:
      toFiniteNumberOrNull(idRaw.careerDistinctYears) ?? observedYears.size,
    careerActiveYears:
      toFiniteNumberOrNull(idRaw.careerActiveYears) ?? observedYears.size,
    debutYear: toFiniteNumberOrNull(idRaw.debutYear) ?? minYear,
    jerseyPrimary:
      typeof idRaw.jerseyPrimary === 'string' ? idRaw.jerseyPrimary : '#0F172A',
    jerseySecondary:
      typeof idRaw.jerseySecondary === 'string' ? idRaw.jerseySecondary : '#00F5B8',
    skinTone: typeof idRaw.skinTone === 'string' ? idRaw.skinTone : '#D6A486',
    hairColor: typeof idRaw.hairColor === 'string' ? idRaw.hairColor : '#1E293B',
    hairStyle:
      idRaw.hairStyle === 'short' ||
      idRaw.hairStyle === 'swept' ||
      idRaw.hairStyle === 'curly' ||
      idRaw.hairStyle === 'buzz' ||
      idRaw.hairStyle === 'ponytail' ||
      idRaw.hairStyle === 'long' ||
      idRaw.hairStyle === 'wavy'
        ? idRaw.hairStyle
        : 'short',
    accentColor:
      typeof idRaw.accentColor === 'string' ? idRaw.accentColor : '#38BDF8',
    kitBrand:
      idRaw.kitBrand === 'nike' ||
      idRaw.kitBrand === 'adidas' ||
      idRaw.kitBrand === 'lacoste' ||
      idRaw.kitBrand === 'yonex' ||
      idRaw.kitBrand === 'asics' ||
      idRaw.kitBrand === 'boss' ||
      idRaw.kitBrand === 'on' ||
      idRaw.kitBrand === 'nb'
        ? idRaw.kitBrand
        : 'nike',
    ...(typeof idRaw.hasInjuryFlag === 'boolean' ? { hasInjuryFlag: idRaw.hasInjuryFlag } : {}),
    ...(typeof idRaw.injuryNote === 'string' ? { injuryNote: idRaw.injuryNote } : {}),
  };

  return {
    identity,
    matches,
    ...(exhibitionMatches.length > 0 ? { exhibitionMatches } : {}),
    // Always compute careerYearlyStats strictly from real observed matches (zero synthetic years)
    careerYearlyStats: buildCareerYearlyStats(identity, matches),
  };
}

function normalizeFeaturedMatch(raw: unknown): LiveFeaturedMatch | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  const id = typeof m.id === 'string' ? m.id : typeof m.id === 'number' ? String(m.id) : '';
  const playerA = typeof m.playerA === 'string' ? m.playerA.trim() : '';
  const playerB = typeof m.playerB === 'string' ? m.playerB.trim() : '';
  if (!id || !playerA || !playerB) return null;

  return {
    id,
    tour: m.tour === 'WTA' ? 'WTA' : 'ATP',
    tournament: typeof m.tournament === 'string' ? m.tournament : '—',
    round: typeof m.round === 'string' ? m.round : '—',
    surface: normalizeBaseSurface(m.surface),
    time: typeof m.time === 'string' ? m.time : '—',
    status: m.status === 'live' ? 'live' : 'upcoming',
    playerA,
    rankA: toFiniteNumberOrNull(m.rankA) ?? 0,
    playerB,
    rankB: toFiniteNumberOrNull(m.rankB) ?? 0,
    scoreSummary: typeof m.scoreSummary === 'string' ? m.scoreSummary : '—',
    suggestedProp: typeof m.suggestedProp === 'string' ? m.suggestedProp : '—',
    probPct: toFiniteNumberOrNull(m.probPct),
  };
}

export function normalizeLivePayload(payload: unknown): {
  players: PlayerRecord[];
  featuredMatches: LiveFeaturedMatch[];
  news: ContextNewsItem[];
  tournaments: TournamentInfo[];
} {
  if (!payload || typeof payload !== 'object') {
    throw new Error('La respuesta de la API no tiene un formato JSON válido.');
  }

  const envelope = payload as Record<string, unknown>;
  const rawPlayers = Array.isArray(envelope.players)
    ? envelope.players
    : Array.isArray(envelope.data)
    ? envelope.data
    : [];

  const players = rawPlayers
    .map(normalizePlayerRecord)
    .filter((p): p is PlayerRecord => p !== null);

  const featuredMatches = Array.isArray(envelope.featuredMatches)
    ? envelope.featuredMatches
        .map(normalizeFeaturedMatch)
        .filter((m): m is LiveFeaturedMatch => m !== null)
    : [];

  const news = Array.isArray(envelope.news) ? (envelope.news as ContextNewsItem[]) : [];
  const tournaments = Array.isArray(envelope.tournaments)
    ? (envelope.tournaments as TournamentInfo[])
    : [];

  return { players, featuredMatches, news, tournaments };
}

/**
 * Pure reactive merge helper: inserts or updates a live/finished match by `matchId`,
 * keeps matches sorted newest-first, and recomputes `careerYearlyStats` from real matches only.
 */
export function mergeLiveMatchIntoPlayers(
  players: PlayerRecord[],
  update: IncomingMatchUpdate
): PlayerRecord[] {
  let found = false;
  const isExhibition = Boolean(
    update.match.isExhibition || update.match.tournamentLevel === 'E'
  );

  const next = players.map((record) => {
    if (record.identity.playerId !== update.playerId) return record;
    found = true;

    const identity: PlayerIdentity = update.identityPatch
      ? { ...record.identity, ...update.identityPatch }
      : record.identity;

    if (isExhibition) {
      const filteredExh = (record.exhibitionMatches ?? []).filter(
        (m) => m.matchId !== update.match.matchId
      );
      const exhibitionMatches = [update.match, ...filteredExh].sort(
        (a, b) => b.timestamp - a.timestamp
      );
      return {
        ...record,
        identity,
        exhibitionMatches,
      };
    }

    const filteredMatches = record.matches.filter(
      (m) => m.matchId !== update.match.matchId
    );
    const matches = [update.match, ...filteredMatches].sort(
      (a, b) => b.timestamp - a.timestamp
    );
    const observedYears = new Set(matches.map((m) => m.seasonYear));
    const nextIdentity: PlayerIdentity = {
      ...identity,
      careerDistinctYears: observedYears.size,
      careerActiveYears: observedYears.size,
      debutYear:
        observedYears.size > 0 ? Math.min(...observedYears) : identity.debutYear,
    };

    return {
      ...record,
      identity: nextIdentity,
      matches,
      careerYearlyStats: buildCareerYearlyStats(nextIdentity, matches),
    };
  });

  if (found) return next;
  return players;
}

export function buildUnconfiguredSnapshot(revision = 0): LiveDataSnapshot {
  return {
    status: 'unconfigured',
    sourceMode: 'none',
    players: [],
    featuredMatches: [],
    news: [],
    tournaments: [],
    lastUpdatedAt: null,
    lastError: null,
    statusMessage: 'Fuente real no configurada (requiere API Key)',
    configured: false,
    loadedYears: { ATP: [], WTA: [] },
    matchCount: 0,
    liveMatchCount: 0,
    tournamentCount: 0,
    revision,
  };
}

function buildRequestHeaders(config: LiveTennisApiConfig): HeadersInit {
  if (config.apiHost) {
    return {
      Accept: 'application/json',
      'x-rapidapi-key': config.apiKey,
      'x-rapidapi-host': config.apiHost,
    };
  }
  return {
    Accept: 'application/json',
    Authorization: `Bearer ${config.apiKey}`,
    'x-api-key': config.apiKey,
  };
}

export async function fetchLiveTennisSnapshot(
  config: LiveTennisApiConfig | null = readLiveTennisApiConfig(),
  fetchImpl: typeof fetch = fetch
): Promise<{
  players: PlayerRecord[];
  featuredMatches: LiveFeaturedMatch[];
  news: ContextNewsItem[];
  tournaments: TournamentInfo[];
  fetchedAt: number;
}> {
  if (!config) {
    throw new Error('Fuente real no configurada (requiere API Key)');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetchImpl(config.url, {
      method: 'GET',
      headers: buildRequestHeaders(config),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Error de API (${response.status} ${response.statusText})`);
    }

    const payload: unknown = await response.json();
    const normalized = normalizeLivePayload(payload);
    return {
      ...normalized,
      fetchedAt: Date.now(),
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado al conectar con la API de tenis.');
    }
    throw err instanceof Error
      ? err
      : new Error('No se pudo sincronizar con la fuente real.');
  } finally {
    clearTimeout(timeoutId);
  }
}

export function formatElapsedSinceUpdate(
  lastUpdatedAt: number | null,
  nowMs: number = Date.now()
): string {
  if (!lastUpdatedAt) return '—';
  const elapsedSec = Math.max(0, Math.floor((nowMs - lastUpdatedAt) / 1000));
  if (elapsedSec < 60) return `${elapsedSec}s`;
  const mins = Math.floor(elapsedSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h`;
}

export interface UseLiveTennisDataResult extends LiveDataSnapshot {
  isSyncing: boolean;
  secondsAgoLabel: string;
  lastUpdatedTimeLabel: string;
  refreshNow: () => Promise<void>;
  enrichPlayer: (playerId: string) => Promise<void>;
  getPlayerRawJson: (playerId: string) => Promise<RawPlayerJsonBundle | null>;
  ensureTourStatsLoaded: (tour: RapidTour) => void;
  ensureVisibleStatsLoaded: (tour: RapidTour, playerIds: string[]) => void;
  ensureVisibleHistoryLoaded: (tour: RapidTour, playerIds: string[]) => void;
  applyMatchUpdate: (update: IncomingMatchUpdate) => void;
}

function formatTimeLabel(ts: number | null): string {
  if (!ts || !Number.isFinite(ts)) return '—';
  try {
    return new Date(ts).toLocaleTimeString('es-AR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

/**
 * Primary reactive data hook:
 * 1. First queries the TennisStats paid API via our secure `/api/tennisstats/*` server proxy
 *    (`getUpcomingMatches()` + `getPlayerList(1)`) with 15-minute memory/localStorage caching.
 * 2. On demand (`enrichPlayer`), fetches `getPlayerDetails()` and `getPlayerStats()` for the
 *    selected player and merges real bio/last12 stats into state.
 * 3. If the proxy is unconfigured (503) or blocked by CORS/network, shows a clear warning and
 *    gracefully falls back to the real GitHub raw / local `/data/tennisstats.json` snapshot.
 */
export function useLiveTennisData(): UseLiveTennisDataResult {
  const [snapshot, setSnapshot] = useState<LiveDataSnapshot>(() => ({
    status: 'syncing',
    sourceMode: 'none',
    players: [],
    featuredMatches: [],
    news: [],
    tournaments: [],
    lastUpdatedAt: null,
    lastError: null,
    statusMessage: 'Sincronizando con TennisStats...',
    configured: false,
    loadedYears: { ATP: [], WTA: [] },
    matchCount: 0,
    liveMatchCount: 0,
    tournamentCount: 0,
    playerStatsCount: 0,
    apiConnected: false,
    apiWarning: null,
    apiWarningKind: null,
    spotlightPlayer: null,
    spotlightStats: null,
    statsBatchProgress: { completed: 0, total: 0, isLoading: false, tour: 'ATP' },
    historyBatchProgress: { completed: 0, total: 0, isLoading: false, tour: 'ATP' },
    historyLoadingIds: [],
    revision: 0,
  }));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const inFlightRef = useRef(false);
  const enrichedIdsRef = useRef<Set<string>>(new Set());
  const statsLoadedIdsRef = useRef<Set<string>>(new Set());
  const historyLoadedIdsRef = useRef<Set<string>>(new Set());
  const fullHistoryLoadedIdsRef = useRef<Set<string>>(new Set());
  const historyInFlightIdsRef = useRef<Set<string>>(new Set());
  const batchRunIdRef = useRef(0);
  const historyBatchRunIdRef = useRef(0);
  const apiAvailableRef = useRef(false);
  const rateLimitedRef = useRef(false);
  const snapshotPlayersRef = useRef<PlayerRecord[]>([]);

  useEffect(() => {
    snapshotPlayersRef.current = snapshot.players;
  }, [snapshot.players]);

  const runStatsBatch = useCallback(
    async (
      basePlayers: PlayerRecord[],
      tour: RapidTour,
      forceRefresh = false,
      priorityPlayerIds: string[] = []
    ) => {
      const tourPlayers = basePlayers.filter((p) => p.identity.tour === tour);
      const rankedTop = [...tourPlayers]
        .sort((a, b) => a.identity.latestRank - b.identity.latestRank)
        .slice(0, STATS_BATCH_TARGET);

      const seen = new Set<string>();
      const candidates: PlayerRecord[] = [];
      for (const pid of priorityPlayerIds) {
        if (seen.has(pid)) continue;
        const found = tourPlayers.find((p) => p.identity.playerId === pid);
        if (found) {
          seen.add(pid);
          candidates.push(found);
        }
      }
      for (const p of rankedTop) {
        if (seen.has(p.identity.playerId)) continue;
        seen.add(p.identity.playerId);
        candidates.push(p);
      }

      const capped = candidates.slice(0, Math.max(STATS_BATCH_TARGET, priorityPlayerIds.length));
      const pending = capped.filter((p) => {
        if (forceRefresh) return Boolean(extractRawTennisStatsId(p.identity.playerId));
        return (
          !p.playerStatsBySurface?.All &&
          !statsLoadedIdsRef.current.has(p.identity.playerId) &&
          Boolean(extractRawTennisStatsId(p.identity.playerId))
        );
      });

      const total = capped.filter((p) => Boolean(extractRawTennisStatsId(p.identity.playerId))).length;
      const alreadyLoaded = total - pending.length;
      if (total === 0 || pending.length === 0) {
        setSnapshot((prev) => ({
          ...prev,
          statsBatchProgress: { completed: total, total, isLoading: false, tour },
        }));
        return;
      }

      const runId = ++batchRunIdRef.current;
      let completed = alreadyLoaded;

      setSnapshot((prev) => ({
        ...prev,
        statsBatchProgress: { completed, total, isLoading: true, tour },
      }));

      for (let i = 0; i < pending.length; i += STATS_BATCH_CONCURRENCY) {
        if (batchRunIdRef.current !== runId) return;

        const chunk = pending.slice(i, i + STATS_BATCH_CONCURRENCY);
        const results = await Promise.all(
          chunk.map(async (player) => {
            const rawId = extractRawTennisStatsId(player.identity.playerId);
            if (!rawId) return { playerId: player.identity.playerId, res: null, rateLimited: false };
            try {
              const res = await getPlayerStats(rawId, { forceRefresh });
              return { playerId: player.identity.playerId, res, rateLimited: false };
            } catch (err) {
              const rateLimited = err instanceof TennisStatsApiError && err.status === 429;
              return { playerId: player.identity.playerId, res: null, rateLimited };
            }
          })
        );

        if (batchRunIdRef.current !== runId) return;

        const updates = new Map<string, NonNullable<(typeof results)[number]['res']>>();
        let hitRateLimit = false;
        for (const item of results) {
          if (item.rateLimited) hitRateLimit = true;
          if (item.res) {
            statsLoadedIdsRef.current.add(item.playerId);
            updates.set(item.playerId, item.res);
          }
        }

        completed += chunk.length;
        const isDone = completed >= total || hitRateLimit;
        if (!isDone) await sleepMs(BATCH_CHUNK_DELAY_MS);

        setSnapshot((prev) => {
          let changed = false;
          let statsCount = 0;
          const nextPlayers = prev.players.map((rec) => {
            const statsRes = updates.get(rec.identity.playerId);
            if (statsRes) {
              const updated = applyPlayerStatsToRecord(rec, statsRes);
              if (updated !== rec) changed = true;
              if (updated.playerStatsBySurface?.All) statsCount++;
              return updated;
            }
            if (rec.playerStatsBySurface?.All) statsCount++;
            return rec;
          });

          return {
            ...prev,
            players: changed ? nextPlayers : prev.players,
            playerStatsCount: statsCount,
            statsBatchProgress: { completed, total, isLoading: !isDone, tour },
            revision: changed ? prev.revision + 1 : prev.revision,
          };
        });

        if (hitRateLimit) {
          rateLimitedRef.current = true;
          return;
        }
      }
    },
    []
  );

  const loadPlayerHistory = useCallback(
    async (
      playerId: string,
      forceRefresh = false,
      mode: 'lite' | 'full' = 'full'
    ): Promise<'ok' | 'rate_limited' | 'skipped' | 'error'> => {
      if (!apiAvailableRef.current) return 'skipped';
      if (!forceRefresh) {
        if (mode === 'full' && fullHistoryLoadedIdsRef.current.has(playerId)) return 'skipped';
        if (mode === 'lite' && historyLoadedIdsRef.current.has(playerId)) return 'skipped';
      }
      if (historyInFlightIdsRef.current.has(playerId)) return 'skipped';
      const rawId = extractRawTennisStatsId(playerId);
      if (!rawId) return 'skipped';

      historyInFlightIdsRef.current.add(playerId);
      setSnapshot((prev) => ({
        ...prev,
        historyLoadingIds: prev.historyLoadingIds?.includes(playerId)
          ? prev.historyLoadingIds
          : [...(prev.historyLoadingIds ?? []), playerId],
      }));

      try {
        const histRes = await getPlayerMatchHistory(rawId, MATCH_HISTORY_LIMIT, {
          forceRefresh,
          mode,
        });
        historyLoadedIdsRef.current.add(playerId);
        if (mode === 'full') fullHistoryLoadedIdsRef.current.add(playerId);
        setSnapshot((prev) => {
          const knownNames = new Map<string, string>();
          for (const p of prev.players) {
            knownNames.set(p.identity.playerId, p.identity.officialName);
          }
          let changed = false;
          const nextPlayers = prev.players.map((rec) => {
            if (rec.identity.playerId !== playerId) return rec;
            const updated = applyMatchHistoryToRecord(rec, histRes, knownNames);
            if (updated !== rec) changed = true;
            return updated;
          });
          const nextLoading = (prev.historyLoadingIds ?? []).filter((id) => id !== playerId);
          return {
            ...prev,
            players: changed ? nextPlayers : prev.players,
            historyLoadingIds: nextLoading,
            revision: changed ? prev.revision + 1 : prev.revision,
          };
        });
        return 'ok';
      } catch (err) {
        setSnapshot((prev) => ({
          ...prev,
          historyLoadingIds: (prev.historyLoadingIds ?? []).filter((id) => id !== playerId),
        }));
        if (err instanceof TennisStatsApiError && err.status === 429) {
          return 'rate_limited';
        }
        return 'error';
      } finally {
        historyInFlightIdsRef.current.delete(playerId);
      }
    },
    []
  );

  const runHistoryBatch = useCallback(
    async (
      basePlayers: PlayerRecord[],
      tour: RapidTour,
      forceRefresh = false,
      priorityPlayerIds: string[] = []
    ) => {
      const tourPlayers = basePlayers.filter((p) => p.identity.tour === tour);
      const rankedTop = [...tourPlayers]
        .sort((a, b) => a.identity.latestRank - b.identity.latestRank)
        .slice(0, HISTORY_PRELOAD_TARGET);

      const seen = new Set<string>();
      const candidates: PlayerRecord[] = [];
      for (const pid of priorityPlayerIds) {
        if (seen.has(pid)) continue;
        const found = tourPlayers.find((p) => p.identity.playerId === pid);
        if (found) {
          seen.add(pid);
          candidates.push(found);
        }
      }
      for (const p of rankedTop) {
        if (seen.has(p.identity.playerId)) continue;
        seen.add(p.identity.playerId);
        candidates.push(p);
      }

      const capped = candidates.slice(0, Math.max(HISTORY_PRELOAD_TARGET, priorityPlayerIds.length));
      const pending = capped.filter((p) => {
        if (!extractRawTennisStatsId(p.identity.playerId)) return false;
        if (forceRefresh) return true;
        return !historyLoadedIdsRef.current.has(p.identity.playerId);
      });

      const total = capped.filter((p) => Boolean(extractRawTennisStatsId(p.identity.playerId))).length;
      let completed = total - pending.length;

      if (total === 0 || pending.length === 0) {
        setSnapshot((prev) => ({
          ...prev,
          historyBatchProgress: { completed: total, total, isLoading: false, tour },
        }));
        return;
      }

      const runId = ++historyBatchRunIdRef.current;
      setSnapshot((prev) => ({
        ...prev,
        historyBatchProgress: { completed, total, isLoading: true, tour },
      }));

      for (let i = 0; i < pending.length; i += HISTORY_PRELOAD_CONCURRENCY) {
        if (historyBatchRunIdRef.current !== runId) return;
        const chunk = pending.slice(i, i + HISTORY_PRELOAD_CONCURRENCY);
        const statuses = await Promise.all(
          chunk.map((p) => loadPlayerHistory(p.identity.playerId, forceRefresh, 'lite'))
        );
        if (historyBatchRunIdRef.current !== runId) return;
        const hitRateLimit = statuses.includes('rate_limited');
        completed = Math.min(total, completed + chunk.length);
        const isDone = completed >= total || hitRateLimit;
        setSnapshot((prev) => ({
          ...prev,
          historyBatchProgress: { completed, total, isLoading: !isDone, tour },
        }));
        if (hitRateLimit) {
          rateLimitedRef.current = true;
          return;
        }
        if (!isDone) await sleepMs(BATCH_CHUNK_DELAY_MS);
      }
    },
    [loadPlayerHistory]
  );

  const syncData = useCallback(async (forceRefresh = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    rateLimitedRef.current = false;

    if (forceRefresh) {
      batchRunIdRef.current++;
      historyBatchRunIdRef.current++;
      clearTennisStatsCache();
      enrichedIdsRef.current.clear();
      statsLoadedIdsRef.current.clear();
      historyLoadedIdsRef.current.clear();
      fullHistoryLoadedIdsRef.current.clear();
      historyInFlightIdsRef.current.clear();
    }

    setSnapshot((prev) => ({
      ...prev,
      status: 'syncing',
      lastError: null,
      apiWarning: null,
      apiWarningKind: null,
      statusMessage: 'Conectando con TennisStats...',
    }));

    // Strict live-only mode: NO silent fallbacks or mock datasets.
    try {
      const [
        upcomingRes,
        atpRankingsRes,
        wtaRankingsRes,
        spotlightDetailsRes,
        spotlightStatsRes,
      ] = await Promise.all([
        getUpcomingMatches({ forceRefresh }),
        getPlayerRankings('atp', { forceRefresh }).catch(() => null),
        getPlayerRankings('wta', { forceRefresh }).catch(() => null),
        getPlayerDetails(SPOTLIGHT_PLAYER_ID, { forceRefresh }),
        getPlayerStats(SPOTLIGHT_PLAYER_ID, { forceRefresh }).catch(() => null),
      ]);

      const parsed = parseTennisStatsSnapshot(
        { updatedAt: new Date().toISOString(), overview: upcomingRes },
        Date.now()
      );
      let mergedPlayers = mergePlayerRankingsIntoRecords(
        parsed.players,
        atpRankingsRes,
        wtaRankingsRes
      );

      const spotlightPlayer = extractSpotlightPlayer(spotlightDetailsRes);
      let spotlightStats: PlayerRecord['playerStatsBySurface'] | null = null;
      let spotlightRecord = buildRecordFromPlayerDetails(spotlightDetailsRes);

      if (spotlightRecord) {
        const existingIdx = mergedPlayers.findIndex(
          (p) =>
            p.identity.playerId === spotlightRecord!.identity.playerId ||
            p.identity.officialName.toLowerCase() ===
              spotlightRecord!.identity.officialName.toLowerCase()
        );
        if (existingIdx >= 0) {
          let updated = applyPlayerDetailsToRecord(
            mergedPlayers[existingIdx],
            spotlightDetailsRes
          );
          if (spotlightStatsRes) {
            updated = applyPlayerStatsToRecord(updated, spotlightStatsRes);
          }
          spotlightStats = updated.playerStatsBySurface ?? null;
          mergedPlayers = mergedPlayers.map((p, idx) => (idx === existingIdx ? updated : p));
          enrichedIdsRef.current.add(updated.identity.playerId);
        } else {
          if (spotlightStatsRes) {
            spotlightRecord = applyPlayerStatsToRecord(spotlightRecord, spotlightStatsRes);
          }
          spotlightStats = spotlightRecord.playerStatsBySurface ?? null;
          mergedPlayers = [spotlightRecord, ...mergedPlayers].sort(
            (a, b) => a.identity.latestRank - b.identity.latestRank
          );
          enrichedIdsRef.current.add(spotlightRecord.identity.playerId);
        }
      }

      const realStatsCount = mergedPlayers.filter((p) => Boolean(p.playerStatsBySurface?.All)).length;
      apiAvailableRef.current = true;
      const syncedAt = Date.now();
      setNowMs(syncedAt);

      setSnapshot((prev) => ({
        status: 'live',
        sourceMode: 'api',
        players: mergedPlayers,
        featuredMatches: parsed.featuredMatches,
        news: parsed.news,
        tournaments: parsed.tournaments,
        lastUpdatedAt: syncedAt,
        lastError: null,
        statusMessage: `Conectado a TennisStats · ${parsed.matchCount} partidos (${parsed.liveMatchCount} en vivo) · ${parsed.tournamentCount} torneos`,
        configured: true,
        loadedYears: { ATP: [2026, 2027], WTA: [2026, 2027] },
        matchCount: parsed.matchCount,
        liveMatchCount: parsed.liveMatchCount,
        tournamentCount: parsed.tournamentCount,
        playerStatsCount: realStatsCount,
        apiConnected: true,
        apiWarning: null,
        apiWarningKind: null,
        spotlightPlayer,
        spotlightStats,
        statsBatchProgress: {
          completed: mergedPlayers.filter(
            (p) => p.identity.tour === 'ATP' && Boolean(p.playerStatsBySurface?.All)
          ).length,
          total: Math.min(
            STATS_BATCH_TARGET,
            mergedPlayers.filter((p) => p.identity.tour === 'ATP').length
          ),
          isLoading: true,
          tour: 'ATP',
        },
        historyBatchProgress: {
          completed: mergedPlayers.filter(
            (p) =>
              p.identity.tour === 'ATP' &&
              historyLoadedIdsRef.current.has(p.identity.playerId)
          ).length,
          total: Math.min(
            HISTORY_PRELOAD_TARGET,
            mergedPlayers.filter((p) => p.identity.tour === 'ATP').length
          ),
          isLoading: true,
          tour: 'ATP',
        },
        revision: prev.revision + 1,
      }));

      // Load spotlight player (Alcaraz) full 25-match history first so Players charts have full box scores,
      // then run the 50-player stats batch, followed sequentially by the lite streak history batch
      // (1 upstream call per player instead of ~45 — avoids triggering TennisStats rate limits).
      const spotlightPlayerId = spotlightRecord?.identity.playerId ?? `TS:ATP:${SPOTLIGHT_PLAYER_ID}`;
      void loadPlayerHistory(spotlightPlayerId, forceRefresh, 'full')
        .then(() => runStatsBatch(mergedPlayers, 'ATP', forceRefresh))
        .then(() => runHistoryBatch(mergedPlayers, 'ATP', forceRefresh));
    } catch (err) {
      apiAvailableRef.current = false;
      const kind: 'cors' | 'unconfigured' | 'http' =
        err instanceof TennisStatsApiError
          ? err.kind === 'invalid_response'
            ? 'http'
            : err.kind
          : 'http';
      const exactError =
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con la API de TennisStats.';
      setSnapshot((prev) => ({
        status: 'error',
        sourceMode: 'none',
        players: [],
        featuredMatches: [],
        news: [],
        tournaments: [],
        lastUpdatedAt: Date.now(),
        lastError: exactError,
        statusMessage: exactError,
        configured: kind !== 'unconfigured',
        loadedYears: { ATP: [], WTA: [] },
        matchCount: 0,
        liveMatchCount: 0,
        tournamentCount: 0,
        playerStatsCount: 0,
        apiConnected: false,
        apiWarning: exactError,
        apiWarningKind: kind,
        spotlightPlayer: null,
        spotlightStats: null,
        statsBatchProgress: { completed: 0, total: 0, isLoading: false, tour: 'ATP' },
        historyBatchProgress: { completed: 0, total: 0, isLoading: false, tour: 'ATP' },
        revision: prev.revision + 1,
      }));
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  const refreshNow = useCallback(async () => {
    await syncData(true);
  }, [syncData]);

  const enrichPlayer = useCallback(async (playerId: string) => {
    if (!apiAvailableRef.current) return;
    const rawId = extractRawTennisStatsId(playerId);
    if (!rawId) return;

    // Always ensure the player's full 25-match history (box scores + rival ranks) is loaded when inspected
    if (!fullHistoryLoadedIdsRef.current.has(playerId)) {
      void loadPlayerHistory(playerId, false, 'full');
    }

    if (enrichedIdsRef.current.has(playerId)) return;
    enrichedIdsRef.current.add(playerId);
    try {
      const profile = await getCombinedPlayerProfile(rawId);
      const detailsRes = profile.details;
      const statsRes = profile.stats;
      if (!detailsRes && !statsRes) return;

      setSnapshot((prev) => {
        let changed = false;
        let statsDelta = 0;
        const nextPlayers = prev.players.map((rec) => {
          if (rec.identity.playerId !== playerId) return rec;
          let updated = rec;
          if (detailsRes) updated = applyPlayerDetailsToRecord(updated, detailsRes);
          if (statsRes) {
            const hadStats = Boolean(updated.playerStatsBySurface);
            updated = applyPlayerStatsToRecord(updated, statsRes);
            if (!hadStats && updated.playerStatsBySurface) statsDelta++;
          }
          if (updated !== rec) changed = true;
          return updated;
        });
        if (!changed) return prev;
        return {
          ...prev,
          players: nextPlayers,
          playerStatsCount: (prev.playerStatsCount ?? 0) + statsDelta,
          revision: prev.revision + 1,
        };
      });
    } catch {
      enrichedIdsRef.current.delete(playerId);
    }
  }, [loadPlayerHistory]);

  const fetchPlayerRawJson = useCallback(
    async (playerId: string): Promise<RawPlayerJsonBundle | null> => {
      const rawId = extractRawTennisStatsId(playerId);
      if (!rawId) return null;
      return getRawPlayerJson(rawId);
    },
    []
  );

  const applyMatchUpdate = useCallback((update: IncomingMatchUpdate) => {
    setSnapshot((prev) => {
      const updatedPlayers = mergeLiveMatchIntoPlayers(prev.players, update);
      if (updatedPlayers === prev.players) return prev;
      const ts = Date.now();
      return {
        ...prev,
        players: updatedPlayers,
        lastUpdatedAt: ts,
        revision: prev.revision + 1,
      };
    });
  }, []);

  const ensureTourStatsLoaded = useCallback(
    (tour: RapidTour) => {
      if (!apiAvailableRef.current || rateLimitedRef.current) return;
      const currentPlayers = snapshotPlayersRef.current;
      if (currentPlayers.length === 0) return;
      void runStatsBatch(currentPlayers, tour, false).then(() => {
        if (!rateLimitedRef.current) {
          return runHistoryBatch(currentPlayers, tour, false);
        }
      });
    },
    [runStatsBatch, runHistoryBatch]
  );

  const ensureVisibleStatsLoaded = useCallback(
    (tour: RapidTour, playerIds: string[]) => {
      if (!apiAvailableRef.current || rateLimitedRef.current) return;
      const currentPlayers = snapshotPlayersRef.current;
      if (currentPlayers.length === 0 || playerIds.length === 0) return;

      const rankedTopIds = new Set(
        currentPlayers
          .filter((p) => p.identity.tour === tour)
          .sort((a, b) => a.identity.latestRank - b.identity.latestRank)
          .slice(0, STATS_BATCH_TARGET)
          .map((p) => p.identity.playerId)
      );

      // Page 1 top-50 is owned sequentially by syncData / ensureTourStatsLoaded.
      // Only trigger an explicit batch when viewing players outside the default top-50 (e.g. Page 2 or filtered).
      const hasNonDefaultIds = playerIds.some((pid) => {
        if (!extractRawTennisStatsId(pid)) return false;
        if (statsLoadedIdsRef.current.has(pid)) return false;
        const rec = currentPlayers.find((p) => p.identity.playerId === pid);
        if (!rec || rec.playerStatsBySurface?.All) return false;
        return !rankedTopIds.has(pid);
      });
      if (!hasNonDefaultIds) return;
      void runStatsBatch(currentPlayers, tour, false, playerIds).then(() => {
        if (!rateLimitedRef.current) {
          return runHistoryBatch(currentPlayers, tour, false, playerIds);
        }
      });
    },
    [runStatsBatch, runHistoryBatch]
  );

  const ensureVisibleHistoryLoaded = useCallback(
    (tour: RapidTour, playerIds: string[]) => {
      if (!apiAvailableRef.current || rateLimitedRef.current) return;
      const currentPlayers = snapshotPlayersRef.current;
      if (currentPlayers.length === 0 || playerIds.length === 0) return;

      const rankedTopIds = new Set(
        currentPlayers
          .filter((p) => p.identity.tour === tour)
          .sort((a, b) => a.identity.latestRank - b.identity.latestRank)
          .slice(0, HISTORY_PRELOAD_TARGET)
          .map((p) => p.identity.playerId)
      );

      const missingOutsideDefault = playerIds.some((pid) => {
        if (!extractRawTennisStatsId(pid)) return false;
        if (historyLoadedIdsRef.current.has(pid) || historyInFlightIdsRef.current.has(pid)) {
          return false;
        }
        return !rankedTopIds.has(pid);
      });
      if (!missingOutsideDefault) return;
      void runHistoryBatch(currentPlayers, tour, false, playerIds);
    },
    [runHistoryBatch]
  );

  useEffect(() => {
    void syncData(false);
  }, [syncData]);

  return {
    ...snapshot,
    isSyncing: snapshot.status === 'syncing',
    secondsAgoLabel: formatElapsedSinceUpdate(snapshot.lastUpdatedAt, nowMs),
    lastUpdatedTimeLabel: formatTimeLabel(snapshot.lastUpdatedAt),
    refreshNow,
    enrichPlayer,
    getPlayerRawJson: fetchPlayerRawJson,
    ensureTourStatsLoaded,
    ensureVisibleStatsLoaded,
    ensureVisibleHistoryLoaded,
    applyMatchUpdate,
  };
}
