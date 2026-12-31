import React, { useId } from 'react';
import type { MetricDefinition } from '../types/rapid';
import type { AccordionBarPoint } from '../engine/topIndexAccordionAnalytics';
import { computeSplineAxisTicks } from './topIndexTheme';

interface TopIndexRangeChartProps {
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

function formatRangeVal(val: number, def: MetricDefinition): string {
  if (def.format === 'pct' || def.format === 'pct1') return `${Math.round(val)}%`;
  if (def.format === 'int') return `${Math.round(val)}`;
  if (def.format === 'num2' || def.format === 'mult2') return val.toFixed(2);
  if (def.format === 'hours') return `${val.toFixed(1)}h`;
  return Number.isInteger(val) ? `${val}` : val.toFixed(1);
}

/**
 * Refined SVG range bar chart for "Temp" and "Hist" modes across Top Index & Players.
 * Matches TopIndexSplineChart & TopIndexNeonBarsChart styling 1:1.
 */
export const TopIndexRangeChart: React.FC<TopIndexRangeChartProps> = ({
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
  const hitGradId = `tir-hit-${uid}`;
  const missGradId = `tir-miss-${uid}`;

  const svgW = 680;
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

  const totalSlots = bars.length + 1;
  const slotW = plotW / Math.max(1, totalSlots);
  const barW = Math.min(34, Math.max(12, slotW * 0.56));
  const projX = plotLeft + (bars.length + 0.5) * slotW;
  const projY = valueToY(projectionValue);

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-auto block select-none overflow-visible"
        role="img"
        aria-label={`Distribución ${metricDef.label} sobre línea ${threshold.toFixed(1)}`}
      >
        <defs>
          <linearGradient id={hitGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00F5B8" stopOpacity="0.86" />
            <stop offset="65%" stopColor="#00F5B8" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#00F5B8" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id={missGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.86" />
            <stop offset="65%" stopColor="#F43F5E" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.06" />
          </linearGradient>
        </defs>

        {/* Ultra-subtle dashed horizontal gridlines & Y ticks */}
        {yTicks.map((tick) => {
          const y = valueToY(tick);
          return (
            <g key={`rtick-${tick}`}>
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

        {/* Range bars */}
        {bars.map((bar, idx) => {
          const cx = plotLeft + (idx + 0.5) * slotW;
          if (bar.hasData === false) {
            return (
              <g key={`empty-${bar.matchId}-${idx}`}>
                <line
                  x1={cx - Math.min(8, barW * 0.45)}
                  x2={cx + Math.min(8, barW * 0.45)}
                  y1={baselineBottomY - 2}
                  y2={baselineBottomY - 2}
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <text
                  x={cx}
                  y={baselineBottomY + 19}
                  textAnchor="middle"
                  fill="#475569"
                  fontSize="9.5"
                  fontWeight="500"
                >
                  {bar.opponentShort}
                </text>
              </g>
            );
          }

          const isSelected = selectedBarId === bar.matchId;
          const isHovered = hoveredBarId === bar.matchId;
          const topY = valueToY(bar.value);
          const barH = Math.max(6, baselineBottomY - topY);
          const hasWhisker =
            bar.min !== undefined &&
            bar.max !== undefined &&
            Math.abs(bar.max - bar.min) > 0.05;
          const whiskerTopY = hasWhisker ? valueToY(bar.max!) : topY;
          const whiskerBotY = hasWhisker ? valueToY(bar.min!) : topY;
          const crestColor = bar.isHit ? '#00F5B8' : '#F43F5E';
          const valueLabelY = Math.max(15, (hasWhisker ? whiskerTopY : topY) - 8);

          return (
            <g
              key={`rbar-${bar.matchId}-${idx}`}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`${bar.fullLabel}: ${formatRangeVal(bar.value, metricDef)}`}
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
              <rect
                x={cx - slotW / 2}
                y={padTop - 8}
                width={slotW}
                height={plotH + 34}
                fill="transparent"
              />

              {/* Rounded gradient column */}
              <rect
                x={cx - barW / 2}
                y={topY}
                width={barW}
                height={barH}
                rx="5"
                fill={`url(#${bar.isHit ? hitGradId : missGradId})`}
                stroke={isSelected || isHovered ? crestColor : 'none'}
                strokeWidth={isSelected || isHovered ? 1.25 : 0}
                opacity={selectedBarId && !isSelected ? 0.58 : 1}
              />

              {/* Crisp top crest */}
              <line
                x1={cx - barW / 2 + 2}
                x2={cx + barW / 2 - 2}
                y1={topY + 1}
                y2={topY + 1}
                stroke={crestColor}
                strokeWidth="2"
                strokeLinecap="round"
              />

              {/* Subtle Mín–Máx whisker */}
              {hasWhisker && (
                <g opacity={isSelected || isHovered ? 0.92 : 0.52}>
                  <line
                    x1={cx}
                    x2={cx}
                    y1={whiskerTopY}
                    y2={whiskerBotY}
                    stroke="#E2E8F0"
                    strokeWidth="1.2"
                  />
                  <circle cx={cx} cy={whiskerTopY} r="2.2" fill="#F8FAFC" />
                  <circle cx={cx} cy={whiskerBotY} r="2" fill="#CBD5E1" />
                </g>
              )}

              {(bars.length <= 10 || isSelected || isHovered) && (
                <text
                  x={cx}
                  y={valueLabelY}
                  textAnchor="middle"
                  fill={isSelected ? crestColor : '#F1F5F9'}
                  fontSize="10"
                  fontWeight="700"
                  className="tabular-nums"
                  style={{
                    paintOrder: 'stroke',
                    stroke: '#0B1220',
                    strokeWidth: 3.5,
                    strokeLinejoin: 'round',
                  }}
                >
                  {formatRangeVal(bar.value, metricDef)}
                </text>
              )}

              <text
                x={cx}
                y={baselineBottomY + 19}
                textAnchor="middle"
                fill={isSelected ? '#00F5B8' : isHovered ? '#FFFFFF' : '#64748B'}
                fontSize={bars.length > 10 ? '9' : '10'}
                fontWeight={isSelected ? '700' : '500'}
              >
                {bar.opponentShort}
              </text>
            </g>
          );
        })}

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

        {/* Dashed semi-transparent PROY. column */}
        <g>
          <rect
            x={projX - barW / 2}
            y={projY}
            width={barW}
            height={Math.max(8, baselineBottomY - projY)}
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
            fontSize="10"
            fontWeight="600"
          >
            PROY.
          </text>
        </g>
      </svg>
    </div>
  );
};
