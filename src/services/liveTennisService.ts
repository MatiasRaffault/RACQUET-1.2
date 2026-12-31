import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  loadSackmannData,
  mergeLivePlayersOntoSackmann,
} from './sackmannService';

export const LIVE_POLL_INTERVAL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 12_000;

export type LiveSyncStatus = 'unconfigured' | 'syncing' | 'sackmann' | 'live' | 'error';
export type DataSourceMode = 'none' | 'sackmann' | 'live' | 'hybrid';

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
  refreshNow: () => Promise<void>;
  applyMatchUpdate: (update: IncomingMatchUpdate) => void;
}

/**
 * Centralized hybrid reactive hook:
 * 1) Loads real public Tennis Abstract CSVs (Jeff Sackmann on GitHub) with memory/localStorage cache.
 * 2) If VITE_TENNIS_API_URL + VITE_TENNIS_API_KEY are set, polls every 60s and merges live matches
 *    on top of Sackmann deduplicating by date + players.
 * Never falls back to simulated/mock datasets.
 */
export function useLiveTennisData(): UseLiveTennisDataResult {
  const config = useMemo(() => readLiveTennisApiConfig(), []);
  const [snapshot, setSnapshot] = useState<LiveDataSnapshot>(() => ({
    status: 'syncing',
    sourceMode: 'none',
    players: [],
    featuredMatches: [],
    news: [],
    tournaments: [],
    lastUpdatedAt: null,
    lastError: null,
    statusMessage: 'Cargando Tennis Abstract (GitHub)...',
    configured: Boolean(config),
    loadedYears: { ATP: [], WTA: [] },
    matchCount: 0,
    revision: 0,
  }));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const inFlightRef = useRef(false);
  const sackmannBaseRef = useRef<{
    players: PlayerRecord[];
    tournaments: TournamentInfo[];
    loadedYears: Record<RapidTour, number[]>;
    matchCount: number;
    fetchedAt: number;
  } | null>(null);

  const syncAll = useCallback(async (forceSackmannRefresh = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    const activeConfig = readLiveTennisApiConfig();

    setSnapshot((prev) => ({
      ...prev,
      status: prev.players.length > 0 ? prev.status : 'syncing',
      configured: Boolean(activeConfig),
      lastError: null,
      statusMessage:
        prev.players.length > 0
          ? prev.statusMessage
          : 'Cargando Tennis Abstract (GitHub)...',
    }));

    try {
      // Step 1: Ensure real Tennis Abstract base is loaded (memory/localStorage cache first)
      let baseError: string | null = null;
      if (!sackmannBaseRef.current || forceSackmannRefresh) {
        try {
          const sackmann = await loadSackmannData({ forceRefresh: forceSackmannRefresh });
          sackmannBaseRef.current = {
            players: sackmann.players,
            tournaments: sackmann.tournaments,
            loadedYears: sackmann.loadedYears,
            matchCount: sackmann.matchCount,
            fetchedAt: sackmann.fetchedAt,
          };
        } catch (err) {
          baseError =
            err instanceof Error
              ? err.message
              : 'No se pudo cargar Tennis Abstract desde GitHub.';
        }
      }

      const base = sackmannBaseRef.current;

      // Step 2: If live API is configured, fetch live/recent data and merge on top
      if (activeConfig) {
        try {
          const live = await fetchLiveTennisSnapshot(activeConfig);
          const mergedPlayers = base
            ? mergeLivePlayersOntoSackmann(base.players, live.players)
            : live.players;
          const mergedTournaments =
            live.tournaments.length > 0 ? live.tournaments : base?.tournaments ?? [];
          const mode: DataSourceMode = base ? 'hybrid' : 'live';
          setNowMs(live.fetchedAt);
          setSnapshot((prev) => ({
            status: 'live',
            sourceMode: mode,
            players: mergedPlayers,
            featuredMatches: live.featuredMatches,
            news: live.news,
            tournaments: mergedTournaments,
            lastUpdatedAt: live.fetchedAt,
            lastError: null,
            statusMessage:
              mode === 'hybrid'
                ? `En vivo + Tennis Abstract (${(base?.matchCount ?? 0).toLocaleString()} partidos)`
                : 'En vivo',
            configured: true,
            loadedYears: base?.loadedYears ?? { ATP: [], WTA: [] },
            matchCount: (base?.matchCount ?? 0) + live.players.reduce((s, p) => s + p.matches.length, 0),
            revision: prev.revision + 1,
          }));
          return;
        } catch (err) {
          const liveErr =
            err instanceof Error ? err.message : 'Error al sincronizar API en vivo.';
          if (base && base.players.length > 0) {
            const yearsStr = [...new Set([...base.loadedYears.ATP, ...base.loadedYears.WTA])]
              .sort((a, b) => b - a)
              .join(', ');
            setNowMs(Date.now());
            setSnapshot((prev) => ({
              status: 'sackmann',
              sourceMode: 'sackmann',
              players: base.players,
              featuredMatches: prev.featuredMatches,
              news: prev.news,
              tournaments: base.tournaments,
              lastUpdatedAt: base.fetchedAt,
              lastError: liveErr,
              statusMessage: `Tennis Abstract · Datos reales (${yearsStr || 'histórico'}) · API en vivo pendiente: ${liveErr}`,
              configured: true,
              loadedYears: base.loadedYears,
              matchCount: base.matchCount,
              revision: prev.revision + 1,
            }));
            return;
          }
          setSnapshot((prev) => ({
            ...prev,
            status: 'error',
            sourceMode: 'none',
            lastError: liveErr,
            statusMessage: `Error de sincronización: ${liveErr}`,
          }));
          return;
        }
      }

      // Step 3: No live API configured — run 100% on real Tennis Abstract data
      if (base && base.players.length > 0) {
        const yearsStr = [...new Set([...base.loadedYears.ATP, ...base.loadedYears.WTA])]
          .sort((a, b) => b - a)
          .join(', ');
        setNowMs(Date.now());
        setSnapshot((prev) => ({
          status: 'sackmann',
          sourceMode: 'sackmann',
          players: base.players,
          featuredMatches: [],
          news: [],
          tournaments: base.tournaments,
          lastUpdatedAt: base.fetchedAt,
          lastError: null,
          statusMessage: `Tennis Abstract · Datos reales (${yearsStr || 'histórico'} · ${base.matchCount.toLocaleString()} partidos)`,
          configured: false,
          loadedYears: base.loadedYears,
          matchCount: base.matchCount,
          revision: prev.revision + 1,
        }));
        return;
      }

      // Strict zero-mock: neither source returned data
      setSnapshot((prev) => ({
        ...prev,
        status: 'error',
        sourceMode: 'none',
        lastError: baseError ?? 'Sin dato en vivo / Esperando sincronización',
        statusMessage:
          baseError ?? 'Sin dato en vivo / Esperando sincronización',
      }));
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  const refreshNow = useCallback(async () => {
    await syncAll(true);
  }, [syncAll]);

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

  // Initial load of Tennis Abstract (+ live API if configured) and 60s auto-polling for live API
  useEffect(() => {
    void syncAll(false);
    if (!config) return;
    const pollId = window.setInterval(() => {
      void syncAll(false);
    }, LIVE_POLL_INTERVAL_MS);
    return () => window.clearInterval(pollId);
  }, [config, syncAll]);

  // 1s ticker to keep "Actualizado hace Xs" accurate when live API is active
  useEffect(() => {
    if (snapshot.status !== 'live' || !snapshot.lastUpdatedAt) return;
    const tickId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1_000);
    return () => window.clearInterval(tickId);
  }, [snapshot.status, snapshot.lastUpdatedAt]);

  return {
    ...snapshot,
    isSyncing: snapshot.status === 'syncing',
    secondsAgoLabel: formatElapsedSinceUpdate(snapshot.lastUpdatedAt, nowMs),
    refreshNow,
    applyMatchUpdate,
  };
}
