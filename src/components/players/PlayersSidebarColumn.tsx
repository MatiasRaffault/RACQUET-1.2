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
  const [searchQuery, setSearchQuery] = useState('');
  const [openModes, setOpenModes] = useState<Record<PlayerPropsMode, boolean>>({
    DATA_BET: true,
    DATA_ANALYTICS: false,
  });
  const [openSubTabs, setOpenSubTabs] = useState<Record<string, boolean>>({
    RESUMEN_BET: true,
  });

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
    setOpenModes((prev) => ({ ...prev, [mode]: !prev[mode] }));
  };

  const toggleSubTab = (subTabId: string) => {
    setOpenSubTabs((prev) => ({ ...prev, [subTabId]: !prev[subTabId] }));
  };

  const projFormatted = formatRankingMetricValue(
    projection.projectedValue,
    activeMetricDef.format,
    activeMetricDef.mode
  );

  return (
    <aside className="lg:col-span-3 flex flex-col gap-2.5 min-w-0 lg:h-[466px]">
      {/* Search input + Collapsible Metric Accordion (Data Bet 19 & Data Analytics 28) */}
      <div className="bg-[#080F1E] border border-white/10 rounded-xl p-2 flex flex-col gap-2 flex-1 min-h-0">
        {/* Search bar */}
        <div className="relative shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar métrica..."
            aria-label="Buscar métrica"
            className="w-full h-8 pl-8 pr-7 rounded-lg bg-[#0B1324] border border-white/10 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00C8FF] transition-colors"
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
              const isModeOpen = normalizedQuery ? true : Boolean(openModes[group.mode]);
              const isModeActive = activeMode === group.mode;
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
                    className={`w-full h-7 px-2 flex items-center justify-between text-[11.5px] font-bold transition-colors cursor-pointer ${
                      isModeOpen || isModeActive
                        ? 'text-white bg-white/[0.03]'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.03]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      {isModeOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-[#00C8FF] shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span className="truncate">
                        {group.label}{' '}
                        <span className="font-mono font-semibold text-slate-400 tabular-nums">
                          ({group.totalCount || fallbackTotal})
                        </span>
                      </span>
                    </span>
                  </button>

                  {isModeOpen && (
                    <div className="px-1.5 pb-1 pt-0.5 space-y-0.5">
                      {group.subTabs.map((sub) => {
                        const isSubOpen = normalizedQuery
                          ? true
                          : openSubTabs[sub.def.id] ?? sub.def.id === activeSubTabId;

                        return (
                          <div key={sub.def.id} className="space-y-0.5">
                            <button
                              type="button"
                              onClick={() => toggleSubTab(sub.def.id)}
                              aria-expanded={isSubOpen}
                              className="w-full h-[22px] px-1.5 rounded flex items-center justify-between text-[10.5px] font-semibold text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
                            >
                              <span className="flex items-center gap-1 truncate">
                                {isSubOpen ? (
                                  <ChevronDown className="w-3 h-3 text-[#29D3FF] shrink-0" />
                                ) : (
                                  <ChevronRight className="w-3 h-3 text-slate-500 shrink-0" />
                                )}
                                <span className="truncate">{sub.def.label}</span>
                              </span>
                              <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                                ({sub.items.length})
                              </span>
                            </button>

                            {isSubOpen && (
                              <div className="space-y-0.5 pl-1">
                                {sub.items.map((item) => {
                                  const isActive = item.def.key === activeMetricKey;
                                  const positive = item.isPositive;

                                  return (
                                    <button
                                      key={item.def.key}
                                      type="button"
                                      onClick={() =>
                                        onSelectMetric(group.mode, sub.def.id, item.def.key)
                                      }
                                      aria-pressed={isActive}
                                      className={`w-full h-[25px] px-2 rounded-md flex items-center justify-between gap-1.5 text-[11px] transition-colors cursor-pointer ${
                                        isActive
                                          ? 'bg-[#00C8FF] text-[#060912] font-bold'
                                          : 'bg-white/[0.02] hover:bg-white/[0.06] text-slate-200 font-medium'
                                      }`}
                                    >
                                      <span className="truncate text-left flex-1 min-w-0">
                                        {item.def.label}
                                      </span>
                                      <span
                                        className={`inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded text-[9.5px] font-extrabold font-mono tabular-nums shrink-0 ${
                                          isActive
                                            ? 'bg-[#060912]/15 text-[#060912]'
                                            : positive
                                            ? 'bg-[#00C8FF]/14 text-[#29D3FF]'
                                            : 'bg-[#FF4D4D]/16 text-[#FF4D4D]'
                                        }`}
                                      >
                                        {positive ? (
                                          <TrendingUp className="w-2.5 h-2.5 shrink-0" />
                                        ) : (
                                          <TrendingDown className="w-2.5 h-2.5 shrink-0" />
                                        )}
                                        {item.deltaFormatted}
                                      </span>
                                      <span
                                        className={`font-mono text-[10.5px] font-bold tabular-nums shrink-0 min-w-[34px] text-right ${
                                          isActive ? 'text-[#060912]' : 'text-slate-100'
                                        }`}
                                      >
                                        {item.valueFormatted}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Card: Proyección vs Rival (replaces Nivel del Rival block) */}
      <div className="bg-[#080F1E] border border-white/10 rounded-xl p-2.5 flex flex-col gap-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
            <Sparkles className="w-3.5 h-3.5 text-[#00C8FF] shrink-0" />
            Proyección vs Rival
          </span>
          {selectedRival && (
            <span className="font-mono font-extrabold text-[11px] tabular-nums text-[#29D3FF]">
              {projFormatted}{' '}
              <span className="text-[10px] text-slate-400">
                ({projection.edgeVsLine >= 0 ? '+' : ''}
                {projection.edgeVsLine.toFixed(1)})
              </span>
            </span>
          )}
        </div>

        <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
          {selectedRival
            ? projection.rationale
            : 'Seleccioná un rival para proyectar este mercado'}
        </p>

        <button
          type="button"
          onClick={onOpenRivalPicker}
          className="w-full h-8 rounded-lg bg-[#0B172A] hover:bg-[#00C8FF]/15 border border-[#00C8FF]/45 text-xs font-semibold text-[#29D3FF] hover:text-white flex items-center justify-center gap-1 transition-colors cursor-pointer"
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
