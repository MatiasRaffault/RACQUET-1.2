import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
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
  onOpenRivalPicker: () => void;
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
  onOpenRivalPicker,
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
    <aside className="lg:col-span-3 flex flex-col gap-2 min-w-0 lg:h-[576px]">
      {/* Search input + Exclusive Collapsible Metric Accordion (Data Bet 19 & Data Analytics 28) */}
      <div className="bg-[#080F1E] border border-white/10 rounded-xl p-2 flex flex-col gap-1.5 flex-1 min-h-0">
        {/* Search bar */}
        <div className="relative shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar métrica..."
            aria-label="Buscar métrica"
            className="w-full h-8 pl-8 pr-7 rounded-lg bg-[#0B1324] border border-white/10 text-[12px] text-white placeholder:text-[#94A3B8] focus:outline-none focus:border-[#00C8FF] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpiar búsqueda de métrica"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Scrollable Accordion body — fixed height container so Proyección vs Rival never shifts */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-1 scrollbar-thin-subtle">
          {filteredGroups.length === 0 ? (
            <div className="py-6 text-center text-[11px] text-slate-400">
              Sin métricas para «{searchQuery}».
            </div>
          ) : (
            filteredGroups.map((group) => {
              const modeKey = toAccordionMode(group.mode);
              const isModeOpen = normalizedQuery ? true : expandedMode === modeKey;
              const fallbackTotal =
                group.mode === 'DATA_BET' ? DATA_BET_METRICS.length : DATA_ANALYTICS_METRICS.length;

              return (
                <div
                  key={group.mode}
                  className="rounded-lg bg-[#060C18]/75 border border-white/[0.06] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleMode(group.mode)}
                    aria-expanded={isModeOpen}
                    className={`w-full h-7 px-2 rounded-lg flex items-center justify-between text-[13px] border transition-all duration-200 cursor-pointer ${
                      isModeOpen
                        ? 'bg-[#00C8FF]/15 border-[#00C8FF]/45 text-[#00C8FF] font-semibold'
                        : 'bg-transparent border-transparent text-[#CBD5E1] font-semibold hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      {isModeOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-[#00C8FF] shrink-0 transition-transform duration-200" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0 transition-transform duration-200" />
                      )}
                      <span className="truncate">
                        {group.label}{' '}
                        <span
                          className={`font-mono text-[11px] font-semibold tabular-nums ${
                            isModeOpen ? 'text-[#00C8FF]/85' : 'text-[#94A3B8]'
                          }`}
                        >
                          ({group.totalCount || fallbackTotal})
                        </span>
                      </span>
                    </span>
                  </button>

                  <div
                    className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                      isModeOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                    aria-hidden={!isModeOpen}
                  >
                    <div className="overflow-hidden">
                      <div className="px-1.5 pb-1 pt-1 space-y-0.5">
                        {group.subTabs.map((sub) => {
                          const isSubOpen = normalizedQuery
                            ? true
                            : isModeOpen && expandedSubcategory === sub.def.id;

                          return (
                            <div key={sub.def.id} className="space-y-0.5">
                              <button
                                type="button"
                                tabIndex={isModeOpen ? 0 : -1}
                                onClick={() => toggleSubTab(group.mode, sub.def.id)}
                                aria-expanded={isSubOpen}
                                className={`w-full h-[23px] px-1.5 rounded-md border flex items-center justify-between text-[12px] transition-all duration-200 cursor-pointer ${
                                  isSubOpen
                                    ? 'bg-[#7CE8FF]/15 border-[#7CE8FF]/35 text-[#7CE8FF] font-semibold'
                                    : 'bg-transparent border-transparent text-[#CBD5E1] font-medium hover:text-white hover:bg-white/[0.04]'
                                }`}
                              >
                                <span className="flex items-center gap-1 truncate">
                                  {isSubOpen ? (
                                    <ChevronDown className="w-3 h-3 text-[#7CE8FF] shrink-0 transition-transform duration-200" />
                                  ) : (
                                    <ChevronRight className="w-3 h-3 text-[#64748B] shrink-0 transition-transform duration-200" />
                                  )}
                                  <span className="truncate">{sub.def.label}</span>
                                </span>
                                <span
                                  className={`font-mono text-[10px] tabular-nums shrink-0 ${
                                    isSubOpen ? 'text-[#7CE8FF]/85' : 'text-[#94A3B8]'
                                  }`}
                                >
                                  ({sub.items.length})
                                </span>
                              </button>

                              <div
                                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                                  isSubOpen
                                    ? 'grid-rows-[1fr] opacity-100'
                                    : 'grid-rows-[0fr] opacity-0'
                                }`}
                                aria-hidden={!isSubOpen}
                              >
                                <div className="overflow-hidden">
                                  <div className="space-y-0.5 pl-1 py-0.5">
                                    {sub.items.map((item) => {
                                      const isActive = item.def.key === activeMetricKey;
                                      const positive = item.isPositive;

                                      return (
                                        <button
                                          key={item.def.key}
                                          type="button"
                                          tabIndex={isSubOpen ? 0 : -1}
                                          onClick={() =>
                                            handleMetricClick(group.mode, sub.def.id, item.def.key)
                                          }
                                          aria-pressed={isActive}
                                          className={`w-full h-[25px] px-2 rounded-md flex items-center justify-between gap-1.5 text-[12px] transition-colors cursor-pointer ${
                                            isActive
                                              ? 'bg-[#00C8FF] text-[#060912] font-semibold'
                                              : 'bg-white/[0.02] hover:bg-white/[0.06] text-slate-200 font-medium'
                                          }`}
                                        >
                                          <span className="truncate text-left flex-1 min-w-0">
                                            {item.def.label}
                                          </span>
                                          <span
                                            className={`inline-flex items-center gap-1 px-2 py-[2px] rounded-md text-[11.5px] font-bold font-mono tabular-nums leading-none shrink-0 ${
                                              isActive
                                                ? positive
                                                  ? 'bg-[#060912]/85 text-[#00E676]'
                                                  : 'bg-[#060912]/85 text-[#FF5C6C]'
                                                : positive
                                                ? 'bg-[#00E676]/15 text-[#00E676]'
                                                : 'bg-[#FF4D4D]/16 text-[#FF4D4D]'
                                            }`}
                                          >
                                            {positive ? (
                                              <TrendingUp className="w-3 h-3 shrink-0" />
                                            ) : (
                                              <TrendingDown className="w-3 h-3 shrink-0" />
                                            )}
                                            {item.deltaFormatted}
                                          </span>
                                          <span
                                            className={`font-mono text-[12px] font-semibold tabular-nums shrink-0 min-w-[36px] text-right ${
                                              isActive
                                                ? 'text-[#060912]'
                                                : positive
                                                ? 'text-[#00E676]'
                                                : 'text-[#FF4D4D]'
                                            }`}
                                          >
                                            {item.valueFormatted}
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
      </div>

      {/* Bottom Card: Proyección vs Rival (anchored lower and compact so full accordion stays visible) */}
      <div className="bg-[#080F1E] border border-white/10 rounded-xl p-2 flex flex-col gap-1 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-white">
            <Sparkles className="w-3.5 h-3.5 text-[#00C8FF] shrink-0" />
            Proyección vs Rival
          </span>
          {selectedRival && (
            <span className="font-mono font-bold text-[12px] tabular-nums text-[#00E676]">
              {projFormatted}{' '}
              <span
                className={`text-[10px] font-semibold ${
                  projection.edgeVsLine >= 0 ? 'text-[#00E676]' : 'text-[#FF4D4D]'
                }`}
              >
                ({projection.edgeVsLine >= 0 ? '+' : ''}
                {projection.edgeVsLine.toFixed(1)})
              </span>
            </span>
          )}
        </div>

        <p className="text-[11px] text-[#94A3B8] leading-tight truncate">
          {selectedRival
            ? projection.rationale
            : 'Seleccioná un rival para proyectar este mercado'}
        </p>

        <button
          type="button"
          onClick={onOpenRivalPicker}
          className="w-full h-7 mt-0.5 rounded-lg bg-[#0B172A] hover:bg-[#00C8FF]/15 border border-[#00C8FF]/45 text-[12px] font-semibold text-[#29D3FF] hover:text-white flex items-center justify-center gap-1 transition-colors cursor-pointer"
        >
          <span>
            {selectedRival ? `Rival: ${selectedRival.identity.shortName}` : 'Elegir rival'}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-[#00C8FF]" />
        </button>
      </div>
    </aside>
  );
};
