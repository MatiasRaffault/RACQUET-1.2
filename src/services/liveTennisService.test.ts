import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUnconfiguredSnapshot,
  fetchLiveTennisSnapshot,
  formatElapsedSinceUpdate,
  mergeLiveMatchIntoPlayers,
  normalizeLivePayload,
  readLiveTennisApiConfig,
} from './liveTennisService';
import { sortAndFilterRankingPlayers } from '../engine/analyticsEngine';
import { getPlayerMetricSeries } from '../engine/playersModuleEngine';
import { computePlayerLoad } from '../components/players/competitiveLoadData';
import { analyzePlayerDNA } from '../engine/playerDnaAnalysis';
import { getMetricDef } from '../engine/metricsCatalog';
import type { FilterState, PlayerMatchPerspective } from '../types/rapid';

const SAMPLE_MATCH: PlayerMatchPerspective = {
  matchId: 'live-1',
  date: '2026-12-28',
  timestamp: Date.parse('2026-12-28T15:00:00Z'),
  seasonYear: 2026,
  tournamentId: 'united-cup-2027',
  tournamentName: 'United Cup',
  tournamentLevel: 'A',
  round: 'RR',
  roundOrder: 1,
  surface: 'Hard Outdoor',
  baseSurface: 'Hard',
  indoor: false,
  bestOf: 3,
  score: '6-4 6-3',
  status: 'Finished',
  won: true,
  wonFirstSet: true,
  wonASet: true,
  wonStraightSets: true,
  wonBagelSet: false,
  wonFromBehind: false,
  playerRank: 10,
  opponentId: 'opp-1',
  opponentName: 'Opponent A',
  opponentNationality: 'FR',
  opponentRank: 24,
  durationMinutes: 92,
  setsPlayed: 2,
  playerGames: 12,
  opponentGames: 7,
  totalGames: 19,
  firstSetGames: 10,
  tiebreaksPlayed: 0,
  firstBreakOwn: true,
  firstPointOwn: true,
  playerStats: {
    aces: 12,
    doubleFaults: 2,
    servicePoints: 60,
    firstServesIn: 40,
    firstServePointsWon: 32,
    secondServePointsWon: 12,
    serviceGamesObserved: 10,
    serviceGamesDerived: 10,
    breakPointsSaved: 3,
    breakPointsFaced: 3,
  },
  opponentStats: {
    aces: 4,
    doubleFaults: 3,
    servicePoints: 58,
    firstServesIn: 36,
    firstServePointsWon: 22,
    secondServePointsWon: 9,
    serviceGamesObserved: 9,
    serviceGamesDerived: 9,
    breakPointsSaved: 2,
    breakPointsFaced: 5,
  },
  hasCompleteServeStats: true,
  eloAfter: 2010,
};

test('unconfigured live tennis service returns strictly empty state without mock fallback', async () => {
  const cfg = readLiveTennisApiConfig({ url: '', apiKey: '' });
  assert.equal(cfg, null);

  const snap = buildUnconfiguredSnapshot();
  assert.equal(snap.status, 'unconfigured');
  assert.equal(snap.players.length, 0);
  assert.equal(snap.featuredMatches.length, 0);
  assert.equal(snap.news.length, 0);
  assert.equal(snap.statusMessage, 'Fuente real no configurada (requiere API Key)');

  await assert.rejects(
    () => fetchLiveTennisSnapshot(null),
    /Fuente real no configurada/
  );
});

test('normalizeLivePayload preserves null for missing stats and never invents numbers', () => {
  const normalized = normalizeLivePayload({
    players: [
      {
        identity: {
          playerId: 'ATP:TEST1',
          officialName: 'Test Player',
          tour: 'ATP',
          latestRank: 12,
          nationality: 'ES',
        },
        matches: [
          {
            matchId: 'raw-1',
            date: '2026-12-27',
            status: 'Finished',
            surface: 'Hard',
            won: true,
            score: '6-4 6-4',
            playerStats: {
              aces: 8,
            },
          },
        ],
      },
    ],
    featuredMatches: [
      {
        id: 'fm-1',
        tour: 'ATP',
        playerA: 'Test Player',
        playerB: 'Opponent B',
        status: 'live',
      },
    ],
  });

  assert.equal(normalized.players.length, 1);
  const m = normalized.players[0].matches[0];
  assert.equal(m.playerStats.aces, 8);
  assert.equal(m.playerStats.doubleFaults, null);
  assert.equal(m.playerStats.breakPointsFaced, null);
  assert.equal(m.durationMinutes, null);
  assert.equal(m.totalGames, null);
  assert.equal(normalized.featuredMatches[0].probPct, null);
});

test('mergeLiveMatchIntoPlayers triggers full reactive recalculation across all engines', () => {
  const baseNormalized = normalizeLivePayload({
    players: [
      {
        identity: {
          playerId: 'ATP:LIVE1',
          officialName: 'Live Athlete',
          tour: 'ATP',
          latestRank: 10,
          nationality: 'ES',
        },
        matches: [SAMPLE_MATCH],
      },
    ],
  });

  const filters: FilterState = {
    tour: 'ATP',
    period: 'U5',
    surface: 'All',
    tier: 'TOP_100',
    tournament: 'ALL',
    metricKey: 'acesPerMatch',
    mode: 'DATA_BET',
    subTab: 'RESUMEN_BET',
    search: '',
    sortOrder: 'BEST',
  };

  const beforeRows = sortAndFilterRankingPlayers(baseNormalized.players, filters);
  assert.equal(beforeRows[0].activeMetricValue, 12);

  // New match arrives with 20 aces and 125 min duration
  const newMatch: PlayerMatchPerspective = {
    ...SAMPLE_MATCH,
    matchId: 'live-2',
    date: '2026-12-29',
    timestamp: Date.parse('2026-12-29T18:00:00Z'),
    durationMinutes: 125,
    playerStats: {
      ...SAMPLE_MATCH.playerStats,
      aces: 20,
    },
  };

  const merged = mergeLiveMatchIntoPlayers(baseNormalized.players, {
    playerId: 'ATP:LIVE1',
    match: newMatch,
  });

  // Top Index recalculates: (12 + 20) / 2 = 16 aces
  const afterRows = sortAndFilterRankingPlayers(merged, filters);
  assert.equal(afterRows[0].activeMetricValue, 16);

  // Players series recalculates
  const series = getPlayerMetricSeries(merged[0], 'acesPerMatch', 'U5', 'All', 5);
  assert.equal(series.points.length, 2);
  assert.equal(series.windowAvg, 16);

  // ICC Load recalculates with the new match's real duration
  const load = computePlayerLoad(
    merged[0],
    merged,
    '14D',
    'MIXTO',
    new Date('2026-12-30T00:00:00Z')
  );
  assert.equal(load.matchesCount, 2);
  assert.equal(load.courtHours, 3.6);

  // ADN recalculates
  const dna = analyzePlayerDNA(
    afterRows[0],
    afterRows,
    getMetricDef('acesPerMatch'),
    filters
  );
  assert.equal(dna.sampleQuality.validMatches, 2);

  // Duplicate matchId updates in place instead of duplicating
  const updatedSameMatch: PlayerMatchPerspective = {
    ...newMatch,
    playerStats: { ...newMatch.playerStats, aces: 24 },
  };
  const deduped = mergeLiveMatchIntoPlayers(merged, {
    playerId: 'ATP:LIVE1',
    match: updatedSameMatch,
  });
  assert.equal(deduped[0].matches.length, 2);
  assert.equal(
    sortAndFilterRankingPlayers(deduped, filters)[0].activeMetricValue,
    18
  );
});

test('formatElapsedSinceUpdate formats live timestamps accurately', () => {
  const base = 1_000_000;
  assert.equal(formatElapsedSinceUpdate(null, base), '—');
  assert.equal(formatElapsedSinceUpdate(base, base + 14_000), '14s');
  assert.equal(formatElapsedSinceUpdate(base, base + 125_000), '2m');
  assert.equal(formatElapsedSinceUpdate(base, base + 7_200_000), '2h');
});
