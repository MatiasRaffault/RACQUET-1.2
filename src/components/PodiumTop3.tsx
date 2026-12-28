import React from 'react';
import type { ComputedPlayerRow, FilterState, MetricDefinition } from '../types/rapid';
import { formatRankingMetricValue } from '../engine/metricsCatalog';
import { CountryFlag } from './CountryFlag';
import { PlayerPortrait } from './PlayerPortrait';
import { TourHoloBadge } from './TourHoloBadge';
import {
  PodiumDeltaBadge,
  PodiumPositionBadge,
  PodiumRankBadge,
  PodiumTripleRing,
} from './PodiumFloatingBadges';

interface PodiumTop3Props {
  podium: ComputedPlayerRow[];
  metricDef: MetricDefinition;
  filters: FilterState;
  onSelectPlayer: (playerId: string) => void;
}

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

  return (
    <section
      aria-label={isWorst ? 'Peores 3 del ranking' : 'Podio Top 3'}
      className="grid grid-cols-1 lg:grid-cols-3 gap-4 w-full"
    >
      {podium.map((row, idx) => {
        const formattedValue = formatRankingMetricValue(
          row.activeMetricValue,
          metricDef.format,
          filters.mode
        );

        return (
          <article
            key={`podium-slot-${idx}`}
            onClick={() => onSelectPlayer(row.player.playerId)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectPlayer(row.player.playerId);
              }
            }}
            tabIndex={0}
            role="button"
            aria-label={`Ver detalle de ${row.player.officialName}, ${
              isWorst ? `peor puesto ${idx + 1}` : `puesto ${idx + 1}`
            } en ${metricDef.label}`}
            className="group relative h-[296px] rounded-2xl overflow-hidden bg-[#0B1120] border border-white/10 hover:border-white/25 flex items-stretch cursor-pointer transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00F5B8]"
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

            {/* Player portrait anchored bottom-left (restored) */}
            <PlayerPortrait player={row.player} variant="podium" />

            {/* Top-left: Country Flag + Player Name */}
            <div className="absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-2 max-w-[72%] px-2.5 py-1.5 rounded-lg bg-[#05080C]/82 border border-white/15 backdrop-blur-sm pointer-events-none shadow-sm overflow-hidden">
              <div
                key={row.player.playerId}
                className="inline-flex items-center gap-2 min-w-0 podium-content-fade"
              >
                <CountryFlag
                  code={row.player.nationality}
                  className="w-6 h-4 rounded-[3px] shrink-0 overflow-hidden inline-block"
                />
                <span className="text-[15.5px] font-extrabold text-[#F8FAFC] leading-none truncate tracking-tight">
                  {row.player.officialName}
                </span>
              </div>
            </div>

            {/* Top-right holographic ATP / WTA logo */}
            <div className="absolute top-2.5 right-2.5 z-30">
              <TourHoloBadge tour={row.player.tour} size="md" />
            </div>

            {/* RIGHT SIDE: Full-space enlarged Variante 06 triple ring */}
            <div className="w-[59%] ml-auto h-full flex items-center justify-center pl-0 pr-2.5 pt-10 pb-10 z-20 relative min-w-0">
              <PodiumTripleRing
                value={row.activeMetricValue}
                formattedValue={formattedValue}
                formatAnimatedValue={(val) =>
                  formatRankingMetricValue(val, metricDef.format, filters.mode)
                }
                minVal={row.windowSummary.min}
                maxVal={row.windowSummary.max}
                hasObservedRange={row.windowSummary.validMetricCount > 0}
                periodLabel={periodLabel}
                metricDef={metricDef}
                instanceId={`slot-${idx}`}
              />
            </div>

            {/* BOTTOM EDGE STRIP: [ATP/WTA #rank] · [#pos METRIC] · [Δ] */}
            <div className="absolute inset-x-0 bottom-0 z-30 flex items-center justify-center gap-1.5 sm:gap-2 px-2 pb-2.5 pt-3 bg-gradient-to-t from-[#060912]/92 via-[#060912]/50 to-transparent">
              <PodiumRankBadge tour={row.player.tour} rank={row.player.latestRank} />
              <PodiumPositionBadge position={idx + 1} metricDef={metricDef} isWorst={isWorst} />
              <PodiumDeltaBadge
                delta={row.activeMetricDelta}
                sampleAvg={row.u5AvgForMetric}
                baselineAvg={row.baselineAvgForMetric}
                metricDef={metricDef}
                period={filters.period}
                matchesInWindow={row.matchesInWindow}
              />
            </div>
          </article>
        );
      })}
    </section>
  );
};
