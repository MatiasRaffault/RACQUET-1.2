import type { PlayerIdentity, PlayerRecord, RapidTour } from '../types/rapid';
import {
  buildPlayerStatsBySurface,
  ISO2_TO_COUNTRY_NAME,
  normalizeCountryCode,
  UNRANKED_SENTINEL,
} from './tennisStatsLocalService';

export const TENNISSTATS_PROXY_BASE = '/api/tennisstats';
export const TENNISSTATS_CACHE_TTL_MS = 15 * 60 * 1000;
const STORAGE_PREFIX = 'racquet_ts_cache_v1:';

export type TennisStatsErrorKind = 'cors' | 'unconfigured' | 'http' | 'invalid_response';

export class TennisStatsApiError extends Error {
  readonly kind: TennisStatsErrorKind;
  readonly status?: number;

  constructor(kind: TennisStatsErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'TennisStatsApiError';
    this.kind = kind;
    this.status = status;
  }
}

export interface TennisStatsRequestOptions {
  /** Bypass the 15-minute memory/localStorage cache and fetch fresh data */
  forceRefresh?: boolean;
  /** Optional custom fetch implementation for unit testing */
  fetchImpl?: typeof fetch;
  /** Optional period for /player-stats (defaults to 'last12') */
  period?: 'last12' | 'ytd' | 'career' | 'last6' | 'all' | '2025' | '2026' | '2027';
}

export interface TennisStatsStatusResponse {
  ok: boolean;
  configured: boolean;
  cacheTtlMs: number;
  cachedEntries?: number;
}

export interface TennisStatsPlayerListItem {
  id?: number | string;
  player_id?: number | string;
  player_name?: string | null;
  slug?: string | null;
  name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  birthday_unix?: number | null;
  country_iso?: string | null;
  country_short?: string | null;
  country?: string | null;
  nationality?: string | null;
  gender?: string | null;
  tour?: string | null;
  rank?: number | string | null;
  ranking?: number | string | null;
  career_highest_rank?: number | string | null;
  points?: number | string | null;
  age?: number | string | null;
  height?: number | string | null;
  weight?: number | string | null;
  turned_pro?: number | string | null;
  main_hand?: string | null;
  backhand?: string | null;
  plays?: string | null;
  hand?: string | null;
  prize_total?: number | null;
  prize_single_career?: number | null;
  prize_double_career?: number | null;
  prize_money_ytd?: number | null;
  prize_single_ytd?: number | null;
  prize_double_ytd?: number | null;
  mostly_plays?: string | null;
  form_points_last_12?: number | null;
  form_points_calendar?: number | null;
  [key: string]: unknown;
}

export interface TennisStatsPlayerListResponse {
  success?: boolean;
  pager?: {
    current_page?: number;
    max_page?: number;
    results_per_page?: number;
    total_results?: number;
  };
  data?: TennisStatsPlayerListItem[];
  players?: TennisStatsPlayerListItem[];
  message?: string;
  [key: string]: unknown;
}

export interface TennisStatsPlayerDetailsResponse {
  success?: boolean;
  data?: Record<string, unknown>;
  message?: string;
  [key: string]: unknown;
}

export interface TennisStatsPlayerStatsResponse {
  success?: boolean;
  data?: Record<string, unknown> | Array<Record<string, unknown>> | null;
  message?: string;
  [key: string]: unknown;
}

export interface TennisStatsUpcomingMatchesResponse {
  success?: boolean;
  pager?: {
    current_page?: number;
    max_page?: number;
    results_per_page?: number;
    total_results?: number;
  };
  data?: unknown[];
  message?: string;
  [key: string]: unknown;
}

interface CacheEnvelope<T> {
  savedAt: number;
  expiresAt: number;
  data: T;
}

const memoryCache = new Map<string, CacheEnvelope<unknown>>();

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted iframes
  }
  return null;
}

function readCache<T>(key: string): T | null {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem) {
    if (now <= mem.expiresAt) {
      return mem.data as T;
    }
    memoryCache.delete(key);
  }

  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed || typeof parsed.expiresAt !== 'number' || now > parsed.expiresAt) {
      storage.removeItem(`${STORAGE_PREFIX}${key}`);
      return null;
    }
    memoryCache.set(key, parsed);
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, data: T): void {
  const now = Date.now();
  const env: CacheEnvelope<T> = {
    savedAt: now,
    expiresAt: now + TENNISSTATS_CACHE_TTL_MS,
    data,
  };
  memoryCache.set(key, env);

  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(env));
  } catch {
    // Ignore quota exceeded errors; memory cache still holds the entry
  }
}

export function clearTennisStatsCache(): void {
  memoryCache.clear();
  const storage = getStorage();
  if (!storage) return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) {
      storage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }
}

function isCorsNetworkError(err: unknown): boolean {
  if (!(err instanceof TypeError)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('load failed') ||
    msg.includes('cors')
  );
}

async function fetchCachedJson<T>(
  cacheKey: string,
  pathWithQuery: string,
  options: TennisStatsRequestOptions = {}
): Promise<T> {
  const { forceRefresh = false, fetchImpl = fetch } = options;

  if (!forceRefresh) {
    const cached = readCache<T>(cacheKey);
    if (cached !== null) {
      return cached;
    }
  }

  const sep = pathWithQuery.includes('?') ? '&' : '?';
  const url = forceRefresh
    ? `${TENNISSTATS_PROXY_BASE}${pathWithQuery}${sep}refresh=1`
    : `${TENNISSTATS_PROXY_BASE}${pathWithQuery}`;

  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: 'GET',
      cache: forceRefresh ? 'no-store' : 'default',
      headers: { Accept: 'application/json' },
    });
  } catch (err) {
    if (isCorsNetworkError(err)) {
      throw new TennisStatsApiError(
        'cors',
        'Bloqueo de CORS o de red del navegador al consultar TennisStats. Activando respaldo seguro para mantener la app funcionando.'
      );
    }
    throw new TennisStatsApiError(
      'http',
      err instanceof Error
        ? `Error de red al consultar TennisStats: ${err.message}`
        : 'Error de red al consultar TennisStats.'
    );
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    if (!res.ok) {
      throw new TennisStatsApiError(
        res.status === 503 ? 'unconfigured' : 'http',
        `TennisStats devolvió HTTP ${res.status} (${res.statusText}).`,
        res.status
      );
    }
    throw new TennisStatsApiError(
      'invalid_response',
      'La respuesta de TennisStats no es un JSON válido.',
      res.status
    );
  }

  if (!res.ok) {
    const errObj =
      body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
    const serverMsg =
      typeof errObj?.error === 'string'
        ? errObj.error
        : `TennisStats devolvió HTTP ${res.status}.`;
    if (res.status === 503 && errObj?.configured === false) {
      throw new TennisStatsApiError('unconfigured', serverMsg, 503);
    }
    throw new TennisStatsApiError('http', serverMsg, res.status);
  }

  writeCache<T>(cacheKey, body as T);
  return body as T;
}

/** Checks whether the server-side TennisStats proxy has `TENNISSTATS_API_KEY` configured. */
export async function getTennisStatsStatus(
  fetchImpl: typeof fetch = fetch
): Promise<TennisStatsStatusResponse> {
  const res = await fetchImpl(`${TENNISSTATS_PROXY_BASE}/status`, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new TennisStatsApiError(
      'http',
      `No se pudo verificar el estado de TennisStats (HTTP ${res.status}).`,
      res.status
    );
  }
  return (await res.json()) as TennisStatsStatusResponse;
}

/** GET /player-list?page={page} via secure server proxy (15-min cache) */
export function getPlayerList(
  page = 1,
  options: TennisStatsRequestOptions = {}
): Promise<TennisStatsPlayerListResponse> {
  const safePage = Math.max(1, Math.min(200, Math.floor(page)));
  return fetchCachedJson<TennisStatsPlayerListResponse>(
    `player-list:${safePage}`,
    `/player-list?page=${safePage}`,
    options
  );
}

/** GET /player-details?id={playerId} via secure server proxy (15-min cache) */
export function getPlayerDetails(
  playerId: string | number,
  options: TennisStatsRequestOptions = {}
): Promise<TennisStatsPlayerDetailsResponse> {
  const id = encodeURIComponent(String(playerId).trim());
  return fetchCachedJson<TennisStatsPlayerDetailsResponse>(
    `player-details:${id}`,
    `/player-details?id=${id}`,
    options
  );
}

/** GET /player-stats?id={playerId}&period=last12 via secure server proxy (15-min cache) */
export function getPlayerStats(
  playerId: string | number,
  options: TennisStatsRequestOptions = {}
): Promise<TennisStatsPlayerStatsResponse> {
  const id = encodeURIComponent(String(playerId).trim());
  const period = options.period ?? 'last12';
  return fetchCachedJson<TennisStatsPlayerStatsResponse>(
    `player-stats:${id}:${period}`,
    `/player-stats?id=${id}&period=${encodeURIComponent(period)}`,
    options
  );
}

/** GET /upcoming-matches-list via secure server proxy (15-min cache) */
export function getUpcomingMatches(
  options: TennisStatsRequestOptions = {}
): Promise<TennisStatsUpcomingMatchesResponse> {
  return fetchCachedJson<TennisStatsUpcomingMatchesResponse>(
    'upcoming-matches',
    '/upcoming-matches',
    options
  );
}

/** Extracts numeric/raw TennisStats ID from internal `TS:ATP:1234` IDs or raw IDs. */
export function extractRawTennisStatsId(playerId: string | number): string | null {
  const s = String(playerId).trim();
  if (!s) return null;
  const tsMatch = s.match(/^TS:(?:ATP|WTA):([A-Za-z0-9_-]+)$/i);
  if (tsMatch) return tsMatch[1];
  if (/^\d+$/.test(s)) return s;
  return null;
}

function parsePositiveInt(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return Math.round(val);
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val.trim());
    if (Number.isFinite(parsed) && parsed > 0) return Math.round(parsed);
  }
  return null;
}

function parseHeightCm(val: unknown): number | null {
  const num =
    typeof val === 'number'
      ? val
      : typeof val === 'string' && val.trim() !== ''
      ? Number(val.trim())
      : NaN;
  if (!Number.isFinite(num) || num <= 0) return null;
  if (num < 3) return Math.round(num * 100); // TennisStats returns height in meters, e.g. "1.93"
  return Math.round(num);
}

function parseAgeFromBirthdayUnix(val: unknown): number | null {
  const unixSec =
    typeof val === 'number'
      ? val
      : typeof val === 'string' && val.trim() !== ''
      ? Number(val.trim())
      : NaN;
  if (!Number.isFinite(unixSec) || unixSec <= 0) return null;
  const ageYears = (Date.now() / 1000 - unixSec) / (365.2425 * 86400);
  if (!Number.isFinite(ageYears) || ageYears < 14 || ageYears > 60) return null;
  return Math.floor(ageYears);
}

function extractLatestRankingEntry(
  raw: unknown
): { rank: number | null; points: number | null } {
  if (!Array.isArray(raw) || raw.length === 0) return { rank: null, points: null };
  let bestTs = -Infinity;
  let bestRank: number | null = null;
  let bestPoints: number | null = null;
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const ts = typeof obj.timestamp === 'number' ? obj.timestamp : 0;
    if (ts >= bestTs) {
      bestTs = ts;
      bestRank = parsePositiveInt(obj.rank);
      bestPoints = parsePositiveInt(obj.points);
    }
  }
  return { rank: bestRank, points: bestPoints };
}

function parseHand(raw: unknown): 'R' | 'L' | 'U' {
  if (typeof raw !== 'string') return 'U';
  const s = raw.trim().toLowerCase();
  if (s.startsWith('r') || s.includes('right') || s.includes('diestr')) return 'R';
  if (s.startsWith('l') || s.includes('left') || s.includes('zurd')) return 'L';
  return 'U';
}

function resolveTourFromItem(item: Record<string, unknown>): RapidTour | null {
  const raw = String(item.tour ?? item.gender ?? item.circuit ?? '').toLowerCase();
  if (raw.includes('wta') || raw.includes('women') || raw.includes('female') || raw === 'f') {
    return 'WTA';
  }
  if (raw.includes('atp') || raw.includes('men') || raw.includes('male') || raw === 'm') {
    return 'ATP';
  }
  return null;
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

/** Merges items from `/player-list` into existing players without duplicating or fabricating stats. */
export function mergePlayerListIntoRecords(
  existing: PlayerRecord[],
  response: TennisStatsPlayerListResponse
): PlayerRecord[] {
  const items = Array.isArray(response.data)
    ? response.data
    : Array.isArray(response.players)
    ? response.players
    : [];
  if (items.length === 0) return existing;

  const byId = new Map<string, PlayerRecord>();
  const byNameTour = new Map<string, PlayerRecord>();
  for (const rec of existing) {
    byId.set(rec.identity.playerId, rec);
    const rawId = extractRawTennisStatsId(rec.identity.playerId);
    if (rawId) byId.set(rawId, rec);
    byNameTour.set(`${rec.identity.tour}:${rec.identity.officialName.toLowerCase()}`, rec);
  }

  const next = [...existing];
  let added = 0;

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const rawId = item.player_id ?? item.id;
    const fullName = String(
      item.player_name ??
        item.name ??
        item.full_name ??
        [item.first_name, item.last_name].filter(Boolean).join(' ')
    ).trim();
    if (!rawId || !fullName) continue;

    const tour = resolveTourFromItem(item) ?? 'ATP';
    const rank = parsePositiveInt(item.rank ?? item.ranking);
    const points = parsePositiveInt(item.points);
    const country = normalizeCountryCode(
      String(item.country_iso ?? item.country_short ?? item.country ?? item.nationality ?? '')
    );
    const age = parsePositiveInt(item.age) ?? parseAgeFromBirthdayUnix(item.birthday_unix);
    const heightCm = parseHeightCm(item.height);
    const hand = parseHand(item.plays ?? item.hand ?? item.main_hand);

    const existingMatch =
      byId.get(String(rawId)) ??
      byId.get(`TS:${tour}:${rawId}`) ??
      byNameTour.get(`${tour}:${fullName.toLowerCase()}`);

    if (existingMatch) {
      if (rank !== null && existingMatch.identity.latestRank === UNRANKED_SENTINEL) {
        existingMatch.identity.latestRank = rank;
      }
      if (points !== null && points > existingMatch.identity.points) {
        existingMatch.identity.points = points;
      }
      if (country && !existingMatch.identity.nationality) {
        existingMatch.identity.nationality = country;
        existingMatch.identity.countryName = ISO2_TO_COUNTRY_NAME[country] ?? country;
      }
      if (age !== null && existingMatch.identity.age === 0) {
        existingMatch.identity.age = age;
      }
      if (heightCm !== null && existingMatch.identity.heightCm === null) {
        existingMatch.identity.heightCm = heightCm;
      }
      if (hand !== 'U' && existingMatch.identity.hand === 'U') {
        existingMatch.identity.hand = hand;
      }
      continue;
    }

    const lastName = String(item.last_name ?? '').trim() || fullName.split(/\s+/).slice(-1)[0] || fullName;
    const palette =
      tour === 'ATP'
        ? { jerseyPrimary: '#0F172A', jerseySecondary: '#008BFF', accentColor: '#38BDF8' }
        : { jerseyPrimary: '#0F172A', jerseySecondary: '#00F5B8', accentColor: '#00F5B8' };

    const currentYear = new Date().getFullYear();
    const turnedProYear = parsePositiveInt(item.turned_pro);
    const validDebutYear =
      turnedProYear && turnedProYear >= 1990 && turnedProYear <= currentYear
        ? turnedProYear
        : currentYear;
    const careerYears = Math.max(1, currentYear - validDebutYear + 1);

    const identity: PlayerIdentity = {
      playerId: `TS:${tour}:${rawId}`,
      officialName: fullName,
      shortName: lastName,
      initials: makeInitials(fullName),
      nationality: country,
      countryName: ISO2_TO_COUNTRY_NAME[country] ?? country,
      tour,
      hand,
      heightCm,
      age: age ?? 0,
      latestRank: rank ?? UNRANKED_SENTINEL,
      points: points ?? 0,
      rankDelta: 0,
      careerDistinctYears: careerYears,
      careerActiveYears: careerYears,
      debutYear: validDebutYear,
      jerseyPrimary: palette.jerseyPrimary,
      jerseySecondary: palette.jerseySecondary,
      skinTone: '#D6A486',
      hairColor: '#1E293B',
      hairStyle: tour === 'WTA' ? 'ponytail' : 'short',
      accentColor: palette.accentColor,
      kitBrand: 'nike',
      formPointsLast12:
        typeof item.form_points_last_12 === 'number' ? item.form_points_last_12 : null,
      formPointsCalendar:
        typeof item.form_points_calendar === 'number' ? item.form_points_calendar : null,
    };

    const newRec: PlayerRecord = { identity, matches: [], careerYearlyStats: [] };
    next.push(newRec);
    byId.set(String(rawId), newRec);
    added++;
  }

  return added > 0
    ? next.sort((a, b) => a.identity.latestRank - b.identity.latestRank)
    : next;
}

/** Merges real bio fields from `/player-details` into a single PlayerRecord. */
export function applyPlayerDetailsToRecord(
  record: PlayerRecord,
  response: TennisStatsPlayerDetailsResponse
): PlayerRecord {
  const data =
    response.data && typeof response.data === 'object'
      ? response.data
      : (response as Record<string, unknown>);
  if (!data || typeof data !== 'object') return record;

  // Guard against empty sentinel record `{ id: 0, player_name: "NULL" }` returned by TennisStats
  if (Number(data.id) === 0 && String(data.player_name ?? '').toUpperCase() === 'NULL') {
    return record;
  }

  const latestSingle = extractLatestRankingEntry(data.single_player_ranking);
  let computedRankDelta: number | null = null;
  if (Array.isArray(data.single_player_ranking) && data.single_player_ranking.length >= 2) {
    const sorted = [...data.single_player_ranking]
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .sort((a, b) => (typeof b.timestamp === 'number' ? b.timestamp : 0) - (typeof a.timestamp === 'number' ? a.timestamp : 0));
    const currR = parsePositiveInt(sorted[0]?.rank);
    const prevR = parsePositiveInt(sorted[1]?.rank);
    if (currR !== null && prevR !== null) {
      computedRankDelta = prevR - currR;
    }
  }
  const currentYear = new Date().getFullYear();
  const turnedProYear = parsePositiveInt(data.turned_pro);
  const validDebutYear =
    turnedProYear && turnedProYear >= 1990 && turnedProYear <= currentYear
      ? turnedProYear
      : null;
  const careerYears = validDebutYear ? Math.max(1, currentYear - validDebutYear + 1) : null;
  const country = normalizeCountryCode(
    String(data.country_iso ?? data.country_short ?? data.country ?? data.nationality ?? '')
  );
  const rank =
    parsePositiveInt(data.rank ?? data.ranking ?? data.current_rank) ?? latestSingle.rank;
  const points = parsePositiveInt(data.points ?? data.current_points) ?? latestSingle.points;
  const age = parsePositiveInt(data.age) ?? parseAgeFromBirthdayUnix(data.birthday_unix);
  const heightCm = parseHeightCm(data.height ?? data.height_cm);
  const hand = parseHand(data.plays ?? data.hand ?? data.preferred_hand ?? data.main_hand);

  return {
    ...record,
    identity: {
      ...record.identity,
      nationality: country || record.identity.nationality,
      countryName: country
        ? ISO2_TO_COUNTRY_NAME[country] ?? country
        : record.identity.countryName,
      latestRank: rank ?? record.identity.latestRank,
      points: points ?? record.identity.points,
      rankDelta: computedRankDelta ?? record.identity.rankDelta,
      age: age ?? record.identity.age,
      heightCm: heightCm ?? record.identity.heightCm,
      hand: hand !== 'U' ? hand : record.identity.hand,
      debutYear: validDebutYear ?? record.identity.debutYear,
      careerDistinctYears: careerYears ?? record.identity.careerDistinctYears,
      careerActiveYears: careerYears ?? record.identity.careerActiveYears,
    },
  };
}

/** Merges real `last12` statistics from `/player-stats` into a single PlayerRecord. */
export function applyPlayerStatsToRecord(
  record: PlayerRecord,
  response: TennisStatsPlayerStatsResponse
): PlayerRecord {
  const parsed = buildPlayerStatsBySurface(response, record.identity.tour);
  if (!parsed) return record;
  return {
    ...record,
    playerStatsBySurface: {
      ...(record.playerStatsBySurface ?? {}),
      ...parsed,
    },
  };
}
