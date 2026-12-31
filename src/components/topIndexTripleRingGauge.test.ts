import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TRIPLE_RING_CX,
  TRIPLE_RING_CY,
  TRIPLE_RING_GUIDE_DOT_COUNT,
  TRIPLE_RING_INNER_FLOOR_R,
  TRIPLE_RING_MID_AVG_R,
  TRIPLE_RING_OUTER_CEIL_R,
  TRIPLE_RING_PERIMETER_R,
  computeTripleRingScale,
  computeTripleRingStats,
  describeArcPath,
  formatDecimalComma,
  getSpeedometerGuideDots,
} from './TopIndexTripleRingGauge';
import type { AccordionBarPoint } from '../engine/topIndexAccordionAnalytics';

function makeBar(id: string, value: number, extra?: Partial<AccordionBarPoint>): AccordionBarPoint {
  return {
    matchId: id,
    date: '2026-04-01',
    opponentShort: 'OPP',
    opponentName: 'Opponent',
    surface: 'Hard',
    value,
    isHit: value >= 12,
    ...extra,
  };
}

test('computeTripleRingStats matches example sample (10, 11, 14, 16, 17 -> scale 0..20)', () => {
  const bars = [
    makeBar('m1', 10),
    makeBar('m2', 11),
    makeBar('m3', 14),
    makeBar('m4', 16),
    makeBar('m5', 17),
  ];
  const stats = computeTripleRingStats(bars, 13.6, 'num1');
  assert.equal(stats.avg, 13.6);
  assert.equal(stats.floor, 10);
  assert.equal(stats.ceiling, 17);
  assert.equal(stats.scaleMin, 0);
  assert.equal(stats.scaleMax, 20);
  assert.equal(stats.hasData, true);
  assert.equal(formatDecimalComma(stats.avg, 1), '13,6');
});

test('computeTripleRingScale locks percentage metrics to 0..100', () => {
  assert.deepEqual(computeTripleRingScale(48, 86, 'pct'), {
    scaleMin: 0,
    scaleMax: 100,
  });
  assert.deepEqual(computeTripleRingScale(52.3, 74.9, 'pct1'), {
    scaleMin: 0,
    scaleMax: 100,
  });
});

test('computeTripleRingStats uses bar.min/bar.max for aggregated range bars', () => {
  const bars = [
    makeBar('jan', 12, { min: 7, max: 18, hasData: true }),
    makeBar('feb', 14, { min: 9, max: 21, hasData: true }),
    makeBar('mar', 0, { hasData: false }),
  ];
  const stats = computeTripleRingStats(bars, 13, 'num1');
  assert.equal(stats.floor, 7);
  assert.equal(stats.ceiling, 21);
  assert.ok(stats.scaleMax >= 21);
});

test('getSpeedometerGuideDots generates 11 equidistant points from 135° to 405° at r=126', () => {
  const dots = getSpeedometerGuideDots();
  assert.equal(dots.length, TRIPLE_RING_GUIDE_DOT_COUNT);
  assert.equal(dots.length, 11);
  assert.equal(dots[0].angleDeg, 135);
  assert.equal(dots[5].angleDeg, 270);
  assert.equal(dots[10].angleDeg, 405);
  for (const dot of dots) {
    const dist = Math.hypot(dot.cx - TRIPLE_RING_CX, dot.cy - TRIPLE_RING_CY);
    assert.ok(Math.abs(dist - TRIPLE_RING_PERIMETER_R) < 0.001);
  }
});

test('describeArcPath produces valid 270° SVG arc paths (Techo outer, Promedio mid, Piso inner)', () => {
  const ceilArc = describeArcPath(TRIPLE_RING_CX, TRIPLE_RING_CY, TRIPLE_RING_OUTER_CEIL_R, 135, 405);
  const avgArc = describeArcPath(TRIPLE_RING_CX, TRIPLE_RING_CY, TRIPLE_RING_MID_AVG_R, 135, 405);
  const floorArc = describeArcPath(TRIPLE_RING_CX, TRIPLE_RING_CY, TRIPLE_RING_INNER_FLOOR_R, 135, 405);
  assert.ok(ceilArc.includes(' A 111 111 0 1 1 '));
  assert.ok(avgArc.includes(' A 96 96 0 1 1 '));
  assert.ok(floorArc.includes(' A 81 81 0 1 1 '));
});
