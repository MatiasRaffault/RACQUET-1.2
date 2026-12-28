import test from 'node:test';
import assert from 'node:assert/strict';
import type { CompetitiveLoadData, LoadWindowMatchSummary } from './competitiveLoadData';
import {
  buildCalendarSlots,
  buildDoubleBarComparisons,
  computeIccDecimal,
  computeLedgerFilterCounts,
  computeLedgerTotals,
  getCompactPlayerName,
  getLastName,
  matchPassesLedgerFilter,
} from './loadDashboardData';

const DAY_MS = 86_400_000;

function makeSummary(
  id: string,
  daysAgo: number,
  baseTs: number,
  overrides: Partial<LoadWindowMatchSummary> = {}
): LoadWindowMatchSummary {
  return {
    matchId: id,
    date: new Date(baseTs - daysAgo * DAY_MS).toISOString().slice(0, 10),
    timestamp: baseTs - daysAgo * DAY_MS,
    tournamentName: 'ATP Finals',
    round: 'RR',
    surface: 'Hard Indoor',
    opponentName: 'Casper Ruud',
    score: '6-4 6-3',
    won: true,
    isRetirement: false,
    durationMinutes: 100,
    setsPlayed: 2,
    gamesPlayed: 19,
    tiebreaksPlayed: 0,
    restHoursBefore: 48,
    ...overrides,
  };
}

test('buildCalendarSlots maintains 1:1 match invariant including same-day matches', () => {
  const baseTs = Date.UTC(2026, 10, 18, 18, 0, 0);
  const matches = [
    makeSummary('m1', 0, baseTs, { gamesPlayed: 22, tiebreaksPlayed: 1, opponentName: 'Casper Ruud' }),
    makeSummary('m2', 2, baseTs, { gamesPlayed: 19, opponentName: 'Tommy Paul' }),
    makeSummary('m3', 6, baseTs, { gamesPlayed: 29, opponentName: 'Karen Khachanov' }),
    // Same day edge case
    makeSummary('m4', 6, baseTs - 4 * 3_600_000, { gamesPlayed: 18, opponentName: 'Arthur Fils' }),
  ];

  const { slots, tiles, dayByMatchId } = buildCalendarSlots(matches, 14);
  assert.equal(slots.length, 14);
  assert.equal(tiles.length, matches.length);
  assert.equal(dayByMatchId.m1, 14);
  assert.equal(dayByMatchId.m2, 12);
  assert.equal(dayByMatchId.m3, 8);
  assert.equal(dayByMatchId.m4, 8);
  assert.equal(slots[7].matches.length, 2);
  assert.equal(tiles.find((t) => t.match.matchId === 'm3')?.gamesTone, 'coral');
  assert.equal(tiles.find((t) => t.match.matchId === 'm1')?.gamesTone, 'sky');
  assert.equal(tiles.find((t) => t.match.matchId === 'm2')?.gamesTone, 'soft');
});

test('buildDoubleBarComparisons applies exact color polarity for Sets, Games, Tiebreaks, and Descanso', () => {
  const data: CompetitiveLoadData = {
    windowKey: '14D',
    tour: 'ATP',
    playerRank: 1,
    stratum: 'Top 10',
    matchesCount: 7,
    courtHours: 11.9,
    windowTotalHours: 336,
    offCourtHours: 324.1,
    setsPlayed: 15,
    gamesPlayed: 150,
    tiebreaksPlayed: 1,
    avgRestHours: 48,
    hasRestSample: true,
    windowMatches: [],
    icc: 48,
    iccLevel: 'MEDIA',
    diffPct: -23,
    diffLabel: '-23% vs ATP',
    diffTone: 'low',
    comparisonLabel: 'Bajo media ATP',
    baseline: {
      icc: 62,
      setsPlayed: 14,
      gamesPlayed: 142,
      tiebreaksPlayed: 2.4,
      avgRestHours: 42,
      courtHours: 11.2,
      matchesCount: 6,
      samplePlayers: 6,
      stratum: 'Top 10',
      usedTourFallback: false,
    },
    positions: { sets: 53, games: 52, tiebreaks: 26, rest: 56 },
  };

  const bars = buildDoubleBarComparisons(data);
  const byKey = Object.fromEntries(bars.map((b) => [b.key, b]));

  assert.equal(byKey.sets.tone, 'sky'); // +7% <= 15%
  assert.equal(byKey.sets.deltaText, '+1');
  assert.equal(byKey.games.tone, 'sky'); // +5.6% <= 15%
  assert.equal(byKey.games.deltaText, '+8');
  assert.equal(byKey.tb.tone, 'emerald'); // 1 <= 2.4 (less friction)
  assert.equal(byKey.tb.deltaText, '-1.4');
  assert.equal(byKey.rest.tone, 'emerald'); // 48 >= 42 (better recovery)
  assert.equal(byKey.rest.deltaText, '+6h');

  // High load & low rest flip to coral
  const highBars = buildDoubleBarComparisons({
    ...data,
    setsPlayed: 20, // +42% > 15%
    gamesPlayed: 180, // +27% > 15%
    tiebreaksPlayed: 4, // > 2.4
    avgRestHours: 30, // < 42
  });
  const highByKey = Object.fromEntries(highBars.map((b) => [b.key, b]));
  assert.equal(highByKey.sets.tone, 'coral');
  assert.equal(highByKey.games.tone, 'coral');
  assert.equal(highByKey.tb.tone, 'coral');
  assert.equal(highByKey.rest.tone, 'coral');
});

test('computeLedgerFilterCounts, matchPassesLedgerFilter, and computeLedgerTotals match 1:1', () => {
  const baseTs = Date.UTC(2026, 10, 18, 18, 0, 0);
  const matches = [
    makeSummary('m1', 0, baseTs, { setsPlayed: 2, gamesPlayed: 22, tiebreaksPlayed: 1, durationMinutes: 114, restHoursBefore: 48 }),
    makeSummary('m2', 2, baseTs, { setsPlayed: 3, gamesPlayed: 29, tiebreaksPlayed: 0, durationMinutes: 138, restHoursBefore: 24 }),
    makeSummary('m3', 3, baseTs, { setsPlayed: 2, gamesPlayed: 19, tiebreaksPlayed: 0, durationMinutes: 90, restHoursBefore: null }),
  ];

  const counts = computeLedgerFilterCounts(matches);
  assert.deepEqual(counts, { all: 3, tb: 1, g25: 1, rest36: 1 });
  assert.equal(matchPassesLedgerFilter(matches[0], 'tb'), true);
  assert.equal(matchPassesLedgerFilter(matches[1], 'g25'), true);
  assert.equal(matchPassesLedgerFilter(matches[1], 'rest36'), true);
  assert.equal(matchPassesLedgerFilter(matches[2], 'rest36'), false);

  const totals = computeLedgerTotals(matches, { courtHours: 5.7, avgRestHours: 36, isUnfiltered: true });
  assert.equal(totals.count, 3);
  assert.equal(totals.sets, 7);
  assert.equal(totals.games, 70);
  assert.equal(totals.tiebreaks, 1);
  assert.equal(totals.totalHoursText, '5.7h');
  assert.equal(totals.avgRestHours, 36);
});

test('helper formatting utilities compute decimal ICC v2 and compact player names cleanly', () => {
  assert.equal(getLastName('Alexander Zverev'), 'Zverev');
  assert.equal(getCompactPlayerName('Casper Ruud'), 'C. Ruud');
  assert.equal(
    computeIccDecimal({
      matchesCount: 2,
      gamesPlayed: 41,
      tiebreaksPlayed: 1,
      avgRestHours: 22,
      accumulatedLoad: 3.11,
      congestionFactor: 1.19,
    }),
    '39.0'
  );
  assert.equal(
    computeIccDecimal({ matchesCount: 7, gamesPlayed: 150, tiebreaksPlayed: 1, avgRestHours: 48 }),
    '100.0'
  );
  assert.equal(
    computeIccDecimal({ matchesCount: 0, gamesPlayed: 0, tiebreaksPlayed: 0, avgRestHours: 72 }),
    '0.0'
  );
});
