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
 * Interactive bicolor monotone spline chart replicating OPCIÓN 3 strictly 1:1.
 * Reuses Fritsch-Carlson monotone spline helpers from telemetrySplineMath.ts
 * with SVG clipPaths split strictly at the amber threshold line (yLine).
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
  const colGradId = `ti-col-grad-${uid}`;
  const colHoverGradId = `ti-col-hover-grad-${uid}`;
  const colHitSelGradId = `ti-col-hit-sel-${uid}`;
  const colMissSelGradId = `ti-col-miss-sel-${uid}`;
  const projColGradId = `ti-proj-col-${uid}`;

  const svgW = 740;
  const svgH = 232;
  const thresholdLabelText = `LÍNEA: ${threshold.toFixed(1)} ${metricDef.shortLabel}`;
  const pillW = Math.max(88, Math.min(126, thresholdLabelText.length * 5.45 + 16));
  const yAxisX = 22;
  const pillX = 28;
  const plotLeft = pillX + pillW + 10;
  const padRight = 14;
  const padTop = 44;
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
  const colW = Math.min(54, Math.max(16, slotW * 0.60));
  const isDense = bars.length >= 13;
  const showAllNodeValues = bars.length <= 15;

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
  const areaPath = buildClosedAreaPath(splineCoords, yLine);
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
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.28" />
            <stop offset="75%" stopColor="#10B981" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.01" />
          </linearGradient>
          <linearGradient id={fillUnderId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.02" />
            <stop offset="40%" stopColor="#F43F5E" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.32" />
          </linearGradient>
          <linearGradient id={colGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#263449" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#0D1526" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id={colHoverGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id={colHitSelGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id={colMissSelGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id={projColGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.22" />
            <stop offset="65%" stopColor="#0EA5E9" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal Y gridlines and tick labels */}
        {yTicks.map((tick, idx) => {
          const y = valueToY(tick);
          const isBase = idx === 0;
          return (
            <g key={`tick-${tick}`}>
              <line
                x1={plotLeft - 6}
                x2={svgW - padRight}
                y1={y}
                y2={y}
                stroke={isBase ? '#334155' : '#1E293B'}
                strokeOpacity={isBase ? 0.72 : 0.58}
                strokeWidth="1"
              />
              <text
                x={yAxisX}
                y={y + 3.5}
                textAnchor="end"
                fill="#94A3B8"
                fontSize="10.5"
                fontWeight="600"
                className="tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Vertical translucent glass column backdrops for each match */}
        {matchPoints.map((pt) => {
          const isSelected = selectedBarId === pt.bar.matchId;
          const isHovered = hoveredBarId === pt.bar.matchId;
          const colTop = Math.max(padTop, pt.y);
          const colHeight = Math.max(8, baselineBottomY - colTop);
          const fillUrl = isSelected
            ? pt.bar.isHit
              ? `url(#${colHitSelGradId})`
              : `url(#${colMissSelGradId})`
            : isHovered
            ? `url(#${colHoverGradId})`
            : `url(#${colGradId})`;
          return (
            <rect
              key={`bg-${pt.bar.matchId}`}
              x={pt.x - colW / 2}
              y={colTop}
              width={colW}
              height={colHeight}
              rx="7"
              fill={fillUrl}
              stroke={
                isSelected
                  ? pt.bar.isHit
                    ? '#10B981'
                    : '#F43F5E'
                  : isHovered
                  ? '#38BDF8'
                  : '#334155'
              }
              strokeOpacity={isSelected ? 0.85 : isHovered ? 0.65 : 0.34}
              strokeWidth={isSelected ? 1.25 : 0.85}
              data-col-top={Math.min(pt.y, yLine)}
            />
          );
        })}

        {/* Final dashed cyan column backdrop for PROY. */}
        <rect
          x={projX - colW / 2}
          y={projY}
          width={colW}
          height={Math.max(8, baselineBottomY - projY)}
          rx="7"
          fill={`url(#${projColGradId})`}
          stroke="#38BDF8"
          strokeOpacity="0.78"
          strokeWidth="1.25"
          strokeDasharray="4 3"
        />

        {/* Bicolor clipped area fills anchored strictly at yLine */}
        {areaPath && (
          <>
            <path d={areaPath} fill={`url(#${fillOverId})`} clipPath={`url(#${clipOverId})`} />
            <path d={areaPath} fill={`url(#${fillUnderId})`} clipPath={`url(#${clipUnderId})`} />
          </>
        )}

        {/* Amber horizontal threshold laser line with subtle glow */}
        <line
          x1={pillX + pillW - 2}
          x2={svgW - padRight}
          y1={yLine}
          y2={yLine}
          stroke="#F59E0B"
          strokeWidth="1.75"
          strokeOpacity="0.96"
          style={{ filter: 'drop-shadow(0 0 5px rgba(245,158,11,0.5))' }}
        />

        {/* Dual-pass glowing bicolor monotone spline stroke */}
        {linePath && (
          <>
            {/* Soft outer neon bloom pass */}
            <path
              d={linePath}
              fill="none"
              stroke="#10B981"
              strokeWidth="7"
              strokeOpacity="0.22"
              strokeLinecap="round"
              strokeLinejoin="round"
              clipPath={`url(#${clipOverId})`}
            />
            <path
              d={linePath}
              fill="none"
              stroke="#F43F5E"
              strokeWidth="7"
              strokeOpacity="0.22"
              strokeLinecap="round"
              strokeLinejoin="round"
              clipPath={`url(#${clipUnderId})`}
            />
            {/* Crisp luminous core pass */}
            <path
              d={linePath}
              fill="none"
              stroke="#34D399"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              clipPath={`url(#${clipOverId})`}
              style={{ filter: 'drop-shadow(0 0 6px rgba(16,185,129,0.68))' }}
            />
            <path
              d={linePath}
              fill="none"
              stroke="#FB7185"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              clipPath={`url(#${clipUnderId})`}
              style={{ filter: 'drop-shadow(0 0 6px rgba(244,63,94,0.68))' }}
            />
          </>
        )}

        {/* Dual-pass dashed cyan projection arc */}
        {projArcPath && (
          <>
            <path
              d={projArcPath}
              fill="none"
              stroke="#38BDF8"
              strokeWidth="6"
              strokeOpacity="0.2"
              strokeDasharray="4.5 4"
              strokeLinecap="round"
            />
            <path
              d={projArcPath}
              fill="none"
              stroke="#7DD3FC"
              strokeWidth="2.25"
              strokeDasharray="4.5 4"
              strokeLinecap="round"
              style={{ filter: 'drop-shadow(0 0 6px rgba(56,189,248,0.75))' }}
            />
          </>
        )}

        {/* Left amber LÍNEA pill in dedicated gutter */}
        <g transform={`translate(${pillX}, ${yLine - 10.5})`}>
          <rect
            x="0"
            y="0"
            width={pillW}
            height="21"
            rx="10.5"
            fill="#F59E0B"
            style={{ filter: 'drop-shadow(0 0 9px rgba(245,158,11,0.48))' }}
          />
          <text
            x={pillW / 2}
            y="14"
            textAnchor="middle"
            fill="#050A14"
            fontSize="9.1"
            fontWeight="800"
            className="tabular-nums"
          >
            {thresholdLabelText}
          </text>
        </g>

        {/* Match nodes + non-overlapping numeric pill badges + hit target */}
        {matchPoints.map((pt, idx) => {
          const isSelected = selectedBarId === pt.bar.matchId;
          const isHovered = hoveredBarId === pt.bar.matchId;
          const isHit = pt.bar.isHit;
          const color = isHit ? '#10B981' : '#F43F5E';
          const coreLight = isHit ? '#34D399' : '#FB7185';
          const haloColor = isHit ? 'rgba(16,185,129,0.20)' : 'rgba(244,63,94,0.20)';
          const placement = computeNodeLabelPlacement(pt.y, padTop + 2, {
            isBelowLine: !isHit && pt.y > yLine + 6 && bars.length > 8,
            plotHeight: baselineBottomY,
          });
          const labelValue = formatNodeValue(pt.bar.value, metricDef);
          const showLabel =
            showAllNodeValues || isSelected || isHovered || idx === 0 || idx === matchPoints.length - 1;
          const xLbl = getCompactOpponentLabel(pt.bar.opponentShort, bars.length);

          // Avoid label collision with the amber line pill on the very first slot
          const labelY =
            !isHit && idx === 0 && Math.abs(pt.y - yLine) < 18
              ? pt.y - 17
              : pt.y + placement.dy;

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
              {/* Generous invisible hit area */}
              <rect
                x={pt.x - slotW / 2}
                y={padTop}
                width={slotW}
                height={plotH + 26}
                fill="transparent"
              />

              {/* Layer 1: Wide soft ambient halo */}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected || isHovered ? 13 : 10.5}
                fill={haloColor}
              />
              {/* Layer 2: Translucent ring */}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected || isHovered ? 8.5 : 7}
                fill="none"
                stroke={coreLight}
                strokeOpacity={isSelected || isHovered ? 0.62 : 0.35}
                strokeWidth="1.2"
              />
              {/* Layer 3: Solid luminous core + bright center highlight */}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected || isHovered ? 5.6 : 4.7}
                fill={color}
                stroke="#0B1220"
                strokeWidth="1.6"
                style={{ filter: `drop-shadow(0 0 7px ${color})` }}
              />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected || isHovered ? 2.1 : 1.7}
                fill="#FFFFFF"
                fillOpacity={0.72}
              />

              {/* Dark-pill numeric badge */}
              {showLabel && (
                <g transform={`translate(${pt.x + placement.dx}, ${labelY})`}>
                  <rect
                    x={isDense ? -13 : -15}
                    y={-11.5}
                    width={isDense ? 26 : 30}
                    height={17}
                    rx="5"
                    fill={isSelected ? (isHit ? '#063325' : '#43111E') : '#0F192D'}
                    stroke={isSelected ? coreLight : '#334155'}
                    strokeOpacity={isSelected ? 0.92 : 0.72}
                    strokeWidth="0.95"
                  />
                  <text
                    x="0"
                    y="0.5"
                    textAnchor="middle"
                    fill="#F8FAFC"
                    fontSize={isDense ? '9.5' : '10.5'}
                    fontWeight="800"
                    className="tabular-nums"
                  >
                    {labelValue}
                  </text>
                </g>
              )}

              {/* X-axis opponent label */}
              <text
                x={pt.x}
                y={baselineBottomY + 20}
                textAnchor="middle"
                fill={isSelected ? '#34D399' : isHovered ? '#FFFFFF' : '#94A3B8'}
                fontSize={isDense ? '9' : '10.5'}
                fontWeight={isSelected ? '700' : '500'}
              >
                {xLbl}
              </text>
            </g>
          );
        })}

        {/* Projection luminous cyan multi-layer node + floating PROY. label */}
        <g>
          <circle cx={projX} cy={projY} r="15" fill="rgba(56,189,248,0.18)" />
          <circle
            cx={projX}
            cy={projY}
            r="9.5"
            fill="rgba(56,189,248,0.18)"
            stroke="#38BDF8"
            strokeOpacity="0.5"
            strokeWidth="1.2"
          />
          <circle
            cx={projX}
            cy={projY}
            r="6"
            fill="#38BDF8"
            stroke="#0B1220"
            strokeWidth="1.8"
            style={{ filter: 'drop-shadow(0 0 11px rgba(56,189,248,0.92))' }}
          />
          <circle cx={projX} cy={projY} r="2.2" fill="#FFFFFF" fillOpacity="0.82" />
          <g transform={`translate(${projX}, ${Math.max(14, projY - 35)})`}>
            <rect
              x="-21"
              y="-10"
              width="42"
              height="28"
              rx="6"
              fill="#07131E"
              fillOpacity="0.94"
              stroke="#38BDF8"
              strokeOpacity="0.55"
              strokeWidth="1"
            />
            <text
              x="0"
              y="0.5"
              textAnchor="middle"
              fill="#38BDF8"
              fontSize="8.5"
              fontWeight="800"
              letterSpacing="0.06em"
            >
              PROY.
            </text>
            <text
              x="0"
              y="13"
              textAnchor="middle"
              fill="#E0F2FE"
              fontSize="11.5"
              fontWeight="900"
              className="tabular-nums"
            >
              {projectionValue.toFixed(1)}
            </text>
          </g>
          <text
            x={projX}
            y={baselineBottomY + 20}
            textAnchor="middle"
            fill="#38BDF8"
            fontSize="10.5"
            fontWeight="700"
          >
            Proy.
          </text>
        </g>
      </svg>
    </div>
  );
};
