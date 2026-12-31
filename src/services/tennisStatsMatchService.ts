import type {
  BaseSurface,
  PlayerMatchPerspective,
  PlayerMatchStats,
  RapidSurface,
  RapidTour,
} from '../types/rapid';

export interface TennisStatsMatchHistoryResponse {
  success?: boolean;
  playerId?: string;
  totalAvailable?: number;
  events?: Array<Record<string, unknown>>;
  exhibitions?: Array<Record<string, unknown>>;
  message?: string;
}

const EMPTY_SIDE_STATS: PlayerMatchStats = {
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

function toNum(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function parseBaseSurface(raw: unknown): BaseSurface {
  const s = String(raw ?? '').toLowerCase();
  if (s.includes('clay') || s.includes('polvo') || s.includes('arcilla')) return 'Clay';
  if (s.includes('grass') || s.includes('cesped') || s.includes('césped')) return 'Grass';
  if (s.includes('hard') || s.includes('indoor') || s.includes('dura')) return 'Hard';
  return 'Unknown';
}

function parseRapidSurface(raw: unknown, indoor: boolean | null): RapidSurface {
  const base = parseBaseSurface(raw);
  if (base === 'Hard') return indoor ? 'Hard Indoor' : 'Hard Outdoor';
  if (base === 'Clay') return indoor ? 'Clay Indoor' : 'Clay Outdoor';
  if (base === 'Grass') return 'Grass';
  return 'Unknown';
}

function detectTournamentLevel(name: string, isExhibition: boolean): PlayerMatchPerspective['tournamentLevel'] {
  if (isExhibition) return 'E';
  const s = name.toLowerCase();
  if (
    s.includes('australian open') ||
    s.includes('roland garros') ||
    s.includes('french open') ||
    s.includes('wimbledon') ||
    s.includes('us open')
  ) {
    return 'G';
  }
  if (
    s.includes('masters') ||
    s.includes('finals -') ||
    s.includes('indian wells') ||
    s.includes('miami open') ||
    s.includes('monte carlo') ||
    s.includes('madrid open') ||
    s.includes('rome') ||
    s.includes('cincinnati') ||
    s.includes('shanghai') ||
    s.includes('paris') ||
    s.includes('wta 1000') ||
    s.includes('canada') ||
    s.includes('toronto') ||
    s.includes('montreal')
  ) {
    return 'M';
  }
  if (s.includes('challenger') || s.includes('itf') || s.includes('m15') || s.includes('m25') || s.includes('w15') || s.includes('w25')) {
    return 'C';
  }
  return 'A';
}

function isExhibitionTournament(name: string): boolean {
  const s = name.toLowerCase();
  return (
    s.includes('exhibition') ||
    s.includes('six kings') ||
    s.includes('laver cup') ||
    s.includes('tie break tens') ||
    s.includes('diriyah') ||
    s.includes('kooyong')
  );
}

interface ParsedScoreSummary {
  score: string;
  setsPlayed: number | null;
  playerGames: number | null;
  opponentGames: number | null;
  totalGames: number | null;
  firstSetGames: number | null;
  tiebreaksPlayed: number;
  wonFirstSet: boolean;
  wonASet: boolean;
  wonStraightSets: boolean;
  wonBagelSet: boolean;
  wonFromBehind: boolean;
}

function parseJsonFinalScore(
  rawScore: unknown,
  playerSide: 'home' | 'away',
  matchWon: boolean
): ParsedScoreSummary {
  const oppSide: 'home' | 'away' = playerSide === 'home' ? 'away' : 'home';
  if (!Array.isArray(rawScore) || rawScore.length === 0) {
    return {
      score: '—',
      setsPlayed: null,
      playerGames: null,
      opponentGames: null,
      totalGames: null,
      firstSetGames: null,
      tiebreaksPlayed: 0,
      wonFirstSet: false,
      wonASet: matchWon,
      wonStraightSets: false,
      wonBagelSet: false,
      wonFromBehind: false,
    };
  }

  const sets = new Map<number, { p: number; o: number; tbLoser?: number }>();
  for (const entry of rawScore) {
    if (!entry || typeof entry !== 'object') continue;
    for (const [k, v] of Object.entries(entry as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const obj = v as Record<string, unknown>;
      const setMatch = k.match(/^set(\d+)$/i);
      const tbMatch = k.match(/^set(\d+)_tiebreak$/i);
      if (setMatch) {
        const idx = Number(setMatch[1]);
        const p = toNum(obj[playerSide]);
        const o = toNum(obj[oppSide]);
        if (p !== null && o !== null) {
          sets.set(idx, { ...(sets.get(idx) ?? { p: 0, o: 0 }), p, o });
        }
      } else if (tbMatch) {
        const idx = Number(tbMatch[1]);
        const p = toNum(obj[playerSide]);
        const o = toNum(obj[oppSide]);
        if (p !== null && o !== null) {
          const existing = sets.get(idx);
          const loserPts = Math.min(p, o);
          if (existing) {
            existing.tbLoser = loserPts;
          }
        }
      }
    }
  }

  const ordered = Array.from(sets.entries()).sort((a, b) => a[0] - b[0]);
  if (ordered.length === 0) {
    return {
      score: '—',
      setsPlayed: null,
      playerGames: null,
      opponentGames: null,
      totalGames: null,
      firstSetGames: null,
      tiebreaksPlayed: 0,
      wonFirstSet: false,
      wonASet: matchWon,
      wonStraightSets: false,
      wonBagelSet: false,
      wonFromBehind: false,
    };
  }

  let playerGames = 0;
  let opponentGames = 0;
  let playerSetsWon = 0;
  let oppSetsWon = 0;
  let tiebreaksPlayed = 0;
  let wonBagelSet = false;
  const parts: string[] = [];

  for (const [, s] of ordered) {
    playerGames += s.p;
    opponentGames += s.o;
    if (s.p > s.o) playerSetsWon++;
    else if (s.o > s.p) oppSetsWon++;
    if (s.p === 6 && s.o === 0) wonBagelSet = true;
    const isTb = s.tbLoser !== undefined || (Math.max(s.p, s.o) === 7 && Math.min(s.p, s.o) === 6);
    if (isTb) tiebreaksPlayed++;
    parts.push(s.tbLoser !== undefined ? `${s.p}-${s.o}(${s.tbLoser})` : `${s.p}-${s.o}`);
  }

  const first = ordered[0][1];
  const wonFirstSet = first.p > first.o;
  const firstSetGames = first.p + first.o;
  return {
    score: parts.join(' '),
    setsPlayed: ordered.length,
    playerGames,
    opponentGames,
    totalGames: playerGames + opponentGames,
    firstSetGames,
    tiebreaksPlayed,
    wonFirstSet,
    wonASet: playerSetsWon > 0,
    wonStraightSets: matchWon && oppSetsWon === 0,
    wonBagelSet,
    wonFromBehind: matchWon && !wonFirstSet,
  };
}

function readSidePair(
  obj: Record<string, unknown> | undefined,
  field: string,
  side: 'home' | 'away'
): { won: number | null; total: number | null } {
  const node = obj?.[field];
  if (!node || typeof node !== 'object') return { won: null, total: null };
  const sideObj = (node as Record<string, unknown>)[side];
  if (!sideObj || typeof sideObj !== 'object') return { won: null, total: null };
  const s = sideObj as Record<string, unknown>;
  return {
    won: toNum(s.won),
    total: toNum(s.total),
  };
}

function readSideScalar(
  obj: Record<string, unknown> | undefined,
  field: string,
  side: 'home' | 'away'
): number | null {
  const node = obj?.[field];
  if (!node || typeof node !== 'object') return null;
  return toNum((node as Record<string, unknown>)[side]);
}

function parseSideStats(
  matchBlock: Record<string, unknown> | undefined,
  side: 'home' | 'away',
  gamesPlayedTotal: number | null
): { stats: PlayerMatchStats; complete: boolean } {
  if (!matchBlock) return { stats: { ...EMPTY_SIDE_STATS }, complete: false };

  const aces = readSideScalar(matchBlock, 'aces', side);
  const doubleFaults = readSideScalar(matchBlock, 'double_faults', side);
  const firstSrv = readSidePair(matchBlock, 'first_serve_points_won', side);
  const secondSrv = readSidePair(matchBlock, 'second_serve_points_won', side);
  const spw = readSidePair(matchBlock, 'service_points_won', side);
  const bpSaved = readSidePair(matchBlock, 'break_points_saved', side);
  const srvGames = readSidePair(matchBlock, 'service_games_won', side);

  const firstServesIn = firstSrv.total;
  const firstServePointsWon = firstSrv.won;
  const secondServePointsWon = secondSrv.won;
  const servicePoints =
    spw.total ??
    (firstSrv.total !== null && secondSrv.total !== null
      ? firstSrv.total + secondSrv.total
      : null);

  const derivedServiceGames =
    gamesPlayedTotal !== null && gamesPlayedTotal > 0
      ? Math.round(gamesPlayedTotal / 2)
      : null;

  const complete =
    servicePoints !== null &&
    servicePoints > 0 &&
    firstServesIn !== null &&
    firstServePointsWon !== null &&
    secondServePointsWon !== null;

  return {
    stats: {
      aces,
      doubleFaults,
      servicePoints,
      firstServesIn,
      firstServePointsWon,
      secondServePointsWon,
      serviceGamesObserved: srvGames.total,
      serviceGamesDerived: srvGames.total ?? derivedServiceGames,
      breakPointsSaved: bpSaved.won,
      breakPointsFaced: bpSaved.total,
    },
    complete,
  };
}

/**
 * Parses real TennisStats `/matches-list` + `/match-details` events into typed
 * `PlayerMatchPerspective[]` sorted newest-first. Zero fabricated stats.
 */
export function parseTennisStatsMatchEvents(
  rawPlayerId: string | number,
  tour: RapidTour,
  events: Array<Record<string, unknown>>,
  playerNameFallback = ''
): { matches: PlayerMatchPerspective[]; exhibitions: PlayerMatchPerspective[] } {
  const targetIdStr = String(rawPlayerId).trim();
  const matches: PlayerMatchPerspective[] = [];
  const exhibitions: PlayerMatchPerspective[] = [];

  for (const ev of events) {
    if (!ev || typeof ev !== 'object') continue;
    const matchIdNum = ev.id ?? ev.event_id;
    if (matchIdNum == null) continue;

    const homeId = ev.home_player1_id != null ? String(ev.home_player1_id) : '';
    const awayId = ev.away_player1_id != null ? String(ev.away_player1_id) : '';
    const isHome = homeId === targetIdStr;
    const isAway = awayId === targetIdStr;
    if (!isHome && !isAway) continue;

    const playerSide: 'home' | 'away' = isHome ? 'home' : 'away';
    const oppSide: 'home' | 'away' = isHome ? 'away' : 'home';
    const oppRawId = isHome ? awayId : homeId;
    const oppName = String(
      (isHome ? ev.away_player_names : ev.home_player_names) ??
        ev.opponent_name ??
        (oppRawId ? `Jugador #${oppRawId}` : '—')
    ).trim();
    const oppRankRaw = toNum(ev.opponent_rank_at_match);
    const opponentRank =
      oppRankRaw !== null && oppRankRaw > 0 ? Math.round(oppRankRaw) : null;
    const rawOppIso = String(ev.opponent_country_iso ?? '').trim().toLowerCase();
    const opponentNationality =
      rawOppIso && rawOppIso !== 'united-nations' && rawOppIso.length === 2
        ? rawOppIso.toUpperCase()
        : '';

    const startSec = toNum(ev.unix_start_time);
    if (!startSec || startSec <= 0) continue;
    const timestamp = startSec * 1000;
    const isoDate = new Date(timestamp).toISOString().slice(0, 10);
    const seasonYear = Number(isoDate.slice(0, 4));

    const tournamentName = String(ev.tournament_name ?? '—').trim();
    const isExhibition = isExhibitionTournament(tournamentName);
    const tournamentLevel = detectTournamentLevel(tournamentName, isExhibition);
    const bestOf: 3 | 5 = tour === 'ATP' && tournamentLevel === 'G' ? 5 : 3;

    const winnerStr = String(ev.winner ?? '').toLowerCase();
    const won = winnerStr === playerSide;

    const scoreSummary = parseJsonFinalScore(ev.json_final_score, playerSide, won);
    const groundRaw = String(ev.groundType ?? '').toLowerCase();
    const indoor = groundRaw.includes('indoor') ? true : groundRaw.includes('outdoor') ? false : null;
    const baseSurface = parseBaseSurface(groundRaw);
    const surface = parseRapidSurface(groundRaw, indoor);

    const msRoot =
      ev.match_stats && typeof ev.match_stats === 'object'
        ? (ev.match_stats as Record<string, unknown>)
        : undefined;
    const matchBlock =
      msRoot?.match && typeof msRoot.match === 'object'
        ? (msRoot.match as Record<string, unknown>)
        : undefined;

    const playerParsed = parseSideStats(matchBlock, playerSide, scoreSummary.totalGames);
    const oppParsed = parseSideStats(matchBlock, oppSide, scoreSummary.totalGames);

    const item: PlayerMatchPerspective = {
      matchId: `TS:EV:${String(matchIdNum)}`,
      date: isoDate,
      timestamp,
      seasonYear,
      tournamentId: `TS:TRN:${String(ev.tournament_master_id ?? ev.unique_tournament_master_id ?? '0')}`,
      tournamentName,
      tournamentLevel,
      ...(isExhibition ? { isExhibition: true } : {}),
      round: '—',
      roundOrder: 1,
      surface,
      baseSurface,
      indoor,
      bestOf,
      score: scoreSummary.score,
      status: 'Finished',
      won,
      wonFirstSet: scoreSummary.wonFirstSet,
      wonASet: scoreSummary.wonASet,
      wonStraightSets: scoreSummary.wonStraightSets,
      wonBagelSet: scoreSummary.wonBagelSet,
      wonFromBehind: scoreSummary.wonFromBehind,
      playerRank: null,
      opponentId: oppRawId ? `TS:${tour}:${oppRawId}` : 'unknown-opp',
      opponentName: oppName || (playerNameFallback ? 'Rival' : '—'),
      opponentNationality,
      opponentRank,
      durationMinutes: null,
      setsPlayed: scoreSummary.setsPlayed,
      playerGames: scoreSummary.playerGames,
      opponentGames: scoreSummary.opponentGames,
      totalGames: scoreSummary.totalGames,
      firstSetGames: scoreSummary.firstSetGames,
      tiebreaksPlayed: scoreSummary.tiebreaksPlayed,
      firstBreakOwn: false,
      firstPointOwn: false,
      playerStats: playerParsed.stats,
      opponentStats: oppParsed.stats,
      hasCompleteServeStats: playerParsed.complete && oppParsed.complete,
      eloAfter: 0,
    };

    if (isExhibition) {
      exhibitions.push(item);
    } else {
      matches.push(item);
    }
  }

  matches.sort((a, b) => b.timestamp - a.timestamp);
  exhibitions.sort((a, b) => b.timestamp - a.timestamp);
  return { matches, exhibitions };
}
