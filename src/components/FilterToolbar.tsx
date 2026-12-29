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
import { InfoTooltip } from './InfoTooltip';
import { getMetricGlossary } from '../data/metricsGlossary';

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
  { id: 'SEASON', label: 'Temp.' },
  { id: 'ALL', label: 'Hist.' },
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
  { id: 'ALL', label: 'Todos' },
];

/** Unified compact Filter Toolbar — left-to-right tight grouping, no left accent bar */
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
    filters.metricKey === 'acesPerMatch' &&
    (filters.sortOrder ?? 'BEST') === 'BEST' &&
    filters.search.trim() === '';

  return (
    <section
      aria-label="Centro de control de filtros"
      className="w-full bg-[#0B1220] border border-[#1E293B] rounded-xl px-2 py-1.5 flex flex-wrap xl:flex-nowrap items-center justify-between gap-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.35)] overflow-x-auto scrollbar-none"
    >
      {/* 1. Period segmented pills */}
      <div
        role="group"
        aria-label="Período de muestra"
        className="inline-flex flex-nowrap items-center gap-0.5 bg-[#070E1A] p-0.5 rounded-lg border border-[#1E293B] shrink-0"
      >
        {PERIOD_OPTIONS.map((opt) => {
          const active = filters.period === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ period: opt.id })}
              aria-pressed={active}
              className={`px-2 py-1 rounded-md text-[11px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-white font-bold shadow-[0_0_12px_rgba(14,165,233,0.38)]'
                  : 'text-[#94A3B8] border border-transparent hover:text-white hover:bg-white/5'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <span className="h-5 w-px bg-white/10 hidden sm:inline-block shrink-0" aria-hidden="true" />

      {/* 2. Surface segmented pills */}
      <div
        role="group"
        aria-label="Superficie"
        className="inline-flex flex-nowrap items-center gap-0.5 bg-[#060912]/70 p-0.5 rounded-lg border border-white/[0.06] shrink-0"
      >
        {SURFACE_OPTIONS.map((opt) => {
          const active = filters.surface === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ surface: opt.id })}
              aria-pressed={active}
              className={`px-2 py-1 rounded-md text-[11px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#008BFF]/15 text-[#38BDF8] border border-[#008BFF]/60 font-semibold'
                  : 'text-[#94A3B8] border border-transparent hover:text-white hover:bg-white/5'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <span className="h-5 w-px bg-white/10 hidden md:inline-block shrink-0" aria-hidden="true" />

      {/* 3. Compact dropdowns */}
      <div className="flex flex-wrap xl:flex-nowrap items-center gap-1.5">
        <label className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] whitespace-nowrap shrink-0">
          <span>Rango:</span>
          <span className="relative inline-flex items-center">
            <select
              value={filters.tier}
              onChange={(e) => onChange({ tier: e.target.value as SidebarRivalTier })}
              aria-label="Rango de jugadores"
              className="appearance-none h-7 pl-2 pr-5 rounded-md bg-[#060912]/80 border border-white/10 text-[11px] font-medium text-white focus:outline-none focus:border-[#008BFF] cursor-pointer"
            >
              {TIER_OPTIONS.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#0B1120] text-white">
                  {t.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3 h-3 text-[#94A3B8] absolute right-1.5 pointer-events-none" />
          </span>
        </label>

        <label className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] whitespace-nowrap shrink-0">
          <span>Torneo:</span>
          <span className="relative inline-flex items-center">
            <select
              value={filters.tournament}
              onChange={(e) => onChange({ tournament: e.target.value })}
              aria-label="Filtrar por torneo"
              className="appearance-none h-7 pl-2 pr-5 rounded-md bg-[#060912]/80 border border-white/10 text-[11px] font-medium text-white focus:outline-none focus:border-[#008BFF] cursor-pointer max-w-[96px] truncate"
            >
              <option value="ALL" className="bg-[#0B1120] text-white">
                Todos
              </option>
              {availableTournaments.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#0B1120] text-white">
                  {t.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3 h-3 text-[#94A3B8] absolute right-1.5 pointer-events-none" />
          </span>
        </label>

        <label className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] whitespace-nowrap shrink-0">
          <span>Métrica:</span>
          {(() => {
            const activeMeta = availableMetrics.find((m) => m.key === filters.metricKey);
            const g = getMetricGlossary(filters.metricKey, activeMeta);
            return (
              <InfoTooltip
                title={g.title}
                description={g.description}
                formulaOrRule={g.formulaOrRule}
                marketsOrInsight={g.marketsOrInsight}
                iconClassName="w-3.5 h-3.5"
              />
            );
          })()}
          <span className="relative inline-flex items-center">
            <select
              value={filters.metricKey}
              onChange={(e) => {
                const key = e.target.value;
                const target = availableMetrics.find((m) => m.key === key);
                onChange({
                  metricKey: key,
                  sortOrder: 'BEST',
                  ...(target ? { mode: target.mode, subTab: target.subTab } : {}),
                });
              }}
              aria-label="Seleccionar métrica activa"
              className="appearance-none h-7 pl-2 pr-5 rounded-md bg-[#060912]/80 border border-white/10 text-[11px] font-semibold text-white focus:outline-none focus:border-[#00F5B8] cursor-pointer max-w-[96px] truncate"
            >
              <optgroup label="Data Bet (19)" className="bg-[#0B1120]">
                {availableMetrics
                  .filter((m) => m.mode === 'DATA_BET')
                  .map((m) => (
                    <option key={m.key} value={m.key} className="bg-[#0B1120] text-white">
                      {m.label} {m.sortDir === 'asc' ? '↑' : '↓'}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Data Analytics (26 disp.)" className="bg-[#0B1120]">
                {availableMetrics
                  .filter((m) => m.mode === 'DATA_ANALYTICS')
                  .map((m) => (
                    <option key={m.key} value={m.key} className="bg-[#0B1120] text-white">
                      {m.label} {m.sortDir === 'asc' ? '↑' : '↓'}
                    </option>
                  ))}
              </optgroup>
            </select>
            <ChevronDown className="w-3 h-3 text-[#94A3B8] absolute right-1.5 pointer-events-none" />
          </span>
        </label>

        <div
          role="group"
          aria-label="Orden del ranking"
          className="inline-flex items-center gap-0.5 bg-[#060912]/70 p-0.5 rounded-lg border border-white/[0.06] shrink-0"
        >
          <button
            type="button"
            onClick={() => onChange({ sortOrder: 'BEST' })}
            aria-pressed={(filters.sortOrder ?? 'BEST') === 'BEST'}
            title="Mostrar los mejores en la métrica activa"
            className={`px-2 py-1 rounded-md text-[11px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 ${
              (filters.sortOrder ?? 'BEST') === 'BEST'
                ? 'bg-[#00F5B8]/15 text-[#00F5B8] border border-[#00F5B8]/60 font-semibold shadow-[0_0_10px_rgba(0,245,184,0.22)]'
                : 'text-[#94A3B8] border border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            Mejores
          </button>
          <button
            type="button"
            onClick={() => onChange({ sortOrder: 'WORST' })}
            aria-pressed={filters.sortOrder === 'WORST'}
            title="Mostrar los peores (más bajos) en la métrica activa"
            className={`px-2 py-1 rounded-md text-[11px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 ${
              filters.sortOrder === 'WORST'
                ? 'bg-[#FF4D4D]/18 text-[#FF6B6B] border border-[#FF4D4D]/60 font-semibold shadow-[0_0_10px_rgba(255,77,77,0.22)]'
                : 'text-[#94A3B8] border border-transparent hover:text-white hover:bg-white/5'
            }`}
          >
            Peores
          </button>
        </div>
      </div>

      {/* 4. Reset Button directly next to dropdowns (NOT justify-between) */}
      <button
        type="button"
        onClick={onReset}
        disabled={isDefault}
        className={`inline-flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
          isDefault
            ? 'text-[#64748B] border-white/[0.08] bg-[#060912]/50 hover:text-[#94A3B8]'
            : 'text-white border-white/15 bg-white/[0.06] hover:bg-white/[0.12] hover:border-[#00F5B8]/50'
        }`}
      >
        <span>Limpiar</span>
        <X className="w-3 h-3" />
      </button>
    </section>
  );
};
