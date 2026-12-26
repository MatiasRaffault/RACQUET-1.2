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
