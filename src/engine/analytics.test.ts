import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DATA_ANALYTICS_METRICS,
  DATA_BET_METRICS,
  formatRankingMetricValue,
  getRankingCellSemanticTone,
  isRankingMetricQualified,
} from './metricsCatalog';
import {
  computeDynamicPropProjection,
  computeExpectedHoldProb,
  computeRankingTop3Podium,
  computeWindowSummary,
  evaluateLineOutcome,
  formatUnifiedSampleChip,
  sortAndFilterRankingPlayers,
} from './analyticsEngine';
import { computeTopIndexAccordionAnalytics } from './topIndexAccordionAnalytics';
import { computePhysicalTelemetry, computeSurfaceBreakdown } from './physicalTelemetry';
import { ALL_PLAYERS } from '../data/seedData';
import type { FilterState } from '../types/rapid';

test('catalog contains exact 19 Data Bet and 28 Data Analytics metrics', () => {
  assert.equal(DATA_BET_METRICS.length, 19);
  assert.equal(DATA_ANALYTICS_METRICS.length, 28);
});

test('formatRankingMetricValue matches PDF Section 4.2 rules', () => {
  assert.equal(formatRankingMetricValue(null, 'num1', 'DATA_BET'), 'N/D');
  assert.equal(formatRankingMetricValue(null, 'pct1', 'DATA_ANALYTICS'), '—');
  assert.equal(formatRankingMetricValue(15, 'rank'), '#15');
  assert.equal(formatRankingMetricValue(17.64, 'num1'), '17.6');
  assert.equal(formatRankingMetricValue(0.6, 'num2'), '0.60');
  assert.equal(formatRankingMetricValue(2.1, 'signed'), '+2.1');
  assert.equal(formatRankingMetricValue(-0.3, 'signed'), '-0.3');
  assert.equal(formatRankingMetricValue(66.4, 'pct'), '66%');
  assert.equal(formatRankingMetricValue(66.4, 'pct1'), '66.4%');
  assert.equal(formatRankingMetricValue(2.5, 'signedPct1'), '+2.5%');
  assert.equal(formatRankingMetricValue(8.04, 'hours'), '8.0h');
  assert.equal(formatRankingMetricValue(1.346, 'mult2'), '1.35x');
});

test('semantic tone thresholds differentiate ATP vs WTA', () => {
  assert.equal(getRankingCellSemanticTone('spwPct', 63, 'ATP'), 'neutral');
  assert.equal(getRankingCellSemanticTone('spwPct', 63, 'WTA'), 'elite');
  assert.equal(getRankingCellSemanticTone('holdPct', 75, 'ATP'), 'neutral');
  assert.equal(getRankingCellSemanticTone('holdPct', 75, 'WTA'), 'elite');
  assert.equal(getRankingCellSemanticTone('acePct', 8, 'ATP'), 'neutral');
  assert.equal(getRankingCellSemanticTone('acePct', 8, 'WTA'), 'pos');
});

test('isRankingMetricQualified applies window, tournament, and 3-year historical rules', () => {
  assert.equal(isRankingMetricQualified('U5', 5, 4, 'acesPerMatch', 4, false, false), true);
  assert.equal(isRankingMetricQualified('U5', 4, 4, 'acesPerMatch', 4, false, false), false);
  assert.equal(isRankingMetricQualified('ALL', 12, 12, 'acesPerMatch', 2, false, false), false);
  assert.equal(isRankingMetricQualified('ALL', 12, 12, 'acesPerMatch', 3, false, false), true);
  assert.equal(isRankingMetricQualified('U10', 3, 3, 'acesPerMatch', 5, true, true), true);
  assert.equal(isRankingMetricQualified('U5', 4, 5, 'winRatePct', 5, false, false), true);
});

test('evaluateLineOutcome handles binary, handicap, quantitative and PUSH exactly', () => {
  assert.equal(evaluateLineOutcome(1, 0.5, 'OVER', { isBinary: true }), 'HIT');
  assert.equal(evaluateLineOutcome(0, 0.5, 'UNDER', { isBinary: true }), 'HIT');
  assert.equal(evaluateLineOutcome(10, 10, 'OVER'), 'PUSH');
  assert.equal(evaluateLineOutcome(11, 10.5, 'OVER'), 'HIT');
  assert.equal(evaluateLineOutcome(10, 10.5, 'UNDER'), 'HIT');
  assert.equal(evaluateLineOutcome(3, -3, 'OVER', { isHandicap: true }), 'PUSH');
  assert.equal(evaluateLineOutcome(4, -3.5, 'OVER', { isHandicap: true }), 'HIT');
  assert.equal(evaluateLineOutcome(2, -3.5, 'UNDER', { isHandicap: true }), 'HIT');
});

test('computeExpectedHoldProb obeys Markov monotonicity', () => {
  const h60 = computeExpectedHoldProb(0.6);
  const h70 = computeExpectedHoldProb(0.7);
  assert.ok(h60 > 0.72 && h60 < 0.76, `expected ~0.736 got ${h60}`);
  assert.ok(h70 > 0.89 && h70 < 0.92, `expected ~0.901 got ${h70}`);
  assert.ok(h70 > h60);
});

test('computeWindowSummary calculates stats accurately', () => {
  const s = computeWindowSummary('aces', [10, 12, 14, 16, 18]);
  assert.equal(s.mean, 14);
  assert.equal(s.median, 14);
  assert.equal(s.min, 10);
  assert.equal(s.max, 18);
  assert.ok(s.stdDev > 2.8 && s.stdDev < 2.85);
  assert.ok(s.consistency > 75 && s.consistency <= 99);
});

test('default ATP U5 Aces podium orders Mensik #1, Berrettini #2, Hurkacz #3', () => {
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
  };
  const rows = sortAndFilterRankingPlayers(ALL_PLAYERS, filters);
  const podium = computeRankingTop3Podium(rows);

  assert.equal(podium.length, 3);
  assert.equal(podium[0].player.officialName, 'Jakub Mensik');
  assert.equal(podium[0].activeMetricValue, 17.6);
  assert.equal(podium[1].player.officialName, 'Matteo Berrettini');
  assert.equal(podium[1].activeMetricValue, 16.6);
  assert.equal(podium[2].player.officialName, 'Hubert Hurkacz');
  assert.equal(podium[0].rachaU5.length, 5);
  assert.equal(formatUnifiedSampleChip('U5', 'All', 5), 'U5 · Todas · 5 part.');
  assert.equal(formatUnifiedSampleChip('SEASON', 'Clay', 24), 'Temp · Clay · 24 part.');
});

test('switching filters recalculates podium & metrics synchronously', () => {
  const baseFilters: FilterState = {
    tour: 'ATP',
    period: 'U5',
    surface: 'All',
    tier: 'TOP_100',
    tournament: 'ALL',
    metricKey: 'acesPerMatch',
    mode: 'DATA_BET',
    subTab: 'RESUMEN_BET',
    search: '',
  };
  const clayRows = sortAndFilterRankingPlayers(ALL_PLAYERS, {
    ...baseFilters,
    surface: 'Clay',
    period: 'U10',
  });
  assert.ok(clayRows.length > 0);
  assert.ok(clayRows[0].filteredMatches.every((m) => m.baseSurface === 'Clay'));

  const wtaRows = sortAndFilterRankingPlayers(ALL_PLAYERS, {
    ...baseFilters,
    tour: 'WTA',
  });
  assert.equal(wtaRows[0].player.tour, 'WTA');
  assert.equal(wtaRows[0].player.officialName, 'Elena Rybakina');
});

test('computeDynamicPropProjection produces calibrated probabilities and edge', () => {
  const mensik = ALL_PLAYERS.find((p) => p.identity.officialName === 'Jakub Mensik');
  assert.ok(mensik);
  const res = computeDynamicPropProjection(mensik, 'ACES', 14.5, 'OVER', 'Hard', 5, 30);
  assert.ok(res.calibratedProbPct >= 2 && res.calibratedProbPct <= 98);
  assert.ok(res.projectedValue > 10);
  assert.equal(res.hits + res.misses + res.pushes, 5);
});

test('computeTopIndexAccordionAnalytics updates bar count and subtitle dynamically per period and surface', () => {
  const metricDef = DATA_BET_METRICS.find((m) => m.key === 'acesPerMatch');
  assert.ok(metricDef);
  const baseFilters: FilterState = {
    tour: 'ATP',
    period: 'U5',
    surface: 'All',
    tier: 'TOP_100',
    tournament: 'ALL',
    metricKey: 'acesPerMatch',
    mode: 'DATA_BET',
    subTab: 'RESUMEN_BET',
    search: '',
  };

  for (const [period, expectedCount] of [
    ['U5', 5],
    ['U10', 10],
    ['U15', 15],
    ['U20', 20],
  ] as const) {
    const f = { ...baseFilters, period };
    const row = sortAndFilterRankingPlayers(ALL_PLAYERS, f)[0];
    const acc = computeTopIndexAccordionAnalytics(row, metricDef, f);
    assert.equal(acc.bars.length, expectedCount);
    assert.ok(acc.windowSubtitle.includes(`Últimos ${expectedCount} partidos ATP`));
  }

  const seasonFilters = { ...baseFilters, period: 'SEASON' as const };
  const seasonRow = sortAndFilterRankingPlayers(ALL_PLAYERS, seasonFilters)[0];
  const seasonAcc = computeTopIndexAccordionAnalytics(seasonRow, metricDef, seasonFilters);
  assert.equal(seasonAcc.bars.length, seasonRow.filteredMatches.length);
  assert.ok(seasonAcc.windowSubtitle.includes('Temporada 2026'));

  const allFilters = { ...baseFilters, period: 'ALL' as const };
  const allRow = sortAndFilterRankingPlayers(ALL_PLAYERS, allFilters)[0];
  const allAcc = computeTopIndexAccordionAnalytics(allRow, metricDef, allFilters);
  assert.equal(allAcc.bars.length, allRow.filteredMatches.length);
  assert.ok(allAcc.bars.length > 20);
  assert.ok(allAcc.windowSubtitle.includes('Histórico'));

  const hardU10Filters = { ...baseFilters, period: 'U10' as const, surface: 'Hard' as const };
  const hardRow = sortAndFilterRankingPlayers(ALL_PLAYERS, hardU10Filters)[0];
  const hardAcc = computeTopIndexAccordionAnalytics(hardRow, metricDef, hardU10Filters);
  assert.equal(hardAcc.bars.length, 10);
  assert.ok(hardAcc.bars.every((b) => b.surface === 'Hard'));
  assert.ok(hardAcc.windowSubtitle.includes('Hard'));
});

test('computePhysicalTelemetry enforces strict Data Integrity Contract and real current-date window', () => {
  const filters: FilterState = {
    tour: 'ATP',
    period: 'U10',
    surface: 'All',
    tier: 'TOP_100',
    tournament: 'ALL',
    metricKey: 'acesPerMatch',
    mode: 'DATA_BET',
    subTab: 'RESUMEN_BET',
    search: '',
  };
  const rows = sortAndFilterRankingPlayers(ALL_PLAYERS, filters);
  const mensik = rows.find((r) => r.player.officialName === 'Jakub Mensik')!;
  const hurkacz = rows.find((r) => r.player.officialName === 'Hubert Hurkacz')!;

  // 1) When player has NOT played in the last 7 real calendar days (e.g. Dec 2026 vs April dataset)
  const inactiveTel = computePhysicalTelemetry(mensik, '2026-12-26');
  assert.equal(inactiveTel.referenceDate, '2026-12-26');
  assert.equal(inactiveTel.timelineDays.length, 7);
  assert.equal(inactiveTel.timelineDays[0].date, '2026-12-20');
  assert.equal(inactiveTel.timelineDays[6].date, '2026-12-26');
  assert.equal(inactiveTel.timelineDays[6].isToday, true);
  assert.equal(inactiveTel.matches7d, 0);
  assert.equal(inactiveTel.matches14d, 0);
  assert.equal(inactiveTel.hours7d, 0);
  assert.equal(inactiveTel.hours14d, 0);
  assert.equal(inactiveTel.fatigueScore, 0);
  assert.equal(inactiveTel.tier, 'fresh');
  assert.equal(inactiveTel.tourShift.hasShift, false);
  assert.equal(inactiveTel.tourShift.badgeText, null);
  assert.ok(inactiveTel.timelineDays.every((d) => d.isRest && d.cumulativeLoad === 0));
  assert.equal(inactiveTel.totalSummaryLabel, 'Total 7d: 0 partidos · 0.0h · 0 sets');
  assert.equal(inactiveTel.lastMatchDate, '2026-04-29');
  assert.ok(inactiveTel.alert.text.includes('Sin partidos oficiales ni de exhibición'));

  // 2) Active tournament week (when matches actually occurred inside [ref-6d .. ref])
  const mTel = computePhysicalTelemetry(mensik, '2026-04-29');
  assert.equal(mTel.timelineDays.length, 7);
  assert.equal(mTel.timelineDays[0].dayLabel, 'Día 1');
  assert.equal(mTel.timelineDays[6].dayLabel, 'Día 7');
  assert.equal(mTel.matches7d, 3);
  assert.equal(mTel.hasRealDistanceKm, false);
  assert.equal(mTel.totalDistanceKm7d, null);
  assert.ok(!mTel.totalSummaryLabel.includes('km'));
  assert.ok(mTel.totalSummaryLabel.includes('games'));
  assert.equal(mTel.tourShift.hasShift, true);
  assert.equal(mTel.tourShift.badgeText, 'Viaje: MC → ES');
  assert.ok(mTel.timelineDays.some((d) => d.isRest && d.durationLabel === '24h sin partido'));
  assert.equal(mTel.alert.tone, 'danger');

  const hTel = computePhysicalTelemetry(hurkacz, '2026-04-29');
  assert.equal(hTel.tourShift.hasShift, false);
  assert.equal(hTel.tourShift.badgeText, null);

  // 3) Future-date exclusion: if today is 2026-04-15, never show 2026-04-23/26/29 matches
  const preMadridTel = computePhysicalTelemetry(mensik, '2026-04-15');
  assert.equal(preMadridTel.timelineDays[6].date, '2026-04-15');
  assert.ok(preMadridTel.lastMatchDate !== null && preMadridTel.lastMatchDate <= '2026-04-15');
  assert.ok(preMadridTel.timelineDays.every((d) => d.date <= '2026-04-15'));

  // 4) Guard: <3 real 3-set matches => Set 3 must be marked insufficient
  const twoSetOnlyRow = {
    ...mensik,
    allMatches: mensik.allMatches.map((m, i) => ({ ...m, setsPlayed: i === 0 ? 3 : 2 })),
  };
  const lowSampleTel = computePhysicalTelemetry(twoSetOnlyRow, '2026-04-29');
  assert.equal(lowSampleTel.setDecay.threeSet.sufficient, false);

  // 5) Guard: Fresh player (<40% fatigue) with 1 light match in 7d => green fresh status message
  const freshRow = {
    ...mensik,
    allMatches: mensik.allMatches.map((m, i) =>
      i === 0
        ? { ...m, date: '2026-12-24', setsPlayed: 2, durationMinutes: 75, tiebreaksPlayed: 0 }
        : { ...m, setsPlayed: 2, durationMinutes: 75, tiebreaksPlayed: 0 }
    ),
  };
  const freshTel = computePhysicalTelemetry(freshRow, '2026-12-26');
  assert.equal(freshTel.matches7d, 1);
  assert.equal(freshTel.tier, 'fresh');
  assert.equal(freshTel.alert.tone, 'ok');
  assert.equal(freshTel.alert.text, 'Fresco: baja carga reciente, sin señales de fatiga.');

  // 6) Surface breakdown strictly derived from player's matches
  const acesDef = DATA_BET_METRICS.find((m) => m.key === 'acesPerMatch')!;
  const breakdown = computeSurfaceBreakdown(mensik.allMatches, acesDef);
  assert.equal(breakdown.length, 3);
  assert.deepEqual(
    breakdown.map((b) => b.surface),
    ['Hard', 'Clay', 'Grass']
  );
  assert.ok(breakdown.find((b) => b.surface === 'Hard')!.count > 0);
});

test('sortAndFilterRankingPlayers supports accent-insensitive name, country code, and #rank search', () => {
  const baseFilters: FilterState = {
    tour: 'ATP',
    period: 'U5',
    surface: 'All',
    tier: 'TOP_100',
    tournament: 'ALL',
    metricKey: 'acesPerMatch',
    mode: 'DATA_BET',
    subTab: 'RESUMEN_BET',
    search: '',
  };

  const byAccentName = sortAndFilterRankingPlayers(ALL_PLAYERS, {
    ...baseFilters,
    search: 'Alcaráz',
  });
  assert.equal(byAccentName.length, 1);
  assert.equal(byAccentName[0].player.officialName, 'Carlos Alcaraz');

  const byRank = sortAndFilterRankingPlayers(ALL_PLAYERS, {
    ...baseFilters,
    search: '#15',
  });
  assert.ok(byRank.some((r) => r.player.officialName === 'Jakub Mensik'));

  const byCountry = sortAndFilterRankingPlayers(ALL_PLAYERS, {
    ...baseFilters,
    search: 'Italia',
  });
  assert.ok(byCountry.length >= 2);
  assert.ok(byCountry.every((r) => r.player.nationality === 'IT'));
});

test('computePhysicalTelemetry integrates verified Dec 2026 exhibition matches without polluting official metrics', () => {
  const wtaFilters: FilterState = {
    tour: 'WTA',
    period: 'U5',
    surface: 'All',
    tier: 'TOP_100',
    tournament: 'ALL',
    metricKey: 'acesPerMatch',
    mode: 'DATA_BET',
    subTab: 'RESUMEN_BET',
    search: '',
  };
  const wtaRows = sortAndFilterRankingPlayers(ALL_PLAYERS, wtaFilters);

  // Official WTA metrics remain strictly official (no exhibition match enters filteredMatches)
  for (const row of wtaRows) {
    assert.ok(row.filteredMatches.every((m) => !m.isExhibition && m.tournamentLevel !== 'E'));
  }

  // Aryna Sabalenka: The Six Exhibition (Dec 25 vs Osaka 6-3 6-1, Dec 26 vs Rybakina 7-5 3-6 6-4)
  const sabalenka = wtaRows.find((r) => r.player.officialName === 'Aryna Sabalenka')!;
  assert.ok(sabalenka);
  const sabaTel = computePhysicalTelemetry(sabalenka, '2026-12-26');
  assert.equal(sabaTel.matches7d, 2);
  assert.equal(sabaTel.exhibitionMatches7d, 2);
  assert.equal(sabaTel.totalSets7d, 5);
  assert.equal(sabaTel.totalGames7d, 47);
  assert.equal(sabaTel.hasDuration7d, false);
  assert.equal(sabaTel.hours14dLabel, 'Duración N/D');
  assert.equal(sabaTel.offCourtRestLabel, 'N/D (sin dur.)');
  assert.equal(sabaTel.lastMatchDate, '2026-12-26');
  assert.equal(sabaTel.lastMatchIsExhibition, true);
  assert.equal(sabaTel.tourShift.detailLabel, 'Misma sede (KR)');
  assert.ok(sabaTel.fatigueScore >= 40 && sabaTel.tier === 'medium');
  assert.equal(sabaTel.timelineDays[5].date, '2026-12-25');
  assert.equal(sabaTel.timelineDays[5].hasExhibition, true);
  assert.equal(sabaTel.timelineDays[5].opponentShort, 'Osaka');
  assert.equal(sabaTel.timelineDays[6].date, '2026-12-26');
  assert.equal(sabaTel.timelineDays[6].hasExhibition, true);
  assert.equal(sabaTel.timelineDays[6].opponentShort, 'Rybakina');
  assert.ok(sabaTel.timelineDays[6].cumulativeLoad > sabaTel.timelineDays[5].cumulativeLoad);
  assert.ok(sabaTel.totalSummaryLabel.includes('(2 exh.)'));

  // Elena Rybakina: Dec 26 SF vs Sabalenka (3 sets, 31 games)
  const rybakina = wtaRows.find((r) => r.player.officialName === 'Elena Rybakina')!;
  const rybaTel = computePhysicalTelemetry(rybakina, '2026-12-26');
  assert.equal(rybaTel.matches7d, 1);
  assert.equal(rybaTel.exhibitionMatches7d, 1);
  assert.equal(rybaTel.timelineDays[6].opponentShort, 'Sabalenka');
  assert.equal(rybaTel.timelineDays[6].intensity, 'heavy');

  // Casper Ruud (ATP): Dec 16 Open de Caen exhibition (8..14d carryover window, 0 matches in 7d)
  const atpRows = sortAndFilterRankingPlayers(ALL_PLAYERS, { ...wtaFilters, tour: 'ATP' });
  const ruud = atpRows.find((r) => r.player.officialName === 'Casper Ruud')!;
  const ruudTel = computePhysicalTelemetry(ruud, '2026-12-26');
  assert.equal(ruudTel.matches7d, 0);
  assert.equal(ruudTel.matches14d, 1);
  assert.equal(ruudTel.exhibitionMatches14d, 1);
  assert.equal(ruudTel.lastMatchDate, '2026-12-16');
  assert.equal(ruudTel.lastMatchIsExhibition, true);
  assert.equal(ruudTel.tourShift.detailLabel, 'Misma sede (FR)');
  assert.ok(ruudTel.timelineDays[0].cumulativeLoad > 0);
  assert.equal(ruudTel.timelineDays[6].cumulativeLoad, 0);
  assert.ok(ruudTel.alert.text.includes('exhibición'));
});



