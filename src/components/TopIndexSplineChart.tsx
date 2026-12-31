import React, { useId } from 'react';
import type { MetricDefinition } from '../types/rapid';
import type { AccordionBarPoint } from '../engine/topIndexAccordionAnalytics';
import { formatReadableDateEs } from '../engine/physicalTelemetry';
import {
  buildClosedAreaPath,
  buildMonotoneCubicPath,
  buildProjectionArcPath,
  computeNodeLabelPlacement,
} from './players/telemetrySplineMath';
import { computeSplineAxisTicks, getCompactOpponentLabel } from './topIndexTheme';

interface TopIndexSplineChartProps {
  bars: AccordionBarPoint[];
  metricDef: MetricDefinition;
  minAxis: number;
  maxAxis: number;
  threshold: number;
  projectionValue: number;
  selectedBarId: string | null;
  hoveredBarId: string | null;
  onSelectBar: (barId: string) => void;
  onHoverBar: (bar: AccordionBarPoint | null) => void;
}

function formatNodeValue(val: number, def: MetricDefinition): string {
  if (def.format === 'pct' || def.format === 'pct1') return `${Math.round(val)}%`;
  if (def.format === 'int') return `${Math.round(val)}`;
  if (def.format === 'num2' || def.format === 'mult2') return val.toFixed(2);
  if (def.format === 'hours') return `${val.toFixed(1)}h`;
  return Number.isInteger(val) ? `${val}` : val.toFixed(1);
}

/**
 * Refined broadcast-grade monotone spline chart for Top Index & Players.
 * - Ultra-subtle dashed horizontal gridlines
 * - Smooth 2.5px bicolor curve with subtle vertical gradient area fill
 * - Clean hollow dark-centered nodes (#00F5B8 Over / #F43F5E Under)
 * - Fine dotted amber threshold line with compact right-aligned micro-badge
 */
export const TopIndexSplineChart: React.FC<TopIndexSplineChartProps> = ({
  bars,
  metricDef,
  minAxis,
  maxAxis,
  threshold,
  projectionValue,
  selectedBarId,
  hoveredBarId,
  onSelectBar,
  onHoverBar,
}) => {
  const uid = useId().replace(/:/g, '');
  const clipOverId = `ti-clip-over-${uid}`;
  const clipUnderId = `ti-clip-under-${uid}`;
  const fillOverId = `ti-fill-over-${uid}`;
  const fillUnderId = `ti-fill-under-${uid}`;

  const svgW = 720;
  const svgH = 228;
  const thresholdBadgeText = `Línea ${threshold.toFixed(1)}`;
  const badgeW = Math.max(58, Math.min(82, thresholdBadgeText.length * 5.8 + 14));
  const yAxisX = 28;
  const plotLeft = 38;
  const padRight = badgeW + 14;
  const padTop = 36;
  const padBottom = 30;
  const plotW = svgW - plotLeft - padRight;
  const plotH = svgH - padTop - padBottom;
  const baselineBottomY = padTop + plotH;

  const span = Math.max(0.01, maxAxis - minAxis);
  const valueToY = (v: number) => {
    const clamped = Math.max(minAxis, Math.min(maxAxis, v));
    return padTop + (1 - (clamped - minAxis) / span) * plotH;
  };

  const yLine = Math.max(padTop + 8, Math.min(baselineBottomY - 8, valueToY(threshold)));
  const yTicks = computeSplineAxisTicks(minAxis, maxAxis, 4);

  const totalSlots = bars.length + 1; // matches + PROY.
  const slotW = plotW / Math.max(1, totalSlots);
  const isDense = bars.length >= 13;
  const showAllNodeValues = bars.length <= 20;

  const matchPoints = bars.map((bar, idx) => ({
    bar,
    x: plotLeft + (idx + 0.5) * slotW,
    y: valueToY(bar.value),
  }));

  const projX = plotLeft + (bars.length + 0.5) * slotW;
  const projY = valueToY(projectionValue);
  const projPoint = { x: projX, y: projY };

  const splineCoords = matchPoints.map((p) => ({ x: p.x, y: p.y }));
  const linePath = buildMonotoneCubicPath(splineCoords);
  const areaOverPath = buildClosedAreaPath(splineCoords, baselineBottomY);
  const areaUnderPath = buildClosedAreaPath(splineCoords, yLine);
  const lastMatchPt = splineCoords[splineCoords.length - 1];
  const projArcPath = lastMatchPt ? buildProjectionArcPath(lastMatchPt, projPoint) : '';

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-auto block select-none overflow-visible"
        role="img"
        aria-label={`Curva de rendimiento ${metricDef.label} sobre línea ${threshold.toFixed(1)}`}
      >
        <defs>
          <clipPath id={clipOverId}>
            <rect x={0} y={0} width={svgW} height={yLine} />
          </clipPath>
          <clipPath id={clipUnderId}>
            <rect x={0} y={yLine} width={svgW} height={svgH - yLine} />
          </clipPath>
          <linearGradient id={fillOverId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00F5B8" stopOpacity="0.22" />
            <stop offset="65%" stopColor="#00F5B8" stopOpacity="0.05" />
            <stop offset="100%" stopColor="#00F5B8" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={fillUnderId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.03" />
            <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.22" />
          </linearGradient>
        </defs>

        {/* Ultra-subtle dashed horizontal gridlines & Y ticks */}
        {yTicks.map((tick) => {
          const y = valueToY(tick);
          return (
            <g key={`tick-${tick}`}>
              <line
                x1={plotLeft}
                x2={svgW - padRight + 4}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.05)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={yAxisX}
                y={y + 3.5}
                textAnchor="end"
                fill="#64748B"
                fontSize="10"
                fontWeight="500"
                className="tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Vertical subtle gradient area fills */}
        {areaOverPath && (
          <path
            d={areaOverPath}
            fill={`url(#${fillOverId})`}
            clipPath={`url(#${clipOverId})`}
          />
        )}
        {areaUnderPath && (
          <path
            d={areaUnderPath}
            fill={`url(#${fillUnderId})`}
            clipPath={`url(#${clipUnderId})`}
          />
        )}

        {/* Fine dotted amber threshold line */}
        <line
          x1={plotLeft}
          x2={svgW - padRight + 6}
          y1={yLine}
          y2={yLine}
          stroke="rgba(245,158,11,0.7)"
          strokeWidth="1.25"
          strokeDasharray="4 4"
        />

        {/* Compact right-aligned threshold micro-badge */}
        <g transform={`translate(${svgW - badgeW - 2}, ${yLine - 9.5})`}>
          <rect
            x="0"
            y="0"
            width={badgeW}
            height="19"
            rx="5"
            fill="rgba(245,158,11,0.15)"
            stroke="rgba(245,158,11,0.4)"
            strokeWidth="1"
          />
          <text
            x={badgeW / 2}
            y="12.8"
            textAnchor="middle"
            fill="#FBBF24"
            fontSize="9.5"
            fontWeight="600"
            className="tabular-nums"
          >
            {thresholdBadgeText}
          </text>
        </g>

        {/* Smooth 2.5px bicolor monotone curve */}
        {linePath && (
          <>
            <path
              d={linePath}
              fill="none"
              stroke="#00F5B8"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              clipPath={`url(#${clipOverId})`}
              style={{ filter: 'drop-shadow(0 0 6px rgba(0,245,184,0.28))' }}
            />
            <path
              d={linePath}
              fill="none"
              stroke="#F43F5E"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              clipPath={`url(#${clipUnderId})`}
              style={{ filter: 'drop-shadow(0 0 6px rgba(244,63,94,0.26))' }}
            />
          </>
        )}

        {/* Dashed sky-blue projection arc */}
        {projArcPath && (
          <path
            d={projArcPath}
            fill="none"
            stroke="#38BDF8"
            strokeOpacity="0.82"
            strokeWidth="1.8"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
        )}

        {/* Match nodes — clean hollow dark-center rings with crisp value labels */}
        {matchPoints.map((pt, idx) => {
          const isSelected = selectedBarId === pt.bar.matchId;
          const isHovered = hoveredBarId === pt.bar.matchId;
          const isHit = pt.bar.isHit;
          const strokeColor = isHit ? '#00F5B8' : '#F43F5E';
          const placement = computeNodeLabelPlacement(pt.y, padTop + 4, {
            isBelowLine: !isHit && pt.y > yLine + 6 && bars.length > 8,
            plotHeight: baselineBottomY,
          });
          const labelValue = formatNodeValue(pt.bar.value, metricDef);
          const showLabel =
            showAllNodeValues || isSelected || isHovered || idx === 0 || idx === matchPoints.length - 1;
          const xLbl = getCompactOpponentLabel(pt.bar.opponentShort, bars.length);
          const labelY = pt.y + (placement.dy < 0 ? -12 : 17);

          return (
            <g
              key={`node-${pt.bar.matchId}-${idx}`}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`${formatReadableDateEs(pt.bar.date, true)} vs ${pt.bar.opponentName}: ${labelValue}`}
              className="cursor-pointer focus:outline-none"
              onClick={(e) => {
                e.stopPropagation();
                onSelectBar(pt.bar.matchId);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onSelectBar(pt.bar.matchId);
                }
              }}
              onMouseEnter={() => onHoverBar(pt.bar)}
              onMouseLeave={() => onHoverBar(null)}
              onFocus={() => onHoverBar(pt.bar)}
              onBlur={() => onHoverBar(null)}
            >
              {/* Invisible generous hit area */}
              <rect
                x={pt.x - slotW / 2}
                y={padTop - 8}
                width={slotW}
                height={plotH + 34}
                fill="transparent"
              />

              {/* Subtle vertical guide on active/hover */}
              {(isSelected || isHovered) && (
                <line
                  x1={pt.x}
                  x2={pt.x}
                  y1={padTop}
                  y2={baselineBottomY}
                  stroke={isSelected ? strokeColor : 'rgba(255,255,255,0.14)'}
                  strokeOpacity={isSelected ? 0.35 : 1}
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              )}

              {/* Subtle ambient halo when selected/hovered */}
              {(isSelected || isHovered) && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="9"
                  fill={isHit ? 'rgba(0,245,184,0.16)' : 'rgba(244,63,94,0.16)'}
                />
              )}

              {/* Clean hollow node (r=4.5, center #0B1120, stroke 2px) */}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected || isHovered ? 5.2 : 4.5}
                fill="#0B1120"
                stroke={strokeColor}
                strokeWidth="2"
              />

              {/* Crisp numeric label directly above point */}
              {showLabel && (
                <text
                  x={pt.x + placement.dx}
                  y={labelY}
                  textAnchor="middle"
                  fill={isSelected ? strokeColor : '#F1F5F9'}
                  fontSize={isDense ? '9.5' : '11'}
                  fontWeight={isSelected ? '800' : '700'}
                  className="tabular-nums"
                  style={{
                    paintOrder: 'stroke',
                    stroke: '#0B1220',
                    strokeWidth: 3.5,
                    strokeLinejoin: 'round',
                  }}
                >
                  {labelValue}
                </text>
              )}

              {/* X-axis opponent label */}
              <text
                x={pt.x}
                y={baselineBottomY + 19}
                textAnchor="middle"
                fill={isSelected ? '#00F5B8' : isHovered ? '#FFFFFF' : '#64748B'}
                fontSize={isDense ? '8.8' : '10'}
                fontWeight={isSelected ? '700' : '500'}
              >
                {xLbl}
              </text>
            </g>
          );
        })}

        {/* Projection node + clean PROY. label */}
        <g>
          <circle
            cx={projX}
            cy={projY}
            r="5"
            fill="#0B1120"
            stroke="#38BDF8"
            strokeWidth="2"
            style={{ filter: 'drop-shadow(0 0 6px rgba(56,189,248,0.55))' }}
          />
          <text
            x={projX}
            y={Math.max(15, projY - 12)}
            textAnchor="middle"
            fill="#38BDF8"
            fontSize="10.5"
            fontWeight="700"
            className="tabular-nums"
            style={{
              paintOrder: 'stroke',
              stroke: '#0B1220',
              strokeWidth: 3.5,
              strokeLinejoin: 'round',
            }}
          >
            {projectionValue.toFixed(1)}
          </text>
          <text
            x={projX}
            y={baselineBottomY + 19}
            textAnchor="middle"
            fill="#38BDF8"
            fontSize={isDense ? '8.8' : '10'}
            fontWeight="600"
          >
            PROY.
          </text>
        </g>
      </svg>
    </div>
  );
};
