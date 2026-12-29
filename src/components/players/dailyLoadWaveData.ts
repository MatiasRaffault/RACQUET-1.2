import {
  computeMatchEquivalentHours,
  computeValleyResidualLoad,
  normalizeSurfaceType,
  type LoadFormatFilter,
  type LoadWindowMatchSummary,
} from './competitiveLoadData';
import { buildCalendarSlots, getLastName } from './loadDashboardData';

export interface DailyLoadScale {
  hasBo5Matches: boolean;
  isMixedFormats?: boolean;
  formatLabel: 'Bo5 · Grand Slam' | 'Bo3 · Circuito';
  displayBadgeLabel?: 'Mixto · Bo3 + Bo5' | 'Bo5 · Grand Slam' | 'Bo3 · Circuito';
  lowMax: number;
  midMax: number;
  highMax: number;
  yMax: number;
  labels: {
    critical: string;
    high: string;
    mid: string;
    low: string;
  };
  /** Percentage height of each horizontal band from top to bottom (sums to 100). */
  bandHeightsPct: {
    critical: number;
    high: number;
    mid: number;
    low: number;
  };
  /** Y percentage (0 = top, 100 = bottom) of the threshold dividers. */
  dividersYPct: {
    criticalHigh: number;
    highMid: number;
    midLow: number;
  };
}

export interface FormatTransitionMarker {
  id: string;
  fromFormat: 3 | 5;
  toFormat: 3 | 5;
  label: '→ BO5' | '→ BO3';
  xPct: number;
}

export interface WavePoint {
  day: number; // integer 1..windowDays, or fractional (e.g. 13.5) for adjacent-match rest troughs
  value: number; // equivalent hours scale 0..yMax
  xPct: number; // 0..100 inside plot area
  yPct: number; // 0..100 inside plot area (0 = top, 100 = bottom)
  type: 'match' | 'rest' | 'baseline';
}

export interface WaveSegment {
  id: string;
  direction: 'up' | 'down';
  color: '#F97316' | '#10B981';
  strokePath: string;
  areaPath: string;
}

export interface CrestAnnotation {
  match: LoadWindowMatchSummary;
  dayNumber: number;
  dayLabel: string;
  lastName: string;
  durationHours: number;
  /** ICC v2 equivalent hours P_i (duration + TB + game density) × F_sup. */
  effectiveHours: number;
  isHighWeight: boolean;
  isCriticalWeight?: boolean;
  hasTiebreak: boolean;
  isBo5?: boolean;
  pillText: string;
  xPct: number;
  yPct: number;
  /** Vertical anti-collision offset tier (0 = closest to node, 1+ = stepped upward). */
  collisionTier: number;
  /** Exact top-edge pixel Y (relative to plot height) for the bottom of the pill. */
  pillAnchorYPx: number;
  /** Distance from node top to pill anchor so elevated pills can show a subtle connector tick. */
  pillLiftPx: number;
  /** Horizontal anchor to prevent pills overflowing left/right card edges. */
  align: 'left' | 'center' | 'right';
}

export interface ValleyAnnotation {
  id: string;
  afterMatchId: string;
  beforeMatchId: string;
  restHours: number;
  residualLoadEq?: number;
  isLowRest: boolean;
  label: string;
  xPct: number;
  yPct: number;
  /** Stagger level when adjacent valleys are close together. */
  staggerTier: number;
}

export interface DayAxisItem {
  dayNumber: number;
  label: string;
  xPct: number;
  hasMatch: boolean;
  hasTiebreak: boolean;
  hasHighWeight: boolean;
  isRestDot: boolean;
  matchIds: string[];
  /** Controls whether the day label text is rendered visibly (all shown in 14D; smart spacing in 30D). */
  showLabel: boolean;
  /** Optional horizontal pixel nudge when two match-day pills sit on adjacent days (e.g. D29/D30). */
  axisNudgeXPx: number;
}

export interface DailyLoadWaveModel {
  windowDays: number;
  scale: DailyLoadScale;
  viewBoxWidth: number;
  viewBoxHeight: number;
  points: WavePoint[];
  segments: WaveSegment[];
  crests: CrestAnnotation[];
  valleys: ValleyAnnotation[];
  formatTransitions: FormatTransitionMarker[];
  axisDays: DayAxisItem[];
  dayByMatchId: Record<string, number>;
}

const VIEWBOX_WIDTH = 1000;
const VIEWBOX_HEIGHT = 310;
const PLOT_PAD_X_PCT = 4;

/** ICC v2 Section 3 calibrated equivalent-hour bands for Bo3 (ATP/WTA) and Bo5 (Grand Slam). */
export function detectDailyLoadScale(
  windowMatches: LoadWindowMatchSummary[],
  formatFilter: LoadFormatFilter = 'MIXTO'
): DailyLoadScale {
  const hasBo5InData = windowMatches.some((m) => m.bestOf === 5);
  const hasBo3InData = windowMatches.some((m) => m.bestOf !== 5);
  const isMixedFormats = formatFilter === 'MIXTO' && hasBo5InData && hasBo3InData;
  const hasBo5Matches =
    formatFilter === 'BO5' ? true : formatFilter === 'BO3' ? false : hasBo5InData;

  const displayBadgeLabel: DailyLoadScale['displayBadgeLabel'] = isMixedFormats
    ? 'Mixto · Bo3 + Bo5'
    : hasBo5Matches
    ? 'Bo5 · Grand Slam'
    : 'Bo3 · Circuito';

  if (hasBo5Matches) {
    const lowMax = 2.0;
    const midMax = 3.2;
    const highMax = 4.2;
    const yMax = 5.0;
    return {
      hasBo5Matches: true,
      isMixedFormats,
      formatLabel: 'Bo5 · Grand Slam',
      displayBadgeLabel,
      lowMax,
      midMax,
      highMax,
      yMax,
      labels: {
        critical: 'Peso Crítico (>4.2h)',
        high: 'Peso Alto (3.2–4.2h)',
        mid: 'Peso Medio (2.0–3.2h)',
        low: 'Liviano (<2.0h)',
      },
      bandHeightsPct: {
        critical: ((yMax - highMax) / yMax) * 100,
        high: ((highMax - midMax) / yMax) * 100,
        mid: ((midMax - lowMax) / yMax) * 100,
        low: (lowMax / yMax) * 100,
      },
      dividersYPct: {
        criticalHigh: ((yMax - highMax) / yMax) * 100,
        highMid: ((yMax - midMax) / yMax) * 100,
        midLow: ((yMax - lowMax) / yMax) * 100,
      },
    };
  }

  const lowMax = 1.3;
  const midMax = 2.2;
  const highMax = 2.8;
  const yMax = 3.4;
  return {
    hasBo5Matches: false,
    isMixedFormats: false,
    formatLabel: 'Bo3 · Circuito',
    displayBadgeLabel,
    lowMax,
    midMax,
    highMax,
    yMax,
    labels: {
      critical: 'Peso Crítico (>2.8h)',
      high: 'Peso Alto (2.2–2.8h)',
      mid: 'Peso Medio (1.3–2.2h)',
      low: 'Liviano (<1.3h)',
    },
    bandHeightsPct: {
      critical: ((yMax - highMax) / yMax) * 100,
      high: ((highMax - midMax) / yMax) * 100,
      mid: ((midMax - lowMax) / yMax) * 100,
      low: (lowMax / yMax) * 100,
    },
    dividersYPct: {
      criticalHigh: ((yMax - highMax) / yMax) * 100,
      highMid: ((yMax - midMax) / yMax) * 100,
      midLow: ((yMax - lowMax) / yMax) * 100,
    },
  };
}

/**
 * ICC v2 Equivalent Load Hours (P_i) capped to chart yMax.
 * Accepts either a full match summary (uses exact P_i with surface + density bonus) or minimal {durationMinutes, tiebreaksPlayed}.
 */
export function computeEffectiveHours(
  match: Pick<LoadWindowMatchSummary, 'durationMinutes' | 'tiebreaksPlayed'> &
    Partial<Pick<LoadWindowMatchSummary, 'equivalentHours' | 'gamesPlayed' | 'setsPlayed' | 'surface' | 'surfaceType' | 'bestOf'>>,
  yMax: number
): number {
  if (typeof match.equivalentHours === 'number' && Number.isFinite(match.equivalentHours)) {
    return Math.min(yMax, match.equivalentHours);
  }
  if (typeof match.gamesPlayed === 'number') {
    const eq = computeMatchEquivalentHours({
      dateISO: '',
      durationHours: match.durationMinutes / 60,
      games: match.gamesPlayed,
      sets: match.setsPlayed ?? 2,
      tiebreaks: match.tiebreaksPlayed,
      surface: match.surfaceType ?? normalizeSurfaceType(match.surface),
      isBo5: match.bestOf === 5,
    });
    return Math.min(yMax, eq);
  }
  const durationHours = match.durationMinutes / 60;
  return Math.min(yMax, durationHours + match.tiebreaksPlayed * 0.25);
}

/**
 * ICC v2 Section 3.1 valley load depth:
 * L_valle = max(0, L_prev - 0.045 * R) when prevPeakEqHours is provided.
 */
export function computeValleyDepth(restHours: number | null, prevPeakEqHours?: number): number {
  if (typeof prevPeakEqHours === 'number') {
    return computeValleyResidualLoad(prevPeakEqHours, restHours);
  }
  if (restHours === null) return 0.35;
  if (restHours < 36) return 1.1;
  if (restHours < 48) return 0.55;
  return 0.35;
}

export function formatCrestPillText(params: {
  dayNumber: number;
  lastName: string;
  gamesPlayed: number;
  tiebreaksPlayed: number;
  durationHours: number;
}): string {
  const hoursStr = params.durationHours.toFixed(1);
  if (params.tiebreaksPlayed > 0) {
    return `D${params.dayNumber} · ${params.lastName} · ${params.gamesPlayed}g · ${params.tiebreaksPlayed} TB · ${hoursStr}h`;
  }
  return `D${params.dayNumber} · ${params.lastName} · ${params.gamesPlayed}g · ${hoursStr}h`;
}

export function formatValleyRestLabel(restHours: number): string {
  return restHours >= 36 ? `${restHours}h descanso` : `${restHours}h poco descanso`;
}

function dayToXPct(day: number, windowDays: number): number {
  if (windowDays <= 1) return 50;
  const usable = 100 - PLOT_PAD_X_PCT * 2;
  return PLOT_PAD_X_PCT + ((day - 1) / (windowDays - 1)) * usable;
}

function valueToYPct(val: number, yMax: number): number {
  const clamped = Math.max(0, Math.min(yMax, val));
  return 100 - (clamped / yMax) * 100;
}

function toSvgX(xPct: number): number {
  return (xPct / 100) * VIEWBOX_WIDTH;
}

function toSvgY(yPct: number): number {
  return (yPct / 100) * VIEWBOX_HEIGHT;
}

function fmt(n: number): string {
  return n.toFixed(2);
}

/** Builds smooth, overshoot-clamped cubic Bezier segments between wave points. */
function buildWaveSegments(points: WavePoint[], yMax: number): WaveSegment[] {
  if (points.length < 2) return [];

  // Compute monotone-style slopes so the curve stays silky without dipping below 0.1 or above yMax
  const n = points.length;
  const xs = points.map((p) => toSvgX(p.xPct));
  const ys = points.map((p) => toSvgY(p.yPct));
  const minY = toSvgY(valueToYPct(yMax - 0.04, yMax));
  const maxY = toSvgY(valueToYPct(0.18, yMax));

  const secants: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = xs[i + 1] - xs[i];
    secants.push(dx === 0 ? 0 : (ys[i + 1] - ys[i]) / dx);
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = secants[0];
  tangents[n - 1] = secants[n - 2];

  for (let i = 1; i < n - 1; i++) {
    const s0 = secants[i - 1];
    const s1 = secants[i];
    if (s0 * s1 <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (s0 + s1) / 2;
    }
  }

  // Fritsch-Carlson clamping to prevent overshoot
  for (let i = 0; i < n - 1; i++) {
    const d = secants[i];
    if (Math.abs(d) < 1e-6) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / d;
      const b = tangents[i + 1] / d;
      const sq = a * a + b * b;
      if (sq > 9) {
        const tau = 3 / Math.sqrt(sq);
        tangents[i] = tau * a * d;
        tangents[i + 1] = tau * b * d;
      }
    }
  }

  const segments: WaveSegment[] = [];
  const baseLineY = VIEWBOX_HEIGHT;

  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const x0 = xs[i];
    const y0 = ys[i];
    const x1 = xs[i + 1];
    const y1 = ys[i + 1];
    const dx = x1 - x0;

    const cp1x = x0 + dx / 3;
    const cp1y = Math.max(minY, Math.min(maxY, y0 + (tangents[i] * dx) / 3));
    const cp2x = x1 - dx / 3;
    const cp2y = Math.max(minY, Math.min(maxY, y1 - (tangents[i + 1] * dx) / 3));

    const isAscending = p1.value > p0.value + 0.015;
    const direction: WaveSegment['direction'] = isAscending ? 'up' : 'down';
    const color: WaveSegment['color'] = isAscending ? '#F97316' : '#10B981';

    const strokePath = `M ${fmt(x0)} ${fmt(y0)} C ${fmt(cp1x)} ${fmt(cp1y)}, ${fmt(cp2x)} ${fmt(cp2y)}, ${fmt(x1)} ${fmt(y1)}`;
    const areaPath = `${strokePath} L ${fmt(x1)} ${fmt(baseLineY)} L ${fmt(x0)} ${fmt(baseLineY)} Z`;

    segments.push({
      id: `seg-${i}`,
      direction,
      color,
      strokePath,
      areaPath,
    });
  }

  return segments;
}

/** Builds the complete pure model for Card 03 (DailyLoadWaveCard). */
export function buildDailyLoadWaveModel(
  windowMatches: LoadWindowMatchSummary[],
  windowDays: 14 | 30,
  formatFilter: LoadFormatFilter = 'MIXTO'
): DailyLoadWaveModel {
  const scale = detectDailyLoadScale(windowMatches, formatFilter);
  const { slots, tiles, dayByMatchId } = buildCalendarSlots(windowMatches, windowDays);

  if (tiles.length === 0) {
    const axisDays: DayAxisItem[] = slots.map((slot) => ({
      dayNumber: slot.dayNumber,
      label: slot.label,
      xPct: dayToXPct(slot.dayNumber, windowDays),
      hasMatch: false,
      hasTiebreak: false,
      hasHighWeight: false,
      isRestDot: false,
      matchIds: [],
      showLabel:
        windowDays <= 14 ||
        slot.dayNumber === 1 ||
        slot.dayNumber === windowDays ||
        slot.dayNumber % 5 === 0,
      axisNudgeXPx: 0,
    }));

    return {
      windowDays,
      scale,
      viewBoxWidth: VIEWBOX_WIDTH,
      viewBoxHeight: VIEWBOX_HEIGHT,
      points: [],
      segments: [],
      crests: [],
      valleys: [],
      formatTransitions: [],
      axisDays,
      dayByMatchId,
    };
  }

  // Group tiles by dayNumber (chronological)
  const matchDayNumbers = slots.filter((s) => s.matches.length > 0).map((s) => s.dayNumber);
  const slotByDay = new Map(slots.map((s) => [s.dayNumber, s]));

  // Map day -> peak effectiveHours for the curve
  const peakValueByDay = new Map<number, number>();
  for (const d of matchDayNumbers) {
    const dayMatches = slotByDay.get(d)?.matches ?? [];
    const maxEff = dayMatches.reduce(
      (mx, t) => Math.max(mx, computeEffectiveHours(t.match, scale.yMax)),
      0
    );
    peakValueByDay.set(d, maxEff);
  }

  // Build day-by-day curve values with organic recovery bowls between consecutive match days
  const rawPoints: Array<{ day: number; value: number; type: WavePoint['type'] }> = [];
  const valleys: ValleyAnnotation[] = [];

  // Map each pair of consecutive match days to its valley info
  interface IntervalInfo {
    prevDay: number;
    nextDay: number;
    midDay: number;
    valleyValue: number;
    restHours: number | null;
    prevMatchId: string;
    nextMatchId: string;
  }

  const intervals: IntervalInfo[] = [];
  for (let i = 0; i < matchDayNumbers.length - 1; i++) {
    const prevDay = matchDayNumbers[i];
    const nextDay = matchDayNumbers[i + 1];
    const prevMatches = slotByDay.get(prevDay)?.matches ?? [];
    const nextMatches = slotByDay.get(nextDay)?.matches ?? [];
    const prevLast = prevMatches[prevMatches.length - 1].match;
    const nextFirst = nextMatches[0].match;
    const restHours = nextFirst.restHoursBefore;

    const prevPeak = peakValueByDay.get(prevDay) ?? 1.2;
    const nextPeak = peakValueByDay.get(nextDay) ?? 1.2;
    // ICC v2 Section 3.1: residual physiological load after R real off-court hours (0.045h eq./h recovered)
    let valleyValue = computeValleyDepth(restHours, prevPeak);
    // Keep valley visibly below the lower adjacent crest so every recovery interval shows a real trough
    const maxAllowedTrough = Math.max(0.25, Math.min(prevPeak, nextPeak) - 0.18);
    valleyValue = Math.min(valleyValue, maxAllowedTrough);

    intervals.push({
      prevDay,
      nextDay,
      midDay: (prevDay + nextDay) / 2,
      valleyValue,
      restHours,
      prevMatchId: prevLast.matchId,
      nextMatchId: nextFirst.matchId,
    });
  }

  const firstMatchDay = matchDayNumbers[0];
  const lastMatchDay = matchDayNumbers[matchDayNumbers.length - 1];

  // Build points from D1 to D{windowDays}
  for (let d = 1; d <= windowDays; d++) {
    const isMatchDay = peakValueByDay.has(d);
    if (isMatchDay) {
      rawPoints.push({
        day: d,
        value: peakValueByDay.get(d) ?? 1.0,
        type: 'match',
      });

      // If the very next day is also a match day, insert a synthetic trough at d + 0.5
      const adjacentInterval = intervals.find((iv) => iv.prevDay === d && iv.nextDay === d + 1);
      if (adjacentInterval) {
        rawPoints.push({
          day: adjacentInterval.midDay,
          value: adjacentInterval.valleyValue,
          type: 'rest',
        });
      }
      continue;
    }

    if (d < firstMatchDay) {
      // Quiet rest baseline before first match, gentle lead-in just before crest
      const dist = firstMatchDay - d;
      const value = dist === 1 ? 0.52 : 0.35;
      rawPoints.push({ day: d, value, type: 'baseline' });
      continue;
    }

    if (d > lastMatchDay) {
      // Smooth post-match recovery decay
      const dist = d - lastMatchDay;
      const lastPeak = peakValueByDay.get(lastMatchDay) ?? 1.2;
      const value =
        dist === 1
          ? Math.max(0.45, Math.min(lastPeak * 0.62, 1.35))
          : dist === 2
          ? Math.max(0.38, Math.min(lastPeak * 0.42, 0.85))
          : 0.35;
      rawPoints.push({ day: d, value, type: 'baseline' });
      continue;
    }

    // Free day strictly between two match days
    const iv = intervals.find((item) => d > item.prevDay && d < item.nextDay);
    if (!iv) {
      rawPoints.push({ day: d, value: 0.35, type: 'rest' });
      continue;
    }

    const span = iv.nextDay - iv.prevDay;
    const isMidpoint = Math.abs(d - iv.midDay) <= 0.51;
    // Normalized distance from midpoint (0 at trough, 1 at match day)
    const normDist = Math.abs(d - iv.midDay) / (span / 2);
    const prevPeak = peakValueByDay.get(iv.prevDay) ?? 1.2;
    const nextPeak = peakValueByDay.get(iv.nextDay) ?? 1.2;
    const neighborPeak = d < iv.midDay ? prevPeak : nextPeak;
    const bowlValue = iv.valleyValue + (neighborPeak - iv.valleyValue) * Math.pow(normDist, 2.2) * 0.55;

    rawPoints.push({
      day: d,
      value: Math.max(0.28, Math.min(neighborPeak - 0.12, bowlValue)),
      type: isMidpoint ? 'rest' : 'baseline',
    });
  }

  const points: WavePoint[] = rawPoints.map((pt) => ({
    ...pt,
    xPct: dayToXPct(pt.day, windowDays),
    yPct: valueToYPct(pt.value, scale.yMax),
  }));

  const segments = buildWaveSegments(points, scale.yMax);

  // Build valley annotations from intervals
  let prevValleyXPct = -100;
  let prevValleyStagger = 0;
  for (const iv of intervals) {
    if (iv.restHours === null) continue;
    const xPctRaw = dayToXPct(iv.midDay, windowDays);
    // Clamp horizontally so pill stays nicely inside card borders
    const xPct = Math.max(10, Math.min(89, xPctRaw));
    const yPct = valueToYPct(iv.valleyValue, scale.yMax);

    let staggerTier = 0;
    if (xPct - prevValleyXPct < 24) {
      staggerTier = prevValleyStagger === 0 ? 1 : 0;
    }
    prevValleyXPct = xPct;
    prevValleyStagger = staggerTier;

    valleys.push({
      id: `valley-${iv.prevMatchId}-${iv.nextMatchId}`,
      afterMatchId: iv.prevMatchId,
      beforeMatchId: iv.nextMatchId,
      restHours: iv.restHours,
      residualLoadEq: Math.round(iv.valleyValue * 100) / 100,
      isLowRest: iv.restHours < 36,
      label: formatValleyRestLabel(iv.restHours),
      xPct,
      yPct,
      staggerTier,
    });
  }

  // Build crest annotations with smart horizontal edge alignment + anti-collision tiering
  const crestsRaw: CrestAnnotation[] = [];
  for (const slot of slots) {
    if (slot.matches.length === 0) continue;
    const baseXPct = dayToXPct(slot.dayNumber, windowDays);
    const count = slot.matches.length;

    slot.matches.forEach((tile, idx) => {
      const m = tile.match;
      const durationHours = m.durationMinutes / 60;
      const effectiveHours = computeEffectiveHours(m, scale.yMax);
      const isHighWeight = effectiveHours > scale.midMax;
      const isCriticalWeight = effectiveHours > scale.highMax;
      const hasTiebreak = m.tiebreaksPlayed > 0;
      const lastName = getLastName(m.opponentName);
      // Slight horizontal offset if multiple matches occurred on the exact same day
      const daySpread = count > 1 ? (idx - (count - 1) / 2) * 1.4 : 0;
      const xPct = Math.max(PLOT_PAD_X_PCT, Math.min(100 - PLOT_PAD_X_PCT, baseXPct + daySpread));
      const yPct = valueToYPct(effectiveHours, scale.yMax);

      const align: CrestAnnotation['align'] =
        xPct < 19 ? 'left' : xPct > 78 ? 'right' : 'center';

      const isBo5 = m.bestOf === 5;
      crestsRaw.push({
        match: m,
        dayNumber: slot.dayNumber,
        dayLabel: tile.dayLabel,
        lastName,
        durationHours,
        effectiveHours,
        isHighWeight,
        isCriticalWeight,
        hasTiebreak,
        isBo5,
        pillText: formatCrestPillText({
          dayNumber: slot.dayNumber,
          lastName,
          gamesPlayed: m.gamesPlayed,
          tiebreaksPlayed: m.tiebreaksPlayed,
          durationHours,
        }),
        xPct,
        yPct,
        collisionTier: 0,
        pillAnchorYPx: Math.round((yPct / 100) * VIEWBOX_HEIGHT - 16),
        pillLiftPx: 16,
        align,
      });
    });
  }

  // True Y-aware pixel anti-collision pass with node exclusion zones:
  // No crest pill may overlap another pill OR cover any match crest node!
  const PILL_ROW_HEIGHT_PX = 28;
  const PILL_HEIGHT_PX = 22;
  const approxPlotWidthPx = 600; // Conservative plot width inside the spacious 7/12 dashboard card at 1440px
  const estimatePillBox = (c: CrestAnnotation) => {
    const w = Math.max(104, c.pillText.length * 6.0 + 22);
    const anchorX = (c.xPct / 100) * approxPlotWidthPx;
    if (c.align === 'left') return { left: anchorX - 8, right: anchorX - 8 + w };
    if (c.align === 'right') return { left: anchorX + 8 - w, right: anchorX + 8 };
    return { left: anchorX - w / 2, right: anchorX + w / 2 };
  };

  // Protected hitboxes around every crest node (so D14 pill never intercepts hover/click on D13 node!)
  const nodeZones = crestsRaw.map((c) => {
    const cx = (c.xPct / 100) * approxPlotWidthPx;
    const cy = (c.yPct / 100) * VIEWBOX_HEIGHT;
    return {
      matchId: c.match.matchId,
      left: cx - 18,
      right: cx + 18,
      top: cy - 18,
      bottom: cy + 18,
    };
  });

  // Place crests in reverse chronological order so the most recent match stays close to its node
  // and older adjacent matches stack cleanly above without touching pills or nodes.
  const placed: Array<{ left: number; right: number; anchorY: number }> = [];
  for (let i = crestsRaw.length - 1; i >= 0; i--) {
    const curr = crestsRaw[i];
    const box = estimatePillBox(curr);
    const nodeY = (curr.yPct / 100) * VIEWBOX_HEIGHT;
    let anchorY = Math.round(nodeY - 18);
    let tier = 0;

    let guard = 0;
    while (guard < 8) {
      const pillTop = anchorY - PILL_HEIGHT_PX;
      const pillBottom = anchorY;

      const hitsPill = placed.some((p) => {
        const horizOverlap = box.left < p.right + 8 && box.right > p.left - 8;
        const vertOverlap = Math.abs(anchorY - p.anchorY) < PILL_ROW_HEIGHT_PX;
        return horizOverlap && vertOverlap;
      });

      const hitsOtherNode = nodeZones.some((nz) => {
        if (nz.matchId === curr.match.matchId) return false;
        const horizOverlap = box.left < nz.right && box.right > nz.left;
        const vertOverlap = pillTop < nz.bottom && pillBottom > nz.top;
        return horizOverlap && vertOverlap;
      });

      if (!hitsPill && !hitsOtherNode) break;
      anchorY -= PILL_ROW_HEIGHT_PX;
      tier++;
      guard++;
    }

    curr.collisionTier = tier;
    curr.pillAnchorYPx = anchorY;
    curr.pillLiftPx = Math.max(18, Math.round(nodeY - anchorY));
    placed.push({ left: box.left, right: box.right, anchorY });
  }

  // Build X axis days metadata
  const axisDays: DayAxisItem[] = slots.map((slot) => {
    const hasMatch = slot.matches.length > 0;
    const hasTiebreak = slot.matches.some((t) => t.match.tiebreaksPlayed > 0);
    const hasHighWeight = slot.matches.some(
      (t) => computeEffectiveHours(t.match, scale.yMax) > scale.midMax
    );
    const isRestDot =
      !hasMatch && slot.dayNumber >= firstMatchDay && slot.dayNumber <= lastMatchDay;

    // In 14D show every day label; in 30D show match days + anchor/periodic ticks so labels never collide
    let showLabel = true;
    if (windowDays > 14) {
      const isAnchor =
        slot.dayNumber === 1 || slot.dayNumber === windowDays || slot.dayNumber % 5 === 0;
      showLabel = hasMatch || isAnchor;
    }

    return {
      dayNumber: slot.dayNumber,
      label: slot.label,
      xPct: dayToXPct(slot.dayNumber, windowDays),
      hasMatch,
      hasTiebreak,
      hasHighWeight,
      isRestDot,
      matchIds: slot.matches.map((t) => t.match.matchId),
      showLabel,
      axisNudgeXPx: 0,
    };
  });

  // Prevent adjacent X-axis labels/pills from colliding (especially D29/D30 in 30D)
  if (windowDays > 14) {
    const matchDaySet = new Set(matchDayNumbers);
    for (const item of axisDays) {
      if (!item.hasMatch && item.showLabel) {
        if (matchDaySet.has(item.dayNumber - 1) || matchDaySet.has(item.dayNumber + 1)) {
          item.showLabel = false;
        }
      }
    }
    const matchAxisItems = axisDays.filter((item) => item.hasMatch);
    for (let i = 0; i < matchAxisItems.length - 1; i++) {
      const a = matchAxisItems[i];
      const b = matchAxisItems[i + 1];
      const gapPx = ((b.xPct - a.xPct) / 100) * approxPlotWidthPx;
      const neededPx = a.hasTiebreak || b.hasTiebreak ? 46 : 38;
      if (gapPx < neededPx) {
        const push = Math.ceil((neededPx - gapPx) / 2);
        a.axisNudgeXPx -= push;
        b.axisNudgeXPx += push;
      }
    }
  }

  // Detect BO3 ↔ BO5 transitions across chronological matches (highlighted in Mixto mode)
  const formatTransitions: FormatTransitionMarker[] = [];
  if (formatFilter === 'MIXTO') {
    const chronoCrests = crestsRaw.slice().sort((a, b) => a.match.timestamp - b.match.timestamp);
    for (let i = 1; i < chronoCrests.length; i++) {
      const prev = chronoCrests[i - 1];
      const curr = chronoCrests[i];
      const fromFormat: 3 | 5 = prev.match.bestOf === 5 ? 5 : 3;
      const toFormat: 3 | 5 = curr.match.bestOf === 5 ? 5 : 3;
      if (fromFormat !== toFormat) {
        const midXPct = Math.max(8, Math.min(92, (prev.xPct + curr.xPct) / 2));
        formatTransitions.push({
          id: `fmt-${prev.match.matchId}-${curr.match.matchId}`,
          fromFormat,
          toFormat,
          label: toFormat === 5 ? '→ BO5' : '→ BO3',
          xPct: midXPct,
        });
      }
    }
  }

  return {
    windowDays,
    scale,
    viewBoxWidth: VIEWBOX_WIDTH,
    viewBoxHeight: VIEWBOX_HEIGHT,
    points,
    segments,
    crests: crestsRaw,
    valleys,
    formatTransitions,
    axisDays,
    dayByMatchId,
  };
}
