import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import type { MetricDefinition } from '../../types/rapid';
import type {
  PlayerChartPoint,
  ProjectionSummary,
  UntrackedExhibitionSlot,
} from '../../engine/playersModuleEngine';
import { formatRankingMetricValue } from '../../engine/metricsCatalog';
import {
  buildClosedAreaPath,
  buildMonotoneCubicPath,
  buildProjectionArcPath,
  computeExhZones,
  computeNodeLabelPlacement,
  computeTrailingMovingAverage,
  splitSplineSegments,
  type SplinePoint,
} from './telemetrySplineMath';

interface TelemetrySplineChartProps {
  chartAreaRef: React.RefObject<HTMLDivElement | null>;
  metricDef: MetricDefinition;
  points: PlayerChartPoint[];
  untrackedExhibitions: UntrackedExhibitionSlot[];
  projection: ProjectionSummary;
  lineValue: number;
  lineFormatted: string;
  projFormatted: string;
  yMin: number;
  yMax: number;
  ySpan: number;
  yTicks: number[];
  linePercentFromBottom: number;
  draggingChart: boolean;
  hoveredIdx: number | null;
  hoveredGhostId: string | null;
  compactName: (raw: string) => string;
  isUnderMode?: boolean;
  onChartPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onChartPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onChartPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void;
  onHoverPoint: (idx: number | null) => void;
  onHoverGhost: (matchId: string | null) => void;
}

const DEFAULT_PLOT_WIDTH = 720;
const DEFAULT_PLOT_HEIGHT = 178;

function formatPointValue(value: number, metricDef: MetricDefinition): string {
  if (metricDef.format === 'pct' || metricDef.isBinary) {
    return String(Math.round(value));
  }
  return value % 1 === 0 ? String(value) : value.toFixed(1);
}

export const TelemetrySplineChart: React.FC<TelemetrySplineChartProps> = ({
  chartAreaRef,
  metricDef,
  points,
  untrackedExhibitions,
  projection,
  lineValue,
  lineFormatted,
  projFormatted,
  yMin,
  yMax,
  ySpan,
  yTicks,
  linePercentFromBottom,
  draggingChart,
  hoveredIdx,
  hoveredGhostId,
  compactName,
  isUnderMode = false,
  onChartPointerDown,
  onChartPointerMove,
  onChartPointerUp,
  onHoverPoint,
  onHoverGhost,
}) => {
  const uid = useId().replace(/:/g, '');
  const clipOverId = `telemetry-clip-over-${uid}`;
  const clipUnderId = `telemetry-clip-under-${uid}`;
  const gradOverId = `telemetry-grad-over-${uid}`;
  const gradUnderId = `telemetry-grad-under-${uid}`;
  const glowOverId = `telemetry-glow-over-${uid}`;
  const glowUnderId = `telemetry-glow-under-${uid}`;
  const glowMaId = `telemetry-glow-ma-${uid}`;
  const glowProyId = `telemetry-glow-proy-${uid}`;

  const svgWrapRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ width: number; height: number }>({
    width: DEFAULT_PLOT_WIDTH,
    height: DEFAULT_PLOT_HEIGHT,
  });

  useEffect(() => {
    const el = svgWrapRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setBoxSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const plotW = Math.max(120, boxSize.width);
  const plotH = Math.max(100, boxSize.height);

  const totalSlots = points.length + untrackedExhibitions.length + 1;
  const slotW = plotW / Math.max(1, totalSlots);

  const valueToY = (val: number) => {
    const ratio = (val - yMin) / Math.max(ySpan, 1e-6);
    const clamped = Math.max(0.03, Math.min(0.95, ratio));
    return plotH - clamped * plotH;
  };

  // Match MarginGauge's exact pixel Y formula for the threshold line
  const yLine = Math.max(0, Math.min(plotH, plotH * (1 - linePercentFromBottom / 100)));

  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] ?? null : null;
  const hoveredGhost = hoveredGhostId
    ? untrackedExhibitions.find((g) => g.matchId === hoveredGhostId) ?? null
    : null;

  // Color semantics: winning region is ALWAYS emerald (#10B981), losing region ALWAYS coral (#F43F5E)
  const overColor = isUnderMode ? '#F43F5E' : '#10B981';
  const overHighlight = isUnderMode ? '#FDA4AF' : '#34D399';
  const overStopTop = isUnderMode ? 0.48 : 0.38;
  const overStopBottom = isUnderMode ? 0.06 : 0.04;

  const underColor = isUnderMode ? '#10B981' : '#F43F5E';
  const underStopTop = isUnderMode ? 0.04 : 0.06;
  const underStopBottom = isUnderMode ? 0.38 : 0.48;

  const geometry = useMemo(() => {
    const slotCenterX = (slotIndex: number) => slotIndex * slotW + slotW / 2;

    const validNodes = points.map((pt, idx) => {
      const x = slotCenterX(idx);
      const y = valueToY(pt.value);
      const isOverOrEq = metricDef.isBinary
        ? pt.value >= 100
        : pt.value > lineValue;
      const isHit = isUnderMode ? pt.value < lineValue : isOverOrEq;
      return { pt, idx, x, y, isHit };
    });

    const ghostSlots = untrackedExhibitions.map((g, i) => ({
      ghost: g,
      slotIndex: points.length + i,
      x: slotCenterX(points.length + i),
    }));

    const proySlotIndex = points.length + untrackedExhibitions.length;
    const xProy = slotCenterX(proySlotIndex);
    const yProy = valueToY(projection.projectedValue);

    const seriesValues: Array<number | null> = [
      ...points.map((p) => p.value),
      ...untrackedExhibitions.map(() => null),
    ];
    const maValues = computeTrailingMovingAverage(seriesValues, 3);

    const splineOptional: Array<SplinePoint | null> = [
      ...validNodes.map((n) => ({ x: n.x, y: n.y })),
      ...untrackedExhibitions.map(() => null),
    ];
    const maOptional: Array<SplinePoint | null> = maValues.map((mv, idx) =>
      mv === null ? null : { x: slotCenterX(idx), y: valueToY(mv) }
    );

    const mainSegments = splitSplineSegments(splineOptional);
    const maSegments = splitSplineSegments(maOptional);

    const mainSegmentPaths = mainSegments.map((seg) => ({
      linePath: buildMonotoneCubicPath(seg),
      areaPath: buildClosedAreaPath(seg, yLine),
    }));
    const maPaths = maSegments.map((seg) => buildMonotoneCubicPath(seg));

    const allSlotsForZones = [
      ...validNodes.map((n) => ({ isGap: false, x: n.x })),
      ...ghostSlots.map((g) => ({ isGap: true, x: g.x })),
      { isGap: false, x: xProy },
    ];
    const exhZones = computeExhZones(allSlotsForZones, slotW);

    const lastValidNode = validNodes.length > 0 ? validNodes[validNodes.length - 1] : null;
    const lastMaPoint = (() => {
      for (let i = maOptional.length - 1; i >= 0; i--) {
        if (maOptional[i]) return maOptional[i];
      }
      return null;
    })();

    const proyArcPath = lastValidNode
      ? buildProjectionArcPath({ x: lastValidNode.x, y: lastValidNode.y }, { x: xProy, y: yProy })
      : '';

    return {
      validNodes,
      ghostSlots,
      xProy,
      yProy,
      mainSegmentPaths,
      maPaths,
      exhZones,
      lastValidNode,
      lastMaPoint,
      proyArcPath,
    };
  }, [
    points,
    untrackedExhibitions,
    projection.projectedValue,
    lineValue,
    metricDef.isBinary,
    isUnderMode,
    slotW,
    plotH,
    yMin,
    ySpan,
    yLine,
  ]);

  const isProjHit = isUnderMode
    ? projection.projectedValue < lineValue
    : metricDef.isBinary
    ? projection.projectedValue >= 50
    : projection.projectedValue >= lineValue;

  const proyLabelY = geometry.yProy < 38 ? geometry.yProy + 24 : geometry.yProy - 24;

  // Position "Media móvil" cleanly near the last valid point with dark pill backdrop so it never collides with peaks
  const maLabelPlacement = geometry.lastMaPoint
    ? (() => {
        const rawX = geometry.lastMaPoint.x;
        const rawY = geometry.lastMaPoint.y;
        const hasGhosts = untrackedExhibitions.length > 0;
        const targetX = hasGhosts ? Math.min(rawX - 6, plotW - slotW * 2.5) : rawX - 6;
        const targetY = Math.max(16, Math.min(plotH - 22, rawY + (rawY > plotH * 0.42 ? -14 : 18)));
        return {
          x: Math.max(72, targetX),
          y: targetY,
        };
      })()
    : null;

  return (
    <div
      className="h-[228px] flex flex-col min-w-0"
      data-testid="players-telemetry-spline-chart"
    >
      {/* Micro-title matching blueprint */}
      <div className="mb-1 flex items-center justify-between gap-2 min-w-0 pr-[58px]">
        <span className="text-[9.5px] font-bold uppercase tracking-[0.07em] text-[#64748B] truncate">
          Curva Telemétrica · Spline bicolor {metricDef.isBinary ? 'SI/NO' : 'OVER/UNDER'} + media móvil
        </span>
        <span className="hidden sm:inline-flex items-center gap-2.5 text-[9.5px] font-semibold whitespace-nowrap shrink-0">
          <span className="inline-flex items-center gap-1 text-[#34D399]">
            <span className="w-2.5 h-[2px] rounded-full bg-[#10B981]" />
            {metricDef.isBinary ? 'SI' : 'OVER'}
          </span>
          <span className="inline-flex items-center gap-1 text-[#FB7185]">
            <span className="w-2.5 h-[2px] rounded-full bg-[#F43F5E]" />
            {metricDef.isBinary ? 'NO' : 'UNDER'}
          </span>
          <span className="inline-flex items-center gap-1 text-[#38BDF8]">
            <span className="w-3 border-t border-dashed border-[#38BDF8]" />
            MA3
          </span>
        </span>
      </div>

      <div className="relative flex flex-1 min-h-0 gap-1.5">
        {/* Y-axis numeric ticks (same as DB6 bar chart) */}
        <div className="hidden sm:flex flex-col justify-between text-[10px] font-semibold tabular-nums text-[#64748B] pr-0.5 pb-0.5 select-none">
          {[...yTicks].reverse().map((tk, i) => (
            <span key={i} className="leading-none text-right">
              {Math.round(tk)}
            </span>
          ))}
        </div>

        {/* Plot + X-axis */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div
            ref={chartAreaRef}
            onPointerDown={onChartPointerDown}
            onPointerMove={onChartPointerMove}
            onPointerUp={onChartPointerUp}
            onPointerCancel={onChartPointerUp}
            data-testid="players-chart-dropzone"
            aria-label="Gráfico Curva Telemétrica interactivo. Arrastrá verticalmente para mover la línea."
            className={`relative flex-1 min-h-0 w-full touch-none select-none cursor-ns-resize ${
              draggingChart ? 'ring-1 ring-[#F59E0B]/50 rounded-[8px]' : ''
            }`}
          >
            {/* SVG Canvas inside left:0 right:58px so right-gutter amber pill never overlaps */}
            <div ref={svgWrapRef} className="absolute inset-y-0 left-0 right-[58px]">
              <svg
                viewBox={`0 0 ${plotW} ${plotH}`}
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                className="overflow-visible block"
                role="img"
                aria-label={`Spline bicolor de ${metricDef.label} respecto a la línea ${lineFormatted}`}
              >
                <defs>
                  {/* Dynamic clipPaths bound live to yLine */}
                  <clipPath id={clipOverId}>
                    <rect x={-16} y={-40} width={plotW + 32} height={Math.max(0, yLine + 40)} />
                  </clipPath>
                  <clipPath id={clipUnderId}>
                    <rect x={-16} y={yLine} width={plotW + 32} height={Math.max(0, plotH - yLine + 40)} />
                  </clipPath>

                  {/* Vertical gradients anchored inside plot bounds */}
                  <linearGradient id={gradOverId} x1="0" y1="0" x2="0" y2={String(plotH)} gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={overColor} stopOpacity={overStopTop} />
                    <stop offset="100%" stopColor={overColor} stopOpacity={overStopBottom} />
                  </linearGradient>
                  <linearGradient id={gradUnderId} x1="0" y1={String(yLine)} x2="0" y2={String(plotH)} gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={underColor} stopOpacity={underStopTop} />
                    <stop offset="100%" stopColor={underColor} stopOpacity={underStopBottom} />
                  </linearGradient>

                  {/* Soft SVG glow filters */}
                  <filter id={glowOverId} x="-15%" y="-25%" width="130%" height="150%">
                    <feDropShadow
                      dx="0"
                      dy="0"
                      stdDeviation="3.2"
                      floodColor={overColor}
                      floodOpacity="0.75"
                    />
                  </filter>
                  <filter id={glowUnderId} x="-15%" y="-25%" width="130%" height="150%">
                    <feDropShadow
                      dx="0"
                      dy="0"
                      stdDeviation="3.4"
                      floodColor={underColor}
                      floodOpacity="0.8"
                    />
                  </filter>
                  <filter id={glowMaId} x="-15%" y="-25%" width="130%" height="150%">
                    <feDropShadow
                      dx="0"
                      dy="0"
                      stdDeviation="2.2"
                      floodColor="#38BDF8"
                      floodOpacity="0.55"
                    />
                  </filter>
                  <filter id={glowProyId} x="-40%" y="-40%" width="180%" height="180%">
                    <feDropShadow
                      dx="0"
                      dy="0"
                      stdDeviation="3.5"
                      floodColor="#0EA5E9"
                      floodOpacity="0.75"
                    />
                  </filter>
                </defs>

                {/* Horizontal dashed gridlines matching DB6 yTicks */}
                {[0, 0.33, 0.66, 1].map((t) => {
                  const gy = plotH * (1 - t);
                  return (
                    <line
                      key={t}
                      x1={0}
                      y1={gy}
                      x2={plotW}
                      y2={gy}
                      stroke="#1E293B"
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                  );
                })}

                {/* Divider before PROY. slot */}
                <line
                  x1={geometry.xProy - slotW / 2}
                  y1={0}
                  x2={geometry.xProy - slotW / 2}
                  y2={plotH}
                  stroke="#1E293B"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />

                {/* Translucent EXH S/D zones (label placed in lower half clear of projection arc) */}
                {geometry.exhZones.map((zone) => {
                  const isZoneHovered = geometry.ghostSlots.some(
                    (g) => g.slotIndex >= zone.startIndex && g.slotIndex <= zone.endIndex && g.ghost.matchId === hoveredGhostId
                  );
                  const exhLabelY = Math.max(38, plotH - 22);
                  return (
                    <g key={`exh-zone-${zone.startIndex}`}>
                      <rect
                        x={zone.x}
                        y={8}
                        width={zone.width}
                        height={Math.max(24, plotH - 12)}
                        rx={6}
                        fill={isZoneHovered ? 'rgba(139,92,246,0.18)' : 'rgba(139,92,246,0.10)'}
                        stroke="#8B5CF6"
                        strokeOpacity={isZoneHovered ? 0.72 : 0.45}
                        strokeWidth={1}
                        strokeDasharray="3 3"
                      />
                      <text
                        x={zone.x + zone.width / 2}
                        y={exhLabelY}
                        textAnchor="middle"
                        className="fill-[#A78BFA] text-[9.5px] font-bold pointer-events-none select-none"
                      >
                        EXH / S/D
                      </text>
                    </g>
                  );
                })}

                {/* Vertical dashed guide lines from each valid node to plotBottom */}
                {geometry.validNodes.map(({ pt, x, y }) => (
                  <line
                    key={`guide-${pt.matchId}`}
                    x1={x}
                    y1={y}
                    x2={x}
                    y2={plotH}
                    stroke="#334155"
                    strokeWidth={1}
                    strokeDasharray="2 3"
                    opacity={0.55}
                  />
                ))}

                {/* OVER / above-yLine Clipped Area + Glow Stroke + Inner Highlight */}
                <g clipPath={`url(#${clipOverId})`}>
                  {geometry.mainSegmentPaths.map((seg, i) => (
                    <React.Fragment key={`over-seg-${i}`}>
                      <path d={seg.areaPath} fill={`url(#${gradOverId})`} />
                      <path
                        d={seg.linePath}
                        fill="none"
                        stroke={overColor}
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        filter={`url(#${glowOverId})`}
                      />
                      {!isUnderMode && (
                        <path
                          d={seg.linePath}
                          fill="none"
                          stroke={overHighlight}
                          strokeWidth={1.2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity={0.85}
                        />
                      )}
                    </React.Fragment>
                  ))}
                </g>

                {/* UNDER / below-yLine Clipped Area + Glow Stroke */}
                <g clipPath={`url(#${clipUnderId})`}>
                  {geometry.mainSegmentPaths.map((seg, i) => (
                    <React.Fragment key={`under-seg-${i}`}>
                      <path d={seg.areaPath} fill={`url(#${gradUnderId})`} />
                      <path
                        d={seg.linePath}
                        fill="none"
                        stroke={underColor}
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        filter={`url(#${glowUnderId})`}
                      />
                      {isUnderMode && (
                        <path
                          d={seg.linePath}
                          fill="none"
                          stroke="#34D399"
                          strokeWidth={1.2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity={0.85}
                        />
                      )}
                    </React.Fragment>
                  ))}
                </g>

                {/* Secondary Curve: Trailing Moving Average (k=3) */}
                {geometry.maPaths.map((d, i) => (
                  <path
                    key={`ma-${i}`}
                    d={d}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth={1.75}
                    strokeDasharray="5 4"
                    strokeLinecap="round"
                    opacity={0.9}
                    filter={`url(#${glowMaId})`}
                  />
                ))}
                {maLabelPlacement && points.length >= 2 && (
                  <g className="pointer-events-none select-none">
                    <rect
                      x={maLabelPlacement.x - 63}
                      y={maLabelPlacement.y - 10}
                      width={66}
                      height={14}
                      rx={4}
                      fill="rgba(5,10,20,0.82)"
                      stroke="rgba(56,189,248,0.35)"
                      strokeWidth={0.75}
                    />
                    <text
                      x={maLabelPlacement.x - 30}
                      y={maLabelPlacement.y}
                      textAnchor="middle"
                      className="fill-[#38BDF8] text-[9.5px] font-semibold"
                    >
                      Media móvil
                    </text>
                  </g>
                )}

                {/* PROY. dashed cyan arc */}
                {geometry.proyArcPath && (
                  <path
                    d={geometry.proyArcPath}
                    fill="none"
                    stroke="#0EA5E9"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    strokeLinecap="round"
                    filter={`url(#${glowProyId})`}
                  />
                )}

                {/* PROY. vertical guide */}
                <line
                  x1={geometry.xProy}
                  y1={geometry.yProy}
                  x2={geometry.xProy}
                  y2={plotH}
                  stroke="#0EA5E9"
                  strokeWidth={1}
                  strokeDasharray="2 3"
                  opacity={0.45}
                />

                {/* PROY. target node with pulsing outer halo */}
                <g>
                  <circle
                    cx={geometry.xProy}
                    cy={geometry.yProy}
                    r={12}
                    fill={isProjHit ? 'rgba(14,165,233,0.22)' : 'rgba(244,63,94,0.22)'}
                  >
                    <animate
                      attributeName="r"
                      values="10;14;10"
                      dur="2.4s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.85;0.35;0.85"
                      dur="2.4s"
                      repeatCount="indefinite"
                    />
                  </circle>
                  <circle
                    cx={geometry.xProy}
                    cy={geometry.yProy}
                    r={7}
                    stroke={isProjHit ? '#38BDF8' : '#FB7185'}
                    strokeWidth={1.5}
                    fill={isProjHit ? 'rgba(14,165,233,0.28)' : 'rgba(244,63,94,0.26)'}
                  />
                  <circle cx={geometry.xProy} cy={geometry.yProy} r={3.5} fill="#F8FAFC" />
                  <text
                    x={geometry.xProy}
                    y={proyLabelY - 2}
                    textAnchor="middle"
                    className="fill-[#38BDF8] text-[9.5px] font-bold pointer-events-none select-none"
                    style={{ textShadow: '0 1px 4px rgba(5,10,20,0.95)' }}
                  >
                    PROY.
                  </text>
                  <text
                    x={geometry.xProy}
                    y={proyLabelY + 10}
                    textAnchor="middle"
                    className="fill-[#F8FAFC] text-[11px] font-black tabular-nums pointer-events-none select-none"
                    style={{ textShadow: '0 1px 4px rgba(5,10,20,0.95)' }}
                  >
                    {projFormatted}
                  </text>
                </g>

                {/* Luminous match nodes & numeric value labels */}
                {geometry.validNodes.map(({ pt, idx, x, y, isHit }) => {
                  const isHovered = hoveredIdx === idx;
                  const haloFill = isHit ? 'rgba(16,185,129,0.22)' : 'rgba(244,63,94,0.28)';
                  const strokeColor = isHit ? '#10B981' : '#F43F5E';
                  const valueFill = isHovered ? '#FFFFFF' : isHit ? '#F8FAFC' : '#FDA4AF';
                  const isBelowLine = !metricDef.isBinary && pt.value < lineValue;
                  const placement = computeNodeLabelPlacement(y, 22, {
                    isBelowLine,
                    plotHeight: plotH,
                  });

                  return (
                    <g key={`node-${pt.matchId}`}>
                      <circle cx={x} cy={y} r={isHovered ? 11 : 8} fill={haloFill} />
                      <circle
                        cx={x}
                        cy={y}
                        r={isHovered ? 6 : 4.5}
                        fill="#F8FAFC"
                        stroke={strokeColor}
                        strokeWidth={2.5}
                        className="transition-[r] duration-150"
                      />
                      <text
                        x={x + placement.dx}
                        y={y + placement.dy}
                        textAnchor={placement.textAnchor}
                        fill={valueFill}
                        className="text-[10.5px] font-extrabold tabular-nums pointer-events-none select-none"
                        style={{ textShadow: '0 1px 4px rgba(5,10,20,0.98)' }}
                      >
                        {formatPointValue(pt.value, metricDef)}
                      </text>
                    </g>
                  );
                })}

                {/* Invisible interactive hit columns for smooth hovering */}
                {geometry.validNodes.map(({ pt, idx, x }) => (
                  <rect
                    key={`hit-${pt.matchId}`}
                    x={x - slotW / 2}
                    y={0}
                    width={slotW}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => onHoverPoint(idx)}
                    onMouseLeave={() => onHoverPoint(null)}
                  />
                ))}
                {geometry.ghostSlots.map(({ ghost, x }) => (
                  <rect
                    key={`hit-ghost-${ghost.matchId}`}
                    x={x - slotW / 2}
                    y={0}
                    width={slotW}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => onHoverGhost(ghost.matchId)}
                    onMouseLeave={() => onHoverGhost(null)}
                  />
                ))}
              </svg>
            </div>

            {/* TOP LAYER: Signature DB6 Draggable Amber Laser + Right-Gutter Pill */}
            <div
              className="absolute left-0 right-[54px] z-20 pointer-events-none"
              style={{ bottom: `${linePercentFromBottom}%`, transform: 'translateY(50%)' }}
            >
              <div className="w-full h-[2px] bg-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.75)]" />
            </div>
            <div
              className="absolute right-0 z-40 pointer-events-none flex items-center"
              style={{ bottom: `${linePercentFromBottom}%`, transform: 'translateY(50%)' }}
            >
              <div
                data-testid="telemetry-line-pill"
                className={`h-[22px] w-[54px] justify-center rounded-full bg-[#F59E0B] text-[#050A14] font-black text-[10.5px] tabular-nums whitespace-nowrap shadow-[0_0_16px_rgba(245,158,11,0.75)] cursor-ns-resize flex items-center gap-0.5 transition-transform ${
                  draggingChart ? 'scale-105' : ''
                }`}
              >
                <ArrowUpDown className="w-2.5 h-2.5 shrink-0 stroke-[2.75]" />
                <span>{lineFormatted}</span>
              </div>
            </div>

            {/* Hover Tooltip */}
            {hoveredGhost && !draggingChart && (
              <div className="absolute top-0.5 left-1 z-40 pointer-events-none rounded-[8px] border border-[#8B5CF6]/45 bg-[#050A14]/95 px-2.5 py-1.5 shadow-xl text-[11px]">
                <div className="font-bold text-[#F8FAFC] flex items-center gap-1.5">
                  <span>vs {hoveredGhost.opponentName}</span>
                  <span className="rounded bg-[#8B5CF6]/25 border border-[#8B5CF6]/45 px-1 text-[9px] font-black text-[#C4B5FD]">
                    EXH
                  </span>
                </div>
                <div className="text-[#94A3B8] tabular-nums">
                  {hoveredGhost.date} · {hoveredGhost.score}
                  {hoveredGhost.durationMinutes ? ` · ${hoveredGhost.durationMinutes}m` : ''} ·{' '}
                  <span className="text-[#C4B5FD] font-semibold">
                    {metricDef.label} no publicado
                  </span>
                </div>
              </div>
            )}
            {!hoveredGhost && hoveredPoint && !draggingChart && (
              <div className="absolute top-0.5 left-1 z-40 pointer-events-none rounded-[8px] border border-[#334155] bg-[#050A14]/95 px-2.5 py-1.5 shadow-xl text-[11px]">
                <div className="font-bold text-[#F8FAFC] flex items-center gap-1.5">
                  <span>
                    vs {hoveredPoint.opponentName}
                    {hoveredPoint.opponentRank ? ` (#${hoveredPoint.opponentRank})` : ''}
                  </span>
                  {hoveredPoint.isExhibition && (
                    <span className="rounded bg-[#8B5CF6]/25 border border-[#8B5CF6]/45 px-1 text-[9px] font-black text-[#C4B5FD]">
                      EXH
                    </span>
                  )}
                </div>
                <div className="text-[#94A3B8] tabular-nums">
                  {hoveredPoint.date} · {hoveredPoint.tournamentName} · {hoveredPoint.score} ·{' '}
                  <span
                    className={`font-bold ${
                      (
                        isUnderMode
                          ? hoveredPoint.value < lineValue
                          : metricDef.isBinary
                          ? hoveredPoint.value >= 100
                          : hoveredPoint.value >= lineValue
                      )
                        ? 'text-[#34D399]'
                        : 'text-[#FB7185]'
                    }`}
                  >
                    {formatRankingMetricValue(hoveredPoint.value, metricDef.format, metricDef.mode)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* X-axis opponent labels aligned identically to DB6 bars */}
          <div className="mt-1.5 mr-[58px] flex items-center justify-between">
            {points.map((pt) => (
              <span
                key={`${pt.matchId}-tc-lbl`}
                className={`flex-1 min-w-0 text-center text-[9px] xl:text-[9.5px] font-semibold tracking-[-0.02em] whitespace-nowrap overflow-hidden ${
                  pt.isExhibition ? 'text-[#A78BFA]' : 'text-[#94A3B8]'
                }`}
                title={`${pt.opponentName} · ${pt.date}${pt.isExhibition ? ' (Exh.)' : ''}`}
              >
                {compactName(pt.opponentShort)}
              </span>
            ))}
            {untrackedExhibitions.map((g) => (
              <span
                key={`tc-ghost-lbl-${g.matchId}`}
                className="flex-1 min-w-0 text-center text-[9px] xl:text-[9.5px] font-semibold tracking-[-0.02em] text-[#A78BFA] whitespace-nowrap overflow-hidden"
                title={`${g.opponentName} · ${g.date} (Exh. sin ${metricDef.label})`}
              >
                {compactName(g.opponentShort)}
              </span>
            ))}
            <span className="flex-1 min-w-0 text-center text-[9px] xl:text-[9.5px] font-bold text-[#38BDF8] whitespace-nowrap">
              PROY.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
