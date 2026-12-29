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
 * OPCIÓN 1 SVG vertical neon bars chart for Top Index.
 * - Emerald->Sky OVER bars with #34D399 top cap
 * - Coral->Orange UNDER bars with #FDA4AF top cap
 * - Dashed sky-blue ghost PROY. column
 * - Glowing amber threshold line + dedicated left gutter pill so it never overlaps Y-axis or bar #0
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
  const overGlowId = `ti-bar-over-glow-${uid}`;
  const underGlowId = `ti-bar-under-glow-${uid}`;

  const svgW = 540;
  const svgH = 216;
  const thresholdLabel = `↕ ${threshold.toFixed(1)}`;
  const pillW = Math.max(46, Math.min(72, thresholdLabel.length * 6.4 + 14));
  const yAxisX = 24;
  const pillX = 30;
  const plotLeft = pillX + pillW + 10;
  const padRight = 10;
  const padTop = 30;
  const padBottom = 26;
  const plotW = svgW - plotLeft - padRight;
  const plotH = svgH - padTop - padBottom;
  const baselineY = padTop + plotH;

  const span = Math.max(0.01, maxAxis - minAxis);
  const valueToY = (v: number) => {
    const clamped = Math.max(minAxis, Math.min(maxAxis, v));
    return padTop + (1 - (clamped - minAxis) / span) * plotH;
  };

  const yLine = Math.max(padTop + 6, Math.min(baselineY - 6, valueToY(threshold)));
  const yTicks = computeSplineAxisTicks(minAxis, maxAxis, 4);

  const totalSlots = bars.length + 1; // matches + PROY.
  const slotW = plotW / Math.max(1, totalSlots);
  const barW = Math.min(44, Math.max(10, slotW * 0.62));
  const isDense = bars.length >= 13;
  const showAllValues = bars.length <= 15;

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
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.96" />
            <stop offset="52%" stopColor="#0EA5E9" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#064E3B" stopOpacity="0.22" />
          </linearGradient>
          <linearGradient id={underGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.96" />
            <stop offset="52%" stopColor="#F97316" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#881337" stopOpacity="0.22" />
          </linearGradient>
          <filter id={overGlowId} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#10B981" floodOpacity="0.45" />
          </filter>
          <filter id={underGlowId} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#F43F5E" floodOpacity="0.45" />
          </filter>
        </defs>

        {/* Horizontal dashed Y gridlines + ticks */}
        {yTicks.map((tick, idx) => {
          const y = valueToY(tick);
          const isBase = idx === 0;
          return (
            <g key={`bar-tick-${tick}`}>
              <line
                x1={plotLeft - 4}
                x2={svgW - padRight}
                y1={y}
                y2={y}
                stroke={isBase ? '#334155' : '#1E293B'}
                strokeDasharray={isBase ? undefined : '3 3'}
                strokeOpacity={isBase ? 0.85 : 0.78}
                strokeWidth="1"
              />
              <text
                x={yAxisX}
                y={y + 3.5}
                textAnchor="end"
                fill="#64748B"
                fontSize="10"
                fontWeight="600"
                className="tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Vertical neon bars */}
        {bars.map((bar, idx) => {
          const cx = plotLeft + (idx + 0.5) * slotW;
          const x = cx - barW / 2;
          const topY = Math.max(padTop, valueToY(bar.value));
          const h = Math.max(6, baselineY - topY);
          const isHit = bar.isHit;
          const isSelected = selectedBarId === bar.matchId;
          const isHovered = hoveredBarId === bar.matchId;
          const active = isSelected || isHovered;
          const capColor = isHit ? '#34D399' : '#FDA4AF';
          const valueText = formatBarVal(bar.value, metricDef);
          const showLabel = showAllValues || active || idx === 0 || idx === bars.length - 1;
          const xLabel =
            bars.length >= 9 && bars.length <= 12
              ? getCompactOpponentLabel(bar.opponentShort, 13)
              : getCompactOpponentLabel(bar.opponentShort, bars.length);
          const strokeColor = isSelected
            ? isHit
              ? '#6EE7B7'
              : '#FDA4AF'
            : isHovered
            ? '#F8FAFC'
            : isHit
            ? '#10B981'
            : '#F43F5E';
          const rawLabelY = Math.max(12, topY - 7);
          const labelY =
            Math.abs(rawLabelY - yLine) < 9 ? Math.max(12, yLine - 10) : rawLabelY;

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
              {/* Generous invisible hit column */}
              <rect
                x={cx - slotW / 2}
                y={padTop - 16}
                width={slotW}
                height={plotH + 38}
                fill="transparent"
              />

              {/* Subtle selected/hover vertical lane */}
              {active && (
                <rect
                  x={cx - barW / 2 - 4}
                  y={padTop}
                  width={barW + 8}
                  height={plotH}
                  rx="6"
                  fill={isHit ? 'rgba(16,185,129,0.08)' : 'rgba(244,63,94,0.08)'}
                />
              )}

              {/* Gradient neon bar body */}
              <rect
                x={x}
                y={topY}
                width={barW}
                height={h}
                rx="5"
                fill={`url(#${isHit ? overGradId : underGradId})`}
                stroke={strokeColor}
                strokeOpacity={active ? 0.95 : 0.45}
                strokeWidth={active ? 1.4 : 0.9}
                filter={active ? `url(#${isHit ? overGlowId : underGlowId})` : undefined}
              />

              {/* Luminous top cap highlight */}
              <rect
                x={x + Math.min(3, barW * 0.12)}
                y={topY + 1}
                width={Math.max(4, barW - Math.min(6, barW * 0.24))}
                height="2.6"
                rx="1.3"
                fill={capColor}
                fillOpacity={active ? 1 : 0.92}
              />

              {/* Numeric value above bar */}
              {showLabel && (
                <text
                  x={cx}
                  y={labelY}
                  textAnchor="middle"
                  fill={isSelected ? capColor : '#F8FAFC'}
                  fontSize={isDense ? '9.5' : '11'}
                  fontWeight="700"
                  className="tabular-nums"
                >
                  {valueText}
                </text>
              )}

              {/* Opponent X-axis label */}
              <text
                x={cx}
                y={baselineY + 18}
                textAnchor="middle"
                fill={isSelected ? '#34D399' : isHovered ? '#FFFFFF' : '#94A3B8'}
                fontSize={isDense ? '8.5' : '10'}
                fontWeight={isSelected ? '700' : '500'}
              >
                {xLabel}
              </text>
            </g>
          );
        })}

        {/* Ghost dashed sky-blue PROY. column */}
        {(() => {
          const projAnchorY = Math.min(projY, Math.abs(projY - yLine) < 28 ? yLine : projY);
          const badgeY = Math.max(12, projAnchorY - 22);
          return (
            <g>
              <rect
                x={projX - barW / 2}
                y={projY}
                width={barW}
                height={projH}
                rx="5"
                fill="rgba(14,165,233,0.14)"
                stroke="#38BDF8"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              <g transform={`translate(${projX}, ${badgeY})`}>
                <rect
                  x="-20"
                  y="-11"
                  width="40"
                  height="26"
                  rx="5"
                  fill="#07131E"
                  fillOpacity="0.96"
                  stroke="#38BDF8"
                  strokeOpacity="0.58"
                  strokeWidth="1"
                />
                <text
                  x="0"
                  y="-1"
                  textAnchor="middle"
                  fill="#38BDF8"
                  fontSize="7.8"
                  fontWeight="800"
                  letterSpacing="0.05em"
                >
                  PROY.
                </text>
                <text
                  x="0"
                  y="10.5"
                  textAnchor="middle"
                  fill="#E2E8F0"
                  fontSize={isDense ? '9.5' : '10.5'}
                  fontWeight="800"
                  className="tabular-nums"
                >
                  {formatBarVal(projectionValue, metricDef)}
                </text>
              </g>
              <text
                x={projX}
                y={baselineY + 18}
                textAnchor="middle"
                fill="#38BDF8"
                fontSize={isDense ? '8.5' : '10'}
                fontWeight="700"
              >
                PROY.
              </text>
            </g>
          );
        })()}

        {/* Glowing amber horizontal threshold line (stops cleanly at dedicated left gutter) */}
        <line
          x1={pillX + pillW}
          x2={svgW - padRight}
          y1={yLine}
          y2={yLine}
          stroke="#F59E0B"
          strokeWidth="2"
          style={{ filter: 'drop-shadow(0 0 8px rgba(245,158,11,0.75))' }}
        />

        {/* Dedicated left gutter amber threshold pill (never overlaps Y-axis or bar #0) */}
        <g transform={`translate(${pillX}, ${yLine - 10})`}>
          <rect
            x="0"
            y="0"
            width={pillW}
            height="20"
            rx="6"
            fill="#0D1526"
            stroke="#F59E0B"
            strokeOpacity="0.78"
            strokeWidth="1.2"
            style={{ filter: 'drop-shadow(0 0 6px rgba(245,158,11,0.35))' }}
          />
          <text
            x={pillW / 2}
            y="13.5"
            textAnchor="middle"
            fill="#FBBF24"
            fontSize="10.5"
            fontWeight="800"
            className="tabular-nums"
          >
            {thresholdLabel}
          </text>
        </g>
      </svg>
    </div>
  );
};
