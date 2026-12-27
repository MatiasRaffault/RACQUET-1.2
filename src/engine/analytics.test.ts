import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_METRICS,
  DATA_ANALYTICS_METRICS,
  DATA_BET_METRICS,
  formatRankingMetricValue,
  getRankingCellSemanticTone,
  isRankingMetricQualified,
} from './metricsCatalog';
import {
  DNA_TRAIT_GLOSSARY,
  getDeltaGlossary,
  getPeriodLabel,
  METRICS_GLOSSARY,
  SUBTAB_GLOSSARY,
  TAB_GLOSSARY,
  UI_CONCEPT_GLOSSARY,
} from '../data/metricsGlossary';
import {
  computeDynamicPropProjection,
  computeExpectedHoldProb,
  computeRankingTop3Podium,
  computeWindowSummary,
  evaluateLineOutcome,
  filterPlayerMatches,
  formatUnifiedSampleChip,
  sortAndFilterRankingPlayers,
} from './analyticsEngine';
import { computeTopIndexAccordionAnalytics } from './topIndexAccordionAnalytics';
import { computePhysicalTelemetry, computeSurfaceBreakdown } from './physicalTelemetry';
import {
  analyzePlayerDNA,
  calculatePlayerPercentiles,
  calculateSampleQuality,
} from './playerDnaAnalysis';
import { ALL_PLAYERS } from '../data/seedData';
import type { FilterState } from '../types/rapid';

test('catalog contains exact 19 Data Bet and 28 Data Analytics metrics', () => {
  assert.equal(DATA_BET_METRICS.length, 19);
  assert.equal(DATA_ANALYTICS_METRICS.length, 28);
});

test('metricsGlossary covers every Data Bet, Data Analytics, tab, sub-tab, DNA trait, and dynamic period label', () => {
  for (const m of ALL_METRICS) {
    const entry = METRICS_GLOSSARY[m.key];
    assert.ok(entry, `missing glossary entry for metric ${m.key}`);
    assert.ok(entry.title.trim().length > 0, `empty title for ${m.key}`);
    assert.ok(entry.description.trim().length > 10, `empty description for ${m.key}`);
    assert.ok(entry.formulaOrRule && entry.formulaOrRule.trim().length > 0, `empty formula for ${m.key}`);
    assert.ok(entry.marketsOrInsight && entry.marketsOrInsight.trim().length > 0, `empty insight for ${m.key}`);
  }
  for (const traitId of ['servePower', 'consistency', 'secondServe', 'returnStrength', 'clutch']) {
    assert.ok(DNA_TRAIT_GLOSSARY[traitId], `missing DNA trait glossary for ${traitId}`);
  }
  assert.ok(TAB_GLOSSARY.DATA_BET.marketsOrInsight?.includes('Aces'));
  assert.ok(TAB_GLOSSARY.DATA_ANALYTICS.formulaOrRule);
  for (const subId of [
    'RESUMEN_BET',
    'SAQUE_QUIEBRE',
    'JUEGOS_HANDICAP',
    'SETS_RESULTADOS',
    'CORE',
    'SAQUE',
    'RESTO',
    'MODEL',
  ] as const) {
    assert.ok(SUBTAB_GLOSSARY[subId], `missing sub-tab glossary for ${subId}`);
  }
  assert.ok(UI_CONCEPT_GLOSSARY.delta);
  assert.ok(UI_CONCEPT_GLOSSARY.setDecay);
  assert.ok(UI_CONCEPT_GLOSSARY.adnJugador);

  assert.equal(getPeriodLabel('U5').short, 'U5');
  assert.equal(getPeriodLabel('U20').tooltip, 'últimos 20 partidos');
  assert.equal(getPeriodLabel('SEASON').short, 'Temp');
  assert.equal(getPeriodLabel('SEASON').tooltip, 'la temporada actual (1 Ene - 31 Dic)');
  assert.equal(getPeriodLabel('ALL').short, 'Hist');
  assert.equal(getPeriodLabel('ALL').tooltip, 'el historial completo de carrera');
  assert.ok(!getDeltaGlossary('U20').description.includes('5'));
  assert.ok(!getDeltaGlossary('SEASON').title.includes('U5'));
  assert.ok(!getDeltaGlossary('ALL').description.includes('5'));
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

test('ATP official TOP_100 excludes #143 Mpetshi and #159 Draper while ALL orders Mpetshi #1, Fritz #2, Mensik #3', () => {
  const filters: FilterState = {
    tour: 'ATP',
    period: 'U5',
    surface: 'All',
    tier: 'ALL',
    tournament: 'ALL',
    metricKey: 'acesPerMatch',
    mode: 'DATA_BET',
    subTab: 'RESUMEN_BET',
    search: '',
  };
  const allRows = sortAndFilterRankingPlayers(ALL_PLAYERS, filters);
  const allPodium = computeRankingTop3Podium(allRows);

  assert.equal(allPodium.length, 3);
  assert.equal(allPodium[0].player.officialName, 'Giovanni Mpetshi');
  assert.equal(allPodium[0].player.latestRank, 143);
  assert.equal(allPodium[0].activeMetricValue, 17);
  assert.equal(allPodium[1].player.officialName, 'Taylor Fritz');
  assert.equal(allPodium[1].player.latestRank, 9);
  assert.equal(allPodium[1].activeMetricValue, 13.6);
  assert.equal(allPodium[2].player.officialName, 'Jakub Mensik');
  assert.equal(allPodium[2].player.latestRank, 15);
  assert.equal(allPodium[2].activeMetricValue, 12.4);
  assert.equal(allPodium[0].rachaU5.length, 5);
  assert.equal(formatUnifiedSampleChip('U5', 'All', 5), 'U5 · Todas · 5 part.');
  assert.equal(formatUnifiedSampleChip('SEASON', 'Clay', 24), 'Temp · Clay · 24 part.');

  // Strict official ATP Top 100 excludes #143 Mpetshi and #159 Draper
  const top100Rows = sortAndFilterRankingPlayers(ALL_PLAYERS, { ...filters, tier: 'TOP_100' });
  assert.equal(top100Rows.some((r) => r.player.playerId === 'ATP:PERR1'), false);
  assert.equal(top100Rows.some((r) => r.player.playerId === 'ATP:DRAP1'), false);
  assert.equal(top100Rows.every((r) => r.player.latestRank <= 100), true);
  const top100Podium = computeRankingTop3Podium(top100Rows);
  assert.equal(top100Podium[0].player.officialName, 'Taylor Fritz');
  assert.equal(top100Podium[1].player.officialName, 'Jakub Mensik');

  const seasonPodium = computeRankingTop3Podium(
    sortAndFilterRankingPlayers(ALL_PLAYERS, { ...filters, period: 'SEASON' })
  );
  assert.equal(seasonPodium[0].player.officialName, 'Giovanni Mpetshi');
  assert.equal(seasonPodium[1].player.officialName, 'Taylor Fritz');
  assert.equal(seasonPodium[2].player.officialName, 'Hubert Hurkacz');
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
  assert.equal(wtaRows[0].player.officialName, 'Qinwen Zheng');
  assert.equal(wtaRows[1].player.officialName, 'Elena Rybakina');
  assert.equal(wtaRows[2].player.officialName, 'Naomi Osaka');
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
    assert.equal(row.rachaU5.length, expectedCount);
    const acc = computeTopIndexAccordionAnalytics(row, metricDef, f);
    assert.equal(acc.bars.length, expectedCount);
    assert.ok(acc.windowSubtitle.includes(`Últimos ${expectedCount} partidos ATP`));
  }

  const seasonFilters = { ...baseFilters, period: 'SEASON' as const };
  const seasonRow = sortAndFilterRankingPlayers(ALL_PLAYERS, seasonFilters)[0];
  const seasonAcc = computeTopIndexAccordionAnalytics(seasonRow, metricDef, seasonFilters);
  assert.equal(seasonAcc.chartMode, 'monthly');
  assert.equal(seasonAcc.bars.length, 12);
  assert.equal(seasonAcc.bars[0].opponentShort, 'Ene');
  assert.equal(seasonAcc.bars[11].opponentShort, 'Dic');
  assert.equal(
    seasonAcc.bars.reduce((acc, b) => acc + (b.matchesCount ?? 0), 0),
    seasonRow.matchesInWindow
  );
  assert.ok(seasonAcc.windowSubtitle.includes('Temporada 2026 · 1 Ene – 31 Dic'));
  // Automatic Jan 1 reset check: year 2027 yields 0 matches for 2026 dataset
  assert.equal(filterPlayerMatches(seasonRow.allMatches, 'All', 'ALL', 'SEASON', 2027).length, 0);

  const allFilters = { ...baseFilters, period: 'ALL' as const };
  const allRow = sortAndFilterRankingPlayers(ALL_PLAYERS, allFilters)[0];
  const allAcc = computeTopIndexAccordionAnalytics(allRow, metricDef, allFilters);
  assert.equal(allAcc.chartMode, 'yearly');
  assert.equal(allAcc.bars.length, allRow.player.careerDistinctYears);
  assert.equal(
    allAcc.bars.reduce((acc, b) => acc + (b.matchesCount ?? 0), 0),
    allRow.matchesInWindow
  );
  assert.ok(allAcc.bars.every((b) => (b.min ?? 0) <= b.value && b.value <= (b.max ?? 0)));
  assert.ok(allAcc.windowSubtitle.includes('Carrera histórica'));
  assert.ok(allAcc.windowSubtitle.includes('partidos totales'));
  assert.ok(allAcc.windowSubtitle.includes(`${allRow.player.debutYear}–2026`));

  // Career surface filtering consistency on Histórico
  const clayAllFilters = { ...baseFilters, period: 'ALL' as const, surface: 'Clay' as const };
  const clayAllRow = sortAndFilterRankingPlayers(ALL_PLAYERS, clayAllFilters)[0];
  const clayAllAcc = computeTopIndexAccordionAnalytics(clayAllRow, metricDef, clayAllFilters);
  assert.equal(clayAllAcc.chartMode, 'yearly');
  assert.equal(clayAllAcc.totalMatchesInPeriod, clayAllRow.matchesInWindow);
  assert.ok(clayAllAcc.windowSubtitle.includes('Clay'));

  const hardU10Filters = { ...baseFilters, period: 'U10' as const, surface: 'Hard' as const };
  const hardRow = sortAndFilterRankingPlayers(ALL_PLAYERS, hardU10Filters)[0];
  const hardAcc = computeTopIndexAccordionAnalytics(hardRow, metricDef, hardU10Filters);
  assert.equal(hardAcc.chartMode, 'match');
  assert.equal(hardAcc.bars.length, 10);
  assert.ok(hardAcc.bars.every((b) => b.surface === 'Hard'));
  assert.ok(hardAcc.windowSubtitle.includes('Hard'));
});

test('all ATP and WTA players carry valid careerYearlyStats from debut through 2026', () => {
  assert.ok(ALL_PLAYERS.length >= 26);
  for (const rec of ALL_PLAYERS) {
    const stats = rec.careerYearlyStats;
    assert.ok(stats && stats.length === rec.identity.careerDistinctYears, rec.identity.officialName);
    assert.equal(stats[0].year, rec.identity.debutYear);
    assert.equal(stats[stats.length - 1].year, 2026);
    for (const yr of stats) {
      const sSum =
        yr.surfaces.Hard.matches + yr.surfaces.Clay.matches + yr.surfaces.Grass.matches;
      assert.equal(yr.surfaces.All.matches, sSum, `${rec.identity.officialName} ${yr.year}`);
      assert.equal(yr.matches, yr.surfaces.All.matches);
      const aces = yr.surfaces.All.metrics.acesPerMatch;
      assert.ok(aces && aces.min <= aces.avg && aces.avg <= aces.max);
    }
    const y2026 = stats[stats.length - 1];
    const real2026 = rec.matches.filter((m) => m.seasonYear === 2026).length;
    assert.equal(y2026.matches, real2026, `${rec.identity.officialName} 2026 reconciliation`);
  }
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
  assert.equal(inactiveTel.lastMatchDate, '2026-11-17');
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
  assert.ok(mTel.alert.tone === 'warn' || mTel.alert.tone === 'danger');

  const hTel = computePhysicalTelemetry(hurkacz, '2026-04-29');
  assert.equal(hTel.matches7d, 3);
  assert.equal(hTel.tourShift.hasShift, true);
  assert.equal(hTel.tourShift.badgeText, 'Viaje: MC → ES');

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

  // Scope selector: OFFICIAL vs EXHIBITION vs ALL
  const sabaOfficial = computePhysicalTelemetry(sabalenka, '2026-12-26', 'OFFICIAL');
  assert.equal(sabaOfficial.matchScope, 'OFFICIAL');
  assert.equal(sabaOfficial.matches7d, 0);
  assert.equal(sabaOfficial.exhibitionMatches7d, 0);
  assert.equal(sabaOfficial.fatigueScore, 0);
  assert.equal(sabaOfficial.lastMatchIsExhibition, false);
  assert.equal(sabaOfficial.lastMatchDate, '2026-11-17');
  assert.ok(sabaOfficial.alert.text.includes('Sin partidos oficiales en los últimos 7 días'));

  const sabaExhOnly = computePhysicalTelemetry(sabalenka, '2026-12-26', 'EXHIBITION');
  assert.equal(sabaExhOnly.matchScope, 'EXHIBITION');
  assert.equal(sabaExhOnly.matches7d, 2);
  assert.equal(sabaExhOnly.exhibitionMatches7d, 2);
  assert.equal(sabaExhOnly.lastMatchDate, '2026-12-26');
  assert.equal(sabaExhOnly.lastMatchIsExhibition, true);

  const mensik = atpRows.find((r) => r.player.officialName === 'Jakub Mensik')!;
  const mensikOfficialApril = computePhysicalTelemetry(mensik, '2026-04-29', 'OFFICIAL');
  assert.equal(mensikOfficialApril.matches7d, 3);
  const mensikExhApril = computePhysicalTelemetry(mensik, '2026-04-29', 'EXHIBITION');
  assert.equal(mensikExhApril.matches7d, 0);
  assert.equal(mensikExhApril.fatigueScore, 0);
  assert.equal(mensikExhApril.lastMatchDate, null);
  assert.ok(mensikExhApril.alert.text.includes('Sin partidos de exhibición registrados'));
});

test('verified full-season 2026 totals match ATP/WTA benchmarks with Jan–Nov coverage and zero duplicate dates', () => {
  const expected: Array<[string, number, number, number, number]> = [
    ['Elena Rybakina', 54, 14, 438, 11],
    ['Aryna Sabalenka', 48, 13, 299, 11],
    ['Qinwen Zheng', 25, 14, 301, 8],
    ['Iga Swiatek', 39, 14, 92, 11],
    ['Coco Gauff', 46, 15, 205, 11],
    ['Mirra Andreeva', 55, 16, 223, 11],
    ['Jannik Sinner', 44, 3, 456, 11],
    ['Taylor Fritz', 46, 22, 950, 11],
    ['Giovanni Mpetshi', 8, 19, 454, 11],
    ['Jack Draper', 8, 7, 101, 6],
  ];

  for (const [name, wins, losses, totalAces, activeMonths] of expected) {
    const rec = ALL_PLAYERS.find((p) => p.identity.officialName === name);
    assert.ok(rec, name);
    const m26 = rec.matches.filter((m) => m.seasonYear === 2026 && !m.isExhibition);
    assert.equal(m26.length, wins + losses, `${name} match count`);
    assert.equal(m26.filter((m) => m.won).length, wins, `${name} wins`);
    assert.equal(
      m26.reduce((sum, m) => sum + (m.playerStats.aces ?? 0), 0),
      totalAces,
      `${name} total aces`
    );
    const months = new Set(m26.map((m) => m.date.slice(0, 7)));
    assert.equal(months.size, activeMonths, `${name} active months`);
    assert.ok(m26.every((m) => m.date <= '2026-11-30'), `${name} no official Dec matches`);
    const uniqueDates = new Set(m26.map((m) => m.date));
    assert.equal(uniqueDates.size, m26.length, `${name} no duplicate dates`);
  }
});

test('sortOrder WORST reverses ranking order for numeric and binary metrics while keeping qualified first', () => {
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

  // Aces (desc by default)
  const bestAces = sortAndFilterRankingPlayers(ALL_PLAYERS, { ...baseFilters, sortOrder: 'BEST' });
  const worstAces = sortAndFilterRankingPlayers(ALL_PLAYERS, { ...baseFilters, sortOrder: 'WORST' });
  assert.ok((bestAces[0].activeMetricValue ?? 0) > (worstAces[0].activeMetricValue ?? 0));
  const bestAcesQual = bestAces.filter((r) => r.qualified && r.activeMetricValue !== null);
  const worstAcesQual = worstAces.filter((r) => r.qualified && r.activeMetricValue !== null);
  assert.equal(bestAcesQual[0].player.playerId, worstAcesQual[worstAcesQual.length - 1].player.playerId);

  // Double faults (asc by default: fewest DF is BEST, most DF is WORST)
  const bestDf = sortAndFilterRankingPlayers(ALL_PLAYERS, {
    ...baseFilters,
    metricKey: 'doubleFaultsPerMatch',
    sortOrder: 'BEST',
  });
  const worstDf = sortAndFilterRankingPlayers(ALL_PLAYERS, {
    ...baseFilters,
    metricKey: 'doubleFaultsPerMatch',
    sortOrder: 'WORST',
  });
  assert.ok((bestDf[0].activeMetricValue ?? 99) < (worstDf[0].activeMetricValue ?? 0));

  // Binary metric: Ganará (winRatePct)
  const bestWin = sortAndFilterRankingPlayers(ALL_PLAYERS, {
    ...baseFilters,
    metricKey: 'winRatePct',
    sortOrder: 'BEST',
  });
  const worstWin = sortAndFilterRankingPlayers(ALL_PLAYERS, {
    ...baseFilters,
    metricKey: 'winRatePct',
    sortOrder: 'WORST',
  });
  assert.ok((bestWin[0].activeMetricValue ?? 0) > (worstWin[0].activeMetricValue ?? 100));
});

test('calculateSampleQuality maps exact sample quality bands', () => {
  assert.equal(calculateSampleQuality(0, 0, 0).level, 'empty');
  assert.equal(calculateSampleQuality(3, 180, 24).label, 'Muy limitada');
  assert.equal(calculateSampleQuality(5, 320, 48).label, 'Limitada');
  assert.equal(calculateSampleQuality(14, 900, 130).label, 'Moderada');
  assert.equal(calculateSampleQuality(28, 1800, 260).label, 'Amplia');
  assert.equal(calculateSampleQuality(42, 2700, 390).label, 'Muy amplia');
});

test('analyzePlayerDNA computes real percentiles (with inverted DF), reactive summaries, and 5-section report across ATP & WTA', () => {
  const getMetric = (k: string) => ALL_METRICS.find((m) => m.key === k)!;

  for (const tour of ['ATP', 'WTA'] as const) {
    const filters: FilterState = {
      tour,
      period: 'SEASON',
      surface: 'All',
      tier: 'TOP_100',
      tournament: 'ALL',
      metricKey: 'acesPerMatch',
      mode: 'DATA_BET',
      subTab: 'RESUMEN_BET',
      search: '',
    };
    const rows = sortAndFilterRankingPlayers(ALL_PLAYERS, filters);
    assert.ok(rows.length >= 4);

    // Inverted DF percentile: player with lowest DF/match should rank >= player with highest DF/match
    const dfSorted = [...rows].sort(
      (a, b) => (a.metrics.doubleFaultsPerMatch ?? 99) - (b.metrics.doubleFaultsPerMatch ?? 99)
    );
    const cleanestDf = calculatePlayerPercentiles(dfSorted[0], rows).entries.doubleFaultsPerMatch;
    const riskiestDf = calculatePlayerPercentiles(dfSorted[dfSorted.length - 1], rows).entries.doubleFaultsPerMatch;
    assert.equal(cleanestDf.inverted, true);
    assert.ok((cleanestDf.percentile ?? 0) >= (riskiestDf.percentile ?? 100));

    const sampleRow = rows[0];
    const acesAnalysis = analyzePlayerDNA(sampleRow, rows, getMetric('acesPerMatch'), filters);
    const dfAnalysis = analyzePlayerDNA(sampleRow, rows, getMetric('doubleFaultsPerMatch'), {
      ...filters,
      metricKey: 'doubleFaultsPerMatch',
    });
    const breakAnalysis = analyzePlayerDNA(sampleRow, rows, getMetric('breaksPerMatch'), {
      ...filters,
      metricKey: 'breaksPerMatch',
    });
    const tbAnalysis = analyzePlayerDNA(sampleRow, rows, getMetric('tiebreaksPerMatch'), {
      ...filters,
      metricKey: 'tiebreaksPerMatch',
    });

    // Metric-reactive summaries must adapt to the active metric
    assert.notEqual(acesAnalysis.summaryText, dfAnalysis.summaryText);
    assert.notEqual(breakAnalysis.summaryText, tbAnalysis.summaryText);

    // 5 numbered sections + no unsupported rally archetypes
    assert.equal(acesAnalysis.detailed.sections.length, 5);
    assert.deepEqual(
      acesAnalysis.detailed.sections.map((s) => s.code),
      ['01', '02', '03', '04', '05']
    );
    assert.equal(acesAnalysis.archetype.rallyArchetypesAvailable, false);

    // Integrity guards: no banned phrases anywhere in generated text
    const combined = [
      acesAnalysis.summaryText,
      dfAnalysis.summaryText,
      breakAnalysis.summaryText,
      tbAnalysis.summaryText,
      ...acesAnalysis.detailed.sections.flatMap((s) => [...s.paragraphs, ...s.bullets]),
      acesAnalysis.detailed.footer.methodologyNote,
    ]
      .join(' ')
      .toLowerCase();
    assert.equal(combined.includes('adreno'), false);
    assert.equal(combined.includes('apuesta segura'), false);
    assert.equal(combined.includes('ideal para props combinados'), false);
    assert.equal(combined.includes('counterpuncher'), false);
    assert.equal(combined.includes('aggressive baseliner'), false);
  }
});




