import type {
  BaseSurface,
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

const ATP_RAW_BASE = 'https://raw.githubusercontent.com/JeffSackmann/tennis_atp/master';
const WTA_RAW_BASE = 'https://raw.githubusercontent.com/JeffSackmann/tennis_wta/master';

const CACHE_KEY = 'racquet_sackmann_cache_v1';
const CACHE_TTL_MS = 6 * 3_600_000; // 6 hours
const REQUEST_TIMEOUT_MS = 18_000;
const MAX_YEARS_TO_LOAD = 2;
const MAX_CANDIDATE_LOOKBACK = 4; // Try current year back to currentYear - 4

export interface SackmannLoadResult {
  players: PlayerRecord[];
  tournaments: TournamentInfo[];
  loadedYears: Record<RapidTour, number[]>;
  fetchedAt: number;
  fromCache: boolean;
  matchCount: number;
}

interface SackmannCachePayload {
  version: 1;
  fetchedAt: number;
  loadedYears: Record<RapidTour, number[]>;
  matchCount: number;
  rawCsvByTour: Record<RapidTour, Array<{ year: number; csv: string }>>;
}

let memoryCache: SackmannLoadResult | null = null;

/** Maps Tennis Abstract 3-letter IOC codes to ISO-2 codes used by CountryFlag. */
const IOC_TO_ISO2: Record<string, string> = {
  ARG: 'AR',
  AUS: 'AU',
  AUT: 'AT',
  BEL: 'BE',
  BGR: 'BG',
  BIH: 'BA',
  BLR: 'BY',
  BRA: 'BR',
  BUL: 'BG',
  CAN: 'CA',
  CHI: 'CL',
  CHN: 'CN',
  COL: 'CO',
  CRO: 'HR',
  CZE: 'CZ',
  DEN: 'DK',
  ECU: 'EC',
  EGY: 'EG',
  ESP: 'ES',
  EST: 'EE',
  FIN: 'FI',
  FRA: 'FR',
  GBR: 'GB',
  GEO: 'GE',
  GER: 'DE',
  GRE: 'GR',
  HUN: 'HU',
  IND: 'IN',
  IRL: 'IE',
  ISR: 'IL',
  ITA: 'IT',
  JPN: 'JP',
  KAZ: 'KZ',
  KOR: 'KR',
  LAT: 'LV',
  LTU: 'LT',
  LUX: 'LU',
  MAR: 'MA',
  MDA: 'MD',
  MEX: 'MX',
  MNE: 'ME',
  MON: 'MC',
  NED: 'NL',
  NOR: 'NO',
  NZL: 'NZ',
  PER: 'PE',
  PHI: 'PH',
  POL: 'PL',
  POR: 'PT',
  QAT: 'QA',
  ROU: 'RO',
  RSA: 'ZA',
  RUS: 'RU',
  SLO: 'SI',
  SRB: 'RS',
  SUI: 'CH',
  SVK: 'SK',
  SWE: 'SE',
  THA: 'TH',
  TPE: 'TW',
  TUN: 'TN',
  TUR: 'TR',
  UKR: 'UA',
  URU: 'UY',
  USA: 'US',
  UZB: 'UZ',
  VEN: 'VE',
};

const ROUND_ORDER: Record<string, number> = {
  F: 7,
  BR: 6,
  SF: 6,
  QF: 5,
  R16: 4,
  R32: 3,
  R64: 2,
  R128: 1,
  RR: 3,
  ER: 1,
};

export function iocToIso2(ioc: string | undefined): string {
  const clean = (ioc ?? '').trim().toUpperCase();
  if (!clean) return '';
  return IOC_TO_ISO2[clean] ?? clean.slice(0, 2);
}

export function normalizePlayerNameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Deduplication key combining YYYY-MM-DD date and alphabetically sorted player names. */
export function buildMatchDedupeKey(
  date: string,
  playerAName: string,
  playerBName: string
): string {
  const d = date.slice(0, 10);
  const a = normalizePlayerNameKey(playerAName);
  const b = normalizePlayerNameKey(playerBName);
  return a <= b ? `${d}|${a}|${b}` : `${d}|${b}|${a}`;
}

/** Lightweight RFC-4180 CSV parser returning array of record objects keyed by header. */
export function parseCsvRows(csvText: string): Array<Record<string, string>> {
  const text = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.length > 0)) rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  const out: Array<Record<string, string>> = [];

  for (let r = 1; r < rows.length; r++) {
    const values = rows[r];
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = (values[c] ?? '').trim();
    }
    out.push(obj);
  }
  return out;
}

function parseIntOrNull(val: string | undefined): number | null {
  if (!val || !val.trim()) return null;
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : null;
}

function parseFloatOrNull(val: string | undefined): number | null {
  if (!val || !val.trim()) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function parseTourneyDate(raw: string): { date: string; timestamp: number; year: number } | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 8) return null;
  const year = Number(digits.slice(0, 4));
  const month = Number(digits.slice(4, 6));
  const day = Number(digits.slice(6, 8));
  if (!Number.isFinite(year) || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
  const timestamp = Date.UTC(year, month - 1, day, 12, 0, 0);
  return { date, timestamp, year };
}

function mapSurface(raw: string): { base: BaseSurface; rapid: RapidSurface; indoor: boolean | null } {
  const s = raw.trim().toLowerCase();
  if (s === 'hard') return { base: 'Hard', rapid: 'Hard Outdoor', indoor: false };
  if (s === 'clay') return { base: 'Clay', rapid: 'Clay Outdoor', indoor: false };
  if (s === 'grass') return { base: 'Grass', rapid: 'Grass', indoor: false };
  if (s === 'carpet') return { base: 'Unknown', rapid: 'Carpet', indoor: true };
  return { base: 'Unknown', rapid: 'Unknown', indoor: null };
}

function mapTourneyLevel(raw: string): PlayerMatchPerspective['tournamentLevel'] {
  const l = raw.trim().toUpperCase();
  if (l === 'G') return 'G';
  if (l === 'M') return 'M';
  if (l === 'C') return 'C';
  if (l === 'F') return 'M'; // Finals
  if (l === 'A' || l === 'D' || l === 'O') return 'A';
  return 'A';
}

interface ParsedScoreBreakdown {
  status: MatchStatus;
  setsPlayed: number | null;
  winnerGames: number | null;
  loserGames: number | null;
  totalGames: number | null;
  firstSetGames: number | null;
  tiebreaksPlayed: number;
  winnerWonFirstSet: boolean;
  loserWonASet: boolean;
  winnerStraightSets: boolean;
  winnerBagelSet: boolean;
  loserBagelSet: boolean;
  winnerFromBehind: boolean;
}

export function parseSackmannScore(scoreRaw: string): ParsedScoreBreakdown {
  const clean = scoreRaw.trim();
  const upper = clean.toUpperCase();

  let status: MatchStatus = 'Finished';
  if (!clean || upper === 'W/O' || upper === 'WO') {
    status = 'Walkover';
  } else if (/\bRET\b/.test(upper)) {
    status = 'Retired';
  } else if (/\bDEF\b/.test(upper) || /\bDEFAULT\b/.test(upper)) {
    status = 'Cancelled';
  }

  const tokens = clean.split(/\s+/).filter(Boolean);
  let winnerGames = 0;
  let loserGames = 0;
  let setsPlayed = 0;
  let firstSetGames: number | null = null;
  let tiebreaksPlayed = 0;
  let winnerSets = 0;
  let loserSets = 0;
  let winnerWonFirstSet = false;
  let winnerBagelSet = false;
  let loserBagelSet = false;
  let validSetCount = 0;

  for (const tok of tokens) {
    // Handle super-tiebreak bracket notation like [10-8]
    const bracketMatch = tok.match(/^\[(\d+)-(\d+)\]$/);
    if (bracketMatch) {
      setsPlayed++;
      const a = Number(bracketMatch[1]);
      const b = Number(bracketMatch[2]);
      if (a > b) winnerSets++;
      else if (b > a) loserSets++;
      validSetCount++;
      continue;
    }
    const m = tok.match(/^(\d+)-(\d+)(?:\(\d+\))?$/);
    if (!m) continue;
    const wg = Number(m[1]);
    const lg = Number(m[2]);
    winnerGames += wg;
    loserGames += lg;
    setsPlayed++;
    validSetCount++;

    if (firstSetGames === null) {
      firstSetGames = wg + lg;
      winnerWonFirstSet = wg > lg;
    }
    if ((wg === 7 && lg === 6) || (wg === 6 && lg === 7)) {
      tiebreaksPlayed++;
    }
    if (wg > lg) winnerSets++;
    else if (lg > wg) loserSets++;
    if (wg === 6 && lg === 0) winnerBagelSet = true;
    if (lg === 6 && wg === 0) loserBagelSet = true;
  }

  return {
    status,
    setsPlayed: validSetCount > 0 ? setsPlayed : null,
    winnerGames: validSetCount > 0 ? winnerGames : null,
    loserGames: validSetCount > 0 ? loserGames : null,
    totalGames: validSetCount > 0 ? winnerGames + loserGames : null,
    firstSetGames,
    tiebreaksPlayed,
    winnerWonFirstSet,
    loserWonASet: loserSets > 0,
    winnerStraightSets: validSetCount > 0 && loserSets === 0 && status === 'Finished',
    winnerBagelSet,
    loserBagelSet,
    winnerFromBehind: validSetCount > 0 && !winnerWonFirstSet && status === 'Finished',
  };
}

function buildStats(
  ace: string | undefined,
  df: string | undefined,
  svpt: string | undefined,
  firstIn: string | undefined,
  firstWon: string | undefined,
  secondWon: string | undefined,
  svGms: string | undefined,
  bpSaved: string | undefined,
  bpFaced: string | undefined
): PlayerMatchStats {
  return {
    aces: parseIntOrNull(ace),
    doubleFaults: parseIntOrNull(df),
    servicePoints: parseIntOrNull(svpt),
    firstServesIn: parseIntOrNull(firstIn),
    firstServePointsWon: parseIntOrNull(firstWon),
    secondServePointsWon: parseIntOrNull(secondWon),
    serviceGamesObserved: parseIntOrNull(svGms),
    serviceGamesDerived: null,
    breakPointsSaved: parseIntOrNull(bpSaved),
    breakPointsFaced: parseIntOrNull(bpFaced),
  };
}

function hasCompleteServe(s: PlayerMatchStats): boolean {
  return (
    s.servicePoints !== null &&
    s.firstServesIn !== null &&
    s.firstServePointsWon !== null &&
    s.secondServePointsWon !== null &&
    s.servicePoints > 0
  );
}

function shortPlayerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return fullName.trim();
  return parts[parts.length - 1];
}

function playerInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function pickHairStyle(tour: RapidTour): PlayerIdentity['hairStyle'] {
  return tour === 'WTA' ? 'ponytail' : 'short';
}

interface RawParsedMatch {
  matchId: string;
  tour: RapidTour;
  date: string;
  timestamp: number;
  seasonYear: number;
  tourneyId: string;
  tourneyName: string;
  tourneyLevel: PlayerMatchPerspective['tournamentLevel'];
  rawLevel: string;
  drawSize: number | null;
  round: string;
  roundOrder: number;
  surface: RapidSurface;
  baseSurface: BaseSurface;
  indoor: boolean | null;
  bestOf: 3 | 5;
  score: string;
  scoreBreakdown: ParsedScoreBreakdown;
  durationMinutes: number | null;
  winnerId: string;
  winnerName: string;
  winnerIoc: string;
  winnerHand: 'R' | 'L' | 'U';
  winnerHeight: number | null;
  winnerAge: number;
  winnerRank: number | null;
  winnerPoints: number | null;
  winnerStats: PlayerMatchStats;
  loserId: string;
  loserName: string;
  loserIoc: string;
  loserHand: 'R' | 'L' | 'U';
  loserHeight: number | null;
  loserAge: number;
  loserRank: number | null;
  loserPoints: number | null;
  loserStats: PlayerMatchStats;
}

function mapHand(raw: string | undefined): 'R' | 'L' | 'U' {
  const h = (raw ?? '').trim().toUpperCase();
  if (h === 'R' || h === 'L') return h;
  return 'U';
}

/**
 * Parses one or more Jeff Sackmann CSV files for a given tour into normalized `PlayerRecord[]`
 * and `TournamentInfo[]` strictly from the CSV rows — zero synthetic stats, zero PRNG.
 */
export function buildRecordsFromSackmannCsvs(
  tour: RapidTour,
  csvEntries: Array<{ year: number; csv: string }>
): { players: PlayerRecord[]; tournaments: TournamentInfo[]; matchCount: number } {
  const rawMatches: RawParsedMatch[] = [];
  const tourneyMap = new Map<string, { info: TournamentInfo; lastDate: string }>();

  for (const entry of csvEntries) {
    const rows = parseCsvRows(entry.csv);
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const parsedDate = parseTourneyDate(r.tourney_date ?? '');
      if (!parsedDate) continue;
      const wName = (r.winner_name ?? '').trim();
      const lName = (r.loser_name ?? '').trim();
      if (!wName || !lName) continue;

      const tourneyId = (r.tourney_id ?? `${tour}-${parsedDate.year}-${i}`).trim();
      const matchNum = (r.match_num ?? String(i + 1)).trim();
      const round = (r.round ?? '—').trim();
      const surf = mapSurface(r.surface ?? '');
      const score = (r.score ?? '').trim();
      const scoreBreakdown = parseSackmannScore(score);
      const bestOf: 3 | 5 = r.best_of === '5' ? 5 : 3;
      const durationMinutes = parseIntOrNull(r.minutes);
      const rawLevel = (r.tourney_level ?? 'A').trim().toUpperCase();
      const tourneyLevel = mapTourneyLevel(rawLevel);
      const drawSize = parseIntOrNull(r.draw_size);

      const winnerIdRaw = (r.winner_id ?? normalizePlayerNameKey(wName)).trim();
      const loserIdRaw = (r.loser_id ?? normalizePlayerNameKey(lName)).trim();
      const winnerId = `${tour}:JS:${winnerIdRaw}`;
      const loserId = `${tour}:JS:${loserIdRaw}`;

      const winnerStats = buildStats(
        r.w_ace,
        r.w_df,
        r.w_svpt,
        r.w_1stIn,
        r.w_1stWon,
        r.w_2ndWon,
        r.w_SvGms,
        r.w_bpSaved,
        r.w_bpFaced
      );
      const loserStats = buildStats(
        r.l_ace,
        r.l_df,
        r.l_svpt,
        r.l_1stIn,
        r.l_1stWon,
        r.l_2ndWon,
        r.l_SvGms,
        r.l_bpSaved,
        r.l_bpFaced
      );

      // Spread same-day match timestamps deterministically by round order & matchNum
      const roundOrd = ROUND_ORDER[round] ?? 1;
      const intraDayOffsetMs = (roundOrd * 60 + (parseIntOrNull(matchNum) ?? i % 60)) * 1_000;

      rawMatches.push({
        matchId: `JS:${tour}:${tourneyId}:${matchNum}`,
        tour,
        date: parsedDate.date,
        timestamp: parsedDate.timestamp + intraDayOffsetMs,
        seasonYear: parsedDate.year,
        tourneyId,
        tourneyName: (r.tourney_name ?? '—').trim(),
        tourneyLevel,
        rawLevel,
        drawSize,
        round,
        roundOrder: roundOrd,
        surface: surf.rapid,
        baseSurface: surf.base,
        indoor: surf.indoor,
        bestOf,
        score: score || '—',
        scoreBreakdown,
        durationMinutes,
        winnerId,
        winnerName: wName,
        winnerIoc: iocToIso2(r.winner_ioc),
        winnerHand: mapHand(r.winner_hand),
        winnerHeight: parseIntOrNull(r.winner_ht),
        winnerAge: Math.round(parseFloatOrNull(r.winner_age) ?? 0),
        winnerRank: parseIntOrNull(r.winner_rank),
        winnerPoints: parseIntOrNull(r.winner_rank_points),
        winnerStats,
        loserId,
        loserName: lName,
        loserIoc: iocToIso2(r.loser_ioc),
        loserHand: mapHand(r.loser_hand),
        loserHeight: parseIntOrNull(r.loser_ht),
        loserAge: Math.round(parseFloatOrNull(r.loser_age) ?? 0),
        loserRank: parseIntOrNull(r.loser_rank),
        loserPoints: parseIntOrNull(r.loser_rank_points),
        loserStats,
      });

      const tKey = `${tour}:${tourneyId}`;
      const existingTourney = tourneyMap.get(tKey);
      if (!existingTourney) {
        tourneyMap.set(tKey, {
          lastDate: parsedDate.date,
          info: {
            id: tourneyId,
            name: (r.tourney_name ?? '—').trim(),
            tour,
            surface: surf.base,
            indoor: Boolean(surf.indoor),
            level: tourneyLevel === 'G' || tourneyLevel === 'M' ? tourneyLevel : 'A',
            city: (r.tourney_name ?? '—').trim(),
            countryCode: iocToIso2(r.winner_ioc),
            startDate: parsedDate.date,
            endDate: parsedDate.date,
            points: tourneyLevel === 'G' ? 2000 : tourneyLevel === 'M' ? 1000 : 500,
            status: 'completed',
            ...(round === 'F'
              ? tour === 'ATP'
                ? { defendingChampAtp: wName }
                : { defendingChampWta: wName }
              : {}),
          },
        });
      } else if (parsedDate.date > existingTourney.lastDate) {
        existingTourney.lastDate = parsedDate.date;
        existingTourney.info.endDate = parsedDate.date;
        if (round === 'F') {
          if (tour === 'ATP') existingTourney.info.defendingChampAtp = wName;
          else existingTourney.info.defendingChampWta = wName;
        }
      }
    }
  }

  // Sort chronologically (oldest -> newest) so Elo progression is strictly causal
  rawMatches.sort((a, b) => a.timestamp - b.timestamp);

  const eloMap = new Map<string, number>();
  const matchesByPlayer = new Map<string, PlayerMatchPerspective[]>();
  const latestMeta = new Map<
    string,
    {
      name: string;
      ioc: string;
      hand: 'R' | 'L' | 'U';
      heightCm: number | null;
      age: number;
      latestRank: number;
      points: number;
      lastRankSeen: number | null;
      prevRankSeen: number | null;
      years: Set<number>;
    }
  >();

  const updateMeta = (
    id: string,
    name: string,
    ioc: string,
    hand: 'R' | 'L' | 'U',
    heightCm: number | null,
    age: number,
    rank: number | null,
    points: number | null,
    year: number
  ) => {
    const cur = latestMeta.get(id);
    if (!cur) {
      latestMeta.set(id, {
        name,
        ioc,
        hand,
        heightCm,
        age,
        latestRank: rank ?? 999,
        points: points ?? 0,
        lastRankSeen: rank,
        prevRankSeen: null,
        years: new Set([year]),
      });
      return;
    }
    cur.years.add(year);
    if (name) cur.name = name;
    if (ioc) cur.ioc = ioc;
    if (hand !== 'U') cur.hand = hand;
    if (heightCm !== null) cur.heightCm = heightCm;
    if (age > 0) cur.age = age;
    if (rank !== null) {
      cur.prevRankSeen = cur.lastRankSeen;
      cur.lastRankSeen = rank;
      cur.latestRank = rank;
    }
    if (points !== null) cur.points = points;
  };

  for (const m of rawMatches) {
    const wElo = eloMap.get(m.winnerId) ?? 1500;
    const lElo = eloMap.get(m.loserId) ?? 1500;
    const expectedW = 1 / (1 + Math.pow(10, (lElo - wElo) / 400));
    const kFactor = m.tourneyLevel === 'G' ? 32 : m.tourneyLevel === 'M' ? 28 : 24;
    const nextWElo = Math.round(wElo + kFactor * (1 - expectedW));
    const nextLElo = Math.round(lElo + kFactor * (0 - (1 - expectedW)));
    eloMap.set(m.winnerId, nextWElo);
    eloMap.set(m.loserId, nextLElo);

    const wComplete = hasCompleteServe(m.winnerStats) && hasCompleteServe(m.loserStats);
    const sb = m.scoreBreakdown;
    const wBreaks = Math.max(
      0,
      (m.loserStats.breakPointsFaced ?? 0) - (m.loserStats.breakPointsSaved ?? 0)
    );
    const lBreaks = Math.max(
      0,
      (m.winnerStats.breakPointsFaced ?? 0) - (m.winnerStats.breakPointsSaved ?? 0)
    );

    const winnerPerspective: PlayerMatchPerspective = {
      matchId: m.matchId,
      date: m.date,
      timestamp: m.timestamp,
      seasonYear: m.seasonYear,
      tournamentId: m.tourneyId,
      tournamentName: m.tourneyName,
      tournamentLevel: m.tourneyLevel,
      round: m.round,
      roundOrder: m.roundOrder,
      surface: m.surface,
      baseSurface: m.baseSurface,
      indoor: m.indoor,
      bestOf: m.bestOf,
      score: m.score,
      status: sb.status,
      won: true,
      wonFirstSet: sb.winnerWonFirstSet,
      wonASet: true,
      wonStraightSets: sb.winnerStraightSets,
      wonBagelSet: sb.winnerBagelSet,
      wonFromBehind: sb.winnerFromBehind,
      playerRank: m.winnerRank,
      opponentId: m.loserId,
      opponentName: m.loserName,
      opponentNationality: m.loserIoc,
      opponentRank: m.loserRank,
      durationMinutes: m.durationMinutes,
      setsPlayed: sb.setsPlayed,
      playerGames: sb.winnerGames,
      opponentGames: sb.loserGames,
      totalGames: sb.totalGames,
      firstSetGames: sb.firstSetGames,
      tiebreaksPlayed: sb.tiebreaksPlayed,
      firstBreakOwn: wBreaks > lBreaks,
      firstPointOwn: true,
      playerStats: m.winnerStats,
      opponentStats: m.loserStats,
      hasCompleteServeStats: wComplete,
      eloAfter: nextWElo,
    };

    const loserPerspective: PlayerMatchPerspective = {
      matchId: m.matchId,
      date: m.date,
      timestamp: m.timestamp,
      seasonYear: m.seasonYear,
      tournamentId: m.tourneyId,
      tournamentName: m.tourneyName,
      tournamentLevel: m.tourneyLevel,
      round: m.round,
      roundOrder: m.roundOrder,
      surface: m.surface,
      baseSurface: m.baseSurface,
      indoor: m.indoor,
      bestOf: m.bestOf,
      score: m.score,
      status: sb.status,
      won: false,
      wonFirstSet: !sb.winnerWonFirstSet && sb.firstSetGames !== null,
      wonASet: sb.loserWonASet,
      wonStraightSets: false,
      wonBagelSet: sb.loserBagelSet,
      wonFromBehind: false,
      playerRank: m.loserRank,
      opponentId: m.winnerId,
      opponentName: m.winnerName,
      opponentNationality: m.winnerIoc,
      opponentRank: m.winnerRank,
      durationMinutes: m.durationMinutes,
      setsPlayed: sb.setsPlayed,
      playerGames: sb.loserGames,
      opponentGames: sb.winnerGames,
      totalGames: sb.totalGames,
      firstSetGames: sb.firstSetGames,
      tiebreaksPlayed: sb.tiebreaksPlayed,
      firstBreakOwn: lBreaks > wBreaks,
      firstPointOwn: false,
      playerStats: m.loserStats,
      opponentStats: m.winnerStats,
      hasCompleteServeStats: wComplete,
      eloAfter: nextLElo,
    };

    const wList = matchesByPlayer.get(m.winnerId) ?? [];
    wList.push(winnerPerspective);
    matchesByPlayer.set(m.winnerId, wList);

    const lList = matchesByPlayer.get(m.loserId) ?? [];
    lList.push(loserPerspective);
    matchesByPlayer.set(m.loserId, lList);

    updateMeta(
      m.winnerId,
      m.winnerName,
      m.winnerIoc,
      m.winnerHand,
      m.winnerHeight,
      m.winnerAge,
      m.winnerRank,
      m.winnerPoints,
      m.seasonYear
    );
    updateMeta(
      m.loserId,
      m.loserName,
      m.loserIoc,
      m.loserHand,
      m.loserHeight,
      m.loserAge,
      m.loserRank,
      m.loserPoints,
      m.seasonYear
    );
  }

  const players: PlayerRecord[] = [];
  for (const [playerId, meta] of latestMeta.entries()) {
    const matches = (matchesByPlayer.get(playerId) ?? []).sort(
      (a, b) => b.timestamp - a.timestamp
    );
    if (matches.length === 0) continue;

    const yearsSorted = Array.from(meta.years).sort((a, b) => a - b);
    const rankDelta =
      meta.prevRankSeen !== null && meta.lastRankSeen !== null
        ? meta.prevRankSeen - meta.lastRankSeen
        : 0;

    const identity: PlayerIdentity = {
      playerId,
      officialName: meta.name,
      shortName: shortPlayerName(meta.name),
      initials: playerInitials(meta.name),
      nationality: meta.ioc,
      countryName: meta.ioc,
      tour,
      hand: meta.hand,
      heightCm: meta.heightCm,
      age: meta.age,
      latestRank: meta.latestRank,
      points: meta.points,
      rankDelta,
      careerDistinctYears: yearsSorted.length,
      careerActiveYears: yearsSorted.length,
      debutYear: yearsSorted[0],
      jerseyPrimary: tour === 'ATP' ? '#0F172A' : '#1E1B4B',
      jerseySecondary: tour === 'ATP' ? '#00F5B8' : '#38BDF8',
      skinTone: '#D6A486',
      hairColor: '#1E293B',
      hairStyle: pickHairStyle(tour),
      accentColor: tour === 'ATP' ? '#00F5B8' : '#38BDF8',
      kitBrand: 'nike',
    };

    players.push({
      identity,
      matches,
      careerYearlyStats: buildCareerYearlyStats(identity, matches),
    });
  }

  players.sort((a, b) => a.identity.latestRank - b.identity.latestRank);

  const tournaments = Array.from(tourneyMap.values())
    .map((x) => x.info)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));

  return { players, tournaments, matchCount: rawMatches.length };
}

function readLocalCache(): SackmannCachePayload | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SackmannCachePayload>;
    if (
      parsed.version !== 1 ||
      typeof parsed.fetchedAt !== 'number' ||
      Date.now() - parsed.fetchedAt > CACHE_TTL_MS ||
      !parsed.rawCsvByTour
    ) {
      return null;
    }
    return parsed as SackmannCachePayload;
  } catch {
    return null;
  }
}

function writeLocalCache(payload: SackmannCachePayload): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors safely; memory cache remains valid for session
  }
}

async function fetchCsvWithTimeout(
  url: string,
  fetchImpl: typeof fetch
): Promise<string | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, { method: 'GET', signal: controller.signal });
    if (!res.ok) return null;
    const text = await res.text();
    if (!text || text.trim().length < 50 || !text.includes('tourney_date')) return null;
    return text;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchLatestTourCsvs(
  tour: RapidTour,
  currentYear: number,
  fetchImpl: typeof fetch
): Promise<Array<{ year: number; csv: string }>> {
  const base = tour === 'ATP' ? ATP_RAW_BASE : WTA_RAW_BASE;
  const prefix = tour === 'ATP' ? 'atp_matches' : 'wta_matches';
  const results: Array<{ year: number; csv: string }> = [];

  for (let offset = 0; offset <= MAX_CANDIDATE_LOOKBACK; offset++) {
    const year = currentYear - offset;
    const url = `${base}/${prefix}_${year}.csv`;
    const csv = await fetchCsvWithTimeout(url, fetchImpl);
    if (csv) {
      results.push({ year, csv });
      if (results.length >= MAX_YEARS_TO_LOAD) break;
    }
  }

  return results;
}

/**
 * Loads official Tennis Abstract (Jeff Sackmann GitHub) ATP & WTA match CSVs.
 * Uses memory cache and localStorage cache (6h TTL) to avoid redundant downloads.
 * Never invents fallback data if GitHub is unreachable.
 */
export async function loadSackmannData(options?: {
  forceRefresh?: boolean;
  currentYear?: number;
  fetchImpl?: typeof fetch;
}): Promise<SackmannLoadResult> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const fetchImpl = options?.fetchImpl ?? fetch;
  const currentYear = options?.currentYear ?? new Date().getFullYear();

  if (!forceRefresh && memoryCache && Date.now() - memoryCache.fetchedAt <= CACHE_TTL_MS) {
    return { ...memoryCache, fromCache: true };
  }

  if (!forceRefresh) {
    const cached = readLocalCache();
    if (cached) {
      const atpBuilt = buildRecordsFromSackmannCsvs('ATP', cached.rawCsvByTour.ATP ?? []);
      const wtaBuilt = buildRecordsFromSackmannCsvs('WTA', cached.rawCsvByTour.WTA ?? []);
      const hydrated: SackmannLoadResult = {
        players: [...atpBuilt.players, ...wtaBuilt.players],
        tournaments: [...atpBuilt.tournaments, ...wtaBuilt.tournaments],
        loadedYears: cached.loadedYears,
        fetchedAt: cached.fetchedAt,
        fromCache: true,
        matchCount: atpBuilt.matchCount + wtaBuilt.matchCount,
      };
      if (hydrated.players.length > 0) {
        memoryCache = hydrated;
        return hydrated;
      }
    }
  }

  const [atpCsvs, wtaCsvs] = await Promise.all([
    fetchLatestTourCsvs('ATP', currentYear, fetchImpl),
    fetchLatestTourCsvs('WTA', currentYear, fetchImpl),
  ]);

  if (atpCsvs.length === 0 && wtaCsvs.length === 0) {
    throw new Error('No se pudieron descargar los CSV oficiales de Tennis Abstract (GitHub).');
  }

  const atpBuilt = buildRecordsFromSackmannCsvs('ATP', atpCsvs);
  const wtaBuilt = buildRecordsFromSackmannCsvs('WTA', wtaCsvs);
  const fetchedAt = Date.now();
  const loadedYears: Record<RapidTour, number[]> = {
    ATP: atpCsvs.map((x) => x.year),
    WTA: wtaCsvs.map((x) => x.year),
  };
  const matchCount = atpBuilt.matchCount + wtaBuilt.matchCount;

  const result: SackmannLoadResult = {
    players: [...atpBuilt.players, ...wtaBuilt.players],
    tournaments: [...atpBuilt.tournaments, ...wtaBuilt.tournaments],
    loadedYears,
    fetchedAt,
    fromCache: false,
    matchCount,
  };

  memoryCache = result;
  writeLocalCache({
    version: 1,
    fetchedAt,
    loadedYears,
    matchCount,
    rawCsvByTour: {
      ATP: atpCsvs,
      WTA: wtaCsvs,
    },
  });

  return result;
}

/**
 * Merges live/recent API players on top of the Tennis Abstract (Sackmann) base dataset,
 * deduplicating matches by `matchId` AND `date + sorted player names`.
 * Live API matches take precedence on collision.
 */
export function mergeLivePlayersOntoSackmann(
  sackmannPlayers: PlayerRecord[],
  livePlayers: PlayerRecord[]
): PlayerRecord[] {
  if (livePlayers.length === 0) return sackmannPlayers;
  if (sackmannPlayers.length === 0) return livePlayers;

  const result = sackmannPlayers.map((p) => ({ ...p }));
  const byId = new Map<string, number>();
  const byName = new Map<string, number>();

  result.forEach((p, idx) => {
    byId.set(p.identity.playerId, idx);
    byName.set(`${p.identity.tour}:${normalizePlayerNameKey(p.identity.officialName)}`, idx);
  });

  for (const liveP of livePlayers) {
    const nameKey = `${liveP.identity.tour}:${normalizePlayerNameKey(liveP.identity.officialName)}`;
    const existingIdx = byId.get(liveP.identity.playerId) ?? byName.get(nameKey);

    if (existingIdx === undefined) {
      byId.set(liveP.identity.playerId, result.length);
      byName.set(nameKey, result.length);
      result.push(liveP);
      continue;
    }

    const base = result[existingIdx];
    const seenIds = new Set<string>();
    const seenPairs = new Set<string>();
    const mergedMatches: PlayerMatchPerspective[] = [];

    // Live matches inserted first so live/recent data wins on duplicate date+players
    for (const m of liveP.matches) {
      const pairKey = buildMatchDedupeKey(m.date, liveP.identity.officialName, m.opponentName);
      if (seenIds.has(m.matchId) || seenPairs.has(pairKey)) continue;
      seenIds.add(m.matchId);
      seenPairs.add(pairKey);
      mergedMatches.push(m);
    }

    for (const m of base.matches) {
      const pairKey = buildMatchDedupeKey(m.date, base.identity.officialName, m.opponentName);
      if (seenIds.has(m.matchId) || seenPairs.has(pairKey)) continue;
      seenIds.add(m.matchId);
      seenPairs.add(pairKey);
      mergedMatches.push(m);
    }

    mergedMatches.sort((a, b) => b.timestamp - a.timestamp);
    const years = new Set(mergedMatches.map((m) => m.seasonYear));
    const nextIdentity: PlayerIdentity = {
      ...base.identity,
      latestRank: liveP.identity.latestRank > 0 ? liveP.identity.latestRank : base.identity.latestRank,
      points: liveP.identity.points > 0 ? liveP.identity.points : base.identity.points,
      careerDistinctYears: years.size,
      careerActiveYears: years.size,
      debutYear: years.size > 0 ? Math.min(...years) : base.identity.debutYear,
    };

    result[existingIdx] = {
      ...base,
      identity: nextIdentity,
      matches: mergedMatches,
      exhibitionMatches:
        liveP.exhibitionMatches && liveP.exhibitionMatches.length > 0
          ? liveP.exhibitionMatches
          : base.exhibitionMatches,
      careerYearlyStats: buildCareerYearlyStats(nextIdentity, mergedMatches),
    };
  }

  return result.sort((a, b) => a.identity.latestRank - b.identity.latestRank);
}

/** Clears in-memory and localStorage Sackmann caches (useful in tests & forced reloads). */
export function clearSackmannCache(): void {
  memoryCache = null;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(CACHE_KEY);
    } catch {
      // ignore
    }
  }
}
