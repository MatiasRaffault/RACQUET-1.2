import React from 'react';
import { ChevronDown, X } from 'lucide-react';
import type {
  FilterState,
  LiveSurfaceKey,
  MetricDefinition,
  RankingStatsWindowKey,
  SidebarRivalTier,
  TournamentInfo,
} from '../types/rapid';
import { ALL_METRICS } from '../engine/metricsCatalog';

interface FilterToolbarProps {
  filters: FilterState;
  tournaments: TournamentInfo[];
  onChange: (patch: Partial<FilterState>) => void;
  onReset: () => void;
}

const PERIOD_OPTIONS: Array<{ id: RankingStatsWindowKey; label: string }> = [
  { id: 'U5', label: 'U5' },
  { id: 'U10', label: 'U10' },
  { id: 'U15', label: 'U15' },
  { id: 'U20', label: 'U20' },
  { id: 'SEASON', label: 'Temporada' },
  { id: 'ALL', label: 'Histórico' },
];

const SURFACE_OPTIONS: Array<{ id: LiveSurfaceKey; label: string }> = [
  { id: 'All', label: 'Todas' },
  { id: 'Hard', label: 'Hard' },
  { id: 'Clay', label: 'Clay' },
  { id: 'Grass', label: 'Grass' },
];

const TIER_OPTIONS: Array<{ id: SidebarRivalTier; label: string }> = [
  { id: 'TOP_10', label: 'Top 10' },
  { id: 'TOP_20', label: 'Top 20' },
  { id: 'TOP_50', label: 'Top 50' },
  { id: 'TOP_100', label: 'Top 100' },
];

/** Exact Module 3 Unified Horizontal Control Center Toolbar */
export const FilterToolbar: React.FC<FilterToolbarProps> = ({
  filters,
  tournaments,
  onChange,
  onReset,
}) => {
  const availableTournaments = tournaments.filter(
    (t) => t.tour === 'BOTH' || t.tour === filters.tour
  );

  const availableMetrics: MetricDefinition[] = ALL_METRICS.filter((m) => !m.unavailableReason);

  const isDefault =
    filters.period === 'U5' &&
    filters.surface === 'All' &&
    filters.tier === 'TOP_100' &&
    filters.tournament === 'ALL' &&
    filters.metricKey === 'acesPerMatch';

  return (
    <section
      aria-label="Centro de control de filtros"
      className="w-full bg-[#0E1729] border border-white/[0.08] border-l-4 border-l-[#CBFF00] rounded-xl px-3 py-2 flex flex-nowrap overflow-x-auto scrollbar-none items-center justify-between gap-2"
    >
      <div className="flex flex-nowrap items-center gap-2 shrink-0">
        {/* 1. Segmented Period Selector */}
        <div
          role="group"
          aria-label="Período de muestra"
          className="inline-flex flex-nowrap items-center gap-0.5 bg-[#090E1A] p-0.5 rounded-lg border border-white/[0.06] shrink-0"
        >
          {PERIOD_OPTIONS.map((opt) => {
            const active = filters.period === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ period: opt.id })}
                aria-pressed={active}
                className={`px-2 py-1 rounded-md text-[11px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#00F5B8]/15 text-[#00F5B8] border border-[#00F5B8]/60 font-semibold'
                    : 'text-[#94A3B8] border border-transparent hover:text-white hover:bg-white/5'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <span className="h-5 w-px bg-white/10 shrink-0" aria-hidden="true" />

        {/* 2. Segmented Surface Selector */}
        <div
          role="group"
          aria-label="Superficie"
          className="inline-flex flex-nowrap items-center gap-0.5 bg-[#090E1A] p-0.5 rounded-lg border border-white/[0.06] shrink-0"
        >
          {SURFACE_OPTIONS.map((opt) => {
            const active = filters.surface === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ surface: opt.id })}
                aria-pressed={active}
                className={`px-2 py-1 rounded-md text-[11px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#008BFF]/20 text-[#38BDF8] border border-[#008BFF]/60 font-semibold'
                    : 'text-[#94A3B8] border border-transparent hover:text-white hover:bg-white/5'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <span className="h-5 w-px bg-white/10 shrink-0" aria-hidden="true" />

        {/* 3. Compact Dropdowns */}
        <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
          {/* Rango */}
          <label className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] whitespace-nowrap shrink-0">
            <span>Rango:</span>
            <span className="relative inline-flex items-center">
              <select
                value={filters.tier}
                onChange={(e) => onChange({ tier: e.target.value as SidebarRivalTier })}
                aria-label="Rango de jugadores"
                className="appearance-none h-7 pl-2 pr-5 rounded-md bg-[#090E1A] border border-white/[0.1] text-[11px] font-medium text-white focus:outline-none focus:border-[#008BFF] cursor-pointer"
              >
                {TIER_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#0E1729] text-white">
                    {t.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-[#94A3B8] absolute right-1.5 pointer-events-none" />
            </span>
          </label>

          {/* Torneo */}
          <label className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] whitespace-nowrap shrink-0">
            <span>Torneo:</span>
            <span className="relative inline-flex items-center">
              <select
                value={filters.tournament}
                onChange={(e) => onChange({ tournament: e.target.value })}
                aria-label="Filtrar por torneo"
                className="appearance-none h-7 pl-2 pr-5 rounded-md bg-[#090E1A] border border-white/[0.1] text-[11px] font-medium text-white focus:outline-none focus:border-[#008BFF] cursor-pointer max-w-[96px] truncate"
              >
                <option value="ALL" className="bg-[#0E1729] text-white">
                  Todos
                </option>
                {availableTournaments.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#0E1729] text-white">
                    {t.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-[#94A3B8] absolute right-1.5 pointer-events-none" />
            </span>
          </label>

          {/* Métrica */}
          <label className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] whitespace-nowrap shrink-0">
            <span>Métrica:</span>
            <span className="relative inline-flex items-center">
              <select
                value={filters.metricKey}
                onChange={(e) => {
                  const key = e.target.value;
                  const target = availableMetrics.find((m) => m.key === key);
                  onChange({
                    metricKey: key,
                    ...(target ? { mode: target.mode, subTab: target.subTab } : {}),
                  });
                }}
                aria-label="Seleccionar métrica activa"
                className="appearance-none h-7 pl-2 pr-5 rounded-md bg-[#090E1A] border border-white/[0.1] text-[11px] font-semibold text-white focus:outline-none focus:border-[#00F5B8] cursor-pointer max-w-[104px] truncate"
              >
                <optgroup label="Data Bet (19)" className="bg-[#0E1729]">
                  {availableMetrics
                    .filter((m) => m.mode === 'DATA_BET')
                    .map((m) => (
                      <option key={m.key} value={m.key} className="bg-[#0E1729] text-white">
                        {m.label} {m.sortDir === 'asc' ? '↑' : '↓'}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Data Analytics (26 disp.)" className="bg-[#0E1729]">
                  {availableMetrics
                    .filter((m) => m.mode === 'DATA_ANALYTICS')
                    .map((m) => (
                      <option key={m.key} value={m.key} className="bg-[#0E1729] text-white">
                        {m.label} {m.sortDir === 'asc' ? '↑' : '↓'}
                      </option>
                    ))}
                </optgroup>
              </select>
              <ChevronDown className="w-3 h-3 text-[#94A3B8] absolute right-1.5 pointer-events-none" />
            </span>
          </label>
        </div>
      </div>

      {/* 4. Reset Button */}
      <button
        type="button"
        onClick={onReset}
        disabled={isDefault}
        className={`inline-flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
          isDefault
            ? 'text-[#64748B] border-white/[0.06] bg-[#090E1A]/60 hover:text-[#94A3B8]'
            : 'text-[#F8FAFC] border-white/15 bg-white/[0.06] hover:bg-white/[0.12] hover:border-[#CBFF00]/50'
        }`}
      >
        <span>Limpiar</span>
        <X className="w-3 h-3" />
      </button>
    </section>
  );
};
