import test from 'node:test';
import assert from 'node:assert/strict';
import type { PlayerMatchPerspective, PlayerRecord } from '../../types/rapid';
import {
  SURFACE_FACTOR,
  buildCompetitiveLoadData,
  computeCompetitiveLoadMetrics,
  computeICC_v2,
  computeIccScore,
  computeMatchEquivalentHours,
  computePlayerLoad,
  computeRestSinceLastMatch,
  computeTourLoadBaseline,
  computeValleyResidualLoad,
  countTiebreaksFromMatch,
  getComparisonLabel,
  getIccLevel,
  getLoadDiffLabel,
  getLoadDiffTone,
  getLollipopPos,
  getPlayerAllLoadMatches,
  getRankingStratum,
} from './competitiveLoadData';

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

function makeMatch(overrides: Partial<PlayerMatchPerspective> & { timestamp: number }): PlayerMatchPerspective {
  return {
    matchId: `m-${overrides.timestamp}`,
    date: '2026-05-01',
    seasonYear: 2026,
    tournamentId: 't1',
    tournamentName: 'Madrid Open',
    tournamentLevel: 'M',
    round: 'R16',
    roundOrder: 4,
    surface: 'Clay Outdoor',
    baseSurface: 'Clay',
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
    playerRank: 3,
    opponentId: 'opp-1',
    opponentName: 'Rival Test',
    opponentNationality: 'ES',
    opponentRank: 18,
    durationMinutes: 100,
    setsPlayed: 2,
    playerGames: 12,
    opponentGames: 7,
    totalGames: 19,
    firstSetGames: 10,
    tiebreaksPlayed: 0,
    firstBreakOwn: true,
    firstPointOwn: true,
    playerStats: {} as PlayerMatchPerspective['playerStats'],
    opponentStats: {} as PlayerMatchPerspective['opponentStats'],
    hasCompleteServeStats: true,
    eloAfter: 2050,
    ...overrides,
  };
}

function makePlayer(
  id: string,
  matches: PlayerMatchPerspective[],
  rank = 3,
  tour: 'ATP' | 'WTA' = 'ATP'
): PlayerRecord {
  return {
    identity: {
      playerId: id,
      officialName: `Player ${id}`,
      shortName: id,
      initials: 'PL',
      nationality: 'DE',
      countryName: 'Germany',
      tour,
      hand: 'R',
      heightCm: 190,
      age: 26,
      latestRank: rank,
      points: 7000,
      rankDelta: 0,
      careerDistinctYears: 8,
      careerActiveYears: 8,
      jerseyPrimary: '#000',
      jerseySecondary: '#fff',
      skinTone: '#ccc',
      hairColor: '#333',
      hairStyle: 'short',
      accentColor: '#0ea5e9',
      kitBrand: 'adidas',
    },
    matches,
  } as PlayerRecord;
}

test('ICC v2 SURFACE_FACTOR, computeMatchEquivalentHours, and computeValleyResidualLoad match PDF spec', () => {
  assert.deepEqual(SURFACE_FACTOR, { clay: 1.12, hard: 1.0, grass: 0.92, indoor: 0.92 });

  // Hard 1.63h, 22g, 1 TB -> (1.63 + 0.25 + 0.015 * 4) * 1.0 = 1.94
  assert.equal(
    computeMatchEquivalentHours({
      dateISO: '2026-12-27T18:00:00Z',
      durationHours: 1.63,
      games: 22,
      sets: 2,
      tiebreaks: 1,
      surface: 'hard',
    }),
    1.94
  );

  // Clay increases load by 1.12x; grass & indoor decrease to 0.92x
  const base = { dateISO: '2026-12-27T18:00:00Z', durationHours: 2.0, games: 18, sets: 2, tiebreaks: 0 };
  assert.equal(computeMatchEquivalentHours({ ...base, surface: 'clay' }), 2.24);
  assert.equal(computeMatchEquivalentHours({ ...base, surface: 'grass' }), 1.84);
  assert.equal(computeMatchEquivalentHours({ ...base, surface: 'indoor' }), 1.84);

  // Missing duration fallback: H_i = G_i * 0.075
  assert.equal(
    computeMatchEquivalentHours({
      dateISO: '2026-12-27T18:00:00Z',
      durationHours: 0,
      games: 20,
      sets: 2,
      tiebreaks: 0,
      surface: 'hard',
    }),
    1.53
  );

  // PDF Sec. 3.1: 3.2h peak, 22h rest -> 3.2 - 0.045 * 22 = 2.21h eq.
  assert.equal(computeValleyResidualLoad(3.2, 22), 2.21);
  assert.equal(computeValleyResidualLoad(2.0, 48), 0);
  assert.equal(computeValleyResidualLoad(2.5, null), 0);
});

test('computeICC_v2 matches all 4 PDF validation scenarios', () => {
  const ref = new Date('2026-12-28T18:00:00Z');

  // 1. Zverev (2 exh. back-to-back, 3.1h, 41g, 1 TB, 22h rest) -> ~39 (BAJA, NOT 100)
  const zverev = computeICC_v2(
    [
      {
        dateISO: '2026-12-27T18:00:00Z',
        durationHours: 1.63,
        games: 22,
        sets: 2,
        tiebreaks: 1,
        surface: 'hard',
        isExhibition: true,
        restHoursBefore: null,
      },
      {
        dateISO: '2026-12-28T18:00:00Z',
        durationHours: 1.47,
        games: 19,
        sets: 2,
        tiebreaks: 0,
        surface: 'hard',
        isExhibition: true,
        restHoursBefore: 22,
      },
    ],
    ref
  );
  assert.equal(zverev.icc, 39);
  assert.equal(zverev.level, 'BAJA');
  assert.equal(zverev.accumulatedLoad, 3.1);
  assert.equal(zverev.congestionFactor, 1.19);

  // 2. Standard QF tournament (4 matches, 7.2h, 48h rest) -> MEDIA
  const qf = computeICC_v2(
    [6, 4, 2, 0].map((d, idx) => ({
      dateISO: new Date(ref.getTime() - d * DAY_MS).toISOString(),
      durationHours: 1.8,
      games: 20,
      sets: 2,
      tiebreaks: 0,
      surface: 'hard' as const,
      restHoursBefore: idx === 0 ? null : 48,
    })),
    ref
  );
  assert.equal(qf.level, 'MEDIA');
  assert.equal(qf.congestionFactor, 1.0);
  assert.ok(qf.icc >= 40 && qf.icc <= 69);

  // 3. Hard SF/F (6 matches, 14.5h, 32h rest) -> CRÍTICA (>= 85)
  const hardRun = computeICC_v2(
    [10, 8, 6, 4, 2, 0].map((d, idx) => ({
      dateISO: new Date(ref.getTime() - d * DAY_MS).toISOString(),
      durationHours: 14.5 / 6,
      games: 24,
      sets: 3,
      tiebreaks: 0,
      surface: 'hard' as const,
      restHoursBefore: idx === 0 ? null : 32,
    })),
    ref
  );
  assert.equal(hardRun.level, 'CRÍTICA');
  assert.ok(hardRun.icc >= 85 && hardRun.icc <= 100);
  assert.equal(hardRun.congestionFactor, 1.12);

  // 4. Inactive window (0 matches) -> 0 (BAJA, no division by zero)
  const inactive = computeICC_v2([], ref);
  assert.deepEqual(inactive, {
    icc: 0,
    level: 'BAJA',
    accumulatedLoad: 0,
    congestionFactor: 1.0,
    avgRest7d: null,
  });
});

test('computeIccScore uses ICC v2 formula and caps at 100', () => {
  assert.equal(
    computeIccScore({ matchesCount: 0, gamesPlayed: 0, tiebreaksPlayed: 0, avgRestHours: 72 }),
    0
  );

  // Precomputed C_acum and F_cong: (3.11 * 1.19 / 9.5) * 100 = 38.96 -> 39
  assert.equal(
    computeIccScore({
      accumulatedLoad: 3.11,
      congestionFactor: 1.19,
      matchesCount: 2,
      gamesPlayed: 41,
      tiebreaksPlayed: 1,
      avgRestHours: 22,
    }),
    39
  );

  // Cap at 100
  assert.equal(
    computeIccScore({
      accumulatedLoad: 9.0,
      congestionFactor: 1.35,
      matchesCount: 6,
      gamesPlayed: 160,
      tiebreaksPlayed: 4,
      avgRestHours: 18,
    }),
    100
  );

  // Aggregate fallback (1 match, 19 games, 0 TB, 72h rest): (19*0.075 + 0.015*1) * 1.0 / 9.5 * 100 = 15.16 -> 15
  assert.equal(
    computeIccScore({ matchesCount: 1, gamesPlayed: 19, tiebreaksPlayed: 0, avgRestHours: 72 }),
    15
  );
});

test('getIccLevel classifies 4 ICC v2 tiers: BAJA (0-44), MEDIA (45-69), ALTA (70-84), CRÍTICA (85-100)', () => {
  assert.equal(getIccLevel(0), 'BAJA');
  assert.equal(getIccLevel(39), 'BAJA');
  assert.equal(getIccLevel(44), 'BAJA');
  assert.equal(getIccLevel(45), 'MEDIA');
  assert.equal(getIccLevel(69), 'MEDIA');
  assert.equal(getIccLevel(70), 'ALTA');
  assert.equal(getIccLevel(84), 'ALTA');
  assert.equal(getIccLevel(85), 'CRÍTICA');
  assert.equal(getIccLevel(100), 'CRÍTICA');
});

test('getLollipopPos centers on baseline and clamps to [12, 88]', () => {
  assert.equal(getLollipopPos(10, 0), 50);
  assert.equal(getLollipopPos(10, 10), 50);
  assert.equal(getLollipopPos(15, 10), 71);
  assert.equal(getLollipopPos(5, 10), 29);
  assert.equal(getLollipopPos(40, 10), 88);
  assert.equal(getLollipopPos(0, 10), 12);
});

test('countTiebreaksFromMatch parses 7-6 and 6-7 sets accurately', () => {
  assert.equal(countTiebreaksFromMatch({ score: '7-6(5) 4-6 6-7(2)', tiebreaksPlayed: 0 }), 2);
  assert.equal(countTiebreaksFromMatch({ score: '6-4 6-3', tiebreaksPlayed: 0 }), 0);
  assert.equal(countTiebreaksFromMatch({ score: '', tiebreaksPlayed: 1 }), 1);
});

test('computeCompetitiveLoadMetrics filters 14D vs 30D windows and calculates avgRestHours', () => {
  const baseTs = Date.UTC(2026, 4, 20, 14, 0, 0);
  const matches = [
    makeMatch({ timestamp: baseTs, durationMinutes: 120, setsPlayed: 3, totalGames: 31, score: '7-6(4) 4-6 6-4', tiebreaksPlayed: 1 }),
    makeMatch({ timestamp: baseTs - 36 * HOUR_MS, durationMinutes: 90, setsPlayed: 2, totalGames: 20, score: '6-4 6-4', tiebreaksPlayed: 0 }),
    makeMatch({ timestamp: baseTs - 84 * HOUR_MS, durationMinutes: 150, setsPlayed: 3, totalGames: 35, score: '6-7(3) 7-6(5) 6-4', tiebreaksPlayed: 2 }),
    // Outside 14D, inside 30D
    makeMatch({ timestamp: baseTs - 20 * DAY_MS, durationMinutes: 80, setsPlayed: 2, totalGames: 18, score: '6-3 6-3', tiebreaksPlayed: 0 }),
    // Walkover excluded
    makeMatch({ timestamp: baseTs - 2 * DAY_MS, status: 'Walkover', durationMinutes: 0 }),
  ];

  const m14 = computeCompetitiveLoadMetrics(matches, '14D');
  assert.equal(m14.matchesCount, 3);
  assert.equal(m14.courtHours, 6);
  assert.equal(m14.setsPlayed, 8);
  assert.equal(m14.gamesPlayed, 86);
  assert.equal(m14.tiebreaksPlayed, 3);
  // Real off-court gaps (end of previous match -> start of next match):
  // 84h ago (150m = 2.5h) -> 36h ago: 48 - 2.5 = 45.5h
  // 36h ago (90m = 1.5h)  -> now:     36 - 1.5 = 34.5h
  // Mean: (45.5 + 34.5) / 2 = 40h
  assert.equal(m14.avgRestHours, 40);
  assert.equal(m14.hasRestSample, true);
  assert.equal(m14.windowTotalHours, 336);
  assert.equal(m14.offCourtHours, 330);

  const m30 = computeCompetitiveLoadMetrics(matches, '30D');
  assert.equal(m30.matchesCount, 4);
  assert.equal(m30.setsPlayed, 10);
  assert.equal(m30.gamesPlayed, 104);
  assert.equal(m30.courtHours, 7.3);
  assert.equal(m30.windowTotalHours, 720);
  assert.equal(m30.offCourtHours, 712.7);
});

test('computeCompetitiveLoadMetrics uses 72h healthy fallback when < 2 matches exist', () => {
  const baseTs = Date.UTC(2026, 4, 20, 14, 0, 0);
  const mSingle = computeCompetitiveLoadMetrics([makeMatch({ timestamp: baseTs, durationMinutes: 120 })], '14D');
  assert.equal(mSingle.matchesCount, 1);
  assert.equal(mSingle.avgRestHours, 72);
  assert.equal(mSingle.hasRestSample, false);
  assert.equal(mSingle.windowTotalHours, 336);
  assert.equal(mSingle.offCourtHours, 334);
});

test('computeTourLoadBaseline and buildCompetitiveLoadData compute real tour averages', () => {
  const baseTs = Date.UTC(2026, 4, 20, 14, 0, 0);
  const p1 = makePlayer('a', [
    makeMatch({ timestamp: baseTs, setsPlayed: 3, totalGames: 30, tiebreaksPlayed: 1, score: '7-6(2) 4-6 6-4' }),
    makeMatch({ timestamp: baseTs - 48 * HOUR_MS, setsPlayed: 2, totalGames: 20, tiebreaksPlayed: 0 }),
  ]);
  const p2 = makePlayer('b', [
    makeMatch({ timestamp: baseTs, setsPlayed: 2, totalGames: 22, tiebreaksPlayed: 0 }),
    makeMatch({ timestamp: baseTs - 96 * HOUR_MS, setsPlayed: 2, totalGames: 20, tiebreaksPlayed: 0 }),
  ]);

  const baseline = computeTourLoadBaseline([p1, p2], '14D');
  assert.equal(baseline.samplePlayers, 2);
  assert.equal(baseline.setsPlayed, 4.5);
  assert.equal(baseline.gamesPlayed, 46);
  assert.equal(baseline.tiebreaksPlayed, 0.5);
  // p1 gap: 48 - 100/60 = 46.33h (46); p2 gap: 96 - 100/60 = 94.33h (94); mean = 70h
  assert.equal(baseline.avgRestHours, 70);

  const data = buildCompetitiveLoadData(p1, [p1, p2], '14D');
  assert.equal(data.matchesCount, 2);
  assert.equal(data.tour, 'ATP');
  assert.ok(data.positions.sets > 50, 'player above avg sets should sit right of 50%');
  assert.ok(data.positions.rest < 50, 'player below avg rest should sit left of 50%');
});

test('getRankingStratum, getLoadDiffTone, getLoadDiffLabel, and getComparisonLabel behave accurately', () => {
  assert.equal(getRankingStratum(1), 'Top 10');
  assert.equal(getRankingStratum(10), 'Top 10');
  assert.equal(getRankingStratum(11), 'Top 11-20');
  assert.equal(getRankingStratum(20), 'Top 11-20');
  assert.equal(getRankingStratum(21), 'Top 21-50');
  assert.equal(getRankingStratum(50), 'Top 21-50');
  assert.equal(getRankingStratum(51), 'Tour');

  assert.equal(getLoadDiffTone(33), 'high');
  assert.equal(getLoadDiffTone(10), 'high');
  assert.equal(getLoadDiffTone(2), 'avg');
  assert.equal(getLoadDiffTone(0), 'avg');
  assert.equal(getLoadDiffTone(-9), 'avg');
  assert.equal(getLoadDiffTone(-10), 'low');
  assert.equal(getLoadDiffTone(-18), 'low');

  assert.equal(getLoadDiffLabel(33, 'ATP'), '+33% vs ATP');
  assert.equal(getLoadDiffLabel(0, 'WTA'), '0% vs WTA');
  assert.equal(getLoadDiffLabel(-18, 'ATP'), '-18% vs ATP');

  assert.equal(getComparisonLabel(12, 'ATP'), 'Sobre media ATP');
  assert.equal(getComparisonLabel(0, 'WTA'), 'En media WTA');
  assert.equal(getComparisonLabel(-12, 'ATP'), 'Bajo media ATP');
});

test('computePlayerLoad computes stratum baseline.icc, diffPct, diffLabel, and match rest intervals', () => {
  const baseTs = Date.UTC(2026, 4, 20, 14, 0, 0);
  const top1 = makePlayer(
    'top1',
    [
      makeMatch({ timestamp: baseTs, setsPlayed: 3, totalGames: 32, tiebreaksPlayed: 1, score: '7-6(4) 4-6 6-4' }),
      makeMatch({ timestamp: baseTs - 36 * HOUR_MS, setsPlayed: 3, totalGames: 30, tiebreaksPlayed: 1, score: '6-7(2) 6-4 6-4' }),
    ],
    2,
    'ATP'
  );
  const top2 = makePlayer(
    'top2',
    [
      makeMatch({ timestamp: baseTs, setsPlayed: 2, totalGames: 18, tiebreaksPlayed: 0, score: '6-3 6-3' }),
      makeMatch({ timestamp: baseTs - 72 * HOUR_MS, setsPlayed: 2, totalGames: 18, tiebreaksPlayed: 0, score: '6-3 6-3' }),
    ],
    8,
    'ATP'
  );
  // Outside Top 10 — should NOT skew Top 10 baseline when 2 active Top 10 players exist
  const tourPeer = makePlayer(
    'tour55',
    [
      makeMatch({ timestamp: baseTs, setsPlayed: 5, totalGames: 50, tiebreaksPlayed: 3, score: '7-6(1) 7-6(2) 7-6(3)' }),
      makeMatch({ timestamp: baseTs - 24 * HOUR_MS, setsPlayed: 4, totalGames: 44, tiebreaksPlayed: 2 }),
    ],
    55,
    'ATP'
  );

  const load = computePlayerLoad(top1, [top1, top2, tourPeer], '14D');
  assert.equal(load.stratum, 'Top 10');
  assert.equal(load.baseline.samplePlayers, 2);
  assert.equal(load.baseline.usedTourFallback, false);

  const expectedDiffPct = Math.round(((load.icc - load.baseline.icc) / load.baseline.icc) * 100);
  assert.equal(load.diffPct, expectedDiffPct);
  assert.equal(load.diffLabel, `${expectedDiffPct > 0 ? `+${expectedDiffPct}` : expectedDiffPct}% vs ATP`);
  assert.equal(load.windowMatches.length, 2);
  // 36h start-to-start minus 100m (1.67h) duration of previous match = 34.33h -> 34h real rest
  assert.equal(load.windowMatches[0].restHoursBefore, 34);
  assert.equal(load.windowMatches[1].restHoursBefore, null);
});

test('getPlayerAllLoadMatches and computePlayerLoad always merge exhibitionMatches with official matches', () => {
  const baseTs = Date.UTC(2026, 11, 28, 18, 0, 0);
  const official = makeMatch({
    matchId: 'OFF-1',
    timestamp: baseTs - 48 * HOUR_MS,
    date: '2026-12-26',
    durationMinutes: 120,
    setsPlayed: 3,
    totalGames: 30,
    score: '6-4 4-6 6-4',
    tiebreaksPlayed: 0,
    tournamentLevel: 'M',
  });
  const exh1 = makeMatch({
    matchId: 'EXH-1',
    timestamp: baseTs - 24 * HOUR_MS,
    date: '2026-12-27',
    durationMinutes: 98,
    setsPlayed: 2,
    totalGames: 22,
    score: '7-6(5) 6-3',
    tiebreaksPlayed: 1,
    tournamentLevel: 'E',
    isExhibition: true,
    opponentName: 'Casper Ruud',
  });
  const exh2 = makeMatch({
    matchId: 'EXH-2',
    timestamp: baseTs,
    date: '2026-12-28',
    durationMinutes: 91,
    setsPlayed: 2,
    totalGames: 19,
    score: '3-6 4-6',
    tiebreaksPlayed: 0,
    tournamentLevel: 'E',
    isExhibition: true,
    opponentName: 'Novak Djokovic',
  });
  // Duplicate matchId should only be counted once
  const dupOfficial = makeMatch({ ...official });

  const player: PlayerRecord = {
    ...makePlayer('zver-test', [official], 2, 'ATP'),
    exhibitionMatches: [exh2, exh1, dupOfficial],
  };

  const merged = getPlayerAllLoadMatches(player);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].matchId, 'EXH-2');
  assert.equal(merged[1].matchId, 'EXH-1');
  assert.equal(merged[2].matchId, 'OFF-1');

  const load = computePlayerLoad(player, [player], '14D');
  assert.equal(load.matchesCount, 3);
  assert.equal(load.setsPlayed, 7);
  assert.equal(load.gamesPlayed, 71);
  assert.equal(load.tiebreaksPlayed, 1);
  // 120 + 98 + 91 = 309 min = 5.15h -> 5.2h
  assert.equal(load.courtHours, 5.2);
  // Gaps:
  // OFF-1 (120m = 2h) -> EXH-1 (24h start-to-start): 22h rest
  // EXH-1 (98m = 1.63h) -> EXH-2 (24h start-to-start): 22.37h rest
  // Mean: 22.18h -> 22h
  assert.equal(load.avgRestHours, 22);
  assert.equal(load.windowMatches[0].isExhibition, true);
  assert.equal(load.windowMatches[1].isExhibition, true);
  assert.equal(load.windowMatches[2].isExhibition, false);
});

test('computeCompetitiveLoadMetrics filters BO3, BO5, and MIXTO while preserving window anchor and real rest gaps', () => {
  const baseTs = Date.UTC(2026, 4, 28, 16, 0, 0);
  const matches = [
    // Most recent: BO5 match in Grand Slam week
    makeMatch({
      matchId: 'BO5-1',
      timestamp: baseTs,
      date: '2026-05-28',
      bestOf: 5,
      setsPlayed: 4,
      totalGames: 41,
      tiebreaksPlayed: 1,
      score: '7-6(4) 4-6 6-3 6-4',
      durationMinutes: 195,
    }),
    // 48h earlier: BO3 match from previous week (still in 14D window!)
    makeMatch({
      matchId: 'BO3-1',
      timestamp: baseTs - 48 * HOUR_MS,
      date: '2026-05-26',
      bestOf: 3,
      setsPlayed: 2,
      totalGames: 20,
      tiebreaksPlayed: 0,
      score: '6-4 6-4',
      durationMinutes: 90,
    }),
    // 96h earlier: another BO3 match
    makeMatch({
      matchId: 'BO3-2',
      timestamp: baseTs - 96 * HOUR_MS,
      date: '2026-05-24',
      bestOf: 3,
      setsPlayed: 3,
      totalGames: 31,
      tiebreaksPlayed: 1,
      score: '7-6(2) 4-6 6-4',
      durationMinutes: 135,
    }),
  ];

  const mixto = computeCompetitiveLoadMetrics(matches, '14D', 'MIXTO');
  assert.equal(mixto.matchesCount, 3);
  assert.deepEqual(mixto.formatCounts, { mixto: 3, bo3: 2, bo5: 1 });
  assert.equal(mixto.formatBreakdown?.bo3Count, 2);
  assert.equal(mixto.formatBreakdown?.bo5Count, 1);
  assert.equal(mixto.formatBreakdown?.hasTransition, true);
  assert.equal(mixto.formatBreakdown?.lastTransitionLabel, 'BO3 → BO5');
  assert.equal((mixto.formatBreakdown?.bo3Pct ?? 0) + (mixto.formatBreakdown?.bo5Pct ?? 0), 100);

  const onlyBo3 = computeCompetitiveLoadMetrics(matches, '14D', 'BO3');
  assert.equal(onlyBo3.matchesCount, 2);
  assert.deepEqual(onlyBo3.formatCounts, { mixto: 3, bo3: 2, bo5: 1 });
  assert.equal(onlyBo3.gamesPlayed, 51);
  assert.equal(onlyBo3.tiebreaksPlayed, 1);
  assert.equal(onlyBo3.formatBreakdown?.hasTransition, false);

  const onlyBo5 = computeCompetitiveLoadMetrics(matches, '14D', 'BO5');
  assert.equal(onlyBo5.matchesCount, 1);
  assert.deepEqual(onlyBo5.formatCounts, { mixto: 3, bo3: 2, bo5: 1 });
  assert.equal(onlyBo5.gamesPlayed, 41);
  // Real physical rest before BO5-1 comes from actual previous BO3-1 match (48h - 1.5h = 46.5h -> 47h)
  assert.equal(onlyBo5.windowMatches[0].restHoursBefore, 47);

  // If no BO5 matches exist in 14D, anchor stays at latest match and returns 0 instead of pulling old Slams
  const oldBo5Only = [
    makeMatch({ matchId: 'RECENT-BO3', timestamp: baseTs, bestOf: 3 }),
    makeMatch({ matchId: 'OLD-BO5', timestamp: baseTs - 40 * DAY_MS, bestOf: 5 }),
  ];
  const emptyBo5 = computeCompetitiveLoadMetrics(oldBo5Only, '14D', 'BO5');
  assert.equal(emptyBo5.matchesCount, 0);
  assert.deepEqual(emptyBo5.formatCounts, { mixto: 1, bo3: 1, bo5: 0 });
});

test('computeRestSinceLastMatch computes exact live elapsed hours since end of latest match including exhibitions', () => {
  const exhStart = Date.UTC(2026, 11, 28, 16, 0, 0);
  const exh = makeMatch({
    matchId: 'EXH-ZVER',
    timestamp: exhStart,
    date: '2026-12-28',
    durationMinutes: 91,
    opponentName: 'Novak Djokovic',
    isExhibition: true,
    tournamentLevel: 'E',
  });
  const now = new Date('2026-12-29T12:18:58Z');
  // End time: 2026-12-28T17:31:00Z -> elapsed 18h 47m (18 full hours)
  const rest = computeRestSinceLastMatch([exh], now);
  assert.equal(rest.hoursSinceLastMatch, 18);
  assert.equal(rest.elapsedLabel, '18h 47m');
  assert.equal(rest.lastMatchIsExhibition, true);
  assert.equal(rest.lastMatchDurationMinutes, 91);
  assert.equal(rest.lastMatchEndedAtIso, '2026-12-28T17:31:00.000Z');
  assert.equal(rest.lastMatchShortLabel, 'vs Novak Djokovic · 28 dic (Exh.)');

  // 24h later it ticks automatically to 42h
  const nextDay = new Date('2026-12-30T12:18:58Z');
  const restNextDay = computeRestSinceLastMatch([exh], nextDay);
  assert.equal(restNextDay.hoursSinceLastMatch, 42);
  assert.equal(restNextDay.elapsedLabel, '42h 47m');

  // >= 48h formats with days + remaining hours + total hours
  const threeDaysLater = new Date('2026-12-31T18:31:00Z');
  const restLong = computeRestSinceLastMatch([exh], threeDaysLater);
  assert.equal(restLong.hoursSinceLastMatch, 73);
  assert.equal(restLong.elapsedLabel, '3d 1h (73h)');

  // Empty matches returns nulls
  const empty = computeRestSinceLastMatch([], now);
  assert.equal(empty.hoursSinceLastMatch, null);
  assert.equal(empty.elapsedLabel, null);
});
