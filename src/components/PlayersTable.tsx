import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
  PlayerRecord,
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
import type { TopIndexChartVariant } from './TopIndexFeaturedPanel';
import { InfoTooltip } from './InfoTooltip';
import {
  Top3ListGlowOverlay,
  getPodiumContourTheme,
} from './Top3ListGlowOverlay';
import {
  getDeltaGlossary,
  getMetricGlossary,
  getPeriodLabel,
  SUBTAB_GLOSSARY,
  TAB_GLOSSARY,
} from '../data/metricsGlossary';
import type { TelemetryMatchScope } from '../engine/physicalTelemetry';

interface PlayersTableProps {
  rows: ComputedPlayerRow[];
  filters: FilterState;
  expandedPlayerId: string | null;
  onToggleExpandRow: (playerId: string) => void;
  onFilterChange: (patch: Partial<FilterState>) => void;
  onOpenPropsForPlayer: (playerId: string) => void;
  onOpenDnaForPlayer?: (playerId: string) => void;
  chartVariant?: TopIndexChartVariant;
  onChartVariantChange?: (variant: TopIndexChartVariant) => void;
  allPlayers?: PlayerRecord[];
  hideAccordionTopPair?: boolean;
  currentPage?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
}

export const PlayersTable: React.FC<PlayersTableProps> = ({
  rows,
  filters,
  expandedPlayerId,
  onToggleExpandRow,
  onFilterChange,
  onOpenPropsForPlayer,
  onOpenDnaForPlayer,
  chartVariant,
  onChartVariantChange,
  allPlayers = [],
  hideAccordionTopPair = false,
  currentPage = 1,
  pageSize = 50,
  onPageChange,
}) => {
  const [visibleKeys, setVisibleKeys] = useState<string[]>(() =>
    getDefaultVisibleColumnsForSubTab(filters.mode, filters.subTab)
  );
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [isExpandedCols, setIsExpandedCols] = useState(false);
  const [telemetryScope, setTelemetryScope] = useState<TelemetryMatchScope>('ALL');
  const [hoveredTop3Idx, setHoveredTop3Idx] = useState<number | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const toggleBtnRef = useRef<HTMLButtonElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const top3RowRefs = useRef<Array<HTMLTableRowElement | null>>([null, null, null]);

  const modeMetrics = filters.mode === 'DATA_BET' ? DATA_BET_METRICS : DATA_ANALYTICS_METRICS;
  const totalModeCount = modeMetrics.length;
  const activeSubTabs =
    filters.mode === 'DATA_BET' ? DATA_BET_SUBTABS : DATA_ANALYTICS_SUBTABS;
  const activeMetricDef = getMetricDef(filters.metricKey);
  const periodLabel = getPeriodLabel(filters.period);
  const deltaGlossary = getDeltaGlossary(filters.period);

  // Sync visible columns when mode or sub-tab changes
  useEffect(() => {
    const defaults = getDefaultVisibleColumnsForSubTab(filters.mode, filters.subTab);
    setVisibleKeys(defaults);
    setIsExpandedCols(false);
  }, [filters.mode, filters.subTab]);

  useEffect(() => {
    const onOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        dropdownRef.current &&
        target &&
        !dropdownRef.current.contains(target) &&
        !(toggleBtnRef.current && toggleBtnRef.current.contains(target))
      ) {
        setColumnsOpen(false);
      }
    };
    document.addEventListener('pointerdown', onOutside, true);
    return () => document.removeEventListener('pointerdown', onOutside, true);
  }, []);

  const displayedMetricDefs: MetricDefinition[] = (
    isExpandedCols
      ? modeMetrics.filter((m) => !m.unavailableReason)
      : visibleKeys
          .map((k) => modeMetrics.find((m) => m.key === k))
          .filter((m): m is MetricDefinition => Boolean(m))
  );

  // Preserve natural column order: clicking a metric highlights it in place without moving it
  const sortedMetricDefs = displayedMetricDefs;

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
    onFilterChange({ mode, subTab: defaultSub, metricKey: nextMetric, sortOrder: 'BEST' });
  };

  const handleSubTabSwitch = (subTab: DataBetSubTab | DataAnalyticsSubTab) => {
    const defaults = getDefaultVisibleColumnsForSubTab(filters.mode, subTab);
    const shouldSwitchMetric = defaults.length > 0 && !defaults.includes(filters.metricKey);
    onFilterChange({
      subTab,
      ...(shouldSwitchMetric ? { metricKey: defaults[0], sortOrder: 'BEST' } : {}),
    });
  };

  const isWorst = filters.sortOrder === 'WORST';
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.max(1, Math.min(currentPage, totalPages));
  const startIndex = (safePage - 1) * pageSize;
  const pageRows = rows.slice(startIndex, startIndex + pageSize);
  const rangeStart = rows.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(rows.length, startIndex + pageSize);

  const handleMetricHeaderClick = (colKey: string) => {
    if (colKey === filters.metricKey) {
      onFilterChange({ sortOrder: isWorst ? 'BEST' : 'WORST' });
    } else {
      onFilterChange({ metricKey: colKey, sortOrder: 'BEST' });
    }
  };

  return (
    <section
      aria-label="Tabla de jugadores"
      className="w-full rounded-2xl border border-white/[0.08] bg-[#0B1120] overflow-hidden"
    >
      {/* Top Tabs Bar — single compact horizontal row */}
      <div className="relative border-b border-white/[0.08] bg-[#080D1A]/75">
        <div className="px-3 py-2.5 flex flex-nowrap overflow-x-auto scrollbar-none items-center justify-between gap-2 text-[13px]">
          <div className="flex flex-nowrap items-center gap-2.5 shrink-0">
            {/* Primary mode tabs — PlayerProps mint bar color */}
            <div role="tablist" aria-label="Modo de métricas" className="flex flex-nowrap items-center gap-2 shrink-0">
              <div
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 h-8 transition-all duration-200 shrink-0 ${
                  filters.mode === 'DATA_BET'
                    ? 'bg-[#00F5B8] text-[#060912] shadow-[0_0_16px_rgba(203,255,0,0.32),0_0_24px_rgba(0,139,255,0.26)]'
                    : 'bg-[#00F5B8]/12 text-[#00F5B8] border border-[#00F5B8]/30 hover:bg-[#00F5B8]/20'
                }`}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={filters.mode === 'DATA_BET'}
                  onClick={() => handleModeSwitch('DATA_BET')}
                  className="text-[12.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Data Bet (19)
                </button>
                <InfoTooltip
                  title={TAB_GLOSSARY.DATA_BET.title}
                  description={TAB_GLOSSARY.DATA_BET.description}
                  formulaOrRule={TAB_GLOSSARY.DATA_BET.formulaOrRule}
                  marketsOrInsight={TAB_GLOSSARY.DATA_BET.marketsOrInsight}
                  iconClassName="w-3.5 h-3.5"
                  buttonClassName={
                    filters.mode === 'DATA_BET'
                      ? 'text-[#060912]/70 hover:text-[#060912]'
                      : 'text-[#00F5B8]/70 hover:text-[#00F5B8]'
                  }
                />
              </div>
              <div
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 h-8 transition-all duration-200 shrink-0 ${
                  filters.mode === 'DATA_ANALYTICS'
                    ? 'bg-[#00F5B8] text-[#060912] shadow-[0_0_16px_rgba(203,255,0,0.32),0_0_24px_rgba(0,139,255,0.26)]'
                    : 'bg-[#00F5B8]/12 text-[#00F5B8] border border-[#00F5B8]/30 hover:bg-[#00F5B8]/20'
                }`}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={filters.mode === 'DATA_ANALYTICS'}
                  onClick={() => handleModeSwitch('DATA_ANALYTICS')}
                  className="text-[12.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Data Analytics (28)
                </button>
                <InfoTooltip
                  title={TAB_GLOSSARY.DATA_ANALYTICS.title}
                  description={TAB_GLOSSARY.DATA_ANALYTICS.description}
                  formulaOrRule={TAB_GLOSSARY.DATA_ANALYTICS.formulaOrRule}
                  marketsOrInsight={TAB_GLOSSARY.DATA_ANALYTICS.marketsOrInsight}
                  iconClassName="w-3.5 h-3.5"
                  buttonClassName={
                    filters.mode === 'DATA_ANALYTICS'
                      ? 'text-[#060912]/70 hover:text-[#060912]'
                      : 'text-[#00F5B8]/70 hover:text-[#00F5B8]'
                  }
                />
              </div>
            </div>

            <span className="h-4 w-px bg-white/10 shrink-0" aria-hidden="true" />

            {/* Sub-tabs — Top Index blue bar gradient */}
            <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
              {activeSubTabs.map((sub) => {
                const active = filters.subTab === sub.id;
                const subGlossary = SUBTAB_GLOSSARY[sub.id];
                return (
                  <div
                    key={sub.id}
                    className={`inline-flex items-center gap-0.5 rounded-lg pr-1.5 h-7 transition-all duration-200 shrink-0 ${
                      active
                        ? 'bg-gradient-to-r from-[#008BFF] to-[#00B8FF] text-white shadow-[0_0_16px_rgba(0,139,255,0.45)]'
                        : 'bg-[#008BFF]/12 text-[#7DD3FC] border border-[#008BFF]/30 hover:bg-[#008BFF]/22 hover:text-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSubTabSwitch(sub.id)}
                      className={`pl-2 pr-0.5 text-[12px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? 'font-semibold text-white' : 'font-medium'
                      }`}
                    >
                      {sub.label}
                    </button>
                    <InfoTooltip
                      title={subGlossary.title}
                      description={subGlossary.description}
                      formulaOrRule={subGlossary.formulaOrRule}
                      marketsOrInsight={subGlossary.marketsOrInsight}
                      iconClassName="w-3 h-3"
                      buttonClassName={
                        active
                          ? 'text-white/80 hover:text-white'
                          : 'text-[#7DD3FC]/75 hover:text-white'
                      }
                    />
                  </div>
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
      <div ref={tableScrollRef} className="relative overflow-x-auto">
        <table className={isExpandedCols ? 'w-max min-w-full border-collapse' : 'w-full table-fixed border-collapse'}>
          <thead>
            <tr className="border-b border-white/[0.08] bg-[#090E1A]/60 text-[12px] font-semibold text-[#94A3B8]">
              <th className="py-2.5 px-2 text-center w-10 font-mono">#</th>
              <th className="py-2.5 px-2.5 text-left w-[228px]">Jugador</th>
              <th className={`py-2 px-2.5 text-left whitespace-nowrap ${filters.period === 'U5' ? 'w-[224px]' : 'w-[260px]'}`}>
                <div className="flex flex-col leading-tight">
                  <span className="inline-flex items-center gap-1">
                    <span>Racha {periodLabel.short} (vs Media) · Δ</span>
                    <InfoTooltip
                      title={deltaGlossary.title}
                      description={deltaGlossary.description}
                      formulaOrRule={deltaGlossary.formulaOrRule}
                      marketsOrInsight={deltaGlossary.marketsOrInsight}
                      iconClassName="w-3.5 h-3.5"
                    />
                  </span>
                  <span className="text-[10px] font-normal text-[#64748B] tracking-tight mt-0.5">
                    Antiguo → Reciente
                  </span>
                </div>
              </th>
              {sortedMetricDefs.map((col) => {
                const isActive = col.key === filters.metricKey;
                const effectiveDir =
                  isActive && isWorst
                    ? col.sortDir === 'asc'
                      ? 'desc'
                      : 'asc'
                    : col.sortDir;
                const glossary = getMetricGlossary(col.key, col);
                return (
                  <th
                    key={col.key}
                    data-col-key={col.key}
                    data-active-col={isActive ? 'true' : undefined}
                    onClick={() => handleMetricHeaderClick(col.key)}
                    className={`relative py-2 px-1.5 text-right w-[86px] whitespace-nowrap cursor-pointer transition-colors ${
                      isActive
                        ? isWorst
                          ? 'bg-[#FF6B6B]/[0.13] border-x border-[#FF6B6B]/45 shadow-[inset_0_2px_0_#FF6B6B,0_0_16px_rgba(255,107,107,0.22)]'
                          : 'bg-[#00F5B8]/[0.13] border-x border-[#00F5B8]/45 shadow-[inset_0_2px_0_#00F5B8,0_0_16px_rgba(0,245,184,0.22)]'
                        : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="inline-flex items-center justify-end gap-1 max-w-full">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMetricHeaderClick(col.key);
                        }}
                        className={`inline-flex items-center justify-end gap-0.5 transition-colors cursor-pointer ${
                          isActive
                            ? isWorst
                              ? 'text-[#FF8A8A] font-extrabold'
                              : 'text-[#00F5B8] font-extrabold'
                            : 'text-[#94A3B8] hover:text-white'
                        }`}
                        title={
                          isActive
                            ? isWorst
                              ? `${col.label}: Mostrando los peores (clic para ver los mejores)`
                              : `${col.label}: Mostrando los mejores (clic para ver los peores)`
                            : `${col.label}: ${col.formulaHint} (clic para ordenar)`
                        }
                      >
                        <span className="truncate">{col.shortLabel}</span>
                        {isActive && (
                          <span className="font-mono text-[11px] shrink-0">
                            {effectiveDir === 'asc' ? '↑' : '↓'}
                          </span>
                        )}
                      </button>
                      <span onClick={(e) => e.stopPropagation()} className="inline-flex">
                        <InfoTooltip
                          title={glossary.title}
                          description={glossary.description}
                          formulaOrRule={glossary.formulaOrRule}
                          marketsOrInsight={glossary.marketsOrInsight}
                          iconClassName="w-3 h-3"
                        />
                      </span>
                    </div>
                  </th>
                );
              })}
              <th className="py-2 px-2 text-center w-12">Props</th>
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
              pageRows.map((row, idx) => {
                const globalIdx = startIndex + idx;
                const isExpanded = expandedPlayerId === row.player.playerId;
                const podiumTheme = globalIdx < 3 ? getPodiumContourTheme(globalIdx, isWorst) : null;
                const delta = row.activeMetricDelta;
                const isDeltaPositive =
                  activeMetricDef.sortDir === 'asc' ? delta <= 0 : delta >= 0;
                const deltaArrow = delta >= 0 ? '▲' : '▼';
                const deltaSign = delta >= 0 ? '+' : '';

                return (
                  <React.Fragment key={row.player.playerId}>
                    <tr
                      ref={
                        globalIdx < 3
                          ? (el) => {
                              top3RowRefs.current[globalIdx] = el;
                            }
                          : undefined
                      }
                      data-top3-rank={globalIdx < 3 ? globalIdx + 1 : undefined}
                      onMouseEnter={globalIdx < 3 ? () => setHoveredTop3Idx(globalIdx) : undefined}
                      onMouseLeave={globalIdx < 3 ? () => setHoveredTop3Idx(null) : undefined}
                      onClick={() => onToggleExpandRow(row.player.playerId)}
                      style={
                        podiumTheme && !isExpanded
                          ? { backgroundImage: podiumTheme.rowWash }
                          : undefined
                      }
                      className={`group cursor-pointer transition-colors ${
                        isExpanded
                          ? 'bg-[#16223A]/80'
                          : 'hover:bg-white/[0.035]'
                      } ${!row.qualified ? 'opacity-65' : ''}`}
                    >
                      {/* Position */}
                      <td
                        className={`py-2.5 px-2 text-center w-10 font-mono tabular-nums text-[12.5px] font-semibold whitespace-nowrap ${
                          isWorst ? 'text-[#FF6B6B]' : 'text-[#94A3B8]'
                        }`}
                      >
                        {podiumTheme ? (
                          <span
                            className={`inline-flex items-center justify-center min-w-[26px] h-[22px] px-1 rounded-[6px] border text-[11.5px] font-black leading-none ${podiumTheme.rankPillClass}`}
                          >
                            #{globalIdx + 1}
                          </span>
                        ) : (
                          `#${globalIdx + 1}`
                        )}
                      </td>

                      {/* Player Identity */}
                      <td className="py-2.5 px-2.5 w-[228px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <PlayerPortrait player={row.player} variant="avatar" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[13.5px] font-semibold text-white truncate">
                                {row.player.officialName}
                              </span>
                              {row.hasPlayerStatsAggregate && row.matchesInWindow === 0 ? (
                                <span
                                  className="px-1 py-0.2 rounded bg-[#00F5B8]/12 border border-[#00F5B8]/30 text-[9.5px] font-mono font-semibold text-[#00F5B8]"
                                  title="Estadísticas reales últimos 12 meses (/player-stats)"
                                >
                                  L12
                                </span>
                              ) : !row.qualified ? (
                                <span
                                  className="px-1 py-0.2 rounded bg-white/[0.06] text-[10px] font-mono text-[#94A3B8]"
                                  title="Muestra por debajo del mínimo de calificación"
                                >
                                  M:{row.matchesInWindow}
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1">
                              <CountryFlag code={row.player.nationality} className="w-4 h-2.5 rounded-[2px] shrink-0 overflow-hidden inline-block" />
                              <span className="text-[11px] font-mono text-[#94A3B8]">
                                {row.player.nationality}
                              </span>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-[5px] text-[11.5px] font-extrabold font-mono tabular-nums leading-none whitespace-nowrap border ${
                                  row.player.latestRank <= 10
                                    ? 'bg-[#F59E0B]/20 border-[#FBBF24]/55 text-[#FDE68A]'
                                    : row.player.latestRank <= 50
                                    ? 'bg-[#008BFF]/22 border-[#38BDF8]/50 text-[#BAE6FD]'
                                    : 'bg-white/[0.08] border-white/20 text-[#E2E8F0]'
                                }`}
                                title={`Ranking oficial ${row.player.tour}: ${row.player.latestRank >= 999 ? 'Sin ranking' : `#${row.player.latestRank}`}`}
                              >
                                {row.player.tour} {row.player.latestRank >= 999 ? 'S/R' : `#${row.player.latestRank}`}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* MANDATORY: Racha {period.short} (vs Media) · Δ — SOLID filled square badges */}
                      <td className={`py-2.5 px-2.5 ${filters.period === 'U5' ? 'w-[224px]' : 'w-[260px]'}`}>
                        {(() => {
                          if (row.rachaU5.length === 0) {
                            const windowLimit =
                              filters.period === 'U5'
                                ? 5
                                : filters.period === 'U10'
                                ? 10
                                : filters.period === 'U15'
                                ? 15
                                : filters.period === 'U20'
                                ? 20
                                : 5;
                            const finishedRecent = row.allMatches
                              .filter((m) => m.status === 'Finished')
                              .slice(0, windowLimit)
                              .reverse();

                            if (finishedRecent.length > 0) {
                              const wins = finishedRecent.filter((m) => m.won).length;
                              const isCompactWl = finishedRecent.length > 5;
                              const winPct = (wins / finishedRecent.length) * 100;
                              const wlDelta = winPct - 50;
                              const wlPositive = wlDelta >= 0;
                              return (
                                <div className="flex items-center whitespace-nowrap">
                                  <div
                                    className={
                                      isCompactWl
                                        ? 'grid grid-cols-10 gap-[2px] shrink-0'
                                        : 'flex items-center gap-1 shrink-0'
                                    }
                                    aria-label={`Racha G/P reciente: ${wins} victorias de ${finishedRecent.length}`}
                                  >
                                    {finishedRecent.map((m, idx) => {
                                      const isNewest = idx === finishedRecent.length - 1;
                                      const isOldest = idx === 0;
                                      const orderTag = isNewest
                                        ? 'Último partido · '
                                        : isOldest
                                        ? 'Más antiguo · '
                                        : '';
                                      return (
                                        <span
                                          key={m.matchId}
                                          title={`${orderTag}${m.date} vs ${m.opponentName} (${m.baseSurface}) · ${m.won ? 'Victoria' : 'Derrota'} ${m.score} · Racha G/P (sin box score de ${activeMetricDef.shortLabel} aún; clic para ampliar)`}
                                          className={`${
                                            isCompactWl
                                              ? 'w-[16px] h-[16px] rounded-[4px] text-[9.5px]'
                                              : 'w-[22px] h-[22px] rounded-[5px] text-[11.5px]'
                                          } flex items-center justify-center font-bold leading-none ${
                                            m.won
                                              ? 'bg-[#00F5B8] text-[#060912]'
                                              : 'bg-[#FF4D4D] text-white'
                                          } ${
                                            isNewest
                                              ? 'ring-1 ring-white/85 ring-offset-1 ring-offset-[#0B1120]'
                                              : ''
                                          }`}
                                        >
                                          {m.won ? '✓' : '✕'}
                                        </span>
                                      );
                                    })}
                                  </div>
                                  <div className="ml-1.5 min-w-[48px] flex flex-col justify-center leading-tight">
                                    <span
                                      className={`font-mono tabular-nums text-[12px] font-semibold ${
                                        wlPositive ? 'text-[#00F5B8]' : 'text-[#FF4D4D]'
                                      }`}
                                      title={`Racha real G/P: ${wins}/${finishedRecent.length} (${winPct.toFixed(0)}%) vs 50%`}
                                    >
                                      {wlPositive ? '▲' : '▼'} {wlDelta >= 0 ? '+' : ''}
                                      {wlDelta.toFixed(0)}%
                                    </span>
                                    <span className="font-mono tabular-nums text-[9.5px] text-[#94A3B8]">
                                      G/P · {wins}/{finishedRecent.length}
                                    </span>
                                  </div>
                                </div>
                              );
                            }

                            const nextMatch = row.allMatches[0];
                            const formPts = row.player.formPointsLast12;
                            return (
                              <div className="flex items-center gap-2 whitespace-nowrap text-[11px]">
                                {nextMatch?.status === 'Live' ? (
                                  <span className="px-2 py-0.5 rounded bg-[#FF6800]/15 border border-[#FF6800]/40 text-[#FF6800] font-bold">
                                    ● EN VIVO
                                  </span>
                                ) : formPts != null ? (
                                  <span className="px-2 py-0.5 rounded bg-[#00F5B8]/12 border border-[#00F5B8]/30 text-[#00F5B8] font-mono font-semibold tabular-nums">
                                    Forma {formPts.toFixed(1)}
                                  </span>
                                ) : (
                                  <span className="text-[#64748B] font-mono">Próximo</span>
                                )}
                                {nextMatch && (
                                  <span className="text-[#94A3B8] truncate max-w-[125px]" title={`${nextMatch.tournamentName} · ${nextMatch.score}`}>
                                    vs {nextMatch.opponentName.split(' ').slice(-1)[0]}
                                  </span>
                                )}
                              </div>
                            );
                          }
                          const isCompactGrid = row.rachaU5.length > 5;
                          return (
                            <div className="flex items-center whitespace-nowrap">
                              <div
                                className={
                                  isCompactGrid
                                    ? 'grid grid-cols-10 gap-[2px] shrink-0'
                                    : 'flex items-center gap-1 shrink-0'
                                }
                                aria-label={`Racha reciente (${periodLabel.noun}) vs media: ${row.hitsCount} de ${row.rachaU5.length}`}
                              >
                                {row.rachaU5.map((item, itemIdx) => {
                                  const isNewest = itemIdx === row.rachaU5.length - 1;
                                  const isOldest = itemIdx === 0;
                                  const orderTag = isNewest
                                    ? 'Último partido · '
                                    : isOldest
                                    ? 'Más antiguo · '
                                    : '';
                                  return (
                                    <span
                                      key={item.matchId}
                                      title={`${orderTag}${item.date} vs ${item.opponentName} (${item.surface}) · ${item.value.toFixed(1)} vs media ${row.baselineAvgForMetric.toFixed(1)}`}
                                      className={`${
                                        isCompactGrid
                                          ? 'w-[16px] h-[16px] rounded-[4px] text-[9.5px]'
                                          : 'w-[22px] h-[22px] rounded-[5px] text-[11.5px]'
                                      } flex items-center justify-center font-bold leading-none ${
                                        item.hit
                                          ? 'bg-[#00F5B8] text-[#060912]'
                                          : 'bg-[#FF4D4D] text-white'
                                      } ${
                                        isNewest
                                          ? 'ring-1 ring-white/85 ring-offset-1 ring-offset-[#0B1120]'
                                          : ''
                                      }`}
                                    >
                                      {item.hit ? '✓' : '✕'}
                                    </span>
                                  );
                                })}
                              </div>
                              <div className="ml-1.5 min-w-[48px] flex flex-col justify-center leading-tight">
                                <span
                                  className={`font-mono tabular-nums text-[12px] font-semibold ${
                                    isDeltaPositive ? 'text-[#00F5B8]' : 'text-[#FF4D4D]'
                                  }`}
                                  title={`Delta ${periodLabel.short} (${row.u5AvgForMetric.toFixed(1)}) vs base (${row.baselineAvgForMetric.toFixed(1)})`}
                                >
                                  {deltaArrow} {deltaSign}
                                  {delta.toFixed(1)}
                                </span>
                                {isCompactGrid && (
                                  <span
                                    className="font-mono tabular-nums text-[10px] text-[#94A3B8]"
                                    title={`${row.hitsCount} aciertos sobre ${row.rachaU5.length} partidos mostrados`}
                                  >
                                    {row.hitsCount}/{row.rachaU5.length}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </td>

                      {/* Dynamic Metric Columns */}
                      {sortedMetricDefs.map((col) => {
                        const val = row.metrics[col.key] ?? null;
                        const isActive = col.key === filters.metricKey;
                        const isLastRow = idx === pageRows.length - 1;
                        const tone = getRankingCellSemanticTone(col.key, val, filters.tour);
                        const toneClass = getSemanticToneColorClass(tone);
                        return (
                          <td
                            key={col.key}
                            data-col-key={col.key}
                            data-active-col={isActive ? 'true' : undefined}
                            className={`py-2.5 px-1.5 w-[86px] text-right font-mono tabular-nums text-[13px] whitespace-nowrap transition-colors ${
                              isActive
                                ? isWorst
                                  ? `font-bold text-[#FFE4E6] bg-[#FF6B6B]/[0.085] border-x border-[#FF6B6B]/30 shadow-[inset_0_0_14px_rgba(255,107,107,0.12)] ${isLastRow ? 'border-b border-b-[#FF6B6B]/45' : ''}`
                                  : `font-bold text-[#ECFDF5] bg-[#00F5B8]/[0.085] border-x border-[#00F5B8]/30 shadow-[inset_0_0_14px_rgba(0,245,184,0.12)] ${isLastRow ? 'border-b border-b-[#00F5B8]/45' : ''}`
                                : `font-medium ${toneClass}`
                            }`}
                          >
                            {formatRankingMetricValue(val, col.format, filters.mode)}
                          </td>
                        );
                      })}

                      {/* Accordion Expand Trigger */}
                      <td className="py-2 px-2 w-12 text-center">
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
                            <div className="p-3 w-full [contain:inline-size]">
                              <PlayerAccordion
                                row={row}
                                metricDef={activeMetricDef}
                                filters={filters}
                                top100Avg={top100Avg}
                                compareCandidates={rows}
                                telemetryScope={telemetryScope}
                                onTelemetryScopeChange={setTelemetryScope}
                                chartVariant={chartVariant}
                                onChartVariantChange={onChartVariantChange}
                                onPeriodChange={(period) => onFilterChange({ period })}
                                onOpenPropsForPlayer={onOpenPropsForPlayer}
                                onOpenDnaForPlayer={onOpenDnaForPlayer}
                                allPlayers={allPlayers}
                                hideTopPair={hideAccordionTopPair}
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
        <Top3ListGlowOverlay
          containerRef={tableScrollRef}
          rowRefs={top3RowRefs}
          rowCount={safePage === 1 ? pageRows.length : 0}
          isWorst={isWorst}
          hoveredIndex={hoveredTop3Idx}
          layoutKey={`${safePage}|${pageRows.slice(0, 3).map((r) => r.player.playerId).join('|')}|${expandedPlayerId ?? ''}|${isExpandedCols ? '1' : '0'}|${sortedMetricDefs.length}|${filters.period}|${filters.sortOrder}`}
        />
      </div>

      {/* Pagination Bar (50 players per page) */}
      {rows.length > 0 && (
        <div
          data-testid="players-table-pagination"
          className="px-4 py-3 border-t border-white/[0.08] bg-[#080D1A]/75 flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <span className="text-[#94A3B8] tabular-nums">
            Mostrando{' '}
            <strong className="text-white font-semibold">
              {rangeStart}–{rangeEnd}
            </strong>{' '}
            de <strong className="text-white font-semibold">{rows.length}</strong> jugadores
            {totalPages > 1 ? ` · Página ${safePage} de ${totalPages}` : ''}
          </span>

          {onPageChange && totalPages > 1 && (
            <div className="inline-flex items-center gap-1.5" role="navigation" aria-label="Paginación de jugadores">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => onPageChange(safePage - 1)}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-white/[0.12] bg-[#0B1120] text-[#E2E8F0] font-semibold hover:bg-white/[0.06] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Anterior</span>
              </button>

              <div className="inline-flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                  const active = pageNum === safePage;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => onPageChange(pageNum)}
                      className={`min-w-[32px] h-8 px-2 rounded-lg font-mono font-bold tabular-nums transition-all cursor-pointer ${
                        active
                          ? 'bg-[#00F5B8] text-[#050A14] shadow-[0_0_14px_rgba(0,245,184,0.3)]'
                          : 'border border-white/[0.1] bg-[#0B1120] text-[#CBD5E1] hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => onPageChange(safePage + 1)}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-white/[0.12] bg-[#0B1120] text-[#E2E8F0] font-semibold hover:bg-white/[0.06] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <span>Siguiente</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
