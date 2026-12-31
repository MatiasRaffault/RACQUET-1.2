import React, { useId } from 'react';
import type { MetricDefinition } from '../types/rapid';
import type { AccordionBarPoint } from '../engine/topIndexAccordionAnalytics';
import { formatReadableDateEs } from '../engine/physicalTelemetry';
import { computeSplineAxisTicks, getCompactOpponentLabel } from './topIndexTheme';

interface TopIndexNeonBarsChartProps {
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

function formatBarVal(val: number, def: MetricDefinition): string {
  if (def.format === 'pct' || def.format === 'pct1') return `${Math.round(val)}%`;
  if (def.format === 'int') return `${Math.round(val)}`;
  if (def.format === 'num2' || def.format === 'mult2') return val.toFixed(2);
  if (def.format === 'hours') return `${val.toFixed(1)}h`;
  return Number.isInteger(val) ? `${val}` : val.toFixed(1);
}

/**
 * Refined broadcast-grade vertical bar chart for Top Index.
 * - Ultra-subtle dashed horizontal gridlines
 * - Rounded-top columns (rx=5) with subtle vertical gradient fills
 * - Differentiated dashed semi-transparent PROY. column
 * - Fine dotted amber threshold line with right-aligned micro-badge
 */
export const TopIndexNeonBarsChart: React.FC<TopIndexNeonBarsChartProps> = ({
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
  const overGradId = `ti-bar-over-${uid}`;
  const underGradId = `ti-bar-under-${uid}`;
  const clipTopRadiusId = (idx: number) => `ti-bar-rx-${uid}-${idx}`;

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
  const baselineY = padTop + plotH;

  const span = Math.max(0.01, maxAxis - minAxis);
  const valueToY = (v: number) => {
    const clamped = Math.max(minAxis, Math.min(maxAxis, v));
    return padTop + (1 - (clamped - minAxis) / span) * plotH;
  };

  const yLine = Math.max(padTop + 8, Math.min(baselineY - 8, valueToY(threshold)));
  const yTicks = computeSplineAxisTicks(minAxis, maxAxis, 4);

  const totalSlots = bars.length + 1; // matches + PROY.
  const slotW = plotW / Math.max(1, totalSlots);
  const barW = Math.min(44, Math.max(10, slotW * 0.58));
  const isDense = bars.length >= 13;
  const showAllValues = bars.length <= 20;

  const projX = plotLeft + (bars.length + 0.5) * slotW;
  const projY = valueToY(projectionValue);
  const projH = Math.max(6, baselineY - projY);

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-auto block select-none overflow-visible"
        role="img"
        aria-label={`Gráfico de barras ${metricDef.label} sobre línea ${threshold.toFixed(1)}`}
        data-testid="top-index-neon-bars-chart"
      >
        <defs>
          <linearGradient id={overGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00F5B8" stopOpacity="0.88" />
            <stop offset="65%" stopColor="#00F5B8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#00F5B8" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id={underGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.88" />
            <stop offset="65%" stopColor="#F43F5E" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.06" />
          </linearGradient>
        </defs>

        {/* Ultra-subtle dashed horizontal gridlines + Y ticks */}
        {yTicks.map((tick) => {
          const y = valueToY(tick);
          return (
            <g key={`bar-tick-${tick}`}>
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

        {/* Vertical stylized rounded-top columns */}
        {bars.map((bar, idx) => {
          const cx = plotLeft + (idx + 0.5) * slotW;
          const x = cx - barW / 2;
          const topY = Math.max(padTop, valueToY(bar.value));
          const h = Math.max(6, baselineY - topY);
          const isHit = bar.isHit;
          const isSelected = selectedBarId === bar.matchId;
          const isHovered = hoveredBarId === bar.matchId;
          const active = isSelected || isHovered;
          const accentColor = isHit ? '#00F5B8' : '#F43F5E';
          const valueText = formatBarVal(bar.value, metricDef);
          const showLabel = showAllValues || active || idx === 0 || idx === bars.length - 1;
          const xLabel =
            bars.length >= 9 && bars.length <= 12
              ? getCompactOpponentLabel(bar.opponentShort, 13)
              : getCompactOpponentLabel(bar.opponentShort, bars.length);
          const labelY = Math.max(15, topY - 8);

          return (
            <g
              key={`neon-bar-${bar.matchId}-${idx}`}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`${formatReadableDateEs(bar.date, true)} vs ${bar.opponentName}: ${valueText}`}
              className="cursor-pointer focus:outline-none"
              onClick={(e) => {
                e.stopPropagation();
                onSelectBar(bar.matchId);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onSelectBar(bar.matchId);
                }
              }}
              onMouseEnter={() => onHoverBar(bar)}
              onMouseLeave={() => onHoverBar(null)}
              onFocus={() => onHoverBar(bar)}
              onBlur={() => onHoverBar(null)}
            >
              <clipPath id={clipTopRadiusId(idx)}>
                <rect x={x} y={topY} width={barW} height={h + 5} rx="5" />
              </clipPath>

              {/* Generous invisible hit area */}
              <rect
                x={cx - slotW / 2}
                y={padTop - 8}
                width={slotW}
                height={plotH + 34}
                fill="transparent"
              />

              {/* Subtle vertical gradient column */}
              <rect
                x={x}
                y={topY}
                width={barW}
                height={h}
                rx="5"
                fill={`url(#${isHit ? overGradId : underGradId})`}
                stroke={active ? accentColor : 'none'}
                strokeOpacity={active ? 0.85 : 0}
                strokeWidth={active ? 1.25 : 0}
                opacity={selectedBarId && !isSelected ? 0.58 : 1}
              />

              {/* Clean crisp top highlight bar */}
              <line
                x1={x + 2}
                x2={x + barW - 2}
                y1={topY + 1}
                y2={topY + 1}
                stroke={accentColor}
                strokeWidth="2"
                strokeLinecap="round"
                clipPath={`url(#${clipTopRadiusId(idx)})`}
                opacity={active ? 1 : 0.85}
              />

              {/* Numeric label above bar */}
              {showLabel && (
                <text
                  x={cx}
                  y={labelY}
                  textAnchor="middle"
                  fill={isSelected ? accentColor : '#F1F5F9'}
                  fontSize={isDense ? '9.5' : '11'}
                  fontWeight="700"
                  className="tabular-nums"
                  style={{
                    paintOrder: 'stroke',
                    stroke: '#0B1220',
                    strokeWidth: 3.5,
                    strokeLinejoin: 'round',
                  }}
                >
                  {valueText}
                </text>
              )}

              {/* X-axis opponent label */}
              <text
                x={cx}
                y={baselineY + 19}
                textAnchor="middle"
                fill={isSelected ? '#00F5B8' : isHovered ? '#FFFFFF' : '#64748B'}
                fontSize={isDense ? '8.8' : '10'}
                fontWeight={isSelected ? '700' : '500'}
              >
                {xLabel}
              </text>
            </g>
          );
        })}

        {/* Differentiated dashed semi-transparent PROY. column */}
        <g>
          <rect
            x={projX - barW / 2}
            y={projY}
            width={barW}
            height={projH}
            rx="5"
            fill="rgba(56,189,248,0.12)"
            stroke="rgba(56,189,248,0.72)"
            strokeWidth="1.25"
            strokeDasharray="4 3"
          />
          <text
            x={projX}
            y={Math.max(15, projY - 8)}
            textAnchor="middle"
            fill="#38BDF8"
            fontSize={isDense ? '9.5' : '11'}
            fontWeight="700"
            className="tabular-nums"
            style={{
              paintOrder: 'stroke',
              stroke: '#0B1220',
              strokeWidth: 3.5,
              strokeLinejoin: 'round',
            }}
          >
            {formatBarVal(projectionValue, metricDef)}
          </text>
          <text
            x={projX}
            y={baselineY + 19}
            textAnchor="middle"
            fill="#38BDF8"
            fontSize={isDense ? '8.8' : '10'}
            fontWeight="600"
          >
            PROY.
          </text>
        </g>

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
      </svg>
    </div>
  );
};
