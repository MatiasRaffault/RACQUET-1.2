import React from 'react';
import { Trophy } from 'lucide-react';
import type { ComputedPlayerRow, FilterState, MetricDefinition } from '../types/rapid';
import { formatRankingMetricValue } from '../engine/metricsCatalog';
import { clamp, formatUnifiedSampleChip } from '../engine/analyticsEngine';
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
    ringColor: '#00F5B8',
    badgeBorder: 'border-[#CBFF00]/50',
    badgeBg: 'bg-[#060912]/80',
    badgeText: 'text-[#CBFF00]',
    stripeClass: 'racquet-diagonal-stripes',
  },
  {
    ringColor: '#008BFF',
    badgeBorder: 'border-[#008BFF]/50',
    badgeBg: 'bg-[#060912]/80',
    badgeText: 'text-[#38BDF8]',
    stripeClass: 'racquet-diagonal-stripes-alt-2',
  },
  {
    ringColor: '#FF6800',
    badgeBorder: 'border-[#FF6800]/50',
    badgeBg: 'bg-[#060912]/80',
    badgeText: 'text-[#FFA15C]',
    stripeClass: 'racquet-diagonal-stripes-alt-3',
  },
];

export const PodiumTop3: React.FC<PodiumTop3Props> = ({
  podium,
  metricDef,
  filters,
  onSelectPlayer,
}) => {
  if (podium.length === 0) {
    return (
      <div className="w-full rounded-2xl border border-white/10 bg-[#0E1729] p-8 text-center text-sm text-[#94A3B8]">
        No hay jugadores que cumplan el filtro actual para el Podio Top 3.
      </div>
    );
  }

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

        // Radial ring SVG math
        const radius = 38;
        const circumference = 2 * Math.PI * radius;
        const maxRef = metricDef.ringMax ?? Math.max(Math.abs(value ?? 1) * 1.2, 1);
        const ratio =
          value === null
            ? 0
            : metricDef.isHandicap
            ? clamp((value + maxRef) / (maxRef * 2), 0.08, 0.96)
            : metricDef.sortDir === 'asc'
            ? clamp(1 - Math.abs(value) / (maxRef * 1.2), 0.15, 0.96)
            : clamp(Math.abs(value) / maxRef, 0.12, 0.96);
        const dashOffset = circumference * (1 - ratio);

        const unifiedSampleText = formatUnifiedSampleChip(
          filters.period,
          filters.surface,
          row.matchesInWindow
        );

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
            className="group relative overflow-hidden rounded-2xl border border-white/10 hover:border-white/25 bg-[#0E1729] h-[205px] flex items-stretch cursor-pointer transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00F5B8]"
          >
            {/* CAPA 1 (z-0): 4 diagonal hard-stop RACQUET bands (-45deg) + dark overlay ONLY on right half */}
            <div className={`absolute inset-0 z-0 ${accent.stripeClass}`} aria-hidden="true" />
            <div
              className="absolute inset-0 z-0 bg-gradient-to-r from-transparent from-35% via-[#060912]/70 via-62% to-[#060912]/95"
              aria-hidden="true"
            />

            {/* CAPA 2 (z-20): Top-left Rank/Metric badge + Top-right Tour badge */}
            <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between pointer-events-none">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${accent.badgeBorder} ${accent.badgeBg} backdrop-blur-sm text-[9.5px] font-bold tracking-wider uppercase ${accent.badgeText}`}
              >
                <Trophy className="w-2.5 h-2.5 shrink-0" />
                <span>
                  TOP {idx + 1} · #{idx + 1} {metricDef.shortLabel.toUpperCase()}
                </span>
              </span>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#060912]/80 border border-white/15 backdrop-blur-sm text-[9.5px] font-mono font-bold text-white tracking-wider">
                {row.player.tour}
              </span>
            </div>

            {/* MITAD IZQUIERDA (w-[46%] h-full relative): foto real anclada al borde inferior */}
            <div className="w-[46%] h-full relative shrink-0 overflow-hidden">
              <PlayerPortrait player={row.player} variant="podium" />
            </div>

            {/* MITAD DERECHA (w-[54%] ml-auto relative z-20): datos nítidos sin solapamiento */}
            <div className="w-[54%] ml-auto h-full relative z-20 pt-8 pb-3 pr-3 pl-1 flex flex-col items-end justify-between text-right min-w-0">
              {/* Anillo Radial SVG arriba */}
              <div className="relative w-[78px] h-[78px] flex items-center justify-center shrink-0">
                <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90" aria-hidden="true">
                  <circle
                    cx="48"
                    cy="48"
                    r={radius}
                    fill="rgba(6,9,18,0.78)"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="6.5"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r={radius}
                    fill="none"
                    stroke={accent.ringColor}
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.16,1,0.3,1)' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1">
                  <span className="font-mono tabular-nums text-[19px] font-bold text-white leading-none tracking-tight">
                    {formattedValue}
                  </span>
                  <span className="mt-0.5 text-[8.5px] font-medium text-[#CBD5E1] leading-tight truncate max-w-[60px]">
                    {metricDef.unitLabel}
                  </span>
                </div>
              </div>

              {/* Bandera + Nombre en el medio */}
              <div className="flex items-center justify-end gap-1.5 max-w-full min-w-0">
                <CountryFlag code={row.player.nationality} />
                <span className="text-[13px] font-bold text-white leading-tight truncate drop-shadow-sm">
                  {row.player.officialName}
                </span>
              </div>

              {/* 2 renglones de chips abajo */}
              <div className="flex flex-col items-end gap-1 w-full min-w-0">
                <div className="flex items-center justify-end gap-1 flex-nowrap max-w-full">
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#060912]/85 border border-white/15 backdrop-blur-xs text-[10px] font-semibold text-white whitespace-nowrap">
                    #{idx + 1} en {metricDef.shortLabel}
                  </span>
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#060912]/85 border border-white/15 backdrop-blur-xs text-[10px] font-semibold text-[#CBD5E1] font-mono tabular-nums whitespace-nowrap">
                    Ranking {row.player.tour} #{row.player.latestRank}
                  </span>
                </div>
                <div className="flex items-center justify-end gap-1 flex-nowrap max-w-full">
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-mono tabular-nums text-[10px] font-semibold border whitespace-nowrap backdrop-blur-xs ${
                      isDeltaPositive
                        ? 'bg-[#00F5B8]/20 text-[#00F5B8] border-[#00F5B8]/40'
                        : 'bg-[#FF4D2E]/20 text-[#FF4D2E] border-[#FF4D2E]/40'
                    }`}
                    title={`Delta U5 (${row.u5AvgForMetric.toFixed(1)}) vs Media Base (${row.baselineAvgForMetric.toFixed(1)})`}
                  >
                    <span>{deltaArrow}</span>
                    <span>
                      {deltaSign}
                      {delta.toFixed(1)}
                    </span>
                  </span>
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#060912]/90 border border-white/15 backdrop-blur-xs font-mono tabular-nums text-[10px] font-medium text-[#E2E8F0] whitespace-nowrap">
                    {unifiedSampleText}
                  </span>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
};
