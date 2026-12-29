import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClosedAreaPath,
  buildMonotoneCubicPath,
  buildProjectionArcPath,
  computeExhZones,
  computeMonotoneTangents,
  computeNodeLabelPlacement,
  computeTrailingMovingAverage,
  sampleMonotoneSegmentY,
  splitSplineSegments,
} from './telemetrySplineMath';

test('computeTrailingMovingAverage uses partial prefix for first k-1 points and skips nulls', () => {
  const result = computeTrailingMovingAverage([11, 8, 8, 10, null, 9], 3);
  assert.equal(result[0], 11);
  assert.equal(result[1], 9.5);
  assert.equal(result[2], 9);
  assert.ok(Math.abs((result[3] ?? 0) - 26 / 3) < 1e-9);
  assert.equal(result[4], null);
  assert.equal(result[5], 9);
});

test('splitSplineSegments breaks curves cleanly across EXH S/D gaps without interpolating', () => {
  const segments = splitSplineSegments([
    { x: 10, y: 50 },
    { x: 40, y: 30 },
    null,
    null,
    { x: 130, y: 40 },
  ]);
  assert.equal(segments.length, 2);
  assert.equal(segments[0].length, 2);
  assert.equal(segments[1].length, 1);
});

test('Fritsch-Carlson monotone spline never overshoots step plateaus or local extrema', () => {
  const pts = [
    { x: 0, y: 100 },
    { x: 30, y: 100 },
    { x: 60, y: 20 },
    { x: 90, y: 20 },
    { x: 120, y: 90 },
  ];
  const tangents = computeMonotoneTangents(pts);
  for (let i = 0; i < pts.length - 1; i++) {
    const lo = Math.min(pts[i].y, pts[i + 1].y) - 1e-6;
    const hi = Math.max(pts[i].y, pts[i + 1].y) + 1e-6;
    for (let s = 1; s <= 19; s++) {
      const y = sampleMonotoneSegmentY(pts[i], pts[i + 1], tangents[i], tangents[i + 1], s / 20);
      assert.ok(y >= lo && y <= hi, `Overshoot at segment ${i} t=${s / 20}: y=${y} not in [${lo}, ${hi}]`);
    }
  }
});

test('buildMonotoneCubicPath emits cubic Bezier commands for multi-point segments', () => {
  const path = buildMonotoneCubicPath([
    { x: 10, y: 80 },
    { x: 40, y: 50 },
    { x: 70, y: 60 },
  ]);
  assert.ok(path.startsWith('M 10.00 80.00'));
  assert.equal((path.match(/C /g) ?? []).length, 2);
});

test('buildClosedAreaPath closes strictly to yLine baseline rather than y=0', () => {
  const baselineY = 112.5;
  const area = buildClosedAreaPath(
    [
      { x: 20, y: 60 },
      { x: 60, y: 90 },
      { x: 100, y: 140 },
    ],
    baselineY
  );
  assert.ok(area.startsWith(`M 20.00 ${baselineY.toFixed(2)} L 20.00 60.00`));
  assert.ok(area.endsWith(`L 100.00 ${baselineY.toFixed(2)} Z`));
});

test('computeExhZones merges consecutive gap columns into a single translucent band', () => {
  const zones = computeExhZones(
    [
      { isGap: false, x: 20 },
      { isGap: true, x: 50 },
      { isGap: true, x: 80 },
      { isGap: false, x: 110 },
    ],
    30
  );
  assert.equal(zones.length, 1);
  assert.equal(zones[0].startIndex, 1);
  assert.equal(zones[0].endIndex, 2);
  assert.ok(zones[0].width > 50);
});

test('computeNodeLabelPlacement avoids clipping when node is near top edge and drops miss labels below node', () => {
  assert.deepEqual(computeNodeLabelPlacement(45), { dx: 0, dy: -12, textAnchor: 'middle' });
  assert.deepEqual(computeNodeLabelPlacement(16), { dx: 9, dy: 4, textAnchor: 'start' });
  assert.deepEqual(
    computeNodeLabelPlacement(125, 22, { isBelowLine: true, plotHeight: 180 }),
    { dx: 0, dy: 18, textAnchor: 'middle' }
  );
  assert.deepEqual(
    computeNodeLabelPlacement(170, 22, { isBelowLine: true, plotHeight: 180 }),
    { dx: 0, dy: -12, textAnchor: 'middle' }
  );
});

test('buildProjectionArcPath starts at last valid node and lands at projection node', () => {
  const d = buildProjectionArcPath({ x: 300, y: 80 }, { x: 420, y: 60 });
  assert.ok(d.startsWith('M 300.00 80.00 Q '));
  assert.ok(d.endsWith('420.00 60.00'));
});
