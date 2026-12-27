import React from 'react';
import { TrendingDown, Trophy } from 'lucide-react';
import type { ComputedPlayerRow, FilterState, MetricDefinition } from '../types/rapid';
import { formatRankingMetricValue } from '../engine/metricsCatalog';
import { clamp } from '../engine/analyticsEngine';
import { CountryFlag } from './CountryFlag';
import { PlayerPortrait } from './PlayerPortrait';
import { TourHoloBadge } from './TourHoloBadge';
import { InfoTooltip } from './InfoTooltip';
import { getDeltaGlossary, getPeriodLabel } from '../data/metricsGlossary';

interface PodiumTop3Props {
  podium: ComputedPlayerRow[];
  metricDef: MetricDefinition;
  filters: FilterState;
  onSelectPlayer: (playerId: string) => void;
}

const RANK_ACCENTS = [
  {
    gradStart: '#CBFF00',
    gradEnd: '#00F5B8',
    glowColor: 'rgba(0, 245, 184, 0.35)',
    badgeBorder: 'border-[#FFB800]/55',
    badgeBg: 'bg-[#0B1120]/90',
    badgeText: 'text-[#FFB800]',
    contextBorder: 'border-[#00F5B8]/45',
    contextText: 'text-[#00F5B8]',
  },
  {
    gradStart: '#00F5B8',
    gradEnd: '#008BFF',
    glowColor: 'rgba(0, 139, 255, 0.35)',
    badgeBorder: 'border-[#008BFF]/55',
    badgeBg: 'bg-[#0B1120]/90',
    badgeText: 'text-[#38BDF8]',
    contextBorder: 'border-[#008BFF]/45',
    contextText: 'text-[#38BDF8]',
  },
  {
    gradStart: '#008BFF',
    gradEnd: '#38BDF8',
    glowColor: 'rgba(56, 189, 248, 0.32)',
    badgeBorder: 'border-[#FF6800]/55',
    badgeBg: 'bg-[#0B1120]/90',
    badgeText: 'text-[#FFA15C]',
    contextBorder: 'border-[#FF6800]/45',
    contextText: 'text-[#FFA15C]',
  },
];

const WORST_ACCENTS = [
  {
    gradStart: '#FF4D4D',
    gradEnd: '#FF6800',
    glowColor: 'rgba(255, 77, 77, 0.38)',
    badgeBorder: 'border-[#FF4D4D]/60',
    badgeBg: 'bg-[#0B1120]/90',
    badgeText: 'text-[#FF6B6B]',
    contextBorder: 'border-[#FF4D4D]/50',
    contextText: 'text-[#FF6B6B]',
  },
  {
    gradStart: '#FF6800',
    gradEnd: '#F59E0B',
    glowColor: 'rgba(255, 104, 0, 0.34)',
    badgeBorder: 'border-[#FF6800]/55',
    badgeBg: 'bg-[#0B1120]/90',
    badgeText: 'text-[#FFA15C]',
    contextBorder: 'border-[#FF6800]/45',
    contextText: 'text-[#FFA15C]',
  },
  {
    gradStart: '#F59E0B',
    gradEnd: '#FBBF24',
    glowColor: 'rgba(245, 158, 11, 0.28)',
    badgeBorder: 'border-[#F59E0B]/55',
    badgeBg: 'bg-[#0B1120]/90',
    badgeText: 'text-[#FCD34D]',
    contextBorder: 'border-[#F59E0B]/45',
    contextText: 'text-[#FCD34D]',
  },
];

function getPeriodShortLabel(period: FilterState['period']): string {
  switch (period) {
    case 'SEASON':
      return 'Temp.';
    case 'ALL':
      return 'Hist.';
    default:
      return period;
  }
}

function getSurfaceShortLabel(surface: FilterState['surface']): string {
  return surface === 'All' ? 'Todas' : surface;
}

export const PodiumTop3: React.FC<PodiumTop3Props> = ({
  podium,
  metricDef,
  filters,
  onSelectPlayer,
}) => {
  if (podium.length === 0) {
    return (
      <div className="w-full rounded-2xl border border-white/10 bg-[#0B1120] p-8 text-center text-sm text-[#94A3B8]">
        No hay jugadores que cumplan el filtro actual para el Podio Top 3.
      </div>
    );
  }

  const isWorst = filters.sortOrder === 'WORST';
  const periodLabel = getPeriodShortLabel(filters.period);
  const surfaceLabel = getSurfaceShortLabel(filters.surface);

  return (
    <section
      aria-label={isWorst ? 'Peores 3 del ranking' : 'Podio Top 3'}
      className="grid grid-cols-1 lg:grid-cols-3 gap-4 w-full"
    >
      {podium.map((row, idx) => {
        const accent = (isWorst ? WORST_ACCENTS : RANK_ACCENTS)[idx] ?? RANK_ACCENTS[0];
        const rankLabel = isWorst ? `PEOR ${idx + 1}` : `TOP ${idx + 1}`;
        const value = row.activeMetricValue;
        const formattedValue = formatRankingMetricValue(value, metricDef.format, filters.mode);
        const delta = row.activeMetricDelta;
        const isDeltaPositive = metricDef.sortDir === 'asc' ? delta <= 0 : delta >= 0;
        const deltaSign = delta >= 0 ? '+' : '';
        const deltaArrow = delta >= 0 ? '▲' : '▼';

        // Tuned 94px thick radial gauge so top-right ATP logo + #rank stack has crisp zero-overlap clearance
        const size = 94;
        const cx = 47;
        const cy = 47;
        const radius = 41.5;
        const strokeWidth = 9.5;
        const circumference = 2 * Math.PI * radius;
        const maxRef = metricDef.ringMax ?? Math.max(Math.abs(value ?? 1) * 1.2, 1);
        const ratio =
          value === null
            ? 0
            : metricDef.isHandicap
            ? clamp((value + maxRef) / (maxRef * 2), 0.1, 0.94)
            : metricDef.sortDir === 'asc'
            ? clamp(1 - Math.abs(value) / (maxRef * 1.2), 0.15, 0.94)
            : clamp(Math.abs(value) / maxRef, 0.14, 0.94);
        const dashOffset = circumference * (1 - ratio);
        const gaugeGradId = `podium-gauge-grad-${idx}-${row.player.playerId.replace(/[^a-zA-Z0-9]/g, '')}`;

        return (
          <article
            key={row.player.playerId}
            onClick={() => onSelectPlayer(row.player.playerId)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectPlayer(row.player.playerId);
              }
            }}
            tabIndex={0}
            role="button"
            aria-label={`Ver detalle de ${row.player.officialName}, ${isWorst ? `peor puesto ${idx + 1}` : `puesto ${idx + 1}`} en ${metricDef.label}`}
            className="group relative h-[215px] rounded-2xl overflow-hidden bg-[#0B1120] border border-white/10 hover:border-white/25 flex items-stretch cursor-pointer transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00F5B8]"
          >
            {/* EXACT v2.4 SVG 4-BAND DIAGONAL RIBBON (Dark Top-Left Corner + Dark Right 48%) */}
            <svg
              viewBox="0 0 520 215"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full z-0 pointer-events-none"
              aria-hidden="true"
            >
              <polygon points="0,128 148,0 198,0 0,175" fill="#FF6800" />
              <polygon points="0,175 198,0 248,0 18,215 0,215" fill="#CBFF00" />
              <polygon points="18,215 248,0 298,0 74,215" fill="#00F5B8" />
              <polygon points="74,215 298,0 348,0 130,215" fill="#008BFF" />
            </svg>

            {/* Player portrait anchored bottom-left (90% height, head + upper torso) */}
            <PlayerPortrait player={row.player} variant="podium" />

            {/* Top-left floating rank badge (clean over dark top-left corner) */}
            <span
              className={`absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${accent.badgeBorder} ${accent.badgeBg} text-[10px] font-semibold tracking-wider uppercase pointer-events-none ${accent.badgeText}`}
            >
              {isWorst ? (
                <TrendingDown className="w-2.5 h-2.5 shrink-0" />
              ) : (
                <Trophy className="w-2.5 h-2.5 shrink-0" />
              )}
              <span>
                {rankLabel} · #{idx + 1} {metricDef.shortLabel.toUpperCase()}
              </span>
            </span>

            {/* Top-right holographic ATP / WTA authenticity seal with Official Ranking directly beneath */}
            <div className="absolute top-2 right-2 z-30 flex flex-col items-end gap-1">
              <TourHoloBadge tour={row.player.tour} size="sm" />
              <span
                className="font-mono text-xs font-bold text-white/85 tabular-nums leading-none text-right pr-0.5 pointer-events-none drop-shadow-[0_1px_3px_rgba(6,9,18,0.9)]"
                title={`Ranking ${row.player.tour} oficial`}
              >
                #{row.player.latestRank}
              </span>
            </div>

            {/* RIGHT SIDE: Centered Data Cluster — Thick Radial Gauge + Highlighted Context + Prominent Delta */}
            <div className="w-[57%] ml-auto h-full flex flex-col items-center justify-center gap-1 pl-1 pr-5 pt-7 pb-2 z-20 relative text-center min-w-0">
              {/* 94px x 94px Thick Radial Gauge SVG (r=41.5, strokeWidth=9.5) */}
              <div
                className="relative w-[94px] h-[94px] flex items-center justify-center shrink-0"
                style={{ filter: `drop-shadow(0 0 10px ${accent.glowColor})` }}
              >
                <svg
                  viewBox={`0 0 ${size} ${size}`}
                  className="w-full h-full -rotate-90"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id={gaugeGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={accent.gradStart} />
                      <stop offset="100%" stopColor={accent.gradEnd} />
                    </linearGradient>
                  </defs>
                  {/* Circular track */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill="rgba(11,17,32,0.86)"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth={strokeWidth}
                  />
                  {/* Active gradient arc */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill="none"
                    stroke={`url(#${gaugeGradId})`}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.16,1,0.3,1)' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                  <span className="text-[23px] font-extrabold text-[#F8FAFC] tabular-nums leading-none tracking-tight">
                    {formattedValue}
                  </span>
                  <span className="mt-0.5 text-[9px] font-medium text-[#94A3B8] leading-tight truncate max-w-[66px]">
                    {metricDef.unitLabel}
                  </span>
                </div>
              </div>

              {/* 1) Flag + Player Name (14px Bold) */}
              <div className="flex items-center justify-center gap-1.5 max-w-full min-w-0 mt-0.5">
                <CountryFlag code={row.player.nationality} />
                <span className="text-[14px] font-bold text-[#F8FAFC] leading-tight truncate tracking-tight">
                  {row.player.officialName}
                </span>
              </div>

              {/* 2) Highlighted Context Capsule: #1 Aces - U10 - Hard */}
              <div
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#111C31] border ${accent.contextBorder} text-[10.5px] font-bold whitespace-nowrap max-w-full tabular-nums shadow-sm`}
              >
                <span className={accent.contextText}>
                  {isWorst ? `Peor #${idx + 1}` : `#${idx + 1}`} {metricDef.shortLabel}
                </span>
                <span className="text-slate-500 font-normal">-</span>
                <span className="text-[#F8FAFC]">{periodLabel}</span>
                <span className="text-slate-500 font-normal">-</span>
                <span className="text-[#F8FAFC]">{surfaceLabel}</span>
              </div>

              {/* 3) Prominent Delta Badge + Sample Count */}
              <div className="flex items-center justify-center gap-1.5 mt-0.5 whitespace-nowrap max-w-full">
                {(() => {
                  const deltaPeriod = getPeriodLabel(filters.period, row.matchesInWindow);
                  const deltaGlossary = getDeltaGlossary(filters.period, row.matchesInWindow);
                  return (
                    <span
                      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md border text-[11px] font-extrabold tabular-nums shrink-0 shadow-sm ${
                        isDeltaPositive
                          ? 'bg-[#00F5B8]/20 border-[#00F5B8]/55 text-[#00F5B8]'
                          : 'bg-[#FF4D4D]/20 border-[#FF4D4D]/55 text-[#FF6B6B]'
                      }`}
                      title={`Delta ${deltaPeriod.short} (${row.u5AvgForMetric.toFixed(1)}) vs Media Base (${row.baselineAvgForMetric.toFixed(1)})`}
                    >
                      <span>{deltaArrow}</span>
                      <span>
                        {deltaSign}
                        {delta.toFixed(1)}
                      </span>
                      <InfoTooltip
                        title={deltaGlossary.title}
                        description={deltaGlossary.description}
                        formulaOrRule={deltaGlossary.formulaOrRule}
                        marketsOrInsight={deltaGlossary.marketsOrInsight}
                        iconClassName="w-3 h-3"
                        className="ml-0.5"
                      />
                    </span>
                  );
                })()}
                <span className="text-[10px] text-[#94A3B8] font-medium tabular-nums">
                  vs media · {row.matchesInWindow} part.
                </span>
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
};
