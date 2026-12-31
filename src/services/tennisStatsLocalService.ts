import type {
  BaseSurface,
  ContextNewsItem,
  LiveSurfaceKey,
  PlayerIdentity,
  PlayerMatchPerspective,
  PlayerMatchStats,
  PlayerRecord,
  PlayerStatsAggregateSummary,
  RapidSurface,
  RapidTour,
  TournamentInfo,
} from '../types/rapid';
import {
  ATENAS_CONSTANTS,
  firstBreakProb,
  gameHoldClosed,
  getDefaultBaseline,
  shrinkAceDfRatio,
} from '../engine/atenas';
import type { LiveFeaturedMatch } from './liveTennisService';

export const REMOTE_TENNISSTATS_URL =
  'https://raw.githubusercontent.com/MatiasRaffault/RACQUET-1.2/main/public/data/tennisstats.json';
export const LOCAL_TENNISSTATS_URL = '/data/tennisstats.json';
export const UNRANKED_SENTINEL = 999;

interface RawLivescore {
  current_total_score?: { home?: string | number | null; away?: string | number | null };
  service?: string | null;
  current_game_score?: { home?: string | number | null; away?: string | number | null };
  current_set?: string | null;
  match_status?: string | null;
  set1_score?: { home?: string | number | null; away?: string | number | null };
  set2_score?: { home?: string | number | null; away?: string | number | null };
  set3_score?: { home?: string | number | null; away?: string | number | null };
  set4_score?: { home?: string | number | null; away?: string | number | null };
  set5_score?: { home?: string | number | null; away?: string | number | null };
}

interface RawCompetition {
  name?: string | null;
  country?: string | null;
  category?: string | null;
  year?: number | null;
  ground_type?: string | null;
  id?: number | null;
  gender?: string | null;
  tournament_master_id?: number | null;
  season_master_id?: number | null;
  tournament_importance?: string | number | null;
}

interface RawTennisStatsMatch {
  id: number;
  tournament_master_id?: number | null;
  unix_start_time?: number | null;
  home_player1_id?: number | null;
  home_player2_id?: number | null;
  away_player1_id?: number | null;
  away_player2_id?: number | null;
  home_player1_form_points_calendar?: number | null;
  home_player1_form_points_last_12?: number | null;
  away_player1_form_points_calendar?: number | null;
  away_player1_form_points_last_12?: number | null;
  home_player1_name?: string | null;
  home_player1_first_name?: string | null;
  home_player1_last_name?: string | null;
  away_player1_name?: string | null;
  away_player1_first_name?: string | null;
  away_player1_last_name?: string | null;
  home_player1_rank?: string | number | null;
  away_player1_rank?: string | number | null;
  home_player1_country_short?: string | null;
  away_player1_country_short?: string | null;
  home_player1_gender?: string | null;
  away_player1_gender?: string | null;
  livescore_json?: RawLivescore | null;
  competition_json?: RawCompetition | null;
  isfinished?: number | null;
  last_update_timestamp?: number | null;
  match_type?: string | null;
  winner?: string | number | null;
}

interface RawTennisStatsTournament {
  unique_tournament_id: number;
  name: string;
  matches?: RawTennisStatsMatch[];
}

export interface RawTennisStatsFile {
  updatedAt?: string;
  overview?: {
    success?: boolean;
    pager?: {
      current_page?: number;
      max_page?: number;
      results_per_page?: number;
      total_results?: number;
    };
    data?: RawTennisStatsTournament[];
    message?: string;
  };
  playerStats?: Record<string, unknown>;
}

export interface LocalTennisStatsSnapshot {
  players: PlayerRecord[];
  featuredMatches: LiveFeaturedMatch[];
  news: ContextNewsItem[];
  tournaments: TournamentInfo[];
  fetchedAt: number;
  updatedAtIso: string | null;
  matchCount: number;
  liveMatchCount: number;
  singlesMatchCount: number;
  tournamentCount: number;
  playerStatsCount: number;
  sourceOrigin?: 'remote' | 'local';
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

const COUNTRY_NAME_TO_ISO2: Record<string, string> = {
  australia: 'AU',
  indonesia: 'ID',
  india: 'IN',
  tunisia: 'TN',
  morocco: 'MA',
  france: 'FR',
  spain: 'ES',
  italy: 'IT',
  germany: 'DE',
  usa: 'US',
  'united states': 'US',
  'united kingdom': 'GB',
  'great britain': 'GB',
  argentina: 'AR',
  brazil: 'BR',
  chile: 'CL',
  china: 'CN',
  japan: 'JP',
  poland: 'PL',
  switzerland: 'CH',
  czechia: 'CZ',
  'czech republic': 'CZ',
  greece: 'GR',
  croatia: 'HR',
  kazakhstan: 'KZ',
  denmark: 'DK',
  belgium: 'BE',
  canada: 'CA',
  mexico: 'MX',
  austria: 'AT',
  netherlands: 'NL',
  portugal: 'PT',
  serbia: 'RS',
  sweden: 'SE',
  norway: 'NO',
  egypt: 'EG',
  turkey: 'TR',
  thailand: 'TH',
  qatar: 'QA',
  uae: 'AE',
};

export const ISO2_TO_COUNTRY_NAME: Record<string, string> = {
  AR: 'Argentina',
  AT: 'Austria',
  AU: 'Australia',
  BE: 'Belgium',
  BG: 'Bulgaria',
  BR: 'Brazil',
  BY: 'Belarus',
  CA: 'Canada',
  CH: 'Switzerland',
  CL: 'Chile',
  CN: 'China',
  CO: 'Colombia',
  CZ: 'Czech Republic',
  DE: 'Germany',
  DK: 'Denmark',
  EG: 'Egypt',
  ES: 'Spain',
  FI: 'Finland',
  FR: 'France',
  GB: 'Great Britain',
  GR: 'Greece',
  HK: 'Hong Kong',
  HR: 'Croatia',
  HU: 'Hungary',
  ID: 'Indonesia',
  IE: 'Ireland',
  IL: 'Israel',
  IN: 'India',
  IT: 'Italy',
  JP: 'Japan',
  KR: 'South Korea',
  KZ: 'Kazakhstan',
  MA: 'Morocco',
  MX: 'Mexico',
  NL: 'Netherlands',
  NO: 'Norway',
  NZ: 'New Zealand',
  PE: 'Peru',
  PL: 'Poland',
  PT: 'Portugal',
  RO: 'Romania',
  RS: 'Serbia',
  RU: 'Russia',
  SE: 'Sweden',
  SK: 'Slovakia',
  TH: 'Thailand',
  TN: 'Tunisia',
  TR: 'Turkey',
  TW: 'Taiwan',
  UA: 'Ukraine',
  US: 'United States',
  UZ: 'Uzbekistan',
  ZA: 'South Africa',
};

export function normalizeCountryCode(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return '';
  if (cleaned.startsWith('gb-')) return 'GB';
  const two = cleaned.slice(0, 2).toUpperCase();
  return /^[A-Z]{2}$/.test(two) ? two : '';
}

function resolveCountryIso2(countryName: string | null | undefined): string {
  if (!countryName) return '';
  const key = countryName.trim().toLowerCase();
  return COUNTRY_NAME_TO_ISO2[key] ?? '';
}

function resolveSurface(groundType: string | null | undefined): {
  baseSurface: BaseSurface;
  rapidSurface: RapidSurface;
} {
  const s = (groundType ?? '').toLowerCase();
  if (s.includes('clay')) return { baseSurface: 'Clay', rapidSurface: 'Clay Outdoor' };
  if (s.includes('grass')) return { baseSurface: 'Grass', rapidSurface: 'Grass' };
  if (s.includes('indoor')) return { baseSurface: 'Hard', rapidSurface: 'Hard Indoor' };
  if (s.includes('hard')) return { baseSurface: 'Hard', rapidSurface: 'Hard Outdoor' };
  return { baseSurface: 'Unknown', rapidSurface: 'Unknown' };
}

function resolveMatchTour(
  match: RawTennisStatsMatch,
  tournamentName: string
): RapidTour | 'BOTH' {
  const gender = (
    match.competition_json?.gender ??
    match.home_player1_gender ??
    match.away_player1_gender ??
    ''
  ).toLowerCase();
  const category = (match.competition_json?.category ?? '').toLowerCase();
  const nameLower = tournamentName.toLowerCase();

  if (gender === 'mixed' || category.includes('teams') || nameLower.includes('mix')) {
    return 'BOTH';
  }
  if (gender === 'women' || nameLower.includes('wta') || nameLower.includes('women')) {
    return 'WTA';
  }
  if (gender === 'men' || nameLower.includes('atp') || nameLower.includes('men')) {
    return 'ATP';
  }
  return 'ATP';
}

function parseRank(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.round(raw);
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number(raw.trim());
    if (Number.isFinite(parsed) && parsed > 0) return Math.round(parsed);
  }
  return null;
}

function parseFormPoints(raw: number | null | undefined): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.round(raw * 10) / 10;
  }
  return null;
}

function formatIsoDate(timestampMs: number): string {
  return new Date(timestampMs).toISOString().slice(0, 10);
}

function formatMatchTime(timestampMs: number): string {
  const d = new Date(timestampMs);
  const datePart = d.toISOString().slice(5, 10);
  const timePart = d.toISOString().slice(11, 16);
  return `${datePart} · ${timePart} UTC`;
}

function formatLivescoreSummary(ls: RawLivescore | null | undefined): string {
  if (!ls) return 'Programado';
  const sets: string[] = [];
  for (const key of ['set1_score', 'set2_score', 'set3_score', 'set4_score', 'set5_score'] as const) {
    const s = ls[key];
    if (s && s.home != null && s.away != null) {
      sets.push(`${s.home}-${s.away}`);
    }
  }
  const gameScore =
    ls.current_game_score && ls.current_game_score.home != null && ls.current_game_score.away != null
      ? `${ls.current_game_score.home}-${ls.current_game_score.away}`
      : '';
  const setLabel = ls.current_set ? ls.current_set.replace('_', ' ').toUpperCase() : '';
  const parts = [setLabel, sets.join(' '), gameScore ? `(${gameScore})` : ''].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : ls.match_status === 'LIVE' ? 'En juego' : 'Programado';
}

function makeInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '??';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ''}${words[words.length - 1][0] ?? ''}`.toUpperCase();
}

function inferTournamentPoints(name: string): number {
  if (/united cup/i.test(name)) return 500;
  const itfMatch = name.match(/\b[MW](\d{2,3})\b/i);
  if (itfMatch) return Number(itfMatch[1]);
  return 0;
}

function inferTournamentLevel(name: string): 'G' | 'M' | 'A' {
  if (/grand slam|australian open|roland garros|wimbledon|us open/i.test(name)) return 'G';
  if (/united cup|masters|atp 1000|wta 1000/i.test(name)) return 'M';
  return 'A';
}

function inferImportanceScore(match: RawTennisStatsMatch, tournamentName: string): number {
  if (/united cup/i.test(tournamentName)) return 0;
  const raw = Number(match.competition_json?.tournament_importance);
  return Number.isFinite(raw) ? raw : 9999;
}

function buildPalette(tour: RapidTour) {
  return tour === 'ATP'
    ? {
        jerseyPrimary: '#0F172A',
        jerseySecondary: '#008BFF',
        accentColor: '#38BDF8',
      }
    : {
        jerseyPrimary: '#0F172A',
        jerseySecondary: '#00F5B8',
        accentColor: '#00F5B8',
      };
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/** Parses an embedded JSON string (like `everything_json` or `form_json`) or returns the object as-is. */
function maybeParseJsonObject(val: unknown): Record<string, unknown> | null {
  if (isPlainObject(val)) return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        return isPlainObject(parsed) ? parsed : null;
      } catch {
        return null;
      }
    }
  }
  return null;
}

function toFiniteNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(/%$/, '').replace(/,/g, '.');
    if (cleaned === '') return null;
    const n = Number(cleaned);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

/**
 * Extracts a numeric value (percentage or count/average) from a TennisStats `/player-stats` field node.
 * Supports plain numbers, `"64.8%"`, `"45/70"`, `{ value }`, `{ percent }`, `{ avg }`,
 * `{ per_match }`, `{ won, total }`, `{ saved, total }`, `{ converted, total }`, `{ total, matches }`.
 */
function extractStatValue(
  raw: unknown,
  opts: { isPercent: boolean; fallbackMatches?: number | null; scaleUnitInterval?: boolean }
): number | null {
  if (raw === null || raw === undefined) return null;

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    if (opts.isPercent && opts.scaleUnitInterval && raw > 0 && raw <= 1) {
      return raw * 100;
    }
    return raw;
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const ratioMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
    if (ratioMatch) {
      const num = Number(ratioMatch[1]);
      const den = Number(ratioMatch[2]);
      if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
        return opts.isPercent ? (num / den) * 100 : num / den;
      }
      return null;
    }
    const num = toFiniteNumber(trimmed);
    if (num === null) return null;
    if (opts.isPercent && opts.scaleUnitInterval && !trimmed.endsWith('%') && num > 0 && num <= 1) {
      return num * 100;
    }
    return num;
  }

  if (!isPlainObject(raw)) return null;

  // Prefer explicit percentage/per-match/average fields (including TennisStats API v1 field names)
  if (opts.isPercent) {
    for (const key of [
      'average_percentage_for',
      'percent',
      'percentage',
      'pct',
      'win_rate',
      'rate',
      'average_value_for',
      'value',
      'value_avg',
      'avg',
      'average',
      'mean',
    ]) {
      if (key in raw) {
        const n = toFiniteNumber(raw[key]);
        if (n !== null) {
          if (
            (key === 'rate' ||
              (opts.scaleUnitInterval && key !== 'average_percentage_for' && key !== 'average_value_for')) &&
            n > 0 &&
            n <= 1
          ) {
            return n * 100;
          }
          return n;
        }
      }
    }
  } else {
    for (const key of ['value_avg', 'per_match', 'avg', 'average', 'mean', 'value']) {
      if (key in raw) {
        const n = toFiniteNumber(raw[key]);
        if (n !== null) return n;
      }
    }
  }

  // Ratio pairs (e.g. won/total, saved/total, converted/total, made/attempts, numerator/denominator)
  const numKeys = opts.isPercent
    ? ['won', 'saved', 'converted', 'made', 'wins', 'in', 'hits', 'numerator', 'count', 'success']
    : ['total', 'count', 'sum', 'numerator'];
  const denKeys = opts.isPercent
    ? ['total', 'faced', 'attempts', 'played', 'opportunities', 'chances', 'denominator', 'all', 'matches']
    : ['matches', 'games', 'played', 'count_matches', 'total_matches', 'denominator'];

  let numVal: number | null = null;
  let denVal: number | null = null;
  for (const k of numKeys) {
    if (k in raw) {
      const n = toFiniteNumber(raw[k]);
      if (n !== null) {
        numVal = n;
        break;
      }
    }
  }
  for (const k of denKeys) {
    if (k in raw) {
      const n = toFiniteNumber(raw[k]);
      if (n !== null && n > 0) {
        denVal = n;
        break;
      }
    }
  }
  if (numVal !== null && denVal !== null && denVal > 0) {
    return opts.isPercent ? (numVal / denVal) * 100 : numVal / denVal;
  }

  // Total-only count divided by known match count
  if (!opts.isPercent && numVal !== null && opts.fallbackMatches && opts.fallbackMatches > 0) {
    return numVal / opts.fallbackMatches;
  }

  return null;
}

function pickSurfaceNodeFromBo3(
  bo3: Record<string, unknown>,
  surface: LiveSurfaceKey
): Record<string, unknown> | null {
  const candidates: string[] =
    surface === 'All'
      ? ['general', 'all', 'overall', 'total']
      : surface === 'Hard'
      ? ['hard', 'hard_outdoor', 'outdoor_hard', 'hard_indoor', 'indoor_hard']
      : surface === 'Clay'
      ? ['clay', 'clay_outdoor', 'outdoor_clay', 'red_clay']
      : ['grass', 'grass_outdoor'];

  for (const key of candidates) {
    const node = bo3[key];
    if (isPlainObject(node)) return node;
  }

  // Also support nested `bo3.surface.<key>` or `bo3.surfaces.<key>`
  for (const containerKey of ['surface', 'surfaces']) {
    const container = bo3[containerKey];
    if (isPlainObject(container)) {
      for (const key of candidates) {
        const node = container[key];
        if (isPlainObject(node)) return node;
      }
    }
  }

  return null;
}

function extractNodeFromScope(
  scopeObj: Record<string, unknown> | null,
  surface: LiveSurfaceKey
): Record<string, unknown> | null {
  if (!scopeObj) return null;

  // Direct `match.single.bo3.<surface>`
  const matchObj = isPlainObject(scopeObj.match) ? scopeObj.match : null;
  const singleObj = matchObj && isPlainObject(matchObj.single)
    ? matchObj.single
    : isPlainObject(scopeObj.single)
    ? scopeObj.single
    : null;
  const bo3Obj = singleObj && isPlainObject(singleObj.bo3)
    ? singleObj.bo3
    : isPlainObject(scopeObj.bo3)
    ? scopeObj.bo3
    : null;

  if (bo3Obj) {
    const picked = pickSurfaceNodeFromBo3(bo3Obj, surface);
    if (picked) return picked;
  }

  // Surface directly inside `singleObj` (no bo3 layer)
  if (singleObj) {
    const picked = pickSurfaceNodeFromBo3(singleObj, surface);
    if (picked) return picked;
  }

  // Surface directly inside scopeObj (for `All`, scopeObj itself may hold the stat fields)
  if (surface === 'All') {
    if (isPlainObject(scopeObj.general)) return scopeObj.general;
    return scopeObj;
  }
  const directSurface = pickSurfaceNodeFromBo3(scopeObj, surface);
  return directSurface;
}

function hasAnyCoreStatKey(obj: Record<string, unknown> | null): boolean {
  if (!obj) return false;
  return [
    'service_points_won',
    'return_points_won',
    'service_games_won',
    'return_games_won',
    'first_serve_percent',
    'first_serve_points_won',
    'second_serve_points_won',
    'aces',
    'double_faults',
    'break_points_saved',
    'break_points_converted',
  ].some((k) => k in obj);
}

/**
 * Unwraps TennisStats `/player-stats` entry for a given surface and extracts real metrics.
 * Prefers `match.single.bo3.<surface>` (with `general` for `'All'`), checking both root,
 * `data`, and `everything_json`, plus `form_json` for win/loss rate if available.
 */
function buildPlayerStatsAggregateForSurface(
  rawEntry: unknown,
  tour: RapidTour,
  surface: LiveSurfaceKey
): PlayerStatsAggregateSummary | null {
  const top = maybeParseJsonObject(rawEntry);
  if (!top) return null;

  const unwrapped = Array.isArray(top.data)
    ? isPlainObject(top.data[0])
      ? top.data[0]
      : top
    : isPlainObject(top.data)
    ? top.data
    : isPlainObject(top.stats)
    ? top.stats
    : top;

  const everythingObj =
    maybeParseJsonObject(unwrapped.everything_json) ??
    maybeParseJsonObject(top.everything_json);
  const formObj =
    maybeParseJsonObject(unwrapped.form_json) ??
    maybeParseJsonObject(top.form_json);

  // Locate stat-bucket node for the requested surface across common TennisStats nesting levels
  const candidates: Array<Record<string, unknown> | null> = [
    extractNodeFromScope(unwrapped, surface),
    extractNodeFromScope(everythingObj, surface),
    extractNodeFromScope(top, surface),
  ];

  // Helper that unwraps either an object or primitive value at `match.single.bo3.<surface>`
  const pickRawFromBo3 = (bo3: Record<string, unknown>): unknown => {
    const candidatesKeys: string[] =
      surface === 'All'
        ? ['general', 'all', 'overall', 'total']
        : surface === 'Hard'
        ? ['hard', 'hard_outdoor', 'outdoor_hard', 'hard_indoor', 'indoor_hard']
        : surface === 'Clay'
        ? ['clay', 'clay_outdoor', 'outdoor_clay', 'red_clay']
        : ['grass', 'grass_outdoor'];
    for (const key of candidatesKeys) {
      if (key in bo3 && bo3[key] !== null && bo3[key] !== undefined) return bo3[key];
    }
    for (const containerKey of ['surface', 'surfaces']) {
      const container = bo3[containerKey];
      if (isPlainObject(container)) {
        for (const key of candidatesKeys) {
          if (key in container && container[key] !== null && container[key] !== undefined) {
            return container[key];
          }
        }
      }
    }
    return undefined;
  };

  const extractRawFromScope = (scopeObj: Record<string, unknown>): unknown => {
    const matchObj = isPlainObject(scopeObj.match) ? scopeObj.match : null;
    const singleObj =
      matchObj && isPlainObject(matchObj.single)
        ? matchObj.single
        : isPlainObject(scopeObj.single)
        ? scopeObj.single
        : null;
    const bo3Obj =
      singleObj && isPlainObject(singleObj.bo3)
        ? singleObj.bo3
        : isPlainObject(scopeObj.bo3)
        ? scopeObj.bo3
        : null;
    if (bo3Obj) {
      const val = pickRawFromBo3(bo3Obj);
      if (val !== undefined) return val;
    }
    if (singleObj) {
      const val = pickRawFromBo3(singleObj);
      if (val !== undefined) return val;
    }
    if (surface === 'All') {
      if ('general' in scopeObj && scopeObj.general !== null && scopeObj.general !== undefined) {
        return scopeObj.general;
      }
      return undefined;
    }
    return pickRawFromBo3(scopeObj);
  };

  // Also check per-metric `match.single.bo3.<surface>` nesting (TennisStats sometimes nests metric -> match -> single -> bo3 -> general)
  const unwrapIfScoped = (val: unknown): unknown => {
    if (
      isPlainObject(val) &&
      ('match' in val || 'single' in val || 'bo3' in val || 'general' in val)
    ) {
      return extractRawFromScope(val);
    }
    return val;
  };

  const getField = (fieldName: string): unknown => {
    for (const c of candidates) {
      if (c && fieldName in c) {
        const val = unwrapIfScoped(c[fieldName]);
        if (val !== null && val !== undefined) return val;
      }
    }
    // Check top-level / unwrapped metric object that may contain its own `match.single.bo3.<surface>`
    for (const rootObj of [unwrapped, everythingObj, top]) {
      if (!rootObj || !(fieldName in rootObj)) continue;
      const metricVal = rootObj[fieldName];
      if (isPlainObject(metricVal)) {
        const scoped = extractRawFromScope(metricVal);
        if (scoped !== undefined) return scoped;
        if (surface === 'All') return metricVal;
      } else if (surface === 'All' && metricVal !== null && metricVal !== undefined) {
        return metricVal;
      }
    }
    return undefined;
  };

  // Detect whether any field for this surface was actually found
  const activeNode = candidates.find((c) => hasAnyCoreStatKey(c)) ?? null;
  if (
    !activeNode &&
    surface !== 'All' &&
    ![
      'service_points_won',
      'return_points_won',
      'service_games_won',
      'return_games_won',
      'first_serve_percent',
      'first_serve_points_won',
      'second_serve_points_won',
      'aces',
      'double_faults',
      'break_points_saved',
      'break_points_converted',
    ].some((f) => getField(f) !== undefined)
  ) {
    return null;
  }

  // Extract optional sample match count if present (including per-metric `number_of_match_with_data`)
  const spwNode = getField('service_points_won');
  const acesNode = getField('aces');
  const sampleMatches =
    toFiniteNumber(activeNode?.number_of_match_with_data) ??
    toFiniteNumber(activeNode?.matches) ??
    toFiniteNumber(activeNode?.matches_played) ??
    toFiniteNumber(activeNode?.total_matches) ??
    (isPlainObject(spwNode) ? toFiniteNumber(spwNode.number_of_match_with_data) : null) ??
    (isPlainObject(acesNode) ? toFiniteNumber(acesNode.number_of_match_with_data) : null) ??
    toFiniteNumber(unwrapped.matches_played) ??
    toFiniteNumber(unwrapped.matches) ??
    null;

  const pctOpts = { isPercent: true, fallbackMatches: sampleMatches, scaleUnitInterval: true };
  const cntOpts = { isPercent: false, fallbackMatches: sampleMatches };

  const spwRaw = extractStatValue(getField('service_points_won'), pctOpts);
  const rpwRaw = extractStatValue(getField('return_points_won'), pctOpts);
  const holdRaw = extractStatValue(getField('service_games_won'), pctOpts);
  const breakRaw = extractStatValue(getField('return_games_won'), pctOpts);
  const firstInRaw = extractStatValue(getField('first_serve_percent'), pctOpts);
  const firstWonRaw = extractStatValue(getField('first_serve_points_won'), pctOpts);
  const secondWonRaw = extractStatValue(getField('second_serve_points_won'), pctOpts);
  const bpSavedRaw = extractStatValue(getField('break_points_saved'), pctOpts);
  const bpConvRaw = extractStatValue(getField('break_points_converted'), pctOpts);
  const acesRaw = extractStatValue(getField('aces'), cntOpts);
  const dfRaw = extractStatValue(getField('double_faults'), cntOpts);
  const acePctRaw = extractStatValue(getField('ace_percent') ?? getField('aces_percent'), {
    isPercent: true,
    fallbackMatches: sampleMatches,
    scaleUnitInterval: false,
  });
  const dfPctRaw = extractStatValue(getField('double_fault_percent') ?? getField('double_faults_percent'), {
    isPercent: true,
    fallbackMatches: sampleMatches,
    scaleUnitInterval: false,
  });
  const tpwExplicit = extractStatValue(getField('total_points_won'), pctOpts);
  const rgwNode = getField('return_games_won');
  const breaksPerMatchRaw =
    extractStatValue(
      getField('breaks_per_match') ?? getField('return_games_won_per_match'),
      cntOpts
    ) ??
    (isPlainObject(rgwNode) ? toFiniteNumber(rgwNode.average_value_for) : null);

  const surfaceKeyLower: string | null =
    surface === 'Hard'
      ? 'hard'
      : surface === 'Clay'
      ? 'clay'
      : surface === 'Grass'
      ? 'grass'
      : null;

  // Helper to read real BO3 surface slice from everything_json dicts
  const pickEvSurfaceSlice = (
    container: Record<string, unknown> | null
  ): Record<string, unknown> | null => {
    if (!container) return null;
    if (surfaceKeyLower) {
      const slice = container[surfaceKeyLower];
      return isPlainObject(slice) ? slice : null;
    }
    return container;
  };

  // Real tiebreaks per match (`everything_json.tiebreak_dict.match.single.bo3`)
  let tiebreaksPerMatchRaw: number | null = null;
  if (everythingObj && isPlainObject(everythingObj.tiebreak_dict)) {
    const tbMatch = isPlainObject(everythingObj.tiebreak_dict.match)
      ? everythingObj.tiebreak_dict.match
      : null;
    const tbSingle = tbMatch && isPlainObject(tbMatch.single) ? tbMatch.single : null;
    const tbBo3 = tbSingle && isPlainObject(tbSingle.bo3) ? tbSingle.bo3 : null;
    const tbSlice = pickEvSurfaceSlice(tbBo3);
    if (tbSlice) {
      tiebreaksPerMatchRaw = toFiniteNumber(tbSlice.avg_per);
    }
  }

  // Real total games per match (`everything_json.games_dict.match.single.bo3`)
  let totalGamesPerMatchRaw: number | null = null;
  if (everythingObj && isPlainObject(everythingObj.games_dict)) {
    const gMatch = isPlainObject(everythingObj.games_dict.match)
      ? everythingObj.games_dict.match
      : null;
    const gSingle = gMatch && isPlainObject(gMatch.single) ? gMatch.single : null;
    const gBo3 = gSingle && isPlainObject(gSingle.bo3) ? gSingle.bo3 : null;
    const gSlice = pickEvSurfaceSlice(gBo3);
    if (gSlice) {
      totalGamesPerMatchRaw = toFiniteNumber(gSlice.avg_per);
    }
  }

  // Real average sets per BO3 match (`everything_json.correct_score_dict.single.bo3`)
  let totalSetsPerMatchRaw: number | null = null;
  if (everythingObj && isPlainObject(everythingObj.correct_score_dict)) {
    const csSingle = isPlainObject(everythingObj.correct_score_dict.single)
      ? everythingObj.correct_score_dict.single
      : null;
    const csBo3 = csSingle && isPlainObject(csSingle.bo3) ? csSingle.bo3 : null;
    const csSlice = pickEvSurfaceSlice(csBo3);
    if (csSlice) {
      const totalG = toFiniteNumber(csSlice.total_games);
      const forObj = isPlainObject(csSlice.for) ? csSlice.for : null;
      const againstObj = isPlainObject(csSlice.against) ? csSlice.against : null;
      const v20 =
        forObj && isPlainObject(forObj['2-0']) ? toFiniteNumber(forObj['2-0'].value) ?? 0 : 0;
      const v21 =
        forObj && isPlainObject(forObj['2-1']) ? toFiniteNumber(forObj['2-1'].value) ?? 0 : 0;
      const v02 =
        againstObj && isPlainObject(againstObj['2-0'])
          ? toFiniteNumber(againstObj['2-0'].value) ?? 0
          : 0;
      const v12 =
        againstObj && isPlainObject(againstObj['2-1'])
          ? toFiniteNumber(againstObj['2-1'].value) ?? 0
          : 0;
      const denom = totalG && totalG > 0 ? totalG : v20 + v21 + v02 + v12;
      if (denom > 0 && v20 + v21 + v02 + v12 > 0) {
        totalSetsPerMatchRaw = ((v20 + v02) * 2 + (v21 + v12) * 3) / denom;
      }
    }
  }

  // Real match outcome & set percentages (`everything_json.misc_dict.single`)
  let winRatePct: number | null =
    extractStatValue(getField('win_percent') ?? getField('win_rate'), pctOpts) ?? null;
  let winASetPctRaw: number | null = null;
  let winFirstSetPctRaw: number | null = null;
  let winStraightSetsPctRaw: number | null = null;
  let winFromBehindPctRaw: number | null = null;

  if (everythingObj && isPlainObject(everythingObj.misc_dict)) {
    const mSingle = isPlainObject(everythingObj.misc_dict.single)
      ? everythingObj.misc_dict.single
      : null;
    const mSlice = pickEvSurfaceSlice(mSingle);
    if (mSlice) {
      if (winRatePct === null) {
        winRatePct = toFiniteNumber(mSlice.match_win_percent);
      }
      winASetPctRaw = toFiniteNumber(mSlice.won_at_least_one_set_percent);
      winStraightSetsPctRaw = toFiniteNumber(mSlice.won_in_straight_sets_percent);
      winFromBehindPctRaw = toFiniteNumber(mSlice.win_from_behind_percent);
      const setsObj = isPlainObject(mSlice.sets) ? mSlice.sets : null;
      const set1Obj = setsObj && isPlainObject(setsObj.set1) ? setsObj.set1 : null;
      if (set1Obj) {
        winFirstSetPctRaw = toFiniteNumber(set1Obj.for_percentage);
      }
    }
  }

  // Fallback win rate from form_json (real TennisStats `form_json.single.match_won`)
  if (winRatePct === null && formObj) {
    if (surface === 'All' && isPlainObject(formObj.single)) {
      const matchWon = toFiniteNumber(formObj.single.match_won);
      if (matchWon !== null) winRatePct = matchWon;
    }
    if (winRatePct === null) {
      const formScope = extractNodeFromScope(formObj, surface) ?? formObj;
      const w = toFiniteNumber(formScope.wins ?? formScope.won);
      const l = toFiniteNumber(formScope.losses ?? formScope.lost);
      const total = toFiniteNumber(formScope.matches ?? formScope.total);
      if (w !== null && l !== null && w + l > 0) {
        winRatePct = (w / (w + l)) * 100;
      } else if (w !== null && total !== null && total > 0) {
        winRatePct = (w / total) * 100;
      } else if (Array.isArray(formScope.results) && formScope.results.length > 0) {
        const winsCount = formScope.results.filter((r) => {
          const s = String(r).toUpperCase();
          return s === 'W' || s === '1' || s === 'WIN' || s === 'TRUE';
        }).length;
        winRatePct = (winsCount / formScope.results.length) * 100;
      } else if (typeof formScope.form_string === 'string' && /^[WL]+$/i.test(formScope.form_string)) {
        const str = formScope.form_string.toUpperCase();
        const winsCount = [...str].filter((c) => c === 'W').length;
        winRatePct = (winsCount / str.length) * 100;
      } else {
        winRatePct = extractStatValue(formScope.win_percent ?? formScope.win_rate, pctOpts);
      }
    }
  }

  const spwPct = spwRaw !== null ? round1(clamp(spwRaw, 0, 100)) : null;
  const rpwPct = rpwRaw !== null ? round1(clamp(rpwRaw, 0, 100)) : null;
  const holdPct = holdRaw !== null ? round1(clamp(holdRaw, 0, 100)) : null;
  const breakPct = breakRaw !== null ? round1(clamp(breakRaw, 0, 100)) : null;
  const firstServeInPct = firstInRaw !== null ? round1(clamp(firstInRaw, 0, 100)) : null;
  const firstServeWonPct1 = firstWonRaw !== null ? round1(clamp(firstWonRaw, 0, 100)) : null;
  const secondServeWonPct1 = secondWonRaw !== null ? round1(clamp(secondWonRaw, 0, 100)) : null;
  const bpSavedPct = bpSavedRaw !== null ? round1(clamp(bpSavedRaw, 0, 100)) : null;
  const bpConvertedPct1 = bpConvRaw !== null ? round1(clamp(bpConvRaw, 0, 100)) : null;
  const acesPerMatch = acesRaw !== null && acesRaw >= 0 ? round1(acesRaw) : null;
  const doubleFaultsPerMatch = dfRaw !== null && dfRaw >= 0 ? round1(dfRaw) : null;

  const hasAny =
    spwPct !== null ||
    rpwPct !== null ||
    holdPct !== null ||
    breakPct !== null ||
    firstServeInPct !== null ||
    firstServeWonPct1 !== null ||
    secondServeWonPct1 !== null ||
    bpSavedPct !== null ||
    bpConvertedPct1 !== null ||
    acesPerMatch !== null ||
    doubleFaultsPerMatch !== null ||
    winRatePct !== null ||
    tiebreaksPerMatchRaw !== null ||
    totalGamesPerMatchRaw !== null;

  if (!hasAny) return null;

  const baseline = getDefaultBaseline(tour, surface);

  // Requested formula: DR = RPW / (100 - SPW)
  const dominanceRatio =
    spwRaw !== null && rpwRaw !== null && 100 - spwRaw > 1e-4
      ? round2(rpwRaw / (100 - spwRaw))
      : null;

  const tpwPct =
    tpwExplicit !== null
      ? round1(clamp(tpwExplicit, 0, 100))
      : spwRaw !== null && rpwRaw !== null
      ? round1(clamp((spwRaw + rpwRaw) / 2, 0, 100))
      : null;

  const holdDeltaPct =
    holdRaw !== null && spwRaw !== null
      ? round1(holdRaw - gameHoldClosed(clamp(spwRaw / 100, 0.01, 0.99)) * 100)
      : null;

  const bpPressureDeltaPct =
    bpConvRaw !== null && breakRaw !== null ? round1(bpConvRaw - breakRaw) : null;

  const aceToDfRatio =
    acesRaw !== null && dfRaw !== null
      ? round2(shrinkAceDfRatio(acesRaw, dfRaw, ATENAS_CONSTANTS.K_35_ACE_DF_K))
      : null;

  const serveDependencePct =
    spwRaw !== null && rpwRaw !== null && spwRaw + rpwRaw > 0
      ? round1((spwRaw / (spwRaw + rpwRaw)) * 100)
      : null;

  const secondServePenaltyPct =
    secondWonRaw !== null ? round1(secondWonRaw - baseline.secondWon * 100) : null;

  const firstPointPct =
    spwRaw !== null && rpwRaw !== null ? Math.round((spwRaw + rpwRaw) / 2) : null;

  const firstBreakPct =
    holdRaw !== null && breakRaw !== null
      ? Math.round(
          firstBreakProb(
            clamp(holdRaw / 100, 0.05, 0.99),
            clamp(1 - breakRaw / 100, 0.05, 0.99),
            'average'
          ) * 100
        )
      : null;

  const roundedWinRate = winRatePct !== null ? Math.round(clamp(winRatePct, 0, 100)) : null;

  const metrics: Record<string, number | null> = {
    acesPerMatch,
    doubleFaultsPerMatch,
    breaksPerMatch: breaksPerMatchRaw !== null ? round1(breaksPerMatchRaw) : null,
    firstBreakPct,
    firstPointPct,
    totalGamesPerMatch:
      totalGamesPerMatchRaw !== null ? round1(totalGamesPerMatchRaw) : null,
    totalSetsPerMatch:
      totalSetsPerMatchRaw !== null ? round2(totalSetsPerMatchRaw) : null,
    winRatePct: roundedWinRate,
    lossRatePct: roundedWinRate !== null ? 100 - roundedWinRate : null,
    winASetPct:
      winASetPctRaw !== null ? Math.round(clamp(winASetPctRaw, 0, 100)) : null,
    winFirstSetPct:
      winFirstSetPctRaw !== null ? Math.round(clamp(winFirstSetPctRaw, 0, 100)) : null,
    winStraightSetsPct:
      winStraightSetsPctRaw !== null
        ? Math.round(clamp(winStraightSetsPctRaw, 0, 100))
        : null,
    winFromBehindPct:
      winFromBehindPctRaw !== null
        ? Math.round(clamp(winFromBehindPctRaw, 0, 100))
        : null,
    tiebreaksPerMatch:
      tiebreaksPerMatchRaw !== null ? round2(tiebreaksPerMatchRaw) : null,
    spwPct,
    rpwPct,
    tpwPct,
    dominanceRatio,
    holdPct,
    breakPct,
    firstServeInPct,
    firstServeWonPct1,
    secondServeWonPct1,
    secondServePenaltyPct,
    acePct: acePctRaw !== null ? round1(acePctRaw) : null,
    dfPct: dfPctRaw !== null ? round1(dfPctRaw) : null,
    aceToDfRatio,
    netServeIndexPct:
      acePctRaw !== null && dfPctRaw !== null ? round1(acePctRaw - dfPctRaw) : null,
    serveDependencePct,
    bpSavedPct,
    bpConvertedPct1,
    breakEfficiencyPct: bpConvertedPct1,
    bpPressureDeltaPct,
    holdDeltaPct,
  };

  return {
    source: 'TennisStats /player-stats (last12)',
    surface,
    metrics,
    sampleMatches: sampleMatches !== null && sampleMatches > 0 ? Math.round(sampleMatches) : null,
  };
}

export function buildPlayerStatsBySurface(
  rawEntry: unknown,
  tour: RapidTour
): Partial<Record<LiveSurfaceKey, PlayerStatsAggregateSummary>> | undefined {
  if (!rawEntry) return undefined;
  const result: Partial<Record<LiveSurfaceKey, PlayerStatsAggregateSummary>> = {};
  for (const surface of ['All', 'Hard', 'Clay', 'Grass'] as const) {
    const summary = buildPlayerStatsAggregateForSurface(rawEntry, tour, surface);
    if (summary) {
      result[surface] = summary;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

/**
 * Parses the local `/data/tennisstats.json` snapshot generated by `sync.js`.
 * Reads `overview` matches plus optional `playerStats` (indexed by `player_id`).
 * Never fabricates unavailable box-score statistics — missing metrics remain strictly `null`.
 */
export function parseTennisStatsSnapshot(
  raw: unknown,
  fallbackFetchedAt: number = Date.now()
): LocalTennisStatsSnapshot {
  if (!raw || typeof raw !== 'object') {
    throw new Error('El archivo local /data/tennisstats.json no tiene un formato JSON válido.');
  }

  const root = raw as RawTennisStatsFile;
  const overviewData = Array.isArray(root.overview?.data) ? root.overview!.data! : [];
  const rawPlayerStatsMap = isPlainObject(root.playerStats) ? root.playerStats : null;
  const updatedAtIso = typeof root.updatedAt === 'string' ? root.updatedAt : null;
  const parsedUpdated = updatedAtIso ? Date.parse(updatedAtIso) : NaN;
  const fetchedAt = Number.isFinite(parsedUpdated) ? parsedUpdated : fallbackFetchedAt;

  const tournaments: TournamentInfo[] = [];
  const featuredMatches: LiveFeaturedMatch[] = [];
  const playersMap = new Map<
    string,
    {
      identity: PlayerIdentity;
      matches: PlayerMatchPerspective[];
      rawPlayerId: number;
    }
  >();
  const liveMatchAlerts: ContextNewsItem[] = [];

  let totalMatches = 0;
  let liveMatchCount = 0;
  let singlesMatchCount = 0;

  for (const rawTourn of overviewData) {
    if (!rawTourn || typeof rawTourn !== 'object') continue;
    const rawMatches = Array.isArray(rawTourn.matches) ? rawTourn.matches : [];
    const tournamentId = `ts-${rawTourn.unique_tournament_id}`;
    const tournamentName = (rawTourn.name ?? 'Torneo').trim();

    let minTs = Number.POSITIVE_INFINITY;
    let maxTs = 0;
    let hasLive = false;
    let tournSurface: BaseSurface = 'Unknown';
    let tournCountry = '';
    let tournTour: RapidTour | 'BOTH' = 'ATP';
    const tourSeen = new Set<RapidTour | 'BOTH'>();

    for (const m of rawMatches) {
      if (!m || typeof m !== 'object') continue;
      totalMatches++;

      const startSec = typeof m.unix_start_time === 'number' ? m.unix_start_time : Math.floor(fetchedAt / 1000);
      const startMs = startSec * 1000;
      if (startMs < minTs) minTs = startMs;
      if (startMs > maxTs) maxTs = startMs;

      const { baseSurface, rapidSurface } = resolveSurface(m.competition_json?.ground_type);
      if (tournSurface === 'Unknown' && baseSurface !== 'Unknown') tournSurface = baseSurface;
      if (!tournCountry && m.competition_json?.country) tournCountry = m.competition_json.country;

      const matchTour = resolveMatchTour(m, tournamentName);
      tourSeen.add(matchTour);

      const isLive = m.livescore_json?.match_status === 'LIVE';
      const isFinished = m.isfinished === 1;
      if (isLive) {
        hasLive = true;
        liveMatchCount++;
      }

      const categoryLower = (m.competition_json?.category ?? '').toLowerCase();
      const isSingles = m.match_type === 'single' && !categoryLower.includes('teams');
      const scoreSummary = isLive
        ? formatLivescoreSummary(m.livescore_json)
        : isFinished
        ? formatLivescoreSummary(m.livescore_json)
        : `Programado · ${formatIsoDate(startMs)}`;

      const homeName = (m.home_player1_name ?? '').trim() || 'Por definir';
      const awayName = (m.away_player1_name ?? '').trim() || 'Por definir';
      const homeRank = parseRank(m.home_player1_rank);
      const awayRank = parseRank(m.away_player1_rank);
      const homeForm = parseFormPoints(m.home_player1_form_points_last_12);
      const awayForm = parseFormPoints(m.away_player1_form_points_last_12);
      const homeFormCal = parseFormPoints(m.home_player1_form_points_calendar);
      const awayFormCal = parseFormPoints(m.away_player1_form_points_calendar);
      const homeCountry = normalizeCountryCode(m.home_player1_country_short);
      const awayCountry = normalizeCountryCode(m.away_player1_country_short);

      const formHint =
        homeForm !== null && awayForm !== null
          ? `Forma U12: ${homeForm.toFixed(1)} vs ${awayForm.toFixed(1)}`
          : homeForm !== null
          ? `Forma U12: ${homeForm.toFixed(1)}`
          : awayForm !== null
          ? `Forma U12: ${awayForm.toFixed(1)}`
          : 'Sin forma U12';

      if (matchTour === 'ATP' || matchTour === 'WTA') {
        if (isSingles) {
          singlesMatchCount++;
          featuredMatches.push({
            id: `ts-m-${m.id}`,
            tour: matchTour,
            tournament: tournamentName,
            round: (m.competition_json?.category ?? 'Main').replace(' - Main', ''),
            surface: baseSurface,
            time: isLive ? 'EN VIVO' : formatMatchTime(startMs),
            status: isLive ? 'live' : 'upcoming',
            playerA: homeName,
            rankA: homeRank ?? 0,
            playerB: awayName,
            rankB: awayRank ?? 0,
            scoreSummary,
            suggestedProp: formHint,
            probPct: null,
          });

          if (isLive) {
            liveMatchAlerts.push({
              id: `ts-live-${m.id}`,
              tour: matchTour,
              category: 'TOURNAMENT_CONTEXT',
              title: `EN VIVO · ${homeName} vs ${awayName} (${tournamentName})`,
              summary: `Marcador actual: ${scoreSummary}. Superficie: ${baseSurface}. ${formHint}.`,
              source: 'TennisStats JSON local',
              date: formatIsoDate(startMs),
              evidenceLevel: 'CONFIRMED',
              affectedMarkets: ['EN VIVO', baseSurface],
              playerName: homeName,
              tournamentName,
            });
          }

          // Register both players & their match perspective (strictly null for unavailable box-score stats)
          const level = inferTournamentLevel(tournamentName);
          const dateStr = formatIsoDate(startMs);
          const seasonYear = Number(m.competition_json?.year ?? dateStr.slice(0, 4));
          const palette = buildPalette(matchTour);
          const matchStatus: PlayerMatchPerspective['status'] = isLive
            ? 'Live'
            : isFinished
            ? 'Finished'
            : 'Scheduled';

          const sides = [
            {
              selfId: m.home_player1_id,
              selfName: homeName,
              selfFirst: m.home_player1_first_name,
              selfLast: m.home_player1_last_name,
              selfRank: homeRank,
              selfCountry: homeCountry,
              selfForm: homeForm,
              selfFormCal: homeFormCal,
              oppId: m.away_player1_id,
              oppName: awayName,
              oppRank: awayRank,
              oppCountry: awayCountry,
            },
            {
              selfId: m.away_player1_id,
              selfName: awayName,
              selfFirst: m.away_player1_first_name,
              selfLast: m.away_player1_last_name,
              selfRank: awayRank,
              selfCountry: awayCountry,
              selfForm: awayForm,
              selfFormCal: awayFormCal,
              oppId: m.home_player1_id,
              oppName: homeName,
              oppRank: homeRank,
              oppCountry: homeCountry,
            },
          ];

          for (const side of sides) {
            if (!side.selfId || side.selfName === 'Por definir') continue;
            const playerId = `TS:${matchTour}:${side.selfId}`;
            const oppPlayerId = side.oppId ? `TS:${matchTour}:${side.oppId}` : `ts-opp-${m.id}`;
            const shortName =
              (side.selfLast ?? '').trim() ||
              side.selfName.split(/\s+/).slice(-1)[0] ||
              side.selfName;

            let entry = playersMap.get(playerId);
            if (!entry) {
              const identity: PlayerIdentity = {
                playerId,
                officialName: side.selfName,
                shortName,
                initials: makeInitials(side.selfName),
                nationality: side.selfCountry,
                countryName: ISO2_TO_COUNTRY_NAME[side.selfCountry] ?? side.selfCountry,
                tour: matchTour,
                hand: 'U',
                heightCm: null,
                age: 0,
                latestRank: side.selfRank ?? UNRANKED_SENTINEL,
                points: side.selfForm !== null ? Math.round(side.selfForm * 10) : 0,
                rankDelta: 0,
                careerDistinctYears: 1,
                careerActiveYears: 1,
                debutYear: seasonYear,
                jerseyPrimary: palette.jerseyPrimary,
                jerseySecondary: palette.jerseySecondary,
                skinTone: '#D6A486',
                hairColor: '#1E293B',
                hairStyle: matchTour === 'WTA' ? 'ponytail' : 'short',
                accentColor: palette.accentColor,
                kitBrand: 'nike',
                formPointsLast12: side.selfForm,
                formPointsCalendar: side.selfFormCal,
              };
              entry = { identity, matches: [], rawPlayerId: side.selfId };
              playersMap.set(playerId, entry);
            } else {
              if (side.selfRank !== null && entry.identity.latestRank === UNRANKED_SENTINEL) {
                entry.identity.latestRank = side.selfRank;
              }
              if (entry.identity.formPointsLast12 == null && side.selfForm !== null) {
                entry.identity.formPointsLast12 = side.selfForm;
                entry.identity.points = Math.round(side.selfForm * 10);
              }
              if (entry.identity.formPointsCalendar == null && side.selfFormCal !== null) {
                entry.identity.formPointsCalendar = side.selfFormCal;
              }
              if (!entry.identity.nationality && side.selfCountry) {
                entry.identity.nationality = side.selfCountry;
                entry.identity.countryName = ISO2_TO_COUNTRY_NAME[side.selfCountry] ?? side.selfCountry;
              }
            }

            const perspective: PlayerMatchPerspective = {
              matchId: `ts-${m.id}`,
              date: dateStr,
              timestamp: startMs,
              seasonYear,
              tournamentId,
              tournamentName,
              tournamentLevel: level === 'M' ? 'M' : 'A',
              countryCode: resolveCountryIso2(m.competition_json?.country),
              round: (m.competition_json?.category ?? 'Main').replace(' - Main', ''),
              roundOrder: 1,
              surface: rapidSurface,
              baseSurface,
              indoor: false,
              bestOf: 3,
              score: scoreSummary,
              status: matchStatus,
              won: false,
              wonFirstSet: false,
              wonASet: false,
              wonStraightSets: false,
              wonBagelSet: false,
              wonFromBehind: false,
              playerRank: side.selfRank,
              opponentId: oppPlayerId,
              opponentName: side.oppName,
              opponentNationality: side.oppCountry,
              opponentRank: side.oppRank,
              durationMinutes: null,
              setsPlayed: null,
              playerGames: null,
              opponentGames: null,
              totalGames: null,
              firstSetGames: null,
              tiebreaksPlayed: 0,
              firstBreakOwn: false,
              firstPointOwn: false,
              playerStats: { ...EMPTY_STATS },
              opponentStats: { ...EMPTY_STATS },
              hasCompleteServeStats: false,
              eloAfter: 0,
            };

            if (!entry.matches.some((existing) => existing.matchId === perspective.matchId)) {
              entry.matches.push(perspective);
            }
          }
        }
      }
    }

    if (tourSeen.has('BOTH')) tournTour = 'BOTH';
    else if (tourSeen.has('ATP') && tourSeen.has('WTA')) tournTour = 'BOTH';
    else if (tourSeen.has('WTA')) tournTour = 'WTA';
    else tournTour = 'ATP';

    const startDate = Number.isFinite(minTs) ? formatIsoDate(minTs) : formatIsoDate(fetchedAt);
    const endDate = maxTs > 0 ? formatIsoDate(maxTs) : startDate;

    tournaments.push({
      id: tournamentId,
      name: tournamentName,
      tour: tournTour,
      surface: tournSurface,
      indoor: false,
      level: inferTournamentLevel(tournamentName),
      city: tournCountry || 'Sede por confirmar',
      countryCode: resolveCountryIso2(tournCountry),
      startDate,
      endDate,
      points: inferTournamentPoints(tournamentName),
      status: hasLive ? 'live' : 'upcoming',
    });
  }

  // Sort tournaments: live first, United Cup/higher level next, then startDate asc
  tournaments.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'live' ? -1 : 1;
    if (a.level !== b.level) {
      const rank = { G: 0, M: 1, A: 2 };
      return rank[a.level] - rank[b.level];
    }
    return a.startDate.localeCompare(b.startDate);
  });

  // Sort featured matches: LIVE first, then United Cup, then earliest start time
  const matchSortMap = new Map<string, number>();
  for (const t of overviewData) {
    for (const m of t.matches ?? []) {
      matchSortMap.set(`ts-m-${m.id}`, inferImportanceScore(m, t.name));
    }
  }
  featuredMatches.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'live' ? -1 : 1;
    const impA = matchSortMap.get(a.id) ?? 9999;
    const impB = matchSortMap.get(b.id) ?? 9999;
    if (impA !== impB) return impA - impB;
    return a.time.localeCompare(b.time);
  });

  let playerStatsCount = 0;
  const players: PlayerRecord[] = [...playersMap.values()]
    .map((entry) => {
      const rawPs =
        rawPlayerStatsMap?.[String(entry.rawPlayerId)] ??
        rawPlayerStatsMap?.[entry.identity.playerId];
      const playerStatsBySurface = buildPlayerStatsBySurface(rawPs, entry.identity.tour);
      if (playerStatsBySurface) playerStatsCount++;
      return {
        identity: entry.identity,
        matches: entry.matches.sort((a, b) => b.timestamp - a.timestamp),
        careerYearlyStats: [],
        ...(playerStatsBySurface ? { playerStatsBySurface } : {}),
      };
    })
    .sort((a, b) => a.identity.latestRank - b.identity.latestRank);

  const syncDate = formatIsoDate(fetchedAt);
  const statsNewsNote =
    playerStatsCount > 0
      ? `Incluye estadísticas reales last12 (/player-stats) para ${playerStatsCount} jugadores (SPW, RPW, % Hold, % Break, DR, Aces, DF, BP).`
      : `Sin objeto playerStats en este snapshot; cuando /data/tennisstats.json incluya /player-stats (last12), Top Index y Players mostrarán automáticamente SPW, RPW, % Hold, % Break, DR, Aces, DF y BP.`;

  const news: ContextNewsItem[] = [
    {
      id: 'ts-sync-summary',
      tour: 'BOTH',
      category: 'TOURNAMENT_CONTEXT',
      title: `Snapshot TennisStats cargado · ${totalMatches} partidos en ${tournaments.length} torneos`,
      summary: `Sincronización local desde /data/tennisstats.json (${singlesMatchCount} partidos singles ATP/WTA, ${liveMatchCount} en vivo). ${statsNewsNote}`,
      source: 'GitHub Actions · sync.js',
      date: syncDate,
      evidenceLevel: 'CONFIRMED',
      affectedMarkets:
        playerStatsCount > 0
          ? ['Calendario', 'En vivo', 'Player Stats L12']
          : ['Calendario', 'En vivo', 'Forma U12'],
    },
    ...liveMatchAlerts,
  ];

  // Add United Cup highlight cards so News isn't sparse
  for (const t of tournaments) {
    if (/united cup/i.test(t.name)) {
      news.push({
        id: `ts-tourn-${t.id}`,
        tour: t.tour,
        category: 'TOURNAMENT_CONTEXT',
        title: `${t.name} · ${t.surface} (${t.city})`,
        summary: `Inicio programado ${t.startDate} → ${t.endDate}. Seguí los enfrentamientos y puntajes de forma U12 desde Home y Players.`,
        source: 'TennisStats JSON local',
        date: t.startDate,
        evidenceLevel: 'CONFIRMED',
        affectedMarkets: [t.surface, 'Próximos partidos'],
        tournamentName: t.name,
      });
    }
  }

  return {
    players,
    featuredMatches,
    news,
    tournaments,
    fetchedAt,
    updatedAtIso,
    matchCount: totalMatches,
    liveMatchCount,
    singlesMatchCount,
    tournamentCount: tournaments.length,
    playerStatsCount,
  };
}

export async function loadLocalTennisStats(
  fetchImpl: typeof fetch = fetch,
  localUrl: string = LOCAL_TENNISSTATS_URL,
  remoteUrl: string = REMOTE_TENNISSTATS_URL
): Promise<LocalTennisStatsSnapshot> {
  const cacheBustSep = remoteUrl.includes('?') ? '&' : '?';
  const remoteWithBust = `${remoteUrl}${cacheBustSep}t=${Date.now()}`;

  try {
    const remoteRes = await fetchImpl(remoteWithBust, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!remoteRes.ok) {
      throw new Error(
        `HTTP ${remoteRes.status} ${remoteRes.statusText} al leer GitHub raw.`
      );
    }
    const raw: unknown = await remoteRes.json();
    const snapshot = parseTennisStatsSnapshot(raw, Date.now());
    return { ...snapshot, sourceOrigin: 'remote' };
  } catch (remoteErr) {
    console.warn(
      '[TennisStats] No se pudo descargar el JSON remoto, usando respaldo local:',
      remoteErr instanceof Error ? remoteErr.message : remoteErr
    );
  }

  const localRes = await fetchImpl(localUrl, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });

  if (!localRes.ok) {
    throw new Error(
      `No se pudo leer ${localUrl} (${localRes.status} ${localRes.statusText}).`
    );
  }

  const raw: unknown = await localRes.json();
  const snapshot = parseTennisStatsSnapshot(raw, Date.now());
  return { ...snapshot, sourceOrigin: 'local' };
}
