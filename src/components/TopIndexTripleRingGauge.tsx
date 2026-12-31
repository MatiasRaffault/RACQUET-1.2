import React, { useEffect, useId, useRef, useState } from 'react';
import type { FilterState, MetricDefinition } from '../types/rapid';
import type { AccordionBarPoint } from '../engine/topIndexAccordionAnalytics';
import { getPeriodShortTag } from './topIndexTheme';

export interface TripleRingValuePoint {
  value: number;
  min?: number;
  max?: number;
  hasData?: boolean;
}

export interface TripleRingStats {
  avg: number;
  ceiling: number;
  floor: number;
  scaleMin: number;
  scaleMax: number;
  hasData: boolean;
}

export interface GuideDot {
  cx: number;
  cy: number;
  angleDeg: number;
}

export interface TopIndexTripleRingGaugeProps {
  bars: Array<AccordionBarPoint | TripleRingValuePoint>;
  avg: number;
  metricDef: MetricDefinition;
  period: FilterState['period'];
  size?: number;
  /** Changing this key triggers a smooth arc fill animation from 0 to target. */
  animationKey?: string;
  testId?: string;
}

// Exact blueprint geometry (nuevo_eje_cf5f73aa.webp) normalized to 280x280
export const TRIPLE_RING_VIEWBOX = 280;
export const TRIPLE_RING_CX = 140;
export const TRIPLE_RING_CY = 140;
export const TRIPLE_RING_START_DEG = 135; // Bottom-left
export const TRIPLE_RING_SWEEP_DEG = 270; // Ends at 405° (bottom-right), 90° open base
export const TRIPLE_RING_END_DEG = TRIPLE_RING_START_DEG + TRIPLE_RING_SWEEP_DEG;

export const TRIPLE_RING_PERIMETER_R = 126;
export const TRIPLE_RING_GUIDE_DOT_COUNT = 11;
export const TRIPLE_RING_GUIDE_DOT_R = 1.75;

export const TRIPLE_RING_OUTER_CEIL_R = 111; // Exterior: TECHO (#F59E0B)
export const TRIPLE_RING_MID_AVG_R = 96; // Medio: PROMEDIO (#00F5B8)
export const TRIPLE_RING_INNER_FLOOR_R = 81; // Interior: PISO (#38BDF8)
export const TRIPLE_RING_STROKE_WIDTH = 8;

export const TRIPLE_RING_COLOR_AVG = '#00F5B8';
export const TRIPLE_RING_COLOR_CEIL = '#F59E0B';
export const TRIPLE_RING_COLOR_FLOOR = '#38BDF8';
export const TRIPLE_RING_TRACK_COLOR = '#1E293B';

const FILL_ANIMATION_MS = 620;

export function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number
): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

export function describeArcPath(
  cx: number,
  cy: number,
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const clampedSweep = Math.max(0.01, Math.min(359.99, endAngleDeg - startAngleDeg));
  const safeEnd = startAngleDeg + clampedSweep;
  const start = polarToCartesian(cx, cy, radius, startAngleDeg);
  const end = polarToCartesian(cx, cy, radius, safeEnd);
  const largeArcFlag = clampedSweep > 180 ? 1 : 0;
  return `M ${start.x.toFixed(3)} ${start.y.toFixed(3)} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`;
}

export function getSpeedometerGuideDots(
  count = TRIPLE_RING_GUIDE_DOT_COUNT,
  radius = TRIPLE_RING_PERIMETER_R
): GuideDot[] {
  const safeCount = Math.max(2, count);
  const dots: GuideDot[] = [];
  for (let i = 0; i < safeCount; i++) {
    const angleDeg = TRIPLE_RING_START_DEG + (i / (safeCount - 1)) * TRIPLE_RING_SWEEP_DEG;
    const pt = polarToCartesian(TRIPLE_RING_CX, TRIPLE_RING_CY, radius, angleDeg);
    dots.push({ cx: pt.x, cy: pt.y, angleDeg });
  }
  return dots;
}

function getNiceUpperBound(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 10;
  if (value <= 1) return 1;
  if (value <= 2) return 2;
  if (value <= 5) return 5;
  if (value <= 10) return 10;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;
  const niceSteps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  for (const step of niceSteps) {
    if (normalized <= step) {
      return Math.ceil(step * magnitude);
    }
  }
  return 10 * magnitude;
}

export function computeTripleRingScale(
  floor: number,
  ceiling: number,
  format: MetricDefinition['format']
): { scaleMin: number; scaleMax: number } {
  if (format === 'pct' || format === 'pct1') {
    return { scaleMin: 0, scaleMax: 100 };
  }
  const safeFloor = Number.isFinite(floor) ? floor : 0;
  const safeCeiling = Number.isFinite(ceiling) ? ceiling : 10;
  const scaleMin = safeFloor < 0 ? Math.floor(safeFloor) : 0;
  const targetMax = safeCeiling <= scaleMin ? scaleMin + 1 : safeCeiling * 1.08;
  let scaleMax = getNiceUpperBound(targetMax);
  if (safeCeiling <= 20 && safeCeiling > 15) scaleMax = 20;
  if (scaleMax <= safeCeiling) {
    scaleMax = getNiceUpperBound(safeCeiling * 1.25);
  }
  return { scaleMin, scaleMax };
}

export function computeTripleRingStats(
  bars: Array<AccordionBarPoint | TripleRingValuePoint>,
  avg: number,
  format: MetricDefinition['format']
): TripleRingStats {
  const validBars = bars.filter(
    (b) => b.hasData !== false && Number.isFinite(b.value)
  );
  if (validBars.length === 0) {
    const safeAvg = Number.isFinite(avg) ? avg : 0;
    const { scaleMin, scaleMax } = computeTripleRingScale(safeAvg, safeAvg, format);
    return {
      avg: safeAvg,
      ceiling: safeAvg,
      floor: safeAvg,
      scaleMin,
      scaleMax,
      hasData: false,
    };
  }

  let floor = Infinity;
  let ceiling = -Infinity;
  for (const bar of validBars) {
    const lo =
      bar.min !== undefined && Number.isFinite(bar.min) ? bar.min : bar.value;
    const hi =
      bar.max !== undefined && Number.isFinite(bar.max) ? bar.max : bar.value;
    if (lo < floor) floor = lo;
    if (hi > ceiling) ceiling = hi;
  }

  const safeAvg = Number.isFinite(avg)
    ? avg
    : validBars.reduce((acc, b) => acc + b.value, 0) / validBars.length;
  const { scaleMin, scaleMax } = computeTripleRingScale(floor, ceiling, format);

  return {
    avg: safeAvg,
    ceiling,
    floor,
    scaleMin,
    scaleMax,
    hasData: true,
  };
}

export function formatDecimalComma(val: number, decimals = 1): string {
  if (!Number.isFinite(val)) return '—';
  return val.toFixed(decimals).replace('.', ',');
}

function getValueRatio(value: number, min: number, max: number): number {
  const span = Math.max(0.0001, max - min);
  return Math.max(0.012, Math.min(1, (value - min) / span));
}

function formatPrimaryValue(val: number, def: MetricDefinition): string {
  if (!Number.isFinite(val)) return '—';
  if (def.format === 'num2' || def.format === 'mult2') {
    return formatDecimalComma(val, 2);
  }
  return formatDecimalComma(val, 1);
}

function formatExtremeValue(val: number, def: MetricDefinition): string {
  if (!Number.isFinite(val)) return '—';
  if (def.format === 'pct' || def.format === 'pct1') return `${Math.round(val)}%`;
  if (def.format === 'int') return `${Math.round(val)}`;
  if (def.format === 'num2' || def.format === 'mult2') {
    return formatDecimalComma(val, 2);
  }
  if (def.format === 'hours') return formatDecimalComma(val, 1);
  return Number.isInteger(val) || Math.abs(val - Math.round(val)) < 0.05
    ? `${Math.round(val)}`
    : formatDecimalComma(val, 1);
}

/**
 * Exact 1:1 blueprint imitation of nuevo_eje_cf5f73aa.webp (Rueda 04 × Centro 05),
 * frameless directly over the dark panel with generous clearance between the inner
 * cyan ring's glowing dot and the TECHO label.
 */
export const TopIndexTripleRingGauge: React.FC<TopIndexTripleRingGaugeProps> = ({
  bars,
  avg,
  metricDef,
  period,
  size = 212,
  animationKey,
  testId = 'top-index-triple-ring-gauge',
}) => {
  const uid = useId().replace(/:/g, '');
  const glowAvgId = `tr-glow-avg-${uid}`;
  const glowCeilId = `tr-glow-ceil-${uid}`;
  const glowFloorId = `tr-glow-floor-${uid}`;

  const effectiveAnimKey = animationKey ?? `${metricDef.key}|${period}`;
  const [progress, setProgress] = useState<number>(1);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setProgress(1);
      return;
    }

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const startTime = performance.now();
    setProgress(0.02);

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / FILL_ANIMATION_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      setProgress(Math.max(0.02, eased));
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [effectiveAnimKey]);

  const stats = computeTripleRingStats(bars, avg, metricDef.format);
  const targetCeilRatio = getValueRatio(stats.ceiling, stats.scaleMin, stats.scaleMax);
  const targetAvgRatio = getValueRatio(stats.avg, stats.scaleMin, stats.scaleMax);
  const targetFloorRatio = getValueRatio(stats.floor, stats.scaleMin, stats.scaleMax);

  const ceilRatio = targetCeilRatio * progress;
  const avgRatio = targetAvgRatio * progress;
  const floorRatio = targetFloorRatio * progress;

  const ceilEndAngle = TRIPLE_RING_START_DEG + TRIPLE_RING_SWEEP_DEG * ceilRatio;
  const avgEndAngle = TRIPLE_RING_START_DEG + TRIPLE_RING_SWEEP_DEG * avgRatio;
  const floorEndAngle = TRIPLE_RING_START_DEG + TRIPLE_RING_SWEEP_DEG * floorRatio;

  const perimeterPath = describeArcPath(
    TRIPLE_RING_CX,
    TRIPLE_RING_CY,
    TRIPLE_RING_PERIMETER_R,
    TRIPLE_RING_START_DEG,
    TRIPLE_RING_END_DEG
  );

  // Exterior: TECHO (#F59E0B), Medio: PROMEDIO (#00F5B8), Interior: PISO (#38BDF8)
  const ceilTrackPath = describeArcPath(
    TRIPLE_RING_CX,
    TRIPLE_RING_CY,
    TRIPLE_RING_OUTER_CEIL_R,
    TRIPLE_RING_START_DEG,
    TRIPLE_RING_END_DEG
  );
  const avgTrackPath = describeArcPath(
    TRIPLE_RING_CX,
    TRIPLE_RING_CY,
    TRIPLE_RING_MID_AVG_R,
    TRIPLE_RING_START_DEG,
    TRIPLE_RING_END_DEG
  );
  const floorTrackPath = describeArcPath(
    TRIPLE_RING_CX,
    TRIPLE_RING_CY,
    TRIPLE_RING_INNER_FLOOR_R,
    TRIPLE_RING_START_DEG,
    TRIPLE_RING_END_DEG
  );

  const ceilValuePath = describeArcPath(
    TRIPLE_RING_CX,
    TRIPLE_RING_CY,
    TRIPLE_RING_OUTER_CEIL_R,
    TRIPLE_RING_START_DEG,
    ceilEndAngle
  );
  const avgValuePath = describeArcPath(
    TRIPLE_RING_CX,
    TRIPLE_RING_CY,
    TRIPLE_RING_MID_AVG_R,
    TRIPLE_RING_START_DEG,
    avgEndAngle
  );
  const floorValuePath = describeArcPath(
    TRIPLE_RING_CX,
    TRIPLE_RING_CY,
    TRIPLE_RING_INNER_FLOOR_R,
    TRIPLE_RING_START_DEG,
    floorEndAngle
  );

  const ceilTip = polarToCartesian(
    TRIPLE_RING_CX,
    TRIPLE_RING_CY,
    TRIPLE_RING_OUTER_CEIL_R,
    ceilEndAngle
  );
  const avgTip = polarToCartesian(
    TRIPLE_RING_CX,
    TRIPLE_RING_CY,
    TRIPLE_RING_MID_AVG_R,
    avgEndAngle
  );
  const floorTip = polarToCartesian(
    TRIPLE_RING_CX,
    TRIPLE_RING_CY,
    TRIPLE_RING_INNER_FLOOR_R,
    floorEndAngle
  );

  const guideDots = getSpeedometerGuideDots();
  const minLabelPos = polarToCartesian(
    TRIPLE_RING_CX,
    TRIPLE_RING_CY,
    TRIPLE_RING_PERIMETER_R + 12,
    TRIPLE_RING_START_DEG
  );
  const maxLabelPos = polarToCartesian(
    TRIPLE_RING_CX,
    TRIPLE_RING_CY,
    TRIPLE_RING_PERIMETER_R + 12,
    TRIPLE_RING_END_DEG
  );

  const periodTag = getPeriodShortTag(period);
  const isPct = metricDef.format === 'pct' || metricDef.format === 'pct1';
  const primaryText = formatPrimaryValue(stats.avg, metricDef);
  const primaryFontSize =
    primaryText.length >= 6 ? 30 : primaryText.length >= 5 ? 34 : 40;
  const pillW = Math.max(48, periodTag.length * 9 + 24);

  const ariaSummary = `Promedio ${primaryText}${isPct ? '%' : ''}, techo ${formatExtremeValue(
    stats.ceiling,
    metricDef
  )}, piso ${formatExtremeValue(stats.floor, metricDef)}`;

  return (
    <div
      className="flex items-center justify-center select-none shrink-0"
      style={{ width: size, height: size }}
      data-testid={testId}
    >
      <svg
        viewBox={`0 0 ${TRIPLE_RING_VIEWBOX} ${TRIPLE_RING_VIEWBOX}`}
        width={size}
        height={size}
        className="block overflow-visible"
        role="img"
        aria-label={ariaSummary}
      >
        <defs>
          <filter id={glowAvgId} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="0" stdDeviation="3.2" floodColor={TRIPLE_RING_COLOR_AVG} floodOpacity="0.45" />
          </filter>
          <filter id={glowCeilId} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor={TRIPLE_RING_COLOR_CEIL} floodOpacity="0.4" />
          </filter>
          <filter id={glowFloorId} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor={TRIPLE_RING_COLOR_FLOOR} floodOpacity="0.42" />
          </filter>
        </defs>

        {/* Subtle perimeter track (r=126) */}
        <path
          d={perimeterPath}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* 11 equidistant guide dots */}
        {guideDots.map((dot, idx) => (
          <circle
            key={`dot-${idx}`}
            cx={dot.cx}
            cy={dot.cy}
            r={TRIPLE_RING_GUIDE_DOT_R}
            fill="#CBD5E1"
            fillOpacity={idx === 5 ? 0.92 : 0.65}
            data-guide-dot={idx}
          />
        ))}

        {/* 3 continuous concentric background tracks */}
        <path
          d={avgTrackPath}
          fill="none"
          stroke={TRIPLE_RING_TRACK_COLOR}
          strokeOpacity="0.42"
          strokeWidth={TRIPLE_RING_STROKE_WIDTH}
          strokeLinecap="round"
        />
        <path
          d={ceilTrackPath}
          fill="none"
          stroke={TRIPLE_RING_TRACK_COLOR}
          strokeOpacity="0.42"
          strokeWidth={TRIPLE_RING_STROKE_WIDTH}
          strokeLinecap="round"
        />
        <path
          d={floorTrackPath}
          fill="none"
          stroke={TRIPLE_RING_TRACK_COLOR}
          strokeOpacity="0.42"
          strokeWidth={TRIPLE_RING_STROKE_WIDTH}
          strokeLinecap="round"
        />

        {/* 3 continuous active arcs */}
        {stats.hasData && (
          <>
            <path
              d={avgValuePath}
              fill="none"
              stroke={TRIPLE_RING_COLOR_AVG}
              strokeWidth={TRIPLE_RING_STROKE_WIDTH}
              strokeLinecap="round"
              filter={`url(#${glowAvgId})`}
              data-ring="promedio"
            />
            <path
              d={ceilValuePath}
              fill="none"
              stroke={TRIPLE_RING_COLOR_CEIL}
              strokeWidth={TRIPLE_RING_STROKE_WIDTH}
              strokeLinecap="round"
              filter={`url(#${glowCeilId})`}
              data-ring="techo"
            />
            <path
              d={floorValuePath}
              fill="none"
              stroke={TRIPLE_RING_COLOR_FLOOR}
              strokeWidth={TRIPLE_RING_STROKE_WIDTH}
              strokeLinecap="round"
              filter={`url(#${glowFloorId})`}
              data-ring="piso"
            />

            {/* Luminous tip endpoint dots matching blueprint glow */}
            <circle cx={avgTip.x} cy={avgTip.y} r="7.5" fill={TRIPLE_RING_COLOR_AVG} fillOpacity="0.28" />
            <circle
              cx={avgTip.x}
              cy={avgTip.y}
              r="3.8"
              fill="#FFFFFF"
              stroke={TRIPLE_RING_COLOR_AVG}
              strokeWidth="1.8"
              data-tip="promedio"
            />

            <circle cx={ceilTip.x} cy={ceilTip.y} r="7.5" fill={TRIPLE_RING_COLOR_CEIL} fillOpacity="0.28" />
            <circle
              cx={ceilTip.x}
              cy={ceilTip.y}
              r="3.8"
              fill="#FFFFFF"
              stroke={TRIPLE_RING_COLOR_CEIL}
              strokeWidth="1.8"
              data-tip="techo"
            />

            <circle cx={floorTip.x} cy={floorTip.y} r="7.5" fill={TRIPLE_RING_COLOR_FLOOR} fillOpacity="0.28" />
            <circle
              cx={floorTip.x}
              cy={floorTip.y}
              r="3.8"
              fill="#FFFFFF"
              stroke={TRIPLE_RING_COLOR_FLOOR}
              strokeWidth="1.8"
              data-tip="piso"
            />
          </>
        )}

        {/* Exact Blueprint Vertical Center Stack (pure SVG for zero collision at every scale) */}
        {/* TECHO sits safely below the inner blue ring & glowing dot (y=59..68 -> label at y=98) */}
        <text
          x={TRIPLE_RING_CX}
          y="98"
          textAnchor="middle"
          fill="#FBBF24"
          fontSize="11.5"
          fontWeight="800"
          letterSpacing="1.6"
        >
          TECHO
        </text>
        <text
          x={TRIPLE_RING_CX}
          y="119"
          textAnchor="middle"
          fill="#F59E0B"
          fontSize="22"
          fontWeight="800"
          className="tabular-nums"
        >
          {stats.hasData ? formatExtremeValue(stats.ceiling, metricDef) : '—'}
        </text>

        {/* PROMEDIO hero stack right across widest center diameter */}
        <text
          x={TRIPLE_RING_CX}
          y="156"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize={primaryFontSize}
          fontWeight="800"
          letterSpacing="-1"
          className="tabular-nums"
        >
          {primaryText}
          {isPct && (
            <tspan fontSize="18" fontWeight="700" fill="#CBD5E1" dx="2">
              %
            </tspan>
          )}
        </text>
        <text
          x={TRIPLE_RING_CX}
          y="174"
          textAnchor="middle"
          fill="#00F5B8"
          fontSize="11.5"
          fontWeight="800"
          letterSpacing="1.4"
        >
          PROMEDIO
        </text>

        {/* PISO cleanly inside the wide 90° bottom opening */}
        <text
          x={TRIPLE_RING_CX}
          y="198"
          textAnchor="middle"
          fill="#38BDF8"
          fontSize="22"
          fontWeight="800"
          className="tabular-nums"
        >
          {stats.hasData ? formatExtremeValue(stats.floor, metricDef) : '—'}
        </text>
        <text
          x={TRIPLE_RING_CX}
          y="213"
          textAnchor="middle"
          fill="#7DD3FC"
          fontSize="11.5"
          fontWeight="800"
          letterSpacing="1.6"
        >
          PISO
        </text>

        {/* Period pill capsule nestled inside the bottom opening */}
        <g transform={`translate(${TRIPLE_RING_CX}, 240)`}>
          <rect
            x={-pillW / 2}
            y="-12.5"
            width={pillW}
            height="25"
            rx="12.5"
            fill="#151F32"
            stroke="#26354F"
            strokeWidth="1.25"
          />
          <text
            x="0"
            y="4.5"
            textAnchor="middle"
            fill="#F1F5F9"
            fontSize="12.5"
            fontWeight="700"
            letterSpacing="0.4"
          >
            {periodTag}
          </text>
        </g>

        {/* Extremity scale labels ("0" and dynamic max) aligned to blueprint bottom corners */}
        <text
          x={minLabelPos.x - 4}
          y="244"
          textAnchor="middle"
          fill="#94A3B8"
          fontSize="13.5"
          fontWeight="700"
          className="tabular-nums"
        >
          {stats.scaleMin}
        </text>
        <text
          x={maxLabelPos.x + 4}
          y="244"
          textAnchor="middle"
          fill="#94A3B8"
          fontSize="13.5"
          fontWeight="700"
          className="tabular-nums"
        >
          {stats.scaleMax}
        </text>
      </svg>
    </div>
  );
};
