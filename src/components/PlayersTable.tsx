import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  ComputedPlayerRow,
  DataAnalyticsSubTab,
  DataBetSubTab,
  FilterState,
  MetricDefinition,
  PlayerPropsMode,
} from '../types/rapid';
import {
  DATA_ANALYTICS_METRICS,
  DATA_ANALYTICS_SUBTABS,
  DATA_BET_METRICS,
  DATA_BET_SUBTABS,
  formatRankingMetricValue,
  getDefaultVisibleColumnsForSubTab,
  getMetricDef,
  getRankingCellSemanticTone,
  getSemanticToneColorClass,
} from '../engine/metricsCatalog';
import { CountryFlag } from './CountryFlag';
import { PlayerPortrait } from './PlayerPortrait';
import { PlayerAccordion } from './PlayerAccordion';

interface PlayersTableProps {
  rows: ComputedPlayerRow[];
  filters: FilterState;
  expandedPlayerId: string | null;
  onToggleExpandRow: (playerId: string) => void;
  onFilterChange: (patch: Partial<FilterState>) => void;
  onOpenPropsForPlayer: (playerId: string) => void;
}

export const PlayersTable: React.FC<PlayersTableProps> = ({
  rows,
  filters,
  expandedPlayerId,
  onToggleExpandRow,
  onFilterChange,
  onOpenPropsForPlayer,
}) => {
  const [visibleKeys, setVisibleKeys] = useState<string[]>(() =>
    getDefaultVisibleColumnsForSubTab(filters.mode, filters.subTab)
  );
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [isExpandedCols, setIsExpandedCols] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const toggleBtnRef = useRef<HTMLButtonElement>(null);

  const modeMetrics = filters.mode === 'DATA_BET' ? DATA_BET_METRICS : DATA_ANALYTICS_METRICS;
  const totalModeCount = modeMetrics.length;
  const activeSubTabs =
    filters.mode === 'DATA_BET' ? DATA_BET_SUBTABS : DATA_ANALYTICS_SUBTABS;
  const activeMetricDef = getMetricDef(filters.metricKey);

  // Sync visible columns when mode or sub-tab changes
  useEffect(() => {
    const defaults = getDefaultVisibleColumnsForSubTab(filters.mode, filters.subTab);
    setVisibleKeys(defaults);
    setIsExpandedCols(false);
  }, [filters.mode, filters.subTab]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        !(toggleBtnRef.current && toggleBtnRef.current.contains(e.target as Node))
      ) {
        setColumnsOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const displayedMetricDefs: MetricDefinition[] = (
    isExpandedCols
      ? modeMetrics.filter((m) => !m.unavailableReason)
      : visibleKeys
          .map((k) => modeMetrics.find((m) => m.key === k))
          .filter((m): m is MetricDefinition => Boolean(m))
  );

  // Always ensure the active metric appears first in numeric columns if it belongs to current mode
  const sortedMetricDefs = (() => {
    const idx = displayedMetricDefs.findIndex((m) => m.key === filters.metricKey);
    if (idx > 0) {
      const copy = [...displayedMetricDefs];
      const [picked] = copy.splice(idx, 1);
      return [picked, ...copy];
    }
    return displayedMetricDefs;
  })();

  const handleToggleColumn = (key: string) => {
    setIsExpandedCols(false);
    setVisibleKeys((prev) => {
      if (prev.includes(key)) {
        if (prev.length <= 2) return prev;
        return prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
  };

  const handleModeSwitch = (mode: PlayerPropsMode) => {
    const defaultSub: DataBetSubTab | DataAnalyticsSubTab =
      mode === 'DATA_BET' ? 'RESUMEN_BET' : 'CORE';
    const nextMetric = mode === 'DATA_BET' ? 'acesPerMatch' : 'eloSurface';
    onFilterChange({ mode, subTab: defaultSub, metricKey: nextMetric });
  };

  const handleSubTabSwitch = (subTab: DataBetSubTab | DataAnalyticsSubTab) => {
    const defaults = getDefaultVisibleColumnsForSubTab(filters.mode, subTab);
    onFilterChange({
      subTab,
      ...(defaults.length > 0 && !defaults.includes(filters.metricKey)
        ? { metricKey: defaults[0] }
        : {}),
    });
  };

  return (
    <section
      aria-label="Tabla de jugadores"
      className="w-full rounded-2xl border border-white/[0.08] bg-[#0B1120] overflow-hidden"
    >
      {/* Top Tabs Bar — single compact horizontal row */}
      <div className="relative border-b border-white/[0.08] bg-[#080D1A]/75">
        <div className="px-3 py-2.5 flex flex-nowrap overflow-x-auto scrollbar-none items-center justify-between gap-2 text-xs">
          <div className="flex flex-nowrap items-center gap-2.5 shrink-0">
            {/* Primary mode tabs */}
            <div role="tablist" aria-label="Modo de métricas" className="flex flex-nowrap items-center gap-3 shrink-0">
              <button
                type="button"
                role="tab"
                aria-selected={filters.mode === 'DATA_BET'}
                onClick={() => handleModeSwitch('DATA_BET')}
                className={`pb-0.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  filters.mode === 'DATA_BET'
                    ? 'border-[#008BFF] text-white'
                    : 'border-transparent text-[#94A3B8] hover:text-white'
                }`}
              >
                Data Bet (19)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filters.mode === 'DATA_ANALYTICS'}
                onClick={() => handleModeSwitch('DATA_ANALYTICS')}
                className={`pb-0.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  filters.mode === 'DATA_ANALYTICS'
                    ? 'border-[#00F5B8] text-white'
                    : 'border-transparent text-[#94A3B8] hover:text-white'
                }`}
              >
                Data Analytics (28)
              </button>
            </div>

            <span className="h-4 w-px bg-white/10 shrink-0" aria-hidden="true" />

            {/* Sub-tabs */}
            <div className="flex flex-nowrap items-center gap-1 shrink-0">
              {activeSubTabs.map((sub) => {
                const active = filters.subTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => handleSubTabSwitch(sub.id)}
                    className={`px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white/10 text-white border border-white/15'
                        : 'text-[#94A3B8] border border-transparent hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Search Chip + Column Selector & Expandir Button */}
          <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
            {filters.search.trim().length > 0 && (
              <div className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-[#00F5B8]/12 border border-[#00F5B8]/40 text-xs font-semibold text-[#00F5B8] whitespace-nowrap shrink-0">
                <span>
                  &ldquo;{filters.search.trim()}&rdquo; ({rows.length})
                </span>
                <button
                  type="button"
                  onClick={() => onFilterChange({ search: '' })}
                  aria-label="Quitar filtro de búsqueda"
                  className="hover:text-white transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              ref={toggleBtnRef}
              type="button"
              onClick={() => setColumnsOpen((o) => !o)}
              aria-expanded={columnsOpen}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#090E1A] border border-white/[0.1] hover:border-white/25 text-xs font-medium text-[#E2E8F0] transition-colors whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
              <span className="font-mono tabular-nums">
                Columnas ({sortedMetricDefs.length}/{totalModeCount})
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setIsExpandedCols((v) => !v)}
              className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isExpandedCols
                  ? 'bg-[#008BFF]/20 border-[#008BFF]/50 text-[#38BDF8]'
                  : 'bg-[#090E1A] border-white/[0.1] hover:border-white/25 text-[#E2E8F0]'
              }`}
            >
              {isExpandedCols ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Compactar</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Expandir</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Unclipped Columnas Dropdown rendered outside overflow-x-auto row */}
        {columnsOpen && (
          <div
            ref={dropdownRef}
            className="absolute right-3 top-full mt-1 w-64 max-h-80 overflow-y-auto rounded-xl bg-[#0B1120] border border-white/[0.14] shadow-2xl p-2 z-40"
          >
            <div className="px-2 py-1.5 text-[11px] font-semibold text-[#94A3B8] border-b border-white/[0.06] mb-1">
              Mostrar / Ocultar métricas
            </div>
            {modeMetrics.map((m) => {
              const checked = sortedMetricDefs.some((d) => d.key === m.key);
              return (
                <button
                  key={m.key}
                  type="button"
                  disabled={Boolean(m.unavailableReason)}
                  onClick={() => handleToggleColumn(m.key)}
                  title={m.unavailableReason ?? m.description}
                  className={`w-full px-2 py-1.5 rounded-lg flex items-center justify-between gap-2 text-xs transition-colors ${
                    m.unavailableReason
                      ? 'opacity-45 cursor-not-allowed text-[#64748B]'
                      : 'hover:bg-white/5 text-[#E2E8F0]'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                        checked
                          ? 'bg-[#008BFF] border-[#008BFF] text-white'
                          : 'border-white/20 bg-transparent'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </span>
                    <span className="truncate">{m.label}</span>
                  </span>
                  <span className="text-[10px] font-mono text-[#64748B] shrink-0">
                    {m.unavailableReason ? 'N/D' : m.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Data Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-white/[0.08] bg-[#090E1A]/60 text-[11px] font-semibold text-[#94A3B8]">
              <th className="py-2.5 px-3 text-left w-12 font-mono">#</th>
              <th className="py-2.5 px-3 text-left min-w-[210px]">Jugador</th>
              <th className="py-2.5 px-3 text-left min-w-[215px] whitespace-nowrap">
                Racha U5 (vs Media) · Δ
              </th>
              {sortedMetricDefs.map((col) => {
                const isActive = col.key === filters.metricKey;
                return (
                  <th key={col.key} className="py-2.5 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onFilterChange({ metricKey: col.key })}
                      className={`inline-flex items-center justify-end gap-1 transition-colors ${
                        isActive ? 'text-[#00F5B8] font-bold' : 'text-[#94A3B8] hover:text-white'
                      }`}
                      title={`${col.label}: ${col.formulaHint}`}
                    >
                      <span>{col.shortLabel}</span>
                      {isActive && (
                        <span className="font-mono text-[11px]">
                          {col.sortDir === 'asc' ? '↑' : '↓'}
                        </span>
                      )}
                    </button>
                  </th>
                );
              })}
              <th className="py-2.5 px-3 text-center w-14">Props</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={sortedMetricDefs.length + 4}
                  className="py-12 px-4 text-center text-sm text-[#CBD5E1]"
                >
                  <div>No se encontraron jugadores con los filtros seleccionados.</div>
                  {filters.search.trim().length > 0 && (
                    <div className="mt-3 flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => onFilterChange({ search: '' })}
                        className="px-3 py-1.5 rounded-lg bg-[#00F5B8]/15 border border-[#00F5B8]/40 text-xs font-semibold text-[#00F5B8] hover:bg-[#00F5B8]/25 transition-colors"
                      >
                        Limpiar búsqueda &ldquo;{filters.search.trim()}&rdquo;
                      </button>
                      {filters.tier !== 'TOP_100' && (
                        <button
                          type="button"
                          onClick={() => onFilterChange({ tier: 'TOP_100' })}
                          className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
                        >
                          Ampliar a Top 100
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => {
                const isExpanded = expandedPlayerId === row.player.playerId;
                const delta = row.activeMetricDelta;
                const isDeltaPositive =
                  activeMetricDef.sortDir === 'asc' ? delta <= 0 : delta >= 0;
                const deltaArrow = delta >= 0 ? '▲' : '▼';
                const deltaSign = delta >= 0 ? '+' : '';

                return (
                  <React.Fragment key={row.player.playerId}>
                    <tr
                      onClick={() => onToggleExpandRow(row.player.playerId)}
                      className={`group cursor-pointer transition-colors ${
                        isExpanded
                          ? 'bg-[#16223A]/80'
                          : 'hover:bg-white/[0.03]'
                      } ${!row.qualified ? 'opacity-65' : ''}`}
                    >
                      {/* Position */}
                      <td className="py-2.5 px-3 font-mono tabular-nums text-xs font-semibold text-[#94A3B8] whitespace-nowrap">
                        #{idx + 1}
                      </td>

                      {/* Player Identity */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlayerPortrait player={row.player} variant="avatar" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[13px] font-semibold text-white truncate">
                                {row.player.officialName}
                              </span>
                              {!row.qualified && (
                                <span
                                  className="px-1.5 py-0.2 rounded bg-white/[0.06] text-[9px] font-mono text-[#94A3B8]"
                                  title="Muestra por debajo del mínimo de calificación"
                                >
                                  M:{row.matchesInWindow}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] mt-0.5">
                              <CountryFlag code={row.player.nationality} className="w-3.5 h-2.5 rounded-[1px] shrink-0 overflow-hidden inline-block" />
                              <span className="font-mono tabular-nums">
                                {row.player.nationality}, {row.player.tour} #{row.player.latestRank}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* MANDATORY: Racha U5 (vs Media) · Δ — SOLID filled square badges */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center whitespace-nowrap">
                          <div className="flex items-center gap-1" aria-label="Últimos 5 partidos vs media">
                            {row.rachaU5.map((item) => (
                              <span
                                key={item.matchId}
                                title={`${item.date} vs ${item.opponentName} (${item.surface}) · ${item.value.toFixed(1)} vs media ${row.baselineAvgForMetric.toFixed(1)}`}
                                className={`w-6 h-6 rounded-[5px] flex items-center justify-center font-bold text-xs ${
                                  item.hit
                                    ? 'bg-[#00F5B8] text-[#060912]'
                                    : 'bg-[#FF4D4D] text-white'
                                }`}
                              >
                                {item.hit ? '✓' : '✕'}
                              </span>
                            ))}
                          </div>
                          <span
                            className={`font-mono tabular-nums text-xs font-semibold ml-2 min-w-[54px] ${
                              isDeltaPositive ? 'text-[#00F5B8]' : 'text-[#FF4D4D]'
                            }`}
                            title={`Delta U5 (${row.u5AvgForMetric.toFixed(1)}) vs base (${row.baselineAvgForMetric.toFixed(1)})`}
                          >
                            {deltaArrow} {deltaSign}
                            {delta.toFixed(1)}
                          </span>
                        </div>
                      </td>

                      {/* Dynamic Metric Columns */}
                      {sortedMetricDefs.map((col) => {
                        const val = row.metrics[col.key] ?? null;
                        const isActive = col.key === filters.metricKey;
                        const tone = getRankingCellSemanticTone(col.key, val, filters.tour);
                        const toneClass = getSemanticToneColorClass(tone);
                        return (
                          <td
                            key={col.key}
                            className={`py-2.5 px-3 text-right font-mono tabular-nums text-[13px] whitespace-nowrap ${
                              isActive ? 'font-bold text-white' : `font-medium ${toneClass}`
                            }`}
                          >
                            {formatRankingMetricValue(val, col.format, filters.mode)}
                          </td>
                        );
                      })}

                      {/* Accordion Expand Trigger */}
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleExpandRow(row.player.playerId);
                          }}
                          aria-label={`${isExpanded ? 'Contraer' : 'Expandir'} detalles de ${row.player.officialName}`}
                          aria-expanded={isExpanded}
                          className={
                            isExpanded
                              ? 'w-7 h-7 bg-[#008BFF] text-white rounded-md p-1.5 shadow-[0_0_12px_rgba(0,139,255,0.4)] inline-flex items-center justify-center transition-colors'
                              : 'w-7 h-7 rounded-md inline-flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors'
                          }
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                    </tr>

                    {isExpanded && (() => {
                      const validVals = rows
                        .map((r) => r.activeMetricValue)
                        .filter((v): v is number => v !== null && Number.isFinite(v));
                      const top100Avg =
                        validVals.length > 0
                          ? validVals.reduce((sum, v) => sum + v, 0) / validVals.length
                          : null;
                      return (
                        <tr className="bg-[#070D19] border-y border-white/10">
                          <td colSpan={sortedMetricDefs.length + 4} className="p-0">
                            <div className="p-5 w-full [contain:inline-size]">
                              <PlayerAccordion
                                row={row}
                                metricDef={activeMetricDef}
                                filters={filters}
                                top100Avg={top100Avg}
                                compareCandidates={rows}
                                onPeriodChange={(period) => onFilterChange({ period })}
                                onOpenPropsForPlayer={onOpenPropsForPlayer}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })()}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
