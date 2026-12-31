import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_PLAYERS } from '../data/seedData';
import { getMetricDef, DATA_BET_METRICS, DATA_ANALYTICS_METRICS } from './metricsCatalog';
import {
  clampLineValue,
  computeDeltaPct,
  computeLineStats,
  computeMetricProjection,
  computeRivalTierBreakdown,
  computeSurfaceAndRivalChartBreakdown,
  getCategoryMetricItems,
  getDefaultLineValue,
  getHeroKpis,
  getLineRange,
  getPlayerMetricSeries,
  getPlayerRankPosition,
  PLAYERS_DATA_ANALYTICS_SUBTABS,
  PLAYERS_DATA_BET_SUBTABS,
} from './playersModuleEngine';

test('metric catalog exact counts match Blueprint v3.0 spec (19 Data Bet, 28 Data Analytics)', () => {
  assert.equal(DATA_BET_METRICS.length, 19);
  assert.equal(DATA_ANALYTICS_METRICS.length, 28);
});

test('getPlayerMetricSeries returns chronological points matching active period cap', () => {
  const zverev = ALL_PLAYERS.find((p) => p.identity.playerId === 'ATP:ZVER1');
  assert.ok(zverev, 'Expected ATP:ZVER1 in seedData');

  const u5 = getPlayerMetricSeries(zverev, 'acesPerMatch', 'U5', 'All', 20);
  const u15 = getPlayerMetricSeries(zverev, 'acesPerMatch', 'U15', 'All', 20);

  assert.equal(u5.points.length, 5);
  assert.ok(u15.points.length <= 15 && u15.points.length >= 5);
  assert.ok(u5.windowAvg !== null && u5.windowAvg > 0);
  // Chronological oldest -> newest
  assert.ok(u5.points[0].date <= u5.points[u5.points.length - 1].date);
});

test('computeLineStats updates hit rate and hits/misses monotonically when line changes', () => {
  const zverev = ALL_PLAYERS.find((p) => p.identity.playerId === 'ATP:ZVER1')!;
  const def = getMetricDef('acesPerMatch');
  const { points } = getPlayerMetricSeries(zverev, 'acesPerMatch', 'U15', 'All', 20);

  const lowLine = computeLineStats(points, 1.5, def);
  const midLine = computeLineStats(points, 8.5, def);
  const highLine = computeLineStats(points, 30.5, def);

  assert.equal(lowLine.sample, points.length);
  assert.ok(lowLine.hits >= midLine.hits);
  assert.ok(midLine.hits >= highLine.hits);
  assert.ok(lowLine.hitRatePct >= highLine.hitRatePct);
  assert.equal(highLine.hits, 0);
});

test('3-in-1 line adjuster range and clamp keep values snapped to 0.5 step', () => {
  const def = getMetricDef('acesPerMatch');
  const range = getLineRange(def, [4, 7, 11, 14], 10.2);
  assert.equal(range.step, 0.5);
  assert.equal(clampLineValue(5.3, range), 5.5);
  assert.equal(clampLineValue(5.2, range), 5.0);
  assert.equal(clampLineValue(-99, range), range.min);
  assert.equal(clampLineValue(999, range), range.max);
});

test('computeRivalTierBreakdown returns the 3 opponent rank buckets', () => {
  const zverev = ALL_PLAYERS.find((p) => p.identity.playerId === 'ATP:ZVER1')!;
  const def = getMetricDef('acesPerMatch');
  const tiers = computeRivalTierBreakdown(zverev.matches, def, 9.8, 'All');

  assert.equal(tiers.length, 3);
  assert.deepEqual(
    tiers.map((t) => t.label),
    ['vs Top 1-10', 'vs Top 11-30', 'vs Top 31-50']
  );
});

test('computeDeltaPct handles zero baseline safely without NaN or Infinity', () => {
  const def = getMetricDef('acesPerMatch');
  const d = computeDeltaPct(5, 0, def);
  assert.ok(Number.isFinite(d));
  assert.ok(d >= -99 && d <= 99);
});

test('getCategoryMetricItems returns non-empty items for every Data Bet and Data Analytics subTab', () => {
  const zverev = ALL_PLAYERS.find((p) => p.identity.playerId === 'ATP:ZVER1')!;
  for (const subTab of ['RESUMEN_BET', 'SAQUE_QUIEBRE', 'JUEGOS_HANDICAP', 'SETS_RESULTADOS']) {
    const items = getCategoryMetricItems(zverev, 'DATA_BET', subTab, 'U15', 'All');
    assert.ok(items.length > 0, `Expected metrics for DATA_BET / ${subTab}`);
  }
  for (const subTab of ['CORE', 'SAQUE', 'RESTO', 'MODEL']) {
    const items = getCategoryMetricItems(zverev, 'DATA_ANALYTICS', subTab, 'U15', 'All');
    assert.ok(items.length > 0, `Expected metrics for DATA_ANALYTICS / ${subTab}`);
  }
});

test('Players Blueprint v3.1 sub-tab taxonomy matches exact 5/5/5/4 (19) and 7/7/7/7 (28) counts', () => {
  assert.deepEqual(
    PLAYERS_DATA_BET_SUBTABS.map((t) => [t.label, t.metricKeys.length]),
    [
      ['Resumen Bet', 5],
      ['Saque y Quiebre', 5],
      ['Juegos y Hándicap', 5],
      ['Sets y Resultados', 4],
    ]
  );
  const betKeys = PLAYERS_DATA_BET_SUBTABS.flatMap((t) => t.metricKeys);
  assert.equal(new Set(betKeys).size, 19);
  for (const m of DATA_BET_METRICS) {
    assert.ok(betKeys.includes(m.key), `Missing Data Bet metric in Players tabs: ${m.key}`);
  }

  assert.deepEqual(
    PLAYERS_DATA_ANALYTICS_SUBTABS.map((t) => [t.label, t.metricKeys.length]),
    [
      ['Saque & Potencia', 7],
      ['Devolución & Resto', 7],
      ['Clutch & Presión', 7],
      ['Carga & Contexto', 7],
    ]
  );
  const analyticsKeys = PLAYERS_DATA_ANALYTICS_SUBTABS.flatMap((t) => t.metricKeys);
  assert.equal(new Set(analyticsKeys).size, 28);
  for (const m of DATA_ANALYTICS_METRICS) {
    assert.ok(analyticsKeys.includes(m.key), `Missing Data Analytics metric in Players tabs: ${m.key}`);
  }
});

test('getHeroKpis, projection, and rank position compute finite real values for ATP and WTA', () => {
  const zverev = ALL_PLAYERS.find((p) => p.identity.playerId === 'ATP:ZVER1')!;
  const sinner = ALL_PLAYERS.find((p) => p.identity.playerId === 'ATP:SINN1')!;
  const rybakina = ALL_PLAYERS.find((p) => p.identity.playerId === 'WTA:RYBA1')!;

  const kpiAtp = getHeroKpis(zverev);
  const kpiWta = getHeroKpis(rybakina);
  assert.ok(kpiAtp.winRatePct > 0 && kpiAtp.totalMatches > 0);
  assert.ok(kpiWta.winRatePct > 0 && kpiWta.totalMatches > 0);
  assert.ok(kpiAtp.courtBars.length > 0);

  const def = getMetricDef('acesPerMatch');
  const line = getDefaultLineValue(def, 9.8, 'ATP');
  const proj = computeMetricProjection(zverev, sinner, def, 'U15', 'All', 9.8, 9.5, line);
  assert.ok(Number.isFinite(proj.projectedValue) && proj.projectedValue > 0);
  assert.equal(proj.rivalAdjusted, true);

  const pos = getPlayerRankPosition(ALL_PLAYERS, zverev, 'acesPerMatch', 'U15', 'All');
  assert.ok(pos >= 1 && pos <= ALL_PLAYERS.length);
});

test('getPlayerMetricSeries filters points accurately by selected rival tier', () => {
  const zverev = ALL_PLAYERS.find((p) => p.identity.playerId === 'ATP:ZVER1')!;
  const allPts = getPlayerMetricSeries(zverev, 'acesPerMatch', 'ALL', 'All', 100, null);
  const top10 = getPlayerMetricSeries(zverev, 'acesPerMatch', 'ALL', 'All', 100, 'TOP_1_10');
  const top1130 = getPlayerMetricSeries(zverev, 'acesPerMatch', 'ALL', 'All', 100, 'TOP_11_30');

  assert.ok(top10.points.length > 0 && top10.points.length <= allPts.points.length);
  assert.ok(top10.points.every((p) => p.opponentRank !== null && p.opponentRank >= 1 && p.opponentRank <= 10));
  assert.ok(top1130.points.every((p) => p.opponentRank !== null && p.opponentRank >= 11 && p.opponentRank <= 30));
});

test('getPlayerMetricSeries includes verified late-Nov official matches and Dec exhibitions without inventing serve stats', () => {
  const zverev = ALL_PLAYERS.find((p) => p.identity.playerId === 'ATP:ZVER1')!;

  // Aces: ends with verified Davis Cup QF (2026-11-26 vs Arthur Fery, 9 aces),
  // and exposes Dec 27–28 Six Kings Slam exhibitions as untrackedExhibitions (no fake aces)
  const acesSeries = getPlayerMetricSeries(zverev, 'acesPerMatch', 'U15', 'All', 15);
  const lastAcePt = acesSeries.points[acesSeries.points.length - 1];
  assert.equal(lastAcePt.date, '2026-11-26');
  assert.equal(lastAcePt.opponentName, 'Arthur Fery');
  assert.equal(lastAcePt.value, 9);
  assert.equal(acesSeries.untrackedExhibitions.length, 2);
  assert.equal(acesSeries.untrackedExhibitions[0].opponentName, 'Casper Ruud');
  assert.equal(acesSeries.untrackedExhibitions[1].opponentName, 'Novak Djokovic');

  // Total games: plots verified Six Kings Slam exhibitions directly with isExhibition = true
  const gamesSeries = getPlayerMetricSeries(zverev, 'totalGamesPerMatch', 'U15', 'All', 15);
  const lastTwo = gamesSeries.points.slice(-2);
  assert.equal(lastTwo[0].opponentName, 'Casper Ruud');
  assert.equal(lastTwo[0].value, 22);
  assert.equal(lastTwo[0].isExhibition, true);
  assert.equal(lastTwo[1].opponentName, 'Novak Djokovic');
  assert.equal(lastTwo[1].value, 19);
  assert.equal(lastTwo[1].isExhibition, true);
  assert.equal(gamesSeries.untrackedExhibitions.length, 0);

  // Placeholder boolean metric (firstBreakPct) must NOT plot exhibitions as fabricated 0%
  const fbSeries = getPlayerMetricSeries(zverev, 'firstBreakPct', 'U15', 'All', 15);
  assert.ok(fbSeries.points.every((p) => !p.isExhibition));
  assert.equal(fbSeries.untrackedExhibitions.length, 2);

  // Updated ATP & WTA Dec 2026 exhibitions
  const rublev = ALL_PLAYERS.find((p) => p.identity.playerId === 'ATP:RUBL1')!;
  assert.equal(rublev.exhibitionMatches?.length, 2);
  assert.equal(rublev.exhibitionMatches?.[0].date, '2026-12-13');
  assert.equal(rublev.exhibitionMatches?.[1].date, '2026-12-12');

  const osaka = ALL_PLAYERS.find((p) => p.identity.playerId === 'WTA:OSAK1')!;
  assert.equal(osaka.exhibitionMatches?.length, 2);
  assert.equal(osaka.exhibitionMatches?.[1].date, '2026-12-11');

  const pegula = ALL_PLAYERS.find((p) => p.identity.playerId === 'WTA:PEGU1')!;
  assert.equal(pegula.exhibitionMatches?.length, 2);
  assert.equal(pegula.exhibitionMatches?.[1].date, '2026-12-01');
});

test('computeSurfaceAndRivalChartBreakdown returns Dura/Arcilla/Césped and Top 10/11-30/31-50/51+ breakdowns', () => {
  const def = getMetricDef('acesPerMatch');
  const makeMatch = (
    matchId: string,
    surface: 'Hard' | 'Clay' | 'Grass',
    opponentRank: number,
    aces: number
  ) => ({
    matchId,
    date: '2026-10-01',
    tournamentName: 'Test Open',
    round: 'QF',
    surface,
    baseSurface: surface,
    opponentId: `OPP:${matchId}`,
    opponentName: `Opp ${matchId}`,
    opponentRank,
    won: true,
    score: '6-4 6-4',
    status: 'Finished' as const,
    setsWon: 2,
    setsLost: 0,
    gamesWon: 12,
    gamesLost: 8,
    durationMinutes: 90,
    playerStats: {
      serviceGamesObserved: 10,
      aces,
      doubleFaults: 2,
    },
    opponentStats: {
      serviceGamesObserved: 10,
      aces: 4,
      doubleFaults: 2,
    },
  });

  const samplePlayer = {
    identity: {
      playerId: 'TS:ATP:1',
      officialName: 'Test Player',
      nationality: 'ES',
      tour: 'ATP' as const,
      latestRank: 5,
      careerDistinctYears: 3,
      hand: 'R' as const,
    },
    matches: [
      makeMatch('m1', 'Hard', 4, 12),
      makeMatch('m2', 'Hard', 18, 10),
      makeMatch('m3', 'Hard', 38, 14),
      makeMatch('m4', 'Hard', 72, 8),
      makeMatch('m5', 'Grass', 9, 16),
    ],
    playerStatsBySurface: {
      Clay: {
        sampleMatches: 12,
        metrics: { acesPerMatch: 6.5 },
      },
    },
  } as unknown as Parameters<typeof computeSurfaceAndRivalChartBreakdown>[0];

  const res = computeSurfaceAndRivalChartBreakdown(samplePlayer, def, 'All', 10);

  assert.deepEqual(
    res.surfaces.map((s) => ({ label: s.label, avg: s.avg, source: s.source, sample: s.sample })),
    [
      { label: 'Dura', avg: 11, source: 'matches', sample: 4 },
      { label: 'Arcilla', avg: 6.5, source: 'l12', sample: 12 },
      { label: 'Césped', avg: 16, source: 'matches', sample: 1 },
    ]
  );
  assert.deepEqual(
    res.rivalTiers.map((t) => ({ label: t.label, avg: t.avg, sample: t.sample })),
    [
      { label: 'Top 10', avg: 14, sample: 2 },
      { label: 'Top 11-30', avg: 10, sample: 1 },
      { label: 'Top 31-50', avg: 14, sample: 1 },
      { label: '51+', avg: 8, sample: 1 },
    ]
  );
  assert.ok(res.surfaces.every((s) => s.barPct >= 0 && s.barPct <= 100));
  assert.ok(res.rivalTiers.every((t) => t.barPct >= 0 && t.barPct <= 100));
});

