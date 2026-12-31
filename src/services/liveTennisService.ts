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
import {
  loadLocalTennisStats,
  parseTennisStatsSnapshot,
} from './tennisStatsLocalService';
import {
  applyPlayerDetailsToRecord,
  applyPlayerStatsToRecord,
  clearTennisStatsCache,
  extractRawTennisStatsId,
  getPlayerDetails,
  getPlayerList,
  getPlayerStats,
  getUpcomingMatches,
  mergePlayerListIntoRecords,
  TennisStatsApiError,
} from './tennisStatsService';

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
    revision: 0,
  }));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const inFlightRef = useRef(false);
  const enrichedIdsRef = useRef<Set<string>>(new Set());
  const apiAvailableRef = useRef(false);

  const syncData = useCallback(async (forceRefresh = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    if (forceRefresh) {
      clearTennisStatsCache();
      enrichedIdsRef.current.clear();
    }

    setSnapshot((prev) => ({
      ...prev,
      status: 'syncing',
      lastError: null,
      statusMessage: forceRefresh
        ? 'Sincronizando datos con TennisStats...'
        : prev.players.length > 0
        ? prev.statusMessage
        : 'Conectando con TennisStats...',
    }));

    let fallbackWarning: string | null = null;
    let fallbackKind: 'cors' | 'unconfigured' | 'http' | null = null;

    // 1. Try live TennisStats API through secure server proxy (no browser CORS, key stays server-side)
    try {
      const [upcomingRes, playerListRes] = await Promise.all([
        getUpcomingMatches({ forceRefresh }),
        getPlayerList(1, { forceRefresh }).catch(() => null),
      ]);

      const parsed = parseTennisStatsSnapshot(
        { updatedAt: new Date().toISOString(), overview: upcomingRes },
        Date.now()
      );
      const mergedPlayers = playerListRes
        ? mergePlayerListIntoRecords(parsed.players, playerListRes)
        : parsed.players;

      apiAvailableRef.current = true;
      const syncedAt = Date.now();
      setNowMs(syncedAt);
      const statsLabel =
        parsed.playerStatsCount > 0
          ? ` · ${parsed.playerStatsCount} con stats L12`
          : '';
      setSnapshot((prev) => ({
        status: 'live',
        sourceMode: 'api',
        players: mergedPlayers,
        featuredMatches: parsed.featuredMatches,
        news: parsed.news,
        tournaments: parsed.tournaments,
        lastUpdatedAt: syncedAt,
        lastError: null,
        statusMessage: `TennisStats API · ${parsed.matchCount} partidos (${parsed.liveMatchCount} en vivo) · ${parsed.tournamentCount} torneos${statsLabel}`,
        configured: true,
        loadedYears: { ATP: [2026, 2027], WTA: [2026, 2027] },
        matchCount: parsed.matchCount,
        liveMatchCount: parsed.liveMatchCount,
        tournamentCount: parsed.tournamentCount,
        playerStatsCount: parsed.playerStatsCount,
        apiConnected: true,
        apiWarning: null,
        apiWarningKind: null,
        revision: prev.revision + 1,
      }));
      inFlightRef.current = false;
      return;
    } catch (err) {
      apiAvailableRef.current = false;
      if (err instanceof TennisStatsApiError) {
        fallbackKind = err.kind === 'invalid_response' ? 'http' : err.kind;
        fallbackWarning = err.message;
      } else {
        fallbackKind = 'http';
        fallbackWarning =
          err instanceof Error
            ? err.message
            : 'No se pudo conectar con la API de TennisStats.';
      }
    }

    // 2. Safe fallback: GitHub raw JSON -> local /data/tennisstats.json
    try {
      const local = await loadLocalTennisStats();
      const syncedAt = Date.now();
      setNowMs(syncedAt);
      const originLabel =
        local.sourceOrigin === 'remote'
          ? 'TennisStats GitHub raw'
          : 'TennisStats JSON local';
      const statsLabel =
        local.playerStatsCount > 0
          ? ` · ${local.playerStatsCount} con stats L12`
          : '';
      setSnapshot((prev) => ({
        status: 'local',
        sourceMode: 'local',
        players: local.players,
        featuredMatches: local.featuredMatches,
        news: local.news,
        tournaments: local.tournaments,
        lastUpdatedAt: local.fetchedAt,
        lastError: null,
        statusMessage: `${originLabel} · ${local.matchCount} partidos (${local.liveMatchCount} en vivo) · ${local.tournamentCount} torneos${statsLabel}`,
        configured: fallbackKind !== 'unconfigured',
        loadedYears: { ATP: [2026, 2027], WTA: [2026, 2027] },
        matchCount: local.matchCount,
        liveMatchCount: local.liveMatchCount,
        tournamentCount: local.tournamentCount,
        playerStatsCount: local.playerStatsCount,
        apiConnected: false,
        apiWarning: fallbackWarning,
        apiWarningKind: fallbackKind,
        revision: prev.revision + 1,
      }));
    } catch (fallbackErr) {
      const msg =
        fallbackErr instanceof Error
          ? fallbackErr.message
          : fallbackWarning ?? 'No se pudo cargar TennisStats ni el respaldo local.';
      setSnapshot((prev) => ({
        ...prev,
        status: 'error',
        sourceMode: 'none',
        lastError: msg,
        apiConnected: false,
        apiWarning: fallbackWarning ?? msg,
        apiWarningKind: fallbackKind ?? 'http',
        statusMessage: `Error de sincronización: ${msg}`,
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
    if (enrichedIdsRef.current.has(playerId)) return;
    const rawId = extractRawTennisStatsId(playerId);
    if (!rawId) return;

    enrichedIdsRef.current.add(playerId);
    try {
      const [detailsRes, statsRes] = await Promise.all([
        getPlayerDetails(rawId).catch(() => null),
        getPlayerStats(rawId).catch(() => null),
      ]);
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
  }, []);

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
    applyMatchUpdate,
  };
}
