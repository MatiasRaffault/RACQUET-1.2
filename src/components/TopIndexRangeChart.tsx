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
 * Broadcast-grade SVG range bar chart for Top Index "Temp" and "Hist" modes.
 * Matches TopIndexSplineChart styling: Y ticks, amber threshold pill & laser line,
 * glowing gradient average bars with bright crest caps, Mín–Máx whiskers, and PROY. column.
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
  const projGradId = `tir-proj-${uid}`;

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
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.82" />
            <stop offset="55%" stopColor="#059669" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#064E3B" stopOpacity="0.16" />
          </linearGradient>
          <linearGradient id={missGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.82" />
            <stop offset="55%" stopColor="#E11D48" stopOpacity="0.44" />
            <stop offset="100%" stopColor="#4C0519" stopOpacity="0.16" />
          </linearGradient>
          <linearGradient id={projGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.04" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines & Y ticks */}
        {yTicks.map((tick, idx) => {
          const y = valueToY(tick);
          return (
            <g key={`rtick-${tick}`}>
              <line
                x1={plotLeft - 6}
                x2={svgW - padRight}
                y1={y}
                y2={y}
                stroke={idx === 0 ? '#334155' : '#1E293B'}
                strokeOpacity={idx === 0 ? 0.72 : 0.58}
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
                  stroke="#334155"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <text
                  x={cx}
                  y={baselineBottomY + 20}
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize="10"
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
          const crestColor = bar.isHit ? '#6EE7B7' : '#FDA4AF';
          const valueLabelY = Math.max(14, (hasWhisker ? whiskerTopY : topY) - 10);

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
                y={padTop}
                width={slotW}
                height={plotH + 26}
                fill="transparent"
              />

              {(isSelected || isHovered) && (
                <rect
                  x={cx - barW / 2 - 4}
                  y={padTop - 2}
                  width={barW + 8}
                  height={plotH + 4}
                  rx="6"
                  fill={isSelected ? 'rgba(16,185,129,0.08)' : 'rgba(255,255,255,0.04)'}
                />
              )}

              {/* Gradient average bar */}
              <rect
                x={cx - barW / 2}
                y={topY}
                width={barW}
                height={barH}
                rx="5"
                fill={`url(#${bar.isHit ? hitGradId : missGradId})`}
                stroke={isSelected ? crestColor : 'none'}
                strokeWidth={isSelected ? 1.4 : 0}
              />

              {/* Bright top crest */}
              <line
                x1={cx - barW / 2 + 2}
                x2={cx + barW / 2 - 2}
                y1={topY + 1}
                y2={topY + 1}
                stroke={crestColor}
                strokeWidth="2.2"
                strokeLinecap="round"
                style={{
                  filter: `drop-shadow(0 0 6px ${
                    bar.isHit ? 'rgba(16,185,129,0.75)' : 'rgba(244,63,94,0.75)'
                  })`,
                }}
              />

              {/* Subtle Mín–Máx whisker */}
              {hasWhisker && (
                <g opacity={isSelected || isHovered ? 0.95 : 0.65}>
                  <line
                    x1={cx}
                    x2={cx}
                    y1={whiskerTopY}
                    y2={whiskerBotY}
                    stroke="#E2E8F0"
                    strokeWidth="1.4"
                  />
                  <circle cx={cx} cy={whiskerTopY} r="2.6" fill="#F8FAFC" />
                  <circle cx={cx} cy={whiskerBotY} r="2.2" fill="#CBD5E1" />
                </g>
              )}

              {/* Crisp numeric label on active/hover or non-crowded bars */}
              {(bars.length <= 10 || isSelected || isHovered) && (
                <text
                  x={cx}
                  y={valueLabelY}
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize="9.8"
                  fontWeight="800"
                  className="tabular-nums"
                >
                  {formatRangeVal(bar.value, metricDef)}
                </text>
              )}

              <text
                x={cx}
                y={baselineBottomY + 20}
                textAnchor="middle"
                fill={isSelected ? '#34D399' : isHovered ? '#FFFFFF' : '#94A3B8'}
                fontSize={bars.length > 10 ? '9.2' : '10.2'}
                fontWeight={isSelected ? '700' : '500'}
              >
                {bar.opponentShort}
              </text>
            </g>
          );
        })}

        {/* Amber horizontal threshold line */}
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

        {/* Amber LÍNEA pill */}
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

        {/* Dashed cyan PROY. column */}
        <g>
          <rect
            x={projX - barW / 2}
            y={projY}
            width={barW}
            height={Math.max(8, baselineBottomY - projY)}
            rx="6"
            fill={`url(#${projGradId})`}
            stroke="#38BDF8"
            strokeOpacity="0.82"
            strokeWidth="1.25"
            strokeDasharray="4 3"
          />
          <g transform={`translate(${projX}, ${Math.max(14, projY - 30)})`}>
            <rect
              x="-21"
              y="-10"
              width="42"
              height="27"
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
              y="12.5"
              textAnchor="middle"
              fill="#E0F2FE"
              fontSize="11"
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
            fontSize="10.2"
            fontWeight="700"
          >
            Proy.
          </text>
        </g>
      </svg>
    </div>
  );
};
