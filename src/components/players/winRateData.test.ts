import assert from 'node:assert/strict';
import test from 'node:test';
import type { PlayerMatchPerspective } from '../../types/rapid';
import { computeWinRateStats, SURFACE_THEME } from './winRateData';

function makeMatch(
  overrides: Partial<PlayerMatchPerspective> & {
    matchId: string;
    date: string;
    won: boolean;
    baseSurface: 'Hard' | 'Clay' | 'Grass';
  }
): PlayerMatchPerspective {
  const ts = Date.parse(`${overrides.date}T12:00:00Z`);
  return {
    matchId: overrides.matchId,
    date: overrides.date,
    timestamp: overrides.timestamp ?? ts,
    seasonYear: overrides.seasonYear ?? Number(overrides.date.slice(0, 4)),
    tournamentId: 't-1',
    tournamentName: 'Tour Event',
    tournamentLevel: overrides.tournamentLevel ?? 'A',
    isExhibition: overrides.isExhibition ?? false,
    round: 'R16',
    roundOrder: 3,
    surface:
      overrides.baseSurface === 'Hard'
        ? 'Hard Outdoor'
        : overrides.baseSurface === 'Clay'
        ? 'Clay Outdoor'
        : 'Grass',
    baseSurface: overrides.baseSurface,
    indoor: false,
    bestOf: 3,
    score: overrides.won ? '6-4 6-4' : '4-6 4-6',
    status: overrides.status ?? 'Finished',
    won: overrides.won,
    wonFirstSet: overrides.won,
    wonASet: true,
    wonStraightSets: overrides.won,
    wonBagelSet: false,
    wonFromBehind: false,
    playerRank: 1,
    opponentId: 'opp-1',
    opponentName: 'Opponent',
    opponentNationality: 'ES',
    opponentRank: 20,
    durationMinutes: 90,
    setsPlayed: 2,
    playerGames: 12,
    opponentGames: 8,
    totalGames: 20,
    firstSetGames: 10,
    tiebreaksPlayed: 0,
    firstBreakOwn: overrides.won,
    firstPointOwn: true,
    playerStats: {
      aces: 8,
      doubleFaults: 2,
      servicePoints: 60,
      firstServesIn: 40,
      firstServePointsWon: 30,
      secondServePointsWon: 12,
      serviceGamesObserved: 10,
      serviceGamesDerived: 10,
      breakPointsSaved: 2,
      breakPointsFaced: 3,
    },
    opponentStats: {
      aces: 4,
      doubleFaults: 3,
      servicePoints: 60,
      firstServesIn: 36,
      firstServePointsWon: 24,
      secondServePointsWon: 10,
      serviceGamesObserved: 10,
      serviceGamesDerived: 10,
      breakPointsSaved: 3,
      breakPointsFaced: 6,
    },
    hasCompleteServeStats: true,
    eloAfter: 2100,
  };
}

const SAMPLE_MATCHES: PlayerMatchPerspective[] = [
  makeMatch({ matchId: 'm1', date: '2026-11-20', won: true, baseSurface: 'Hard' }),
  makeMatch({ matchId: 'm2', date: '2026-11-18', won: true, baseSurface: 'Hard' }),
  makeMatch({ matchId: 'm3', date: '2026-11-15', won: true, baseSurface: 'Clay' }),
  makeMatch({ matchId: 'm4', date: '2026-11-10', won: false, baseSurface: 'Hard' }),
  makeMatch({ matchId: 'm5', date: '2026-10-20', won: true, baseSurface: 'Clay' }),
  makeMatch({ matchId: 'm6', date: '2026-10-12', won: false, baseSurface: 'Clay' }),
  makeMatch({ matchId: 'm7', date: '2026-09-25', won: true, baseSurface: 'Hard' }),
  makeMatch({ matchId: 'm8', date: '2026-08-30', won: true, baseSurface: 'Hard' }),
  makeMatch({ matchId: 'm9', date: '2026-07-10', won: false, baseSurface: 'Hard' }),
  makeMatch({ matchId: 'm10', date: '2026-06-15', won: true, baseSurface: 'Clay' }),
  makeMatch({ matchId: 'm11', date: '2025-11-01', won: false, baseSurface: 'Hard' }),
  // Non-official entries that must be excluded
  makeMatch({ matchId: 'ex1', date: '2026-11-25', won: false, baseSurface: 'Grass', isExhibition: true, tournamentLevel: 'E' }),
  makeMatch({ matchId: 'wo1', date: '2026-11-26', won: true, baseSurface: 'Grass', status: 'Walkover' }),
];

test('computeWinRateStats filters official finished matches and computes U10 Todas streak/record', () => {
  const stats = computeWinRateStats(SAMPLE_MATCHES, 'U10', 'Todas', 2026);
  assert.equal(stats.total, 10);
  assert.equal(stats.wins, 7);
  assert.equal(stats.losses, 3);
  assert.equal(stats.winRate, 70);
  assert.equal(stats.lossRate, 30);
  assert.equal(stats.windowLabel, 'U10');
  assert.deepEqual(stats.streak, { type: 'W', count: 3, label: 'W3' });
});

test('computeWinRateStats calculates surface-filtered streaks and empty states accurately', () => {
  const clay = computeWinRateStats(SAMPLE_MATCHES, 'U10', 'Arcilla', 2026);
  assert.equal(clay.total, 4);
  assert.equal(clay.wins, 3);
  assert.equal(clay.losses, 1);
  assert.equal(clay.winRate, 75);
  assert.equal(clay.lossRate, 25);
  assert.deepEqual(clay.streak, { type: 'W', count: 2, label: 'W2' });

  const grass = computeWinRateStats(SAMPLE_MATCHES, 'U10', 'Césped', 2026);
  assert.equal(grass.total, 0);
  assert.equal(grass.hasMatches, false);
  assert.equal(grass.streak, null);
});

test('computeWinRateStats handles Temp (SEASON) vs Hist (ALL)', () => {
  const temp = computeWinRateStats(SAMPLE_MATCHES, 'SEASON', 'Todas', 2026);
  assert.equal(temp.total, 10);
  assert.equal(temp.windowLabel, 'Temp');

  const hist = computeWinRateStats(SAMPLE_MATCHES, 'ALL', 'Todas', 2026);
  assert.equal(hist.total, 11);
  assert.equal(hist.wins, 7);
  assert.equal(hist.losses, 4);
  assert.equal(hist.winRate, 64);
  assert.equal(hist.lossRate, 36);
  assert.equal(hist.windowLabel, 'Hist');
});

test('computeWinRateStats reports negative streak L when most recent filtered match is a loss', () => {
  const recentLossMatches = [
    makeMatch({ matchId: 'l1', date: '2026-11-22', won: false, baseSurface: 'Grass' }),
    makeMatch({ matchId: 'l2', date: '2026-11-20', won: false, baseSurface: 'Grass' }),
    makeMatch({ matchId: 'w1', date: '2026-11-18', won: true, baseSurface: 'Grass' }),
  ];
  const stats = computeWinRateStats(recentLossMatches, 'U10', 'Césped', 2026);
  assert.deepEqual(stats.streak, { type: 'L', count: 2, label: 'L2' });
  assert.equal(stats.winRate, 33);
  assert.equal(stats.lossRate, 67);
});

test('SURFACE_THEME contains exact theme tokens for all 4 surfaces', () => {
  assert.equal(SURFACE_THEME.Todas.accent, '#0EA5E9');
  assert.equal(SURFACE_THEME.Dura.accent, '#0EA5E9');
  assert.equal(SURFACE_THEME.Arcilla.accent, '#F59E0B');
  assert.equal(SURFACE_THEME['Césped'].accent, '#10B981');
});
