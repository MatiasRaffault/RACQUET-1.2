import React from 'react';
import { Trophy } from 'lucide-react';
import type { ComputedPlayerRow, FilterState, MetricDefinition, RapidTour } from '../types/rapid';
import { formatRankingMetricValue } from '../engine/metricsCatalog';
import { clamp } from '../engine/analyticsEngine';
import { CountryFlag } from './CountryFlag';
import { PlayerPortrait } from './PlayerPortrait';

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

/** Crisp inline SVG ATP Tour / WTA official-style logo mark */
const TourLogoBadge: React.FC<{ tour: RapidTour }> = ({ tour }) => {
  if (tour === 'WTA') {
    return (
      <div
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-gradient-to-r from-[#5B21B6] to-[#9333EA] border border-white/25 shadow-[0_2px_8px_rgba(147,51,234,0.4)]"
        aria-label="Logo WTA"
      >
        <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
          <circle cx="9" cy="9" r="7.5" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" />
          <path d="M2.5 11.5C5.8 9.2 9.2 9.2 15.5 6.5" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="12.2" cy="5.2" r="1.4" fill="#E9D5FF" />
        </svg>
        <span className="text-[10px] font-black tracking-[0.06em] text-white leading-none">
          WTA
        </span>
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-1 px-1.5 py-[3px] rounded-[5px] bg-gradient-to-r from-[#00337C] via-[#0057B8] to-[#008BFF] border border-white/25 shadow-[0_2px_8px_rgba(0,139,255,0.45)]"
      aria-label="Logo ATP Tour"
    >
      <svg viewBox="0 0 22 18" className="w-3.5 h-3 shrink-0" aria-hidden="true">
        {/* Stylized ATP dynamic arc + tennis court silhouette */}
        <path
          d="M1.5 13.5C5.5 9.2 11.5 4.2 19.5 3.2"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M3.5 15.5C8.2 12.2 13.2 8.2 20.5 7.4"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="15.5" cy="12.8" r="2.1" fill="#CBFF00" />
      </svg>
      <div className="flex flex-col leading-none">
        <span className="text-[9.5px] font-black tracking-[0.05em] text-white leading-none">
          ATP
        </span>
        <span className="text-[5px] font-bold tracking-[0.12em] text-sky-200 uppercase leading-none mt-[1px]">
          TOUR
        </span>
      </div>
    </div>
  );
};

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

  const periodLabel = getPeriodShortLabel(filters.period);
  const surfaceLabel = getSurfaceShortLabel(filters.surface);

  return (
    <section aria-label="Podio Top 3" className="grid grid-cols-1 lg:grid-cols-3 gap-4 w-full">
      {podium.map((row, idx) => {
        const accent = RANK_ACCENTS[idx] ?? RANK_ACCENTS[0];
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
            aria-label={`Ver detalle de ${row.player.officialName}, puesto ${idx + 1} en ${metricDef.label}`}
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
              <Trophy className="w-2.5 h-2.5 shrink-0" />
              <span>
                TOP {idx + 1} · #{idx + 1} {metricDef.shortLabel.toUpperCase()}
              </span>
            </span>

            {/* Top-right ATP / WTA original-style logo with Official Ranking directly beneath */}
            <div className="absolute top-2 right-2 z-20 flex flex-col items-end gap-[3px] pointer-events-none">
              <TourLogoBadge tour={row.player.tour} />
              <span
                className="inline-flex items-center px-1.5 py-[2px] rounded-[4px] bg-[#0F172A]/95 border border-white/25 text-[10.5px] font-extrabold text-[#F8FAFC] tabular-nums leading-none shadow-sm"
                title={`Ranking ${row.player.tour} oficial`}
              >
                #{row.player.latestRank}
              </span>
            </div>

            {/* RIGHT SIDE: Centered Data Cluster — Thick Radial Gauge + Highlighted Context + Prominent Delta */}
            <div className="w-[57%] ml-auto h-full flex flex-col items-center justify-center gap-1 pl-1 pr-6 pt-3 pb-2 z-20 relative text-center min-w-0">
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
                  #{idx + 1} {metricDef.shortLabel}
                </span>
                <span className="text-slate-500 font-normal">-</span>
                <span className="text-[#F8FAFC]">{periodLabel}</span>
                <span className="text-slate-500 font-normal">-</span>
                <span className="text-[#F8FAFC]">{surfaceLabel}</span>
              </div>

              {/* 3) Prominent Delta Badge + Sample Count */}
              <div className="flex items-center justify-center gap-1.5 mt-0.5 whitespace-nowrap max-w-full">
                <span
                  className={`inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-md border text-[11px] font-extrabold tabular-nums shrink-0 shadow-sm ${
                    isDeltaPositive
                      ? 'bg-[#00F5B8]/20 border-[#00F5B8]/55 text-[#00F5B8]'
                      : 'bg-[#FF4D4D]/20 border-[#FF4D4D]/55 text-[#FF6B6B]'
                  }`}
                  title={`Delta U5 (${row.u5AvgForMetric.toFixed(1)}) vs Media Base (${row.baselineAvgForMetric.toFixed(1)})`}
                >
                  <span>{deltaArrow}</span>
                  <span>
                    {deltaSign}
                    {delta.toFixed(1)}
                  </span>
                </span>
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
