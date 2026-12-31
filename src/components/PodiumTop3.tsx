import React from 'react';
import type { ComputedPlayerRow, FilterState, MetricDefinition } from '../types/rapid';
import { formatRankingMetricValue } from '../engine/metricsCatalog';
import { CountryFlag } from './CountryFlag';
import { PlayerPortrait } from './PlayerPortrait';
import { getMetricUnitLabel, getPeriodShortTag, getTopIndexDeltaState } from './topIndexTheme';

interface PodiumTop3Props {
  podium: ComputedPlayerRow[];
  metricDef: MetricDefinition;
  filters: FilterState;
  selectedPlayerId?: string | null;
  onSelectPlayer: (playerId: string) => void;
  fallbackFormRows?: ComputedPlayerRow[];
  localFeedNotice?: string;
}

/**
 * Top Index OPCIÓN 3 Hero Podium: 3 compact Obsidian Neon cards with diagonal
 * multi-color ribbon behind the left cutout portrait, right-aligned KPI value,
 * and active emerald glow + "SELECCIONADO / EXPANDIDO" pill on the active player.
 */
export const PodiumTop3: React.FC<PodiumTop3Props> = ({
  podium,
  metricDef,
  filters,
  selectedPlayerId = null,
  onSelectPlayer,
  fallbackFormRows = [],
  localFeedNotice,
}) => {
  const isFormFallback = podium.length === 0 && fallbackFormRows.length > 0;
  const displayRows = isFormFallback ? fallbackFormRows.slice(0, 3) : podium;

  if (displayRows.length === 0) {
    return (
      <div className="w-full rounded-[16px] border border-[#1E293B] bg-[#0B1220] p-6 text-center text-sm text-[#94A3B8]">
        No hay jugadores que cumplan el filtro actual para el Podio Top 3.
      </div>
    );
  }

  const isWorst = filters.sortOrder === 'WORST';
  const hasOnlyAggregateStats =
    !isFormFallback &&
    displayRows.length > 0 &&
    displayRows.every((r) => r.hasPlayerStatsAggregate && r.rachaU5.length === 0);
  const periodTag = isFormFallback ? 'U12' : hasOnlyAggregateStats ? 'L12' : getPeriodShortTag(filters.period);
  const unitLabel = isFormFallback ? 'pts forma (JSON)' : getMetricUnitLabel(metricDef);
  const badgeMetric = isFormFallback ? 'FORMA U12' : metricDef.shortLabel.toUpperCase();

  return (
    <div className="space-y-2.5 w-full">
      {isFormFallback && (
        <div
          data-testid="local-feed-notice"
          className="rounded-xl border border-[#00F5B8]/30 bg-[#00F5B8]/[0.06] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="text-[#CBD5E1]">
            <strong className="text-[#00F5B8] font-semibold">TennisStats JSON local cargado:</strong>{' '}
            {localFeedNotice ??
              `El feed de próximos partidos no incluye box-score de "${metricDef.label}". Mostrando el Top 3 real por Forma U12 disponible.`}
          </span>
        </div>
      )}

      <section
        aria-label={
          isFormFallback
            ? 'Podio Top 3 por Forma U12 (TennisStats)'
            : isWorst
            ? 'Peores 3 del ranking'
            : 'Podio Top 3'
        }
        className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 w-full pb-2"
      >
        {displayRows.map((row, idx) => {
          const isSelected = selectedPlayerId === row.player.playerId;
          const formScore = row.player.formPointsLast12;
          const formattedValue = isFormFallback
            ? formScore != null
              ? formScore.toFixed(1)
              : '—'
            : formatRankingMetricValue(
                row.activeMetricValue,
                metricDef.format,
                filters.mode
              );
          const deltaState = getTopIndexDeltaState(row.activeMetricDelta, metricDef.sortDir);
          const nextMatch = row.allMatches[0];
          const isRowAggregateOnly = Boolean(row.hasPlayerStatsAggregate && row.rachaU5.length === 0);
          const deltaText = isFormFallback
            ? nextMatch?.status === 'Live'
              ? '● EN VIVO'
              : nextMatch
              ? `vs ${nextMatch.opponentName.split(' ').slice(-1)[0]}`
              : 'Próximo'
            : isRowAggregateOnly
            ? nextMatch?.status === 'Live'
              ? '● EN VIVO'
              : nextMatch
              ? `vs ${nextMatch.opponentName.split(' ').slice(-1)[0]}`
              : 'Últimos 12m'
            : `${deltaState.sign}${row.activeMetricDelta.toFixed(1)} ${deltaState.arrow}`;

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
              aria-pressed={isSelected}
              aria-expanded={isSelected}
              title={
                isSelected
                  ? `Clic para contraer el panel de ${row.player.officialName}`
                  : `Clic para expandir el análisis de ${row.player.officialName}`
              }
              aria-label={`${isSelected ? 'Contraer' : 'Expandir'} detalle de ${row.player.officialName}, ${
                isFormFallback
                  ? `puesto ${idx + 1} en forma U12`
                  : isWorst
                  ? `peor puesto ${idx + 1}`
                  : `puesto ${idx + 1}`
              } en ${isFormFallback ? 'Forma U12' : metricDef.label}`}
              className={`group relative h-[146px] rounded-[16px] bg-[#0B1220] border cursor-pointer transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] ${
                isSelected
                  ? 'border-[#10B981] shadow-[0_0_26px_rgba(16,185,129,0.28),0_14px_34px_rgba(0,0,0,0.62)]'
                  : 'border-white/[0.11] hover:border-white/25 hover:-translate-y-[1px] shadow-[0_12px_30px_rgba(0,0,0,0.5)]'
              }`}
            >
              {/* Inner clipped stage for vibrant RACQUET diagonal ribbon + cutout portrait */}
              <div className="absolute inset-0 rounded-[15px] overflow-hidden">
                {/* Vibrant 4-band RACQUET diagonal ribbon framed neatly behind left cutout portrait */}
                <svg
                  viewBox="0 0 440 146"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full z-0 pointer-events-none"
                  aria-hidden="true"
                >
                  <polygon points="0,0 82,0 0,92" fill="#FF6800" />
                  <polygon points="0,92 82,0 112,0 0,130" fill="#FF6800" />
                  <polygon points="0,130 112,0 138,0 16,146 0,146" fill="#CBFF00" />
                  <polygon points="16,146 138,0 164,0 44,146" fill="#00F5B8" />
                  <polygon points="44,146 164,0 194,0 78,146" fill="#008BFF" />
                </svg>

                {/* Smooth transition blend into deep obsidian navy right canvas so identity & KPIs sit unboxed with razor contrast */}
                <div
                  className="pointer-events-none absolute inset-y-0 left-[26%] right-0 z-[5]"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(11,18,32,0) 0%, rgba(11,18,32,0.52) 14%, rgba(11,18,32,0.92) 28%, #0B1220 42%, #0B1220 100%)',
                  }}
                  aria-hidden="true"
                />

                {/* Subtle emerald rim ambient on active card */}
                {isSelected && (
                  <div
                    className="pointer-events-none absolute inset-0 z-[6]"
                    style={{
                      background:
                        'radial-gradient(60% 80% at 50% 100%, rgba(16,185,129,0.16) 0%, rgba(16,185,129,0) 70%)',
                    }}
                    aria-hidden="true"
                  />
                )}

                {/* Left cutout portrait anchored bottom-left */}
                <PlayerPortrait
                  player={row.player}
                  variant="podium"
                  className="-left-1 h-[96%] w-[35%]"
                />

                {/* Foreground content grid: Unboxed Identity + Right KPI */}
                <div className="relative z-20 h-full pl-[33%] pr-4 py-3 flex items-center justify-between gap-2 min-w-0">
                  {/* Identity column floating cleanly over dark navy right side */}
                  <div className="flex flex-col justify-center gap-1 min-w-0 flex-1">
                    <CountryFlag
                      code={row.player.nationality}
                      className="w-6 h-[16px] rounded-[3px] shrink-0 overflow-hidden inline-block shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
                    />
                    <h3 className="text-[16px] font-extrabold text-[#F8FAFC] leading-tight tracking-tight truncate drop-shadow-[0_1px_6px_rgba(5,10,20,0.9)]">
                      {row.player.officialName}
                    </h3>
                    <div className="flex items-center">
                      <span className="inline-flex items-center px-1.5 py-[2px] rounded-md bg-white/[0.06] border border-white/12 text-[10.5px] font-semibold text-[#CBD5E1] tabular-nums whitespace-nowrap leading-none">
                        {row.player.tour} {row.player.latestRank >= 999 ? 'S/R' : `#${row.player.latestRank}`}
                      </span>
                    </div>
                    <div className="pt-0.5">
                      <span
                        className={`inline-flex items-center px-2 py-[3px] rounded-md border text-[9.5px] font-extrabold uppercase tracking-wider whitespace-nowrap tabular-nums leading-none ${
                          !isFormFallback && isWorst
                            ? 'bg-[#F43F5E]/20 border-[#F43F5E]/45 text-[#FB7185]'
                            : isSelected || isFormFallback
                            ? 'bg-[#10B981]/18 border-[#10B981]/50 text-[#6EE7B7]'
                            : 'bg-[#070E1A]/75 border-white/18 text-[#F8FAFC]'
                        }`}
                      >
                        #{idx + 1} {badgeMetric}
                      </span>
                    </div>
                  </div>

                  {/* Right metric cluster */}
                  <div className="flex flex-col items-end justify-center text-right shrink-0 gap-0.5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#CBD5E1] whitespace-nowrap">
                      {isFormFallback ? `FORMA · ${periodTag}` : `PROM. · ${periodTag}`}
                    </span>
                    <span className="text-[31px] font-black text-[#F8FAFC] leading-[1.06] tracking-[-0.03em] tabular-nums whitespace-nowrap">
                      {formattedValue}
                    </span>
                    <span className="text-[11px] font-medium text-[#94A3B8] whitespace-nowrap">
                      {unitLabel}
                    </span>
                    <span
                      className={`pt-0.5 text-[12px] font-extrabold tabular-nums whitespace-nowrap ${
                        isFormFallback || isRowAggregateOnly
                          ? nextMatch?.status === 'Live'
                            ? 'text-[#FF6800]'
                            : 'text-[#38BDF8]'
                          : deltaState.colorClass
                      }`}
                    >
                      {deltaText}
                    </span>
                  </div>
                </div>
              </div>

              {/* Active emerald pill straddling bottom border */}
              {isSelected && (
                <div
                  className="pointer-events-none absolute left-1/2 -bottom-[10px] -translate-x-1/2 z-30 inline-flex items-center px-3.5 py-[3px] rounded-full bg-[#10B981] text-[#050A14] text-[9.5px] font-black uppercase tracking-[0.08em] whitespace-nowrap shadow-[0_0_16px_rgba(16,185,129,0.58)]"
                  data-testid="podium-selected-pill"
                >
                  SELECCIONADO / EXPANDIDO
                </div>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
};
