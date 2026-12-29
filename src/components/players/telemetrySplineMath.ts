export interface SplinePoint {
  x: number;
  y: number;
}

export interface SplineSegmentResult {
  linePath: string;
  firstX: number;
  lastX: number;
  points: SplinePoint[];
}

export interface ExhZoneRect {
  startIndex: number;
  endIndex: number;
  x: number;
  width: number;
}

/**
 * Computes a trailing moving average over non-null values.
 * For the first k - 1 valid observations, averages the available prefix.
 * Null slots (e.g. EXH S/D) remain null and do not dilute the window.
 */
export function computeTrailingMovingAverage(
  values: Array<number | null | undefined>,
  windowSize = 3
): Array<number | null> {
  const k = Math.max(1, Math.floor(windowSize));
  const validWindow: number[] = [];
  return values.map((raw) => {
    if (raw === null || raw === undefined || !Number.isFinite(raw)) {
      return null;
    }
    validWindow.push(raw);
    if (validWindow.length > k) {
      validWindow.shift();
    }
    const sum = validWindow.reduce((acc, v) => acc + v, 0);
    return sum / validWindow.length;
  });
}

/**
 * Splits a sequence of optional spline points into contiguous non-null segments
 * so curves NEVER interpolate across EXH S/D or missing-data gaps.
 */
export function splitSplineSegments(
  points: Array<SplinePoint | null>
): SplinePoint[][] {
  const segments: SplinePoint[][] = [];
  let current: SplinePoint[] = [];

  for (const pt of points) {
    if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
      current.push(pt);
    } else if (current.length > 0) {
      segments.push(current);
      current = [];
    }
  }
  if (current.length > 0) {
    segments.push(current);
  }
  return segments;
}

/**
 * Computes Fritsch-Carlson monotone cubic Hermite tangents for sorted-X points.
 * Guarantees the interpolated curve never artificially overshoots local extrema
 * (critical for accurate OVER/UNDER threshold visual splits).
 */
export function computeMonotoneTangents(points: SplinePoint[]): number[] {
  const n = points.length;
  if (n <= 1) return points.map(() => 0);

  const dx: number[] = new Array(n - 1);
  const m: number[] = new Array(n - 1);

  for (let i = 0; i < n - 1; i++) {
    dx[i] = points[i + 1].x - points[i].x;
    m[i] = dx[i] !== 0 ? (points[i + 1].y - points[i].y) / dx[i] : 0;
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = m[0];
  tangents[n - 1] = m[n - 2];

  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] === 0 || m[i] === 0 || Math.sign(m[i - 1]) !== Math.sign(m[i])) {
      tangents[i] = 0;
    } else {
      // Harmonic weighted mean preserves monotonicity across non-uniform spacing
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      tangents[i] = (w1 + w2) / (w1 / m[i - 1] + w2 / m[i]);
    }
  }

  // Enforce Fritsch-Carlson circle condition (alpha^2 + beta^2 <= 9)
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      continue;
    }
    const alpha = tangents[i] / m[i];
    const beta = tangents[i + 1] / m[i];
    const normSq = alpha * alpha + beta * beta;
    if (normSq > 9) {
      const tau = 3 / Math.sqrt(normSq);
      tangents[i] = tau * alpha * m[i];
      tangents[i + 1] = tau * beta * m[i];
    }
  }

  return tangents;
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(2) : '0';
}

/**
 * Generates a smooth SVG path `d` string using Fritsch-Carlson monotone cubic Bezier segments.
 */
export function buildMonotoneCubicPath(segment: SplinePoint[]): string {
  if (segment.length === 0) return '';
  if (segment.length === 1) {
    const p = segment[0];
    return `M ${fmt(p.x)} ${fmt(p.y)}`;
  }

  const tangents = computeMonotoneTangents(segment);
  let d = `M ${fmt(segment[0].x)} ${fmt(segment[0].y)}`;

  for (let i = 0; i < segment.length - 1; i++) {
    const p0 = segment[i];
    const p1 = segment[i + 1];
    const h = (p1.x - p0.x) / 3;
    const cp1x = p0.x + h;
    const cp1y = p0.y + tangents[i] * h;
    const cp2x = p1.x - h;
    const cp2y = p1.y - tangents[i + 1] * h;
    d += ` C ${fmt(cp1x)} ${fmt(cp1y)}, ${fmt(cp2x)} ${fmt(cp2y)}, ${fmt(p1.x)} ${fmt(p1.y)}`;
  }

  return d;
}

/**
 * Closes a monotone spline segment directly against `baselineY` (the draggable threshold line yLine),
 * NOT against y = 0, so OVER fills down to yLine and UNDER fills up to yLine.
 */
export function buildClosedAreaPath(segment: SplinePoint[], baselineY: number): string {
  if (segment.length === 0) return '';
  const first = segment[0];
  const last = segment[segment.length - 1];
  const line = buildMonotoneCubicPath(segment);
  if (segment.length === 1) {
    return `M ${fmt(first.x)} ${fmt(baselineY)} L ${fmt(first.x)} ${fmt(first.y)} L ${fmt(first.x)} ${fmt(baselineY)} Z`;
  }
  return `M ${fmt(first.x)} ${fmt(baselineY)} L ${fmt(first.x)} ${fmt(first.y)}${line.replace(/^M\s+[\d.-]+\s+[\d.-]+/, '')} L ${fmt(last.x)} ${fmt(baselineY)} Z`;
}

/**
 * Merges consecutive missing/EXH S/D slots into translucent band rectangles.
 */
export function computeExhZones(
  slots: Array<{ isGap: boolean; x: number }>,
  slotWidth: number
): ExhZoneRect[] {
  const zones: ExhZoneRect[] = [];
  const half = slotWidth * 0.44;
  let start = -1;

  for (let i = 0; i < slots.length; i++) {
    if (slots[i].isGap) {
      if (start === -1) start = i;
    } else if (start !== -1) {
      const firstX = slots[start].x - half;
      const lastX = slots[i - 1].x + half;
      zones.push({
        startIndex: start,
        endIndex: i - 1,
        x: firstX,
        width: Math.max(half * 2, lastX - firstX),
      });
      start = -1;
    }
  }

  if (start !== -1) {
    const firstX = slots[start].x - half;
    const lastX = slots[slots.length - 1].x + half;
    zones.push({
      startIndex: start,
      endIndex: slots.length - 1,
      x: firstX,
      width: Math.max(half * 2, lastX - firstX),
    });
  }

  return zones;
}

/**
 * Computes a quadratic projection arc from the last valid match node to the PROY. target node.
 */
export function buildProjectionArcPath(from: SplinePoint, to: SplinePoint): string {
  const midX = (from.x + to.x) / 2;
  const sag = Math.min(20, Math.abs(to.x - from.x) * 0.14);
  const ctrlY = Math.min(from.y, to.y) - sag * 0.35;
  return `M ${fmt(from.x)} ${fmt(from.y)} Q ${fmt(midX)} ${fmt(ctrlY)}, ${fmt(to.x)} ${fmt(to.y)}`;
}

/**
 * Computes numeric label position relative to a node, preventing top-edge clipping when y < 22
 * and placing miss labels below the node (away from the amber threshold laser & descending curve).
 */
export function computeNodeLabelPlacement(
  y: number,
  topSafeY = 22,
  options?: { isBelowLine?: boolean; plotHeight?: number }
): { dy: number; dx: number; textAnchor: 'middle' | 'start' } {
  if (options?.isBelowLine) {
    const plotHeight = options.plotHeight ?? 180;
    if (y < plotHeight - 22) {
      return { dx: 0, dy: 18, textAnchor: 'middle' };
    }
  }
  if (y < topSafeY) {
    return { dx: 9, dy: 4, textAnchor: 'start' };
  }
  return { dx: 0, dy: -12, textAnchor: 'middle' };
}

/**
 * Evaluates a cubic Hermite curve at parameter t in [0, 1] for overshoot unit assertions.
 */
export function sampleMonotoneSegmentY(
  p0: SplinePoint,
  p1: SplinePoint,
  t0: number,
  t1: number,
  t: number
): number {
  const h = p1.x - p0.x;
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  return h00 * p0.y + h10 * h * t0 + h01 * p1.y + h11 * h * t1;
}
