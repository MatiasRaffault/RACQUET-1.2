import test from 'node:test';
import assert from 'node:assert/strict';
import type { ComputedPlayerRow } from '../types/rapid';
import {
  computeSplineAxisTicks,
  getCompactOpponentLabel,
  getPeriodShortTag,
  getTopIndexDeltaState,
  resolveFeaturedTopIndexRow,
  togglePodiumPlayerSelection,
} from './topIndexTheme';

function mockRow(id: string): ComputedPlayerRow {
  return {
    player: { playerId: id, officialName: id, tour: 'ATP' },
  } as unknown as ComputedPlayerRow;
}

test('computeSplineAxisTicks generates evenly spaced ascending ticks', () => {
  assert.deepEqual(computeSplineAxisTicks(0, 20, 4), [0, 5, 10, 15, 20]);
  assert.deepEqual(computeSplineAxisTicks(0, 4, 4), [0, 1, 2, 3, 4]);
  const decimalTicks = computeSplineAxisTicks(0, 5, 4);
  assert.equal(decimalTicks.length, 5);
  assert.equal(decimalTicks[0], 0);
  assert.equal(decimalTicks[4], 5);
});

test('getTopIndexDeltaState flips semantics cleanly for asc metrics like double faults', () => {
  const positiveDesc = getTopIndexDeltaState(1.1, 'desc');
  assert.equal(positiveDesc.isPositive, true);
  assert.equal(positiveDesc.arrow, '▲');
  assert.equal(positiveDesc.sign, '+');

  const negativeDesc = getTopIndexDeltaState(-0.3, 'desc');
  assert.equal(negativeDesc.isPositive, false);
  assert.equal(negativeDesc.arrow, '▼');
  assert.equal(negativeDesc.sign, '');

  const lowerIsBetter = getTopIndexDeltaState(-0.4, 'asc');
  assert.equal(lowerIsBetter.isPositive, true);
  assert.equal(lowerIsBetter.colorClass, 'text-[#34D399]');
});

test('resolveFeaturedTopIndexRow returns null when collapsed and resolves selected player explicitly', () => {
  const p1 = mockRow('P1');
  const p2 = mockRow('P2');
  const p3 = mockRow('P3');
  const p4 = mockRow('P4');

  assert.equal(resolveFeaturedTopIndexRow([p1, p2], [p1, p2, p4], [p1, p2, p3, p4], null), null);
  assert.equal(resolveFeaturedTopIndexRow([p1, p2], [p1, p2, p4], [p1, p2, p3, p4], 'P2'), p2);
  assert.equal(resolveFeaturedTopIndexRow([p1, p2], [p1, p2, p4], [p1, p2, p3, p4], 'P4'), p4);
  assert.equal(resolveFeaturedTopIndexRow([p1, p2], [p1, p2, p4], [p1, p2, p3, p4], 'P3'), p3);
  assert.equal(resolveFeaturedTopIndexRow([], [], [], 'NONE'), null);
});

test('togglePodiumPlayerSelection expands on first click, switches on other card, collapses on repeat click', () => {
  assert.equal(togglePodiumPlayerSelection(null, 'P1'), 'P1');
  assert.equal(togglePodiumPlayerSelection('P1', 'P2'), 'P2');
  assert.equal(togglePodiumPlayerSelection('P2', 'P2'), null);
});

test('getCompactOpponentLabel and getPeriodShortTag keep labels compact and readable', () => {
  assert.equal(getPeriodShortTag('SEASON'), 'TEMP');
  assert.equal(getPeriodShortTag('ALL'), 'HIST');
  assert.equal(getPeriodShortTag('U5'), 'U5');
  assert.equal(getCompactOpponentLabel('Humbert', 5), 'Humbert');
  assert.equal(getCompactOpponentLabel('Auger-Aliassime', 15), 'Aug');
});
