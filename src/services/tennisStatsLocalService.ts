import type {
  BaseSurface,
  ContextNewsItem,
  PlayerIdentity,
  PlayerMatchPerspective,
  PlayerMatchStats,
  PlayerRecord,
  RapidSurface,
  RapidTour,
  TournamentInfo,
} from '../types/rapid';
import type { LiveFeaturedMatch } from './liveTennisService';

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

const ISO2_TO_COUNTRY_NAME: Record<string, string> = {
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

function normalizeCountryCode(raw: string | null | undefined): string {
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

/**
 * Parses the local `/data/tennisstats.json` snapshot generated by `sync.js`.
 * Never fabricates box-score statistics (aces, DF, break points, duration) —
 * all unavailable match statistics remain strictly `null`.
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
  const updatedAtIso = typeof root.updatedAt === 'string' ? root.updatedAt : null;
  const parsedUpdated = updatedAtIso ? Date.parse(updatedAtIso) : NaN;
  const fetchedAt = Number.isFinite(parsedUpdated) ? parsedUpdated : fallbackFetchedAt;

  const tournaments: TournamentInfo[] = [];
  const featuredMatches: LiveFeaturedMatch[] = [];
  const playersMap = new Map<string, { identity: PlayerIdentity; matches: PlayerMatchPerspective[] }>();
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
              entry = { identity, matches: [] };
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

  const players: PlayerRecord[] = [...playersMap.values()]
    .map((entry) => ({
      identity: entry.identity,
      matches: entry.matches.sort((a, b) => b.timestamp - a.timestamp),
      careerYearlyStats: [],
    }))
    .sort((a, b) => a.identity.latestRank - b.identity.latestRank);

  const syncDate = formatIsoDate(fetchedAt);
  const news: ContextNewsItem[] = [
    {
      id: 'ts-sync-summary',
      tour: 'BOTH',
      category: 'TOURNAMENT_CONTEXT',
      title: `Snapshot TennisStats cargado · ${totalMatches} partidos en ${tournaments.length} torneos`,
      summary: `Sincronización local desde /data/tennisstats.json (${singlesMatchCount} partidos singles ATP/WTA, ${liveMatchCount} en vivo). Las métricas de box-score (aces, DF, quiebres) se completarán cuando el feed incluya partidos finalizados con estadísticas.`,
      source: 'GitHub Actions · sync.js',
      date: syncDate,
      evidenceLevel: 'CONFIRMED',
      affectedMarkets: ['Calendario', 'En vivo', 'Forma U12'],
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
  };
}

export async function loadLocalTennisStats(
  fetchImpl: typeof fetch = fetch,
  url: string = LOCAL_TENNISSTATS_URL
): Promise<LocalTennisStatsSnapshot> {
  const response = await fetchImpl(url, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(
      `No se pudo leer ${url} (${response.status} ${response.statusText}).`
    );
  }

  const raw: unknown = await response.json();
  return parseTennisStatsSnapshot(raw, Date.now());
}
