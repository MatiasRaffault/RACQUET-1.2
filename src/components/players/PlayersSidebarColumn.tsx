import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import type { MetricDefinition, PlayerPropsMode, PlayerRecord } from '../../types/rapid';
import type {
  MetricSidebarItem,
  PlayersSubTabDefinition,
  ProjectionSummary,
} from '../../engine/playersModuleEngine';
import {
  DATA_ANALYTICS_METRICS,
  DATA_BET_METRICS,
  formatRankingMetricValue,
} from '../../engine/metricsCatalog';

export interface AccordionModeGroup {
  mode: PlayerPropsMode;
  label: string;
  totalCount: number;
  subTabs: Array<{
    def: PlayersSubTabDefinition;
    items: MetricSidebarItem[];
  }>;
}

interface PlayersSidebarColumnProps {
  groups: AccordionModeGroup[];
  activeMode: PlayerPropsMode;
  activeSubTabId: string;
  activeMetricKey: string;
  onSelectMetric: (mode: PlayerPropsMode, subTabId: string, metricKey: string) => void;
  activeMetricDef: MetricDefinition;
  projection: ProjectionSummary;
  selectedRival: PlayerRecord | null;
  rivalOptions: PlayerRecord[];
  onSelectRival: (rivalId: string) => void;
  onClearRival: () => void;
  rivalSelectRef?: React.RefObject<HTMLSelectElement | null>;
}

function getSubTabDotColor(subTabId: string): string {
  if (subTabId === 'SAQUE_QUIEBRE' || subTabId === 'SAQUE') return '#0EA5E9';
  if (subTabId === 'JUEGOS_HANDICAP') return '#F59E0B';
  if (subTabId === 'SETS_RESULTADOS') return '#8B5CF6';
  return '#10B981';
}

function formatCompactDelta(delta: number, metricDef: MetricDefinition): string {
  if (!Number.isFinite(delta) || Math.abs(delta) < 0.005) {
    return '0,0';
  }
  const absVal = Math.abs(delta);
  const decimals =
    metricDef.format === 'pct' || metricDef.isBinary
      ? 1
      : absVal >= 10
      ? 1
      : metricDef.key === 'tiebreaksPerMatch'
      ? 2
      : 1;
  const formatted = absVal.toFixed(decimals).replace('.', ',');
  return `${delta > 0 ? '+' : '-'}${formatted}`;
}

export const PlayersSidebarColumn: React.FC<PlayersSidebarColumnProps> = ({
  groups,
  activeMode,
  activeSubTabId,
  activeMetricKey,
  onSelectMetric,
  activeMetricDef,
  projection,
  selectedRival,
  rivalOptions,
  onSelectRival,
  onClearRival,
  rivalSelectRef,
}) => {
  const toAccordionMode = (mode: PlayerPropsMode): 'bet' | 'analytics' =>
    mode === 'DATA_BET' ? 'bet' : 'analytics';

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedMode, setExpandedMode] = useState<'bet' | 'analytics' | null>(() =>
    toAccordionMode(activeMode)
  );
  const [expandedSubcategory, setExpandedSubcategory] = useState<string | null>(
    () => activeSubTabId || 'RESUMEN_BET'
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!normalizedQuery) return groups;
    return groups
      .map((g) => ({
        ...g,
        subTabs: g.subTabs
          .map((st) => ({
            ...st,
            items: st.items.filter(
              (item) =>
                item.def.label.toLowerCase().includes(normalizedQuery) ||
                item.def.shortLabel.toLowerCase().includes(normalizedQuery) ||
                item.def.description.toLowerCase().includes(normalizedQuery) ||
                st.def.label.toLowerCase().includes(normalizedQuery)
            ),
          }))
          .filter((st) => st.items.length > 0),
      }))
      .filter((g) => g.subTabs.length > 0);
  }, [groups, normalizedQuery]);

  const toggleMode = (mode: PlayerPropsMode) => {
    const nextKey = toAccordionMode(mode);
    if (expandedMode === nextKey) {
      setExpandedMode(null);
      setExpandedSubcategory(null);
      return;
    }
    const targetGroup = groups.find((g) => g.mode === mode);
    const firstSubId = targetGroup?.subTabs[0]?.def.id ?? null;
    setExpandedMode(nextKey);
    setExpandedSubcategory(firstSubId);
  };

  const toggleSubTab = (mode: PlayerPropsMode, subTabId: string) => {
    const modeKey = toAccordionMode(mode);
    if (expandedMode !== modeKey) {
      setExpandedMode(modeKey);
      setExpandedSubcategory(subTabId);
      return;
    }
    setExpandedSubcategory((prev) => (prev === subTabId ? null : subTabId));
  };

  const handleMetricClick = (mode: PlayerPropsMode, subTabId: string, metricKey: string) => {
    setExpandedMode(toAccordionMode(mode));
    setExpandedSubcategory(subTabId);
    onSelectMetric(mode, subTabId, metricKey);
  };

  const projFormatted = formatRankingMetricValue(
    projection.projectedValue,
    activeMetricDef.format,
    activeMetricDef.mode
  );

  return (
    <aside className="relative overflow-hidden rounded-[16px] bg-[#0B1220] border border-[#1E293B] p-3 flex flex-col gap-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.55)] min-w-0 lg:min-h-[580px] h-full">
      {/* 1px centered top specular line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#0EA5E9]/40 to-transparent"
      />

      {/* Search bar (h=34px) */}
      <div className="relative shrink-0 z-10">
        <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Buscar métrica..."
          aria-label="Buscar métrica"
          className="w-full h-[36px] pl-8 pr-7 rounded-[8px] bg-[#0D1526] border border-[#1E293B] text-[13.5px] text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#0EA5E9]/70 transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Limpiar búsqueda de métrica"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#F8FAFC] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Scrollable Accordion body */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-1.5 scrollbar-thin-subtle">
        {filteredGroups.length === 0 ? (
          <div className="py-6 text-center text-[13px] text-[#94A3B8]">
            Sin métricas para «{searchQuery}».
          </div>
        ) : (
          filteredGroups.map((group) => {
            const modeKey = toAccordionMode(group.mode);
            const isModeOpen = normalizedQuery ? true : expandedMode === modeKey;
            const fallbackTotal =
              group.mode === 'DATA_BET' ? DATA_BET_METRICS.length : DATA_ANALYTICS_METRICS.length;
            const isBet = group.mode === 'DATA_BET';
            const modeDotColor = isBet ? '#10B981' : '#8B5CF6';

            return (
              <div key={group.mode} className="space-y-1.5">
                {/* Accordion mode header (Data Bet / Data Analytics) */}
                <button
                  type="button"
                  onClick={() => toggleMode(group.mode)}
                  aria-expanded={isModeOpen}
                  className={`w-full px-2.5 py-2 flex items-center justify-between text-[13.5px] whitespace-nowrap transition-colors cursor-pointer ${
                    isModeOpen
                      ? isBet
                        ? 'rounded-[9px] bg-gradient-to-r from-[#10B981]/15 to-[#111B2E]/90 border border-[#10B981]/35 font-bold text-[#F8FAFC]'
                        : 'rounded-[9px] bg-gradient-to-r from-[#8B5CF6]/15 to-[#111B2E]/90 border border-[#8B5CF6]/35 font-bold text-[#F8FAFC]'
                      : 'rounded-[8px] bg-[#0D1526]/80 border border-[#1E293B]/80 font-semibold text-[#94A3B8] hover:border-[#334155] hover:text-[#CBD5E1]'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate min-w-0">
                    {isModeOpen ? (
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{
                          backgroundColor: modeDotColor,
                          boxShadow: `0 0 8px ${modeDotColor}`,
                        }}
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                    )}
                    {!isModeOpen && (
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: modeDotColor }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate tabular-nums">
                      {group.label} ({group.totalCount || fallbackTotal})
                    </span>
                  </span>
                  {isModeOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-[#64748B] shrink-0 -rotate-90" />
                  )}
                </button>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    isModeOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                  aria-hidden={!isModeOpen}
                >
                  <div className="overflow-hidden">
                    <div className="space-y-1.5 pt-0.5">
                      {group.subTabs.map((sub) => {
                        const isSubOpen = normalizedQuery
                          ? true
                          : isModeOpen && expandedSubcategory === sub.def.id;
                        const dotColor = getSubTabDotColor(sub.def.id);

                        return (
                          <div key={sub.def.id} className="space-y-1">
                            {isSubOpen ? (
                              <button
                                type="button"
                                tabIndex={isModeOpen ? 0 : -1}
                                onClick={() => toggleSubTab(group.mode, sub.def.id)}
                                aria-expanded={isSubOpen}
                                className="w-full px-1.5 py-0.5 flex items-center justify-between text-[12px] font-semibold text-[#64748B] hover:text-[#94A3B8] whitespace-nowrap transition-colors cursor-pointer"
                              >
                                <span className="truncate tabular-nums">
                                  {sub.def.label} ({sub.items.length})
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                tabIndex={isModeOpen ? 0 : -1}
                                onClick={() => toggleSubTab(group.mode, sub.def.id)}
                                aria-expanded={isSubOpen}
                                className="w-full rounded-[8px] bg-[#0D1526]/80 border border-[#1E293B]/80 px-2.5 py-2 flex items-center justify-between text-[13px] font-medium text-[#94A3B8] hover:border-[#334155] hover:text-[#CBD5E1] whitespace-nowrap transition-colors cursor-pointer"
                              >
                                <span className="flex items-center gap-1.5 truncate min-w-0">
                                  <ChevronRight className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: dotColor }}
                                    aria-hidden="true"
                                  />
                                  <span className="truncate tabular-nums">
                                    {sub.def.label} ({sub.items.length})
                                  </span>
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                              </button>
                            )}

                            <div
                              className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                                isSubOpen
                                  ? 'grid-rows-[1fr] opacity-100'
                                  : 'grid-rows-[0fr] opacity-0'
                              }`}
                              aria-hidden={!isSubOpen}
                            >
                              <div className="overflow-hidden">
                                <div className="space-y-1 py-0.5">
                                  {sub.items.map((item) => {
                                    const isActive = item.def.key === activeMetricKey;
                                    const isL12Agg = item.deltaFormatted === 'L12';
                                    const rawDelta =
                                      (item.windowAvg ?? 0) -
                                      (item.baselineAvg ?? item.windowAvg ?? 0);
                                    const isDeltaNeg = !isL12Agg && rawDelta < -0.005;
                                    const isDeltaPos = !isL12Agg && rawDelta > 0.005;
                                    const deltaLabel = isL12Agg
                                      ? 'L12'
                                      : formatCompactDelta(rawDelta, item.def);
                                    const arrow = isL12Agg
                                      ? ''
                                      : isDeltaNeg
                                      ? '▾'
                                      : isDeltaPos
                                      ? '▴'
                                      : '·';

                                    return (
                                      <button
                                        key={item.def.key}
                                        type="button"
                                        tabIndex={isSubOpen ? 0 : -1}
                                        onClick={() =>
                                          handleMetricClick(group.mode, sub.def.id, item.def.key)
                                        }
                                        aria-pressed={isActive}
                                        className={`w-full flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                                          isActive
                                            ? 'relative overflow-hidden rounded-[10px] bg-gradient-to-r from-[#0EA5E9]/25 via-[#2563EB]/18 to-[#111B2E]/90 border border-[#0EA5E9]/65 px-2.5 py-2 text-[13px] shadow-[0_0_16px_rgba(14,165,233,0.18)]'
                                            : 'rounded-[8px] px-2.5 py-1.5 border border-transparent hover:bg-[#111B2E]/80 text-[13px]'
                                        }`}
                                      >
                                        {isActive && (
                                          <span
                                            aria-hidden="true"
                                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[#38BDF8] shadow-[0_0_10px_#0EA5E9]"
                                          />
                                        )}
                                        <span
                                          className={`truncate text-left flex-1 min-w-0 ${
                                            isActive
                                              ? 'font-bold text-[#F8FAFC] pl-1'
                                              : 'font-medium text-[#CBD5E1]'
                                          }`}
                                        >
                                          {item.def.label}
                                        </span>

                                        <span className="flex items-center gap-1.5 shrink-0">
                                          {item.windowAvg !== null && (
                                            <span
                                              className={`inline-flex items-center gap-0.5 rounded-[5px] px-1.5 py-[1px] font-bold tabular-nums whitespace-nowrap border ${
                                                isL12Agg
                                                  ? isActive
                                                    ? 'text-[10px] bg-[#00F5B8]/15 border-[#00F5B8]/45 text-[#00F5B8] tracking-wide'
                                                    : 'text-[10px] bg-[#0F172A]/80 border-[#1E293B] text-[#64748B] tracking-wide'
                                                  : isActive
                                                  ? isDeltaNeg
                                                    ? 'text-[11.5px] bg-[#F43F5E]/20 border-[#F43F5E]/55 text-[#FDA4AF]'
                                                    : isDeltaPos
                                                    ? 'text-[11.5px] bg-[#10B981]/20 border-[#10B981]/50 text-[#6EE7B7]'
                                                    : 'text-[11.5px] bg-[#111B2E] border-[#334155] text-[#CBD5E1]'
                                                  : isDeltaNeg
                                                  ? 'text-[11.5px] border-transparent text-[#FB7185]'
                                                  : isDeltaPos
                                                  ? 'text-[11.5px] border-transparent text-[#34D399]'
                                                  : 'text-[11.5px] border-transparent text-[#64748B]'
                                              }`}
                                            >
                                              {arrow && <span>{arrow}</span>}
                                              <span>{deltaLabel}</span>
                                            </span>
                                          )}

                                          <span
                                            className={`tabular-nums whitespace-nowrap min-w-[36px] text-right ${
                                              isActive
                                                ? 'text-[13.5px] font-black text-[#F8FAFC]'
                                                : 'text-[13px] font-bold text-[#F8FAFC]'
                                            }`}
                                          >
                                            {item.valueFormatted}
                                          </span>
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom 3D Obsidian Card: Proyección vs Rival */}
      <div className="relative z-10 rounded-[10px] bg-gradient-to-b from-[#131E33] to-[#0D1526] border border-[#1E293B] p-2.5 mt-auto shrink-0 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13.5px] font-bold text-[#F8FAFC] truncate">
            Proyección vs Rival
          </span>
          {selectedRival && (
            <span className="text-[12.5px] font-bold tabular-nums whitespace-nowrap text-[#34D399]">
              {projFormatted}{' '}
              <span
                className={
                  projection.edgeVsLine >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'
                }
              >
                ({projection.edgeVsLine >= 0 ? '+' : ''}
                {projection.edgeVsLine.toFixed(1)})
              </span>
            </span>
          )}
        </div>

        {selectedRival && (
          <p className="text-[12px] text-[#94A3B8] leading-snug truncate">
            {projection.rationale}
          </p>
        )}

        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <label htmlFor="players-select-rival" className="sr-only">
              Seleccionar rival para proyección
            </label>
            <select
              ref={rivalSelectRef}
              id="players-select-rival"
              value={selectedRival?.identity.playerId ?? ''}
              onChange={(e) => onSelectRival(e.target.value)}
              className={`w-full h-[32px] pl-2.5 pr-7 rounded-[8px] bg-[#0B1220] border text-[12.5px] font-medium appearance-none truncate transition-colors cursor-pointer focus:outline-none focus-visible:border-[#0EA5E9] ${
                selectedRival
                  ? 'border-[#0EA5E9]/55 text-[#F8FAFC]'
                  : 'border-[#1E293B] text-[#94A3B8] hover:border-[#334155] hover:text-[#CBD5E1]'
              }`}
            >
              <option value="" className="bg-[#0B1220] text-[#CBD5E1]">
                Elegir rival...
              </option>
              {rivalOptions.map((p) => (
                <option
                  key={p.identity.playerId}
                  value={p.identity.playerId}
                  className="bg-[#0B1220] text-[#F8FAFC]"
                >
                  vs {p.identity.latestRank >= 999 ? 'S/R' : `#${p.identity.latestRank}`} {p.identity.officialName}
                </option>
              ))}
            </select>
            <ChevronDown
              className={`w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none ${
                selectedRival ? 'text-[#38BDF8]' : 'text-[#64748B]'
              }`}
              aria-hidden="true"
            />
          </div>
          {selectedRival && (
            <button
              type="button"
              onClick={onClearRival}
              aria-label="Quitar rival seleccionado"
              className="h-[30px] w-[30px] rounded-[8px] bg-[#0B1220] border border-[#1E293B] text-[#94A3B8] hover:border-[#334155] hover:text-[#F8FAFC] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
