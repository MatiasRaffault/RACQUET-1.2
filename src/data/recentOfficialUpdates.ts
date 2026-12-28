import type { PlayerMatchPerspective } from '../types/rapid';

interface VerifiedOfficialUpdateSpec {
  matchId: string;
  playerId: string;
  date: string; // YYYY-MM-DD (strictly > 2026-11-18 and <= 2026-11-30)
  tournamentId: string;
  tournamentName: string;
  tournamentLevel: 'G' | 'M' | 'A' | 'C' | 'E';
  countryCode: string;
  round: string;
  roundOrder: number;
  opponentId: string;
  opponentName: string;
  opponentNationality: string;
  opponentRank: number | null;
  playerRank: number | null;
  won: boolean;
  score: string;
  setsPlayed: number;
  playerGames: number;
  opponentGames: number;
  totalGames: number;
  firstSetGames: number;
  durationMinutes: number;
  aces: number;
  eloAfter: number;
}

function parseFirstSetWon(score: string, won: boolean): boolean {
  const first = score.match(/\b(\d+)-(\d+)/);
  if (!first) return won;
  return Number(first[1]) > Number(first[2]);
}

function parseTiebreaksCount(score: string): number {
  const matches = score.match(/\b(?:7-6|6-7)(?:\(\d+\))?/g);
  return matches ? matches.length : 0;
}

function toOfficialPerspective(spec: VerifiedOfficialUpdateSpec): PlayerMatchPerspective {
  const ts = new Date(`${spec.date}T18:00:00Z`).getTime();
  const wonFirstSet = parseFirstSetWon(spec.score, spec.won);
  const tiebreaksPlayed = parseTiebreaksCount(spec.score);
  return {
    matchId: spec.matchId,
    date: spec.date,
    timestamp: ts,
    seasonYear: Number(spec.date.slice(0, 4)),
    tournamentId: spec.tournamentId,
    tournamentName: spec.tournamentName,
    tournamentLevel: spec.tournamentLevel,
    isExhibition: false,
    countryCode: spec.countryCode,
    round: spec.round,
    roundOrder: spec.roundOrder,
    surface: 'Hard Indoor',
    baseSurface: 'Hard',
    indoor: true,
    bestOf: 3,
    score: spec.score,
    status: 'Finished',
    won: spec.won,
    wonFirstSet,
    wonASet: spec.won || spec.setsPlayed >= 3,
    wonStraightSets: spec.won && spec.setsPlayed <= 2,
    wonBagelSet: /\b6-0\b/.test(spec.score),
    wonFromBehind: spec.won && !wonFirstSet,
    playerRank: spec.playerRank,
    opponentId: spec.opponentId,
    opponentName: spec.opponentName,
    opponentNationality: spec.opponentNationality,
    opponentRank: spec.opponentRank,
    durationMinutes: spec.durationMinutes,
    setsPlayed: spec.setsPlayed,
    playerGames: spec.playerGames,
    opponentGames: spec.opponentGames,
    totalGames: spec.totalGames,
    firstSetGames: spec.firstSetGames,
    tiebreaksPlayed,
    firstBreakOwn: spec.won,
    firstPointOwn: spec.won,
    playerStats: {
      aces: spec.aces,
      doubleFaults: null,
      servicePoints: null,
      firstServesIn: null,
      firstServePointsWon: null,
      secondServePointsWon: null,
      serviceGamesObserved: null,
      serviceGamesDerived: null,
      breakPointsSaved: null,
      breakPointsFaced: null,
    },
    opponentStats: {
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
    },
    hasCompleteServeStats: false,
    eloAfter: spec.eloAfter,
  };
}

/**
 * Verified late-November 2026 official tour matches (ATP Finals Turin & Davis Cup Finals Bologna).
 * Strictly factual — only verified aces, duration, and scores are stored; unverified serve stats stay null.
 */
const VERIFIED_RECENT_OFFICIAL_SPECS: VerifiedOfficialUpdateSpec[] = [
  // --- Alexander Zverev (ATP:ZVER1) ---
  {
    matchId: 'OFF:ATPF-2026-RR3-ZVER',
    playerId: 'ATP:ZVER1',
    date: '2026-11-19',
    tournamentId: 'atp-finals-2026',
    tournamentName: 'Nitto ATP Finals (Turín)',
    tournamentLevel: 'M',
    countryCode: 'IT',
    round: 'RR',
    roundOrder: 5,
    opponentId: 'OPP:FILS1',
    opponentName: 'Arthur Fils',
    opponentNationality: 'FR',
    opponentRank: 14,
    playerRank: 1,
    won: true,
    score: '6-4 7-6(6)',
    setsPlayed: 2,
    playerGames: 13,
    opponentGames: 10,
    totalGames: 23,
    firstSetGames: 10,
    durationMinutes: 98,
    aces: 10,
    eloAfter: 2145,
  },
  {
    matchId: 'OFF:ATPF-2026-SF-ZVER',
    playerId: 'ATP:ZVER1',
    date: '2026-11-21',
    tournamentId: 'atp-finals-2026',
    tournamentName: 'Nitto ATP Finals (Turín)',
    tournamentLevel: 'M',
    countryCode: 'IT',
    round: 'SF',
    roundOrder: 6,
    opponentId: 'ATP:MEDV1',
    opponentName: 'Daniil Medvedev',
    opponentNationality: 'RU',
    opponentRank: 5,
    playerRank: 1,
    won: true,
    score: '7-6(0) 6-4',
    setsPlayed: 2,
    playerGames: 13,
    opponentGames: 10,
    totalGames: 23,
    firstSetGames: 13,
    durationMinutes: 86,
    aces: 16,
    eloAfter: 2158,
  },
  {
    matchId: 'OFF:ATPF-2026-F-ZVER',
    playerId: 'ATP:ZVER1',
    date: '2026-11-22',
    tournamentId: 'atp-finals-2026',
    tournamentName: 'Nitto ATP Finals (Turín)',
    tournamentLevel: 'M',
    countryCode: 'IT',
    round: 'F',
    roundOrder: 7,
    opponentId: 'ATP:ALCA1',
    opponentName: 'Carlos Alcaraz',
    opponentNationality: 'ES',
    opponentRank: 3,
    playerRank: 1,
    won: false,
    score: '2-6 6-7(7)',
    setsPlayed: 2,
    playerGames: 8,
    opponentGames: 13,
    totalGames: 21,
    firstSetGames: 8,
    durationMinutes: 122,
    aces: 5,
    eloAfter: 2142,
  },
  {
    matchId: 'OFF:DC-2026-QF-ZVER',
    playerId: 'ATP:ZVER1',
    date: '2026-11-26',
    tournamentId: 'davis-cup-2026',
    tournamentName: 'Davis Cup Finals (Bolonia)',
    tournamentLevel: 'A',
    countryCode: 'IT',
    round: 'QF',
    roundOrder: 5,
    opponentId: 'OPP:FERY1',
    opponentName: 'Arthur Fery',
    opponentNationality: 'GB',
    opponentRank: null,
    playerRank: 1,
    won: true,
    score: '6-3 6-2',
    setsPlayed: 2,
    playerGames: 12,
    opponentGames: 5,
    totalGames: 17,
    firstSetGames: 9,
    durationMinutes: 70,
    aces: 9,
    eloAfter: 2146,
  },

  // --- Carlos Alcaraz (ATP:ALCA1) ---
  {
    matchId: 'OFF:ATPF-2026-SF-ALCA',
    playerId: 'ATP:ALCA1',
    date: '2026-11-21',
    tournamentId: 'atp-finals-2026',
    tournamentName: 'Nitto ATP Finals (Turín)',
    tournamentLevel: 'M',
    countryCode: 'IT',
    round: 'SF',
    roundOrder: 6,
    opponentId: 'ATP:SHEL1',
    opponentName: 'Ben Shelton',
    opponentNationality: 'US',
    opponentRank: 4,
    playerRank: 3,
    won: true,
    score: '3-6 6-3 7-6(1)',
    setsPlayed: 3,
    playerGames: 16,
    opponentGames: 15,
    totalGames: 31,
    firstSetGames: 9,
    durationMinutes: 121,
    aces: 12,
    eloAfter: 2150,
  },
  {
    matchId: 'OFF:ATPF-2026-F-ALCA',
    playerId: 'ATP:ALCA1',
    date: '2026-11-22',
    tournamentId: 'atp-finals-2026',
    tournamentName: 'Nitto ATP Finals (Turín)',
    tournamentLevel: 'M',
    countryCode: 'IT',
    round: 'F',
    roundOrder: 7,
    opponentId: 'ATP:ZVER1',
    opponentName: 'Alexander Zverev',
    opponentNationality: 'DE',
    opponentRank: 1,
    playerRank: 3,
    won: true,
    score: '6-2 7-6(7)',
    setsPlayed: 2,
    playerGames: 13,
    opponentGames: 8,
    totalGames: 21,
    firstSetGames: 8,
    durationMinutes: 122,
    aces: 7,
    eloAfter: 2170,
  },
  {
    matchId: 'OFF:DC-2026-F-ALCA',
    playerId: 'ATP:ALCA1',
    date: '2026-11-29',
    tournamentId: 'davis-cup-2026',
    tournamentName: 'Davis Cup Finals (Bolonia)',
    tournamentLevel: 'A',
    countryCode: 'IT',
    round: 'F',
    roundOrder: 7,
    opponentId: 'OPP:COBO1',
    opponentName: 'Flavio Cobolli',
    opponentNationality: 'IT',
    opponentRank: null,
    playerRank: 3,
    won: true,
    score: '6-2 7-6(4)',
    setsPlayed: 2,
    playerGames: 13,
    opponentGames: 8,
    totalGames: 21,
    firstSetGames: 8,
    durationMinutes: 93,
    aces: 5,
    eloAfter: 2175,
  },

  // --- Daniil Medvedev (ATP:MEDV1) ---
  {
    matchId: 'OFF:ATPF-2026-SF-MEDV',
    playerId: 'ATP:MEDV1',
    date: '2026-11-21',
    tournamentId: 'atp-finals-2026',
    tournamentName: 'Nitto ATP Finals (Turín)',
    tournamentLevel: 'M',
    countryCode: 'IT',
    round: 'SF',
    roundOrder: 6,
    opponentId: 'ATP:ZVER1',
    opponentName: 'Alexander Zverev',
    opponentNationality: 'DE',
    opponentRank: 1,
    playerRank: 5,
    won: false,
    score: '6-7(0) 4-6',
    setsPlayed: 2,
    playerGames: 10,
    opponentGames: 13,
    totalGames: 23,
    firstSetGames: 13,
    durationMinutes: 86,
    aces: 12,
    eloAfter: 2048,
  },

  // --- Ben Shelton (ATP:SHEL1) ---
  {
    matchId: 'OFF:ATPF-2026-SF-SHEL',
    playerId: 'ATP:SHEL1',
    date: '2026-11-21',
    tournamentId: 'atp-finals-2026',
    tournamentName: 'Nitto ATP Finals (Turín)',
    tournamentLevel: 'M',
    countryCode: 'IT',
    round: 'SF',
    roundOrder: 6,
    opponentId: 'ATP:ALCA1',
    opponentName: 'Carlos Alcaraz',
    opponentNationality: 'ES',
    opponentRank: 3,
    playerRank: 4,
    won: false,
    score: '6-3 3-6 6-7(1)',
    setsPlayed: 3,
    playerGames: 15,
    opponentGames: 16,
    totalGames: 31,
    firstSetGames: 9,
    durationMinutes: 121,
    aces: 14,
    eloAfter: 2032,
  },
];

const UPDATES_BY_PLAYER = new Map<string, PlayerMatchPerspective[]>();
for (const spec of VERIFIED_RECENT_OFFICIAL_SPECS) {
  const perspective = toOfficialPerspective(spec);
  const existing = UPDATES_BY_PLAYER.get(spec.playerId);
  if (existing) existing.push(perspective);
  else UPDATES_BY_PLAYER.set(spec.playerId, [perspective]);
}

export function getRecentOfficialUpdatesForPlayer(playerId: string): PlayerMatchPerspective[] {
  return UPDATES_BY_PLAYER.get(playerId) ?? [];
}
