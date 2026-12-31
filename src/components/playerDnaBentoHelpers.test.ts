import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCourtZones,
  buildLoadBarSummary,
  buildSurfaceGaugeItems,
  computeHoldBreakShares,
  describeSemiGaugeArc,
} from './playerDnaBentoHelpers';
import type { PlayerDNA } from '../types/rapid';

const SAMPLE_DNA: PlayerDNA = {
  playerId: 'p1',
  playerName: 'Jakub Mensik',
  tour: 'ATP',
  sampleSize: 15,
  serveDependence: 72,
  servePower: 99,
  secondServeQuality: 71,
  returnStrength: 63,
  offensiveProfile: 78,
  defensiveProfile: 58,
  consistency: 79,
  pressurePerformance: 68,
  holdRatePct: 80.8,
  breakRatePct: 19.1,
  tiebreakFrequencyPct: 30,
  acesPerServiceGame: 1.1,
  doubleFaultsPerSecondServePct: 6.2,
  firstServeInPct: 64.5,
  firstServeWonPct: 78.2,
  secondServeWonPct: 54.0,
  returnPointsWonPct: 36.1,
  bpSavedPct: 66.5,
  bpConvertedPct: 38.4,
  avgServiceGamesPerMatch: 11.4,
  styleTag: 'Gran sacador',
};

test('buildCourtZones maps real DNA indices clamped 0..99 with blueprint colors', () => {
  const zones = buildCourtZones({ ...SAMPLE_DNA, servePower: 105, returnStrength: -3 });
  assert.equal(zones.length, 4);
  assert.equal(zones[0].id, 'return');
  assert.equal(zones[0].score, 0);
  assert.equal(zones[0].color, '#F59E0B');
  assert.equal(zones[1].id, 'clutch');
  assert.equal(zones[1].score, 68);
  assert.equal(zones[1].color, '#38BDF8');
  assert.equal(zones[2].id, 'serve');
  assert.equal(zones[2].score, 99);
  assert.equal(zones[2].color, '#CBFF00');
  assert.equal(zones[3].id, 'consistency');
  assert.equal(zones[3].score, 79);
  assert.equal(zones[3].color, '#00F5B8');
});

test('computeHoldBreakShares yields proportional dual bar summing to 100%', () => {
  const shares = computeHoldBreakShares(80.8, 19.1);
  assert.ok(Math.abs(shares.holdSharePct + shares.breakSharePct - 100) < 0.001);
  assert.equal(shares.holdLabel, '80.8%');
  assert.equal(shares.breakLabel, '19.1%');
  assert.ok(shares.holdSharePct > 75 && shares.holdSharePct < 85);
});

test('buildSurfaceGaugeItems returns Hard, Clay, Grass in order with clamped win rates', () => {
  const items = buildSurfaceGaugeItems([
    {
      surface: 'Clay',
      labelEs: 'polvo de ladrillo',
      matches: 10,
      wins: 6,
      winRatePct: 60,
      holdPct: 77,
      breakPct: 24,
      acesPerMatch: 7,
      doubleFaultsPerMatch: 3,
      tiebreaksPerMatch: 0.4,
      sufficient: true,
    },
    {
      surface: 'Hard',
      labelEs: 'dura',
      matches: 20,
      wins: 15,
      winRatePct: 75,
      holdPct: 83,
      breakPct: 21,
      acesPerMatch: 11,
      doubleFaultsPerMatch: 2.5,
      tiebreaksPerMatch: 0.5,
      sufficient: true,
    },
  ]);
  assert.deepEqual(
    items.map((i) => i.surface),
    ['Hard', 'Clay', 'Grass']
  );
  assert.equal(items[0].winRatePct, 75);
  assert.equal(items[1].winRatePct, 60);
  assert.equal(items[2].winRatePct, null);
  assert.equal(items[2].matches, 0);
});

test('buildLoadBarSummary and describeSemiGaugeArc return valid clamped outputs', () => {
  const load = buildLoadBarSummary(7.0, 58, 'ALTA');
  assert.equal(load.fillPct, 50);
  assert.equal(load.label, 'Alta');
  assert.equal(load.icc, 58);

  const arc = describeSemiGaugeArc(50, 48, 36, 50);
  assert.match(arc, /^M /);
  assert.match(arc, /A 36 36 0 0 1 /);
});
